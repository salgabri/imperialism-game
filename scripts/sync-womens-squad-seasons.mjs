// Read women's football's squad seasons' sources into their committed facts (docs/design/womens-football.md, "Squad
// seasons"):
//
//   npm run sync:womens-squad-seasons                  writes scripts/data/womens-squad-seasons/: each tournament's squads
//                                                      (squads/<key>.json), the 2019 World Cup's minutes (wc-2019.json)
//                                                      and the Elo of each season's day (elo.json)
//   npm run sync:womens-squad-seasons -- --check       builds and compares every output byte for byte, writes nothing
//   npm run sync:womens-squad-seasons -- --fetch       first downloads the squad pages missing from data-src/
//   npm run sync:womens-squad-seasons -- --pin         records the SHA-256, size and revision of every squad page, after a
//                                                      deliberate new download
//   npm run sync:womens-squad-seasons -- --data=<dir>  the downloaded sources elsewhere (default data-src/)
//
// Every source is a file in data-src/, pinned by SHA-256, and the sync stops on any other: the Wikipedia article pages
// of the tournaments' squads (scripts/data/womens-squad-seasons.json), and martj42's women's results and the Fjelstul
// World Cup Database at the commits the computed tournament seasons pin (scripts/data/womens-tournament-seasons.json).
// Downloads go through scripts/lib/polite-fetch.mjs: Wikipedia's article paths (/wiki/, which its robots.txt allows)
// 2 s apart. npm run build:womens-squad-seasons reads only the facts this writes.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { dayAfter, eloOn, resultRows, yearsBefore } from './lib/football-elo.mjs';
import { csvRows, factsText, pageRevision, worldCupFacts } from './lib/world-cup-facts.mjs';
import { squadPage } from './lib/womens-squads.mjs';
import { politeFetch } from './lib/polite-fetch.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MANIFEST = path.join(root, 'scripts/data/womens-squad-seasons.json');
const TOURNAMENT_MANIFEST = path.join(root, 'scripts/data/womens-tournament-seasons.json');
const OUT = path.join(root, 'scripts/data/womens-squad-seasons');
const GAP = 2_000;
// The seasons whose Elo the facts hold, by end year: from the first Euro's (1983/84) to EA FC 27's.
export const ELO_YEARS = [1984, 2027];
// The 2019 World Cup, the one the Fjelstul database holds and no computed tournament season reads.
const WORLD_CUP_2019 = { id: 'wc-2019', tournament: 'WC-2019', tournamentYear: 2019, year: 2019, minutes: 'appearances', regulation: 90, extraTime: 30 };

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    const [, key, value] = /^--([a-z]+)(?:=(.*))?$/s.exec(arg) || [];
    if (['check', 'fetch', 'pin'].includes(key) && value === undefined) args[key] = true;
    else if (key === 'data' && value) args.data = value;
    else throw new Error(`Unknown option ${arg}`);
  }
  if (args.check && (args.fetch || args.pin)) throw new Error('--check writes nothing: run it without --fetch or --pin');
  return args;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const pageUrl = title => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/')}`;

/** Download every squad page the data folder lacks, one at a time, 2 s apart. Nothing is retried. */
async function fetchMissing(dataDir, manifest) {
  const { folder, pages } = manifest.sources.wikipedia;
  let fetched = false;
  for (const page of pages) {
    const at = path.join(dataDir, folder, page.file);
    if (existsSync(at)) continue;
    if (fetched) await wait(GAP);
    fetched = true;
    const url = pageUrl(page.title);
    console.log(`Saving ${url}`);
    const response = await politeFetch(url);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    const shown = pageRevision(bytes.toString('utf8'));
    if (shown.page !== page.title) throw new Error(`${url} shows ${shown.page}`);
    await mkdir(path.dirname(at), { recursive: true });
    await writeFile(at, bytes);
  }
}

/** Record each squad page's revision, SHA-256 and size in the manifest. */
async function pinAll(dataDir, manifest) {
  const { folder, pages } = manifest.sources.wikipedia;
  for (const page of pages) {
    const bytes = await readFile(path.join(dataDir, folder, page.file));
    const { revision, page: title } = pageRevision(bytes.toString('utf8'));
    if (title !== page.title) throw new Error(`${page.file} shows ${title}, not ${page.title}`);
    Object.assign(page, { revision, sha256: sha256(bytes), bytes: bytes.length });
  }
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log('Pinned every squad page in scripts/data/womens-squad-seasons.json');
}

/** A pinned file's bytes, after checking they are the pinned ones. */
async function pinnedBytes(dataDir, folder, file, where) {
  const at = path.join(dataDir, folder, file.name ?? file.file);
  if (!existsSync(at)) throw new Error(`${at} is missing: run with --fetch, or download ${where} into data-src/${folder}/`);
  const bytes = await readFile(at);
  const digest = sha256(bytes);
  if (digest !== file.sha256 || bytes.length !== file.bytes) {
    throw new Error(`${at} is not the pinned file (SHA-256 ${digest}, ${bytes.length} bytes)`);
  }
  return bytes;
}

/**
 * Each tournament's first and last match days, `${tournament}|${year}` → [start, end], from martj42's results (every
 * match of that tournament's name in that year, its qualifiers aside), or the manifest's `dates` where they lack it.
 */
export function tournamentDays(matches, dates = {}) {
  const days = new Map();
  for (const m of matches) {
    const key = `${m.tournament}|${m.date.slice(0, 4)}`;
    const span = days.get(key);
    if (!span) days.set(key, [m.date, m.date]);
    else if (m.date > span[1]) span[1] = m.date;
  }
  for (const [key, span] of Object.entries(dates)) {
    if (key === 'about') continue;
    if (days.has(key)) throw new Error(`The manifest's dates give ${key}, which the results hold`);
    days.set(key, span);
  }
  return days;
}

/**
 * The season a tournament belongs to, by its end year: a tournament whose final falls by 31 July is the season ending
 * that year, one whose final falls from 1 August the season it opens (the computed tournament seasons' cut).
 */
export const seasonOfDay = day => Number(day.slice(0, 4)) + (Number(day.slice(5, 7)) >= 8 ? 1 : 0);

/** One squad player as the facts keep it: [shirt, position, name, article, born, caps, goals, club, table]. */
const playerRow = p => [p.shirt, p.position, p.name, p.title, p.born, p.caps, p.goals,
  p.club ? [p.club.name, p.club.title, p.club.flag] : null, p.table];

/** A tournament's facts as committed: one player to a line, so a change of the page shows as a change of her line. */
function squadsText(facts) {
  const { teams, ...head } = facts;
  const lines = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  const teamText = teams.map(team => `    {"team": ${JSON.stringify(team.team)}, "results": ${JSON.stringify(team.results)}, "players": [\n${
    team.players.map(row => `      ${JSON.stringify(row)}`).join(',\n')}\n    ]}`).join(',\n');
  return `{\n${lines.join('\n')}\n  "teams": [\n${teamText}\n  ]\n}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
  const tournamentManifest = JSON.parse(await readFile(TOURNAMENT_MANIFEST, 'utf8'));
  const dataDir = path.resolve(args.data ?? path.join(root, 'data-src'));
  if (args.fetch) await fetchMissing(dataDir, manifest);
  if (args.pin) return pinAll(dataDir, manifest);

  const { worldCup, results } = tournamentManifest.sources;
  const wc = {};
  for (const file of worldCup.files) wc[file.name.replace(/\.csv$/, '')] = csvRows((await pinnedBytes(dataDir, worldCup.folder, file, `${worldCup.download}${file.name}`)).toString('utf8'));
  const resultNames = tournamentManifest.names.results;
  const matches = resultRows(csvRows((await pinnedBytes(dataDir, results.folder, results.files[0], `${results.download}${results.files[0].name}`)).toString('utf8'))
    .map(row => ({ ...row, home_team: resultNames[row.home_team] ?? row.home_team, away_team: resultNames[row.away_team] ?? row.away_team })));
  const days = tournamentDays(matches, manifest.dates);
  const known = new Set(matches.flatMap(m => [m.home, m.away]));
  const resultsName = team => {
    const name = manifest.names.teams[team] ?? resultNames[team] ?? team;
    if (!known.has(name)) throw new Error(`${team} plays no match in the results: name it in the manifest's names.teams`);
    return name;
  };

  // Each tournament's squads.
  const outputs = new Map(), summary = [], teams = new Set();
  const { folder, pages } = manifest.sources.wikipedia;
  for (const page of pages) {
    const html = (await pinnedBytes(dataDir, folder, page, pageUrl(page.title))).toString('utf8');
    const shown = pageRevision(html);
    if (shown.page !== page.title || shown.revision !== page.revision) throw new Error(`${page.file} shows ${shown.page} revision ${shown.revision}, not ${page.title} revision ${page.revision}`);
    const span = days.get(`${page.results.tournament}|${page.results.year}`);
    if (!span) throw new Error(`${page.title}: no ${page.results.tournament} of ${page.results.year} in the results: give its days in the manifest's dates`);
    const squads = squadPage(html);
    const facts = {
      key: page.key, title: page.title, revision: page.revision, kind: page.kind, tournament: page.results.tournament, year: page.results.year,
      start: span[0], end: span[1], season: seasonOfDay(span[1]),
      teams: squads.map(squad => {
        const name = resultsName(squad.team);
        teams.add(name);
        return { team: squad.team, results: name, players: squad.players.map(playerRow) };
      }),
    };
    if (new Set(facts.teams.map(team => team.results)).size !== facts.teams.length) throw new Error(`${page.title} lists a team twice`);
    outputs.set(path.join(OUT, 'squads', `${page.key}.json`), squadsText(facts));
    summary.push(`${page.key}: ${facts.start}..${facts.end} (${seasonOfDay(span[1])}), ${facts.teams.length} squads, ${facts.teams.reduce((n, t) => n + t.players.length, 0)} players`);
  }

  // Each season's day: the day after a computed tournament season's final, the 2019 World Cup's, else 1 July.
  const finals = new Map();
  for (const season of tournamentManifest.seasons) {
    const end = season.tournament ? wc.tournaments.find(t => t.tournament_id === season.tournament).end_date : season.final;
    finals.set(season.year, dayAfter(end));
  }
  const dayOf = year => finals.get(year) ?? `${year}-07-01`;
  const years = [];
  for (let year = ELO_YEARS[0]; year <= ELO_YEARS[1]; year++) years.push(year);
  const wc2019Day = dayAfter(wc.tournaments.find(t => t.tournament_id === WORLD_CUP_2019.tournament).end_date);
  const snapshots = eloOn(matches, [...years.map(dayOf), wc2019Day], tournamentManifest.elo);
  const round1 = x => Math.round(x * 10) / 10;
  const seasons = {};
  for (const year of years) {
    const date = dayOf(year), snap = snapshots[date];
    const since = yearsBefore(date, tournamentManifest.elo.activeYears);
    let best = null;
    for (const [team, elo] of snap.ratings) if (snap.last.get(team) >= since && (!best || elo > best[1])) best = [team, elo];
    seasons[year] = {
      date, best: [best[0], round1(best[1])],
      teams: Object.fromEntries([...teams].sort().filter(team => snap.ratings.has(team)).map(team => [team, [round1(snap.ratings.get(team)), snap.last.get(team)]])),
    };
  }
  const eloText = `{\n  "about": "Each season's Elo (by its end year) for every team of the squads: its day, the best side active in the four years before, and each team's [Elo, last match day]. Written by scripts/sync-womens-squad-seasons.mjs from martj42's results.",\n  "seasons": {\n${
    Object.entries(seasons).map(([year, s]) => `    ${JSON.stringify(year)}: {"date": ${JSON.stringify(s.date)}, "best": ${JSON.stringify(s.best)}, "teams": {\n${
      Object.entries(s.teams).map(([team, v]) => `      ${JSON.stringify(team)}: ${JSON.stringify(v)}`).join(',\n')}\n    }}`).join(',\n')}\n  }\n}\n`;
  outputs.set(path.join(OUT, 'elo.json'), eloText);

  // The 2019 World Cup's minutes, as the computed tournament seasons read a World Cup.
  const { facts: wc2019 } = worldCupFacts({ wc, season: WORLD_CUP_2019, elo: tournamentManifest.elo, snapshot: snapshots[wc2019Day],
    names: tournamentManifest.names, licence: 'CC BY-SA 4.0: derived from the Fjelstul World Cup Database' });
  outputs.set(path.join(OUT, 'wc-2019.json'), factsText(wc2019));

  for (const line of summary) console.log(line);
  console.log(`Elo of ${years.length} seasons, ${teams.size} teams; the 2019 World Cup's ${wc2019.nations.length} squads`);
  if (args.check) {
    const differs = [];
    for (const [file, text] of outputs) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    }
    if (differs.length) throw new Error(`Check failed, these differ from what the sync writes: ${differs.join(', ')}`);
    console.log(`Check only, nothing written: ${outputs.size} files rebuild byte for byte`);
    return;
  }
  await mkdir(path.join(OUT, 'squads'), { recursive: true });
  for (const [file, text] of outputs) await writeFile(file, text);
  console.log(`Wrote ${outputs.size} files to scripts/data/womens-squad-seasons/`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`sync-womens-squad-seasons: ${error.message}`);
    process.exitCode = 1;
  });
}

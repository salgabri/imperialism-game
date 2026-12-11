// Read FIBA's history pages into committed facts (scripts/data/fiba-history-sources.json says which competitions and why):
//
//   npm run sync:fiba-history                      writes scripts/data/fiba-history/<key>.json from the cached pages
//   npm run sync:fiba-history -- --check           builds them and compares byte for byte, writes nothing
//   npm run sync:fiba-history -- --fetch           first downloads the pages missing from data-src/fiba-history/
//   npm run sync:fiba-history -- --only=<key,…>    only these competitions
//   npm run sync:fiba-history -- --data=<dir>      the downloaded pages elsewhere (default data-src/)
//
// For each edition of a competition the sync reads three kinds of page under https://www.fiba.basketball/en/history/
// <slug>/<edition>/: `teams` (the edition and its teams), `games` and `teams/<team>` (the team's players and their
// box-score totals), after the competition's sitemap index, which lists its editions. Downloads go through
// scripts/lib/polite-fetch.mjs one at a time, 2 s apart, and are kept gzipped as data-src/fiba-history/<competition
// id>/…; the facts name every page read with its SHA-256, so a --check against a cache holding other pages fails.
// npm run build:fiba-seasons and the EuroLeague's earlier seasons read only the facts this writes.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { HISTORY, PLAYER_COLUMNS, editionIdsOf, editionOf, flightOf, gamesOf, leadersOf, teamPlayersOf } from './lib/fiba-history.mjs';
import { politeFetch } from './lib/polite-fetch.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCES = path.join(root, 'scripts/data/fiba-history-sources.json');
const FACTS = path.join(root, 'scripts/data/fiba-history');
const FOLDER = 'fiba-history';
const GAP = 2_000;
const RETRIES = 3;

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    const [, key, value] = /^--([a-z]+)(?:=(.*))?$/s.exec(arg) || [];
    if (['check', 'fetch'].includes(key) && value === undefined) args[key] = true;
    else if (key === 'data' && value) args.data = value;
    else if (key === 'only' && value) args.only = new Set(value.split(','));
    else throw new Error(`Unknown option ${arg}`);
  }
  if (args.check && args.fetch) throw new Error('--check writes nothing: run it without --fetch');
  return args;
}

const sha256 = text => createHash('sha256').update(text).digest('hex');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const idOf = slug => slug.split('-')[0];

/** The cache file of a page: data-src/fiba-history/<competition id>/<edition>/<page>.html.gz. */
const fileOf = (dir, slug, event, page) => path.join(dir, idOf(slug), event == null ? '' : String(event),
  `${page.replace(/\//g, '--')}.${page === 'sitemap_index' ? 'xml' : 'html'}.gz`);
const urlOf = (slug, event, page) => (event == null ? `${HISTORY}/${slug}/${page}.xml` : `${HISTORY}/${slug}/${event}/${page}`);

let lastFetch = 0;
/** A page's text from the cache, downloading it first when `fetching` and it is missing; null if missing (or 404). */
async function pageText(dir, slug, event, page, fetching) {
  const file = fileOf(dir, slug, event, page);
  if (existsSync(file)) return gunzipSync(await readFile(file)).toString('utf8');
  if (existsSync(`${file}.404`)) return null;
  if (!fetching) return null;
  const url = urlOf(slug, event, page);
  for (let attempt = 1; ; attempt++) {
    const since = Date.now() - lastFetch;
    if (since < GAP) await wait(GAP - since);
    lastFetch = Date.now();
    try {
      const response = await politeFetch(url, { signal: AbortSignal.timeout(120_000) });
      if (response.status === 404) {
        await response.body?.cancel().catch(() => {});
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(`${file}.404`, '');
        console.log(`404 ${url}`);
        return null;
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new Error(`HTTP ${response.status}`);
      }
      const text = await response.text();
      if (page !== 'sitemap_index') flightOf(text);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, gzipSync(Buffer.from(text, 'utf8'), { level: 9 }));
      return text;
    } catch (error) {
      if (error?.name === 'FetchRefused' && error.fatal) throw error;
      if (attempt >= RETRIES) {
        console.log(`gave up on ${url}: ${error.message}`);
        return null;
      }
      console.log(`retrying ${url} (${error.message})`);
      await wait(30_000 * attempt);
    }
  }
}

/** One competition's facts, every page it reads fetched first when `fetching`. */
async function competitionFacts(dir, competition, fetching) {
  const { slug } = competition;
  const pages = [];
  const read = async (event, page) => {
    const text = await pageText(dir, slug, event, page, fetching);
    if (text != null) pages.push([path.relative(dir, fileOf(dir, slug, event, page)).replace(/\\/g, '/'), sha256(text).slice(0, 16), Buffer.byteLength(text)]);
    return text;
  };
  const index = await read(null, 'sitemap_index');
  if (index == null) throw new Error(`${slug}: no sitemap index cached (run with --fetch)`);
  const editions = [];
  for (const event of editionIdsOf(index, slug)) {
    const teamsPage = await read(event, 'teams');
    if (teamsPage == null) { console.log(`${slug}/${event}: no teams page`); continue; }
    const edition = editionOf(flightOf(teamsPage), event);
    if (!edition) { console.log(`${slug}/${event}: the page shows no edition`); continue; }
    // A competition read only to a season (`through`): its later editions are left unread, their teams page unrecorded
    // (FIBA files its Basketball Champions League, 2016/17 on, under its first-tier European club competition).
    if (competition.through && edition.season > competition.through) { pages.pop(); continue; }
    const gamesPage = await read(event, 'games');
    const games = gamesPage == null ? [] : gamesOf(flightOf(gamesPage), event);
    const players = [];
    let leaders = null;
    for (const team of edition.teams) {
      const teamPage = await read(event, `teams/${team.slug}`);
      if (teamPage == null) continue;
      const flight = flightOf(teamPage);
      for (const player of teamPlayersOf(flight)) {
        players.push([team.teamId, player.playerId, player.name, player.born, player.position, player.games, ...(player.stats ?? PLAYER_COLUMNS.map(() => null))]);
      }
      // The newest editions' team pages carry no roster, only the event's leader tables (the same on every team's page).
      if (!leaders) { const found = leadersOf(flight); if (found.players.length) leaders = found; }
    }
    // An edition whose pages list no roster is read from its leader tables: the players any of them names (`partial`).
    const partial = !players.length && leaders ? { source: 'leader tables', cutoffs: leaders.cutoffs } : undefined;
    if (partial) {
      const teamIds = new Set(edition.teams.map(team => team.teamId));
      for (const player of leaders.players) {
        if (teamIds.has(player.teamId)) players.push([player.teamId, player.playerId, player.name, null, null, player.games, ...player.stats]);
      }
    }
    editions.push({
      event, season: edition.season, name: edition.name, code: edition.code, start: edition.start, end: edition.end, hosts: edition.hosts,
      ...(partial ? { partial } : {}),
      teams: edition.teams.map(team => [team.teamId, team.organisationId, team.code, team.name, team.slug]),
      players,
      games: games.map(game => [game.gameId, game.date, game.round, game.a, game.b, game.scoreA, game.scoreB]),
    });
    console.log(`${competition.key} ${edition.season} (${event}): ${edition.teams.length} teams, ${players.length} players, ${games.length} games`);
  }
  editions.sort((a, b) => a.season - b.season || a.event - b.event);
  return { editions, pages };
}

/** The facts file's text: one edition, team, player or game a line, so a diff reads. */
export function factsText(facts) {
  const line = value => JSON.stringify(value);
  const head = { about: facts.about, source: facts.source, competition: facts.competition, playerColumns: facts.playerColumns };
  const out = [`{${Object.entries(head).map(([key, value]) => `\n ${line(key)}: ${line(value)}`).join(',')},`, ' "editions": ['];
  facts.editions.forEach((edition, i) => {
    const { teams, players, games, ...meta } = edition;
    out.push(`  {${Object.entries(meta).map(([key, value]) => `${line(key)}: ${line(value)}`).join(', ')},`);
    out.push(`   "teams": [${teams.map(team => `\n    ${line(team)}`).join(',')}\n   ],`);
    out.push(`   "players": [${players.map(player => `\n    ${line(player)}`).join(',')}\n   ],`);
    out.push(`   "games": [${games.map(game => `\n    ${line(game)}`).join(',')}\n   ]`);
    out.push(`  }${i < facts.editions.length - 1 ? ',' : ''}`);
  });
  out.push(' ],');
  out.push(` "pages": [${facts.pages.map(page => `\n  ${line(page)}`).join(',')}\n ]`);
  out.push('}');
  return `${out.join('\n')}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sources = JSON.parse(await readFile(SOURCES, 'utf8'));
  const dir = path.join(path.resolve(args.data ?? path.join(root, 'data-src')), FOLDER);
  let differs = false;
  for (const competition of sources.competitions) {
    if (args.only && !args.only.has(competition.key)) continue;
    const { editions, pages } = await competitionFacts(dir, competition, !!args.fetch);
    const facts = {
      about: `${competition.name}: every edition FIBA's history pages show, read by scripts/sync-fiba-history.mjs (scripts/data/fiba-history-sources.json). `
        + 'An edition lists its teams [FIBA team id, organisation id, code, name, slug], its players [team id, player id, name, born, position, games, '
        + 'then the totals of playerColumns, null where FIBA keeps none], and its games [game id, date, round, team A, team B, A\'s points, B\'s points]. '
        + 'Each page is [cache path, SHA-256 (first 16 hex digits), bytes].',
      source: sources.source,
      competition: { key: competition.key, slug: competition.slug, kind: competition.kind, name: competition.name, url: `${HISTORY}/${competition.slug}` },
      playerColumns: ['team', 'player', 'name', 'born', 'position', 'games', ...PLAYER_COLUMNS],
      editions,
      pages,
    };
    const text = factsText(facts);
    const file = path.join(FACTS, `${competition.key}.json`);
    if (args.check) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) { console.error(`differs: ${path.relative(root, file)}`); differs = true; }
      continue;
    }
    await mkdir(FACTS, { recursive: true });
    await writeFile(file, text);
    console.log(`Wrote ${path.relative(root, file)}: ${editions.length} editions, ${editions.reduce((s, e) => s + e.players.length, 0)} player rows, `
      + `${editions.reduce((s, e) => s + e.games.length, 0)} games from ${pages.length} pages`);
  }
  if (differs) process.exit(1);
  if (args.check) console.log('Verified the FIBA history facts byte for byte.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

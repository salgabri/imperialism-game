// Europe's first club competition before the EuroLeague's own data begins (2000/01): FIBA's European League of 1991/92 to
// 1995/96 and its EuroLeague of 1996/97 to 1999/2000 (docs/design/euroleague.md, "Before 2000/01"), from FIBA's history
// pages (scripts/data/fiba-history/european-cup.json, npm run sync:fiba-history), written as the EuroLeague's season
// snapshots, scripts/data/euroleague-seasons/E1991.json to E1999.json, so the earlier seasons' pipeline
// (scripts/lib/euroleague-seasons.mjs) rates, moves and maps them as it does 2000/01 on.
//
//   npm run build:european-cup-snapshots              writes the snapshots
//   npm run build:european-cup-snapshots -- --check   compares them byte for byte, writes nothing
//
// A season holds the clubs of its group stage (16 to 1995/96, 24 after), not the qualifying rounds' (`GROUP_ROUNDS`),
// each under its game identity (scripts/data/european-cup-clubs.json: FIBA's club, by its organisation id, to a
// EuroLeague club code of scripts/data/euroleague-teams.json). FIBA's pages give no edition before 1991/92 any players.
// A player's line is his edition's totals a game, every round he played included, his efficiency standing for PIR (the
// EuroLeague's adds fouls drawn and takes away fouls and shots blocked); his position is FIBA's where it gives one, else the
// one he plays most for his nation at FIBA's championships, else (null) his box score's; his nationality is the nation he
// last played for there, as of that season. A season's points per possession come from its box scores, its pace from the
// scores of its clubs' games against each other. FIBA dates no game's venue, so its first-named side is at home, the Final
// Four's at a neutral court.
import { existsSync, readFileSync } from 'node:fs';
import { readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { COLUMN, cleanName, playersOf, readFibaHistory } from './lib/fiba-seasons.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(root, 'scripts/data/euroleague-seasons');
const clubsFile = rootDir => path.join(rootDir, 'scripts/data/european-cup-clubs.json');
/** The first and last FIBA edition (by its season's end year) the snapshots hold: those with players, before the EuroLeague's API. */
const FIRST = 1992, LAST = 2000;
/** Rounds a season's clubs play in its group stage (`RS`), its play-offs (`PO`) and its Final Four (`FF`); others are qualifying. */
const GROUP_ROUNDS = new Set(['SFR', 'PR', 'QR']);
const PHASES = { SFR: 'RS', PR: 'RS', QR: 'RS', PO: 'PO', EFPO: 'PO', QFPO: 'PO', F4: 'FF' };
const round = (value, digits = 1) => Number(value.toFixed(digits));
const GROUP = { G: 'G', PG: 'G', SG: 'G', 'G-F': 'G', F: 'F', SF: 'F', PF: 'F', 'F-G': 'F', 'F-C': 'F', C: 'C', 'C-F': 'C' };

/** FIBA's edition of the competition whose season ends in `year` (its middle game's, as the nations' seasons count). */
const seasonYearOf = edition => {
  const dates = edition.games.map(game => game[1]).filter(Boolean).sort();
  const middle = dates[Math.floor(dates.length / 2)] ?? edition.start;
  return Number(middle.slice(0, 4)) + (Number(middle.slice(5, 7)) >= 10 ? 1 : 0);
};

/**
 * Every player's national record from FIBA's championships: the positions he was listed at and the nations he played for,
 * by season end year → Map(playerId → { positions: [code], nations: [[year, code]] }).
 */
function nationalRecords(facts) {
  const records = new Map();
  for (const data of Object.values(facts)) {
    if (data.competition.kind !== 'nations') continue;
    for (const edition of data.editions) {
      const year = seasonYearOf(edition);
      const codes = new Map(edition.teams.map(team => [team[0], team[2]]));
      for (const row of edition.players) {
        const id = row[COLUMN.player];
        if (!records.has(id)) records.set(id, { positions: [], nations: [] });
        const record = records.get(id);
        if (row[COLUMN.position]) record.positions.push(row[COLUMN.position]);
        record.nations.push([year, codes.get(row[COLUMN.team])]);
      }
    }
  }
  return records;
}

/** The position a player is listed at most often (`GROUP`'s guard, forward or centre), or null. */
function usualGroup(positions) {
  const counts = new Map();
  for (const position of positions) {
    const group = GROUP[position];
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/** The nation a player last played for by the end of season `year`, else the first he played for after it, or null. */
function nationalityOf(record, year) {
  if (!record?.nations.length) return null;
  const sorted = record.nations.slice().sort((a, b) => a[0] - b[0]);
  return (sorted.filter(([at]) => at <= year).at(-1) ?? sorted[0])[1] ?? null;
}

/** One season's snapshot, in scripts/data/euroleague-seasons/'s shape (scripts/lib/euroleague-api.mjs). */
export function seasonSnapshot(edition, year, clubOf, national, competition) {
  const ey = year - 1;
  const games = edition.games.filter(game => Number.isFinite(game[5]) && Number.isFinite(game[6]) && (game[5] || game[6]));
  const group = new Set(games.filter(game => GROUP_ROUNDS.has(game[2])).flatMap(game => [game[3], game[4]]));
  const teams = edition.teams.filter(team => group.has(team[0]));
  const codeOf = new Map(teams.map(team => {
    const code = clubOf[team[1]];
    if (!code) throw new Error(`${edition.name} ${edition.season}: no club code for FIBA's ${team[3]} (organisation ${team[1]}) in scripts/data/european-cup-clubs.json`);
    return [team[0], code];
  }));
  if (new Set(codeOf.values()).size !== codeOf.size) throw new Error(`${edition.season}: two clubs share a code`);
  // Every game a group-stage club played in the edition (its players' totals count them all), and the group stage's own.
  const own = games.filter(game => codeOf.has(game[3]) && codeOf.has(game[4]));
  const played = games.filter(game => codeOf.has(game[3]) || codeOf.has(game[4]));
  const regular = own.filter(game => PHASES[game[2]] === 'RS');
  const clubs = teams.map(team => {
    const mine = played.filter(game => game[3] === team[0] || game[4] === team[0]);
    const won = game => (game[3] === team[0] ? game[5] > game[6] : game[6] > game[5]);
    const groupGames = regular.filter(game => game[3] === team[0] || game[4] === team[0]);
    return { code: codeOf.get(team[0]), name: cleanName(team[3]), country: team[2] ?? null, wins: mine.filter(won).length, games: mine.length,
      regular: [groupGames.filter(won).length, groupGames.length], fiba: team[1] };
  }).sort((a, b) => a.code.localeCompare(b.code));

  const players = [];
  const totals = { fga: 0, fta: 0, oreb: 0, tov: 0, pts: 0, eff: 0, ast: 0, reb: 0, tpa: 0 };
  for (const row of playersOf(edition.players)) {
    const code = codeOf.get(row[COLUMN.team]);
    if (!code) continue;
    for (const key of Object.keys(totals)) totals[key] += row[COLUMN[key]] ?? 0;
    const gp = row[COLUMN.gp];
    if (!gp) continue;
    const id = row[COLUMN.player];
    const record = national.get(id);
    const position = GROUP[row[COLUMN.position]] ?? usualGroup(record?.positions ?? []);
    const per = key => round((row[COLUMN[key]] ?? 0) / gp);
    players.push([`F${id}`, cleanName(row[COLUMN.name]), code, position, null, nationalityOf(record, year),
      [gp, round((row[COLUMN.sec] ?? 0) / 60 / gp), per('pts'), per('reb'), per('ast'), per('tpa'), per('eff')]]);
  }
  players.sort((a, b) => a[2].localeCompare(b[2]) || b[6][0] * b[6][1] - a[6][0] * a[6][1] || a[0].localeCompare(b[0]));

  const teamGames = clubs.reduce((sum, club) => sum + club.games, 0);
  const possessions = totals.fga + 0.44 * totals.fta - totals.oreb + totals.tov;
  const scores = regular.flatMap(game => [game[5], game[6]]);
  // Points per possession from the box scores; pace from the clubs' games against each other, so pace × rating is the
  // points those games scored: FIBA's 1991/92 pages miss some players' rows (their totals give 82.0 points a team a game,
  // the scores 85.6).
  const rating = 100 * totals.pts / possessions;
  const ownScores = own.flatMap(game => [game[5], game[6]]);
  const pace = ownScores.reduce((sum, p) => sum + p, 0) / ownScores.length / (rating / 100);
  const margins = regular.map(game => Math.abs(game[5] - game[6]));
  const share = (list, test) => round(list.filter(test).length / list.length, 3);
  const regularWins = clubs.map(club => club.regular[0]);
  const league = {
    season: `E${ey}`,
    pace: round(pace), rating: round(rating),
    games: regular.length, points: round(scores.reduce((sum, p) => sum + p, 0) / scores.length),
    overtime: null,
    margin: round(margins.reduce((sum, m) => sum + m, 0) / margins.length), close: share(margins, m => m <= 3), blowouts: share(margins, m => m >= 20),
    homeWins: share(regular, game => game[5] > game[6]),
    clubs: clubs.length, bestWins: Math.max(...regularWins), worstWins: Math.min(...regularWins),
    pir: round(totals.eff / teamGames), ast: round(totals.ast / teamGames), reb: round(totals.reb / teamGames), tpa: round(totals.tpa / teamGames),
  };
  const name = year <= 1996 ? 'FIBA European League' : 'FIBA EuroLeague';
  return {
    source: {
      name, season: `E${ey}`, label: `${name} ${ey}-${String(year).slice(2)}`, provider: 'FIBA', edition: edition.event,
      url: `https://www.fiba.basketball/en/history/${competition.slug}/${edition.event}/teams`,
      terms: 'FIBA\'s history pages (scripts/data/fiba-history-sources.json): the rosters, box-score totals and results are facts, the ratings the game\'s own estimate',
    },
    league,
    clubs: clubs.map(({ fiba, ...club }) => ({ ...club, fiba })),
    players,
    games: own.slice().sort((a, b) => String(a[1]).localeCompare(String(b[1])) || a[0] - b[0])
      .map(game => [PHASES[game[2]], codeOf.get(game[3]), codeOf.get(game[4]), game[5], game[6], null, game[2] === 'F4' ? 1 : 0]),
  };
}

/** The snapshot's text: one club, player or game a line, as scripts/data/euroleague-seasons/'s others. */
function snapshotText(snapshot) {
  const line = value => JSON.stringify(value);
  const list = (key, rows) => ` ${line(key)}: [${rows.map(row => `\n  ${line(row)}`).join(',')}\n ]`;
  return `{\n ${line('source')}: ${line(snapshot.source)},\n ${line('league')}: ${line(snapshot.league)},\n${list('clubs', snapshot.clubs)},\n`
    + `${list('players', snapshot.players)},\n${list('games', snapshot.games)}\n}\n`;
}

/** Every snapshot this writes: `[{ file, text }]`, oldest first. */
export function europeanCupSnapshots(rootDir = root, clubs = null) {
  const facts = readFibaHistory(rootDir);
  const cup = facts['european-cup'];
  if (!cup) throw new Error('No scripts/data/fiba-history/european-cup.json: run npm run sync:fiba-history first');
  const clubOf = clubs ?? JSON.parse(readFileSync(clubsFile(rootDir), 'utf8')).clubs;
  const national = nationalRecords(facts);
  const out = [];
  for (const edition of cup.editions) {
    const year = seasonYearOf(edition);
    if (year < FIRST || year > LAST || !edition.players.length) continue;
    const snapshot = seasonSnapshot(edition, year, clubOf, national, cup.competition);
    out.push({ file: `E${year - 1}.json`, text: snapshotText(snapshot) });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

async function main() {
  const check = process.argv.includes('--check');
  for (const arg of process.argv.slice(2)) if (arg !== '--check') throw new Error(`Unknown option ${arg}`);
  const snapshots = europeanCupSnapshots(root);
  let differs = false;
  for (const { file, text } of snapshots) {
    const target = path.join(OUT, file);
    const old = existsSync(target) ? await readFile(target, 'utf8') : null;
    if (old === text) continue;
    if (check) { console.error(`${file} differs`); differs = true; } else await writeFile(target, text);
  }
  // A FIBA snapshot of a season no edition gives any more is stale.
  const ours = new Set(snapshots.map(snapshot => snapshot.file));
  for (const file of (await readdir(OUT)).filter(name => /^E19\d{2}\.json$/.test(name) && !ours.has(name))) {
    if (check) { console.error(`${file} is stale`); differs = true; } else await unlink(path.join(OUT, file));
  }
  if (check) {
    if (differs) process.exit(1);
    console.log(`Verified ${snapshots.length} snapshots`);
  } else console.log(`Wrote ${snapshots.length} snapshots: ${snapshots.map(s => s.file).join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

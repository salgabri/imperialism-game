// Build rugby union's earlier seasons, 1905/06 to 2024/25 but for the wars' (docs/design/rugby-union-history.md).
//
//   node scripts/build-rugby-union-seasons.mjs                 writes public/rugby-union/ru-<yyyy>.json,
//                                                              src/data/rugbyUnionSeasons.js, src/data/unionScoring.js,
//                                                              src/data/unionClubScoring.js and
//                                                              docs/design/rugby-union-seasons-audit.json
//   node scripts/build-rugby-union-seasons.mjs --check         builds every file and compares it byte for byte, writes nothing
//   node scripts/build-rugby-union-seasons.mjs --only=1975,1990 builds those seasons and prints their audits, writes nothing
//   node scripts/build-rugby-union-seasons.mjs --check --only=1975,1990   compares those seasons' files and audits alone
//
// Each season is built from the snapshots of its window (scripts/data/rugby-union-tests/<yyyy-yy>.json, node
// scripts/sync-rugby-union-tests.mjs): World Rugby's record of every Test of the nations a season can field, both team
// lists and every scorer, the season and the two before. scripts/lib/rugby-union-seasons.mjs's unionSeasonOf does the
// rest: the nations of real standing it fields, each player's position and rating from his selection and his tries, each
// nation moved toward its Tests, and the season's scoring, solved so that its nations score as its Tests did.
//
// The seasons from 2021/22, the first RugbyPass holds team sheets for, carry their clubs too ("The clubs"): the
// Premiership's, the Top 14's and the URC's of the season, from RugbyPass's team sheets and match stats
// (scripts/data/rugby-union-2021-25.json, node scripts/sync-rugby-union.mjs --earlier) as the built-in season's are,
// scripts/lib/rugby-union-club-seasons.mjs, with their own scoring, solved so its clubs score as its three leagues did.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { contentHash, serializeFootballSet } from '../src/data/footballSetBuild.js';
import { ROSTERS } from '../src/data/rosters.rugby-union.js';
import { buildTeam, fieldsRealSide, selectLineup } from '../src/data/teams.js';
import { RULES_TODAY, rugbyUnion, rugbyUnionStrength } from '../src/sports/rugbyUnion.js';
import { colourFor } from './lib/club-identity.mjs';
import { clubAuditOf, clubEntriesOf, clubSeasonsOf } from './lib/rugby-union-club-seasons.mjs';
import { BUILT_SEASONS, SNAPSHOT_FROM, ratedSeasonsOf, seasonName, spreadSeasonsOf } from './lib/rugby-union-history.mjs';
import { unionSeasonOf } from './lib/rugby-union-seasons.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const snapshotDir = path.join(root, 'scripts/data/rugby-union-tests');
const outDir = path.join(root, 'public/rugby-union');
const listingFile = path.join(root, 'src/data/rugbyUnionSeasons.js');
const scoringFile = path.join(root, 'src/data/unionScoring.js');
const auditFile = path.join(root, 'docs/design/rugby-union-seasons-audit.json');
const clubScoringFile = path.join(root, 'src/data/unionClubScoring.js');
const clubSnapshotFile = path.join(root, 'scripts/data/rugby-union-2021-25.json');
const clubSpecsFile = path.join(root, 'scripts/data/rugby-union-clubs.json');

const check = process.argv.includes('--check');
const onlyArg = process.argv.find(arg => arg.startsWith('--only='));
const only = onlyArg ? onlyArg.slice('--only='.length).split(',').map(Number) : null;

const snapshotFile = season => path.join(snapshotDir, `${season - 1}-${String(season).slice(2)}.json`);

/**
 * The level the eight best nations of every season play at: the built-in season's eight best's mean strength, each as the
 * game fields it (its own players, generated ones at the middle of their draw where they cannot fill a place).
 */
function anchorOf() {
  const middle = () => 0.5;
  const strengths = Object.keys(ROSTERS).filter(id => fieldsRealSide(id, rugbyUnion))
    .map(id => rugbyUnionStrength(selectLineup(buildTeam(id, middle, { id: 'rugby-union', rosters: ROSTERS })), RULES_TODAY))
    .sort((a, b) => b - a);
  if (strengths.length < 8) throw new Error('The built-in season fields fewer than eight nations');
  return strengths.slice(0, 8).reduce((sum, x) => sum + x, 0) / 8;
}

const CLUB_LABEL = 'Computed from World Rugby Test records and RugbyPass team sheets';

/**
 * Season `result` with its clubs (`club`, clubSeasonsOf's): the file's `clubs`, their source (`clubSource`, RugbyPass's)
 * and their counts, the audit's `clubs`. The nations stay as they are.
 */
function withClubs(result, club, snapshot) {
  const { source, nations, clubs: none, territory, coverage, ...head } = result.doc;
  if (none.length) throw new Error(`${head.id}: clubs twice`);
  const clubs = clubEntriesOf(club, colourFor);
  const [first, last] = [club.window.at(-1), club.window[0]];
  const clubSource = {
    provider: 'RugbyPass',
    edition: `RugbyPass's team sheets and match stats of ${first === last ? last : `${first} to ${last}`}: the Premiership, the Top 14, the United Rugby Championship, the European cups and the Tests`,
    compiler: 'computed by imperialism-game from RugbyPass\'s team sheets and match stats',
    url: 'https://www.rugbypass.com/', retrieved: snapshot.source.retrieved, method: 'computed', computed: true,
    metric: 'each player\'s share of his club\'s minutes, his Test minutes and his production (the Six Nations fantasy game\'s points) a game, '
      + `the season's at 3, ${first === last ? 'with no season before it held' : 'the two seasons before at 2 and 1'}`,
    conversion: 'Value: the three signals blended by how well each held from one season to the next'
      + `${first === last ? ' (2022/23\'s holds, as 2021/22 is the first season held)' : ''}. `
      + 'Rating: the value\'s rank within the position among the three leagues\' players, read off the built-in season\'s shape. '
      + 'Club: every player moved by one whole number, the best by one more, so that its matchday 23 plays at its results\' level, '
      + 'its Simple Rating System gap (its league\'s and the European cups\' games) taken at the reliability of the season\'s results, '
      + '÷ the season\'s points of margin a point of strength.',
  };
  result.doc = { ...head, label: CLUB_LABEL, source, clubSource, nations, clubs, territory,
    coverage: { ...coverage, clubs: clubs.length, clubPlayers: clubs.reduce((n, c) => n + c.squad.length, 0) } };
  result.audit.clubs = clubAuditOf(club);
  result.club = { id: head.id, target: club.target, scoring: club.scoring };
}

function listingModule(docs) {
  const rows = docs.map(doc => `  Object.freeze({ id: '${doc.id}', version: '${doc.version}', year: ${doc.year}, season: '${doc.season}', label: '${doc.label}' }),`);
  return `// GENERATED by scripts/build-rugby-union-seasons.mjs; do not edit.
// The built-in earlier rugby union seasons, newest first: each season's nations of real standing, every rating computed
// from World Rugby's record of their Tests (who was picked, where and how often, his tries, each nation's results). Each is
// public/rugby-union/<id>.json, loaded when a setup chooses it (src/engine/footballSets.js).
export const BUILT_IN_RUGBY_UNION_SEASONS = Object.freeze([
${rows.join('\n')}
]);
`;
}

function clubScoringModule(rows) {
  const figure = x => Number(x.toFixed(4));
  const lines = rows.map(({ id, target, scoring }) => `  '${id}': Object.freeze({ games: ${target.games}, points: ${figure(target.points)}, tries: ${figure(target.tries)}, `
    + `conversions: ${figure(target.conversions)}, penalties: ${figure(target.penalties)}, drops: ${figure(target.drops)},\n`
    + `    scoring: Object.freeze({ tries: ${scoring.tries}, penalties: ${scoring.penalties}, fieldGoals: ${scoring.fieldGoals}, `
    + `openFieldGoals: ${scoring.openFieldGoals}, conversions: ${scoring.conversions} }) }),`);
  return `// GENERATED by scripts/build-rugby-union-seasons.mjs; do not edit.
// Each earlier rugby union season with clubs (from 2021/22): its three leagues' games (\`games\` of them, the Premiership's,
// the Top 14's and the URC's), a team a game: points, tries, conversions a try, penalty goals and drop goals; and
// \`scoring\`, the match model's level that brings its clubs to them under the day's points and replacements, which its
// clubs play at (src/sports/rugbyUnion.js rulesIn), as its nations play at their Tests' (src/data/unionScoring.js).
export const UNION_CLUB_SCORING = Object.freeze({
${lines.join('\n')}
});
`;
}

function scoringModule(rows) {
  const figure = x => Number(x.toFixed(4));
  const lines = rows.map(({ id, target, scoring }) => `  '${id}': Object.freeze({ tests: ${target.tests}, points: ${figure(target.points)}, tries: ${figure(target.tries)}, `
    + `conversions: ${figure(target.conversions)}, penalties: ${figure(target.penalties)}, drops: ${figure(target.drops)},\n`
    + `    scoring: Object.freeze({ tries: ${scoring.tries}, penalties: ${scoring.penalties}, fieldGoals: ${scoring.fieldGoals}, `
    + `openFieldGoals: ${scoring.openFieldGoals}, conversions: ${scoring.conversions} }) }),`);
  return `// GENERATED by scripts/build-rugby-union-seasons.mjs; do not edit.
// Each earlier rugby union season's Tests, a team a game, between the nations it fields whose team lists and scorers World
// Rugby records (\`tests\` of them; the seasons before join a thin season's): its points, tries, conversions a try, penalty
// goals (a goal from a mark among them) and drop goals; and \`scoring\`, the match model's level that brings its nations
// to them under the day's points and replacements (src/sports/rugbyUnion.js rulesIn): the try rates' scale, the penalty
// goals, the late drop goals' share of today's chances and open play's drop goals, and its conversion rate.
export const UNION_SCORING = Object.freeze({
${lines.join('\n')}
});
`;
}

async function main() {
  const seasons = [...BUILT_SEASONS];
  const wanted = only ?? seasons;
  const needed = new Set(wanted.flatMap(season => spreadSeasonsOf(season).flatMap(ratedSeasonsOf)));
  const snapshots = new Map();
  for (const season of needed) {
    if (season < SNAPSHOT_FROM) throw new Error(`No snapshot before ${seasonName(SNAPSHOT_FROM)}`);
    const file = snapshotFile(season);
    if (!existsSync(file)) throw new Error(`${path.relative(root, file)} is missing: run node scripts/sync-rugby-union-tests.mjs`);
    snapshots.set(season, JSON.parse(await readFile(file, 'utf8')));
  }
  const anchor = anchorOf();
  // The seasons with clubs: those the RugbyPass snapshot holds.
  const clubSnapshot = JSON.parse(await readFile(clubSnapshotFile, 'utf8'));
  const clubSeasons = clubSeasonsOf(clubSnapshot, JSON.parse(await readFile(clubSpecsFile, 'utf8')), wanted);
  const built = [];
  for (const season of wanted) {
    const started = Date.now();
    const result = unionSeasonOf({ season, snapshots, anchor });
    if (clubSeasons.has(season)) withClubs(result, clubSeasons.get(season), clubSnapshot);
    result.doc.version = `${result.doc.id}-${contentHash(result.doc)}`;
    result.audit.version = result.doc.version;
    built.push(result);
    const nations = Object.keys(result.doc.nations).length;
    const clubs = result.doc.clubs.length ? `, ${result.doc.clubs.length} clubs` : '';
    console.log(`${result.doc.id}: ${nations} nations, ${result.doc.coverage.players} players${clubs} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    if (only && !check) console.log(JSON.stringify(result.audit, null, 1));
  }
  if (only && check) {
    const audits = JSON.parse(await readFile(auditFile, 'utf8'));
    const differ = built.filter(result => !existsSync(path.join(outDir, `${result.doc.id}.json`))
      || readFileSync(path.join(outDir, `${result.doc.id}.json`), 'utf8') !== serializeFootballSet(result.doc)
      || JSON.stringify(audits.find(row => row.id === result.doc.id)) !== JSON.stringify(result.audit)).map(result => result.doc.id);
    if (differ.length) {
      console.error(`${differ.length} season(s) differ from their build: ${differ.join(', ')}`);
      process.exit(1);
    }
    console.log(`Verified ${built.length} season(s) against their files and the audit.`);
    return;
  }
  if (only) return;

  const docs = built.map(result => result.doc).sort((a, b) => b.year - a.year);
  const files = new Map(built.map(result => [path.join(outDir, `${result.doc.id}.json`), serializeFootballSet(result.doc)]));
  files.set(listingFile, listingModule(docs));
  files.set(scoringFile, scoringModule(built.map(result => ({ id: result.doc.id, target: result.target, scoring: result.scoring }))));
  files.set(clubScoringFile, clubScoringModule(built.filter(result => result.club).map(result => result.club)));
  files.set(auditFile, `${JSON.stringify(built.map(result => result.audit), null, 1)}\n`);
  const stale = existsSync(outDir) ? (await readdir(outDir)).filter(name => /^ru-\d{4}\.json$/.test(name) && !files.has(path.join(outDir, name))) : [];

  if (check) {
    const differ = [];
    for (const [file, text] of files) if (!existsSync(file) || await readFile(file, 'utf8') !== text) differ.push(path.relative(root, file));
    differ.push(...stale.map(name => `public/rugby-union/${name} (no longer built)`));
    if (differ.length) {
      console.error(`${differ.length} file(s) differ from their build:\n  ${differ.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`Verified: all ${files.size} files match their build.`);
    return;
  }
  await mkdir(outDir, { recursive: true });
  for (const [file, text] of files) await writeFile(file, text);
  if (stale.length) throw new Error(`Delete the seasons no longer built: ${stale.join(', ')}`);
  console.log(`Wrote ${built.length} seasons, the listing, the scoring table and the audit.`);
}

await main();

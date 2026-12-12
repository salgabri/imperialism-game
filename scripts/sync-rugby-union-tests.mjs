// Snapshot rugby union's Tests for the earlier seasons (docs/design/rugby-union-history.md) from World Rugby's match
// database (scripts/lib/world-rugby.mjs): every men's fifteens game of every year listed, every side met in them looked up
// (a country's side or not), then the nations any season can field worked out from the Tests' results (scripts/lib/
// rugby-union-history.mjs `candidatesOf`), and the summary of every Test of theirs (and of the British and Irish Lions')
// in the seasons the built seasons read, with both team lists and every score. Each reply's part read is cached in the
// ignored data-src/rugby-union-tests/ (years/, teams/, games/), so a rerun reads the cache instead of the service; only
// the snapshots are committed.
//
// Usage: node scripts/sync-rugby-union-tests.mjs [--fetch] [--refresh-years=<from>]
//   --fetch                 download whatever the cache lacks, then write the snapshot
//   --refresh-years=<year>  list that year's games and every later year's again (finished games are never fetched again)
// Without --fetch the sync reads the cache alone and stops on anything missing.
// Output: scripts/data/rugby-union-tests/<season>.json (committed; 1900-01.json is 1900/01), one a season from 1900/01, the
// wars' seasons among them, read by scripts/build-rugby-union-seasons.mjs.
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { politeFetch } from './lib/polite-fetch.mjs';
import { WORLD_RUGBY_SITE, summaryOf, summaryUrl, teamOf, teamUrl, yearPageOf, yearUrl } from './lib/world-rugby.mjs';
import {
  candidatesOf, LAST_SEASON, SNAPSHOT_FROM, seasonName, seasonSnapshotOf, seasonSnapshotText, sidesOf, TEST_FROM, TEST_TO, testsOf, testSidesOf,
} from './lib/rugby-union-history.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cacheDir = path.join(root, 'data-src/rugby-union-tests');
const outputDir = path.join(root, 'scripts/data/rugby-union-tests');
/** A season's snapshot file: 1975 → 1974-75.json. */
export const snapshotFile = season => `${seasonName(season).replace('/', '-')}.json`;
const args = process.argv.slice(2);
const FETCH = args.includes('--fetch');
const REFRESH_FROM = Number(args.find(arg => arg.startsWith('--refresh-years='))?.split('=')[1] ?? Infinity);
// Two workers, each a request at a time and a pause after each: about three requests a second.
const WORKERS = 2, PAUSE_MS = 600;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const log = (url, status) => appendFile(path.join(cacheDir, 'FETCH-LOG.tsv'), `${new Date().toISOString()}\t${status}\t${url}\n`);

async function cached(file, fetchIt, { refresh = false } = {}) {
  const at = path.join(cacheDir, file);
  if (existsSync(at) && !refresh) return JSON.parse(await readFile(at, 'utf8'));
  if (!FETCH) throw new Error(`${file} is not cached: run with --fetch`);
  const value = await fetchIt();
  await mkdir(path.dirname(at), { recursive: true });
  await writeFile(at, `${JSON.stringify(value)}\n`);
  return value;
}

async function request(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await politeFetch(url);
      await log(url, response.status);
      if (response.ok) {
        const value = await response.json();
        await sleep(PAUSE_MS);
        return value;
      }
      await response.body?.cancel().catch(() => {});
      if (response.status === 404 || attempt >= 4) throw Object.assign(new Error(`HTTP ${response.status} for ${url}`), { status: response.status });
    } catch (error) {
      if (error.fatal || error.status === 404 || attempt >= 4) throw error;
      console.warn(`  ${url}: ${error.message}; again in ${attempt * 10} s`);
    }
    await sleep(attempt * 10_000);
  }
}

/** Run `work` over `items`, WORKERS at a time, logging progress every `every`. */
async function pool(items, work, label, every = 100) {
  const queue = items.slice();
  let done = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      try {
        await work(item);
      } catch (error) {
        console.warn(`  ${label} ${item}: ${error.message}`);
      }
      if (++done % every === 0) console.log(`  ${label}: ${done} of ${items.length}`);
    }
  }));
}

/** A year's games, every page of them. */
const yearGames = year => cached(`years/${year}.json`, async () => {
  const first = yearPageOf(await request(yearUrl(year, 0)));
  const games = [...first.games];
  for (let page = 1; page < first.pages; page++) games.push(...yearPageOf(await request(yearUrl(year, page))).games);
  return games;
}, { refresh: year >= REFRESH_FROM });

async function main() {
  await mkdir(cacheDir, { recursive: true });
  const years = Array.from({ length: TEST_TO - TEST_FROM + 1 }, (_, i) => TEST_FROM + i);
  const listed = new Map();
  for (const year of years) {
    if (!FETCH && !existsSync(path.join(cacheDir, `years/${year}.json`))) throw new Error(`years/${year}.json is not cached: run with --fetch`);
    listed.set(year, await yearGames(year));
  }
  const games = [...listed.values()].flat();
  console.log(`${games.length} games listed, ${TEST_FROM}–${TEST_TO}`);

  // Every side met, looked up once.
  const sideIds = [...new Set(games.flatMap(game => game.sides.map(side => side[0])))];
  const missingTeams = sideIds.filter(id => !existsSync(path.join(cacheDir, `teams/${id}.json`)));
  console.log(`${sideIds.length} sides, ${missingTeams.length} to look up`);
  if (missingTeams.length && !FETCH) throw new Error(`${missingTeams.length} teams are not cached: run with --fetch`);
  // A side the service no longer holds (a game listing team 0) is kept as one with no type: no country's side.
  await pool(missingTeams, id => cached(`teams/${id}.json`, async () => {
    try {
      return teamOf(await request(teamUrl(id)));
    } catch (error) {
      if (error.status === 404) return { id, name: null, type: null, country: null, code: null };
      throw error;
    }
  }), 'teams');
  const teams = {};
  for (const id of sideIds) {
    const at = path.join(cacheDir, `teams/${id}.json`);
    if (existsSync(at)) teams[id] = JSON.parse(await readFile(at, 'utf8'));
  }

  // The nations any season can field, from the Tests' results alone, and the Tests of theirs the seasons read.
  const tests = testsOf(games, teams);
  const sides = sidesOf(games, teams);
  const candidates = candidatesOf(tests, sides);
  console.log(`${tests.length} Tests; ${candidates.length} nations a season can field: ${candidates.join(', ')}`);
  const read = testSidesOf(tests, sides, candidates);
  const missing = read.filter(test => !existsSync(path.join(cacheDir, `games/${test.id}.json`)));
  console.log(`${read.length} of their Tests from ${seasonName(SNAPSHOT_FROM)}, ${missing.length} to download`);
  if (missing.length && !FETCH) throw new Error(`${missing.length} games are not cached: run with --fetch`);
  await pool(missing.map(test => test.id), id => cached(`games/${id}.json`, async () => summaryOf(await request(summaryUrl(id)))), 'games', 250);
  const summaries = {};
  for (const test of read) {
    const at = path.join(cacheDir, `games/${test.id}.json`);
    if (existsSync(at)) summaries[test.id] = JSON.parse(await readFile(at, 'utf8'));
  }
  const days = (await readFile(path.join(cacheDir, 'FETCH-LOG.tsv'), 'utf8')).split('\n').filter(Boolean).map(line => line.slice(0, 10)).sort();
  const source = {
    provider: 'World Rugby', url: WORLD_RUGBY_SITE, retrieved: days.at(-1), read: [days[0], days.at(-1)],
    terms: 'the match service world.rugby reads its results from has no robots.txt (404), and world.rugby\'s own robots.txt allows every agent everything',
  };
  await mkdir(outputDir, { recursive: true });
  const written = new Set();
  let withLists = 0, players = 0;
  for (let season = SNAPSHOT_FROM; season <= LAST_SEASON; season++) {
    const snapshot = seasonSnapshotOf({ season, tests: tests.filter(test => test.season === season), sides, summaries, candidates, source });
    await writeFile(path.join(outputDir, snapshotFile(season)), seasonSnapshotText(snapshot));
    written.add(snapshotFile(season));
    withLists += snapshot.tests.filter(row => row[7] || row[8]).length;
    players += Object.keys(snapshot.players).length;
  }
  for (const file of await readdir(outputDir)) if (!written.has(file)) await unlink(path.join(outputDir, file));
  console.log(`Wrote ${written.size} seasons to ${path.relative(root, outputDir)}: ${withLists} Tests with team lists, ${players} player-seasons`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

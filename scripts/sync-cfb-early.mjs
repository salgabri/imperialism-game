// Snapshot the college football seasons before 2004 (docs/design/college-football.md, "Seasons before 2004") into
// scripts/data/cfb-seasons/<season>.json (committed), beside the computed seasons 2004–2025 of scripts/sync-cfb-seasons.mjs,
// for scripts/build-cfb-seasons.mjs to build.
//
// No source rates or even lists every player of these seasons, so a season fields only the schools whose real players
// the sources name in full. Each major school's players of a season are named by:
// - its Wikipedia team-season article: the roster (each player's position and class) and depth chart its editors give;
// - Wikipedia's yearly All-America and all-conference team pages: each honoured player's position and school;
// - Pro Football Archives' team-season pages: every NFL (and AFL) draft pick's college and position, and every pro
//   roster's players with their college, the undrafted among them too.
// A draft pick of year D played for his college in the seasons before D (the three before it to 1971, when freshmen could
// not play varsity football; the four before it from 1972), a pro roster's undrafted player likewise before his first
// season; an article's roster, where it lists the season's squad in full, keeps only those it names. A school fields the
// season when its named players fill the lineup of the day (scripts/lib/cfb-early.mjs EARLY_FORMATION) short of at most
// two places and number the game's lineup or more (MIN_SQUAD); its squad is then its named players, none invented. The
// others are left out, as College Football 27 leaves out every school below the FBS, and so is a season that fields
// fewer than MIN_SCHOOLS schools.
//
// Each player's value is what his class, his draft pick (or pro career) and his honours of the season say, on College
// Football 27's scale (EARLY_VALUES, fitted by --tune on the computed seasons 2004–2008); each fielded school's best at
// each position are ranked across the season as the best of every major school's full depth (scripts/lib/cfb-history.mjs
// rateSeason), and read off College Football 27's ratings at that position. Each school then moves toward its results, as
// the later seasons do: its Simple Rating System over every game between two major schools of the season (James Howell's
// scores), the margin the match model gives a point of played strength under the season's rules, and a whole-number move
// of its players. The level of the whole major-college field is held at the computed seasons' own (their mean played
// strength, 2004–2008), so that a school stands as far above an average major school as its results put it.
//
// The sources stay in the gitignored data-src/cfb-early/, each group pinned by the SHA-256 of its files' list
// (scripts/data/cfb-early-sources.json):
//   jhowell/          https://jhowell.net/cf/scores/ (byname.htm and every school's page)
//   pfa/<year>/       https://www.profootballarchives.com/ (each year's NFL and AFL index and team-season pages)
//   wikipedia/        English Wikipedia's All-America and all-conference team pages (from their categories)
//   wikipedia-teams/  English Wikipedia's team-season articles of Howell's major schools (from each season's category),
//                     gzipped, and titles.json, the articles and the school and season each is
//   wikipedia-stadiums/  English Wikipedia's page of each stadium those articles name as a school's home (its place)
//   ncaa/FBS.pdf      the NCAA's FBS records book (its yearly scoring trends: npm run build:college-scoring)
//
// Each fielded school plays, on its season's era map, at the stadium its season's article has most of its home games at
// (its schedule's sites; its infobox's first stadium where the schedule names none), placed from that stadium's page:
// --manifest writes scripts/data/cfb-seasons.json's seasons, its era maps of these seasons and its venue eras for them.
//
// Usage: node scripts/sync-cfb-early.mjs [--season=<year>] [--check] [--fetch[=<group>]] [--pin] [--tune] [--coverage] [--manifest]
//   --season    one season only
//   --check     rebuild the snapshots and compare them byte for byte; writes nothing
//   --fetch     download what data-src/cfb-early/ lacks (every group, or the one named)
//   --pin       pin every group's files as they now stand
//   --tune      fit the value table again on 2004–2008 and print it beside EARLY_VALUES
//   --coverage  each season's schools by how short of the lineup of the day their named players leave them
//   --manifest  the manifest's seasons, era maps and venue eras of these seasons, from their snapshots (--check compares)
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { politeFetch } from './lib/polite-fetch.mjs';
import {
  draftListOf, EARLY_FORMATION, EARLY_VALUES, earlyValue, headingPosition, MAX_EARLY_GAPS, mergePeople, nameKey, parseHonours,
  parseHowellIndex, parseHowellTeam, parseNcaaTrends, parseTeamArticle, placePeople, proRosterOf, rosterPosition, schoolOf,
  seasonGames, HONOUR_LEVELS, draftBand, homeStadiumOf, infoboxStadiumOf, kmBetween, scheduleOf, stadiumPageOf,
} from './lib/cfb-early.mjs';
import { DEPTH, POSITIONS, rateSeason, looseConferences, srsHoldingLooseConferences } from './lib/cfb-history.mjs';
import { clubMoveOf, mean, ratingsOf, referenceOf, resultsTargets, srsOf } from './lib/computed-ratings.mjs';
import { FORMATION, POSITION_OF, shortOf, squadOf } from './lib/nfl.mjs';
import { marginPerPoint, playedStrength } from './sync-cfb-seasons.mjs';
import * as college from '../src/sports/collegeFootball.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcDir = path.join(root, 'data-src/cfb-early');
const pinsFile = path.join(root, 'scripts/data/cfb-early-sources.json');
const outDir = path.join(root, 'scripts/data/cfb-seasons');
const manifestFile = path.join(root, 'scripts/data/cfb-seasons.json');
const teamsFile = path.join(root, 'scripts/data/cfb-teams.json');
const referenceFile = path.join(root, 'scripts/data/college-football-27.json');
const trendsFile = path.join(root, 'scripts/data/cfb-early/ncaa-trends.json');
const SPORT = 'college-football';

/** The seasons before 2004 that field schools: from 1962, the first season Wikipedia lists its team articles by. */
export const EARLY_FIRST = 1962;
export const EARLY_LAST = 2003;
export const EARLY_SEASONS = Object.freeze(Array.from({ length: EARLY_LAST - EARLY_FIRST + 1 }, (_, i) => EARLY_FIRST + i));
/** The computed seasons whose mean played strength holds the earlier seasons' major-college field. */
const LEVEL_SEASONS = Object.freeze([2004, 2005, 2006, 2007, 2008]);
/**
 * The computed seasons the value table is fitted on, 2004–2008: their players' classes run from freshmen to graduates,
 * and every draft and pro season of theirs in the four years after is in the sources (Pro Football Archives to 2012).
 */
export const TUNING_SEASONS = Object.freeze([2004, 2005, 2006, 2007, 2008]);
/** The fewest named players a school fields: the game's lineup (scripts/lib/nfl.mjs FORMATION), which a season's loader asks of every squad. */
export const MIN_SQUAD = Object.values(FORMATION).reduce((t, n) => t + n, 0);
/**
 * The fewest schools a season fields to be offered: below it the season is no campaign of its day, only a few of its
 * schools (1962 and 1963 field three each), and its snapshot is not written.
 */
export const MIN_SCHOOLS = 8;
/** An article roster of at least this many players lists the season's squad in full. */
export const FULL_ROSTER = 50;
/** The first season freshmen could play varsity football (the NCAA's rule of 1972). */
export const FRESHMEN_FROM = 1972;

// ---------- the sources ----------

const GROUPS = Object.freeze({
  howell: { dir: 'jhowell', match: /^[^/]+\.htm$/, url: 'https://jhowell.net/cf/scores/' },
  pfa: { dir: 'pfa', match: /^\d{4}\/\d{4}(nfl|afl)[a-z]*\.html$/, url: 'https://www.profootballarchives.com/' },
  honours: { dir: 'wikipedia', match: /^\d{4}_All[^/]*\.html$/, url: 'https://en.wikipedia.org/wiki/Category:All-America_college_football_teams' },
  articles: { dir: 'wikipedia-teams', match: /^(\d{4}_[^/]*\.html\.gz|titles\.json)$/, url: 'https://en.wikipedia.org/wiki/' },
  stadiums: { dir: 'wikipedia-stadiums', match: /^[^/]+\.html\.gz$/, url: 'https://en.wikipedia.org/wiki/' },
  ncaa: { dir: 'ncaa', match: /^FBS\.pdf$/, url: 'https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/football_records/FBS.pdf' },
});
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** A group's files under data-src/cfb-early/<dir>/, relative, sorted. */
function groupFiles(group) {
  const dir = path.join(srcDir, GROUPS[group].dir);
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = rel => {
    for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const file = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(file);
      else if (GROUPS[group].match.test(file)) out.push(file);
    }
  };
  walk('');
  return out.sort();
}
/** A group's digest: the SHA-256 of its files' list, each "<file>\t<SHA-256>". */
function groupDigest(group) {
  const files = groupFiles(group);
  const list = files.map(file => `${file}\t${sha256(readFileSync(path.join(srcDir, GROUPS[group].dir, file)))}\n`).join('');
  return { files: files.length, sha256: sha256(list) };
}

let pins = null;
/** Set CFB_EARLY_UNPINNED=1 to read data-src/cfb-early/ as it stands, while a fetch is still filling it (never for a snapshot to commit). */
const UNPINNED = process.env.CFB_EARLY_UNPINNED === '1';
function verified(group) {
  if (UNPINNED) return path.join(srcDir, GROUPS[group].dir);
  pins ??= JSON.parse(readFileSync(pinsFile, 'utf8'));
  const pin = pins.groups[group];
  const now = groupDigest(group);
  if (now.files !== pin.files || now.sha256 !== pin.sha256) {
    throw new Error(`data-src/cfb-early/${GROUPS[group].dir}/ is not the pinned ${group} (${now.files} files, ${now.sha256.slice(0, 12)}; pinned ${pin.files}, ${pin.sha256.slice(0, 12)}): --fetch, or --pin if it changed on purpose`);
  }
  return path.join(srcDir, GROUPS[group].dir);
}

// ---------- reading them, once ----------

const memo = new Map();
const once = (key, make) => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key); };

/** Howell's schools: `{ index: [{ page, name, seasons }], pages: Map page → parsed seasons }`. */
const howell = () => once('howell', () => {
  const dir = verified('howell');
  const index = parseHowellIndex(readFileSync(path.join(dir, 'byname.htm'), 'latin1'), 2025);
  const pages = new Map(index.map(entry => [entry.page, parseHowellTeam(readFileSync(path.join(dir, entry.page), 'latin1'))]));
  return { index, pages };
});

/** Every draft pick `{ draft, league, overall, name, pos, college, pid }` and every pro `{ pid, name, positions, college, first, age, seasons }`. */
const pros = () => once('pfa', () => {
  const dir = verified('pfa');
  const picks = [], players = new Map();
  for (const file of groupFiles('pfa')) {
    const [year, name] = file.split('/');
    const league = name.slice(4, 7);
    if (name === `${year}${league}.html`) continue;
    const html = readFileSync(path.join(dir, file), 'latin1');
    for (const pick of draftListOf(html)) picks.push({ draft: Number(year), league, ...pick });
    for (const row of proRosterOf(html)) {
      const had = players.get(row.pid);
      if (!had) players.set(row.pid, { ...row, first: Number(year), positionCounts: Object.fromEntries(row.positions.map(p => [p, 1])) });
      else {
        for (const p of row.positions) had.positionCounts[p] = (had.positionCounts[p] ?? 0) + 1;
        if (Number(year) < had.first) Object.assign(had, { first: Number(year), age: row.age, college: row.college || had.college });
        if (!had.college && row.college) had.college = row.college;
      }
    }
  }
  return { picks, players };
});

/** Honours by season: Map `${season}|${Howell name}` → `[{ name, position, honour }]`. */
const honours = () => once('honours', () => {
  const dir = verified('honours');
  const out = new Map();
  for (const file of groupFiles('honours')) {
    const season = Number(file.slice(0, 4));
    const level = /^\d{4}_All-America/.test(file) ? 0 : 1;
    for (const sel of parseHonours(readFileSync(path.join(dir, file), 'utf8'))) {
      const school = schoolOf(sel.school), position = headingPosition(sel.section, sel.heading);
      if (!school || !position) continue;
      const key = `${season}|${school}`;
      if (!out.has(key)) out.set(key, []);
      out.get(key).push({ name: sel.name, position, honour: level });
    }
  }
  return out;
});

/** Team-season articles: Map `${season}|${Howell name}` → `{ title, roster, depth }`. */
const articles = () => once('articles', () => {
  const dir = verified('articles');
  const titles = JSON.parse(readFileSync(path.join(dir, 'titles.json'), 'utf8'));
  const out = new Map();
  for (const { title, year, school } of titles) {
    const file = path.join(dir, articleFile(title));
    if (!existsSync(file)) { if (UNPINNED) continue; throw new Error(`No article ${title}`); }
    const html = gunzipSync(readFileSync(file)).toString('utf8');
    out.set(`${year}|${school}`, { title, revision: Number(/"wgRevisionId":(\d+)/.exec(html)?.[1]) || null, ...parseTeamArticle(html),
      home: homeStadiumOf(scheduleOf(html)) ?? infoboxStadiumOf(html) });
  }
  return out;
});
/**
 * A stadium's page (wikipedia-stadiums/), by the article a team article links: Map article → `{ title, revision, home }`.
 * A link to no page (Butler Stadium's) has none; a school that fields at such a stadium is a problem of venuesOfSeasons.
 */
const stadiums = () => once('stadiums', () => {
  const dir = verified('stadiums');
  const out = new Map();
  for (const article of new Set([...articles().values()].map(a => a.home?.stadium).filter(Boolean))) {
    const file = path.join(dir, stadiumFile(article));
    if (existsSync(file)) out.set(article, stadiumPageOf(gunzipSync(readFileSync(file)).toString('utf8')));
  }
  return out;
});
export const stadiumFile = article => `${article.replace(/[^A-Za-z0-9.&()'-]+/g, '_')}.html.gz`;
export const articleFile = title => `${title.replace(/[^A-Za-z0-9.&()'-]+/g, '_')}.html.gz`;

const PRO_GROUPS = Object.freeze({
  OL: ['LOT', 'ROT', 'OT', 'LOG', 'ROG', 'OG', 'C', 'OL', 'LT', 'RT', 'LG', 'RG', 'T', 'G'], DL: ['LDE', 'RDE', 'DE', 'LDT', 'RDT', 'DT', 'NT', 'MG', 'NG', 'UT', 'DL', 'RE', 'LE'],
  LB: ['LLB', 'RLB', 'MLB', 'LB', 'LILB', 'RILB', 'ROLB', 'LOLB', 'SLB', 'WLB', 'OLB', 'ILB', 'JLB', 'BLB'], CB: ['RCB', 'LCB', 'CB', 'NB'],
  S: ['SS', 'FS', 'S', 'WS'], RB: ['RB', 'HB', 'FB', 'HBK', 'TB', 'UBK'], WR: ['WR', 'FL', 'SE'], TE: ['TE'], QB: ['QB'], K: ['K', 'PK'],
});
const PRO_GROUP = Object.fromEntries(Object.entries(PRO_GROUPS).flatMap(([group, codes]) => codes.map(code => [code, group])));
/** A pro's position as the game's, the one his pro seasons list most (null for a punter's). */
const proPosition = player => {
  const by = {};
  for (const [code, n] of Object.entries(player?.positionCounts ?? {})) if (PRO_GROUP[code]) by[PRO_GROUP[code]] = (by[PRO_GROUP[code]] ?? 0) + n;
  return Object.entries(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
};
/** A draft pick's college position: the draft's where it is one of the game's, else the pro position it may have been. */
function draftPosition(pick, players) {
  const listed = rosterPosition(pick.pos.split(/[-/]/)[0].replace('?', ''));
  if (!Array.isArray(listed)) return listed;
  const pro = proPosition(players.get(pick.pid));
  return pro && listed.includes(pro) ? pro : listed;
}

// ---------- the game's schools ----------

const teams = () => once('teams', () => JSON.parse(readFileSync(teamsFile, 'utf8')).teams);
const manifest = () => once('manifest', () => JSON.parse(readFileSync(manifestFile, 'utf8')));
/** The game's id of each Howell school it has: the built-in season's and the manifest's `schools`. */
const gameIds = () => once('ids', () => {
  const out = new Map();
  for (const [id, school] of [...Object.entries(teams()), ...Object.entries(manifest().schools ?? {})]) {
    const name = schoolOf(school.howell ?? school.name);
    if (out.has(name)) throw new Error(`${id} and ${out.get(name)} are both ${name}`);
    out.set(name, id);
  }
  return out;
});
/** A school's id in a season's games: the game's, else Howell's name marked as his. */
const idOf = name => gameIds().get(name) ?? `howell:${name}`;

/** Howell's conference names as the game shows them. */
export const CONFERENCES = Object.freeze({
  'MWC': 'Mountain West', 'WAC': 'WAC', 'Independent': 'Independent', 'MAC': 'MAC', 'CUSA': 'Conference USA', 'SEC': 'SEC', 'SWAC': 'SWAC',
  'Southern': 'Southern', 'Pac 10': 'Pac-10', 'Border': 'Border', 'SWC': 'Southwest', 'Sun Belt': 'Sun Belt', 'Big West': 'Big West',
  'Southland': 'Southland', 'Big 12': 'Big 12', 'Big East': 'Big East', 'Skyline': 'Skyline', 'Ivy': 'Ivy League', 'Pac 8': 'Pac-8',
  'AAWU': 'AAWU', 'MVC': 'Missouri Valley', 'ACC': 'ACC', 'Big 8': 'Big Eight', 'Big 7': 'Big Seven', 'PCAA': 'PCAA', 'Big Ten': 'Big Ten',
});

/** College Football 27's ratings at each position, each school's best DEPTH, ascending (as scripts/sync-cfb-seasons.mjs reads them). */
const reference = () => once('reference', () => {
  const snapshot = JSON.parse(readFileSync(referenceFile, 'utf8'));
  const byPosition = Object.fromEntries(POSITIONS.map(p => [p, new Map()]));
  for (const [, , team, listed, overall] of snapshot.players) {
    const position = POSITION_OF[listed];
    if (!position) continue;
    if (!byPosition[position].has(team)) byPosition[position].set(team, []);
    byPosition[position].get(team).push(overall);
  }
  return { reference: Object.fromEntries(POSITIONS.map(p => [p, referenceOf([...byPosition[p].values()], DEPTH[p])])), source: snapshot.source };
});

// ---------- a season's games ----------

/** Season `s`'s major schools (Howell's), its games between two of them and each school's conference. */
function gamesOf(s) {
  return once(`games ${s}`, () => {
    const { index, pages } = howell();
    const majors = index.filter(entry => entry.seasons.includes(s));
    const schools = new Map(majors.map(entry => [entry.page, idOf(entry.name)]));
    const { games, notes } = seasonGames(pages, schools, s);
    const conference = new Map(), names = new Map();
    for (const entry of majors) {
      const season = pages.get(entry.page).find(x => x.year === s);
      const label = CONFERENCES[season?.conference ?? 'Independent'];
      if (!label) throw new Error(`${s} ${entry.name}: no game name for Howell's conference ${season?.conference}`);
      conference.set(idOf(entry.name), label);
      names.set(idOf(entry.name), entry.name);
    }
    return { majors: majors.map(entry => entry.name), games, notes, conferenceOf: id => conference.get(id), names };
  });
}

// ---------- a season's players ----------

/**
 * A school's people of season `s` (mergePeople): its article's roster and depth chart, its honours, its draft picks and
 * pro players of the years they played for it, each with the facts that value him. `full`: whether the article lists the
 * squad in full, when a draft pick or pro it does not name is left out (he was not on the squad that season).
 */
function peopleOf(s, name) {
  const article = articles().get(`${s}|${name}`);
  const entries = [];
  for (const p of article?.roster ?? []) entries.push({ name: p.name, position: p.position !== undefined ? p.position : rosterPosition(p.pos), year: p.year, source: 'roster' });
  for (const p of article?.depth ?? []) entries.push({ name: p.name, position: rosterPosition(p.slot.replace(/\d+$/, '')), depth: p.rank, source: 'depth' });
  for (const h of honours().get(`${s}|${name}`) ?? []) entries.push({ name: h.name, position: h.position, honour: h.honour, source: 'honours' });
  const span = s >= FRESHMEN_FROM ? 4 : 3;
  const { picks, players } = pros();
  const drafted = new Set();
  for (const pick of picks) {
    if (schoolOf(pick.college) !== name || pick.draft <= s || pick.draft > s + span) continue;
    if (pick.pid) drafted.add(pick.pid);
    entries.push({ name: pick.name, position: draftPosition(pick, players), pick: pick.overall, year: 4 - (pick.draft - 1 - s), source: 'draft' });
  }
  for (const player of players.values()) {
    if (drafted.has(player.pid) || picks.length === 0 || schoolOf(player.college) !== name) continue;
    if (draftedPids().has(player.pid)) continue;
    const last = player.first - 1 - Math.max(0, (player.age ?? 23) - 24);
    if (s > last || s <= last - span) continue;
    entries.push({ name: player.name, position: proPosition(player), pro: true, year: 4 - (last - s), source: 'pro' });
  }
  const full = (article?.roster.length ?? 0) >= FULL_ROSTER;
  const people = mergePeople(entries.filter(e => e.position != null), { closed: full ? e => e.source === 'draft' || e.source === 'pro' : null });
  return { people, full, article: article?.title ?? null };
}
const draftedPids = () => once('drafted', () => new Set(pros().picks.map(p => p.pid).filter(Boolean)));

/**
 * Season `s`'s schools by what their named players fill: `{ fielded: [{ name, id, people, short }], left: [...] }`. A
 * school plays when its people fill EARLY_FORMATION short of at most MAX_EARLY_GAPS places, number at least MIN_SQUAD and
 * the game has it.
 */
function fieldOf(s) {
  const { majors } = gamesOf(s);
  const fielded = [], left = [];
  for (const name of majors) {
    const { people, full, article } = peopleOf(s, name);
    for (const p of people) p.value = earlyValue(p);
    const short = placePeople(people);
    const gaps = Object.values(short).reduce((t, n) => t + n, 0);
    const entry = { name, id: idOf(name), people, short, gaps, full, article };
    if (gaps <= MAX_EARLY_GAPS && people.length >= MIN_SQUAD && gameIds().has(name)) fielded.push(entry);
    else left.push(entry);
  }
  return { fielded, left };
}

/**
 * The conferences season `games` leave loose (looseConferences) whose schools the game has none of: their games link
 * them to no school that plays, so the SRS leaves them apart.
 */
export function apartConferences(games, conferenceOf) {
  const members = new Map();
  for (const g of games) for (const id of [g.home, g.away]) {
    const c = conferenceOf(id);
    if (c && c !== 'Independent') (members.get(c) ?? members.set(c, new Set()).get(c)).add(id);
  }
  return looseConferences(games, conferenceOf).map(entry => entry.conference)
    .filter(c => [...members.get(c) ?? []].every(id => id.startsWith('howell:'))).sort();
}

// ---------- the snapshot ----------

const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
const recordOf = (id, games) => {
  let w = 0, l = 0, t = 0, pf = 0, pa = 0;
  for (const g of games) {
    if (g.home !== id && g.away !== id) continue;
    const us = g.home === id ? g.homeScore : g.awayScore, them = g.home === id ? g.awayScore : g.homeScore;
    pf += us; pa += them;
    if (us > them) w++; else if (us < them) l++; else t++;
  }
  return { record: t ? `${w}–${l}–${t}` : `${w}–${l}`, for: pf, against: pa, games: w + l + t };
};
/** A player's evidence as the snapshot lists it: 'R' a roster, 'C' a depth chart, 'D23' his best draft pick, 'P' a pro roster, 'A'/'H' an All-America or all-conference honour. */
const evidenceOf = p => [p.sources.includes('roster') ? 'R' : '', p.sources.includes('depth') ? 'C' : '', p.pick != null ? `D${p.pick}` : '',
  p.pro && p.pick == null ? 'P' : '', p.honour === 0 ? 'A' : p.honour === 1 ? 'H' : ''].filter(Boolean).join(' ');

/** The computed seasons' level: their mean played strength (their snapshots' `conversion.move.mean`), 2004–2008. */
const levelOf = () => once('level', () => rounded(mean(LEVEL_SEASONS.map(year =>
  JSON.parse(readFileSync(path.join(outDir, `${year}.json`), 'utf8')).conversion.move.mean)), 3));

async function snapshotOf(s) {
  const { majors, games, notes, conferenceOf, names } = gamesOf(s);
  const { fielded, left } = fieldOf(s);
  if (!fielded.length) throw new Error(`${s}: no school fields a squad`);
  // The rating: each fielded school's people, ranked at each position as the best of every major school's full depth.
  let nextId = 0;
  const players = fielded.flatMap(f => f.people.map(p => ({ id: nextId++, name: p.name, position: p.position, school: f.id, value: p.value,
    exp: p.year ?? 3, grade: null, person: p })));
  const { reference: ref, source: referenceSource } = reference();
  const { rated, population } = rateSeason(players, ref, ratingsOf, { schools: majors.length });
  const pools = {}, gaps = {};
  for (const f of fielded) {
    const pool = rated.filter(p => p.school === f.id).map(p => ({ name: p.name, pos: p.position, rating: p.rating, id: p.id }));
    const short = shortOf(pool);
    if (Object.keys(short).length) gaps[f.id] = short;
    pools[f.id] = squadOf(pool, `${s} ${f.name}`, { gaps: short, sport: SPORT }).squad;
  }
  // The move: the SRS of every game between two major schools (a conference the games leave loose held toward its level
  // in the seasons either side), m under the season's rules, the level the computed seasons' field.
  const ids = fielded.map(f => f.id).sort();
  // A conference the games leave loose whose schools the game has none of (the Ivy League, which met only its own and
  // smaller colleges) is left apart: no game links its level to the rest. Any other loose conference is held toward its
  // level in the seasons either side, as the later seasons' are.
  const apart = apartConferences(games, conferenceOf);
  const counted = games.filter(g => !apart.includes(conferenceOf(g.home)) && !apart.includes(conferenceOf(g.away)));
  const loose = looseConferences(counted, conferenceOf);
  let srs, held = [];
  if (!loose.length) srs = srsOf(counted);
  else ({ srs, loose: held } = srsHoldingLooseConferences(counted, conferenceOf, [s - 1, s + 1].map(year => gamesOf(year))));
  const rules = college.collegeSeasonRules?.(s, null) ?? college.COLLEGE_RULES;
  const perPoint = marginPerPoint(rules, `cfb m ${s}`);
  const level = levelOf();
  const { scale, targets } = resultsTargets(srs, { mean: level, perPoint });
  const strengthOf = id => pool => playedStrength(squadOf(pool, `${s} ${id}`, { gaps: gaps[id] ?? {}, sport: SPORT }).squad);
  const moves = {}, moved = {};
  for (const id of ids) {
    if (!Number.isFinite(srs.ratings[id])) throw new Error(`${s} ${id}: no SRS`);
    const move = clubMoveOf(pools[id], targets[id], strengthOf(id));
    moved[id] = squadOf(move.pool, `${s} ${id}`, { gaps: gaps[id] ?? {}, sport: SPORT }).squad;
    moves[id] = { srs: rounded(srs.ratings[id], 2), target: rounded(targets[id], 2), before: rounded(move.before, 2), after: rounded(move.after, 2),
      shift: move.shift, plus: move.plus };
  }
  const byId = new Map(rated.map(p => [p.id, p]));
  const sourceCount = list => Object.fromEntries(['roster', 'depth', 'honours', 'draft', 'pro'].map(k => [k, list.filter(p => p.sources.includes(k)).length]));
  const squadPeople = ids.flatMap(id => moved[id].map(p => byId.get(p.id).person));
  return {
    note: `The ${s} season of major college football, computed from the players the sources name (scripts/sync-cfb-early.mjs; docs/design/college-football.md, "Seasons before 2004"): each school's squad as [name, position, year in college, null, value, rank at the position, rating before the move, rating, evidence: R roster, C depth chart, D<pick> draft pick, P pro roster, A All-America, H all-conference]; its conference, record and points against major schools, its Simple Rating System and its move; the season's games between two major schools as [home, away, home points, away points, neutral, postseason]; and every major school's conference.`,
    source: { season: s, league: 'FBS', regime: 'named', retrieved: pinsNow().retrieved,
      sources: Object.fromEntries(Object.entries(GROUPS).filter(([g]) => g !== 'ncaa').map(([g, def]) => [g, def.url])) },
    conversion: {
      overall: conversionText(s, { majors: majors.length, fielded: fielded.length, perPoint, srs, level, held, apart }),
      values: EARLY_VALUES, formation: EARLY_FORMATION, reference: `${referenceSource.edition}, ${referenceSource.iteration.label}`, depth: DEPTH, population,
      move: { srs: { reliability: rounded(srs.reliability, 3), homeEdge: rounded(srs.homeEdge, 2), sigma: rounded(srs.sigma, 2),
        ...(apart.length ? { apart } : {}),
        ...(held.length ? { loose: Object.fromEntries(held.map(h => [h.conference, { schools: h.schools, games: h.games,
          alone: { level: rounded(h.alone.level, 2), se: rounded(h.alone.se, 2) }, neighbours: { level: rounded(h.neighbours.level, 2), se: rounded(h.neighbours.se, 2) },
          held: { level: rounded(h.held.level, 2), se: rounded(h.held.se, 2) } }])) } : {}) },
        perPoint, mean: level, scale: rounded(scale, 4) },
    },
    named: { squads: sourceCount(squadPeople), articles: fielded.filter(f => f.article).length, fullRosters: fielded.filter(f => f.full).length },
    left: { schools: left.sort((a, b) => a.gaps - b.gaps || a.name.localeCompare(b.name)).map(f => ({ school: f.id, players: f.people.length, short: f.short,
      ...(gameIds().has(f.name) ? {} : { game: false }) })) },
    ...(notes.length ? { notes } : {}),
    schools: Object.fromEntries(ids.map(id => [id, { howell: names.get(id), conference: conferenceOf(id), ...recordOf(id, games) }])),
    conferences: Object.fromEntries([...names.keys()].sort().map(id => [id, conferenceOf(id)])),
    lineup: { needs: FORMATION, gaps },
    squads: Object.fromEntries(ids.map(id => [id, moved[id].map(p => {
      const r = byId.get(p.id);
      return [p.name, p.pos, r.exp, null, r.value, r.rank, r.rating, p.rating, evidenceOf(r.person)];
    })])),
    moves,
    games: games.map(g => [g.home, g.away, g.homeScore, g.awayScore, g.neutral ? 1 : 0, g.postseason ? 1 : 0]),
  };
}

function conversionText(s, { majors, fielded, perPoint, srs, level, held, apart }) {
  return `Computed: no source rates or lists every player of the ${s} season. Each of its ${majors} major schools (James Howell's) is named its players by its Wikipedia team-season article (roster and depth chart), Wikipedia's All-America and all-conference teams, and Pro Football Archives' draft lists and pro rosters (a pick or pro player for his college in the ${s >= FRESHMEN_FROM ? 'four' : 'three'} seasons before his first pro season; an article that lists the squad in full keeps only those it names); the ${fielded} whose named players fill the lineup of the day (a quarterback, two backs, two receivers, a tight end and five offensive linemen; four defensive linemen, three linebackers, two corners and two safeties; a kicker) short of at most ${MAX_EARLY_GAPS} places, ${MIN_SQUAD} players or more, field them, none invented. Each player's value is his class, his draft pick or pro career and his honours of the season, as they rate the players of 2004 to 2008; each school's best at each position are ranked as the best of every major school's full depth and read off College Football 27's ratings at that position. Each school then moves toward its results: its Simple Rating System over the season's games between two major schools (reliability ${rounded(srs.reliability, 3)}${held.length ? `; ${held.map(h => h.conference).join(', ')} held toward the seasons either side` : ''}${apart.length ? `; the ${apart.join(', ')}, which met no other major school, left apart` : ''}), ${perPoint} points of margin a point of played strength under the season's rules, the major-college field held at the computed seasons' level (${level}).`;
}

let pinsCache = null;
const pinsNow = () => (pinsCache ??= existsSync(pinsFile) ? JSON.parse(readFileSync(pinsFile, "utf8")) : { retrieved: null });

function serialize(snapshot) {
  const { squads, games, ...rest } = snapshot;
  const head = JSON.stringify(rest, null, 2).replace(/\n}$/, '');
  const squadText = Object.entries(squads).map(([school, rows]) => `    ${JSON.stringify(school)}: [\n${rows.map(row => `      ${JSON.stringify(row)}`).join(',\n')}\n    ]`).join(',\n');
  return `${head},\n  "squads": {\n${squadText}\n  },\n  "games": [\n${games.map(g => `    ${JSON.stringify(g)}`).join(',\n')}\n  ]\n}\n`;
}

// ---------- the value table's fit ----------

/**
 * The value table fitted again: the players of TUNING_SEASONS' snapshots (their rating before the move) by least
 * squares on their year in college and the draft, pro and honour facts the sources give them. → `{ values, rows, spearman }`.
 */
function tune() {
  const { picks, players } = pros();
  const teamsById = { ...teams(), ...(manifest().schools ?? {}) };
  const rows = [];
  for (const season of TUNING_SEASONS) {
    const snap = JSON.parse(readFileSync(path.join(outDir, `${season}.json`), 'utf8'));
    for (const [id, squad] of Object.entries(snap.squads)) {
      const name = schoolOf(teamsById[id].howell ?? teamsById[id].name);
      const picksOf = new Map(), prosOf = new Map();
      for (const p of picks) if (schoolOf(p.college) === name && p.draft > season && p.draft <= season + 4) {
        const key = nameKey(p.name);
        if (!picksOf.has(key) || p.overall < picksOf.get(key)) picksOf.set(key, p.overall);
      }
      for (const p of players.values()) if (!draftedPids().has(p.pid) && schoolOf(p.college) === name && p.first > season && p.first <= season + 4) prosOf.set(nameKey(p.name), true);
      const honoured = new Map();
      for (const h of honours().get(`${season}|${name}`) ?? []) honoured.set(nameKey(h.name), Math.min(honoured.get(nameKey(h.name)) ?? 9, h.honour));
      for (const [player, , exp, , , , before] of squad) {
        const key = nameKey(player);
        rows.push({ year: Math.min(5, exp), pick: picksOf.get(key) ?? null, pro: prosOf.has(key), honour: honoured.get(key) ?? null, before });
      }
    }
  }
  const features = [
    ...[2, 3, 4, 5].map(y => [`year ${y}`, r => +(r.year === y)]),
    ...[0, 1, 2].map(b => [`draft ${b}`, r => +(r.pick != null && draftBand(r.pick) === b)]),
    ['pro', r => +(r.pick == null && r.pro)],
    ...HONOUR_LEVELS.map((level, i) => [level, r => +(r.honour === i)]),
  ];
  const X = rows.map(r => [1, ...features.map(([, f]) => f(r))]), y = rows.map(r => r.before);
  const w = leastSquares(X, y);
  const at = name => w[1 + features.findIndex(([n]) => n === name)];
  const values = { base: rounded(w[0], 2), year: { 1: 0, ...Object.fromEntries([2, 3, 4, 5].map(v => [v, rounded(at(`year ${v}`), 2)])) },
    draft: [0, 1, 2].map(b => rounded(at(`draft ${b}`), 2)), pro: rounded(at('pro'), 2),
    honour: Object.fromEntries(HONOUR_LEVELS.map(level => [level, rounded(at(level), 2)])) };
  return { values, rows: rows.length };
}
function leastSquares(X, y) {
  const p = X[0].length, M = Array.from({ length: p }, () => new Array(p + 1).fill(0));
  X.forEach((x, i) => { for (let a = 0; a < p; a++) { M[a][p] += x[a] * y[i]; for (let c = 0; c < p; c++) M[a][c] += x[a] * x[c]; } });
  for (let c = 0; c < p; c++) {
    let pivot = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r;
    [M[c], M[pivot]] = [M[pivot], M[c]];
    for (let r = 0; r < p; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= p; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[p] / row[i]);
}

// ---------- fetching ----------

async function fetchTo(url, file, { gzip = false, log }) {
  if (existsSync(file)) return gzip ? gunzipSync(readFileSync(file)).toString('utf8') : readFileSync(file, 'latin1');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await politeFetch(url, { signal: AbortSignal.timeout(60000) });
      const bytes = Buffer.from(await response.arrayBuffer());
      await appendFile(log, `${new Date().toISOString()}\t${response.status}\t${bytes.length}\t${sha256(bytes)}\t${url}\n`);
      if (response.status !== 200) return null;
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, gzip ? gzipSync(bytes) : bytes);
      return bytes.toString(gzip ? 'utf8' : 'latin1');
    } catch (error) {
      if (error.name === 'FetchRefused') throw error;
      await new Promise(resolve => setTimeout(resolve, 8000));
    }
  }
  return null;
}

const FETCHERS = {
  async howell() {
    const dir = path.join(srcDir, 'jhowell'), log = path.join(dir, 'fetch-log.tsv');
    await mkdir(dir, { recursive: true });
    const index = await fetchTo(`${GROUPS.howell.url}byname.htm`, path.join(dir, 'byname.htm'), { log });
    for (const entry of parseHowellIndex(index, 2025)) await fetchTo(`${GROUPS.howell.url}${entry.page}`, path.join(dir, entry.page), { log });
  },
  async pfa() {
    const dir = path.join(srcDir, 'pfa'), log = path.join(dir, 'fetch-log.tsv');
    // To 2012: the last draft and pro season of the players of TUNING_SEASONS (2008's, drafted in the four years after).
    for (let year = 1960; year <= TUNING_SEASONS.at(-1) + 4; year++) {
      for (const league of year <= 1969 ? ['nfl', 'afl'] : ['nfl']) {
        const page = await fetchTo(`${GROUPS.pfa.url}${year}${league}.html`, path.join(dir, String(year), `${year}${league}.html`), { log });
        const clubs = [...new Set([...String(page ?? '').matchAll(new RegExp(`href="/?(${year}${league}[a-z]+\\.html)"`, 'g'))].map(m => m[1]))].filter(n => !/draft/.test(n));
        for (const club of clubs) await fetchTo(`${GROUPS.pfa.url}${club}`, path.join(dir, String(year), club), { log });
      }
    }
  },
  async honours() {
    const dir = path.join(srcDir, 'wikipedia'), log = path.join(dir, 'fetch-log.tsv');
    const titles = new Set();
    for (const category of HONOUR_CATEGORIES) {
      const html = await fetchTo(`https://en.wikipedia.org/wiki/Category:${category}`, path.join(dir, `_cat_${category}_0.html`), { log });
      for (const title of pagesOf(html ?? '')) { const y = Number(/^(\d{4}) /.exec(title)?.[1]); if (y >= 1959 && y <= 2008) titles.add(title); }
    }
    for (const title of [...titles].sort()) await fetchTo(`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`, path.join(dir, `${title.replace(/[^A-Za-z0-9.&()'-]+/g, '_')}.html`), { log });
  },
  async articles() {
    const dir = path.join(srcDir, 'wikipedia-teams'), log = path.join(dir, 'fetch-log.tsv');
    const { index } = howell();
    const want = [];
    for (let year = EARLY_FIRST; year <= EARLY_LAST; year++) {
      const top = await fetchTo(`https://en.wikipedia.org/wiki/Category:${seasonCategory(year)}`, path.join(dir, 'cats', `${seasonCategory(year)}.html.gz`), { gzip: true, log });
      const titles = new Set(pagesOf(top ?? ''));
      for (const sub of subcategoriesOf(top ?? '').filter(c => c.startsWith(`Category:${year} `) && /football season$/.test(c) && !/standings|bowl/i.test(c))) {
        const html = await fetchTo(`https://en.wikipedia.org/wiki/${encodeURIComponent(sub.replace(/ /g, '_')).replace(/%3A/g, ':')}`,
          path.join(dir, 'cats', `${sub.slice(9).replace(/[^A-Za-z0-9.&()'-]+/g, '_')}.html.gz`), { gzip: true, log });
        for (const title of pagesOf(html ?? '')) titles.add(title);
      }
      const majors = new Set(index.filter(entry => entry.seasons.includes(year)).map(entry => entry.name));
      for (const title of [...titles].sort()) {
        const found = schoolOfTitle(title, new Set(index.map(entry => entry.name)));
        if (found && found.year === year && majors.has(found.school)) want.push({ title, ...found });
      }
    }
    for (const w of want) await fetchTo(`https://en.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}`, path.join(dir, articleFile(w.title)), { gzip: true, log });
    await writeFile(path.join(dir, 'titles.json'), `${JSON.stringify(want, null, 1)}\n`);
  },
  async stadiums() {
    const dir = path.join(srcDir, 'wikipedia-stadiums'), log = path.join(dir, 'fetch-log.tsv');
    await mkdir(dir, { recursive: true });
    const wanted = new Set([...articles().values()].map(a => a.home?.stadium).filter(Boolean));
    for (const article of [...wanted, ...Object.values(STADIUM_LINKS)].sort()) {
      await fetchTo(`https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}`, path.join(dir, stadiumFile(article)), { gzip: true, log });
    }
  },
  async ncaa() {
    const dir = path.join(srcDir, 'ncaa');
    await mkdir(dir, { recursive: true });
    await fetchTo(GROUPS.ncaa.url, path.join(dir, 'FBS.pdf'), { log: path.join(dir, 'fetch-log.tsv') });
  },
};
const HONOUR_CATEGORIES = Object.freeze(['All-America_college_football_teams', 'All-Atlantic_Coast_Conference_football_teams', 'All-Big_12_Conference_football_teams',
  'All-Big_East_Conference_football_teams', 'All-Big_Eight_Conference_football_teams', 'All-Big_Ten_Conference_football_teams', 'All-Mid-American_Conference_football_teams',
  'All-Pac-12_Conference_football_teams', 'All-SEC_football_teams', 'All-Southern_Conference_football_teams', 'All-Southwest_Conference_football_teams',
  'All-Western_Athletic_Conference_football_teams', 'All-Skyline_Conference_football_teams']);
/** Wikipedia's category of a season's major-college teams. */
export const seasonCategory = year => (year <= 1972 ? `${year}_NCAA_University_Division_football_season` : year <= 1977 ? `${year}_NCAA_Division_I_football_season` : `${year}_NCAA_Division_I-A_football_season`);
const decodeTitle = text => text.replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"');
const pagesOf = html => { const area = html.slice(Math.max(0, html.indexOf('id="mw-pages"'))); return [...area.matchAll(/<a href="\/wiki\/[^"]+" title="([^"]+)"/g)].map(m => decodeTitle(m[1])); };
const subcategoriesOf = html => {
  const from = html.indexOf('id="mw-subcategories"'), to = html.indexOf('id="mw-pages"');
  if (from < 0) return [];
  return [...new Set([...html.slice(from, to > from ? to : undefined).matchAll(/href="\/wiki\/(Category:[^"]+)"/g)].map(m => decodeURIComponent(m[1]).replace(/_/g, ' ')))];
};
/** A team-season article's title as its season and Howell's school: '1975 Nebraska Cornhuskers football team' → 1975, Nebraska. */
export function schoolOfTitle(title, names) {
  const m = /^(\d{4}) (.+?) football team$/.exec(title);
  if (!m) return null;
  if (/^Miami (Redskins|RedHawks)\b/.test(m[2])) return { year: Number(m[1]), school: 'Miami (Ohio)' };
  const words = m[2].split(' ');
  for (let k = words.length - 1; k >= 1; k--) {
    const school = schoolOf(words.slice(0, k).join(' '));
    if (school && names.has(school)) return { year: Number(m[1]), school };
  }
  return null;
}

// ---------- the NCAA's trends ----------

/** The NCAA records book's yearly trends, EARLY_FIRST to 2004, as scripts/data/cfb-early/ncaa-trends.json holds them (pdftotext reads the book). */
function trendsTable() {
  const dir = verified('ncaa');
  const text = execFileSync('pdftotext', ['-layout', path.join(dir, 'FBS.pdf'), '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const seasons = parseNcaaTrends(text, EARLY_FIRST, 2004);
  return {
    note: 'The NCAA\'s FBS records book\'s "Major-College Statistics Trends", "Field Goal Trends" and "FBS Extra-Point Trends" (scripts/sync-cfb-early.mjs --trends; read by npm run build:college-scoring): by season, its games, and a team-game\'s plays (total offence), touchdowns, field goals made and points; the field goals made and tried in all (tries from 1965), and the extra-point kicks tried and made in all.',
    source: { url: GROUPS.ncaa.url, sha256: sha256(readFileSync(path.join(dir, 'FBS.pdf'))) },
    seasons: Object.fromEntries(Object.entries(seasons).map(([year, s]) => [year, Object.fromEntries(['games', 'plays', 'td', 'fg', 'points', 'fgm', 'fga', 'kicks', 'kicksMade']
      .filter(key => s[key] != null).map(key => [key, s[key]]))])),
  };
}

// ---------- the stadiums of the day ----------

/**
 * Stadium links a school's team-season articles get wrong (`${school id}|${the article linked}` → the stadium's own
 * article): a link to a name's disambiguation page, to a bowl game's article rather than its stadium's, or to another
 * school's stadium of the same name. The venue step refuses a page without coordinates, a stadium further than VENUE_REACH
 * from the school's stadium of today, and a stadium other than today's whose page's Location does not name the town the
 * schedule gives (or, where it gives none, that lies out of the town of today's), so that each needs one here.
 */
export const STADIUM_LINKS = Object.freeze({
  'cfb-boston-college|Warren McGuirk Alumni Stadium': 'Alumni Stadium',
  'cfb-kansas|Faurot Field': 'David Booth Kansas Memorial Stadium',
  'cfb-kansas|Memorial Stadium (Lincoln)': 'David Booth Kansas Memorial Stadium',
  'cfb-nebraska|David Booth Kansas Memorial Stadium': 'Memorial Stadium (Lincoln)',
  'cfb-nebraska|Faurot Field': 'Memorial Stadium (Lincoln)',
  'cfb-nebraska|Memorial Stadium (University of Minnesota)': 'Memorial Stadium (Lincoln)',
});
/** A town a schedule names and the town or towns a stadium page's Location may give for it instead. */
const TOWN_NAMES = Object.freeze({});
const townsMatch = (location, town) => location.toLowerCase().replace(/[^a-z ]/g, ' ').includes(town.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' '));
/**
 * The furthest a school's home stadium of a season may lie from its stadium of today: Syracuse's of 1979, Giants Stadium,
 * while the Carrier Dome was built on Archbold Stadium's site, is 300 km from it (Hawaii's are both in Honolulu).
 */
const VENUE_REACH = 400;
/** A stadium nearer than this to today's is today's (rebuilt or renamed on its site). */
const SAME_SITE = 1;
/** An era stadium further than this from today's names its own town on the map. */
const OWN_TOWN = 25;

/** The snapshot seasons there are: the early seasons scripts/data/cfb-seasons/ holds. */
const earlySnapshots = () => EARLY_SEASONS.filter(year => existsSync(path.join(outDir, `${year}.json`)));

/**
 * Each fielded school's place of each early season: Map id → [{ year, stadium, name, city, home, revision }], from its
 * season's article (else the nearest season's of that school, at most three seasons away), `stadium` null where it is
 * today's stadium.
 */
function venuesOfSeasons() {
  const today = { ...teams(), ...(manifest().schools ?? {}) };
  const byId = new Map();
  const homesOf = new Map();
  for (const [key, article] of articles()) {
    const [year, name] = [Number(key.split('|')[0]), key.slice(key.indexOf('|') + 1)];
    const id = gameIds().get(name);
    if (!id || !article.home) continue;
    const fix = STADIUM_LINKS[`${id}|${article.home.stadium}`];
    const home = fix ? { ...article.home, stadium: fix } : article.home;
    if (!homesOf.has(id)) homesOf.set(id, new Map());
    homesOf.get(id).set(year, { ...home, title: article.title, articleRevision: article.revision });
  }
  const problems = [];
  for (const year of earlySnapshots()) {
    const snapshot = JSON.parse(readFileSync(path.join(outDir, `${year}.json`), 'utf8'));
    for (const id of Object.keys(snapshot.schools)) {
      const homes = homesOf.get(id) ?? new Map();
      const near = [0, -1, 1, -2, 2, -3, 3].map(d => year + d).find(y => homes.has(y));
      if (near == null) { problems.push(`${year} ${id}: no article names its home`); continue; }
      const home = homes.get(near);
      const page = stadiums().get(home.stadium);
      if (!page?.home) { problems.push(`${year} ${id}: ${home.stadium} has no page or no coordinates`); continue; }
      const km = kmBetween(page.home, today[id].home);
      if (km > VENUE_REACH) { problems.push(`${year} ${id}: ${home.stadium} (${home.title}) lies ${Math.round(km)} km from ${today[id].stadium}`); continue; }
      if (km > SAME_SITE && home.city && (page.location || km > OWN_TOWN) && !townsMatch(page.location, home.city) && !TOWN_NAMES[home.city]?.some(town => townsMatch(page.location, town))) {
        problems.push(`${year} ${id}: ${home.stadium} (${home.title}) is in "${page.location}", not ${home.city}`);
        continue;
      }
      if (!byId.has(id)) byId.set(id, []);
      byId.get(id).push({ year, from: near, stadium: km <= SAME_SITE ? null : page.title, name: home.name, home: page.home, revision: page.revision,
        city: km > OWN_TOWN ? home.city : null, evidence: near === year ? null : { [home.title]: home.articleRevision } });
    }
  }
  if (problems.length) throw new Error(`The stadiums of the day:\n  ${problems.join('\n  ')}`);
  // A school away from its town of today in a town another school of the season calls home (Alabama at Legion Field
  // while UAB plays in Birmingham) names its section after both, as the NFL's Los Angeles (Raiders) does: a map's
  // sections are named apart.
  const cityOf = (id, year) => byId.get(id)?.find(p => p.year === year)?.city ?? today[id].city;
  for (const [id, places] of byId) {
    for (const p of places) {
      if (!p.city) continue;
      const others = Object.keys(JSON.parse(readFileSync(path.join(outDir, `${p.year}.json`), 'utf8')).schools).filter(other => other !== id);
      if (others.some(other => cityOf(other, p.year) === p.city)) p.city = `${p.city} (${today[id].name})`;
    }
  }
  return byId;
}

/** The venue eras of the early seasons: each run of seasons a school played at one other stadium than today's, under one name. */
function earlyVenueEras() {
  const out = {};
  for (const [id, places] of venuesOfSeasons()) {
    const eras = [];
    for (const p of places.sort((a, b) => a.year - b.year)) {
      if (!p.stadium) continue;
      // An era runs over consecutive seasons, each one the school played: a season not offered, or one it did not field,
      // ends it.
      const last = eras.at(-1);
      if (last && last.article === p.stadium && last.stadium === p.name && last.to + 1 === p.year && String(last.city ?? '') === String(p.city ?? '')) {
        last.to = p.year;
        if (p.evidence) last.evidence = { ...(last.evidence ?? {}), ...p.evidence };
        continue;
      }
      eras.push({ from: p.year, to: p.year, stadium: p.name, ...(p.city ? { city: p.city } : {}), home: p.home, article: p.stadium, revision: p.revision,
        ...(p.evidence ? { evidence: p.evidence } : {}) });
    }
    if (eras.length) out[id] = eras;
  }
  return out;
}

/**
 * The manifest with the early seasons: its `seasons` theirs and the computed ones, its `maps` an era map for each run of
 * early seasons with the same schools at the same places before the computed seasons' own, and its `venues` the early
 * seasons' eras before each school's later ones.
 */
const MANIFEST_NOTE = 'The earlier college football seasons (docs/design/college-football.md, "Earlier seasons"): the FBS seasons 2004 to 2025, computed from the facts sportsdataverse publishes (scripts/sync-cfb-seasons.mjs), and before them the seasons whose schools field, computed from the players their sources name (scripts/sync-cfb-early.mjs, which writes `seasons` and the maps and venues of those seasons). `espn` is each school\'s ESPN team id, by which the sources of 2004–2025 name it; `schools` the FBS schools of those seasons the game\'s built-in season does not have; `conferences` the sources\' conference names as the game shows them; `venues` a school\'s stadium in the seasons it played most of its home games elsewhere than today (before 2004 as its season\'s Wikipedia article has it, `evidence` naming the nearest season\'s article where the season\'s own names none), `article` the stadium\'s article and `revision` the revision it was placed from, `city` its town where that is not today\'s; `maps` the era maps the seasons play on.';

function manifestWithEarly() {
  const current = structuredClone(manifest());
  current.note = MANIFEST_NOTE;
  const early = earlySnapshots();
  const venues = earlyVenueEras();
  const later = Object.fromEntries(Object.entries(current.venues ?? {}).map(([id, eras]) => [id, eras.filter(e => e.from > EARLY_LAST)]).filter(([, eras]) => eras.length));
  const ids = [...new Set([...Object.keys(venues), ...Object.keys(later)])].sort();
  current.venues = Object.fromEntries(ids.map(id => [id, [...(venues[id] ?? []), ...(later[id] ?? [])]]));
  current.seasons = [...early, ...current.seasons.filter(year => year > EARLY_LAST)];
  const placeOf = (id, year) => {
    const era = current.venues[id]?.find(e => e.from <= year && year <= e.to);
    return `${id}@${era ? `${era.stadium}|${era.home}|${era.city ?? ''}` : ''}`;
  };
  const maps = [];
  for (const year of early) {
    const schools = Object.keys(JSON.parse(readFileSync(path.join(outDir, `${year}.json`), 'utf8')).schools).sort();
    const places = schools.map(id => placeOf(id, year)).join(',');
    const last = maps.at(-1);
    if (last && last.places === places && last.seasons.at(-1) + 1 === year) last.seasons.push(year);
    else maps.push({ id: `cfb${year}`, seasons: [year], schools, places });
  }
  current.maps = [...maps.map(({ places, ...map }) => map), ...current.maps.filter(map => map.seasons[0] > EARLY_LAST)];
  return current;
}

// ---------- main ----------

async function main() {
  const args = process.argv.slice(2);
  const arg = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const check = args.includes('--check');
  if (args.some(a => a === '--fetch' || a.startsWith('--fetch='))) {
    for (const group of arg('fetch') ? [arg('fetch')] : Object.keys(FETCHERS)) await FETCHERS[group]();
    return;
  }
  if (args.includes('--pin')) {
    const groups = Object.fromEntries(Object.keys(GROUPS).map(group => [group, { url: GROUPS[group].url, ...groupDigest(group) }]));
    const current = existsSync(pinsFile) ? JSON.parse(await readFile(pinsFile, 'utf8')) : {};
    const retrieved = current.retrieved ?? new Date().toISOString().slice(0, 10);
    const text = `${JSON.stringify({ note: PINS_NOTE, retrieved, groups }, null, 2)}\n`;
    await writeFile(pinsFile, text);
    console.log(`Pinned ${Object.entries(groups).map(([g, p]) => `${g} (${p.files} files)`).join(', ')}`);
    return;
  }
  if (args.includes('--trends')) {
    const text = `${JSON.stringify(trendsTable(), null, 1).replace(/\n {2,}/g, ' ').replace(/\n \}/g, ' }')}\n`;
    if (check) {
      if ((existsSync(trendsFile) ? await readFile(trendsFile, 'utf8') : null) !== text) throw new Error(`differs: ${path.relative(root, trendsFile)}`);
      console.log(`Verified ${path.relative(root, trendsFile)}`);
    } else {
      await mkdir(path.dirname(trendsFile), { recursive: true });
      await writeFile(trendsFile, text);
      console.log(`Wrote ${path.relative(root, trendsFile)}`);
    }
    return;
  }
  if (args.includes('--tune')) {
    const { values, rows } = tune();
    console.log(`${rows} players of ${TUNING_SEASONS.join(', ')}: ${JSON.stringify(values)}`);
    console.log(JSON.stringify(values) === JSON.stringify(EARLY_VALUES) ? 'EARLY_VALUES is the fit.' : `EARLY_VALUES differs: ${JSON.stringify(EARLY_VALUES)}`);
    return;
  }
  if (args.includes('--manifest')) {
    const text = `${JSON.stringify(manifestWithEarly(), null, 2)}\n`;
    if (check) {
      if ((await readFile(manifestFile, 'utf8')).replace(/\r\n/g, '\n') !== text) throw new Error(`differs: ${path.relative(root, manifestFile)}`);
      console.log(`Verified ${path.relative(root, manifestFile)}`);
    } else {
      await writeFile(manifestFile, text);
      console.log(`Wrote ${path.relative(root, manifestFile)}`);
    }
    return;
  }
  const only = arg('season') ? [Number(arg('season'))] : EARLY_SEASONS;
  if (args.includes('--coverage')) {
    for (const s of only) {
      const { fielded, left } = fieldOf(s);
      const all = [...fielded, ...left].sort((a, b) => a.gaps - b.gaps);
      const by = n => all.filter(f => f.gaps <= n).length;
      console.log(`${s}: ${all.length} majors; short ≤2: ${by(2)} (fielded ${fielded.length}), ≤3: ${by(3)}, ≤4: ${by(4)}; `
        + `no game id: ${left.filter(f => f.gaps <= MAX_EARLY_GAPS && !gameIds().has(f.name)).map(f => f.name).join(', ') || 'none'}; `
        + `fewer than ${MIN_SQUAD}: ${left.filter(f => f.gaps <= MAX_EARLY_GAPS && gameIds().has(f.name)).map(f => `${f.name} (${f.people.length})`).join(', ') || 'none'}`);
      if (args.includes('--verbose')) console.log(`  ${all.filter(f => f.gaps <= 4).map(f => `${f.name} ${f.people.length}/${f.gaps}${f.full ? '*' : ''}`).join(', ')}`);
    }
    return;
  }
  const differs = [];
  const { unlink } = await import('node:fs/promises');
  for (const s of only) {
    const file = path.join(outDir, `${s}.json`);
    const fielding = fieldOf(s).fielded.length;
    if (fielding < MIN_SCHOOLS) {
      console.log(`${s}: ${fielding} schools field, fewer than ${MIN_SCHOOLS}: no season`);
      if (check && existsSync(file)) differs.push(path.relative(root, file));
      else if (!check && existsSync(file)) await unlink(file);
      continue;
    }
    const snapshot = await snapshotOf(s);
    const text = serialize(snapshot);
    if (check) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    } else {
      await mkdir(outDir, { recursive: true });
      await writeFile(file, text);
    }
    const strengths = Object.values(snapshot.moves).map(m => m.after);
    console.log(`${s}: ${Object.keys(snapshot.schools).length} of ${Object.keys(snapshot.conferences).length} schools, ${Object.values(snapshot.squads).flat().length} squad players, `
      + `SRS reliability ${snapshot.conversion.move.srs.reliability}, m ${snapshot.conversion.move.perPoint}, played ${Math.min(...strengths).toFixed(1)}–${Math.max(...strengths).toFixed(1)}, `
      + `${Math.round(Buffer.byteLength(text) / 1024)} KB`);
  }
  if (check) {
    if (differs.length) throw new Error(`differs: ${differs.join(', ')}`);
    console.log(`Verified ${only.length} earlier college football snapshots byte for byte.`);
  }
}
const PINS_NOTE = 'The source files of the college football seasons before 2004 (scripts/sync-cfb-early.mjs), kept in the gitignored data-src/cfb-early/<group>/: each group\'s file count and the SHA-256 of its list of files, each "<file>\\t<SHA-256>\\n" in order. Each group\'s fetch-log.tsv records when and from where each file came.';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`sync-cfb-early: ${error.message}`);
    process.exitCode = 1;
  });
}

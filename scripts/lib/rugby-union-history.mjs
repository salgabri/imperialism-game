// Rugby union's earlier seasons (docs/design/rugby-union-history.md): the Tests World Rugby holds, which nations each
// season fields (`fieldOf`), the per-season snapshots scripts/sync-rugby-union-tests.mjs writes from them
// (`seasonSnapshotOf`), and the seasons scripts/build-rugby-union-seasons.mjs builds from those (`unionSeasonOf`). No I/O.
import { NATIONS } from '../../src/data/teams.js';
import { WINDOW } from './computed-ratings.mjs';

/** The years whose games are listed: from the first Test to the built-in season's last. */
export const TEST_FROM = 1871;
export const TEST_TO = 2026;
/**
 * The seasons built, by the year each ends in: 1905/06, the first in which the record joins another nation to the four
 * of the home championship (New Zealand's tour of the British Isles and France, France's first Test), to 2024/25, but
 * for the seasons of the two world wars (WAR_SEASONS).
 */
export const FIRST_SEASON = 1906;
export const LAST_SEASON = 2025;
/**
 * The seasons of the two world wars, by the years they end in, when the championship was not held (Six Nations
 * Championship, Wikipedia, revision 1387930825: "Not held due to World War I", 1915–19, and World War II, 1940–46): no
 * season is built in them. Their few Tests stay in the record (New Zealand's two in Australia of August 1914, two between
 * Romania, Italy and Germany in 1940, the seven Victory Internationals of 1945/46, New Zealand's army side's among them).
 */
export const WAR_SEASONS = Object.freeze([Object.freeze([1915, 1919]), Object.freeze([1940, 1946])]);
export const isWarSeason = season => WAR_SEASONS.some(([from, through]) => from <= season && season <= through);
/** The seasons built, oldest first: FIRST_SEASON to LAST_SEASON, the war seasons left out. */
export const BUILT_SEASONS = Object.freeze(Array.from({ length: LAST_SEASON - FIRST_SEASON + 1 }, (_, i) => FIRST_SEASON + i)
  .filter(season => !isWarSeason(season)));
/**
 * The early seasons' reach (`windowGames`): before 1960/61 the hemispheres met only on tours years apart, and France was
 * out of the championship from 1931/32 to 1938/39 (the Home Nations Championship of 1932–39, Six Nations Championship,
 * revision 1387930825), so the three seasons of a window leave most of the touring nations unreached from England. In a
 * season before `before`, a nation active in it that the window's Tests do not reach is reached through its own earlier
 * Tests, a season at a time, up to `seasons` seasons in all (the window's three among them), each at the window's last
 * weight, never into a season of the wars; the window keeps the earlier seasons up to the last that reached one more.
 * Its own only: a chain of other sides' old Tests (Romania's of 1951/52, through Czechoslovakia's win over Italy of
 * 1948/49) would rank a side off a result or two.
 */
export const REACH_BACK = Object.freeze({ before: 1961, seasons: 6 });
/** The seasons whose Tests the built seasons read: each season's own and the ones before it its window reaches (REACH_BACK). */
export const SNAPSHOT_FROM = FIRST_SEASON - (REACH_BACK.seasons - 1);
/** The seasons whose Tests season `season`'s field is rated from, newest first: its window's, and before REACH_BACK.before its reach. */
export const ratedSeasonsOf = season => Array.from({ length: season < REACH_BACK.before ? REACH_BACK.seasons : WINDOW.length }, (_, k) => season - k);
/**
 * How far a season before REACH_BACK.before looks for the seasons its field's true spread is measured over
 * (scripts/lib/rugby-union-seasons.mjs `fieldTruthOf`): its five to fifteen nations measure it too loosely on their own,
 * and a season of a few close results and loosely linked tourists (1929/30's) would measure none and play every nation
 * alike.
 */
export const SPREAD_POOL = 3;
/**
 * The seasons season `season`'s field's true spread is measured over: itself from REACH_BACK.before; before, the built
 * seasons within SPREAD_POOL of it, none across a war's seasons.
 */
export const spreadSeasonsOf = season => (season < REACH_BACK.before
  ? BUILT_SEASONS.filter(other => Math.abs(other - season) <= SPREAD_POOL
    && !WAR_SEASONS.some(([from, through]) => Math.min(season, other) < from && through < Math.max(season, other)))
  : [season]);

/** World Rugby's id for the British and Irish Lions: no nation, but its Tests are Tests. */
export const LIONS = '55';
/** England, from whom the Tests that rate the nations are reached (`connected`). */
const ENGLAND = '826';
/**
 * Sides World Rugby types as a country's that never played Tests as one: Rhodesia, a province of South African rugby,
 * whose games against touring sides were tour games.
 */
const NOT_TEST_SIDES = new Set(['578']);
/** World Rugby's names that the game's nation names do not match (null: a side with no land of its own on the map). */
const NATION_NAMES = Object.freeze({ USA: '840', 'United States': '840', 'Western Samoa': '882', Samoa: '882', 'Cote D\'Ivoire': '384',
  'Ivory Coast': '384', Czechoslovakia: '203', 'Czech Republic': '203', Czechia: '203', USSR: '643', 'Soviet Union': '643',
  'West Germany': '276', Korea: '410', 'South Korea': '410', Yugoslavia: '688', 'Bosnia & Herzegovina': '070',
  'Democratic Republic of Congo': '180', 'Dominican Republic': '214', 'Hong Kong': null, 'Hong Kong China': null, 'Chinese Taipei': null,
  'Arabian Gulf': null });
const nationIdByName = new Map(Object.entries(NATIONS).map(([id, row]) => [row[0], id]));
/** A Test side's nation on the game's map, by World Rugby's name: an id, or null. */
export function nationOfName(name) {
  if (Object.hasOwn(NATION_NAMES, name)) return NATION_NAMES[name];
  return nationIdByName.get(name) ?? null;
}

/**
 * Which nations a season fields (docs/design/rugby-union-history.md, "Who plays"): at most `most`, the strongest by their
 * Tests, each within `reach` of the eight best (`top`) in units of the margins' spread about the fit, with a Test in the
 * season or the one before and one against a side of the eight best or the Lions in its window. A nation's rating is shrunk toward
 * the mean of every rated side by `shrink` seasons' Tests (its window's Tests weighed as the window weighs them), so a
 * side that met the best once or twice is not read off one result; its reach is measured from the lower of its rating and
 * its shrunk one, so that the shrinking, which lifts a side below the mean of all, never lifts a weak side into the field
 * (East Germany's of 1960/61, Bulgaria's of 1963/64).
 */
export const FIELD = Object.freeze({ most: 16, reach: 2.5, top: 8, shrink: 3 });

/** A season's key: the year it ends in, 1 August to 31 July (`1975` is 1974/75). */
export const seasonOfDate = date => {
  const [y, m] = String(date).split('-').map(Number);
  return m >= 8 ? y + 1 : y;
};
/** A season's name from its key: 1975 → '1974/75'. */
export const seasonName = year => `${year - 1}/${String(year % 100).padStart(2, '0')}`;

const isComplete = game => game.status === 'C' && Array.isArray(game.score) && game.score.length === 2 && game.score.every(Number.isFinite);
/** Whether a listed game is a Test: two countries' sides (or one and the Lions), finished, with its score. */
export function isTest(game, teams) {
  if (game.sides.length !== 2 || !isComplete(game) || !game.date) return false;
  return game.sides.every(([id]) => !NOT_TEST_SIDES.has(id) && (id === LIONS || teams[id]?.type === 'Country'));
}

/**
 * Every Test of the listing, oldest first, as the snapshot keeps it: `{ id, date, season, a, b, sa, sb, home }`, `home`
 * 1 where side a played in its own country, −1 where side b did, 0 at a neutral venue or one the record does not place.
 * A game dated 1 January is listed in both years' pages (the year's end date is inclusive): it is kept once.
 */
export function testsOf(games, teams) {
  const seen = new Set();
  return games.filter(game => isTest(game, teams) && !seen.has(game.id) && seen.add(game.id))
    .sort((x, y) => x.date.localeCompare(y.date) || Number(x.id) - Number(y.id))
    .map(game => {
      const [[a], [b]] = game.sides;
      const host = game.venue?.country ?? null;
      const home = host && teams[a]?.country === host ? 1 : host && teams[b]?.country === host ? -1 : 0;
      return { id: game.id, date: game.date, season: seasonOfDate(game.date), a, b, sa: game.score[0], sb: game.score[1], home };
    });
}

/** The Tests' sides: World Rugby id → `[name, the game's nation id or null]`, the name its latest Test lists it by. */
export function sidesOf(games, teams) {
  const sides = {};
  for (const game of games.filter(g => isTest(g, teams)).sort((x, y) => x.date.localeCompare(y.date))) {
    for (const [id, name] of game.sides) sides[id] = [name, id === LIONS ? null : nationOfName(name)];
  }
  return sides;
}

// ---------- the ratings of a season's window ----------

/**
 * The key a Test side is rated and fielded by: its nation on the game's map, so that a nation World Rugby lists under two
 * names (the USSR and Russia, Czechoslovakia and Czechia) is one side; World Rugby's id, as 'wr:<id>', for a side off the
 * map (Hong Kong) or the Lions.
 */
export const keyOf = (id, sides) => sides[id]?.[1] ?? `wr:${id}`;
/** The Lions' key (`keyOf`): no nation's, rated with the Tests but never fielded. */
export const LIONS_KEY = `wr:${LIONS}`;

/** The rows (`{ a, b }`) of the part of their graph `start` is in: a rating needs its sides connected. */
function connected(rows, start) {
  const links = new Map();
  for (const row of rows) {
    for (const [x, y] of [[row.a, row.b], [row.b, row.a]]) {
      if (!links.has(x)) links.set(x, new Set());
      links.get(x).add(y);
    }
  }
  const seen = new Set(links.has(start) ? [start] : []);
  for (const stack = [...seen]; stack.length;) for (const next of links.get(stack.pop()) ?? []) if (!seen.has(next)) { seen.add(next); stack.push(next); }
  return rows.filter(row => seen.has(row.a));
}

/**
 * The Simple Rating System of weighted games (`[{ a, b, margin, home, w }]`, the margin side a's less side b's, `home` as
 * in `testsOf`): each side's rating and one home edge that fit every margin, by weighted least squares, the ratings
 * summing to zero; `sigma` the margins' weighted spread about the fit, `reliability` the share of the ratings' variance
 * that is not their error's, as computed-ratings.mjs's srsOf, the weights scaled to a mean of one so that a game counts
 * as one toward the error; `errors` each rating's error variance. → `{ ratings, homeEdge, sigma, reliability, errors }`.
 */
export function weightedSrs(games) {
  const sides = [...new Set(games.flatMap(game => [game.a, game.b]))].sort();
  const n = sides.length, at = new Map(sides.map((side, i) => [side, i]));
  const meanWeight = games.reduce((sum, game) => sum + game.w, 0) / games.length;
  const size = n + 2;
  const m = Array.from({ length: size }, () => new Array(size).fill(0));
  const rhs = new Array(size).fill(0);
  const hasHome = games.some(game => game.home !== 0);
  for (const game of games) {
    const w = game.w / meanWeight;
    const row = new Array(n + 1).fill(0);
    row[at.get(game.a)] += 1;
    row[at.get(game.b)] -= 1;
    row[n] = game.home;
    for (let i = 0; i <= n; i++) {
      if (!row[i]) continue;
      for (let j = 0; j <= n; j++) m[i][j] += w * row[i] * row[j];
      rhs[i] += w * row[i] * game.margin;
    }
  }
  if (!hasHome) m[n][n] = 1;
  for (let i = 0; i < n; i++) { m[i][n + 1] = 1; m[n + 1][i] = 1; }
  const a = m.map((row, i) => [...row, ...Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let r = col + 1; r < size; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < 1e-12) throw new Error('The Tests do not rate every side');
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const lead = a[col][col];
    for (let c = 0; c < 2 * size; c++) a[col][c] /= lead;
    for (let r = 0; r < size; r++) {
      if (r === col || !a[r][col]) continue;
      const factor = a[r][col];
      for (let c = 0; c < 2 * size; c++) a[r][c] -= factor * a[col][c];
    }
  }
  const inverse = a.map(row => row.slice(size));
  const solution = inverse.map(row => row.reduce((sum, x, j) => sum + x * rhs[j], 0));
  const rating = sides.map((side, i) => solution[i]), edge = hasHome ? solution[n] : 0;
  let squares = 0, weights = 0;
  for (const game of games) {
    const residual = game.margin - (rating[at.get(game.a)] - rating[at.get(game.b)] + edge * game.home);
    squares += (game.w / meanWeight) * residual ** 2;
    weights += game.w / meanWeight;
  }
  const fitted = n + (hasHome ? 1 : 0) - 1;
  const sigma2 = squares / Math.max(1, weights - fitted);
  const error = sigma2 * sides.reduce((sum, side, i) => sum + inverse[i][i], 0) / n;
  const spread = rating.reduce((sum, r) => sum + r * r, 0) / n;
  return { ratings: Object.fromEntries(sides.map((side, i) => [side, rating[i]])), homeEdge: edge, sigma: Math.sqrt(sigma2),
    reliability: spread > 0 ? Math.max(0, 1 - error / spread) : 0, errors: Object.fromEntries(sides.map((side, i) => [side, sigma2 * inverse[i][i]])) };
}

/** The sides `rows` reach from England. */
function reachedOf(rows) {
  return new Set(connected(rows, ENGLAND).flatMap(row => [row.a, row.b]));
}

/**
 * The Tests of season `season`'s window (`tests`: `testsOf`'s rows, any seasons), each weighed as the window weighs its
 * season (WINDOW: 3, 2, 1), its sides by their keys (`keyOf`), those of the part of their graph England is in. Before
 * REACH_BACK.before, a nation active in the season (a Test in it or the one before) that they leave unreached is reached
 * through its own earlier Tests (REACH_BACK). → `[{ id, a, b, margin, home, w, season }]`.
 */
export function windowGames(tests, sides, season) {
  const rowOf = (test, w) => ({ id: test.id, a: keyOf(test.a, sides), b: keyOf(test.b, sides), margin: test.sa - test.sb, home: test.home, w,
    season: test.season });
  const rows = [];
  for (const test of tests) {
    const w = WINDOW[season - test.season];
    if (!(w > 0) || test.season > season) continue;
    const row = rowOf(test, w);
    if (row.a !== row.b) rows.push(row);
  }
  if (season < REACH_BACK.before) {
    const active = new Set(rows.filter(row => row.season >= season - 1).flatMap(row => [row.a, row.b]));
    let reached = reachedOf(rows), kept = rows.length;
    for (let back = WINDOW.length; back < REACH_BACK.seasons && [...active].some(key => !reached.has(key)); back++) {
      const earlier = season - back;
      if (isWarSeason(earlier)) break;
      for (const test of tests) {
        if (test.season !== earlier) continue;
        const row = rowOf(test, WINDOW.at(-1));
        if (row.a !== row.b && [row.a, row.b].some(key => active.has(key) && !reached.has(key))) rows.push(row);
      }
      const now = reachedOf(rows);
      if ([...active].some(key => now.has(key) && !reached.has(key))) kept = rows.length;
      reached = now;
    }
    rows.length = kept;
  }
  return connected(rows, ENGLAND);
}

const round = (x, places = 2) => Math.round(x * 10 ** places) / 10 ** places;

/**
 * Who season `season` fields (FIELD, docs/design/rugby-union-history.md "Who plays"), from every Test (`tests`, `testsOf`)
 * and the sides (`sidesOf`): its window's ratings, each side's shrunk rating and its reach below the eight best, and the
 * nations that pass. → `{ field, candidates, srs, sides: { key: { rating, shrunk, reach, games, active, met } }, top,
 * ratings, fit }`: `field` the fielded nations (the game's ids), strongest first (at most FIELD.most), `candidates` every
 * nation on the map that passes before the cap (the nations whose team lists the snapshots keep), `ratings` the window's
 * ratings unrounded and `fit` the whole fit (`weightedSrs`).
 */
export function fieldOf(tests, sides, season, rules = FIELD) {
  const games = windowGames(tests, sides, season);
  const srs = weightedSrs(games);
  const rated = Object.keys(srs.ratings).filter(id => id !== LIONS_KEY);
  const exposure = {}, active = new Set();
  for (const game of games) {
    for (const id of [game.a, game.b]) exposure[id] = (exposure[id] ?? 0) + game.w / WINDOW[0];
    if (game.season >= season - 1) { active.add(game.a); active.add(game.b); }
  }
  const centre = rated.reduce((sum, id) => sum + srs.ratings[id], 0) / rated.length;
  const shrunk = Object.fromEntries(rated.map(id => [id, centre + (srs.ratings[id] - centre) * exposure[id] / (exposure[id] + rules.shrink)]));
  const order = rated.slice().sort((x, y) => shrunk[y] - shrunk[x] || (x < y ? -1 : x > y ? 1 : 0));
  const top = order.slice(0, rules.top);
  const topLevel = top.reduce((sum, id) => sum + shrunk[id], 0) / top.length;
  // The Lions are four of the best nations' best, so a side that met them met the best (South Africa's of 1979/80, whose
  // only Tests in its window were the 1980 Lions').
  const best = new Set([...top, LIONS_KEY]), met = new Set(top);
  for (const game of games) {
    if (best.has(game.a)) met.add(game.b);
    if (best.has(game.b)) met.add(game.a);
  }
  const info = {};
  for (const id of order) {
    const reach = (topLevel - Math.min(srs.ratings[id], shrunk[id])) / srs.sigma;
    info[id] = { rating: round(srs.ratings[id]), shrunk: round(shrunk[id]), reach: round(reach, 3), within: reach <= rules.reach,
      games: round(exposure[id]), active: active.has(id), met: met.has(id) };
  }
  const candidates = order.filter(id => !id.startsWith('wr:') && info[id].active && info[id].met && info[id].within);
  return { field: candidates.slice(0, rules.most), candidates, top, ratings: srs.ratings, sides: info,
    srs: { homeEdge: round(srs.homeEdge), sigma: round(srs.sigma), reliability: round(srs.reliability, 4) }, fit: srs };
}

/** Every nation (the game's id) any built season can field: the nations whose team lists the snapshots keep. */
export function candidatesOf(tests, sides, rules = FIELD) {
  const all = new Set();
  for (const season of BUILT_SEASONS) for (const id of fieldOf(tests, sides, season, rules).candidates) all.add(id);
  return [...all].sort();
}

/** The Tests whose summaries the snapshots read: those in the snapshots' seasons of a candidate nation or the Lions. */
export function testSidesOf(tests, sides, candidates) {
  const read = new Set([...candidates, LIONS_KEY]);
  return tests.filter(test => test.season >= SNAPSHOT_FROM && test.season <= LAST_SEASON
    && (read.has(keyOf(test.a, sides)) || read.has(keyOf(test.b, sides))));
}

// ---------- a season's snapshot ----------

/** World Rugby's positions → the game's. */
const POSITION_OF = Object.freeze({ PR: 'PR', HK: 'HK', SR: 'LK', LK: 'LK', FL: 'FL', N8: 'N8', SH: 'SH', FH: 'FH', CE: 'CE', WI: 'WG',
  WG: 'WG', FB: 'FB' });
/** A starter's position by his number, where the record gives a number and no position. */
const NUMBER_POSITION = Object.freeze({ 1: 'PR', 2: 'HK', 3: 'PR', 4: 'LK', 5: 'LK', 6: 'FL', 7: 'FL', 8: 'N8', 9: 'SH', 10: 'FH',
  11: 'WG', 12: 'CE', 13: 'CE', 14: 'WG', 15: 'FB' });
export const POSITIONS = Object.freeze(['PR', 'HK', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB']);
/** The service's scoring groups → what each was: a try (a penalty try among them), a conversion, a penalty goal, a drop goal, a goal from a mark. */
const SCORE_GROUP = Object.freeze({ Try: 'try', PenTry: 'try', penaltyTries: 'try', Con: 'con', Pen: 'pen', dropGoals: 'drop', DG: 'drop',
  Drop: 'drop', GM: 'mark', goalFromMark: 'mark', Mark: 'mark' });
/** The order of a side's counted scores in a snapshot's Test row and of a player's in his record. */
export const SCORES = Object.freeze(['try', 'con', 'pen', 'drop', 'mark']);

/**
 * The places World Rugby gives a starter no position of the game's for, as the old team lists name them: a forward, a
 * half back, a five-eighth (New Zealand's first, the fly-half, and second, the inside centre), a three-quarter, a back
 * (the full-back of the day: "Bck" stands where the full-back's place is), or one it does not know. Each takes, in the
 * list's order, the first of its places by number (1 to 15, NUMBER_POSITION) that the starters of a named position have
 * left free (`placesOf`): the lists keep the old order, forwards first, then the halves, the three-quarters from wing to
 * wing, and the back. A back of any kind takes any free back's place when its own are taken (England's seven
 * three-quarters of January 1909); one with no place left counts at no known position (UNKNOWN), and his position comes
 * from his other starts.
 */
const VAGUE_PLACES = Object.freeze({ Fwd: [1, 2, 3, 4, 5, 6, 7, 8], '1/2': [9, 10], '5/8': [10, 12, 13], '3/4': [11, 12, 13, 14], Bck: [15],
  '?': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] });
const BACK_PLACES = Object.freeze([9, 10, 11, 12, 13, 14, 15]);
export const UNKNOWN = '?';

/**
 * The starters' positions of one team list (`starters`: each `{ position, number }` as World Rugby gives it), in its order:
 * a named position (POSITION_OF) or a number without one as it is (NUMBER_POSITION), each holding the first free place of
 * its position; then each vague one (VAGUE_PLACES) at the first place of its own left free, a back at any free back's
 * place after them, else UNKNOWN.
 */
function placesOf(starters) {
  const free = new Set(Object.keys(NUMBER_POSITION).map(Number));
  const named = starters.map(({ position, number }) => POSITION_OF[position] ?? (position == null ? NUMBER_POSITION[number] ?? null : null));
  for (const code of named) {
    const place = [...free].find(n => NUMBER_POSITION[n] === code);
    if (place) free.delete(place);
  }
  return starters.map(({ position }, i) => {
    if (named[i]) return named[i];
    const own = VAGUE_PLACES[position] ?? VAGUE_PLACES['?'];
    const place = own.find(n => free.has(n)) ?? (position in VAGUE_PLACES && position !== 'Fwd' && position !== '?' ? BACK_PLACES.find(n => free.has(n)) : undefined);
    if (place == null) return UNKNOWN;
    free.delete(place);
    return NUMBER_POSITION[place];
  });
}

const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen'];

/**
 * A player's name as World Rugby gives it, its whitespace made single spaces (a line break inside one, two spaces), and
 * the jersey number it tells namesakes apart by ("Justinski (8)", beside "Justinski (lock)") spelled out: a name holds
 * no digit.
 */
export const cleanName = name => String(name).replace(/\s+/g, ' ').trim()
  .replace(/\((\d{1,2})\)/g, (all, n) => (NUMBER_WORDS[Number(n)] ? `(number ${NUMBER_WORDS[Number(n)]})` : all));

/**
 * A team list's players, the coach and the tour's officials left out (listed with neither number nor position):
 * `[{ id, name, start, bench }]`, `start` a starter's position (`placesOf`: UNKNOWN where the list leaves him none of the
 * game's), null for a replacement.
 */
export function listOf(side) {
  const out = [];
  for (const [id, name, number, position, replacement, label] of side.list) {
    if (position == null && number == null) continue;
    if (label && /coach|manager|staff|secretary|committee/i.test(label)) continue;
    const bench = replacement || position === 'Rep' || (position == null && number > 15);
    if (!bench && position != null && !POSITION_OF[position] && !VAGUE_PLACES[position]) throw new Error(`Unknown position ${position} (${name}, ${label})`);
    out.push({ id, name: cleanName(name), start: null, bench, position, number });
  }
  const starters = out.filter(player => !player.bench);
  placesOf(starters).forEach((start, i) => { starters[i].start = start; });
  return out.map(({ id, name, start, bench }) => ({ id, name, start, bench }));
}

/**
 * The day a penalty try became seven points, its conversion awarded without a kick (World Rugby's law trial from 1 July
 * 2017, in law since 2018). World Rugby records one as a try of no scorer, at five: from that day it counts as a try and
 * its conversion, the points it was worth.
 */
export const PENALTY_TRY_SEVEN = '2017-07-01';

/**
 * A side's scores in a summary of a game played on `date`, by kind and scorer: `{ counts: [tries, cons, pens, drops, marks],
 * by: Map(player → counts) }`. A penalty try of seven (a try of no scorer, from PENALTY_TRY_SEVEN) brings its conversion.
 */
export function scoresOf(side, date = '') {
  const counts = SCORES.map(() => 0), by = new Map();
  for (const [group, , playerId] of side.scoring) {
    const kind = SCORE_GROUP[group];
    if (!kind) throw new Error(`Unknown scoring group ${group}`);
    const k = SCORES.indexOf(kind);
    counts[k] += 1;
    if (kind === 'try' && !playerId && date >= PENALTY_TRY_SEVEN) counts[SCORES.indexOf('con')] += 1;
    if (playerId) {
      if (!by.has(playerId)) by.set(playerId, SCORES.map(() => 0));
      by.get(playerId)[k] += 1;
    }
  }
  return { counts, by };
}

/**
 * Season `season`'s snapshot (scripts/data/rugby-union-tests/<season>.json), from its Tests (`tests`: `testsOf`'s rows of
 * the season), the sides (`sidesOf`), the summaries read (`summaries`: game id → `summaryOf`), and the candidate nations
 * (`candidates`, the game's ids):
 * - `tests`: [id, date, side a, side b, a's score, b's score, home (1, −1, 0), a's scores, b's scores], the scores a side's
 *   [tries, conversions, penalty goals, drop goals, goals from a mark] where its team list was read, else null;
 * - `sides`: each of the season's Test sides, World Rugby id → [name, the game's nation id or null];
 * - `players`: each player a candidate nation or the Lions listed, by World Rugby id: [name, records], a record a side's
 *   [side, starts by position, times on the bench, tries, conversions, penalty goals, drop goals, goals from a mark].
 */
export function seasonSnapshotOf({ season, tests, sides, summaries, candidates, source }) {
  const kept = new Set([...candidates, LIONS_KEY]);
  const rows = [], players = new Map(), seasonSides = {};
  for (const test of tests) {
    if (test.season !== season) throw new Error(`Test ${test.id} is of ${test.season}, not ${season}`);
    seasonSides[test.a] = sides[test.a];
    seasonSides[test.b] = sides[test.b];
    const summary = summaries[test.id];
    let scored = [null, null];
    if (summary && summary.sides.some(side => side.list.length)) {
      if (summary.sides.length !== 2 || summary.sides[0].id !== test.a || summary.sides[1].id !== test.b) {
        throw new Error(`Game ${test.id}'s summary does not name its listed sides`);
      }
      scored = summary.sides.map(side => (side.list.length ? scoresOf(side, test.date) : null));
      summary.sides.forEach((side, i) => {
        if (!kept.has(keyOf(side.id, sides)) || !side.list.length) return;
        for (const player of listOf(side)) {
          if (!players.has(player.id)) players.set(player.id, { name: player.name, records: new Map() });
          const entry = players.get(player.id);
          entry.name = player.name;
          if (!entry.records.has(side.id)) entry.records.set(side.id, { starts: {}, bench: 0, scores: SCORES.map(() => 0) });
          const record = entry.records.get(side.id);
          if (player.bench) record.bench += 1;
          else record.starts[player.start] = (record.starts[player.start] ?? 0) + 1;
          const own = scored[i].by.get(player.id);
          if (own) own.forEach((n, k) => { record.scores[k] += n; });
        }
      });
    }
    rows.push([test.id, test.date, test.a, test.b, test.sa, test.sb, test.home, scored[0]?.counts ?? null, scored[1]?.counts ?? null]);
  }
  const sortedSides = Object.fromEntries(Object.entries(seasonSides).sort((x, y) => Number(x[0]) - Number(y[0])));
  const sortedPlayers = Object.fromEntries([...players.entries()].sort((x, y) => Number(x[0]) - Number(y[0])).map(([id, { name, records }]) => [id,
    [name, [...records.entries()].sort((x, y) => Number(x[0]) - Number(y[0])).map(([side, r]) => [side,
      Object.fromEntries([...POSITIONS, UNKNOWN].filter(code => r.starts[code]).map(code => [code, r.starts[code]])), r.bench, ...r.scores])]]));
  return { source, season: seasonName(season), sides: sortedSides, tests: rows, players: sortedPlayers };
}

/** A season's snapshot as committed: one Test, side or player a line, so a change reads as a diff. */
export function seasonSnapshotText(snapshot) {
  const block = (key, entries, open, close) => `  ${JSON.stringify(key)}: ${open}${entries.length ? `\n${entries.join(',\n')}\n  ` : ''}${close}`;
  return `{\n  "source": ${JSON.stringify(snapshot.source)},\n  "season": ${JSON.stringify(snapshot.season)},\n${[
    block('sides', Object.entries(snapshot.sides).map(([id, row]) => `    ${JSON.stringify(id)}: ${JSON.stringify(row)}`), '{', '}'),
    block('tests', snapshot.tests.map(row => `    ${JSON.stringify(row)}`), '[', ']'),
    block('players', Object.entries(snapshot.players).map(([id, row]) => `    ${JSON.stringify(id)}: ${JSON.stringify(row)}`), '{', '}'),
  ].join(',\n')}\n}\n`;
}

/** A snapshot's Tests as `testsOf`'s rows (a season's build reads its window's snapshots together). */
export const snapshotTests = (snapshot, season) => snapshot.tests.map(([id, date, a, b, sa, sb, home]) => ({ id, date, season, a, b, sa, sb, home }));

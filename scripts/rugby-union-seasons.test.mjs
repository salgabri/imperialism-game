// Rugby union's earlier seasons, 1905/06 to 2024/25 but the wars' (docs/design/rugby-union-history.md): World Rugby's
// record of each Test read as the snapshots keep it, who plays, the seasons built from it, their rules and scoring by era,
// the names, land and theatres of their day, and the live chart under their rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_RUGBY_UNION_SEASONS } from '../src/data/rugbyUnionSeasons.js';
import { UNION_SCORING } from '../src/data/unionScoring.js';
import { NATIONS, SCOPES, buildTeam, isEuropeanScope, makeRng, selectLineup, teamEff } from '../src/data/teams.js';
import { nationTheatre, nationTheatres } from '../src/data/scopes.js';
import { BUILT_IN_SETS, decodeFootballSet, fieldedNations, heldShapes, seasonSport, setHasClubs, setHasNations, setKindOf } from '../src/engine/footballSets.js';
import { contentHash } from '../src/data/footballSetBuild.js';
import { matchSport } from '../src/sports/index.js';
import {
  FIRST_RULES_YEAR, POINTS, RULES_TODAY, deciderOdds, markPointsOf, rugbyUnion, rugbyUnionIn, rugbyUnionStrength, rulesIn, rulesOf,
} from '../src/sports/rugbyUnion.js';
import { estimateWinProbability } from '../src/engine/odds.js';
import { isLiveModel, liveModelFor, winProbabilityAt } from '../src/engine/winProbability.js';
import {
  BUILT_SEASONS, FIELD, FIRST_SEASON, LAST_SEASON, PENALTY_TRY_SEVEN, REACH_BACK, SNAPSHOT_FROM, UNKNOWN, WAR_SEASONS, cleanName, fieldOf, isWarSeason, keyOf,
  listOf, nationOfName, ratedSeasonsOf, scoresOf, seasonName, seasonOfDate, snapshotTests, weightedSrs,
} from './lib/rugby-union-history.mjs';
import { territoryOf } from './lib/rugby-union-seasons.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const SNAPSHOTS = 'scripts/data/rugby-union-tests';
const snapshotOf = year => JSON.parse(read(`${SNAPSHOTS}/${seasonName(year).replace('/', '-')}.json`));
const docOf = id => JSON.parse(read(`public/rugby-union/${id}.json`));
const YEARS = [...BUILT_SEASONS];
let audit;
const auditOf = id => (audit ??= JSON.parse(read('docs/design/rugby-union-seasons-audit.json'))).find(row => row.id === id);
const sportOfSeason = id => seasonSport(decodeFootballSet(docOf(id), id));
const seasonSettings = id => ({ sport: 'rugby-union', layer: 'nations', dataSet: id, dataYear: Number(id.slice(3)) });

// ---------- the record ----------

test('World Rugby\'s sides are the game\'s nations by name, one nation under each of its names', () => {
  assert.deepEqual(['USSR', 'Russia', 'Czechoslovakia', 'Czech Republic', 'West Germany', 'Germany', 'Western Samoa', 'Samoa', 'USA', 'Yugoslavia']
    .map(nationOfName), ['643', '643', '203', '203', '276', '276', '882', '882', '840', '688']);
  assert.deepEqual(['Hong Kong China', 'Chinese Taipei', 'Arabian Gulf', 'Atlantis'].map(nationOfName), [null, null, null, null]);
  assert.deepEqual(['England', 'Scotland', 'Wales', 'Ireland'].map(nationOfName), ['826', 'SCO', 'WAL', '372']);
  // A side off the map keeps World Rugby's id; the Lions never field.
  assert.equal(keyOf('55', { 55: ['British & Irish Lions', null] }), 'wr:55');
  assert.equal(keyOf('34', { 34: ['England', '826'] }), '826');
  // A season runs from August to July.
  assert.deepEqual(['1974-08-01', '1975-03-15', '1975-07-31'].map(seasonOfDate), [1975, 1975, 1975]);
  assert.equal(seasonName(1975), '1974/75');
  assert.equal(seasonName(2000), '1999/00');
});

test('a team list keeps the players, a vague place at the first of its own left free, and refuses a position it does not know', () => {
  const side = {
    list: [['1', 'A Prop', 1, 'PR', false, 'Prop'], ['2', 'A Lock', 4, 'SR', false, 'Lock'], ['3', 'A Wing', 11, 'WI', false, 'Wing'],
      ['4', 'A Forward', 6, 'Fwd', false, 'Forward'], ['5', 'By Number', 9, null, false, null], ['6', 'A Replacement', 16, 'Rep', false, 'Replacement'],
      ['7', 'A Coach', null, null, false, 'Head Coach'], ['8', 'A Manager', null, null, false, 'Tour Manager'], ['9', 'Bench By Number', 18, null, false, null]],
    scoring: [['Try', 'T5', '3'], ['Con', 'C2', '5'], ['Pen', 'P3', '5'], ['dropGoals', 'DG', '5'], ['GM', null, '1']],
  };
  assert.deepEqual(listOf(side).map(p => [p.name, p.start, p.bench]), [['A Prop', 'PR', false], ['A Lock', 'LK', false], ['A Wing', 'WG', false],
    ['A Forward', 'HK', false], ['By Number', 'SH', false], ['A Replacement', null, true], ['Bench By Number', null, true]]);
  // The old lists' forwards, half backs and threequarters (England's of 1908/09) fill their places in the order listed; a
  // back no place of its own is left for takes any back's, and an unknown place the first free of all.
  const listed = (...codes) => ({ list: codes.map((code, i) => [String(i + 1), `P${i + 1}`, null, code, false, null]), scoring: [] });
  assert.deepEqual(listOf(listed(...Array(8).fill('Fwd'), '3/4', '3/4', '3/4', '3/4', '1/2', '1/2', 'Bck')).map(p => p.start),
    ['PR', 'HK', 'PR', 'LK', 'LK', 'FL', 'FL', 'N8', 'WG', 'CE', 'CE', 'WG', 'SH', 'FH', 'FB']);
  assert.deepEqual(listOf(listed('?', 'Bck', 'FB')).map(p => p.start), ['PR', 'SH', 'FB']);
  assert.deepEqual(listOf(listed(...Array(9).fill('Fwd'))).map(p => p.start).slice(7), ['N8', UNKNOWN], 'a ninth forward has no place');
  const { counts, by } = scoresOf(side);
  assert.deepEqual(counts, [1, 1, 1, 1, 1], 'a try, a conversion, a penalty goal, a drop goal, a goal from a mark');
  assert.equal(by.get('5').join(','), '0,1,1,1,0');
  assert.throws(() => listOf({ list: [['1', 'Odd', 3, 'XX', false, 'Rover']], scoring: [] }), /Unknown position/);
  // A name's whitespace is single spaces, and the jersey number World Rugby tells two of one name apart by is spelled out.
  assert.deepEqual(['M\r\nM Barki', 'Giorgi  Kartvelishvili', 'Justinski (8)', 'Justinski (lock)', ' Andy Moore (S/H) '].map(cleanName),
    ['M M Barki', 'Giorgi Kartvelishvili', 'Justinski (number eight)', 'Justinski (lock)', 'Andy Moore (S/H)']);
  assert.throws(() => scoresOf({ list: [], scoring: [['Bonus', null, '1']] }), /scor/i);
  // A penalty try, a try of no scorer: seven points from 1 July 2017, its conversion awarded; before, a try to convert.
  const penaltyTry = { list: [], scoring: [['Try', 'T5', null], ['Try', 'T5', '3']] };
  assert.deepEqual(scoresOf(penaltyTry, '2017-06-30').counts, [2, 0, 0, 0, 0]);
  assert.deepEqual(scoresOf(penaltyTry, PENALTY_TRY_SEVEN).counts, [2, 1, 0, 0, 0]);
  assert.equal(scoresOf(penaltyTry, '2022-08-06').by.get('3').join(','), '1,0,0,0,0');
});

test('the weighted Simple Rating System fits the margins, sums to zero and measures each rating\'s error', () => {
  const games = [{ a: 'A', b: 'B', margin: 10, home: 0, w: 1 }, { a: 'B', b: 'C', margin: 10, home: 0, w: 1 }, { a: 'A', b: 'C', margin: 20, home: 0, w: 1 },
    { a: 'C', b: 'A', margin: -18, home: 0, w: 3 }];
  const fit = weightedSrs(games);
  assert.ok(Math.abs(Object.values(fit.ratings).reduce((s, x) => s + x, 0)) < 1e-9);
  assert.ok(fit.ratings.A > fit.ratings.B && fit.ratings.B > fit.ratings.C);
  assert.ok(Object.values(fit.errors).every(x => x > 0));
  assert.ok(fit.reliability > 0.5 && fit.reliability <= 1);
});

test('the snapshots hold every season from 1900/01, one entry a line, each Test with its scores and its sides\' counts', () => {
  const files = readdirSync(new URL(`../${SNAPSHOTS}/`, import.meta.url)).filter(name => name.endsWith('.json')).sort();
  assert.equal(files.length, LAST_SEASON - SNAPSHOT_FROM + 1);
  assert.deepEqual([files[0], files.at(-1)], ['1900-01.json', '2024-25.json']);
  // The wars' seasons are kept, the few Tests of their edges among them: 1914/15's two in August 1914, 1945/46's seven
  // Victory Internationals.
  assert.deepEqual([1915, 1917, 1941, 1946].map(year => snapshotOf(year).tests.length), [2, 0, 0, 7]);
  for (const year of [SNAPSHOT_FROM, 1925, 1975, 2000, LAST_SEASON]) {
    const snap = snapshotOf(year);
    assert.equal(snap.season, seasonName(year));
    assert.equal(snap.source.provider, 'World Rugby');
    assert.ok(snap.tests.length >= (year < 1960 ? 6 : 10), `${year}: ${snap.tests.length} Tests`);
    for (const [id, date, a, b, sa, sb, home, ca, cb] of snap.tests) {
      assert.equal(seasonOfDate(date), year, `${id} ${date}`);
      assert.ok(Object.hasOwn(snap.sides, a) && Object.hasOwn(snap.sides, b));
      assert.ok(Number.isInteger(sa) && Number.isInteger(sb) && [1, 0, -1].includes(home));
      for (const counts of [ca, cb]) assert.ok(counts === null || (counts.length === 5 && counts.every(n => Number.isInteger(n) && n >= 0)));
    }
    assert.equal(snapshotTests(snap, year).length, snap.tests.length);
    for (const [name, records] of Object.values(snap.players)) {
      assert.ok(typeof name === 'string' && name.trim());
      for (const [side, starts, bench, ...scores] of records) {
        assert.ok(Object.hasOwn(snap.sides, side));
        assert.ok(Object.entries(starts).every(([pos, n]) => Number.isInteger(n) && n > 0 && pos.length <= 2));
        assert.ok(Number.isInteger(bench) && scores.length === 5);
      }
    }
  }
});

// ---------- who plays ----------

test('a season fields at most sixteen nations of real standing by its Tests, the strongest first', () => {
  const tests = YEARS.flatMap(year => (year >= 1975 && year <= 1977 ? snapshotTests(snapshotOf(year), year) : []));
  const sides = Object.assign({}, ...[1975, 1976, 1977].map(year => snapshotOf(year).sides));
  const field = fieldOf(tests, sides, 1977);
  assert.ok(field.field.length <= FIELD.most && field.field.length >= 10);
  for (const key of field.field) {
    const info = field.sides[key];
    assert.ok(info.active && info.met && info.within && info.reach <= FIELD.reach, `${NATIONS[key][0]} ${JSON.stringify(info)}`);
  }
  for (const id of ['826', '250', '372', 'SCO', 'WAL', '554', '036']) assert.ok(field.field.includes(id), NATIONS[id][0]);
  assert.ok(field.field.every(key => !key.startsWith('wr:')), 'the Lions and the sides off the map never field');
});

test('the seasons run from 1905/06 but the wars\', and before 1960/61 a nation\'s rating reaches back to its own last Tests', () => {
  assert.equal(FIRST_SEASON, 1906);
  assert.deepEqual(WAR_SEASONS, [[1915, 1919], [1940, 1946]]);
  assert.deepEqual([1914, 1915, 1919, 1920, 1939, 1940, 1946, 1947].map(isWarSeason), [false, true, true, false, false, true, true, false]);
  assert.equal(BUILT_SEASONS.length, LAST_SEASON - FIRST_SEASON + 1 - 12);
  assert.ok(BUILT_SEASONS.every(year => !isWarSeason(year)));
  assert.deepEqual(ratedSeasonsOf(1961), [1961, 1960, 1959]);
  assert.deepEqual(ratedSeasonsOf(1960), [1960, 1959, 1958, 1957, 1956, 1955]);
  assert.equal(SNAPSHOT_FROM, FIRST_SEASON - REACH_BACK.seasons + 1);
  const fieldIn = (season, years) => {
    const snaps = years.map(snapshotOf);
    return fieldOf(snaps.flatMap((snap, k) => snapshotTests(snap, years[k])), Object.assign({}, ...snaps.slice().reverse().map(snap => snap.sides)), season).field;
  };
  // France, out of the championship from 1931/32, met only Germany in 1934/35's window: its own last Tests against the
  // home four connect them, and both field. The war ends a reach: 1919/20 reads no Test of 1914/15.
  const plain = fieldIn(1935, [1935, 1934, 1933]), reached = fieldIn(1935, ratedSeasonsOf(1935));
  assert.ok(!plain.includes('250') && !plain.includes('276'));
  for (const id of ['250', '276', '554', '036', '710']) assert.ok(reached.includes(id), NATIONS[id][0]);
  assert.deepEqual(fieldIn(1920, ratedSeasonsOf(1920)).sort(), fieldIn(1920, [1920, 1919, 1918]).sort());
  assert.ok(!fieldIn(1920, ratedSeasonsOf(1920)).includes('554'), 'New Zealand, met by no side of 1919/20, sits it out');
});

// ---------- the seasons ----------

test('the built-in earlier seasons are 1905/06 to 2024/25 but the wars\', newest first, each its own file and version; their clubs from 2021/22', () => {
  assert.deepEqual(BUILT_IN_RUGBY_UNION_SEASONS.map(entry => entry.year), YEARS.slice().reverse());
  for (const entry of BUILT_IN_RUGBY_UNION_SEASONS) {
    assert.equal(entry.id, `ru-${entry.year}`);
    assert.equal(entry.season, seasonName(entry.year));
    assert.equal(setKindOf(entry.id), 'ru');
    // 2021/22 to 2024/25 field their clubs too (scripts/rugby-union-club-seasons.test.mjs).
    const clubs = entry.year >= 2022;
    assert.deepEqual([setHasNations(entry.id), setHasClubs(entry.id)], [true, clubs]);
    assert.deepEqual(BUILT_IN_SETS.find(set => set.id === entry.id).version, entry.version);
    const doc = docOf(entry.id);
    assert.equal(doc.version, entry.version);
    assert.equal(doc.version, `${doc.id}-${contentHash(doc)}`);
    assert.deepEqual([doc.year, doc.season, doc.label, doc.local, doc.clubs.length > 0], [entry.year, entry.season, entry.label, false, clubs]);
    assert.deepEqual([doc.source.provider, doc.source.method, doc.source.computed], ['World Rugby', 'computed', true]);
    assert.ok(Object.hasOwn(UNION_SCORING, entry.id), `${entry.id} has its scoring`);
  }
});

test('every season decodes and fields its nations, 10 to 16 of them from 1960/61 and 5 to 15 before, the championship of the day among them', () => {
  for (const { id, year } of BUILT_IN_RUGBY_UNION_SEASONS) {
    const doc = docOf(id);
    const sport = sportOfSeason(id);
    const fielded = fieldedNations(sport);
    assert.deepEqual(fielded.slice().sort(), Object.keys(doc.nations).sort(), `${id}: every listed nation fields a real side`);
    assert.ok(fielded.length >= (year >= 1961 ? 10 : 5) && fielded.length <= (year >= 1961 ? FIELD.most : 15), `${id}: ${fielded.length}`);
    // The home four always; France from its first championship, 1909/10, but 1936/37 to 1938/39, when its last Tests
    // against the home four were more than six seasons old; New Zealand and Australia from 1960/61, and before it in the
    // seasons of their Tests with the north.
    const france = year >= 1910 && (year < 1937 || year > 1939);
    for (const nation of ['826', '372', 'SCO', 'WAL', ...(france ? ['250'] : []), ...(year >= 1961 ? ['554', '036'] : [])]) {
      assert.ok(fielded.includes(nation), `${id}: ${NATIONS[nation][0]}`);
    }
    if (year >= 2000) assert.ok(fielded.includes('380'), `${id}: Italy, of the Six Nations`);
    if (year >= 1937 && year <= 1939) assert.ok(!fielded.includes('250'), `${id}: France, unlinked`);
    assert.equal(doc.territory.merged.NIR, '372');
    for (const [shape, holder] of Object.entries(doc.territory.merged)) assert.ok(fielded.includes(holder) && !fielded.includes(shape), `${id}: ${shape} in ${holder}`);
    for (const [str, real, squad] of Object.values(doc.nations)) {
      assert.ok(real === squad.length && real >= 15 && real <= 30);
      assert.ok(squad.every(([name, pos, rating]) => name && pos && rating >= 1 && rating <= 99));
      assert.ok(str >= 50 && str <= 99);
    }
  }
});

// The strength a nation plays at in season `id`: its lineup as the game picks it (generated players at the middle of their
// draw), weighed under the season's rules, its bench as little as its day's replacements played.
const playedAt = (id, nation) => {
  const season = sportOfSeason(id);
  return rugbyUnionStrength(selectLineup(buildTeam(nation, () => 0.5, season)), matchSport(seasonSettings(id)).rules);
};

test('the nations stand in their day\'s order: the best of each era at the top, its weakest well below', () => {
  const strength = playedAt;
  // New Zealand and South Africa lead the sixties; Wales leads the late seventies; England 2003; South Africa 2024/25.
  assert.ok(strength('ru-1963', '554') >= 90 && strength('ru-1963', '710') >= 90);
  assert.ok(strength('ru-1978', 'WAL') >= strength('ru-1978', '826'));
  assert.ok(strength('ru-2003', '826') >= Math.max(...Object.keys(docOf('ru-2003').nations).map(nation => strength('ru-2003', nation))) - 1.5);
  for (const { id } of BUILT_IN_RUGBY_UNION_SEASONS) {
    const strengths = Object.keys(docOf(id).nations).map(nation => strength(id, nation)).sort((a, b) => b - a);
    assert.ok(strengths[0] >= 88 && strengths[0] <= 99, `${id}: the best at ${strengths[0]}`);
    // 1964/65's eleven are the closest of the seasons from 1960/61: the founding eight, Romania, Fiji and Italy. Before,
    // the seasons of close Five Nations results and tourists linked by an old Test or two are closer still.
    assert.ok(strengths.at(-1) < strengths[0] - (BUILT_IN_RUGBY_UNION_SEASONS.find(entry => entry.id === id).year >= 1961 ? 6 : 4),
      `${id}: the weakest at ${strengths.at(-1)}`);
  }
  // The 1905/06 All Blacks, the 1912/13 Springboks, England of its Grand Slams of 1920/21 and 1923/24, the 1924/25
  // Invincibles: each its season's best. The newcomers start well below: France in 1909/10, Germany in the 1930s.
  for (const [id, best] of [['ru-1906', '554'], ['ru-1913', '710'], ['ru-1921', '826'], ['ru-1924', '826'], ['ru-1925', '554']]) {
    const nations = Object.keys(docOf(id).nations);
    assert.equal(nations.reduce((a, b) => (strength(id, b) > strength(id, a) ? b : a)), best, `${id}: ${NATIONS[best][0]} the best`);
  }
  assert.ok(strength('ru-1910', '250') < strength('ru-1910', '826') - 8);
  assert.ok(strength('ru-1935', '276') < strength('ru-1935', '250') - 8);
});

// ---------- rules and scoring by era ----------

test('each season plays its day\'s points and replacements at its Tests\' scoring; the built-in season today\'s, the very same sport', () => {
  assert.equal(matchSport({ sport: 'rugby-union', layer: 'nations' }), rugbyUnion);
  assert.equal(rugbyUnionIn({}), rugbyUnion);
  assert.deepEqual([1961, 1968, 1969, 1971, 1972, 1992, 1993, 1996, 1997, null].map(year => Object.values(rulesOf(year))),
    [[3, 3, 0], [3, 3, 0], [3, 3, 0.035], [3, 3, 0.035], [4, 3, 0.035], [4, 3, 0.035], [5, 3, 0.035], [5, 3, 0.035], [5, 3, 0.35], [5, 3, 0.35]]);
  const sixties = matchSport(seasonSettings('ru-1965'));
  assert.notEqual(sixties, rugbyUnion);
  assert.equal(sixties, matchSport(seasonSettings('ru-1965')), 'one rules object a season');
  assert.deepEqual(sixties.rules, { ...RULES_TODAY, tryPoints: 3, fieldGoalPoints: 3, benchShare: 0, season: 'ru-1965', ...UNION_SCORING['ru-1965'].scoring });
  assert.deepEqual(sixties.scoreValues, { try: 3, penalty: 3, field: 3 });
  assert.deepEqual(rulesIn('ru-1899', 1899), { ...RULES_TODAY, tryPoints: 3, fieldGoalPoints: 4, benchShare: 0, season: 'ru-1899' });
  for (const { id } of BUILT_IN_RUGBY_UNION_SEASONS) {
    const { scoring, points, tries, conversions } = UNION_SCORING[id];
    assert.ok(scoring.tries > 0 && scoring.penalties > 0 && scoring.fieldGoals >= 0 && scoring.fieldGoals <= 1 && scoring.openFieldGoals >= 0);
    assert.ok(Math.abs(scoring.conversions - conversions) <= 1e-4, `${id}: the season's own conversion rate`);
    assert.ok(points > 5 && points < 40 && tries > 0.5 && tries < 5, `${id}: ${points} points, ${tries} tries`);
  }
  // The game scored far less in the sixties than it does now.
  assert.ok(UNION_SCORING['ru-1962'].points < UNION_SCORING['ru-2024'].points / 2);
});

test('the rules go back to 1893/94, the three-point try\'s first: a drop goal four points to 1947/48, a goal from a mark four to 1904/05', () => {
  assert.equal(FIRST_RULES_YEAR, 1894);
  assert.ok(SNAPSHOT_FROM >= FIRST_RULES_YEAR, 'every Test a season reads is scored by rules of its own day');
  assert.deepEqual([1894, 1906, 1948, 1949, 1960].map(year => Object.values(rulesOf(year))), [[3, 4, 0], [3, 4, 0], [3, 4, 0], [3, 3, 0], [3, 3, 0]]);
  assert.throws(() => rulesOf(1893), /try was worth less than a conversion/);
  assert.deepEqual([1894, 1905, 1906, 1960, 1977, null].map(markPointsOf), [4, 4, 3, 3, 3, 3]);
  assert.equal(markPointsOf(null), POINTS.PENALTY_GOAL);
});

test('every season scores like its Tests under its own day\'s rules (the audit\'s model against its record)', () => {
  for (const { id } of BUILT_IN_RUGBY_UNION_SEASONS) {
    const { real, model } = auditOf(id).scoring;
    assert.ok(Math.abs(model.points / real.points - 1) < 0.04, `${id}: points ${model.points} v ${real.points}`);
    assert.ok(Math.abs(model.tries - real.tries) < 0.08, `${id}: tries ${model.tries} v ${real.tries}`);
    assert.ok(Math.abs(model.penalties - real.penalties) < 0.1, `${id}: penalty goals ${model.penalties} v ${real.penalties}`);
    assert.ok(Math.abs(model.drops - real.drops) < 0.05, `${id}: drop goals ${model.drops} v ${real.drops}`);
  }
});

test('a game of 1965 plays three-point tries and drop goals, no replacements, and adds up', () => {
  const sport = matchSport(seasonSettings('ru-1965'));
  const season = sportOfSeason('ru-1965');
  const ids = fieldedNations(season);
  const teams = ids.map(id => buildTeam(id, makeRng(1965), season));
  const rng = makeRng(65);
  for (let i = 0; i < 400; i++) {
    const a = teams[i % teams.length], d = teams[(i * 7 + 3) % teams.length];
    if (a === d) continue;
    const result = sport.simulate(rng, a, d, 6, teamEff(a), teamEff(d));
    assert.notEqual(result.ga, result.gd);
    const sum = id => result.ev.filter(e => e.tid === id).reduce((s, e) => s + e.pts, 0);
    assert.deepEqual([sum(a.id), sum(d.id)], [result.ga, result.gd]);
    for (const e of result.ev) assert.ok(e.kind === 'try' ? e.pts === 3 || e.pts === 3 + POINTS.CONVERSION : e.pts === 3, JSON.stringify(e));
  }
});

// ---------- names, land and theatres ----------

test('the Soviet Union and Czechoslovakia field under their names, on their members\' land; Western Samoa to 1995/96', () => {
  assert.deepEqual(territoryOf(1985, new Set(['643', '203', '372'])).merged['804'], '643');
  assert.equal(territoryOf(1985, new Set(['643', '203', '372'])).merged['703'], '203');
  assert.equal(territoryOf(1993, new Set(['643', '203', '372'])).merged['703'], undefined);
  assert.equal(territoryOf(1985, new Set(['372'])).merged['804'], undefined, 'a holder that does not field holds nothing');
  const soviet = BUILT_IN_RUGBY_UNION_SEASONS.find(({ id, year }) => year <= 1991 && Object.hasOwn(docOf(id).nations, '643'));
  assert.ok(soviet, 'a season fields the Soviet Union');
  const sport = sportOfSeason(soviet.id);
  assert.equal(sport.playsAs['643'].name, 'Soviet Union');
  assert.ok(heldShapes(sport).some(([shape, holder]) => shape === '804' && holder === '643'), 'Ukraine in the Soviet Union');
  const samoa = BUILT_IN_RUGBY_UNION_SEASONS.find(({ id, year }) => year <= 1996 && Object.hasOwn(docOf(id).nations, '882'));
  assert.equal(sportOfSeason(samoa.id).playsAs['882'].name, 'Western Samoa');
  assert.equal(sportOfSeason('ru-2015').playsAs?.['882'], undefined);
});

test('Germany fields whole before its division, on East Germany\'s land too', () => {
  assert.equal(territoryOf(1935, new Set(['276', '250'])).merged['278'], '276');
  assert.equal(territoryOf(1950, new Set(['276', '250'])).merged['278'], undefined, 'divided from 1945/46');
  assert.equal(territoryOf(1935, new Set(['250'])).merged['278'], undefined);
  const germany = BUILT_IN_RUGBY_UNION_SEASONS.filter(({ id, year }) => year <= 1945 && Object.hasOwn(docOf(id).nations, '276'));
  assert.ok(germany.length >= 3, 'Germany fields in the late 1920s and the 1930s');
  for (const { id } of germany) {
    const sport = sportOfSeason(id);
    assert.ok(heldShapes(sport).some(([shape, holder]) => shape === '278' && holder === '276'), id);
    assert.equal(sport.playsAs?.['276'], undefined, `${id}: Germany, not West Germany`);
  }
});

test('the championship of the day is the European theatre, the Home, Five or Six Nations, each standing in for the others', () => {
  const [home, five, six] = ['home-nations', 'five-nations', 'six-nations'].map(id => SCOPES.find(scope => scope.id === id));
  assert.deepEqual([home.years, five.years, six.from], [[[null, 1909], [1932, 1939]], [[1910, 1931], [1947, 1999]], 2000]);
  for (const scope of [home, five, six]) {
    assert.deepEqual(scope.twins.slice().sort(), [home, five, six].map(other => other.id).filter(id => id !== scope.id).sort());
    assert.ok(isEuropeanScope(scope.id));
  }
  const championships = id => nationTheatres(id ? sportOfSeason(id) : rugbyUnion).map(scope => scope.id).filter(scope => scope.endsWith('-nations'));
  assert.deepEqual(['ru-1906', 'ru-1909', 'ru-1910', 'ru-1931', 'ru-1932', 'ru-1939', 'ru-1947', 'ru-1975', 'ru-1999', 'ru-2000', null].map(championships),
    [['home-nations'], ['home-nations'], ['five-nations'], ['five-nations'], ['home-nations'], ['home-nations'], ['five-nations'], ['five-nations'],
      ['five-nations'], ['six-nations'], ['six-nations']]);
  assert.equal(nationTheatre(sportOfSeason('ru-1975'), 'six-nations').id, 'five-nations');
  assert.equal(nationTheatre(sportOfSeason('ru-1935'), 'six-nations').id, 'home-nations');
  assert.equal(nationTheatre(sportOfSeason('ru-1925'), 'home-nations').id, 'five-nations');
  assert.equal(nationTheatre(sportOfSeason('ru-2005'), 'five-nations').id, 'six-nations');
  assert.equal(nationTheatre(rugbyUnion, 'home-nations').id, 'six-nations');
  const playing = (id, scope) => fieldedNations(sportOfSeason(id)).filter(nation => scope.filter({ id: nation, conf: NATIONS[nation][2] })).length;
  assert.deepEqual([playing('ru-1935', home), playing('ru-1975', five)], [4, 5]);
});

// ---------- the live chart ----------

test('an earlier season\'s live chart plays its points, its kicks and its conversions', () => {
  const sport = matchSport(seasonSettings('ru-1970'));
  const season = sportOfSeason('ru-1970');
  const ids = fieldedNations(season);
  const teams = ids.map(id => buildTeam(id, makeRng(1970), season));
  for (const [i, j] of [[0, teams.length - 1], [2, 3]]) {
    const model = liveModelFor(sport, teams[i], teams[j], undefined, undefined, 6);
    assert.ok(isLiveModel(model));
    assert.deepEqual([model.code, model.points, model.conversion], ['union', [3, 3], sport.rules.conversions]);
    assert.deepEqual(model.kicks, [sport.rules.penalties, sport.rules.fieldGoals, sport.rules.openFieldGoals]);
    const odds = estimateWinProbability({ sport, attacker: teams[i], defender: teams[j], preset: 'balanced', samples: 12000 }).attacker;
    assert.ok(Math.abs(winProbabilityAt(model, 0, 0) - odds) < 0.025, `kick-off ${winProbabilityAt(model, 0, 0)} v odds ${odds}`);
    assert.equal(winProbabilityAt(model, 80, 1), 1, 'a lead at full time has won');
    assert.ok(Math.abs(winProbabilityAt(model, 100, 0) - deciderOdds(model.golden)) < 1e-9, 'the last drop goal');
  }
  const model = liveModelFor(sport, teams[0], teams[1]);
  for (const broken of [{ conversion: 2 }, { conversion: undefined }, { points: [6, 3] }, { extra: true }]) {
    assert.equal(isLiveModel({ ...model, ...broken }), false, JSON.stringify(broken));
  }
  const today = liveModelFor(rugbyUnion, teams[0], teams[1]);
  assert.deepEqual(['points', 'kicks', 'conversion'].filter(key => key in today), [], 'the built-in season names none of them');
});

// ---------- the build ----------

// The whole build takes minutes (npm run build:rugby-union-seasons -- --check): four seasons of four eras here, one of
// them before 1960/61 (its reach back and its pooled spread).
test('the build reproduces a season of each era byte for byte, and its audit', () => {
  assert.match(execFileSync(process.execPath, ['scripts/build-rugby-union-seasons.mjs', '--check', '--only=1930,1962,1988,2019'], { cwd: root, encoding: 'utf8' }),
    /Verified 4 season/);
});

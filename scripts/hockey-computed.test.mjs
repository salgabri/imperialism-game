// Ice hockey's computed and converted seasons (docs/design/hockey.md, "Computed seasons", "NHL 08 and NHL 09", "Eras"):
// the rule by hand (each player's value, docs/design/computed-ratings.md step 3, and each club's move toward its real
// results, step 5), its calibration against the five full EA editions (the committed fixture), the ratings read off the
// frozen histograms with every club's order kept, NHL 08 and NHL 09 converted onto NHL 07's overalls, the eras and their
// maps, clubs only before 1946/47, the national teams from 1946/47 (docs/design/hockey.md, "National teams"), the loader's
// refusals, and the App playing a 1960/61 and a 1967/68 clubs campaign, a 1955/56 and a 1985/86 nations campaign and
// resuming a 2006/07 and a 1966/67 campaign saved on the map before it served more seasons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { SAVE_KEY } from '../src/config.js';
import { BUILT_IN_HOCKEY_SEASONS } from '../src/data/hockeySeasons.js';
import { CLUB_MAPS } from '../src/data/clubMaps.js';
import { buildClub, nationIdentity, selectLineup } from '../src/data/teams.js';
import { namesOfTheDay } from '../src/data/namesOfTheDay.js';
import { decodeDomestic } from '../src/engine/domestic.js';
import { BUILT_IN_SETS, decodeFootballSet, seasonSport, setHasClubs, setHasNations } from '../src/engine/footballSets.js';
import { parseCampaign } from '../src/engine/storage.js';
import { pointInPolys } from './lib/domestic-partition.mjs';
import { hockeyProfile } from '../src/sports/hockey.js';
import {
  BLEND, RULE, attributeMean, calibrationOf, clubOfStints, goalDifferentialOf, goalieValue, groupOf, groupRatings, lagWindowOf, lineFacts, midRankRatings,
  ratingsOfHistogram, resultsStrengthOf, scoreOf, seasonBefore, seasonValues, skaterValue, spearman, stepRating, windowOf,
} from './lib/nhl-computed.mjs';
import { LAST_WITHOUT_OVERTIME, marginPerPoint, playedStrength } from './lib/nhl-reconcile.mjs';
import { mean, priorFromNoise, replacementRate, shrunkRate } from './lib/computed-ratings.mjs';
import { hdbBirthCountry, hdbPosition, hdbTeamRecords, moneypuckGameScores, moneypuckStints } from './lib/nhl-stats.mjs';
import { FEDERATIONS, mapOf, parseIgnAttributes, teamsOf } from './lib/nhl-seasons.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('scripts/data/nhl-seasons.json'));
// The WHA's seasons (scripts/data/wha-seasons.json): clubs only, computed by the NHL's rule from the databank's WHA rows.
const WHA = JSON.parse(read('scripts/data/wha-seasons.json'));
const AUDIT = JSON.parse(read('docs/design/hockey-seasons-audit.json'));
const FIXTURE = JSON.parse(read('scripts/data/nhl-seasons/calibration.json'));
const snapshotOf = id => JSON.parse(read(`scripts/data/nhl-seasons/${id}.json`));
const seasonFile = id => JSON.parse(read(`public/hockey/${id}.json`));
const mapFile = id => JSON.parse(read(`public/domestic/${id}.json`));
const auditOf = id => AUDIT.seasons.find(season => season.id === id);
const COMPUTED = MANIFEST.seasons.filter(season => season.method === 'computed');
const CONVERTED = MANIFEST.seasons.filter(season => season.method === 'converted');
const close = (a, b) => Math.abs(a - b) < 1e-9;
const playerOf = (id, name) => {
  for (const club of seasonFile(id).clubs) {
    const player = club.squad.find(([n]) => n === name);
    if (player) return [club.code, ...player.slice(1)];
  }
  return null;
};

// ---------- the rule ----------

test('the superseded rule of 2026-11-09 by hand, as the back-test still compares it: points a game, minutes a game, save percentage and goals against', () => {
  // A forward of the points era: 8 × (60 points + 1) / (70 games + 10).
  assert.ok(close(skaterValue([1980, 70, 60, null], 'F', false), 8 * 61 / 80));
  // A defender of the minutes era: (1,600 minutes + 90) / 92 + 5 × (40 + 1) / 92.
  assert.ok(close(skaterValue([2016, 82, 40, 96000], 'D', true), 1690 / 92 + 5 * 41 / 92));
  assert.throws(() => skaterValue([2016, 82, 40, null], 'D', true), /time on ice/);
  // A goalie by save percentage: 1,800 shots, 160 goals, league .910, 60 games of 82.
  const league = { savePct: 0.91, gaa: 2.7, maxGames: 82 };
  const savePct = (1640 + 600 * (0.91 - 0.012)) / (1800 + 600);
  assert.ok(close(goalieValue([2016, 60, 3500 * 60, 160, 1800], league, 'saves'), 1000 * (savePct - 0.91) + 6 * 60 / 82));
  // By goals against before shots were kept: 3,000 minutes, 140 goals, league 3.3 a game.
  const old = { savePct: null, gaa: 3.3, maxGames: 78 };
  const against = (140 + 20 * (3.3 + 0.36)) / (50 + 20);
  assert.ok(close(goalieValue([1975, 52, 3000 * 60, 140, null], old, 'goals'), 1000 * (3.3 - against) / 30 + 6 * 52 / 78));
  assert.throws(() => goalieValue([1975, 52, 3000 * 60, 140, null], old, 'saves'), /shots against/);
  // A workload over the most games any skater played counts as a full one.
  assert.ok(close(goalieValue([1975, 80, 4800 * 60, 200, null], { ...old, maxGames: 78 }, 'goals') - goalieValue([1975, 80, 4800 * 60, 200, null], { ...old, maxGames: 80 }, 'goals'), 0));
  assert.deepEqual(RULE.weights, [1, 2, 1]);
});

test('the superseded score weighs the season 1, the one before 2, the one before that 1, over the seasons played; 2004/05 is skipped', () => {
  assert.deepEqual(windowOf(1980), [1980, 1979, 1978]);
  assert.deepEqual(windowOf(2006), [2006, 2004, 2003], '2004/05 was cancelled');
  assert.deepEqual(windowOf(2007), [2007, 2006, 2004]);
  assert.equal(seasonBefore(2006), 2004);
  // An edition comes out before its season: it is compared with the window of the season before.
  assert.deepEqual(lagWindowOf(2022), [2021, 2020, 2019]);
  assert.deepEqual(lagWindowOf(2007), [2006, 2004, 2003]);
  const form = { skaters: 'points', goalies: 'saves' };
  const leagues = { 1980: {}, 1979: {}, 1978: {} };
  const v = (games, points) => skaterValue([0, games, points, null], 'F', false);
  const all = scoreOf({ pos: 'C', lines: [[1980, 80, 100, null], [1979, 80, 80, null], [1978, 80, 60, null]] }, 1980, leagues, form);
  assert.ok(close(all, (v(80, 100) + 2 * v(80, 80) + v(80, 60)) / 4));
  // A rookie has his one season; a player who missed the season before has the two he played, weighted 1 and 1.
  assert.ok(close(scoreOf({ pos: 'C', lines: [[1980, 80, 100, null]] }, 1980, leagues, form), v(80, 100)));
  assert.ok(close(scoreOf({ pos: 'C', lines: [[1980, 80, 100, null], [1978, 80, 60, null]] }, 1980, leagues, form), (v(80, 100) + v(80, 60)) / 2));
  // A line from outside the window counts for nothing.
  assert.equal(scoreOf({ pos: 'C', lines: [[1977, 80, 60, null]] }, 1980, leagues, form), null);
});

test('a player plays for the club he played most games for, a tie going to the later one', () => {
  assert.equal(clubOfStints([['PHI', 57], ['FLA', 18]]), 'PHI');
  assert.equal(clubOfStints([['NJD', 30], ['ARI', 35]]), 'ARI');
  assert.equal(clubOfStints([['BOS', 20], ['TOR', 20]]), 'TOR');
  assert.equal(clubOfStints([]), null);
  // MoneyPuck's game-by-game rows: regular-season games only, in date order.
  const rows = [
    { playerId: '1', gameId: '2021020001', gameDate: '20211013', playerTeam: 'PHI', situation: 'all' },
    { playerId: '1', gameId: '2021020500', gameDate: '20220320', playerTeam: 'FLA', situation: 'all' },
    { playerId: '1', gameId: '2021020600', gameDate: '20220322', playerTeam: 'FLA', situation: 'all' },
    { playerId: '1', gameId: '2021030111', gameDate: '20220503', playerTeam: 'FLA', situation: 'all' },
    { playerId: '1', gameId: '2021020002', gameDate: '20211015', playerTeam: 'PHI', situation: '5on5' },
  ];
  assert.deepEqual(moneypuckStints(rows, 2022).get(1), [['PHI', 1], ['FLA', 2]], 'a playoff game and a 5-on-5 row do not count');
  assert.deepEqual(moneypuckStints([{ playerId: '2', gameId: '2010020001', gameDate: '20101008', playerTeam: 'ARI', situation: 'all' }], 2011).get(2), [['PHX', 1]],
    'MoneyPuck codes the Phoenix Coyotes as Arizona');
});

test('ratings come from a frozen histogram by mid-rank: ties stay ties, nobody passes anybody, a depth player steps down', () => {
  const rating = midRankRatings([1, 2, 2, 3, 4], [70, 75, 80, 85, 90]);
  assert.deepEqual([...rating].sort((a, b) => a[0] - b[0]), [[1, 70], [2, 80], [3, 85], [4, 90]]);
  const players = [{ pos: 'C', s: 3 }, { pos: 'LW', s: 1 }, { pos: 'D', s: 5 }, { pos: 'D', s: 2 }, { pos: 'G', s: 9 }];
  const by = groupRatings(players, 's', { F: { 70: 1, 90: 1 }, D: { 60: 1, 80: 1 }, G: { 85: 1 } });
  assert.deepEqual(players.map(p => by.get(p)), [90, 70, 80, 60, 85], 'each group reads its own histogram');
  const squad = [{ pos: 'C', score: 10, rating: 90 }, { pos: 'C', score: 5, rating: 80 }, { pos: 'D', score: 4, rating: 77 }];
  assert.equal(stepRating({ pos: 'RW', score: 7 }, squad), 80, 'the highest squad score not above his');
  assert.equal(stepRating({ pos: 'LW', score: 1 }, squad), 80, 'below every squad forward: the lowest squad forward\'s rating');
  assert.deepEqual(ratingsOfHistogram({ 72: 2, 80: 1 }), [72, 72, 80]);
});

test('a line\'s facts: points over games, the share of the club\'s ice time or games, saves above the league or goals against under it', () => {
  const league = { savePct: 0.91, gaa: 2.7, maxGames: 82 };
  const minutes = { skaters: 'minutes', goalies: 'saves' }, points = { skaters: 'points', goalies: 'goals' };
  assert.deepEqual(lineFacts([2016, 80, 60, 80 * 18 * 60], 'F', league, minutes), { exposure: 80, events: 60, share: 80 * 18 / 82 });
  assert.deepEqual(lineFacts([1980, 80, 60, null], 'D', league, points), { exposure: 80, events: 60, share: 80 / 82 });
  assert.throws(() => lineFacts([2016, 80, 60, null], 'F', league, minutes), /time on ice/);
  // A goalie of 1,800 shots and 160 goals against in 3,500 minutes: saves above the league's .910, his share of the minutes.
  const saves = lineFacts([2016, 60, 3500 * 60, 160, 1800], 'G', league, minutes);
  assert.ok(close(saves.exposure, 1800) && close(saves.events, 1640 - 1800 * 0.91) && close(saves.share, 3500 / 60 / 82));
  // Before shots against were kept: goals against under the league's 3.3 an hour, over his 50 hours.
  const old = { savePct: null, gaa: 3.3, maxGames: 78 };
  const goals = lineFacts([1975, 52, 3000 * 60, 140, null], 'G', old, points);
  assert.ok(close(goals.exposure, 50) && close(goals.events, 3.3 * 50 - 140) && close(goals.share, 50 / 78));
  assert.throws(() => lineFacts([1975, 52, 3000 * 60, 140, null], 'G', old, { ...points, goalies: 'saves' }), /shots against/);
});

test('a player\'s value: the window 3:2:1, production shrunk by the season\'s own prior, selection over the seasons played, z-scores by the regulars', () => {
  assert.deepEqual(BLEND.weights, [3, 2, 1]);
  const leagues = { 1980: { maxGames: 80 }, 1979: { maxGames: 80 }, 1978: { maxGames: 80 } };
  const form = { skaters: 'points', goalies: 'goals' };
  // Twelve forwards of 58 to 80 games a season at 0.2 to 1.3 points a game; a rookie at 0.8 in his one season of 80
  // games; a call-up who scored four in four games (and 80 in 1976/77, outside the window).
  const regulars = Array.from({ length: 12 }, (_, i) => ({ pos: 'C',
    lines: [1980, 1979, 1978].map(y => [y, 58 + 2 * i, Math.round((58 + 2 * i) * (0.2 + 0.1 * i)), null]) }));
  const rookie = { pos: 'LW', lines: [[1980, 80, 64, null]] }, callUp = { pos: 'RW', lines: [[1980, 4, 4, null], [1977, 80, 80, null]] };
  const players = [...regulars, rookie, callUp];
  const { values, groups } = seasonValues(players, 1980, leagues, form);
  // By hand: the window pooled 3:2:1 (his 1976/77 line is outside it), each record on its effective exposure.
  const record = p => {
    let n = 0, x = 0, squares = 0;
    [1980, 1979, 1978].forEach((season, k) => {
      const line = p.lines.find(l => l[0] === season);
      if (line) { n += [3, 2, 1][k] * line[1]; x += [3, 2, 1][k] * line[2]; squares += [3, 2, 1][k] ** 2 * line[1]; }
    });
    return { n, x, effective: n * n / squares };
  };
  const records = players.map(record);
  assert.deepEqual([records[12].n, records[12].effective, records[13].n, records[13].effective], [240, 80, 12, 4]);
  // The regulars hold a quarter of the window's games (6 × 80 ÷ 4): the twelve and the rookie, not the call-up.
  assert.deepEqual([groups.F.players, groups.F.regulars], [14, 13]);
  const effective = r => ({ n: r.effective, x: r.x / r.n * r.effective });
  const { k } = priorFromNoise(records.slice(0, 13).map(effective), { least: 0, unitNoise: rate => rate });
  const replacement = replacementRate(records.map(r => ({ n: r.n, x: r.x })));
  assert.ok(close(groups.F.prior, k) && close(groups.F.replacement, replacement) && k > 0);
  const production = records.map(r => shrunkRate(effective(r), k, replacement));
  // Selection over the seasons he played: the rookie's one full season is a full share, the call-up's four games a twentieth.
  const selection = [...regulars.map((_, i) => (58 + 2 * i) / 80), 1, 4 / 80];
  const z = list => { const regular = list.slice(0, 13), m = mean(regular), sd = Math.sqrt(mean(regular.map(v => (v - m) ** 2))); return list.map(v => (v - m) / sd); };
  const zs = z(selection), zp = z(production), p = BLEND.production.F.games;
  players.forEach((player, i) => assert.ok(close(values.get(player), (1 - p) * zs[i] + p * zp[i]), `player ${i}`));
  // More points a game ranks higher; the rookie's one season is shrunk more than three of the same rate would be; four
  // points in four games prove little.
  assert.ok(regulars.every((player, i) => i === 0 || values.get(player) > values.get(regulars[i - 1])));
  const veteran = shrunkRate(effective(record({ lines: [1980, 1979, 1978].map(y => [y, 80, 64, null]) })), k, replacement);
  assert.ok(production[12] < veteran && production[12] > replacement);
  assert.ok(values.get(callUp) < values.get(rookie) && production[13] < production[12], 'four in four games prove less than 64 in 80');
  // Where the source keeps time on ice, selection is ice time and its weight the ice-time one.
  const timed = players.map(pl => ({ ...pl, lines: pl.lines.map(([y, g, pts]) => [y, g, pts, g * 15 * 60]) }));
  assert.equal(seasonValues(timed, 1980, leagues, { skaters: 'minutes', goalies: 'saves' }).groups.F.production, BLEND.production.F.ice);
});

test('results strength: goal differential a game with Poisson reliability, the SRS of game scores, divisions that never met', () => {
  const records = [{ club: 'A', games: 80, goalsFor: 300, goalsAgainst: 220 }, { club: 'B', games: 80, goalsFor: 260, goalsAgainst: 260 },
    { club: 'C', games: 80, goalsFor: 220, goalsAgainst: 300 }];
  const gd = goalDifferentialOf(records);
  // Differentials of +1, 0 and −1 a game, centred and × 2/3: each club meets the other two and never itself.
  assert.ok(close(gd.ratings.A, 2 / 3) && close(gd.ratings.B, 0) && close(gd.ratings.C, -2 / 3));
  // Poisson noise, (for + against) ÷ games², against the differentials' variance.
  assert.ok(close(gd.reliability, 1 - (520 / 6400) / (2 / 3)));
  // The databank's records: a shoot-out's goal comes off both sides (A won 5 and lost 3 of them).
  const databank = resultsStrengthOf({ clubs: [['A', 82, 45, 30, 0, 7, 5, 3, 250, 220], ['B', 82, 30, 45, 0, 7, 3, 5, 220, 250]] });
  assert.equal(databank.kind, 'goals');
  assert.ok(close(databank.ratings.A, (28 / 82) / 2) && close(databank.ratings.B, -(28 / 82) / 2));
  // Game scores that join every club: the SRS, with its home edge.
  const games = [[1, 'A', 'B', 3, 1], [2, 'B', 'C', 2, 2], [3, 'C', 'A', 1, 4], [4, 'B', 'A', 2, 3], [5, 'C', 'B', 0, 1], [6, 'A', 'C', 5, 2]];
  const srs = resultsStrengthOf({ games });
  assert.equal(srs.kind, 'srs');
  assert.ok(srs.ratings.A > srs.ratings.B && srs.ratings.B > srs.ratings.C && Number.isFinite(srs.homeEdge));
  // Two divisions that never met (2012/13, 2020/21): the games' goal differentials, each club having met one other.
  const apart = resultsStrengthOf({ games: [[1, 'A', 'B', 3, 1], [2, 'B', 'A', 1, 2], [3, 'C', 'D', 2, 2], [4, 'D', 'C', 0, 1]] });
  assert.equal(apart.kind, 'goals');
  // A scored 5 and let in 2 over two games: +1.5 a game, × 1/2.
  assert.ok(close(apart.ratings.A, 0.75) && close(apart.ratings.D, -0.25), 'centred, × 1/2');
});

test('the results in the snapshots: MoneyPuck\'s games with the Coyotes\' home games mended, the databank\'s records', () => {
  const row = (gameId, playerTeam, opposingTeam, home, goals, situation = 'all') => ({ gameId, playerTeam, opposingTeam, home_or_away: home, I_F_goals: String(goals), situation });
  const scores = moneypuckGameScores([
    row('2011020745', 'ANA', 'ARI', 'AWAY', 1), row('2011020745', 'ARI', 'ARI', 'AWAY', 2),
    row('2011020746', 'BOS', 'MTL', 'HOME', 3), row('2011020746', 'MTL', 'BOS', 'AWAY', 0), row('2011020746', 'BOS', 'MTL', 'HOME', 9, '5on5'),
    row('2011020747', 'TOR', 'OTT', 'HOME', 1), row('2011030111', 'BOS', 'MTL', 'HOME', 4),
  ], 2012);
  assert.deepEqual(scores, { games: [[2011020745, 'PHX', 'ANA', 2, 1], [2011020746, 'BOS', 'MTL', 3, 0]], homeMended: 1, oneSided: 1 });
  const teams = 'year,lgID,tmID,franchID,confID,divID,rank,playoff,G,W,L,T,OTL,Pts,SoW,SoL,GF,GA,name\n'
    + '1985,NHL,EDM,EDM,,,1,,80,56,17,7,,119,,,426,310,Edmonton Oilers\n2005,NHL,PHO,PHO,,,1,,82,38,39,,5,81,6,4,246,271,Phoenix Coyotes\n';
  assert.deepEqual(hdbTeamRecords(teams, 1986), [['EDM', 80, 56, 17, 7, 0, 0, 0, 426, 310]]);
  assert.deepEqual(hdbTeamRecords(teams, 2006), [['PHX', 82, 38, 39, 0, 5, 6, 4, 246, 271]]);
  for (const entry of COMPUTED) {
    const { results } = snapshotOf(entry.id);
    const codes = teamsOf(MANIFEST, entry.year).map(team => team.code).sort();
    if (entry.source.kind === 'hdb') assert.deepEqual(results.clubs.map(r => r[0]).sort(), codes, `${entry.id}: every club's record`);
    else {
      assert.deepEqual([...new Set(results.games.flatMap(g => [g[1], g[2]]))].sort(), codes, `${entry.id}: every club's games`);
      assert.ok(results.oneSided <= 1 && (results.homeMended === 0 || [2012, 2013, 2014].includes(entry.year)), entry.id);
    }
  }
  // The Coyotes' home games of 2011/12 to 2013/14 (82, 48 and 82 games) are all there.
  assert.deepEqual(['nhl-2012', 'nhl-2013', 'nhl-2014'].map(id => snapshotOf(id).results.games.filter(g => g[1] === 'PHX').length), [41, 24, 41]);
});

test('m, the match model\'s margin a point of played strength, under each season\'s rules', () => {
  assert.equal(LAST_WITHOUT_OVERTIME, 1983, 'the league played no overtime to 1982/83');
  const clubsOf = id => {
    const set = decodeFootballSet(seasonFile(id), id), sport = seasonSport(set);
    return set.clubs.map(club => ({ id: club.id, sport: 'hockey', squad: buildClub(club, sport).squad }));
  };
  const modern = marginPerPoint({ clubs: clubsOf('nhl-2016'), year: 2016, goals: 2.67, seed: 'test' });
  const eighties = marginPerPoint({ clubs: clubsOf('nhl-1986'), year: 1986, goals: 3.97, seed: 'test' });
  // About 0.1 of a club's goals a point: more goals, a wider margin.
  assert.ok(modern.perPoint > 0.25 && modern.perPoint < 0.33, `2015/16: ${modern.perPoint}`);
  assert.ok(eighties.perPoint > 0.36 && eighties.perPoint < 0.45, `1985/86: ${eighties.perPoint}`);
  assert.deepEqual(marginPerPoint({ clubs: clubsOf('nhl-2016'), year: 2016, goals: 2.67, seed: 'test' }), modern, 'the same seed, the same m');
  // The played strength: the mean of attack and defence as the match model weighs them, the goalie a quarter of it.
  const lineup = selectLineup(clubsOf('nhl-2016')[0]);
  const { attack, defence, goaltending } = hockeyProfile(lineup);
  assert.ok(close(playedStrength(lineup), attack / 2 + goaltending / 4 + defence / 4));
});

// ---------- the computed seasons ----------

/** A season's values by `name|club`, as the build computes them from its snapshot. */
function valuesOf(entry) {
  const snapshot = snapshotOf(entry.id);
  const players = snapshot.players.map(([, name, team, pos, , lines]) => ({ name, team, pos, lines }));
  const { values } = seasonValues(players, entry.year, snapshot.leagues, snapshot.form);
  return new Map(players.map(p => [`${p.name}|${p.team}`, values.get(p)]));
}

test('the computed seasons: every squad rating NHL 27\'s moved by its club, nobody passing anybody in his club, the source saying how', () => {
  assert.equal(COMPUTED.length, 76);
  assert.deepEqual(MANIFEST.seasons.map(s => s.year).sort((a, b) => a - b),
    Array.from({ length: 84 }, (_, i) => 1943 + i).filter(year => year !== 2005), 'every season from 1942/43 to 2025/26 but 2004/05');
  const reference = Object.fromEntries(['F', 'D', 'G'].map(g => [g, new Set(ratingsOfHistogram(MANIFEST.computed.histograms[g]))]));
  for (const entry of COMPUTED) {
    const doc = seasonFile(entry.id), snapshot = snapshotOf(entry.id), audit = auditOf(entry.id);
    assert.equal(doc.source.method, 'computed');
    assert.match(doc.source.conversion, /weighted 3:2:1/);
    assert.match(doc.source.conversion, /moved toward its real results/);
    assert.equal(doc.label, 'Computed from statistics');
    assert.equal(snapshot.source.kind, entry.source.kind);
    assert.equal(snapshot.form.skaters, entry.year >= 2011 ? 'minutes' : 'points', `${entry.id}: minutes a game only where MoneyPuck keeps time on ice`);
    assert.equal(snapshot.form.goalies, entry.year >= 1985 ? 'saves' : 'goals', `${entry.id}: save percentage once the whole window kept shots against`);
    assert.equal(doc.source.provider, entry.year <= 2010 ? 'the Hockey Databank project' : 'MoneyPuck.com');
    const values = valuesOf(entry);
    // Each club's move, as the audit records it: a whole number for all, one more for its best few.
    const moves = new Map(audit.results.moves.map(line => {
      const [, name, sign, shift, plus] = line.match(/^(.+?): S .*, ([+−])(\d+)(?:, (\d+) of them \+1 more)?$/);
      return [name, { shift: (sign === '−' ? -1 : 1) * Number(shift), plus: Number(plus ?? 0) }];
    }));
    for (const club of doc.clubs) {
      const { shift, plus } = moves.get(club.name);
      const squad = club.squad.map(([name, pos, rating]) => ({ name, pos, rating, value: values.get(`${name}|${club.code}`) }));
      assert.ok(squad.every(p => Number.isFinite(p.value)), `${entry.id} ${club.name}: every player has a value`);
      assert.ok(squad.filter(p => !reference[groupOf(p.pos)].has(p.rating - shift)).length <= plus
        && squad.every(p => reference[groupOf(p.pos)].has(p.rating - shift) || reference[groupOf(p.pos)].has(p.rating - shift - 1) || p.rating === 99 || p.rating === 1),
      `${entry.id} ${club.name}: NHL 27's ratings moved by ${shift}, ${plus} of them one more`);
      for (const group of ['F', 'D', 'G']) {
        const list = squad.filter(p => groupOf(p.pos) === group).sort((a, b) => a.value - b.value);
        assert.ok(list.every((p, i) => i === 0 || p.rating >= list[i - 1].rating), `${entry.id} ${club.name} ${group}: nobody passes anybody`);
      }
      const lineup = selectLineup({ sport: 'hockey', squad: club.squad.map(([name, pos, rating]) => ({ name, pos, rating })) });
      assert.equal(lineup.rating, club.str, `${entry.id} ${club.name}'s strength is its lineup's`);
    }
  }
});

test('every computed season\'s clubs moved toward their real results: as the match model plays them, they follow S', () => {
  const rows = COMPUTED.map(entry => auditOf(entry.id).results);
  for (const [i, r] of rows.entries()) {
    const id = COMPUTED[i].id;
    assert.ok(r.reliability > 0.4 && r.reliability < 1, `${id}: reliability ${r.reliability}`);
    // m follows a season's scoring: 0.248 in 1953/54, at 2.40 goals a club the lowest-scoring season.
    assert.ok(r.perPoint > 0.24 && r.perPoint < 0.45, `${id}: m ${r.perPoint}`);
    assert.equal(r.kind, COMPUTED[i].source.kind === 'hdb' || ['nhl-2013', 'nhl-2021'].includes(id) ? 'goals' : 'srs', `${id}: S by ${r.kind}`);
    assert.ok(r.agreement.playedAfter >= 0.94, `${id}: the clubs as played against S, ${r.agreement.playedAfter}`);
    // Every club within a point of its target: a whole number for all and one more for the best few reach it.
    for (const line of r.moves) {
      const [, after, target] = line.match(/→ ([\d.]+) \(target ([\d.]+)\)/).map(Number);
      assert.ok(Math.abs(after - target) < 0.6, `${id}: ${line}`);
    }
  }
  const median = list => { const s = list.slice().sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
  // The design's check (docs/design/computed-ratings.md, step 6): clubs against the season's results, Spearman at least
  // 0.80 in the median season; before the move they reached 0.71 as shown.
  assert.ok(median(rows.map(r => r.agreement.after)) >= 0.8, `as shown, median ${median(rows.map(r => r.agreement.after))}`);
  assert.ok(median(rows.map(r => r.agreement.before)) < 0.75);
});

test('known history: the stars of their day on top, the strongest and weakest clubs of a few seasons', () => {
  // The clubs as the match model plays them, strongest first.
  const playedOrder = id => auditOf(id).results.moves.map(line => [line.replace(/:.*/, ''), Number(line.match(/→ ([\d.]+)/)[1])])
    .sort((a, b) => b[1] - a[1]).map(([name]) => name);
  // The Original Six from 1942/43: the Canadiens of 1943/44 (38–5–7) strongest and the Rangers (6–39–5) weakest; Detroit
  // first in the regular season from 1948/49 to 1953/54, Montreal in 1955/56 and from 1957/58 to 1959/60.
  assert.deepEqual([playedOrder('nhl-1944')[0], playedOrder('nhl-1944').at(-1)], ['Montreal Canadiens', 'New York Rangers'], '1943/44');
  for (let year = 1949; year <= 1954; year++) assert.equal(playedOrder(`nhl-${year}`)[0], 'Detroit Red Wings', `${year}: Detroit first`);
  for (const year of [1956, 1958, 1959, 1960]) assert.equal(playedOrder(`nhl-${year}`)[0], 'Montreal Canadiens', `${year}: Montreal first`);
  // Howe the scoring champion from 1950/51 to 1953/54, Kelly the best defender of those seasons; Durnan the Vezina winner
  // from 1943/44 to 1946/47 and in 1948/49 and 1949/50, Plante from 1956/57 to 1959/60; Beliveau the scoring champion of 1955/56.
  for (let year = 1951; year <= 1954; year++) {
    assert.match(auditOf(`nhl-${year}`).best.forwards[0], /^Gordie Howe \(DET\) 99$/, `${year}: Howe first`);
    assert.match(auditOf(`nhl-${year}`).best.defenders[0], /^Red Kelly \(DET\)/, `${year}: Kelly the best defender`);
  }
  for (const year of [1944, 1945, 1946, 1947, 1949, 1950]) assert.match(auditOf(`nhl-${year}`).best.goalies[0], /^Bill Durnan \(MTL\)/, `${year}: Durnan`);
  for (let year = 1957; year <= 1960; year++) assert.match(auditOf(`nhl-${year}`).best.goalies[0], /^Jacques Plante \(MTL\)/, `${year}: Plante`);
  assert.match(auditOf('nhl-1956').best.forwards[0], /^Jean Beliveau \(MTL\)/, 'Beliveau first, 1955/56');
  assert.deepEqual(auditOf('nhl-1943').realSides, ['Canada'], '1942/43: Canada alone fields a real side');
  // The Original Six, 1960/61 to 1965/66: Geoffrion the scoring champion of 1960/61, the Canadiens first; Howe the
  // scoring champion of 1962/63; Mikita of 1963/64 and 1964/65, Hull of 1965/66 (54 goals); Pilote the Norris winner of
  // 1963/64 and 1964/65.
  assert.deepEqual(auditOf('nhl-1961').best.forwards.slice(0, 2), ['Bernie Geoffrion (MTL) 99', 'Jean Beliveau (MTL) 96'], 'Geoffrion and Beliveau, 1960/61');
  assert.match(auditOf('nhl-1961').clubs[0], /^Montreal Canadiens/, 'Montreal, first in 1960/61');
  assert.deepEqual(playerOf('nhl-1963', 'Gordie Howe'), ['DET', 'RW', 99]);
  for (const id of ['nhl-1964', 'nhl-1965']) assert.match(auditOf(id).best.forwards[0], /^Stan Mikita \(CHI\) 99$/, `${id}: Mikita first`);
  assert.match(auditOf('nhl-1966').best.forwards[0], /^Bobby Hull \(CHI\)/, 'Hull first, 1965/66');
  for (const id of ['nhl-1964', 'nhl-1965']) assert.match(auditOf(id).best.defenders[0], /^Pierre Pilote \(CHI\)/, `${id}: Pilote the best defender`);
  // The goalie who played most and best over three seasons: Hall in 1963/64, Hodge, after his first full season, in 1964/65.
  assert.match(auditOf('nhl-1964').best.goalies[0], /^Glenn Hall \(CHI\)/);
  assert.match(auditOf('nhl-1965').best.goalies[0], /^Charlie Hodge \(MTL\)/);
  // The Original Six: Canada fields its NHL players, the Soviet Union, Czechoslovakia, Sweden and the United States their
  // players at the World Championship of 1961.
  assert.deepEqual([...auditOf('nhl-1961').realSides].sort(), ['Canada', 'Czechoslovakia', 'Soviet Union', 'Sweden', 'United States']);
  // 1966/67: Mikita the scoring champion, Hull beside him, Chicago first.
  assert.deepEqual(auditOf('nhl-1967').best.forwards.slice(0, 2), ['Stan Mikita (CHI) 99', 'Bobby Hull (CHI) 97'], 'Mikita and Hull, 1966/67');
  assert.match(auditOf('nhl-1967').clubs[0], /^Chicago Black Hawks/, 'Chicago, first in 1966/67');
  for (const id of ['nhl-1971', 'nhl-1972', 'nhl-1973', 'nhl-1974', 'nhl-1975']) assert.match(auditOf(id).best.defenders[0], /^Bobby Orr/, `${id}: Orr the best defender`);
  for (let year = 1980; year <= 1988; year++) assert.match(auditOf(`nhl-${year}`).best.forwards[0], /^Wayne Gretzky \((?:EDM|LAK)\) 99$/, `${year}: Gretzky first`);
  // Lemieux's 199 points of 1988/89, and his points a game of 1989/90.
  for (const id of ['nhl-1989', 'nhl-1990']) assert.match(auditOf(id).best.forwards[0], /^Mario Lemieux/, `${id}: Lemieux first`);
  assert.match(auditOf('nhl-1977').clubs[0], /^Montreal Canadiens/, 'the 1976/77 Canadiens strongest');
  // The 1974/75 expansion clubs the weakest as the match model plays them (the Capitals won 8 of 80, the Scouts 15).
  const played = auditOf('nhl-1975').results.moves.map(line => [line.replace(/:.*/, ''), Number(line.match(/→ ([\d.]+)/)[1])]).sort((a, b) => a[1] - b[1]);
  assert.deepEqual(played.slice(0, 2).map(([name]) => name).sort(), ['Kansas City Scouts', 'Washington Capitals'], 'the 1974/75 expansion clubs weakest');
  assert.match(auditOf('nhl-2020').best.forwards[0], /^Connor McDavid/);
  assert.deepEqual(playerOf('nhl-1986', 'Wayne Gretzky'), ['EDM', 'C', 99]);
});

/**
 * The blend's agreement with an edition, Spearman's correlation within each group: the values of the season ending in
 * `year` (its window's lines only) over the edition's players with a line in it, under `weights` (BLEND.production unless
 * told).
 */
function blendAgreement(e, year, form, weights = BLEND.production) {
  const window = windowOf(year);
  const players = e.players.map(([, , pos, overall, lines]) => ({ pos, overall, lines: lines.filter(l => window.includes(l[0])) })).filter(p => p.lines.length);
  const { values } = seasonValues(players, year, e.leagues, form, weights);
  return Object.fromEntries(['F', 'D', 'G'].map(g => {
    const members = players.filter(p => groupOf(p.pos) === g);
    return [g, spearman(members.map(p => values.get(p)), members.map(p => p.overall))];
  }));
}
const round3 = v => Math.round(v * 1000) / 1000;

test('calibration: the blend against the five full editions, each in the window its makers saw, beats the superseded rule in every group', () => {
  assert.deepEqual(FIXTURE.editions.map(e => [e.id, e.kind]), [['nhl-1993', 'hdb'], ['nhl-1994', 'hdb'], ['nhl-1995', 'hdb'], ['nhl-2007', 'hdb'], ['nhl-2022', 'moneypuck']]);
  const superseded = e => calibrationOf(e.players.map(([name, team, pos, overall, lines]) => ({ name, team, pos, overall,
    score: lines.some(l => windowOf(e.year).includes(l[0])) ? scoreOf({ pos, lines }, e.year, e.leagues, e.form) : null })), MANIFEST.computed.histograms);
  const means = { blend: { F: [], D: [], G: [] }, superseded: { F: [], D: [], G: [] } };
  for (const e of FIXTURE.editions) {
    assert.ok(e.unmatched.length <= 7, `${e.id}: ${e.unmatched.length} of the edition's players without a line`);
    // Every line of the window before the edition's season is in the fixture.
    assert.ok(lagWindowOf(e.year).every(season => e.leagues[season]), `${e.id}: the leagues of ${lagWindowOf(e.year).join(', ')}`);
    const lag = blendAgreement(e, seasonBefore(e.year), e.form);
    assert.ok(lag.F >= 0.82 && lag.D >= 0.8 && lag.G >= 0.69, `${e.id}: F ${lag.F}, D ${lag.D}, G ${lag.G}`);
    const old = superseded(e);
    const recorded = AUDIT.calibration.find(row => row.id === e.id);
    assert.deepEqual(['F', 'D', 'G'].map(g => recorded.blend[0][g].rho), ['F', 'D', 'G'].map(g => round3(lag[g])), 'the audit records the blend');
    assert.deepEqual(['F', 'D', 'G'].map(g => recorded.superseded[0][g].rho), ['F', 'D', 'G'].map(g => old[g].rho), 'and the superseded rule');
    for (const g of ['F', 'D', 'G']) { means.blend[g].push(lag[g]); means.superseded[g].push(old[g].rho); }
  }
  // The rule is kept for no group: the blend agrees better with EA in each (forwards 0.899 against 0.887, defencemen 0.861
  // against 0.814, goalies 0.829 against 0.708).
  for (const g of ['F', 'D', 'G']) assert.ok(mean(means.blend[g]) > mean(means.superseded[g]), `${g}: ${mean(means.blend[g])} against ${mean(means.superseded[g])}`);
  // Ice time: NHL 22's skaters rank better by it than by games.
  const nhl22 = FIXTURE.editions.find(e => e.id === 'nhl-2022');
  const byIce = blendAgreement(nhl22, 2021, nhl22.form), byGames = blendAgreement(nhl22, 2021, { ...nhl22.form, skaters: 'points' });
  assert.ok(byIce.F > byGames.F && byIce.D > byGames.D, `F ${byIce.F} / ${byGames.F}, D ${byIce.D} / ${byGames.D}`);
  // Goals against, the seasons before shots against were kept: on the databank's editions within 0.03 of save percentage.
  const hdb = FIXTURE.editions.filter(e => e.kind === 'hdb');
  const bySaves = mean(hdb.map(e => blendAgreement(e, seasonBefore(e.year), e.form).G));
  const byGoals = mean(hdb.map(e => blendAgreement(e, seasonBefore(e.year), { ...e.form, goalies: 'goals' }).G));
  assert.ok(byGoals > bySaves - 0.03, `goals against ${byGoals.toFixed(3)}, save percentage ${bySaves.toFixed(3)}`);
});

test('the blend\'s frozen weights are the ones the editions choose, and every edition left out chooses within 0.05 of them', () => {
  const grid = Array.from({ length: 21 }, (_, i) => i / 20);
  const at = w => ({ F: { games: w, ice: w }, D: { games: w, ice: w }, G: { saves: w, goals: w } });
  // One curve per edition and group: the agreement at every weight on the grid.
  const curves = (editions, form) => editions.map(e => {
    const rows = grid.map(w => blendAgreement(e, seasonBefore(e.year), form(e), at(w)));
    return Object.fromEntries(['F', 'D', 'G'].map(g => [g, rows.map(row => row[g])]));
  });
  const best = list => grid[list.indexOf(Math.max(...list))];
  const check = (tables, group, frozen, label, within = 0.05) => {
    const meanCurve = grid.map((_, i) => mean(tables.map(t => t[group][i])));
    assert.equal(best(meanCurve), frozen, `${label}: the editions choose ${best(meanCurve)}`);
    if (tables.length < 2) return;
    tables.forEach((_, out) => {
      const chosen = best(grid.map((__, i) => mean(tables.filter((___, k) => k !== out).map(t => t[group][i]))));
      assert.ok(Math.abs(chosen - frozen) <= within + 1e-9, `${label}: leaving edition ${out} out chooses ${chosen}`);
    });
  };
  const all = FIXTURE.editions, hdb = all.filter(e => e.kind === 'hdb'), nhl22 = all.filter(e => e.kind === 'moneypuck');
  // Forwards and defencemen by games, goalies by saves: all five (NHL 22's skaters by games too).
  const byGames = curves(all, () => ({ skaters: 'points', goalies: 'saves' }));
  check(byGames, 'F', BLEND.production.F.games, 'forwards by games');
  check(byGames, 'D', BLEND.production.D.games, 'defencemen by games');
  check(byGames, 'G', BLEND.production.G.saves, 'goalies by saves');
  // Goalies by goals against on the databank's four: NHL 95, left out, chooses 0.3.
  check(curves(hdb, () => ({ skaters: 'points', goalies: 'goals' })), 'G', BLEND.production.G.goals, 'goalies by goals against', 0.1);
  const byIce = curves(nhl22, e => e.form);
  check(byIce, 'F', BLEND.production.F.ice, 'forwards by ice time');
  check(byIce, 'D', BLEND.production.D.ice, 'defencemen by ice time');
});

test('nations from 1946/47, the first season with three real sides; clubs only in the war years before', () => {
  assert.equal(AUDIT.firstSeasonWithNations, '1946/47');
  for (const entry of COMPUTED) {
    const doc = seasonFile(entry.id);
    const clubsOnly = entry.year <= 1946;
    assert.equal(setHasNations(entry.id), !clubsOnly, entry.id);
    assert.ok(setHasClubs(entry.id));
    if (clubsOnly) assert.deepEqual(doc.nations, {}, `${entry.id} has clubs only`);
    else assert.ok(doc.nations['124'] && doc.nations['840'], `${entry.id}: Canada and the USA`);
    assert.ok(auditOf(entry.id).realSides.length >= 3 || clubsOnly, `${entry.id}: ${auditOf(entry.id).realSides.join(', ')}`);
  }
  // 1946/47: the World Championship in Prague's Czechoslovakia (the champions), Sweden, Austria, Switzerland and the United
  // States, and Canada from the NHL; no Soviet side before its first World Championship, 1954.
  assert.deepEqual([...auditOf('nhl-1947').realSides].sort(), ['Austria', 'Canada', 'Czechoslovakia', 'Sweden', 'Switzerland', 'United States']);
  for (let year = 1947; year <= 1953; year++) assert.ok(!auditOf(`nhl-${year}`).realSides.includes('Soviet Union'), `${year}: no Soviet side`);
  // The Soviet Union from 1953/54 to 1990/91 but 1961/62, when it stayed away from the World Championship in Colorado Springs.
  for (let year = 1954; year <= 1991; year++) assert.equal(auditOf(`nhl-${year}`).realSides.includes('Soviet Union'), year !== 1962, `${year}: the Soviet Union`);
  // Before 1977/78 the United States, Sweden and Finland field few NHL players: their sides are their internationals.
  assert.deepEqual([...auditOf('nhl-1977').realSides].sort(), ['Canada', 'Czechoslovakia', 'Finland', 'Soviet Union', 'Sweden', 'United States', 'West Germany']);
});

test('birth countries: the Hockey Databank\'s, a birth city in another country today deciding', () => {
  const m = (birthCountry, birthCity) => ({ firstName: 'A', lastName: 'B', birthCountry, birthCity, playerID: 'x' });
  assert.equal(hdbBirthCountry(m('USSR', 'Riga')), 'LVA');
  assert.equal(hdbBirthCountry(m('Czechoslovakia', 'Kosice')), 'SVK');
  assert.equal(hdbBirthCountry(m('Czech Republic', 'Sokolce')), 'SVK', 'Mikita, born in Slovakia');
  assert.equal(hdbBirthCountry(m('Czech Republic', 'Kladno')), 'CZE');
  assert.equal(hdbBirthCountry(m('Ukraine', 'Sverdlovsk')), 'RUS', 'Khabibulin, born in Sverdlovsk');
  assert.equal(hdbBirthCountry(m('England', 'Birmingham')), 'GBR');
  assert.equal(hdbBirthCountry(m('', '')), null);
  assert.throws(() => hdbBirthCountry(m('USSR', 'Atlantis')), /No country today/);
  assert.equal(hdbPosition('L/C'), 'LW');
  // Born in Bratislava, Peter Stastny plays for Czechoslovakia (on Czechia's shape) to 1991/92, for Slovakia after.
  assert.deepEqual(nationIn('nhl-1983', 'Peter Stastny'), ['203']);
  assert.deepEqual(nationIn('nhl-1993', 'Peter Stastny'), ['703']);
});

const nationIn = (id, name) => Object.keys(seasonFile(id).nations).filter(nation => seasonFile(id).nations[nation][2].some(([player]) => player === name));

test('the federations of the day: Czechoslovakia to 1991/92, the Soviet Union to 1990/91, the CIS in 1991/92', () => {
  // The same federations, years and member lands as tennis's seasons (docs/design/tennis.md, "Nations of the day"). Tennis
  // also holds the states of its seasons before 1971 (Germany before its division, British India, Pakistan with East
  // Pakistan: "1923–1959"), which no hockey season reaches: Germany's and British India's end by 1946, before the first,
  // and no season to 1970 fields Pakistan or Bangladesh.
  const STATES = ['Germany before its division', 'Germany with Austria', 'British India', 'British India with Burma', 'Pakistan with East Pakistan'];
  const territory = JSON.parse(read('scripts/data/tennis-seasons.json')).nations.territory;
  assert.deepEqual(territory.filter(entry => STATES.includes(entry.name)).map(entry => entry.name), STATES);
  const first = Math.min(...MANIFEST.seasons.map(season => season.year));
  for (const state of territory.filter(entry => STATES.includes(entry.name))) {
    assert.ok(state.through < first || MANIFEST.seasons.filter(season => season.year <= state.through && existsSync(new URL(`../public/hockey/${season.id}.json`, import.meta.url)))
      .every(season => [state.holder, ...state.shapes].every(shape => !seasonFile(season.id).nations[shape])), state.name);
  }
  const tennis = territory.filter(entry => !STATES.includes(entry.name));
  const plain = list => list.map(({ name, from, through, holder, shapes }) => ({ name, from, through, holder, shapes: [...shapes].sort() }));
  assert.deepEqual(plain(FEDERATIONS), plain(tennis));
  for (const entry of MANIFEST.seasons.filter(season => setHasNations(season.id))) {
    const doc = seasonFile(entry.id);
    // A member's players play for the holder in the federation's years, so no member lists a nation of its own then.
    for (const federation of FEDERATIONS.filter(f => (f.from ?? 0) <= entry.year && entry.year <= f.through)) {
      assert.ok(federation.shapes.every(shape => !doc.nations[shape]), `${entry.id}: ${federation.name}'s members play for it`);
    }
    for (const [shape, holder] of Object.entries(doc.territory.merged)) {
      if (['SCO', 'WAL', 'NIR'].includes(shape)) continue;
      assert.ok(auditOf(entry.id).realSides.includes(namesOfTheDay('hockey', entry.year)[holder]?.name), `${entry.id}: ${holder} fields a real side`);
    }
  }
  // 1989/90: Czechoslovakia and the Soviet Union field real sides, Artūrs Irbe (born in Riga), the Soviets' goalie at the
  // World Championship of 1990, among the Soviets.
  assert.deepEqual(auditOf('nhl-1990').realSides.filter(name => ['Czechoslovakia', 'Soviet Union'].includes(name)).sort(), ['Czechoslovakia', 'Soviet Union']);
  assert.deepEqual(nationIn('nhl-1990', 'Artūrs Irbe'), ['643']);
  assert.equal(seasonFile('nhl-1990').territory.merged['428'], '643', 'Latvia in the Soviet Union\'s empire');
  // 1991/92: the CIS holds Ukraine (Dmitri Khristich, born in Kyiv, plays for it), not the Baltic states: Arturs Irbe
  // plays for Latvia.
  assert.deepEqual(nationIn('nhl-1992', 'Dmitri Khristich'), ['643']);
  assert.deepEqual(nationIn('nhl-1992', 'Arturs Irbe'), ['428']);
  assert.equal(seasonFile('nhl-1992').territory.merged['804'], '643');
  assert.equal(seasonFile('nhl-1992').territory.merged['428'], undefined);
  // 1992/93: Czechia and Slovakia apart, Russia and Ukraine apart, nobody holding another's land.
  assert.deepEqual(nationIn('nhl-1993', 'Dmitri Khristich'), ['804']);
  assert.deepEqual(seasonFile('nhl-1993').territory.merged, { SCO: '826', WAL: '826', NIR: '826' });
  // Names of the day on the campaign's teams.
  const sportIn = id => seasonSport(decodeFootballSet(seasonFile(id), id));
  assert.deepEqual(['nhl-1983', 'nhl-1991', 'nhl-1992', 'nhl-1993'].map(id => [nationIdentity('203', sportIn(id)).name, nationIdentity('643', sportIn(id)).name]),
    [['Czechoslovakia', 'Soviet Union'], ['Czechoslovakia', 'Soviet Union'], ['Czechoslovakia', 'CIS'], ['Czechia', 'Russia']]);
  assert.equal(nationIdentity('276', sportIn('nhl-1990')).name, 'West Germany');
});

test('a name MoneyPuck dropped letters from is put back: Tim Stutzle, not Tim Sttzle', () => {
  const listed = MANIFEST.computed.moneypuckNames.players;
  const seen = new Set();
  for (const entry of COMPUTED.filter(season => season.source.kind === 'moneypuck')) {
    for (const [key, name] of snapshotOf(entry.id).players) {
      assert.ok(!/\s{2}/.test(name), `${entry.id}: ${JSON.stringify(name)}`);
      if (!listed[key]) continue;
      assert.equal(name.replace(/ \((?:\d{4}|\d{4}-\d\d-\d\d)\)$/, ''), listed[key], `${entry.id}: ${key}`);
      seen.add(String(key));
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(listed).sort(), 'every listed player plays a MoneyPuck season');
  assert.deepEqual(playerOf('nhl-2026', 'Tim Stutzle')?.slice(0, 2), ['OTT', 'C']);
  assert.ok(!JSON.stringify(seasonFile('nhl-2026')).includes('Sttzle'));
});

// ---------- NHL 08 and NHL 09 ----------

test('NHL 08 and NHL 09: EA\'s attributes, the mean ranked onto NHL 07\'s overalls, 255 left out', () => {
  assert.deepEqual(CONVERTED.map(s => s.id), ['nhl-2008', 'nhl-2009']);
  const n08 = snapshotOf('nhl-2008'), n09 = snapshotOf('nhl-2009');
  assert.equal(n08.attributes.skater.length, 19);
  assert.equal(n08.attributes.goalie.length, 16);
  assert.ok(!n08.attributes.skater.some(a => ['Aggression', 'Discipline', 'Durability', 'Potential', 'Toughness'].includes(a)));
  assert.equal(n09.attributes.skater.length, 19);
  assert.ok(!n09.attributes.skater.some(a => ['DIS', 'TGH', 'AGG', 'DUR'].includes(a)) && !n09.attributes.goalie.some(a => ['AGGR', 'DUR', 'PUCK'].includes(a)));
  assert.deepEqual(n08.left.map(([name]) => name).sort(), ['Alexei Zhamnov', 'Jiri Fischer', 'Mike Rathje', 'Rob DiMaio'], 'EA\'s unset 255');
  // The rows two pages break: the Devils' last goalie, and the Stars' two centres run together.
  for (const [name, team, pos] of [['Kevin Weekes', 'NJD', 'G'], ['Stu Barnes', 'DAL', 'C'], ['Jeff Halpern', 'DAL', 'C']]) {
    assert.ok(n08.players.some(p => p[0] === name && p[1] === team && p[2] === pos), `${name} (${team}) in NHL 08`);
  }
  assert.equal(n08.players.length, 662);
  assert.equal(attributeMean([80, 255]), null);
  assert.equal(attributeMean([80, 90]), 85);
  const reference = Object.fromEntries(['F', 'D', 'G'].map(g => [g, new Set(ratingsOfHistogram(MANIFEST.converted.histograms[g]))]));
  for (const entry of CONVERTED) {
    const doc = seasonFile(entry.id), snapshot = snapshotOf(entry.id);
    assert.equal(doc.source.method, 'converted');
    assert.match(doc.source.conversion, /NHL 07's EA overalls/);
    const mean = new Map(snapshot.players.map(([name, team, , , values]) => [`${name}|${team}`, attributeMean(values)]));
    for (const club of doc.clubs) {
      for (const [name, pos, rating] of club.squad) assert.ok(reference[groupOf(pos)].has(rating) && mean.has(`${name}|${club.code}`), `${entry.id} ${name}`);
    }
    assert.ok(doc.clubs.every(club => club.squad.filter(([, pos]) => pos === 'G').length >= 1), 'every club ices a goalie');
  }
  assert.match(seasonFile('nhl-2009').source.compiler, /overalls were not ready/);
  assert.deepEqual(playerOf('nhl-2008', 'Martin Brodeur'), ['NJD', 'G', 96]);
  assert.match(auditOf('nhl-2008').clubs[0], /^Anaheim Ducks/, 'the 2007 champions strongest in NHL 08');
  // Nations: EA's Country (NHL 08), its NHL 08 country a year on (NHL 09).
  assert.ok(seasonFile('nhl-2008').nations['124'][2].some(([name]) => name === 'Sidney Crosby'));
});

const nhl07Pages = new URL('../data-src/nhl-seasons/nhl07/', import.meta.url);
test('the conversion\'s premise: within NHL 07 the mean of the skill attributes ranks players like EA\'s overall', { skip: !existsSync(nhl07Pages) && 'IGN\'s NHL 07 pages (data-src/nhl-seasons/nhl07/) are not on this computer' }, () => {
  const SKILLS = ['Speed', 'Acceleration', 'Agility', 'Balance', 'Wrist Shot Power', 'Wrist Shot Acc.', 'Slapshot Power', 'Slapshot Acc.', 'Passing', 'Deking',
    'Puck Control', 'Faceoff', 'Checking', 'Endurance'];
  const rows = readdirSync(nhl07Pages).filter(f => f !== 'goalies.html').flatMap(f => parseIgnAttributes(readFileSync(new URL(f, nhl07Pages), 'latin1')));
  for (const [group, test] of [['F', pos => pos !== 'Defenseman' && pos !== 'Goalie'], ['D', pos => pos === 'Defenseman']]) {
    const list = rows.filter(r => test(r.fields.Position));
    const rho = spearman(list.map(r => attributeMean(SKILLS.map(a => Number(r.fields[a])))), list.map(r => Number(r.fields.Overall)));
    assert.ok(rho >= 0.93, `${group}: ${rho}`);
  }
});

// ---------- eras and maps ----------

test('the eras: the clubs of every season, the defunct Seals and Barons, the 1979/80 Whalers at Springfield', () => {
  const counts = Object.fromEntries([1943, 1961, 1967, 1968, 1971, 1973, 1975, 1977, 1979, 1980, 1992, 1993, 1994, 1999, 2000, 2001, 2018, 2022]
    .map(year => [year, teamsOf(MANIFEST, year).length]));
  assert.deepEqual(counts, { 1943: 6, 1961: 6, 1967: 6, 1968: 12, 1971: 14, 1973: 16, 1975: 18, 1977: 18, 1979: 17, 1980: 21, 1992: 22, 1993: 24, 1994: 26, 1999: 27,
    2000: 28, 2001: 30, 2018: 31, 2022: 32 });
  // The Original Six kept their names and arenas from 1942/43 to 1966/67.
  for (let year = 1943; year <= 1966; year++) assert.deepEqual(teamsOf(MANIFEST, year), teamsOf(MANIFEST, 1967), `${year}: the clubs of 1966/67`);
  assert.throws(() => teamsOf(MANIFEST, 1942), /No NHL clubs/, 'nothing before 1942/43');
  const seals = teamsOf(MANIFEST, 1968).find(t => t.code === 'OAK');
  assert.deepEqual([seals.id, seals.franchise, seals.name], ['nhl-oakland-seals', null, 'Oakland Seals']);
  assert.equal(teamsOf(MANIFEST, 1972).find(t => t.code === 'CGS').name, 'California Golden Seals');
  assert.deepEqual(teamsOf(MANIFEST, 1978).find(t => t.code === 'CLE').city, 'Richfield');
  assert.ok(!teamsOf(MANIFEST, 1979).some(t => t.code === 'CLE'), 'the Barons merged into the North Stars');
  const whalers = teamsOf(MANIFEST, 1980).find(t => t.code === 'HFD');
  assert.deepEqual([whalers.city, whalers.arena], ['Springfield', 'Springfield Civic Center'], '22 of 40 home games');
  assert.equal(teamsOf(MANIFEST, 1981).find(t => t.code === 'HFD').city, 'Hartford');
  assert.throws(() => teamsOf(MANIFEST, 2005), /No NHL clubs/);
  // The eras give the shipped seasons' clubs exactly as `teams` lists them.
  for (const year of Object.keys(MANIFEST.teams)) {
    const listed = teamsOf(MANIFEST, Number(year));
    const derived = teamsOf({ ...MANIFEST, teams: {} }, Number(year));
    assert.deepEqual(derived.map(t => JSON.stringify(t)).sort(), listed.map(t => JSON.stringify(t)).sort(), year);
  }
});

test('every season names its map; an era map serves only seasons of the same clubs; 2025/26 plays on today\'s', () => {
  const era = CLUB_MAPS.filter(entry => entry.sport === 'hockey' && entry.league === 'NHL' && entry.seasons);
  assert.equal(era.length, 31);
  for (const entry of MANIFEST.seasons) {
    const map = mapOf(MANIFEST, entry.year);
    assert.equal(seasonFile(entry.id).map, map);
    const listed = BUILT_IN_HOCKEY_SEASONS.find(s => s.id === entry.id);
    assert.equal(listed.map, map);
    if (map === 'nhl') continue;
    assert.ok(era.find(e => e.id === map).seasons.includes(entry.id), `${map} lists ${entry.id}`);
  }
  assert.equal(seasonFile('nhl-2026').map, 'nhl');
  assert.deepEqual(era.find(e => e.id === 'nhl2007').seasons, ['nhl-2007', 'nhl-2008', 'nhl-2009', 'nhl-2010', 'nhl-2011']);
  assert.deepEqual(era.find(e => e.id === 'nhl1968').seasons, ['nhl-1968', 'nhl-1969', 'nhl-1970']);
  assert.deepEqual(era.find(e => e.id === 'nhl1967').seasons, Array.from({ length: 25 }, (_, i) => `nhl-${1943 + i}`),
    'the Original Six map serves 1942/43 to 1966/67');
  // Defunct franchises rank after today's: the Seals' section comes last.
  const seals = decodeDomestic(mapFile('nhl1968'), 'nhl1968');
  assert.equal(seals.clubs.at(-1).id, 'nhl-oakland-seals');
  // The 1979/80 Whalers hold Massachusetts' west, Connecticut nobody's.
  const whalers = decodeDomestic(mapFile('nhl1980'), 'nhl1980');
  const at = point => whalers.geo.countries.find(section => pointInPolys(point, section.polys))?.id ?? null;
  assert.equal(at([-72.5869, 42.1022]), whalers.clubs.find(c => c.id === 'nhl-hartford-whalers').homeSection);
  assert.equal(at([-72.6769, 41.7683]), null, 'Hartford, Connecticut: nobody\'s in 1979/80');
});

// ---------- the WHA ----------

test('the WHA, 1972/73 to 1978/79: the clubs that finished each season, on maps of their own, with no nations', () => {
  const ids = WHA.seasons.map(season => season.id);
  assert.deepEqual(ids, Array.from({ length: 7 }, (_, i) => `nhl-wha-${1973 + i}`));
  assert.ok(WHA.seasons.every(season => season.method === 'computed' && season.source.kind === 'hdb'));
  assert.deepEqual(ids.map(id => seasonFile(id).clubs.length), [12, 12, 14, 12, 11, 8, 6]);
  for (const listed of BUILT_IN_HOCKEY_SEASONS.filter(set => ids.includes(set.id))) {
    const doc = seasonFile(listed.id);
    assert.equal(doc.label, 'WHA, computed from statistics');
    assert.ok(doc.clubs.every(club => club.league === 'WHA'), `${listed.id}: WHA clubs`);
    assert.deepEqual(doc.nations, {}, `${listed.id}: no nations`);
    assert.equal(setHasNations(listed.id), false);
    assert.ok(setHasClubs(listed.id));
    // Its own map, of its own clubs, in the arena that hosted most of their home games.
    assert.equal(listed.map, `wha${listed.year}`);
    const map = decodeDomestic(mapFile(listed.map), listed.map);
    assert.deepEqual(map.clubs.map(club => club.id).sort(), doc.clubs.map(club => club.id).sort());
    assert.deepEqual(teamsOf(WHA, listed.year).map(t => t.id).sort(), doc.clubs.map(club => club.id).sort());
  }
  const wha = CLUB_MAPS.filter(entry => entry.sport === 'hockey' && entry.league === 'WHA');
  assert.deepEqual(wha.map(entry => [entry.id, entry.seasons]), ids.map(id => [id.replace('nhl-wha-', 'wha'), [id]]));
  // Folded in mid-season, left out: the Spurs/Civics and the first Fighting Saints of 1975/76, the second Fighting
  // Saints of 1976/77, the Racers of 1978/79; and the touring Soviet, Czechoslovak and Finnish sides.
  const codes = id => seasonFile(id).clubs.map(club => club.code).sort();
  assert.ok(!codes('nhl-wha-1976').includes('DOT') && !codes('nhl-wha-1976').includes('MFS'));
  assert.ok(!codes('nhl-wha-1977').includes('MF2'));
  assert.deepEqual(codes('nhl-wha-1979'), ['BIR', 'CIN', 'EDO', 'NEW', 'QUN', 'WIJ']);
  for (const id of ids) assert.ok(!codes(id).some(code => ['SOV', 'CZE', 'FIN'].includes(code)), id);
  // Franchises that joined the NHL keep their NHL ids: the Nordiques, the Jets of 1972-1996, the Oilers (the Alberta
  // Oilers in 1972/73).
  assert.ok(seasonFile('nhl-wha-1973').clubs.some(club => club.id === 'nhl-alberta-oilers'));
  assert.ok(['nhl-edmonton-oilers', 'nhl-quebec-nordiques', 'nhl-winnipeg-jets-1979', 'nhl-new-england-whalers']
    .every(id => seasonFile('nhl-wha-1979').clubs.some(club => club.id === id)));
});

test('the WHA\'s seasons as played: the champions and the first-placed clubs strongest, Hull, Lacroix and Tremblay its stars', () => {
  const playedOrder = id => auditOf(id).results.moves.map(line => [line.replace(/:.*/, ''), Number(line.match(/→ ([\d.]+)/)[1])])
    .sort((a, b) => b[1] - a[1]).map(([name]) => name);
  // First in the regular season: the Whalers of 1972/73, Houston in 1973/74, 1974/75 and 1976/77, Winnipeg (level on
  // points with Houston, then champions) in 1975/76 and 1977/78, Edmonton in 1978/79.
  assert.deepEqual(['1973', '1974', '1975', '1976', '1977', '1978', '1979'].map(year => playedOrder(`nhl-wha-${year}`)[0]), [
    'New England Whalers', 'Houston Aeros', 'Houston Aeros', 'Winnipeg Jets', 'Houston Aeros', 'Winnipeg Jets', 'Edmonton Oilers']);
  // Last: the Sharks (25-53-0) of 1973/74 and the Stags (21-53-4) of 1974/75.
  assert.equal(playedOrder('nhl-wha-1974').at(-1), 'Los Angeles Sharks');
  assert.equal(playedOrder('nhl-wha-1975').at(-1), 'Michigan Stags');
  // The as-shown strongest: Houston in 1973/74 and 1974/75.
  assert.equal(seasonFile('nhl-wha-1974').clubs[0].name, 'Houston Aeros');
  assert.equal(seasonFile('nhl-wha-1975').clubs[0].name, 'Houston Aeros');
  const best = (id, group) => auditOf(id).best[group][0].replace(/ \(.*/, '');
  assert.equal(best('nhl-wha-1976', 'forwards'), 'Bobby Hull');
  assert.equal(best('nhl-wha-1975', 'forwards'), 'Andre Lacroix');
  for (const year of [1973, 1974, 1976]) assert.equal(best(`nhl-wha-${year}`, 'defenders'), 'J.C. Tremblay', year);
  // Gretzky's first season: the Oilers' (72 games), not the Racers' (8 games before they folded).
  assert.equal(playerOf('nhl-wha-1979', 'Wayne Gretzky')[0], 'EDO');
  // Too few regular goalies in 1978/79 to tell their save percentages from chance: valued by their share of the games.
  assert.equal(auditOf('nhl-wha-1979').values.G.production, 0);
});

// ---------- the loader ----------

test('the loader refuses a computed season without its rule, and a clubs-only season\'s nations', () => {
  const doc = seasonFile('nhl-1990');
  const broken = edit => { const copy = JSON.parse(JSON.stringify(doc)); edit(copy); return () => decodeFootballSet(copy, copy.id); };
  assert.doesNotThrow(broken(() => {}));
  assert.throws(broken(d => { delete d.source.conversion; }), /source conversion must say how the ratings were derived/);
  assert.throws(broken(d => { d.source.method = 'guessed'; }), /source method must be "computed" or "converted"/);
  const early = decodeFootballSet(seasonFile('nhl-1946'), 'nhl-1946');
  assert.deepEqual(early.rosters, {});
  assert.equal(setHasNations('nhl-1946'), false);
  assert.equal(setHasNations('nhl-1947'), true);
  assert.equal(setHasNations('nhl-1968'), true);
});

// ---------- the credits ----------

// The statement the Hockey Databank's readme asks for, displayed in its entirety: word for word, two spaces included.
const DATABANK_STATEMENT = 'The information used herein was obtained free of charge from and is copyrighted by the Hockey Databank project.  '
  + 'For more information about the Hockey Databank project please visit http://sports.groups.yahoo.com/group/hockey-databank';

test('credits: the Hockey Databank\'s statement, whole, on every season that takes anything from it; MoneyPuck.com\'s on its seasons', () => {
  assert.equal(MANIFEST.computed.sources.hdb.attribution, DATABANK_STATEMENT, 'the statement the sync checks against the readme');
  const kinds = { databank: [], both: [], moneypuck: [], none: [] };
  const withInternationals = [];
  const internationalsCredit = /National teams|Wikipedia|hockeyarchives/;
  for (const listed of BUILT_IN_HOCKEY_SEASONS) {
    const entry = [...MANIFEST.seasons, ...WHA.seasons].find(season => season.id === listed.id);
    const notes = snapshotOf(listed.id).notes;
    const moneypuck = entry.method === 'computed' && entry.source.kind === 'moneypuck';
    // A season computed from the databank takes every line from it; a MoneyPuck season the birth countries its lookup
    // leaves out; NHL 08 and NHL 09 their missing countries and NHL 09 its skaters' positions (below); an EA edition nothing.
    const databank = entry.method === 'converted' || (entry.method === 'computed' && (entry.source.kind === 'hdb' || notes.birthFromDatabank.length > 0));
    const kind = moneypuck ? (databank ? 'both' : 'moneypuck') : databank ? 'databank' : 'none';
    kinds[kind].push(listed.id);
    // A season whose nations field players beyond the NHL names the national teams' sources after.
    const lines = auditOf(listed.id).nations;
    const internationals = Array.isArray(lines) && lines.some(line => /beyond the NHL/.test(line));
    if (internationals) withInternationals.push(listed.id);
    // Its national teams' sources (docs/design/hockey.md, "National teams") ask for no credit in the game: none is shown.
    assert.equal(listed.credit, { databank: DATABANK_STATEMENT, both: `Data: MoneyPuck.com. ${DATABANK_STATEMENT}`, moneypuck: 'Data: MoneyPuck.com',
      none: undefined }[kind], `${listed.id}'s credit`);
    assert.doesNotMatch(listed.credit ?? '', internationalsCredit);
    if (listed.credit) assert.doesNotMatch(listed.credit, /[<>\n]/, 'plain text on one line');
    // The listing carries it to setup; the season file does not, so its version and every save on it stand.
    assert.equal(BUILT_IN_SETS.find(set => set.id === listed.id).credit, listed.credit);
    assert.ok(!('credit' in seasonFile(listed.id)));
    assert.equal(seasonFile(listed.id).version, listed.version);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(kinds).map(([kind, ids]) => [kind, ids.length])), { databank: 70, both: 14, moneypuck: 1, none: 5 });
  assert.deepEqual(kinds.none, ['nhl-2022', 'nhl-2007', 'nhl-1995', 'nhl-1994', 'nhl-1993'], 'the EA editions: the NHL\'s rosters, no databank');
  assert.deepEqual(kinds.moneypuck, ['nhl-2026'], '2025/26: MoneyPuck\'s lookup gives every nationality the season needs');
  // Every NHL season with nations but 2019/20, the season without a World Championship.
  assert.deepEqual(withInternationals, BUILT_IN_HOCKEY_SEASONS.filter(set => setHasNations(set.id) && set.id !== 'nhl-2020').map(set => set.id));
  assert.ok(snapshotOf('nhl-2011').notes.birthFromDatabank.includes('Pavel Datsyuk: RUS'), 'Datsyuk\'s Russia, the databank\'s');
  // NHL 08 takes Cristobal Huet's France from the databank, NHL 09 its skaters' positions.
  assert.ok(snapshotOf('nhl-2008').notes.country.includes('Cristobal Huet: the Hockey Databank\'s birth country FRA'));
  assert.ok(snapshotOf('nhl-2009').notes.position.some(note => / = .*: (?:name|surname), another club$/.test(note)), 'positions found on the databank\'s rosters');
  // public/hockey/ATTRIBUTION.txt quotes it in full and says where the game shows it.
  const attribution = read('public/hockey/ATTRIBUTION.txt');
  assert.ok(attribution.includes(`"${DATABANK_STATEMENT}"`));
  assert.match(attribution, /setup shows the chosen season's credit under the Season choice/);
  assert.match(attribution, /in full, on the 84 seasons that take anything from the databank, and "Data: MoneyPuck\.com" on the 15 computed from its data/);
  // The national teams' sources, named there, as no credit shows them in the game.
  assert.equal(Number(attribution.match(/National teams' players beyond the NHL \((\d+) seasons, 1946\/47 to 2025\/26\)/)[1]), withInternationals.length);
  assert.match(attribution, /Wikipedia \(its English and\s+Czech articles; CC BY-SA 4\.0\) and hockeyarchives\.info's match sheets/);
});

const readme = new URL('../data-src/nhl-seasons/hockey-databank/readme.txt', import.meta.url);
test('the Hockey Databank\'s readme asks for the statement the credits show, word for word', { skip: !existsSync(readme) && 'the databank\'s readme (data-src/nhl-seasons/hockey-databank/) is not on this computer' }, () => {
  const flat = text => text.replace(/\s+/g, ' ').trim();
  assert.ok(flat(readFileSync(readme, 'utf8')).includes(`"${flat(DATABANK_STATEMENT)}"`));
});

// ---------- the running App ----------

const B = await bundleComponents({
  App: 'src/App.jsx',
  clearDomesticCache: ['src/engine/domestic.js', 'clearDomesticCache'],
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function withApp(fn) {
  const fetch = async url => {
    const [, folder, id] = String(url).match(/^\/(domestic|hockey)\/([0-9A-Za-z-]+)\.json$/) || [];
    let text = null;
    try { text = folder && read(`public/${folder}/${id}.json`); } catch { text = null; }
    return text ? { ok: true, status: 200, json: async () => JSON.parse(text) } : { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['840', '124', '484'],
    settings: { sport: 'hockey', layer: 'nations', scope: 'UEFA', clubScope: 'domestic:nhl', role: 'spectator', seed: '11' } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn(f); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}

test('a 1967/68 clubs campaign plays the twelve clubs on the map of 1967/68 and resumes; a wartime season offers no nations', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    // 1943/44 has clubs only: Nations take the nearest season with nations, 1946/47.
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'nhl-1944');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['clubs', 'nhl-1944']);
    app.pickSetup('layer', 'nations');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', 'nhl-1947'], 'a clubs-only season is no choice for nations');
    app.pickSetup('dataSet', 'nhl-1968');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', 'nhl-1968'], '1967/68 has nations');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'nhl-1968');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['clubs', 'nhl-1968']);
    assert.equal(app.state.setup.clubScope, 'domestic:nhl1968');
    time.advance(200);
    await Promise.all([app.loadCountry('nhl1968'), app.loadSet('nhl-1968')]);
    await settle();
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataSeason, st.settings.clubScope], ['nhl-1968', '1967/68', 'domestic:nhl1968']);
    assert.equal(Object.keys(st.teams).length, 12);
    assert.equal(st.teams['nhl-oakland-seals'].name, 'Oakland Seals');
    assert.equal(app.territoryName(st.teams['nhl-oakland-seals'].home), 'Oakland');
    assert.equal(JSON.stringify(parseCampaign(items.get(SAVE_KEY)).teams), JSON.stringify(st.teams));
  });
});

test('a 1974/75 WHA campaign plays its fourteen clubs on the WHA\'s map to a champion, at the WHA\'s level, and resumes', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('dataSet', 'nhl-wha-1975');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', null], 'a WHA season is no choice for nations');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'nhl-wha-1975');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet, app.state.setup.clubScope], ['clubs', 'nhl-wha-1975', 'domestic:wha1975']);
    time.advance(200);
    await Promise.all([app.loadCountry('wha1975'), app.loadSet('nhl-wha-1975')]);
    await settle();
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataSeason, st.settings.clubScope], ['nhl-wha-1975', '1974/75', 'domestic:wha1975']);
    const doc = seasonFile('nhl-wha-1975');
    assert.deepEqual(Object.keys(st.teams).sort(), doc.clubs.map(club => club.id).sort());
    assert.equal(st.teams['nhl-houston-aeros'].name, 'Houston Aeros');
    assert.ok(st.teams['nhl-houston-aeros'].squad.some(p => p.name === 'Gordie Howe'), 'Gordie Howe of the Aeros');
    assert.equal(app.territoryName(st.teams['nhl-quebec-nordiques'].home), 'Quebec City');
    const rules = app.sport();
    assert.equal(rules.prepareMatch(st.teams['nhl-houston-aeros'], st.teams['nhl-winnipeg-jets-1979']).rules.scoring, 1.238, 'the WHA\'s 1974/75 level');
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams));
    // Played to the end in the App.
    for (let steps = 0; app.state.aliveIds.length > 1 && steps < 5000; steps++) {
      const now = app.state;
      if (now.match && !now.match.applied) app.finishMatch();
      else if (now.spin) { app.lockDuel(now.spin.key); app.startMatch(now.spin.attackerId, now.spin.targetId, now.spin); }
      else app.nextAction();
    }
    app.clearTimers();
    assert.equal(app.state.aliveIds.length, 1, 'a champion');
    assert.ok(Object.values(app.state.own).every(id => id === app.state.aliveIds[0]), 'who holds all the land');
    let resumed = null;
    assert.notEqual(app.withCampaignMap(saved, (loaded, fitted) => { resumed = { loaded, fitted }; return true; }), false);
    app.restoreCampaign(resumed.fitted, resumed.loaded);
    assert.deepEqual([app.state.phase, app.state.settings.dataSet], ['playing', 'nhl-wha-1975']);
  });
});

test('a 1985/86 nations campaign launches with the season\'s computed Swedes', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('scope', 'UEFA');
    app.pickSetup('dataSet', 'nhl-1986');
    assert.equal(app.state.setup.layer, 'nations');
    time.advance(200);
    await app.loadSet('nhl-1986');
    await settle();
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    const doc = seasonFile('nhl-1986');
    assert.deepEqual(st.teams['752'].squad.filter(p => !p.gen).map(p => [p.name, p.rating]), doc.nations['752'][2].map(([name, , rating]) => [name, rating]));
  });
});

test('a 1955/56 nations campaign plays the Soviet Union\'s Olympic champions, Czechoslovakia\'s, Sweden\'s and the United States\' beside Canada\'s NHL players', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('scope', 'world');
    app.pickSetup('dataSet', 'nhl-1956');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', 'nhl-1956']);
    time.advance(200);
    await app.loadSet('nhl-1956');
    await settle();
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    const doc = seasonFile('nhl-1956');
    // Only real sides play: Great Britain's one NHL player is no side.
    assert.deepEqual(Object.keys(st.teams).sort(), ['124', '203', '643', '752', '840']);
    for (const id of ['643', '203', '752', '840']) {
      assert.deepEqual(st.teams[id].squad.filter(p => !p.gen).map(p => [p.name, p.rating]), doc.nations[id][2].map(([name, , rating]) => [name, rating]), id);
    }
    assert.ok(st.teams['643'].squad.some(p => p.name === 'Vsevolod Bobrov' && !p.gen), 'Bobrov among the Soviets');
    assert.ok(st.teams['124'].squad.some(p => p.name === 'Jean Beliveau'), 'Beliveau among the Canadians');
  });
});

test('a 2025/26 clubs campaign plays on today\'s NHL map, saves and resumes on it', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'nhl-2026');
    assert.equal(app.state.setup.clubScope, 'domestic:nhl', 'the season of today\'s clubs plays on today\'s map');
    time.advance(200);
    await Promise.all([app.loadCountry('nhl'), app.loadSet('nhl-2026')]);
    await settle();
    app.startCampaign();
    const before = app.state;
    assert.equal(before.phase, 'playing');
    assert.deepEqual([before.settings.dataSet, before.settings.dataSeason, before.settings.clubScope, before.settings.domesticVersion],
      ['nhl-2026', '2025/26', 'domestic:nhl', CLUB_MAPS.find(entry => entry.id === 'nhl').version]);
    const doc = seasonFile('nhl-2026');
    assert.deepEqual(Object.keys(before.teams).sort(), doc.clubs.map(club => club.id).sort());
    assert.equal(before.teams['nhl-ottawa-senators'].squad.some(p => p.name === 'Tim Stutzle'), true);
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(before.teams));
    let resumed = null;
    assert.notEqual(app.withCampaignMap(saved, (loaded, fitted) => { resumed = { loaded, fitted }; return true; }), false);
    app.restoreCampaign(resumed.fitted, resumed.loaded);
    assert.equal(app.state.phase, 'playing');
    assert.deepEqual(app.state.own, before.own, 'every club keeps its land');
    assert.equal(app.state.settings.dataSet, 'nhl-2026');
  });
});

test('a 2007/08 nations campaign plays NHL 08\'s converted players, saves and resumes', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('scope', 'UEFA');
    app.pickSetup('dataSet', 'nhl-2008');
    assert.equal(app.state.setup.layer, 'nations');
    time.advance(200);
    await app.loadSet('nhl-2008');
    await settle();
    app.startCampaign();
    const before = app.state;
    assert.equal(before.phase, 'playing');
    const doc = seasonFile('nhl-2008');
    assert.deepEqual(before.teams['752'].squad.filter(p => !p.gen).map(p => [p.name, p.rating]), doc.nations['752'][2].map(([name, , rating]) => [name, rating]),
      'the Swedes of NHL 08');
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(before.teams));
    let resumed = null;
    assert.notEqual(app.withCampaignMap(saved, (loaded, fitted) => { resumed = { loaded, fitted }; return true; }), false);
    app.restoreCampaign(resumed.fitted, resumed.loaded);
    assert.equal(app.state.phase, 'playing');
    assert.deepEqual([app.state.settings.dataSet, app.state.settings.dataVersion], ['nhl-2008', doc.version]);
    assert.deepEqual(app.state.own, before.own);
  });
});

test('a 1960/61 clubs campaign plays the Original Six on the map of 1966/67, saves and resumes; Nations keep the season', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'nhl-1961');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['clubs', 'nhl-1961']);
    assert.equal(app.state.setup.clubScope, 'domestic:nhl1967', 'the six clubs in the arenas they played in to 1966/67');
    // 1960/61 has nations too: Nations keep it, and Clubs straight back take its map again.
    app.pickSetup('layer', 'nations');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', 'nhl-1961']);
    app.pickSetup('layer', 'clubs');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet, app.state.setup.clubScope], ['clubs', 'nhl-1961', 'domestic:nhl1967']);
    time.advance(200);
    await Promise.all([app.loadCountry('nhl1967'), app.loadSet('nhl-1961')]);
    await settle();
    app.startCampaign();
    const before = app.state;
    assert.equal(before.phase, 'playing');
    assert.deepEqual([before.settings.dataSet, before.settings.dataSeason, before.settings.clubScope], ['nhl-1961', '1960/61', 'domestic:nhl1967']);
    assert.deepEqual(Object.keys(before.teams).sort(), seasonFile('nhl-1961').clubs.map(club => club.id).sort());
    assert.equal(Object.keys(before.teams).length, 6);
    assert.equal(before.teams['nhl-chicago-blackhawks'].name, 'Chicago Black Hawks');
    assert.ok(before.teams['nhl-detroit-red-wings'].squad.some(p => p.name === 'Gordie Howe'), 'Howe plays for Detroit');
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(before.teams));
    let resumed = null;
    assert.notEqual(app.withCampaignMap(saved, (loaded, fitted) => { resumed = { loaded, fitted }; return true; }), false);
    app.restoreCampaign(resumed.fitted, resumed.loaded);
    assert.equal(app.state.phase, 'playing');
    assert.deepEqual(app.state.own, before.own, 'every club keeps its land');
    assert.equal(app.state.settings.dataSet, 'nhl-1961');
  });
});

/** A clubs campaign of season `setId` saved on era map `mapId` at its `old` version, before the map served more seasons, resumes on it. */
async function resumesOnMapServingMore(mapId, setId, old) {
  assert.notEqual(CLUB_MAPS.find(entry => entry.id === mapId).version, old);
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'hockey');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', setId);
    time.advance(200);
    await Promise.all([app.loadCountry(mapId), app.loadSet(setId)]);
    await settle();
    app.startCampaign();
    const before = app.state;
    assert.equal(before.settings.clubScope, `domestic:${mapId}`);
    const saved = JSON.parse(items.get(SAVE_KEY));
    saved.settings.domesticVersion = old;
    if (saved.initialSettings) saved.initialSettings.domesticVersion = old;
    const parsed = parseCampaign(JSON.stringify(saved));
    assert.equal(parsed.settings.domesticVersion, old);
    // The map is loaded, so the save is fitted to it at once.
    let resumed = null;
    const outcome = app.withCampaignMap(parsed, (loaded, fitted) => { resumed = { loaded, fitted }; return true; });
    assert.notEqual(outcome, false, 'the old save fits the map that now serves more seasons');
    assert.deepEqual(Object.keys(resumed.fitted.teams).sort(), Object.keys(before.teams).sort());
    assert.deepEqual(resumed.fitted.own, before.own, 'every club keeps its land');
    app.restoreCampaign(resumed.fitted, resumed.loaded);
    assert.equal(app.state.phase, 'playing');
    assert.equal(app.state.settings.domesticVersion, CLUB_MAPS.find(entry => entry.id === mapId).version, 'it plays on with the map\'s new version');
    assert.deepEqual(app.state.own, before.own);
  });
}

test('a 2006/07 campaign saved on the map before it served 2007/08 to 2010/11 resumes on it', async () => {
  // The version nhl2007 had when it served 2006/07 alone (src/data/clubMaps.js at 06db6f6).
  await resumesOnMapServingMore('nhl2007', 'nhl-2007', 'nhl2007-784f3771');
});

test('a 1966/67 campaign saved on the map before it served 1960/61 to 1965/66 resumes on it', async () => {
  // The version nhl1967 had when it served 1966/67 alone (src/data/clubMaps.js at 6ad58df).
  await resumesOnMapServingMore('nhl1967', 'nhl-1967', 'nhl1967-fbeeac85');
});

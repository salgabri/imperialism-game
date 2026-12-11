// Basketball's national teams of the earlier seasons (docs/design/basketball-nations-history.md): FIBA's history pages
// (scripts/lib/fiba-history.mjs, npm run sync:fiba-history), the rules that make a season of them
// (scripts/lib/fiba-seasons.mjs) and the built seasons as the game loads them (src/engine/footballSets.js). Runs offline:
// the rebuild check skips where data-src/ is missing (CI has none).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leadersOf, teamPlayersOf, gamesOf, editionOf } from './lib/fiba-history.mjs';
import {
  RATED_SHIFT, chooseFive, eloHistory, editionWeight, expected, fiveProfile, gamesOfEditions, isBarred, isForfeit, marginMultiplier, nationOfCode,
  positionsText, rateFive, slotsOf, teamTotals, usualCode, zoneOf,
} from './lib/fiba-seasons.mjs';
import { BUILT_IN_FIBA_SEASONS } from '../src/data/fibaSeasons.js';
import { BUILT_IN_SETS, decodeFootballSet, seasonSport, setHasClubs, setHasNations, setKindOf, seasonLabelOf } from '../src/engine/footballSets.js';
import { HOME_NATIONS, NATIONS } from '../src/data/teams.js';
import { ROSTERS } from '../src/data/rosters.basketball.js';
import { estimateTitle } from '../src/data/estimates.js';
import { FIBA_LEAGUE_AVERAGES } from '../src/data/fibaLeagueAverages.js';
import { basketball, fibaBasketballIn } from '../src/sports/basketball.js';
import { matchSport } from '../src/sports/index.js';
import { makeRng } from '../src/data/teams.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const seasonFile = id => JSON.parse(read(`public/basketball/${id}.json`));
/** A page's server payload as flightOf returns it: the JSON text the readers search. */
const flight = value => JSON.stringify(value);

// ---------- the pages ----------

test('an edition page names its edition, its hosts once and its teams', () => {
  const page = flight({ fibaSourceDatas: { competitionId: 2539, season: 1992, officialName: 'Olympic Games: Tournament for Men', competitionCode: 'OGM',
    competitionType: 'C', start: '1992-07-26T00:00:00', end: '1992-08-08T00:00:00', hosts: [{ countryCode: 'ESP' }, { countryCode: 'ESP' }] },
  teams: [{ teamId: 1, organisationId: 154, slug: 'united-states-of-america', code: 'USA', officialName: 'United States of America' }] });
  const edition = editionOf(page, 2539);
  assert.equal(edition.season, 1992);
  assert.deepEqual(edition.hosts, ['ESP']);
  assert.equal(edition.start, '1992-07-26');
  assert.deepEqual(edition.teams, [{ teamId: 1, organisationId: 154, slug: 'united-states-of-america', code: 'USA', name: 'United States of America' }]);
  assert.equal(editionOf(page, 9999), null, 'a page of another edition');
});

test('a team page joins its roster to its statistics, an unlisted scorer after the roster', () => {
  const page = flight({
    players: [{ playerId: 7, firstName: 'Michael', lastName: 'Jordan', uniformNumber: 9, positionCode: 'G', gamesPlayed: 8, dateOfBirth: '1963-02-17T00:00:00' }],
    playerInCompetitionTeamStatistics: [{ playerId: 7, totalGamesPlayed: 8, totalPlayTimeInSeconds: 11100, totalPoints: 119, totalEfficiency: 135 },
      { playerId: 8, firstName: 'Larry', lastName: 'Bird', totalGamesPlayed: 8, totalPoints: 67 }],
  });
  const [jordan, bird] = teamPlayersOf(page);
  assert.equal(jordan.name, 'Michael Jordan');
  assert.equal(jordan.born, '1963-02-17');
  assert.equal(jordan.position, 'G');
  assert.equal(jordan.stats[0], 8);
  assert.equal(jordan.stats[1], 11100);
  assert.equal(jordan.stats[2], 119);
  assert.equal(jordan.stats[11], 135);
  assert.equal(bird.name, 'Larry Bird');
  assert.equal(bird.stats[2], 67);
});

test('the newest editions read their players from the leader tables, a figure no table gives null', () => {
  const row = (personId, teamId, statistics) => ({ personId, rank: 1, firstName: 'A', lastName: `B${personId}`, nationality: 'USA', teamId, statistics });
  const page = flight({
    initialLeadersDataPPG: [row(1, 10, { GP: 6, MPG: 24.5, PPG: 14.2, PTS: 85 }), row(2, 20, { GP: 4, MPG: 30, PPG: 9, PTS: 36 })],
    initialLeadersDataEFF: [row(1, 10, { GP: 6, MPG: 24.5, EFF: 141, EFFPG: 23.5 })],
  });
  const { players, cutoffs } = leadersOf(page);
  assert.equal(players.length, 2);
  const [first, second] = players;
  assert.equal(first.stats[0], 6, 'games');
  assert.equal(first.stats[1], 8820, 'minutes from the games and minutes a game');
  assert.equal(first.stats[2], 85);
  assert.equal(first.stats[11], 141);
  assert.equal(second.stats[11], null, 'no efficiency table names him');
  assert.equal(cutoffs.pts, 9);
  assert.equal(cutoffs.eff, 23.5);
  assert.equal(cutoffs.reb, null);
});

test('an edition\'s games keep only its own, oldest first', () => {
  const page = flight({ games: [
    { gameId: 2, competition: { competitionId: 5 }, teamA: { teamId: 1 }, teamB: { teamId: 2 }, teamAScore: 80, teamBScore: 70, gameDateTime: '1992-07-28T10:00:00' },
    { gameId: 1, competition: { competitionId: 5 }, teamA: { teamId: 2 }, teamB: { teamId: 1 }, teamAScore: 60, teamBScore: 66, gameDateTime: '1992-07-27T10:00:00' },
    { gameId: 3, competition: { competitionId: 6 }, teamA: { teamId: 1 }, teamB: { teamId: 2 }, teamAScore: 1, teamBScore: 2 },
  ] });
  assert.deepEqual(gamesOf(page, 5).map(game => game.gameId), [1, 2]);
});

// ---------- nations of the day ----------

test('FIBA\'s codes play for the nations of their day', () => {
  assert.equal(nationOfCode('URS', 1991), '643');
  assert.equal(nationOfCode('URS', 1992), null);
  assert.equal(nationOfCode('EUN', 1992), '643');
  assert.equal(nationOfCode('RUS', 1992), null);
  assert.equal(nationOfCode('RUS', 1993), '643');
  assert.equal(nationOfCode('YUG', 1991), '688');
  assert.equal(nationOfCode('SCG', 2005), '688');
  assert.equal(nationOfCode('SRB', 2006), null);
  assert.equal(nationOfCode('SRB', 2007), '688');
  assert.equal(nationOfCode('TCH', 1992), '203');
  assert.equal(nationOfCode('FRG', 1990), '276');
  assert.equal(nationOfCode('GBR', 2012), '826');
  assert.equal(nationOfCode('LTU', 2000), '440');
  assert.equal(nationOfCode('HKG', 1990), null, 'a federation without a shape on the map');
  assert.ok(isBarred('688', 1993) && !isBarred('688', 1995), 'FR Yugoslavia under sanctions to EuroBasket 1995');
  assert.equal(zoneOf('840'), 'Americas');
  assert.equal(zoneOf('fiba:HKG'), 'Asia');
});

// ---------- results ----------

test('Elo moves the winner up by the margin, a host plays at home, forfeits stay out', () => {
  assert.ok(isForfeit(20, 0) && isForfeit(2, 0) && !isForfeit(81, 79));
  assert.equal(expected(0), 0.5);
  assert.ok(marginMultiplier(30, 0) > marginMultiplier(5, 0));
  assert.ok(marginMultiplier(10, 200) < marginMultiplier(10, -200), 'a favourite\'s big win moves less');
  const edition = { competition: 'test', season: 1999, start: '1999-07-01', hosts: ['ESP'], teams: new Map([[1, 'ESP'], [2, 'ITA'], [3, 'FRA']]),
    games: [[1, '1999-07-01', 'A', 1, 2, 70, 60], [2, '1999-07-02', 'A', 3, 2, 20, 0]] };
  const games = gamesOfEditions([edition]);
  assert.equal(games.length, 1, 'the forfeit is left out');
  assert.equal(games[0].home, 'a');
  const elo = eloHistory(games, { k: 40, home: 60 });
  assert.ok(elo.at('724', '1999-07-01') > 1500 && elo.at('380', '1999-07-01') < 1500);
  assert.equal(Math.round(elo.at('724', '1999-07-01') + elo.at('380', '1999-07-01')), 3000);
});

test('a season counts its own summer twice and the summer before once', () => {
  assert.equal(editionWeight(1976, 1976), 2);
  assert.equal(editionWeight(1975, 1976), 1);
  assert.equal(editionWeight(1974, 1976), 0);
  assert.equal(editionWeight(1977, 1976), 0);
});

test('team totals take the schedule\'s games when the box scores count fewer', () => {
  const edition = { players: [[1, 11, 'A', null, null, 3, 3, 3600, 30, 0, 0, 0, 0, 0, 0, 0, 0, 25, 0, 0, 0, 0, 0, 0]],
    games: [[1, 'd', 'r', 1, 2, 80, 70], [2, 'd', 'r', 1, 3, 80, 70], [3, 'd', 'r', 3, 1, 80, 70], [4, 'd', 'r', 1, 4, 80, 70]] };
  const totals = teamTotals(edition).get(1);
  assert.equal(totals.games, 4);
  assert.equal(totals.sec, 3600);
});

// ---------- the five ----------

test('position codes name the slots they allow', () => {
  assert.deepEqual(slotsOf('G'), [0, 1]);
  assert.deepEqual(slotsOf('F'), [2, 3]);
  assert.deepEqual(slotsOf('C'), [4]);
  assert.deepEqual(slotsOf('G-F'), [1, 2]);
  assert.deepEqual(slotsOf('F-C'), [3, 4]);
  assert.deepEqual(slotsOf('PG/SG'), [0, 1]);
  assert.equal(slotsOf(''), null);
  assert.equal(usualCode(['G', 'F', 'G', 'X']), 'G');
});

const player = (id, playing, slots, extra = {}) => ({ id, name: `P${id}`, playing, contribution: playing, slots, slotSource: slots ? 'fiba' : null,
  guard: null, pointsPerGame: 10, ...extra });

test('the five plays the most minutes its positions allow, off-position slots costing a little', () => {
  const five = chooseFive([player(1, 2.8, [0, 1]), player(2, 2.7, [0, 1]), player(3, 2.6, [0, 1]), player(4, 2.5, [2, 3]), player(5, 2.4, [2, 3]),
    player(6, 2.3, [4]), player(7, 1.0, [4])]);
  assert.deepEqual(five.map(p => p.id).sort(), [1, 2, 4, 5, 6], 'a third guard gives way to the centre');
  assert.deepEqual(five.map(p => p.slot), [0, 1, 2, 3, 4]);
  assert.equal(positionsText(five.find(p => p.id === 1)), five.find(p => p.id === 1).slot === 0 ? 'PG/SG' : 'SG/PG');
  assert.equal(chooseFive([player(1, 1, null), player(2, 1, null)]), null, 'fewer than five players field no five');
});

test('a player no record places takes an open slot by his game', () => {
  const byBox = chooseFive([player(1, 2, null, { guard: -6 }), player(2, 2, null, { guard: 3 }), player(3, 2, null, { guard: 0 }),
    player(4, 2, null, { guard: -2 }), player(5, 2, null, { guard: 1 })]);
  assert.deepEqual(byBox.map(p => p.id), [2, 5, 3, 4, 1], 'the most assists less rebounds plays the point');
  const byScoring = chooseFive([1, 2, 3, 4, 5].map(id => player(id, 2, null, { pointsPerGame: id * 3 })));
  assert.deepEqual(byScoring.map(p => p.id), [1, 2, 3, 4, 5], 'the top scorer plays the biggest open slot');
  assert.ok(byScoring.every(p => p.placedBy === 'scoring'));
});

test('a five placed by contribution averages the nation\'s level; beside rated players it moves at most RATED_SHIFT', () => {
  const profile = [6, 1, -1, -2, -4];
  const all = rateFive([1, 2, 3, 4, 5].map(id => player(id, 2, [0], { contribution: 6 - id })), 80, profile);
  assert.deepEqual(all.map(p => p.rating), [86, 81, 79, 78, 76]);
  assert.ok(all.every(p => p.ratedBy === 'computed'));
  const mixed = rateFive([player(1, 2, [0], { contribution: 5, rated: { rating: 70, source: 'nba' } }),
    ...[2, 3, 4, 5].map(id => player(id, 2, [0], { contribution: 6 - id }))], 85, profile);
  const computed = mixed.filter(p => p.ratedBy === 'computed').map(p => p.rating);
  assert.equal(mixed.find(p => p.id === 1).rating, 70, 'the NBA rating stands');
  assert.deepEqual(computed, [85 + 1 + RATED_SHIFT, 85 - 1 + RATED_SHIFT, 85 - 2 + RATED_SHIFT, 85 - 4 + RATED_SHIFT]);
  const profileOf = fiveProfile(ROSTERS);
  assert.equal(profileOf.length, 5);
  assert.ok(Math.abs(profileOf.reduce((sum, value) => sum + value, 0)) < 0.05, 'the spread sums to nothing');
});

// ---------- the seasons ----------

test('every FIBA season is a nations-only basketball season the index lists', () => {
  assert.ok(BUILT_IN_FIBA_SEASONS.length > 0);
  for (const entry of BUILT_IN_FIBA_SEASONS) {
    assert.equal(setKindOf(entry.id), 'fiba');
    assert.ok(setHasNations(entry.id) && !setHasClubs(entry.id));
    assert.equal(entry.season, seasonLabelOf(entry.id, entry.year));
    assert.ok(BUILT_IN_SETS.some(set => set.id === entry.id && set.version === entry.version));
  }
});

test('every FIBA season decodes: fives strongest first, the home nations in Great Britain, the federations of the day', () => {
  for (const entry of BUILT_IN_FIBA_SEASONS) {
    const file = seasonFile(entry.id);
    assert.equal(file.version, entry.version);
    const set = decodeFootballSet(file);
    const sport = seasonSport(set);
    assert.equal(sport.id, 'basketball');
    assert.equal(sport.dataSet, entry.id);
    assert.ok(Object.keys(set.rosters).length >= 8, `${entry.id} fields ${Object.keys(set.rosters).length} nations`);
    for (const home of HOME_NATIONS) assert.equal(set.territory.merged[home], '826');
    for (const [nation, [str, , five]] of Object.entries(set.rosters)) {
      assert.equal(str, Math.round(five.reduce((sum, p) => sum + p[2], 0) / five.length), `${entry.id} ${nation}'s strength is its five's mean`);
      for (const p of five.filter(p => p[3])) assert.match(estimateTitle({ sourceInfo: p[3] }), /^Estimated rating: /);
    }
  }
});

test('a season of the Soviet Union plays it on Russia\'s shape with the republics\' land, and Yugoslavia holds Croatia', () => {
  const entry = BUILT_IN_FIBA_SEASONS.find(season => season.year === 1977);
  if (!entry) return;
  const set = decodeFootballSet(seasonFile(entry.id));
  const sport = seasonSport(set);
  assert.ok(set.rosters['643'], 'the Soviet Union fields a team');
  assert.equal(sport.playsAs['643'].name, 'Soviet Union');
  assert.equal(set.territory.merged['804'], '643', 'Ukraine in the Soviet Union');
  assert.equal(sport.playsAs['688'].name, 'Yugoslavia');
  assert.equal(set.territory.merged['191'], '688', 'Croatia in Yugoslavia');
});

test('the loader refuses a FIBA season that breaks its rules', () => {
  const entry = BUILT_IN_FIBA_SEASONS.find(season => season.year === 1977) ?? BUILT_IN_FIBA_SEASONS[0];
  const base = seasonFile(entry.id);
  const broken = change => () => { const copy = structuredClone(base); change(copy); decodeFootballSet(copy); };
  const first = Object.keys(base.nations)[0];
  assert.throws(broken(d => { d.clubs = [{}]; }), /nations only/);
  assert.throws(broken(d => { d.nations[first][2].pop(); }), /five starters/);
  assert.throws(broken(d => { d.nations[first][2][0][1] = 'PG/C'; }), /neighbouring/);
  assert.throws(broken(d => { d.nations[first][2].reverse(); }), /strongest first/);
  assert.throws(broken(d => { d.nations[first][2][0][3] = { source: 'estimate', edition: 'Estimated', league: 'NHL' }; }), /estimate of the EuroLeague/);
  assert.throws(broken(d => { d.nations.SCO = d.nations[first]; }), /home nation/);
  assert.throws(broken(d => { d.territory.inactive.pop(); }), /territory.inactive/);
  assert.throws(broken(d => { d.source.method = 'converted'; }), /method must be "computed"/);
  assert.throws(broken(d => { d.year = 1995; d.season = '1994/95'; d.nations['278'] = d.nations[first]; }), /on the map only up to 1990/);
});

test('every nation a season lists is one of the map\'s', () => {
  for (const entry of BUILT_IN_FIBA_SEASONS) {
    for (const nation of Object.keys(seasonFile(entry.id).nations)) assert.ok(Object.hasOwn(NATIONS, nation), `${entry.id}: ${nation}`);
  }
});

test('every season\'s nations score like its championships: about 43 points a team in the late 1940s, 80 today', () => {
  for (const entry of BUILT_IN_FIBA_SEASONS) {
    const league = FIBA_LEAGUE_AVERAGES[entry.season];
    assert.ok(league, `${entry.season} has FIBA's figures`);
    const sport = matchSport({ sport: 'basketball', layer: 'nations', dataSet: entry.id, dataSeason: entry.season });
    assert.equal(sport, fibaBasketballIn(entry.season));
    const sides = Object.entries(seasonFile(entry.id).nations).map(([id, [, , five]]) => ({ id, sport: 'basketball',
      squad: five.map(([name, positions, rating]) => ({ name, pos: positions.split('/')[0], rating })) }));
    const rng = makeRng(11);
    let points = 0, count = 0;
    for (const attacker of sides) {
      for (const defender of sides) {
        if (attacker === defender) continue;
        const pairing = sport.prepareMatch(attacker, defender);
        for (let k = 0; k < 2; k++) { const result = sport.sampleResult(rng, pairing, 6); points += result.ga + result.gd; count += 2; }
      }
    }
    const mean = points / count;
    assert.ok(Math.abs(mean - league.points) < 2.5, `${entry.season}: ${mean.toFixed(1)} against the championships' ${league.points}`);
  }
  assert.equal(matchSport({ sport: 'basketball', layer: 'nations' }), basketball, 'the built-in season plays FIBA\'s rules as they are');
});

const cached = existsSync(new URL('../data-src/bball-2karchive', import.meta.url))
  && existsSync(new URL('../data-src/research-gaps/basketball/kaggle-sumitrodatta-v57', import.meta.url));
test('the seasons rebuild byte for byte', { skip: !cached && 'the NBA\'s sources (data-src/bball-2karchive/, data-src/research-gaps/) are not on this computer' }, () => {
  execFileSync(process.execPath, ['scripts/build-fiba-seasons.mjs', '--check'], { cwd: root, stdio: 'pipe' });
});

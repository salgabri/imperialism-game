// League of Legends' clubs (docs/design/league-of-legends.md, "Clubs"): each year's first-tier teams and who played for them,
// read off the series the ratings use; the strongest CLUB_COUNT a season's clubs, each player at one club, each club under its
// org and at its org's home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLUB_COUNT, FIRST_TIER, LCP_FROM, LEAGUE_GAMES, clubCircuit, clubRows, clubsOf, leagueName, leagueOf, orgOfName, teamsIn } from './lib/league-of-legends-clubs.mjs';
import { tupleOf } from './lib/league-of-legends.mjs';

const read = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));

// A side of five, one a role, each with his share of the side's games (1: he played them all).
const ROLE_ORDER = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];
const side = (team, keys, share = 1) => keys.map((key, i) => ({ key, name: key, team, role: ROLE_ORDER[i % 5], share }));
const series = (date, circuit, tournament, [a, b], [sideA, sideB], winners) => ({ id: `${date} ${a} ${b}`, date, circuit, tournament,
  teams: [a, b], games: winners.map(winner => ({ winner, sides: [sideA, sideB] })) });

// ---------- the teams of a year ----------

test('a year\'s teams count their games, wins, circuits and players, a second half\'s games twice for who played', () => {
  const blue = side('Blue', ['b1', 'b2', 'b3', 'b4', 'b5']);
  const red = side('Red', ['r1', 'r2', 'r3', 'r4', 'r5']);
  const late = side('Blue', ['b1', 'b2', 'b3', 'b4', 'b6']);
  const all = [
    series('2019-02-01', 'KR', 'LCK Spring 2019', ['Blue', 'Red'], [blue, red], [1, 2, 1]),
    series('2019-08-01', 'KR', 'LCK Summer 2019', ['Red', 'Blue'], [red, late], [2, 2]),
    series('2019-10-10', null, 'Worlds 2019', ['Blue', 'Red'], [late, red], [1]),
    series('2019-12-20', 'KR', 'KeSPA Cup 2019', ['Blue', 'Red'], [blue, red], [2]),
    series('2018-12-20', 'KR', 'LCK Summer 2018', ['Blue', 'Red'], [blue, red], [2]),
  ];
  const teams = teamsIn(all, { from: '2019-01-01', to: '2019-12-31', within: new Set(['LCK Spring 2019', 'LCK Summer 2019', 'Worlds 2019']) });
  const blueTeam = teams.get('Blue');
  assert.equal(blueTeam.games, 6, 'the year\'s own tournaments only: not December\'s cup of the next season, nor last year\'s');
  assert.equal(blueTeam.wins, 5);
  assert.deepEqual([...blueTeam.circuits], [['KR', 5], [null, 1]]);
  assert.equal(blueTeam.players.get('b5').games, 3);
  assert.equal(blueTeam.players.get('b6').games, 3);
  assert.equal(blueTeam.players.get('b6').weighted, 6, 'a second half\'s games count twice');
  assert.equal(blueTeam.players.get('b5').roles.get('SUP'), 3);
  assert.equal(leagueOf(blueTeam), null, `a team plays in a league with ${LEAGUE_GAMES} of its games there`);
});

test('a team\'s league is the first-tier circuit it played most, and a league goes by its name of the year', () => {
  const team = circuits => ({ circuits: new Map(circuits) });
  assert.equal(leagueOf(team([['KR', 30], [null, 12]])), 'KR');
  assert.equal(leagueOf(team([['KR-2', 40], ['KR', 12]])), 'KR', 'a call-up\'s games count where the team played them');
  assert.equal(leagueOf(team([['FR', 60], [null, 6]])), null, 'Europe\'s national leagues are not first-tier');
  assert.equal(leagueOf(team([['NLC', 60]])), null);
  for (const circuit of ['KR', 'CN', 'EUW', 'NA', 'PCS']) assert.ok(FIRST_TIER.includes(circuit));
  assert.equal(leagueName('EUW', 2018), 'EU LCS');
  assert.equal(leagueName('EUW', 2019), 'LEC');
  assert.equal(leagueName('NA', 2018), 'NA LCS');
  assert.equal(leagueName('NA', 2025), 'LTA North');
  assert.equal(leagueName('PCS', 2025), 'LCP');
  assert.equal(leagueName('TW', 2017), 'LMS');
});

test('from the LCP\'s first year the Pacific\'s first division is the LCP alone: the PCS, the VCS and the LJL feed it', () => {
  const one = (date, circuit, tournament) => ({ date, circuit, tournament });
  assert.equal(LCP_FROM, 2025);
  assert.equal(clubCircuit(one('2024-06-01', 'PCS', 'PCS 2024 Summer')), 'PCS');
  assert.equal(clubCircuit(one('2024-06-01', 'VN', 'VCS 2024 Summer')), 'VN');
  assert.equal(clubCircuit(one('2025-06-01', 'PCS', 'LCP 2025 Mid Season')), 'PCS');
  assert.equal(clubCircuit(one('2025-06-01', 'PCS', 'PCS 2025 Split 2')), 'PCS-2');
  assert.equal(clubCircuit(one('2025-06-01', 'VN', 'VCS 2025 Summer')), 'VN-2');
  assert.equal(clubCircuit(one('2025-06-01', 'JP', 'LJL 2025 Storm')), 'JP-2');
  assert.equal(clubCircuit(one('2025-06-01', 'KR', 'LCK 2025 Rounds 1-2')), 'KR');
  const teams = teamsIn([
    { ...one('2025-03-01', 'PCS', 'PCS 2025 Split 1'), id: 1, teams: ['West', 'East'], games: Array.from({ length: 12 }, () => ({ winner: 1, sides: [[], []] })) },
  ], { from: '2025-01-01', to: '2025-12-31' });
  assert.equal(leagueOf(teams.get('West')), null, 'a feeder\'s team is no club');
});

// ---------- the clubs of a season ----------

const player = (key, role, rating) => ({ key, name: key.toUpperCase(), role, rating, elo: 100 + 25 * rating, source: { id: key } });
const ROLES5 = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

test('a club gathers its org\'s teams, and a player plays for the club he played most for', () => {
  const players = new Map([
    ...ROLES5.map((role, i) => [`a${i}`, player(`a${i}`, role, 90)]),
    ...ROLES5.map((role, i) => [`b${i}`, player(`b${i}`, role, 80)]),
    ['mover', player('mover', 'MID', 95)],
  ]);
  const roster = (prefix, extra = []) => [...ROLES5.map((role, i) => [`${prefix}${i}`, 40, 60, role]), ...extra];
  const teams = [
    ['Alpha Old', 'KR', 20, 15, roster('a').map(([key, g, w, role]) => [key, g / 2, w / 2, role])],
    ['Alpha', 'KR', 20, 15, roster('a').map(([key, g, w, role]) => [key, g / 2, w / 2, role])],
    ['Beta', 'KR', 40, 20, roster('b', [['mover', 20, 40, 'MID']])],
    ['Gamma', 'KR', 40, 5, [['mover', 10, 10, 'MID']]],
  ];
  const orgs = { alpha: { names: { Alpha: { code: 'ALP' }, 'Alpha Old': { code: 'ALO' } } }, beta: { names: { Beta: { code: 'BET' } } } };
  const clubs = clubsOf(teams, players, orgs);
  assert.deepEqual(clubs.map(club => club.org), ['alpha', 'beta'], 'strongest first; Gamma keeps no five');
  assert.deepEqual(clubs[0].names.sort(), ['Alpha', 'Alpha Old']);
  assert.equal(clubs[0].games, 40);
  assert.ok(clubs[1].squad.some(p => p.key === 'mover'), 'the mover plays for Beta, where he played most');
  assert.equal(clubs[1].squad.length, 6);
  assert.equal(orgOfName(orgs, 'Alpha Old'), 'alpha');
  assert.equal(orgOfName(orgs, 'Gamma'), null);
});

test('a club fields a player in each role: a misread role goes back to its season\'s, and a club short of one fields none', () => {
  // KT's mid of 2017, read in the worked-out line-ups as a second top; his season's role is mid.
  const players = new Map([...ROLES5.map((role, i) => [`k${i}`, player(`k${i}`, role, 90)]), ...ROLES5.slice(0, 4).map((role, i) => [`n${i}`, player(`n${i}`, role, 85)])]);
  const kt = ['KT', 'KR', 40, 30, ROLES5.map((role, i) => [`k${i}`, 40, 60, role === 'MID' ? 'TOP' : role])];
  // A team whose support played for another all year.
  const nip = ['NIP', 'CN', 40, 20, [...ROLES5.slice(0, 4).map((role, i) => [`n${i}`, 40, 60, role]), ['n3', 10, 10, 'SUP']]];
  const clubs = clubsOf([kt, nip], players, { kt: { names: { KT: { code: 'KTR' } } }, nip: { names: { NIP: { code: 'NIP' } } } });
  assert.deepEqual(clubs.map(club => club.org), ['kt'], 'no support of its own: no team');
  assert.deepEqual(clubs[0].squad.map(p => [p.key, p.role]), ROLES5.map((role, i) => [`k${i}`, role]));
});

test('a season\'s clubs carry their org, name and code of the year and their home\'s country, or the build stops', () => {
  const players = new Map(ROLES5.map((role, i) => [`p${i}`, player(`p${i}`, role, 85)]));
  const teams = [['T1', 'KR', 40, 30, ROLES5.map((role, i) => [`p${i}`, 40, 60, role])]];
  const orgs = { t1: { names: { T1: { code: 'T1E' }, 'SK Telecom T1': { code: 'SKT' } } } };
  const homes = { orgs: { t1: { name: 'T1', country: '410', city: 'Seoul', home: [127.03, 37.5], source: 'a page' } } };
  const colourOf = org => `oklch(0.6 0.2 ${org.length})`;
  const clubs = clubsOf(teams, players, orgs);
  const [row] = clubRows(clubs, { orgs, homes, year: 2026, tupleOf, colourOf });
  assert.deepEqual({ ...row, squad: row.squad.length },
    { id: 'lol-t1', org: 't1', name: 'T1', code: 'T1E', league: 'LCK', country: '410', col: 'oklch(0.6 0.2 2)', str: 85, squad: 5 });
  assert.throws(() => clubRows(clubs, { orgs: { t1: { names: {} } }, homes, year: 2026, tupleOf, colourOf }), /no code for T1/);
  assert.throws(() => clubRows(clubs, { orgs, homes: { orgs: {} }, year: 2026, tupleOf, colourOf }), /no home/);
  assert.throws(() => clubRows(clubsOf(teams, players, {}), { orgs, homes, year: 2026, tupleOf, colourOf }), /has no org/);
  // A home of the game's own, by years: the season's, the built-in season the latest.
  const place = (country, city, home, years) => ({ country, city, home, source: 'a page', ...years });
  const moved = { orgs: { t1: { ...homes.orgs.t1, bySport: { 'league-of-legends': [
    place('446', 'Macau', [113.54, 22.2], { to: 2020 }), place('156', 'Shenzhen', [114.06, 22.54], { from: 2021 })] } } } };
  const countryIn = (year, builtIn = false) => clubRows(clubs, { orgs, homes: moved, year, tupleOf, colourOf, builtIn })[0].country;
  assert.deepEqual([countryIn(2019), countryIn(2023), countryIn(2026, true)], ['446', '156', '156']);
});

// ---------- the committed data ----------

const YEARS = Array.from({ length: 10 }, (_, i) => 2016 + i);

test('every committed teams file keeps first-tier teams only, each player once a team, most played first', () => {
  const files = [read('scripts/data/league-of-legends-teams.json'), ...YEARS.map(year => read(`scripts/data/league-of-legends-seasons/${year}.teams.json`))];
  for (const { teams } of files) {
    assert.ok(teams.length >= CLUB_COUNT);
    for (const [name, circuit, games, wins, roster] of teams) {
      assert.ok(FIRST_TIER.includes(circuit), `${name}: ${circuit}`);
      assert.ok(wins <= games && games >= LEAGUE_GAMES, name);
      assert.equal(new Set(roster.map(([key]) => key)).size, roster.length, name);
      assert.deepEqual(roster.map(([, , weighted]) => weighted), roster.map(([, , weighted]) => weighted).sort((a, b) => b - a), name);
    }
  }
});

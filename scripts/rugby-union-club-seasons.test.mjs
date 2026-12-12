// Rugby union's earlier club seasons, 2021/22 to 2024/25 (docs/design/rugby-union-history.md, "The clubs"): RugbyPass's
// games of those seasons as the snapshot keeps them, the Premiership's, the Top 14's and the URC's clubs of each season
// under their names and at their grounds of the day, rated as the built-in season's are, each season's clubs on a map of
// their own and at their leagues' scoring, and a campaign on one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_RUGBY_UNION_SEASONS } from '../src/data/rugbyUnionSeasons.js';
import { UNION_CLUB_SCORING } from '../src/data/unionClubScoring.js';
import { UNION_SCORING } from '../src/data/unionScoring.js';
import { EUROPE_MAPS } from '../src/data/europeMaps.js';
import { theatreMapsOf } from '../src/data/domesticScope.js';
import { buildClub, selectLineup } from '../src/data/teams.js';
import { decodeDomestic } from '../src/engine/domestic.js';
import { BUILT_IN_SETS, decodeFootballSet, seasonSport, setHasClubs } from '../src/engine/footballSets.js';
import { isEstimated } from '../src/data/estimates.js';
import { matchSport } from '../src/sports/index.js';
import { RULES_TODAY, rugbyUnion, rugbyUnionStrength, rulesOf } from '../src/sports/rugbyUnion.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { LEAGUES, leagueClubsOf } from './lib/rugby-union.mjs';
import { clubSeasonId, clubSpecsOf, groundsOf, windowOf, yearOfKey } from './lib/rugby-union-club-seasons.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const SNAPSHOT = JSON.parse(read('scripts/data/rugby-union-2021-25.json'));
const SPECS = JSON.parse(read('scripts/data/rugby-union-clubs.json'));
const docOf = id => JSON.parse(read(`public/rugby-union/${id}.json`));
const sportOf = id => seasonSport(decodeFootballSet(docOf(id), id));
const AUDITS = new Map(JSON.parse(read('docs/design/rugby-union-seasons-audit.json')).map(row => [row.id, row]));
// The seasons with clubs, newest first: 2024/25 to 2021/22.
const CLUB_YEARS = [2025, 2024, 2023, 2022];
const clubSettings = id => ({ sport: 'rugby-union', layer: 'clubs', dataSet: id, dataYear: Number(id.slice(3)) });
const names = id => docOf(id).clubs.map(club => club.name);
const leagueOf = (id, league) => docOf(id).clubs.filter(club => club.league === league).map(club => club.name).sort();
const seasonIndex = year => SNAPSHOT.seasons.findIndex(key => yearOfKey(key) === year);

// ---------- the snapshot ----------

test('the snapshot holds 2021/22 to 2024/25, the first season RugbyPass holds team sheets for to the one before the built-in', () => {
  assert.deepEqual(SNAPSHOT.seasons, ['2024/25', '2023/24', '2022/23', '2021/22']);
  assert.deepEqual(SNAPSHOT.seasons.map(yearOfKey), CLUB_YEARS);
  assert.equal(SNAPSHOT.source.provider, 'RugbyPass');
  for (let s = 0; s < SNAPSHOT.seasons.length; s++) {
    const games = SNAPSHOT.games.filter(row => row[1] === s && LEAGUES.includes(row[2]));
    // Every game of the three leagues has its sheets: none is without them.
    assert.ok(games.length > 400, `${SNAPSHOT.seasons[s]}: ${games.length} league games`);
    assert.ok(games.every(row => !(SNAPSHOT.sheetless ?? []).includes(row[0])), `${SNAPSHOT.seasons[s]}: a league game without its sheets`);
  }
});

test('a season\'s clubs are those of its three leagues that played half a season: Wasps and Worcester, gone in the autumn of 2022, are 2021/22\'s', () => {
  const clubsOf = year => [...leagueClubsOf(SNAPSHOT.games.filter(row => row[1] === seasonIndex(year)), LEAGUES)].map(id => SNAPSHOT.teams[id][0]);
  assert.ok(clubsOf(2022).includes('Wasps') && clubsOf(2022).includes('Worcester'));
  assert.ok(!clubsOf(2023).includes('Wasps') && !clubsOf(2023).includes('Worcester'), 'their few games of 2022/23 make no season');
  assert.ok(clubsOf(2023).includes('London Irish') && !clubsOf(2024).includes('London Irish'));
  assert.deepEqual(CLUB_YEARS.map(year => clubsOf(year).length), [40, 40, 41, 43]);
});

test('a club is named as it was in its day, Newcastle the Falcons to 2024/25, and its spec holds the clubs gone since', () => {
  assert.equal(clubSpecsOf(SPECS, 2025)['2038'].name, 'Newcastle Falcons');
  assert.equal(clubSpecsOf(SPECS, 2026)['2038'].name, 'Newcastle Red Bulls');
  assert.equal(clubSpecsOf(SPECS, 2022)['2038'].id, 'ru-newcastle-red-bulls', 'one club, under its id of today');
  for (const [rpid, spec] of Object.entries(SPECS.earlier.clubs)) {
    assert.ok(!Object.hasOwn(SPECS.clubs, rpid), `${spec.name} is not 2025/26's`);
    assert.ok(['Premiership', 'Top 14'].includes(spec.league) && spec.at.length === 2 && spec.ground && spec.home);
  }
  const codes = Object.values({ ...SPECS.clubs, ...SPECS.earlier.clubs }).map(spec => spec.code);
  assert.equal(new Set(codes).size, codes.length, 'every code its own');
});

test('a club plays at its ground of the day: the Ospreys at the Swansea.com Stadium, Leinster at the RDS to 2023/24', () => {
  const grounds = year => groundsOf(SNAPSHOT, SPECS, seasonIndex(year));
  assert.deepEqual(['ground', 'home'].map(key => grounds(2024)['5057'][key]), ['Swansea.com Stadium', 'Swansea']);
  assert.deepEqual([2022, 2023, 2024].map(year => grounds(year)['5356'].ground), ['RDS Arena', 'RDS Arena', 'RDS Arena']);
  assert.equal(grounds(2025)['5356'].ground, 'Aviva Stadium', 'the Aviva in 2024/25, as in 2025/26');
  // A sponsor's name for a ground is the same place: Sale at the CorpAcq Stadium is the Salford Community Stadium.
  assert.equal(grounds(2025)['3964'].ground, 'Salford Community Stadium');
  assert.equal(grounds(2022)['2186'].ground, 'Coventry Building Society Arena');
  // The URC's South African sides play on no map.
  assert.ok(!Object.hasOwn(grounds(2025), '5586'), 'the Bulls');
});

test('a season\'s window is the season and the two before that the snapshot holds, its players those of its clubs', () => {
  assert.deepEqual([0, 1, 2, 3].map(s => windowOf(SNAPSHOT, s).seasons), [['2024/25', '2023/24', '2022/23'], ['2023/24', '2022/23', '2021/22'],
    ['2022/23', '2021/22'], ['2021/22']]);
  const window = windowOf(SNAPSHOT, 2);
  assert.ok(window.games.every(row => row[1] === 0 || row[1] === 1));
  assert.ok(window.players.every(([, , rows]) => rows.length === 2 && rows[0]));
});

// ---------- the season files ----------

test('the seasons from 2021/22 carry their clubs on a map of their own; those before, nations only', () => {
  for (const { id, year, label } of BUILT_IN_RUGBY_UNION_SEASONS) {
    const doc = docOf(id);
    const clubs = CLUB_YEARS.includes(year);
    assert.equal(setHasClubs(id), clubs, id);
    assert.equal(doc.clubs.length > 0, clubs, id);
    assert.equal(doc.clubSource !== undefined, clubs, id);
    if (!clubs) continue;
    assert.equal(label, 'Computed from World Rugby Test records and RugbyPass team sheets');
    assert.deepEqual([doc.clubSource.provider, doc.clubSource.method, doc.clubSource.computed], ['RugbyPass', 'computed', true]);
    const maps = theatreMapsOf('rugby-union', id);
    assert.deepEqual(maps.map(map => [map.id, map.seasons, map.clubs]), [[`rugbyeurope${year}`, [id], doc.clubs.length]], id);
    const map = decodeDomestic(JSON.parse(read(`public/domestic/rugbyeurope${year}.json`)), `rugbyeurope${year}`);
    assert.deepEqual(map.clubs.map(club => club.id).sort(), doc.clubs.map(club => club.id).sort(), `${id}: the map holds the season's clubs`);
  }
  assert.deepEqual(theatreMapsOf('rugby-union', 'ru-2021'), [], 'no map of 2020/21');
});

test('each season fields the clubs of its day: promoted, relegated and folded, the URC\'s twelve European sides throughout', () => {
  assert.deepEqual(CLUB_YEARS.map(year => names(clubSeasonId(year)).length), [36, 36, 37, 39]);
  assert.deepEqual(CLUB_YEARS.map(year => leagueOf(clubSeasonId(year), 'Premiership').length), [10, 10, 11, 13]);
  assert.deepEqual(CLUB_YEARS.map(year => leagueOf(clubSeasonId(year), 'Top 14').length), [14, 14, 14, 14]);
  assert.deepEqual(CLUB_YEARS.map(year => leagueOf(clubSeasonId(year), 'URC').length), [12, 12, 12, 12]);
  const has = (id, name) => names(id).includes(name);
  // The Premiership: Wasps and Worcester in 2021/22 only, London Irish to 2022/23.
  assert.ok(has('ru-2022', 'Wasps') && has('ru-2022', 'Worcester Warriors') && !has('ru-2023', 'Wasps'));
  assert.ok(has('ru-2023', 'London Irish') && !has('ru-2024', 'London Irish'));
  // The Top 14: Biarritz in 2021/22, Bayonne from 2022/23, Brive to 2022/23, Oyonnax in 2023/24, Vannes in 2024/25; Montauban in none.
  assert.ok(has('ru-2022', 'Biarritz Olympique') && !has('ru-2023', 'Biarritz Olympique'));
  assert.ok(!has('ru-2022', 'Aviron Bayonnais') && has('ru-2023', 'Aviron Bayonnais'));
  assert.ok(has('ru-2023', 'CA Brive') && !has('ru-2024', 'CA Brive'));
  assert.ok(has('ru-2024', 'Oyonnax Rugby') && !has('ru-2025', 'Oyonnax Rugby') && has('ru-2025', 'RC Vannes'));
  assert.ok(CLUB_YEARS.every(year => !has(clubSeasonId(year), 'US Montauban')));
  // Newcastle under its name of the day; the South African sides on no map, in no file.
  assert.ok(CLUB_YEARS.every(year => has(clubSeasonId(year), 'Newcastle Falcons') && !has(clubSeasonId(year), 'Newcastle Red Bulls')));
  assert.ok(CLUB_YEARS.every(year => docOf(clubSeasonId(year)).clubs.every(club => club.country !== '710')));
});

test('every club fields a whole matchday 23 of its own and depth behind it; every rating is an estimate, its kicker known', () => {
  for (const year of CLUB_YEARS) {
    const id = clubSeasonId(year);
    const sport = sportOf(id);
    assert.equal(sport.clubs.length, docOf(id).clubs.length);
    for (const club of sport.clubs) {
      assert.ok(club.squad.length >= 23 && club.squad.length <= 30, `${id} ${club.name}: ${club.squad.length}`);
      assert.ok(club.squad.some(player => player[3].goals > 0), `${id} ${club.name}: someone kicked its goals`);
      const team = buildClub(club, sport);
      assert.ok(team.squad.every(isEstimated), `${id} ${club.name}: every rating marked an estimate`);
      const lineup = selectLineup(team);
      assert.ok(lineup.slots.every(slot => slot.player), `${id} ${club.name}: a full matchday 23`);
    }
  }
});

// Each season's champions: the Premiership's, the Top 14's, the URC's (2021/22's, the Stormers, play on no map) and the
// Champions Cup's.
const CHAMPIONS = {
  'ru-2022': ['Leicester Tigers', 'Montpellier Hérault Rugby', 'Stade Rochelais'],
  'ru-2023': ['Saracens', 'Stade Toulousain', 'Munster', 'Stade Rochelais'],
  'ru-2024': ['Northampton Saints', 'Stade Toulousain', 'Glasgow Warriors'],
  'ru-2025': ['Bath', 'Stade Toulousain', 'Leinster', 'Union Bordeaux Bègles'],
};

test('the clubs stand in their day\'s order: every champion in its league\'s top half, Leinster first or second, the best well above the weakest', () => {
  for (const year of CLUB_YEARS) {
    const id = clubSeasonId(year);
    const sport = sportOf(id);
    const rules = matchSport(clubSettings(id)).rules;
    const ranked = sport.clubs.map(club => ({ ...club, strength: rugbyUnionStrength(selectLineup(buildClub(club, sport)), rules) }))
      .sort((a, b) => b.strength - a.strength);
    for (const name of CHAMPIONS[id]) {
      const club = ranked.find(c => c.name === name);
      const league = ranked.filter(c => c.league === club.league);
      assert.ok(league.indexOf(club) < league.length / 2, `${id}: ${name} ${league.indexOf(club) + 1} of ${league.length} in the ${club.league}`);
    }
    assert.ok(ranked.findIndex(c => c.name === 'Leinster') < 2, `${id}: ${ranked.slice(0, 2).map(c => c.name).join(', ')}`);
    assert.ok(ranked.at(-1).strength < ranked[0].strength - 6, `${id}: ${ranked[0].name} ${ranked[0].strength} v ${ranked.at(-1).name} ${ranked.at(-1).strength}`);
  }
});

// ---------- rules and scoring ----------

test('a season\'s clubs play at their three leagues\' scoring, its nations at their Tests\'; a season before 2021/22 has none of the clubs\'', () => {
  for (const year of CLUB_YEARS) {
    const id = clubSeasonId(year);
    const clubs = matchSport(clubSettings(id));
    const nations = matchSport({ ...clubSettings(id), layer: 'nations' });
    assert.notEqual(clubs, nations);
    assert.equal(clubs, matchSport(clubSettings(id)), 'one rules object a season and side');
    assert.deepEqual(clubs.rules, { ...RULES_TODAY, ...rulesOf(year), season: id, ...UNION_CLUB_SCORING[id].scoring });
    assert.deepEqual(nations.rules, { ...RULES_TODAY, ...rulesOf(year), season: id, ...UNION_SCORING[id].scoring });
    const { real, model } = AUDITS.get(id).clubs.scoring;
    assert.ok(Math.abs(model.points / real.points - 1) < 0.04, `${id}: points ${model.points} v ${real.points}`);
    assert.ok(Math.abs(model.tries - real.tries) < 0.08, `${id}: tries ${model.tries} v ${real.tries}`);
    assert.ok(Math.abs(model.penalties - real.penalties) < 0.1, `${id}: penalty goals ${model.penalties} v ${real.penalties}`);
  }
  assert.deepEqual(Object.keys(UNION_CLUB_SCORING).sort(), CLUB_YEARS.map(clubSeasonId).sort());
  assert.equal(matchSport(clubSettings('ru-1990')), matchSport({ ...clubSettings('ru-1990'), layer: 'nations' }));
  assert.equal(matchSport({ sport: 'rugby-union', layer: 'clubs' }), rugbyUnion, 'the built-in season plays today\'s');
});

test('setup lists 2025/26 back to 2021/22 with Clubs chosen, and every season with Nations', () => {
  const model = buildSetupModel({ sport: 'rugby-union', layer: 'clubs', clubScope: 'domestic:rugbyeurope' }, { season: { sets: BUILT_IN_SETS } });
  assert.deepEqual(model.season.options.map(option => option.name), ['2025/26', '2024/25', '2023/24', '2022/23', '2021/22']);
  assert.match(model.season.note, /2024\/25 back to 2021\/22/);
  const nations = buildSetupModel({ sport: 'rugby-union', layer: 'nations', scope: 'six-nations' }, { season: { sets: BUILT_IN_SETS } });
  assert.equal(nations.season.options.length, BUILT_IN_RUGBY_UNION_SEASONS.length + 1);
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
    const [, folder, id] = String(url).match(/^\/(domestic|rugby-union)\/([0-9A-Za-z-]+)\.json$/) || [];
    let text = null;
    try { text = folder && read(`public/${folder}/${id}.json`); } catch { text = null; }
    return text ? { ok: true, status: 200, json: async () => JSON.parse(text) }
      : { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['826', '250', '372'],
    settings: { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', role: 'spectator', seed: '11' } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn(f); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}
const modelOf = app => buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), domestic: app.domesticStatus(), season: app.seasonStatus() });

test('a 2021/22 clubs campaign plays on that season\'s map with its own clubs, Wasps and Worcester among them, at its leagues\' scoring', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('sport', 'rugby-union');
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'ru-2022');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet, app.state.setup.clubScope], ['clubs', 'ru-2022', 'domestic:rugbyeurope2022']);
    time.advance(200);
    await Promise.all([app.loadCountry('rugbyeurope2022'), app.loadSet('ru-2022')]);
    await settle();
    const model = modelOf(app);
    // Union's European clubs of 2021/22, then the NRL of rugby league's built-in season, as Rugby's card lists them.
    assert.deepEqual(model.scopes.map(row => [row.id, row.label, row.count]), [['domestic:rugbyeurope2022', 'European clubs', 39], ['domestic:nrl', 'NRL', 17]]);
    assert.equal(model.canLaunch, true);
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual(Object.keys(st.teams).sort(), docOf('ru-2022').clubs.map(club => club.id).sort());
    assert.deepEqual(['ru-wasps', 'ru-worcester-warriors', 'ru-newcastle-red-bulls'].map(id => st.teams[id].name), ['Wasps', 'Worcester Warriors', 'Newcastle Falcons']);
    assert.equal(app.sport().rules.season, 'ru-2022');
    assert.deepEqual(app.sport().rules, matchSport(clubSettings('ru-2022')).rules, 'its clubs\' scoring, not its Tests\'');
  });
});

test('the build reproduces a club season byte for byte, and its audit', () => {
  assert.match(execFileSync(process.execPath, ['scripts/build-rugby-union-seasons.mjs', '--check', '--only=2024'], { cwd: root, encoding: 'utf8' }),
    /Verified 1 season/);
});

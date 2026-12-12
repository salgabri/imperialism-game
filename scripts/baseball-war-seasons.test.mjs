// The baseball seasons no game rated, 1901 to 2017, computed from the players' WAR (docs/design/baseball.md, "Seasons
// before 2018: computed from WAR" and "Seasons before 1960"): their snapshots and calibration, the ratings rank for rank
// on MLB The Show's scale, the clubs and nations of each season (clubs only where fewer than three nations field a side,
// most seasons before 1959), the franchise eras and their maps (a ballpark renamed in place, or rebuilt where it stood,
// keeps its map; a tenant of another club's ballpark, from the Yankees of 1913-22 to those of 1974-75, grows from its
// own), each club's move toward its real record, the loader and the App, which plays a 1961 season with its clubs on the
// map of 1961.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SAVE_KEY } from '../src/config.js';
import { BUILT_IN_BASEBALL_SEASONS } from '../src/data/baseballSeasons.js';
import { CLUB_MAPS } from '../src/data/clubMaps.js';
import { nationTheatres } from '../src/data/scopes.js';
import { buildClub, hashStr, makeRng, selectLineup } from '../src/data/teams.js';
import { decodeDomestic } from '../src/engine/domestic.js';
import {
  BUILT_IN_SETS, decodeFootballSet, fieldedNations, seasonLabelOf, seasonMapOf, seasonSport, setHasClubs, setHasNations, setIsMapped, setKindOf,
  setSportOf,
} from '../src/engine/footballSets.js';
import { parseCampaign } from '../src/engine/storage.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { readChallenge } from '../src/screens/setup/challenge.js';
import { kmToPolys, pointInPolys } from './lib/domestic-partition.mjs';
import { baseball, baseballOfSeason, seasonPremium } from '../src/sports/baseball.js';
import { jointShareOf, nationOfBirthCountry, rateByRank, resultsMove, teamsOfWar, warScoreOf, warSeasonIdOf } from './lib/mlb-war.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('scripts/data/mlb-war-seasons.json'));
// The American League's interleague records, read from the page the manifest pins (node scripts/sync-mlb-interleague.mjs).
const INTERLEAGUE = JSON.parse(read('scripts/data/mlb-interleague.json'));
const REFERENCE = JSON.parse(read('scripts/data/mlb-war-reference.json'));
const FRANCHISES = JSON.parse(read('scripts/data/mlb-teams.json')).teams;
const AUDIT = JSON.parse(read('docs/design/baseball-war-seasons-audit.json'));
const YEARS = Array.from({ length: 117 }, (_, i) => 1901 + i);
const snapshotOf = year => JSON.parse(read(`scripts/data/mlb-war-seasons/${year}.json`));
const seasonFile = year => JSON.parse(read(`public/baseball/${warSeasonIdOf(year)}.json`));
const mapFile = id => JSON.parse(read(`public/domestic/${id}.json`));
const WAR_SEASONS = BUILT_IN_BASEBALL_SEASONS.filter(set => /^mlb-war-/.test(set.id));
const sectionAt = (map, point) => map.geo.countries.find(section => pointInPolys(point, section.polys))?.id ?? null;
const home = (map, id) => map.clubs.find(club => club.id === id).homeSection;
const clubOf = (year, code) => seasonFile(year).clubs.find(club => club.code === code);
const rows = year => snapshotOf(year).players.map(([id, name, alias, club, role, positions, score, war, use, li, born]) => ({ id, name, alias, club, role, positions, score, war, use, li, born }));
const pearson = (xs, ys) => {
  const mean = list => list.reduce((s, v) => s + v, 0) / list.length;
  const mx = mean(xs), my = mean(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
};
/**
 * Each club's results strength in season `year`, by `teamsOfWar` order: its win share less a half within its league before
 * 1997, and from 1997 both leagues on one scale through the season's interleague games (jointShareOf).
 */
const resultsOf = year => {
  const { teams } = snapshotOf(year);
  const clubs = teamsOfWar(FRANCHISES, MANIFEST, year).map(t => ({ id: t.id, league: teams[t.war].league, w: teams[t.war].w, l: teams[t.war].l }));
  const shares = Object.fromEntries(clubs.map(c => [c.id, c.w / (c.w + c.l) - 0.5]));
  const record = INTERLEAGUE.seasons[year];
  const joint = record ? jointShareOf(clubs, shares, { league: INTERLEAGUE.league, w: record[0], l: record[1] }).strengths : shares;
  return clubs.map(c => joint[c.id]);
};

// ---------- building ----------

const cached = [MANIFEST.sources.war.cache, MANIFEST.sources.databank.cache].every(dir => existsSync(new URL(`../${dir}`, import.meta.url)));
test('the snapshots and the reference rebuild byte for byte from the pinned WAR and Baseball Databank files', { skip: !cached && 'the WAR and Databank caches (data-src/mlb-war/) are not on this computer' }, () => {
  assert.match(execFileSync(process.execPath, ['scripts/import-mlb-war.mjs', '--check'], { cwd: root, encoding: 'utf8' }),
    /Verified the 117 snapshots and the reference byte for byte/);
});

test('every snapshot holds its season\'s players, each score its inputs\' by the manifest\'s rule', () => {
  for (const year of YEARS) {
    const snapshot = snapshotOf(year);
    assert.equal(snapshot.season, year);
    assert.equal(Object.keys(snapshot.teams).length, snapshot.clubs);
    for (const row of rows(year)) {
      assert.equal(warScoreOf(row, MANIFEST.method), row.score, `${year} ${row.name}`);
      assert.ok(['H', 'SP', 'RP'].includes(row.role));
      assert.ok(snapshot.teams[row.club], `${year} ${row.name} plays for a club of the season`);
    }
  }
  // 16 clubs from 1901 to 1960 (the American and National Leagues', no other), 18 in 1961, 20 from 1962, 24 from 1969, 26
  // from 1977, 28 from 1993 and 30 from 1998.
  assert.deepEqual([1901, 1930, 1960, 1961, 1962, 1969, 1977, 1993, 1998, 2017].map(year => snapshotOf(year).clubs), [16, 16, 16, 18, 20, 24, 26, 28, 30, 30]);
  assert.deepEqual([...new Set(YEARS.flatMap(year => Object.values(snapshotOf(year).teams).map(team => team.league)))].sort(), ['AL', 'NL']);
  const ruth = rows(1927).find(row => row.id === 'ruthba01');
  assert.deepEqual([ruth.name, ruth.club, ruth.role, ruth.born], ['Babe Ruth', 'NYY', 'H', 'USA']);
  const mantle = rows(1961).find(row => row.id === 'mantlmi01');
  assert.deepEqual([mantle.name, mantle.club, mantle.role, mantle.positions, mantle.born], ['Mickey Mantle', 'NYY', 'H', 'CF', 'USA']);
});

test('the reference is MLB The Show 18 to 24\'s 9,674 matched cards, and leaving a season out costs about 4.4 points a player', () => {
  assert.deepEqual(REFERENCE.years, [2018, 2019, 2020, 2021, 2022, 2023, 2024]);
  assert.equal(REFERENCE.teamSeasons, 210);
  assert.deepEqual(Object.values(REFERENCE.cards), [1333, 1332, 1224, 1447, 1465, 1440, 1433]);
  assert.deepEqual(['H', 'SP', 'RP'].map(role => REFERENCE.reference[role].length), [4375, 1798, 3501]);
  for (const role of ['H', 'SP', 'RP']) {
    const ref = REFERENCE.reference[role];
    assert.ok(ref.every((v, i) => Number.isInteger(v) && (!i || v <= ref[i - 1])), `${role} runs strongest first`);
  }
  const { players, roles, clubs, seasons } = REFERENCE.leaveOneOut;
  assert.ok(players.mae <= 4.5, `players MAE ${players.mae}`);
  assert.ok(clubs.pearson >= 0.88, `clubs r ${clubs.pearson}`);
  assert.ok(roles.H.spearman >= 0.84 && roles.SP.spearman >= 0.8 && roles.RP.spearman >= 0.7);
  // The real records are the Baseball Databank's, whose seasons end with 2022.
  assert.deepEqual(seasons.map(season => [season.year, season.winShare === null]),
    [[2018, false], [2019, false], [2020, false], [2021, false], [2022, false], [2023, true], [2024, true]]);
});

test('ratings keep each role\'s order: nobody passes anybody, and equal scores rate alike', () => {
  for (const year of [1905, 1927, 1960, 1975, 1994, 2017]) {
    const list = rows(year);
    const ratings = rateByRank(list, REFERENCE.reference, snapshotOf(year).clubs, REFERENCE.teamSeasons);
    for (const role of ['H', 'SP', 'RP']) {
      const sorted = list.filter(row => row.role === role).sort((a, b) => b.score - a.score);
      sorted.forEach((row, i) => {
        if (!i) return;
        assert.ok(ratings.get(row.id) <= ratings.get(sorted[i - 1].id), `${year} ${role} ${row.name}`);
        if (row.score === sorted[i - 1].score) assert.equal(ratings.get(row.id), ratings.get(sorted[i - 1].id));
      });
    }
    // Each season's best hitter takes the reference's value at its depth: 98 at the top of a 30-club season.
    assert.ok(Math.max(...list.map(row => ratings.get(row.id))) <= 98);
  }
});

// ---------- the seasons ----------

test('the computed seasons are listed after MLB The Show\'s, newest first, from 2017 back to 1901, each on its era\'s map', () => {
  assert.deepEqual(WAR_SEASONS.map(set => set.year), [...YEARS].reverse());
  assert.deepEqual(BUILT_IN_BASEBALL_SEASONS.slice(0, 8).map(set => set.id.startsWith('mlb-the-show-')), Array(8).fill(true));
  for (const listed of WAR_SEASONS) {
    assert.deepEqual([listed.season, listed.label], [String(listed.year), `Computed from WAR, end of ${listed.year}`]);
    assert.equal(listed.map, MANIFEST.maps.find(map => map.seasons.includes(listed.year)).id);
    assert.deepEqual(BUILT_IN_SETS.find(set => set.id === listed.id), listed);
    assert.equal(seasonMapOf(listed.id), listed.map);
  }
  assert.equal(setKindOf('mlb-war-1961'), 'show');
  assert.deepEqual([setSportOf('mlb-war-1961'), setHasNations('mlb-war-1961'), setHasClubs('mlb-war-1961'), setIsMapped('mlb-war-1961'), seasonLabelOf('mlb-war-1961', 1961)],
    ['baseball', true, true, true, '1961']);
  // Before 1959 the United States and at most one other nation field a real side, but in 1944 and 1945 (with Cuba and
  // Canada): those seasons have clubs only, as the loader's id test says (the season build checks the two agree).
  assert.deepEqual(YEARS.filter(year => year < 1960 && setHasNations(warSeasonIdOf(year))), [1944, 1945, 1959]);
  assert.deepEqual([setHasNations('mlb-war-1927'), setHasClubs('mlb-war-1927'), setIsMapped('mlb-war-1927')], [false, true, true]);
});

test('every computed season loads, says it is computed and fits its era\'s map: its clubs, each fielding its lineup naturally', () => {
  const outOfPosition = [];
  for (const listed of WAR_SEASONS) {
    const doc = seasonFile(listed.year);
    const set = decodeFootballSet(doc, listed.id);
    assert.deepEqual([set.meta.year, set.meta.season, set.meta.map, set.meta.version], [listed.year, listed.season, listed.map, listed.version]);
    assert.equal(doc.source.computed, true);
    assert.equal(doc.source.rawScale, 'WAR');
    assert.match(doc.source.conversion, /rank for rank/i);
    assert.equal(doc.source.url, MANIFEST.sources.war.url);
    const map = decodeDomestic(mapFile(listed.map), listed.map);
    assert.deepEqual(map.clubs.map(club => club.id).sort(), doc.clubs.map(club => club.id).sort(), `${listed.id}'s clubs are its map's`);
    const teams = teamsOfWar(FRANCHISES, MANIFEST, listed.year);
    for (const club of doc.clubs) {
      const team = teams.find(t => t.id === club.id);
      assert.deepEqual([club.name, club.code, club.league], [team.name, team.code, 'MLB']);
      const squad = club.squad.map(([name, positions, rating]) => {
        const [pos, ...others] = positions.split('/');
        return { name, pos, positions: [pos, ...others], rating };
      });
      const lineup = selectLineup({ sport: 'baseball', squad });
      assert.ok(lineup.slots.every(slot => slot.player), `${listed.year} ${club.name} fields every position`);
      if (lineup.slots.some(slot => slot.outOfPosition)) outOfPosition.push(`${listed.year} ${club.name}`);
      assert.equal(lineup.rating, club.str);
      // An active roster of 26; a club that used fewer than thirteen pitchers, or hitters, all season keeps every one of
      // them beside thirteen of the other (or all it used).
      const pitchers = squad.filter(p => p.pos === 'SP' || p.pos === 'RP').length;
      const usedOf = test => rows(listed.year).filter(row => row.club === team.war && test(row.role)).length;
      const [hitters, used] = [usedOf(role => role === 'H'), usedOf(role => role !== 'H')];
      if (squad.length !== 26) assert.deepEqual([squad.length - pitchers, pitchers], [Math.min(13, hitters), Math.min(13, used)], `${listed.year} ${club.name}`);
      else assert.ok(hitters >= 13 && used >= 13, `${listed.year} ${club.name}`);
      assert.ok(squad.every(p => Number.isInteger(p.rating) && p.rating >= 1 && p.rating <= 99));
    }
    assert.deepEqual(doc.territory, { merged: { SCO: '826', WAL: '826', NIR: '826' }, inactive: [] });
  }
  // Each club fields its lineup naturally, but the 1902 White Sox, whose nine hitters of the season were three catchers
  // and six others: one plays out of position, as the club's catchers and pitchers did.
  assert.deepEqual(outOfPosition, ['1902 Chicago White Sox']);
  // Clubs short of hitters are those of 1901 to 1905 (eleven or twelve, the pitchers batting); a staff of fewer than
  // thirteen pitchers all season lasts until 1994.
  const shortOf = test => WAR_SEASONS.flatMap(listed => seasonFile(listed.year).clubs
    .filter(club => club.squad.filter(([, positions]) => test(/^(?:SP|RP)\b/.test(positions))).length < 13).map(() => listed.year));
  const [hitters, staffs] = [shortOf(pitcher => !pitcher), shortOf(pitcher => pitcher)];
  assert.deepEqual([hitters.length, Math.min(...hitters), Math.max(...hitters)], [16, 1901, 1905]);
  assert.deepEqual([Math.min(...staffs), Math.max(...staffs)], [1901, 1994]);
});

test('the computed seasons look like their years: Wagner and Cobb, the 1927 Yankees, Mantle and Mays in 1961, the Big Red Machine', () => {
  const rating = (year, name) => seasonFile(year).clubs.flatMap(club => club.squad).find(([player]) => player === name)?.[2];
  assert.ok(rating(1908, 'Honus Wagner') >= 97 && rating(1911, 'Ty Cobb') >= 97 && rating(1927, 'Babe Ruth') >= 97);
  assert.ok(rating(1913, 'Walter Johnson') >= 90 && rating(1941, 'Ted Williams') >= 93 && rating(1941, 'Joe DiMaggio') >= 93);
  assert.deepEqual([1906, 1927, 1954, 1959].map(year => seasonFile(year).clubs[0].name), ['Chicago Cubs', 'New York Yankees', 'Cleveland Indians', 'Chicago White Sox']);
  assert.ok(rating(1961, 'Mickey Mantle') >= 93 && rating(1961, 'Willie Mays') >= 93);
  assert.equal(seasonFile(1961).clubs[0].name, 'New York Yankees');
  assert.equal(seasonFile(1969).clubs[0].name, 'Baltimore Orioles');
  assert.equal(seasonFile(1975).clubs[0].name, 'Cincinnati Reds');
  assert.equal(seasonFile(1998).clubs[0].name, 'New York Yankees');
  // Club strength follows the real records: r 0.96 on average over the 117 seasons once each club has moved toward its
  // record (0.97 before 1960), 0.89 at the least but in 1958, the closest season of the 117 (the records' reliability
  // 0.37), whose lineups follow them at 0.76 though the strength the match model plays follows them at 0.999; from 1997
  // the records with both leagues on one scale (jointShareOf), which the raw records of 2006 and 2008, the years the
  // American League won most of its interleague games, follow at 0.80 and 0.81.
  const rs = YEARS.map(year => {
    const clubs = teamsOfWar(FRANCHISES, MANIFEST, year);
    const doc = seasonFile(year);
    return pearson(clubs.map(t => doc.clubs.find(c => c.id === t.id).str), resultsOf(year));
  });
  assert.ok(rs.reduce((s, r) => s + r, 0) / rs.length >= 0.95, `r ${rs}`);
  assert.deepEqual(YEARS.filter((year, i) => rs[i] < 0.88), [1958]);
  assert.ok(Math.min(...rs) >= 0.75, `r ${rs}`);
  assert.deepEqual(AUDIT.seasons.map(season => season.id), [...YEARS].reverse().map(warSeasonIdOf));
});

// ---------- each club's move toward its record ----------

test('each club moves toward its record: every player by one whole number, the lineup\'s best few by one more, nobody passing a teammate', () => {
  for (const year of [1961, 1984, 1991, 2004, 2017]) {
    const list = rows(year);
    const unmoved = rateByRank(list, REFERENCE.reference, snapshotOf(year).clubs, REFERENCE.teamSeasons);
    const audit = AUDIT.seasons.find(season => season.id === warSeasonIdOf(year));
    const doc = seasonFile(year);
    const teams = teamsOfWar(FRANCHISES, MANIFEST, year);
    for (const club of doc.clubs) {
      const war = teams.find(team => team.id === club.id).war;
      // The squad's players by the name the season gives them (a namesake's alias where it has one).
      const own = list.filter(row => row.club === war);
      const squad = club.squad.map(([name, , rating]) => {
        const row = own.find(r => r.alias === name) ?? own.find(r => r.name === name);
        return { name, before: unmoved.get(row.id), after: rating };
      });
      const deltas = squad.filter(p => p.after > 1 && p.after < 99).map(p => p.after - p.before);
      const shift = Math.min(...deltas);
      assert.ok(deltas.every(d => d === shift || d === shift + 1), `${year} ${club.name}: moves ${[...new Set(deltas)]}`);
      const line = audit.moves.find(move => move.startsWith(`${club.name} `));
      assert.match(line, new RegExp(`; ${shift > 0 ? `\\+${shift}` : shift < 0 ? `−${-shift}` : '±0'} each`), line);
      for (const a of squad) for (const b of squad) {
        if (a.before > b.before) assert.ok(a.after >= b.after, `${year} ${club.name}: ${b.name} passes ${a.name}`);
      }
    }
    // The strength the match model plays follows the results exactly (before 1997 the record itself; from 1997 the record
    // with both leagues on one scale); the conversion says how, with the season's constants.
    assert.ok(audit.playedVsResults >= 0.999, `${year}: played ${audit.playedVsResults}`);
    if (year < 1997) assert.ok(audit.playedVsRecord >= 0.999 && audit.strengthVsRecord > audit.strengthVsRecordBefore, `${year}`);
    else assert.match(doc.source.conversion, new RegExp(`the American League won ${INTERLEAGUE.seasons[year].join('–')} against the National League`));
    assert.match(doc.source.conversion, /Then each club moves toward its real won-lost record/);
    assert.ok(doc.source.conversion.includes(`r ${audit.results.reliability.toFixed(3)},`) && doc.source.conversion.includes(`m ${audit.results.perPoint.toFixed(4)},`),
      `${year}: the conversion states the move's constants`);
    assert.ok(audit.results.perPoint > 0.022 && audit.results.perPoint < 0.027, `${year}: m ${audit.results.perPoint}`);
  }
  // Moves of −5 to +4 points a player from 1960, nine in ten within two; before 1960, when the records spread wider (the
  // 116–36 Cubs of 1906, the 36–117 Athletics of 1916), −7 to +5, nine in ten within three.
  const shiftsOf = test => AUDIT.seasons.filter(season => test(Number(season.id.slice(-4))))
    .flatMap(season => season.moves.map(move => /; ([+−±])(\d+) each/.exec(move)).map(([, sign, n]) => (sign === '−' ? -1 : 1) * Number(n)));
  const [late, early] = [shiftsOf(year => year >= 1960), shiftsOf(year => year < 1960)];
  assert.deepEqual([late.length, early.length], [1522, 944]);
  assert.ok(Math.min(...late) >= -5 && Math.max(...late) <= 4 && late.filter(s => Math.abs(s) <= 2).length > 0.9 * late.length);
  assert.ok(Math.min(...early) >= -7 && Math.max(...early) <= 5 && early.filter(s => Math.abs(s) <= 3).length > 0.9 * early.length);
});

test('a club\'s target is μ + √r × (W% − ½) × (n − 1)/n ÷ m, and the extra point goes to the lineup before the bench', () => {
  // Two leagues: a club's share counts against the others of its own league, never itself.
  const player = (id, rating) => ({ id, rating });
  const clubs = [
    { id: 'a', league: 'AL', w: 60, l: 40, pool: [player('a1', 70), player('a2', 70), player('a3', 90)] },
    { id: 'b', league: 'AL', w: 50, l: 50, pool: [player('b1', 70), player('b2', 70), player('b3', 70)] },
    { id: 'c', league: 'AL', w: 40, l: 60, pool: [player('c1', 70), player('c2', 70), player('c3', 70)] },
    { id: 'd', league: 'NL', w: 55, l: 45, pool: [player('d1', 70), player('d2', 70), player('d3', 70)] },
    { id: 'e', league: 'NL', w: 45, l: 55, pool: [player('e1', 70), player('e2', 70), player('e3', 70)] },
  ];
  // The first two of each pool play; the third, however good, sits on the bench.
  const lineupOf = pool => new Set(pool.filter(p => /[12]$/.test(p.id)).map(p => p.id));
  const strengthOf = pool => (pool.find(p => /1$/.test(p.id)).rating + pool.find(p => /2$/.test(p.id)).rating) / 2;
  const order = (x, y) => y.rating - x.rating || (x.id < y.id ? -1 : 1);
  const perPoint = 0.025;
  const { level, reliability, moves } = resultsMove(clubs, { perPoint, strengthOf, order, lineupOf });
  assert.equal(level, 70);
  const shares = [0.6, 0.5, 0.4, 0.55, 0.45];
  const luck = shares.reduce((s, p) => s + p * (1 - p) / 100, 0) / 5, mean = 0.5;
  const spread = shares.reduce((s, p) => s + (p - mean) ** 2, 0) / 5;
  assert.ok(Math.abs(reliability - (1 - luck / spread)) < 1e-12);
  const target = (share, n) => 70 + Math.sqrt(reliability) * (share - 0.5) * (n - 1) / n / perPoint;
  [target(0.6, 3), target(0.5, 3), target(0.4, 3), target(0.55, 2), target(0.45, 2)].forEach((t, i) => assert.ok(Math.abs(moves[i].target - t) < 1e-9));
  // Club a (target 70 + √r × 2.67) moves its lineup; its bench player gets the shift alone, never the extra point first.
  const a = moves[0];
  assert.ok(Math.abs(a.after - a.target) <= 0.5);
  const rated = Object.fromEntries(a.pool.map(p => [p.id, p.rating]));
  assert.equal(rated.a3, 90 + a.shift);
  assert.ok([rated.a1, rated.a2].every(r => r === 70 + a.shift || r === 71 + a.shift));
});

test('leagues that met share one scale: a club\'s strength is its league\'s interleague edge and its record less what that edge gave it', () => {
  // Two leagues of three and two clubs, 100 games each; the AL won 12–8 of the 20 games between them (Δ = 0.1), so its
  // clubs won 4 more than they lost in all, the NL's 4 fewer. f: 20 of the AL's 300 games, 20 of the NL's 200.
  const clubs = [
    { id: 'a', league: 'AL', w: 60, l: 40 }, { id: 'b', league: 'AL', w: 47, l: 53 }, { id: 'c', league: 'AL', w: 45, l: 55 },
    { id: 'd', league: 'NL', w: 52, l: 48 }, { id: 'e', league: 'NL', w: 46, l: 54 },
  ];
  const shares = Object.fromEntries(clubs.map(c => [c.id, c.w / (c.w + c.l) - 0.5]));
  const { strengths, edge, shares: f } = jointShareOf(clubs, shares, { league: 'AL', w: 12, l: 8 });
  assert.ok(Math.abs(edge - 0.1) < 1e-12);
  assert.ok(Math.abs(f.AL - 20 / 300) < 1e-12 && Math.abs(f.NL - 20 / 200) < 1e-12);
  const within = (share, n, fl, own) => (share - fl * own) / ((1 - fl) * n / (n - 1) + fl);
  const expected = {
    a: within(0.1, 3, 20 / 300, 0.1) + 0.1 * 2 / 5, b: within(-0.03, 3, 20 / 300, 0.1) + 0.1 * 2 / 5, c: within(-0.05, 3, 20 / 300, 0.1) + 0.1 * 2 / 5,
    d: within(0.02, 2, 0.1, -0.1) - 0.1 * 3 / 5, e: within(-0.04, 2, 0.1, -0.1) - 0.1 * 3 / 5,
  };
  for (const id of Object.keys(expected)) assert.ok(Math.abs(strengths[id] - expected[id]) < 1e-12, `${id}: ${strengths[id]} against ${expected[id]}`);
  // The clubs' strengths average nought, and the AL's average club stands the edge above the NL's.
  const mean = list => list.reduce((s, x) => s + x, 0) / list.length;
  assert.ok(Math.abs(mean(Object.values(strengths))) < 0.002);
  assert.ok(Math.abs(mean(['a', 'b', 'c'].map(id => strengths[id])) - mean(['d', 'e'].map(id => strengths[id])) - 0.1) < 0.002);
  // A .500 club of the stronger league stands above a .500 club of the weaker.
  const level = jointShareOf([{ id: 'x', league: 'AL', w: 50, l: 50 }, { id: 'y', league: 'AL', w: 52, l: 48 }, { id: 'z', league: 'NL', w: 50, l: 50 },
    { id: 'v', league: 'NL', w: 48, l: 52 }], { x: 0, y: 0.02, z: 0, v: -0.02 }, { league: 'AL', w: 12, l: 8 }).strengths;
  assert.ok(level.x > level.z + 0.05, `${level.x} against ${level.z}`);
  // An interleague record the clubs' own records do not add up to is refused, and so is a season of one league.
  assert.throws(() => jointShareOf(clubs, shares, { league: 'AL', w: 11, l: 9 }), /won 4 more than they lost/);
  assert.throws(() => jointShareOf(clubs.filter(c => c.league === 'AL'), shares, { league: 'AL', w: 12, l: 8 }), /two leagues/);
  // resultsMove takes it: each target is μ + √r × the joint strength ÷ m.
  const player = (id, rating) => ({ id, rating });
  const pools = clubs.map(c => ({ ...c, pool: [player(`${c.id}1`, 70), player(`${c.id}2`, 70)] }));
  const strengthOf = pool => (pool[0].rating + pool[1].rating) / 2;
  const move = resultsMove(pools, { perPoint: 0.025, strengthOf, order: (x, y) => y.rating - x.rating || (x.id < y.id ? -1 : 1),
    lineupOf: pool => new Set(pool.map(p => p.id)), interleague: { league: 'AL', w: 12, l: 8 } });
  assert.ok(Math.abs(move.edge - 0.1) < 1e-12);
  move.moves.forEach(m => assert.ok(Math.abs(m.target - (70 + Math.sqrt(move.reliability) * expected[m.id] / 0.025)) < 1e-9, m.id));
});

const interleagueCached = existsSync(new URL(`../${MANIFEST.sources.interleague.cache}/${MANIFEST.sources.interleague.file}`, import.meta.url));
test('the interleague records are the pinned page\'s, rebuilt byte for byte from it', { skip: !interleagueCached && 'the page (data-src/mlb-interleague/) is not on this computer' }, () => {
  assert.match(execFileSync(process.execPath, ['scripts/sync-mlb-interleague.mjs', '--check'], { cwd: root, encoding: 'utf8' }),
    /Verified scripts.data.mlb-interleague\.json byte for byte/);
});

test('from 1997 the interleague records put the leagues on one scale: the Databank\'s records agree, and the American League leads by its edge', () => {
  // The records come from the page the manifest pins (English Wikipedia's "Interleague play", one revision), each season
  // with interleague games and none before; the American League's clubs' wins less their losses are exactly its
  // interleague games' (its games inside the league cancel out).
  const pin = MANIFEST.sources.interleague;
  assert.deepEqual([INTERLEAGUE.source.url, INTERLEAGUE.source.revision, INTERLEAGUE.source.sha256], [pin.url, pin.revision, pin.sha256]);
  assert.match(pin.url, /^https:\/\/en\.wikipedia\.org\/wiki\//);
  assert.deepEqual(Object.keys(INTERLEAGUE.seasons).map(Number), YEARS.filter(year => year >= 1997));
  for (const year of YEARS) {
    const nets = { AL: 0, NL: 0 };
    for (const team of Object.values(snapshotOf(year).teams)) nets[team.league] += team.w - team.l;
    const record = INTERLEAGUE.seasons[year];
    assert.equal(nets.AL, record ? record[0] - record[1] : 0, `${year}`);
    assert.equal(nets.NL + nets.AL, 0, `${year}`);
  }
  // After the move the AL's clubs average √r × Δ ÷ m above the NL's in the strength the match model plays (Δ its edge
  // in the season's interleague games), and the leagues stand level before 1997, when nothing linked them, to the whole
  // points a club's players move by: their means of eight clubs each, until 1960, carry more of that (1948: −0.06).
  for (const season of AUDIT.seasons) {
    const year = Number(season.id.slice(-4)), lead = season.leagues.lead.after;
    if (year < 1997) { assert.ok(Math.abs(lead) <= (year <= 1960 ? 0.07 : 0.05), `${year}: ${lead}`); continue; }
    const record = INTERLEAGUE.seasons[year];
    const edge = record[0] / (record[0] + record[1]) - 0.5;
    assert.equal(season.leagues.interleague.record, record.join('–'));
    assert.ok(Math.abs(lead - Math.sqrt(season.results.reliability) * edge / season.results.perPoint) <= 0.06, `${year}: lead ${lead}`);
  }
  // 2006, the AL 154–98: its 95–67 Tigers play above the NL's 97–65 Mets, its 62–100 Royals above the NL's 66–96 Cubs.
  const played = name => Number(AUDIT.seasons.find(s => s.id === 'mlb-war-2006').moves.find(m => m.startsWith(`${name} `)).match(/→ ([\d.]+)/)[1]);
  assert.ok(played('Detroit Tigers') > played('New York Mets') && played('Kansas City Royals') > played('Chicago Cubs'));
});

test('played as their leagues played, the moved seasons\' standings spread as the real ones did', () => {
  // Each club against its own league only, as many games as it played, 40 seasons of each: the win% spread a season
  // against the real one (the Databank's records).
  const sims = [], reals = [];
  for (const year of YEARS) {
    const doc = seasonFile(year), snapshot = snapshotOf(year), teams = teamsOfWar(FRANCHISES, MANIFEST, year);
    const clubs = doc.clubs.map(club => buildClub(club, baseball));
    const sport = baseballOfSeason(year, seasonPremium(clubs));
    const leagueOf = clubs.map(club => snapshot.teams[teams.find(team => team.id === club.id).war].league);
    const records = Object.values(snapshot.teams);
    const games = Math.round(records.reduce((s, t) => s + t.w + t.l, 0) / records.length);
    const rng = makeRng(hashStr(`leagues ${year}`));
    const prepared = new Map();
    let spread = 0;
    for (let season = 0; season < 40; season++) {
      const wins = clubs.map(() => 0), played = clubs.map(() => 0);
      for (const league of ['AL', 'NL']) {
        const at = clubs.map((club, i) => i).filter(i => leagueOf[i] === league);
        for (let g = 0; g < games * at.length / 2; g++) {
          // A random pairing of the league each game: every club plays about as many as it really did.
          const i = at[Math.floor(rng() * at.length)];
          let j = at[Math.floor(rng() * (at.length - 1))];
          if (j === i) j = at[at.length - 1];
          const key = `${i}:${j}`;
          if (!prepared.has(key)) prepared.set(key, sport.prepareMatch(clubs[i], clubs[j]));
          const { winner } = sport.sampleResult(rng, prepared.get(key), 6);
          wins[winner === clubs[i].id ? i : j]++;
          played[i]++; played[j]++;
        }
      }
      const shares = wins.map((w, i) => w / played[i]);
      const m = shares.reduce((s, x) => s + x, 0) / shares.length;
      spread += Math.sqrt(shares.reduce((s, x) => s + (x - m) ** 2, 0) / shares.length) / 40;
    }
    const real = records.map(t => t.w / (t.w + t.l)), mr = real.reduce((s, x) => s + x, 0) / real.length;
    sims.push(spread);
    reals.push(Math.sqrt(real.reduce((s, x) => s + (x - mr) ** 2, 0) / real.length));
  }
  const gap = sims.reduce((s, x, i) => s + Math.abs(x - reals[i]), 0) / sims.length;
  assert.ok(gap < 0.003, `the spreads are ${gap.toFixed(4)} from the real ones on average`);
  assert.ok(pearson(sims, reals) > 0.95, `r ${pearson(sims, reals)}`);
});

test('nations by birthplace: four in 1960, three in 1944, 1945 and 1959, none before; the Databank\'s countries placed, one corrected', () => {
  const fielded = year => {
    const set = decodeFootballSet(seasonFile(year), warSeasonIdOf(year));
    return fieldedNations(seasonSport(set));
  };
  assert.deepEqual(fielded(1960).slice().sort(), ['192', '214', '630', '840']);
  assert.deepEqual([1944, 1945, 1959].map(year => fielded(year).slice().sort()), [['124', '192', '840'], ['124', '192', '840'], ['192', '630', '840']]);
  const withNations = YEARS.filter(year => setHasNations(warSeasonIdOf(year)));
  for (const year of withNations) {
    const count = fielded(year).length;
    assert.ok(count >= 3 && count <= 10, `${year}: ${count} nations field a team`);
  }
  // The seasons with clubs only hold no nations; the audit names who would have fielded a side (the United States, and
  // Cuba or Canada in some seasons).
  for (const year of YEARS.filter(year => !withNations.includes(year))) {
    const doc = seasonFile(year);
    assert.deepEqual([doc.nations, doc.coverage.nations], [{}, 0], `${year}`);
    const audit = AUDIT.seasons.find(season => season.id === warSeasonIdOf(year));
    assert.ok(audit.fielded.length < 3 && audit.fielded.includes('United States'), `${year}: ${audit.fielded}`);
  }
  // North and Central America needs four of its nations' real sides: every season with nations has them but 1944, 1945
  // and 1959, which have three, and 1985–87 and 1989–90, whose fourth is Venezuela, South America's. Those seasons'
  // nations play the world.
  const offersNca = year => nationTheatres(seasonSport(decodeFootballSet(seasonFile(year), warSeasonIdOf(year)))).some(scope => scope.id === 'CONCACAF');
  assert.deepEqual(withNations.filter(year => !offersNca(year)), [1944, 1945, 1959, 1985, 1986, 1987, 1989, 1990]);
  // The Baseball Databank's birth countries: its own spellings (V.I., Curacao), today's countries for those of their day,
  // the home nations as the United Kingdom, and Hong Kong (Austin Brice) as China, as MLB The Show files him.
  const { nations } = MANIFEST;
  assert.deepEqual(['Germany', 'United Kingdom', 'Russia', 'Slovakia', 'Viet Nam', 'Belize', 'Curacao', 'V.I.', 'Hong Kong', 'Panama']
    .map(country => nationOfBirthCountry(country, nations)), ['276', '826', '643', '703', '704', '084', '528', '840', '156', '591']);
  assert.equal(nationOfBirthCountry('', nations), null);
  assert.equal(nationOfBirthCountry('Singapore', nations), null);
  assert.throws(() => nationOfBirthCountry('Atlantis', nations), /No nation for the birth country/);
  // Ireland, Greece, Czech Republic, "Ukriane" (the Databank's spelling of Ukraine): birth countries of the players of 1901-1959.
  assert.deepEqual(['Ireland', 'Greece', 'Czech Republic', 'Ukriane'].map(country => nationOfBirthCountry(country, nations)), ['372', '300', '203', '804']);
  // The one birth country the Databank gets wrong: Elmer Valo, born in Rybník, Levice District (Slovakia), whom it files
  // under the Czech Republic. The correction names its pinned Wikipedia article, and the snapshots hold it.
  assert.deepEqual(Object.keys(MANIFEST.birthCountries), ['valoel01']);
  const valo = MANIFEST.birthCountries.valoel01;
  assert.deepEqual([valo.databank, valo.country], ['Czech Republic', 'Slovakia']);
  assert.ok(MANIFEST.sources.wikipedia.articles[valo.article], 'the correction\'s article is pinned');
  assert.deepEqual([1960, 1961].map(year => rows(year).find(row => row.id === 'valoel01').born), ['Slovakia', 'Slovakia']);
  // Rod Carew, born in Gatun in the Panama Canal Zone, is Panama's, as the Databank files him: in 1978, with Mike Eden
  // (Fort Clayton), Panama fields a team.
  assert.deepEqual([1967, 1985].map(year => rows(year).find(row => row.id === 'carewro01').born), ['Panama', 'Panama']);
  assert.ok(seasonFile(1977).nations['591'][2].some(([name]) => name === 'Rod Carew'));
  assert.ok(fielded(1978).includes('591'));
  // Bob Johnson of the 1969 Mets (johnsbo03, born in Aurora, Illinois) is American. Every player of the 117 seasons has a
  // birthplace but two the Databank knows only by name (Leo Harrison of the 1901 Senators, the Hillebrand of the 1902
  // Orphans), and only Robin Jennings, born in Singapore, has none of the game's nations.
  assert.equal(rows(1969).find(row => row.id === 'johnsbo03').born, 'USA');
  assert.ok(seasonFile(1969).clubs.find(club => club.code === 'NYM').squad.some(([name]) => name === 'Bob Johnson'));
  assert.deepEqual(YEARS.flatMap(year => rows(year).filter(row => !row.born).map(row => `${year} ${row.id}`)), ['1901 harribe01', '1902 hilde01']);
  assert.deepEqual([...new Set(AUDIT.seasons.flatMap(season => season.noNation))], ['Robin Jennings (jenniro01): born in Singapore, no nation of the game',
    'Hillebrand (hilde01): no birthplace', 'Leo Harrison (harribe01): no birthplace']);
  // His namesake of the same seasons, Bob W. Johnson, is told apart by the middle initials the Databank's given names hold.
  assert.deepEqual(rows(1970).filter(row => row.name === 'Bob Johnson').map(row => row.alias).sort(), ['Bob D. Johnson', 'Bob W. Johnson']);
  // Victor Cole, born in Leningrad (the Databank's St. Petersburg, Russia), plays for Russia in 1992.
  assert.ok(seasonFile(1992).nations['643']?.[2].some(([name]) => name === 'Victor Cole'));
});

test('namesakes who share a squad are told apart, the best keeping the name', () => {
  const renamed = AUDIT.seasons.flatMap(season => season.renamed.map(line => `${season.id}: ${line}`));
  assert.deepEqual(renamed, ['mlb-war-1995: Pedro Martinez (martipe03) → Pedro Martinez (1968)', 'mlb-war-1994: Pedro Martinez (martipe03) → Pedro Martinez (1968)',
    'mlb-war-1993: Pedro Martinez (martipe03) → Pedro Martinez (1968)', 'mlb-war-1949: Dixie Howell (howeldi01) → Dixie Howell (Millard)']);
  // The two Dixie Howells of the 1949 Reds, both born in 1920, are told apart by their first given names (Homer, Millard).
  assert.deepEqual(clubOf(1949, 'CIN').squad.filter(([name]) => name.startsWith('Dixie Howell')).map(([name]) => name), ['Dixie Howell', 'Dixie Howell (Millard)']);
  const dominicans = seasonFile(1994).nations['214'][2].map(([name]) => name);
  assert.ok(dominicans.includes('Pedro Martinez') && dominicans.includes('Pedro Martinez (1968)'));
  // The Databank's names, with the WAR file's generational suffixes and initials written as MLB The Show writes them.
  const names = seasonFile(1990).clubs.find(club => club.code === 'SEA').squad.map(([name]) => name);
  assert.ok(names.includes('Ken Griffey Jr.') && names.includes('Ken Griffey'), 'the Griffeys of the 1990 Mariners');
  assert.ok(seasonFile(1965).clubs.flatMap(club => club.squad).some(([name]) => name === 'Hank Aaron'), 'the Databank\'s Hank, not the WAR file\'s Henry');
});

// ---------- the clubs of their day and their maps ----------

test('the clubs of their day: the Senators, the Milwaukee and Kansas City clubs, the Pilots, the Expos and the Angels\' names', () => {
  const ids = year => seasonFile(year).clubs.map(club => club.id).sort();
  // 1901-02: the American League's first clubs, the Milwaukee Brewers (the St. Louis Browns from 1902) and the Baltimore
  // Orioles (the New York Highlanders from 1903), beside the Boston Americans, the Cleveland Blues and the Orphans.
  assert.ok(['mlb-milwaukee-brewers-1901', 'mlb-baltimore-orioles-1901', 'mlb-boston-americans', 'mlb-cleveland-blues', 'mlb-chicago-orphans', 'mlb-boston-beaneaters',
    'mlb-brooklyn-superbas', 'mlb-new-york-giants', 'mlb-philadelphia-athletics'].every(id => ids(1901).includes(id)));
  assert.ok(ids(1902).includes('mlb-st-louis-browns') && !ids(1902).includes('mlb-milwaukee-brewers-1901'));
  assert.ok(ids(1903).includes('mlb-new-york-highlanders') && !ids(1903).includes('mlb-baltimore-orioles-1901'));
  // Each name as the club bore it that season: Boston's National League club, Brooklyn's, Cleveland's, the Phillies'
  // Blue Jays and the Redlegs.
  const named = list => list.map(([year, code]) => clubOf(year, code).name);
  assert.deepEqual(named([[1906, 'BSN'], [1907, 'BSN'], [1911, 'BSN'], [1912, 'BSN'], [1936, 'BSN'], [1941, 'BSN'], [1953, 'MLN']]),
    ['Boston Beaneaters', 'Boston Doves', 'Boston Rustlers', 'Boston Braves', 'Boston Bees', 'Boston Braves', 'Milwaukee Braves']);
  assert.deepEqual(named([[1910, 'BRO'], [1911, 'BRO'], [1913, 'BRO'], [1914, 'BRO'], [1932, 'BRO'], [1958, 'LAD']]),
    ['Brooklyn Superbas', 'Brooklyn Dodgers', 'Brooklyn Superbas', 'Brooklyn Robins', 'Brooklyn Dodgers', 'Los Angeles Dodgers']);
  assert.deepEqual(named([[1901, 'CLE'], [1902, 'CLE'], [1903, 'CLE'], [1915, 'CLE']]), ['Cleveland Blues', 'Cleveland Bronchos', 'Cleveland Naps', 'Cleveland Indians']);
  assert.deepEqual(named([[1908, 'BOS'], [1912, 'NYY'], [1913, 'NYY'], [1943, 'PHI'], [1945, 'PHI'], [1954, 'CIN'], [1954, 'BAL'], [1955, 'KCA'], [1958, 'SFG']]),
    ['Boston Red Sox', 'New York Highlanders', 'New York Yankees', 'Philadelphia Blue Jays', 'Philadelphia Phillies', 'Cincinnati Redlegs', 'Baltimore Orioles',
      'Kansas City Athletics', 'San Francisco Giants']);
  assert.ok(['mlb-washington-senators-1901', 'mlb-milwaukee-braves', 'mlb-kansas-city-athletics'].every(id => ids(1960).includes(id)));
  assert.ok(['mlb-washington-senators-1961', 'mlb-los-angeles-angels', 'mlb-minnesota-twins'].every(id => ids(1961).includes(id)));
  assert.ok(['mlb-seattle-pilots', 'mlb-montreal-expos', 'mlb-kansas-city-royals', 'mlb-san-diego-padres'].every(id => ids(1969).includes(id)));
  assert.ok(ids(1970).includes('mlb-milwaukee-brewers') && !ids(1970).includes('mlb-seattle-pilots'));
  assert.deepEqual([1964, 1965, 1997, 2005, 2016].map(year => clubOf(year, { 1964: 'LAA', 1965: 'CAL', 1997: 'ANA', 2005: 'LAA', 2016: 'LAA' }[year]).name),
    ['Los Angeles Angels', 'California Angels', 'Anaheim Angels', 'Los Angeles Angels of Anaheim', 'Los Angeles Angels']);
  assert.equal(clubOf(1962, 'HOU').name, "Houston Colt .45's");
  assert.equal(clubOf(2005, 'WSH').name, 'Washington Nationals');
  assert.equal(clubOf(2007, 'TBD').name, 'Tampa Bay Devil Rays');
  assert.equal(clubOf(2012, 'MIA').name, 'Miami Marlins');
});

test('a ballpark renamed in place, or rebuilt where it stood, keeps its map: 67 maps for 117 seasons, each named as its first season knew it', () => {
  const maps = CLUB_MAPS.filter(entry => entry.sport === 'baseball' && entry.seasons?.some(id => /^mlb-war-/.test(id)));
  assert.equal(maps.length, 67);
  assert.deepEqual(maps.map(entry => entry.id), MANIFEST.maps.map(map => map.id));
  for (const entry of maps) {
    const map = MANIFEST.maps.find(m => m.id === entry.id);
    assert.deepEqual(entry.seasons, map.seasons.map(warSeasonIdOf));
    assert.equal(entry.clubs, teamsOfWar(FRANCHISES, MANIFEST, map.seasons[0]).length);
  }
  const of = id => MANIFEST.maps.find(map => map.id === id).seasons;
  assert.deepEqual([of('mlb1966'), of('mlb1977'), of('mlb1982'), of('mlb2012')], [[1966, 1967], [1977, 1978, 1979, 1980, 1981], [1982, 1983, 1984, 1985, 1986, 1987, 1988], [2012, 2013, 2014, 2015]]);
  assert.deepEqual([of('mlb1904'), of('mlb1923'), of('mlb1945')], [[1904, 1905, 1906], [1923, 1924, 1925, 1926, 1927, 1928, 1929, 1930, 1931],
    [1945, 1946, 1947, 1948, 1949, 1950, 1951, 1952]]);
  // Atlanta Stadium became Atlanta–Fulton County Stadium in 1976 and Busch Memorial Stadium Busch Stadium in 1982, in place.
  const arena = (mapId, clubId) => mapFile(mapId).clubs.find(club => club.id === clubId).arena;
  assert.deepEqual([arena('mlb1966', 'mlb-atlanta-braves'), arena('mlb1976', 'mlb-atlanta-braves')], ['Atlanta Stadium', 'Atlanta–Fulton County Stadium']);
  assert.deepEqual([arena('mlb1977', 'mlb-st-louis-cardinals'), arena('mlb1982', 'mlb-st-louis-cardinals')], ['Busch Memorial Stadium', 'Busch Stadium']);
  assert.deepEqual([arena('mlb1960', 'mlb-detroit-tigers'), arena('mlb1961', 'mlb-detroit-tigers'), arena('mlb1962', 'mlb-chicago-white-sox')],
    ['Briggs Stadium', 'Tiger Stadium', 'White Sox Park']);
  // And before 1960: the Polo Grounds as Brush Stadium (1911-19), Cubs Park until Wrigley Field (1927, inside mlb1923's
  // seasons), Baker Bowl from 1923, Braves Field as National League Park (1936-41), Busch Stadium from 1953.
  assert.deepEqual([arena('mlb1913', 'mlb-new-york-giants'), arena('mlb1920', 'mlb-new-york-giants'), arena('mlb1923', 'mlb-chicago-cubs'), arena('mlb1938', 'mlb-chicago-cubs'),
    arena('mlb1920', 'mlb-philadelphia-phillies'), arena('mlb1923', 'mlb-philadelphia-phillies'), arena('mlb1938', 'mlb-boston-bees'), arena('mlb1953', 'mlb-st-louis-browns')],
  ['Brush Stadium', 'Polo Grounds', 'Cubs Park', 'Wrigley Field', 'National League Park', 'Baker Bowl', 'National League Park', 'Busch Stadium']);
  // A ballpark rebuilt where it stood shares its point: Cincinnati's League Park (1901), Palace of the Fans (1902-11) and
  // Redland Field, later Crosley Field; Bennett Park and Navin Field, later Tiger Stadium.
  const point = (mapId, clubId) => mapFile(mapId).clubs.find(club => club.id === clubId).home;
  assert.deepEqual([point('mlb1901', 'mlb-cincinnati-reds'), point('mlb1903', 'mlb-cincinnati-reds')], [point('mlb1960', 'mlb-cincinnati-reds'), point('mlb1960', 'mlb-cincinnati-reds')]);
  assert.deepEqual(point('mlb1901', 'mlb-detroit-tigers'), point('mlb1961', 'mlb-detroit-tigers'));
  // 2017 has 2018's clubs in 2018's ballparks, on a map of its own.
  const places = id => mapFile(id).clubs.map(club => [club.id, club.home]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  assert.deepEqual(places('mlb2017'), places('mlb2018'));
});

test('every era map gives each club its ballpark\'s land, and shares a state between its clubs', () => {
  for (const { id } of MANIFEST.maps) {
    const map = decodeDomestic(mapFile(id), id);
    for (const club of map.clubs) {
      const land = map.geo.countries.find(section => section.id === club.homeSection).polys;
      assert.ok(kmToPolys(club.homePoint, land) <= 2, `${id}: ${club.name} grows from inside its own territory`);
    }
    // The Cubs at Wrigley Field from 1916 (Weeghman Park, then Cubs Park); on the West Side before.
    if (MANIFEST.maps.find(m => m.id === id).seasons[0] >= 1916) assert.equal(sectionAt(map, [-87.6556, 41.9481]), home(map, 'mlb-chicago-cubs'), `${id}: Wrigley Field`);
  }
  // 1901: two clubs in Boston, Philadelphia and Chicago, each named for its city's part; the Giants' Manhattan.
  const first = decodeDomestic(mapFile('mlb1901'), 'mlb1901');
  assert.deepEqual(['mlb-boston-americans', 'mlb-boston-beaneaters', 'mlb-philadelphia-athletics', 'mlb-philadelphia-phillies', 'mlb-chicago-orphans', 'mlb-chicago-white-sox',
    'mlb-new-york-giants', 'mlb-brooklyn-superbas'].map(id => first.sectionNames[home(first, id)]),
  ['Boston (Americans)', 'Boston (Beaneaters)', 'Philadelphia (Athletics)', 'Philadelphia (Phillies)', 'West Side', 'South Side', 'Manhattan', 'Brooklyn']);
  // Two clubs of one county each hold their own ballpark (the maps before 1960 cut such a county at both): Columbia Park
  // is the Athletics', not the Phillies'; the Polo Grounds the Giants' and Hilltop Park the Highlanders' turned Yankees';
  // Robison Field the Cardinals', Sportsman's Park the Browns'; Yankee Stadium and Braves Field their clubs' from 1923.
  for (const [id, club, point] of [['mlb1901', 'mlb-philadelphia-athletics', [-75.1828, 39.9811]], ['mlb1913', 'mlb-philadelphia-athletics', [-75.165, 39.9961]],
    ['mlb1913', 'mlb-new-york-giants', [-73.9372, 40.8317]], ['mlb1913', 'mlb-new-york-yankees', [-73.9422, 40.8406]],
    ['mlb1913', 'mlb-st-louis-cardinals', [-90.2222, 38.6628]], ['mlb1913', 'mlb-st-louis-browns', [-90.22, 38.658]], ['mlb1913', 'mlb-boston-red-sox', [-71.0975, 42.3464]],
    ['mlb1923', 'mlb-new-york-yankees', [-73.9281, 40.8269]], ['mlb1923', 'mlb-new-york-giants', [-73.9372, 40.8317]], ['mlb1923', 'mlb-boston-braves', [-71.1192, 42.3533]]]) {
    const map = decodeDomestic(mapFile(id), id);
    assert.equal(sectionAt(map, point), home(map, club), `${id}: ${club} holds its ballpark`);
  }
  // 1913-22: the Yankees play at the Giants' Polo Grounds (Brush Stadium) but grow from Hilltop Park, Manhattan cut
  // between them.
  const polo = decodeDomestic(mapFile('mlb1913'), 'mlb1913');
  const highlanders = mapFile('mlb1913').clubs.find(club => club.id === 'mlb-new-york-yankees');
  assert.deepEqual([highlanders.arena, highlanders.home], ['Brush Stadium', [-73.9422, 40.8406]]);
  assert.equal(sectionAt(polo, [-73.9372, 40.8317]), home(polo, 'mlb-new-york-giants'));
  assert.deepEqual([polo.sectionNames[home(polo, 'mlb-new-york-giants')], polo.sectionNames[home(polo, 'mlb-new-york-yankees')]], ['Manhattan (Giants)', 'Manhattan (Yankees)']);
  // 1920-53: the Cardinals at the Browns' Sportsman's Park grow from Robison Field; 1938-54 the Phillies at the
  // Athletics' Shibe Park from Baker Bowl.
  const stl = decodeDomestic(mapFile('mlb1920'), 'mlb1920');
  const cardinals = mapFile('mlb1920').clubs.find(club => club.id === 'mlb-st-louis-cardinals');
  assert.deepEqual([cardinals.arena, cardinals.home], ['Sportsman\'s Park', [-90.2222, 38.6628]]);
  assert.deepEqual([stl.sectionNames[home(stl, 'mlb-st-louis-cardinals')], stl.sectionNames[home(stl, 'mlb-st-louis-browns')]], ['St. Louis (Cardinals)', 'St. Louis (Browns)']);
  const phillies = mapFile('mlb1938').clubs.find(club => club.id === 'mlb-philadelphia-phillies');
  assert.deepEqual([phillies.arena, phillies.home], ['Shibe Park', [-75.1558, 39.9931]]);
  // 1961: the Dodgers at the Coliseum and the Angels at Wrigley Field split Los Angeles County.
  const la = decodeDomestic(mapFile('mlb1961'), 'mlb1961');
  assert.equal(sectionAt(la, [-118.2878, 34.0142]), home(la, 'mlb-los-angeles-dodgers'));
  assert.equal(sectionAt(la, [-118.2661, 34.0075]), home(la, 'mlb-los-angeles-angels'));
  assert.deepEqual([la.sectionNames[home(la, 'mlb-los-angeles-dodgers')], la.sectionNames[home(la, 'mlb-los-angeles-angels')]],
    ['Los Angeles (Dodgers)', 'Los Angeles (Angels)']);
  // 1962-63: the Mets at the Polo Grounds hold Manhattan, the Yankees the Bronx; the Angels, Dodger Stadium's tenants,
  // grow from Wrigley Field.
  const ny = decodeDomestic(mapFile('mlb1962'), 'mlb1962');
  assert.equal(sectionAt(ny, [-73.9372, 40.8317]), home(ny, 'mlb-new-york-mets'));
  assert.equal(sectionAt(ny, [-73.9281, 40.8269]), home(ny, 'mlb-new-york-yankees'));
  assert.deepEqual([ny.sectionNames[home(ny, 'mlb-new-york-mets')], ny.sectionNames[home(ny, 'mlb-new-york-yankees')]], ['Manhattan', 'The Bronx']);
  const angels = mapFile('mlb1962').clubs.find(club => club.id === 'mlb-los-angeles-angels');
  assert.deepEqual([angels.arena, angels.home], ['Dodger Stadium', [-118.2661, 34.0075]]);
  assert.equal(sectionAt(ny, [-118.24, 34.0736]), home(ny, 'mlb-los-angeles-dodgers'), 'Dodger Stadium is the Dodgers\'');
  // 1974-75: the Yankees play at Shea Stadium but grow from Yankee Stadium; Shea is the Mets'.
  const shea = decodeDomestic(mapFile('mlb1974'), 'mlb1974');
  const yankees = mapFile('mlb1974').clubs.find(club => club.id === 'mlb-new-york-yankees');
  assert.deepEqual([yankees.arena, yankees.home], ['Shea Stadium', [-73.9281, 40.8269]]);
  assert.equal(sectionAt(shea, [-73.8481, 40.7556]), home(shea, 'mlb-new-york-mets'));
  assert.equal(sectionAt(shea, [-73.9281, 40.8269]), home(shea, 'mlb-new-york-yankees'));
  // 1960: the Senators hold the District; 1969: the Expos Quebec, the Pilots Washington State.
  const sixty = decodeDomestic(mapFile('mlb1960'), 'mlb1960');
  assert.equal(sixty.sectionNames[home(sixty, 'mlb-washington-senators-1901')], 'Washington');
  const expos = decodeDomestic(mapFile('mlb1969'), 'mlb1969');
  assert.equal(sectionAt(expos, [-73.6269, 45.5328]), home(expos, 'mlb-montreal-expos'));
  assert.equal(sectionAt(expos, [-120.51, 46.6]), home(expos, 'mlb-seattle-pilots'));
});

test('the loader refuses a computed season that is not the builder\'s', () => {
  const doc = seasonFile(1961);
  const broken = edit => { const copy = JSON.parse(JSON.stringify(doc)); edit(copy); return () => decodeFootballSet(copy, copy.id); };
  assert.throws(broken(d => { d.map = 'mlb1962'; }), /not a baseball map listing this season/);
  assert.throws(broken(d => { d.source.computed = false; }), /must say the ratings are computed/);
  assert.throws(broken(d => { delete d.source.conversion; }), /how the ratings were derived/);
  assert.throws(broken(d => { d.source.rawScale = 99; }), /rawScale must be "WAR"/);
  assert.throws(broken(d => { d.clubs.pop(); }), /clubs must be the 18 of map mlb1961/);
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
    const [, folder, id] = String(url).match(/^\/(domestic|baseball)\/([0-9A-Za-z-]+)\.json$/) || [];
    let text = null;
    try { text = folder ? read(`public/${folder}/${id}.json`) : null; } catch { text = null; }
    return text ? { ok: true, status: 200, json: async () => JSON.parse(text) }
      : { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['840', '124', '484', '214', '862'],
    settings: { sport: 'baseball', layer: 'nations', scope: 'CONCACAF', clubScope: 'domestic:mlb', role: 'spectator', seed: '11' } });
  // The fixture stubs the opening; the campaign's real one names its theatre.
  f.app.opening = B.App.prototype.opening;
  try { return await fn(f); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}
const modelOf = app => buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), domestic: app.domesticStatus(), season: app.seasonStatus() });

test('the Season choice lists 1901 to 2017 after MLB The Show\'s seasons, and a 1961 clubs campaign plays on the map of 1961 and resumes', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'baseball');
    // Nations: the seasons with nations, back to 1959, then 1945 and 1944; clubs: every season, back to 1901.
    const labels = () => modelOf(app).season.options.slice(-3).map(option => option.label);
    assert.deepEqual(labels(), ['1959 · Computed from WAR, end of 1959', '1945 · Computed from WAR, end of 1945', '1944 · Computed from WAR, end of 1944']);
    assert.match(modelOf(app).season.note, /1901–2017 are computed/);
    app.pickSetup('layer', 'clubs');
    assert.deepEqual(labels(), ['1903 · Computed from WAR, end of 1903', '1902 · Computed from WAR, end of 1902', '1901 · Computed from WAR, end of 1901']);
    app.pickSetup('dataSet', 'mlb-war-1961');
    assert.equal(app.state.setup.clubScope, 'domestic:mlb1961');
    time.advance(200);
    await Promise.all([app.loadCountry('mlb1961'), app.loadSet('mlb-war-1961')]);
    await settle();
    assert.equal(app.domesticStatus().state, 'ready');
    assert.equal(app.seasonStatus().state, 'ready');
    const doc = seasonFile(1961);
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.clubScope, st.settings.dataSet, st.settings.dataVersion, st.settings.dataSeason],
      ['domestic:mlb1961', 'mlb-war-1961', doc.version, '1961']);
    assert.equal(st.campaignName, 'Baseball 1961 · MLB · USA and Canada');
    // It plays 1961's rules (docs/design/baseball.md, "Rules by era"): extra innings as the ninth, twelve of them.
    const sport = app.sport();
    const rules = sport.prepareMatch(st.teams['mlb-new-york-yankees'], st.teams['mlb-detroit-tigers']).rules;
    assert.deepEqual([sport.simulationVersion, rules.runner, rules.maxExtra], [3, false, 12]);
    assert.deepEqual(Object.keys(st.teams).sort(), doc.clubs.map(club => club.id).sort());
    const yankees = st.teams['mlb-new-york-yankees'];
    assert.ok(yankees.squad.some(p => p.name === 'Roger Maris') && yankees.squad.some(p => p.name === 'Mickey Mantle'));
    assert.equal(app.territoryName(st.teams['mlb-los-angeles-angels'].home), 'Los Angeles (Angels)');
    assert.equal(app.territoryName(st.teams['mlb-washington-senators-1961'].home), 'Washington');
    // The save holds every player as played, so it resumes without the season file, on the map of 1961 and no other.
    const text = items.get(SAVE_KEY);
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams));
    B.clearFootballSetCache();
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.deepEqual([app.state.settings.clubScope, app.state.settings.dataSet], ['domestic:mlb1961', 'mlb-war-1961']);
    assert.equal(app.sport(), sport, 'the resumed campaign plays the same rules');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    const edited = edit => { const data = JSON.parse(text); edit(data.settings); if (data.initialSettings) edit(data.initialSettings); return JSON.stringify(data); };
    const map1962 = CLUB_MAPS.find(entry => entry.id === 'mlb1962').version;
    assert.throws(() => parseCampaign(edited(s => { s.clubScope = 'domestic:mlb1962'; s.domesticVersion = map1962; })), /Campaign data set is invalid/);
    assert.throws(() => parseCampaign(edited(s => { s.dataSeason = '1962'; })), /Campaign data set is invalid/);
  });
  // A challenge link reaches back to 1901, and no further.
  assert.deepEqual(readChallenge('?sport=baseball&season=mlb-war-1901').ignored, []);
  assert.deepEqual(readChallenge('?sport=baseball&season=mlb-war-1900').ignored, ['season']);
});

// Tennis's earlier seasons (docs/design/tennis.md, "Earlier seasons"): Tennis Abstract's own year-end Elo reports for
// 2016-2025 and Elo computed from Jeff Sackmann's match results by Tennis Abstract's method for 1973-2015, and for
// 1923-1972 by a second run warmed up on his amateur file ("Before 1973"; no season of 1940-1945, when the cup was not
// played), built from committed snapshots; the Davis Cup's nations of each season (Czechoslovakia, the Soviet Union,
// Yugoslavia, West Germany on today's map, Germany whole and British India before them, South Africa barred) and the
// cup's singles players listed with them ("Nations of the cup"); the per-season shift that keeps the best at 99; the
// method's checks against every list Tennis Abstract published and the seasons before 1973 against the published top
// tens; the loader and the running App choosing, launching and resuming a season.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SAVE_KEY } from '../src/config.js';
import { BUILT_IN_TENNIS_SEASONS } from '../src/data/tennisSeasons.js';
import { HISTORIC_NATIONS, HOME_NATIONS, NATIONS, makeRng, buildTeam } from '../src/data/teams.js';
import { BUILT_IN_SETS, builtInSeasonOf, decodeFootballSet, fieldedNations, seasonSport, setHasClubs, setHasNations, setSportOf, sportOf } from '../src/engine/footballSets.js';
import { parseCampaign } from '../src/engine/storage.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { flagOfTheDay } from '../src/data/flagsOfTheDay.js';
import { namesOfTheDay } from '../src/data/namesOfTheDay.js';
import { readChallenge } from '../src/screens/setup/challenge.js';
import { gameRating } from './lib/tennis.mjs';
import { earlyLevelOf, rateMatches } from './lib/tennis-elo.mjs';
import { REGIONS, fitLevels, hostOf, regionOfCode, regionOffsets } from './lib/tennis-regions.mjs';
import { codeOfDay, nationOfDay, teamsOf } from './lib/tennis-seasons.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('scripts/data/tennis-seasons.json'));
const VALIDATION = JSON.parse(read('scripts/data/tennis-seasons/validation.json'));
const seasonFile = year => JSON.parse(read(`public/tennis/tennis-${year}.json`));
const snapshot = year => JSON.parse(read(`scripts/data/tennis-seasons/${year}.json`));
const squadNames = (doc, nation) => doc.nations[nation][2].map(([name]) => name);
// No season of 1940-1945: the Second World War stopped the cup (seasons.noCup).
const YEARS = Array.from({ length: 2025 - 1923 + 1 }, (_, i) => 2025 - i).filter(year => year < 1940 || year > 1945);
const EARLY = MANIFEST.method.early;

// ---------- building ----------

test('every season rebuilds byte for byte from its committed snapshot, and the snapshots from the pinned inputs', () => {
  assert.match(execFileSync(process.execPath, ['scripts/build-tennis-seasons.mjs', '--check'], { cwd: root, encoding: 'utf8' }),
    /Verified the 97 tennis seasons, their listing, attribution and audit byte for byte/);
  // The snapshots rebuild from the archive and the captures, cached in the ignored data-src/ (not on a fresh checkout).
  const cached = Object.keys(MANIFEST.archive.files).every(file => existsSync(`${root}/data-src/tennis-seasons/sackmann/${file}`))
    && MANIFEST.reports.every(report => existsSync(`${root}/data-src/tennis-seasons/wayback/elo_${report.capture}.html`))
    && MANIFEST.rankings.every(capture => existsSync(`${root}/data-src/tennis-seasons/wayback/rank_${capture.capture}.html`));
  if (cached) {
    assert.match(execFileSync(process.execPath, ['scripts/sync-tennis-seasons.mjs', '--check'], { cwd: root, encoding: 'utf8' }),
      /Verified the 97 tennis season snapshots and their validation byte for byte/);
  }
  for (const year of YEARS) {
    const data = snapshot(year);
    assert.equal(data.season, year);
    assert.equal(data.kind, year >= 2016 ? 'published' : 'computed');
    assert.equal(data.rated, data.players.length);
    assert.ok(data.players.every((row, i) => i === 0 || row[5] <= data.players[i - 1][5]), `${year} runs strongest first`);
    // The seasons before 1973 are the second run's: three counted matches each to 1967, ten from 1968, as from 1973;
    // the cup's singles players below it are listed too (method.cupSingles) and counted.
    const floor = year >= 1973 ? MANIFEST.method.activity : year >= 1968 ? EARLY.activity.open : EARLY.activity.amateur;
    if (data.kind === 'computed') assert.equal(data.players.filter(row => row[6] < floor).length, data.cupListed, `${year}: ${floor} counted matches each, or the cup`);
    assert.deepEqual([data.run, data.activity], [year < 1973 ? 'early' : undefined, floor]);
    assert.equal(new Set(data.players.map(row => row[0])).size, data.players.length, `${year}: no man listed twice`);
  }
  // Every input is pinned: the 108 files of Sackmann's archive (the amateur file among them) and the 19 captures.
  assert.equal(Object.keys(MANIFEST.archive.files).length, 108);
  assert.equal(MANIFEST.archive.files[EARLY.file], '2edfa7ab1a1d14fff924dd824ed261d6bb845d954f13b56699157c0262859912');
  assert.ok(Object.values(MANIFEST.archive.files).every(hash => /^[0-9a-f]{64}$/.test(hash)));
  assert.ok([...MANIFEST.reports, ...MANIFEST.rankings].every(entry => /^[0-9a-f]{64}$/.test(entry.sha256) && /^\d{14}$/.test(entry.capture)));
});

test('the built-in seasons run from 2025 back to 1923: Tennis Abstract\'s own lists, then Elo computed by its method', () => {
  assert.deepEqual(BUILT_IN_TENNIS_SEASONS.map(set => set.id), YEARS.map(year => `tennis-${year}`));
  assert.equal(builtInSeasonOf('tennis').season, '2026', 'the built-in season stays November 2026\'s');
  const label = year => BUILT_IN_TENNIS_SEASONS.find(set => set.year === year).label;
  assert.equal(label(2023), 'Tennis Abstract Elo, December 2023');
  assert.equal(label(2019), 'Tennis Abstract Elo, December 2019');
  assert.equal(label(2017), 'Tennis Abstract Elo, through the ATP Finals', 'the 2017 list never took in the Davis Cup final');
  assert.equal(label(1985), 'Elo from match results, end of 1985');
  assert.equal(label(1975), 'Elo from match results, end of 1975 (rough)', 'the 1970s are rougher, and say so');
  assert.equal(label(1970), 'Elo from match results, end of 1970 (rough)');
  assert.equal(label(1962), 'Amateur Elo, end of 1962 (rough)', 'before 1968 the amateurs alone, and rough');
  assert.equal(label(1923), 'Amateur Elo, end of 1923 (rough)', 'the first season of the cup\'s zones');
  for (let year = 1940; year <= 1945; year++) assert.ok(!BUILT_IN_TENNIS_SEASONS.some(set => set.year === year), `no cup in ${year}`);
  for (const listed of BUILT_IN_TENNIS_SEASONS) {
    assert.ok(listed.label.length <= 44, `${listed.id}'s label is short`);
    const set = BUILT_IN_SETS.find(entry => entry.id === listed.id);
    assert.deepEqual(set, listed, `${listed.id} is listed as built`);
    assert.equal(setSportOf(set.id), 'tennis');
    assert.ok(setHasNations(set.id) && !setHasClubs(set.id), 'nations only');
    assert.equal(seasonFile(set.year).version, listed.version);
  }
});

// ---------- the seasons ----------

test('every season decodes: two to five men a nation, each his source\'s Elo on the game\'s scale, shifted so the best is 99', () => {
  for (const year of YEARS) {
    const doc = seasonFile(year);
    const set = decodeFootballSet(doc, doc.id);
    assert.deepEqual([set.meta.year, set.meta.season, doc.clubs.length], [year, String(year), 0]);
    const shift = doc.source.shift ?? 0;
    const squads = Object.values(doc.nations).map(([, , squad]) => squad);
    for (const squad of squads) {
      assert.ok(squad.length >= 2 && squad.length <= 5);
      for (const [, pos, rating, source] of squad) {
        assert.equal(pos, 'SGL');
        assert.equal(rating, gameRating(source.rawRating) - shift, `${year}: ${source.id} is his Elo on the game's scale`);
        assert.equal(source.rawScale, 'Elo');
      }
    }
    const best = Math.max(...squads.flat().map(([, , rating]) => rating));
    assert.ok(best <= 99, `${year}: nobody over 99`);
    if (shift) assert.equal(best, 99, `${year}: a shifted season's best is 99`);
    assert.ok(HOME_NATIONS.every(home => doc.territory.merged[home] === '826'), 'Great Britain plays as one');
    assert.equal(doc.coverage.nations, Object.keys(doc.nations).length);
    assert.equal(doc.source.licence, 'CC BY-NC-SA 4.0');
    if (year >= 2016) {
      assert.equal(doc.source.edition, 'Tennis Abstract Elo');
      assert.match(doc.source.url, /^https:\/\/web\.archive\.org\/web\/\d{14}\/https?:\/\/tennisabstract\.com\/reports\/atp_elo_ratings\.html$/);
    } else {
      assert.deepEqual([doc.source.edition, doc.source.computed], ['Elo from match results', true]);
      assert.equal(!!doc.source.rough, year <= 1979);
      assert.equal(!!doc.source.amateurs, year <= 1967);
      assert.match(doc.source.method, year < 1973 ? /warmed up on Jeff Sackmann's majors and Davis Cup results of 1877-1967/ : /^Tennis Abstract's published Elo method \(/);
    }
  }
});

test('ratings over 99 shift their whole season, the Elo kept: Borg\'s 2466 is 99 in 1980, Djokovic\'s 2508 in 2016', () => {
  const borg = seasonFile(1980).nations['752'][2][0];
  assert.deepEqual([borg[0], borg[2], borg[3].rawRating], ['Bjorn Borg', 99, 2466.2]);
  assert.equal(seasonFile(1980).source.shift, 4, 'four points: 103 down to 99');
  assert.equal(gameRating(2466.2), 103);
  const novak = seasonFile(2016).nations['688'][2][0];
  assert.deepEqual([novak[0], novak[2], novak[3].rawRating, seasonFile(2016).source.shift], ['Novak Djokovic', 99, 2508.1, 5]);
  assert.equal(seasonFile(1985).source.shift, undefined, 'a season whose best is 99 or less keeps its ratings');
  // Every season over 99 is in the audit.
  const audit = JSON.parse(read('docs/design/tennis-seasons-audit.json'));
  assert.deepEqual(audit.shifted.map(line => Number(line.slice(0, 4))), YEARS.filter(year => seasonFile(year).source.shift));
});

test('the 1980s Davis Cup: Czechoslovakia holds Slovakia\'s land with Lendl, West Germany has Becker, South Africa is barred', () => {
  const doc = seasonFile(1985);
  assert.equal(doc.territory.merged['703'], '203', 'Slovakia starts in Czechoslovakia\'s empire');
  assert.ok(!doc.nations['703'] && !doc.territory.inactive.includes('703'));
  assert.equal(squadNames(doc, '203')[0], 'Ivan Lendl', 'Lendl played for Czechoslovakia, though the player file lists him as American');
  assert.ok(squadNames(doc, '203').includes('Miloslav Mecir'));
  assert.equal(squadNames(doc, '276')[0], 'Boris Becker');
  for (const shape of ['191', '705', '070', '807', '499', 'KOS']) assert.equal(doc.territory.merged[shape], '688', `${shape} is Yugoslavia's in 1985`);
  // South Africa is barred from 1979 until 1992: its men play for nobody, its land is neutral.
  assert.ok(!doc.nations['710'] && doc.territory.inactive.includes('710'));
  const all = year => Object.values(seasonFile(year).nations).flatMap(([, , squad]) => squad.map(([name]) => name));
  assert.ok(!all(1980).includes('Johan Kriek') && !all(1980).includes('Kevin Curren'), 'Kriek and Curren were South African then');
  assert.ok(squadNames(seasonFile(1978), '710').includes('Johan Kriek'), 'and played for South Africa before the ban');
  assert.ok(all(1985).includes('Kevin Curren') && squadNames(seasonFile(1985), '840').includes('Kevin Curren'), 'an American from 1985');
  assert.ok(seasonFile(1993).nations['710'], 'back in 1993');
  // The Soviet Union holds the other republics while it fields a team; in 1992 the CIS holds all but the Baltic states
  // and Georgia, and Croatia plays alone.
  const ussr = seasonFile(1990);
  assert.ok(ussr.nations['643'] && ['804', '112', '233', '428', '440', '268'].every(shape => ussr.territory.merged[shape] === '643'));
  const cis = seasonFile(1992);
  assert.equal(cis.territory.merged['804'], '643');
  assert.ok(['233', '428', '440', '268'].every(shape => cis.territory.merged[shape] === undefined));
  assert.equal(squadNames(cis, '191')[0], 'Goran Ivanisevic');
  assert.equal(squadNames(seasonFile(1990), '688').includes('Goran Ivanisevic'), true, 'a Yugoslav in 1990');
  assert.equal(seasonFile(1993).territory.merged['703'], undefined, 'Slovakia plays alone from 1993');
  // FR Yugoslavia, barred 1993-1995, then Serbia and Montenegro holding Montenegro and Kosovo to 2006, Kosovo alone from 2008.
  assert.ok(!seasonFile(1994).nations['688']);
  assert.equal(seasonFile(2006).territory.merged['499'], '688');
  assert.equal(seasonFile(2007).territory.merged['KOS'], '688');
  assert.equal(seasonFile(2008).territory.merged['KOS'], undefined);
  assert.equal(squadNames(seasonFile(2005), '688')[0], 'Novak Djokovic');
});

test('a man plays for the nation of his day: Davis Cup ties first, then succession and the documented fixes', () => {
  const rules = MANIFEST.nations;
  assert.equal(codeOfDay('SVK', 1985, 'SVK', rules), 'TCH');
  assert.equal(codeOfDay('YUG', 1993, 'CRO', rules), 'CRO', 'Ivanisevic after Yugoslavia');
  assert.equal(codeOfDay('YUG', 1997, 'SRB', rules), 'FRY');
  assert.equal(codeOfDay('TCH', 1993, 'USA', rules), 'USA', 'an emigrant keeps his country');
  assert.equal(codeOfDay('URS', 1992, 'UKR', rules), 'CIS');
  assert.equal(codeOfDay('GER', 1989, 'GER', rules), 'FRG');
  assert.equal(codeOfDay('GDR', 1985, 'GDR', rules), 'GDR', 'East Germany fielded no Davis Cup team');
  const lendl = { id: '100656', ioc: 'USA', davisCup: new Map([[1985, new Map([['TCH', 4]])]]) };
  assert.deepEqual(nationOfDay(lendl, 1988, rules), { code: 'TCH', how: 'davis-cup' });
  assert.deepEqual(nationOfDay(lendl, 1992, rules), { code: 'USA', how: 'player-file' }, 'seven seasons on, his own country');
  assert.deepEqual(nationOfDay({ id: '100532', ioc: 'USA' }, 1981, rules), { code: 'RSA', how: 'fix' }, 'Johan Kriek');
  assert.deepEqual(nationOfDay({ id: '102257', ioc: 'GBR' }, 1994, rules), { code: 'CAN', how: 'fix' }, 'Greg Rusedski');
  // The snapshots say where each nation came from.
  const hows = new Set(YEARS.flatMap(year => snapshot(year).players.map(row => row[3].replace(/ \d{4}-\d{2}-\d{2}$/, ''))));
  assert.deepEqual([...hows].sort(), ['davis-cup', 'fix', 'player-file', 'rankings']);
  // A nation needs two rated men; a nation of one and a barred one field nobody.
  const { nations, left } = teamsOf([{ name: 'A', elo: 2000, nation: '710' }, { name: 'B', elo: 1900, nation: '710' }, { name: 'C', elo: 1800, nation: '040' }], 1985, rules);
  assert.deepEqual([nations.length, left.barred.length, left.alone.length], [0, 2, 1]);
});

test('the published seasons are Tennis Abstract\'s own lists, each man under the country its rankings report gave him then', () => {
  const doc = seasonFile(2023);
  const [name, , rating, source] = doc.nations['688'][2][0];
  assert.deepEqual([name, rating, source.rawRating, source.snapshotDate, source.edition], ['Novak Djokovic', 93, 2226.7, '2023-12-25', 'Tennis Abstract Elo']);
  assert.equal(source.url, 'https://www.tennisabstract.com/cgi-bin/player.cgi?p=NovakDjokovic');
  // A key Tennis Abstract has since renamed is linked by its current one.
  const stan = seasonFile(2016).nations['756'][2].find(([who]) => who === 'Stanislas Wawrinka');
  assert.deepEqual([stan[3].id, stan[3].url], ['ta:StanWawrinka', 'https://www.tennisabstract.com/cgi-bin/player.cgi?p=StanWawrinka']);
  // Alejandro Tabilo played for Canada in 2019, for Chile afterwards.
  const tabilo = year => snapshot(year).players.find(row => row[0] === 'AlejandroTabilo')?.[2];
  assert.equal(tabilo(2019), 'CAN');
  assert.equal(tabilo(2023), 'CHI');
  // The list keeps the men with ten counted matches in the season, as the computed seasons do.
  const data = snapshot(2018);
  assert.equal(data.listed, data.rated + data.left.length);
  assert.ok(data.left.every(([, , why]) => /counted matches|not in the match files/.test(why)));
});

test('the method reproduces Tennis Abstract: its own lists, its season and career peaks', () => {
  const { fit, published } = VALIDATION;
  assert.ok(Math.abs(fit.meanDiff) < 5 && fit.rms < 20, `1973-2000 targets: mean ${fit.meanDiff}, rms ${fit.rms}`);
  // The same engine with the method Tennis Abstract used until 2018 reproduces its 2016 and 2017 lists.
  for (const year of [2016, 2017]) {
    assert.ok(published[year].v1.top100.r > 0.99 && published[year].v1.top100.meanAbsDiff < 10, `${year}: ${JSON.stringify(published[year].v1.top100)}`);
  }
  for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) {
    const { top100, topTenShared, listed } = published[year].current;
    assert.ok(top100.r > 0.95 && top100.slope > 0.85 && top100.slope < 1.1, `${year}: ${JSON.stringify(top100)}`);
    assert.ok(topTenShared >= 8, `${year}: ${topTenShared} of the top ten`);
    if (year >= 2020) assert.ok(listed.both / listed.published > 0.98, `${year}: the same men listed`);
  }
});

// ---------- before 1973 ----------

test('before 1973 the amateurs alone: the professionals are missing until 1968, then back, Laver first in 1968-1970', () => {
  const ids = year => new Set(snapshot(year).players.map(row => row[0]));
  // Rosewall (100016) turned professional in 1957, Laver (100029) in 1963: the amateur file has no match of theirs.
  for (let year = 1960; year <= 1967; year++) assert.ok(!ids(year).has('100016'), `Rosewall is not an amateur in ${year}`);
  for (let year = 1963; year <= 1967; year++) assert.ok(!ids(year).has('100029'), `Laver is not an amateur in ${year}`);
  assert.equal(snapshot(1962).players[0][1], 'Rod Laver', 'the amateur Grand Slam year');
  assert.equal(snapshot(1965).players[0][1], 'Roy Emerson');
  // Open tennis: the professionals come back with their last amateur ratings, uncharged for the years away.
  for (const id of ['100029', '100016', '100005']) assert.ok(ids(1968).has(id), `${id} plays in 1968`);
  for (const year of [1968, 1969, 1970]) assert.equal(snapshot(year).players[0][1], 'Rod Laver', `Laver first at the end of ${year}, as Tennis Abstract has him`);
  assert.equal(snapshot(1972).players[0][1], 'Ilie Nastase');
  // Ratings on today's scale, no season over 99.
  for (let year = 1960; year <= 1972; year++) assert.equal(seasonFile(year).source.shift, undefined, `${year} needs no shift`);
});

test('before 1973 each man once: the amateur file\'s duplicate ids are merged, each pair checked', () => {
  const { items } = EARLY.aliases;
  assert.ok(items.length >= 200);
  const from = new Set(items.map(([id]) => id));
  assert.equal(from.size, items.length, 'no id merged twice');
  for (const [merged, kept, name, rule, kind] of items) {
    assert.notEqual(merged, kept);
    assert.ok(!from.has(kept), `${name}: no chain`);
    assert.match(rule, /^(name|initial|born|hand: .+)$/);
    assert.ok(['davis-cup', 'open-era'].includes(kind));
  }
  // Edison Mandarino's Davis Cup id joins Jose Edison Mandarino's: Brazil names him once.
  for (let year = 1960; year <= 1972; year++) assert.ok(!snapshot(year).players.some(row => row[0] === '109856'), `${year}`);
  assert.equal(squadNames(seasonFile(1967), '076').filter(name => /Mandarino/.test(name)).length, 1);
  // A surname spelt two ways is one man too: Julie Mayer ("Julius Mayer" in the 1961 ties, "Julian Mayers" at the majors)
  // and Andras Szikszay ("Szikszai" at the majors).
  assert.deepEqual(squadNames(seasonFile(1961), '710').filter(name => /Mayer/.test(name)), ['Julian Mayers']);
  assert.deepEqual(squadNames(seasonFile(1967), '348').filter(name => /Sziksza/.test(name)), ['Andras Szikszay']);
  // No nation lists two men of one first initial whose surnames are two letters or less apart: one man's two spellings.
  const plain = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/);
  const apart = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  // Two men of one event are two men (the aliases' note): Wheatley and Weakley, Coen and Doeg, Henkel and Denker, and
  // Malaysia's Sultan Aman Azman and Sharin Osman, who both played South Vietnam in 1965.
  const TWO_MEN = new Set(['113713 113738', '112864 114075', '112104 112638', '111073 125761']);
  for (const year of YEARS.filter(year => year <= 1972)) {
    const rows = snapshot(year).players;
    for (const [i, a] of rows.entries()) for (const b of rows.slice(i + 1)) {
      const [na, nb] = [plain(a[1]), plain(b[1])];
      if (a[2] !== b[2] || na[0][0] !== nb[0][0] || na.at(-1) === nb.at(-1) || Math.min(na.at(-1).length, nb.at(-1).length) < 4) continue;
      if (TWO_MEN.has([a[0], b[0]].sort().join(' '))) continue;
      assert.ok(apart(na.at(-1), nb.at(-1)) > 2, `${year}: ${a[1]} and ${b[1]} may be one man`);
    }
  }
  // Brothers stay two men.
  assert.ok(squadNames(seasonFile(1968), '208').includes('Torben Ulrich') && squadNames(seasonFile(1968), '208').includes('Jorgen Ulrich'));
});

test('before 1973 the Davis Cup nations of the day: South Africa barred 1970-1972, the Soviet Union from 1962, the fixes', () => {
  // South Africa was expelled from the 1970 cup and readmitted in 1973.
  for (const year of [1968, 1969]) assert.ok(seasonFile(year).nations['710'], `South Africa plays in ${year}`);
  const audit = JSON.parse(read('docs/design/tennis-seasons-audit.json')).seasons;
  for (const year of [1970, 1971, 1972]) {
    assert.ok(!seasonFile(year).nations['710'] && seasonFile(year).territory.inactive.includes('710'), `barred in ${year}`);
    const barred = audit.find(row => row.id === `tennis-${year}`).leftOut.barred;
    assert.ok(barred.includes('Cliff Drysdale (RSA)') && barred.includes('Bob Hewitt (RSA)'), `${year}: ${barred}`);
  }
  // The Soviet Union's first cup was 1962: Russia holds the other republics from then.
  assert.ok(!seasonFile(1960).nations['643'] && !seasonFile(1961).nations['643']);
  assert.ok(seasonFile(1962).nations['643'] && seasonFile(1962).territory.merged['804'] === '643');
  // Drobny played for Egypt, then Britain; Mulligan was Australian until Italy's team of 1968, Hewitt until 1967.
  const row = (year, id) => snapshot(year).players.find(entry => entry[0] === id);
  assert.deepEqual(row(1960, '112517').slice(2, 4), ['GBR', 'fix']);
  assert.ok(squadNames(seasonFile(1960), '826').includes('Jaroslav Drobny'));
  assert.deepEqual(row(1962, '100050').slice(2, 4), ['AUS', 'fix']);
  assert.deepEqual(row(1968, '100050').slice(2, 4), ['ITA', 'davis-cup']);
  assert.deepEqual(row(1962, '100040').slice(2, 4), ['AUS', 'fix']);
  assert.deepEqual(row(1967, '100040').slice(2, 4), ['RSA', 'davis-cup']);
  assert.deepEqual(squadNames(seasonFile(1962), '036'), ['Rod Laver', 'Neale Fraser', 'Roy Emerson', 'Martin Mulligan', 'Bob Hewitt']);
  // Cliff Letcher took up Austria's Davis Cup offer in November 1974: Australian in 1971, Austrian by the window from the
  // shipped 1973 on.
  assert.deepEqual(row(1971, '100265').slice(2, 4), ['AUS', 'fix']);
  assert.ok(!squadNames(seasonFile(1971), '040').includes('Cliff Letcher'));
  assert.deepEqual(row(1973, '100265').slice(2, 4), ['AUT', 'davis-cup']);
  // Czechoslovakia and Yugoslavia hold their land while they field a team, as from 1973.
  assert.equal(seasonFile(1968).territory.merged['703'], '203');
  assert.equal(seasonFile(1968).territory.merged['191'], '688');
});

test('from 1923 the cup\'s nations of their day: Germany whole, British India, Austria and Czechoslovakia gone with their states', () => {
  // Germany before its division holds East Germany's land, and Austria's after the Anschluss of 1938, as Germany.
  assert.equal(seasonFile(1930).territory.merged['278'], '276');
  assert.ok(seasonFile(1937).nations['040'] && !seasonFile(1938).nations['040'] && !seasonFile(1939).nations['040'], 'Austria to 1937');
  assert.equal(seasonFile(1938).territory.merged['040'], '276');
  assert.ok(seasonFile(1938).nations['203'] && !seasonFile(1939).nations['203'], 'Czechoslovakia occupied in 1939');
  assert.equal(namesOfTheDay('tennis', 1930)['276'], undefined, 'Germany, not yet West Germany');
  assert.equal(namesOfTheDay('tennis', 1955)['276'].name, 'West Germany');
  // British India holds Pakistan's and Bangladesh's land to 1946, Burma's to 1936.
  assert.deepEqual(['586', '050', '104'].map(id => seasonFile(1930).territory.merged[id]), ['356', '356', '356']);
  assert.deepEqual(['586', '050', '104'].map(id => seasonFile(1938).territory.merged[id]), ['356', '356', undefined]);
  // The Estonians of 1934 are Estonia's, not the Soviet Union's; Egypt is the United Arab Republic only from 1958.
  assert.ok(snapshot(1934).players.some(row => row[1] === 'Hugo Pukk' && row[2] === 'EST'));
  assert.equal(namesOfTheDay('tennis', 1955)['818'], undefined);
  assert.equal(namesOfTheDay('tennis', 1960)['818'].name, 'United Arab Republic');
  // The emigrants of the 1950s: Drobny played for Egypt, Falkenburg for the United States until 1948.
  const row = (year, id) => snapshot(year).players.find(entry => entry[0] === id);
  assert.deepEqual(row(1950, '112517').slice(2, 4), ['EGY', 'fix']);
  assert.deepEqual(row(1948, '113270').slice(2, 4), ['USA', 'fix']);
  // Each flies the flag of its day: the Kingdom of Yugoslavia's has no star; the United States' 48 stars, the Kingdom of
  // Italy, Spain's monarchy and Second Republic, the Red Ensigns of South Africa and India, the Republic of China.
  assert.deepEqual([namesOfTheDay('tennis', 1930)['688'].flagId, namesOfTheDay('tennis', 1955)['688'].flagId], ['FRY', 'YUG']);
  assert.deepEqual([['840', 1930], ['380', 1939], ['724', 1925], ['724', 1933], ['710', 1925], ['356', 1938], ['156', 1937], ['818', 1950],
    ['348', 1955], ['300', 1930]].map(([shape, year]) => flagOfTheDay(shape, year)),
  ['USA-1912', 'ITA-1861', 'ESP-1785', 'ESP-1931', 'RSA-1912', 'IND-1880', 'ROC', 'EGY-1922', 'HUN-1949', 'GRE-1822']);
  assert.deepEqual([flagOfTheDay('840', 1960), flagOfTheDay('380', 1950), flagOfTheDay('156', 1950)], ['USA-1959', null, null]);
});

test('the cup\'s singles players are listed too, and field a side only when it is no minnow\'s (Nations of the cup)', () => {
  const C = MANIFEST.method.cupSingles, T = MANIFEST.nations.cupTeams;
  assert.deepEqual([C.career, C.amateur, T.full, T.floor], [10, 0, 0, 58.5]);
  // Sweden's side of 1952 fields with Davidson, whom his cup's rubbers alone list; the Soviet Union's of 1966 too.
  const listed = (year, name) => snapshot(year).players.find(row => row[1] === name);
  assert.ok(listed(1952, 'Sven Davidson')[6] < EARLY.activity.amateur && squadNames(seasonFile(1952), '752').includes('Sven Davidson'));
  assert.ok(seasonFile(1966).nations['643']);
  // Each side left out is short of two men listed in full and below the floor; Luxembourg and Malaysia in 1966.
  const audit = JSON.parse(read('docs/design/tennis-seasons-audit.json')).seasons;
  for (const season of audit) for (const side of season.leftOut.smallSides ?? []) {
    const [, strength, full] = /^.+ ([\d.]+), (\d) listed in full/.exec(side);
    assert.ok(Number(full) < 2 && Number(strength) < T.floor, `${season.id}: ${side}`);
  }
  assert.ok(!seasonFile(1966).nations['442'] && !seasonFile(1966).nations['458']);
  // The cup's players reach back: about twenty nations a season before the war, as many as from 1960.
  for (const year of [1926, 1933, 1948, 1957]) assert.ok(Object.keys(seasonFile(year).nations).length >= 17, `${year}`);
});

test('the published seasons take the men their rule lists whom the list lacks, on the list\'s scale (publishedFill)', () => {
  for (let year = 2016; year <= 2025; year++) {
    const data = snapshot(year);
    assert.ok(data.fill.r > 0.9 && data.fill.pairs > 100, `${year}: ${JSON.stringify(data.fill)}`);
    assert.equal(data.filled.length, data.fill.rows);
    const ids = new Set(data.players.map(row => row[9]));
    assert.ok(data.filled.every(row => !ids.has(row[0])), `${year}: no man of the list filled again`);
  }
  assert.ok(snapshot(2018).fill.rows > 200, 'the list of 2018 kept only its top few hundred');
  const filled = Object.values(seasonFile(2018).nations).flatMap(([, , squad]) => squad).filter(([, , , source]) => source.computedElo != null);
  assert.ok(filled.length > 50 && filled.every(([, , , source]) => source.onScaleOf === 'Tennis Abstract Elo' && source.source === 'sackmann-elo'));
});

test('before 1973 the second run carries on as the first and agrees with the published top tens', () => {
  const { early, checks } = VALIDATION;
  assert.ok(Math.abs(early.fit.meanDiff) < 5 && early.fit.rms < 20, `1973-2000 targets: ${JSON.stringify(early.fit)}`);
  for (const [season, seam] of Object.entries(early.seam)) assert.ok(seam.meanAbsDiff < 5 && seam.n === 50, `${season}: ${JSON.stringify(seam)}`);
  // The Telegraph's ten (Myers's, Olliff's, Tingay's; Gillou's between them): about seven shared a season in each stretch.
  const { periods } = checks.topTens;
  assert.deepEqual(Object.keys(periods), ['1923-1939', '1946-1959', '1960-1967', '1968-1972']);
  for (const [stretch, period] of Object.entries(periods)) assert.ok(period.shared >= 6 && period.rho > 0.5, `${stretch}: ${JSON.stringify(period)}`);
  assert.deepEqual(Object.keys(checks.topTens.seasons), YEARS.filter(year => year <= 1972).reverse().map(String));
  // Tennis Abstract's own year ends: Laver first in each.
  for (const statement of checks.statements.yearEnd) assert.equal(statement.ours[0], 'Rod Laver 1', `${statement.season}`);
  // Nothing from the published lists is in a season file.
  assert.ok(!read('public/tennis/tennis-1962.json').includes('Tingay'));
});

// ---------- regions ----------

test('regions: every nation of the day belongs to one, by the IOC\'s continental associations, Europe split at the Iron Curtain', () => {
  assert.deepEqual(['GBR', 'ISR', 'TUR', 'TCH', 'URS', 'GEO', 'USA', 'MEX', 'IND', 'KAZ', 'AUS', 'RSA', 'EGY'].map(regionOfCode),
    ['W.Europe', 'W.Europe', 'W.Europe', 'E.Europe', 'E.Europe', 'E.Europe', 'N.America', 'L.America', 'Asia', 'Asia', 'Oceania', 'Africa', 'Africa']);
  assert.deepEqual([null, 'UNK', 'ITF'].map(regionOfCode), [null, null, null]);
  assert.throws(() => regionOfCode('XYZ'), /No region for the code XYZ/);
  // Every nation of every season, the published ones too, has one (an unknown code throws).
  for (const year of YEARS) for (const row of snapshot(year).players) regionOfCode(row[2]);
});

// A synthetic tour: two regions of players whose results follow their true strengths, each match { season, winner, loser, … }.
function syntheticTour({ seasons = 16, perSeason = 500, between = 0.1, weaker = 120, seed = 7 } = {}) {
  const rng = makeRng(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const players = Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, region: i % 2 ? 'Asia' : 'W.Europe', code: i % 2 ? 'IND' : 'FRA',
    strength: normal() * 100 - (i % 2 ? weaker : 0), from: 1940 + Math.floor(rng() * seasons) }));
  const matches = [];
  for (let season = 1940; season < 1940 + seasons; season++) {
    const active = players.filter(p => p.from <= season);
    for (let i = 0; i < perSeason; i++) {
      const a = active[Math.floor(rng() * active.length)];
      const pool = active.filter(p => p !== a && (rng() < between ? p.region !== a.region : p.region === a.region));
      if (!pool.length) continue;
      const b = pool[Math.floor(rng() * pool.length)];
      const aWins = rng() < 1 / (1 + 10 ** ((b.strength - a.strength) / 400));
      const [w, l] = aWins ? [a, b] : [b, a];
      matches.push({ season, date: season * 10000 + 101 + Math.floor(i / 50), event: `${season}-${Math.floor(i / 50)}`, eventName: 'Synthetic Open', level: 'G',
        round: 10, num: i, file: 2, row: i, winner: w.id, loser: l.id, winnerName: w.id, loserName: l.id, why: null });
    }
  }
  const byId = new Map(players.map(p => [p.id, p]));
  return { matches, byId, originOf: id => ({ region: byId.get(id).region, nation: byId.get(id).code }) };
}
const SYNTHETIC_METHOD = { k: { numerator: 250, offset: 6, exponent: 0.4 }, start: { tour: 1450, amateur: 1345 }, layoff: null, files: 'all' };

test('a newcomer of the amateur sources starts at his region\'s level plus his nation\'s, from its first season, at its levels only', () => {
  const at = (season, winner, loser, file = 2) => ({ season, date: season * 10000 + 601, event: `${season}`, eventName: 'X', level: 'G', round: 10, num: 1,
    file, row: 0, winner, loser, winnerName: winner, loserName: loser, why: null });
  const regions = { levels: ['amateur'], from: 1950, region: { Asia: -100 }, nation: { IND: 50, FRA: 30 } };
  const origin = { a: { region: 'Asia', nation: 'IND' }, b: { region: 'W.Europe', nation: 'FRA' }, c: { region: 'Asia', nation: 'JPN' },
    d: { region: 'Asia', nation: 'IND' }, e: { region: 'Asia', nation: 'IND' } };
  const first = new Map();
  rateMatches([at(1949, 'd', 'b'), at(1950, 'a', 'c'), at(1968, 'e', 'b', 0)], { ...SYNTHETIC_METHOD, start: { ...SYNTHETIC_METHOD.start, regions } },
    { levelOf: earlyLevelOf, originOf: id => origin[id], before: (m, w, l) => {
      if (!first.has(m.winner)) first.set(m.winner, w.elo);
      if (!first.has(m.loser)) first.set(m.loser, l.elo);
    } });
  // d and b before 1950: the common start; a: Asia's and India's levels; c: Asia's, Japan has none; e: an open-era newcomer.
  assert.deepEqual(Object.fromEntries(first), { d: 1345, b: 1345, a: 1345 - 100 + 50, c: 1345 - 100, e: 1450 });
  assert.throws(() => rateMatches([at(1950, 'a', 'c')], { ...SYNTHETIC_METHOD, start: { ...SYNTHETIC_METHOD.start, regions } }, { levelOf: earlyLevelOf }), /originOf/);
});

test('the likelihood carries each rating\'s derivative in the levels: its gradient is the log-likelihood\'s slope', () => {
  const { matches, originOf } = syntheticTour({ seasons: 6, perSeason: 300 });
  const llAt = (asia, ind) => rateMatches(matches, { ...SYNTHETIC_METHOD, start: { ...SYNTHETIC_METHOD.start,
    regions: { levels: ['amateur'], region: { Asia: asia }, nation: { IND: ind } } } },
  { levelOf: earlyLevelOf, originOf, likelihood: { regions: ['Asia', 'W.Europe'], nations: ['IND'], score: m => m.season >= 1942 } }).likelihood;
  const at = llAt(-40, 10);
  const h = 0.5;
  const slopeAsia = (llAt(-40 + h, 10).ll - llAt(-40 - h, 10).ll) / (2 * h), slopeInd = (llAt(-40, 10 + h).ll - llAt(-40, 10 - h).ll) / (2 * h);
  assert.ok(Math.abs(at.grad[0] - slopeAsia) < 1e-6 && Math.abs(at.grad[2] - slopeInd) < 1e-6, JSON.stringify([at.grad, slopeAsia, slopeInd]));
  assert.ok(at.info[0][0] > 0 && at.newcomers.Asia > 100 && at.newcomers.Asia === at.newcomers['nation:IND'], JSON.stringify(at.newcomers));
});

test('the fit finds a weaker region\'s level, and the measure finds its players overrated without it and not with it', () => {
  // Asia's players are 120 Elo weaker on average, a tenth of their matches against the others, and start where everyone
  // does: Elo leaves them high against the others.
  const { matches, originOf, byId } = syntheticTour();
  const code = id => byId.get(id).code;
  const rowsOf = method => {
    const rows = [];
    rateMatches(matches, method, { levelOf: earlyLevelOf, originOf, before: (m, w, l) => {
      if (m.season >= 1948) rows.push({ level: 'A', eventName: 'X', we: w.elo, le: l.elo, wc: code(m.winner), lc: code(m.loser) });
    } });
    return rows;
  };
  const without = regionOffsets(rowsOf(SYNTHETIC_METHOD)).regions;
  assert.ok(without.Asia.elo < -3 * without.Asia.se && without.Asia.elo < -20, JSON.stringify(without));
  const start = { ...SYNTHETIC_METHOD.start, regions: { levels: ['amateur'], region: {}, nation: {} } };
  const fitted = fitLevels(matches, { ...SYNTHETIC_METHOD, start }, { levelOf: earlyLevelOf, originOf, score: () => true, nations: [] });
  const gap = fitted.region.Asia - fitted.region['W.Europe'];
  assert.ok(gap < -60 && gap > -200, `Asia ${Math.round(gap)} Elo under Western Europe`);
  // The levels average zero over the newcomers (150 a region here).
  assert.ok(Math.abs(fitted.region.Asia + fitted.region['W.Europe']) < 1, JSON.stringify(fitted.region));
  const withLevels = regionOffsets(rowsOf({ ...SYNTHETIC_METHOD, start: { ...start, regions: { ...start.regions, region: fitted.region } } })).regions;
  assert.ok(Math.abs(withLevels.Asia.elo) < Math.abs(without.Asia.elo) / 2, `${without.Asia.elo} → ${withLevels.Asia.elo}`);
  // The measure's home edge: a cup tie's first-named side, a major's host.
  assert.deepEqual([hostOf({ level: 'D', eventName: 'Davis Cup EUR R1: AUT vs FIN' }), hostOf({ level: 'G', eventName: 'Wimbledon' }), hostOf({ level: 'A', eventName: 'Rome' })],
    [{ kind: 'cup', code: 'AUT' }, { kind: 'major', code: 'GBR' }, null]);
});

test('before 1973 the newcomers of 1946-1967 start at their region\'s and nation\'s level: Asia\'s men no longer far above their results', () => {
  const R = EARLY.start.regions;
  assert.deepEqual([R.levels, R.from, R.fit], [['amateur'], 1946, { seasons: [1946, 1967], judged: [1960, 1967], sigma: 150, tau: 100 }]);
  assert.deepEqual(Object.keys(R.region).sort(), [...REGIONS].sort());
  assert.ok([...Object.values(R.region), ...Object.values(R.nation)].every(level => Number.isInteger(level) && level % 5 === 0), 'rounded to five points');
  // The men of Asia's Davis Cup zone (India excepted) and the small nations of Europe start lowest; Sweden's, Italy's, India's highest.
  assert.ok(R.region.Asia < -100 && R.nation.TUR < -150 && R.nation.LUX < -150 && R.nation.SWE > 150 && R.nation.ITA > 150 && R.nation.IND > 150);
  // The listed men of 1960-1967 against the other regions' (each match by the Elo before it): Asia's won as though 120 Elo
  // weaker than their Elo; with the levels a third of that is gone, and every other region is within 30 Elo.
  const { without, with: after } = VALIDATION.early.regions['1960-1967'];
  assert.ok(without.regions.Asia.elo < -100 && without.regions.Asia.elo < -3 * without.regions.Asia.se, JSON.stringify(without.regions.Asia));
  assert.ok(after.regions.Asia.elo > without.regions.Asia.elo + 30, `${without.regions.Asia.elo} → ${after.regions.Asia.elo}`);
  for (const [region, offset] of Object.entries(after.regions)) if (region !== 'Asia') assert.ok(Math.abs(offset.elo) < 30, `${region}: ${JSON.stringify(offset)}`);
  assert.ok(Object.values(VALIDATION.early.regions['1968-1972'].with.regions).every(offset => Math.abs(offset.elo) < 25), 'the open era\'s first seasons');
  // The minnows fall: Luxembourg's two men of 1965 under Belgium's.
  assert.ok(seasonFile(1965).nations['442'][0] < seasonFile(1965).nations['056'][0]);
});

test('the computed seasons of 1973-2015 put every region within 15 Elo of the others, and Tennis Abstract\'s lists agree by region', () => {
  const { eras, published } = VALIDATION.regions;
  assert.deepEqual(Object.keys(eras), ['1973-1979', '1980-1989', '1990-1999', '2000-2009', '2010-2015']);
  for (const [era, fit] of Object.entries(eras)) {
    for (const [region, offset] of Object.entries(fit.regions)) assert.ok(Math.abs(offset.elo) < 15, `${era} ${region}: ${JSON.stringify(offset)}`);
    // The Davis Cup's hosts win more than Elo expects, by about 80 Elo.
    assert.ok(fit.home.cup.elo > 50, `${era}: ${JSON.stringify(fit.home)}`);
  }
  // 2016-2025: the computed Elo less Tennis Abstract's of the same men, region by region, about the overall difference.
  assert.equal(published.n > 3000, true);
  for (const [region, { n, diff }] of Object.entries(published.regions)) if (n >= 100) assert.ok(Math.abs(diff) < 8, `${region}: ${diff}`);
});

test('the loader refuses a tennis season that is not the builder\'s', () => {
  const doc = seasonFile(1985);
  const broken = edit => { const copy = JSON.parse(JSON.stringify(doc)); edit(copy); return () => decodeFootballSet(copy, copy.id); };
  assert.throws(broken(d => { d.season = '1984/85'; }), /season "1984\/85" must be "1985"/);
  assert.throws(broken(d => { d.nations['203'][2] = d.nations['203'][2].slice(0, 1); }), /two to five players/);
  assert.throws(broken(d => { d.nations['203'][2].reverse(); }), /strongest first/);
  assert.throws(broken(d => { d.clubs = [{}]; }), /nations only/);
  assert.throws(broken(d => { delete d.territory.merged.SCO; }), /home nations/);
  assert.throws(broken(d => { d.territory.inactive.pop(); }), /every nation the season neither lists nor merges/);
  assert.throws(broken(d => { d.source.rawScale = 99; }), /rawScale must be "Elo"/);
});

test('a season binds tennis to its nations; its fielded nations are the Davis Cup\'s of the day', () => {
  const set = decodeFootballSet(seasonFile(1985), 'tennis-1985');
  const sport = seasonSport(set);
  assert.deepEqual([sport.id, sport.dataSet, sport.dataSeason, sport.nationsOnly], ['tennis', 'tennis-1985', '1985', true]);
  const fielded = fieldedNations(sport);
  assert.deepEqual(fielded.slice().sort(), Object.keys(set.rosters).sort());
  assert.ok(!fielded.includes('703') && !fielded.includes('710'));
  const czechs = buildTeam('203', makeRng(1985), sport);
  assert.deepEqual(czechs.squad.map(player => player.name), set.rosters['203'][2].map(([name]) => name));
  assert.equal(sportOf({ sport: 'tennis', layer: 'nations', dataSet: 'tennis-1985' }), null, 'until it has loaded');
  // Every nation of today's map; East Germany (HISTORIC_NATIONS) never played the Davis Cup or the Fed Cup.
  assert.equal(Object.keys(NATIONS).length - HISTORIC_NATIONS.length, set.territory.inactive.length + Object.keys(set.territory.merged).length + fielded.length);
});

// ---------- the running App ----------

const B = await bundleComponents({
  App: 'src/App.jsx',
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

// Czechia, Slovakia, the United States, Sweden, Germany and South Africa, unless a test names its own map.
async function withApp(fn, ids = ['203', '703', '840', '752', '276', '710']) {
  const calls = [];
  const fetch = async url => {
    calls.push(String(url));
    const [, id] = String(url).match(/^\/tennis\/(tennis-\d{4})\.json$/) || [];
    let text = null;
    try { text = id && read(`public/tennis/${id}.json`); } catch { text = null; }
    return text ? { ok: true, status: 200, json: async () => JSON.parse(text) }
      : { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids,
    settings: { sport: 'tennis', layer: 'nations', scope: 'world', role: 'spectator', seed: '11' } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn({ ...f, calls }); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}
const modelOf = app => buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), domestic: app.domesticStatus(), season: app.seasonStatus() });

test('tennis\'s Season choice lists 2026 and the 97 earlier seasons, newest first', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('sport', 'tennis');
    const model = modelOf(app);
    assert.deepEqual(model.season.options.map(option => option.name), ['2026', ...YEARS.map(String)]);
    assert.equal(model.season.options[1].label, '2025 · Tennis Abstract Elo, December 2025');
    assert.equal(model.season.options.find(option => option.name === '1973').label, '1973 · Elo from match results, end of 1973 (rough)');
    assert.equal(model.season.options.at(-1).label, '1923 · Amateur Elo, end of 1923 (rough)');
    assert.match(model.season.note, /back to 1923, none for 1940–1945; 1923–1979 rough; before 1968 the amateurs' majors and Davis Cup only/);
    app.pickSetup('dataSet', 'tennis-1985');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', 'tennis-1985']);
    time.advance(200);
    await app.loadSet('tennis-1985');
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    assert.equal(modelOf(app).canLaunch, true);
    app.pickSetup('sport', 'baseball');
    assert.equal(app.state.setup.dataSet, null, 'a season stays with its sport');
  });
});

test('a season launches with that year\'s nations, Slovakia in Czechoslovakia\'s empire, and resumes as it was played', async () => {
  await withApp(async ({ app, time, items, calls }) => {
    app.pickSetup('sport', 'tennis');
    app.pickSetup('scope', 'world');
    app.pickSetup('dataSet', 'tennis-1985');
    time.advance(200);
    await app.loadSet('tennis-1985');
    await settle();
    const doc = seasonFile(1985);
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.layer, st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason],
      ['nations', 'tennis-1985', doc.version, 1985, '1985']);
    assert.ok(calls.includes('/tennis/tennis-1985.json'));
    assert.deepEqual(st.teams['203'].squad.map(player => player.name), squadNames(doc, '203'), 'Lendl\'s Czechoslovakia');
    assert.ok(st.teams['203'].squad.every(player => player.sourceInfo.edition === 'Elo from match results' && !player.gen));
    assert.ok(!st.teams['703'] && st.own['703'] === '203', 'Slovakia starts in Czechoslovakia\'s empire');
    assert.ok(!st.teams['710'] && !('710' in st.own), 'South Africa is barred: neutral land');
    assert.deepEqual(st.aliveIds.slice().sort(), Object.keys(doc.nations).sort(), 'the 27 nations of 1985');
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'the squads come back exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(app.state.own['703'], '203');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    const edited = edit => { const data = JSON.parse(items.get(SAVE_KEY)); edit(data.settings); if (data.initialSettings) edit(data.initialSettings); return JSON.stringify(data); };
    assert.throws(() => parseCampaign(edited(s => { s.dataSeason = '1984/85'; })), /Campaign data set is invalid/);
    assert.throws(() => parseCampaign(edited(s => { s.layer = 'clubs'; })), /Campaign data set is invalid|layer/i);
  });
});

test('an amateur season launches with its Davis Cup nations, the Soviet Union holding its republics, and resumes', async () => {
  await withApp(async ({ app, time, items, calls }) => {
    app.pickSetup('sport', 'tennis');
    app.pickSetup('scope', 'world');
    app.pickSetup('dataSet', 'tennis-1962');
    time.advance(200);
    await app.loadSet('tennis-1962');
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    const doc = seasonFile(1962);
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason], ['tennis-1962', doc.version, 1962, '1962']);
    assert.ok(calls.includes('/tennis/tennis-1962.json'));
    assert.deepEqual(st.teams['036'].squad.map(player => player.name), squadNames(doc, '036'), 'Laver\'s Australia');
    assert.ok(st.teams['036'].squad.every(player => player.sourceInfo.edition === 'Elo from match results' && !player.gen));
    assert.equal(st.own['804'], '643', 'Ukraine starts in the Soviet Union\'s empire');
    assert.deepEqual(st.aliveIds.slice().sort(), Object.keys(doc.nations).sort(), 'the 28 nations of 1962');
    const saved = parseCampaign(items.get(SAVE_KEY));
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams), 'the squads come back exactly');
  }, ['036', '643', '804', '840', '826', '380']); // Australia, Russia, Ukraine, the United States, Britain and Italy
});

test('a challenge link to a tennis season loads it', async () => {
  await withApp(async ({ app, time }) => {
    const link = readChallenge('?sport=tennis&theatre=world&season=tennis-2023&seed=1');
    assert.deepEqual(link.ignored, []);
    app.setState({ setup: link.setup });
    app.showSetupSet();
    time.advance(200);
    await app.loadSet('tennis-2023');
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    assert.equal(app.state.setup.dataSet, 'tennis-2023');
  });
});

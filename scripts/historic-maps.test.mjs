// The world map as it stood in a season's year (docs/design/historic-maps.md): East Germany on the maps up to 1990,
// today's map untouched, the capitals and the names of the day.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WorldGeometry, mergeSharedIds } from '../src/engine/geo.js';
import { atlasOfYear, CAPITALS_OF_THE_DAY, capitalsOfYear, mapEraOf } from '../src/engine/historicMap.js';
import { CAPITALS } from '../src/data/capitals.js';
import { FLAG_CODES } from '../src/data/flags.js';
import { NATION_COLOURS } from '../src/data/nationColours.js';
import { HISTORIC_NATIONS, HISTORIC_THROUGH, NATIONS, nationIdentity } from '../src/data/teams.js';
import { NAMES_OF_THE_DAY, namesOfTheDay } from '../src/data/namesOfTheDay.js';
import { BUILT_IN_SETS, decodeFootballSet, fieldedNations, seasonSport, setSportOf } from '../src/engine/footballSets.js';
import { domesticMapYear, mapYearOf } from '../src/app/shared.js';
import { HISTORIC_CUTS, HISTORIC_TRANSFERS } from './lib/historic-shapes.mjs';

const load = file => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8'));
const RULES = load('world-110m.v1.json'), ATLAS = load('countries-50m.json');
const season = id => seasonSport(decodeFootballSet(load(`${setSportOf(id)}/${id}.json`), id));

test('today\'s map is the atlas itself: the historic shapes sit apart, and no year after 2014 reads them', () => {
  for (const atlas of [RULES, ATLAS]) {
    assert.equal(atlas.objects.historic.type, 'GeometryCollection');
    assert.deepEqual(atlas.objects.historic.geometries.map(geometry => [String(geometry.id), geometry.properties.through]),
      [['276', 1990], ['278', 1990], ['203', 1990], ['704', 1975], ['RVN', 1975], ['418', 1975], ['643', 2014], ['804', 2014]]);
    assert.ok(!atlas.objects.countries.geometries.some(geometry => ['278', 'RVN'].includes(String(geometry.id))), 'no East Germany or South Vietnam today');
    for (const year of [null, 2015, 2026]) assert.equal(atlasOfYear(atlas, year), atlas, `${year}: today's map`);
    for (const year of [1962, 1974, 1975]) assert.equal(mapEraOf(atlas, year), 'historic:0,1,2,3,4,5,6,7');
    for (const year of [1976, 1985, 1990]) assert.equal(mapEraOf(atlas, year), 'historic:0,1,2,6,7');
    for (const year of [1991, 2003, 2014]) assert.equal(mapEraOf(atlas, year), 'historic:6,7');
    // One copy per era: the same object for every year of it.
    assert.equal(atlasOfYear(atlas, 1976), atlasOfYear(atlas, 1990));
    assert.equal(atlasOfYear(atlas, 1962), atlasOfYear(atlas, 1975));
    assert.equal(atlasOfYear(atlas, 1991), atlasOfYear(atlas, 2014));
  }
  // The historic arcs come after every arc of today's map, so today's decode reads exactly the arcs it always did.
  const used = new Set(RULES.objects.countries.geometries.flatMap(g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [])
    .flat(2).map(ref => (ref < 0 ? ~ref : ref))));
  const historic = new Set(RULES.objects.historic.geometries.flatMap(g => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).map(ref => (ref < 0 ? ~ref : ref))));
  assert.ok(Math.max(...used) < Math.min(...[...historic].filter(arc => !used.has(arc))));
});

test('the map of 1990: East Germany between West Germany, Poland and Czechoslovakia, Berlin its capital, Bonn West Germany\'s', () => {
  const today = new WorldGeometry(RULES, CAPITALS);
  const then = new WorldGeometry(atlasOfYear(RULES, 1990), capitalsOfYear(RULES, 1990));
  assert.equal(then.countries.length, today.countries.length + 1);
  assert.deepEqual([...then.adj['278']].sort(), ['203', '276', '616']);
  assert.ok(!then.adj['276'].has('616'), 'West Germany never bordered Poland');
  assert.deepEqual([...today.adj['276']].sort(), ['040', '056', '203', '208', '250', '442', '528', '616', '756']);
  // Every other shape decodes exactly as today's, point for point.
  const ring = (geo, id) => JSON.stringify(geo.countries.find(country => country.id === id).polys);
  for (const country of today.countries) if (!['276', '203'].includes(country.id)) assert.equal(ring(then, country.id), ring(today, country.id), country.id);
  // Czechoslovakia's outline is today's Czechia's: only its border arc with Germany is read in two pieces, at most one
  // point more where the tripoint with both Germanys falls between two of its corners.
  const points = (geo, id) => geo.countries.find(country => country.id === id).polys.flat(2).map(point => point.join());
  const before = points(today, '203'), after = new Set(points(then, '203'));
  assert.ok(before.every(point => after.has(point)) && after.size - new Set(before).size <= 1);
  // The two capitals of the day.
  assert.deepEqual(capitalsOfYear(RULES, 1990)['276'], [7.10, 50.73]);
  assert.deepEqual(capitalsOfYear(RULES, 1990)['278'], CAPITALS['278']);
  assert.equal(capitalsOfYear(RULES, 2026), CAPITALS);
  assert.deepEqual(CAPITALS_OF_THE_DAY.map(capital => [capital.id, capital.with, capital.name]), [['276', '278', 'Bonn']]);
  // The display atlas draws it too: its mainland, Rügen and its share of Usedom.
  const display = new WorldGeometry(mergeSharedIds(atlasOfYear(ATLAS, 1990)), capitalsOfYear(ATLAS, 1990), { keepPolys: false, borderLengths: false });
  assert.ok(display.countries.some(country => country.id === '278'));
  assert.equal(atlasOfYear(ATLAS, 1990).objects.countries.geometries.find(g => String(g.id) === '278').arcs.length, 3);
});

test('East Germany is a nation of the map\'s earlier years: a flag, a colour, a capital, and a team only in its years', () => {
  assert.deepEqual([HISTORIC_NATIONS, HISTORIC_THROUGH], [['278', 'RVN'], { 278: 1990, RVN: 1975 }]);
  assert.deepEqual(NATIONS['278'].slice(0, 5), ['East Germany', 'GDR', 'UEFA', 'ger', 0]);
  assert.equal(FLAG_CODES['278'], 'dd');
  assert.ok(NATION_COLOURS['278']);
  assert.deepEqual(HISTORIC_CUTS.map(cut => [cut.id, cut.of, cut.through]), [['278', '276', 1990], ['RVN', '704', 1975]]);
  // Fielded by the seasons whose sources rate East German players, on the map of their year: a World Cup season's
  // finalists and its other nations, whose players' caps Wikidata records (1977/78 and 1989/90, when it was no finalist)...
  const wc1974 = season('wc-1974'), cm89 = season('cm0102-2017-04-cm89');
  assert.ok(fieldedNations(wc1974).includes('278') && fieldedNations(cm89).includes('278'));
  for (const id of ['wc-1978', 'wc-1990']) assert.ok(fieldedNations(season(id)).includes('278'), id);
  assert.deepEqual(nationIdentity('278', wc1974), { name: 'East Germany', code: 'GDR', flagId: '278' });
  // ...and by no other: not after reunification, nor where no source names an East German.
  for (const id of ['swos-9495', 'ea-fifa-07', 'tennis-1985', 'wta-1985']) assert.ok(!fieldedNations(season(id)).includes('278'), id);
  // A season after 1990 cannot list East German players.
  const doc = load('football/ea-fifa-07.json');
  const listed = { ...doc, nations: { ...doc.nations, 278: doc.nations['276'] } };
  assert.throws(() => decodeFootballSet(listed, doc.id), /East Germany is on the map only up to 1990/);
});

test('the map of 1965: South Vietnam south of the 17th parallel, its Davis Cup team on its own land, North Vietnam neutral', () => {
  const then = new WorldGeometry(atlasOfYear(RULES, 1965), capitalsOfYear(RULES, 1965));
  assert.deepEqual([...then.adj.RVN].sort(), ['116', '418', '704']);
  assert.ok(!then.adj['704'].has('116'), 'North Vietnam never bordered Cambodia');
  assert.deepEqual([NATIONS.RVN[0], NATIONS.RVN[1], FLAG_CODES.RVN, CAPITALS.RVN], ['South Vietnam', 'VNM', 'rvn', [106.70, 10.78]]);
  const sport = season('tennis-1965');
  assert.ok(fieldedNations(sport).includes('RVN') && !fieldedNations(sport).includes('704'));
  assert.deepEqual(nationIdentity('RVN', sport), { name: 'South Vietnam', code: 'VNM', flagId: 'RVN' });
  for (const id of ['tennis-1976', 'tennis-1985', 'wc-1974']) assert.ok(!fieldedNations(season(id)).includes('RVN'), id);
  // 1976 on, one Vietnam again, and in 1976-1990 the map of East Germany alone.
  assert.ok(!new WorldGeometry(atlasOfYear(RULES, 1976), capitalsOfYear(RULES, 1976)).countries.some(country => country.id === 'RVN'));
});

test('Crimea is Ukraine\'s on the map of every season ending in 2014 or before, and Russia\'s after, on both atlases', () => {
  assert.deepEqual(HISTORIC_TRANSFERS.map(transfer => [transfer.name, transfer.from, transfer.to, transfer.through]), [['Crimea', '643', '804', 2014]]);
  const planar = (polys, [x, y]) => polys.some(poly => poly.filter((ring, k) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside && k >= 0;
  }).length % 2 === 1);
  const holder = (geo, point) => geo.countries.filter(country => planar(country.polys, point)).map(country => country.id).join();
  const crimea = [[34.10, 44.95], [33.52, 44.60], [36.47, 45.36], [33.37, 45.19]];
  // The drawn (50m) map: Natural Earth's de facto Russia today, Ukraine's in 1975, 1990, 1994 and 2013/14.
  for (const [year, owner] of [[null, '643'], [2015, '643'], [2026, '643'], [2014, '804'], [1994, '804'], [1990, '804'], [1975, '804']]) {
    const display = new WorldGeometry(mergeSharedIds(atlasOfYear(ATLAS, year)), capitalsOfYear(ATLAS, year), { borderLengths: false });
    for (const point of crimea) assert.equal(holder(display, point), owner, `${year}: ${point}`);
    assert.equal(holder(display, [30.52, 50.45]), '804', `${year}: Kyiv`);
    assert.equal(holder(display, [39.70, 47.23]), '643', `${year}: Rostov-on-Don`);
  }
  // Nothing else moves: every other shape of 2014 decodes as today's, point for point, and the two still border each other.
  const today = new WorldGeometry(mergeSharedIds(ATLAS), CAPITALS, { borderLengths: false });
  const then = new WorldGeometry(mergeSharedIds(atlasOfYear(ATLAS, 2014)), capitalsOfYear(ATLAS, 2014), { borderLengths: false });
  const rings = (geo, id) => JSON.stringify(geo.countries.find(country => country.id === id).polys);
  for (const country of today.countries) if (!['643', '804'].includes(country.id)) assert.equal(rings(then, country.id), rings(today, country.id), country.id);
  assert.ok(then.adj['804'].has('643') && then.adj['643'].has('804'));
  assert.deepEqual([...then.adj['804']].sort(), [...today.adj['804']].sort());
  // The rules (110m) map already gives Crimea to Ukraine: its shapes of 2014 are today's, but its era changes with the
  // drawn map's, so the app draws the map of 2014 for a season of that year.
  for (const year of [null, 2014, 1990]) {
    const rules = new WorldGeometry(atlasOfYear(RULES, year), capitalsOfYear(RULES, year));
    for (const point of crimea.slice(0, 3)) assert.equal(holder(rules, point), '804', `rules ${year}: ${point}`);
  }
  const rulesToday = new WorldGeometry(RULES, CAPITALS), rulesThen = new WorldGeometry(atlasOfYear(RULES, 2014), capitalsOfYear(RULES, 2014));
  for (const country of rulesToday.countries) assert.equal(rings(rulesThen, country.id), rings(rulesToday, country.id), country.id);
  assert.notEqual(mapEraOf(RULES, 2014), mapEraOf(RULES, 2015));
  // A season's map year: football's 2013/14 (FIFA 14) the last of Ukraine's Crimea, its 2014/15 Russia's.
  assert.equal(mapYearOf({ sport: 'football', layer: 'nations', dataSet: 'ea-fifa-14' }), 2014);
  assert.equal(mapYearOf({ sport: 'football', layer: 'nations', dataSet: 'ea-fifa-15' }), 2015);
  // A country or Europe map draws the land around it from the map of its year: a season country map's own, a Europe
  // map's seasons' (the EuroLeague's of 2013/14 among them), today's for today's maps.
  assert.equal(domesticMapYear({ id: '804y2013', year: 2013 }), 2013);
  assert.equal(domesticMapYear({ id: 'eu124r2013', seasons: ['ea-fifa-13'] }), 2013);
  assert.equal(domesticMapYear({ id: 'el2014', seasons: ['nba-2k14'] }), 2014);
  for (const meta of [{ id: '804' }, { id: 'eu124b2027' }, null]) assert.equal(domesticMapYear(meta), null);
});

test('a setup or campaign plays the map of its season\'s year: today\'s for the built-in season or a country map', () => {
  assert.equal(mapYearOf({ sport: 'football', layer: 'nations', dataSet: null }), null);
  assert.equal(mapYearOf({ sport: 'football', layer: 'nations', dataSet: 'wc-1974' }), 1974);
  assert.equal(mapYearOf({ sport: 'tennis', layer: 'nations', dataSet: 'tennis-1985' }), 1985);
  assert.equal(mapYearOf({ sport: 'football', layer: 'nations', dataSet: 'wc-1974', dataYear: 1974 }), 1974);
  assert.equal(mapYearOf({ sport: 'basketball', layer: 'nations', dataSet: 'wc-1974' }), null, 'another sport\'s season is no season');
  assert.equal(mapYearOf({ sport: 'hockey', layer: 'nations', dataSet: 'nhl-1982' }), 1982);
  assert.equal(mapYearOf({ sport: 'baseball', layer: 'nations', dataSet: 'mlb-war-1968' }), 1968);
  // Every built-in season with nations names its year.
  for (const set of BUILT_IN_SETS) {
    const year = mapYearOf({ sport: setSportOf(set.id), layer: 'nations', dataSet: set.id });
    assert.ok(year === set.year || year === null, set.id);
  }
});

test('the names of the day: tennis\'s federations, FR Yugoslavia, Western Samoa, Swaziland, Macedonia, Zaire, Rhodesia, Chinese Taipei and RTF, each sourced', () => {
  for (const entry of NAMES_OF_THE_DAY) {
    assert.ok(NATIONS[entry.shape], entry.name);
    assert.match(entry.code, /^[A-Z]{3}$/);
    assert.ok(Object.hasOwn(FLAG_CODES, entry.flagId), entry.flagId);
    assert.match(entry.source, /^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/);
  }
  const named = (sport, year) => Object.fromEntries(Object.entries(namesOfTheDay(sport, year)).map(([shape, identity]) => [shape, identity.name]));
  assert.deepEqual(named('tennis', 1985), { 203: 'Czechoslovakia', 643: 'Soviet Union', 688: 'Yugoslavia', 276: 'West Germany', 882: 'Western Samoa',
    748: 'Swaziland', 807: 'Macedonia', 180: 'Zaire' });
  assert.deepEqual(named('tennis', 1992), { 203: 'Czechoslovakia', 643: 'CIS', 688: 'FR Yugoslavia', 882: 'Western Samoa', 748: 'Swaziland',
    807: 'Macedonia', 180: 'Zaire' });
  // Rugby union's seasons play the federations of the day too (scripts/lib/rugby-union-seasons.mjs), and Western Samoa to
  // 1995/96 (Samoa from 4 July 1997, before the end of 1996/97).
  assert.deepEqual(named('rugby-union', 1975), named('tennis', 1975));
  assert.equal(named('rugby-union', 1996)[882], 'Western Samoa');
  assert.equal(named('rugby-union', 1997)[882], undefined, '1997: Samoa');
  assert.equal(named('rugby-union', 1985)[276], 'West Germany');
  // A state of another name, in every sport (src/data/flagsOfTheDay.js gives it the flag of the day).
  assert.equal(named('football', 1978)[716], 'Rhodesia');
  assert.equal(named('tennis', 1979)[716], 'Zimbabwe Rhodesia');
  assert.equal(named('tennis', 1980)[716], undefined, '1980: Zimbabwe');
  assert.equal(named('football', 1997)[180], undefined, '1997: DR Congo');
  assert.deepEqual(named('football', 2005), { 158: 'Chinese Taipei', 688: 'Serbia and Montenegro', 748: 'Swaziland', 807: 'Macedonia' });
  // Teams under a flag other than their state's: Chinese Taipei's football flag before 2006, RTF in tennis's 2021.
  assert.equal(namesOfTheDay('football', 2004)[158].flagId, 'TPE-CTFA');
  assert.equal(namesOfTheDay('womens-football', 1992)[158].flagId, 'TPE-CTFA');
  assert.equal(namesOfTheDay('football', 2006)[158], undefined, '2006: the Olympic flag, Chinese Taipei\'s own');
  assert.equal(namesOfTheDay('tennis', 2004)[158], undefined, 'tennis: the Olympic flag, Chinese Taipei\'s own');
  assert.deepEqual(namesOfTheDay('tennis', 2021)[643], { name: 'RTF', code: 'RTF', flagId: 'RTF' });
  assert.equal(namesOfTheDay('womens-tennis', 2021)[643].name, 'RTF');
  assert.equal(namesOfTheDay('tennis', 2020)[643], undefined, '2020: Russia');
  assert.equal(namesOfTheDay('football', 2021)[643], undefined, 'football 2021: Russia');
  assert.deepEqual(named('football', 2019), {});
  assert.deepEqual(namesOfTheDay('tennis', null), {}, 'the built-in season plays today\'s names');
  // Each season plays them: a file's own win (the 1990 World Cup's West Germany), the table's fill the rest.
  assert.equal(nationIdentity('276', season('tennis-1985')).name, 'West Germany');
  assert.equal(nationIdentity('203', season('wta-1985')).name, 'Czechoslovakia');
  assert.deepEqual(nationIdentity('688', season('ea-fifa-06')), { name: 'Serbia and Montenegro', code: 'SCG', flagId: 'FRY' });
  assert.equal(nationIdentity('807', season('ea-fifa-18')).name, 'Macedonia');
  assert.equal(nationIdentity('807', season('ea-fifa-19')).name, NATIONS['807'][0], '2018/19: North Macedonia');
  assert.equal(nationIdentity('276', season('wc-1990')).name, 'West Germany');
  assert.equal(nationIdentity('643', season('tennis-1993')).name, NATIONS['643'][0], '1993: Russia');
});

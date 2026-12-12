// The Europe maps (docs/design/domestic-campaigns.md, "The Europe maps"): public/domestic/eu*.json against their index,
// the game's clubs and the world map. A club's land lies in its own country; a country's only club holds all of it,
// several clubs share it along its regional borders, and a country with no club stays grey beneath the map. Seeded
// campaigns on the app's board reach a champion, and the running App plays football clubs there while a world campaign
// saved before them stays on the world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { feature, neighbors } from 'topojson-client';
import { CLUBS } from '../src/data/clubs.football.js';
import { BUILT_IN_SEASONS } from '../src/data/footballSeasons.js';
import { BUILT_IN_SEASON, decodeFootballSet, fillRating, setHasClubs } from '../src/engine/footballSets.js';
import { EUROPE_MAPS } from '../src/data/europeMaps.js';
import { FOOTBALL_NORMS } from '../src/data/footballNorms.js';
import { mapRating } from '../src/engine/footballNorms.js';
import { ELITE_CLUBS, TOP_CLUBS, strongestClubs } from '../src/data/scopes.js';
import { BIG_LEAGUES } from '../src/data/footballLeagues.js';
import { europeMapOf, europeMapsOf, isCountryScope, isEuropeScope } from '../src/data/domesticScope.js';
import { buildClub, makeRng, teamEff } from '../src/data/teams.js';
import { getSport } from '../src/sports/index.js';
import { dataSetOf, domesticIdOf, setClubScope } from '../src/app/shared.js';
import { decodeDomestic, domesticLand, domesticSurroundings } from '../src/engine/domestic.js';
import { territories, validateReachability } from '../src/engine/campaign.js';
import { createDuelDraw } from '../src/engine/duelDraw.js';
import { parseCampaign } from '../src/engine/storage.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { bboxOf, kmBetween, kmToPolys, interiorPoint, pointInPolys, polyAreaKm2, polysAreaKm2, polysOf } from './lib/domestic-partition.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const docOf = id => JSON.parse(read(`public/domestic/${id}.json`));
const setOf = id => JSON.parse(read(`public/football/${id}.json`));
// The earlier seasons with clubs. FIFA 05, FIFA 06, SWOS 96/97 and the fan-made 1989/90 have nations only, so nothing
// to put on a map.
const CLUB_SEASONS = BUILT_IN_SEASONS.filter(season => setHasClubs(season.id));
const ATLAS = JSON.parse(read('public/countries-50m.json'));
const WORLD = new Map();
for (const g of ATLAS.objects.countries.geometries) {
  if (!g.type || g.id == null) continue;
  const id = String(g.id);
  WORLD.set(id, [...(WORLD.get(id) || []), ...polysOf(feature(ATLAS, g).geometry)]);
}
const sport = getSport('football');
// Football's maps; women's football's (weu*) are scripts/womens-club-maps.test.mjs's, and keep the same rule below.
const FOOTBALL_MAPS = EUROPE_MAPS.filter(entry => entry.sport === 'football' && !entry.replacedBy);
// The earlier seasons' maps of before their clubs came from all of Europe (eu124s2018), kept for the campaigns saved on them.
const RETIRED = EUROPE_MAPS.filter(entry => entry.replacedBy);
// Today's maps: the field by results of the built-in season (eu124b2027), since 23 November 2026; the maps of before,
// today's strongest XIs (eu124, eu32), stay for the campaigns saved on them.
const TODAY_TOP = europeMapOf('all').id, TODAY_ELITE = europeMapOf('elite').id;
const TOP = docOf(TODAY_TOP), ELITE = docOf(TODAY_ELITE);
const polysOfSection = (doc, i) => polysOf(feature(doc.topology, doc.topology.objects.sections.geometries[i]).geometry);
/** The club whose land holds a point, by name, or null. */
function holder(doc, point) {
  const i = doc.topology.objects.sections.geometries.findIndex((_, k) => pointInPolys(point, polysOfSection(doc, k)));
  return i < 0 ? null : doc.clubs[i].id;
}
const CLUB_ID = name => { const club = CLUBS.find(c => c.name === name); assert.ok(club, name); return club.id; };
/** The share of a ring's length lying against `polys`: each edge by its midpoint, within 50 m of them. */
function edgeShare(ring, polys) {
  let along = 0, total = 0;
  for (let i = 1; i < ring.length; i++) {
    const km = kmBetween(ring[i - 1], ring[i]);
    total += km;
    if (kmToPolys([(ring[i - 1][0] + ring[i][0]) / 2, (ring[i - 1][1] + ring[i][1]) / 2], polys) < 0.05) along += km;
  }
  return total ? along / total : 0;
}

const TOWNS = {
  brest: [-4.49, 48.39], strasbourg: [7.75, 48.58], marseille: [5.37, 43.3], bordeaux: [-0.58, 44.84], bastia: [9.45, 42.7],
  // Inland towns, clear of the outlines' coarse coasts.
  hamar: [11.07, 60.79], roros: [11.39, 62.57], karasjok: [25.51, 69.47], knin: [16.2, 44.04], osijek: [18.69, 45.55], sofia: [23.32, 42.7], shumen: [26.93, 43.27],
  wurzburg: [9.93, 49.79], regensburg: [12.1, 49.01], passau: [13.46, 48.57], munich: [11.58, 48.14],
  dresden: [13.74, 51.05], leipzig: [12.37, 51.34], chemnitz: [12.92, 50.83],
  amsterdam: [4.9, 52.37], rotterdam: [4.48, 51.92], brussels: [4.35, 50.85], warsaw: [21.01, 52.23], vienna: [16.37, 48.21], stockholm: [18.07, 59.33],
  bern: [7.45, 46.95], budapest: [19.04, 47.5], belgrade: [20.46, 44.82], dublin: [-6.26, 53.35], moscow: [37.62, 55.75], bucharest: [26.1, 44.43],
  nis: [21.9, 43.32], kragujevac: [20.91, 44.01], debrecen: [21.63, 47.53], pecs: [18.23, 46.07], ankara: [32.85, 39.93], konya: [32.48, 37.87],
  bratislava: [17.11, 48.15], minsk: [27.56, 53.9], vilnius: [25.28, 54.69],
};

test('the index lists a built-in pair of maps and one for each earlier season with clubs, each file as its entry says', () => {
  const seasons = [null, ...CLUB_SEASONS.map(season => season.id)];
  assert.equal(FOOTBALL_MAPS.length, seasons.length * 2);
  // Basketball's EuroLeague (scripts/euroleague.test.mjs) has the maps of Europe with no theatre of their own: the built-in
  // season's and one for each run of earlier seasons with the same clubs. Rugby union's European clubs have the built-in
  // season's and one for each earlier season with clubs, 2024/25 back to 2021/22 (scripts/rugby-union-club-seasons.test.mjs).
  const leagueMaps = EUROPE_MAPS.filter(entry => !entry.theatre && entry.sport === 'basketball');
  assert.deepEqual(leagueMaps[0], EUROPE_MAPS.find(entry => entry.id === 'euroleague'));
  assert.ok(leagueMaps.every(entry => entry.league === 'EuroLeague' && /^(euroleague|el\d{4})$/.test(entry.id)));
  assert.equal(leagueMaps.length, 34);
  assert.deepEqual(EUROPE_MAPS.filter(entry => !entry.theatre && entry.sport !== 'basketball').map(entry => [entry.id, entry.sport, entry.league, entry.clubs, entry.seasons]),
    [['rugbyeurope', 'rugby-union', 'European clubs', 36, undefined], ['rugbyeurope2025', 'rugby-union', 'European clubs', 36, ['ru-2025']],
      ['rugbyeurope2024', 'rugby-union', 'European clubs', 36, ['ru-2024']], ['rugbyeurope2023', 'rugby-union', 'European clubs', 37, ['ru-2023']],
      ['rugbyeurope2022', 'rugby-union', 'European clubs', 39, ['ru-2022']]]);
  for (const season of seasons) {
    assert.deepEqual(europeMapsOf(season).map(map => [map.league, map.clubs, map.theatre]),
      [[`Top ${TOP_CLUBS}`, TOP_CLUBS, 'all'], [`Elite ${ELITE_CLUBS}`, ELITE_CLUBS, 'elite']], String(season));
  }
  const nationsOnly = BUILT_IN_SEASONS.filter(season => !setHasClubs(season.id)).map(season => season.id);
  // The computed World Cup and national-team seasons (`wc-<year>`, `nt-<year>`) have nations only too.
  assert.deepEqual(nationsOnly.filter(id => !/^(?:wc|nt)-/.test(id)), ['ea-fifa-06', 'ea-fifa-05', 'cm0102-2017-04-cm89']);
  for (const season of nationsOnly) {
    assert.deepEqual(europeMapsOf(season), [], season);
    assert.deepEqual(setOf(season).clubs, [], `${season} has no clubs`);
  }
  for (const entry of EUROPE_MAPS) {
    const text = read(`public/domestic/${entry.id}.json`);
    assert.ok(Buffer.byteLength(text) <= 250000, `${entry.id} is at most 250 KB`);
    const doc = JSON.parse(text);
    assert.deepEqual({ format: doc.format, sport: doc.sport, league: doc.league, name: doc.name, theatre: doc.theatre, version: doc.version },
      { format: 1, sport: entry.sport, league: entry.league, name: 'Europe', theatre: entry.theatre, version: entry.version });
    const { version, ...rest } = doc;
    assert.equal(version, `${entry.id}-${createHash('sha256').update(JSON.stringify(rest)).digest('hex').slice(0, 8)}`, `${entry.id}: content hash`);
    assert.deepEqual(doc.seasons, entry.seasons, entry.id);
    assert.equal(entry.countries, doc.hosts.length);
    assert.equal(entry.clubs, doc.clubs.length);
  }
  assert.ok(read('public/domestic/ATTRIBUTION-europe.txt').includes(TOP.version), 'the attribution names the maps');
});

test('an earlier season\'s maps of before its field by results stay for their saves, never offered', () => {
  // Every season with clubs had two fields before: the seven big leagues' (`s`; the EA and CM seasons' until 14 November
  // 2026, SWOS's, whose other league files came later, until 17 November 2026) and all of Europe's by the players'
  // ratings (`e`, until 21 November 2026). Both name the map by results that replaced them (`r`). 2025/26's own first maps
  // by results (eu124r2026) lacked its Turkish and Czech clubs, the results' blank continents unread until 23 November
  // 2026: they stay too, replaced by its maps of then (eu124r2026b). So do today's maps of before (below).
  const revised = { 'ea-fc-26': 'b' };
  assert.equal(RETIRED.length, CLUB_SEASONS.length * 4 + 2 + 2);
  for (const season of CLUB_SEASONS) {
    for (const theatre of ['all', 'elite']) {
      const clubs = theatre === 'all' ? TOP_CLUBS : ELITE_CLUBS, current = europeMapOf(theatre, season.id);
      assert.equal(current.id, `eu${clubs}r${season.year}${revised[season.id] ?? ''}`);
      for (const tag of ['s', 'e', ...(revised[season.id] ? ['r'] : [])]) {
        const old = RETIRED.find(entry => entry.id === `eu${clubs}${tag}${season.year}`);
        assert.ok(old, `${season.id} ${theatre}: its ${tag} map stays`);
        assert.deepEqual([old.theatre, old.seasons, old.replacedBy], [theatre, [season.id], current.id], old.id);
        assert.ok(isEuropeScope(`domestic:${old.id}`), 'a save names it as it did');
        assert.equal(setClubScope({ sport: 'football', layer: 'clubs', clubScope: `domestic:${old.id}`, dataSet: season.id }), `domestic:${current.id}`,
          'a new setup moves on to the map that replaced it');
        // Its clubs are the season's field of before: in the Top 124, some of them are no longer the season's.
        if (theatre === 'all') assert.ok(docOf(old.id).clubs.some(club => !setOf(season.id).clubs.some(now => now.id === club.id)), `${old.id}: an older field`);
      }
    }
    assert.deepEqual(europeMapsOf(season.id).map(map => map.id), [TOP_CLUBS, ELITE_CLUBS].map(clubs => `eu${clubs}r${season.year}${revised[season.id] ?? ''}`), season.id);
  }
});

test('today\'s maps of before, the strongest XIs, stay for their saves: their clubs stay in the list, unranked', () => {
  // Today's field by results (clubs.football.js `rank`) plays on its own maps (eu124b2027); the maps of before (eu124, eu32,
  // today's 124 and 32 strongest XIs until 23 November 2026) stay, never offered, for the campaigns saved on them.
  assert.deepEqual([TODAY_TOP, TODAY_ELITE], [`eu124b${BUILT_IN_SEASON.year}`, `eu32b${BUILT_IN_SEASON.year}`]);
  const ranked = CLUBS.filter(club => club.rank != null);
  assert.deepEqual(ranked.map(club => club.rank), Array.from({ length: TOP_CLUBS }, (_, i) => i + 1), 'the field, strongest first');
  assert.deepEqual(CLUBS.slice(0, TOP_CLUBS), ranked, 'before every unranked club');
  const ids = new Set(CLUBS.map(club => club.id)), kept = new Set();
  for (const [id, now] of [['eu124', TODAY_TOP], ['eu32', TODAY_ELITE]]) {
    const old = RETIRED.find(entry => entry.id === id);
    assert.ok(old && old.seasons == null && old.replacedBy === now, id);
    assert.equal(setClubScope({ sport: 'football', layer: 'clubs', clubScope: `domestic:${id}`, dataSet: null }), `domestic:${now}`, 'a new setup moves on');
    const doc = docOf(id);
    assert.ok(doc.clubs.every(club => ids.has(club.id)), `${id}: every club still in the list, so it decodes`);
    assert.equal(decodeDomestic(JSON.parse(JSON.stringify(doc)), id).clubs.length, doc.clubs.length);
    for (const club of doc.clubs) if (!ranked.some(other => other.id === club.id)) kept.add(club.id);
  }
  // The list keeps exactly those, after the field: no other club.
  assert.deepEqual(CLUBS.slice(TOP_CLUBS).map(club => club.id).sort(), [...kept].sort());
});

test('the field is the strongest clubs of the season, from all of Europe', () => {
  const ids = doc => doc.clubs.map(club => club.id);
  assert.deepEqual(ids(TOP), strongestClubs(CLUBS, TOP_CLUBS).map(club => club.id), 'the whole built-in club list');
  assert.deepEqual(ids(ELITE), strongestClubs(CLUBS, ELITE_CLUBS).map(club => club.id));
  assert.ok(new Set(CLUBS.map(club => club.country)).size > 7, 'more than the seven big leagues');
  for (const season of CLUB_SEASONS) {
    const { clubs } = setOf(season.id);
    assert.deepEqual(ids(docOf(europeMapOf('all', season.id).id)), strongestClubs(clubs, TOP_CLUBS).map(club => club.id), season.id);
    assert.deepEqual(ids(docOf(europeMapOf('elite', season.id).id)), strongestClubs(clubs, ELITE_CLUBS).map(club => club.id), season.id);
    assert.equal(clubs.length, TOP_CLUBS, `${season.id}: Europe's strongest`);
    assert.ok(clubs.some(club => !BIG_LEAGUES.includes(club.league)), `${season.id}: clubs beyond the seven big leagues`);
  }
  // SWOS's seasons, from every European top division SWOS rates: Rangers, Anderlecht, Spartak, Porto and Dynamo Kyiv each
  // season (Celtic only in 1996/97's).
  for (const id of ['swos-9495', 'swos-9596', 'swos-9697']) {
    const names = setOf(id).clubs.map(club => club.name);
    for (const name of ['Rangers', 'Anderlecht', 'Spartak Moscow', 'FC Porto', 'Dinamo Kiev']) assert.ok(names.includes(name), `${id} has ${name}`);
  }
});

test('Russia\'s clubs hold European Russia only, and the rest of Russia lies grey beneath the map', () => {
  const RUSSIA = { moscow: [37.62, 55.75], petersburg: [30.32, 59.94], kazan: [49.12, 55.79], ufa: [55.96, 54.74],
    yekaterinburg: [60.6, 56.84], novosibirsk: [82.92, 55.03], vladivostok: [131.89, 43.12] };
  const withRussia = FOOTBALL_MAPS.filter(entry => docOf(entry.id).hosts.includes('643'));
  assert.ok(withRussia.length >= 20, `${withRussia.length} maps have Russian clubs`);
  for (const entry of withRussia) {
    const doc = docOf(entry.id);
    assert.deepEqual(doc.partial, ['643'], entry.id);
    for (const town of ['moscow', 'kazan', 'ufa']) {
      const id = holder(doc, RUSSIA[town]);
      assert.ok(id && doc.clubs.find(club => club.id === id).shape === '643', `${entry.id}: a Russian club holds ${town}`);
    }
    for (const town of ['yekaterinburg', 'novosibirsk', 'vladivostok']) assert.equal(holder(doc, RUSSIA[town]), null, `${entry.id}: ${town} is beyond the Urals`);
  }
  for (const entry of FOOTBALL_MAPS.filter(entry => !docOf(entry.id).hosts.includes('643'))) assert.equal(docOf(entry.id).partial, undefined, entry.id);
  // The rest of Russia is drawn beneath and blocks routes, as a country with no club does, but no club claims it.
  const elite = FOOTBALL_MAPS.find(entry => entry.theatre === 'elite' && docOf(entry.id).hosts.includes('643'));
  const map = decodeDomestic(docOf(elite.id), elite.id);
  const around = domesticSurroundings(ATLAS, map);
  assert.ok(around.shapes.some(shape => shape.id === '643') && around.obstacles.some(shape => shape.id === '643'));
  assert.ok(!domesticLand(map, around).ids.includes('643'), 'never claimed');
});

test('a club holds land only in its own country, and every country with a club is fully shared out', () => {
  for (const entry of EUROPE_MAPS) {
    const doc = docOf(entry.id);
    const shapes = [...new Set(doc.clubs.map(club => club.shape))];
    assert.deepEqual([...doc.hosts].sort(), [...shapes].sort(), `${entry.id}: the hosts are the countries with clubs`);
    let total = 0;
    // A country the map holds only part of (European Russia) is held in full there, but not to its world outline.
    const partial = new Set(doc.partial || []);
    doc.clubs.forEach((club, i) => {
      const own = WORLD.get(club.shape);
      assert.ok(own, `${club.id}: ${club.shape} is a world shape`);
      const polys = polysOfSection(doc, i);
      if (!partial.has(club.shape)) total += polysAreaKm2(polys);
      // (Nor a point of it: the world outline misses much of the Arctic coast European Russia is drawn to.)
      for (const poly of polys) {
        if (partial.has(club.shape) || polyAreaKm2(poly) < 50) continue;
        const point = interiorPoint([poly]);
        assert.ok(pointInPolys(point, own) || kmToPolys(point, own) < 5, `${entry.id}: ${club.id} land at ${point} is outside ${club.shape}`);
      }
    });
    if (partial.has('643')) {
      const russia = doc.clubs.reduce((sum, club, i) => sum + (club.shape === '643' ? polysAreaKm2(polysOfSection(doc, i)) : 0), 0);
      assert.ok(russia > 3.6e6 && russia < 4.3e6, `${entry.id}: Russia's clubs hold ${Math.round(russia)} km², about European Russia's 4 million`);
    }
    const outline = shapes.filter(id => !partial.has(id)).reduce((sum, id) => {
      const polys = WORLD.get(id), main = polys.reduce((a, b) => (polyAreaKm2(b) > polyAreaKm2(a) ? b : a));
      return sum + polysAreaKm2(polys.filter(poly => kmBetween(interiorPoint([poly]), interiorPoint([main])) <= 2500));
    }, 0);
    assert.ok(Math.abs(total - outline) / outline < 0.02, `${entry.id}: ${Math.round(total)} km² of land against ${Math.round(outline)} km² of outlines`);
  }
});

test('Russia\'s EuroLeague clubs hold European Russia too: Moscow, Kazan and Perm, not Siberia', () => {
  const doc = docOf('el2002');
  const russian = doc.clubs.map((club, i) => (club.shape === '643' ? i : -1)).filter(i => i >= 0);
  assert.deepEqual(russian.map(i => doc.clubs[i].id).sort(), ['el-cska-moscow', 'el-ural-great']);
  const land = russian.flatMap(i => polysOfSection(doc, i));
  // Moscow, Kazan, Perm, Syktyvkar (the Komi Republic, up to the Urals) and Rostov; not Yekaterinburg, Novosibirsk, Vladivostok or Omsk.
  for (const town of [[37.62, 55.75], [49.11, 55.79], [56.25, 58.01], [50.84, 61.67], [39.72, 47.24]]) assert.ok(pointInPolys(town, land), String(town));
  for (const town of [[60.6, 56.84], [82.92, 55.03], [131.89, 43.12], [73.37, 54.98]]) assert.ok(!pointInPolys(town, land), String(town));
  assert.deepEqual(doc.partial, ['643']);
  assert.ok(doc.boundaries.layers.some(layer => layer.iso3 === 'RUS' && layer.level === 'ADM1'));
  assert.ok(doc.focus[2] < 75 && doc.focus[3] < 82, 'the camera frames Europe, not Siberia');
  // Every earlier EuroLeague map with a Russian club holds European Russia the same way; the others hold none of it.
  // Moscow, a gap in Russia's districts (a federal city), is the club's whose arena it holds: CSKA's, even where Khimki's
  // land lies nearer (2009/10 to 2020/21).
  for (const entry of EUROPE_MAPS.filter(item => item.sport === 'basketball')) {
    const map = docOf(entry.id);
    assert.deepEqual(map.partial, map.hosts.includes('643') ? ['643'] : undefined, entry.id);
    const cska = map.clubs.find(club => club.id === 'el-cska-moscow');
    if (cska) assert.equal(holder(map, cska.home), cska.id, `${entry.id}: CSKA holds its arena`);
  }
});

test('a country\'s only club holds all of it', () => {
  const psg = CLUB_ID('Paris Saint-Germain');
  assert.equal(ELITE.clubs.filter(club => club.shape === '250').length, 1, 'one French club in the elite');
  for (const town of ['brest', 'strasbourg', 'marseille', 'bordeaux', 'bastia']) assert.equal(holder(ELITE, TOWNS[town]), psg, town);
  const france = polysOfSection(ELITE, ELITE.clubs.findIndex(club => club.id === psg));
  assert.ok(pointInPolys(TOWNS.strasbourg, france));
  // Today's Top 124 has one club of Croatia, of Serbia (FM 26's Red Star) and of Hungary; its elite one of Turkey.
  for (const [towns, name] of [[['knin', 'osijek'], 'Dinamo Zagreb'], [['nis', 'kragujevac'], 'FK Crvena zvezda Beograd'],
    [['debrecen', 'pecs'], 'Ferencvárosi Torna Club']]) {
    for (const town of towns) assert.equal(holder(TOP, TOWNS[town]), CLUB_ID(name), town);
  }
  for (const town of ['ankara', 'konya']) assert.equal(holder(ELITE, TOWNS[town]), CLUB_ID('Galatasaray SK'), town);
});

test('clubs share a country along its regional borders: a region with one club goes whole to it', () => {
  // The elite's Bavaria and Saxony have one club each, and each whole region is that club's.
  for (const town of ['wurzburg', 'regensburg', 'passau', 'munich']) assert.equal(holder(ELITE, TOWNS[town]), CLUB_ID('FC Bayern München'), town);
  for (const town of ['dresden', 'leipzig', 'chemnitz']) assert.equal(holder(ELITE, TOWNS[town]), CLUB_ID('RB Leipzig'), town);
  // A country with several clubs is really divided: even the most crowded club holds land you can see on the map. Since
  // every club holds its own ground (2026-11-21, domestic-campaigns.md "Grounds"), Fulham, its ground on the Thames
  // between Chelsea's and Brentford's boroughs, keeps its corner of Hammersmith and Fulham: land over the river is no link.
  const riverside = new Set(['f-fulham-fc']);
  for (const doc of [TOP, ELITE]) doc.clubs.forEach((club, i) => {
    const km2 = polysAreaKm2(polysOfSection(doc, i));
    assert.ok(km2 > (riverside.has(club.id) ? 0.5 : 800), `${doc.id}: ${club.id} holds ${Math.round(km2)} km²`);
  });
});

test('clubs share a country level by level, down to its communes, parishes and districts', () => {
  // A club's land at its own ground: within half a kilometre, as a ground can stand on a border the map's simplification
  // moves by a few dozen metres (the Estádio da Luz).
  const atGround = (doc, name) => {
    const i = doc.clubs.findIndex(club => club.id === CLUB_ID(name));
    assert.ok(i >= 0, `${doc.id} has ${name}`);
    return kmToPolys(doc.clubs[i].home, polysOfSection(doc, i)) < 0.5;
  };
  // Lisbon's two split the city along its parishes, each at its own ground (Benfica's stood 2 km outside its land when
  // the city was one unit cut between them).
  for (const name of ['SL Benfica', 'Sporting CP']) assert.ok(atGround(TOP, name), name);
  // Prague's along its cadastral areas.
  for (const name of ['Sparta Praha', 'SK Slavia Praha']) assert.ok(atGround(TOP, name), name);
  // England by its counties: Nottinghamshire, with one club, is all Nottingham Forest's.
  for (const town of [[-1.2, 53.14], [-0.81, 53.08], [-1.12, 53.3]]) assert.equal(holder(TOP, town), CLUB_ID('Nottingham Forest'), `${TOP.id}: ${town}`);
  // Milan's comune, which Inter and AC Milan share (San Siro), is the one place cut, and between them alone.
  for (const point of [[9.19, 45.464], [9.124, 45.478], [9.237, 45.484]]) assert.ok([CLUB_ID('Inter'), CLUB_ID('AC Milan')].includes(holder(TOP, point)), String(point));
  // The levels behind it: France's communes, Portugal's parishes, Czechia's cadastral areas, England's counties (Natural
  // Earth) and districts (the ONS).
  const layers = TOP.boundaries.layers.map(layer => `${layer.iso3} ${layer.level}`);
  for (const layer of ['FRA ADM5', 'PRT ADM3', 'CZE ADM4', 'GBR Natural Earth admin-1 region_sub', 'GBR ONS LAD 2019']) assert.ok(layers.includes(layer), layer);
  assert.ok(!layers.includes('FRA ADM4'), 'France\'s cantons, which cross its arrondissements, are not used');
});

// Per club of a map, the share of its land border (the sea left out) each other club holds: the arcs the two sections share.
function borderShares(doc) {
  const { scale, translate } = doc.topology.transform;
  const kmOf = doc.topology.arcs.map(arc => {
    let x = 0, y = 0, km = 0, prev = null;
    for (const [dx, dy] of arc) {
      x += dx;
      y += dy;
      const p = [x * scale[0] + translate[0], y * scale[1] + translate[1]];
      if (prev) km += kmBetween(prev, p);
      prev = p;
    }
    return km;
  });
  const arcs = doc.topology.objects.sections.geometries.map(g => new Set((g.type === 'Polygon' ? g.arcs : g.arcs.flat()).flat().map(i => (i < 0 ? ~i : i))));
  return arcs.map((own, i) => {
    const share = new Map();
    let total = 0;
    for (const arc of own) {
      const others = arcs.flatMap((set, j) => (j !== i && set.has(arc) ? [j] : []));
      if (!others.length) continue;
      total += kmOf[arc];
      for (const j of others) share.set(j, (share.get(j) || 0) + kmOf[arc]);
    }
    return new Map([...share].map(([j, km]) => [j, km / total]));
  });
}

test("a crowded city's clubs share the land around it, none wrapped round another", () => {
  // On 2026-11-21 the user showed Madrid's clubs on 2025/26's Top 124 ("these borders are not acceptable"): grown
  // smallest first, Real Madrid's land curled from Madrid round Castile, Atlético's round it, Getafe's between. Shared out
  // by sectors, each takes a side of the city: no club's land lies against another's along most of its border, and each
  // holds a share of central Spain.
  for (const doc of [docOf('eu124r2026b'), TOP]) {
    const madrid = doc.clubs.map((club, i) => ({ club, i })).filter(({ club }) => club.shape === '724' && kmBetween(club.home, [-3.7, 40.42]) < 25);
    assert.ok(madrid.length >= 3, `${doc.id}: Madrid's clubs`);
    const shares = borderShares(doc);
    for (const { club, i } of madrid) {
      assert.ok(polysAreaKm2(polysOfSection(doc, i)) > 15000, `${doc.id}: ${club.id} holds ${Math.round(polysAreaKm2(polysOfSection(doc, i)))} km²`);
      for (const other of madrid) {
        if (other.i !== i) assert.ok((shares[i].get(other.i) ?? 0) < 0.6, `${doc.id}: ${club.id} lies against ${other.club.id} along ${Math.round(100 * (shares[i].get(other.i) ?? 0))}% of its border`);
      }
    }
  }
  // Two clubs of one city share it too, the sea on one side (Lisbon), and Istanbul's, across the Bosphorus.
  const on = name => TOP.clubs.findIndex(club => club.id === CLUB_ID(name));
  for (const name of ['SL Benfica', 'Sporting CP']) assert.ok(polysAreaKm2(polysOfSection(TOP, on(name))) > 15000, name);
  for (const name of ['Galatasaray SK', 'Fenerbahçe SK']) assert.ok(polysAreaKm2(polysOfSection(TOP, on(name))) > 5000, name);
});

test('no club holds specks in another\'s land: a small piece lying against one club of its country is that club\'s', () => {
  // A unit in pieces goes whole to one club, its detached pieces with it (Spain's municipalities; Portugal's parishes were
  // split into theirs), and the build gives such a piece under 400 km² to the club its edge lies against for at least half
  // its length (absorbSpecks). A club's largest piece, the piece holding its ground and an island off the coast stay.
  // Pieces are measured here as drawn, which the map's simplification can shrink by a sixth (Real Madrid's 111 km² by
  // Toledo drew as 95), so up to 300 km²; slivers under a square kilometre, under 3 px at the closest zoom, are not
  // counted, and the maps of before are frozen.
  const meets = (a, b) => a[0] <= b[2] + 0.01 && b[0] <= a[2] + 0.01 && a[1] <= b[3] + 0.01 && b[1] <= a[3] + 0.01;
  const specks = [];
  for (const entry of EUROPE_MAPS.filter(item => !item.replacedBy)) {
    const doc = docOf(entry.id);
    const land = doc.clubs.map((_, i) => polysOfSection(doc, i).map(poly => ({ poly, box: bboxOf([poly]), km2: polyAreaKm2(poly) })));
    doc.clubs.forEach((club, c) => {
      const largest = Math.max(...land[c].map(piece => piece.km2));
      // The piece at its ground: holding it, or nearest it where the ground stands just off the drawn shore (Beşiktaş's,
      // on the Bosphorus), as the build keeps it.
      const atGround = land[c].reduce((best, piece) => (!best || kmToPolys(club.home, [piece.poly]) < kmToPolys(club.home, [best.poly]) ? piece : best), null);
      for (const piece of land[c]) {
        if (piece.km2 < 1 || piece.km2 >= 300 || piece.km2 === largest || piece === atGround) continue;
        doc.clubs.forEach((other, d) => {
          if (d === c || other.shape !== club.shape) return;
          const near = land[d].filter(item => meets(item.box, piece.box)).map(item => item.poly);
          if (near.length && edgeShare(piece.poly[0], near) >= 0.5) specks.push(`${entry.id}: ${club.id}'s ${Math.round(piece.km2)} km² against ${other.id}'s land`);
        });
      }
    });
  }
  assert.deepEqual(specks, []);
});

test('a country with no club stays grey: no section covers it, and it is drawn beneath the map', () => {
  // Today's Top 124 has no club of Ireland, Romania, Bulgaria, Slovakia, Belarus or Lithuania; its elite none of Poland,
  // Austria, Switzerland or Hungary.
  for (const town of ['dublin', 'bucharest', 'sofia', 'bratislava', 'minsk', 'vilnius']) assert.equal(holder(TOP, TOWNS[town]), null, town);
  for (const town of ['warsaw', 'vienna', 'bern', 'budapest']) assert.equal(holder(ELITE, TOWNS[town]), null, town);
  const map = decodeDomestic(JSON.parse(JSON.stringify(ELITE)), TODAY_ELITE);
  const { shapes, obstacles } = domesticSurroundings(ATLAS, map);
  const drawn = new Set(shapes.map(shape => shape.id));
  for (const id of ['616', '040', '756', '348']) assert.ok(drawn.has(id), `${id} is drawn beneath the map`);
  for (const id of ELITE.hosts) assert.ok(!drawn.has(id), `${id} is on the map itself`);
  assert.ok(obstacles.some(shape => shape.id === '756'), 'and routes go around it');
});

test('neighbouring clubs differ in colour, and each club keeps its crest', () => {
  for (const doc of [TOP, ELITE]) {
    const shared = neighbors(doc.topology.objects.sections.geometries);
    shared.forEach((list, i) => list.forEach(j => assert.notEqual(doc.clubs[i].col, doc.clubs[j].col, `${doc.clubs[i].id} / ${doc.clubs[j].id}`)));
  }
  const borders = neighbors(ELITE.topology.objects.sections.geometries);
  const across = name => borders[ELITE.clubs.findIndex(club => club.id === CLUB_ID(name))].map(i => ELITE.clubs[i].id);
  assert.ok(across('Paris Saint-Germain').includes(CLUB_ID('FC Barcelona')), 'France and Spain share their border, as the world map draws it');
  assert.ok(across('Paris Saint-Germain').includes(CLUB_ID('Borussia Dortmund')) || across('Paris Saint-Germain').includes(CLUB_ID('Bayer 04 Leverkusen')), 'France and Germany too');
});

// 2015/16's Elite 32 holds two Russian clubs: routes go around the rest of Russia, grey beneath the map, as around any neighbour.
for (const [name, doc] of [['the Top 124', TOP], ['the Elite 32', ELITE], ["2015/16's Elite 32, with European Russia", docOf('eu32r2016')]]) {
  test(`seeded duel campaigns on ${name} reach a champion by land or sea, never by treaty`, () => {
    const map = decodeDomestic(JSON.parse(JSON.stringify(doc)), doc.id);
    const { geo } = map;
    const { obstacles } = domesticSurroundings(ATLAS, map);
    const sectionIds = geo.countries.map(section => section.id);
    for (const seed of [20261107, 5]) {
      const rng = makeRng(seed);
      // A season's map takes the season's clubs, as the App does at kick-off.
      const season = doc.seasons ? new Map(decodeFootballSet(setOf(doc.seasons[0])).clubs.map(club => [club.id, club])) : null;
      const teams = Object.fromEntries(map.clubs.map(club => [club.id, buildClub(season ? { ...season.get(club.id), ...club } : club, sport)]));
      let own = { ...map.startOwners }, aliveIds = map.clubs.map(club => club.id);
      assert.deepEqual(validateReachability({ geo, own, aliveIds }).unplacedIds, []);
      while (aliveIds.length > 1) {
        const board = { geo, routingPaths: geo.paths, own, aliveIds, obstacles, borderRoutes: true };
        const draw = createDuelDraw(rng, board, { speed: 80 });
        assert.ok(draw && draw.attackerId !== draw.targetId, 'every duel resolves');
        assert.ok(draw.routeKind !== 'neutral-transit' && !draw.transitCountryIds.length, 'grey land is never a transit treaty');
        const { winner } = sport.simulate(rng, teams[draw.attackerId], teams[draw.targetId], 6, teamEff(teams[draw.attackerId]), teamEff(teams[draw.targetId]));
        const loser = winner === draw.attackerId ? draw.targetId : draw.attackerId;
        const taken = territories({ own }, loser);
        own = { ...own, ...Object.fromEntries(taken.map(id => [id, winner])) };
        aliveIds = aliveIds.filter(id => id !== loser);
      }
      assert.deepEqual(Object.keys(own).sort(), [...sectionIds].sort(), 'every territory stays owned');
      assert.ok(Object.values(own).every(id => id === aliveIds[0]), 'the champion holds every territory');
    }
  });
}

test('a football setup always names the map of its theatre and season', () => {
  const clubs = over => ({ sport: 'football', layer: 'clubs', dataSet: null, ...over });
  assert.equal(setClubScope(clubs({ clubScope: 'all' })), `domestic:${TODAY_TOP}`);
  assert.equal(setClubScope(clubs({ clubScope: 'elite' })), `domestic:${TODAY_ELITE}`);
  assert.equal(setClubScope(clubs({ clubScope: 'Premier League' })), `domestic:${TODAY_TOP}`, 'one league is no theatre now');
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:826' })), 'domestic:826', 'one country stays');
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:nba' })), `domestic:${TODAY_TOP}`, "another sport's map is none of football's");
  assert.equal(setClubScope(clubs({ clubScope: `domestic:${TODAY_ELITE}`, dataSet: 'ea-fifa-18' })), 'domestic:eu32r2018', 'the elite of the season');
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:eu124r2018', dataSet: null })), `domestic:${TODAY_TOP}`, 'back to the built-in season');
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:eu124s2018', dataSet: 'ea-fifa-18' })), 'domestic:eu124r2018', 'on from a map another replaced');
  // A country follows the season: its own map of that season (England's of 2017/18), or back to today's.
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:826', dataSet: 'ea-fifa-18' })), 'domestic:826y2018', "the season's own England");
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:826y2018', dataSet: 'ea-fifa-11' })), 'domestic:826y2011', "another season's England");
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:826y2018', dataSet: null })), 'domestic:826', "today's England");
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:242', dataSet: 'ea-fifa-18' })), 'domestic:eu124r2018', 'a season with no map of a country plays its Europe maps');
  assert.equal(setClubScope(clubs({ clubScope: 'domestic:826', dataSet: 'cm0102-2026-05' })), 'all', 'a set with no maps plays on the world');
  assert.equal(setClubScope(clubs({ clubScope: 'elite', dataSet: 'cm0102-2026-05' })), 'elite', 'a set with no maps plays on the world');
  assert.equal(setClubScope(clubs({ clubScope: `domestic:${TODAY_TOP}`, dataSet: 'cm0102-2026-05' })), 'all');
  assert.equal(europeMapOf('elite').id, `eu32b${BUILT_IN_SEASON.year}`);
  assert.ok(isEuropeScope(`domestic:${TODAY_TOP}`) && !isEuropeScope('domestic:826') && !isEuropeScope('all'));
  assert.ok(isCountryScope('domestic:826') && isCountryScope('domestic:999') && !isCountryScope(`domestic:${TODAY_ELITE}`) && !isCountryScope('domestic:nba') && !isCountryScope('all'));
  // A season's Europe map keeps the season, and so does its own country map; today's country map plays the built-in data.
  assert.equal(dataSetOf(clubs({ clubScope: 'domestic:eu124r2018', dataSet: 'ea-fifa-18' })), 'ea-fifa-18');
  assert.equal(dataSetOf(clubs({ clubScope: 'domestic:eu124s2018', dataSet: 'ea-fifa-18' })), 'ea-fifa-18', 'a save on a map another replaced keeps its season');
  assert.equal(dataSetOf(clubs({ clubScope: 'domestic:826y2018', dataSet: 'ea-fifa-18' })), 'ea-fifa-18', "a season's own country map");
  assert.equal(dataSetOf(clubs({ clubScope: 'domestic:826y2018', dataSet: 'ea-fifa-11' })), null, "another season's map is none of this one's");
  assert.equal(dataSetOf(clubs({ clubScope: 'domestic:826', dataSet: 'ea-fifa-18' })), null);
  assert.equal(domesticIdOf(clubs({ clubScope: `domestic:${TODAY_ELITE}` })), TODAY_ELITE);
  assert.equal(domesticIdOf(clubs({ clubScope: 'all' })), null, 'a campaign saved on the world stays there');
});

// ---------- the running App ----------

const B = await bundleComponents({
  App: 'src/App.jsx',
  clearDomesticCache: ['src/engine/domestic.js', 'clearDomesticCache'],
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function withApp(fn) {
  const fetch = async url => {
    const path = String(url);
    if (/^\/domestic\/eu[0-9a-z]+\.json$/.test(path)) return { ok: true, status: 200, json: async () => JSON.parse(read(`public${path}`)) };
    if (/^\/football\/ea-[a-z0-9-]+\.json$/.test(path)) return { ok: true, status: 200, json: async () => JSON.parse(read(`public${path}`)) };
    return { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['826', '250', '724'],
    settings: { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', role: 'spectator', seed: '11' } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn(f); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}

test('football clubs set up and launch on the map of Europe, with Top 124 and Elite 32 to choose from', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('layer', 'clubs');
    assert.equal(app.state.setup.clubScope, `domestic:${TODAY_TOP}`);
    const loading = buildSetupModel(app.state.setup, { domestic: app.domesticStatus() });
    assert.deepEqual(loading.scopes.map(scope => [scope.id, scope.label, scope.count]), [[`domestic:${TODAY_TOP}`, 'Top 124', 124], [`domestic:${TODAY_ELITE}`, 'Elite 32', 32]]);
    assert.ok(loading.domesticScopes.length > 100, 'one country at a time stays on offer');
    assert.equal(loading.leagueGroup, 'Europe');
    assert.equal(loading.canLaunch, false, 'Launch waits for the map');
    time.advance(200);
    await app.loadCountry(TODAY_TOP);
    await settle();
    const ready = buildSetupModel(app.state.setup, { domestic: app.domesticStatus() });
    assert.equal(ready.canLaunch, true);
    assert.equal(ready.scopeName, 'Top 124 · Europe');
    assert.equal(ready.count, 124);
    assert.match(ready.countryNote, /^Liverpool, Arsenal and FC Bayern München lead Europe's 124 strongest clubs, each on land in its own country: alone it holds all of it, .*regional borders\. A country with no club stays grey\.$/);

    app.startCampaign();
    const { state } = app;
    assert.equal(state.phase, 'playing');
    assert.equal(state.settings.domesticVersion, TOP.version);
    assert.equal(state.aliveIds.length, 124);
    assert.ok(Object.values(state.teams).every(team => state.own[team.home] === team.id && team.sport === 'football'));
    assert.equal(state.campaignName, 'Football · Top 124 · Europe');
    assert.ok(/\S/.test(app.territoryName(state.teams[CLUB_ID('Real Madrid')].home)));

    // A session length picks between the two; a country map's clubs are the built-in ones, and so on.
    app.openSetup();
    app.pickSetup('preset', 'short');
    assert.equal(app.state.setup.clubScope, `domestic:${TODAY_ELITE}`);
    app.pickSetup('preset', 'standard');
    assert.equal(app.state.setup.clubScope, `domestic:${TODAY_TOP}`);
    app.pickSetup('clubScope', 'domestic:826');
    app.pickSetup('preset', 'short');
    assert.equal(app.state.setup.clubScope, 'domestic:826', 'a session length leaves a chosen country');
  });
});

test('an earlier season plays its own clubs on its own map of Europe, and saves', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', `domestic:${TODAY_ELITE}`);
    app.pickSetup('dataSet', 'ea-fifa-18');
    assert.equal(app.state.setup.clubScope, 'domestic:eu32r2018', 'the theatre follows the season');
    assert.deepEqual(buildSetupModel(app.state.setup, { season: app.seasonStatus() }).scopes.map(scope => [scope.id, scope.count]),
      [['domestic:eu124r2018', 124], ['domestic:eu32r2018', 32]], 'its maps are known while the season loads');
    time.advance(200);
    await app.loadSet('ea-fifa-18');
    await app.loadCountry('eu32r2018');
    await settle();
    app.startCampaign();
    const { state } = app;
    assert.equal(state.phase, 'playing');
    assert.equal(state.settings.dataSet, 'ea-fifa-18');
    assert.equal(state.settings.domesticVersion, docOf('eu32r2018').version);
    const set = setOf('ea-fifa-18');
    const strongest = strongestClubs(set.clubs, ELITE_CLUBS);
    assert.deepEqual(Object.keys(state.teams).sort(), strongest.map(club => club.id).sort(), "the season's elite");
    const top = strongest[0];
    assert.equal(state.teams[top.id].name, top.name);
    assert.equal(state.teams[top.id].squad.length, top.squad.length, "with the season's own players");
    assert.doesNotThrow(() => parseCampaign(JSON.stringify({ v: 2, ...checkpoint(state) })), 'a save of it passes the checks');
  });
});

test('a club its EA season lacks plays the Update Team\'s squad of the season, on EA\'s scale and then the one scale', async () => {
  await withApp(async ({ app, time }) => {
    // FIFA 10 rates no Ukrainian club, but by results Dynamo Kyiv and Shakhtar are among 2009/10's Elite 32: they field the
    // CM 01/02 Update Team's 2009/10 squads (`fill`), each rating put on FIFA 10's scale by the season's `clubFill.scale`,
    // then with every other player of the season onto the one scale (src/data/footballNorms.js).
    const { map } = FOOTBALL_NORMS['ea-fifa-10'];
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', `domestic:${TODAY_ELITE}`);
    app.pickSetup('dataSet', 'ea-fifa-10');
    assert.equal(app.state.setup.clubScope, 'domestic:eu32r2010');
    time.advance(200);
    await app.loadSet('ea-fifa-10');
    await app.loadCountry('eu32r2010');
    await settle();
    app.startCampaign();
    const { state } = app;
    assert.equal(state.phase, 'playing');
    const set = decodeFootballSet(setOf('ea-fifa-10'));
    const filled = strongestClubs(set.clubs, ELITE_CLUBS).filter(club => club.fill);
    assert.deepEqual(filled.map(club => club.name).sort(), ['Dinamo Kiev', 'Shakhtar Donetsk']);
    for (const club of filled) {
      const team = state.teams[club.id];
      assert.deepEqual(team.squad.map(player => [player.name, player.rating]), club.squad.map(([name, , rating]) => [name, mapRating(map, rating)]), club.name);
      assert.ok(team.squad.every(player => player.sourceInfo.source === 'cm0102'
        && player.rating === mapRating(map, fillRating(player.sourceInfo.unscaledRating, set.meta.clubFill.scale))), `${club.name}: the Update Team's players`);
    }
    assert.doesNotThrow(() => parseCampaign(JSON.stringify({ v: 2, ...checkpoint(state) })), 'a save of it passes the checks');
  });
});

test('a campaign saved on an earlier season\'s map of before still resumes, on that map', async () => {
  await withApp(async ({ app, time }) => {
    // A 2017/18 Elite 32 campaign of today, then the same campaign as it was saved before 14 November 2026: on the season's
    // seven-league map, with that map's clubs (some of them no longer the season's: its file keeps Europe's 124 now).
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', `domestic:${TODAY_ELITE}`);
    app.pickSetup('dataSet', 'ea-fifa-18');
    time.advance(200);
    await app.loadSet('ea-fifa-18');
    await app.loadCountry('eu32r2018');
    await settle();
    app.startCampaign();
    const now = checkpoint(app.state), templates = Object.values(now.teams);
    const old = docOf('eu32s2018');
    assert.equal(EUROPE_MAPS.find(entry => entry.id === 'eu32s2018').replacedBy, 'eu32r2018');
    // The maps by rating of 14–21 November 2026 are replaced by the season's maps by results too.
    assert.equal(EUROPE_MAPS.find(entry => entry.id === 'eu32e2018').replacedBy, 'eu32r2018');
    const teams = Object.fromEntries(old.clubs.map((club, i) => [club.id, { ...templates[i], id: club.id, name: club.name, home: club.section }]));
    const settings = { ...now.settings, clubScope: 'domestic:eu32s2018', domesticVersion: old.version };
    const saved = { ...now, teams, own: Object.fromEntries(old.clubs.map(club => [club.section, club.id])), aliveIds: old.clubs.map(club => club.id),
      fallen: [], stats: {}, log: [], round: 0, matches: 0, queue: [], batchTotal: 0, history: [], settings, initialSettings: settings,
      campaignId: 'saved-before-2026-11-14' };
    const parsed = parseCampaign(JSON.stringify({ v: 2, ...saved }));
    app.openSetup();
    app.continueSaved(parsed);
    for (let i = 0; i < 5 && app.state.phase !== 'playing'; i++) await settle();
    assert.equal(app.state.phase, 'playing', 'it resumes');
    assert.deepEqual([app.state.settings.clubScope, app.state.settings.domesticVersion], ['domestic:eu32s2018', old.version], 'on its own map');
    assert.deepEqual(Object.keys(app.state.teams).sort(), old.clubs.map(club => club.id).sort(), 'with its own clubs');
  });
});

test('a campaign saved on today\'s Elite 32 of before, the strongest XIs, still resumes on it', async () => {
  await withApp(async ({ app, time }) => {
    // Today's Elite 32 by results, then the same campaign as it was saved before 23 November 2026: on today's map of the
    // 32 strongest XIs (eu32), some of whose clubs the field by results no longer holds.
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', `domestic:${TODAY_ELITE}`);
    time.advance(200);
    await app.loadCountry(TODAY_ELITE);
    await settle();
    app.startCampaign();
    const now = checkpoint(app.state), templates = Object.values(now.teams);
    const old = docOf('eu32');
    assert.ok(old.clubs.some(club => !ELITE.clubs.some(other => other.id === club.id)), 'an older field');
    const teams = Object.fromEntries(old.clubs.map((club, i) => [club.id, { ...templates[i], id: club.id, name: club.id, home: club.section }]));
    const settings = { ...now.settings, clubScope: 'domestic:eu32', domesticVersion: old.version };
    const saved = { ...now, teams, own: Object.fromEntries(old.clubs.map(club => [club.section, club.id])), aliveIds: old.clubs.map(club => club.id),
      fallen: [], stats: {}, log: [], round: 0, matches: 0, queue: [], batchTotal: 0, history: [], settings, initialSettings: settings,
      campaignId: 'saved-before-2026-11-23' };
    const parsed = parseCampaign(JSON.stringify({ v: 2, ...saved }));
    app.openSetup();
    app.continueSaved(parsed);
    for (let i = 0; i < 5 && app.state.phase !== 'playing'; i++) await settle();
    assert.equal(app.state.phase, 'playing', 'it resumes');
    assert.deepEqual([app.state.settings.clubScope, app.state.settings.domesticVersion], ['domestic:eu32', old.version], 'on its own map');
    assert.deepEqual(Object.keys(app.state.teams).sort(), old.clubs.map(club => club.id).sort(), 'with its own clubs');
  });
});

/** The fields of a checkpoint parseCampaign reads, from the App's state. */
function checkpoint(state) {
  const { teams, own, aliveIds, fallen, stats, log, round, matches, queue, batchTotal, history, seed, rngState, settings, initialSettings, campaignId, revision, campaignName, startedAt } = state;
  return { teams, own, aliveIds, fallen, stats, log, round, matches, queue, batchTotal, history, seed, rngState, settings, initialSettings, campaignId, revision, campaignName, startedAt, phase: 'playing' };
}

test('a world campaign saved on a theatre of before stays on the world, under its own name', async () => {
  await withApp(async ({ app }) => {
    for (const [clubScope, name] of [['all', 'All Leagues'], ['elite', 'Elite 32'], ['Premier League', 'Premier League']]) {
      assert.equal(app.scopeName({ sport: 'football', layer: 'clubs', clubScope }), name);
      const campaign = { settings: { sport: 'football', layer: 'clubs', clubScope } };
      assert.equal(app.withCampaignMap(campaign, (loaded, fitted) => [loaded, fitted === campaign]).join(), ',true');
    }
  });
});

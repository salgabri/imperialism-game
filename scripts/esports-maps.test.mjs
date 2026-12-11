// The esports' club maps (docs/design/esports-clubs.md): public/domestic/<map id>.json against their index
// (src/data/esportsMaps.js), each esport's clubs and the org homes file. One world map for each esport's built-in season
// with clubs and one for each earlier season with clubs; a club stands in its org's home country and holds land only
// there; a country's only club holds all of it, several share it along its regional borders, and a country with no club
// stays grey beneath the map. Seeded campaigns on each esport's built-in map reach a champion by land or sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { feature, neighbors } from 'topojson-client';
import { ESPORTS, esportsMapId } from '../src/data/esportsClubMaps.js';
import { ESPORTS_MAPS } from '../src/data/esportsMaps.js';
import { clubMapOf } from '../src/data/domesticScope.js';
import { BUILT_IN_COUNTER_STRIKE_SEASONS } from '../src/data/counterStrikeSeasons.js';
import { BUILT_IN_ROCKET_LEAGUE_SEASONS } from '../src/data/rocketLeagueSeasons.js';
import { BUILT_IN_VALORANT_SEASONS } from '../src/data/valorantSeasons.js';
import { BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS } from '../src/data/leagueOfLegendsSeasons.js';
import { decodeFootballSet, seasonSport, setHasClubs } from '../src/engine/footballSets.js';
import { decodeDomestic, domesticSurroundings } from '../src/engine/domestic.js';
import { atlasOfYear, mapEraOf } from '../src/engine/historicMap.js';
import { territories, validateReachability } from '../src/engine/campaign.js';
import { createDuelDraw } from '../src/engine/duelDraw.js';
import { buildClub, makeRng, teamEff } from '../src/data/teams.js';
import { getSport } from '../src/sports/index.js';
import { homeOf, readHomes } from './lib/esports-homes.mjs';
import {
  bboxOf, GROUND_SLACK_KM, groundProblem, interiorPoint, kmBetween, kmToPolys, pointInPolys, polyAreaKm2, polysAreaKm2, polysOf, SAME_GROUND_KM, SHARED_SLACK_KM,
} from './lib/domestic-partition.mjs';

const root = new URL('..', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const docOf = id => JSON.parse(read(`public/domestic/${id}.json`));
const homes = await readHomes(fileURLToPath(root));
const LISTINGS = {
  'counter-strike': BUILT_IN_COUNTER_STRIKE_SEASONS,
  'rocket-league': BUILT_IN_ROCKET_LEAGUE_SEASONS,
  valorant: BUILT_IN_VALORANT_SEASONS,
  'league-of-legends': BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS,
};
const ATLAS = JSON.parse(read('public/countries-50m.json'));
/** Each country's world shape as the map stood in `year` (src/engine/historicMap.js: Crimea Ukraine's to 2014), by id. */
const worlds = new Map();
function worldOf(year) {
  const era = mapEraOf(ATLAS, year);
  if (worlds.has(era)) return worlds.get(era);
  const atlas = atlasOfYear(ATLAS, year), shapes = new Map();
  for (const g of atlas.objects.countries.geometries) {
    // Kosovo has no id in the atlas: the builders key it by name (scripts/lib/domestic-boundaries.mjs WORLD_KEYS).
    const id = g.id != null ? String(g.id) : g.properties?.name === 'Kosovo' ? 'KOS' : null;
    if (!g.type || id == null) continue;
    shapes.set(id, [...(shapes.get(id) || []), ...polysOf(feature(atlas, g).geometry)]);
  }
  worlds.set(era, shapes);
  return shapes;
}
const polysOfSection = (doc, i) => polysOf(feature(doc.topology, doc.topology.objects.sections.geometries[i]).geometry);
// Node has every sport's players from the start (src/sports/sportData.js); a sport still nations-only lists none.
const builtInClubs = sport => getSport(sport).clubs ?? [];

/** Each esport's fields with clubs: its built-in season's, then each earlier season's whose listing names a map. */
function fieldsOf(sport) {
  const fields = [];
  if (builtInClubs(sport).length) fields.push({ id: esportsMapId(sport), season: null, year: null, clubs: builtInClubs(sport) });
  for (const season of LISTINGS[sport]) {
    if (season.map == null) continue;
    const set = JSON.parse(read(`public/${sport}/${season.id}.json`));
    fields.push({ id: season.map, season: season.id, year: season.year, clubs: set.clubs });
  }
  return fields;
}
const FIELDS = ESPORTS.flatMap(sport => fieldsOf(sport).map(field => ({ ...field, sport })));

test('the index lists one world map for each esport field with clubs, each file as its entry says', () => {
  assert.deepEqual(ESPORTS_MAPS.map(entry => entry.id).sort(), FIELDS.map(field => field.id).sort());
  for (const field of FIELDS) {
    const entry = ESPORTS_MAPS.find(item => item.id === field.id);
    assert.equal(field.id, esportsMapId(field.sport, field.year));
    assert.deepEqual([entry.sport, entry.league, entry.name, entry.clubs, entry.seasons],
      [field.sport, `Top ${field.clubs.length}`, 'World', field.clubs.length, field.season ? [field.season] : undefined], field.id);
    const text = read(`public/domestic/${entry.id}.json`);
    assert.ok(Buffer.byteLength(text) <= 400000, `${entry.id} is at most 400 KB`);
    const doc = JSON.parse(text);
    assert.deepEqual({ format: doc.format, sport: doc.sport, league: doc.league, name: doc.name, version: doc.version },
      { format: 1, sport: entry.sport, league: entry.league, name: 'World', version: entry.version });
    const { version, ...rest } = doc;
    assert.equal(version, `${entry.id}-${createHash('sha256').update(JSON.stringify(rest)).digest('hex').slice(0, 8)}`, `${entry.id}: content hash`);
    assert.deepEqual(doc.seasons, entry.seasons, entry.id);
    assert.equal(entry.countries, doc.hosts.length);
    assert.deepEqual(doc.clubs.map(club => club.id).sort(), field.clubs.map(club => club.id).sort(), `${entry.id}: its field's clubs`);
    // The game finds it: the built-in map as the sport's club map, an earlier season's by its listing.
    if (!field.season) assert.equal(clubMapOf(field.sport)?.id, entry.id);
    else assert.equal(clubMapOf(field.sport, entry.id)?.id, entry.id);
  }
  assert.ok(read('public/domestic/ATTRIBUTION-esports.txt').includes('geoBoundaries'), 'the attribution credits the boundaries');
});

test('a season with clubs lists them on its map; one without names none', () => {
  for (const sport of ESPORTS) {
    for (const season of LISTINGS[sport]) {
      const set = JSON.parse(read(`public/${sport}/${season.id}.json`));
      assert.equal(setHasClubs(season.id), season.map != null, season.id);
      assert.equal(set.map ?? null, season.map ?? null, season.id);
      assert.equal(set.clubs.length > 0, season.map != null, season.id);
      if (!set.clubs.length) continue;
      const decoded = decodeFootballSet(set, season.id);
      const played = seasonSport(decoded);
      assert.equal(played.nationsOnly, false, season.id);
      assert.equal(played.clubMap, season.map, season.id);
      assert.equal(played.clubs.length, set.clubs.length, season.id);
    }
  }
});

test('every club stands in its org\'s home country, and holds land only there', () => {
  for (const field of FIELDS) {
    const doc = docOf(field.id);
    const byId = new Map(field.clubs.map(club => [club.id, club]));
    const shapes = [...new Set(doc.clubs.map(club => club.shape))];
    assert.deepEqual([...doc.hosts].sort(), [...shapes].sort(), `${field.id}: the hosts are the countries with clubs`);
    const partial = new Set(doc.partial || []);
    const lands = doc.clubs.map((_, i) => { const polys = polysOfSection(doc, i); return { polys, box: bboxOf(polys) }; });
    doc.clubs.forEach((club, i) => {
      const own = byId.get(club.id);
      const home = homeOf(homes, own.org, field.sport, field.year);
      assert.ok(home, `${field.id}: ${club.id} has a home`);
      assert.deepEqual([club.shape, own.country, club.home], [home.country, home.country, home.home], `${field.id}: ${club.id} at its org's home`);
      const world = worldOf(field.year).get(club.shape);
      assert.ok(world, `${club.id}: ${club.shape} is a world shape`);
      for (const poly of polysOfSection(doc, i)) {
        if (partial.has(club.shape) || polyAreaKm2(poly) < 50) continue;
        const point = interiorPoint([poly]);
        assert.ok(pointInPolys(point, world) || kmToPolys(point, world) < 5, `${field.id}: ${club.id} land at ${point} is outside ${club.shape}`);
      }
      // As the builder checks it (groundProblem): within GROUND_SLACK_KM, or SHARED_SLACK_KM of a ground two clubs share,
      // unless no other club's land is nearer (a port's centre the 1:50m coast passes as sea: Stockholm's).
      const sharing = doc.clubs.some((other, j) => j !== i && kmBetween(other.home, club.home) <= SAME_GROUND_KM);
      const problem = groundProblem(club.home, i, lands, sharing ? SHARED_SLACK_KM : GROUND_SLACK_KM);
      assert.equal(problem && `${problem.km.toFixed(2)} km out, by ${doc.clubs[problem.holder].id}'s land`, null, `${field.id}: ${club.id} holds its home`);
    });
  }
});

test('a country\'s only club holds all of it; clubs that share one split it between them', () => {
  for (const field of FIELDS) {
    const doc = docOf(field.id);
    const partial = new Set(doc.partial || []);
    for (const shape of doc.hosts) {
      if (partial.has(shape)) continue;
      const held = doc.clubs.map((club, i) => (club.shape === shape ? polysAreaKm2(polysOfSection(doc, i)) : 0));
      const total = held.reduce((sum, km2) => sum + km2, 0);
      const polys = worldOf(field.year).get(shape), main = polys.reduce((a, b) => (polyAreaKm2(b) > polyAreaKm2(a) ? b : a));
      const outline = polysAreaKm2(polys.filter(poly => kmBetween(interiorPoint([poly]), interiorPoint([main])) <= 2500));
      assert.ok(Math.abs(total - outline) / outline < 0.03, `${field.id}: ${shape}'s clubs hold ${Math.round(total)} km² of ${Math.round(outline)}`);
      // Each club of a shared country holds land you can see (a country's only club holds all of it, however small: Macau,
      // 23 km² on the 1:50m atlas, Victory Five's of League of Legends' 2020).
      const sharers = doc.clubs.filter(club => club.shape === shape).length;
      held.forEach((km2, i) => { if (sharers > 1 && doc.clubs[i].shape === shape) assert.ok(km2 > 50, `${field.id}: ${doc.clubs[i].id} holds ${Math.round(km2)} km²`); });
    }
  }
});

test('neighbouring clubs differ in colour, and a country with no club stays grey beneath the map', () => {
  for (const field of FIELDS) {
    const doc = docOf(field.id);
    const shared = neighbors(doc.topology.objects.sections.geometries);
    shared.forEach((list, i) => list.forEach(j => assert.notEqual(doc.clubs[i].col, doc.clubs[j].col, `${field.id}: ${doc.clubs[i].id} / ${doc.clubs[j].id}`)));
    const map = decodeDomestic(JSON.parse(JSON.stringify(doc)), doc.id);
    const drawn = new Set(domesticSurroundings(ATLAS, map).shapes.map(shape => shape.id));
    for (const id of doc.hosts) if (!(doc.partial || []).includes(id)) assert.ok(!drawn.has(id), `${field.id}: ${id} is on the map itself`);
  }
});

for (const sport of ESPORTS.filter(id => builtInClubs(id).length)) {
  test(`seeded duel campaigns on ${sport}'s built-in world map reach a champion by land or sea`, () => {
    const doc = docOf(esportsMapId(sport));
    const map = decodeDomestic(JSON.parse(JSON.stringify(doc)), doc.id);
    const { geo } = map;
    const { obstacles } = domesticSurroundings(ATLAS, map);
    const rules = getSport(sport);
    const clubs = new Map(builtInClubs(sport).map(club => [club.id, club]));
    for (const seed of [20261211, 7]) {
      const rng = makeRng(seed);
      const teams = Object.fromEntries(map.clubs.map(club => [club.id, buildClub({ ...clubs.get(club.id), ...club }, rules)]));
      let own = { ...map.startOwners }, aliveIds = map.clubs.map(club => club.id);
      assert.deepEqual(validateReachability({ geo, own, aliveIds }).unplacedIds, []);
      while (aliveIds.length > 1) {
        const board = { geo, routingPaths: geo.paths, own, aliveIds, obstacles, borderRoutes: true };
        const draw = createDuelDraw(rng, board, { speed: 80 });
        assert.ok(draw && draw.attackerId !== draw.targetId, 'every duel resolves');
        assert.ok(draw.routeKind !== 'neutral-transit' && !draw.transitCountryIds.length, 'grey land is never a transit treaty');
        const { winner } = rules.simulate(rng, teams[draw.attackerId], teams[draw.targetId], 6, teamEff(teams[draw.attackerId]), teamEff(teams[draw.targetId]));
        const loser = winner === draw.attackerId ? draw.targetId : draw.attackerId;
        own = { ...own, ...Object.fromEntries(territories({ own }, loser).map(id => [id, winner])) };
        aliveIds = aliveIds.filter(id => id !== loser);
      }
      assert.ok(Object.values(own).every(id => id === aliveIds[0]), 'the champion holds every territory');
    }
  });
}

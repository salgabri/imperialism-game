// The maps Europe's football clubs play on (docs/design/domestic-campaigns.md, "The Europe maps"): one for the strongest
// TOP_CLUBS and one for the strongest ELITE_CLUBS, for the built-in season and for each earlier season with clubs; and the
// women's game's, one for every European club and one for its ELITE_CLUBS strongest, likewise; and the ones the
// EuroLeague's basketball clubs play on (docs/design/euroleague.md), all of its clubs, by the same rules: the built-in
// season's, and one for each run of earlier seasons with the same clubs, 2000/01 to 2025/26; and the ones rugby union's
// European clubs play on (docs/design/rugby-union.md), the Premiership's, the Top 14's and the URC's European sides: 2025/26's,
// and each earlier season's from 2021/22 (docs/design/rugby-union-history.md, "The clubs"). A club holds land only in its own country. A country's only club holds all of it; several clubs share it along
// its administrative borders, level by level (scripts/lib/admin-levels.mjs): a region goes whole to one club unless it
// holds two or more, and then its provinces, departments or counties are split between them the same way, and theirs down
// to the communes; a country with no club is not on the map at all, so it stays grey beneath it, like any neighbour of a
// country map.
// Russia's clubs hold European Russia only (`within`), the rest of Russia lying grey beneath the map (`partial`). An
// earlier season whose field is Europe's strongest by results has maps of their own ids (eu124r2018); its maps of before
// (the seven leagues' eu124s2018, the ratings' eu124e2018) stay in the index, never rebuilt, for the campaigns saved on
// them (`replacedBy`).
//
// Usage:
//   node scripts/build-europe-maps.mjs [--only=eu124,eu32 | --index] [--check | --dry-run] [--boundaries=<dir>]
//     --only        build these maps (eu124, weu32s2025, euroleague, rugbyeurope…); the index keeps the others' entries as
//                   they are
//     --index       build no map: write the index and attribution from the maps on disk (after disjoint --only runs side
//                   by side)
//     --check       rebuild offline from the caches and compare every output byte for byte
//     --dry-run     build and verify (downloading boundaries as needed) but write nothing
//     --boundaries  the boundary cache (default data-src/boundaries), e.g. another worktree's that holds Europe's layers
//
// Inputs:  the clubs in src/data/clubs.football.js and the earlier seasons' public/football/<id>.json, the women's in
//          src/data/clubs.womens-football.js and public/womens-football/<id>.json (their European clubs), the EuroLeague's in
//          src/data/clubs.euroleague.js and, for its earlier seasons, scripts/lib/euroleague-seasons.mjs (from
//          scripts/data/euroleague-seasons/); where they stand, in
//          scripts/data/europe-clubs.json; rugby union's clubs and their grounds in scripts/data/rugby-union-clubs.json,
//          strongest first by src/data/clubs.rugby-union.js once it rates them, and an earlier season's in
//          public/rugby-union/ru-<yyyy>.json at the grounds of its day (RugbyPass's fixtures, scripts/data/rugby-union-2021-25.json); geoBoundaries gbOpen layers, Natural Earth admin-1 (the home nations'
//          counties) and the ONS's districts (England's), cached under the gitignored data-src/boundaries/;
//          the game's world map public/countries-50m.json, whose outlines every country keeps, so territories meet
//          each other and the grey neighbours on the very borders the rest of the game draws.
// Outputs: public/domestic/eu<clubs>[s<season year>].json, the women's weu[32][s<season year>].json, the EuroLeague's
//          euroleague.json and el<season year>.json, rugby union's rugbyeurope[<season end year>].json, public/domestic/ATTRIBUTION-europe.txt
//          and src/data/europeMaps.js.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import polygonClipping from 'polygon-clipping';
import { topology } from 'topojson-server';
import { feature, mergeArcs, neighbors } from 'topojson-client';
import { CLUBS } from '../src/data/clubs.football.js';
import { CLUBS as WOMENS_CLUBS } from '../src/data/clubs.womens-football.js';
import { CLUBS as EUROLEAGUE_CLUBS } from '../src/data/clubs.euroleague.js';
import { BUILT_IN_SEASONS } from '../src/data/footballSeasons.js';
import { BUILT_IN_WOMENS_SEASONS } from '../src/data/womensFootballSeasons.js';
import { BUILT_IN_BASKETBALL_SEASONS } from '../src/data/basketballSeasons.js';
import { BUILT_IN_RUGBY_UNION_SEASONS } from '../src/data/rugbyUnionSeasons.js';
import { BIG_LEAGUES } from '../src/data/footballLeagues.js';
import { euroleagueSeasons, gameYearOf } from './lib/euroleague-seasons.mjs';
import { ELITE_CLUBS, TOP_CLUBS, isEuropeanClub, strongestClubs } from '../src/data/scopes.js';
import { decodeDomestic } from '../src/engine/domestic.js';
import { BUILT_IN_SEASON } from '../src/engine/footballSets.js';
import { todayMapTag } from './lib/today-field.mjs';
import { clubSpecsOf, groundsOf } from './lib/rugby-union-club-seasons.mjs';
import { checkLevels, COUNTRIES, naturalEarthGroups, nestLevels, ONS_DISTRICTS, WITHIN } from './lib/admin-levels.mjs';
import { createBoundarySource, GB_CITATION, NE_URL, ONS_LAD_LICENSE, ONS_LAD_SOURCE, ONS_LAD_URL } from './lib/domestic-boundaries.mjs';
import { colourSections, contentHash, serialize } from './lib/domestic-output.mjs';
import {
  arcPoints, bboxOf, centroidOf, CITY_LINK_KM, components, dissolve, EARTH_KM, facingKm, facingSections, GROUND_SLACK_KM, groundProblem, interiorPoint, kmBetween, kmToPolys,
  nodeRings, OVERSEAS_KM, partitionCountry, pointInPolys, polyAreaKm2, polysAreaKm2, polysIndex, polysOf, quantize, SAME_GROUND_KM, sectionTopology,
  SHARED_SLACK_KM, simplifyTopology, splitOnLand, withinKmOf,
} from './lib/domestic-partition.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outFile = id => path.join(root, `public/domestic/${id}.json`);
const attributionFile = path.join(root, 'public/domestic/ATTRIBUTION-europe.txt');
const indexFile = path.join(root, 'src/data/europeMaps.js');
const clubsFile = path.join(root, 'scripts/data/europe-clubs.json');
const cacheDir = path.join(root, 'data-src/boundaries');
const worldFile = path.join(root, 'public/countries-50m.json');
const setFile = (id, sport = 'football') => path.join(root, `public/${sport}/${id}.json`);
const rugbyUnionFile = path.join(root, 'scripts/data/rugby-union-clubs.json');
const rugbyUnionRatings = path.join(root, 'src/data/clubs.rugby-union.js');
const rugbyUnionSnapshot = path.join(root, 'scripts/data/rugby-union-2021-25.json');

// Each country's levels, from its regions down to its communes, and Russia's European part: scripts/lib/admin-levels.mjs.
// A region whose clubs would each have under this share of the country's land per club is too small to hold them (a
// city-state: Berlin, Bremen, Madrid), so it is shared with its largest neighbouring region; or with its largest empty
// one, when that alone gives its clubs room enough, so a region with one club stays whole to it (the Elite 32's Saxony,
// joined with Bayern's Bavaria, had Leipzig take Franconia once the land was balanced, with Brandenburg empty beside
// it). Joined empty land is open to every club, so a crowded city's clubs keep a neighbour's region shared with them
// while no empty one would do (Merseyside's Cheshire and Lancashire). A top region with no club is
// split where it is larger than FREE_TOP of the country's share per club, and anything below that where it is larger
// than FREE_LOWER of a share of the region it lies in, or the lucky neighbour would take far more than the others. Both
// since 2026-11-15, when the levels went down to the communes: an eighth (from a quarter), so Cheshire's councils are
// shared between Liverpool and Manchester's clubs rather than going whole to the first to reach them, and half (from a
// whole), so the districts around a crowded city are shared out (Lancashire's), while a province of a roomy region stays
// whole (Andalusia's).
const TINY_REGION = 0.25;
const FREE_TOP = 0.125;
const FREE_LOWER = 0.5;
// An empty region larger than CROWD_SPLIT_KM2 is split down one level (regionalUnits) where a crowd of clubs (three or more
// within CROWD_KM of one another) is within CROWD_NEAR_KM of it.
const CROWD_KM = 15;
const CROWD_NEAR_KM = 25;
const CROWD_SPLIT_KM2 = 500;
// A club may start this far from its ground before the unit it shares with a stronger club is cut between them.
const MAX_GAP_KM = 3;
// Land near a country's main landmass is framed by the opening camera; the Canaries, the Azores and Svalbard wait for a zoom out.
const FOCUS_KM = 300;
// Islets under this are cuts between two sources' coasts, not land: they go unless they hold a ground.
const MIN_AREA_KM2 = 5;
// A unit's fragments under this are slivers between its source's coast and the world outline's: dropped (loadCountry).
const MIN_PART_KM2 = 0.5;
// A detached piece of a club's land under this, mostly against one other club's land, is that club's (absorbSpecks), in
// at most SPECK_PASSES passes (a pass's moves can shut the next piece in). 400 km², not 100: a club that takes a unit in
// pieces can take its neighbours through the far piece, and shut them in with it (Real Madrid's 111 km² of Argés,
// Cobisa and Layos, inside Rayo Vallecano's land by Toledo). An edge within SPECK_EDGE_KM of a piece lies against it:
// the clubs' land shares its borders exactly here, before the map is simplified, and anything looser would join pieces
// across a river (the Yare at Great Yarmouth).
const SPECK_KM2 = 400;
const SPECK_PASSES = 6;
const SPECK_EDGE_KM = 0.005;
// Land farther than this outside a country's world outline is below its 1:50m detail (Porto Santo): no club can hold it there.
const OUTLINE_KM = 5;
// The land a club needs, per the partition's fair rules: this share of the country's land per club, and about 35 km
// across (6 px at the Europe map's opening fit). Every club starts at its ground (since 2026-11-21), so one that comes out
// with less is fanned with its city's clubs, and one still shut in takes land around its start from its neighbours
// (balanceSections' rescue); until then it started next door: Galatasaray across the Bosphorus, as Thrace is a thirtieth
// of Turkey.
const MIN_SHARE = 0.1;
const MIN_CLUB_KM2 = 1200;
// Land is shared out as on the country maps (balanceSections, docs/design/domestic-campaigns.md, "Balanced land" and
// "Balanced land on the Europe maps"): each unit to the nearest club allowed there, a crowded city's land shared out by
// its clubs' sectors, then passed along broad fronts towards targets 30% of the way from equal land to that.
// Smallest-first growth raced a crowded city's clubs out over the empty regions around it in arms that curled round one
// another (Madrid's four over Castile and Extremadura, 2026-11-21: "these borders are not acceptable").
const BALANCE = { beta: 0.3 };
const POINT_TARGET = 16000;
// Vertices this near a ground stay as the map is simplified, so no border near one moves across it.
const GROUND_KEEP_KM = 1;
const MAX_BYTES = 250000;
// Country splits remembered for the next maps (the least recently used goes first).
const SPLITS_KEPT = 40;

const fixed = (v, digits = 1) => Number(v.toFixed(digits));
const round = (v, step = 0.1) => Math.round(v / step) * step;
const multi = polys => ({ type: 'MultiPolygon', coordinates: polys });

function circularMeanLon(points) {
  let x = 0, y = 0;
  for (const [lon, weight] of points) { x += Math.cos(lon * Math.PI / 180) * weight; y += Math.sin(lon * Math.PI / 180) * weight; }
  return Math.atan2(y, x) * 180 / Math.PI;
}

/** A longitude in [-180, 180], as the game's projection wraps one (src/engine/geo.js). */
const wrapLongitude = lon => (lon < -180 || lon > 180 ? ((lon + 180) % 360 + 360) % 360 - 180 : lon);

/**
 * A map's centre meridian and the west and east of its land about it: the land's area-weighted mean meridian, as every
 * map of Europe has it, unless that puts some of the land on its far side (an esport's world map, from the Americas to
 * Australia); then the middle of the narrowest arc that holds all of it, opposite the widest stretch of open longitude.
 * → { lon0, west, east }, `west` and `east` in degrees east of `lon0` (null: the land's own bounding box frames it).
 */
function centreOf(polys, box) {
  const mean = fixed(round(circularMeanLon(polys.map(poly => [centroidOf([poly])[0], polyAreaKm2(poly)]))));
  const lons = polys.flatMap(poly => poly.flatMap(ring => ring.map(([lon]) => lon)));
  const about = lon0 => lons.map(lon => wrapLongitude(lon - lon0));
  const xs = about(mean);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  if (Math.abs((hi - lo) - (box[2] - box[0])) < 1e-6 && lo > -179 && hi < 179) return { lon0: mean, west: null, east: null };
  const sorted = [...new Set(lons.map(lon => wrapLongitude(lon)))].sort((a, b) => a - b);
  let widest = 0, after = 0;
  sorted.forEach((lon, i) => {
    const gap = (i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360) - lon;
    if (gap > widest) { widest = gap; after = i; }
  });
  const from = sorted[(after + 1) % sorted.length], span = 360 - widest;
  const lon0 = fixed(round(wrapLongitude(from + span / 2)));
  const near = about(lon0);
  return { lon0, west: Math.min(...near), east: Math.max(...near) };
}

const layerOf = row => {
  const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim() || undefined;
  return { iso3: row.boundaryISO, level: row.boundaryType, license: row.boundaryLicense, source: clean(row.boundarySource),
    year: clean(row.boundaryYearRepresented), url: row.simplifiedGeometryGeoJSON };
};

/**
 * A country's world shape without its far overseas land (French Guiana, the Dutch Caribbean): `{ polys, near }`, `near` the
 * land the camera frames. A country whose clubs hold only part of it (`within`) keeps every polygon here: its land and
 * camera are its clubs' fitted land (`partShape`). The shape as the world map of `year` (the map's season's; null for
 * today's) draws it: Ukraine's holds Crimea in the seasons to 2013/14, Russia's from 2014/15 (src/engine/historicMap.js).
 */
async function worldShape(source, shapeId, year = null) {
  const shape = (await source.world(year)).find(s => s.key === shapeId);
  if (!shape) throw new Error(`No world shape ${shapeId}`);
  if (COUNTRIES[shapeId]?.within) return { name: shape.name, polys: shape.polys, near: [] };
  const areas = shape.polys.map(polyAreaKm2);
  const main = shape.polys[areas.indexOf(Math.max(...areas))];
  const at = centroidOf([main]);
  const polys = shape.polys.filter(poly => kmBetween(centroidOf([poly]), at) <= OVERSEAS_KM);
  const near = polys.filter(poly => poly === main || kmToPolys(centroidOf([poly]), [main]) <= FOCUS_KM);
  return { name: shape.name, polys, near };
}

/**
 * The shape of a country its clubs hold only part of: their fitted land, `near` its pieces by its largest (FOCUS_KM), and
 * `outline` the world shape whose vertices simplification keeps (only where the land follows it: not the regions' line
 * across the country, which simplifies as any border between clubs does).
 */
function partShape(shape, land) {
  const polys = land.flat();
  const areas = polys.map(polyAreaKm2);
  const main = polys[areas.indexOf(Math.max(...areas))];
  return { name: shape.name, polys, outline: shape.polys, partial: true,
    near: polys.filter(poly => poly === main || kmToPolys(centroidOf([poly]), [main]) <= FOCUS_KM) };
}

/** Polygons wound as RFC 7946 has them, and geoBoundaries and polygon-clipping do: outer rings anticlockwise, holes clockwise. */
function rewound(polys) {
  const signed = ring => ring.reduce((sum, [x, y], i) => (i ? sum + ring[i - 1][0] * y - x * ring[i - 1][1] : 0), 0);
  return polys.map(poly => poly.map((ring, k) => ((signed(ring) > 0) === (k === 0) ? ring : [...ring].reverse())));
}

/**
 * The index of the item of `list` (each `{ polys, bbox }`) holding a point, else of the nearest (the first of equals):
 * `memberIndex(list)` gives the function, each item's polygons indexed once (polysIndex) for the points it is asked about.
 */
function memberIndex(list) {
  const indexed = list.map(() => null);
  const at = i => (indexed[i] ??= polysIndex(list[i].polys));
  return point => {
    const hit = list.findIndex((item, i) => point[0] >= item.bbox[0] && point[0] <= item.bbox[2] && point[1] >= item.bbox[1] && point[1] <= item.bbox[3] && at(i).inside(point));
    if (hit >= 0) return hit;
    return nearestOf(list.map((_, i) => i), at, point);
  };
}
const memberOf = list => { const find = memberIndex(list); return point => list[find(point)]; };

/**
 * Of the indices `among`, the one whose polygons (`at(i)`: polysIndex) lie nearest a point, the lowest of equals, -1 for
 * none: as kmToPolys over them in order finds it, the ones whose boxes lie beyond the nearest found so far never measured.
 */
function nearestOf(among, at, point) {
  let best = -1, bestKm = Infinity;
  for (const [low, i] of among.map(i => [at(i).lowKm(point), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (low > bestKm) break;
    const km = at(i).km(point);
    if (km < bestKm || (km === bestKm && i < best)) { bestKm = km; best = i; }
  }
  return best;
}

/**
 * A country's admin units on one topology, with the tree of its regions above them: `{ spec, units, geoms, topo,
 * adjacency, tree, pathOf, layers, outside }`. The units are the country's finest level (COUNTRIES: its communes, parishes
 * or cadastral areas where the sources have them), so all geometry comes from one layer and a region's border is its
 * units'; every coarser level only groups them, each unit by its interior point, made to nest (nestLevels). A region
 * node is `{ key, name, members: [unit], children: Map, area }`, a unit a node without children; `pathOf[unit]` lists the
 * nodes from the top region down to the unit's own. Land the world `outline` leaves out is not among them.
 */
async function loadCountry(source, shapeId, outline, log) {
  const spec = COUNTRIES[shapeId];
  if (!spec) throw new Error(`Clubs share ${shapeId}, which has no levels in COUNTRIES`);
  const rows = await source.layers(spec.iso3);
  checkLevels(shapeId, spec, rows);
  const rowAt = level => {
    const row = rows.find(r => r.boundaryType === level);
    if (!row) throw new Error(`No geoBoundaries ${spec.iso3} ${level} layer`);
    return row;
  };
  const shapes = async (level, label = level) => (await source.features(rowAt(level)))
    .filter(f => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
    .map((f, i) => ({ id: `${label}-${i}`, iso: f.properties.shapeISO, name: f.properties.shapeName || `${label} ${i + 1}`, polys: polysOf(f.geometry) }))
    .filter(u => u.polys.length)
    .map(u => ({ ...u, bbox: bboxOf(u.polys) }));
  const unitLevel = spec.levels.at(-1);
  let units, layers;
  if (unitLevel === ONS_DISTRICTS) {
    // England's districts: the ONS's, those of the home nation's code letter (E…, W…, S…, N…). The ONS's service winds
    // its rings clockwise (Esri's order); every other source and polygon-clipping wind outer rings anticlockwise, and a
    // merge across the two would stitch Cheshire inside out, so they are wound the other way round.
    const letter = { 'GB-ENG': 'E', 'GB-WLS': 'W', 'GB-SCT': 'S', 'GB-NIR': 'N' }[spec.part];
    units = (await source.onsDistricts())
      .filter(f => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon') && f.properties.lad19cd.startsWith(letter))
      .map(f => ({ id: `LAD-${f.properties.lad19cd}`, name: f.properties.lad19nm, polys: rewound(polysOf(f.geometry)) }))
      .filter(u => u.polys.length)
      .map(u => ({ ...u, bbox: bboxOf(u.polys) }));
    layers = [{ iso3: spec.iso3, level: 'ONS LAD 2019', license: ONS_LAD_LICENSE, source: ONS_LAD_SOURCE, year: '2019', url: ONS_LAD_URL, use: 'units' }];
  } else {
    units = await shapes(unitLevel);
    layers = [{ ...layerOf(rowAt(unitLevel)), use: 'units' }];
    // Land the finest layer leaves out comes from the level above it, as on the country maps: Russia's districts have no
    // Moscow and no St Petersburg, federal cities, whose clubs would otherwise stand on the districts around them.
    const parent = spec.levels.at(-2);
    if (parent && /^ADM\d$/.test(parent)) {
      const { units: all, filled } = await source.fillParents(units, rowAt(parent));
      if (filled.length) {
        log(`  ${shapeId} ${spec.iso3}: ${unitLevel} filled from ${parent}: ${filled.join(', ')}`);
        units = all.map(u => (units.includes(u) ? u : { ...u, id: `fill-${u.id}`, bbox: bboxOf(u.polys) }));
      }
    }
  }
  if (spec.part) {
    const parts = await shapes('ADM1');
    if (!parts.some(p => p.iso === spec.part)) throw new Error(`No ${spec.part} in ${spec.iso3} ADM1`);
    const partOf = memberOf(parts);
    units = units.filter(u => partOf(interiorPoint(u.polys)).iso === spec.part);
    layers.push({ ...layerOf(rowAt('ADM1')), use: 'grouping' });
  }
  // Only the regions `within` names; the others are kept apart, so the land beyond them stays off the map (fitToOutline).
  let outside = null;
  if (spec.within) {
    const parts = await shapes('ADM1'), kept = new Set(WITHIN[spec.within]);
    const unknown = [...kept].filter(iso => !parts.some(p => p.iso === iso));
    if (unknown.length) throw new Error(`No ${unknown.join(', ')} in ${spec.iso3} ADM1`);
    const partOf = memberOf(parts);
    units = units.filter(u => kept.has(partOf(interiorPoint(u.polys)).iso));
    outside = parts.filter(p => !kept.has(p.iso)).flatMap(p => p.polys);
    layers.push({ ...layerOf(rowAt('ADM1')), use: 'grouping' });
  }
  const shore = polysIndex(outline);
  const onOutline = poly => {
    const point = interiorPoint([poly]);
    return shore.inside(point) || shore.km(point) <= OUTLINE_KM;
  };
  // Fragments under MIN_PART_KM2 of a unit with a larger part go: slivers where a unit's coast or estuary is drawn finer
  // than the world outline (the ONS's Ribble and Thames), which would stand as specks in a neighbour's land. The world
  // outline's own land there is filled in later by the nearest club (fitToOutline).
  const parts = polys => {
    const kept = polys.filter(poly => polyAreaKm2(poly) >= MIN_PART_KM2);
    return kept.length ? kept : polys;
  };
  units = units.map(u => ({ ...u, polys: parts(u.polys.filter(onOutline)) })).filter(u => u.polys.length);
  // A country whose units come in pieces they should not (`pieces` in COUNTRIES: Portugal's parishes) has one unit per
  // piece, grouped by where it lies: as one unit, a parish touching wherever any of its pieces touches would join land
  // that does not join (Mangualde's municipality came out in five pieces). Elsewhere a unit's pieces stay one unit, which
  // keeps a district on both banks of an estuary (Halton, Widnes and Runcorn across the Mersey) one way across it.
  if (spec.pieces) units = units.flatMap(u => (u.polys.length < 2 ? [u] : u.polys.map((poly, k) => ({ ...u, id: k ? `${u.id}.${k}` : u.id, polys: [poly] }))));
  units = units.map(u => ({ ...u, bbox: bboxOf(u.polys) }));
  // The coarser levels, coarsest first: geoBoundaries', or Natural Earth's groups of a home nation's councils.
  const levels = [];
  for (const level of spec.levels.slice(0, -1)) {
    if (level.startsWith('NE:')) {
      const field = level.slice(3);
      levels.push(naturalEarthGroups(await source.naturalEarth(), spec, field, polysOf).map(r => ({ ...r, bbox: bboxOf(r.polys) })));
      layers.push({ iso3: spec.iso3, level: `Natural Earth admin-1 ${field}`, license: 'Public Domain',
        source: 'Natural Earth 1:10m Cultural Vectors, Admin 1 - States, Provinces (v5.1.2)', url: NE_URL, use: 'grouping' });
    } else {
      levels.push(await shapes(level));
      layers.push({ ...layerOf(rowAt(level)), use: 'grouping' });
    }
  }
  const topo = topology({ units: { type: 'FeatureCollection', features: units.map((u, i) => ({ type: 'Feature', id: i, properties: {}, geometry: multi(u.polys) })) } });
  const geoms = topo.objects.units.geometries;
  const adjacency = neighbors(geoms);
  const points = units.map(u => interiorPoint(u.polys)), areas = units.map(u => polysAreaKm2(u.polys));
  const assign = levels.map(list => points.map(memberIndex(list)));
  // A region's units facing each other across a strait (at most CITY_LINK_KM of water between two landmasses) count as
  // joined while the levels are made to nest, so a city on two shores stays one region: Istanbul's Asian districts
  // otherwise went to Kocaeli, whose one club then started on all of it, Kadıköy and Üsküdar with it.
  const joined = adjacency.map(list => [...list]);
  const { comp: landmass } = components(adjacency);
  assign.forEach(regions => {
    const byRegion = new Map();
    regions.forEach((r, u) => { if (!byRegion.has(r)) byRegion.set(r, []); byRegion.get(r).push(u); });
    for (const members of byRegion.values()) {
      if (members.length < 2) continue;
      const inside = new Set(members), seen = new Set([members[0]]), stack = [members[0]];
      while (stack.length) for (const v of adjacency[stack.pop()]) if (inside.has(v) && !seen.has(v)) { seen.add(v); stack.push(v); }
      if (seen.size === members.length) continue;
      // Every unit around the region is looked at, so a gap counts only where no unit's land lies in it.
      const [w, south, e, n] = bboxOf(members.flatMap(u => units[u].polys));
      const pad = 2 * CITY_LINK_KM / 111, padX = pad / Math.max(0.05, Math.cos(Math.max(Math.abs(south), Math.abs(n)) * Math.PI / 180));
      const near = units.map((u, i) => i).filter(i => units[i].bbox[0] <= e + padX && units[i].bbox[2] >= w - padX && units[i].bbox[1] <= n + pad && units[i].bbox[3] >= south - pad);
      facingSections(near.map(u => units[u].polys), CITY_LINK_KM).forEach((list, a) => list.forEach(b => {
        const i = near[a], j = near[b];
        if (i !== j && landmass[i] !== landmass[j] && inside.has(i) && inside.has(j) && !joined[i].includes(j)) joined[i].push(j);
      }));
    }
  });
  const moved = nestLevels(levels, assign, points, areas, joined);
  const tree = { key: spec.iso3, name: spec.iso3, members: [], children: new Map(), area: 0 };
  const pathOf = units.map(() => []);
  units.forEach((unit, i) => {
    let node = tree;
    node.members.push(i);
    node.area += areas[i];
    for (const key of [...levels.map((list, k) => list[assign[k][i]]), unit]) {
      if (!node.children.has(key.id)) node.children.set(key.id, { key: key.id, name: key.name, members: [], children: new Map(), area: 0 });
      node = node.children.get(key.id);
      node.members.push(i);
      node.area += areas[i];
      pathOf[i].push(node);
    }
  });
  log(`  ${shapeId} ${spec.iso3}${spec.part ? ` ${spec.part}` : ''}${spec.within ? ` within ${spec.within}` : ''}: ${units.length} ${unitLevel} units`
    + ` under ${levels.map((list, k) => `${new Set(assign[k]).size} ${spec.levels[k]}`).join(', ') || 'no region'}${moved ? ` (${moved} units moved to nest)` : ''}`);
  return { spec, units, geoms, topo, adjacency, tree, pathOf, layers, outside };
}

/**
 * The units a country's clubs grow over, each `{ id, name, members: [base unit], whole, zone }`, `zone` being the clubs (by
 * index) that may take it, or null for any. A region with at most one club stays whole, and one with no club goes whole to
 * whichever neighbour takes it, unless it is larger than a club's share; a region with two or more clubs is split one
 * level down between them, and only they may take its land. The same holds at every level below, down to the communes
 * (COUNTRIES): a province with one club goes whole to it, a commune with two is the one place a club's land is cut
 * between them (the partition's crowd cut). A region with one club is that club's start (every club starts on its
 * ground). A city-state is too small for its clubs and is first joined to its largest neighbouring region, whose land its
 * clubs then share; when that region has no club of its own, it is split as finely as theirs but stays open to every
 * club, as any empty region. Reserved for them, its far side went to them across it (Castilla-La Mancha, joined to
 * Valencia's city-state, gave Valencia CF Toledo, 70 km from Madrid, and boxed Atlético and Rayo into Madrid's region).
 */
function regionalUnits(country, homes) {
  const { units, adjacency, tree, pathOf } = country;
  const unitOfHome = homes.map(home => {
    const inside = units.findIndex(u => home[0] >= u.bbox[0] && home[0] <= u.bbox[2] && home[1] >= u.bbox[1] && home[1] <= u.bbox[3] && pointInPolys(home, u.polys));
    if (inside >= 0) return inside;
    let best = 0, bestKm = Infinity;
    units.forEach((u, i) => { const km = kmToPolys(home, u.polys); if (km < bestKm) { bestKm = km; best = i; } });
    return best;
  });
  const clubsIn = new Map();
  unitOfHome.forEach((unit, club) => {
    for (const node of pathOf[unit]) {
      if (!clubsIn.has(node)) clubsIn.set(node, []);
      clubsIn.get(node).push(club);
    }
  });
  const here = node => clubsIn.get(node) || [];
  const fair = tree.area / homes.length;
  const out = [];
  const emit = (node, zone) => out.push({ id: node.key, name: node.name, members: node.members, zone: zone ? new Set(zone) : null, whole: here(node).length < 2 });
  // An empty region next to a crowded one (two or more clubs, at the same level) is split one level down too, so that
  // crowd shares it: whole, it would go to the first club to reach it and shut the others in, to start far away (Moscow
  // Oblast around Moscow's clubs, Kocaeli and Tekirdağ around Istanbul's).
  const nextToCrowd = (node, depth) => node.members.some(u => adjacency[u].some(v => pathOf[v][depth] !== node && here(pathOf[v][depth]).length >= 2));
  // A city's crowd (three or more clubs within CROWD_KM) reaches an empty region that its clubs' land grows into, whole or
  // not, one level down where the region is large: whole counties beside London (Hertfordshire, 1,640 km²) left a club on a
  // few boroughs in the middle no way out but through its neighbours' land.
  const crowdHomes = homes.filter((h, i) => homes.filter((g, j) => j !== i && kmBetween(h, g) <= CROWD_KM).length >= 2);
  const nearCrowd = node => node.area > CROWD_SPLIT_KM2 && node.members.some(u => crowdHomes.some(h => kmToPolys(h, units[u].polys) <= CROWD_NEAR_KM));
  // `forced`: a top region joined to another that holds clubs of its own, so its land is shared with the other's clubs too.
  const expand = (node, zone, forced, depth = 0) => {
    const clubs = here(node);
    const inner = forced ? zone : clubs.length ? { clubs, share: node.area / clubs.length } : zone;
    const tooLarge = !clubs.length && node.area > (depth ? FREE_LOWER : FREE_TOP) * (zone ? zone.share : fair);
    const split = clubs.length >= 2 || forced || tooLarge || (!clubs.length && node.children.size && (nextToCrowd(node, depth) || nearCrowd(node)));
    if (!node.children.size || !split) return emit(node, clubs.length >= 2 ? clubs : zone?.open ? null : zone?.clubs);
    for (const child of node.children.values()) expand(child, inner, false, depth + 1);
    return null;
  };
  // Top regions, joined while one is too small for its clubs.
  const tops = [...tree.children.values()];
  // A country of one level (Moldova, Montenegro) has no regions to join. There, a unit with one neighbour goes with it (as
  // Blackpool would with Lancashire): alone, it would be shut in by whichever club took the larger one. England's counties
  // do this for its boroughs and cities (Nottingham goes whole with Nottinghamshire to their one club).
  if (country.spec.levels.length === 1) {
    const hostOf = u => {
      const around = [...new Set(adjacency[u])];
      return around.length === 1 && pathOf[u][0].area < pathOf[around[0]][0].area ? around[0] : u;
    };
    const rootOf = u => { const host = hostOf(u); return host === u ? u : rootOf(host); };
    const groups = new Map();
    units.forEach((_, u) => groups.set(rootOf(u), [...(groups.get(rootOf(u)) || []), u]));
    for (const [root, list] of groups) {
      const node = { key: pathOf[root][0].key, name: pathOf[root][0].name, members: list };
      clubsIn.set(node, list.flatMap(u => here(pathOf[u][0])));
      emit(node, null);
    }
    return out;
  }
  const topOf = new Map();
  tops.forEach((node, i) => node.members.forEach(u => topOf.set(u, i)));
  const groupOf = tops.map((_, i) => i);
  const members = tops.map((node, i) => [i]);
  const areaOf = g => members[g].reduce((sum, i) => sum + tops[i].area, 0);
  const clubsOf = g => members[g].reduce((sum, i) => sum + here(tops[i]).length, 0);
  const touching = g => {
    const seen = new Set();
    for (const i of members[g]) for (const u of tops[i].members) for (const v of adjacency[u]) {
      const other = groupOf[topOf.get(v)];
      if (other !== g) seen.add(other);
    }
    return [...seen];
  };
  for (let again = true; again;) {
    again = false;
    for (let g = 0; g < members.length; g++) {
      if (!members[g].length || !clubsOf(g) || areaOf(g) / clubsOf(g) >= TINY_REGION * fair) continue;
      const around = touching(g).sort((a, b) => areaOf(b) - areaOf(a) || a - b);
      const empty = around.find(h => !clubsOf(h));
      const next = empty != null && (areaOf(g) + areaOf(empty)) / clubsOf(g) >= TINY_REGION * fair ? empty : around[0];
      if (next == null) continue;
      for (const i of members[next]) groupOf[i] = g;
      members[g].push(...members[next]);
      members[next] = [];
      again = true;
    }
  }
  for (const group of members) {
    if (!group.length) continue;
    const clubs = group.flatMap(i => here(tops[i]));
    const zone = group.length > 1 && clubs.length ? { clubs, share: group.reduce((sum, i) => sum + tops[i].area, 0) / clubs.length } : null;
    for (const i of group) {
      const own = here(tops[i]).length;
      expand(tops[i], zone && !own ? { ...zone, open: true } : zone, !!zone && own > 0 && clubs.length > own, 0);
    }
  }
  return out;
}

// Clubs at one ground (within SAME_GROUND_KM) on a map that splits whole countries between a few clubs (the esports' world
// maps, `apartGrounds`) start this far apart around it: the partition then fans them like two clubs of one city rather
// than cutting one team's land about the ground on a grid as wide as its share of the country, whose cells, fitted to the
// world's 1:50m coast, can leave one of them no land at its ground (Stockholm's islands: NiP and GODSENT, 2021).
const APART_KM = 0.35;
// Only a pair: three or more clubs at one ground stay one team, whose land is split evenly on the grid about it (ten LCK
// teams at Seoul's two points, League of Legends 2026: 9,000 to 12,000 km² each; on a circle Hanjin Brion was boxed in
// with 1). Where the grid serves them worse, the crowd starts on a circle after all (splitCountry, crowdScore).
const APART_MAX = 2;

// The circle is turned, in steps of this many degrees from east, to where the country's land lies about the ground: each
// club's sector (the directions nearer its own point than any other's) holds the country's land as evenly as a turn
// allows. Unturned, Istanbul's two clubs started east and west of it, were fanned along its meridian, and one kept Thrace
// (23,700 km² of Turkey's 780,000; Valorant and Counter-Strike); turned, the line runs across Anatolia.
const TURN_STEP = 5;
// The land is weighed on a grid of this many points a side over the country's box.
const LAND_GRID = 160;

/** Points of a grid over `polys` that lie in them, each `[lon, lat, weight]` weighted by its cell's area. */
function landSamples(polys) {
  const [w, s, e, n] = bboxOf(polys), index = polysIndex(polys), out = [];
  for (let i = 0; i < LAND_GRID; i++) for (let j = 0; j < LAND_GRID; j++) {
    const p = [w + ((i + 0.5) * (e - w)) / LAND_GRID, s + ((j + 0.5) * (n - s)) / LAND_GRID];
    if (index.inside(p)) out.push([p[0], p[1], Math.cos(p[1] * Math.PI / 180)]);
  }
  return out;
}

/**
 * The turn (radians from east) of `count` points evenly spread about `centre` whose sectors split `samples`' land most
 * evenly: the smallest sector the largest, the first such turn of TURN_STEP's (east, unturned, where every turn ties).
 */
function groundTurn(centre, count, samples) {
  const kx = Math.cos(centre[1] * Math.PI / 180), wedge = (2 * Math.PI) / count;
  const angles = samples.map(([x, y]) => Math.atan2(y - centre[1], (x - centre[0]) * kx));
  let best = 0, bestLow = -1;
  for (let step = 0; step * TURN_STEP < 360 / count; step++) {
    const turn = (step * TURN_STEP * Math.PI) / 180, land = new Array(count).fill(0);
    angles.forEach((a, k) => {
      const at = ((a - turn) / wedge % count + count + 0.5) % count;
      land[Math.floor(at) % count] += samples[k][2];
    });
    const low = Math.min(...land);
    if (low > bestLow + 1e-9) { bestLow = low; best = turn; }
  }
  return best;
}

/**
 * Each pair of points within SAME_GROUND_KM of each other spread APART_KM apart about the first, a larger group left
 * (groups of up to `most` spread on a circle, APART_KM between neighbours); given the country's `polys`, the circle
 * turned so its land falls evenly between their sectors (groundTurn).
 */
export function spreadGrounds(points, polys = null, most = APART_MAX) {
  const groups = [];
  points.forEach((p, i) => {
    const g = groups.find(list => kmBetween(points[list[0]], p) <= SAME_GROUND_KM);
    if (g) g.push(i); else groups.push([i]);
  });
  const out = points.map(p => [...p]);
  let samples = null;
  for (const list of groups) {
    if (list.length < 2 || list.length > most) continue;
    const [x0, y0] = points[list[0]];
    const r = APART_KM / (2 * Math.sin(Math.PI / list.length));
    const kx = (EARTH_KM * Math.PI / 180) * Math.cos(y0 * Math.PI / 180), ky = EARTH_KM * Math.PI / 180;
    const turn = polys ? groundTurn([x0, y0], list.length, (samples ??= landSamples(polys))) : 0;
    list.forEach((i, k) => {
      const a = turn + (2 * Math.PI * k) / list.length;
      out[i] = [x0 + (r * Math.cos(a)) / kx, y0 + (r * Math.sin(a)) / ky];
    });
  }
  return out;
}

// A ground off its country's 1:50m outline (a port's centre the coast passes as water: Stockholm's, 0.8 km out) starts
// this far inside the nearest coast on the esports' maps, so the land its club starts on is land the outline keeps.
const ONSHORE_KM = 0.4;

/** `p` if it lies in `polys`, else the point ONSHORE_KM (or less, where the land is narrower) inside their nearest edge. */
export function onshore(p, polys) {
  if (pointInPolys(p, polys)) return p;
  const kx = Math.cos(p[1] * Math.PI / 180) * EARTH_KM * Math.PI / 180, ky = EARTH_KM * Math.PI / 180;
  let best = Infinity, q = p;
  for (const poly of polys) for (const ring of poly) for (let i = 0; i + 1 < ring.length; i++) {
    const ax = (ring[i][0] - p[0]) * kx, ay = (ring[i][1] - p[1]) * ky, bx = (ring[i + 1][0] - p[0]) * kx, by = (ring[i + 1][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    const x = ax + t * dx, y = ay + t * dy, d = x * x + y * y;
    if (d < best) { best = d; q = [x, y]; }
  }
  const away = Math.sqrt(best);
  for (const km of [ONSHORE_KM, ONSHORE_KM / 2, ONSHORE_KM / 4, 0.01]) {
    const r = (away + km) / away;
    const point = [p[0] + (q[0] * r) / kx, p[1] + (q[1] * r) / ky];
    if (pointInPolys(point, polys)) return point;
  }
  return p;
}

// On the esports' maps a club of its own within this many km of two or more clubs at one ground shares that ground for the
// split (making it a crowd, more than APART_MAX), then takes the crowd's share that holds its own ground. Fanned out from
// the crowd instead (Cloud9 at Santa Monica, 23 km from Valorant's four at Los Angeles), it took a sector of the country
// and left the crowd a wedge whose split gave three of the four 1,000 to 7,000 km² of the United States; as one ground the
// five hold 730,000 to 1,160,000 km² each. A pair fanned with it was left two thin wedges, which the map's simplifying
// then shaved (Counter-Strike 2015: TSM and CLG at Los Angeles, 76,000 and 86,000 km² split, 20,000 and 14,000 drawn).
const CITY_REACH_KM = 30;

/**
 * `points` with each lone club within CITY_REACH_KM of two or more at one ground (within SAME_GROUND_KM of the first) moved
 * onto it: `{ points, moved }`, `moved` each moved club's index -> its own point.
 */
export function joinCrowds(points) {
  const groups = [];
  points.forEach((p, i) => {
    const g = groups.find(list => kmBetween(points[list[0]], p) <= SAME_GROUND_KM);
    if (g) g.push(i); else groups.push([i]);
  });
  const out = points.map(p => [...p]), moved = new Map();
  for (const crowd of groups.filter(list => list.length >= 2)) {
    const at = points[crowd[0]];
    for (const [i] of groups.filter(list => list.length === 1)) {
      if (!moved.has(i) && kmBetween(points[i], at) <= CITY_REACH_KM) { out[i] = [...at]; moved.set(i, points[i]); }
    }
  }
  return { points: out, moved };
}

/**
 * A crowd's shares relabelled so each club moved onto its ground (joinCrowds) holds its own ground: the unit holding that
 * point (else the nearest) is a crowd club's, whose land and the moved club's are swapped. The shares are equal (one
 * section a club), so the split stays as fair. `homes` are the joined points (one per crowd, before any circle), so a
 * crowd on a circle swaps within itself too. `owner` (unit -> club) is changed in place.
 */
function ownGrounds(units, owner, moved, homes) {
  const settled = new Set();
  for (const [c, own] of moved) {
    let k = units.findIndex(u => pointInPolys(own, u.polys));
    if (k < 0) k = units.reduce((best, u, i) => (best < 0 || kmToPolys(own, u.polys) < kmToPolys(own, units[best].polys) ? i : best), -1);
    const d = owner[k];
    if (d === c || d == null || settled.has(d) || kmBetween(homes[d], homes[c]) > SAME_GROUND_KM) { settled.add(c); continue; }
    owner.forEach((o, u) => { owner[u] = o === c ? d : o === d ? c : o; });
    settled.add(c);
  }
}

/**
 * A country's land split between its clubs (strongest first), on its world outline: `{ land: [polys], unitCounts }`, one
 * each per club. With `apart` (the esports' maps), each club starts on its outline's land (onshore), and a pair at one
 * ground starts apart about it (spreadGrounds); a lone club near a crowd at one ground shares it, then takes the crowd's
 * share holding its own (joinCrowds, ownGrounds). A crowd of three or more at one ground is split both on the grid and
 * on a circle (`circles`), and the better kept (crowdScore). A split that still leaves a club crumbs is tried again with
 * land across a city's straits a neighbour's (`straits`, rescueSplit).
 */
function splitCountry(country, shape, clubs, log, apart = false, circles = false, straits = false) {
  const joined = apart ? joinCrowds(clubs.map(club => onshore(club.home, shape.polys))) : { points: null, moved: new Map() };
  const homes = apart ? spreadGrounds(joined.points, shape.polys, circles ? Infinity : APART_MAX) : clubs.map(club => club.home);
  const list = regionalUnits(country, homes);
  const rawUnits = list.map(unit => ({
    id: unit.id, name: unit.name, whole: unit.whole, zone: unit.zone,
    polys: polysOf(feature(country.topo, mergeArcs(country.topo, unit.members.map(i => country.geoms[i]))).geometry),
  }));
  const total = rawUnits.reduce((sum, unit) => sum + polysAreaKm2(unit.polys), 0);
  // Fans of whole units: a city's clubs share out the land nearest any of them along its communes, crossing its straits,
  // and only a commune two of them share is cut. Every club starts on its own ground, however crowded its city.
  const { units, topo, owner, shift, dropped, fans } = partitionCountry(rawUnits, homes, {
    sections: clubs.length, maxGapKm: MAX_GAP_KM, allowed: (club, unit) => !unit.zone || unit.zone.has(club),
    fair: { minKm2: Math.max(MIN_CLUB_KM2, MIN_SHARE * total / clubs.length) }, fan: 'units', balance: BALANCE,
    ...(straits ? { waterKm: CITY_LINK_KM } : {}),
  });
  if (fans.length) log(`    ${shape.name}: fanned ${fans.map(fan => fan.members.map(c => clubs[c].name).join(' + ')).join('; ')}`);
  if (joined.moved.size) {
    ownGrounds(units, owner, joined.moved, joined.points);
    log(`    ${shape.name}: ${[...joined.moved.keys()].map(c => clubs[c].name).join(', ')} shared a crowd's ground`);
    for (const [c, own] of joined.moved) homes[c] = own;
  }
  if (shift) throw new Error(`${shape.name} crosses the antimeridian`);
  if (dropped.length) log(`    ${shape.name}: dropped overseas ${dropped.join(', ')}`);
  const strays = units.filter((unit, u) => unit.zone && !unit.zone.has(owner[u]));
  if (strays.length) log(`    ${shape.name}: ${strays.length} units went outside their region's clubs (${strays.slice(0, 4).map(u => u.name).join(', ')})`);
  const territories = dissolve(topo, owner, clubs.length).map(polysOf);
  // A territory is its units merged on their shared arcs: a merge that loses land (rings wound against each other, as the
  // ONS's were) stops the build.
  clubs.forEach((club, c) => {
    const want = units.reduce((sum, u, k) => sum + (owner[k] === c ? u.area : 0), 0), got = polysAreaKm2(territories[c]);
    if (Math.abs(got - want) > Math.max(5, 0.002 * want)) throw new Error(`${shape.name}: ${club.name}'s units hold ${Math.round(want)} km², merged ${Math.round(got)} km²`);
  });
  const all = polysOf(feature(topo, mergeArcs(topo, topo.objects.units.geometries)).geometry);
  const land = fitToOutline(territories, all, shape.polys, shape.name, country.outside, homes);
  absorbSpecks(land, homes);
  const split = { land, unitCounts: clubs.map((_, c) => owner.filter(o => o === c).length) };
  // A crowd of three or more at one ground (a club joined to it, joinCrowds, included) is split both ways, on the grid and
  // on a circle, and the better kept: each ground held, then the most land for the country's smallest club. Neither wins
  // everywhere: on the grid, NiP's few km² by Stockholm's ground (2015) were an island the map drops, and two of
  // Washington's three of 2009 got 45 and 83 km²; on a circle, Washington's four of 2011 left Ultimax 44.
  const crowd = c => joined.points.filter((p, d) => d !== c && kmBetween(p, joined.points[c]) <= SAME_GROUND_KM).length >= 2;
  if (!apart || circles || straits) return split;
  const crowded = clubs.some((_, c) => crowd(c));
  if (!crowded) return rescueSplit(country, shape, clubs, log, split, false);
  const circle = splitCountry(country, shape, clubs, log, apart, true);
  const [grid, round] = [split, circle].map(one => crowdScore(one.land, clubs, crowd));
  const better = round.lost < grid.lost || (round.lost === grid.lost && round.low > grid.low);
  log(`    ${shape.name}: a crowd at one ground on ${better ? 'a circle' : 'the grid'} (grid: ${saidScore(grid)}; circle: ${saidScore(round)})`);
  return rescueSplit(country, shape, clubs, log, better ? circle : split, true);
}

const saidScore = score => `${score.lost ? `${score.lost} grounds lost, ` : ''}smallest ${Math.round(score.low)} km²`;

// On the esports' maps a country's split that leaves a club under this share of the country's land per club (Istanbul's
// FUT on Thrace alone, 24,000 km² of Turkey's 780,000) is tried again (rescueSplit).
const CRUMB_SHARE = 0.1;

/**
 * An esports country's split (`split`, splitCountry's best on the grid and, for a crowd at one ground, on a circle) that
 * leaves a club crumbs (under CRUMB_SHARE of the country's land per club), tried again each way it was tried with land
 * across up to CITY_LINK_KM of water a neighbour's, as a city's clubs cross its strait by its bridges. The partition links
 * a city's straits only between landmasses (cityStraits), and Çanakkale's province, on both shores of the Dardanelles,
 * makes Thrace and Anatolia one: Istanbul's clubs were not linked across the Bosphorus, and the one that went round by
 * Gallipoli took all of Anatolia. The split whose grounds are all held (every club's, crowdScore) and whose smallest club
 * holds the most is kept; the first split where none does better.
 */
function rescueSplit(country, shape, clubs, log, split, crowded) {
  const areas = split.land.map(polys => polysAreaKm2(polys));
  const share = areas.reduce((a, b) => a + b, 0) / clubs.length;
  if (clubs.length < 2 || Math.min(...areas) >= CRUMB_SHARE * share) return split;
  const everyone = () => true;
  let best = { split, score: crowdScore(split.land, clubs, everyone), way: null };
  const tried = [`as split: ${saidScore(best.score)}`];
  for (const circles of crowded ? [false, true] : [false]) {
    const next = splitCountry(country, shape, clubs, log, true, circles, true);
    const score = crowdScore(next.land, clubs, everyone);
    const way = `across straits${crowded ? (circles ? ' on a circle' : ' on the grid') : ''}`;
    tried.push(`${way}: ${saidScore(score)}`);
    if (score.lost < best.score.lost || (score.lost === best.score.lost && score.low > best.score.low)) best = { split: next, score, way };
  }
  log(`    ${shape.name}: a club left crumbs, ${best.way ? `split again ${best.way}` : 'kept as split'} (${tried.join('; ')})`);
  return best.split;
}

/**
 * How a country's split serves its clubs, as the map keeps each one's land (sectionTopology keeps its largest piece, those
 * of MIN_AREA_KM2 or more, any holding its ground and any bordering another club's land; of the small pieces only those
 * near the ground are tested for a border, the others counted as dropped): `lost`, how many of the `crowd`'s clubs hold
 * no land at their ground as the map checks it (groundProblem), and `low`, the smallest club's land in km².
 */
function crowdScore(land, clubs, crowd) {
  const boxes = land.map(polys => bboxOf(polys));
  const touches = (poly, c) => {
    const box = bboxOf([poly]);
    return land.some((other, d) => d !== c && !(box[0] > boxes[d][2] || box[2] < boxes[d][0] || box[1] > boxes[d][3] || box[3] < boxes[d][1])
      && poly[0].some(p => kmToPolys(p, other) < 0.01));
  };
  const lands = land.map((polys, c) => {
    const areas = polys.map(poly => polyAreaKm2(poly)), largest = areas.indexOf(Math.max(...areas)), home = clubs[c].home;
    const kept = polys.filter((poly, k) => k === largest || areas[k] >= MIN_AREA_KM2 || pointInPolys(home, [poly])
      || (kmToPolys(home, [poly]) <= 2 * SHARED_SLACK_KM && touches(poly, c)));
    return { polys: kept, box: bboxOf(kept) };
  });
  const sharing = c => clubs.some((other, d) => d !== c && kmBetween(other.home, clubs[c].home) <= SAME_GROUND_KM);
  const lost = clubs.filter((club, c) => crowd(c) && groundProblem(club.home, c, lands, sharing(c) ? SHARED_SLACK_KM : GROUND_SLACK_KM)).length;
  return { lost, low: Math.min(...lands.map(land => polysAreaKm2(land.polys))) };
}

const roundPolys = (polys, digits) => polys.map(poly => poly.map(ring => {
  const out = [];
  for (const [x, y] of ring) {
    const p = [Number(x.toFixed(digits)), Number(y.toFixed(digits))];
    if (!out.length || out.at(-1)[0] !== p[0] || out.at(-1)[1] !== p[1]) out.push(p);
  }
  return out;
})).map(poly => poly.filter(ring => ring.length >= 4)).filter(poly => poly.length);

/**
 * polygon-clipping can fail on near-coincident edges: such a subject (a territory's unit borders, the same on both its
 * sides) is retried rounded, to a centimetre and then a decimetre. The world outline always keeps its exact vertices.
 */
function clipAgainst(operation, subject, outline, first) {
  for (const digits of [null, 7, 6]) {
    const polys = digits == null ? subject : roundPolys(subject, digits);
    try {
      return first === 'outline' ? operation(outline, polys) : operation(polys, outline);
    } catch (error) {
      if (digits === 6) throw error;
    }
  }
  throw new Error('unreachable');
}

/**
 * Specks: a club's pieces of land that share a border go together, as the map merges them, and a group of them under
 * SPECK_KM2, apart from the club's largest and the one nearest its ground, whose outer edge lies against one other
 * club's land for at least half its length goes to that club. A unit in pieces (408 of Spain's municipalities, England's Great
 * Yarmouth on both banks of the Yare; Portugal's parishes are split into theirs, `pieces` in COUNTRIES) goes whole to
 * its region's club, its detached pieces with it, which would otherwise stand as specks in the next club's land; so
 * does an island off another club's shore whose channel the world outline's coarser coast fills, with that fill. A
 * piece off the coast touches no one and stays. Each pass judges every group against the land as it was, and the
 * passes go on while groups move, as one move can shut the next group in. Changes `land` in place.
 */
function absorbSpecks(land, homes) {
  for (let pass = 0; pass < SPECK_PASSES; pass++) {
    const moves = speckMoves(land, homes);
    if (!moves.length) return;
    const gone = land.map(() => new Set()), gained = land.map(() => []);
    for (const { from, pieces, to } of moves) {
      for (const k of pieces) {
        gone[from].add(k);
        gained[to].push(land[from][k]);
      }
    }
    land.forEach((polys, c) => { land[c] = [...polys.filter((_, k) => !gone[c].has(k)), ...gained[c]]; });
  }
}

/** One pass of absorbSpecks: the groups that go, `{ from: club, pieces: [index], to: club }`. */
function speckMoves(land, homes) {
  const against = edgeFinder(land, SPECK_EDGE_KM);
  const moves = [];
  land.forEach((polys, c) => {
    if (polys.length < 2) return;
    const areas = polys.map(polyAreaKm2);
    // The small pieces' outer edges, each with the pieces it lies against; a club's pieces that touch join one group.
    const root = polys.map((_, k) => k);
    const find = k => (root[k] === k ? k : (root[k] = find(root[k])));
    const edges = polys.map((poly, k) => {
      if (areas[k] >= SPECK_KM2) return [];
      const ring = poly[0], list = [];
      for (let i = 1; i < ring.length; i++) {
        const others = against([(ring[i - 1][0] + ring[i][0]) / 2, (ring[i - 1][1] + ring[i][1]) / 2], c, k);
        for (const [d, j] of others) if (d === c && find(j) !== find(k)) root[find(j)] = find(k);
        list.push({ km: kmBetween(ring[i - 1], ring[i]), clubs: new Set(others.map(([d]) => d)) });
      }
      return list;
    });
    const groups = new Map();
    polys.forEach((_, k) => {
      const r = find(k);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(k);
    });
    const list = [...groups.values()];
    const sizes = list.map(group => group.reduce((sum, k) => sum + areas[k], 0));
    const largest = sizes.indexOf(Math.max(...sizes));
    // The group nearest the club's ground stays, holding it or not: a ground can stand just outside its parish where the
    // outline moved the shore (Belenenses' Restelo).
    let home = -1, homeKm = Infinity;
    if (homes[c]) {
      list.forEach((group, g) => {
        const km = kmToPolys(homes[c], group.map(k => polys[k]));
        if (km < homeKm) { homeKm = km; home = g; }
      });
    }
    list.forEach((group, g) => {
      if (g === largest || g === home || sizes[g] >= SPECK_KM2) return;
      let total = 0, best = -1, bestKm = 0;
      const along = new Map();
      for (const k of group) {
        for (const { km, clubs } of edges[k]) {
          if (clubs.has(c)) continue; // against another piece of the group: inside it
          total += km;
          for (const d of clubs) along.set(d, (along.get(d) || 0) + km);
        }
      }
      for (const [d, km] of along) if (km > bestKm) { bestKm = km; best = d; }
      if (total && bestKm >= 0.5 * total) moves.push({ from: c, pieces: group, to: best });
    });
  });
  return moves;
}

/**
 * The pieces of land whose edges pass within `km` of a point, by a grid of every ring's edges: `(point, club, piece)`
 * gives `[club, piece]` pairs, that piece itself left out.
 */
function edgeFinder(land, km) {
  const CELL = 0.02, PAD_X = 0.005, PAD_Y = 0.001; // degrees; PAD_X is 50 m of longitude up to 84°N
  const RAD = Math.PI / 180;
  const cellOf = (x, y) => Math.floor(x / CELL) * 100000 + Math.floor(y / CELL);
  const cells = new Map();
  land.forEach((polys, c) => polys.forEach((poly, k) => poly.forEach(ring => {
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = ring[i - 1], [x1, y1] = ring[i];
      const edge = { c, k, x0, y0, x1, y1 };
      for (let gx = Math.floor((Math.min(x0, x1) - PAD_X) / CELL); gx <= Math.floor((Math.max(x0, x1) + PAD_X) / CELL); gx++) {
        for (let gy = Math.floor((Math.min(y0, y1) - PAD_Y) / CELL); gy <= Math.floor((Math.max(y0, y1) + PAD_Y) / CELL); gy++) {
          const key = gx * 100000 + gy;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(edge);
        }
      }
    }
  })));
  return ([x, y], club, piece) => {
    const kx = Math.cos(y * RAD) * EARTH_KM * RAD, ky = EARTH_KM * RAD;
    const found = new Map();
    for (const e of cells.get(cellOf(x, y)) ?? []) {
      if ((e.c === club && e.k === piece) || found.has(`${e.c}:${e.k}`)) continue;
      const ax = (e.x0 - x) * kx, ay = (e.y0 - y) * ky, dx = (e.x1 - e.x0) * kx, dy = (e.y1 - e.y0) * ky, len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
      if ((ax + t * dx) ** 2 + (ay + t * dy) ** 2 < km * km) found.set(`${e.c}:${e.k}`, [e.c, e.k]);
    }
    return [...found.values()];
  };
}

/**
 * Territories on a country's world outline: land outside it goes (the sources' coasts and borders differ), and each piece
 * of the outline they miss joins the nearest territory. So a country keeps the very borders the rest of the game draws.
 * One list of polygons per club: its land, then the pieces it joins, merged on their shared arcs with the whole map. A
 * country its clubs hold only part of (`outside`: the regions they may not hold) leaves out each missed piece that lies
 * nearer those regions than its clubs' land: Asian Russia, and the slivers along its borders, stay beneath the map.
 * There a missed piece holding clubs' grounds (`homes`, by club) goes to the nearest of those clubs, never beneath the
 * map: Moscow was one, a gap in Russia's districts, before loadCountry filled the federal cities from Russia's regions.
 */
function fitToOutline(territories, all, outline, name, outside = null, homes = null) {
  const land = territories.map(polys => clipAgainst(polygonClipping.intersection, polys, outline));
  const missed = clipAgainst(polygonClipping.difference, all, outline, 'outline');
  const extra = land.map(() => []);
  // Each club's land and the regions outside indexed once for the distances from every missed piece (polysIndex).
  const indexed = land.map(() => null), at = i => (indexed[i] ??= polysIndex(land[i]));
  const beyond = outside && polysIndex(outside);
  const held = land.flatMap((polys, i) => (polys.length ? [i] : []));
  for (const piece of missed) {
    const point = interiorPoint([piece]);
    const grounds = homes ? homes.flatMap((home, i) => (pointInPolys(home, [piece]) ? [i] : [])) : [];
    if (!grounds.length && outside) {
      const nearest = nearestOf(held, at, point), nearestKm = nearest < 0 ? Infinity : at(nearest).km(point);
      if (beyond.lowKm(point) < nearestKm && beyond.km(point) < nearestKm) continue;
    }
    const best = nearestOf(held.filter(i => !grounds.length || grounds.includes(i)), at, point);
    if (best < 0) throw new Error(`${name}: nothing to join a missed piece to`);
    extra[best].push(piece);
  }
  land.forEach((polys, i) => { if (!polys.length) throw new Error(`${name}: club ${i + 1} has no land on the outline`); });
  return land.map((polys, i) => [...polys, ...extra[i]]);
}

/** "Rome (Lazio)" where clubs share a town; a club named after its town keeps the plain name. */
function landNames(clubs) {
  const count = new Map();
  for (const club of clubs) count.set(club.city, (count.get(club.city) || 0) + 1);
  const label = club => club.name.replace(/\b(FC|CF|SK|JK|FK|AC|SC|CD|SD|UD|RC|RCD|CFC|SSC|SAD)\b\.?/g, '').replace(/\s+/g, ' ').trim() || club.name;
  const names = clubs.map(club => (count.get(club.city) === 1 || label(club) === club.city ? club.city : `${club.city} (${label(club)})`));
  const repeated = names.find((name, i) => names.indexOf(name) !== i);
  if (repeated) throw new Error(`Two clubs' land would be called ${repeated}`);
  return names;
}

export async function buildMap({ source, spec, countries, splits, log }) {
  const { id: mapId, sport, league, name: mapName = 'Europe', theatre = null, seasons, clubs, ranked = true, years = [], apartGrounds = false } = spec;
  // The world map of its seasons' year (Crimea is Ukraine's to 2013/14): one map, so every season it serves must share it.
  const year = years.length ? Math.max(...years) : null;
  const eras = new Set(await Promise.all(years.map(y => source.worldEra(y))));
  if (eras.size > 1) throw new Error(`${mapId}: its seasons (${seasons.join(', ')}) stand on ${eras.size} world maps; give them maps of their own`);
  const n = clubs.length;
  const byCountry = new Map();
  clubs.forEach((club, i) => {
    if (!byCountry.has(club.shape)) byCountry.set(club.shape, []);
    byCountry.get(club.shape).push(i);
  });
  const hosts = [...byCountry.keys()];
  const land = new Array(n), unitCount = new Array(n), shapes = new Map(), layers = [];
  // A country's units and splits are kept per era of the world map, whose outlines they are fitted to.
  const era = await source.worldEra(year);
  for (const [shapeId, members] of byCountry) {
    const shape = await worldShape(source, shapeId, year);
    const within = !!COUNTRIES[shapeId]?.within;
    shapes.set(shapeId, shape);
    // A country's only club holds all of it, unless its clubs may hold only part of it (European Russia).
    if (members.length === 1 && !within) {
      land[members[0]] = shape.polys;
      unitCount[members[0]] = 1;
      continue;
    }
    const here = members.map(i => clubs[i]);
    const key = JSON.stringify([shapeId, era, here.map(club => [club.home]), apartGrounds]);
    const country = `${shapeId}|${era}`;
    if (!splits.has(key)) {
      if (!countries.has(country)) countries.set(country, await loadCountry(source, shapeId, shape.polys, log));
      splits.set(key, splitCountry(countries.get(country), shape, here, log, apartGrounds));
      // Only the latest splits are kept, each at its units' full detail (France's communes): the same clubs recur in
      // seasons next to each other, and every one of the run's 98 maps would not fit in memory.
      while (splits.size > SPLITS_KEPT) splits.delete(splits.keys().next().value);
    }
    const split = splits.get(key);
    splits.delete(key);
    splits.set(key, split);
    members.forEach((i, k) => { land[i] = split.land[k]; unitCount[i] = split.unitCounts[k]; });
    layers.push(...countries.get(country).layers);
    if (within) shapes.set(shapeId, partShape(shape, split.land));
  }
  // The world shapes of the countries the map holds only part of: the game draws them beneath it, grey where no club holds them.
  const partial = [...shapes].filter(([, shape]) => shape.partial).map(([shapeId]) => shapeId);

  // The world outlines' own vertices stay, so territories never part from the grey land beside them.
  const outlineVertices = new Set();
  for (const shape of shapes.values()) for (const poly of shape.outline ?? shape.polys) for (const ring of poly) for (const [x, y] of ring) outlineVertices.add(`${x},${y}`);
  // One polygon a piece: nodeRings gives every ring the vertices its neighbours cut it at, and a club's pieces then merge on shared arcs.
  const pieces = land.flatMap((polys, club) => polys.map(poly => ({ club, polys: [poly] })));
  nodeRings(pieces);
  const fitted = topology({ pieces: { type: 'FeatureCollection', features: pieces.map((piece, k) => ({ type: 'Feature', id: k, properties: {}, geometry: multi(piece.polys) })) } });
  const pieceGeoms = fitted.objects.pieces.geometries;
  // A merge that loses land (pieces meeting at a point, rings wound against each other: Coventry City's ten pieces on the
  // Top 124 of 1998/99, about Gloucestershire and Northamptonshire since it starts at its ground, merged to −889 km²) takes
  // the union of the club's pieces instead, as dissolve does.
  const sectionGeoms = clubs.map((_, c) => {
    const merged = feature(fitted, mergeArcs(fitted, pieceGeoms.filter((_, k) => pieces[k].club === c))).geometry;
    const want = polysAreaKm2(land[c]);
    if (Math.abs(polysAreaKm2(polysOf(merged)) - want) <= Math.max(5, 0.002 * want)) return merged;
    return { type: 'MultiPolygon', coordinates: polygonClipping.union(...pieces.filter(piece => piece.club === c).map(piece => piece.polys)) };
  });

  const ids = clubs.map((_, i) => `${mapId}-${String(i + 1).padStart(3, '0')}`);
  const names = landNames(clubs);
  const filtered = sectionTopology(sectionGeoms, { ids, names, unitCounts: unitCount, minAreaKm2: MIN_AREA_KM2, keepPoints: clubs.map(club => club.home) });

  const nearPolys = [...shapes.values()].flatMap(shape => shape.near);
  const nearBox = bboxOf(nearPolys);
  // A world map's land may run past the antimeridian of its mean: its box is then the arc about its centre (centreOf).
  const centre = centreOf(nearPolys, nearBox);
  if (centre.west != null) { nearBox[0] = centre.lon0 + centre.west; nearBox[2] = centre.lon0 + centre.east; }
  const pad = [(nearBox[2] - nearBox[0]) * 0.02, (nearBox[3] - nearBox[1]) * 0.02];
  const focus = [Math.floor((nearBox[0] - pad[0]) * 10) / 10, Math.floor((nearBox[1] - pad[1]) * 10) / 10,
    Math.ceil((nearBox[2] + pad[0]) * 10) / 10, Math.ceil((nearBox[3] + pad[1]) * 10) / 10].map(v => fixed(v));
  const projection = { lon0: centre.lon0, lat0: fixed(round((nearBox[1] + nearBox[3]) / 2)) };
  const sourceAreaKm2 = [...shapes.values()].reduce((sum, shape) => sum + polysAreaKm2(shape.polys), 0);
  const meta = {
    format: 1, id: mapId, name: mapName, sport, league, ...(theatre ? { theatre } : {}),
    ...(seasons ? { seasons } : {}),
    hosts, ...(partial.length ? { partial } : {}), version: '', projection, focus,
    boundaries: { provider: 'geoBoundaries', layers: dedupeLayers(layers), units: n, areaKm2: Math.round(sourceAreaKm2) },
  };
  const rows = clubs.map((club, i) => ({ id: club.id, ...(seasons ? { name: club.name } : {}), col: '', section: ids[i], home: club.home, shape: club.shape }));

  // And the vertices about each ground, so no border near one moves across it as the map is simplified; where one still
  // does, those about that ground as far again, and wider each round, and the map is simplified again.
  const nearGround = withinKmOf(clubs.map(club => club.home).filter(Boolean), GROUND_KEEP_KM);
  const guarded = new Map();
  let target = POINT_TARGET, doc, text, qtopo, astray;
  for (let round = 0; ; round++) {
    const rings = [...guarded].map(([i, km]) => [clubs[i].home, km]);
    const guard = p => rings.some(([g, km]) => Math.abs(p[1] - g[1]) * 111.2 <= km && kmBetween(p, g) <= km);
    for (;;) {
      qtopo = quantize(simplifyTopology(filtered.topo, target, p => outlineVertices.has(`${p[0]},${p[1]}`) || nearGround(p) || guard(p)), 1e5);
      delete qtopo.bbox;
      const geoms = qtopo.objects.sections.geometries;
      const sectionPolys = geoms.map(g => polysOf(feature(qtopo, g).geometry));
      // Neighbouring clubs differ in colour, across a border or across water.
      const across = facingSections(sectionPolys, facingKm(focus));
      const clubAdj = clubs.map(() => new Set());
      neighbors(geoms).forEach((list, p) => { for (const j of [...list, ...across[p]]) if (j !== p) clubAdj[p].add(j); });
      const colours = colourSections(clubAdj.map(s => [...s].sort((a, b) => a - b)));
      rows.forEach((row, i) => { row.col = colours[i]; });
      doc = { ...meta, topology: qtopo, clubs: rows };
      doc.version = `${mapId}-${contentHash(doc)}`;
      text = serialize(doc);
      if (Buffer.byteLength(text) <= MAX_BYTES || target < 6000) break;
      target = Math.floor(target * 0.85);
    }
    // Every club's land holds its ground.
    const lands = qtopo.objects.sections.geometries.map(g => { const polys = polysOf(feature(qtopo, g).geometry); return { polys, box: bboxOf(polys) }; });
    astray = clubs.map((club, i) => {
      const sharing = clubs.some((other, j) => j !== i && kmBetween(other.home, club.home) <= SAME_GROUND_KM);
      const problem = groundProblem(club.home, i, lands, sharing ? SHARED_SLACK_KM : GROUND_SLACK_KM);
      return problem && { i, text: `${club.name} ${fixed(problem.km, 2)} km out, by ${clubs[problem.holder].name}'s land` };
    }).filter(Boolean);
    if (!astray.length || round === 5) break;
    for (const { i } of astray) guarded.set(i, (guarded.get(i) ?? GROUND_KEEP_KM) * 2.5);
  }
  if (astray.length) throw new Error(`${mapId}: grounds outside their club's land: ${astray.map(a => a.text).join('; ')}`);

  // Verify with the game's own loader.
  const decoded = decodeDomestic(JSON.parse(text), mapId);
  const geoms = qtopo.objects.sections.geometries;
  const sectionPolys = geoms.map(g => polysOf(feature(qtopo, g).geometry));
  const areas = sectionPolys.map(polysAreaKm2);
  const totalArea = areas.reduce((s, a) => s + a, 0);
  const areaDiff = (totalArea - sourceAreaKm2) / sourceAreaKm2;
  if (Math.abs(areaDiff) > 0.02) throw new Error(`${mapId}: section area ${Math.round(totalArea)} km² differs from the outlines' ${Math.round(sourceAreaKm2)} km² by ${(areaDiff * 100).toFixed(2)}%`);
  const landSplit = splitOnLand(geoms, ids.map((_, i) => i)).map(c => clubs[c].name);
  if (landSplit.length) log(`  split on land: ${landSplit.join(', ')}`);
  log(`  ${n} clubs in ${hosts.length} countries, ${arcPoints(qtopo)} arc points, ${(Buffer.byteLength(text) / 1024).toFixed(1)} KB, ${Object.keys(decoded.sectionNames).length} sections decode`);
  for (const [shapeId, members] of byCountry) {
    const list = members.map(i => `${names[i]} ${Math.round(areas[i] / 1000)}k`).join(', ');
    log(`    ${shapes.get(shapeId).name}: ${list}`);
  }
  // A women's season's map serves that season alone, so it names its strongest clubs as the built-in maps do. An earlier
  // EuroLeague's may serve two seasons, so setup names the loaded season's own strongest, as an NBA era's map does. A
  // field not yet rated (`ranked` false: rugby union's before src/data/clubs.rugby-union.js) names none.
  const named = ranked && !(seasons && sport !== 'womens-football');
  const entry = { id: mapId, sport, league, name: mapName, ...(theatre ? { theatre } : {}), ...(seasons ? { seasons } : {}), clubs: n, sections: n, countries: hosts.length,
    version: doc.version, ...(named ? { top: clubs.slice(0, 3).map(club => club.name) } : {}) };
  return { entry, doc, file: outFile(mapId), text };
}

export function dedupeLayers(layers) {
  const seen = new Map();
  for (const layer of layers) seen.set(`${layer.iso3}|${layer.level}`, layer);
  return [...seen.values()].sort((a, b) => (a.iso3 + a.level).localeCompare(b.iso3 + b.level));
}

function indexModule(entries) {
  return `// GENERATED by scripts/build-europe-maps.mjs from public/domestic/eu*.json, weu*.json, euroleague.json, el*.json and
// rugbyeurope*.json; do not edit.
// The maps football clubs play on (docs/design/domestic-campaigns.md, "The Europe maps"): Europe's strongest clubs, each on
// land in its own country; women's football's (sport 'womens-football') every European club and its elite; and, with no
// \`theatre\`, basketball's EuroLeague clubs' and rugby union's European clubs' (sport 'rugby-union'). The setup
// offers a season's maps as its club theatres ('domestic:<id>'), and the loader fetches public/domestic/<id>.json on
// demand. A map with \`seasons\` is an earlier season's, played only with that season's clubs; one with \`replacedBy\` is an
// earlier season's map of before its clubs came from all of Europe, kept only for the campaigns saved on it.
// { id, sport, league, name, theatre? ('all' or 'elite'), seasons?, clubs, sections, countries, version, top?: three strongest clubs, replacedBy? }

export const EUROPE_MAPS = [
${entries.map(entry => `  ${JSON.stringify(entry)},`).join('\n')}
];
`;
}

function attributionText(entries, docs) {
  const lines = [
    'Europe maps (public/domestic/eu*.json, weu*.json, euroleague.json, el*.json and rugbyeurope*.json)',
    'Generated by scripts/build-europe-maps.mjs; do not edit.',
    '',
    `Maps: ${entries.map(entry => entry.version).join(', ')}`,
    '',
    "Each country's outline is the game's world map (public/countries-50m.json: world-atlas 2.0.2, ISC; Natural Earth 1:50m,",
    'public domain). Borders between clubs inside a country are derived (dissolved, simplified, quantized) from the',
    'administrative boundary layers below, level by level down to the communes (scripts/lib/admin-levels.mjs): geoBoundaries\',',
    'Natural Earth\'s admin-1 groups for the home nations\' counties, and the ONS\'s districts for England. Each',
    'layer keeps its own licence.',
    '',
    'geoBoundaries (https://www.geoboundaries.org), gbOpen release, each file pinned to the commit in its URL:',
    `  ${GB_CITATION}`,
    'Club grounds: scripts/data/europe-clubs.json (from the country maps, public/domestic/ATTRIBUTION.txt, and by hand);',
    "rugby union's: scripts/data/rugby-union-clubs.json (each club's ground of 2025/26 by RugbyPass's fixtures, placed by",
    'hand and checked against Wikidata, CC0); an earlier season\'s, the ground of its day by RugbyPass\'s fixtures of that',
    'season, placed by hand from Wikipedia where it is not the one of 2025/26.',
  ];
  for (const layer of dedupeLayers(docs.flatMap(doc => doc.boundaries.layers))) {
    lines.push('', `${layer.iso3} ${layer.level}${layer.use === 'grouping' ? ' (only groups the units into regions)' : ''}`);
    lines.push(`  Source: ${layer.source}${layer.year ? ` (${layer.year})` : ''}`);
    lines.push(`  Licence: ${layer.license}`);
    lines.push(`  File: ${layer.url}`);
  }
  return `${lines.join('\n')}\n`;
}

/**
 * The maps to build: for the built-in season and each earlier season with clubs (src/data/footballSeasons.js), its
 * strongest TOP_CLUBS and ELITE_CLUBS clubs. FIFA 05, FIFA 06, 1989/90 and the computed seasons have nations only, so no maps. Then the
 * women's game's (src/data/womensFootballSeasons.js), from FIFA 23 on: every European club ('Europe', the NWSL's play on
 * a map of their own, scripts/build-club-maps.mjs) and the ELITE_CLUBS strongest of them, where there are more. Then the
 * EuroLeague's: the built-in season's, then one for each run of earlier seasons with the same clubs (el<year>, named after
 * the run's first season), serving the NBA seasons of those years. Last rugby union's European clubs (rugbyUnionField).
 */
// A season whose field by results changed its clubs after its maps shipped takes maps of a new id, its letter here, so the
// campaigns saved on the maps of before still resume there: 2025/26 (eu124r2026b), when the results' blank continents
// (scripts/lib/club-strength.mjs strengthGames) were read on 23 November 2026, gained its Turkish and Czech clubs.
const FIELD_REVISIONS = { 'ea-fc-26': 'b' };

async function mapSpecs() {
  const { clubs: places } = JSON.parse(await readFile(clubsFile, 'utf8'));
  const field = (list, count) => strongestClubs(list, count).map(club => {
    const place = places[club.id];
    if (!place) throw new Error(`No place for ${club.id} (${club.name}) in ${path.relative(root, clubsFile)}`);
    return { id: club.id, name: club.name, city: place.city, home: place.home, shape: place.shape ?? club.country };
  });
  // Today's field by results (clubs.football.js `rank`, since 23 November 2026) plays on maps of ids of its own
  // (eu124b2027): the maps of before, today's strongest XIs (eu124), stay for the campaigns saved on them.
  const seasons = [{ tag: CLUBS.some(club => club.rank != null) ? todayMapTag(BUILT_IN_SEASON.year) : '', set: null, clubs: CLUBS }];
  for (const season of BUILT_IN_SEASONS) {
    const set = JSON.parse(await readFile(setFile(season.id), 'utf8'));
    if (!set.clubs.length) continue;
    // A season whose clubs come from all of Europe has maps of their own ids (eu124e2018), since 14 November 2026 (SWOS's
    // since 17 November 2026, once its other league files were read); one whose file held the seven big leagues alone
    // would keep its seven-league maps (eu124s1995, now replaced too). Since 21 November 2026 a season's field is
    // Europe's strongest by results (`rank`, scripts/lib/europe-field.mjs), on maps of ids again its own (eu124r2018).
    const ranked = set.clubs.some(club => club.rank != null);
    const allEurope = set.clubs.some(club => !BIG_LEAGUES.includes(club.league));
    seasons.push({ tag: `${ranked ? 'r' : allEurope ? 'e' : 's'}${season.year}${ranked ? FIELD_REVISIONS[season.id] ?? '' : ''}`, set: season.id, clubs: set.clubs });
  }
  const women = [{ tag: '', set: null, clubs: WOMENS_CLUBS.filter(isEuropeanClub) }];
  for (const season of BUILT_IN_WOMENS_SEASONS) {
    const set = JSON.parse(await readFile(setFile(season.id, 'womens-football'), 'utf8'));
    const clubs = set.clubs.filter(isEuropeanClub);
    if (clubs.length) women.push({ tag: `s${season.year}`, set: season.id, clubs });
  }
  const rugbyUnion = await rugbyUnionField();
  const unionSeasons = await rugbyUnionSeasonFields();
  // A map is drawn on the world map of its seasons' year (`years`: their end years; none for the built-in season's).
  const yearOf = id => [...BUILT_IN_SEASONS, ...BUILT_IN_WOMENS_SEASONS, ...BUILT_IN_BASKETBALL_SEASONS, ...BUILT_IN_RUGBY_UNION_SEASONS]
    .find(season => season.id === id)?.year;
  const withYears = spec => ({ ...spec, years: (spec.seasons ?? []).map(id => {
    if (!Number.isInteger(yearOf(id))) throw new Error(`${spec.id}: no year for season ${id}`);
    return yearOf(id);
  }) });
  return [
    ...seasons.flatMap(({ tag, set, clubs }) => [
      { id: `eu${TOP_CLUBS}${tag}`, sport: 'football', league: `Top ${TOP_CLUBS}`, theatre: 'all', seasons: set ? [set] : null, clubs: field(clubs, TOP_CLUBS) },
      { id: `eu${ELITE_CLUBS}${tag}`, sport: 'football', league: `Elite ${ELITE_CLUBS}`, theatre: 'elite', seasons: set ? [set] : null, clubs: field(clubs, ELITE_CLUBS) },
    ]),
    ...women.flatMap(({ tag, set, clubs }) => [
      { id: `weu${tag}`, sport: 'womens-football', league: 'Europe', theatre: 'all', seasons: set ? [set] : null, clubs: field(clubs, clubs.length) },
      ...(clubs.length > ELITE_CLUBS ? [{ id: `weu${ELITE_CLUBS}${tag}`, sport: 'womens-football', league: `Elite ${ELITE_CLUBS}`, theatre: 'elite',
        seasons: set ? [set] : null, clubs: field(clubs, ELITE_CLUBS) }] : []),
    ]),
    // The EuroLeague's whole league, strongest first, in the built-in season, then in each run of earlier seasons with
    // the same clubs (scripts/lib/euroleague-seasons.mjs), served with the NBA seasons of those years.
    { id: 'euroleague', sport: 'basketball', league: 'EuroLeague', seasons: null, clubs: field(EUROLEAGUE_CLUBS, EUROLEAGUE_CLUBS.length) },
    ...euroleagueSeasons(root).maps.map(map => ({ id: map.id, sport: 'basketball', league: 'EuroLeague', seasons: map.years.map(nbaSeasonOf),
      clubs: field(map.clubs, map.clubs.length) })),
    // Rugby union's European clubs of 2025/26, the built-in season's, then each earlier season's of its own.
    { id: 'rugbyeurope', sport: 'rugby-union', league: 'European clubs', seasons: null, ranked: rugbyUnion.ranked, clubs: rugbyUnion.clubs },
    ...unionSeasons.map(({ id, year, clubs }) => ({ id: `rugbyeurope${year}`, sport: 'rugby-union', league: 'European clubs', seasons: [id], clubs })),
  ].map(withYears);
}

/**
 * Rugby union's European clubs (docs/design/rugby-union.md): every club of scripts/data/rugby-union-clubs.json but the
 * URC's South African sides (`europe: false`), at its ground (`at`, [latitude, longitude]), its land named after its
 * `home`. Strongest first once src/data/clubs.rugby-union.js rates them (`ranked`); until then by name, and the map names
 * no strongest three.
 */
async function rugbyUnionField() {
  const { clubs } = JSON.parse(await readFile(rugbyUnionFile, 'utf8'));
  const places = new Map(Object.values(clubs).filter(club => club.europe !== false).map(club => [club.id, club]));
  const rated = existsSync(rugbyUnionRatings) ? (await import(pathToFileURL(rugbyUnionRatings).href)).CLUBS : null;
  const unrated = rated ? [...places.keys()].filter(id => !rated.some(club => club.id === id)) : [];
  if (unrated.length) throw new Error(`${path.relative(root, rugbyUnionRatings)} rates no ${unrated.join(', ')}`);
  const list = rated ? strongestClubs(rated.filter(club => places.has(club.id)), places.size)
    : [...places.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return {
    ranked: !!rated,
    clubs: list.map(club => {
      const { home, at, country } = places.get(club.id);
      return { id: club.id, name: club.name, city: home, home: [at[1], at[0]], shape: country };
    }),
  };
}

/**
 * Each earlier rugby union season's European clubs (docs/design/rugby-union-history.md, "The clubs"), the seasons whose
 * file holds clubs: strongest first, each at the ground it played most of its league's home games at that season
 * (scripts/lib/rugby-union-club-seasons.mjs groundsOf), its land named after that ground's town.
 */
async function rugbyUnionSeasonFields() {
  const seasons = [];
  let snapshot = null, specs = null;
  for (const season of BUILT_IN_RUGBY_UNION_SEASONS) {
    const set = JSON.parse(await readFile(setFile(season.id, 'rugby-union'), 'utf8'));
    if (!set.clubs.length) continue;
    snapshot ??= JSON.parse(await readFile(rugbyUnionSnapshot, 'utf8'));
    specs ??= JSON.parse(await readFile(rugbyUnionFile, 'utf8'));
    const s = snapshot.seasons.indexOf(set.season);
    if (s < 0) throw new Error(`${path.relative(root, rugbyUnionSnapshot)} holds no ${set.season}`);
    const rpidOf = new Map(Object.entries(clubSpecsOf(specs, season.year)).map(([rpid, spec]) => [spec.id, rpid]));
    const grounds = groundsOf(snapshot, specs, s);
    seasons.push({ id: season.id, year: season.year, clubs: strongestClubs(set.clubs, set.clubs.length).map(club => {
      const ground = grounds[rpidOf.get(club.id)];
      if (!ground) throw new Error(`${season.id}: no ground for ${club.name}`);
      return { id: club.id, name: club.name, city: ground.home, home: [ground.at[1], ground.at[0]], shape: club.country };
    }) });
  }
  return seasons;
}

/** The built-in NBA season a EuroLeague season is played beside (2009/10's: NBA 2K10). */
function nbaSeasonOf(year) {
  const season = BUILT_IN_BASKETBALL_SEASONS.find(entry => entry.year === gameYearOf(year));
  if (!season) throw new Error(`No basketball season of ${gameYearOf(year)} for the EuroLeague of ${year}/${String(year + 1).slice(2)}`);
  return season.id;
}

async function main() {
  const argv = process.argv.slice(2), args = new Set(argv);
  const check = args.has('--check'), dryRun = args.has('--dry-run');
  // --index builds no map: it writes the index and attribution from the maps on disk, after runs of disjoint --only
  // sets side by side (each writes its own maps, and an index the next run's overwrites).
  const only = args.has('--index') ? [] : argv.find(a => a.startsWith('--only='))?.slice('--only='.length).split(',') ?? null;
  const boundaries = argv.find(a => a.startsWith('--boundaries='))?.slice('--boundaries='.length);
  const log = line => console.log(line);
  const started = Date.now();
  const source = createBoundarySource({ cacheDir: boundaries ? path.resolve(boundaries) : cacheDir, worldFile, offline: check, log });
  const specs = await mapSpecs();
  const unknown = only?.filter(id => !specs.some(spec => spec.id === id));
  if (unknown?.length) throw new Error(`Unknown maps: ${unknown.join(', ')}`);
  const previous = existsSync(indexFile) ? (await import(pathToFileURL(indexFile).href)).EUROPE_MAPS : [];
  const countries = new Map(), splits = new Map(), outputs = new Map(), built = new Map();
  for (const spec of specs) {
    if (only && !only.includes(spec.id)) continue;
    log(`${spec.id}: ${spec.clubs.length} clubs${spec.seasons ? ` of ${spec.seasons.join(', ')}` : ''}`);
    const { entry, doc, file, text } = await buildMap({ source, spec, countries, splits, log });
    built.set(spec.id, { entry, doc });
    outputs.set(file, text);
  }
  // A season's map the specs no longer make (its seven-league map of before, eu124s2018; today's of before, eu124) stays,
  // never rebuilt, for the campaigns saved on it: its entry names the map of the same season and theatre that replaced
  // it (`replacedBy`).
  const sameField = (spec, entry) => spec.sport === entry.sport && !!entry.theatre && spec.theatre === entry.theatre
    && JSON.stringify(spec.seasons ?? null) === JSON.stringify(entry.seasons ?? null);
  const retired = previous.filter(entry => !specs.some(spec => spec.id === entry.id)).map(entry => {
    const next = specs.find(spec => sameField(spec, entry));
    if (!next) throw new Error(`${entry.id} is in the index, but no map of the specs makes it or replaces it`);
    return { ...entry, replacedBy: next.id };
  });
  // A map not built in this run keeps its index entry, or, new since the index was written (by a run beside this one),
  // takes the one its file gives.
  const onDisk = async spec => {
    if (!existsSync(outFile(spec.id))) return null;
    const doc = JSON.parse(await readFile(outFile(spec.id), 'utf8'));
    const named = (spec.ranked ?? true) && !(spec.seasons && spec.sport !== 'womens-football');
    return { id: doc.id, sport: doc.sport, league: doc.league, name: 'Europe', ...(doc.theatre ? { theatre: doc.theatre } : {}),
      ...(doc.seasons ? { seasons: doc.seasons } : {}), clubs: doc.clubs.length, sections: doc.clubs.length, countries: doc.hosts.length,
      version: doc.version, ...(named ? { top: spec.clubs.slice(0, 3).map(club => club.name) } : {}) };
  };
  const kept = [];
  // --index takes every map's entry from its file: runs side by side each wrote the index with the others' entries as
  // they found them, before those runs redrew their maps.
  const fromDisk = args.has('--index');
  for (const spec of specs) {
    kept.push(built.get(spec.id)?.entry ?? (fromDisk ? await onDisk(spec) : null) ?? previous.find(entry => entry.id === spec.id) ?? await onDisk(spec));
  }
  const entries = [...kept.filter(Boolean), ...retired];
  outputs.set(indexFile, indexModule(entries));
  const docs = [];
  for (const entry of entries) {
    const made = built.get(entry.id)?.doc;
    if (made) docs.push(made);
    else docs.push(JSON.parse(await readFile(outFile(entry.id), 'utf8')));
  }
  outputs.set(attributionFile, attributionText(entries, docs));
  if (check) {
    const differs = [];
    for (const [file, text] of outputs) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    }
    if (differs.length) {
      for (const file of differs) console.error(`differs: ${file}`);
      process.exit(1);
    }
    log(`Verified ${built.size} Europe maps, their index and attribution byte for byte in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  } else if (!dryRun) {
    for (const [file, text] of outputs) await writeFile(file, text);
    log(`Wrote ${built.size} Europe maps, their index and attribution in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  }
}

// Run as a script; scripts/build-esports-maps.mjs imports buildMap without building Europe's maps.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

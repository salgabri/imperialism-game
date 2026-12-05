// A country map cut to fewer clubs (src/engine/clubSplit.js, docs/design/domestic-campaigns.md "Choosing the number of
// clubs"): the cut itself on shipped maps, the loader, the index entries, setup and challenge links, and saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SPLIT_MIN_CLUBS, mapFileId, parseSplitId, splitDomestic, splitMapId } from '../src/engine/clubSplit.js';
import { clearDomesticCache, decodeDomestic, getLoadedDomestic, loadDomestic, retainDomestic } from '../src/engine/domestic.js';
import { colourDistance } from '../src/engine/colour.js';
import { fitDomesticCampaign } from '../src/engine/storage.js';
import { isEraMap, isSeasonCountryMap } from '../src/engine/footballSets.js';
import { SEASON_COUNTRY_MAPS, countryMapWith, domesticEntry, domesticLabel, fullMapOf } from '../src/data/domesticScope.js';
import { DOMESTIC } from '../src/data/domestic.js';
import { DEFAULT_SETUP, setClubScope } from '../src/app/shared.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { challengeQuery, readChallenge } from '../src/screens/setup/challenge.js';
import { landRank, landScore } from './lib/land-score.mjs';
import { europeMapOf } from '../src/data/domesticScope.js';
// Today's Europe maps, by the index: the built-in season's field by results (eu124b2027).
const TODAY_TOP = europeMapOf('all').id, TODAY_ELITE = europeMapOf('elite').id;
// A country of 100 clubs whose top 20 play on the cut of its full map: the build made them no map of their own.
const PLAIN = DOMESTIC.find(entry => entry.clubs === 100 && !entry.builtCut);
// The counts below 20; Spain's top 20 have a map of their own, and of those counts holding Valencia (its 9th club), the
// first cut from that map and the first cut from the full map (the index's cutsFromBuilt: 9 and 12 today).
const FEWER = Array.from({ length: 20 - SPLIT_MIN_CLUBS }, (_, i) => SPLIT_MIN_CLUBS + i);
const SPAIN = DOMESTIC.find(entry => entry.id === '724');
const SPAIN_BUILT = FEWER.find(clubs => clubs >= 9 && SPAIN.cutsFromBuilt?.includes(clubs));
const SPAIN_FULL = FEWER.find(clubs => clubs >= 9 && !SPAIN.cutsFromBuilt?.includes(clubs));

const ROOT = new URL('../public/domestic/', import.meta.url);
const files = new Map();
const raw = id => {
  if (!files.has(id)) files.set(id, readFileSync(new URL(`${id}.json`, ROOT), 'utf8'));
  return JSON.parse(files.get(id));
};
const sectionsOf = doc => doc.topology.objects.sections.geometries;
const arcsOf = geometry => (geometry.type === 'Polygon' ? [geometry.arcs] : geometry.arcs);

/** Sections sharing an arc, by id. */
function landBorders(doc) {
  const owners = {};
  for (const g of sectionsOf(doc)) for (const polygon of arcsOf(g)) for (const ring of polygon) for (const i of ring) (owners[i < 0 ? ~i : i] ||= new Set()).add(g.id);
  const next = {};
  for (const set of Object.values(owners)) for (const a of set) for (const b of set) if (a !== b) (next[a] ||= new Set()).add(b);
  return next;
}

/** Landmass (sections joined by land) per section id. */
function landmasses(doc, next = landBorders(doc)) {
  const mass = {};
  let count = 0;
  for (const g of sectionsOf(doc)) {
    if (mass[g.id] != null) continue;
    const stack = [g.id];
    mass[g.id] = count;
    while (stack.length) for (const t of next[stack.pop()] || []) if (mass[t] == null) { mass[t] = count; stack.push(t); }
    count++;
  }
  return mass;
}

/**
 * The rules every cut map keeps: its first clubs, whole; every section held once; each club starting on all of its
 * full map's sections (renumbered) and in one piece on each landmass; ids and order as the build writes them.
 */
function checkCut(full, doc, clubs) {
  // A cut of the map of a country's top clubs names the country's full map, as that map does.
  const base = full.base ?? full.id, id = splitMapId(base, clubs);
  assert.equal(doc.id, id);
  assert.match(doc.version, new RegExp(`^${id}-[0-9a-f]{8}$`));
  assert.equal(doc.base, base);
  assert.equal(doc.baseVersion, full.version);
  assert.equal(doc.baseClubs, full.baseClubs ?? full.clubs.length);
  assert.equal(doc.clubs.length, clubs);
  const ids = sectionsOf(doc).map(g => g.id);
  assert.deepEqual(ids, ids.map((_, i) => `${id}-${String(i + 1).padStart(3, '0')}`), `${id}: sections numbered in order`);
  assert.deepEqual(doc.clubs.flatMap(club => club.sections), ids, `${id}: the groups list every section once, club by club`);
  // The same geometry: each new section is one of the full map's, by its arcs.
  const oldByArcs = new Map(sectionsOf(full).map(g => [JSON.stringify(g.arcs), g.id]));
  const oldOf = Object.fromEntries(sectionsOf(doc).map(g => [g.id, oldByArcs.get(JSON.stringify(g.arcs))]));
  assert.equal(new Set(Object.values(oldOf)).size, sectionsOf(full).length, `${id}: every section of the full map, once`);
  const next = landBorders(doc), mass = landmasses(doc, next);
  doc.clubs.forEach((club, i) => {
    const before = full.clubs[i];
    const { section, sections, col, ...rest } = club;
    const { section: oldSection, sections: oldSections, col: oldCol, ...oldRest } = before;
    assert.deepEqual(rest, oldRest, `${id}: ${club.name} is the full map's club ${i + 1}`);
    assert.equal(sections[0], section, `${id}: ${club.name} lists its home first`);
    assert.equal(oldOf[section], oldSection, `${id}: ${club.name} keeps its home section`);
    const mine = new Set(sections.map(s => oldOf[s]));
    for (const s of oldSections) assert.ok(mine.has(s), `${id}: ${club.name} keeps ${s}`);
    // One piece on each landmass.
    const inGroup = new Set(sections), seen = new Set(), masses = new Set();
    for (const s of sections) {
      if (seen.has(s)) continue;
      assert.ok(!masses.has(mass[s]), `${id}: ${club.name}'s land is in two pieces on one landmass`);
      masses.add(mass[s]);
      const stack = [s];
      seen.add(s);
      while (stack.length) for (const t of next[stack.pop()] || []) if (inGroup.has(t) && !seen.has(t)) { seen.add(t); stack.push(t); }
    }
  });
  return { next, oldOf };
}

test('a cut map id names its full map and its number of clubs', () => {
  assert.deepEqual(parseSplitId('724c20'), { base: '724', clubs: 20 });
  assert.deepEqual(parseSplitId('826y2011c5'), { base: '826y2011', clubs: 5 });
  assert.deepEqual(parseSplitId('SCOy2016c12'), { base: 'SCOy2016', clubs: 12 });
  for (const id of ['724', '826y2011', 'nba', 'cfb2004', 'eu124e1996', '724c0', '724c100', '724c', 'c20', 'euc20']) assert.equal(parseSplitId(id), null, id);
  assert.equal(splitMapId('724', 20), '724c20');
  assert.equal(mapFileId('724y2016c20'), '724y2016');
  assert.equal(mapFileId('nba'), 'nba');
  // Spain's top 20 have a map of their own: 20 clubs read it, a smaller count is cut from it where its cut shares the
  // land better than the full map's (cutsFromBuilt), any other from the full map, and so is every count over 20.
  assert.ok(SPAIN_BUILT && SPAIN_FULL, `Spain cuts each map at some count: ${SPAIN.cutsFromBuilt}`);
  assert.equal(mapFileId('724c20'), '724c20');
  for (const clubs of FEWER) assert.equal(mapFileId(splitMapId('724', clubs)), SPAIN.cutsFromBuilt.includes(clubs) ? '724c20' : '724', `Spain at ${clubs}`);
  assert.equal(mapFileId('724c21'), '724');
  assert.equal(mapFileId(splitMapId(PLAIN.id, 20)), PLAIN.id);
  assert.equal(mapFileId(splitMapId(PLAIN.id, 10)), PLAIN.id);
});

test('England, Spain of 2015/16 and Indonesia cut to several counts keep every rule and decode', () => {
  for (const id of ['826', '724y2016', '360']) {
    const full = raw(id);
    for (const clubs of [SPLIT_MIN_CLUBS, 4, 10, 20, full.clubs.length - 1]) {
      const doc = splitDomestic(full, clubs);
      checkCut(full, doc, clubs);
      const decoded = decodeDomestic(doc, doc.id);
      assert.equal(decoded.clubs.length, clubs);
      assert.equal(Object.keys(decoded.startOwners).length, sectionsOf(full).length);
    }
  }
});

test('a cut is the same every time, and its version changes with the count', () => {
  const full = raw('380');
  const a = splitDomestic(full, 20), b = splitDomestic(raw('380'), 20), c = splitDomestic(full, 19);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.notEqual(a.version.slice(-8), c.version.slice(-8));
  // The full map's file is left as it was.
  assert.equal(JSON.stringify(full), JSON.stringify(raw('380')));
});

test('neighbouring clubs on a cut map are coloured apart', () => {
  let pairs = 0, close = 0;
  for (const [id, clubs] of [['826', 20], ['724', 20], ['380', 10], ['276', 18], ['250', 12], ['076', 30]]) {
    const full = raw(id), doc = splitDomestic(full, clubs);
    const next = landBorders(doc);
    const clubOf = Object.fromEntries(doc.clubs.flatMap((club, i) => club.sections.map(s => [s, i])));
    const seen = new Set();
    for (const [s, list] of Object.entries(next)) {
      for (const t of list) {
        const a = clubOf[s], b = clubOf[t];
        if (a === b || seen.has(`${Math.min(a, b)}-${Math.max(a, b)}`)) continue;
        seen.add(`${Math.min(a, b)}-${Math.max(a, b)}`);
        pairs++;
        if (colourDistance(doc.clubs[a].col, doc.clubs[b].col) < 0.1) close++;
      }
    }
  }
  assert.ok(pairs > 200, `${pairs} neighbouring pairs`);
  assert.equal(close, 0, `${close} of ${pairs} neighbouring clubs too close in colour`);
});

test('every country map of today cuts quickly to two, a quarter and all but one of its clubs', () => {
  let slowest = 0;
  for (const entry of DOMESTIC) {
    const full = raw(entry.id);
    for (const clubs of new Set([SPLIT_MIN_CLUBS, Math.max(SPLIT_MIN_CLUBS, Math.round(full.clubs.length / 4)), full.clubs.length - 1])) {
      const start = performance.now();
      const doc = splitDomestic(full, clubs);
      slowest = Math.max(slowest, performance.now() - start);
      checkCut(full, doc, clubs);
    }
  }
  // And every map of a country's top clubs, the same way.
  for (const entry of DOMESTIC.filter(item => item.builtCut)) {
    const top = raw(splitMapId(entry.id, entry.builtCut));
    for (const clubs of [SPLIT_MIN_CLUBS, Math.round(entry.builtCut / 4), entry.builtCut - 1]) {
      const start = performance.now();
      const doc = splitDomestic(top, clubs);
      slowest = Math.max(slowest, performance.now() - start);
      checkCut(top, doc, clubs);
    }
  }
  assert.ok(slowest < 400, `the slowest cut took ${slowest.toFixed(0)} ms`);
});

test('a sample of the earlier seasons\' country maps cut and decode', () => {
  const ids = readdirSync(ROOT).filter(name => /^[0-9A-Z]{3}y\d{4}\.json$/.test(name)).map(name => name.slice(0, -5)).sort();
  // Every twentieth map, and the islands and crowded capitals of the sample with them.
  const sample = [...new Set([...ids.filter((_, i) => i % 20 === 0), '826y1995', '724y2016', '380y2003', '300y2016'])].filter(id => ids.includes(id));
  assert.ok(sample.length > 50);
  for (const id of sample) {
    const full = raw(id);
    const clubs = Math.max(SPLIT_MIN_CLUBS, Math.floor(full.clubs.length / 2));
    const doc = splitDomestic(full, clubs);
    checkCut(full, doc, clubs);
    decodeDomestic(doc, doc.id);
  }
});

test('the count must leave a campaign and cut something', () => {
  const full = raw('242');
  assert.throws(() => splitDomestic(full, 1), /Fiji has 16 clubs, so it cannot be cut to 1/);
  assert.throws(() => splitDomestic(full, 16), /cannot be cut to 16/);
  assert.throws(() => splitDomestic(full, 2.5), /cannot be cut to 2.5/);
  // A cut map says which map it is: a file of another count, or none, is refused.
  const doc = splitDomestic(full, 8);
  assert.throws(() => decodeDomestic(doc, '242c9'), /file id "242c8" does not match the requested country/);
  assert.throws(() => decodeDomestic({ ...doc, id: '242c9', version: `242c9-${doc.version.slice(-8)}` }, '242c9'), /must be 242's map cut to 9 clubs/);
  assert.throws(() => decodeDomestic({ ...doc, id: '242', version: full.version }, '242'), /base is only for a map cut to fewer clubs/);
});

/** A fetch of the shipped files that records what it was asked for. */
function recordingFetch() {
  const fetched = [];
  const fetch = async url => {
    fetched.push(String(url));
    const id = String(url).match(/([^/]+)\.json$/)[1];
    return { ok: true, status: 200, json: async () => raw(id) };
  };
  return { fetched, fetch };
}

test('the loader cuts a map from its full map\'s file, fetched once, and drops the file when a campaign takes over', async () => {
  clearDomesticCache();
  const { fetched, fetch } = recordingFetch();
  const id = PLAIN.id, twentyId = splitMapId(id, 20);
  const twenty = await loadDomestic(twentyId, { baseUrl: '/', fetch });
  // The map on show stays decoded while others are browsed.
  retainDomestic([twentyId]);
  assert.equal(twenty.meta.id, twentyId);
  assert.equal(twenty.clubs.length, 20);
  assert.deepEqual(twenty.clubs.map(club => club.id), raw(id).clubs.slice(0, 20).map(club => club.id));
  assert.equal(Object.values(twenty.startOwners).length, 100);
  const ten = await loadDomestic(splitMapId(id, 10), { baseUrl: '/', fetch });
  assert.equal(ten.clubs.length, 10);
  const full = await loadDomestic(id, { baseUrl: '/', fetch });
  assert.equal(full.clubs.length, 100);
  assert.deepEqual(fetched, [`/domestic/${id}.json`], 'one fetch for the file');
  // A campaign keeps its own map decoded, and no file.
  retainDomestic([twentyId], 0);
  assert.ok(getLoadedDomestic(twentyId));
  assert.equal(getLoadedDomestic(splitMapId(id, 10)), null);
  await loadDomestic(splitMapId(id, 12), { baseUrl: '/', fetch });
  assert.equal(fetched.length, 2, 'the file fetched again');
  // A count the map cannot be cut to fails with the map named; an id that names no country map is no cut, only a file.
  await assert.rejects(loadDomestic('242c20', { baseUrl: '/', fetch }), /Domestic map 242c20: Fiji has 16 clubs, so it cannot be cut to 20/);
  await assert.rejects(loadDomestic('nbac2', { baseUrl: '/', fetch: async () => ({ ok: false, status: 404 }) }), /Domestic map nbac2 failed to load \(HTTP 404\)/);
  clearDomesticCache();
});

test('Spain\'s top 20 play on the map built for them, a smaller count on a cut of whichever map shares its land better, and more on a cut of the full map', async () => {
  clearDomesticCache();
  const { fetched, fetch } = recordingFetch();
  const file = raw('724c20');
  const twenty = await loadDomestic('724c20', { baseUrl: '/', fetch });
  assert.equal(twenty.meta.version, file.version, 'the file as it is');
  assert.deepEqual(Object.keys(twenty.sectionNames), sectionsOf(file).map(g => g.id));
  assert.deepEqual(twenty.clubs.map(club => club.id), raw('724').clubs.slice(0, 20).map(club => club.id));
  const viaBuilt = await loadDomestic(splitMapId('724', SPAIN_BUILT), { baseUrl: '/', fetch });
  assert.equal(viaBuilt.meta.version, splitDomestic(file, SPAIN_BUILT).version, 'cut from the map of the top 20');
  assert.deepEqual(viaBuilt.clubs.map(club => club.id), raw('724').clubs.slice(0, SPAIN_BUILT).map(club => club.id));
  const viaFull = await loadDomestic(splitMapId('724', SPAIN_FULL), { baseUrl: '/', fetch });
  assert.equal(viaFull.meta.version, splitDomestic(raw('724'), SPAIN_FULL).version, 'cut from the full map');
  assert.deepEqual(viaFull.clubs.map(club => club.id), raw('724').clubs.slice(0, SPAIN_FULL).map(club => club.id));
  const forty = await loadDomestic('724c40', { baseUrl: '/', fetch });
  assert.equal(forty.meta.version, splitDomestic(raw('724'), 40).version, 'cut from the full map');
  assert.deepEqual(fetched, ['/domestic/724c20.json', '/domestic/724.json'], 'each file once');
  // Browsing keeps the file a map is read from.
  retainDomestic([splitMapId('724', SPAIN_BUILT)]);
  await loadDomestic(splitMapId('724', SPAIN.cutsFromBuilt.find(clubs => clubs !== SPAIN_BUILT)), { baseUrl: '/', fetch });
  assert.equal(fetched.length, 2);
  clearDomesticCache();
});

test('every map of a country\'s top clubs is its full map\'s first 20 clubs, and shares the land better than their cut', () => {
  const built = DOMESTIC.filter(entry => entry.builtCut);
  // England and Spain: their capitals' clubs no longer cut into slivers (docs/design/domestic-campaigns.md).
  assert.ok(['826', '724'].every(id => built.some(entry => entry.id === id)), 'England and Spain');
  assert.ok(PLAIN, 'some country of 100 clubs keeps the cut');
  const files = readdirSync(ROOT).filter(name => /^(\d{3}|KOS)c\d+\.json$/.test(name)).map(name => name.slice(0, -5)).sort();
  assert.deepEqual(files, built.map(entry => splitMapId(entry.id, entry.builtCut)).sort(), 'a file for each country the index marks, and no other');
  const audit = new Map(JSON.parse(readFileSync(new URL('../docs/design/domestic-audit.json', import.meta.url), 'utf8')).countries.map(row => [row.id, row]));
  for (const entry of DOMESTIC) {
    const top = audit.get(entry.id).top;
    if (entry.clubs <= 20) {
      assert.equal(top, undefined, `${entry.name}: no map of top clubs`);
      continue;
    }
    assert.equal(top.pick !== 'cut', Boolean(entry.builtCut), `${entry.name}: the audit's pick`);
    if (!entry.builtCut) continue;
    assert.equal(entry.builtCut, 20);
    const full = raw(entry.id), file = raw(splitMapId(entry.id, 20));
    assert.equal(top.version, file.version);
    const same = club => [club.id, club.fm, club.name, club.code, club.rep, club.league, club.str, JSON.stringify(club.squad)];
    assert.deepEqual(file.clubs.map(same), full.clubs.slice(0, 20).map(same), `${entry.name}: its full map's first 20 clubs`);
    decodeDomestic(file, file.id);
    const ownRank = landRank(landScore(file)), cutRank = landRank(landScore(splitDomestic(full, 20)));
    assert.ok(ownRank < cutRank, `${entry.name}: ${ownRank.toFixed(2)} against the cut's ${cutRank.toFixed(2)}`);
    // A smaller count is cut from it where its cut ranks better than the full map's, as the audit gives both (a tie
    // goes to the full map); Spain's and Italy's ranks recomputed.
    assert.deepEqual(entry.cutsFromBuilt, top.cutsFromBuilt, `${entry.name}: the index's counts are the audit's`);
    assert.deepEqual(top.cutsFromBuilt, FEWER.filter((_, i) => top.cutRanks.built[i] < top.cutRanks.full[i]), `${entry.name}: the better cuts`);
    if (entry.id === '724' || entry.id === '380') {
      const ranks = doc => FEWER.map(clubs => Math.round(landRank(landScore(splitDomestic(doc, clubs))) * 1000) / 1000);
      assert.deepEqual({ full: ranks(full), built: ranks(file) }, top.cutRanks, `${entry.name}: the audit's ranks`);
    }
  }
});

test('index entries, labels and the season checks see a cut map as its country\'s', () => {
  const spain = domesticEntry('domestic:724');
  const cut = domesticEntry('domestic:724c20');
  assert.equal(cut.id, '724c20');
  assert.equal(cut.name, 'Spain');
  assert.equal(cut.country, '724');
  assert.equal(cut.clubs, 20);
  assert.equal(cut.cut, 20);
  assert.equal(cut.baseClubs, spain.clubs);
  assert.equal(domesticEntry('domestic:724c20'), cut, 'one entry per id');
  assert.equal(fullMapOf(cut), spain);
  assert.equal(domesticLabel('domestic:724c20'), 'Spain · top 20 clubs');
  assert.equal(domesticEntry('domestic:724c100'), null, 'Spain has 100 clubs: nothing to cut');
  assert.equal(domesticEntry('domestic:724c1'), null);
  assert.equal(domesticEntry('domestic:999c20'), null);
  assert.equal(countryMapWith(spain, 20), cut);
  assert.equal(countryMapWith(cut, null), spain);
  assert.equal(countryMapWith(cut, 100), spain);
  assert.equal(countryMapWith(cut, 500), spain);
  const season = SEASON_COUNTRY_MAPS.find(entry => entry.id === '724y2016');
  const seasonCut = domesticEntry('domestic:724y2016c20');
  assert.equal(seasonCut.season, season.season);
  assert.equal(seasonCut.country, '724');
  assert.ok(isSeasonCountryMap('724y2016c20', season.season));
  assert.ok(isEraMap('724y2016c20'));
  assert.ok(!isEraMap('724c20'));
});

test('the number of clubs follows the country and the season, and a challenge link carries it', () => {
  const setup = { ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: 'domestic:724', clubCount: 20 };
  assert.equal(setClubScope(setup), 'domestic:724c20');
  // Another country takes as many as it has; all of them is the map as built.
  const fiji = DOMESTIC.find(entry => entry.id === '242');
  assert.equal(setClubScope({ ...setup, clubScope: 'domestic:242' }), fiji.clubs > 20 ? 'domestic:242c20' : 'domestic:242');
  assert.equal(setClubScope({ ...setup, clubCount: null }), 'domestic:724');
  // A setup that names no count keeps its map's.
  const { clubCount, ...unnamed } = setup;
  assert.equal(setClubScope({ ...unnamed, clubScope: 'domestic:724c12' }), 'domestic:724c12');
  // An earlier season's map of the country, cut alike.
  const season = SEASON_COUNTRY_MAPS.find(entry => entry.id === '724y2016');
  assert.equal(setClubScope({ ...setup, dataSet: season.season }), 'domestic:724y2016c20');
  // The link names the cut map; opening it sets the count.
  const query = challengeQuery({ ...setup, clubScope: 'domestic:724c20' }, 7);
  assert.match(query, /theatre=domestic:724c20/);
  const read = readChallenge(`?${query}`, DEFAULT_SETUP);
  assert.equal(read.setup.clubScope, 'domestic:724c20');
  assert.equal(read.setup.clubCount, 20);
});

test('setup offers the number of clubs beside the country, and describes the cut map', () => {
  const model = buildSetupModel({ ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: 'domestic:724c20', clubCount: 20 },
    { domestic: { state: 'ready', top: ['Real Madrid', 'FC Barcelona', 'Atlético de Madrid'] } });
  assert.deepEqual(model.clubCount, { value: 20, min: SPLIT_MIN_CLUBS, max: 100, cut: true });
  assert.equal(model.countryScopeId, 'domestic:724');
  assert.equal(model.scopeName, 'Spain · top 20 clubs');
  assert.equal(model.count, 20);
  assert.equal(model.countryNote, "Real Madrid, FC Barcelona and Atlético de Madrid lead the top 20 of Spain's 100 clubs fighting over its "
    + '100 sections, drawn from its administrative divisions for those 20 alone; each club starts with 5 of them.');
  // A smaller count is cut from that map where that shares the land better, else from the full map; a country whose
  // top 20 have no map of their own cuts its full map.
  const note = clubs => buildSetupModel({ ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: `domestic:724c${clubs}`, clubCount: clubs },
    { domestic: { state: 'ready', top: ['Real Madrid', 'FC Barcelona', 'Atlético de Madrid'] } }).countryNote;
  assert.ok(note(SPAIN_BUILT).endsWith(`lead the top ${SPAIN_BUILT} of Spain's 100 clubs fighting over its 100 sections, drawn from its administrative `
    + `divisions for its top 20; each keeps its land there, and the land of the ${20 - SPAIN_BUILT} left out is shared among them, nearest first.`), note(SPAIN_BUILT));
  assert.ok(note(SPAIN_FULL).endsWith(`lead the top ${SPAIN_FULL} of Spain's 100 clubs fighting over its 100 sections drawn from its administrative `
    + `divisions; each keeps its own land, and the land of the ${100 - SPAIN_FULL} left out is shared among them, nearest first.`), note(SPAIN_FULL));
  const plain = buildSetupModel({ ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: `domestic:${PLAIN.id}c20`, clubCount: 20 }, {});
  assert.match(plain.countryNote, /each keeps its own land, and the land of the 80 left out is shared among them, nearest first\.$/);
  const full = buildSetupModel({ ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: 'domestic:724' }, {});
  assert.deepEqual(full.clubCount, { value: 100, min: SPLIT_MIN_CLUBS, max: 100, cut: false });
  // Europe's maps have no such choice.
  const europe = buildSetupModel({ ...DEFAULT_SETUP, sport: 'football', layer: 'clubs', clubScope: `domestic:${TODAY_TOP}` }, {});
  assert.equal(europe.clubCount, null);
  assert.equal(europe.countryScopeId, null);
});

test('a campaign saved on a cut map fits it again, and moves club by club when the map is rebuilt', () => {
  const doc = splitDomestic(raw('724'), 20);
  const map = decodeDomestic(doc, doc.id);
  const own = { ...map.startOwners };
  // Real Madrid has taken Getafe's land.
  const getafe = map.clubs.find(club => club.name === 'Getafe'), madrid = map.clubs.find(club => club.name === 'Real Madrid');
  for (const s of getafe.startSections) own[s] = madrid.id;
  const teams = Object.fromEntries(map.clubs.map(club => [club.id, { id: club.id, name: club.name, home: club.homeSection }]));
  const campaign = { teams, own, settings: { clubScope: 'domestic:724c20', domesticVersion: map.meta.version } };
  assert.equal(fitDomesticCampaign(campaign, map).campaign, campaign);
  // Saved on an earlier build of the cut: its section ids still run club by club, home first.
  const moved = fitDomesticCampaign({ ...campaign, settings: { ...campaign.settings, domesticVersion: '724c20-00000000' } }, map);
  assert.ok(!moved.error, moved.error);
  assert.deepEqual(moved.campaign.own, own);
});

test('a campaign saved on a cut of one of Spain\'s maps moves club by club onto the map the game reads for its count', () => {
  // Mid-campaign, Real Madrid has taken Getafe's land (Valencia's at fewer clubs). Saved as the game cut Spain before the
  // map of its top 20 shipped (the full map's cut, at 20 and at a count now cut from the top 20's map), and as it cut
  // Spain before each count was cut from the better of the two (the top 20's map cut to a count now cut from the full map).
  for (const [clubs, was, is] of [[20, '724', '724c20'], [SPAIN_BUILT, '724', '724c20'], [SPAIN_FULL, '724c20', '724']]) {
    const id = splitMapId('724', clubs);
    assert.equal(mapFileId(id), is, `the game reads ${is} for ${id}`);
    const cut = file => (file === id ? raw(file) : splitDomestic(raw(file), clubs, id));
    const before = decodeDomestic(cut(was), id), now = decodeDomestic(cut(is), id);
    assert.notEqual(now.meta.version, before.meta.version);
    const loser = before.clubs.find(club => club.name === (clubs === 20 ? 'Getafe' : 'Valencia'));
    const madrid = before.clubs.find(club => club.name === 'Real Madrid');
    const own = { ...before.startOwners };
    for (const s of loser.startSections) own[s] = madrid.id;
    const teams = Object.fromEntries(before.clubs.map(club => [club.id, { id: club.id, name: club.name, home: club.homeSection }]));
    const campaign = { teams, own, settings: { clubScope: `domestic:${id}`, domesticVersion: before.meta.version } };
    const moved = fitDomesticCampaign(campaign, now);
    assert.ok(!moved.error, moved.error);
    // Every club's new land goes to whoever held its old land; each keeps its new home.
    const holderOf = Object.fromEntries(before.clubs.map(club => [club.id, own[club.homeSection]]));
    assert.deepEqual(moved.campaign.own, Object.fromEntries(now.clubs.flatMap(club => club.startSections.map(s => [s, holderOf[club.id]]))));
    for (const club of now.clubs) assert.equal(moved.campaign.teams[club.id].home, club.homeSection);
  }
});

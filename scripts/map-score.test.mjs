// The club maps' scorecard (scripts/lib/map-score.mjs; docs/design/domestic-campaigns.md, "Map scorecard"): its
// definitions on small made-up maps and on the cases the user was shown (the Top 124 of 2026-11-21, kept frozen for the
// campaigns saved on it: Atlético's land hooked round Madrid, Nice's ground 30 km up the Var), and every map in play
// against the committed baseline (docs/design/map-score.json): each map and cut has its line there, of its version, and
// none is worse in the measures a rebuild must not lose: clubs under a quarter of their fair share, the smallest land,
// grounds outside their land, specks, clubs a cut leaves on one section. `npm run map:score -- --base` shows what a
// rebuild changed, map by map; `--write` records it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { topology } from 'topojson-server';
import { EUROPE_MAPS } from '../src/data/europeMaps.js';
import { SCORE, cutCounts, groupSummary, mapDoc, scoreMap, scoredAsFile } from './lib/map-score.mjs';

const dir = new URL('../public/domestic/', import.meta.url);
const read = id => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
const base = JSON.parse(readFileSync(new URL('../docs/design/map-score.json', import.meta.url), 'utf8'));
const HOW = 'npm run map:score -- --base shows what changed; --write records it in docs/design/map-score.json';

// ---- The definitions, on made-up maps near the equator (a degree is 111 km) ----

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const hole = (x0, y0, x1, y1) => rect(x0, y0, x1, y1).reverse();

/** A made-up country map of today: clubs of { id, home, polys: [GeoJSON polygon coordinates], one section each }. */
function madeUp(clubs) {
  const features = [];
  const sections = clubs.map(club => club.polys.map(coordinates => {
    const id = `s${features.length}`;
    features.push({ type: 'Feature', id, properties: {}, geometry: { type: 'Polygon', coordinates } });
    return id;
  }));
  const doc = {
    id: 'TST', name: 'Test', format: 2, version: 'TST-test', projection: { lon0: 1, lat0: 0 },
    topology: topology({ sections: { type: 'FeatureCollection', features } }),
    clubs: clubs.map((club, c) => ({ id: club.id, name: club.id, home: club.home, sections: sections[c] })),
  };
  const { map, clubs: rows } = scoreMap(doc, { colours: false, pixels: 4e5 });
  return { map, club: Object.fromEntries(rows.map(row => [row.id, row])) };
}

test('thin land is narrow land; pinched land is narrow between neighbours, not along a coast', () => {
  // A and D are squares; B a 5.6 km strip between A and the sea, C one between A and D.
  const { map, club } = madeUp([
    { id: 'A', home: [0.5, 0.5], polys: [[rect(0, 0, 1, 1)]] },
    { id: 'B', home: [1.025, 0.5], polys: [[rect(1, 0, 1.05, 1)]] },
    { id: 'C', home: [0.5, -0.025], polys: [[rect(0, -0.05, 1, 0)]] },
    { id: 'D', home: [0.5, -0.55], polys: [[rect(0, -1.05, 1, -0.05)]] },
  ]);
  assert.ok(club.B.thin > 0.9 && club.B.pinched < 0.05, `B: ${club.B.thin} thin, ${club.B.pinched} pinched`);
  assert.ok(club.C.thin > 0.9 && club.C.pinched > 0.8, `C: ${club.C.thin} thin, ${club.C.pinched} pinched`);
  for (const id of ['A', 'D']) assert.ok(club[id].thin < 0.05 && club[id].pinched < 0.05, `${id}: ${club[id].thin} thin`);
  assert.equal(map.thinClubs, 2);
  assert.equal(map.pinchedClubs, 1);
  // Fair shares by sections: a quarter of the land each; the strips hold a tenth of theirs.
  assert.equal(map.quarter, 2);
  assert.ok(Math.abs(club.B.fair - map.land / 4) < 1 && Math.abs(map.minShare - club.B.area / (map.land / 4)) < 1e-3, `${map.minShare}`);
  assert.equal(map.hooked, 0);
  assert.equal(map.specks, 0);
  assert.equal(map.grounds, 0);
});

test('a land curled round its neighbour is hooked, and the neighbour wrapped', () => {
  // H is a frame 11 km wide round W, open to the east, where E holds the gap (H's outline has a point at each of its
  // neighbours' corners, so their borders are shared arcs, as the builds draw them).
  const frame = [[0, 0], [1, 0], [1, 0.1], [0.9, 0.1], [0.1, 0.1], [0.1, 0.9], [0.9, 0.9], [1, 0.9], [1, 1], [0, 1], [0, 0]];
  const { map, club } = madeUp([
    { id: 'W', home: [0.5, 0.5], polys: [[rect(0.1, 0.1, 0.9, 0.9)]] },
    { id: 'H', home: [0.05, 0.5], polys: [[frame]] },
    { id: 'E', home: [0.95, 0.5], polys: [[rect(0.9, 0.1, 1, 0.9)]] },
  ]);
  assert.ok(club.H.hook < SCORE.hookRatio && Math.abs(club.H.hook - 0.28) < 0.02, `H holds ${club.H.hook} of the land in its hull`);
  assert.ok(club.W.hook > 0.95, `W: ${club.W.hook}`);
  assert.ok(club.E.hook > 0.95, `E: ${club.E.hook}`);
  assert.equal(map.hooked, 1);
  // W's middle, and E's, lie in H's hull: both wrapped, wholly, by a hull H fills 28% of.
  for (const id of ['W', 'E']) {
    assert.equal(club[id].wrap?.by, 1);
    assert.ok(club[id].wrap.depth > 0.99 && Math.abs(club[id].wrap.curl - 0.72) < 0.02, JSON.stringify(club[id].wrap));
  }
  assert.equal(club.H.wrap, null);
  assert.equal(map.wrapped, 2);
});

test('a speck is a small piece lying against another club, not a club\'s main piece or the one at its ground', () => {
  // S holds its square and a 31 km² enclave in T's land; R holds an island off its ground, against nobody.
  const { map, club } = madeUp([
    { id: 'T', home: [0.2, 0.2], polys: [[rect(0, 0, 1, 1), hole(0.5, 0.5, 0.55, 0.55)]] },
    { id: 'S', home: [1.5, 0.5], polys: [[rect(1, 0, 2, 1)], [rect(0.5, 0.5, 0.55, 0.55)]] },
    { id: 'R', home: [2.5, 0.5], polys: [[rect(2, 0, 3, 1)], [rect(3.2, 0.5, 3.25, 0.55)]] },
  ]);
  assert.equal(club.S.specks.length, 1);
  const [speck] = club.S.specks;
  assert.equal(speck.by, 0);
  assert.ok(Math.abs(speck.km2 - 31) < 1 && speck.share > 0.99, JSON.stringify(speck));
  assert.deepEqual(club.T.specks, []);
  assert.deepEqual(club.R.specks, []);
  assert.equal(map.specks, 1);
});

test('a ground more than half a km outside its club\'s land is out, by its distance', () => {
  const { map, club } = madeUp([
    { id: 'G', home: [1.1, 0.5], polys: [[rect(0, 0, 1, 1)]] },
    { id: 'K', home: [1.5, 0.5], polys: [[rect(1, 0, 2, 1)]] },
    { id: 'N', home: [1.998, 0.5], polys: [[rect(2, 0, 3, 1)]] },
  ]);
  assert.ok(Math.abs(club.G.ground - 11.12) < 0.02, `${club.G.ground}`);
  assert.equal(club.K.ground, 0);
  assert.ok(Math.abs(club.N.ground - 0.22) < 0.01, `${club.N.ground}`);
  assert.equal(map.grounds, 1);
  assert.equal(map.groundMax, 11.12);
});

test('the Top 124 the user was shown on 2026-11-21 scores as it looked: Atlético hooked, Nice\'s ground 30 km out', { skip: !existsSync(new URL('eu124.json', dir)) && 'eu124 is gone' }, () => {
  const { map, clubs } = scoreMap(read('eu124'), { colours: false });
  const club = id => clubs.find(row => row.id === id);
  assert.ok(club('f-atletico-madrid').hook < SCORE.hookRatio, `Atlético: ${club('f-atletico-madrid').hook}`);
  assert.ok(club('f-ogc-nice').ground > 25, `Nice: ${club('f-ogc-nice').ground} km`);
  assert.ok(map.hooked >= 3 && map.grounds >= 10, JSON.stringify(map));
});

// ---- Every map in play against the baseline ----

const frozen = new Set(EUROPE_MAPS.filter(entry => entry.replacedBy).map(entry => entry.id));
// The maps of top clubs ('826c20.json') are their countries' cuts, checked with them.
const files = readdirSync(dir).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5))
  .filter(id => !frozen.has(id) && scoredAsFile(id)).sort();

// Each measure a rebuild must not lose: whether the map's value `now` holds against the baseline's `was`.
const HOLDS = {
  quarter: (now, was) => now <= was,
  minShare: (now, was) => now >= was * (1 - 1e-3),
  grounds: (now, was) => now <= was,
  groundMax: (now, was) => now <= was + 0.01,
  specks: (now, was) => now <= was,
  single: (now, was) => was == null || now <= was,
};

test('the baseline has a line for every map in play and every cut of today\'s maps, of the map\'s version, and no worse', () => {
  const missing = [], stale = [], worse = [];
  const seen = new Set();
  const check = (id, doc) => {
    seen.add(id);
    const was = base.maps[id];
    if (!was) { missing.push(id); return; }
    if (was.version !== doc.version) stale.push(`${id} ${was.version} → ${doc.version}`);
    const { map } = scoreMap(doc, { raster: false, colours: false });
    for (const [key, holds] of Object.entries(HOLDS)) {
      if (map[key] !== undefined && !holds(map[key], was[key])) worse.push(`${id} ${key} ${was[key]} → ${map[key]}`);
    }
  };
  for (const id of files) {
    const doc = read(id);
    check(id, doc);
    // Each cut as the game plays it: the map of the country's top clubs, as it is or cut, where the build made one.
    for (const count of cutCounts(doc)) check(`${id}c${count}`, mapDoc(`${id}c${count}`, fileId => (fileId === id ? doc : read(fileId))));
  }
  const extra = Object.keys(base.maps).filter(id => !seen.has(id));
  assert.deepEqual({ missing, extra, stale }, { missing: [], extra: [], stale: [] }, `the baseline is out of date: ${HOW}`);
  assert.deepEqual(worse, [], `maps worse than their baseline line: ${HOW}`);
});

test('the baseline\'s summary lines are its maps\' lines summed up, and keep its definitions', () => {
  assert.deepEqual(base.groups, groupSummary(base.maps));
  const { cutCounts: counts, leagueSizes, ...score } = base.score;
  assert.deepEqual(score, { ...SCORE });
  assert.ok(counts && leagueSizes);
});

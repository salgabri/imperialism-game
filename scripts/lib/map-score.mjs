// The club maps' scorecard (docs/design/domestic-campaigns.md, "Map scorecard"): how evenly and how cleanly every
// shipped map, and every cut of today's country maps the browser makes (src/engine/clubSplit.js), shares its land out
// among its clubs. One set of definitions for every map, so a rebuild is measured against the committed baseline
// (docs/design/map-score.json, scripts/map-score.mjs) and not against numbers recomputed in each session.
//
// Per club: its land per fair share, how much of it lies in thin parts, whether its main piece is hooked or its middle
// lies in a neighbour's hull (wrapped), its specks, how far its ground lies outside its land, its sections, and the
// nearest colour any bordering club wears at kick-off. Per map: those summed up (scoreMap's `map`).
import { mergeArcs } from 'topojson-client';
import { WorldGeometry, topologyArcs } from '../../src/engine/geo.js';
import { SPLIT_MIN_CLUBS, mapFileId, parseSplitId, splitDomestic } from '../../src/engine/clubSplit.js';
import { CLOSE, FLAGS_CLOSE, clubRanks, empireNeighbours, empirePalette } from '../../src/engine/mapPalette.js';
import { toOklch } from '../../src/engine/colour.js';
import { darkFill } from '../../src/theme.js';
import { interiorPoint, kmBetween, kmToPolys, pointInPoly, pointInPolys, polyAreaKm2 } from './domestic-partition.mjs';

/** The scorecard's definitions (docs/design/domestic-campaigns.md, "Map scorecard"); a change here moves every number. */
export const SCORE = Object.freeze({
  pixels: 1e6,       // raster cells per map, over the box of its land (thin land, hulls, a club's middle)
  quarter: 0.25,     // a club under a quarter of its fair share of land
  over: 3,           // a club over three fair shares
  starved: 0.05,     // a map whose smallest land is under 5% of its clubs' mean land
  thinWidth: 0.5,    // thin land: parts narrower than half the club's own radius (an opening that wide removes them)
  thinClub: 0.2,     // a club over 20% thin (or pinched)
  hookRatio: 0.5,    // hooked: a main piece holding under half the land in its convex hull ...
  hookKm2: 500,      // ... and over 500 km²
  speckMin: 1,       // specks: pieces of 1 to 300 km², neither a club's largest nor the one at its ground, lying
  speckMax: 300,     // along at least half their outline against one other club (of the same country, on the
  speckShare: 0.5,   // Europe maps)
  groundKm: 0.5,     // a ground more than 0.5 km outside its club's land
});
/** Today's country maps are cut in the browser to these numbers of clubs, and each big league's to its real size. */
export const CUT_COUNTS = Object.freeze([10, 20, 40]);
export const LEAGUE_SIZES = Object.freeze({ '826': 20, '724': 20, '380': 20, '276': 18, '250': 18 });

const RAD = Math.PI / 180;
const EARTH_KM = 6371.0088;
const INF = 1e20;

/** A map's kind: 'today' (a country map of today), 'season' (an earlier season's), 'europe', 'league' or 'cut'. */
export function kindOf(doc) {
  if (doc.base) return 'cut';
  if (/^[0-9A-Z]{3}y\d{4}$/.test(doc.id)) return 'season';
  if (/^[0-9A-Z]{3}$/.test(doc.id)) return 'today';
  return doc.name === 'Europe' ? 'europe' : 'league';
}

/** The numbers of clubs a map of today is scored cut to: CUT_COUNTS and its league's size, those it can be cut to. */
export function cutCounts(doc) {
  if (kindOf(doc) !== 'today') return [];
  const n = doc.clubs.length;
  return [...new Set([...CUT_COUNTS, LEAGUE_SIZES[doc.id]])].filter(c => c && c >= SPLIT_MIN_CLUBS && c < n).sort((a, b) => a - b);
}

/**
 * The map a cut id ('826c20') or a file's id names, from `read(id)` (a file id → its parsed document). A cut is the map
 * the game plays for it (src/engine/clubSplit.js mapFileId): the map of its country's top clubs as it is ('826c20'), or
 * cut to fewer ('826c10'), else its full map cut ('276c20').
 */
export function mapDoc(id, read) {
  const split = parseSplitId(id);
  if (!split) return read(id);
  const fileId = mapFileId(id);
  return fileId === id ? read(id) : splitDomestic(read(fileId), split.clubs, id);
}

/**
 * Whether a file under public/domestic/ is scored as a map of its own: not the map of a country's top clubs
 * ('826c20.json', scripts/build-domestic.mjs), which is scored as that country's cut, under the same id.
 */
export const scoredAsFile = id => !parseSplitId(id);

/** A club's name: its own, else its id without the sport's prefix ('f-real-madrid' → 'Real Madrid'). */
export function clubName(club) {
  if (club.name) return club.name;
  const words = String(club.id).replace(/^[a-z]+-/, '').replace(/@.*$/, '').split('-');
  return words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** Lambert's azimuthal equal-area projection about (lon0, lat0), in km, north up. */
export function laea(lon0, lat0) {
  const l0 = lon0 * RAD, sp0 = Math.sin(lat0 * RAD), cp0 = Math.cos(lat0 * RAD);
  return ([lon, lat]) => {
    const l = lon * RAD - l0, sp = Math.sin(lat * RAD), cp = Math.cos(lat * RAD), cl = Math.cos(l);
    const k = Math.sqrt(2 / Math.max(1e-12, 1 + sp0 * sp + cp0 * cp * cl));
    return [EARTH_KM * k * cp * Math.sin(l), EARTH_KM * k * (cp0 * sp - sp0 * cp * cl)];
  };
}

// ---- Geometry ----

const polygonsOf = g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []);

/**
 * A map's geometry: its arcs (lon/lat), each section's polygons, each club's sections, polygons, land (km²) and pieces
 * (its land merged where sections share a border: { rings, km2, edge: km of outline, against: club → km of the
 * outline along its land }), the clubs bordering each club (club → km of border), and each club's home in the map's
 * frame (a map across the antimeridian is drawn east of 180°; its homes are not).
 */
export function mapGeometry(doc) {
  const topo = doc.topology;
  const geoms = topo.objects.sections.geometries;
  const arcs = topologyArcs(topo);
  // A ring's points, closed: a few rings' arcs stop short of where they began (Bosnia and Herzegovina's of 2015/16, by
  // 300 m), and the map draws them closed, as polysOf reads them.
  const ringOf = ring => {
    const out = [];
    ring.forEach((i, k) => {
      const arc = arcs[i < 0 ? ~i : i];
      if (i < 0) for (let p = arc.length - 1 - (k ? 1 : 0); p >= 0; p--) out.push(arc[p]);
      else for (let p = k ? 1 : 0; p < arc.length; p++) out.push(arc[p]);
    });
    const first = out[0], last = out[out.length - 1];
    if (first && (first[0] !== last[0] || first[1] !== last[1])) out.push(first);
    return out;
  };
  const sectionPolys = geoms.map(g => polygonsOf(g).map(poly => poly.map(ringOf)));
  const index = new Map(geoms.map((g, i) => [g.id, i]));
  const clubSections = doc.clubs.map(club => (club.sections || [club.section]).map(id => index.get(id)).filter(s => s != null));
  const clubOf = new Int32Array(geoms.length).fill(-1);
  clubSections.forEach((list, c) => { for (const s of list) clubOf[s] = c; });
  const sectionArea = sectionPolys.map(polys => polys.reduce((sum, poly) => sum + polyAreaKm2(poly), 0));
  const clubPolys = clubSections.map(list => list.flatMap(s => sectionPolys[s]));
  const area = clubSections.map(list => list.reduce((sum, s) => sum + sectionArea[s], 0));
  const east = arcs.some(arc => arc.some(p => p[0] > 180));
  const home = doc.clubs.map(club => (club.home ? [east && club.home[0] < 0 ? club.home[0] + 360 : club.home[0], club.home[1]] : null));
  const arcKm = arcs.map(arc => {
    let km = 0;
    for (let p = 1; p < arc.length; p++) km += kmBetween(arc[p - 1], arc[p]);
    return km;
  });
  const arcClubs = arcs.map(() => []);
  geoms.forEach((g, s) => {
    const c = clubOf[s];
    if (c < 0) return;
    for (const poly of polygonsOf(g)) for (const ring of poly) for (const i of ring) {
      const list = arcClubs[i < 0 ? ~i : i];
      if (!list.includes(c)) list.push(c);
    }
  });
  const border = doc.clubs.map(() => new Map());
  arcClubs.forEach((list, a) => {
    if (list.length < 2) return;
    for (const c of list) for (const d of list) if (c !== d) border[c].set(d, (border[c].get(d) || 0) + arcKm[a]);
  });
  const pieces = clubSections.map((list, c) => {
    const merged = mergeArcs(topo, list.map(s => geoms[s]).filter(g => g.type));
    return merged.arcs.map(poly => {
      const rings = poly.map(ringOf);
      const against = new Map();
      let edge = 0;
      for (const i of poly[0]) {
        const a = i < 0 ? ~i : i;
        edge += arcKm[a];
        for (const d of arcClubs[a]) if (d !== c) against.set(d, (against.get(d) || 0) + arcKm[a]);
      }
      return { rings, km2: polyAreaKm2(rings), edge, against };
    });
  });
  return { arcs, sectionPolys, clubSections, clubOf, clubPolys, area, home, border, pieces, east };
}

/**
 * Each club's fair share of land (km²): on a country map its share of the map's land by its number of sections (the
 * build gives the stronger clubs a section more); on a Europe map its country's land over its country's clubs; on a cut
 * map and a league's map an even share of the map's land (a league's franchises hold their own states, so their
 * shares are uneven by design).
 */
export function fairShares(doc, geo, kind = kindOf(doc)) {
  const total = geo.area.reduce((a, b) => a + b, 0);
  const n = doc.clubs.length;
  if (kind === 'today' || kind === 'season') {
    const S = geo.clubSections.reduce((sum, list) => sum + list.length, 0);
    return geo.clubSections.map(list => total * list.length / S);
  }
  if (kind === 'europe') {
    const land = new Map(), count = new Map();
    doc.clubs.forEach((club, c) => {
      land.set(club.shape, (land.get(club.shape) || 0) + geo.area[c]);
      count.set(club.shape, (count.get(club.shape) || 0) + 1);
    });
    return doc.clubs.map(club => land.get(club.shape) / count.get(club.shape));
  }
  return doc.clubs.map(() => total / n);
}

/** Whether two clubs' land may be shared between them by the builder: on the Europe maps, clubs of one country. */
const sameRealm = (doc, c, d) => doc.name !== 'Europe' || doc.clubs[c].shape === doc.clubs[d].shape;

/**
 * The club's specks: pieces of SCORE.speckMin to speckMax km², neither its largest piece nor the one at its ground (holding
 * it, else nearest it), lying along at least speckShare of their outline against one other club of its realm.
 * → [{ piece, km2, by: that club, share }]
 */
function specksOf(doc, geo, c) {
  const list = geo.pieces[c];
  if (list.length < 2) return [];
  let largest = 0;
  list.forEach((piece, k) => { if (piece.km2 > list[largest].km2) largest = k; });
  let atGround = -1;
  const home = geo.home[c];
  if (home) {
    let best = Infinity;
    list.forEach((piece, k) => {
      const km = pointInPoly(home, piece.rings) ? 0 : kmToPolys(home, [piece.rings]);
      if (km < best) { best = km; atGround = k; }
    });
  }
  const out = [];
  list.forEach((piece, k) => {
    if (k === largest || k === atGround || piece.km2 < SCORE.speckMin || piece.km2 >= SCORE.speckMax || !piece.edge) return;
    let by = -1, km = 0;
    for (const [d, length] of piece.against) if (sameRealm(doc, c, d) && length > km) { by = d; km = length; }
    if (by >= 0 && km / piece.edge >= SCORE.speckShare) out.push({ piece: k, km2: piece.km2, by, share: km / piece.edge });
  });
  return out;
}

/** How far a club's ground lies outside its land (km; 0 inside), or null for a club without a home. */
function groundKm(geo, c) {
  const home = geo.home[c];
  if (!home) return null;
  return pointInPolys(home, geo.clubPolys[c]) ? 0 : kmToPolys(home, geo.clubPolys[c]);
}

// ---- Raster: thin land, hulls, middles ----

/**
 * The map's land as a grid of about SCORE.pixels cells over the box of its sections, in Lambert's equal-area projection
 * about the map's own centre: each cell's club (-1 for none), a cell's side in km, and the projection.
 */
export function rasterOf(doc, geo, { pixels = SCORE.pixels } = {}) {
  const { lon0, lat0 } = doc.projection || {};
  const project = laea(lon0 ?? 0, lat0 ?? 0);
  const xy = geo.sectionPolys.map(polys => polys.map(poly => poly.map(ring => ring.map(project))));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const polys of xy) for (const poly of polys) for (const [x, y] of poly[0]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const px = Math.sqrt(Math.max((x1 - x0) * (y1 - y0), 1e-9) / pixels);
  const W = Math.ceil((x1 - x0) / px) + 2, H = Math.ceil((y1 - y0) / px) + 2;
  // Cell (i, j) has its centre at x = left + (i + 0.5) px, y = top - (j + 0.5) px.
  const left = x0 - px, top = y1 + px;
  const toCell = ([x, y]) => [(x - left) / px, (top - y) / px];
  const label = new Int32Array(W * H).fill(-1);
  xy.forEach((polys, s) => {
    const c = geo.clubOf[s];
    if (c >= 0) fillRings(polys.flat().map(ring => ring.map(toCell)), c, label, W, H);
  });
  return { W, H, px, left, top, label, project, toCell };
}

/** Even-odd scanline fill of `rings` (cell coordinates) with `value`, by cell centres. */
export function fillRings(rings, value, label, W, H) {
  const keys = [];
  const SPAN = 1 << 15;
  for (const ring of rings) {
    for (let k = 1; k < ring.length; k++) {
      const [xa, ya] = ring[k - 1], [xb, yb] = ring[k];
      if (ya === yb) continue;
      const lo = Math.min(ya, yb), hi = Math.max(ya, yb);
      for (let j = Math.max(0, Math.ceil(lo - 0.5)); j + 0.5 < hi && j < H; j++) {
        const yc = j + 0.5;
        if (yc < lo) continue;
        keys.push(j * SPAN + Math.min(SPAN - 1, Math.max(0, xa + (yc - ya) * (xb - xa) / (yb - ya))));
      }
    }
  }
  const sorted = Float64Array.from(keys).sort();
  for (let k = 0; k + 1 < sorted.length; k += 2) {
    const j = Math.floor(sorted[k] / SPAN), xa = sorted[k] - j * SPAN, xb = sorted[k + 1] - j * SPAN;
    const from = Math.max(0, Math.ceil(xa - 0.5)), to = Math.min(W - 1, Math.ceil(xb - 0.5) - 1), row = j * W;
    for (let i = from; i <= to; i++) label[row + i] = value;
  }
}

/** Squared Euclidean distance transform in place (Felzenszwalb and Huttenlocher): 0 at features, INF elsewhere. */
function edt(grid, w, h, work) {
  const { f, d, v, z } = work;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[row + x] = d[x];
  }
}

function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Convex hull (Andrew's monotone chain) of [x, y] points, counter-clockwise. */
export function convexHull(points) {
  const p = points.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Whether point `q` lies in the counter-clockwise convex polygon `hull`. */
export function inHull(q, hull) {
  if (hull.length < 3) return false;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) < 0) return false;
  }
  return true;
}

/** Call `visit(cellIndex)` for each cell whose centre lies in a convex polygon given in cell coordinates. */
function hullCells(hull, raster, visit) {
  const { W, H } = raster;
  let ylo = Infinity, yhi = -Infinity;
  for (const [, y] of hull) { if (y < ylo) ylo = y; if (y > yhi) yhi = y; }
  for (let j = Math.max(0, Math.ceil(ylo - 0.5)); j < H && j + 0.5 <= yhi; j++) {
    const yc = j + 0.5;
    let xl = Infinity, xr = -Infinity;
    for (let k = 0; k < hull.length; k++) {
      const [xa, ya] = hull[k], [xb, yb] = hull[(k + 1) % hull.length];
      if ((ya <= yc && yc <= yb) || (yb <= yc && yc <= ya)) {
        const x = ya === yb ? Math.min(xa, xb) : xa + (yc - ya) * (xb - xa) / (yb - ya);
        const x2 = ya === yb ? Math.max(xa, xb) : x;
        if (x < xl) xl = x;
        if (x2 > xr) xr = x2;
      }
    }
    const row = j * W;
    for (let i = Math.max(0, Math.ceil(xl - 0.5)); i < W && i + 0.5 <= xr; i++) visit(row + i);
  }
}

/**
 * The raster measures, per club: `thin` (share of its cells an opening of SCORE.thinWidth of its own radius removes;
 * null where that is under a cell, too small to tell), `pinched` (the share the same opening removes when the sea and
 * land no other club of its realm holds count as its own: land thin between neighbours, not along a coast), its middle (the cell farthest inside its land, as [x, y] km),
 * `fill` (its largest piece's share of the land of its realm in that piece's convex hull), `hook` (that share, for
 * pieces over SCORE.hookKm2) and `wrap` ({ by, depth, curl }: the bordering club of its realm whose largest piece's hull
 * holds its middle, the one whose hull holds most of its land; that share, and the share of its hull that club's land
 * leaves to others, 0 for a convex neighbour), and every club's hull in km.
 */
export function rasterScore(doc, geo, raster) {
  const { W, H, px, label, project, toCell } = raster;
  const n = doc.clubs.length;
  const count = new Float64Array(n), box = Array.from({ length: n }, () => [Infinity, Infinity, -Infinity, -Infinity]);
  for (let j = 0, k = 0; j < H; j++) {
    for (let i = 0; i < W; i++, k++) {
      const c = label[k];
      if (c < 0) continue;
      count[c]++;
      const b = box[c];
      if (i < b[0]) b[0] = i; if (j < b[1]) b[1] = j; if (i > b[2]) b[2] = i; if (j > b[3]) b[3] = j;
    }
  }
  // The opening's radius per club, in cells: SCORE.thinWidth of its own radius across.
  const rhos = doc.clubs.map((_, c) => Math.sqrt(geo.area[c] / Math.PI) * SCORE.thinWidth / 2 / px);
  const padOf = c => Math.ceil(2 * rhos[c]) + 1;
  let most = 0, widest = 0, side = Math.max(W, H) + 3;
  box.forEach((b, c) => {
    if (b[2] < b[0]) return;
    most = Math.max(most, (b[2] - b[0] + 3) * (b[3] - b[1] + 3));
    if (rhos[c] < 1) return;
    const pw = b[2] - b[0] + 1 + 2 * padOf(c), ph = b[3] - b[1] + 1 + 2 * padOf(c);
    widest = Math.max(widest, pw * ph);
    side = Math.max(side, pw, ph);
  });
  const work = { f: new Float64Array(side), d: new Float64Array(side), v: new Int32Array(side), z: new Float64Array(side + 1) };
  const grid = new Float64Array(most), eroded = new Float64Array(most), wide = new Float64Array(widest);
  const out = doc.clubs.map(() => ({ thin: null, thinCells: 0, pinched: null, cells: 0, middle: null, fill: null, hook: null, wrap: null }));
  // Pinched land: the same opening, of the club's land together with the sea and any land no other club of its realm
  // holds, so that only its neighbours' land narrows it and a coast's fjords and islands do not. The window reaches
  // twice the opening's radius beyond the club's box, so every cell that bears on its land is in it.
  const pinchedShare = c => {
    const [i0, j0, i1, j1] = box[c];
    const pad = padOf(c), r2 = rhos[c] * rhos[c];
    const pw = i1 - i0 + 1 + 2 * pad, ph = j1 - j0 + 1 + 2 * pad;
    for (let y = 0; y < ph; y++) {
      const j = j0 - pad + y;
      for (let x = 0; x < pw; x++) {
        const i = i0 - pad + x;
        const d = i >= 0 && j >= 0 && i < W && j < H ? label[j * W + i] : -1;
        wide[y * pw + x] = d >= 0 && d !== c && sameRealm(doc, c, d) ? 0 : INF;
      }
    }
    edt(wide, pw, ph, work);
    for (let k = 0; k < pw * ph; k++) wide[k] = wide[k] > r2 ? 0 : INF;
    edt(wide, pw, ph, work);
    let pinched = 0;
    for (let y = pad; y < ph - pad; y++) {
      const row = (j0 - pad + y) * W + i0 - pad;
      for (let x = pad; x < pw - pad; x++) if (label[row + x] === c && wide[y * pw + x] > r2) pinched++;
    }
    return pinched / count[c];
  };
  doc.clubs.forEach((_, c) => {
    out[c].cells = count[c];
    if (!count[c]) return;
    const [i0, j0, i1, j1] = box[c];
    const bw = i1 - i0 + 3, bh = j1 - j0 + 3;
    // Cells of the club's box, one cell wider all round, so cells beyond it are never the nearest outside its land.
    for (let y = 0; y < bh; y++) {
      const j = j0 - 1 + y;
      for (let x = 0; x < bw; x++) {
        const i = i0 - 1 + x;
        grid[y * bw + x] = i >= 0 && j >= 0 && i < W && j < H && label[j * W + i] === c ? INF : 0;
      }
    }
    edt(grid, bw, bh, work);
    const rho = rhos[c];
    const r2 = rho * rho;
    let deepest = -1, deep = -1;
    for (let k = 0; k < bw * bh; k++) {
      const inside = grid[k] > 0;
      if (inside && grid[k] > deep) { deep = grid[k]; deepest = k; }
      eroded[k] = inside && grid[k] > r2 ? 0 : INF;
    }
    const cx = i0 - 1 + deepest % bw + 0.5, cy = j0 - 1 + Math.floor(deepest / bw) + 0.5;
    out[c].middle = [raster.left + cx * px, raster.top - cy * px];
    if (rho < 1) return;
    edt(eroded, bw, bh, work);
    let thin = 0;
    for (let k = 0; k < bw * bh; k++) if (grid[k] > 0 && eroded[k] > r2) thin++;
    out[c].thin = thin / count[c];
    out[c].thinCells = thin;
    // Pinched land lies within thin land (an opening keeps more of a larger set): measured only where there is some.
    out[c].pinched = thin ? pinchedShare(c) : 0;
  });
  // Hulls of each club's largest piece, in km and in cells.
  const largest = geo.pieces.map(list => list.reduce((best, piece) => (!best || piece.km2 > best.km2 ? piece : best), null));
  const hulls = largest.map(piece => (piece ? convexHull(piece.rings[0].map(project)) : []));
  const cellHulls = hulls.map(hull => hull.map(toCell).map(([x, y]) => [x, y]));
  doc.clubs.forEach((club, c) => {
    if (!out[c].middle) {
      const polys = geo.clubPolys[c];
      if (polys.length) out[c].middle = project(interiorPoint(polys));
    }
    if (cellHulls[c].length >= 3) {
      let own = 0, land = 0;
      hullCells(cellHulls[c], raster, k => {
        const d = label[k];
        if (d < 0 || !sameRealm(doc, c, d)) return;
        land++;
        if (d === c) own++;
      });
      if (land) out[c].fill = own / land;
      if (land && largest[c].km2 > SCORE.hookKm2) out[c].hook = own / land;
    }
  });
  doc.clubs.forEach((club, c) => {
    const middle = out[c].middle;
    if (!middle) return;
    for (const d of geo.border[c].keys()) {
      if (!sameRealm(doc, c, d) || !inHull(middle, hulls[d])) continue;
      let inside = 0;
      hullCells(cellHulls[d], raster, k => { if (label[k] === c) inside++; });
      const depth = count[c] ? inside / count[c] : 1;
      if (!out[c].wrap || depth > out[c].wrap.depth) out[c].wrap = { by: d, depth, curl: 1 - (out[d].fill ?? 1) };
    }
  });
  return { clubs: out, hulls };
}

// ---- Colours at kick-off ----

const lab = (colour, lWeight) => {
  const [L, C, H] = toOklch(colour);
  return [L * lWeight, C * Math.cos(H * RAD), C * Math.sin(H * RAD)];
};
const gap = (a, b, lWeight) => {
  const p = lab(a, lWeight), q = lab(b, lWeight);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/**
 * The colours a map wears at kick-off, as its setup card and board paint them (src/engine/mapPalette.js, the board as
 * scripts/map-palette.test.mjs reads it): each club's political fill and Flags colour, and every pair of bordering clubs
 * with how near their colours come (`political`: the nearer of the two themes, OKLab with lightness at 0.4, alike
 * under CLOSE; `flags`: OKLab, alike under FLAGS_CLOSE). → { political, flags, pairs: [{ a, b, political, flags }] }
 * (a and b club indices).
 */
export function kickoffColours(doc) {
  const geo = new WorldGeometry(doc.topology, {}, { object: 'sections', projection: doc.projection, borderLengths: false });
  const clubs = doc.clubs.map(club => ({ ...club, twin: club.twin ?? null }));
  const home = Object.freeze(Object.fromEntries(clubs.flatMap(club => (club.sections || [club.section]).map(section => [section, club.id]))));
  const teams = Object.fromEntries(clubs.map(club => [club.id, { ...club, kind: 'club' }]));
  const palette = empirePalette({ own: home, adj: geo.adj, home, areaOf: id => geo.surfaceOf(id).area, ranks: clubRanks(clubs), teams });
  const at = new Map(doc.clubs.map((club, c) => [club.id, c]));
  const pairs = [];
  for (const [a, neighbours] of empireNeighbours(home, geo.adj)) {
    for (const b of neighbours) {
      if (a > b) continue;
      const pa = palette.political.get(a), pb = palette.political.get(b);
      const political = pa && pb ? Math.min(gap(pa, pb, 0.4), gap(darkFill(pa), darkFill(pb), 0.4)) : null;
      const fa = palette.flags.get(a), fb = palette.flags.get(b);
      pairs.push({ a: at.get(a), b: at.get(b), political, flags: fa && fb ? gap(fa, fb, 1) : null });
    }
  }
  return { political: palette.political, flags: palette.flags, pairs };
}

// ---- The score ----

const round = (v, digits) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(digits)));
const sig = (v, digits = 4) => (v == null || !Number.isFinite(v) ? null : Number(v.toPrecision(digits)));

/**
 * Score one map (a shipped file, or a cut: splitDomestic's document). `raster` adds thin land, hooks and wraps (about a
 * million cells), `colours` the kick-off colours. → { map: the map's line in the baseline, clubs: a row per club }
 */
export function scoreMap(doc, { raster = true, colours = true, pixels = SCORE.pixels } = {}) {
  const kind = kindOf(doc);
  const geo = mapGeometry(doc);
  const fair = fairShares(doc, geo, kind);
  const n = doc.clubs.length;
  const total = geo.area.reduce((a, b) => a + b, 0);
  const mean = total / n;
  const clubs = doc.clubs.map((club, c) => ({
    c, id: club.id, name: clubName(club), named: Boolean(club.name), shape: club.shape ?? null, area: geo.area[c], fair: fair[c],
    sections: geo.clubSections[c].length, ground: groundKm(geo, c), specks: specksOf(doc, geo, c),
  }));
  if (raster) {
    const grid = rasterOf(doc, geo, { pixels });
    const measured = rasterScore(doc, geo, grid);
    measured.clubs.forEach((row, c) => Object.assign(clubs[c], { thin: row.thin, pinched: row.pinched, hook: row.hook, wrap: row.wrap }));
  }
  let pairs = null;
  if (colours) {
    pairs = kickoffColours(doc).pairs;
    for (const pair of pairs) {
      for (const [c, d] of [[pair.a, pair.b], [pair.b, pair.a]]) {
        if (c == null || d == null || pair.political == null) continue;
        if (!clubs[c].alike || pair.political < clubs[c].alike.political) clubs[c].alike = { by: d, political: pair.political, flags: pair.flags };
      }
    }
  }
  const logs = clubs.map(row => Math.log(Math.max(row.area, 1e-9) / row.fair));
  const avg = logs.reduce((a, b) => a + b, 0) / n;
  const smallest = clubs.reduce((best, row) => (row.area < best.area ? row : best), clubs[0]);
  const thinLand = raster ? clubs.reduce((sum, row) => sum + (row.thin ?? 0) * row.area, 0) : null;
  const pinchedLand = raster ? clubs.reduce((sum, row) => sum + (row.pinched ?? 0) * row.area, 0) : null;
  const map = {
    kind, version: doc.version, clubs: n, land: Math.round(total),
    spread: round(Math.sqrt(logs.reduce((s, l) => s + (l - avg) ** 2, 0) / n), 3),
    quarter: clubs.filter(row => row.area < SCORE.quarter * row.fair).length,
    over: clubs.filter(row => row.area > SCORE.over * row.fair).length,
    minShare: sig(smallest.area / mean), minKm2: sig(smallest.area, 3), smallest: smallest.name,
    grounds: clubs.filter(row => row.ground != null && row.ground > SCORE.groundKm).length,
    groundMax: round(Math.max(0, ...clubs.map(row => row.ground ?? 0)), 2),
    specks: clubs.reduce((sum, row) => sum + row.specks.length, 0),
  };
  if (raster) {
    Object.assign(map, {
      thin: round(100 * thinLand / total, 1),
      thinClubs: clubs.filter(row => row.thin != null && row.thin > SCORE.thinClub).length,
      pinched: round(100 * pinchedLand / total, 1),
      pinchedClubs: clubs.filter(row => row.pinched != null && row.pinched > SCORE.thinClub).length,
      hooked: clubs.filter(row => row.hook != null && row.hook < SCORE.hookRatio).length,
      wrapped: clubs.filter(row => row.wrap).length,
    });
  }
  if (kind === 'cut') map.single = clubs.filter(row => row.sections === 1).length;
  if (pairs) {
    map.alike = pairs.filter(p => (p.political != null && p.political < CLOSE) || (p.flags != null && p.flags < FLAGS_CLOSE)).length;
    map.closest = round(Math.min(...pairs.map(p => p.political ?? Infinity)), 3);
  }
  return { map, clubs };
}

/** The scorecard's lines per kind of map, from the maps' lines (`entries`: id → line): sums, medians and means. */
export function groupSummary(entries) {
  const groups = {};
  for (const entry of Object.values(entries)) (groups[entry.kind] ||= []).push(entry);
  const out = {};
  for (const kind of ['today', 'season', 'europe', 'league', 'cut']) {
    const list = groups[kind];
    if (!list) continue;
    const sum = key => list.reduce((s, e) => s + (e[key] ?? 0), 0);
    const spreads = list.map(e => e.spread).filter(v => v != null).sort((a, b) => a - b);
    const line = {
      maps: list.length, clubs: sum('clubs'),
      spread: spreads.length ? round(spreads.length % 2 ? spreads[spreads.length >> 1] : (spreads[spreads.length / 2 - 1] + spreads[spreads.length / 2]) / 2, 3) : null,
      quarter: sum('quarter'), over: sum('over'), starved: list.filter(e => e.minShare < SCORE.starved).length,
      grounds: sum('grounds'), specks: sum('specks'),
    };
    if (list.every(e => e.thin != null)) {
      Object.assign(line, { thin: round(list.reduce((s, e) => s + e.thin, 0) / list.length, 1), thinClubs: sum('thinClubs'),
        pinched: round(list.reduce((s, e) => s + (e.pinched ?? 0), 0) / list.length, 1), pinchedClubs: sum('pinchedClubs'),
        hooked: sum('hooked'), wrapped: sum('wrapped') });
    }
    if (kind === 'cut') line.single = sum('single');
    if (list.every(e => e.alike != null)) line.alike = sum('alike');
    out[kind] = line;
  }
  return out;
}

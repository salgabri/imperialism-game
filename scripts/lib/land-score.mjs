// How evenly a country map shares its land among its clubs (docs/design/domestic-campaigns.md, "Choosing the number of
// clubs"): scripts/build-domestic.mjs builds a country's top 20 clubs a map of their own where it scores better than the
// full map cut to 20 in the browser. Each club's land is rasterised at about a million cells a map. A club's thin land is
// what an opening with a disc a quarter of its own radius across leaves out: necks, slivers and hooks a city's wedges
// leave it. Deterministic: plain arithmetic on the map file's own numbers.
import { feature } from 'topojson-client';

const KM_PER_DEGREE = 6371.0088 * Math.PI / 180;
const CELLS = 1e6;
const wrap = d => ((d + 540) % 360) - 180;

/** The map's sections as plane polygons (km, true to scale at the map's own projection), their areas, and each club's sections. */
function mapSections(doc) {
  const geoms = doc.topology.objects.sections.geometries;
  const index = new Map(geoms.map((g, i) => [g.id, i]));
  const { lon0, lat0 } = doc.projection;
  const kx = Math.cos(lat0 * Math.PI / 180) * KM_PER_DEGREE;
  const plane = ([lon, lat]) => [wrap(lon - lon0) * kx, -lat * KM_PER_DEGREE];
  const polys = geoms.map(g => {
    const geo = feature(doc.topology, g).geometry;
    const list = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
    return list.map(poly => poly.map(ring => ring.map(plane)));
  });
  const ringArea = ring => {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
    return a / 2;
  };
  const area = polys.map(list => list.reduce((s, poly) => s + poly.reduce((t, ring, r) => t + (r === 0 ? 1 : -1) * Math.abs(ringArea(ring)), 0), 0));
  const groups = doc.clubs.map(club => (club.sections || [club.section]).map(id => index.get(id)));
  return { polys, area, groups };
}

/** Each cell's section (or -1), on a grid of about `cells` square cells over the map. */
function rasterize(polys, cells = CELLS) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const list of polys) for (const poly of list) for (const [x, y] of poly[0]) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const s = Math.sqrt(((x1 - x0) * (y1 - y0)) / cells);
  const W = Math.ceil((x1 - x0) / s) + 1, H = Math.ceil((y1 - y0) / s) + 1;
  const label = new Int32Array(W * H).fill(-1);
  polys.forEach((list, k) => {
    for (const poly of list) {
      // Even-odd scanlines through the cells' middles, holes included.
      const rows = new Map();
      for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j], [bx, by] = ring[i];
        if (ay === by) continue;
        const lo = Math.min(ay, by), hi = Math.max(ay, by);
        for (let r = Math.max(0, Math.ceil((lo - y0) / s - 0.5)); r < H; r++) {
          const yc = y0 + (r + 0.5) * s;
          if (yc >= hi) break;
          if (yc < lo) continue;
          const x = ax + ((yc - ay) * (bx - ax)) / (by - ay);
          if (!rows.has(r)) rows.set(r, []);
          rows.get(r).push(x);
        }
      }
      for (const [r, xs] of rows) {
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const c0 = Math.max(0, Math.ceil((xs[i] - x0) / s - 0.5)), c1 = Math.min(W - 1, Math.ceil((xs[i + 1] - x0) / s - 0.5) - 1);
          for (let c = c0; c <= c1; c++) label[r * W + c] = k;
        }
      }
    }
  });
  return { label, W, H, s };
}

// Squared Euclidean distance transform (Felzenszwalb and Huttenlocher): each cell's squared distance to the nearest
// feature cell.
const BIG = 1e20;
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -BIG; z[1] = BIG;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = BIG;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}
function edt(feat, w, h) {
  const g = new Float64Array(w * h);
  const m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = feat[y * w + x] ? 0 : BIG;
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = d[x];
  }
  return g;
}

/** Each club's land (km²) and the share of it that is thin, for `groups` (club → section indices). */
function clubLands({ label, W }, area, groups) {
  const clubOfSection = new Int32Array(area.length).fill(-1);
  groups.forEach((g, c) => g.forEach(k => { clubOfSection[k] = c; }));
  const cells = groups.map(() => []);
  for (let i = 0; i < label.length; i++) if (label[i] >= 0 && clubOfSection[label[i]] >= 0) cells[clubOfSection[label[i]]].push(i);
  return groups.map((g, c) => {
    const land = g.reduce((sum, k) => sum + area[k], 0);
    const list = cells[c];
    if (!list.length) return { land, cells: 0, thin: 0 };
    let cx0 = Infinity, cy0 = Infinity, cx1 = -Infinity, cy1 = -Infinity;
    for (const i of list) {
      const x = i % W, y = (i / W) | 0;
      cx0 = Math.min(cx0, x); cy0 = Math.min(cy0, y); cx1 = Math.max(cx1, x); cy1 = Math.max(cy1, y);
    }
    const w = cx1 - cx0 + 3, h = cy1 - cy0 + 3;
    const mask = new Uint8Array(w * h);
    for (const i of list) mask[(((i / W) | 0) - cy0 + 1) * w + (i % W) - cx0 + 1] = 1;
    // The opening: erode by the disc, then grow what is left back by it, within the land.
    const r = Math.sqrt(list.length / Math.PI) / 4, r2 = r * r;
    let kept = list.length;
    if (r >= 1) {
      const outside = new Uint8Array(w * h);
      for (let i = 0; i < outside.length; i++) outside[i] = mask[i] ? 0 : 1;
      const toEdge = edt(outside, w, h);
      const core = new Uint8Array(w * h);
      let any = false;
      for (let i = 0; i < core.length; i++) if (mask[i] && toEdge[i] > r2) { core[i] = 1; any = true; }
      kept = 0;
      if (any) {
        const toCore = edt(core, w, h);
        for (let i = 0; i < mask.length; i++) if (mask[i] && toCore[i] <= r2) kept++;
      }
    }
    return { land, cells: list.length, thin: 1 - kept / list.length };
  });
}

/**
 * How evenly `doc` (a map file, or a cut of one) shares its land: `spread`, the standard deviation of the log of each
 * club's land over an equal share; `smallest`, the smallest club's land as a share; `underTenth` and `underQuarter`,
 * clubs with less than a tenth or a quarter of a share; `thinLand`, the share of all clubs' land that is thin; and
 * `thinClubs`, clubs over a fifth thin.
 */
export function landScore(doc) {
  const { polys, area, groups } = mapSections(doc);
  const lands = clubLands(rasterize(polys), area, groups);
  const n = lands.length;
  const share = lands.reduce((a, o) => a + o.land, 0) / n;
  const logs = lands.map(o => Math.log(Math.max(o.land, 1e-9) / share));
  const mean = logs.reduce((a, b) => a + b, 0) / n;
  const cells = lands.reduce((a, o) => a + o.cells, 0);
  return {
    clubs: n,
    spread: Math.sqrt(logs.reduce((a, l) => a + (l - mean) ** 2, 0) / n),
    smallest: Math.min(...lands.map(o => o.land)) / share,
    underTenth: lands.filter(o => o.land < 0.1 * share).length,
    underQuarter: lands.filter(o => o.land < 0.25 * share).length,
    thinLand: lands.reduce((a, o) => a + o.thin * o.cells, 0) / cells,
    thinClubs: lands.filter(o => o.thin > 0.2).length,
  };
}

/** One number to rank maps of the same clubs by, lower better: spread, thin land, and half a point a starved club. */
export const landRank = score => score.spread + score.thinLand + 0.5 * score.underTenth;

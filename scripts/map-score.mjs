// The club maps' scorecard (docs/design/domestic-campaigns.md, "Map scorecard"; definitions in scripts/lib/map-score.mjs):
// every shipped map under public/domestic/ (today's country maps, each earlier season's, the Europe maps in play and the
// other sports' league maps) and today's country maps as the browser cuts them to fewer clubs, scored one way, against
// the committed baseline docs/design/map-score.json; and a review page of the worst club lands
// (docs/design/map-score-review.html) to look at before shipping a rebuild.
//
//   npm run map:score                     score everything, print each kind's line
//   npm run map:score -- --base           ... and what changed against the baseline, map by map
//   npm run map:score -- --write          ... and write the baseline and the review page
//   npm run map:score -- --only=826,380y  only maps whose id starts so (and their cuts); --write then updates their lines
//   npm run map:score -- --review         write the review page only;  --jobs=N workers;  --limit=N lines of changes
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CUT_COUNTS, LEAGUE_SIZES, SCORE, clubName, cutCounts, groupSummary, kickoffColours, kindOf, laea, mapDoc, mapGeometry,
  rasterOf, rasterScore, scoreMap, scoredAsFile } from './lib/map-score.mjs';
import { EUROPE_MAPS } from '../src/data/europeMaps.js';
import { APART, CLOSE } from '../src/engine/mapPalette.js';
import { kmToPolys } from './lib/domestic-partition.mjs';

const ROOT = new URL('../', import.meta.url);
const DIR = new URL('public/domestic/', ROOT);
const read = id => JSON.parse(readFileSync(new URL(`${id}.json`, DIR), 'utf8'));

async function main() {
  const args = process.argv.slice(2);
  const flag = name => {
    const hit = args.find(a => a === `--${name}` || a.startsWith(`--${name}=`));
    return hit == null ? null : hit.includes('=') ? hit.slice(name.length + 3) : true;
  };
  const baseFile = flag('base') === true || flag('base') == null ? new URL('docs/design/map-score.json', ROOT) : new URL(flag('base'), `file://${process.cwd()}/`);
  const only = typeof flag('only') === 'string' ? flag('only').split(',').filter(Boolean) : null;
  const jobs = Number(flag('jobs')) || Math.max(1, Math.min(16, availableParallelism() - 1));
  const limit = Number(flag('limit')) || 60;
  const picked = id => !only || only.some(prefix => id.startsWith(prefix));

  // The maps: every file but the Europe maps kept frozen for old saves (replacedBy), and the cuts of today's maps (the
  // maps of top clubs among them: scoredAsFile).
  const frozen = new Set(EUROPE_MAPS.filter(entry => entry.replacedBy).map(entry => entry.id));
  const ids = readdirSync(DIR).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5))
    .filter(id => !frozen.has(id) && scoredAsFile(id) && picked(id)).sort();
  const started = performance.now();
  const results = new Map();
  await runPool(ids, jobs, result => {
    results.set(result.id, result);
    return (result.cuts || []).map(count => `${result.id}c${count}`).filter(picked);
  });
  const entries = {}, rows = {};
  for (const [id, result] of results) {
    if (result.error) throw new Error(`${id}: ${result.error}`);
    entries[id] = result.map;
    rows[id] = result.clubs;
  }
  nameSmallest(entries, rows);
  const seconds = ((performance.now() - started) / 1000).toFixed(0);
  console.log(`Scored ${results.size} maps (${Object.values(entries).filter(e => e.kind === 'cut').length} of them cuts) in ${seconds} s, ${jobs} workers.`);
  printGroups(groupSummary(entries));

  const base = existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, 'utf8')) : null;
  if (flag('base')) {
    if (!base) console.log(`No baseline at ${fileURLToPath(baseFile)}.`);
    else printDelta(base, entries, { only, limit });
  }
  if (flag('write')) {
    const merged = only && base ? { ...base.maps, ...entries } : entries;
    if (only && base) for (const id of Object.keys(base.maps)) if (picked(id) && !entries[id]) delete merged[id];
    const file = new URL('docs/design/map-score.json', ROOT);
    writeFileSync(file, baselineText(merged));
    console.log(`Wrote ${fileURLToPath(file)} (${Object.keys(merged).length} maps).`);
  }
  if (flag('review') || (flag('write') && !only)) {
    if (only) console.log('The review page reads every map: run without --only to write it.');
    else {
      const file = new URL('docs/design/map-score-review.html', ROOT);
      writeFileSync(file, reviewPage(entries, rows));
      console.log(`Wrote ${fileURLToPath(file)}.`);
    }
  }
}

/**
 * Today's Europe maps give their clubs no names (the game takes them from today's country maps): name each map's
 * smallest club from the country maps' rows, else from its country's map of today.
 */
function nameSmallest(entries, rows) {
  const names = new Map();
  for (const list of Object.values(rows)) for (const row of list) if (row.named) names.set(row.id, row.name);
  const countries = new Set();
  for (const [id, entry] of Object.entries(entries)) {
    const row = rows[id].reduce((best, r) => (r.area < best.area ? r : best));
    if (row.named) continue;
    if (!names.has(row.id) && row.shape && !countries.has(row.shape) && existsSync(new URL(`${row.shape}.json`, DIR))) {
      countries.add(row.shape);
      for (const club of read(row.shape).clubs) if (club.name && !names.has(club.id)) names.set(club.id, club.name);
    }
    if (names.has(row.id)) entry.smallest = names.get(row.id);
  }
}

/** Score `ids` on `jobs` workers; `more(result)` may add ids (a map's cuts) to the queue. */
function runPool(ids, jobs, more) {
  const queue = [...ids];
  let busy = 0;
  return new Promise((resolve, reject) => {
    const workers = Array.from({ length: Math.min(jobs, Math.max(1, queue.length)) }, () => new Worker(fileURLToPath(import.meta.url)));
    const idle = [];
    const feed = worker => {
      if (queue.length) {
        busy++;
        worker.postMessage(queue.shift());
        return;
      }
      idle.push(worker);
      if (!busy) {
        for (const w of workers) w.terminate();
        resolve();
      }
    };
    for (const worker of workers) {
      worker.on('message', result => {
        busy--;
        queue.push(...more(result));
        feed(worker);
        while (idle.length && queue.length) feed(idle.pop());
      });
      worker.on('error', reject);
    }
    workers.forEach(feed);
  });
}

// ---- Printing ----

const KINDS = { today: "Today's country maps", season: "Earlier seasons' country maps", europe: 'Europe maps in play', league: 'League maps (other sports)', cut: "Today's maps cut to fewer clubs" };
// Each column: label, and whether a higher value is better.
const COLUMNS = {
  maps: ['maps'], clubs: ['clubs'], spread: ['spread', false], quarter: ['<¼ share', false], over: ['>3 shares', false],
  starved: ['smallest <5% of mean', false], thin: ['thin %', false], thinClubs: ['>20% thin', false], pinched: ['pinched %', false],
  pinchedClubs: ['>20% pinched', false], hooked: ['hooked', false],
  wrapped: ['wrapped', false], specks: ['specks', false], grounds: ['grounds out', false], single: ['one section', false],
  alike: ['look-alike pairs', false],
};
// The maps' lines: whether a higher value is better (null: not judged).
const BETTER = { spread: false, quarter: false, over: false, minShare: true, minKm2: true, grounds: false, groundMax: false, specks: false,
  thin: false, thinClubs: false, pinched: false, pinchedClubs: false, hooked: false, wrapped: false, single: false, alike: false };

function printGroups(groups, before = null) {
  for (const [kind, line] of Object.entries(groups)) {
    const was = before?.[kind];
    const cells = Object.entries(line).map(([key, value]) => {
      const label = COLUMNS[key]?.[0] ?? key;
      return was && was[key] !== undefined && was[key] !== value ? `${label} ${was[key]} → ${value}` : `${label} ${value}`;
    });
    console.log(`  ${(KINDS[kind] ?? kind).padEnd(32)} ${cells.join(', ')}`);
  }
}

function printDelta(base, entries, { only, limit }) {
  const ids = new Set([...Object.keys(entries), ...Object.keys(base.maps).filter(id => !only || only.some(p => id.startsWith(p)))]);
  const baseScope = Object.fromEntries(Object.entries(base.maps).filter(([id]) => ids.has(id)));
  console.log(`\nAgainst the baseline (${Object.keys(baseScope).length} of its ${Object.keys(base.maps).length} maps):`);
  printGroups(groupSummary(entries), groupSummary(baseScope));
  const changes = [], tally = {};
  for (const id of [...ids].sort()) {
    const was = base.maps[id], now = entries[id];
    if (!was) { changes.push([`${id}: new`, 0]); continue; }
    if (!now) { changes.push([`${id}: gone`, 0]); continue; }
    const parts = [];
    let worse = 0;
    for (const key of Object.keys(BETTER)) {
      if (was[key] === now[key] || was[key] === undefined) continue;
      const better = BETTER[key] ? now[key] > was[key] : now[key] < was[key];
      (tally[key] ||= { better: 0, worse: 0 })[better ? 'better' : 'worse']++;
      if (!better) worse++;
      parts.push(`${key} ${was[key]} → ${now[key]}${better ? '' : ' (worse)'}`);
    }
    if (parts.length) changes.push([`${id}${was.version !== now.version ? ' (rebuilt)' : ''}: ${parts.join('; ')}`, worse]);
  }
  if (!changes.length) { console.log('  No map changed.'); return; }
  console.log(`  ${changes.length} maps changed: ${Object.entries(tally).map(([key, t]) => `${key} ${t.better} better, ${t.worse} worse`).join('; ')}`);
  // The maps that got worse in more ways first.
  const shown = changes.sort((a, b) => b[1] - a[1]).slice(0, limit);
  for (const [line] of shown) console.log(`   ${line}`);
  if (changes.length > shown.length) console.log(`   … and ${changes.length - shown.length} more (--limit=N)`);
}

// ---- The baseline ----

function baselineText(entries) {
  const ids = Object.keys(entries).sort();
  const groups = groupSummary(entries);
  const head = {
    about: 'The club maps\' scorecard (docs/design/domestic-campaigns.md, "Map scorecard"): one line per shipped map and per cut of '
      + "today's country maps, from scripts/map-score.mjs. npm run map:score -- --base prints what a rebuild changed; "
      + '--write updates this file and docs/design/map-score-review.html. scripts/map-score.test.mjs fails where a map gets '
      + 'worse than its line here.',
    score: { ...SCORE, cutCounts: CUT_COUNTS, leagueSizes: LEAGUE_SIZES },
  };
  const lines = ['{'];
  for (const [key, value] of Object.entries(head)) lines.push(`${JSON.stringify(key)}: ${JSON.stringify(value)},`);
  lines.push('"groups": {');
  Object.entries(groups).forEach(([kind, line], i, all) => lines.push(`${JSON.stringify(kind)}: ${JSON.stringify(line)}${i < all.length - 1 ? ',' : ''}`));
  lines.push('},');
  lines.push('"maps": {');
  ids.forEach((id, i) => lines.push(`${JSON.stringify(id)}: ${JSON.stringify(entries[id])}${i < ids.length - 1 ? ',' : ''}`));
  lines.push('}', '}');
  return `${lines.join('\n')}\n`;
}

// ---- The review page ----

const PER_LIST = 48, PER_COUNTRY = 3;
const W = 200, H = 150;

/** A label for a map: "England 2015/16", "England · top 20", "Top 124 2025/26", "NBA 1960/61". */
function mapLabel(doc) {
  const year = /y?(\d{4})[a-z]?(?:c\d+)?$/.exec(doc.id)?.[1];
  const season = year ? `${Number(year) - 1}/${year.slice(2)}` : '';
  if (doc.base) return `${doc.name} · top ${doc.clubs.length}`;
  if (/^[0-9A-Z]{3}$/.test(doc.id)) return `${doc.name}, today`;
  if (/^[0-9A-Z]{3}y\d{4}$/.test(doc.id)) return `${doc.name} ${season}`;
  return `${doc.league ?? doc.name}${season ? ` ${season}` : ''}`;
}

/** The country (or series) a map's club belongs to, so no country fills a list. */
function countryOf(id, kind, club) {
  if (kind === 'europe') return `eu:${club.shape ?? ''}`;
  if (kind === 'league') return id.replace(/\d.*$/, '');
  return id.slice(0, 3);
}

const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = v => (v >= 0.1 ? Math.round(100 * v) + '%' : v >= 0.01 ? (100 * v).toFixed(1) + '%' : '1/' + Number((1 / v).toPrecision(2)).toLocaleString('en-GB'));
const km2 = v => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : v >= 10 ? v.toFixed(0) : v.toFixed(1));

function reviewPage(entries, rows) {
  // Names for clubs a map gives none (Europe maps of today): from the country maps that do.
  const names = new Map();
  for (const list of Object.values(rows)) for (const row of list) if (row.named) names.set(row.id, row.name);
  const nameOf = row => names.get(row.id) ?? row.name;
  const all = [];
  for (const [id, list] of Object.entries(rows)) {
    const entry = entries[id];
    for (const row of list) all.push({ id, kind: entry.kind, mean: entry.land / entry.clubs, row });
  }
  const share = e => km2(e.row.area) + ' km², ' + pct(e.row.area / e.row.fair) + ' of a fair share of ' + km2(e.row.fair) + ' km²';
  const lists = [
    {
      key: 'starved', title: 'Least land for its fair share',
      about: 'Clubs under a quarter of their fair share of land, the least first: on a country map its share of the land by its sections; on a Europe map its country\'s land over its country\'s clubs. The league maps are left out, their franchises holding their own states. Mostly clubs sharing one town point, or crowded into a city.',
      pick: e => (e.kind === 'today' || e.kind === 'season' || e.kind === 'europe') && e.row.area < SCORE.quarter * e.row.fair,
      worst: e => e.row.area / e.row.fair, value: share, zoom: true,
    },
    {
      key: 'starvedCuts', title: 'Least land on a cut map',
      about: 'The same on today\'s country maps as the browser cuts them to fewer clubs (src/engine/clubSplit.js), where every club\'s fair share is an even share of the land: the user\'s London, where England cut to 20 clubs leaves Chelsea and Arsenal the boroughs they start on.',
      pick: e => e.kind === 'cut' && e.row.area < SCORE.quarter * e.row.fair, worst: e => e.row.area / e.row.fair, value: share, zoom: true,
    },
    {
      key: 'pinched', title: 'Pinched land',
      about: 'Thin land is the share of a club\'s land in parts narrower than ' + SCORE.thinWidth + ' of its own radius (√(land/π)): what an opening that wide removes, on a grid of about ' + (SCORE.pixels / 1e6).toFixed(0) + ' million cells per map (clubs whose half-radius is under a cell are not measured). Most of it is the coast\'s: Chile\'s and Norway\'s fjords, archipelagos. Pinched land is the part of it that other clubs\' land narrows: the same opening with the sea, and land no other club of the country holds, counted as the club\'s own. Corridors and necks between neighbours; the most pinched first.',
      pick: e => e.row.pinched != null && e.row.pinched > SCORE.thinClub, worst: e => -e.row.pinched,
      value: e => pct(e.row.pinched) + ' pinched, ' + pct(e.row.thin) + ' thin · ' + km2(e.row.area) + ' km²',
    },
    {
      key: 'hooked', title: 'Hooked land',
      about: 'A club\'s main piece (over ' + SCORE.hookKm2 + ' km²) holding under half of the land of its country inside its convex hull (dashed): a curl round a neighbour, like Atlético Madrid\'s round Real Madrid\'s on the Top 124 the user was shown on 2026-11-21 (kept for old saves as eu124: 46%). The sea and other countries\' land are left out, so a coast\'s bays and a border\'s bends do not count. The least first.',
      pick: e => e.row.hook != null && e.row.hook < SCORE.hookRatio, worst: e => e.row.hook,
      value: e => 'holds ' + pct(e.row.hook) + ' of the land in its hull',
    },
    {
      key: 'wrapped', title: 'Wrapped land',
      about: 'Clubs whose middle (the point of their land farthest from its edges) lies inside a bordering club\'s hull (dashed, that club outlined red): the neighbour\'s land wraps round theirs. First those deepest in the most curled neighbours (the share of its land in the hull times the share of the hull the neighbour leaves to others).',
      pick: e => e.row.wrap, worst: e => -e.row.wrap.depth * e.row.wrap.curl,
      value: (e, list) => pct(e.row.wrap.depth) + ' of its land in ' + esc(nameOf(list[e.row.wrap.by])) + '\'s hull, which it fills ' + pct(1 - e.row.wrap.curl),
    },
    {
      key: 'specks', title: 'Specks',
      about: 'Pieces of ' + SCORE.speckMin + '–' + SCORE.speckMax + ' km² that are neither a club\'s largest nor the one at its ground, lying along at least half their outline against one other club (of the same country on the Europe maps): land that belongs to that club. The builders hand these over, so the country and Europe maps have none; on the league maps a franchise holds only its own state or province, so its specks there are that land across a state line or border (the Kentucky Bend, Point Roberts). The largest first.',
      pick: e => e.row.specks.length, worst: e => -Math.max(...e.row.specks.map(s => s.km2)),
      value: (e, list) => {
        const s = e.row.specks.reduce((a, b) => (b.km2 > a.km2 ? b : a));
        return km2(s.km2) + ' km² against ' + esc(nameOf(list[s.by])) + ' (' + pct(s.share) + ' of its outline)' + (e.row.specks.length > 1 ? ' · ' + e.row.specks.length + ' specks' : '');
      },
    },
    {
      key: 'grounds', title: 'Grounds outside their land',
      about: 'Clubs whose ground (or town, where no ground is known) lies more than ' + SCORE.groundKm + ' km outside their land, like Nice\'s, 30 km up the Var, on the Top 124 the user was shown on 2026-11-21 (eu124). Clubs sharing a ground, and grounds on a coast drawn coarser than they stand, are allowed some of this (domestic-campaigns.md, "Grounds"; scripts/home-ground.test.mjs). The farthest first.',
      pick: e => e.row.ground != null && e.row.ground > SCORE.groundKm, worst: e => -e.row.ground,
      value: e => 'ground ' + e.row.ground.toFixed(1) + ' km outside its land',
    },
    {
      key: 'single', title: 'One section on a cut map',
      about: 'Clubs a cut of today\'s country map leaves on a single section (one territory to lose), the least land first.',
      pick: e => e.kind === 'cut' && e.row.sections === 1, worst: e => e.row.area,
      value: e => '1 section · ' + km2(e.row.area) + ' km², ' + pct(e.row.area / e.mean) + ' of the mean', zoom: true,
    },
    {
      key: 'colours', title: 'Nearest colours at kick-off',
      about: 'Bordering clubs whose political fills come nearest at kick-off (src/engine/mapPalette.js: OKLab with lightness at 0.4, in the nearer of the two themes; alike under ' + CLOSE + ', like two Moscow clubs\' mauves before 2026-11-21). The palette keeps bordering clubs at least ' + APART + ' apart, so this shows how near it lets them come. Both clubs outlined; the nearest first.',
      pick: e => e.row.alike, worst: e => e.row.alike.political,
      value: (e, list) => e.row.alike.political.toFixed(3) + ' from ' + esc(nameOf(list[e.row.alike.by])), count: 24,
    },
  ];
  const chosen = lists.map(spec => {
    const flagged = all.filter(spec.pick);
    flagged.sort((a, b) => spec.worst(a) - spec.worst(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.row.c - b.row.c);
    const picked = [], perCountry = new Map(), seen = new Set();
    for (const e of flagged) {
      const country = countryOf(e.id, e.kind, e.row);
      // Each club once (its worst map); a pair of colours once.
      const who = spec.key === 'colours' ? `${e.id}|${Math.min(e.row.c, e.row.alike.by)}|${Math.max(e.row.c, e.row.alike.by)}` : `${country}|${nameOf(e.row)}`;
      if (seen.has(who) || (perCountry.get(country) ?? 0) >= PER_COUNTRY) continue;
      seen.add(who);
      perCountry.set(country, (perCountry.get(country) ?? 0) + 1);
      picked.push({ ...e, list: spec.key, zoom: spec.zoom });
      if (picked.length >= (spec.count ?? PER_LIST)) break;
    }
    return { spec, flagged: flagged.length, picked };
  });
  // Draw each map once for all its cards.
  const byMap = new Map();
  for (const { picked } of chosen) for (const e of picked) (byMap.get(e.id) ?? byMap.set(e.id, []).get(e.id)).push(e);
  const cards = new Map();
  for (const [id, list] of byMap) {
    const doc = mapDoc(id, read);
    const geo = mapGeometry(doc);
    const raster = rasterOf(doc, geo);
    const { hulls } = rasterScore(doc, geo, raster);
    let fills;
    try { fills = kickoffColours(doc).political; } catch { fills = new Map(); }
    for (const e of list) {
      e.label = mapLabel(doc);
      cards.set(e, drawCard(doc, geo, raster, hulls, fills, e));
    }
  }
  const groups = groupSummary(entries);
  const head = Object.keys(COLUMNS).filter(key => Object.values(groups).some(line => line[key] !== undefined));
  const table = `<table><tr><th></th>${head.map(key => `<th>${esc(COLUMNS[key][0])}</th>`).join('')}</tr>${Object.entries(groups).map(([kind, line]) =>
    `<tr><th>${esc(KINDS[kind])}</th>${head.map(key => `<td>${line[key] ?? ''}</td>`).join('')}</tr>`).join('')}</table>`;
  const sections = chosen.map(({ spec, flagged, picked }) => {
    const figures = picked.map(e => {
      const list = rows[e.id];
      return `<figure>${cards.get(e)}<figcaption><b>${esc(nameOf(e.row))}</b><br><span class="m">${esc(e.label)} · ${esc(e.id)}</span><br>${spec.value(e, list.map(row => ({ ...row, name: nameOf(row) })))}</figcaption></figure>`;
    }).join('\n');
    return `<section id="${spec.key}"><h2>${esc(spec.title)} <span class="m">${flagged.toLocaleString('en-GB')} club${flagged === 1 ? '' : 's'}</span></h2><p>${spec.about} Shown: ${picked.length ? `the ${picked.length} worst, at most ${PER_COUNTRY} per country and each club once` : 'none'}.</p><div class="grid">\n${figures}\n</div></section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Map scorecard: club lands to review</title>
<style>
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;margin:24px auto;max-width:1240px;padding:0 16px;color:#1d1d1f;background:#f6f5f1}
h1{font-size:22px;margin:0 0 6px}h2{font-size:17px;margin:34px 0 4px}p{margin:4px 0 12px;max-width:880px}
.m{color:#6b6b6b;font-weight:400}nav a{margin-right:12px}
table{border-collapse:collapse;font-size:12.5px;margin:10px 0}th,td{padding:3px 7px;border-bottom:1px solid #ddd;text-align:right}th:first-child{text-align:left}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(${W}px,1fr));gap:10px}
figure{margin:0;background:#fff;border:1px solid #dcdcd6;border-radius:6px;padding:6px}figcaption{font-size:12px;line-height:1.35;margin-top:4px}
svg{display:block;width:100%;height:auto;background:#dde8ee;border-radius:3px}
</style></head><body>
<h1>Map scorecard: club lands to review</h1>
<p>Generated by <code>npm run map:score -- --write</code> (scripts/map-score.mjs) from the maps under public/domestic/ and the cuts the browser makes of today's country maps (to ${CUT_COUNTS.join(', ')} clubs and each big league's size), with the baseline in docs/design/map-score.json; definitions in docs/design/domestic-campaigns.md, "Map scorecard". Each card draws a club's land (outlined dark) among its neighbours in their kick-off colours, its ground as a dot.</p>
${table}
<nav>${chosen.map(({ spec }) => `<a href="#${spec.key}">${esc(spec.title)}</a>`).join('')}</nav>
${sections}
</body></html>
`;
}

/** A small map of one club's land among its neighbours, marked for its list. → SVG text */
function drawCard(doc, geo, raster, hulls, fills, e) {
  const { project } = raster;
  const c = e.row.c;
  const row = e.row;
  const largestOf = d => geo.pieces[d].reduce((best, piece) => (!best || piece.km2 > best.km2 ? piece : best), null);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const take = points => { for (const [x, y] of points) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } };
  const home = geo.home[c] && project(geo.home[c]);
  const typical = Math.sqrt(Math.min(e.mean, row.fair));
  let minSide = e.zoom ? 10 * Math.sqrt(row.area) : 1.4 * typical;
  const speck = e.list === 'specks' ? row.specks.reduce((a, b) => (b.km2 > a.km2 ? b : a)) : null;
  if (speck) {
    take(geo.pieces[c][speck.piece].rings[0].map(project));
    minSide = Math.max(8 * Math.sqrt(speck.km2), 0.5 * typical);
  } else if (e.list === 'grounds') {
    take([home]);
    const nearest = geo.pieces[c].reduce((best, piece) => {
      const km = kmToPolys(geo.home[c], [piece.rings]);
      return !best || km < best.km ? { km, piece } : best;
    }, null);
    if (nearest) take(nearest.piece.rings[0].map(project));
    minSide = Math.max(4 * row.ground, 0.6 * typical);
  } else {
    const largest = largestOf(c);
    if (largest) take(largest.rings[0].map(project));
    if (home) take([home]);
    const other = e.list === 'wrapped' ? row.wrap?.by : e.list === 'colours' ? row.alike?.by : null;
    const piece = other != null ? largestOf(other) : null;
    if (piece) take(piece.rings[0].map(project));
  }
  // The window: that box, padded, at least minSide across, at the card's shape; drawn in half pixels.
  let [x0, y0, x1, y1] = box;
  let w = Math.max(x1 - x0, minSide) * 1.12, h = Math.max(y1 - y0, minSide) * 1.12;
  if (w / h > W / H) h = w * H / W; else w = h * W / H;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - w / 2; x1 = cx + w / 2; y0 = cy - h / 2; y1 = cy + h / 2;
  const U = 2, scale = U * W / w;
  const toCard = ([x, y]) => [(x - x0) * scale, (y1 - y) * scale];
  const clip = [-0.04 * U * W, -0.04 * U * H, 1.04 * U * W, 1.04 * U * H];
  const visible = ring => {
    let a = Infinity, b = Infinity, cc = -Infinity, d = -Infinity;
    for (const p of ring) { const [x, y] = project(p); a = Math.min(a, x); b = Math.min(b, y); cc = Math.max(cc, x); d = Math.max(d, y); }
    // In the window, and over about a pixel across.
    return cc >= x0 && a <= x1 && d >= y0 && b <= y1 && Math.max(cc - a, d - b) * scale >= U;
  };
  const ringPath = ring => (visible(ring) ? compactPath(simplify(clipRing(ring.map(p => toCard(project(p))), clip), 0.6 * U)) : '');
  const landPath = d => geo.pieces[d].map(piece => piece.rings.map(ringPath).join('')).join('');
  const parts = [];
  // Every club's land in its kick-off colour, white between clubs; the club itself outlined dark.
  geo.pieces.forEach((_, d) => {
    const path = landPath(d);
    if (path) parts.push('<path d="' + path + '" fill="' + esc(fills.get(doc.clubs[d].id) ?? doc.clubs[d].col ?? '#bbb') + '" fill-rule="evenodd" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>');
  });
  const hullPath = hull => (hull.length >= 3 ? compactPath(clipRing(hull.map(toCard), clip)) : '');
  if (e.list === 'wrapped' && row.wrap) {
    parts.push('<path d="' + landPath(row.wrap.by) + '" fill="none" stroke="#7a1f1f" stroke-width="2.2" stroke-linejoin="round"/>');
    parts.push('<path d="' + hullPath(hulls[row.wrap.by]) + '" fill="none" stroke="#7a1f1f" stroke-width="2" stroke-dasharray="6 4"/>');
  }
  if (e.list === 'colours' && row.alike) parts.push('<path d="' + landPath(row.alike.by) + '" fill="none" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>');
  parts.push('<path d="' + landPath(c) + '" fill="none" stroke="#111" stroke-width="3" stroke-linejoin="round"/>');
  if (e.list === 'hooked') parts.push('<path d="' + hullPath(hulls[c]) + '" fill="none" stroke="#111" stroke-width="2" stroke-dasharray="6 4"/>');
  if (speck) {
    const piece = geo.pieces[c][speck.piece];
    parts.push('<path d="' + piece.rings.map(ring => compactPath(clipRing(ring.map(p => toCard(project(p))), clip))).join('') + '" fill="none" stroke="#d0021b" stroke-width="3"/>');
    const [px, py] = toCard(project(piece.rings[0][0]));
    parts.push('<circle cx="' + Math.round(px) + '" cy="' + Math.round(py) + '" r="14" fill="none" stroke="#d0021b" stroke-width="2"/>');
  }
  if (home) {
    const [hx, hy] = toCard(home), red = e.list === 'grounds';
    parts.push('<circle cx="' + Math.round(hx) + '" cy="' + Math.round(hy) + '" r="' + (red ? 6 : 4.5) + '" fill="' + (red ? '#d0021b' : '#fff') + '" stroke="#111" stroke-width="2"/>');
  }
  // Scale: a bar of a round number of km.
  const kmBar = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(km => km * scale >= 24 * U) ?? 5000;
  parts.push('<path d="M12 ' + (U * H - 12) + 'h' + Math.round(kmBar * scale) + '" stroke="#111" stroke-width="3"/><text x="12" y="' + (U * H - 18) + '" font-size="17" fill="#111">' + kmBar + ' km</text>');
  return '<svg viewBox="0 0 ' + U * W + ' ' + U * H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(nameOfRow(e)) + '">' + parts.join('') + '</svg>';
}
const nameOfRow = e => e.row.name;

/** Douglas–Peucker on a closed ring of card points, to \`tolerance\`. */
function simplify(points, tolerance) {
  const n = points.length;
  if (n < 4) return points;
  const keep = new Uint8Array(n);
  // Split the ring at its first point and the point farthest from it.
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) {
    const d = (points[i][0] - points[0][0]) ** 2 + (points[i][1] - points[0][1]) ** 2;
    if (d > best) { best = d; far = i; }
  }
  keep[0] = keep[far] = 1;
  const stack = [[0, far], [far, n]];
  const t2 = tolerance * tolerance;
  while (stack.length) {
    const [a, b] = stack.pop();
    const pa = points[a], pb = points[b % n];
    const dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = dx * dx + dy * dy;
    let worst = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const p = points[i];
      const t = len ? Math.max(0, Math.min(1, ((p[0] - pa[0]) * dx + (p[1] - pa[1]) * dy) / len)) : 0;
      const d = (pa[0] + t * dx - p[0]) ** 2 + (pa[1] + t * dy - p[1]) ** 2;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > t2) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** A ring as a short SVG path: whole units, relative moves, nothing for a ring under three points. */
function compactPath(points) {
  const pts = [];
  for (const [x, y] of points) {
    const p = [Math.round(x), Math.round(y)];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
  }
  if (pts.length < 3) return '';
  let out = 'M' + pts[0][0] + ' ' + pts[0][1] + 'l';
  for (let i = 1; i < pts.length; i++) {
    for (const v of [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]) out += (out.endsWith('l') || v < 0 ? '' : ' ') + v;
  }
  return out + 'z';
}

/** Sutherland–Hodgman: a ring clipped to the box [x0, y0, x1, y1]. */
function clipRing(points, [x0, y0, x1, y1]) {
  let out = points;
  const edges = [[p => p[0] >= x0, (a, b) => cut(a, b, 0, x0)], [p => p[0] <= x1, (a, b) => cut(a, b, 0, x1)],
    [p => p[1] >= y0, (a, b) => cut(a, b, 1, y0)], [p => p[1] <= y1, (a, b) => cut(a, b, 1, y1)]];
  for (const [inside, at] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i], b = input[(i + 1) % input.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(at(a, b));
    }
    if (!out.length) break;
  }
  return out;
}
function cut(a, b, axis, value) {
  const t = (value - a[axis]) / (b[axis] - a[axis]);
  return axis === 0 ? [value, a[1] + t * (b[1] - a[1])] : [a[0] + t * (b[0] - a[0]), value];
}

if (!isMainThread) {
  parentPort.on('message', id => {
    try {
      const doc = mapDoc(id, read);
      const { map, clubs } = scoreMap(doc);
      parentPort.postMessage({ id, map, clubs, cuts: cutCounts(doc) });
    } catch (error) {
      parentPort.postMessage({ id, error: error.stack || String(error) });
    }
  });
} else {
  await main();
}

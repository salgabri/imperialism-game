// Mark packs (README "Mark packs"): flags by region and crests by club map, a few files per map instead of a request
// per flag or crest. The packs hold what the page asks for, a build writes them as the page reads them, and the page
// shows each mark from its pack, its placeholder while the pack loads, and its own file where no pack holds it.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { act } from 'react';
import { CREST_DRAWING, crestFile } from '../src/data/crests.js';
import { EUROPE_MAPS } from '../src/data/europeMaps.js';
import { FLAG_CODES } from '../src/data/flags.js';
import { FLAG_SYMBOLS } from '../src/data/flagSymbols.js';
import {
  CREST_PACK_FORMAT, FLAG_PACK_FORMAT, MARK_PACK_MAGIC, crestPackMaps, crestPackPath, flagPackFiles, flagPackOf, flagPackPath,
  todaysCountryMaps,
} from '../src/data/markPacks.js';
import { DOMESTIC } from '../src/data/domestic.js';
import { SPLIT_MIN_CLUBS, mapFileId, splitMapId } from '../src/engine/clubSplit.js';
import { mapYears, writeMarkPacks } from './lib/mark-packs.mjs';
import { ROOT, bundleComponents, withDom } from './lib/app-harness.mjs';

const PUBLIC = path.join(ROOT, 'public');
const OUT = mkdtempSync(path.join(os.tmpdir(), 'mark-packs-'));
after(() => rmSync(OUT, { recursive: true, force: true }));

// Today's England, the map of its top 20 alone and Europe, an earlier season's England, and the NBA's map (today's
// season and four earlier ones).
const MAPS = ['826', '826c20', 'eu124b2027', '826y2011', 'nba'];
const written = await writeMarkPacks({ root: ROOT, outDir: OUT, only: MAPS });

// The page's side, with its own module instances: the chips, the packs and the offline helper share them. Built before
// any test is declared: the runner may start the tests declared so far while this file still awaits, and end the file
// (the hook above removing OUT) before the rest are declared.
const page = await bundleComponents({
  Flag: 'src/components/Flag.jsx',
  TeamMark: 'src/components/TeamMark.jsx',
  enableMarkPacks: ['src/engine/markPacks.js', 'enableMarkPacks'],
  resetMarkPacks: ['src/engine/markPacks.js', 'resetMarkPacks'],
  setCrestBoard: ['src/engine/markPacks.js', 'setCrestBoard'],
  markHref: ['src/engine/markPacks.js', 'markHref'],
  markPackOf: ['src/engine/markPacks.js', 'markPackOf'],
  wantMarkPack: ['src/engine/markPacks.js', 'wantMarkPack'],
  keepCampaignMarks: ['src/serviceWorker.js', 'keepCampaignMarks'],
  flagUrl: ['src/data/flags.js', 'flagUrl'],
  crestUrl: ['src/data/crests.js', 'crestUrl'],
  rememberTwins: ['src/data/crests.js', 'rememberTwins'],
});

/** A crest pack's header and files, as the page reads it. */
function readCrestPack(file) {
  const bytes = readFileSync(file);
  assert.equal(bytes.subarray(0, 4).toString('latin1'), MARK_PACK_MAGIC);
  const length = bytes.readUInt32LE(4);
  const header = JSON.parse(bytes.subarray(8, 8 + length).toString('utf8'));
  const start = 8 + length;
  return { header, files: new Map(header.files.map(([name, type, offset, size]) => [name, { type, bytes: bytes.subarray(start + offset, start + offset + size) }])) };
}

/** The season years each map is played in (scripts/lib/mark-packs.mjs mapYears, from the project's own modules). */
const yearsOf = async () => {
  const seasonModules = readdirSync(path.join(ROOT, 'src', 'data')).filter(name => /Seasons\.js$/.test(name));
  const sets = [];
  for (const name of seasonModules) {
    for (const value of Object.values(await import(`../src/data/${name}`))) {
      if (Array.isArray(value)) sets.push(...value.filter(set => typeof set?.id === 'string' && Number.isInteger(set.year)));
    }
  }
  const [{ CLUB_MAPS }, { DOMESTIC_SEASON_ROWS }] = await Promise.all([
    import('../src/data/clubMaps.js'), import('../src/data/domesticSeasons.js')]);
  return mapYears({ sets, mapEntries: [...EUROPE_MAPS, ...CLUB_MAPS], today: todaysCountryMaps(), seasonRows: DOMESTIC_SEASON_ROWS });
};

test('every flag is in one pack: today\'s by region, another day\'s apart, each emblem with its flag', () => {
  const codes = [...new Set(Object.values(FLAG_CODES))];
  assert.deepEqual(codes.filter(code => !flagPackOf(`flags/${code}.svg`)), [], 'every flag the game flies');
  assert.equal(flagPackOf('flags/fr.svg'), 'europe');
  assert.equal(flagPackOf('flags/gb.svg'), 'europe', 'Great Britain flies today');
  assert.equal(flagPackOf('flags/br.svg'), 'south-america');
  assert.equal(flagPackOf('flags/us.svg'), 'north-america');
  assert.equal(flagPackOf('flags/ng.svg'), 'africa');
  assert.equal(flagPackOf('flags/nz.svg'), 'asia', 'Asia\'s theatre holds Oceania');
  assert.equal(flagPackOf('flags/es-1977.svg'), 'europe-old', 'a flag of another day');
  assert.equal(flagPackOf('flags/su.svg'), 'europe-old', 'a federation of the day');
  assert.equal(flagPackOf('flags/dd.svg'), 'europe-old', 'a nation of the past');
  for (const [code, profile] of Object.entries(FLAG_SYMBOLS)) {
    assert.equal(flagPackOf(profile.fieldFile), flagPackOf(`flags/${code}.svg`), profile.fieldFile);
    assert.equal(flagPackOf(profile.symbolFile), flagPackOf(`flags/${code}.svg`), profile.symbolFile);
  }
  const packs = flagPackFiles();
  assert.deepEqual([...packs.keys()].sort(), ['africa', 'africa-old', 'asia', 'asia-old', 'europe', 'europe-old', 'north-america',
    'north-america-old', 'south-america', 'south-america-old']);
  const all = [...packs.values()].flat();
  assert.equal(new Set(all).size, all.length, 'no file in two packs');
  const onDisk = readdirSync(path.join(PUBLIC, 'flags')).filter(file => file.endsWith('.svg')).map(file => `flags/${file}`);
  assert.deepEqual(onDisk.filter(file => !flagPackOf(file)), [], 'every vendored flag');
});

test('every shipped club map has a crest pack but those kept only for old saves', () => {
  const files = readdirSync(path.join(PUBLIC, 'domestic')).filter(file => file.endsWith('.json')).map(file => file.slice(0, -5));
  const replaced = new Set(EUROPE_MAPS.filter(entry => entry.replacedBy).map(entry => entry.id));
  const packed = crestPackMaps();
  assert.deepEqual(files.filter(id => !packed.has(id) && !replaced.has(id)), []);
  assert.deepEqual([...packed].filter(id => !files.includes(id)), [], 'a pack for a map that ships');
  assert.ok(!packed.has('eu124'), 'a replaced map has none');
  // Every count of a country's clubs a game can pick plays on a file with a pack (App's crest board: mapFileId).
  const near = cut => (cut ? [cut - 1, cut, cut + 1] : []);
  const counts = entry => [SPLIT_MIN_CLUBS, ...near(entry.builtCut), entry.clubs - 1]
    .filter(clubs => clubs >= SPLIT_MIN_CLUBS && clubs < entry.clubs);
  const unpacked = DOMESTIC.flatMap(entry => counts(entry).map(clubs => splitMapId(entry.id, clubs)))
    .filter(id => !packed.has(mapFileId(id)));
  assert.deepEqual(unpacked, []);
  assert.equal(mapFileId('826c16'), '826c20', "England's 16 play on the map of its top 20");
  assert.equal(mapFileId('826c40'), '826', 'and its 40 on its full map');
});

test('a build writes the flag packs as JSON of the files public/ holds', () => {
  assert.equal(written.flags, 10);
  for (const [name, files] of flagPackFiles()) {
    const pack = JSON.parse(readFileSync(path.join(OUT, flagPackPath(name)), 'utf8'));
    assert.equal(pack.format, FLAG_PACK_FORMAT);
    assert.deepEqual(Object.keys(pack.files), files, name);
    for (const file of files) assert.equal(pack.files[file], readFileSync(path.join(PUBLIC, file), 'utf8'), file);
  }
});

test('a crest pack holds the crest each club of its map wears in every season played on it, byte for byte', async () => {
  assert.equal(written.crests, MAPS.length);
  assert.deepEqual(written.missing, []);
  const years = await yearsOf();
  assert.deepEqual([...years.get('826y2011')], [2011]);
  assert.ok(years.get('nba').has(null) && years.get('nba').has(2026), 'today\'s NBA map plays today\'s season and NBA 2K26\'s');
  for (const id of MAPS) {
    const map = JSON.parse(readFileSync(path.join(PUBLIC, 'domestic', `${id}.json`), 'utf8'));
    const { header, files } = readCrestPack(path.join(OUT, crestPackPath(id)));
    assert.equal(header.format, CREST_PACK_FORMAT);
    for (const [name, { type, bytes }] of files) {
      assert.equal(type, 'image/webp', name);
      assert.ok(bytes.equals(readFileSync(path.join(PUBLIC, name))), `${id}: ${name}`);
    }
    // What the page asks for: each club's crest of the season, its twins remembered as its map decodes (engine/domestic.js).
    for (const year of years.get(id)) {
      page.rememberTwins(map.clubs, map.year ?? year);
      for (const club of map.clubs) {
        const url = page.crestUrl(club.id, year);
        if (url) assert.ok(files.has(url.replace(/^.*?club-logos\//, 'club-logos/').replace(/\?v=\d+$/, '')), `${id} ${year}: ${club.id}`);
      }
    }
    assert.ok(files.size > 0 && files.size <= map.clubs.length * years.get(id).size, `${id}: ${files.size} crests`);
  }
  // An earlier season's club without a crest of its own wears its twin's: the pack has it through the map's own twins.
  const season = JSON.parse(readFileSync(path.join(PUBLIC, 'domestic', '826y2011.json'), 'utf8'));
  const alone = () => null;
  const twinned = season.clubs.filter(club => club.twin && !crestFile(club.id, 2011, alone) && crestFile(club.twin, 2011, alone));
  assert.ok(twinned.length > 0, 'England\'s 2010/11 has clubs wearing their twins\' crests');
  const { files } = readCrestPack(path.join(OUT, crestPackPath('826y2011')));
  for (const club of twinned) assert.ok(files.has(`club-logos/${crestFile(club.twin, 2011, alone)}.webp`), club.id);
});

/**
 * A fetch that serves the build's packs from OUT (and nothing else), counting what it was asked for. A `held` server
 * answers nothing until `release()`.
 */
function packServer({ held = false } = {}) {
  const asked = [];
  let release = () => {};
  const gate = held ? new Promise(resolve => { release = resolve; }) : null;
  const fetch = async url => {
    asked.push(url);
    await gate;
    const file = path.join(OUT, url.replace(/^\//, '').replace(/\?.*$/, ''));
    let bytes;
    try { bytes = readFileSync(file); } catch { return new Response('missing', { status: 404 }); }
    return new Response(bytes, { status: 200 });
  };
  return { fetch, asked, release: () => release() };
}

test('a mark shows from its pack once that has loaded, its placeholder until then, its own file where no pack holds it', async () => {
  const { enableMarkPacks, resetMarkPacks, setCrestBoard, markHref, markPackOf, wantMarkPack, flagUrl, crestUrl: pageCrest } = page;
  const france = flagUrl('250');
  assert.equal(markHref(france), france, 'packs off: the file itself');
  const server = packServer();
  assert.equal(enableMarkPacks({ baseUrl: '/', fetch: server.fetch }), true);
  try {
    assert.equal(markHref(france), null, 'waiting for Europe\'s pack');
    assert.equal(markPackOf(france), `/${flagPackPath('europe')}`);
    await Promise.all([wantMarkPack(markPackOf(france)), wantMarkPack(markPackOf(france))]);
    assert.deepEqual(server.asked, [`/${flagPackPath('europe')}`], 'one request for the pack, however many marks want it');
    assert.match(markHref(france), /^blob:/);
    assert.match(markHref(`/${FLAG_SYMBOLS.pt.symbolFile}`), /^blob:/, 'an emblem comes with its flag');

    const liverpool = pageCrest('f-liverpool', null);
    assert.equal(markHref(liverpool), liverpool, 'no club map on screen: the crest\'s own file');
    setCrestBoard('eu124b2027');
    assert.equal(markHref(liverpool), null);
    await wantMarkPack(markPackOf(liverpool));
    assert.ok(server.asked.includes(`/${crestPackPath('eu124b2027')}?v=${CREST_DRAWING}`), 'the pack asks for today\'s drawing');
    assert.match(markHref(liverpool), /^blob:/);
    const otherDrawing = liverpool.replace(`?v=${CREST_DRAWING}`, '?v=1');
    assert.equal(markHref(otherDrawing), otherDrawing, 'another drawing than the pack\'s: its own file');
    // Yeovil Town plays on England's map, not Europe's: the pack on screen lacks its crest.
    const yeovil = pageCrest('d826-743', null);
    if (yeovil) assert.equal(markHref(yeovil), yeovil, 'a crest the map\'s pack lacks loads from its own file');

    setCrestBoard('eu124');
    const madrid = pageCrest('f-real-madrid', null);
    resetMarkPacks();
    enableMarkPacks({ baseUrl: '/', fetch: server.fetch });
    setCrestBoard('eu124');
    assert.equal(markHref(madrid), madrid, 'a map kept for old saves has no pack to wait for');

    resetMarkPacks();
    enableMarkPacks({ baseUrl: '/', fetch: async () => new Response('', { status: 503 }) });
    await wantMarkPack(markPackOf(france));
    assert.equal(markHref(france), france, 'a pack that failed: the file itself');
  } finally {
    resetMarkPacks();
  }
});

test('a chip shows no picture while its pack loads, then its pack\'s copy', () => withDom(async ({ mount }) => {
  const { Flag, TeamMark, enableMarkPacks, resetMarkPacks, setCrestBoard, markHref, wantMarkPack, crestUrl: pageCrest } = page;
  const server = packServer({ held: true });
  enableMarkPacks({ baseUrl: '/', fetch: server.fetch });
  try {
    const view = await mount(Flag, { nationId: '250', width: 24 });
    const chip = () => view.host.querySelector('img.flag-chip');
    assert.equal(chip().getAttribute('loading'), 'lazy');
    // jsdom has no IntersectionObserver: a lazy chip asks for its pack at once, as a browser without one would.
    assert.equal(chip().hasAttribute('src'), false, 'no picture while the pack loads');
    assert.deepEqual(server.asked, [`/${flagPackPath('europe')}`]);
    await act(async () => {
      server.release();
      await wantMarkPack(`/${flagPackPath('europe')}`);
    });
    assert.match(chip().getAttribute('src') || '', /^blob:/);

    const crests = packServer({ held: true });
    enableMarkPacks({ baseUrl: '/', fetch: crests.fetch });
    setCrestBoard('826');
    const crest = pageCrest('d826-602', null);
    assert.ok(crest, 'Arsenal has a crest');
    const mark = await mount(TeamMark, { teamId: 'd826-602', code: 'ARS', isClub: true, width: 24 });
    const logo = () => mark.host.querySelector('.fi-team-monogram--logo img');
    assert.ok(logo(), 'the crest\'s box keeps its place');
    assert.equal(logo().hasAttribute('src'), false);
    assert.deepEqual(crests.asked, [`/${crestPackPath('826')}?v=${CREST_DRAWING}`]);
    await act(async () => {
      crests.release();
      await wantMarkPack(crests.asked[0]);
    });
    assert.equal(logo().getAttribute('src'), markHref(crest));
    assert.match(logo().getAttribute('src') || '', /^blob:/);
  } finally {
    resetMarkPacks();
  }
}));

test('the installed app keeps a campaign\'s marks offline through their packs, file by file only what no pack holds', async () => {
  const { enableMarkPacks, resetMarkPacks, setCrestBoard, keepCampaignMarks, flagUrl, crestUrl: pageCrest } = page;
  const server = packServer();
  enableMarkPacks({ baseUrl: '/', fetch: server.fetch });
  try {
    setCrestBoard('826');
    const crests = ['d826-602', 'd826-679'].map(id => pageCrest(id, null));
    const urls = [flagUrl('250'), flagUrl('076'), ...crests, '/club-logos/not-in-any-pack.webp?v=1'];
    const fetched = [];
    const env = {
      navigator: { standalone: true, onLine: true, serviceWorker: { controller: {} } },
      caches: { match: async () => undefined },
      fetch: async url => { fetched.push(url); return new Response(''); },
    };
    await keepCampaignMarks(urls, env);
    assert.deepEqual(server.asked.sort(), [`/${crestPackPath('826')}?v=${CREST_DRAWING}`, `/${flagPackPath('europe')}`,
      `/${flagPackPath('south-america')}`].sort());
    assert.deepEqual(fetched, ['/club-logos/not-in-any-pack.webp?v=1'], 'only the file no pack holds');
  } finally {
    resetMarkPacks();
  }
});

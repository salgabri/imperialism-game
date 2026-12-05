// Writes the flag and crest packs a build serves (README "Mark packs", src/data/markPacks.js) into <outDir>/marks/:
// flags by region, crests by club map. Run by `vite build` (vite.config.js markPacks); the files in public/ stay as they
// are, for whatever no pack holds. Nothing here is committed: a build writes the packs from the files it ships.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = Object.freeze({ '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' });
// Crest packs written at once.
const WRITES = 8;

/** The project's own modules, as the page has them (the build runs from the project's root). */
async function projectModules(root) {
  const load = file => import(pathToFileURL(path.join(root, file)).href);
  const [marks, crests, europe, clubs, seasonRows] = await Promise.all([
    load('src/data/markPacks.js'), load('src/data/crests.js'), load('src/data/europeMaps.js'), load('src/data/clubMaps.js'),
    load('src/data/domesticSeasons.js'),
  ]);
  // Every sport's built-in earlier seasons (src/data/*Seasons.js: `{ id, year, map? }`), wherever a new sport adds its own.
  const sets = [];
  for (const file of (await readdir(path.join(root, 'src', 'data'))).filter(name => /Seasons\.js$/.test(name)).sort()) {
    for (const value of Object.values(await load(`src/data/${file}`))) {
      if (Array.isArray(value)) sets.push(...value.filter(set => typeof set?.id === 'string' && Number.isInteger(set.year)));
    }
  }
  return { marks, crests, sets, mapEntries: [...europe.EUROPE_MAPS, ...clubs.CLUB_MAPS], today: marks.todaysCountryMaps(),
    seasonRows: seasonRows.DOMESTIC_SEASON_ROWS };
}

/**
 * Each club map → the season years played on it (null: today's built-in season), as the page passes them to crestUrl
 * (a campaign's `dataYear`): today's country maps (`today`, markPacks.js todaysCountryMaps) play today's season, and
 * every built-in season its own map (a set's `map`, a map's `seasons`, an earlier season's country maps).
 */
export function mapYears({ sets, mapEntries, today, seasonRows }) {
  const years = new Map();
  const add = (map, year) => {
    if (!years.has(map)) years.set(map, new Set());
    years.get(map).add(year ?? null);
  };
  const yearOf = new Map(sets.map(set => [set.id, set.year]));
  for (const [season, year] of seasonRows) yearOf.set(season, year);
  for (const set of sets) if (set.map) add(set.map, set.year);
  for (const entry of mapEntries) {
    if (!entry.seasons) add(entry.id, null);
    else for (const season of entry.seasons) add(entry.id, yearOf.get(season) ?? null);
  }
  for (const id of today) add(id, null);
  for (const [, year, maps] of seasonRows) for (const [country] of maps) add(`${country}y${year}`, year);
  return years;
}

/**
 * The crest files club map `map` (its decoded JSON) shows in `years`: each club's crest of each season, found as the
 * page finds it (crests.js crestFile) with this map's twins alone, so another map's twins never lend it a crest.
 */
export function mapCrestFiles(map, years, crestFile) {
  const twins = new Map((map.clubs || []).filter(club => club.twin).map(club => [club.id, club.twin]));
  const twin = id => twins.get(id) ?? null;
  const files = new Set();
  for (const year of years) {
    for (const club of map.clubs || []) {
      const file = crestFile(club.id, year, twin);
      if (file) files.add(`club-logos/${file}.webp`);
    }
  }
  return [...files].sort();
}

/** A flag pack's JSON: every file's text by its path in public/ (src/data/markPacks.js FLAG_PACK_FORMAT). */
export async function flagPack(publicDir, files, format) {
  const texts = {};
  for (const file of files) texts[file] = await readFile(path.join(publicDir, file), 'utf8');
  return JSON.stringify({ format, files: texts });
}

/** A crest pack's bytes (src/data/markPacks.js CREST_PACK_FORMAT) from `[path, bytes]` pairs, in their order. */
export function crestPack(entries, { format, magic }) {
  const files = [];
  let offset = 0;
  for (const [file, bytes] of entries) {
    files.push([file, TYPES[path.extname(file)] || 'application/octet-stream', offset, bytes.length]);
    offset += bytes.length;
  }
  const header = Buffer.from(JSON.stringify({ format, files }), 'utf8');
  const head = Buffer.alloc(8);
  head.write(magic, 0, 'latin1');
  head.writeUInt32LE(header.length, 4);
  return Buffer.concat([head, header, ...entries.map(([, bytes]) => bytes)]);
}

/**
 * Writes every pack into `<outDir>/marks/` (emptied first) from the files in `publicDir`. `only` limits the crest packs
 * to those maps (the tests). → { flags, crests, bytes, missing }: packs written, their total size, and the crest files
 * a pack wanted that public/ lacks (it leaves them out; the page then asks for each file itself).
 */
export async function writeMarkPacks({ root, publicDir = path.join(root, 'public'), outDir, only = null }) {
  const modules = await projectModules(root);
  const { marks, crests } = modules;
  const dir = path.join(outDir, marks.MARKS_DIR);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  let bytes = 0;
  const missing = new Set();

  const flagPacks = marks.flagPackFiles();
  for (const [name, files] of flagPacks) {
    const json = await flagPack(publicDir, files, marks.FLAG_PACK_FORMAT);
    bytes += Buffer.byteLength(json);
    await writeFile(path.join(outDir, marks.flagPackPath(name)), json);
  }

  const years = mapYears(modules);
  const cache = new Map(); // crest file → its bytes, or null where public/ has none
  const crestBytes = async file => {
    if (!cache.has(file)) cache.set(file, await readFile(path.join(publicDir, file)).catch(() => null));
    return cache.get(file);
  };
  const ids = [...marks.crestPackMaps()].filter(id => !only || only.includes(id)).sort();
  let crestPacks = 0;
  const queue = [...ids];
  const writeNext = async () => {
    for (let id = queue.shift(); id != null; id = queue.shift()) {
      const map = JSON.parse(await readFile(path.join(publicDir, 'domestic', `${id}.json`), 'utf8'));
      // A season's country map names its own year too.
      const played = new Set(years.get(id));
      if (map.year != null) played.add(map.year);
      if (!played.size) played.add(null);
      const files = mapCrestFiles(map, played, crests.crestFile);
      const entries = [];
      for (const file of files) {
        const data = await crestBytes(file);
        if (data) entries.push([file, data]);
        else missing.add(file);
      }
      const pack = crestPack(entries, { format: marks.CREST_PACK_FORMAT, magic: marks.MARK_PACK_MAGIC });
      bytes += pack.length;
      crestPacks++;
      await writeFile(path.join(outDir, marks.crestPackPath(id)), pack);
    }
  };
  await Promise.all(Array.from({ length: WRITES }, writeNext));
  return { flags: flagPacks.size, crests: crestPacks, bytes, missing: [...missing].sort() };
}

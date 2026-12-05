// Flags and crests from their packs (README "Mark packs", src/data/markPacks.js): a few files per map instead of one
// request per flag or crest. A pack is fetched once, the first time one of its marks is wanted, and every file in it
// becomes an object URL the chips and the map's banners show. Until it has loaded, the marks waiting for it show their
// placeholder (a chip's flag-bg, a banner's colour); a mark no pack holds, or one its pack failed to bring, shows from
// its own file as before. Crests come from the pack of the club map on screen (setCrestBoard), flags from their region's.
// Off until main.jsx turns it on: the dev server has no packs, and the tests read the files themselves.
// Browser-side state, outside React; components read it through useMark (src/components/useMark.js).
import { CREST_DRAWING } from '../data/crests.js';
import {
  CREST_PACK_FORMAT, FLAG_PACK_FORMAT, MARK_PACK_MAGIC, crestPackPath, flagPackOf, flagPackPath, hasCrestPack,
} from '../data/markPacks.js';

let config = null; // { base, fetch } once on
let board = null; // the crest pack of the club map on screen (its URL), or null
const packs = new Map(); // pack URL → { state: 'loading' | 'ready' | 'failed', promise }
const loaded = new Map(); // a mark file's path ('flags/fr.svg') → its object URL, from every pack that has loaded
const listeners = new Set();

const notify = () => { for (const listener of [...listeners]) listener(); };

/**
 * Turn packs on: `baseUrl` is the build's base (import.meta.env.BASE_URL), which every mark's address starts with.
 * → whether they are on: a browser without object URLs keeps loading each mark from its own file.
 */
export function enableMarkPacks({ baseUrl = '/', fetch: fetchImpl = globalThis.fetch?.bind(globalThis) } = {}) {
  if (typeof fetchImpl !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function') return false;
  config = { base: baseUrl, fetch: fetchImpl };
  notify();
  return true;
}

/** Turn packs off and forget every pack (tests). The object URLs made so far are let go. */
export function resetMarkPacks() {
  for (const href of loaded.values()) URL.revokeObjectURL?.(href);
  config = null;
  board = null;
  packs.clear();
  loaded.clear();
  notify();
}

/** Subscribe to packs loading (useSyncExternalStore). → unsubscribe. */
export function subscribeMarks(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The club map on screen (a map file's id: clubSplit.js mapFileId), whose crest pack the crests shown come from, or
 * null for none (a nation board). Changing it asks for nothing: the pack is fetched once a crest wants it.
 */
export function setCrestBoard(mapId) {
  const next = config && mapId && hasCrestPack(mapId) ? `${config.base}${crestPackPath(mapId)}?v=${CREST_DRAWING}` : null;
  if (next === board) return;
  board = next;
  notify();
}

/**
 * A mark address's file in public/ ('flags/fr.svg', 'club-logos/d826-602.webp'), or null for one no pack can hold: a
 * crest asking for another drawing than the packs' (crests.js CREST_DRAWING), or an address from elsewhere.
 */
function fileOf(url) {
  if (typeof url !== 'string' || !url.startsWith(config.base)) return null;
  const rest = url.slice(config.base.length);
  const query = rest.indexOf('?');
  const file = query < 0 ? rest : rest.slice(0, query);
  if (file.startsWith('club-logos/')) return rest.slice(file.length) === `?v=${CREST_DRAWING}` ? file : null;
  return query < 0 ? file : null;
}

/** The pack that would hold `file`: the board's for a crest, its region's for a flag; null for none. */
function packFor(file) {
  if (file.startsWith('club-logos/')) return board;
  const name = flagPackOf(file);
  return name ? `${config.base}${flagPackPath(name)}` : null;
}

/**
 * The address mark `url` (flags.js flagUrl, crests.js crestUrl, a flag's emblem) shows from now: its pack's object URL
 * once that has loaded; null while the pack it waits for loads or is still to be asked for (markPackOf); else `url`
 * itself (packs off, no pack for it, or its pack has loaded or failed without it). Null in, null out.
 */
export function markHref(url) {
  if (!url || !config) return url ?? null;
  const file = fileOf(url);
  if (!file) return url;
  const own = loaded.get(file);
  if (own) return own;
  const pack = packFor(file);
  const state = pack ? packs.get(pack)?.state : 'none';
  return state === 'loading' || state === undefined ? null : url;
}

/** The pack mark `url` waits for (its URL), to ask for with wantMarkPack, or null when it waits for none. */
export function markPackOf(url) {
  if (markHref(url) !== null || !url) return null;
  return packFor(fileOf(url));
}

/** Every pack `urls` wait for, each once (keepCampaignMarks). */
export const markPacksOf = urls => [...new Set(urls.map(markPackOf).filter(Boolean))];

/**
 * Fetch pack `pack` (a URL from markPackOf), once: later calls share the first. → a promise that settles when it has
 * loaded or failed (it never rejects). A failed pack is not asked for again: its marks load from their own files.
 */
export function wantMarkPack(pack) {
  if (!config || !pack) return Promise.resolve();
  if (packs.has(pack)) return packs.get(pack).promise;
  const entry = { state: 'loading' };
  packs.set(pack, entry);
  entry.promise = readPack(pack, config.fetch).then(files => {
    for (const [file, href] of files) {
      if (!loaded.has(file)) loaded.set(file, href);
      else URL.revokeObjectURL?.(href);
    }
    entry.state = 'ready';
  }, () => {
    entry.state = 'failed';
  }).then(notify);
  return entry.promise;
}

/** A pack's files as object URLs: path → URL. Rejects for a pack that cannot be read. */
async function readPack(url, fetchImpl) {
  const response = await fetchImpl(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  if (/\.json(?:\?|$)/.test(url)) {
    const pack = await response.json();
    if (pack?.format !== FLAG_PACK_FORMAT || !pack.files) throw new Error(`${url}: not a flag pack`);
    return Object.entries(pack.files).map(([file, svg]) => [file, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))]);
  }
  // Sliced, not copied: every crest's Blob is a view of the pack's.
  const blob = await response.blob();
  const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  if (head.length < 8 || String.fromCharCode(...head.subarray(0, 4)) !== MARK_PACK_MAGIC) throw new Error(`${url}: not a crest pack`);
  const length = new DataView(head.buffer, head.byteOffset, 8).getUint32(4, true);
  const header = JSON.parse(await blob.slice(8, 8 + length).text());
  if (header?.format !== CREST_PACK_FORMAT || !Array.isArray(header.files)) throw new Error(`${url}: not a crest pack`);
  const start = 8 + length;
  return header.files.map(([file, type, offset, size]) => [file, URL.createObjectURL(blob.slice(start + offset, start + offset + size, type))]);
}

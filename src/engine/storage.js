import { SAVE_KEY, SAVE_VERSION } from '../config.js';
import { DOMESTIC_PREFIX, domesticScopeId, isDomesticScope } from './domestic.js';
import { expandSetPlayer, isDataYear, isEraMap, isFootballSetId, isSeasonCountryMap, isSeasonMap, isSeasonTheatreMap, seasonLabelOf, setHasClubs, setHasNations, setIsMapped,
  setKindOf, setSportOf } from './footballSets.js';
import { expandFmTuple, FM_ROLES } from '../data/fmPlayers.js';
import { CM_ROLES, CM_SOURCE, cmTupleOf } from '../data/cmPlayers.js';
import { EA_ROLES, EA_SOURCE, eaRosterOf, eaTupleOf } from '../data/eaPlayers.js';
import { SWOS_ROLES, SWOS_SOURCE, swosTupleOf } from '../data/swosPlayers.js';
import { getSport, SPORT_LIST } from '../sports/index.js';
import { sportDataLoaded } from '../sports/sportData.js';
import { HOME_NATIONS, rosterPlayer } from '../data/teams.js';
import { keepSaves } from './persistence.js';

export const CAMPAIGN_INDEX_KEY = `${SAVE_KEY}:campaigns`;
export const CAMPAIGN_BACKUP_KEY = `${SAVE_KEY}:backup`;
export const CAMPAIGN_DAMAGED_KEY = `${SAVE_KEY}:damaged`;
export const campaignStorageKey = id => `${SAVE_KEY}:slot:${id}`;
const backupKey = id => `${campaignStorageKey(id)}:backup`;
const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const uint = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const nonnegative = value => Number.isInteger(value) && value >= 0 && value <= 1_000_000;
const cleanName = name => String(name || 'Untitled campaign').trim().slice(0, 80) || 'Untitled campaign';

export function createCampaignId() {
  return globalThis.crypto?.randomUUID?.() || `campaign-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** The state keys a checkpoint stores (plus `phase`, as playing or victory). */
export const CHECKPOINT_KEYS = Object.freeze(['settings', 'round', 'matches', 'own', 'aliveIds', 'fallen', 'stats', 'teams',
  'queue', 'batchTotal', 'log', 'match', 'spin', 'seed', 'rngState', 'history', 'series',
  'followedId', 'pauseFollow', 'choice', 'metrics', 'startedAt', 'completedAt', 'conquestIds',
  'campaignId', 'revision', 'campaignName', 'managedTeamId', 'managementEnded', 'managerElimination',
  'tacticalChoice', 'tactics', 'rules', 'historyFilter', 'selectedHistoryId', 'decisionLedger', 'initialSettings',
  'turnQueue', 'turnIndex', 'pendingTarget', 'claims', 'resultEntry']);

export function campaignSnapshot(state) {
  return { v: SAVE_VERSION, savedAt: Date.now(), ...Object.fromEntries(CHECKPOINT_KEYS.map(key => [key, state[key]])),
    phase: state.phase === 'victory' ? 'victory' : 'playing' };
}

// A country campaign carries ~1,600 Football Manager players, and each full
// record is ~470 characters, mostly text every player shares (edition, URL,
// conversion) or repeats (id, positions). Its checkpoints store each player as
// [fmId, name, ability, positions, nationality, club index, extras?] under one
// `playerPack` header, and parseCampaign rebuilds the identical records. A
// player whose record would not rebuild exactly stays in full. World campaigns
// on the built-in data are written exactly as before.
const fmPlayer = (player, source) => record(player) && typeof player.name === 'string' && record(player.sourceInfo)
  && player.sourceInfo.source === 'football-manager' && /^fm:\d{1,15}$/.test(player.sourceInfo.id)
  && Array.isArray(player.sourceInfo.naturalPositions) && typeof player.sourceInfo.club === 'string'
  && (!source || ['edition', 'version', 'snapshotDate'].every(key => player.sourceInfo[key] === source[key]));

function unpackPlayer(packed, pack) {
  const [fmId, name, ability, positions, nationality, club, extras] = packed;
  const [, pos, rating, sourceInfo] = expandFmTuple([fmId, name, ability, positions, nationality || undefined], pack.source, pack.clubs[club]);
  return { name, pos, rating, gen: false, sourceInfo, id: sourceInfo.id, positions: [...sourceInfo.positions], ...extras };
}

/** Every place a checkpoint keeps whole player records, rewritten through `fn`. */
function mapPlayers(data, fn) {
  const swap = (object, keys) => {
    const copy = { ...object };
    for (const key of keys) if (copy[key] != null) copy[key] = fn(copy[key]);
    return copy;
  };
  const out = { ...data };
  if (record(data.teams)) out.teams = Object.fromEntries(Object.entries(data.teams).map(([id, team]) =>
    [id, record(team) && Array.isArray(team.squad) ? { ...team, squad: team.squad.map(fn) } : team]));
  if (Array.isArray(data.history)) out.history = data.history.map(entry => record(entry) && record(entry.result)
    ? { ...entry, result: swap(entry.result, ['player', 'replacedPlayer']) } : entry);
  if (record(data.match)) out.match = swap(data.match, ['playerTaken', 'replacedPlayer']);
  return out;
}

// Whether a player rebuilds exactly from its tuple depends on the record and the pack's source edition, not on its
// club's index in one checkpoint. Player records are replaced, never changed in place, so each is checked once.
// `unpack` is the pack's own rebuild: FM's for country campaigns, the CM one for data set campaigns.
const exactPacks = new WeakMap();

function packsExactly(player, tuple, pack, unpack = unpackPlayer) {
  const source = [pack.kind || 'fm', ...Object.values(pack.source)].join('\u0000');
  const known = exactPacks.get(player);
  if (known?.source === source) return known.exact;
  let exact;
  try { exact = JSON.stringify(unpack(tuple, pack)) === JSON.stringify(player); } catch { exact = false; }
  exactPacks.set(player, { source, exact });
  return exact;
}

function packCampaign(data) {
  // A basketball season's players are plain records, as the built-in clubs' are: nothing to pack.
  const kind = data.settings?.dataSet != null ? setKindOf(data.settings.dataSet) : null;
  if (kind != null && Object.hasOwn(SET_PACKS, kind)) return packSetCampaign(data, kind);
  if (kind != null && COMPUTED_PACKS.has(kind)) return packComputedCampaign(data, kind);
  if (!isDomesticScope(data.settings?.clubScope)) return data;
  const first = Object.values(data.teams || {}).flatMap(team => team?.squad || []).find(player => fmPlayer(player));
  if (!first) return data;
  const { edition, version, snapshotDate } = first.sourceInfo;
  const pack = { source: { edition, version, snapshotDate }, clubs: [] }, clubs = new Map();
  const packed = mapPlayers(data, player => {
    if (!fmPlayer(player, pack.source)) return player;
    const { name, pos, rating, gen, sourceInfo, id, positions, ...extras } = player;
    if (!clubs.has(sourceInfo.club)) clubs.set(sourceInfo.club, pack.clubs.push(sourceInfo.club) - 1);
    const tuple = [Number(sourceInfo.id.slice(3)), name, sourceInfo.rawRating, sourceInfo.naturalPositions.join(','),
      sourceInfo.nationality || 0, clubs.get(sourceInfo.club)];
    if (Object.keys(extras).length) tuple.push(extras);
    return packsExactly(player, tuple, pack) ? tuple : player;
  });
  return { ...packed, playerPack: pack };
}

function unpackCampaign(data, invalid) {
  const { playerPack: pack, ...rest } = data;
  if (record(pack) && Object.hasOwn(SET_PACKS, pack.kind ?? '')) return unpackSetCampaign(rest, pack, invalid);
  if (record(pack) && COMPUTED_PACKS.has(pack.kind ?? '')) return unpackComputedCampaign(rest, pack, invalid);
  if (!record(pack) || pack.kind !== undefined || !record(pack.source) || !['version', 'snapshotDate'].every(key => typeof pack.source[key] === 'string')
      || (pack.source.edition != null && typeof pack.source.edition !== 'string')
      || !Array.isArray(pack.clubs) || pack.clubs.some(club => typeof club !== 'string')) invalid('Campaign squads are incomplete.');
  return mapPlayers(rest, value => {
    if (!Array.isArray(value)) return value;
    const [, , , positions, , club, extras] = value;
    // Own keys only: 'constructor' must not pass as a position.
    if (value.length < 6 || value.length > 7 || typeof positions !== 'string' || !positions.split(',').every(key => Object.hasOwn(FM_ROLES, key))
        || !Number.isInteger(club) || club < 0 || club >= pack.clubs.length || (value.length === 7 && !record(extras))) invalid('Campaign squads are incomplete.');
    try { return unpackPlayer(value, pack); } catch { return invalid('Campaign squads are incomplete.'); }
  });
}

// A data set campaign's players come from the set's own database (a CM 01/02 database, or one of EA's editions for
// the built-in earlier seasons) and match no bundled roster. Its checkpoints store each one as the set's own tuple
// (cmTupleOf's or eaTupleOf's, then extras?) under `playerPack: { kind, source }`, so a save resumes without the data
// set. A player whose record would not rebuild exactly stays in full. A pack without `kind` is the country campaigns'
// FM pack. A men's EA season's estimates, which no edition rates, ride beside its tuples under `estimates`.
const optionalText = value => value === undefined || (typeof value === 'string' && value.trim().length > 0);
const text = value => typeof value === 'string';
// Per kind: the player source, the pack's source block taken from a player's record (null when it has none), the
// tuple and its length, and the position keys a tuple may hold.
const SET_PACKS = {
  // The database's provider, when its data set names one (expandSetPlayer credits each player with it).
  cm0102: {
    source: CM_SOURCE, size: 8, roles: CM_ROLES, tupleOf: cmTupleOf,
    sourceOf: info => (['edition', 'version', 'snapshotDate', 'url'].every(key => text(info[key])) && optionalText(info.provider)
      ? Object.fromEntries(['provider', 'edition', 'version', 'snapshotDate', 'url'].filter(key => info[key] !== undefined).map(key => [key, info[key]]))
      : null),
    valid: source => ['edition', 'version', 'snapshotDate', 'url'].every(key => text(source[key])) && optionalText(source.provider),
  },
  // EA's roster id lives in each player's link.
  ea: {
    source: EA_SOURCE, size: 9, roles: EA_ROLES, tupleOf: eaTupleOf,
    sourceOf: info => (text(info.edition) && Number.isInteger(info.update) && text(info.snapshotDate) && eaRosterOf(info.url)
      ? { edition: info.edition, update: info.update, snapshotDate: info.snapshotDate, roster: eaRosterOf(info.url) } : null),
    valid: source => text(source.edition) && Number.isInteger(source.update) && text(source.snapshotDate) && /^\d{6}$/.test(source.roster),
  },
  // SWOS 96/97's national squads (src/data/swosPlayers.js), credited like a CM database.
  swos: {
    source: SWOS_SOURCE, size: 9, roles: SWOS_ROLES, tupleOf: swosTupleOf,
    sourceOf: info => (['edition', 'version', 'snapshotDate', 'url'].every(key => text(info[key])) && optionalText(info.provider)
      ? Object.fromEntries(['provider', 'edition', 'version', 'snapshotDate', 'url'].filter(key => info[key] !== undefined).map(key => [key, info[key]]))
      : null),
    valid: source => ['edition', 'version', 'snapshotDate', 'url'].every(key => text(source[key])) && optionalText(source.provider),
  },
};
// A women's EA season's players are the same records as the men's.
SET_PACKS.eaw = SET_PACKS.ea;
// CM 97/98's players are CM 01/02 records (src/data/cmPlayers.js).
SET_PACKS.cm = SET_PACKS.cm0102;

/** Whether `player` is a record of this kind's database, from `source` when one is given. */
function setPlayer(player, kind, source) {
  if (!record(player) || typeof player.name !== 'string' || !record(player.sourceInfo) || player.sourceInfo.source !== SET_PACKS[kind].source) return false;
  const own = SET_PACKS[kind].sourceOf(player.sourceInfo);
  return !!own && (!source || JSON.stringify(own) === JSON.stringify(source));
}

function unpackSetPlayer(packed, pack) {
  const { size } = SET_PACKS[pack.kind];
  const [, pos, rating, sourceInfo] = expandSetPlayer(packed.slice(0, size), pack.source, pack.kind);
  return { name: packed[1], pos, rating, gen: false, sourceInfo, id: sourceInfo.id, positions: [...sourceInfo.positions], ...packed[size] };
}

function packSetCampaign(data, kind) {
  const first = Object.values(data.teams || {}).flatMap(team => team?.squad || []).find(player => setPlayer(player, kind));
  if (!first) return data;
  const pack = { kind, source: SET_PACKS[kind].sourceOf(first.sourceInfo) };
  // A men's EA season's estimates (its fill's players, rated from their nation's Elo) are no EA records: the source most
  // of them share is packed under `estimates`, as a computed season's players are, each tuple led by his name.
  const estimates = sharedComputedSource(data, ESTIMATE_SHARED, player => player?.sourceInfo?.source === 'estimate');
  const estimatePack = estimates && { kind: 'estimates', source: estimates };
  const packed = mapPlayers(data, player => {
    if (!setPlayer(player, kind, pack.source)) return estimatePack ? packComputedPlayer(player, estimatePack, ESTIMATE_SHARED) : player;
    const { name, pos, rating, gen, sourceInfo, id, positions, ...extras } = player;
    const tuple = SET_PACKS[kind].tupleOf(name, sourceInfo);
    if (!tuple) return player;
    // A season on one scale (src/engine/footballNorms.js) rates its players apart from their source: the rating rides
    // with the tuple.
    let rated = null;
    try { rated = unpackSetPlayer(tuple, pack).rating; } catch { /* packsExactly keeps the record whole */ }
    const more = rated === rating ? extras : { ...extras, rating };
    if (Object.keys(more).length) tuple.push(more);
    return packsExactly(player, tuple, pack, unpackSetPlayer) ? tuple : player;
  });
  return { ...packed, playerPack: estimates ? { ...pack, estimates: { source: estimates } } : pack };
}

function unpackSetCampaign(rest, pack, invalid) {
  const { size, roles, valid } = SET_PACKS[pack.kind];
  if (!record(pack.source) || !valid(pack.source)) invalid('Campaign squads are incomplete.');
  const { estimates } = pack;
  if (estimates !== undefined && (!record(estimates) || Object.keys(estimates).length !== 1
    || !validComputedSource(estimates.source, ESTIMATE_SHARED))) invalid('Campaign squads are incomplete.');
  return mapPlayers(rest, value => {
    if (!Array.isArray(value)) return value;
    // An estimate's tuple starts with his name, a set player's with its id.
    if (estimates && typeof value[0] === 'string') return unpackComputedValue(value, estimates, invalid);
    const positions = value[4];
    // Own keys only, as for FM: the tuple expansions alone would drop an unknown key instead of refusing it.
    if (value.length < size || value.length > size + 1 || typeof positions !== 'string'
        || !positions.split(',').every(key => Object.hasOwn(roles, key))
        || (value.length === size + 1 && !record(value[size]))) invalid('Campaign squads are incomplete.');
    try { return unpackSetPlayer(value, pack); } catch { return invalid('Campaign squads are incomplete.'); }
  });
}

// A computed season's players (a World Cup's, 'wc', or a national-team season's, 'nt': src/engine/footballSets.js) are
// plain records, each source naming the season's source, edition and date. On one scale (src/engine/footballNorms.js)
// such a season fields every nation of its day, so its checkpoints keep each player as [name, positions, rating, the rest
// of its source, extras?] under `playerPack: { kind, source }`, `source` those three: a third of the record goes. A player
// whose record would not rebuild exactly stays in full, as a generated one (`gen`, no source) always does.
const COMPUTED_PACKS = new Set(['wc', 'nt']);
const COMPUTED_SHARED = Object.freeze(['source', 'edition', 'snapshotDate']);
// A men's EA season's computed players (its fill's estimates beside EA's players, scripts/lib/football-fills.mjs) share
// their league too, which their sources hold before the day: the keys come back in that order.
const ESTIMATE_SHARED = Object.freeze(['source', 'edition', 'league', 'snapshotDate']);
const COMPUTED_ROLES = new Set(['GK', 'DF', 'MF', 'FW']);
const computedSourceOf = (info, shared = COMPUTED_SHARED) => (record(info) && shared.every(key => text(info[key]) && info[key].trim())
  ? Object.fromEntries(shared.map(key => [key, info[key]])) : null);
const validComputedSource = (source, shared = COMPUTED_SHARED) => record(source) && Object.keys(source).length === shared.length
  && JSON.stringify(computedSourceOf(source, shared)) === JSON.stringify(source);

function computedPlayer(player, source, shared = COMPUTED_SHARED) {
  if (!record(player) || player.gen !== false || typeof player.name !== 'string' || !record(player.sourceInfo)) return false;
  const own = computedSourceOf(player.sourceInfo, shared);
  return !!own && (!source || JSON.stringify(own) === JSON.stringify(source));
}

function unpackComputedPlayer(packed, pack) {
  const [name, listed, rating, rest, extras] = packed;
  const { id, ...others } = rest;
  return { ...rosterPlayer([name, listed, rating, { ...(id !== undefined ? { id } : {}), ...pack.source, ...others }]), ...extras };
}

/**
 * The source (its `shared` keys) most of a checkpoint's computed players share, the first met on a tie, of those `keep`
 * takes, or null where there are none.
 */
function sharedComputedSource(data, shared = COMPUTED_SHARED, keep = () => true) {
  const shares = new Map();
  for (const player of Object.values(data.teams || {}).flatMap(team => team?.squad || [])) {
    if (!keep(player) || !computedPlayer(player, null, shared)) continue;
    const key = JSON.stringify(computedSourceOf(player.sourceInfo, shared));
    shares.set(key, (shares.get(key) || 0) + 1);
  }
  return shares.size ? JSON.parse([...shares].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]) : null;
}

/** A computed player of `pack.source` as [name, positions, rating, the rest of his source, extras?], where that rebuilds him exactly. */
function packComputedPlayer(player, pack, shared = COMPUTED_SHARED) {
  if (!computedPlayer(player, pack.source, shared)) return player;
  const { name, pos, rating, gen, positions, sourceInfo, id, ...extras } = player;
  const rest = Object.fromEntries(Object.entries(sourceInfo).filter(([key]) => !shared.includes(key)));
  const tuple = [name, positions && !sourceInfo.positions ? positions.join('/') : pos, rating, rest];
  if (Object.keys(extras).length) tuple.push(extras);
  return packsExactly(player, tuple, pack, unpackComputedPlayer) ? tuple : player;
}

/** packComputedPlayer's tuple, read back. */
function unpackComputedValue(value, pack, invalid) {
  const [name, listed, rating, source, extras] = value;
  // Own keys only, as for the other packs.
  if (value.length < 4 || value.length > 5 || typeof name !== 'string' || typeof listed !== 'string'
      || !listed.split('/').every(key => COMPUTED_ROLES.has(key)) || !Number.isFinite(rating) || !record(source)
      || (value.length === 5 && !record(extras))) invalid('Campaign squads are incomplete.');
  try { return unpackComputedPlayer(value, pack); } catch { return invalid('Campaign squads are incomplete.'); }
}

function packComputedCampaign(data, kind) {
  // A World Cup season's finalists and its other nations name two sources (the World Cup's squads, Wikidata): the one
  // most of the squads' players share is packed (the first met on a tie), and the other's players stay whole.
  const source = sharedComputedSource(data);
  if (!source) return data;
  const pack = { kind, source };
  return { ...mapPlayers(data, player => packComputedPlayer(player, pack)), playerPack: pack };
}

function unpackComputedCampaign(rest, pack, invalid) {
  if (!validComputedSource(pack.source)) invalid('Campaign squads are incomplete.');
  return mapPlayers(rest, value => (Array.isArray(value) ? unpackComputedValue(value, pack, invalid) : value));
}

/** The portable text of a checkpoint, used for exports (country campaigns pack their players). */
export function serializeCampaign(data, space) {
  return JSON.stringify(packCampaign(data), null, space);
}

// ---------- v4: bundled roster sources by id ----------
// A sourced roster player carries ~380 characters of `sourceInfo` (the database export's identity and rating
// evidence): three quarters of a world checkpoint, and every claimed or replaced player copies it into history. The
// bundled national rosters and clubs already hold it by id, so a stored checkpoint keeps `sourceInfo: '<id>'` for every
// copy that still equals its roster entry, and parseCampaign rebuilds it. Anything else (another roster snapshot's data,
// edited data, a country campaign's FM players) is stored as before. Exports keep sources inline: a file can outlive
// the bundle it was played with.
// A checkpoint also lists the editions its references name (`sourceEditions`, as 'EA FC 27@2026-11-01'), and a
// reference rebuilds only from a bundled record of one of them: after a roster update keeps a player's id but moves
// him to another edition, he keeps his name, positions and rating without source evidence, never another edition's.
// Checkpoints from before the list referenced the EA FC 26 + FM 26 bundle.
const LEGACY_SOURCE_EDITIONS = Object.freeze(['EA FC 26@2025-09-19', 'FM 26@2026-03-30']);
const sourceEditionOf = meta => `${meta.edition}@${meta.snapshotDate}`;
const rosterSources = new Map();

/**
 * One sport's national rosters and clubs (built once per sport): `records`, source id → the bundled metadata JSON,
 * and `editions`, the editions those records come from.
 */
function sourceIndex(sportId) {
  const sport = getSport(sportId);
  let index = rosterSources.get(sport.id);
  if (!index) {
    const records = new Map(), editions = new Set();
    const add = players => {
      for (const [, , , meta] of players || []) {
        if (typeof meta?.id !== 'string' || records.has(meta.id)) continue;
        records.set(meta.id, JSON.stringify(meta));
        editions.add(sourceEditionOf(meta));
      }
    };
    for (const roster of Object.values(sport.rosters || {})) add(roster?.[2]);
    for (const club of sport.clubs || []) add(club?.squad);
    index = { records, editions: [...editions].sort() };
    rosterSources.set(sport.id, index);
  }
  return index;
}

/** Each `sourceInfo` object → its id when it equals the roster entry, else false (squads share these objects). */
const sourceRefs = new WeakMap();

function referenceSource(player, records) {
  const info = player?.sourceInfo;
  if (!record(info) || typeof info.id !== 'string') return player;
  let ref = sourceRefs.get(info);
  if (ref === undefined) {
    ref = records.get(info.id) === JSON.stringify(info) ? info.id : false;
    sourceRefs.set(info, ref);
  }
  return ref ? { ...player, sourceInfo: ref } : player;
}

/**
 * A referenced player gets a fresh copy of its roster entry in the same key position (squads are compared as JSON);
 * a source the bundle no longer has, or now has from an edition the checkpoint did not reference (`editions`), is
 * left out.
 */
function rebuildSource(player, records, editions) {
  if (typeof player?.sourceInfo !== 'string') return player;
  const json = records.get(player.sourceInfo);
  const meta = json && JSON.parse(json);
  if (meta && editions.has(sourceEditionOf(meta))) return { ...player, sourceInfo: meta };
  const { sourceInfo: _missing, ...rest } = player;
  return rest;
}

/** The stored text of a checkpoint: the portable form with bundled roster sources as references. */
function checkpointText(data) {
  const packed = packCampaign(data), { records, editions } = sourceIndex(data.settings?.sport);
  return JSON.stringify(records.size ? { ...mapPlayers(packed, player => referenceSource(player, records)), sourceEditions: editions } : packed);
}

/** Validate every value used by resume before touching the current campaign. */
export function parseCampaign(text) {
  return validateCampaign(JSON.parse(text), true);
}

/**
 * parseCampaign's checks on a campaign object, optionally without rebuilding roster sources. A save checks the
 * snapshot it is about to write this way, as plain data: JSON keeps every value these checks read (a NaN or a
 * dropped undefined fails them either way), so parsing the text again would only rebuild the same campaign.
 */
function validateCampaign(input, rebuildSources) {
  let data = input;
  const invalid = message => { throw new Error(message); };
  if (record(data) && data.playerPack !== undefined) data = unpackCampaign(data, invalid);
  if (!record(data) || ![1, 2, 3, 4, 5].includes(data.v) || !record(data.teams)
      || !record(data.own) || !record(data.settings) || !Array.isArray(data.aliveIds)
      || data.aliveIds.length < 1 || data.aliveIds.length > 200) {
    invalid('This file is not a supported Imperialism campaign.');
  }
  const teams = Object.entries(data.teams), known = id => typeof id === 'string' && Object.hasOwn(data.teams, id);
  // Owners once, as sets: rebuilding Object.values(own) for every surviving team was most of a save's garbage.
  const owners = Object.values(data.own), holding = new Set(owners), alive = new Set(data.aliveIds);
  if (!teams.length || teams.length > 200 || teams.some(([id, team]) => !record(team)
      || (team.id != null && team.id !== id) || typeof team.name !== 'string' || !team.name.trim()
      || !Array.isArray(team.squad) || team.squad.length > 250
      || team.squad.some(p => !record(p) || typeof p.name !== 'string' || !p.name.trim()
        || !Number.isFinite(p.rating) || p.rating < 0 || p.rating > 120 || typeof p.pos !== 'string'
        || (p.positions != null && (!Array.isArray(p.positions) || p.positions.some(pos => typeof pos !== 'string')))))
      || data.aliveIds.some(id => !known(id)) || alive.size !== data.aliveIds.length
      || owners.some(id => !known(id) || !alive.has(id))) {
    invalid('Campaign teams or territory data are incomplete.');
  }
  if (!owners.length || data.aliveIds.some(id => !holding.has(id))) {
    invalid('Every surviving team must own territory.');
  }
  const settings = data.settings;
  const enums = { sport: SPORT_LIST.map(sport => sport.id), layer: ['nations', 'clubs'], pacing: ['duel', 'blitz', 'chaos'],
    resolution: ['ticker', 'instant'], role: ['spectator', 'manager'], uncertainty: ['predictable', 'balanced', 'wild'],
    finale: ['single', 'best-of-three'], acquisitionPolicy: ['best-fit', 'highest-rated'], rosterPreset: ['authentic', 'competitive'],
    turnOrder: ['round-robin', 'random'], targeting: ['player', 'compass'], homeAdvantage: ['off', 'on'],
    results: ['simulated', 'entered'] };
  for (const configuration of [settings, data.initialSettings].filter(Boolean)) {
    for (const [key, values] of Object.entries(enums)) if (configuration[key] != null && !values.includes(configuration[key])) invalid(`Campaign ${key} setting is unsupported.`);
    if (configuration.managedTeamId != null && configuration.managedTeamId !== '' && !known(configuration.managedTeamId)) invalid('The managed team setting is unavailable.');
    // A country campaign names its map ('domestic:826') and the map build it was played on.
    const { clubScope, domesticVersion } = configuration;
    // Theatres are names: anything else (a hand-edited 5) would reach the readers that take them as text.
    for (const key of ['scope', 'clubScope']) if (configuration[key] != null && typeof configuration[key] !== 'string') invalid(`Campaign ${key} setting is unsupported.`);
    const domestic = isDomesticScope(clubScope);
    if (typeof clubScope === 'string' && clubScope.startsWith(DOMESTIC_PREFIX)
        && (!domestic || !/^[0-9A-Za-z]{1,12}$/.test(domesticScopeId(clubScope)))) invalid('Campaign country setting is unsupported.');
    if (domesticVersion != null && (typeof domesticVersion !== 'string' || !/^[0-9A-Za-z]{1,12}-[0-9a-f]{8}$/.test(domesticVersion)
        || (domestic && !domesticVersion.startsWith(`${domesticScopeId(clubScope)}-`)))) invalid('Campaign map version is invalid.');
    // A data set campaign names the set, the build it was played on and its season, or none of them. A set plays in its
    // own sport: a football one on its own Europe maps, its own country maps or the world, never on today's country maps
    // (those use the built-in data) and never with clubs if it has none. Any other sport's set plays the layers it has: its nations, or its clubs,
    // on its era's map when its clubs have one (an NBA or MLB season's, which no other campaign plays on; a basketball season
    // from 2000/01 also on its EuroLeague's map of Europe), else on one of
    // the season's own maps (the women's game's: Europe's and the NWSL's) or, saved before those, on the world.
    const { dataSet, dataVersion, dataYear, dataSeason } = configuration;
    const sport = getSport(configuration.sport).id;
    if (dataSet == null ? [dataVersion, dataYear, dataSeason].some(value => value != null) || (domestic && isEraMap(domesticScopeId(clubScope)))
      : !isFootballSetId(dataSet) || setSportOf(dataSet) !== sport
        || (sport === 'football' ? (domestic && !isSeasonTheatreMap(domesticScopeId(clubScope), dataSet)
              && !isSeasonCountryMap(domesticScopeId(clubScope), dataSet))
            || (configuration.layer === 'clubs' && !setHasClubs(dataSet))
          : configuration.layer !== 'clubs' ? !setHasNations(dataSet)
          : !setHasClubs(dataSet) || (setIsMapped(dataSet) ? !domestic || !isSeasonMap(domesticScopeId(clubScope), dataSet)
            : domestic && !isSeasonTheatreMap(domesticScopeId(clubScope), dataSet)))
        || typeof dataVersion !== 'string' || !new RegExp(`^${dataSet}-[0-9a-f]{8}$`).test(dataVersion)
        || !isDataYear(dataYear) || dataSeason !== seasonLabelOf(dataSet, dataYear)) invalid('Campaign data set is invalid.');
  }
  for (const key of ['round', 'matches', 'batchTotal', 'revision']) if (data[key] != null && !nonnegative(data[key])) invalid(`Campaign ${key} is invalid.`);
  for (const key of ['seed', 'rngState']) if (data[key] != null && !uint(data[key])) invalid('The saved random state is invalid.');
  if (data.v >= 2 && (!uint(data.seed) || !uint(data.rngState))) invalid('The saved random state is missing or invalid.');
  if (data.campaignId != null && (typeof data.campaignId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(data.campaignId))) invalid('Campaign identity is invalid.');
  if (data.campaignName != null && (typeof data.campaignName !== 'string' || data.campaignName.length > 80)) invalid('Campaign name is invalid.');
  if (data.phase != null && !['playing', 'victory'].includes(data.phase)) invalid('Campaign phase is invalid.');
  if (data.phase === 'victory' && data.aliveIds.length !== 1) invalid('A completed campaign must have one champion.');
  for (const key of ['savedAt', 'startedAt', 'completedAt']) if (data[key] != null && (!Number.isFinite(data[key]) || data[key] < 0)) invalid('Campaign timestamp is invalid.');
  for (const key of ['queue', 'history', 'log', 'fallen', 'conquestIds', 'decisionLedger']) if (data[key] != null && !Array.isArray(data[key])) invalid(`Campaign ${key} must be a list.`);
  if ((data.history?.length || 0) > 1000 || (data.log?.length || 0) > 1000 || (data.queue?.length || 0) > 200) invalid('Campaign lists exceed supported limits.');
  if (data.queue?.some(pair => !Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]
      || pair.some(id => !known(id) || !data.aliveIds.includes(id)))) invalid('The saved fixture queue references an unavailable team.');
  for (const key of ['followedId', 'managedTeamId']) if (data[key] != null && !known(data[key])) invalid('The followed or managed team is missing.');
  for (const key of ['stats', 'metrics', 'initialSettings', 'rules']) if (data[key] != null && !record(data[key])) invalid(`Campaign ${key} is invalid.`);
  if (data.stats && Object.entries(data.stats).some(([id, stat]) => !known(id) || !record(stat)
      || !nonnegative(stat.conq) || !Array.isArray(stat.steals) || stat.steals.some(name => typeof name !== 'string'))) invalid('Campaign team statistics are incomplete.');
  if (data.metrics?.acquisitions != null && (!Array.isArray(data.metrics.acquisitions)
      || data.metrics.acquisitions.some(gain => !Number.isFinite(gain)))) invalid('Campaign acquisition metrics are invalid.');
  if (data.metrics?.engagement != null && (!record(data.metrics.engagement)
      || Object.values(data.metrics.engagement).some(value => value != null && (!Number.isFinite(value) || value < 0)))) invalid('Campaign engagement metrics are invalid.');
  if (data.metrics?.leaderChanges != null && !nonnegative(data.metrics.leaderChanges)) invalid('Campaign leadership metrics are invalid.');
  if (data.fallen?.some(entry => !record(entry) || !known(entry.id) || !nonnegative(entry.r))) invalid('Campaign elimination history is incomplete.');
  // Claimed land (engine/claims.js): land id -> a surviving team. The map's own land ids are checked when it is shown.
  if (data.claims != null && (!record(data.claims) || Object.keys(data.claims).length > 1000
      || Object.values(data.claims).some(id => !known(id) || !alive.has(id)))) invalid('Campaign claimed land is invalid.');
  const textValue = value => value == null || typeof value === 'string' || typeof value === 'number';
  const displayTeam = team => record(team) && typeof team.name === 'string' && textValue(team.score)
    && ['eff', 'code', 'color', 'id'].every(key => textValue(team[key]));
  const displayResult = result => result == null || (record(result)
    && ['title', 'text', 'winnerName', 'loserName', 'tieText'].every(key => textValue(result[key]))
    && (result.player == null || (record(result.player) && typeof result.player.name === 'string'
      && typeof result.player.pos === 'string' && Number.isFinite(result.player.rating)))
    && (result.territoryNames == null || (Array.isArray(result.territoryNames) && result.territoryNames.every(name => typeof name === 'string')))
    && (result.strengthGain == null || [result.strengthGain, result.strengthBefore, result.strengthAfter].every(Number.isFinite)));
  if (data.history?.some(entry => !record(entry) || typeof entry.id !== 'string' || !known(entry.aId)
      || !known(entry.dId || entry.bId) || (entry.winnerId != null && !known(entry.winnerId))
      || !displayTeam(entry.a) || !displayTeam(entry.b) || !Array.isArray(entry.events)
      || entry.events.some(event => !record(event) || !['when', 'text', 'color'].every(key => textValue(event[key])))
      || !displayResult(entry.result) || (entry.kicks != null && (!record(entry.kicks)
        || ['a', 'b'].some(key => !Array.isArray(entry.kicks[key])
          || entry.kicks[key].some(kick => typeof kick !== 'boolean' && kick !== 0 && kick !== 1)))))) invalid('Campaign match history is incomplete.');
  if (data.log?.some(entry => !record(entry) || typeof entry.txt !== 'string')) invalid('Campaign event log is incomplete.');
  if (data.decisionLedger?.some(entry => !record(entry))) invalid('Campaign decisions are incomplete.');
  const pending = (value, aKey, dKey, label) => {
    if (!record(value) || !known(value[aKey]) || !known(value[dKey]) || value[aKey] === value[dKey]
        || !data.aliveIds.includes(value[aKey]) || !data.aliveIds.includes(value[dKey])) invalid(`The saved ${label} references an unavailable team.`);
  };
  if (data.spin != null) {
    pending(data.spin, 'attackerId', 'targetId', 'draw');
    for (const key of ['rotation', 'x', 'y', 'targetX', 'targetY', 'spinMs', 'holdMs']) {
      if (!Number.isFinite(data.spin[key]) || (['spinMs', 'holdMs'].includes(key) && data.spin[key] < 0)) invalid('The saved draw geometry or timing is incomplete.');
    }
  }
  if (data.tacticalChoice != null) {
    pending(data.tacticalChoice, 'aId', 'dId', 'tactical decision');
    const choice = data.tacticalChoice;
    if (data.match || data.choice || data.spin || !Array.isArray(choice.options) || choice.options.length !== 3
        || new Set(choice.options.map(option => option?.id)).size !== 3
        || choice.options.some(option => !record(option) || !['attack', 'balanced', 'defend'].includes(option.id)
          || typeof option.label !== 'string' || typeof option.description !== 'string'
          || !['strength', 'bonus', 'support', 'drama', 'baseDrama'].every(key => Number.isFinite(option[key]))
          || (option.winProbability != null && (!Number.isFinite(option.winProbability) || option.winProbability < 0 || option.winProbability > 1)))) invalid('The saved tactical options are incomplete.');
    if (typeof choice.managerName !== 'string' || typeof choice.opponentName !== 'string') invalid('The saved tactical decision is incomplete.');
  }
  // A match waiting for the result the player types in (scores entered by you, src/engine/enteredResult.js): the pairing, its
  // route and the autoplay to resume. It holds the campaign as the tactical gate does, never beside another decision.
  if (data.resultEntry != null) {
    pending(data.resultEntry, 'aId', 'dId', 'result entry');
    const entry = data.resultEntry;
    if ((data.match && !data.match.applied) || data.choice || data.spin || data.tacticalChoice
        || (entry.route != null && !record(entry.route))
        || (entry.resumeAutoplay != null && typeof entry.resumeAutoplay !== 'boolean')
        || (entry.openedAt != null && (!Number.isFinite(entry.openedAt) || entry.openedAt < 0))) invalid('The saved result entry is incomplete.');
  }
  if (data.match != null) {
    const m = data.match;
    if (!record(m) || !known(m.aId) || !known(m.dId) || m.aId === m.dId || ![m.aId, m.dId].includes(m.winner)
        || ![m.finalGa, m.finalGd, m.effA, m.effD].every(Number.isFinite)
        || m.finalGa < 0 || m.finalGd < 0 || !Array.isArray(m.allEv)
        || !Array.isArray(m.shown) || m.shown.length > m.allEv.length || m.allEv.length > 2000
        || [...m.allEv, ...m.shown].some(e => !record(e) || !Number.isFinite(e.m) || e.m < 0 || ![m.aId, m.dId].includes(e.tid))) invalid('The saved match is incomplete.');
    if (!m.applied && (!data.aliveIds.includes(m.aId) || !data.aliveIds.includes(m.dId))) invalid('The pending match includes an eliminated team.');
    if (m.tie != null && (!record(m.tie) || ![m.tie.ga, m.tie.gd].every(Number.isFinite))) invalid('The saved tie-break is incomplete.');
  }
  if (data.choice != null) {
    const choice = data.choice, m = data.match;
    if (!record(choice) || !m || m.applied || !Array.isArray(choice.candidates) || !choice.candidates.length || choice.candidates.length > 3) invalid('The saved signing decision is incomplete.');
    const loser = data.teams[m.winner === m.aId ? m.dId : m.aId];
    if (choice.candidates.some(candidate => !record(candidate) || !Number.isInteger(candidate.index)
        || candidate.index < 0 || !loser.squad[candidate.index] || typeof candidate.name !== 'string'
        || !Number.isFinite(candidate.rating) || !Number.isFinite(candidate.gain))) invalid('A saved signing candidate is unavailable.');
    if (choice.selected != null && !choice.candidates.some(candidate => candidate.index === choice.selected)) invalid('The saved signing selection is unavailable.');
  }
  // Round robin (DEC D3): the cycle's order (eliminated entries are kept and skipped) and the next entry to play.
  const validTurn = (queue, index) => Array.isArray(queue) && queue.length <= 200 && queue.every(known)
    && Number.isInteger(index) && index >= 0 && index <= queue.length;
  if (data.turnQueue != null && (!Array.isArray(data.turnQueue) || data.turnQueue.length > 200 || !data.turnQueue.every(known))) invalid('The saved turn order references an unavailable team.');
  if (data.turnIndex != null && !validTurn(data.turnQueue ?? [], data.turnIndex)) invalid('The saved turn position is invalid.');
  if (data.pendingTarget != null) {
    const target = data.pendingTarget, alive = id => known(id) && data.aliveIds.includes(id);
    if (!record(target) || !alive(target.attackerId) || !Array.isArray(target.optionIds) || !target.optionIds.length
        || target.optionIds.length > 200 || new Set(target.optionIds).size !== target.optionIds.length
        || target.optionIds.some(id => !alive(id) || id === target.attackerId) || !target.optionIds.includes(target.selectedId)
        || !nonnegative(target.round)) invalid('The saved target choice references an unavailable team.');
    if ((target.openedAt != null && (!Number.isFinite(target.openedAt) || target.openedAt < 0))
        || (target.resumeAutoplay != null && typeof target.resumeAutoplay !== 'boolean')
        || (target.turn != null && (!record(target.turn) || !validTurn(target.turn.turnQueue, target.turn.turnIndex)
          || !nonnegative(target.turn.round) || typeof target.turn.newRound !== 'boolean'
          || (target.turn.attackerId != null && target.turn.attackerId !== target.attackerId)))) invalid('The saved target choice is incomplete.');
    if ((data.match && !data.match.applied) || data.spin || data.choice || data.tacticalChoice || data.resultEntry) invalid('The saved target choice overlaps another pending decision.');
  }
  if (data.series != null) {
    const s = data.series;
    if (!record(s) || !Array.isArray(s.teamIds) || s.teamIds.length !== 2 || s.teamIds[0] === s.teamIds[1]
        || s.teamIds.some(id => !known(id)) || !record(s.wins) || !nonnegative(s.games) || s.games > 3
        || s.teamIds.some(id => !Number.isInteger(s.wins[id]) || s.wins[id] < 0 || s.wins[id] > 2)
        || s.teamIds.reduce((sum, id) => sum + s.wins[id], 0) !== s.games) invalid('The saved final series is incomplete.');
  }
  if (data.managerElimination != null && (!record(data.managerElimination)
      || !known(data.managerElimination.teamId) || !known(data.managerElimination.opponentId)
      || !['teamName', 'opponentName', 'score'].every(key => typeof data.managerElimination[key] === 'string')
      || !['placement', 'conquests', 'signings'].every(key => nonnegative(data.managerElimination[key])))) invalid('The saved manager result is incomplete.');
  // Saves from before turn modes (v1/v2) played the original random draw with compass targets.
  const rules = configuration => configuration && { ...configuration,
    turnOrder: configuration.turnOrder ?? 'random', targeting: configuration.targeting ?? 'compass' };
  // v4 source references; v1–v3 saves hold every source inline and pass through unchanged.
  if (data.sourceEditions != null && (!Array.isArray(data.sourceEditions) || data.sourceEditions.length > 50
      || data.sourceEditions.some(edition => typeof edition !== 'string'))) invalid('Campaign source editions are invalid.');
  const { sourceEditions, ...unsourced } = data;
  const index = rebuildSources ? sourceIndex(settings.sport) : null, editions = new Set(sourceEditions ?? LEGACY_SOURCE_EDITIONS);
  const sourced = index?.records.size ? mapPlayers(unsourced, player => rebuildSource(player, index.records, editions)) : unsourced;
  // Before v5 the world map's 826 was the whole United Kingdom: its holder keeps Scotland, Wales and Northern Ireland.
  // A country map's sections are never world shape ids.
  const ukHolder = data.v < 5 && data.own['826'];
  const own = ukHolder ? { ...data.own, ...Object.fromEntries(HOME_NATIONS.map(id => [id, ukHolder])) } : data.own;
  return { ...sourced, v: SAVE_VERSION, own, history: sourced.history || [], log: data.log || [],
    settings: rules(data.settings), ...(data.initialSettings ? { initialSettings: rules(data.initialSettings) } : {}),
    turnQueue: data.turnQueue || [], turnIndex: data.turnIndex || 0, pendingTarget: data.pendingTarget || null,
    queue: data.queue || [], matches: data.matches || 0, round: data.round || 0,
    seed: data.seed ?? 1, rngState: data.rngState ?? data.seed ?? 1, legacy: data.v === 1,
    revision: data.revision || 0, decisionLedger: data.decisionLedger || [],
    managedTeamId: data.managedTeamId ?? (data.settings.role === 'manager' && !data.managementEnded ? data.followedId || null : null) };
}

function tryParse(text) { try { return text ? parseCampaign(text) : null; } catch { return null; } }

/**
 * A checkpoint read for what it is (its id, revision, settings, progress) but not whole: its players' roster sources are
 * left as stored, so it needs no sport's players. It accepts exactly what parseCampaign accepts (the same checks; the
 * rebuild it skips never throws), so it answers whether a checkpoint is readable. Never resumed or written back.
 */
function tryParseSummary(text) { try { return text ? validateCampaign(JSON.parse(text), false) : null; } catch { return null; } }

/** The sport parsed checkpoint data plays, as validation reads it (a save from before sports is football's). */
const sportOfData = data => getSport(data?.settings?.sport).id;

/**
 * The sport a checkpoint's text plays, or null for text that is not a campaign's JSON. Reading the checkpoint whole
 * (parseCampaign) needs that sport's players (src/sports/sportData.js).
 */
export function sportOfText(text) {
  try {
    const data = text ? JSON.parse(text) : null;
    return record(data) ? sportOfData(data) : null;
  } catch { return null; }
}

/**
 * The resume pointer: `{ state, campaign }`. 'ready' holds the campaign, read whole; 'missing' and 'unavailable' none.
 * A pointer whose sport's players have not loaded is 'unloaded': `summary` says what it is (as tryParseSummary reads
 * it), `sport` which players to load, and `read()` inspects it again once they are here, without parsing it twice. A
 * damaged one is 'recovery': its raw text stays available, with the previous checkpoint (`backup`) when that can be
 * read, or `backupSport` when it could once that sport's players load (inspect again then).
 */
export function inspectSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { state: 'missing', campaign: null };
    let data;
    try { data = JSON.parse(raw); } catch (error) { return recoveryOf(raw, error); }
    return inspectPointer(raw, data);
  } catch { return STORAGE_UNAVAILABLE; }
}

const STORAGE_UNAVAILABLE = Object.freeze({ state: 'unavailable', campaign: null,
  message: 'Saved campaigns could not be read. Browser storage is unavailable.' });

/** inspectSave of the pointer's parsed `data`. An 'unloaded' pointer's `read()` inspects that same parse again. */
function inspectPointer(raw, data) {
  try {
    const sport = sportOfData(data);
    if (!sportDataLoaded(sport)) {
      return { state: 'unloaded', campaign: null, summary: validateCampaign(data, false), sport, read: () => inspectPointer(raw, data) };
    }
    return { state: 'ready', campaign: validateCampaign(data, true) };
  } catch (error) { return recoveryOf(raw, error); }
}

/** A damaged pointer: its raw text, and the previous checkpoint when that can be read (or `backupSport` to load first). */
function recoveryOf(raw, error) {
  try {
    const backupText = localStorage.getItem(CAMPAIGN_BACKUP_KEY), backup = tryParse(backupText);
    const backupSummary = backup ? null : tryParseSummary(backupText);
    const backupSport = backupSummary ? sportOfData(backupSummary) : null;
    return { state: 'recovery', campaign: null, raw, backup, backupSport,
      message: `The latest checkpoint could not be read. ${error.message}${backup || backupSport ? ' A previous checkpoint is available.' : ' Export the damaged file to keep a copy.'}` };
  } catch { return STORAGE_UNAVAILABLE; }
}

export function loadSave() { return inspectSave().campaign; }

/**
 * The campaign this page is playing (App keeps it current), so the crash screen offers that campaign's checkpoint:
 * the resume pointer is shared by every tab and may hold another tab's campaign by then.
 */
let activeCampaignId = null;
export function setActiveCampaign(id) { activeCampaignId = typeof id === 'string' && id ? id : null; }

/**
 * The crash screen's checkpoint, as stored: the playing campaign's own (null if it never saved), else, outside a
 * campaign, the resume pointer's.
 */
export function crashCheckpoint() {
  try { return localStorage.getItem(activeCampaignId ? campaignStorageKey(activeCampaignId) : SAVE_KEY) || null; } catch { return null; }
}

function indexData() {
  const raw = localStorage.getItem(CAMPAIGN_INDEX_KEY);
  let parsed = null;
  try { parsed = JSON.parse(raw || '[]'); } catch { /* damaged: rebuilt below */ }
  if (Array.isArray(parsed)) return parsed.filter(item => record(item) && typeof item.id === 'string');
  // A damaged index is rebuilt from the slots themselves: it used to fail every autosave and hide every campaign.
  return storedSlotIds().map(id => tryParseSummary(localStorage.getItem(campaignStorageKey(id))))
    .filter(Boolean).map(campaignMetadata);
}

/**
 * The sport campaign slot `id` plays (null for none): its list entry says, else its own text. Loading or renaming the
 * slot reads it whole, which needs that sport's players; its recovery copy is the same campaign's, so the same sport's.
 */
export function campaignSport(id) {
  try {
    const listed = indexData().find(item => item.id === id)?.settings;
    return record(listed) ? getSport(listed.sport).id : sportOfText(localStorage.getItem(campaignStorageKey(id)));
  } catch { return null; }
}

/** Ids of the campaign slots in storage (not their backups). */
function storedSlotIds() {
  const prefix = campaignStorageKey(''), ids = [];
  for (let i = 0; i < (Number(localStorage.length) || 0); i++) {
    const key = localStorage.key?.(i);
    if (typeof key === 'string' && key.startsWith(prefix) && !key.endsWith(':backup')) ids.push(key.slice(prefix.length));
  }
  return ids;
}

export function campaignMetadata(data) {
  return { id: data.campaignId, name: cleanName(data.campaignName), revision: data.revision || 0,
    savedAt: data.savedAt, round: data.round || 0, matches: data.matches || 0,
    alive: data.aliveIds?.length || 0, settings: data.settings, seed: data.seed, phase: data.phase,
    managedTeamName: data.teams?.[data.managedTeamId]?.name || null };
}

// What listCampaigns made of each text it read last time (storage key → { raw, metadata }, null for a damaged one). A key
// still holding the same text, or holding the text another key just gave (the resume pointer is usually its campaign's
// slot), is not parsed again. Only the keys read by the latest call are kept.
let listedTexts = new Map();

function listedMetadata(key, known, read) {
  const raw = localStorage.getItem(key);
  let entry = known.get(key);
  if (entry?.raw !== raw) entry = [...read.values()].find(other => other.raw === raw);
  if (!entry) {
    // Listing reads what a campaign is, not its players: any sport's lists, loaded or not.
    const saved = tryParseSummary(raw);
    entry = { raw, metadata: saved && campaignMetadata(saved) };
  }
  read.set(key, entry);
  return entry.metadata;
}

export function listCampaigns() {
  try {
    const known = listedTexts, read = new Map();
    const listed = indexData().map(item => {
      const metadata = listedMetadata(campaignStorageKey(item.id), known, read);
      return metadata ? { ...metadata } : { ...item, damaged: true };
    });
    let current = null;
    try { current = listedMetadata(SAVE_KEY, known, read); } catch { /* an unreadable pointer is left out, as loadSave leaves it */ }
    listedTexts = read;
    if (current?.id && !listed.some(item => item.id === current.id)) listed.push({ ...current });
    return listed.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  } catch { return []; }
}

export function loadCampaign(id) {
  const raw = localStorage.getItem(campaignStorageKey(id));
  if (!raw) throw new Error('This campaign checkpoint is no longer available.');
  return parseCampaign(raw);
}

/**
 * Campaign slot `id`, as inspectSave reads the pointer: 'ready' with the campaign read whole, 'missing', 'unavailable',
 * 'recovery' for a damaged one, or 'unloaded' (with the `sport` to load first) while its sport's players are not here.
 */
export function inspectCampaign(id) {
  try {
    const raw = localStorage.getItem(campaignStorageKey(id));
    if (!raw) return { state: 'missing', campaign: null, message: 'This campaign checkpoint is no longer available.' };
    const campaign = tryParse(raw);
    if (campaign) return { state: 'ready', campaign };
    const summary = tryParseSummary(raw), sport = summary && sportOfData(summary);
    if (summary && !sportDataLoaded(sport)) return { state: 'unloaded', campaign: null, sport };
    const backup = tryParse(localStorage.getItem(backupKey(id)));
    return { state: 'recovery', campaign: null, raw, backup,
      message: `This campaign checkpoint is damaged.${backup ? ' A previous checkpoint is available.' : ' Export the damaged file to keep a copy.'}` };
  } catch { return { state: 'unavailable', campaign: null, message: 'Saved campaigns could not be read. Browser storage is unavailable.' }; }
}

export function forkCampaign(state, name = `${state.campaignName || 'Campaign'} copy`) {
  return { ...campaignSnapshot(state), campaignId: createCampaignId(), revision: 0, campaignName: cleanName(name) };
}

export function detectSaveConflict(state) {
  if (!state.campaignId) return null;
  try {
    const remote = loadCampaign(state.campaignId);
    return remote.revision !== (state.revision || 0) ? remote : null;
  } catch { return null; }
}

export function isCampaignStorageEvent(event, id) {
  return !!id && (event.key === campaignStorageKey(id) || event.key === null);
}

// Quota errors by name or legacy code, plus any error naming the quota (older engines, test doubles).
const isQuotaError = error => ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'].includes(error?.name)
  || /quota/i.test(`${error?.name} ${error?.message}`) || error?.code === 22 || error?.code === 1014;

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Whether `data` continues the id-less (legacy) campaign in the resume pointer: resuming such a save gives the running
 * campaign a fresh id, and its first checkpoint must replace the singleton rather than migrate a frozen second copy
 * of the same campaign. Resume keeps the save's seed and start time (stamping one when the save has none); a new
 * campaign started over a legacy save has its own, and it lacks the legacy's played matches (or, before any match,
 * its squads), so it is always archived.
 */
function continuesLegacy(legacy, data) {
  if (!legacy || legacy.campaignId || data.seed !== legacy.seed || !Number.isFinite(data.startedAt)) return false;
  if (Number.isFinite(legacy.startedAt) && data.startedAt !== legacy.startedAt) return false;
  const teams = data.teams || {}, own = data.own || {}, alive = new Set(legacy.aliveIds);
  if (!Object.keys(legacy.teams).every(id => Object.hasOwn(teams, id)) || !Object.keys(legacy.own).every(cid => Object.hasOwn(own, cid))
      || !(data.aliveIds || []).every(id => alive.has(id))) return false;
  if (!(legacy.matches > 0)) return sameJson(teams, legacy.teams) && sameJson(own, legacy.own);
  if ((data.matches || 0) < legacy.matches) return false;
  // History ids (`match-N`) repeat across campaigns: the pairings and winners must match too.
  const history = new Map((data.history || []).map(entry => [entry?.id, entry]));
  return legacy.history.every(entry => {
    const mine = history.get(entry.id);
    return !!mine && mine.aId === entry.aId && (mine.dId ?? mine.bId) === (entry.dId ?? entry.bId) && mine.winnerId === entry.winnerId;
  });
}

/**
 * The checkpoint text this tab last wrote, with the campaign id and revision it holds. A save reads back the slot
 * and the resume pointer first; while one still holds exactly this text (nothing else wrote since, the usual
 * case), what parsing it would say is already known. Any other text is parsed as before.
 */
let lastWritten = null;
const writtenSummary = text => (text != null && text === lastWritten?.text ? lastWritten : null);

/**
 * The resume pointer's campaign as a save or a discard reads it: `{ campaign, stored }`. Another campaign is read for
 * what it is (tryParseSummary), whatever its sport. A legacy singleton (no campaign id) moves into a slot of its own, so
 * it is read whole; when its sport's players are not here (they failed to load), it is kept as `stored`, its text, and
 * moves as stored instead (legacySlotText): never mistaken for damaged bytes, and never in the way of a save.
 */
function readPointer(text) {
  const summary = tryParseSummary(text);
  if (!summary || summary.campaignId) return { campaign: summary, stored: null };
  try { return { campaign: parseCampaign(text), stored: null }; } catch { return { campaign: summary, stored: text }; }
}

/** A legacy singleton's slot: written anew when it was read whole, else its stored checkpoint given the slot's identity. */
function legacySlotText(migrated, stored) {
  if (stored == null) return checkpointText(migrated);
  const { campaignId, revision, campaignName } = migrated;
  return JSON.stringify({ ...JSON.parse(stored), campaignId, revision, campaignName });
}

/** Compare-and-save prevents a stale tab from replacing a newer checkpoint. */
export function writeSave(state, { activate = true } = {}) {
  try {
    const data = campaignSnapshot(state);
    data.campaignId ||= createCampaignId();
    data.campaignName = cleanName(state.campaignName);
    const key = campaignStorageKey(data.campaignId), previous = localStorage.getItem(key);
    if (previous) {
      const known = writtenSummary(previous), remote = known ? null : parseCampaign(previous);
      if ((known || remote).revision !== (state.revision || 0)) return { ok: false, savedAt: null, conflict: remote || parseCampaign(previous),
        message: 'This campaign changed in another tab. Reload that checkpoint or fork your current progress.' };
    }
    data.revision = (state.revision || 0) + 1;
    validateCampaign(data, false);
    const text = checkpointText(data);
    const index = indexData().filter(item => item.id !== data.campaignId);
    index.unshift(campaignMetadata(data));
    const current = localStorage.getItem(SAVE_KEY);
    // A pointer holding this tab's last checkpoint is that campaign (never a legacy singleton: it has an id). Any other
    // is read for what it is, whatever its sport (readPointer).
    const pointer = writtenSummary(current) ? { campaign: writtenSummary(current), stored: null } : readPointer(current);
    const currentCampaign = pointer.campaign;
    const updatePointer = activate || currentCampaign?.campaignId === data.campaignId;
    const kept = [];
    if (updatePointer && currentCampaign && !currentCampaign.campaignId && !continuesLegacy(currentCampaign, data)) {
      // A legacy singleton must remain reachable when a new campaign starts (not when it is the campaign being
      // saved: resuming it gave it a fresh id, and this checkpoint replaces it).
      const migrated = { ...currentCampaign, campaignId: createCampaignId(), revision: 1,
        campaignName: cleanName(currentCampaign.campaignName || `${currentCampaign.settings.sport || 'Football'} legacy campaign`) };
      kept.push([campaignStorageKey(migrated.campaignId), legacySlotText(migrated, pointer.stored)]);
      index.push(campaignMetadata(migrated));
    } else if (updatePointer && current && !currentCampaign) {
      // Retain damaged bytes even when the player chooses to start a fresh run.
      kept.push([CAMPAIGN_DAMAGED_KEY, current]);
    }
    // Recovery copies rotate first and the index precedes its slot. Each attempt
    // is all or nothing, so a failed save leaves no slot ahead of the app's
    // revision (a false "changed in another tab") and no index entry without a slot.
    const steps = (slotCopy, pointerCopy) => [...kept,
      ...(slotCopy && previous ? [[backupKey(data.campaignId), previous]] : []),
      ...(pointerCopy && currentCampaign && updatePointer ? [[CAMPAIGN_BACKUP_KEY, current]] : []),
      [CAMPAIGN_INDEX_KEY, JSON.stringify(index)], [key, text], ...(updatePointer ? [[SAVE_KEY, text]] : [])];
    const saved = message => {
      lastWritten = { text, campaignId: data.campaignId, revision: data.revision };
      // The first checkpoint asks the browser to keep the saves through storage eviction (persistence.js).
      keepSaves();
      return { ok: true, campaignId: data.campaignId, revision: data.revision, campaignName: data.campaignName,
        savedAt: data.savedAt, message };
    };
    try {
      // Both keys were just read: the first attempt need not read them again for its undo values.
      writeAll(steps(true, true), new Map([[key, previous], [SAVE_KEY, current]]));
      return saved('Progress saved');
    } catch (error) {
      if (!isQuotaError(error)) throw error;
    }
    // Storage is full: only this campaign's own recovery copies may go, one at a time (first the resume pointer's
    // copy, which duplicates the slot's, then the slot's). Every other campaign's copies, damaged or not, stay.
    const pointerCopy = tryParseSummary(localStorage.getItem(CAMPAIGN_BACKUP_KEY))?.campaignId === data.campaignId
      ? [[CAMPAIGN_BACKUP_KEY, null]] : [];
    for (const [entries, message] of [
      [[...pointerCopy, ...steps(true, false)], 'Progress saved'],
      [[...pointerCopy, [backupKey(data.campaignId), null], ...steps(false, false)],
        `Progress saved without a recovery copy: browser storage is nearly full. ${FREE_SPACE}`],
    ]) {
      try {
        writeAll(entries);
        return saved(message);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
      }
    }
    return { ok: false, quota: true, savedAt: null, message: `Progress could not be saved: browser storage is full. ${FREE_SPACE}` };
  } catch {
    return { ok: false, savedAt: null, message: 'Progress could not be saved. Export your campaign to keep it.' };
  }
}

const FREE_SPACE = 'Delete campaigns you no longer need in Saved campaigns, or export this one to keep it.';

/**
 * Apply writes in order (null removes); if any fails, put every key back as it was and rethrow. `stored` holds
 * values the caller has just read (key → text or null), so those keys are not read again for the undo.
 */
function writeAll(entries, stored) {
  const done = [];
  const values = new Map(stored);
  try {
    for (const [key, value] of entries) {
      const before = values.has(key) ? values.get(key) : localStorage.getItem(key);
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      values.set(key, value ?? null);
      done.push([key, before]);
    }
  } catch (error) {
    // Undoing in reverse retraces sizes that already fitted, so it cannot hit the quota.
    for (const [key, before] of done.reverse()) {
      try { if (before == null) localStorage.removeItem(key); else localStorage.setItem(key, before); } catch { /* keep undoing */ }
    }
    throw error;
  }
}

/**
 * Delete a campaign for good: its checkpoint, recovery copy and list entry, and
 * the quick-resume pointer and its copy when they hold this campaign.
 */
export function deleteCampaign(id) {
  try {
    const holds = key => tryParseSummary(localStorage.getItem(key))?.campaignId === id;
    writeAll([[CAMPAIGN_INDEX_KEY, JSON.stringify(indexData().filter(item => item.id !== id))],
      [campaignStorageKey(id), null], [backupKey(id), null],
      ...[SAVE_KEY, CAMPAIGN_BACKUP_KEY].filter(holds).map(key => [key, null])]);
    return { ok: true, message: 'Campaign deleted' };
  } catch {
    return { ok: false, message: 'The campaign could not be deleted. Browser storage is unavailable.' };
  }
}

export function renameCampaign(id, name) {
  const campaign = loadCampaign(id);
  return writeSave({ ...campaign, campaignName: cleanName(name) }, { activate: false });
}

export function exportCampaign(state) {
  const data = campaignSnapshot(state);
  // A campaign that never saved keeps its full name (a country club's can pass 80 characters); import takes 80.
  if (typeof data.campaignName === 'string' && data.campaignName.length > 80) data.campaignName = cleanName(data.campaignName);
  return serializeCampaign(data, 2);
}

const sectionCount = (n, noun = 'section') => `${n} of its ${noun}s ${n === 1 ? 'is' : 'are'}`;

/**
 * Fit a country campaign to the loaded build of its map: `{ campaign }`, or
 * `{ error }` with the save left as it is. Section ids follow club rank, so a
 * rebuild can give an id to another club's land. A save from another build is
 * therefore moved club by club: a club's starting sections always share one
 * holder (a conquest takes everything), so all of its new starting sections go
 * to whoever held its old home section. It must have exactly the map's clubs.
 */
export function fitDomesticCampaign(campaign, { meta, clubs, sectionNames }) {
  const refuse = reason => ({ error: `This campaign no longer matches the map of ${meta.name}: ${reason}, so it cannot resume. The save is kept.` });
  const teams = Object.entries(campaign.teams || {});
  if (campaign.settings?.domesticVersion === meta.version) {
    const known = id => typeof id === 'string' && Object.hasOwn(sectionNames, id);
    const missing = new Set([...Object.keys(campaign.own || {}), ...teams.map(([, team]) => team?.home)].filter(id => !known(id)));
    return missing.size ? refuse(`${sectionCount(missing.size)} missing`) : { campaign };
  }
  const rowOf = new Map(clubs.map(club => [club.id, club]));
  const clubOf = ([id, team]) => team?.origin || id;
  const missing = teams.filter(entry => !rowOf.has(clubOf(entry)));
  if (missing.length) return refuse(`${sectionCount(missing.length, 'club')} not on the updated map`);
  const saved = new Set(teams.map(clubOf));
  const added = clubs.filter(club => !saved.has(club.id)).length;
  if (added) return refuse(`the updated map adds ${added} club${added === 1 ? '' : 's'} it never had`);
  // The old map's ids are <country>-001.. in club rank order, each club's
  // starting group running from its home, so a section belongs to the last home at or before it.
  const own = campaign.own || {}, ownEntries = Object.entries(own), prefix = `${domesticScopeId(campaign.settings?.clubScope)}-`;
  const rank = id => typeof id === 'string' && id.startsWith(prefix) && /^\d{3}$/.test(id.slice(prefix.length))
    ? Number(id.slice(prefix.length)) : NaN;
  const roots = teams.map(entry => [rank(entry[1]?.home), entry]).sort((a, b) => a[0] - b[0]);
  if (roots.some(([r], i) => !(r >= 1) || r === roots[i - 1]?.[0])) return refuse('its clubs do not each start on their own section');
  const groupOf = id => {
    const r = rank(id);
    let found = null;
    for (const [root, entry] of roots) {
      if (!(root <= r)) break;
      found = entry;
    }
    return found;
  };
  const strays = ownEntries.filter(([section]) => !(rank(section) <= ownEntries.length) || !groupOf(section)).length;
  if (strays) return refuse(`${sectionCount(strays)} not on the map it was played on`);
  const unheld = roots.filter(([, entry]) => !Object.hasOwn(own, entry[1].home)).length;
  if (unheld) return refuse(`${unheld} of its clubs' home sections ${unheld === 1 ? 'has' : 'have'} no holder`);
  if (ownEntries.some(([section, owner]) => own[groupOf(section)[1].home] !== owner)) return refuse("its holdings do not follow its clubs' starting sections");
  const startsOf = entry => { const row = rowOf.get(clubOf(entry)); return row.startSections || [row.homeSection]; };
  // An old section id -> every new starting section of the club that started there.
  const move = ids => Array.isArray(ids) ? [...new Set(ids.flatMap(id => groupOf(id) ? startsOf(groupOf(id)) : []))] : ids;
  const withTerritories = value => value && Array.isArray(value.territoryIds) ? { ...value, territoryIds: move(value.territoryIds) } : value;
  return { campaign: {
    ...campaign,
    own: Object.fromEntries(teams.flatMap(entry => startsOf(entry).map(section => [section, own[entry[1].home]]))),
    teams: Object.fromEntries(teams.map(entry => [entry[0], { ...entry[1], home: rowOf.get(clubOf(entry)).homeSection }])),
    conquestIds: move(campaign.conquestIds),
    match: withTerritories(campaign.match),
    history: (campaign.history || []).map(entry => entry?.result ? { ...entry, result: withTerritories(entry.result) } : entry),
  } };
}

/**
 * Discard only the resume pointer; named campaigns and recovery copies stay intact. A save from before campaign slots
 * (no campaign id) has no copy but the pointer: it moves into Saved campaigns first, as starting a new campaign moves it
 * (as stored when its sport's players are not here: readPointer).
 */
export function clearSave() {
  try {
    const { campaign: current, stored } = readPointer(localStorage.getItem(SAVE_KEY));
    if (current && !current.campaignId) {
      const migrated = { ...current, campaignId: createCampaignId(), revision: 1,
        campaignName: cleanName(current.campaignName || `${current.settings?.sport || 'Football'} legacy campaign`) };
      writeAll([[CAMPAIGN_INDEX_KEY, JSON.stringify([...indexData(), campaignMetadata(migrated)])],
        [campaignStorageKey(migrated.campaignId), legacySlotText(migrated, stored)], [SAVE_KEY, null]]);
      return true;
    }
    localStorage.removeItem(SAVE_KEY);
    return true;
  } catch { return false; }
}

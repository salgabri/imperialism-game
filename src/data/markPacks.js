// Which pack holds a flag or a crest (README "Mark packs"). Each flag and crest is a file of its own in public/, and
// each was one request against the host's allowance: a world map in Flags mode asked for about 130, a club map in
// Crests mode one per club. A build also writes them in packs (scripts/lib/mark-packs.mjs, into dist/marks/), which the
// page reads in src/engine/markPacks.js:
// - flags by region: today's flags (with their separated emblems, flagSymbols.js) of each nation theatre's
//   confederations, and the flags of another day (flagsOfTheDay.js, namesOfTheDay.js) of each apart;
// - crests by map: one pack per shipped club map (public/domestic/<id>.json), holding the crest each of its clubs
//   wears in every season played on it (src/data/crests.js).
// Pure and shared by the build and the page, so both agree where each file is.
import { splitMapId } from '../engine/clubSplit.js';
import { CLUB_MAPS as BUILT_CLUB_MAPS } from './clubMaps.js';
import { ESPORTS_MAPS } from './esportsMaps.js';
import { DOMESTIC } from './domestic.js';
import { DOMESTIC_SEASON_ROWS } from './domesticSeasons.js';
import { EUROPE_MAPS } from './europeMaps.js';
import { FLAG_CODES } from './flags.js';
import { FLAG_SYMBOLS } from './flagSymbols.js';
import { FLAGS_OF_THE_DAY } from './flagsOfTheDay.js';
import { NAMES_OF_THE_DAY } from './namesOfTheDay.js';
import { GREAT_BRITAIN, HISTORIC_NATIONS, NATIONS } from './teams.js';

/** The packs' folder in dist/. */
export const MARKS_DIR = 'marks';

// The maps a sport's clubs play on instead of the world: the leagues' (src/data/clubMaps.js) and the esports' world maps of
// their clubs (src/data/esportsMaps.js, docs/design/esports-clubs.md), one list.
const CLUB_MAPS = [...BUILT_CLUB_MAPS, ...ESPORTS_MAPS];

/** A flag pack's format: `{ format, files: { 'flags/fr.svg': '<svg …>' } }`, JSON so the host compresses it. */
export const FLAG_PACK_FORMAT = 1;

/**
 * A crest pack's format: MARK_PACK_MAGIC, then a header's length (4 bytes, little-endian), the header (UTF-8 JSON,
 * `{ format, files: [[path, type, offset, length], …] }`, offsets from the end of the header) and the files' bytes.
 * Binary: crests are WebP pictures, which neither base64 nor the host's compression would serve smaller.
 */
export const CREST_PACK_FORMAT = 1;
export const MARK_PACK_MAGIC = 'MKP1';

// A nation's flag goes with its confederation's, as the nation theatres group them (teams.js SCOPES: Asia's holds the OFC).
const REGION_OF = Object.freeze({
  UEFA: 'europe', CONMEBOL: 'south-america', CAF: 'africa', AFC: 'asia', OFC: 'asia', CONCACAF: 'north-america',
});
/** The flag packs' regions, in the order a world map asks for them. */
export const FLAG_REGIONS = Object.freeze(['europe', 'africa', 'asia', 'north-america', 'south-america']);

let flagIndex = null; // flag file ('flags/fr.svg', 'flags-symbols/pt-field.svg') → pack name ('europe', 'europe-old')

/**
 * Every flag file in a pack → its pack's name: a nation's flag in its region's, and a flag of another day (one a shape
 * flew before today's, a federation of the day's, a nation of the past's: teams.js HISTORIC_NATIONS) in its region's
 * `-old` one, so a season of today asks for none of them. A file that is both is today's. A separated emblem and its
 * field go with their flag. A flag of no nation (none yet) is in no pack: it loads from its own file.
 */
function packsOfFlags() {
  if (flagIndex) return flagIndex;
  const shapeOf = new Map(); // a flag of another day → the shape that flew it
  for (const [shape, periods] of Object.entries(FLAGS_OF_THE_DAY)) for (const { flagId } of periods) shapeOf.set(flagId, shape);
  for (const { shape, flagId } of NAMES_OF_THE_DAY) if (!NATIONS[flagId] && !shapeOf.has(flagId)) shapeOf.set(flagId, shape);
  const packOf = new Map(); // flag code → pack name
  for (const [flagId, code] of Object.entries(FLAG_CODES)) {
    const nation = NATIONS[flagId] ? flagId : flagId === GREAT_BRITAIN.flagId ? '826' : shapeOf.get(flagId);
    const region = REGION_OF[NATIONS[nation]?.[2]];
    if (!region) continue;
    const today = nation === flagId ? !HISTORIC_NATIONS.includes(flagId) : flagId === GREAT_BRITAIN.flagId;
    if (today || !packOf.has(code)) packOf.set(code, today ? region : `${region}-old`);
  }
  flagIndex = new Map();
  for (const [code, name] of packOf) {
    flagIndex.set(`flags/${code}.svg`, name);
    const symbol = FLAG_SYMBOLS[code];
    if (symbol) {
      flagIndex.set(symbol.fieldFile, name);
      flagIndex.set(symbol.symbolFile, name);
    }
  }
  return flagIndex;
}

/** The flag pack holding flag file `file` ('flags/fr.svg', 'flags-symbols/pt-field.svg'), or null for none. */
export const flagPackOf = file => packsOfFlags().get(file) ?? null;

/** Every flag pack → its files, sorted (the build's). */
export function flagPackFiles() {
  const packs = new Map();
  for (const [file, name] of [...packsOfFlags()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (!packs.has(name)) packs.set(name, []);
    packs.get(name).push(file);
  }
  return packs;
}

/** A flag pack's path in dist/ ('marks/flags-europe.json'). */
export const flagPackPath = name => `${MARKS_DIR}/flags-${name}.json`;

/**
 * Today's country maps: each country's (domestic.js), and the map of its top clubs alone where the build drew one
 * (`builtCut`, public/domestic/<id>c20.json), which a game of that many clubs, or of a smaller count its index entry lists
 * (`cutsFromBuilt`), plays on (clubSplit.js mapFileId).
 */
export const todaysCountryMaps = () => DOMESTIC.flatMap(entry => (entry.builtCut
  ? [entry.id, splitMapId(entry.id, entry.builtCut)] : [entry.id]));

let crestMaps = null;

/**
 * The club maps with a crest pack: every shipped map (todaysCountryMaps, domesticSeasons.js, europeMaps.js,
 * clubMaps.js) but those kept only for the campaigns saved on them (europeMaps.js `replacedBy`), whose crests load file
 * by file.
 */
export function crestPackMaps() {
  crestMaps ||= new Set([
    ...todaysCountryMaps(),
    ...DOMESTIC_SEASON_ROWS.flatMap(([, year, maps]) => maps.map(([country]) => `${country}y${year}`)),
    ...[...EUROPE_MAPS, ...CLUB_MAPS].filter(entry => !entry.replacedBy).map(entry => entry.id),
  ]);
  return crestMaps;
}

/** Whether club map `mapId` (a map file's id: clubSplit.js mapFileId) has a crest pack. */
export const hasCrestPack = mapId => crestPackMaps().has(mapId);

/** The crest pack of club map `mapId` (a map file's id), as a path in dist/ ('marks/crests-826.bin'). */
export const crestPackPath = mapId => `${MARKS_DIR}/crests-${mapId}.bin`;

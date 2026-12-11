// The maps the esports' clubs play on (docs/design/esports-clubs.md): for each esport (src/data/esportsClubMaps.js), one
// world map for the built-in season's clubs and one for each earlier season with clubs, every club on land in its org's
// home country (scripts/data/esports-org-homes.json, scripts/lib/esports-homes.mjs), by the Europe maps' rules
// (scripts/build-europe-maps.mjs buildMap): a country's only club holds all of it, several share it along its
// administrative borders (scripts/lib/admin-levels.mjs), a country with no club is not on the map and stays grey.
//
// Usage:
//   node scripts/build-esports-maps.mjs [--only=counter-strike,cs2019 | --index] [--check | --dry-run] [--boundaries=<dir>]
//     --only        build these sports' maps (a sport id) or these maps (a map id); the index keeps the others' entries
//     --index       build no map: write the index and attribution from the maps on disk
//     --check       rebuild offline from the caches and compare every output byte for byte
//     --dry-run     build and verify (downloading boundaries as needed) but write nothing
//     --boundaries  the boundary cache (default data-src/boundaries)
//
// Inputs:  each esport's built-in clubs (src/data/clubs.<sport>.js) and each earlier season's (public/<sport>/<id>.json,
//          those its listing names), each club's `org` placed by scripts/data/esports-org-homes.json; geoBoundaries
//          gbOpen layers and the game's world map public/countries-50m.json, as the Europe maps.
// Outputs: public/domestic/<map id>.json, public/domestic/ATTRIBUTION-esports.txt and src/data/esportsMaps.js.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { buildMap, dedupeLayers } from './build-europe-maps.mjs';
import { createBoundarySource, GB_CITATION } from './lib/domestic-boundaries.mjs';
import { HOMES_FILE, homeOf, readHomes } from './lib/esports-homes.mjs';
import { ESPORTS, esportsMapId } from '../src/data/esportsClubMaps.js';
import { BUILT_IN_COUNTER_STRIKE_SEASONS } from '../src/data/counterStrikeSeasons.js';
import { BUILT_IN_ROCKET_LEAGUE_SEASONS } from '../src/data/rocketLeagueSeasons.js';
import { BUILT_IN_VALORANT_SEASONS } from '../src/data/valorantSeasons.js';
import { BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS } from '../src/data/leagueOfLegendsSeasons.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outFile = id => path.join(root, `public/domestic/${id}.json`);
const attributionFile = path.join(root, 'public/domestic/ATTRIBUTION-esports.txt');
const indexFile = path.join(root, 'src/data/esportsMaps.js');
const cacheDir = path.join(root, 'data-src/boundaries');
const worldFile = path.join(root, 'public/countries-50m.json');
const clubsModule = sport => path.join(root, `src/data/clubs.${sport}.js`);
const seasonFile = (sport, id) => path.join(root, `public/${sport}/${id}.json`);
const MAP_NAME = 'World';

// Each esport's earlier seasons, as its listing names them (a season's `map` is esportsMapId(sport, year)).
const LISTINGS = {
  'counter-strike': BUILT_IN_COUNTER_STRIKE_SEASONS,
  'rocket-league': BUILT_IN_ROCKET_LEAGUE_SEASONS,
  valorant: BUILT_IN_VALORANT_SEASONS,
  'league-of-legends': BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS,
};

/** Strongest first, as the clubs modules and season files list them; level clubs by name. */
const strongestFirst = clubs => [...clubs].sort((a, b) => b.str - a.str || a.name.localeCompare(b.name, 'en'));

/**
 * The maps to build: per esport, its built-in season's clubs (when it has any) and each earlier season's with clubs.
 * A club stands at its org's home for that sport and season (homeOf), on that home's country: its `country` must say so.
 */
async function mapSpecs(homes) {
  const specs = [];
  for (const sport of ESPORTS) {
    const fields = [];
    const builtIn = existsSync(clubsModule(sport)) ? (await import(pathToFileURL(clubsModule(sport)).href)).CLUBS ?? [] : [];
    if (builtIn.length) fields.push({ id: esportsMapId(sport, null), seasons: null, year: null, clubs: builtIn });
    for (const season of LISTINGS[sport]) {
      if (!existsSync(seasonFile(sport, season.id))) continue;
      const set = JSON.parse(await readFile(seasonFile(sport, season.id), 'utf8'));
      if (!set.clubs?.length) continue;
      const id = esportsMapId(sport, season.year);
      if (set.map !== id) throw new Error(`${season.id}: its map is ${JSON.stringify(set.map)}, not ${id}`);
      fields.push({ id, seasons: [season.id], year: season.year, clubs: set.clubs });
    }
    for (const field of fields) {
      const clubs = strongestFirst(field.clubs).map(club => {
        const place = homeOf(homes, club.org, sport, field.year);
        if (!place) throw new Error(`${field.id}: no home for ${club.id} (${club.name}, org ${JSON.stringify(club.org)}) in ${HOMES_FILE}`);
        if (club.country !== place.country) throw new Error(`${field.id}: ${club.name}'s country ${club.country} is not its home's, ${place.country}`);
        return { id: club.id, name: club.name, city: place.city, home: place.home, shape: place.country };
      });
      specs.push({ id: field.id, sport, league: `Top ${clubs.length}`, name: MAP_NAME, seasons: field.seasons,
        years: field.year == null ? [] : [field.year], clubs, apartGrounds: true });
    }
  }
  return specs;
}

/** The index entry a map's file gives (a map not built in this run). */
const entryOf = doc => ({ id: doc.id, sport: doc.sport, league: doc.league, name: doc.name, ...(doc.seasons ? { seasons: doc.seasons } : {}),
  clubs: doc.clubs.length, sections: doc.clubs.length, countries: doc.hosts.length, version: doc.version });

function indexModule(entries) {
  return `// GENERATED by scripts/build-esports-maps.mjs from public/domestic/<map id>.json; do not edit.
// The maps the esports' clubs play on (docs/design/esports-clubs.md): each a world map of one season's clubs, every club on
// land in its org's home country, a country shared among its clubs along its administrative borders, a country with no
// club grey. The built-in season's map has no \`seasons\`; an earlier season's lists that season alone, and the season's
// listing names it (\`map\`, src/data/esportsClubMaps.js esportsMapId). The loader fetches public/domestic/<id>.json.
// { id, sport, league, name, seasons?, clubs, sections, countries, version, top: three strongest clubs }

export const ESPORTS_MAPS = [
${entries.map(entry => `  ${JSON.stringify(entry)},`).join('\n')}
];
`;
}

function attributionText(entries, docs) {
  const lines = [
    'Esports club maps (public/domestic/<map id>.json, as src/data/esportsMaps.js lists them)',
    'Generated by scripts/build-esports-maps.mjs; do not edit.',
    '',
    `Maps: ${entries.map(entry => entry.version).join(', ')}`,
    '',
    "Each country's outline is the game's world map (public/countries-50m.json: world-atlas 2.0.2, ISC; Natural Earth 1:50m,",
    'public domain). Borders between clubs inside a country are derived (dissolved, simplified, quantized) from the',
    'administrative boundary layers below (scripts/lib/admin-levels.mjs). Each layer keeps its own licence.',
    '',
    'geoBoundaries (https://www.geoboundaries.org), gbOpen release, each file pinned to the commit in its URL:',
    `  ${GB_CITATION}`,
    `Club homes: ${HOMES_FILE}, each org's base, each line naming its source: Wikipedia's articles in English and other`,
    '  languages (CC BY-SA 4.0), Wikidata (CC0), the stats sites a line names (vlr.gg, gol.gg), or the players\' country where',
    '  no base is recorded; city points from the city\'s Wikipedia article or GeoNames (CC BY 4.0).',
  ];
  for (const layer of dedupeLayers(docs.flatMap(doc => doc.boundaries.layers))) {
    lines.push('', `${layer.iso3} ${layer.level}${layer.use === 'grouping' ? ' (only groups the units into regions)' : ''}`);
    lines.push(`  Source: ${layer.source}${layer.year ? ` (${layer.year})` : ''}`);
    lines.push(`  Licence: ${layer.license}`);
    lines.push(`  File: ${layer.url}`);
  }
  return `${lines.join('\n')}\n`;
}

async function main() {
  const argv = process.argv.slice(2), args = new Set(argv);
  const check = args.has('--check'), dryRun = args.has('--dry-run');
  const only = args.has('--index') ? [] : argv.find(a => a.startsWith('--only='))?.slice('--only='.length).split(',') ?? null;
  const boundaries = argv.find(a => a.startsWith('--boundaries='))?.slice('--boundaries='.length);
  const log = line => console.log(line);
  const started = Date.now();
  const source = createBoundarySource({ cacheDir: boundaries ? path.resolve(boundaries) : cacheDir, worldFile, offline: check, log });
  const homes = await readHomes(root);
  const specs = await mapSpecs(homes);
  const unknown = only?.filter(id => !ESPORTS.includes(id) && !specs.some(spec => spec.id === id));
  if (unknown?.length) throw new Error(`Unknown sports or maps: ${unknown.join(', ')}`);
  const wanted = spec => !only || only.includes(spec.id) || only.includes(spec.sport);
  const previous = existsSync(indexFile) ? (await import(pathToFileURL(indexFile).href)).ESPORTS_MAPS : [];
  const countries = new Map(), splits = new Map(), outputs = new Map(), built = new Map();
  for (const spec of specs) {
    if (!wanted(spec)) continue;
    log(`${spec.id}: ${spec.clubs.length} clubs${spec.seasons ? ` of ${spec.seasons.join(', ')}` : ''}`);
    const { doc, file, text } = await buildMap({ source, spec, countries, splits, log });
    built.set(spec.id, { doc, entry: { ...entryOf(doc), top: spec.clubs.slice(0, 3).map(club => club.name) } });
    outputs.set(file, text);
  }
  const entries = [];
  for (const spec of specs) {
    const made = built.get(spec.id)?.entry;
    if (made) { entries.push(made); continue; }
    const kept = !args.has('--index') && previous.find(entry => entry.id === spec.id);
    if (kept) { entries.push(kept); continue; }
    if (!existsSync(outFile(spec.id))) throw new Error(`${spec.id} has no map yet: build it (--only=${spec.id})`);
    entries.push({ ...entryOf(JSON.parse(await readFile(outFile(spec.id), 'utf8'))), top: spec.clubs.slice(0, 3).map(club => club.name) });
  }
  outputs.set(indexFile, indexModule(entries));
  const docs = [];
  for (const entry of entries) docs.push(built.get(entry.id)?.doc ?? JSON.parse(await readFile(outFile(entry.id), 'utf8')));
  outputs.set(attributionFile, attributionText(entries, docs));
  if (check) {
    const differs = [];
    for (const [file, text] of outputs) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    }
    if (differs.length) {
      for (const file of differs) console.error(`differs: ${file}`);
      process.exit(1);
    }
    log(`Verified ${built.size} esports maps, their index and attribution byte for byte in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  } else if (!dryRun) {
    for (const [file, text] of outputs) await writeFile(file, text);
    log(`Wrote ${built.size} esports maps, their index and attribution in ${((Date.now() - started) / 1000).toFixed(1)} s.`);
  }
}

await main();

// Read World Football Elo for the football seasons whose Elo no other facts hold (docs/design/football-years.md,
// "Every nation, one scale"):
//
//   npm run sync:football-norms                 writes scripts/data/football-norms/elo.json
//   npm run sync:football-norms -- --check      computes and compares it byte for byte, writes nothing
//   npm run sync:football-norms -- --data=<dir> the downloaded results elsewhere (default data-src/)
//
// The results (martj42's, CC0) are a file in data-src/martj42-results/ pinned by SHA-256 in
// scripts/data/football-norms.json, the same commit the fills and the national-team seasons read, and the sync stops on
// any other. Each season's Elo is computed on its ratings date (the manifest's `seasons`) by the formula and levels the
// fills use (scripts/sync-football-fills.mjs), so the World Cups' seasons and the CM and SWOS databases' stand on the same
// footing as the EA seasons and the national-team seasons, whose Elo their own facts hold.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { eloOn, resultRows } from './lib/football-elo.mjs';
import { csvRows } from './lib/world-cup-facts.mjs';
import { seasonElo } from './lib/national-team-facts.mjs';
import { confederationResolver, interConfederationMatches, seasonEloWithLevels } from './lib/confederation-levels.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MANIFEST = path.join(root, 'scripts/data/football-norms.json');
const OUT = path.join(root, 'scripts/data/football-norms');

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    const [, key, value] = /^--([a-z]+)(?:=(.*))?$/s.exec(arg) || [];
    if (key === 'check' && value === undefined) args.check = true;
    else if (key === 'data' && value) args.data = value;
    else throw new Error(`Unknown option ${arg}`);
  }
  return args;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** A pinned file's text, after checking it is the pinned one. */
async function pinned(dataDir, folder, file, where) {
  const at = path.join(dataDir, folder, file.name);
  if (!existsSync(at)) throw new Error(`${at} is missing: download ${where} into data-src/${folder}/`);
  const bytes = await readFile(at);
  const digest = sha256(bytes);
  if (digest !== file.sha256 || bytes.length !== file.bytes) {
    throw new Error(`${at} is not the pinned file (SHA-256 ${digest}, ${bytes.length} bytes); see scripts/data/football-norms.json`);
  }
  return bytes.toString('utf8');
}

/** JSON with each row of a table of rows on one line, as the other facts files are written. */
function factsText(value) {
  const lines = JSON.stringify(value, (key, v) => (Array.isArray(v) && v.length && v.every(Array.isArray)
    ? v.map(row => `\u0000${JSON.stringify(row)}`) : v), 2);
  return `${lines.replace(/"\\u0000((?:[^"\\]|\\.)*)"/g, (_, row) => JSON.parse(`"${row}"`))}\n`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
  const dataDir = path.resolve(args.data ?? path.join(root, 'data-src'));
  const { results } = manifest.sources;
  const matches = resultRows(csvRows(await pinned(dataDir, results.folder, results.files[0], `${results.download}${results.files[0].name}`)));
  const dates = [...new Set(manifest.seasons.map(season => season.date))];
  const snapshots = eloOn(matches, dates, manifest.elo);
  const table = JSON.parse(await readFile(path.join(root, manifest.levels.table), 'utf8'));
  const confederationOf = confederationResolver(table);
  const inter = interConfederationMatches(matches, manifest.elo, confederationOf);
  const levels = { years: manifest.levels.years, prior: manifest.levels.prior, reference: manifest.levels.reference };
  const elo = Object.fromEntries(manifest.seasons.map(season => [season.id, seasonEloWithLevels(
    seasonElo(snapshots[season.date], season.date, manifest.elo.activeYears),
    { snapshot: snapshots[season.date], inter, levels, confederations: table.confederations, confederationOf })]));
  const file = path.join(OUT, 'elo.json');
  const text = factsText({
    about: 'Each season\'s World Football Elo on its ratings date (scripts/data/football-norms.json `seasons`), computed from martj42\'s '
      + 'results (CC0) by the formula eloratings.net publishes: every team that played in the four years before, [results name, Elo, '
      + 'rank, confederation]; its confederation levels (scripts/lib/confederation-levels.mjs: [confederation, level, standard '
      + 'error, matches]) and the best levelled Elo. The seasons whose Elo no other facts hold: the World Cups\' and the CM and SWOS '
      + 'databases\'. Written by scripts/sync-football-norms.mjs.',
    seasons: elo,
  });
  for (const season of manifest.seasons) {
    const { date, ratings, best, levelledBest, levels: found } = elo[season.id];
    console.log(`${season.id}: Elo of ${date}, ${ratings.length} active, best ${best.team} ${best.elo}, levelled ${levelledBest.team} ${levelledBest.elo}; `
      + `levels ${found.confederations.map(([c, level]) => `${c} ${level}`).join(', ')}`);
  }
  if (args.check) {
    const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
    if (current !== text) throw new Error(`Check failed: ${path.relative(root, file)} differs from what the sync writes`);
    console.log('Check only, nothing written: scripts/data/football-norms/elo.json rebuilds byte for byte');
    return;
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(file, text);
  console.log(`Wrote ${manifest.seasons.length} seasons' Elo to scripts/data/football-norms/elo.json`);
}

main().catch(error => {
  console.error(`sync-football-norms: ${error.message}`);
  process.exitCode = 1;
});

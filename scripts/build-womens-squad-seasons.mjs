// Build women's football's squad seasons (docs/design/womens-football.md, "Squad seasons"):
//
//   npm run build:womens-squad-seasons              writes public/womens-football/wsq-<year>.json for each season of
//                                                    scripts/data/womens-squad-seasons.json, their credits
//                                                    (public/womens-football/ATTRIBUTION-squads.txt),
//                                                    src/data/womensFootballSeasons.js and
//                                                    docs/design/womens-squad-seasons-audit.json
//   npm run build:womens-squad-seasons -- --check   builds and compares every output byte for byte, writes nothing
//
// Each season is built from the committed facts (scripts/data/womens-squad-seasons/, written by npm run
// sync:womens-squad-seasons from the pinned sources) and the manifest's constants alone
// (scripts/lib/womens-squad-seasons.mjs), so it rebuilds byte for byte offline. The listing also names EA's women's
// seasons and the computed tournament seasons, read from their committed files.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { attributionText, buildSquadSeason, samePeople, tournamentUsage } from './lib/womens-squad-seasons.mjs';
import { committedSeasons } from './lib/football-seasons-listing.mjs';
import { eaWomensSeasonIds, womensSeasonsModule, womensTournamentSeasonIds } from './lib/womens-seasons-listing.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    if (arg === '--check') args.check = true;
    else throw new Error(`Unknown option ${arg}`);
  }
  return args;
}

/** Every season's inputs, read from the committed facts: `{ manifest, tournamentManifest, tournaments, usage, elo, people }`. */
export async function squadInputs(base = root) {
  const read = async file => JSON.parse(await readFile(path.join(base, file), 'utf8'));
  const manifest = await read('scripts/data/womens-squad-seasons.json');
  const tournamentManifest = await read('scripts/data/womens-tournament-seasons.json');
  const dir = 'scripts/data/womens-squad-seasons/squads';
  const files = (await readdir(path.join(base, dir))).filter(file => file.endsWith('.json')).sort();
  const tournaments = await Promise.all(files.map(file => read(`${dir}/${file}`)));
  const keys = new Set(manifest.sources.wikipedia.pages.map(page => page.key));
  if (tournaments.length !== keys.size || tournaments.some(t => !keys.has(t.key))) throw new Error(`${dir} does not hold exactly the manifest's pages: run npm run sync:womens-squad-seasons`);
  const { about, ...minutes } = manifest.sources.minutes;
  const facts = {};
  for (const [key, file] of Object.entries(minutes)) facts[key] = await read(file);
  const names = tournamentManifest.names.results ?? {};
  const usage = tournamentUsage(facts, team => names[team] ?? team);
  const elo = (await read('scripts/data/womens-squad-seasons/elo.json')).seasons;
  return { manifest, tournamentManifest, tournaments, usage, elo, people: samePeople(tournaments, manifest.people.same) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { manifest, tournamentManifest, tournaments, usage, elo, people } = await squadInputs();
  const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
  const ea = await read('scripts/data/ea-women-seasons.json');
  const results = [];
  for (let year = manifest.seasons.first; year <= manifest.seasons.last; year++) {
    if (!elo[year]) throw new Error(`elo.json has no season ${year}: run npm run sync:womens-squad-seasons`);
    const result = buildSquadSeason(year, { tournaments, usage, elo: elo[year], results: tournamentManifest.sources.results, people }, manifest);
    results.push(result);
    const { doc, audit } = result;
    const top = audit.nations.slice(0, 3).map(nation => `${nation.name} ${nation.T}`).join(', ');
    console.log(`${doc.id} ${doc.season}: ${doc.coverage.nations} nations (${doc.coverage.completeXIs} natural XIs), ${doc.coverage.clubs} clubs`
      + `${audit.clubsLeftOut ? ` (${audit.clubsLeftOut} left out)` : ''}, team share ${audit.teamShare}; ${top}; ${Math.round(Buffer.byteLength(result.text) / 1024)} KB`);
  }
  const dir = path.join(root, 'public/womens-football');
  const listed = [...await committedSeasons(dir, eaWomensSeasonIds(ea)), ...await committedSeasons(dir, womensTournamentSeasonIds(tournamentManifest)),
    ...results.map(result => result.doc)];
  const audit = {
    generatedBy: 'scripts/build-womens-squad-seasons.mjs', retrieved: manifest.retrieved, decided: manifest.decided,
    strength: manifest.strength, method: manifest.method, nations: manifest.nations, clubs: { ...manifest.clubs, aliases: undefined, ids: undefined },
    seasons: results.map(result => result.audit),
  };
  const outputs = new Map([
    ...results.map(({ doc, text }) => [path.join(dir, `${doc.id}.json`), text]),
    [path.join(root, 'public/womens-football/ATTRIBUTION-squads.txt'), attributionText(manifest, results.map(result => result.doc), tournamentManifest)],
    [path.join(root, 'src/data/womensFootballSeasons.js'), womensSeasonsModule(listed, { ea, computed: tournamentManifest, squads: manifest })],
    [path.join(root, 'docs/design/womens-squad-seasons-audit.json'), `${JSON.stringify(audit, null, 2)}\n`],
  ]);
  if (args.check) {
    const differs = [];
    for (const [file, text] of outputs) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    }
    if (differs.length) throw new Error(`Check failed, these differ from what the build writes: ${differs.join(', ')}`);
    console.log(`Check only, nothing written: ${outputs.size} files rebuild byte for byte`);
    return;
  }
  await mkdir(dir, { recursive: true });
  for (const [file, text] of outputs) await writeFile(file, text);
  console.log(`Wrote ${results.length} seasons to public/womens-football/, src/data/womensFootballSeasons.js and docs/design/womens-squad-seasons-audit.json`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`build-womens-squad-seasons: ${error.message}`);
    process.exitCode = 1;
  });
}

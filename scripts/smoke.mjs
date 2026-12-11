// Headless smoke test: boots the real app under jsdom, plays a campaign to a
// champion, and asserts the invariants that matter (land conserved, one survivor,
// spoils collected). Run with `npm run smoke`.

import { readFile, readdir, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { DOMESTIC } from '../src/data/domestic.js';
import { nationPriority } from '../src/data/domesticTiers.js';
import { europeMapOf } from '../src/data/domesticScope.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const publicDir = path.join(root, 'public');
const outDir = path.join(root, 'node_modules', `.smoke-${process.pid}`);
const startedAt = Date.now();
// `--scenarios=<text>` runs only the campaign, resume, label and manager scenarios whose
// names contain the text (any case), skipping the fixed checks between them.
const scenarioFilter = process.argv.find(arg => arg.startsWith('--scenarios='))?.slice('--scenarios='.length).toLowerCase();
const fixedChecks = scenarioFilter == null;
const wanted = scenario => fixedChecks || scenario.name.toLowerCase().includes(scenarioFilter);
// A country campaign on its own map; the duel run also exercises the setup flow.
const ENGLAND = { layer: 'clubs', clubScope: 'domestic:826' };
// Fewer clubs than sections: each Fiji club starts on a group of islands and districts.
const FIJI = { layer: 'clubs', clubScope: 'domestic:242' };
// Basketball clubs: the 30 NBA franchises on their own map of the USA and Canada.
const NBA = { sport: 'basketball', layer: 'clubs', clubScope: 'domestic:nba' };
// And the EuroLeague's 20 clubs on their map of Europe, under the EuroLeague's rules.
const EUROLEAGUE = { sport: 'basketball', layer: 'clubs', clubScope: 'domestic:euroleague' };
// American football: the 32 NFL franchises on their own map of the USA, clubs only.
const NFL = { sport: 'american-football', layer: 'clubs', clubScope: 'domestic:nfl' };
// College football: the 138 FBS schools on their own map of the USA, schools only.
const FBS = { sport: 'college-football', layer: 'clubs', clubScope: 'domestic:cfb' };
// Baseball clubs: the 30 MLB clubs on their own map of the USA and Canada.
const MLB = { sport: 'baseball', layer: 'clubs', clubScope: 'domestic:mlb' };
// Ice hockey clubs: the 32 NHL clubs on their own map of the USA and Canada.
const NHL = { sport: 'hockey', layer: 'clubs', clubScope: 'domestic:nhl' };
// Rugby league clubs: the 17 NRL clubs on their own map of Australia and New Zealand, chosen on Rugby's card beside union's
// European clubs.
const NRL = { sport: 'rugby-league', layer: 'clubs', clubScope: 'domestic:nrl' };
// Spain's map cut to its 20 strongest clubs (src/engine/clubSplit.js): chosen as Spain, then Top 20 beside it.
const SPAIN_20 = { layer: 'clubs', clubScope: 'domestic:724c20', clubCount: 20 };
// Football clubs: Europe's strongest, each on land in its own country.
// Today's maps, by the index: the built-in season's field by results (eu124b2027).
const TOP = { layer: 'clubs', clubScope: `domestic:${europeMapOf('all').id}` };
const ELITE = { layer: 'clubs', clubScope: `domestic:${europeMapOf('elite').id}` };

const SCENARIOS = [
  { name: 'South America · duel · ticker', scope: 'CONMEBOL', pacing: 'duel', resolution: 'ticker' },
  { name: 'South America · blitz · instant', scope: 'CONMEBOL', pacing: 'blitz', resolution: 'instant' },
  { name: 'N. & C. America · chaos · instant', scope: 'CONCACAF', pacing: 'chaos', resolution: 'instant' },
  // Basketball's smallest continent: South America, with two real sides, is not offered (src/data/scopes.js).
  { name: 'BASKETBALL · N. & C. America · duel · ticker', sport: 'basketball', scope: 'CONCACAF', pacing: 'duel', resolution: 'ticker' },
  { name: 'BASKETBALL · Europe · blitz · instant', sport: 'basketball', scope: 'UEFA', pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · Elite 32 · blitz · instant', ...ELITE, pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · Top 124 · duel · ticker', ...TOP, pacing: 'duel', resolution: 'ticker' },
  { name: 'CLUBS · NBA · chaos · instant', ...NBA, pacing: 'chaos', resolution: 'instant' },
  { name: 'CLUBS · EuroLeague · duel · ticker', ...EUROLEAGUE, pacing: 'duel', resolution: 'ticker' },
  { name: 'BASKETBALL · EuroBasket · duel · instant', sport: 'basketball', scope: 'eurobasket', pacing: 'duel', resolution: 'instant' },
  { name: 'DOMESTIC · England top clubs · duel · instant', ...ENGLAND, pacing: 'duel', resolution: 'instant', setupChecks: true },
  { name: 'DOMESTIC · England top clubs · blitz · instant', ...ENGLAND, pacing: 'blitz', resolution: 'instant' },
  { name: 'DOMESTIC · Fiji top clubs · duel · instant', ...FIJI, pacing: 'duel', resolution: 'instant' },
  { name: 'CLUBS · NFL · duel · ticker', ...NFL, pacing: 'duel', resolution: 'ticker' },
  { name: 'CLUBS · MLB · duel · ticker', ...MLB, pacing: 'duel', resolution: 'ticker' },
  { name: 'BASEBALL · N. & C. America · blitz · instant', sport: 'baseball', scope: 'CONCACAF', pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · NHL · duel · ticker', ...NHL, pacing: 'duel', resolution: 'ticker' },
  { name: 'ICE HOCKEY · Europe · blitz · instant', sport: 'hockey', scope: 'UEFA', pacing: 'blitz', resolution: 'instant' },
  { name: "WOMEN'S FOOTBALL · Europe · duel · ticker", sport: 'womens-football', scope: 'UEFA', pacing: 'duel', resolution: 'ticker' },
  { name: "WOMEN'S CLUBS · NWSL · blitz · instant", sport: 'womens-football', layer: 'clubs', clubScope: 'domestic:nwsl', pacing: 'blitz', resolution: 'instant' },
  { name: "WOMEN'S CLUBS · Elite 32 · duel · instant", sport: 'womens-football', layer: 'clubs', clubScope: 'domestic:weu32', pacing: 'duel', resolution: 'instant' },
  { name: 'TENNIS · Europe · duel · ticker', sport: 'tennis', scope: 'UEFA', pacing: 'duel', resolution: 'ticker' },
  { name: "WOMEN'S TENNIS · World · blitz · instant", sport: 'womens-tennis', scope: 'world', pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · NRL · duel · ticker', ...NRL, pacing: 'duel', resolution: 'ticker' },
  // Rugby's nations are union's: rugby league's are no longer set up.
  { name: 'RUGBY · Asia & Oceania · blitz · instant', sport: 'rugby-union', scope: 'AFC', pacing: 'blitz', resolution: 'instant' },
  { name: 'ROCKET LEAGUE · Europe · duel · ticker', sport: 'rocket-league', scope: 'UEFA', pacing: 'duel', resolution: 'ticker' },
  { name: 'COUNTER-STRIKE · World · blitz · instant', sport: 'counter-strike', scope: 'world', pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · FBS · duel · ticker', ...FBS, pacing: 'duel', resolution: 'ticker' },
  { name: 'VALORANT · Europe · duel · ticker', sport: 'valorant', scope: 'UEFA', pacing: 'duel', resolution: 'ticker' },
  { name: 'LEAGUE OF LEGENDS · World · blitz · instant', sport: 'league-of-legends', scope: 'world', pacing: 'blitz', resolution: 'instant' },
  { name: 'RUGBY · Six Nations · duel · instant', sport: 'rugby-union', scope: 'six-nations', pacing: 'duel', resolution: 'instant' },
  { name: 'RUGBY CLUBS · European clubs · blitz · instant', sport: 'rugby-union', layer: 'clubs', clubScope: 'domestic:rugbyeurope', pacing: 'blitz',
    resolution: 'instant' },
  // Last, so the indices above keep their meaning.
  { name: 'DOMESTIC · Spain top 20 clubs (cut) · blitz · instant', ...SPAIN_20, pacing: 'blitz', resolution: 'instant' },
];

const RESUME_SCENARIOS = [
  { name: 'World war · blitz · instant', scope: 'world', pacing: 'blitz', resolution: 'instant', expectedField: 173 },
  { name: 'BASKETBALL · N. & C. America · blitz · instant', sport: 'basketball', scope: 'CONCACAF', pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · Elite 32 · blitz · instant', ...ELITE, pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · NBA · chaos · instant', ...NBA, pacing: 'chaos', resolution: 'instant' },
  { name: 'CLUBS · EuroLeague · blitz · instant', ...EUROLEAGUE, pacing: 'blitz', resolution: 'instant' },
  { name: 'DOMESTIC · England top clubs · duel · instant', ...ENGLAND, pacing: 'duel', resolution: 'instant', finish: true },
  { name: 'DOMESTIC · Fiji top clubs · chaos · instant', ...FIJI, pacing: 'chaos', resolution: 'instant', finish: true },
  { name: 'CLUBS · NFL · blitz · instant', ...NFL, pacing: 'blitz', resolution: 'instant' },
  { name: 'CLUBS · MLB · chaos · instant', ...MLB, pacing: 'chaos', resolution: 'instant' },
  { name: 'CLUBS · FBS · blitz · instant', ...FBS, pacing: 'blitz', resolution: 'instant' },
  { name: 'DOMESTIC · Spain top 20 clubs (cut) · duel · instant', ...SPAIN_20, pacing: 'duel', resolution: 'instant', finish: true },
];

const LABEL_SCENARIOS = [
  { name: 'World nations', scope: 'world' },
  { name: 'European nations', scope: 'UEFA' },
  { name: 'Elite 32 clubs on the map of Europe', ...ELITE },
  { name: 'England top clubs on their own map', ...ENGLAND },
];

// The one manager campaign (PLAN §4.12 task 3): driven only through the primary action, under round robin × You choose.
const MANAGER_SCENARIOS = [
  { name: 'MANAGER · Italy · Europe · duel · ticker · round robin × You choose', sport: 'football', layer: 'nations', scope: 'UEFA',
    pacing: 'duel', resolution: 'ticker', team: '380' },
];

// Focused subsets: `--campaign-only=<i>` runs only SCENARIOS[i], `--resume-only=<i>` only RESUME_SCENARIOS[i] and
// `--manager-only` only the manager campaign; any of them skips every other section (together they run each pick).
// The country scenarios come next to last, so they are `--campaign-only=7` (England duel, with the setup checks), `=8`
// (England blitz), `=9` (Fiji duel) and `--resume-only=4` (England), `=5` (Fiji); the NFL's are `=10` and `=6`, MLB's `=11` and `=7`,
// baseball's nations `=12`, the NHL's `=13`, hockey's nations `=14`, the women's nations `=15` and clubs `=16`, tennis's Davis Cup nations
// `=17`, the NRL's `=18` and rugby union's Asia & Oceania `=19` (counted before Europe's two club maps came in at `=5` and `=6`: add two
// to each), Rocket League's nations `=25`, Counter-Strike's `=26`, college football's FBS schools `=27` and
// `--resume-only=9`, Valorant's nations `=28`, League of Legends' `=29`, rugby union's Six Nations `=30` and its European clubs
// the last, `=31`.
// `--scenarios=<text>` composes with
// these: it narrows whatever they leave.
function onlyIndex(name, list) {
  const arg = process.argv.find(value => value.startsWith(`--${name}=`));
  if (!arg) return null;
  const index = Number(arg.slice(name.length + 3));
  if (!Number.isInteger(index) || index < 0 || index >= list.length) {
    process.stderr.write(`--${name} expects an index from 0 to ${list.length - 1}\n`);
    process.exit(2);
  }
  return index;
}
const campaignOnly = onlyIndex('campaign-only', SCENARIOS);
const resumeOnly = onlyIndex('resume-only', RESUME_SCENARIOS);
const managerOnly = process.argv.includes('--manager-only');
const filtered = campaignOnly !== null || resumeOnly !== null || managerOnly;
const campaignScenarios = filtered ? (campaignOnly === null ? [] : [SCENARIOS[campaignOnly]]) : SCENARIOS;
const resumeScenarios = filtered ? (resumeOnly === null ? [] : [RESUME_SCENARIOS[resumeOnly]]) : RESUME_SCENARIOS;
const managerScenarios = filtered && !managerOnly ? [] : MANAGER_SCENARIOS;

async function bundle() {
  await mkdir(outDir, { recursive: true });
  const outfile = path.join(outDir, 'entry.mjs');
  await build({
    entryPoints: [path.join(root, 'scripts', 'smoke.entry.jsx')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    outfile,
    jsx: 'automatic',
    logLevel: 'silent',
    // jsdom exercises DOM/state, while browser QA verifies CSS and textures.
    loader: { '.css': 'empty' },
    plugins: [{
      name: 'count-empire-label-work-in-tests-only',
      setup(builder) {
        builder.onLoad({ filter: /[\\/]EmpireLabels\.jsx$/ }, async ({ path: sourcePath }) => {
          const source = await readFile(sourcePath, 'utf8');
          const instrumented = source.replace('import { createEmpireLabelEngine }', 'import { createEmpireLabelEngine as realCreateEmpireLabelEngine }');
          if (instrumented === source) throw new Error('EmpireLabels factory import changed; update smoke-only instrumentation');
          return { loader: 'jsx', contents: `${instrumented}\nfunction createEmpireLabelEngine(...args) {
            const engine = realCreateEmpireLabelEngine(...args);
            globalThis.__smokeEmpireLabelWork.engines++;
            const layout = engine.layout.bind(engine);
            return { ...engine, layout(...inputs) {
              globalThis.__smokeEmpireLabelWork.layouts++;
              const { curveRatio, coastalAllowancePx, maxSeaFraction } = inputs[0] || {};
              globalThis.__smokeEmpireLabelWork.policy = { curveRatio, coastalAllowancePx, maxSeaFraction };
              return layout(...inputs);
            } };
          }` };
        });
      },
    }],
    define: {
      'import.meta.env.BASE_URL': '"/"',
      'process.env.NODE_ENV': '"development"',
    },
  });
  return outfile;
}

const publicFiles = new Map();

/**
 * Serve public/ by URL path, as Vite does; anything else is a 404. A scenario
 * may delay or fail a path once (`globalThis.__smokeFetch`) to observe the
 * app's loading and error states; every request is recorded.
 */
async function serveStatic(url) {
  const plan = globalThis.__smokeFetch;
  let rel = null;
  try { rel = decodeURIComponent(new URL(String(url), 'http://localhost/').pathname).replace(/^\/+/, ''); } catch { /* malformed: 404 */ }
  if (rel != null) plan?.requests.push(rel);
  if (plan?.delays[rel]) await new Promise(resolve => setTimeout(resolve, plan.delays[rel]));
  const failed = !!plan?.failures.delete(rel);
  const file = rel == null ? null : path.resolve(publicDir, rel);
  let body = null;
  if (!failed && file?.startsWith(publicDir + path.sep)) {
    if (!publicFiles.has(file)) publicFiles.set(file, readFile(file, 'utf8').catch(() => null));
    body = await publicFiles.get(file);
  }
  const status = failed ? 503 : body == null ? 404 : 200;
  return {
    ok: status === 200, status, url: String(url),
    json: async () => { if (body == null) throw new SyntaxError(`HTTP ${status} for ${url}`); return JSON.parse(body); },
    text: async () => body ?? '',
  };
}

async function installDom() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  // jsdom has no layout engine; squad-panel scrolling still needs its DOM API.
  window.HTMLElement.prototype.scrollIntoView = () => {};

  // The app fetches relative to BASE_URL; serve the real files from disk.
  globalThis.__smokeFetch = { requests: [], delays: {}, failures: new Set() };
  window.fetch = serveStatic;

  const keys = ['window', 'document', 'navigator', 'localStorage', 'fetch', 'requestAnimationFrame', 'cancelAnimationFrame', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'Event', 'MouseEvent', 'getComputedStyle'];
  for (const key of keys) {
    // Node 24 defines some of these as getter-only on globalThis.
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  globalThis.__smokeEmpireLabelWork = { engines: 0, layouts: 0 };
  return dom;
}

/** Report a failure without tripping the console-warning gate below. */
function fail(msg) {
  process.stderr.write(msg + '\n');
}

function check(label, ok, detail) {
  if (!ok) throw new Error(`FAILED: ${label}${detail ? ' — ' + detail : ''}`);
  console.log(`    ok  ${label}`);
}

function checkFlagScope(label, snapshot, { conquered = false, continental = false } = {}) {
  check(`${label}: flags match campaign ownership`, snapshot.correct);
  check(`${label}: uninvolved land has neither flag fills nor flag patterns`, snapshot.neutralCount > 0 && snapshot.neutralHasNoFlags);
  if (continental) check(`${label}: out-of-theatre nations remain neutral`, snapshot.inactiveNations > 0);
  check(`${label}: dependencies follow their participating owner`, snapshot.dependenciesCorrect);
  if (conquered) check(`${label}: eliminated nations retain the conqueror's flag`, snapshot.conqueredCount > 0 && snapshot.conqueredKeepOwnerFlags);
  checkEmpireFlags(label, snapshot.empireFlags);
}

function checkEmpireFlags(label, snapshot) {
  check(`${label}: one shared banner with exact owner artwork per nearby land region`, snapshot.onePatternPerComponent && snapshot.oneBannerPerPattern && snapshot.sharedReferences,
    `${snapshot.patternCount} patterns for ${snapshot.componentCount} regions`);
  check(`${label}: each flag remains local and covers its region`, snapshot.localBounds && snapshot.coversEveryPolygon);
  check(`${label}: flag parts exactly cover owned countries with the right owner`, snapshot.correctOwner && snapshot.exactCountryCoverage);
  check(`${label}: only completely collapsed shapes may have no flag part`, snapshot.unpaintedOwnersHaveNoFillArea);
}

function checkEmpireLabels(label, snapshot) {
  check(`${label}: at most one label per current owner`, snapshot.onePerOwner && snapshot.onlyCurrentOwners);
  check(`${label}: nation names or club codes match live metadata`, snapshot.correctText && snapshot.currentMetadata);
  check(`${label}: labels stay within 9–20 screen pixels (own empire from 6.5) and the viewport`, snapshot.fontSizes && snapshot.withinViewport);
  check(`${label}: every name follows its valid unique quadratic text path`, snapshot.textPathsValid && snapshot.gentleArches);
  check(`${label}: coastal output respects the explicit 10px/22% UI policy`, snapshot.coastalPolicyValid && snapshot.uiPolicyEnabled);
  if (snapshot.geography) check(`${label}: owned anchor, no foreign land and tightly bounded sea spill`, snapshot.geography.valid, snapshot.geography.errors.join('; '));
}

function checkBackdrop(label, backdrop) {
  check(`${label}: neighbouring land is drawn beneath the sections`, backdrop.present && backdrop.drawn && backdrop.beneath && backdrop.ariaHidden,
    JSON.stringify(backdrop));
  check(`${label}: the backdrop is muted, inert and never a territory`, backdrop.muted && backdrop.inert && backdrop.notTerritory, JSON.stringify(backdrop));
}

/**
 * A country map: drawn as its lands (each club's starting sections as one piece), every one held and, in Flags mode,
 * painted in its club's colour with its crest, or its monogram without one.
 */
function checkDomesticMap(label, snapshot) {
  check(`${label}: in Flags mode every land shows its holder's club colour, with its crest or else its monogram, and no flag`, snapshot.correct);
  check(`${label}: every land is held, so none is neutral`, snapshot.neutralCount === 0 && snapshot.lands === snapshot.expectedLands,
    `${snapshot.lands}/${snapshot.expectedLands} lands, ${snapshot.neutralCount} neutral`);
  checkEmpireFlags(label, snapshot.empireFlags);
  checkBackdrop(label, snapshot.backdrop);
}

function checkMapScope(label, snapshot, options) {
  if (snapshot.domestic) checkDomesticMap(label, snapshot);
  else checkFlagScope(label, snapshot, options);
}

/**
 * Football clubs offer every shipped country, grouped apart from the leagues; women's football clubs Europe's two maps
 * and the NWSL's; basketball clubs the NBA's map and the EuroLeague's, American football (clubs only) the NFL's, college football
 * (its schools only) the FBS's, baseball clubs MLB's,
 * hockey clubs the NHL's, and Rugby's clubs union's European clubs and rugby league's NRL, either set up.
 */
function checkTheatres(scenario, theatre) {
  const countries = theatre.options.filter(option => option.value.startsWith('domestic:'));
  if (scenario.layer === 'clubs' && scenario.sport === 'womens-football') {
    check('women\'s clubs play Europe\'s every club, its elite or the NWSL, each on a map of its own', JSON.stringify(theatre.options) === JSON.stringify([
      { value: 'domestic:weu', text: 'Europe · 68 clubs' }, { value: 'domestic:weu32', text: 'Elite 32 · 32 clubs' },
      { value: 'domestic:nwsl', text: 'NWSL · 16 clubs' }]), JSON.stringify(theatre.options));
    return;
  }
  if (scenario.layer === 'clubs' && scenario.sport === 'baseball') {
    check('baseball clubs play only MLB’s own map', JSON.stringify(theatre.options) === JSON.stringify([{ value: 'domestic:mlb', text: 'MLB · 30 clubs' }]),
      JSON.stringify(theatre.options));
    return;
  }
  if (scenario.layer === 'clubs' && scenario.sport === 'hockey') {
    check('hockey clubs play only the NHL’s own map', JSON.stringify(theatre.options) === JSON.stringify([{ value: 'domestic:nhl', text: 'NHL · 32 clubs' }]),
      JSON.stringify(theatre.options));
    return;
  }
  // One Rugby card: its clubs choose union's European clubs or rugby league's NRL (the list is drawn on union, the card's
  // own, before the NRL's map is chosen).
  if (scenario.layer === 'clubs' && (scenario.sport === 'rugby-league' || scenario.sport === 'rugby-union')) {
    check('Rugby’s clubs play union’s European clubs or the NRL, each on its own map', JSON.stringify(theatre.options) === JSON.stringify([
      { value: 'domestic:rugbyeurope', text: 'European clubs · 36 clubs' }, { value: 'domestic:nrl', text: 'NRL · 17 clubs' }]), JSON.stringify(theatre.options));
    return;
  }
  // Rugby union's nations: the world, Europe, the Six Nations, and Asia & Oceania, where New Zealand, Australia, Japan,
  // Fiji, Tonga and Samoa field half a matchday 23 of the rated players.
  if (scenario.layer !== 'clubs' && scenario.sport === 'rugby-union') {
    check('rugby nations offer the world, Europe, the Six Nations and Asia & Oceania', JSON.stringify(theatre.options.map(option => option.value))
      === JSON.stringify(['world', 'UEFA', 'six-nations', 'AFC']), JSON.stringify(theatre.options));
    return;
  }
  if (scenario.sport === 'college-football') {
    check('college football plays only the FBS’s own map', JSON.stringify(theatre.options) === JSON.stringify([{ value: 'domestic:cfb', text: 'FBS · 138 clubs' }]),
      JSON.stringify(theatre.options));
    return;
  }
  if (scenario.sport === 'american-football') {
    check('American football plays only the NFL’s own map', JSON.stringify(theatre.options) === JSON.stringify([{ value: 'domestic:nfl', text: 'NFL · 32 clubs' }]),
      JSON.stringify(theatre.options));
    return;
  }
  if (scenario.layer === 'clubs' && scenario.sport === 'basketball') {
    check('basketball clubs play the NBA’s own map and the EuroLeague’s', JSON.stringify(theatre.options) === JSON.stringify([
      { value: 'domestic:nba', text: 'NBA · 30 clubs' }, { value: 'domestic:euroleague', text: 'EuroLeague · 20 clubs' }]), JSON.stringify(theatre.options));
    return;
  }
  if (scenario.layer !== 'clubs' || (scenario.sport || 'football') !== 'football') {
    check('only football clubs offer single-country theatres', countries.length === 0, countries.map(option => option.text).join(', '));
    return;
  }
  const europe = theatre.groups.find(group => group.label === 'Europe');
  const domestic = theatre.groups.find(group => group.label === 'One country · top clubs');
  const expected = DOMESTIC.slice().sort((a, b) => nationPriority(a.id) - nationPriority(b.id))
    .map(entry => ({ value: `domestic:${entry.id}`, text: `${entry.name} · ${entry.clubs} clubs` }));
  check('Europe offers its strongest clubs and its elite, and no single league', JSON.stringify(europe?.options) === JSON.stringify([
    { value: TOP.clubScope, text: 'Top 124 · 124 clubs' }, { value: ELITE.clubScope, text: 'Elite 32 · 32 clubs' }]),
    JSON.stringify(theatre.groups.map(group => group.label)));
  check('every shipped country is offered by name with its club count, in priority order', JSON.stringify(domestic?.options) === JSON.stringify(expected),
    JSON.stringify(domestic?.options));
}

function checkDomesticSetup(setup, full) {
  check('the country map is fetched only once it is chosen', setup.lazy);
  check('a polite loading status holds Launch campaign while the map loads', setup.sawLoading);
  if (full) {
    check('a failed map load shows its message and Retry, with Launch campaign disabled', setup.errorShown);
    check('Retry loads the map', setup.retryLoaded);
    check('a session preset keeps the chosen country', setup.presetKeepsCountry);
    check('a session preset keeps the managed club of that country', setup.presetKeepsClub);
    check('switching to basketball swaps the country for the NBA’s own map, beside the EuroLeague’s', setup.basketballResets);
  }
  check('the setup map shows the country as its lands, one per club’s starting group', setup.landsShown);
  check('setup previews each land in its starting club’s kickoff colour (Political pastel, Flags club colour), no two bordering clubs alike', setup.setupColours,
    JSON.stringify({ political: setup.politicalPreview, flags: setup.flagsPreview }));
  check('setup tooltips name each club’s land by its home, with no shape for the rest of its starting group',
    setup.setupTooltips && setup.groupedPreview);
  check('the country card shows every land in its starting club’s pastel, with sections and clubs in the caption', setup.countryCard,
    setup.countryCardText);
  check('setup counts the country’s clubs', setup.previewCount);
  check('the theatre description names the leading clubs, the sections and each club’s share', setup.description, setup.descriptionText);
  checkBackdrop('setup', setup.backdrop);
}

function checkDomesticKickoff(label, state) {
  check(`${label}: settings name the country and the loaded map version`, state.scope && state.version);
  check(`${label}: every club starts on its own starting sections, its home among them`, state.fielded && state.everySectionHeld
    && state.startGroups && state.wholeGroups);
  check(`${label}: routing runs on the sections alone`, state.routingIsSections);
  check(`${label}: neighbouring land blocks routes and is never a section`, state.obstacles);
  check(`${label}: the Ledger header and the map title card name the country`, state.theatreLabel && state.mapTitle,
    JSON.stringify({ ledger: state.ledgerKicker, title: state.titleText }));
  check(`${label}: every home marker shows at the opening zoom`, state.homesShown);
}

// React reports invalid props, missing keys and render crashes through console;
// treat any of it as a failure rather than letting it scroll past.
const consoleIssues = [];
for (const level of ['error', 'warn']) {
  const original = console[level];
  console[level] = (...args) => {
    const msg = args.map(String).join(' ');
    if (!/act\(\)/.test(msg)) consoleIssues.push(`${level}: ${msg.slice(0, 300)}`);
    original.call(console, ...args);
  };
}

const entry = await bundle();
let failures = 0;

// Every scenario fetches through this server, so prove it serves by path and
// 404s honestly; then load each shipped country through the runtime loader.
// The focused `--*-only=<i>` runs skip it (decoding every shipped map takes a while).
if (!filtered) {
  const dom = await installDom();
  console.log('\n  Static files and shipped country maps');
  try {
    const { clearDomesticCache, loadDomestic } = await import('../src/engine/domestic.js');
    const status = async url => (await globalThis.fetch(url)).status;
    check('public files are served by path', await status('/world-110m.v1.json') === 200 && await status('/countries-50m.json') === 200);
    check('a missing file is a 404, never another map', await status('/domestic/000.json') === 404 && await status('/missing.json') === 404);
    check('requests cannot leave public/', await status('/domestic/..%2f..%2fpackage.json') === 404);
    for (const country of DOMESTIC) {
      const loaded = await loadDomestic(country.id, { baseUrl: '/', fetch: globalThis.fetch });
      // Format-1 index entries have no `sections`: one per club.
      const sections = country.sections ?? country.clubs;
      check(`${country.name}: the runtime loader accepts the shipped map and it matches the index`,
        loaded.meta.version === country.version && loaded.clubs.length === country.clubs && loaded.geo.countries.length === sections
          && Object.keys(loaded.startOwners).length === sections,
        `${loaded.meta.version} · ${loaded.clubs.length} clubs · ${loaded.geo.countries.length} sections`);
      // All decoded countries together hold ~700 MB; keep none past its check.
      clearDomesticCache(country.id);
    }
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}

if (!filtered && fixedChecks && !process.argv.includes('--duel-frame-only') && !process.argv.includes('--empire-flags-only') && !process.argv.includes('--empire-labels-only')) {
  const dom = await installDom();
  console.log('\n  Live overall-strength standings');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?strength-standings`);
    const r = await mod.runStrengthStandingsCheck();
    check('world standings rank all 173 teams by current strength', r.world.sorted && r.world.count === 173);
    check('ranks remain sequential and untruncated beyond 99', r.world.ranks);
    check('strength column announces descending order', r.world.announced);
    check('a weaker large empire ranks below a stronger small team', r.weakerEmpireBelow && r.fixture.sorted);
    check('equal strengths use team names, never territories', r.alphabeticalTie);
    check('equal strength and names use stable team ids', r.stableIdTie);
    check('a claimed player immediately changes the live standings', r.acquired && r.rerankedAfterAcquisition && r.after.sorted);
    check('eliminated teams leave the table and remaining ranks close up', r.eliminatedRemoved && r.after.ranks);
    check('unimproved baseline standings do not display gain badges', r.world.gainsCorrect && r.fixture.gainsCorrect && r.fixture.gains.every(gain => gain === null));
    check('a player acquisition displays its exact positive overall gain', r.firstGain.accurate && r.firstGain.visible && r.firstGain.positive && r.firstGain.gain === 1.8);
    check('the earned standing gain preserves live strength ordering', r.after.gainsCorrect && r.after.sorted);
    check('applying an already resolved match cannot award strength twice', r.noDoubleApply);
    check('a second conquest reports its own gain without a territory multiplier', r.twoTerritories && r.secondGain.accurate && r.secondGain.visible && r.secondGain.gain === 1.8);
    check('standing gain accumulates across two player acquisitions', r.cumulativeCorrect);
    check('a weaker acquisition reports No change neutrally', r.lowPlayerGain.accurate && r.lowPlayerGain.visible && r.lowPlayerGain.neutral);
    check('six conquered territories do not invent an overall-strength bonus', r.sixTerritories && r.noTerritoryBonus && r.zeroDoesNotAddGain);
    check('earned overall gains survive a saved-campaign reload', r.gainedStrengthRestored);
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}
if (process.argv.includes('--strength-standings-only')) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(failures || consoleIssues.length ? 1 : 0);
}

if (!filtered && fixedChecks && !process.argv.includes('--duel-frame-only') && !process.argv.includes('--empire-labels-only')) {
  const dom = await installDom();
  console.log('\n  Regional flags across nearby conquered land');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?empire-flags`);
    const r = await mod.runEmpireFlagCheck();
    for (const state of ['kickoff', 'firstConquest', 'neighboring', 'disjoint', 'archipelago', 'zoomed', 'resized', 'restored']) checkEmpireFlags(state, r[state]);
    check('world kickoff covers all 173 owners with paintable land and separates offshore pieces', r.kickoff.ownerCount + r.kickoff.unpaintedOwners.length === 173
      && r.kickoff.unpaintedOwnersHaveNoFillArea && r.kickoff.patternCount > 173 && r.franceAtKickoffDetached,
      `${r.kickoff.ownerCount} painted owners, ${r.kickoff.patternCount} components, collapsed: ${r.kickoff.unpaintedOwners.join(', ')}`);
    check('conquered Danish mainland joins Germany’s flag', r.denmarkConnected && r.grewWithNeighbor && r.germanAssetAfterDenmark);
    check('Greenland gets a separate flag instead of stretching Germany’s', r.greenlandDetached);
    check('conquered French mainland joins Germany while colonies stay separate', r.franceConnected && r.franceOffshoreDetached);
    check('disjoint conquered Japan gets local owner flags', r.japanDetached && r.disjoint.ownerCount === r.kickoff.ownerCount - 3);
    check('date-line islands lie outside the mainland-only bounds', r.islandsBeyondMainland);
    check('Fiji’s detached islands keep local owner flags', r.islandDetached && r.archipelago.ownerCount === r.kickoff.ownerCount - 4);
    check('overseas conquests cannot distort the continental flag', r.mainlandUnchangedByJapan && r.mainlandUnchangedByFiji);
    check('zoom cannot retile or rescale the geographic flag', r.zoomPreservesPattern);
    check('responsive resize cannot retile or rescale the geographic flag', r.resizePreservesPattern);
    check('reload restores identical shared flags in Flags mode and their territory ownership', r.reloadPreservesPattern && r.reloadPreservesOwnership);
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}
if (!filtered && fixedChecks && !process.argv.includes('--duel-frame-only') && !process.argv.includes('--empire-labels-only')) {
  const dom = await installDom();
  console.log('\n  Swiss flags across France, Italy and nearby islands');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?swiss-flag-regions`);
    const r = await mod.runSwissFlagRegionCheck();
    check('fixture locates real mainland, island and overseas polygons', Object.values(r.located).every(Boolean), JSON.stringify(r.located));
    checkEmpireFlags('Swiss conquest', r.afterConquests);
    check('France, Switzerland and Italy share the Swiss regional flag', r.mainlandShared && r.swissAsset);
    check('Corsica shares the mainland canvas, not a miniature cross', r.corsicaShared);
    check('Sardinia shares the mainland canvas across nearby islands', r.sardiniaShared);
    check('Sicily shares the mainland canvas across the short strait', r.sicilyShared);
    check('remote Guiana retains a separate Swiss regional flag', r.guianaSeparate);
    check('regional grouping cannot annex extra land or award extra players', r.onlyIntendedConquests);
    check('Political removes regional flags and Flags restores the same regions', r.politicalHasNoFlags && r.modesPreserveRegions);
    check('switching map style leaves ownership, squads and strength unchanged', r.modesPreserveRules);
    checkEmpireFlags('Swiss flags restored', r.restored);
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}
if (process.argv.includes('--empire-flags-only')) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(failures || consoleIssues.length ? 1 : 0);
}

if (!filtered && !process.argv.includes('--duel-frame-only')) {
  for (const scenario of LABEL_SCENARIOS) {
    if (!wanted(scenario)) continue;
    const dom = await installDom();
    console.log(`\n  Owner-wide map labels — ${scenario.name}`);
    try {
      const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?empire-labels=${LABEL_SCENARIOS.indexOf(scenario)}`);
      const r = await mod.runEmpireLabelCheck(scenario);
      check('label engine receives the exact rendered map rings', r.geometryMatchesMap);
      check('opening view contains readable empire labels', r.kickoff.count > 0);
      for (const state of ['kickoff', 'political', 'reset', 'conquered', 'restored']) checkEmpireLabels(state, r[state]);
      r.zoomed.forEach((snapshot, i) => checkEmpireLabels(`zoom ${i + 1}`, snapshot));
      check('hover and ticker reuse cached geographic label placement', r.hoverCached && r.tickerCached);
      check('hover, ticker and styling keep owner text-path references stable', r.hoverReferencesStable && r.tickerReferencesStable && r.styleReferencesStable,
        JSON.stringify({ hover: r.hoverReferencesStable, ticker: r.tickerReferencesStable, style: r.styleReferencesStable }));
      check('owner text-path ids survive zoom visibility changes and conquest', r.ownerReferencesStable);
      check('Political/Flags styling cannot repeat label layout', r.styleCached);
      check('zoom updates placements without rebuilding display geometry', r.zoomChangesPlacement && r.cameraReusesGeometry);
      check('reset restores the theatre camera', r.resetRestoresCamera);
      check('label interactions leave ownership, squads and strength unchanged', r.nonRuleInteractionsUnchanged);
      check('conquest updates ownership metadata and removes the eliminated owner label', r.conquestOwnershipUpdated);
      check('conquest reuses the already prepared display geometry', r.conquestKeepsGeometryCache);
      check('reload restores owner labels without changing squads or strength', r.restoreLabels && r.restoreRules);
      if (r.domestic) check('every section is held, so labels follow owners only', r.neutralTerritories === 0 && r.restored.onlyCurrentOwners);
      else check('uninvolved territories do not acquire empire labels', r.neutralTerritories > 0 && r.restored.onlyCurrentOwners);
      if (scenario.layer === 'clubs') check('club territory labels use club codes', r.usesClubCodes && r.restored.count > 0);
      if (scenario.layer === 'clubs') check('Flags mode prints no club code over a drawn crest or monogram', r.crestLabels.drawn > 0 && r.crestLabels.labelledOverCrest === 0,
        JSON.stringify(r.crestLabels));
    } catch (error) {
      failures++;
      fail(`    ${error.message}`);
    } finally {
      dom.window.close();
    }
  }
}
if (process.argv.includes('--empire-labels-only')) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(failures || consoleIssues.length ? 1 : 0);
}

// Reproduce the delayed-rAF/React-batching race without depending on host load.
if (!filtered && fixedChecks) {
  const dom = await installDom();
  console.log('\n  Duel animation scheduling');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?duel-frame`);
    const result = await mod.runDuelFrameRace();
    check('late spinner frame cannot resurrect a spinner after kickoff', result.matchStarted && result.spinnerCleared);
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}
if (process.argv.includes('--duel-frame-only')) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(failures ? 1 : 0);
}

// A restore that waits for a country map must stop when the player says no.
if (!filtered && fixedChecks) {
  const dom = await installDom();
  console.log('\n  Country restores while the map loads');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?restore-race`);
    const r = await mod.runRestoreRaceCheck();
    check('Resume says it is loading the map and cannot be pressed twice', r.setupLoading);
    check('Clear quick resume stops a pending resume; the pointer stays cleared', r.discardStops);
    check('the import dialog shows the map loading and holds its choices', r.dialogLoading);
    check('Cancel import stops the import: the playing campaign stays and no slot is added', r.cancelImportStops);
    check('a slot resume shows the map loading in Saved campaigns', r.slotLoading);
    check('Escape stops a pending slot resume', r.escapeStops);
    check('the campaign in play cannot be deleted', r.liveNotDeletable);
    check('Delete asks first, then removes the saved campaign', r.deleted);
    check('the playing campaign carries on', r.stillPlaying);
    check('a country backdrop draws each neighbour once (Australia whole beside Indonesia)', r.backdropIds);
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}

// A challenge link fills in setup without launching; a stale one falls back to the defaults (README §Sharing a campaign).
if (!filtered && fixedChecks) {
  const dom = await installDom();
  console.log('\n  Challenge links');
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?challenge`);
    const r = await mod.runChallengeCheck();
    check('a challenge link fills in setup without launching it', r.prefilled && r.notLaunched, JSON.stringify(r.setup));
    check('setup shows the link’s sport, theatre, draw, upsets, role, team and seed, and says where they came from', r.rendered);
    check('Copy challenge link writes the same link back', r.roundTrip, r.copied);
    check('Launch plays the link’s settings with its seed', r.launched, JSON.stringify(r.settings));
    check('a country map’s link keeps its club once the map has loaded', r.countryTeam, JSON.stringify(r.country));
    check('a stale link falls back to the defaults and says which choices it could not use', r.stale && r.staleNote, JSON.stringify(r.staleSetup));
  } catch (error) {
    failures++;
    fail(`    ${error.message}`);
  } finally {
    dom.window.close();
  }
}

// Capitals anchor every marker on the map, and a bad id silently reverts a
// nation to its centroid, so check the resolution rate rather than trusting it.
if (!filtered && fixedChecks) {
  const { WorldGeometry } = await import('../src/engine/geo.js');
  const { CAPITALS } = await import('../src/data/capitals.js');
  const { NATIONS, DEPENDENCIES, HISTORIC_NATIONS, HISTORIC_THROUGH } = await import('../src/data/teams.js');
  const { atlasOfYear } = await import('../src/engine/historicMap.js');
  console.log('\n  Capitals and dependencies');
  try {
    const topo = JSON.parse(await readFile(path.join(root, 'public', 'world-110m.v1.json'), 'utf8'));
    const geo = new WorldGeometry(topo, CAPITALS).fitTo(Object.keys(NATIONS));
    const ids = Object.keys(NATIONS);
    const anchored = ids.filter(id => geo.capitals[id]);
    const unknown = Object.keys(CAPITALS).filter(id => !NATIONS[id] && !DEPENDENCIES[id]);
    const badDeps = Object.entries(DEPENDENCIES).filter(([shape, d]) => !NATIONS[d.of] || !geo.paths[shape]);

    check('every nation has capital coordinates', ids.every(id => CAPITALS[id]), 'missing entries');
    check('no capital points at an unknown shape', unknown.length === 0, unknown.join(', '));
    check('most capitals sit inside their country', anchored.length >= 160, `${anchored.length}/${ids.length}`);
    check('dependencies name a real nation and shape', badDeps.length === 0, badDeps.map(([s]) => s).join(', '));
    const missingFullBounds = Object.entries(geo.paths).filter(([, geometry]) => !geometry.fullBounds);
    const clippedRuleGeometry = Object.entries(geo.paths).filter(([, geometry]) => {
      const bounds = geometry.fullBounds;
      if (!bounds) return true;
      return [...geometry.d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].some(([, x, y]) =>
        Number(x) < bounds.x - .000001 || Number(x) > bounds.x + bounds.w + .000001
        || Number(y) < bounds.y - .000001 || Number(y) > bounds.y + bounds.h + .000001);
    });
    check('fallback 110m geometry supplies full flag bounds for every shape', missingFullBounds.length === 0, missingFullBounds.map(([id]) => id).join(', '));
    check('fallback 110m full bounds contain every rendered island and polygon', clippedRuleGeometry.length === 0, clippedRuleGeometry.map(([id]) => id).join(', '));
    console.log(`    ${anchored.length}/${ids.length} anchored on their capital, rest on the centroid`);

    const atlas = JSON.parse(await readFile(path.join(root, 'public', 'countries-50m.json'), 'utf8'));
    const displayGeo = new WorldGeometry(atlas, CAPITALS);
    const { s, tx, ty } = geo.fit;
    const displayPaths = displayGeo.buildPaths(s, tx, ty);
    // A nation of the map's earlier years (East Germany, South Vietnam) is drawn on the map of its years only.
    const missingDisplay = ids.filter(id => !HISTORIC_NATIONS.includes(id) && !displayPaths[id]);
    check('detailed atlas contains every playable nation', missingDisplay.length === 0, missingDisplay.join(', '));
    const misdrawnHistoric = HISTORIC_NATIONS.filter(id => displayPaths[id]
      || !new WorldGeometry(atlasOfYear(atlas, HISTORIC_THROUGH[id]), CAPITALS).buildPaths(s, tx, ty)[id]);
    check('the detailed atlas draws East Germany and South Vietnam on the map of their years only', misdrawnHistoric.length === 0,
      misdrawnHistoric.join(', '));
    check('detailed atlas identifies Kosovo by name', displayGeo.countries.some(country => country.id === 'KOS' && country.name === 'Kosovo'));
  } catch (e) {
    failures++;
    fail(`    ${e.message}`);
  }
}

// Rosters are generated from a dataset that is not committed, so verify the
// committed output still builds a legal XI for every nation on the map.
if (!filtered && fixedChecks) {
  const { NATIONS, buildTeam, isTennisSport, makeRng, teamEff } = await import('../src/data/teams.js');
  const { SPORT_LIST } = await import('../src/sports/index.js');
  const { fieldedNations } = await import('../src/engine/footballSets.js');
  const { MIN_REAL_SIDES } = await import('../src/data/scopes.js');
  const EXPECTED_BEST = { football: ['France', 'Spain', 'England', 'Brazil'], basketball: ['United States', 'Serbia', 'Canada'],
    baseball: ['United States', 'Dominican Rep.', 'Venezuela', 'Cuba'], hockey: ['Canada', 'United States', 'Sweden', 'Russia'],
    'womens-football': ['Spain', 'England', 'France', 'Germany'], tennis: ['Spain', 'Italy', 'United States', 'Germany'],
    'womens-tennis': ['United States', 'Russia', 'Czechia', 'Ukraine'],
    'rugby-league': ['Australia', 'New Zealand', 'England', 'Fiji'],
    // Rugby union's, its six moved to their Tests: France leads, England, Ireland and Scotland among the best.
    'rugby-union': ['France', 'England', 'Ireland', 'Scotland'],
    // Rocket League's, by the Liquipedia snapshot's Elo: the United States, France, Saudi Arabia and Brazil lead it.
    'rocket-league': ['United States', 'France', 'Saudi Arabia', 'Brazil'],
    // Counter-Strike's, by its Liquipedia snapshot's Elo; Valorant's and League of Legends', by the vlr.gg and gol.gg snapshots':
    // Turkey, Canada and South Korea lead Valorant, South Korea and China League of Legends, the United States third.
    'counter-strike': ['Russia', 'Ukraine', 'Brazil', 'France'],
    valorant: ['Turkey', 'Canada', 'South Korea'],
    'league-of-legends': ['South Korea', 'China', 'United States'] };

  for (const sport of SPORT_LIST) {
    // A sport with clubs only (American football) fields no nations: its clubs are checked below. Rugby league's nations
    // are no longer set up (Rugby's are union's) but still play the campaigns saved with them.
    if (sport.clubsOnly && sport.id !== 'rugby-league') continue;
    console.log(`\n  Squad rosters — ${sport.name}`);
    try {
      const rng = makeRng(20260802);
      // The nations the sport fields: only those with a real side, their own rated players holding half the lineup.
      const ids = fieldedNations(sport);
      const teams = ids.map(id => buildTeam(id, rng, sport));
      const size = sport.squadSize;
      const realPlayers = teams.reduce((s, t) => s + t.real, 0);
      const fullyReal = teams.filter(t => t.real >= size).length;
      const strays = Object.keys(sport.rosters).filter(id => !NATIONS[id]);
      const outOfRange = teams.flatMap(t => t.squad).filter(p => p.rating > 99 || p.rating < 1);
      const badPos = teams.flatMap(t => t.squad).filter(p => !sport.positionColors[p.pos]);
      const ranked = teams.map(t => ({ n: t.name, e: teamEff(t) })).sort((a, b) => b.e - a.e);
      const top = ranked.slice(0, 8).map(r => r.n);

      // Baseball's nations carry a club's depth beyond the lineup; the other sports' are exactly their lineup.
      const { selectLineup: lineupOf } = await import('../src/data/teams.js');
      // A hockey forward may play another forward's place. Women's football invents nobody: a nation short of eleven, or
      // with no rated player and no team at all, stays short.
      // A rugby league back may play another outside place, a forward round the pack, a centre in the second row.
      const natural = slot => slot.player && (sport.id === 'hockey' ? slot.penalty <= 4 : sport.id === 'rugby-league' || sport.id === 'rugby-union' ? slot.penalty <= 8 : !slot.outOfPosition);
      // Tennis invents nobody either: a nation needs two rated players, and a team of two or three plays its singles
      // players in the doubles too.
      // Rocket League invents nobody: a nation needs three rated players and fields its best three of up to five; Counter-
      // Strike's and Valorant's need five and field their best five of up to seven, and League of Legends' five (one may
      // play out of his role).
      const esportLineup = { 'rocket-league': 3, 'counter-strike': 5, valorant: 5, 'league-of-legends': 5 }[sport.id];
      const fielded = sport.id === 'womens-football' ? teams.filter(t => t.real >= size)
        : isTennisSport(sport.id) ? teams.filter(t => t.real >= 2) : esportLineup ? teams.filter(t => t.real >= esportLineup) : teams;
      const full = t => (isTennisSport(sport.id) || esportLineup ? lineupOf(t).slots.every(slot => slot.player)
        : t.squad.length > size ? lineupOf(t).slots.every(natural) : t.squad.length === size);
      // A sport fields at least a continent's worth of real sides (src/data/scopes.js): rugby league fields six.
      check('every nation fields a full lineup', fielded.length >= MIN_REAL_SIDES && fielded.every(full),
        `${fielded.filter(t => !full(t)).map(t => t.name).join(', ') || `${fielded.length} nations`}: short squad`);
      check('no roster for an unknown nation', strays.length === 0, strays.join(', '));
      check('every rating is within 1-99', outOfRange.length === 0, `${outOfRange.length} outside range`);
      check('every position belongs to this sport', badPos.length === 0, [...new Set(badPos.map(p => p.pos))].join(', '));
      check('every squad has the positions the sim needs', fielded.every(t => sport.requiredPositions.every(pos => t.squad.some(p => p.pos === pos))), 'missing a required position');
      check('the strongest nations look right', EXPECTED_BEST[sport.id].every(n => top.includes(n)), top.join(', '));
      console.log(`    ${fullyReal}/${ids.length} nations fully real · ${realPlayers}/${teams.length * size} shirts real (${(100 * realPlayers / (teams.length * size)).toFixed(0)}%)`);
      console.log(`    strongest: ${ranked.slice(0, 6).map(r => `${r.n} ${r.e}`).join(', ')}`);
    } catch (e) {
      failures++;
      fail(`    ${e.message}`);
    }
  }

  // Clubs are combatants too, so they need the same guarantees a nation has.
  const { buildClub, selectLineup } = await import('../src/data/teams.js');
  const { CLUB_SCOPES } = await import('../src/data/scopes.js');
  for (const sport of SPORT_LIST) {
    // Tennis has nations only.
    if (!sport.clubs.length) continue;
    console.log(`\n  Club layer — ${sport.name}`);
    try {
      const clubs = sport.clubs.map(c => buildClub(c, sport));
      const codes = clubs.map(c => c.code);
      const leagues = [...new Set(sport.clubs.map(c => c.league))];
      const badHome = clubs.filter(c => !NATIONS[c.home]);
      const outOfRange = clubs.flatMap(c => c.squad).filter(p => p.rating > 99 || p.rating < 1);
      const badPos = clubs.flatMap(c => c.squad).filter(p => !sport.positionColors[p.pos]);

      // NFL and MLB clubs carry backups beyond their starters; most other sports' clubs are exactly their lineup, and an
      // esport's name its players by games, from its lineup up to its squad (Rocket League's three to five): any but an
      // exact squad must fill every place of the lineup, each with a player of that place.
      // A rugby league back may play another outside place, a forward round the pack, a centre in the second row.
      const natural = slot => slot.player && (sport.id === 'hockey' ? slot.penalty <= 4 : sport.id === 'rugby-league' || sport.id === 'rugby-union' ? slot.penalty <= 8 : !slot.outOfPosition);
      const full = c => c.squad.length === sport.squadSize || selectLineup(c).slots.every(natural);
      check('every club fields a full lineup', clubs.every(full), 'short lineup');
      check('club codes are unique', new Set(codes).size === codes.length, `${codes.length - new Set(codes).size} duplicates`);
      check('every club has a real home country', badHome.length === 0, badHome.map(c => c.name).join(', '));
      check('every club rating is within 1-99', outOfRange.length === 0, `${outOfRange.length} outside range`);
      check('every club position belongs to this sport', badPos.length === 0, [...new Set(badPos.map(p => p.pos))].join(', '));
      // Football has no league theatres: its clubs play Europe's two (the Theatre checks above). Nor has women's football
      // for its European leagues: every club plays Europe's, or the NWSL's.
      if (sport.id === 'womens-football') {
        const scopes = CLUB_SCOPES(sport);
        const homeless = sport.clubs.filter(club => !scopes.some(scope => sport.clubs.filter(scope.filter).includes(club)));
        check('every women\'s club plays a theatre: Europe\'s or the NWSL\'s', JSON.stringify(scopes.map(scope => scope.id)) === '["all","elite","NWSL"]'
          && homeless.length === 0, homeless.map(club => club.name).join(', ') || scopes.map(scope => scope.id).join(', '));
      } else if (sport.id !== 'football') {
        // A league of one club has no theatre of its own (scopes.js CLUB_SCOPES): it plays among all of them.
        const contested = leagues.filter(l => sport.clubs.filter(c => c.league === l).length >= 2);
        check('every league of two clubs or more is selectable as a theatre', contested.every(l => CLUB_SCOPES(sport).some(s => s.id === l)), 'missing scope');
      }
      check('clubs carry no flag', clubs.every(c => c.flagId === null), 'club has a flagId');

      const ranked = clubs.slice().sort((a, b) => b.str - a.str);
      console.log(`    ${clubs.length} clubs · ${leagues.length} league(s): ${leagues.join(', ')}`);
      console.log(`    strongest: ${ranked.slice(0, 5).map(c => `${c.name} ${c.str}`).join(', ')}`);
    } catch (e) {
      failures++;
      fail(`    ${e.message}`);
    }
  }

  // Seeding must give every club a foothold, without ever double-booking a country.
  {
    const { WorldGeometry } = await import('../src/engine/geo.js');
    const { CAPITALS } = await import('../src/data/capitals.js');
    const { seedClubs } = await import('../src/engine/campaign.js');
    console.log('\n  Club seeding');
    try {
      const topo = JSON.parse(await readFile(path.join(root, 'public', 'world-110m.v1.json'), 'utf8'));
      const geo = new WorldGeometry(topo, CAPITALS).fitTo(Object.keys(NATIONS));
      for (const sport of SPORT_LIST) {
        if (!sport.clubs.length) continue;
        const clubs = sport.clubs.map(c => buildClub(c, sport));
        const own = seedClubs(geo, clubs);
        const seeded = new Set(Object.values(own));
        const countries = Object.keys(own);
        check(`${sport.name}: every club gets exactly one country`, seeded.size === clubs.length && countries.length === clubs.length, `${seeded.size} clubs on ${countries.length} shapes`);
        check(`${sport.name}: the best club in each league takes its homeland`, [...new Set(clubs.map(c => c.home))].every(home => own[home] !== undefined), 'a homeland went unclaimed');
      }
    } catch (e) {
      failures++;
      fail(`    ${e.message}`);
    }
  }

  // The match model must produce sane scorelines and always separate the teams.
  for (const sport of SPORT_LIST) {
    console.log(`\n  Match model — ${sport.name}`);
    try {
      const rng = makeRng(99);
      // A sport with clubs only plays two of its clubs.
      const a = sport.clubsOnly ? buildClub(sport.clubs[0], sport) : buildTeam('840', rng, sport);
      const b = sport.clubsOnly ? buildClub(sport.clubs[1], sport) : buildTeam('250', rng, sport);
      const results = [];
      for (let i = 0; i < 400; i++) results.push(sport.simulate(rng, a, b, 6, teamEff(a), teamEff(b)));
      const scores = results.flatMap(r => [r.ga, r.gd]);
      const mean = scores.reduce((s, x) => s + x, 0) / scores.length;
      const unresolved = results.filter(r => r.ga === r.gd && !r.tie).length;
      const evTotals = results.every(r => {
        const sum = t => r.ev.filter(e => e.tid === t).reduce((s, e) => s + e.pts, 0);
        return sum(a.id) === r.ga && sum(b.id) === r.gd;
      });

      check('every match has a winner', results.every(r => r.winner === a.id || r.winner === b.id), 'no winner');
      check('a level score always triggers a tie-break', unresolved === 0, `${unresolved} left level`);
      check('the feed adds up to the final score', evTotals, 'event totals mismatch');
      const [low, high] = { football: [0.6, 3.5], basketball: [60, 110], 'american-football': [15, 30], 'college-football': [15, 40], baseball: [2, 10],
        'womens-football': [0.6, 3.5], hockey: [1.5, 5.5],
        // Rubbers: the winner's three and the loser's none to two.
        tennis: [1.5, 2.5], 'womens-tennis': [1.5, 2.5], 'rugby-league': [12, 35], 'rugby-union': [15, 40],
        // Games: the winner's four and the loser's none to three.
        'rocket-league': [2, 3.5],
        // Maps: the winner's two and the loser's none or one; League of Legends' games: the winner's three and the loser's
        // none to two.
        'counter-strike': [1, 1.5], valorant: [1, 1.5], 'league-of-legends': [1.5, 2.5] }[sport.id];
      check('scoring is in the right range for the sport', mean > low && mean < high, `mean ${mean.toFixed(1)}`);
      console.log(`    400 matches · mean score ${mean.toFixed(1)} · ${results.filter(r => r.tie).length} needed ${sport.labels.tie.toLowerCase()}`);
    } catch (e) {
      failures++;
      fail(`    ${e.message}`);
    }
  }
}

// Flag assets are vendored, so a stale map would 404 silently in the browser.
if (!filtered && fixedChecks) {
  const { FLAG_CODES } = await import('../src/data/flags.js');
  const { FLAG_SYMBOLS } = await import('../src/data/flagSymbols.js');
  const { NATIONS } = await import('../src/data/teams.js');
  console.log('\n  Flag assets');
  try {
    const onDisk = new Set((await readdir(path.join(root, 'public', 'flags'))).map(f => path.basename(f, '.svg')));
    const unmapped = Object.keys(NATIONS).filter(id => !FLAG_CODES[id]);
    const absent = [...new Set(Object.values(FLAG_CODES))].filter(code => !onDisk.has(code));
    check('every nation maps to a flag', unmapped.length === 0, unmapped.join(', '));
    check('every mapped flag is vendored', absent.length === 0, absent.join(', '));
    const layerFiles = new Set((await readdir(path.join(root, 'public', 'flags-symbols'))).map(file => `flags-symbols/${file}`));
    const missingLayers = Object.values(FLAG_SYMBOLS).flatMap(profile => [profile.fieldFile, profile.symbolFile]).filter(file => !layerFiles.has(file));
    check('every separated emblem and matching field is vendored', missingLayers.length === 0, missingLayers.join(', '));
    console.log(`    ${Object.keys(FLAG_CODES).length} nations → ${onDisk.size} flag files`);
  } catch (e) {
    failures++;
    fail(`    ${e.message}`);
  }
}

for (const scenario of campaignScenarios) {
  if (!wanted(scenario)) continue;
  const dom = await installDom();
  console.log(`\n  ${scenario.name}`);
  try {
    // Fresh module instance per scenario so component state cannot leak.
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?v=${Math.random()}`);
    const r = await mod.run({ ...scenario, seed: 20260910 + SCENARIOS.indexOf(scenario) });

    console.log(
      `    ${r.fielded} ${r.layer === 'clubs' ? 'clubs' : 'nations'} · ${r.rounds} rounds · ${r.matches} matches · champion ${r.champion} ` +
      `(${r.territoriesHeld}/${r.totalTerritories} territories, ${r.championConquests} conquests, ${r.stolenPlayers} players taken)`,
    );
    console.log(`    rendered: ${r.seen.join(', ')}`);

    checkTheatres(scenario, r.theatre);
    if (r.domestic) {
      check(`map decoded all ${r.domestic.sections} sections of ${r.domestic.name}`, r.nations === r.domestic.sections, `${r.nations}`);
      check('every club of the country takes the field', r.fielded === r.domestic.clubs, `${r.fielded}`);
      checkDomesticSetup(r.domesticSetup, !!scenario.setupChecks);
      checkDomesticKickoff('kickoff', r.domesticKickoff);
      check('tooltips name the hovered section and its holder', r.domesticPointer.tooltip, `${r.domesticPointer.section}: ${r.domesticPointer.tooltipText}`);
      check('the backdrop ignores hover and clicks', r.domesticPointer.backdropIgnored);
      check('the opening map labels sections with club codes', r.labelsAtKickoff.count > 0);
    } else {
      check('map decoded all shapes', r.nations > 150, `${r.nations}`);
    }
    if (r.layer === 'clubs') {
      check('in Flags mode a drawn crest or monogram replaces its club code', r.crestLabelsAtKickoff.drawn > 0 && r.crestLabelsAtKickoff.labelledOverCrest === 0,
        JSON.stringify(r.crestLabelsAtKickoff));
    }
    check('theatre fielded a full bracket', r.fielded > 1, `${r.fielded}`);
    check('rapid play then pause leaves the campaign idle', r.rapidPauseHeld);
    check('standings start sorted by live overall strength', r.standingsAtKickoff.sorted && r.standingsAtKickoff.announced);
    check('standings stay strength-sorted after every sampled result', r.standingsStayedSorted && r.standingsSamples > 1, `${r.standingsSamples} snapshots`);
    check('survivor ranks stay sequential throughout the campaign', r.standingsRanksStayedSequential);
    check('standings display only true positive cumulative strength gains', r.standingsGainsStayedCorrect);
    checkEmpireLabels('campaign kickoff', r.labelsAtKickoff);
    check('labels follow only current owners throughout the campaign', r.labelsStayedValid, JSON.stringify(r.labelFailures));
    checkEmpireLabels('campaign finish', r.labelsAtFinish);
    check('every match eliminated exactly one team', r.fallen === r.fielded - 1 && r.matches === r.fielded - 1,
      `${r.fallen} fallen of ${r.fielded} in ${r.matches} matches`);
    check('every match was won by someone', r.conquestsAllTeams === r.matches, `${r.conquestsAllTeams} vs ${r.matches}`);
    check('champion holds the entire map', r.territoriesHeld === r.totalTerritories, `${r.territoriesHeld}/${r.totalTerritories}`);
    check('one player changed shirts per match', r.stealsAllTeams === r.matches, `${r.stealsAllTeams} vs ${r.matches} matches`);
    check('champion took a player per conquest', r.stolenPlayers === r.championConquests, `${r.stolenPlayers} vs ${r.championConquests}`);
    // Domestic squads hold up to 16 players, so measure growth from kickoff.
    check('squad grew by the spoils', r.championSquad === r.championInitialSquad + r.championConquests,
      `${r.championSquad} from ${r.championInitialSquad}`);
    check('setup opens on the Political map', r.setupPolitical);
    check('setup shows each country’s national flag in Flags mode', r.setupFlags);
    check('campaign kickoff opens on the Political map', r.kickoffPolitical);
    check('campaign Flags mode shows the correct owner assets', r.kickoffFlags);
    const continentalNations = r.layer !== 'clubs' && scenario.scope !== 'world';
    checkMapScope('kickoff', r.kickoffFlagScope, { continental: continentalNations });
    checkMapScope('first conquest', r.firstConquestFlagScope, { continental: continentalNations, conquered: r.layer !== 'clubs' });
    checkMapScope('victory', r.victoryFlagScope, { continental: continentalNations, conquered: r.layer !== 'clubs' });
    check('Political control switches to ownership colours', r.politicalAtStart);
    check('political conquest repaints every held territory', r.politicalConquest);
    check('Flags control restores owner flags and leaves uninvolved land neutral', r.finalFlags);
    checkMapScope('completed map', r.finalFlagScope, { continental: continentalNations, conquered: r.layer !== 'clubs' });
    if (r.domestic) {
      check('conquest summaries name the sections taken', r.domestic.resultsNameSections);
      check('a conquest takes whole starting groups, and the first takes exactly the loser’s', r.domestic.groupsStayedWhole && r.domestic.firstConquestTakesGroup);
      check('the victory screen names the country', r.domestic.victoryNamesCountry);
    }
    // A club with no crest flies its monogram, so every champion flies a banner: its flag, its crest or its monogram.
    check(`every held territory with visible fill area flies the champion’s ${r.championMark}`, r.flagFills === r.paintableTerritories,
      `${r.flagFills} fills vs ${r.paintableTerritories} paintable territories`);
    check('champion banners have one unique pattern per regional land group', r.flagPatterns > 0 && r.flagPatterns === r.uniqueHeldPatterns
      && r.flagPatterns === r.finalFlagScope.empireFlags.componentCount, `${r.flagPatterns} patterns, ${r.uniqueHeldPatterns} unique`);
    check('every land region flies the conqueror’s banner', r.patternsFlyingChampionFlag === r.flagPatterns, `${r.patternsFlyingChampionFlag} champion banners`);
    check('victory screen rendered', r.victoryScreen);
    check('completed campaign leaves no spinner or simulation timers', r.campaignIdle);
    check('result names the winner, territory gain and claimed player', r.structuredConsequences);
    check('campaign autosaved', r.saveWritten);
    check('feed logged the war', r.logEntries > r.matches);
    check('match card appeared', r.seen.includes('match-card'));
    check('all three screens rendered', Object.values(r.tabs).every(n => n > 0), JSON.stringify(r.tabs));
    if (scenario.pacing === 'duel') check('spinner ran', r.seen.includes('spinner'));
  } catch (e) {
    failures++;
    fail(`    ${e.message}`);
  } finally {
    dom.window.close();
  }
}

// A manager campaign played only through the primary action: target choice, tactical gate, live match, signing.
for (const scenario of managerScenarios) {
  if (!wanted(scenario)) continue;
  const dom = await installDom();
  console.log(`\n  ${scenario.name}`);
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?manager=${Math.random()}`);
    // The seed keeps Italy in charge into the second cycle (target choices with two and three options, three signings)
    // before it falls, so every check below has something to verify, Continue as spectator included. It depends on the
    // squads and on the approach Continue plays (the recommended one): the 2026/27 rosters needed a new one.
    const r = await mod.runManagerCampaign({ ...scenario, seed: Number(process.env.TEMP_MANAGER_SEED) || 20261108 + MANAGER_SCENARIOS.indexOf(scenario) });
    console.log(
      `    ${r.fielded} nations · ${r.roundRobin.cycles} cycles · ${r.turns} turns · ${r.matches} matches · champion ${r.champion} · ` +
      `${r.teamName} ${r.eliminated ? `out in round ${r.eliminated.round} (placed ${r.eliminated.placement} of ${r.fielded}, by ${r.eliminated.by})` : 'won the campaign'}`,
    );
    console.log(`    decisions: ${r.targetChoices} targets (options ${r.optionCounts.join('/') || 'none'}), ${r.tacticalGates} tactical gates, ${r.signings} signings · primary clicks ${JSON.stringify(r.clicks)}`);
    console.log(`    rendered: ${r.seen.join(', ')}`);

    check('launched as the manager with round robin and You choose', r.settingsApplied);
    check('campaign kickoff opens on the Political map', r.kickoffPolitical);
    check('the round-robin queue follows starting strength every cycle and skips only fallen teams', r.roundRobin.valid && r.roundRobin.cycles > 1,
      `${r.roundRobin.cycles} cycles; ${r.roundRobin.errors.join('; ')}`);
    check('every duel turn draws exactly three campaign samples', r.threeSamples && r.unscheduledTurns === 0, `samples ${JSON.stringify(r.sampleCounts)}, ${r.unscheduledTurns} unscheduled`);
    check('the turn strip shows the round-robin order', r.seen.includes('turn-strip'));
    check('every managed turn opens Choose a target with options in reach', r.managedTurns > 0 && r.targetChoices === r.managedTurns && r.optionCounts.every(n => n >= 1),
      `${r.targetChoices} choices for ${r.managedTurns} managed turns, options ${JSON.stringify(r.optionCounts)}`);
    check('target panel, map reach and both primaries agree on the selection', r.targetAgree);
    check('choosing another target moves the selection and the Attack label', r.retargeted === true, String(r.retargeted));
    check('Attack kicks off against the chosen empire', r.attackHitsChoice);
    check('tactical gates wait for Continue without opening the match preview', r.tacticalGates > 0 && r.tacticalQuiet && r.previewOffered);
    check('managed kickoffs switch to the Match view, which returns to the Map afterwards', r.autoSwitched && r.autoReturned, `${r.autoReturns} returns`);
    check('live matches finish through Finish match', (r.clicks.finish || 0) > 0);
    check('a pending signing holds the conquest screen and names the selected player everywhere', r.signings > 0 && r.signAgree);
    check('choosing another signing moves the selection and the Sign label', r.resigned === true, String(r.resigned));
    check('the signed player joins with provenance', r.claimedSelected);
    check('every managed conquest went through the signing screen', r.managerConquestsSigned);
    check('masthead and phone primaries always show the primary action', r.primariesShown);
    check('no clock timers while a target or signing is pending', r.noTimersWhileDeciding && r.decisionSamples > 0, `${r.decisionSamples} decision samples`);
    check('the decision ledger records every target, approach and signing', r.ledgerCounts);
    check('standings sampled outside decisions stay strength-sorted', r.standingsAtKickoff.sorted && r.standingsStayedSorted && r.standingsSamples > 1,
      `${r.standingsSamples} snapshots`);
    check('manager standings keep sequential ranks and true gains', r.standingsRanksStayedSequential && r.standingsGainsStayedCorrect);
    checkEmpireLabels('manager kickoff', r.labelsAtKickoff);
    check('manager labels follow only current owners throughout the campaign', r.labelsStayedValid, JSON.stringify(r.labelFailures));
    checkEmpireLabels('manager finish', r.labelsAtFinish);
    if (r.eliminated) {
      check('elimination article offers Continue as spectator', r.eliminationShown);
      check('the spectator plays on to a champion with compass targets', (r.spectated || r.eliminated.placement === 2) && r.pendingAfterElimination === 0);
    }
    check('every match eliminated exactly one nation', r.fallen === r.fielded - 1 && r.matches === r.fielded - 1, `${r.fallen} fallen, ${r.matches} matches of ${r.fielded}`);
    check('champion holds the entire map', r.territoriesHeld === r.totalTerritories, `${r.territoriesHeld}/${r.totalTerritories}`);
    check('match card appeared', r.seen.includes('match-card'));
    check('spinner ran', r.seen.includes('spinner'));
    check('victory screen rendered', r.victoryScreen);
    check('completed campaign leaves no spinner or simulation timers', r.campaignIdle);
    check('campaign autosaved', r.saveWritten);
  } catch (e) {
    failures++;
    fail(`    ${e.message}`);
  } finally {
    dom.window.close();
  }
}

// Autosave/reload through the real controls across both sports and team layers.
for (const scenario of resumeScenarios) {
  if (!wanted(scenario)) continue;
  const dom = await installDom();
  console.log(`\n  ${scenario.name} — interrupt and reload`);
  try {
    const mod = await import(`${new URL('file://' + entry.replace(/\\/g, '/'))}?v=${Math.random()}`);
    const r = await mod.runResumeCheck({ ...scenario, seed: 20261010 + RESUME_SCENARIOS.indexOf(scenario) });
    console.log(
      `    ${r.fielded} ${scenario.layer === 'clubs' ? 'clubs' : 'nations'} fielded · paused at round ${r.before.round} ` +
      `(${r.before.matches} matches, ${r.before.alive} alive) · reloaded at round ${r.after.round}`,
    );
    if (scenario.scope === 'world') {
      check('whole world fielded', r.fielded === scenario.expectedField, `${r.fielded}`);
      check('Greenland starts out Danish', r.greenlandStartsDanish, `owner ${r.greenlandAlwaysHeld}`);
      check('world kickoff still flags every participating nation', r.kickoffFlagScope.neutralFielded === 0 && r.kickoffFlagScope.correct);
    }
    const nationalCampaign = scenario.layer !== 'clubs';
    const continentalNations = nationalCampaign && scenario.scope !== 'world';
    checkMapScope('resume scenario kickoff', r.kickoffFlagScope, { continental: continentalNations });
    checkMapScope('before reload', r.flagScopeBefore, { continental: continentalNations, conquered: nationalCampaign });
    checkMapScope('restored map', r.flagScopeAfter, { continental: continentalNations, conquered: nationalCampaign });
    checkMapScope('resumed conquest', r.flagScopeAfterMatch, { continental: continentalNations, conquered: nationalCampaign });
    if (r.domesticSaved) {
      check('the quick-resume strip names the country', r.domesticSaved.stripNamesCountry);
      check('the saved-campaign list names the country', r.domesticSaved.dialogNamesCountry);
    }
    if (r.domesticRestore) {
      const k = r.domesticRestore;
      check('a save naming sections the map lacks is refused with a clear message', k.mismatchRefused);
      check('a map that cannot load blocks the resume with a clear message', k.loadFailureRefused);
      check('a cold resume fetches the map and says it is loading it', k.coldLoading && k.coldFetched, JSON.stringify(k));
      check('a save from an earlier map build resumes, re-stamped with the loaded version', k.updatedMap.restamped);
      check('that resume says the map changed and the stale draw is dropped', k.updatedMap.told && k.updatedMap.staleDrawDropped,
        JSON.stringify(k.updatedMap));
      check('a one-section-per-club save gives each club’s whole group to the holder of its old section', k.updatedMap.ownershipKept);
    }
    if (r.domesticResumed) {
      const k = r.domesticResumed;
      check('reload restores the country map, its version and section routing', k.scope && k.version && k.everySectionHeld && k.routingIsSections && k.obstacles);
      check('every starting group still has one holder after the reload', k.wholeGroups);
      check('the reloaded header still describes the country and every home marker shows', k.theatreLabel && k.homesShown,
        JSON.stringify({ ledger: k.ledgerKicker }));
    }
    check('zoom in reframes the map', r.viewBoxZoomed !== r.viewBoxAtRest, r.viewBoxZoomed);
    check('zoom out clamps back to the world', r.viewBoxClamped === '0 0 960 540', r.viewBoxClamped);
    check('war reduced the field', r.before.alive < r.fielded, `${r.before.alive} of ${r.fielded}`);
    check('reload offered the saved campaign', r.offeredResume);
    check('round restored', r.after.round === r.before.round, `${r.after.round} vs ${r.before.round}`);
    check('survivors restored', r.after.alive === r.before.alive, `${r.after.alive} vs ${r.before.alive}`);
    check('match count restored', r.after.matches === r.before.matches, `${r.after.matches} vs ${r.before.matches}`);
    check('map ownership restored', r.after.ownedByFirstAlive === r.before.ownedByFirstAlive, `${r.after.ownedByFirstAlive} vs ${r.before.ownedByFirstAlive}`);
    check('all ownership and map markers restored', r.after.ownership === r.before.ownership && r.restoredMap);
    check('reloaded map opens on the Political map (map style is not saved)', r.reloadPolitical);
    check('reloaded map restores the owners’ flags after choosing Flags', r.restoredFlags);
    check('sport, team layer and match settings restored', r.after.settings === r.before.settings);
    check('all squads and acquired players restored', r.after.squads === r.before.squads);
    check('remaining match queue restored', r.after.queue === r.before.queue);
    check('live overall-strength standings restored exactly', r.after.standings === r.before.standings && r.standingsBefore.sorted && r.standingsAfter.sorted);
    check('cumulative strength gains restore exactly and remain visible', r.after.strengthGains === r.before.strengthGains
      && r.standingsBefore.gainsCorrect && r.standingsAfter.gainsCorrect
      && JSON.stringify(r.standingsBefore.gains) === JSON.stringify(r.standingsAfter.gains));
    check('resumed matches keep strength ordering and sequential ranks', r.standingsAfterMatch.sorted && r.standingsAfterMatch.ranks);
    check('resumed acquisitions retain accurate cumulative strength gains', r.standingsAfterMatch.gainsCorrect);
    checkEmpireLabels('before reload', r.labelsBefore);
    checkEmpireLabels('after reload', r.labelsAfter);
    checkEmpireLabels('resumed match', r.labelsAfterMatch);
    check('campaign playable after reload', r.playableAfterResume);
    if (scenario.finish) {
      check('the reloaded campaign plays on to a champion holding every territory', r.finished.alive === 1 && r.finished.championHoldsAll
        && r.finished.mapShowsChampion, JSON.stringify(r.finished));
      check('one team fell per match all the way through', r.finished.fallen === r.fielded - 1 && r.finished.matches === r.fielded - 1,
        `${r.finished.fallen} fallen in ${r.finished.matches} matches`);
    }
  } catch (e) {
    failures++;
    fail(`    ${e.message}`);
  } finally {
    dom.window.close();
  }
}

await rm(outDir, { recursive: true, force: true });

if (consoleIssues.length) {
  failures++;
  fail(`\n  ${consoleIssues.length} console error(s)/warning(s) during render:`);
  for (const issue of [...new Set(consoleIssues)].slice(0, 10)) fail(`    ${issue}`);
}

console.log(failures ? `\n${failures} check group(s) failed\n` : '\nAll scenarios passed, no console warnings\n');
console.log(`Smoke suite completed in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`);
process.exit(failures ? 1 : 0);

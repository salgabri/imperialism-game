// Football data sets in the running App (docs/design/football-years.md): the setup's Season choice and its loading,
// error and Retry states, a launch built from a set (territory included), saves that resume with no data set, the
// season in names, and the built-in path left as it was. A synthetic CM set is served through an injected fetch, and
// so is one of the built-in earlier seasons, read from public/football/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { SAVE_KEY } from '../src/config.js';
import { CM_CONVERSION, expandCmTuple } from '../src/data/cmPlayers.js';
import { BUILT_IN_SEASONS } from '../src/data/footballSeasons.js';
import { HISTORIC_NATIONS, NATIONS, selectLineup } from '../src/data/teams.js';
import { getSport } from '../src/sports/index.js';
import { FOOTBALL_NORMS } from '../src/data/footballNorms.js';
import { mapRating } from '../src/engine/footballNorms.js';
import { parseCampaign } from '../src/engine/storage.js';
import { BUILT_IN_SETS, onePerSeason, setHasClubs, setHasLayer, setSportOf } from '../src/engine/footballSets.js';
import { buildSetupModel, plainSourceOf } from '../src/screens/setup/setupModel.js';
import { seasonForLayer } from '../src/app/shared.js';
import { bundleComponents, findElement, syncAppFixture, withDom } from './lib/app-harness.mjs';
import { europeMapOf } from '../src/data/domesticScope.js';
// Today's Europe maps, by the index: the built-in season's field by results (eu124b2027).
const TODAY_TOP = europeMapOf('all').id, TODAY_ELITE = europeMapOf('elite').id;

// One bundle, so the test clears the very data set caches the App reads.
const B = await bundleComponents({
  App: 'src/App.jsx',
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });

// ---------- a synthetic data set (fake players, as in scripts/football-sets.test.mjs) ----------

const ID = 'cm0102-2002-05';
const SOURCE = { provider: 'CM 01/02 Update Team', edition: 'CM 01/02', version: 'Test 2002', snapshotDate: '2002-05',
  url: 'https://example.test/cm0102/test-2002', rawScale: 200, conversion: CM_CONVERSION, dobShift: 0 };
const XI = ['gk', 'lb', 'cb', 'cb', 'rb', 'lm', 'cm', 'cm', 'rm', 'st', 'st'];
const EMPTY = '442'; // Luxembourg: nobody in this fake database
const CLUBS = [['Premier League', '826', [['Testford United', 'TFU'], ['Mockley Town', 'MCK'], ['Shamwick City', 'SHC']]],
  ['La Liga', '724', [['Real Ficticio', 'RFI'], ['Atletico Simulado', 'ATS']]]];

function syntheticSet() {
  let next = 1;
  const player = (nation, key, i, club = '') => {
    const cmId = next++;
    return [cmId, `Fake${nation} ${key.toUpperCase()}${i}`, i % 3 ? 0 : `Fakeson Fake${nation} ${i}`, 60 + (cmId * 37) % 140,
      key, NATIONS[nation][0], club, i % 2 ? '' : `19${70 + i}-0${1 + (i % 9)}-1${i % 9}`];
  };
  const expanded = tuples => tuples.map(tuple => expandCmTuple(tuple, SOURCE));
  const strength = tuples => Math.round(selectLineup({ sport: 'football',
    squad: expanded(tuples).map(([name, pos, rating, info]) => ({ name, pos, rating, positions: info.positions })) }).rating);
  // Every nation of today's map (East Germany, a nation of the map's earlier years, is no 2002 set's).
  const nations = Object.fromEntries(Object.keys(NATIONS).filter(nation => !HISTORIC_NATIONS.includes(nation)).map(nation => {
    if ([EMPTY, '499', 'KOS'].includes(nation)) return [nation, [40, 0, []]];
    const squad = XI.map((key, i) => player(nation, key, i));
    return [nation, [strength(squad), squad.length, squad]];
  }));
  const clubs = CLUBS.flatMap(([league, country, rows]) => rows.map(([name, code]) => {
    const squad = XI.map((key, i) => player(country, key, i, name));
    const ratings = expanded(squad).map(row => row[2]);
    return { id: `f-${name.toLowerCase().replaceAll(' ', '-')}`, name, code, league, country, col: '#2255aa',
      str: Math.round(ratings.reduce((sum, r) => sum + r, 0) / ratings.length), squad };
  }));
  const doc = { format: 1, id: ID, version: '', year: 2002, season: '2001/02', label: 'CM 01/02 · Test 2002', local: true,
    source: { ...SOURCE }, nations, clubs, territory: { merged: { 499: '688' }, inactive: ['KOS'] },
    coverage: { players: next - 1, nations: 167, completeXIs: 167, clubs: clubs.length, leagues: 2 } };
  const { version: _version, ...rest } = doc;
  doc.version = `${ID}-${createHash('sha256').update(JSON.stringify(rest)).digest('hex').slice(0, 8)}`;
  return doc;
}
const SET = syntheticSet();
const INDEX = { format: 1, sets: [{ id: ID, version: SET.version, year: 2002, season: '2001/02', label: SET.label,
  provider: SOURCE.provider, local: true, coverage: SET.coverage }] };
const SET_URL = `/football/${ID}.json`;
// Europe's nations on today's map (East Germany, HISTORIC_NATIONS, is on the map of its years only).
const UEFA_NATIONS = Object.entries(NATIONS).filter(([id, nation]) => nation[2] === 'UEFA' && !HISTORIC_NATIONS.includes(id)).length;
// The set's European teams: without Montenegro and Kosovo, which have no federation, and Luxembourg, whom nobody plays
// for (a nation fields a team only with a real side).
const UEFA_FIELD = UEFA_NATIONS - 3;

// ---------- harness ----------

/** fetch over `files` (url → JSON, a promise of it, or an Error to throw), read at call time; else a 404. */
function fakeFetch(files) {
  const calls = [];
  const fetch = async url => {
    calls.push(String(url));
    const body = await files[url];
    if (body instanceof Error) throw body;
    if (body === undefined) return { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
    return { ok: true, status: 200, json: async () => structuredClone(body) };
  };
  return { fetch, calls };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

/** The real App's setup lifecycle (syncAppFixture, real opening) with `files` served as the page's fetch. */
async function withSetup(files, fn, { ids = ['250', '276', '826'], settings = {} } = {}) {
  const { fetch, calls } = fakeFetch(files);
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids,
    settings: { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', role: 'spectator', seed: '11', ...settings } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn({ ...f, files, calls }); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}

/** Mount what the App renders for `name`, and re-render it from the App's current state. */
async function mountPart(app, mount, name) {
  const element = () => findElement(app.render(), name);
  const view = await mount(element());
  return { ...view, refresh: () => act(async () => view.root.render(element())) };
}

/** Pick the set and wait for it, as the player waits on the setup screen (the load starts after a short pause). */
async function chooseSet(app, time) {
  app.pickSetup('dataSet', ID);
  time.advance(200);
  await app.loadSet(ID);
  await settle();
  assert.equal(app.seasonStatus().state, 'ready');
}

const setNames = nation => SET.nations[nation][2].map(tuple => tuple[1]);
/** The listed football seasons' ids (basketball's are listed with them: scripts/nba-seasons.test.mjs). */
// Football's sets: the list holds every sport's earlier seasons.
const footballSetIds = app => app.state.footballSets.filter(set => setSportOf(set.id) === 'football').map(set => set.id);
/** Those the Season choice lists on Nations: each season once, 1993/94's and 1989/90's World Cups giving way to the fans' databases. */
const listedSetIds = app => footballSetIds(app).filter(id => !['wc-1994', 'wc-1990'].includes(id));

const seasonPicker = document => document.getElementById('setup-season');
const seasonNames = document => [...seasonPicker(document).options].map(option => option.textContent);
/** Pick a season in the dropdown as the player does. */
async function pickSeason(document, id) {
  const select = seasonPicker(document);
  select.value = id;
  await act(async () => select.dispatchEvent(new document.defaultView.Event('change', { bubbles: true })));
}
/** The built-in earlier seasons' names: "2025/26" … "1961/62", without their source. */
const EARLIER = BUILT_IN_SEASONS.map(set => set.season);
/** The Season dropdown's names for them: each season once, by its years alone, however its ratings were made (1993/94's
 * and 1989/90's World Cups give way to the fans' databases of those seasons). */
const EARLIER_NAMES = [...new Set(EARLIER)];

// ---------- setup ----------

test('the Season choice offers the built-in season, then every earlier season built in, and reads the local index once', async () => {
  await withSetup({}, async ({ app, calls }) => {
    assert.deepEqual(footballSetIds(app), BUILT_IN_SEASONS.map(set => set.id), 'listed before any request');
    await app.requestSeasons();
    assert.deepEqual(calls, ['/football/index.json']);
    assert.deepEqual(footballSetIds(app), BUILT_IN_SEASONS.map(set => set.id));
    assert.equal(app.seasonStatus().state, 'idle');
    assert.equal(app.state.saveStatus, null, 'a missing index reports nothing');
    await withDom(async ({ document, mount }) => {
      await mountPart(app, mount, 'SetupOverlay');
      assert.equal(seasonPicker(document).tagName, 'SELECT', 'the seasons are a dropdown');
      assert.equal(seasonPicker(document).getAttribute('aria-labelledby'), 'setup-season-label');
      assert.deepEqual(seasonNames(document), ['2026/27', ...EARLIER_NAMES]);
      assert.deepEqual(seasonNames(document).slice(-3), ['1962/63', '1961/62', '1960/61'],
        'a season is named by its years, however its ratings were made');
      assert.deepEqual(EARLIER.slice(0, 3), ['2025/26', '2024/25', '2023/24'], 'the last built-in season, then the earlier ones');
      assert.equal(EARLIER.at(-1), '1960/61', 'back to 1960/61, computed');
      assert.equal(seasonPicker(document).selectedIndex, 0, 'the built-in season by default');
      assert.equal(seasonPicker(document).value, '');
      assert.match(document.getElementById('setup-season-note').textContent, /Earlier seasons use EA FIFA ratings/);
      assert.ok(!document.querySelector('input[webkitdirectory]')
        && ![...document.querySelectorAll('button')].some(button => /season/i.test(button.textContent)), 'no season to load from files');
    });
    app.pickSetup('layer', 'clubs');
    await settle();
    assert.equal(calls.length, 1, 'later picks reuse the answer');
  });
});

test('a listed set adds the Season choice; picking it loads the set, and Launch waits until it is ready', async () => {
  const gate = deferred();
  const files = { '/football/index.json': INDEX, [SET_URL]: gate.promise.then(() => SET) };
  await withSetup(files, async ({ app, calls, time }) => {
    await app.requestSeasons();
    // The local 2001/02 set sits among the seasons, before SI's 3.9.60 of the same season: the later release first.
    const builtInIds = BUILT_IN_SEASONS.map(set => set.id);
    const at = builtInIds.indexOf('cm0102-2001-09');
    assert.deepEqual(footballSetIds(app), [...builtInIds.slice(0, at), ID, ...builtInIds.slice(at)], 'the local set among its season\'s');
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      // Two sets of one season keep their source.
      assert.deepEqual(seasonNames(document), ['2026/27', ...EARLIER_NAMES.slice(0, at), `2001/02 · ${SET.label}`,
        `2001/02 · ${BUILT_IN_SEASONS[at].label}`, ...EARLIER_NAMES.slice(at + 1)]);
      assert.equal(seasonPicker(document).value, '', 'the built-in season is chosen');

      await pickSeason(document, ID);
      assert.equal(app.state.setup.dataSet, ID);
      assert.equal(app.seasonStatus().state, 'loading');
      assert.deepEqual(app.setupTeams(), [], 'nobody is listed until the set loads');
      await view.refresh();
      assert.equal(document.querySelector('.setup-season__loading[role=status]')?.textContent, 'Loading the 2001/02 season…');
      assert.equal(document.querySelector('.setup-launch').disabled, true, 'Launch waits for the set');

      assert.ok(!calls.includes(SET_URL), 'the request waits for the player to stay on the season');
      time.advance(200);
      gate.resolve();
      await app.loadSet(ID);
      await settle();
      assert.deepEqual(app.state.footballSetLoad, { id: ID, state: 'ready', message: null });
      await view.refresh();
      assert.equal(seasonPicker(document).value, ID);
      assert.ok(!document.querySelector('.setup-season__loading'), 'the loading line is gone');
      assert.equal(document.querySelector('.setup-launch').disabled, false);
    });
    const teams = app.setupTeams(), byId = new Map(teams.map(team => [team.id, team]));
    assert.equal(teams.length, UEFA_FIELD, 'the set fields every UEFA nation it has a federation and a side for');
    assert.ok(!byId.has('499') && !byId.has('KOS'), 'Montenegro plays for Serbia and Kosovo has no team');
    assert.ok(!byId.has(EMPTY), 'an empty nation fields no team');
    assert.ok(byId.get('250').players.every(player => setNames('250').includes(player.name)), 'France fields the set\'s players');
    assert.deepEqual(calls, ['/football/index.json', SET_URL], 'one request for the set');
    const model = buildSetupModel(app.state.setup, { managerTeams: teams, season: app.seasonStatus() });
    assert.equal(model.campaignSummary, 'Football · Nations · Europe · 2001/02');
    assert.equal(model.scopes.find(scope => scope.id === 'UEFA').count, UEFA_FIELD);
  });
});

test('a set that cannot load shows the error with Retry; Retry loads it again', async () => {
  const files = { '/football/index.json': INDEX, [SET_URL]: new Error('offline') };
  await withSetup(files, async ({ app, calls, time }) => {
    await app.requestSeasons();
    app.pickSetup('dataSet', ID);
    time.advance(200);
    await settle();
    const status = app.seasonStatus();
    assert.equal(status.state, 'error');
    assert.equal(status.message, 'The 2001/02 season could not be loaded. Football data set cm0102-2002-05 failed to load: offline');
    app.pickSetup('pacing', 'blitz');
    await settle();
    assert.equal(calls.filter(url => url === SET_URL).length, 1, 'a failed set stays failed until Retry');
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      const alert = document.querySelector('.setup-season__error[role=alert]');
      assert.match(alert?.textContent || '', /could not be loaded\. Football data set cm0102-2002-05 failed to load: offline/);
      assert.equal(document.querySelector('.setup-launch').disabled, true);
      files[SET_URL] = SET;
      const retry = [...alert.querySelectorAll('button')].find(button => button.textContent === 'Retry');
      await act(async () => retry.click());
      assert.equal(app.seasonStatus().state, 'loading');
      time.advance(200);
      await app.loadSet(ID);
      await settle();
      assert.equal(app.seasonStatus().state, 'ready');
      await view.refresh();
      assert.ok(!document.querySelector('.setup-season__error'));
      assert.equal(document.querySelector('.setup-launch').disabled, false);
    });
    assert.equal(calls.filter(url => url === SET_URL).length, 2);
  });
});

test('stepping through the seasons fetches only the set the player stays on', async () => {
  const december = { ...structuredClone(SET), id: 'cm0102-2001-12', version: 'cm0102-2001-12-0123abcd', label: 'CM 01/02 · December 2001' };
  const index = { format: 1, sets: [...INDEX.sets, { ...INDEX.sets[0], id: december.id, version: december.version, label: december.label }] };
  const files = { '/football/index.json': index, [SET_URL]: SET, '/football/cm0102-2001-12.json': december };
  await withSetup(files, async ({ app, calls, time }) => {
    await app.requestSeasons();
    // Among SI's built-in 3.9.60 of the same season.
    assert.deepEqual(app.state.footballSets.filter(set => setSportOf(set.id) === 'football' && set.season === '2001/02').map(set => set.id), [ID, december.id, 'cm0102-2001-09'],
      'the later release first');
    assert.deepEqual(buildSetupModel(app.state.setup, { season: app.seasonStatus() }).season.options.filter(option => option.season === '2001/02')
      .map(option => option.name), ['2001/02 · CM 01/02 · Test 2002', '2001/02 · CM 01/02 · December 2001', '2001/02 · CM 01/02 · 3.9.60'],
    'sets of one season keep their source');
    app.pickSetup('dataSet', december.id);
    time.advance(50);
    app.pickSetup('dataSet', ID);
    time.advance(200);
    await app.loadSet(ID);
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    assert.deepEqual(calls, ['/football/index.json', SET_URL]);
  });
});

test('the Season choice names a season by its years alone, each once, never by how its ratings were made', () => {
  // A source beside its years, where two leagues share a season: its label without the words on how its ratings were
  // made, in any case, with the brackets, comma or dot that join them.
  assert.equal(plainSourceOf('AFL (computed)'), 'AFL');
  assert.equal(plainSourceOf('Super League (Computed)'), 'Super League');
  assert.equal(plainSourceOf('Computed · 1994 World Cup'), '1994 World Cup');
  assert.equal(plainSourceOf('NHL 09, converted'), 'NHL 09');
  assert.equal(plainSourceOf('CM 01/02 · 93/94 by Cam F, fan-made'), 'CM 01/02 · 93/94 by Cam F');
  // A player's source on the squad screen, the same way.
  assert.equal(plainSourceOf('1971/72 national team, computed'), '1971/72 national team');
  assert.equal(plainSourceOf('2012 Women\'s Olympic tournament, computed'), '2012 Women\'s Olympic tournament');
  assert.equal(plainSourceOf('The 1975 NFL season, computed'), 'The 1975 NFL season');
  // Hockey's computed seasons: the NHL's by their years alone, the WHA's beside them as the WHA.
  assert.equal(plainSourceOf('Computed from statistics'), '');
  assert.equal(plainSourceOf('WHA, computed from statistics'), 'WHA');
  for (const label of ['FIFA 22', 'Elo from match results, end of 1968 (rough)', 'Precomputed, unconverted, by fan-makers']) {
    assert.equal(plainSourceOf(label), label, `${JSON.stringify(label)} says nothing of how its ratings were made`);
  }
  for (const label of ['', null, undefined]) assert.equal(plainSourceOf(label), '');

  // Football's built-in sets of one season: one is listed, the one chosen first, then a database's over a World Cup's
  // (1993/94's and 1989/90's give way to the fans' CM databases). A database built on this computer always stays, its
  // source beside its years when it shares them. Labels never change.
  const setup = { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', role: 'spectator' };
  const optionsOf = (patch = {}, sets = BUILT_IN_SETS) => buildSetupModel({ ...setup, ...patch }, { season: { sets, state: 'idle' } }).season.options;
  const seasonOf = (options, season) => options.filter(option => option.season === season).map(option => [option.id, option.name]);
  assert.deepEqual(seasonOf(optionsOf(), '1993/94'), [['cm0102-2020-11-cm93', '1993/94']]);
  assert.deepEqual(seasonOf(optionsOf(), '1989/90'), [['cm0102-2017-04-cm89', '1989/90']]);
  assert.deepEqual(seasonOf(optionsOf({ layer: 'clubs' }), '1993/94'), [['cm0102-2020-11-cm93', '1993/94']]);
  assert.deepEqual(seasonOf(optionsOf({ dataSet: 'wc-1994' }), '1993/94'), [['wc-1994', '1993/94']],
    'a setup on the World Cup keeps it chosen, in its season\'s place');
  assert.deepEqual(onePerSeason(BUILT_IN_SETS.filter(set => set.season === '1989/90' && setSportOf(set.id) === 'football')).map(set => set.id), ['cm0102-2017-04-cm89']);
  const local = { id: 'cm0102-1994-05', version: 'cm0102-1994-05-0123abcd', year: 1994, season: '1993/94', label: 'CM 01/02 · 93/94, converted' };
  assert.deepEqual(seasonOf(optionsOf({}, [...BUILT_IN_SETS, local]), '1993/94'),
    [['cm0102-2020-11-cm93', '1993/94 · CM 01/02 · 93/94 by Cam F'], ['cm0102-1994-05', '1993/94 · CM 01/02 · 93/94']]);
  assert.deepEqual(optionsOf().slice(0, 1).map(option => [option.key, option.name, option.label]), [['built-in', '2026/27', '2026/27 · built in']]);
  // Women's football's squad season over the Olympic tournament of its season, which a setup on it keeps.
  const women = { sport: 'womens-football', scope: 'world' };
  assert.deepEqual(seasonOf(optionsOf(women), '2012/13'), [['wsq-2013', '2012/13']]);
  assert.deepEqual(seasonOf(optionsOf({ ...women, dataSet: 'wol-2012' }), '2012/13'), [['wol-2012', '2012/13']]);

  // Every sport's built-in seasons, as each lists those that field the teams chosen: named by their years, a season two
  // leagues share (the AFL's and the NFL's 1960s, Super League's and the ARL's 1997) by its years and league, and
  // none by how its ratings were made (the NHL's beside the WHA's 1970s by its years alone: "Computed from statistics"
  // names no league). Women's football's squad seasons stand in for the World Cup and Olympic seasons of their years.
  const HIDDEN = ['wc-1994', 'wc-1990', 'wwc-2015', 'wol-2012', 'wwc-2011', 'wol-2008', 'wwc-2007', 'wol-2004', 'wwc-2003', 'wol-1996',
    'wwc-1995', 'wwc-1991'];
  for (const sport of new Set(BUILT_IN_SETS.map(set => setSportOf(set.id)))) {
    for (const layer of ['nations', 'clubs'].filter(layer => !(layer === 'clubs' ? getSport(sport).nationsOnly : getSport(sport).clubsOnly))) {
      const own = BUILT_IN_SETS.filter(set => setSportOf(set.id) === sport && setHasLayer(set.id, layer) && !HIDDEN.includes(set.id));
      const shared = season => own.filter(set => set.season === season).length > 1;
      const names = optionsOf({ sport, layer, scope: 'world' }).map(option => option.name);
      assert.deepEqual(names.slice(1), own.map(set => (shared(set.season) ? [set.season, plainSourceOf(set.label)].filter(Boolean).join(' · ') : set.season)),
        `${sport}'s seasons of ${layer}`);
      assert.ok(names.every(name => !/computed|converted|fan-made|built in|estimate/i.test(name)), `${sport}'s ${layer}: ${names.join(', ')}`);
      if (['football', 'womens-football'].includes(sport)) assert.equal(new Set(names).size, names.length, `${sport}'s ${layer}: each season once`);
    }
  }
  assert.deepEqual(optionsOf({ sport: 'american-football', layer: 'clubs', scope: 'world' }).slice(-2).map(option => option.name),
    ['1960 · AFL', '1960 · NFL']);
});

test('while a chosen set loads, step 1 shows none of the built-in season\'s figures or leagues', async () => {
  const gate = deferred();
  const files = { '/football/index.json': INDEX, [SET_URL]: gate.promise.then(() => SET) };
  await withSetup(files, async ({ app, time }) => {
    await app.requestSeasons();
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', 'elite');
    app.pickSetup('dataSet', ID);
    time.advance(200);
    const model = () => buildSetupModel(app.state.setup, { season: app.seasonStatus() });
    const loading = model();
    assert.equal(loading.season.state, 'loading');
    assert.deepEqual(loading.scopes.map(scope => [scope.id, scope.count]), [['all', null], ['elite', null]],
      'a set with no Europe maps offers the two theatres on the world, and the chosen one stays chosen');
    assert.equal(loading.scopeId, 'elite');
    assert.equal(loading.sports.find(sport => sport.id === 'football').note, 'Nations', 'no built-in club count on the card');
    assert.deepEqual(loading.stats.map(stat => stat.value), ['–', '–', '–']);
    assert.equal(loading.status, 'Loading the 2001/02 season…');
    assert.equal(loading.canLaunch, false);
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      const rows = () => [...document.querySelectorAll('[aria-labelledby="setup-theatre-label"] [role=radio]')];
      assert.deepEqual(rows().map(row => row.querySelector('.setup-theatre__count').textContent), ['', '']);
      assert.deepEqual([...document.querySelectorAll('#setup-theatre option')].map(option => option.textContent),
        ['Top 124', 'Elite 32']);
      gate.resolve();
      await app.loadSet(ID);
      await settle();
      await view.refresh();
      assert.deepEqual(rows().map(row => row.querySelector('.setup-theatre__count').textContent),
        ['5 clubs', '5 clubs'], 'the set\'s own counts once it has loaded');
    });
    const ready = model();
    assert.equal(ready.scopeId, 'elite', 'the chosen theatre stays');
    assert.match(ready.status, /^5 clubs · 4 matches · /);
    app.pickSetup('role', 'manager');
    app.pickSetup('managedTeamId', 'f-testford-united');
    const managed = buildSetupModel(app.state.setup, { season: app.seasonStatus(), managerTeams: app.setupTeams() }).managed;
    assert.equal(managed.meta, 'Premier League · Football club', 'read from the set\'s own clubs');

    // Nations too: the theatres are listed, uncounted, until the set loads.
    B.clearFootballSetCache();
    app.pickSetup('layer', 'nations');
    app.retrySet();
    const nations = model();
    assert.equal(nations.season.state, 'loading');
    assert.ok(nations.scopes.length > 1 && nations.scopes.every(scope => scope.count === null));
  });
});

test('a set keeps the built-in season\'s country maps out of the club theatres, and stays with football', async () => {
  await withSetup({ '/football/index.json': INDEX, [SET_URL]: SET }, async ({ app, time }) => {
    await app.requestSeasons();
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', 'domestic:826');
    assert.ok(buildSetupModel(app.state.setup, { season: app.seasonStatus() }).domesticScopes.length > 0, 'country maps on offer');
    await chooseSet(app, time);
    assert.equal(app.state.setup.clubScope, 'all', 'a chosen country falls back to every club');
    const model = buildSetupModel(app.state.setup, { season: app.seasonStatus() });
    assert.deepEqual(model.domesticScopes, [], 'no "One country" group with a set');
    assert.deepEqual(model.scopes.map(scope => [scope.id, scope.count]), [['all', 5], ['elite', 5]]);
    assert.equal(model.sports.find(sport => sport.id === 'football').note, 'Nations · 5 clubs from 2 leagues');
    app.pickSetup('clubScope', 'Serie A');
    assert.equal(app.state.setup.clubScope, 'all', 'one league is not a theatre');
    app.pickSetup('clubScope', 'domestic:826');
    assert.equal(app.state.setup.clubScope, 'all', 'nor is a country map');
    app.pickSetup('clubScope', 'elite');
    assert.equal(app.state.setup.clubScope, 'elite');

    app.pickSetup('sport', 'basketball');
    assert.equal(app.state.setup.dataSet, null, 'basketball resets the season');
    assert.ok(buildSetupModel(app.state.setup, { season: app.seasonStatus() }).season.options
      .every(option => option.id == null || option.id.startsWith('nba-')), 'basketball lists its own seasons');
    app.pickSetup('sport', 'football');
    assert.equal(app.state.setup.dataSet, null);
  });
});

// ---------- launch, saves and names ----------

test('launch builds the nations from the set: Montenegro held by Serbia, Kosovo neutral, an empty nation without a team', async () => {
  const files = { '/football/index.json': INDEX, [SET_URL]: SET };
  await withSetup(files, async ({ app, items, calls, time }) => {
    await app.requestSeasons();
    await chooseSet(app, time);
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.equal(st.aliveIds.length, UEFA_FIELD);
    assert.deepEqual(st.teams['250'].squad.map(player => player.name), setNames('250'));
    assert.ok(st.teams['250'].squad.every(player => player.sourceInfo.source === 'cm0102' && player.gen === false));
    assert.equal(st.teams['250'].str, SET.nations['250'][0]);
    assert.ok(!st.teams[EMPTY] && !(EMPTY in st.own), 'nobody is invented: an empty nation fields no team, its land neutral');
    assert.ok(!st.teams['499'] && st.own['499'] === '688', 'Montenegro starts in Serbia\'s empire');
    assert.ok(!st.teams.KOS && !('KOS' in st.own), 'Kosovo is neutral land');
    for (const settings of [st.settings, st.initialSettings]) {
      assert.deepEqual([settings.dataSet, settings.dataVersion, settings.dataYear, settings.dataSeason], [ID, SET.version, 2002, '2001/02']);
    }
    assert.equal(st.campaignName, 'Football 2001/02 · Europe');
    assert.equal(app.mapOverlaysModel().titleCard.title, 'The European Campaign · 2001/02');
    assert.match(app.ledgerModel().header.kicker, /^The European Campaign · 2001\/02 · /);

    // The checkpoint packs the CM players and needs no data set to come back.
    const text = items.get(SAVE_KEY);
    assert.equal(JSON.parse(text).playerPack.kind, 'cm0102');
    B.clearFootballSetCache();
    files[SET_URL] = new Error('the data set is gone');
    const before = calls.length;
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'squads rebuild exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing', 'resumed at once');
    assert.equal(app.state.saveStatus.ok, true);
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    assert.equal(app.state.own['499'], '688');
    assert.equal(calls.length, before, 'resuming fetched nothing');

    // Saved campaigns name the season of a set campaign.
    app.openStorageDialog('slots');
    await withDom(async ({ document, mount }) => {
      await mountPart(app, mount, 'CampaignStorageDialog');
      const rows = [...document.querySelectorAll('.campaign-storage-list li')];
      assert.equal(rows.length, 1);
      assert.match(rows[0].textContent, /Football 2001\/02 · Europe/);
      const terms = [...rows[0].querySelectorAll('dt')].map(dt => [dt.textContent, dt.nextElementSibling.textContent]);
      assert.deepEqual(terms.find(([term]) => term === 'Season'), ['Season', `2001/02 · ${ID}`]);
    });
  });
});

test('clubs on a set are the set\'s clubs, with their CM squads', async () => {
  await withSetup({ '/football/index.json': INDEX, [SET_URL]: SET }, async ({ app, time }) => {
    await chooseSet(app, time);
    app.pickSetup('layer', 'clubs');
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual(Object.keys(st.teams).sort(), SET.clubs.map(club => club.id).sort());
    assert.deepEqual(st.teams['f-testford-united'].squad.map(player => player.name), SET.clubs[0].squad.map(tuple => tuple[1]));
    assert.equal(st.settings.dataSet, ID);
    assert.equal(st.campaignName, 'Football 2001/02 · Top 124');
  }, { ids: ['250', '276', '826', '724', '380', '056'] });
});

test('Retry this setup loads the set first, and refuses clearly when it cannot', async () => {
  const files = { '/football/index.json': INDEX, [SET_URL]: SET };
  await withSetup(files, async ({ app, time }) => {
    await app.requestSeasons();
    await chooseSet(app, time);
    app.pickSetup('role', 'manager');
    app.pickSetup('managedTeamId', '688');
    app.startCampaign();
    // Serbia's team of 2001/02 is FR Yugoslavia's (src/data/namesOfTheDay.js).
    assert.equal(app.state.campaignName, 'Football 2001/02 · Europe · FR Yugoslavia');
    const first = app.state.campaignId;

    // Serbia is knocked out, and the checkpoint recording it was saved.
    const eliminate = () => app.setState({ managerElimination: { teamId: '688', opponentId: '191', matchId: 'none', placement: 9,
      conquests: 0, signings: 0 }, paused: true, saveStatus: { ok: true, message: 'Progress saved' } });
    eliminate();
    B.clearFootballSetCache();
    const gate = deferred();
    files[SET_URL] = gate.promise.then(() => new Error('offline'));
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'ManagerElimination');
      const note = () => document.querySelector('.manager-note');
      assert.equal(note(), null, 'a saved run needs no note');
      const retrying = app.retryManager();
      await view.refresh();
      assert.equal(note().textContent, 'Loading the 2001/02 season…', 'the dialog says what Retry waits for');
      gate.resolve();
      await retrying;
      await view.refresh();
      assert.ok(app.state.managerElimination, 'the dialog stays open');
      assert.equal(app.state.campaignId, first, 'the campaign stays as it is');
      assert.equal(note().textContent,
        'This setup needs the 2001/02 season, which could not be loaded. Football data set cm0102-2002-05 failed to load: offline');
      assert.ok(note().classList.contains('manager-note--unsaved'));
      assert.deepEqual(app.state.saveStatus, { ok: true, message: 'Progress saved' }, 'the run was saved, and the status still says so');
    });

    // Following the remaining teams while the set loads drops the retry.
    const late = deferred();
    files[SET_URL] = late.promise.then(() => SET);
    const dropped = app.retryManager();
    app.continueAsSpectator();
    late.resolve();
    await dropped;
    assert.equal(app.state.campaignId, first, 'no new campaign behind the player\'s back');
    assert.equal(app.state.managementEnded, true);
    assert.equal(app.state.retrySetup, null);

    B.clearFootballSetCache();
    eliminate();
    files[SET_URL] = SET;
    await app.retryManager();
    assert.notEqual(app.state.campaignId, first, 'the setup starts again');
    assert.equal(app.state.phase, 'playing');
    assert.equal(app.state.managedTeamId, '688');
    assert.equal(app.state.settings.dataVersion, SET.version);
    assert.equal(app.state.own['499'], '688');
    assert.equal(app.state.retrySetup, null);

    // New draw takes the same loading path, then starts the set again on a fresh seed.
    const sameDraw = { id: app.state.campaignId, seed: app.state.seed };
    B.clearFootballSetCache();
    eliminate();
    await app.retryManager({ newDraw: true });
    assert.notEqual(app.state.campaignId, sameDraw.id);
    assert.notEqual(app.state.seed, sameDraw.seed, 'a fresh seed');
    assert.equal(app.state.managedTeamId, '688');
    assert.equal(app.state.settings.dataVersion, SET.version);
  });
});

test('the built-in season launches exactly as before, beside a listed set', async () => {
  await withSetup({ '/football/index.json': INDEX, [SET_URL]: SET }, async ({ app, calls, time }) => {
    await app.requestSeasons();
    await chooseSet(app, time);
    app.pickSetup('dataSet', null);
    assert.equal(app.seasonStatus().state, 'idle');
    app.startCampaign();
    const st = app.state, football = getSport('football');
    assert.equal(st.settings.dataSet, null);
    assert.ok(!['dataVersion', 'dataYear', 'dataSeason'].some(key => key in st.settings), 'no season stamps');
    assert.equal(st.campaignName, 'Football · Europe');
    assert.equal(app.mapOverlaysModel().titleCard.title, 'The European Campaign');
    assert.equal(st.aliveIds.length, UEFA_NATIONS, 'every European nation, Montenegro and Kosovo with their own teams');
    assert.deepEqual(st.teams['499'].squad.map(player => player.name), football.rosters['499'][2].map(row => row[0]));
    assert.equal(st.own['499'], '499');
    assert.equal(calls.filter(url => url === SET_URL).length, 1);
  });
});

// ---------- the built-in earlier seasons ----------

const EA_ID = 'ea-fifa-18';
const EA_URL = `/football/${EA_ID}.json`;
const EA_SET = JSON.parse(readFileSync(new URL(`../public${EA_URL}`, import.meta.url), 'utf8'));

test('an earlier season loads its own file and plays that season\'s EA players; its campaigns resume without the file', async () => {
  const files = { [EA_URL]: EA_SET };
  await withSetup(files, async ({ app, items, calls, time }) => {
    await app.requestSeasons();
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      assert.equal(seasonPicker(document).options[seasonNames(document).indexOf('2017/18')].value, EA_ID);
      await pickSeason(document, EA_ID);
      assert.equal(app.state.setup.dataSet, EA_ID);
      await view.refresh();
      assert.equal(document.querySelector('.setup-season__loading[role=status]')?.textContent, 'Loading the 2017/18 season…');
    });
    time.advance(200);
    await app.loadSet(EA_ID);
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    assert.equal(calls.filter(url => url === EA_URL).length, 1);
    const model = buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), season: app.seasonStatus() });
    assert.equal(model.campaignSummary, 'Football · Nations · Europe · 2017/18');

    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason],
      [EA_ID, EA_SET.version, 2018, '2017/18']);
    assert.equal(st.campaignName, 'Football 2017/18 · Europe');
    assert.deepEqual(st.teams['250'].squad.map(player => player.name), EA_SET.nations['250'][2].map(tuple => tuple[1]), 'France\'s FIFA 18 XI');
    assert.ok(st.teams['250'].squad.every(player => player.sourceInfo.source === 'ea-fc' && player.sourceInfo.edition === 'FIFA 18'
      && player.sourceInfo.url.endsWith('/180002') && player.rating === player.sourceInfo.rawRating), 'EA ratings, unchanged');
    assert.ok(st.teams.KOS, 'Kosovo had joined FIFA by the end of 2017/18');

    // The checkpoint packs the season's players as EA tuples, and the fill's estimates (the nations EA rates short) by the
    // source they share, each led by his name; it needs no file to come back.
    const text = items.get(SAVE_KEY);
    assert.deepEqual(JSON.parse(text).playerPack, { kind: 'ea', source: { edition: 'FIFA 18', update: 2, snapshotDate: '2017-09-18', roster: '180002' },
      estimates: { source: { source: 'estimate', edition: '2017/18 national team, computed', league: 'International football', snapshotDate: '2017-09-18' } } });
    assert.ok(Object.values(JSON.parse(text).teams).some(team => team.squad.some(value => Array.isArray(value) && typeof value[0] === 'string')),
      'an estimate packed');
    B.clearFootballSetCache();
    files[EA_URL] = new Error('the season file is gone');
    const before = calls.length;
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'squads rebuild exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing', 'resumed at once');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    assert.equal(calls.length, before, 'resuming fetched nothing');
  });
});

// ---------- the seasons with nations only ----------

const EARLY_ID = 'ea-fifa-06';
const EARLY_URL = `/football/${EARLY_ID}.json`;
const EARLY_SET = JSON.parse(readFileSync(new URL(`../public${EARLY_URL}`, import.meta.url), 'utf8'));

test('Clubs list no season with nations only, a season keeps the teams, and Clubs take the nearest season with clubs', async () => {
  await withSetup({ [EARLY_URL]: EARLY_SET }, async ({ app, time }) => {
    const setup = () => app.state.setup;
    const modelOf = () => buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), season: app.seasonStatus() });
    const offered = () => modelOf().season.options.map(option => option.id);
    await app.requestSeasons();
    assert.deepEqual(EARLIER.filter(season => season >= '1989/90').slice(-20), ['2006/07', '2005/06', '2004/05', '2003/04', '2002/03', '2001/02',
      '2000/01', '1999/00', '1998/99', '1997/98', '1996/97', '1995/96', '1994/95', '1993/94', '1993/94', '1992/93', '1991/92', '1990/91',
      '1989/90', '1989/90'],
      'the earliest seasons: two of 1993/94 and of 1989/90 (a fan\'s database and a computed World Cup), and every year between computed');
    const before = EARLIER.filter(season => season < '1989/90');
    assert.equal(before.length, 1989 - 1960, 'a season for every year back to 1960/61, computed');
    assert.deepEqual(before.slice(-7), ['1966/67', '1965/66', '1964/65', '1963/64', '1962/63', '1961/62', '1960/61']);
    assert.match(modelOf().season.note, /2005\/06, 2004\/05 and 1989\/90 have nations only/);
    assert.match(modelOf().season.note, /So does every season from 1960\/61 to 1992\/93/);
    assert.match(modelOf().season.note, /Every season fields each nation of its day that played in the four years before, its ratings on one scale/);
    assert.doesNotMatch(modelOf().season.note, /computed|converted|fan-made/i);

    // Clubs list the built-in season and the seasons with clubs. A season with nations only, picked anyway (the
    // dropdown offers no way to), changes nothing: no season changes the teams.
    app.pickSetup('layer', 'clubs');
    app.pickSetup('clubScope', `domestic:${TODAY_ELITE}`);
    app.pickSetup('role', 'manager');
    app.pickSetup('managedTeamId', 'f-arsenal');
    assert.deepEqual(offered(), [null, ...footballSetIds(app).filter(id => setHasClubs(id))]);
    assert.ok(['ea-fifa-07', 'cm0102-2003-10', 'cm0102-2020-11-cm93'].every(id => offered().includes(id)));
    assert.ok(!['ea-fifa-06', 'ea-fifa-05', 'wc-1994', 'nt-1976', 'cm0102-2017-04-cm89'].some(id => offered().includes(id)));
    app.pickSetup('dataSet', EARLY_ID);
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope, setup().managedTeamId], ['clubs', null, `domestic:${TODAY_ELITE}`, 'f-arsenal']);

    // Nations list every season, and the season stays with them. It has no maps of Europe, so the theatre is kept as the
    // plain elite for when clubs come back.
    app.pickSetup('layer', 'nations');
    assert.deepEqual(offered(), [null, ...listedSetIds(app)], 'every football season has nations, each listed once');
    app.pickSetup('dataSet', EARLY_ID);
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope, setup().managedTeamId], ['nations', EARLY_ID, 'elite', '']);
    assert.equal(modelOf().canLaunch, false, 'Launch waits for the season');
    time.advance(200);
    await app.loadSet(EARLY_ID);
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');

    const model = modelOf();
    assert.deepEqual([model.layer, model.season.id, model.campaignSummary], ['nations', EARLY_ID, 'Football · Nations · Europe · 2005/06']);
    assert.equal(model.sports.find(sport => sport.id === 'football').note, 'Nations', 'its card counts no clubs');
    assert.equal(model.canLaunch, true);
    assert.ok(model.teams.some(team => team.id === '250'), 'France is on offer');
    assert.ok(!model.teams.some(team => team.id === '499'), 'Montenegro joined FIFA in 2007');

    // Another pick leaves the nations and the theatre as they are.
    app.pickSetup('scope', 'AFC');
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope], ['nations', EARLY_ID, 'elite']);

    // Clubs: the nearest season with clubs, FIFA 07 (a year on; 2003/04's is two back), on its map of the elite.
    app.pickSetup('layer', 'clubs');
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope], ['clubs', 'ea-fifa-07', 'domestic:eu32r2007']);
    assert.deepEqual([modelOf().layer, modelOf().season.id], ['clubs', 'ea-fifa-07']);
    // Nations straight back give FIFA 06 back, and Clubs again FIFA 07.
    app.pickSetup('layer', 'nations');
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope], ['nations', EARLY_ID, 'elite']);
    app.pickSetup('layer', 'clubs');
    assert.deepEqual([setup().layer, setup().dataSet], ['clubs', 'ea-fifa-07']);

    // A season chosen in between stays, with either teams.
    app.pickSetup('dataSet', 'cm0102-2003-10');
    app.pickSetup('layer', 'nations');
    assert.deepEqual([setup().layer, setup().dataSet], ['nations', 'cm0102-2003-10']);
    app.pickSetup('dataSet', 'ea-fifa-07');
    assert.equal(setup().layer, 'nations', 'the player chooses clubs again if they want them');
    app.pickSetup('layer', 'clubs');
    assert.deepEqual([setup().layer, setup().dataSet, setup().clubScope], ['clubs', 'ea-fifa-07', 'domestic:eu32r2007']);
  });
});

test('a Teams switch keeps a season that fields the teams, else takes the nearest that does, the later of two as near', () => {
  const of = (sport, dataSet, layer, sets) => seasonForLayer({ sport, dataSet }, layer, sets);
  assert.equal(of('football', 'ea-fifa-18', 'clubs'), 'ea-fifa-18', 'a season with clubs keeps them');
  assert.equal(of('football', 'ea-fifa-05', 'clubs'), 'cm0102-2003-10', 'FIFA 05 (2004/05): 2003/04, a year back');
  assert.equal(of('football', 'ea-fifa-06', 'clubs'), 'ea-fifa-07', 'FIFA 06 (2005/06): 2006/07, a year on');
  assert.equal(of('football', 'wc-1994', 'clubs'), 'cm0102-2020-11-cm93', 'the same season from another source');
  assert.equal(of('football', 'nt-1961', 'clubs'), 'cm0102-2020-11-cm93', 'the earliest season with clubs');
  assert.equal(of('hockey', 'nhl-1966', 'nations'), 'nhl-1966', 'a season with nations keeps them');
  assert.equal(of('hockey', 'nhl-1944', 'nations'), 'nhl-1947', 'the first season with three nations');
  assert.equal(of('womens-football', 'eaw-fifa-19', 'clubs'), 'eaw-fifa-23', 'the first season EA rated clubs in');
  assert.equal(of('basketball', 'nba-stats-1986', 'nations'), 'fiba-1986', 'the same season\'s national teams');
  assert.equal(of('basketball', 'fiba-1986', 'clubs'), 'nba-stats-1986', 'and back to its NBA');
  assert.equal(of('football', null, 'clubs'), null, 'the built-in season has both');
  const sets = [{ id: 'cm0102-2005-08-x', year: 2006 }, { id: 'ea-fifa-05', year: 2005 }, { id: 'cm0102-2003-10', year: 2004 }];
  assert.equal(of('football', 'ea-fifa-05', 'clubs', sets), 'cm0102-2005-08-x', 'a year back and a year on: the later');
  assert.equal(of('football', 'ea-fifa-05', 'clubs', []), null, 'a season neither listed nor loaded: the built-in one');
});

test('on screen, Nations and Clubs each list their seasons, a season keeps them, and a switch back restores the season', async () => {
  await withSetup({}, async ({ app }) => {
    await app.requestSeasons();
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      const radio = name => [...document.querySelectorAll('.setup-segmented [role=radio]')].find(button => button.textContent === name);
      const choose = async name => { await act(async () => radio(name).click()); await view.refresh(); };
      const offered = () => [...seasonPicker(document).options].map(option => option.value);
      const checked = () => document.querySelector('.setup-segmented [aria-checked=true]').textContent;
      assert.deepEqual(offered(), ['', ...listedSetIds(app)], 'Nations: every season, each once');
      await choose('Clubs');
      assert.deepEqual(offered(), ['', ...footballSetIds(app).filter(id => setHasClubs(id))], 'Clubs: the seasons with clubs');
      for (const teams of ['Clubs', 'Nations']) {
        await choose(teams);
        for (const id of offered()) {
          await pickSeason(document, id);
          await view.refresh();
          assert.deepEqual([checked(), seasonPicker(document).value], [teams, id], `${id || 'the built-in season'} keeps ${teams}`);
        }
      }

      // FIFA 05 has no clubs: Clubs take the nearest season with them, 2003/04, and Nations straight back FIFA 05.
      await pickSeason(document, 'ea-fifa-05');
      await choose('Clubs');
      assert.deepEqual([checked(), seasonPicker(document).value], ['Clubs', 'cm0102-2003-10']);
      await choose('Nations');
      assert.deepEqual([checked(), seasonPicker(document).value], ['Nations', 'ea-fifa-05']);
    });
  });
});

test('a season with nations only launches its own players, and its campaigns resume without the file', async () => {
  const files = { [EARLY_URL]: EARLY_SET };
  await withSetup(files, async ({ app, items, calls, time }) => {
    await app.requestSeasons();
    await withDom(async ({ document, mount }) => {
      const view = await mountPart(app, mount, 'SetupOverlay');
      assert.equal(seasonPicker(document).options[seasonNames(document).indexOf('2005/06')].value, EARLY_ID);
      await pickSeason(document, EARLY_ID);
      await view.refresh();
      assert.equal(document.querySelector('.setup-season__loading[role=status]')?.textContent, 'Loading the 2005/06 season…');
    });
    time.advance(200);
    await app.loadSet(EARLY_ID);
    await settle();

    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.layer, st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason],
      ['nations', EARLY_ID, EARLY_SET.version, 2006, '2005/06']);
    assert.equal(st.campaignName, 'Football 2005/06 · Europe');
    assert.deepEqual(st.teams['250'].squad.map(player => player.name), EARLY_SET.nations['250'][2].map(tuple => tuple[1]), 'France\'s FIFA 06 XI');
    assert.ok(st.teams['250'].squad.some(player => player.name === 'Zinedine Zidane'), 'Zidane, who had retired by FIFA 07');
    assert.ok(st.teams['250'].squad.every(player => player.sourceInfo.edition === 'FIFA 06' && player.sourceInfo.club === ''
      && player.sourceInfo.url.startsWith('https://fifaindex.com/players/')
      && player.rating === mapRating(FOOTBALL_NORMS[EARLY_ID].map, player.sourceInfo.rawRating)), 'FIFA 06\'s ratings on the one scale');
    assert.ok(!st.teams['499'], 'Montenegro plays as part of Serbia');
    assert.equal(st.own['499'], '688');
    assert.ok(!st.teams.KOS);

    // The checkpoint, its estimates packed beside EA's players, needs no file to come back.
    const text = items.get(SAVE_KEY);
    assert.deepEqual(JSON.parse(text).playerPack, { kind: 'ea', source: { edition: 'FIFA 06', update: 1, snapshotDate: '2005-09-30', roster: '060001' },
      estimates: { source: { source: 'estimate', edition: '2005/06 national team, computed', league: 'International football', snapshotDate: '2005-09-30' } } });
    B.clearFootballSetCache();
    files[EARLY_URL] = new Error('the season file is gone');
    const before = calls.length;
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'squads rebuild exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(calls.length, before, 'resuming fetched nothing');
  });
});

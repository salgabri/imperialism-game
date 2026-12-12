// Women's football's squad seasons (docs/design/womens-football.md, "Squad seasons"): every season from 1983/84 to
// 2014/15, its nations and, from 2010/11, its clubs computed from the squads of the tournaments around it. The method's
// rules, the committed facts and seasons rebuilt byte for byte, history's spot checks, the Season choice, the loader's
// refusals, and a 2014/15 clubs campaign on that season's map of Europe, saved and resumed without the season's file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAVE_KEY } from '../src/config.js';
import { HISTORIC_NATIONS, NATIONS } from '../src/data/teams.js';
import { BUILT_IN_WOMENS_SEASONS } from '../src/data/womensFootballSeasons.js';
import { CLUBS as WOMENS_CLUBS } from '../src/data/clubs.womens-football.js';
import {
  BUILT_IN_SETS, decodeFootballSet, fieldedNations, onePerSeason, seasonSport, setHasClubs, setHasNations, setKindOf, setSportOf,
} from '../src/engine/footballSets.js';
import { parseCampaign } from '../src/engine/storage.js';
import { loadSportData } from '../src/sports/sportData.js';
import { readChallenge } from '../src/screens/setup/challenge.js';
import { SEASON_NOTES } from '../src/screens/setup/setupModel.js';
import { sourceLabel, sourceTitle } from '../src/viewModels/squad.js';
import { clubNameIn, clubOf, samePeople, weightOf } from './lib/womens-squad-seasons.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = file => readFileSync(path.join(root, file), 'utf8');
const MANIFEST = JSON.parse(read('scripts/data/womens-squad-seasons.json'));
const YEARS = Array.from({ length: MANIFEST.seasons.last - MANIFEST.seasons.first + 1 }, (_, i) => MANIFEST.seasons.first + i);
const IDS = YEARS.map(year => `wsq-${year}`);
const committed = id => JSON.parse(read(`public/womens-football/${id}.json`));
const names = (doc, id) => doc.nations[id][2].map(([name]) => name);
const strongest = doc => Object.entries(doc.nations).sort((a, b) => b[1][0] - a[1][0] || a[0].localeCompare(b[0])).map(([id]) => id);
await loadSportData('womens-football');

// ---------- the method ----------

test('one player named two ways is one player; twins and namesakes stay two', () => {
  const row = (name, title, born) => [1, 'MF', name, title, born, null, null, null, 0];
  const tournaments = [
    { key: 'euro-1993', start: '1993-06-30', teams: [{ team: 'Germany', results: 'Germany', players: [
      row('Martina Voss', 'Martina Voss', '1967-12-22'), row('Anja Mittag', null, '1985-05-16')] }] },
    { key: 'wc-1995', start: '1995-06-05', teams: [{ team: 'Germany', results: 'Germany', players: [
      row('Martina Voss-Tecklenburg', 'Martina Voss-Tecklenburg', '1967-12-22'), row('Anja Mittág', null, '1985-05-16'),
      row('Twin One', 'Twin One', '1990-01-01'), row('Twin Two', 'Twin Two', '1990-01-01')] }] },
  ];
  // Folded alike (accents, case): one player, the key of the most squads, then the later's (1995's).
  assert.deepEqual([...samePeople(tournaments)], [['nm:Germany|Anja Mittag', 'nm:Germany|Anja Mittág']]);
  // A married name only by the manifest's pairs; an article's key is kept over a name's.
  const same = samePeople(tournaments, [['wp:Martina Voss', 'wp:Martina Voss-Tecklenburg']]);
  assert.equal(same.get('wp:Martina Voss'), 'wp:Martina Voss-Tecklenburg');
  assert.ok(!same.has('wp:Twin One') && !same.has('wp:Twin Two'), 'twins share a day and a team, never a name');
  assert.throws(() => samePeople(tournaments, [['wp:Nobody', 'wp:Martina Voss']]), /no squad has/);
  // Every pair the manifest lists names two keys the squads hold.
  assert.ok(MANIFEST.people.same.length > 0 && MANIFEST.people.same.every(pair => pair.length === 2 && pair[0] !== pair[1]));
});

test('a squad counts for less each season away, and a player\'s club is the one of her squad nearest the season\'s middle', () => {
  assert.deepEqual([0, 1, -1, 2].map(away => weightOf(away, MANIFEST.method.decay)), [1, 0.5, 0.5, 0.25]);
  const player = { clubs: [[-1, '2014-06-01', ['Tyresö FF', 'Tyresö FF', 'Sweden']], [0, '2015-06-06', ['Paris Saint-Germain', 'Paris Saint-Germain F.C. (Ladies)', 'France']],
    [2, '2016-08-03', ['Lyon', 'Olympique Lyonnais Féminin', 'France']]] };
  const { none, aliases } = MANIFEST.clubs;
  // 2014/15's middle is 31 December 2014: June 2014 and June 2015 are as near, and the later wins; 2016 is two seasons away.
  assert.equal(clubOf(player, 2015, { none, aliases }).key, 'w-paris-saint-germain');
  assert.equal(clubOf(player, 2014, { none, aliases }).key, 'w-tyreso-ff');
  assert.equal(clubOf({ clubs: [[0, '2015-06-06', ['Free agent', null, null]]] }, 2015, { none, aliases }), null);
  assert.equal(clubOf({ clubs: [[3, '2018-06-06', ['Lyon', 'Olympique Lyonnais Féminin', 'France']]] }, 2015, { none, aliases }), null);
  // A club keeps the name of its day.
  const { ids } = MANIFEST.clubs;
  assert.deepEqual([2015, 2018].map(year => clubNameIn(ids['w-arsenal'], year)), ['Arsenal Ladies', 'Arsenal']);
  assert.deepEqual([2006, 2013, 2014].map(year => clubNameIn(ids['w-fc-rosengard'], year)), ['Malmö FF', 'LdB FC Malmö', 'FC Rosengård']);
});

test('the manifest\'s rules: a floor of 65, clubs with eleven internationals, a season of clubs where six field them', () => {
  assert.deepEqual([MANIFEST.seasons.first, MANIFEST.seasons.last], [1984, 2015], 'from the first Euro\'s season to the last before EA');
  assert.equal(MANIFEST.nations.floor, 65);
  assert.deepEqual([MANIFEST.clubs.least, MANIFEST.clubs.minClubs], [11, 6]);
  assert.match(MANIFEST.clubs.rule, /six or more/);
  const leagues = new Set(WOMENS_CLUBS.map(club => club.league));
  for (const [id, club] of Object.entries(MANIFEST.clubs.ids)) {
    assert.match(id, /^w-[a-z0-9-]+$/);
    assert.ok(leagues.has(club.league), `${id}: ${club.league}`);
    assert.ok(Object.hasOwn(NATIONS, club.country), id);
  }
  // Every club article the squads name for a club of the field is one of its ids.
  assert.ok(Object.values(MANIFEST.clubs.aliases).every(id => Object.hasOwn(MANIFEST.clubs.ids, id)));
});

// ---------- the sources and the build ----------

test('the facts rebuild byte for byte from the pinned pages (when they are in data-src/)', t => {
  const { folder, pages } = MANIFEST.sources.wikipedia;
  for (const page of pages) {
    assert.match(page.sha256, /^[0-9a-f]{64}$/, page.title);
    assert.ok(Number.isInteger(page.revision) && page.revision > 0, page.title);
  }
  const missing = pages.filter(page => !existsSync(path.join(root, 'data-src', folder, page.file)));
  const results = path.join(root, 'data-src', 'martj42-womens-results');
  if (missing.length || !existsSync(results)) {
    t.skip(`sources not in data-src/: ${missing.slice(0, 3).map(page => page.file).join(', ') || 'martj42-womens-results'}`);
    return;
  }
  const run = spawnSync(process.execPath, [path.join(root, 'scripts/sync-womens-squad-seasons.mjs'), '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /90 files rebuild byte for byte/);
});

test('every season rebuilds byte for byte from the committed facts, with its credits', () => {
  const run = spawnSync(process.execPath, [path.join(root, 'scripts/build-womens-squad-seasons.mjs'), '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /35 files rebuild byte for byte/);
  const credits = read('public/womens-football/ATTRIBUTION-squads.txt');
  assert.match(credits, /CC BY-SA 4\.0/);
  for (const page of MANIFEST.sources.wikipedia.pages) assert.ok(credits.includes(`revision ${page.revision}`), page.title);
});

// ---------- the seasons ----------

test('each season is built in, decodes, and fields only the nations it lists, eleven players each', () => {
  for (const id of IDS) {
    const listed = BUILT_IN_WOMENS_SEASONS.find(set => set.id === id);
    assert.ok(listed, `${id} is listed`);
    assert.deepEqual(BUILT_IN_SETS.find(set => set.id === id), listed);
    assert.deepEqual([setSportOf(id), setKindOf(id), setHasNations(id)], ['womens-football', 'wsq', true]);
    assert.equal(setHasClubs(id), listed.year >= 2011, `${id}: clubs from 2010/11`);
    const doc = committed(id);
    assert.deepEqual([doc.version, doc.season, doc.label], [listed.version, listed.season, `Computed · ${listed.season} squads`]);
    const sport = seasonSport(decodeFootballSet(doc, id));
    assert.equal(sport.id, 'womens-football');
    assert.deepEqual([...fieldedNations(sport)].sort(), Object.keys(doc.nations).sort(), `${id}: every listed nation fields its side, no one else`);
    assert.equal(doc.identities, undefined);
    for (const [nation, [strength, size, eleven]] of Object.entries(doc.nations)) {
      assert.ok(!HISTORIC_NATIONS.includes(nation), `${id} ${nation}`);
      assert.ok(size >= 11 && strength >= 50 && strength <= 88, `${id} ${NATIONS[nation][0]}`);
      assert.deepEqual(eleven.map(([, position]) => position).sort(), ['DF', 'DF', 'DF', 'DF', 'FW', 'FW', 'GK', 'MF', 'MF', 'MF', 'MF'],
        `${id} ${NATIONS[nation][0]}: a natural XI`);
      for (const [, , rating, source] of eleven) {
        assert.ok(rating >= 1 && rating <= 99);
        assert.deepEqual([source.source, source.snapshotDate, source.edition], ['squads', doc.source.snapshotDate, doc.source.edition]);
      }
    }
  }
  const counts = Object.fromEntries(IDS.map(id => [id, [Object.keys(committed(id).nations).length, committed(id).clubs.length]]));
  assert.deepEqual([counts['wsq-1984'], counts['wsq-1995'], counts['wsq-2011'], counts['wsq-2015']], [[4, 0], [16, 0], [36, 6], [35, 12]]);
});

test('spot checks: each season\'s strongest nations and their stars', () => {
  assert.deepEqual(strongest(committed('wsq-1984')).slice(0, 2), ['752', '826'], 'Sweden and England, the first Euro\'s finalists');
  assert.equal(strongest(committed('wsq-1991'))[0], '156', 'China, the 1991 World Cup\'s hosts, ahead of the champions');
  assert.equal(strongest(committed('wsq-1995'))[0], '578', 'Norway, the 1995 champions');
  assert.equal(strongest(committed('wsq-2003'))[0], '840');
  assert.equal(names(committed('wsq-1995'), '578')[0], 'Hege Riise');
  assert.equal(names(committed('wsq-2007'), '276')[0], 'Birgit Prinz');
  assert.equal(names(committed('wsq-2011'), '076')[0], 'Marta');
  assert.equal(names(committed('wsq-2015'), '840')[0], 'Carli Lloyd');
  // Great Britain's 2012 Olympic squad counts for each player's home nation: England's eleven of 2012/13.
  const england = names(committed('wsq-2013'), '826');
  assert.ok(['Steph Houghton', 'Casey Stoney', 'Karen Bardsley', 'Kelly Smith'].every(name => england.includes(name)), england.join(', '));
});

test('the clubs: eleven internationals each, the name of their day, their league and country, strongest first', () => {
  const doc = committed('wsq-2015');
  assert.deepEqual(doc.clubs.map(club => club.id), ['w-ol-lyonnes', 'w-paris-saint-germain', 'w-vfl-wolfsburg', 'w-fc-rosengard',
    'w-fc-bayern-munchen', 'w-montpellier-fc', 'w-lsk-kvinner', 'w-arsenal', 'w-stabaek', 'w-glasgow-city-fc', 'w-standard-liege', 'w-sparta-praha']);
  const club = id => doc.clubs.find(entry => entry.id === id);
  assert.deepEqual([club('w-ol-lyonnes').name, club('w-arsenal').name, club('w-arsenal').league], ['Olympique Lyonnais', 'Arsenal Ladies', 'Women\'s Super League']);
  assert.ok(doc.clubs.every((entry, i) => !i || entry.str <= doc.clubs[i - 1].str));
  for (const entry of doc.clubs) {
    assert.equal(entry.squad.length, 11);
    assert.ok(entry.squad.every(([, , , source]) => source.club === entry.name && source.source === 'squads'), entry.id);
  }
  // Seasons with fewer than six such clubs have none, and no map.
  for (const id of ['wsq-2009', 'wsq-2010']) assert.deepEqual(committed(id).clubs, [], id);
});

test('the Season choice lists each squad season by its years, over the World Cup or Olympic season of the same years', () => {
  const kept = onePerSeason(BUILT_IN_WOMENS_SEASONS).map(set => set.id);
  for (const id of IDS) assert.ok(kept.includes(id), id);
  assert.ok(kept.every(id => !/^w(?:wc|ol)-/.test(id)), 'a squad season stands in for each of them');
  // They stay loadable: a challenge link or a save names them still.
  const link = readChallenge('sport=womens-football&season=wol-2012');
  assert.equal(link.setup.dataSet, 'wol-2012');
  assert.equal(readChallenge('sport=womens-football&season=wsq-2015&teams=clubs').setup.layer, 'clubs');
  assert.equal(readChallenge('sport=womens-football&season=wsq-2010&teams=clubs').setup.layer, 'nations', '2009/10 has nations only');
  assert.match(SEASON_NOTES['womens-football'], /From 2010\/11 the clubs with eleven of those internationals play too/);
});

// ---------- the loader ----------

test('the loader refuses a damaged squad season', () => {
  const doc = committed('wsq-2015');
  const refuses = (change, pattern, base = doc) => {
    const copy = structuredClone(base);
    change(copy);
    assert.throws(() => decodeFootballSet(copy, copy.id), pattern);
  };
  const first = copy => copy.nations['840'][2][0];
  const clubPlayer = copy => copy.clubs[0].squad[0];
  refuses(copy => { copy.kind = 'wwc'; }, /is not the kind its id names/);
  refuses(copy => { delete copy.source.method; }, /ratings are computed/);
  refuses(copy => { copy.nations['840'][2].pop(); }, /must name its eleven/);
  refuses(copy => { first(copy)[3].id = 'ea:12345'; }, /source must name the player/);
  refuses(copy => { first(copy)[3].xiRank = 2; }, /source must name the player/);
  refuses(copy => { first(copy)[3].source = 'world-cup'; }, /source must name the player/);
  refuses(copy => { first(copy)[3].club = 'Houston Dash'; }, /source club must be absent/);
  refuses(copy => { clubPlayer(copy)[3].club = 'Lyon'; }, /source club must be "Olympique Lyonnais"/);
  refuses(copy => { copy.clubs[0].squad[1] = copy.clubs[0].squad[0]; }, /repeats/);
  refuses(copy => { copy.clubs.push(copy.clubs[0]); }, /id is duplicated/);
  refuses(copy => { copy.clubs[0].league = 'Damallsvenskan'; }, /is not a built-in league/);
  refuses(copy => { copy.identities = { 826: { name: 'Great Britain', code: 'GBR', flagId: 'GBR' } }; }, /identities of their day/);
  // Botswana, which no squad season fields, left active.
  assert.ok(doc.territory.inactive.includes('072'));
  refuses(copy => { copy.territory.inactive = copy.territory.inactive.filter(id => id !== '072'); }, /active with no players/);
  refuses(copy => { copy.clubs = []; }, /lists none/);
  refuses(copy => { copy.clubs = structuredClone(doc.clubs); }, /nations only/, committed('wsq-2010'));
  assert.ok(decodeFootballSet(structuredClone(doc)), 'the file itself loads');
});

// ---------- in the running game ----------

const B = await bundleComponents({
  App: 'src/App.jsx',
  clearDomesticCache: ['src/engine/domestic.js', 'clearDomesticCache'],
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a 2014/15 clubs campaign plays the season\'s twelve clubs on its map of Europe, saves its players whole, and resumes without the file', async () => {
  const doc = committed('wsq-2015');
  const calls = [], gone = new Set();
  const fetch = async url => {
    const at = String(url);
    calls.push(at);
    if (gone.has(at)) throw new Error('the file is gone');
    if (/^\/(?:domestic|womens-football)\/[0-9A-Za-z-]+\.json$/.test(at) && existsSync(path.join(root, 'public', at))) {
      return { ok: true, status: 200, json: async () => JSON.parse(read(`public${at}`)) };
    }
    return { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['826', '250', '276', '840'],
    settings: { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', role: 'spectator', seed: '7' } });
  f.app.opening = B.App.prototype.opening;
  try {
    const { app, items, time } = f;
    app.pickSetup('sport', 'womens-football');
    await app.requestSeasons();
    app.pickSetup('layer', 'clubs');
    app.pickSetup('dataSet', 'wsq-2015');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet, app.state.setup.clubScope], ['clubs', 'wsq-2015', 'domestic:weus2015'],
      'the theatre follows the season');
    time.advance(200);
    await app.loadSet('wsq-2015');
    await app.loadCountry('weus2015');
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason], ['wsq-2015', doc.version, 2015, '2014/15']);
    assert.deepEqual(Object.keys(st.teams).sort(), doc.clubs.map(club => club.id).sort(), 'the season\'s twelve clubs, no one else');
    assert.ok(Object.values(st.teams).every(team => st.own[team.home] === team.id), 'each on its own land');
    assert.deepEqual([st.teams['w-arsenal'].name, st.teams['w-stabaek'].name], ['Arsenal Ladies', 'Stabæk']);
    const player = st.teams['w-ol-lyonnes'].squad[0];
    assert.equal(player.name, doc.clubs[0].squad[0][0]);
    assert.equal(sourceLabel(player), '2014/15 squads', 'never how its ratings were made');
    assert.equal(sourceTitle(player), `2014/15 squads · Team Elo ${player.sourceInfo.teamElo} on ${doc.source.snapshotDate}`);

    const text = items.get(SAVE_KEY);
    B.clearFootballSetCache();
    gone.add('/womens-football/wsq-2015.json');
    const before = calls.length;
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'squads rebuild exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    assert.ok(calls.slice(before).every(at => at !== '/womens-football/wsq-2015.json'), 'resuming needs no season file');
  } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
});

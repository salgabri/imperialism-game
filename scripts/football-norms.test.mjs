// Every football season on one scale (docs/design/football-years.md, "Every nation, one scale"): the scales
// src/data/footballNorms.js holds, as scripts/build-football-norms.mjs fits them, and the seasons as the game loads them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_SEASONS } from '../src/data/footballSeasons.js';
import { FOOTBALL_NORMS, FOOTBALL_NORMS_REFERENCE } from '../src/data/footballNorms.js';
import { GENERATED_RANGE, mapRating, normalizeFootballSet, targetAt } from '../src/engine/footballNorms.js';
import { BUILT_IN_SEASON, decodeFootballSet, fieldedNations, seasonSport } from '../src/engine/footballSets.js';
import { NATIONS, buildTeam, hashStr, makeRng, rosterPlayer, selectLineup } from '../src/data/teams.js';
import { campaignSnapshot, createCampaignId, parseCampaign, serializeCampaign } from '../src/engine/storage.js';
import { KNOT_GAP, MAP_SLOPES, nationsOfTheDay } from './lib/football-norms.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const MANIFEST = read('scripts/data/football-norms.json');
const IDS = BUILT_IN_SEASONS.map(season => season.id);
const decoded = new Map();
const rawOf = id => {
  if (!decoded.has(id)) decoded.set(id, decodeFootballSet(read(`public/football/${id}.json`), id));
  return decoded.get(id);
};
const normalized = id => normalizeFootballSet(rawOf(id), FOOTBALL_NORMS[id], FOOTBALL_NORMS_REFERENCE);
const quantile = (sorted, q) => {
  const at = q * (sorted.length - 1), lo = Math.floor(at), hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
};

test('every built-in season has its scale, fitted on the very file it ships', () => {
  assert.deepEqual(Object.keys(FOOTBALL_NORMS).sort(), IDS.slice().sort(), 'one scale per season, none left over');
  for (const id of IDS) assert.equal(FOOTBALL_NORMS[id].version, read(`public/football/${id}.json`).version, `${id}: a season rebuilt needs npm run build:football-norms`);
});

test('the baseline is the built-in season\'s national XIs, pinned, strongest first', () => {
  const { reference } = MANIFEST;
  assert.deepEqual(FOOTBALL_NORMS_REFERENCE, reference.xi);
  assert.equal(reference.xi.length, reference.nations);
  assert.equal(reference.season, BUILT_IN_SEASON.season, 'pinned on today\'s season (npm run build:football-norms -- --reference)');
  assert.ok(reference.xi.every((xi, i) => i === 0 || xi <= reference.xi[i - 1]));
  // A field the baseline's size takes its XIs place for place; a field of any other size spans the same spread, each
  // nation at the middle of its share of it.
  const size = FOOTBALL_NORMS_REFERENCE.length;
  assert.deepEqual(Array.from({ length: size }, (_, k) => targetAt(k + 1, size, FOOTBALL_NORMS_REFERENCE)), FOOTBALL_NORMS_REFERENCE);
  for (const count of [16, 81, 176]) {
    const top = targetAt(1, count, FOOTBALL_NORMS_REFERENCE), bottom = targetAt(count, count, FOOTBALL_NORMS_REFERENCE);
    assert.ok(top <= FOOTBALL_NORMS_REFERENCE[0] && top >= FOOTBALL_NORMS_REFERENCE[Math.ceil(size / count) - 1], `${count}: ${top}`);
    assert.ok(bottom >= FOOTBALL_NORMS_REFERENCE.at(-1) && bottom <= FOOTBALL_NORMS_REFERENCE[size - Math.ceil(size / count)], `${count}: ${bottom}`);
    const targets = Array.from({ length: count }, (_, k) => targetAt(k + 1, count, FOOTBALL_NORMS_REFERENCE));
    assert.ok(targets.every((t, k) => k === 0 || t <= targets[k - 1]), `${count}: falling with the rank`);
  }
});

test('the Elo facts are the fills\' and the computed seasons\' own: one source, one method, one set of levels', () => {
  const fills = read('scripts/data/football-fills.json'), national = read('scripts/data/national-team-seasons.json');
  assert.deepEqual(MANIFEST.sources.results, fills.sources.results);
  assert.deepEqual(MANIFEST.elo, fills.elo);
  assert.deepEqual(MANIFEST.elo, national.elo);
  assert.deepEqual(MANIFEST.levels, fills.levels);
  const facts = ['scripts/data/football-norms/elo.json', 'scripts/data/football-fills/elo.json', 'scripts/data/national-team-seasons/elo.json']
    .map(read);
  for (const id of IDS) assert.ok(facts.some(file => file.seasons[id]), `${id} has its Elo`);
});

test('each map is one rising line, a source point worth half a point to two between knots', () => {
  for (const id of IDS) {
    const { map } = FOOTBALL_NORMS[id];
    assert.ok(map.length >= 2, id);
    map.forEach(([x, y], k) => {
      if (!k) return;
      const [px, py] = map[k - 1];
      assert.ok(x - px >= KNOT_GAP - 0.05, `${id}: knots ${px} and ${x} too close`);
      const slope = (y - py) / (x - px);
      assert.ok(slope >= MAP_SLOPES[0] - 0.1 && slope <= MAP_SLOPES[1] + 0.1, `${id}: slope ${slope.toFixed(2)} from ${px}`);
    });
    // Whole numbers, rising, held to 1–99.
    const rated = Array.from({ length: 99 }, (_, i) => mapRating(map, i + 1));
    assert.ok(rated.every((r, i) => Number.isInteger(r) && r >= 1 && r <= 99 && (i === 0 || r >= rated[i - 1])), id);
  }
});

test('each season fields every nation of its day that played, by Elo, and no other', () => {
  for (const { id, year } of BUILT_IN_SEASONS) {
    const { order } = FOOTBALL_NORMS[id];
    const ofTheDay = new Set(nationsOfTheDay(year));
    assert.equal(new Set(order).size, order.length, `${id}: no nation twice`);
    assert.ok(order.every(nation => NATIONS[nation] && ofTheDay.has(nation)), `${id}: nations of ${year} only`);
    // At least nine in ten of the day's nations play in the four years before (none in 1960/61's first years less so).
    assert.ok(order.length >= 0.85 * ofTheDay.size, `${id}: ${order.length} of ${ofTheDay.size}`);
  }
  assert.ok(FOOTBALL_NORMS['ea-fc-26'].order.length >= 170 && FOOTBALL_NORMS['nt-1961'].order.length >= 80);
});

test('a season on the one scale: every nation of the order fields eleven or more, generated players marked, the baseline\'s spread', () => {
  const [, ...reference] = [null, ...FOOTBALL_NORMS_REFERENCE];
  const sortedReference = reference.slice().sort((a, b) => a - b);
  for (const id of IDS) {
    const set = normalized(id), raw = rawOf(id), { order } = FOOTBALL_NORMS[id];
    assert.deepEqual(set.fielded, order, id);
    const sport = seasonSport(set);
    assert.deepEqual(fieldedNations(sport).slice().sort(), order.slice().sort(), `${id}: the order, and only it, fields a team`);
    let shortSquads = 0, missed = 0;
    order.forEach((nation, k) => {
      const [, , players] = set.rosters[nation];
      const real = raw.rosters?.[nation]?.[2] ?? [];
      assert.ok(players.length >= 11, `${id} ${nation}: ${players.length} players`);
      const generated = players.filter(([, , , info]) => info?.generated);
      if (real.length >= 11) {
        assert.equal(generated.length, 0, `${id} ${nation}: a full squad is its source's own`);
        return;
      }
      // The real players stay, first; the generated ones are named apart and rated near the nation's strength.
      assert.deepEqual(players.slice(0, real.length).map(([name]) => name), real.map(([name]) => name), `${id} ${nation}`);
      assert.equal(generated.length, players.length - real.length, `${id} ${nation}`);
      const realNames = new Set(real.map(([name]) => name)), names = generated.map(([name]) => name);
      assert.ok(new Set(names).size === names.length && names.every(name => !realNames.has(name)), `${id} ${nation}: generated names apart`);
      const target = targetAt(k + 1, order.length, FOOTBALL_NORMS_REFERENCE);
      assert.ok(generated.every(([, , rating]) => rating >= Math.round(target - GENERATED_RANGE[0]) - 4
        && rating <= Math.round(target + GENERATED_RANGE[1])), `${id} ${nation}`);
      const lineup = selectLineup({ sport: 'football', squad: players.map(rosterPlayer) });
      shortSquads++;
      if (Math.abs(lineup.rating - target) <= 1.5) return;
      // Off its strength only where its real players hold it down (or up) beyond what the generated ones' range makes up.
      missed++;
      const starting = lineup.slots.filter(slot => slot.player?.gen).map(slot => slot.player.rating);
      const mean = starting.reduce((sum, r) => sum + r, 0) / (starting.length || 1);
      assert.ok(!starting.length || (lineup.rating < target ? mean >= target + GENERATED_RANGE[1] - 3 : mean <= target - GENERATED_RANGE[0] + 3),
        `${id} ${nation}: XI ${lineup.rating} for ${target}, its generated starters ${starting.join(', ')}`);
    });
    assert.ok(missed <= Math.max(2, shortSquads * 0.15), `${id}: ${missed} of ${shortSquads} filled squads miss their strength by more than 1.5`);
    // As the game builds them: the XIs spread as the baseline's.
    const xis = order.map(nation => selectLineup(buildTeam(nation, makeRng(hashStr(`norms ${nation}`)), sport)).rating).sort((a, b) => a - b);
    const near = (q, room) => assert.ok(Math.abs(quantile(xis, q) - quantile(sortedReference, q)) <= room,
      `${id}: the XI at ${q} is ${quantile(xis, q).toFixed(1)}, the baseline's ${quantile(sortedReference, q).toFixed(1)}`);
    near(1, 2.5);
    near(0.75, 2);
    near(0.5, 2);
    near(0.25, 3);
  }
});

test('the scales rebuild byte for byte from the season files, their Elo and the baseline', () => {
  const run = spawnSync(process.execPath, ['scripts/build-football-norms.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  assert.match(run.stdout, /2 files rebuild byte for byte/);
});

test('the Elo facts rebuild from the pinned results', { skip: !existsSync(new URL('../data-src/martj42-results/results.csv', import.meta.url))
  && 'data-src/martj42-results/results.csv is not here (npm run sync:football-norms fetches nothing: copy it from the fills\' cache)' }, () => {
  const run = spawnSync(process.execPath, ['scripts/sync-football-norms.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

/** A checkpoint of a 1971/72 campaign on the one scale: the Netherlands and West Germany computed, Albania generated. */
function computedCheckpoint() {
  const id = 'nt-1972', sport = seasonSport(normalized(id)), rng = makeRng(42);
  const teams = Object.fromEntries(['528', '276', '008'].map(nation => [nation, buildTeam(nation, rng, sport)]));
  const [nl, de] = [teams['528'], teams['276']];
  const taken = { ...de.squad[3], from: de.code, fromId: de.id, joined: 1, claimGain: 0.4 };
  nl.squad.push(taken);
  de.squad.splice(3, 1);
  const settings = { sport: 'football', layer: 'nations', scope: 'UEFA', clubScope: 'all', dataSet: id, dataVersion: sport.dataVersion,
    dataYear: sport.dataYear, dataSeason: sport.dataSeason, pacing: 'duel', resolution: 'instant', role: 'spectator' };
  const mark = team => ({ id: team.id, tid: team.id, code: team.code, name: team.name, color: team.col, score: '1', eff: '80.0' });
  const result = { title: 'NETHERLANDS ANNEX WEST GERMANY', winnerId: nl.id, loserId: de.id, player: { ...taken }, replacedPlayer: { ...nl.squad[2] },
    strengthBefore: 84, strengthAfter: 84.4, strengthGain: 0.4, territoryNames: ['Germany'], territoryIds: ['276'] };
  return { phase: 'playing', settings, initialSettings: { ...settings }, teams, own: { 528: nl.id, 276: nl.id, '008': '008' },
    aliveIds: [nl.id, '008'], fallen: [{ id: de.id, r: 1 }], stats: {}, round: 1, matches: 1, queue: [], log: [], seed: 7, rngState: 7,
    conquestIds: ['276'], history: [{ id: 'match-1', aId: nl.id, dId: de.id, winnerId: nl.id, a: mark(nl), b: mark(de), events: [], result }],
    match: null, campaignId: createCampaignId(), revision: 0, campaignName: 'Football 1971/72 · Europe',
    metrics: { acquisitions: [], leaderChanges: 0 }, spin: null, choice: null, series: null, tacticalChoice: null };
}

test('a computed season\'s checkpoint packs its players by the source they share and rebuilds them exactly', () => {
  const snapshot = campaignSnapshot(computedCheckpoint());
  const text = serializeCampaign(snapshot), stored = JSON.parse(text);
  assert.deepEqual(stored.playerPack, { kind: 'nt', source: { source: 'wikidata', edition: '1971/72 national team, computed', snapshotDate: '1972-07-01' } });
  assert.ok(stored.teams['528'].squad.every(Array.isArray) && stored.teams['276'].squad.every(Array.isArray), 'the computed players as tuples');
  assert.deepEqual(stored.teams['528'].squad.at(-1)[4], { from: 'FRG', fromId: '276', joined: 1, claimGain: 0.4 }, 'the transfer\'s extras ride along');
  const albania = stored.teams['008'].squad;
  assert.ok(albania.filter(Array.isArray).length === 8 && albania.filter(player => !Array.isArray(player)).every(player => player.gen === true),
    'Albania\'s eight Wikidata players packed, its generated players whole');
  assert.ok(Array.isArray(stored.history[0].result.player));
  assert.ok(text.length * 1.4 < JSON.stringify(snapshot).length, `${text.length} packed vs ${JSON.stringify(snapshot).length} full`);
  const restored = parseCampaign(text);
  for (const key of ['teams', 'history']) assert.equal(JSON.stringify(restored[key]), JSON.stringify(snapshot[key]), `${key}, key order included`);
});

test('a damaged computed pack is refused', () => {
  const stored = JSON.parse(serializeCampaign(campaignSnapshot(computedCheckpoint())));
  for (const mutate of [
    s => { s.teams['528'].squad[0][1] = 'constructor'; },
    s => { s.teams['528'].squad[0][1] = 'GK/constructor'; },
    s => { s.teams['528'].squad[0][2] = 'ninety'; },
    s => { s.teams['528'].squad[0][3] = null; },
    s => { s.teams['528'].squad[0].length = 3; },
    s => { s.teams['528'].squad[0].push('extras'); },
    s => { s.teams['528'].squad.at(-1).push({}); },
    s => { delete s.playerPack.source.edition; },
    s => { s.playerPack.source.edition = ' '; },
    s => { s.playerPack.source.url = 'https://example.org'; },
    s => { s.playerPack.kind = 'nt2'; },
  ]) {
    const copy = structuredClone(stored);
    mutate(copy);
    assert.throws(() => parseCampaign(JSON.stringify(copy)), /squads are incomplete/, `${mutate}`);
  }
});

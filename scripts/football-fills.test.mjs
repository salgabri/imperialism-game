// The computed fills (docs/design/football-years.md, "Computed fills"; scripts/lib/football-fills.mjs): the rating rule
// and the XI on invented players, the Wikidata reader's first-year rule, the manifest's shared constants and dates, every
// computed player of the committed EA seasons checked against the committed facts, FIFA 05 to FIFA 09 left with no short
// XI, the loader's refusals, the estimate's words, a 2008/09 campaign that shows, saves and resumes them, and the facts
// rebuilt byte for byte where data-src/ has the answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SAVE_KEY } from '../src/config.js';
import { NATIONS, selectLineup } from '../src/data/teams.js';
import { parseCampaign } from '../src/engine/storage.js';
import { sourceLabel, sourceTitle, sourceUrl } from '../src/viewModels/squad.js';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';
import { estimateReason, estimateTitle, isEstimated } from '../src/data/estimates.js';
import { decodeFootballSet, fieldedNations, seasonSport } from '../src/engine/footballSets.js';
import { SEASON_NOTES } from '../src/screens/setup/setupModel.js';
import { expandEaTuple } from '../src/data/eaPlayers.js';
import { wikidataTables } from './lib/national-team-facts.mjs';
import { coverOf } from './lib/national-team-seasons.mjs';
import {
  FEMALE, FILL_LEAGUE, FILL_SOURCE, FILL_YEARS, addedSum, fillEleven, fillTarget, lineLevel, personIndex, placeCandidates, playerRange,
  profileOf, samePersonIn, spreadRatings, teamNations, wikidataName, withoutMalformedDays, womenOf,
} from './lib/football-fills.mjs';
import { sameRecord, updateTeamNations } from './lib/update-team-fill.mjs';
import { FOOTBALL_NORMS, FOOTBALL_NORMS_REFERENCE } from '../src/data/footballNorms.js';
import { normalizeFootballSet } from '../src/engine/footballNorms.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const json = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
const MANIFEST = json('scripts/data/football-fills.json');
const NATIONAL = json('scripts/data/national-team-seasons.json');
const WIKIDATA = json('scripts/data/football-fills/wikidata.json');
const ELO = json('scripts/data/football-fills/elo.json').seasons;
const AUDIT = json('docs/design/football-seasons-audit.json');
const EA = json('scripts/data/ea-seasons.json');
const EA_IDS = [...EA.snapshots, ...EA.site.editions, ...EA.editions, ...EA.legacy.editions, ...EA.early.editions].map(edition => edition.id);
const season = id => json(`public/football/${id}.json`);
const isComputed = tuple => tuple.length === 4;
const D = MANIFEST.profile;
const sum = xs => xs.reduce((total, x) => total + x, 0);

test('the profile read at m places: eleven take D, one takes nothing, and every set sums to zero, strongest first', () => {
  const mean = sum(D) / D.length;
  assert.deepEqual(profileOf(11, D).map(d => Math.round(d * 1e9) / 1e9), D.map(d => Math.round((d - mean) * 1e9) / 1e9));
  assert.deepEqual(profileOf(1, D), [0]);
  for (let m = 1; m <= 11; m++) {
    const d = profileOf(m, D);
    assert.equal(d.length, m);
    assert.ok(Math.abs(sum(d)) < 1e-9, `${m} sum to zero`);
    assert.ok(d.every((x, i) => i === 0 || x <= d[i - 1]), `${m} strongest first`);
  }
  assert.throws(() => profileOf(0, D));
  assert.throws(() => profileOf(12, D));
});

test('added ratings bring the XI to T where an XI member at T can be, sum exactly and keep their order', () => {
  // Four EA players at 70 and seven places: the seven take what the XI needs to reach 75.
  assert.deepEqual(addedSum(7, 280, 11, 75, D), { sum: 825 - 280, held: 0 });
  // One place beside ten EA players far below T: held at T + max D, and far above: held at T + min D.
  assert.deepEqual(addedSum(1, 600, 11, 75, D), { sum: 80, held: 1 });
  assert.deepEqual(addedSum(1, 800, 11, 75, D), { sum: 72, held: -1 });
  assert.deepEqual(playerRange(75, D), [72, 80]);
  assert.deepEqual(playerRange(2, D), [1, 7]);
  const ratings = spreadRatings(545, profileOf(7, D), [1, 99]);
  assert.equal(sum(ratings), 545);
  assert.ok(ratings.every((r, i) => Number.isInteger(r) && (i === 0 || r <= ratings[i - 1])));
  const held = spreadRatings(545, profileOf(7, D), playerRange(75, D));
  assert.ok(held.every((r, i) => r >= 72 && r <= 80 && (i === 0 || r <= held[i - 1])), `${held} within 72–80, strongest first`);
  // Held: the ratings stay in range, though they no longer reach the sum.
  assert.deepEqual(spreadRatings(300, [5, 0, -5], [95, 99]), [99, 99, 95]);
});

test('the line\'s level is the median of the full XIs on it, and T falls 3.2 points for every 100 Elo below the best', () => {
  const points = [{ strength: 86, elo: 2000 }, { strength: 80, elo: 1800 }, { strength: 70, elo: 1500 }];
  // On the line: 86, 80 + 6.4 = 86.4, 70 + 16 = 86.
  assert.equal(lineLevel(points, 2000, 3.2), 86);
  assert.equal(fillTarget(1500, 2000, 86, 3.2), 70);
  assert.equal(fillTarget(2000, 2000, 86, 3.2), 86);
  assert.throws(() => lineLevel([], 2000, 3.2));
});

test('Wikidata\'s stints: one with neither end nor caps covers its first year only for the fills, a typed year is no day', () => {
  const uri = q => `http://www.wikidata.org/entity/${q}`;
  const rank = 'http://wikiba.se/ontology#NormalRank';
  const day = y => `${y}-01-01T00:00:00Z`;
  const answers = {
    teams: [{ team: uri('Q1'), teamLabel: "Ruritania men's national association football team" }],
    stints: [
      { player: uri('Q10'), team: uri('Q1'), st: 's1', rank, start: day(2008), end: null, caps: null, goals: null },
      { player: uri('Q11'), team: uri('Q1'), st: 's2', rank, start: day(2005), end: day(2009), caps: '20', goals: null },
      { player: uri('Q12'), team: uri('Q1'), st: 's3', rank, start: '112020-01-01T00:00:00', end: null, caps: '3', goals: null },
    ],
    players: [10, 11, 12].map(n => ({ player: uri(`Q${n}`), label: `Player ${n}`, mulLabel: null, birth: null, enwiki: null })),
    positions: [],
  };
  const options = { positions: {}, names: { teamSuffix: NATIONAL.names.teamSuffix, ignoreTeams: [], countries: {} }, years: [2004, 2027], openCapsPerYear: 8 };
  const { rows, malformed } = withoutMalformedDays(answers.stints);
  assert.deepEqual(malformed, [['s3', 'start', '112020-01-01T00:00:00']]);
  const national = wikidataTables({ ...answers, stints: rows }, options);
  assert.deepEqual(national.stints.map(s => s[0]), ['Q11'], 'the national-team seasons leave the open stint out');
  const fills = wikidataTables({ ...answers, stints: rows }, { ...options, openFirstYear: true });
  assert.deepEqual(fills.stints, [['Q10', 'Q1', 2008, 2008, null, null, 2], ['Q11', 'Q1', 2005, 2009, 20, null, 0]]);
  assert.equal(fills.audit.firstYearOnly, 1);
  assert.equal(fills.audit.noStart, 1, 'the typed year leaves its stint without a start');
});

test('a woman Wikidata files under a men\'s team plays for no men\'s side: her stints are left out of the facts', () => {
  const entity = q => `http://www.wikidata.org/entity/${q}`;
  const women = womenOf([{ player: entity('Q1'), sex: entity(FEMALE) }, { player: entity('Q2'), sex: entity('Q6581097') },
    { player: entity('Q3'), sex: 'http://www.wikidata.org/.well-known/genid/abc' }]);
  assert.deepEqual([...women], ['Q1']);
  // Haiti's three women's internationals Wikidata files under its men's team are among those left out, and in no season.
  for (const qid of ['Q27943424', 'Q83880803', 'Q83906425']) assert.ok(WIKIDATA.audit.women.includes(qid), qid);
  const left = new Set(WIKIDATA.audit.women);
  assert.ok(!WIKIDATA.stints.some(([player]) => left.has(player)) && !WIKIDATA.players.some(([qid]) => left.has(qid)));
  for (const id of EA_IDS) {
    for (const [, , list] of Object.values(season(id).nations)) assert.ok(!list.some(t => isComputed(t) && left.has(t[3].id.slice(3))), id);
  }
});

test('one person: born the same day with a word in common, or an agreeing name of the same nation or birth year', () => {
  const ea = (name, fullName, dateOfBirth, nationId) => ({ name, nationId, sourceInfo: { fullName, ...(dateOfBirth ? { dateOfBirth } : {}) } });
  const index = personIndex([ea('M. Aboutrika', 'Mohamed Aboutrika', '1978-11-07', '818'), ea('Lee Chung Yong', 'Lee Chung Yong', '1988-07-02', '410'),
    ea('D. Berbatov', 'Dimitar Berbatov', '1981-01-31', '100'), ea('J. Pérez', 'José Pérez', '1990-05-05', '724')]);
  assert.equal(samePersonIn(index, { name: 'Mohamed Aboutrika', born: '1978-11-07' }, '818')?.name, 'M. Aboutrika');
  assert.equal(samePersonIn(index, { name: 'Lee Chung-yong', born: '1988-07-02' }, '410')?.name, 'Lee Chung Yong');
  // EA's birth date off, but the same nation's agreeing name.
  assert.equal(samePersonIn(index, { name: 'Dimitar Berbatov', born: '1981-01-30' }, '100')?.name, 'D. Berbatov');
  // A common name in another nation, born in another year: someone else.
  assert.equal(samePersonIn(index, { name: 'José Pérez', born: '1984-02-02' }, '170'), null);
  // The same name in another nation and the same birth year: the same person.
  assert.equal(samePersonIn(index, { name: 'José Pérez', born: '1990-01-01' }, '170')?.name, 'J. Pérez');
});

test('the XI: EA\'s natural part stays, each short role takes its candidates by caps, EA\'s top-ups only where none is left', () => {
  const ea = (id, pos, rating) => ({ name: `E${id}`, pos, positions: [pos], rating, sourceInfo: { id: `ea:${id}`, source: 'ea-fc' } });
  const wd = (qid, positions, figure, total = 0) => ({ qid, name: `W${qid}`, positions, figure, total, born: null, caps: 1 });
  // Eleven EA players without a goalkeeper or a fourth defender: three of them are top-ups out of position.
  const pool = [ea(1, 'DF', 70), ea(2, 'DF', 70), ea(3, 'DF', 70), ...[4, 5, 6, 7, 8].map(n => ea(n, 'MF', 70 - n)), ea(9, 'FW', 72), ea(10, 'FW', 71), ea(11, 'FW', 60)];
  const squad = pool.slice(); // as pickFootballSquad keeps them: all eleven
  const rate = (m, eaSum, size) => {
    assert.equal(size, 11);
    return Array(m).fill(Math.round((size * 70 - eaSum) / m));
  };
  const filled = fillEleven({ pool, squad, candidates: [wd('Q3', ['DF'], 2), wd('Q1', ['GK'], 5), wd('Q2', ['GK'], 1), wd('Q4', ['MF'], 9)], rate });
  assert.deepEqual(filled.added.map(p => [p.qid, p.role]), [['Q1', 'GK'], ['Q3', 'DF']], 'the capped keeper first, then a defender; no midfielder');
  assert.deepEqual(filled.ea.map(p => p.name).sort(), ['E1', 'E10', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E9']);
  assert.deepEqual(filled.droppedEa.map(p => p.name).sort(), ['E11', 'E8']);
  // No keeper among the candidates: EA's best top-up stays in goal's place, and nobody else is dropped for him.
  const noKeeper = fillEleven({ pool, squad, candidates: [wd('Q3', ['DF'], 2)], rate });
  assert.deepEqual(noKeeper.added.map(p => p.role), ['DF']);
  assert.equal(noKeeper.ea.length, 10);
  // Nothing to add: no fill.
  assert.equal(fillEleven({ pool, squad, candidates: [wd('Q4', ['MF'], 9)], rate }), null);
  // A thin pool with no natural candidate left: a candidate out of position takes the place.
  const thin = [ea(1, 'GK', 60), ...[2, 3, 4, 5].map(n => ea(n, 'DF', 60)), ...[6, 7, 8, 9].map(n => ea(n, 'MF', 60))];
  const out = fillEleven({ pool: thin, squad: thin, candidates: [wd('Q9', ['MF'], 3), wd('Q8', ['FW'], 1)], rate });
  assert.deepEqual(out.added.map(p => [p.qid, p.role]), [['Q9', 'FW'], ['Q8', 'FW']]);
});

test('teams play for the nation of their year: Serbia and Montenegro for Serbia, a merged or not yet admitted shape for none', () => {
  const teams = [['Q1', 'Serbia and Montenegro'], ['Q2', 'Montenegro'], ['Q3', 'Kosovo'], ['Q4', 'Ghana'], ['Q5', 'Malta']];
  assert.deepEqual([...teamNations(teams, 2005, MANIFEST.names)], [['Q1', '688'], ['Q4', '288']]);
  assert.deepEqual([...teamNations(teams, 2020, MANIFEST.names)], [['Q1', '688'], ['Q2', '499'], ['Q3', 'KOS'], ['Q4', '288']]);
});

test('the manifest shares the computed seasons\' constants and names every EA season at its ratings date', () => {
  assert.deepEqual(MANIFEST.elo, NATIONAL.elo);
  assert.deepEqual(MANIFEST.levels, NATIONAL.levels, 'the same confederation levels');
  assert.equal(MANIFEST.strength.perHundredElo, NATIONAL.strength.perHundredElo);
  assert.deepEqual([MANIFEST.xi, MANIFEST.profile, MANIFEST.selection.openCapsPerYear, MANIFEST.selection.ages],
    [NATIONAL.xi, NATIONAL.profile, NATIONAL.selection.openCapsPerYear, NATIONAL.selection.ages]);
  for (const [item, role] of Object.entries(NATIONAL.positions)) assert.equal(MANIFEST.positions[item], role, item);
  for (const [name, nation] of Object.entries(NATIONAL.names.nations.aliases)) assert.equal(MANIFEST.names.nations.aliases[name], nation, name);
  assert.deepEqual(MANIFEST.names.nations.noTeam, NATIONAL.names.nations.noTeam);
  assert.deepEqual(MANIFEST.sources.results, NATIONAL.sources.results, 'the same pinned results');
  for (const file of MANIFEST.sources.wikidata.files) assert.match(file.sha256, /^[0-9a-f]{64}$/, `${file.name} is pinned`);
  for (const id of EA_IDS) {
    const doc = season(id), entry = MANIFEST.seasons.find(s => s.id === id);
    assert.ok(entry, `${id} is a season of the fills`);
    assert.deepEqual([entry.year, entry.date], [doc.year, doc.source.ratingsDate ?? doc.source.snapshotDate], id);
    assert.equal(ELO[id].date, entry.date, `${id}'s Elo is of its ratings date`);
  }
  assert.deepEqual(FILL_YEARS, [Math.min(...MANIFEST.seasons.map(s => s.year)) - 1, Math.max(...MANIFEST.seasons.map(s => s.year))]);
});

test('every computed player of the EA seasons is named for his nation that season, marked, no one twice and no EA player again', () => {
  const person = new Map(WIKIDATA.players.map(row => [row[0], row]));
  const stintsOf = new Map();
  for (const stint of WIKIDATA.stints) (stintsOf.get(stint[0]) || stintsOf.set(stint[0], []).get(stint[0])).push(stint);
  const { least, most } = MANIFEST.selection.ages;
  const untagged = name => name.replace(/ \(\d{4}\)$/, '');
  let computed = 0, named = 0;
  for (const id of EA_IDS) {
    const doc = season(id);
    const audit = AUDIT.seasons.find(s => s.id === id).fill;
    const teamNation = teamNations(WIKIDATA.teams, doc.year, MANIFEST.names);
    const eaPlayers = Object.entries(doc.nations).flatMap(([nation, [, , list]]) => list.filter(t => !isComputed(t)).map(t => {
      const [name, , , sourceInfo] = expandEaTuple(t, doc.source);
      return { name, nationId: nation, sourceInfo };
    }));
    const index = personIndex(eaPlayers);
    const seen = new Set();
    const listed = Object.entries(doc.nations).flatMap(([nation, [, , list]]) => list.filter(isComputed).map(player => [nation, player]));
    assert.equal(!!doc.fill, listed.length > 0, `${id} names the fill exactly when it lists computed players`);
    if (doc.fill) {
      assert.equal(doc.fill.snapshotDate, ELO[id].date);
      assert.equal(doc.coverage.computed, listed.length);
    }
    // The database's players are no one Wikidata adds to any nation of the season.
    const fromWikidata = personIndex(listed.filter(([, [, , , info]]) => info.id.startsWith('wd:')).map(([nation, [name, , , info]]) =>
      ({ name: untagged(name), nationId: nation, sourceInfo: { dateOfBirth: info.dateOfBirth ?? '', fullName: untagged(name) } })));
    for (const [nation, [name, position, rating, info]] of listed) {
      computed++;
      assert.equal(isEstimated({ sourceInfo: info }), true);
      assert.deepEqual([info.source, info.league, info.snapshotDate], [FILL_SOURCE, FILL_LEAGUE, ELO[id].date], `${id} ${name}`);
      assert.ok(!seen.has(info.id), `${id}: ${name} is listed once`);
      seen.add(info.id);
      // Any nation of the day with an Elo, whether or not EA's own players field a side.
      const row = audit.nations.find(entry => entry.id === nation);
      assert.ok(Number.isFinite(row.elo) && !row.why, `${id}: ${NATIONS[nation][0]} has an Elo of the season and was filled`);
      // The audit rounds T to hundredths, so its range may reach half a hundredth further either way.
      const [lo, hi] = [playerRange(row.T - 0.005, MANIFEST.profile)[0], playerRange(row.T + 0.005, MANIFEST.profile)[1]];
      assert.ok(rating >= lo && rating <= hi, `${id}: ${name} at ${rating} lies within ${lo}–${hi} of T ${row.T}`);
      if (info.id.startsWith('cm:')) {
        named++;
        assert.ok(doc.fill.database && info.url === doc.fill.database.url, `${id}: ${name} is in the fill's database`);
        assert.ok(Number.isInteger(info.caps) && info.caps >= 0, `${id}: ${name} has his caps there`);
        assert.ok(row.named.some(text => text.startsWith(`${name} ${position} ${rating} ${info.caps} caps `)), `${id}: the audit names ${name}`);
        const born = info.dateOfBirth ?? null;
        for (const who of [untagged(name), info.fullName].filter(Boolean)) {
          assert.equal(samePersonIn(index, { name: who, born }, nation), null, `${id}: ${name} is no EA player of the season`);
          assert.equal(samePersonIn(fromWikidata, { name: who, born }, nation), null, `${id}: ${name} is no one Wikidata adds`);
        }
        if (born) assert.ok(born <= `${doc.year - 1 - least}-07-01` && born > `${doc.year - 2 - most}-07-01`, `${id}: ${name}, born ${born}, is of age`);
        continue;
      }
      const qid = info.id.slice(3);
      const [, label, born, title, positions] = person.get(qid);
      const shown = wikidataName({ name: label, title }).name;
      assert.ok(name === shown || name.startsWith(`${shown} (`), `${id}: ${name} is Wikidata's ${label}`);
      assert.ok(position.split('/').every(role => positions.includes(role)) || position === positions.join('/'), `${id} ${name} plays ${position}`);
      const stint = stintsOf.get(qid).find(([, team, from, to]) => teamNation.get(team) === nation && from === info.from && to === info.to);
      assert.ok(stint && coverOf(stint[2], stint[3], doc.year) > 0, `${id}: ${name}'s stint covers the season`);
      assert.notEqual(stint[4], 0, `${id}: ${name} was capped`);
      assert.equal(samePersonIn(index, { name: shown, born }, nation), null, `${id}: ${name} is no EA player of the season`);
    }
  }
  assert.ok(computed > 10000, `${computed} computed players`);
  assert.ok(named > 5000, `${named} of them from the Update Team's databases`);
});

test('a damaged Wikidata label gives way to his article\'s title, and the database\'s order keeps one record of a person', () => {
  assert.deepEqual(wikidataName({ name: 'Siёvush Asrori', title: 'Siyovush Asrorov' }), { name: 'Siyovush Asrorov', title: 'Siyovush Asrorov' });
  assert.equal(wikidataName({ name: 'Robert0 Arboleda', title: 'Robert Arboleda (footballer)' }).name, 'Robert Arboleda');
  assert.equal(wikidataName({ name: 'Αrda Güler', title: null }), null, 'no title, no player');
  const plain = { name: 'Arda Güler', title: 'Arda Güler' };
  assert.equal(wikidataName(plain), plain);
  // One person stored twice: the same day under agreeing names, or agreeing full names in the same year.
  const panom = { name: 'Gatoch Panom', fullName: 'Gatoch Panom Yiech', born: '1994-12-30' };
  assert.equal(sameRecord(panom, { name: 'G. Panom', fullName: 'Gatoch Panom', born: '1994-12-30' }), true);
  assert.equal(sameRecord(panom, { name: 'Gatoch Panom', fullName: '', born: '1994-01-01' }), true);
  assert.equal(sameRecord({ name: 'Dorji', fullName: 'Dorji Drudra', born: '1990-03-01' }, { name: 'Dorji', fullName: 'Dorji Dorji', born: '1989-05-01' }), false);
  // The database's players by nation: most caps first, a person once, a damaged name left out, the list cut at `most`.
  const tuple = (cmId, name) => [cmId, name];
  const player = (cmId, name, caps, rating, born, nationId = '231') => ({ name, nationId, caps, rating, tuple: tuple(cmId, name),
    sourceInfo: { fullName: name, dateOfBirth: born, positions: ['MF'], club: 'Club', nationality: 'Ethiopia' } });
  const result = { doc: { source: { id: 'source' } }, players: [
    player(1, 'Gatoch Panom', 30, 50, '1994-12-30'), player(2, 'Gatoch Panom', 30, 48, '1994-12-30'),
    player(3, 'Abel Yalew', 40, 45, '1991-01-01'), player(4, 'Siёvush Asrori', 99, 60, '1992-07-21'),
    player(5, 'Shimelis Bekele', 10, 55, '1990-01-01'), player(6, 'Getaneh Kebede', 10, 58, '1992-01-01'),
  ] };
  const { nations } = updateTeamNations(result, { most: 2 });
  assert.deepEqual(nations.get('231').list.map(entry => [entry.cmId, entry.caps]), [[3, 40], [1, 30]]);
  assert.equal(nations.get('231').cut, true);
  assert.deepEqual(updateTeamNations(result).nations.get('231').list.map(entry => entry.cmId), [3, 1, 6, 5]);
});

test('the database\'s players take each short role in its position first, then the places left out of position', () => {
  const p = (cmId, positions) => ({ cmId, positions });
  const ordered = [p(1, ['FW']), p(2, ['DF']), p(3, ['GK']), p(4, ['MF']), p(5, ['DF']), p(6, ['FW'])];
  assert.deepEqual(placeCandidates({ GK: 1, DF: 1, MF: 0, FW: 0 }, 2, ordered).map(c => [c.cmId, c.role, !!c.outOfPosition]), [[3, 'GK', false], [2, 'DF', false]]);
  // No keeper among them: his place goes to the next player out of position, after every role that has its own.
  assert.deepEqual(placeCandidates({ GK: 1, DF: 2, MF: 0, FW: 0 }, 3, [p(1, ['FW']), p(2, ['DF']), p(5, ['DF'])])
    .map(c => [c.cmId, c.role, !!c.outOfPosition]), [[2, 'DF', false], [5, 'DF', false], [1, 'GK', true]]);
  // Never more than the places left.
  assert.equal(placeCandidates({ GK: 1, DF: 4, MF: 4, FW: 2 }, 3, ordered).length, 3);
});

test('every nation the fill names players for fields on the one scale, a side of EA\'s plays no weaker, and generated players only fill a short side', () => {
  let filled = 0;
  for (const id of EA_IDS) {
    const raw = decodeFootballSet(season(id), id);
    const set = normalizeFootballSet(raw, FOOTBALL_NORMS[id], FOOTBALL_NORMS_REFERENCE);
    const fielded = fieldedNations(seasonSport(set));
    const short = fielded.filter(nation => set.rosters[nation][2].length < 11);
    assert.deepEqual(short, [], `${id}: ${short.map(nation => NATIONS[nation][0]).join(', ')}`);
    for (const row of AUDIT.seasons.find(s => s.id === id).fill.nations.filter(entry => entry.added || entry.named)) {
      filled++;
      assert.ok(fielded.includes(row.id), `${id}: ${row.name} fields`);
      // A side of EA's own plays no weaker; one EA fields none of had only empty places at 40 before, and the one scale
      // holds its XI to its strength (scripts/football-norms.test.mjs).
      if (row.fielded !== false) assert.ok(row.after >= row.before, `${id}: ${row.name} plays no weaker`);
      // Its real players, EA's and the fill's, are the season's; generated players only where they number under eleven.
      const players = set.rosters[row.id][2];
      const real = players.filter(([, , , info]) => !info?.generated);
      assert.equal(real.length, raw.rosters[row.id][2].length, `${id}: ${row.name} keeps every real player`);
      if (real.length >= 11) assert.equal(players.length, real.length, `${id}: ${row.name} is its sources' own`);
    }
  }
  assert.ok(filled > 1500, `${filled} nation-seasons filled`);
});

test('the loader takes computed players only in an EA season\'s nations, named by its fill', () => {
  const doc = season('ea-fifa-09');
  const [nation, [, , list]] = Object.entries(doc.nations).find(([, [, , players]]) => players.some(isComputed));
  const decoded = decodeFootballSet(doc, doc.id);
  const players = decoded.rosters[nation][2];
  assert.equal(players.length, list.length);
  const computed = players.filter(player => isEstimated({ sourceInfo: player[3] }));
  assert.ok(computed.length);
  assert.ok(computed.every(([name, pos, rating, info]) => typeof name === 'string' && /^(GK|DF|MF|FW)/.test(pos) && Number.isInteger(rating) && info.league === FILL_LEAGUE));
  const lineup = selectLineup({ sport: 'football', squad: players.map(([name, listed, rating, info]) => ({ name, pos: listed.split('/')[0], positions: info.positions ?? listed.split('/'), rating })) });
  assert.equal(Math.round(lineup.rating), doc.nations[nation][0], 'the strength is the lineup\'s');
  const copy = () => JSON.parse(JSON.stringify(doc));
  const broken = [
    [d => { delete d.fill; }, /is not an EA player tuple/],
    [d => { d.nations[nation][2].find(isComputed)[3].league = 'NHL'; }, /computed player on Wikidata/],
    [d => { d.nations[nation][2].find(isComputed)[3].source = 'wikidata'; }, /computed player on Wikidata/],
    [d => { d.nations[nation][2].find(isComputed)[2] = 120; }, /is not a computed player/],
    [d => { d.nations[nation][2].find(isComputed)[1] = 'ST'; }, /is not a computed player/],
    [d => { d.fill.method = 'converted'; }, /fill must say/],
    [d => { d.clubs[0].squad.push(d.nations[nation][2].find(isComputed)); }, /is not an EA player tuple/],
  ];
  for (const [change, error] of broken) {
    const d = copy();
    change(d);
    assert.throws(() => decodeFootballSet(d, d.id), error);
  }

  // A player the Update Team's database names: in the fill's database, with his caps there.
  const named = season('ea-fc-26');
  const isNamed = tuple => isComputed(tuple) && tuple[3].id.startsWith('cm:');
  const [other] = Object.entries(named.nations).find(([, [, , players]]) => players.some(isNamed));
  assert.ok(decodeFootballSet(named, named.id).rosters[other][2].some(([, , , info]) => info.id.startsWith('cm:')));
  const namedCopy = () => JSON.parse(JSON.stringify(named));
  const refused = [
    [d => { delete d.fill.database; }, /computed player in the fill's database/],
    [d => { d.fill.database = 'the Update Team'; }, /fill database is not a source/],
    [d => { d.nations[other][2].find(isNamed)[3].url = 'https://example.org/'; }, /computed player in the fill's database/],
    [d => { d.nations[other][2].find(isNamed)[3].caps = 1.5; }, /computed player in the fill's database/],
    [d => { delete d.nations[other][2].find(isNamed)[3].caps; }, /computed player in the fill's database/],
    [d => { d.nations[other][2].find(isNamed)[3].dateOfBirth = '1990'; }, /computed player in the fill's database/],
    [d => { d.nations[other][2].find(isNamed)[3].teamElo = 'high'; }, /computed player in the fill's database/],
    [d => { d.nations[other][2].find(isNamed)[3].id = 'cm:x'; }, /computed player on Wikidata/],
  ];
  for (const [change, error] of refused) {
    const d = namedCopy();
    change(d);
    assert.throws(() => decodeFootballSet(d, d.id), error);
  }
});

test('a computed player says why his rating is an estimate, and the setup\'s note says how EA\'s seasons fill their XIs', () => {
  const player = { sourceInfo: { source: FILL_SOURCE, league: FILL_LEAGUE } };
  assert.equal(estimateTitle(player), 'Estimated rating: EA rated too few of this nation\'s players for an XI, so this one comes from his caps for it that season and its World Football Elo, levelled across confederations');
  assert.equal(estimateReason(player), 'EA rated too few of this nation\'s players for an XI');
  // One the Update Team's database names says so.
  const named = { sourceInfo: { source: FILL_SOURCE, league: FILL_LEAGUE, id: 'cm:17318' } };
  assert.equal(estimateTitle(named), 'Estimated rating: EA rated too few of this nation\'s players for an XI, so this one comes from his caps in the CM 01/02 Update Team\'s database of that season and its World Football Elo, levelled across confederations');
  assert.equal(estimateReason(named), estimateReason(player));
  assert.match(SEASON_NOTES.football, /places EA leaves empty go first to players capped for the nation that season on Wikidata/);
  assert.match(SEASON_NOTES.football, /then \(from 2007\/08\) to those the Update Team's database of that season records for it/);
});

const B = await bundleComponents({
  App: 'src/App.jsx',
  PlayerRow: 'src/components/PlayerRow.jsx',
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a 2008/09 campaign plays Egypt\'s filled eleven, marks the computed players, saves them whole and resumes without the file', async () => {
  const doc = season('ea-fifa-09');
  const calls = [], gone = new Set();
  const fetch = async url => {
    const at = String(url);
    calls.push(at);
    if (gone.has(at)) throw new Error('the file is gone');
    if (at === '/football/ea-fifa-09.json') return { ok: true, status: 200, json: async () => season('ea-fifa-09') };
    return { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['818', '288', '012', '566', '504', '384'],
    settings: { sport: 'football', layer: 'nations', scope: 'CAF', clubScope: 'all', role: 'manager', managedTeamId: '818', seed: '9' } });
  f.app.opening = B.App.prototype.opening;
  try {
    const { app, items, time } = f;
    await app.requestSeasons();
    app.pickSetup('dataSet', 'ea-fifa-09');
    time.advance(200);
    await app.loadSet('ea-fifa-09');
    await settle();
    assert.equal(app.seasonStatus().state, 'ready');
    app.pickSetup('managedTeamId', '818');
    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    const squad = st.teams['818'].squad;
    assert.deepEqual(squad.map(player => player.name), doc.nations['818'][2].map(t => (isComputed(t) ? t[0] : t[1])), 'EA\'s six and the five capped players');
    const computed = squad.filter(isEstimated);
    assert.deepEqual(computed.map(player => player.name), ['Ahmed Hassan', 'Hosny Abd Rabo', 'Wael Gomaa', 'Mohamed Aboutrika', 'Hany Saïd']);
    assert.ok(squad.filter(player => !isEstimated(player)).every(player => player.sourceInfo.source === 'ea-fc'));
    // The squad screen's Source column names the season's national team and links to his article; the tooltip says why
    // it is an estimate.
    const player = computed[0];
    assert.equal(sourceLabel(player), '2008/09 national team');
    assert.equal(sourceUrl(player), 'https://en.wikipedia.org/wiki/Ahmed_Hassan_(footballer%2C_born_1975)');
    assert.equal(sourceTitle(player), estimateTitle(player));
    const row = renderToStaticMarkup(React.createElement(B.PlayerRow, { player }));
    assert.ok(row.includes('<sup>*</sup>') && row.includes(`title="${estimateTitle(player).replace(/'/g, '&#x27;')}"`), 'marked as an estimate');

    // The checkpoint packs EA's players and, under `estimates`, the computed ones, and resumes with no file.
    const text = items.get(SAVE_KEY);
    const { playerPack, teams } = JSON.parse(text);
    assert.equal(playerPack?.kind, 'ea');
    assert.deepEqual(playerPack.estimates, { source: { source: FILL_SOURCE, edition: '2008/09 national team, computed', league: FILL_LEAGUE,
      snapshotDate: doc.fill.snapshotDate } });
    assert.deepEqual(teams['818'].squad.filter(value => Array.isArray(value) && typeof value[0] === 'string').map(value => value[0]),
      computed.map(player => player.name), 'the computed players packed, led by their names');
    // A header or tuple that would not rebuild them is refused.
    for (const change of [
      s => { s.playerPack.estimates.source.league = ''; },
      s => { s.playerPack.estimates.extra = 1; },
      s => { delete s.playerPack.estimates; },
      s => { s.teams['818'].squad.find(value => typeof value[0] === 'string')[1] = 'ST'; },
    ]) {
      const copy = JSON.parse(text);
      change(copy);
      assert.throws(() => parseCampaign(JSON.stringify(copy)), /squads are incomplete/);
    }
    B.clearFootballSetCache();
    gone.add('/football/ea-fifa-09.json');
    const before = calls.length;
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams), 'squads rebuild exactly');
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
    assert.equal(calls.length, before, 'resuming fetched nothing');
  } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
});

test('the facts rebuild byte for byte from the pinned answers (when they are in data-src/)', t => {
  const folder = path.join(root, 'data-src', MANIFEST.sources.wikidata.folder);
  const results = path.join(root, 'data-src', MANIFEST.sources.results.folder, MANIFEST.sources.results.files[0].name);
  if (!existsSync(folder) || !existsSync(results)) { t.skip('data-src/ lacks QLever\'s answers or martj42\'s results'); return; }
  const run = spawnSync(process.execPath, [path.join(root, 'scripts/sync-football-fills.mjs'), '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

// Ice hockey's national teams from beyond the NHL (scripts/lib/hockey-nations.mjs; docs/design/hockey.md, "National
// teams"): the model's parts on small made-up tournaments, then the model as the seasons build it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANADA, MODEL, depthProfile, distinctNames, fitLevels, foldName, linkOf, nationModel, nationSeasons, offsetAt, poolIndex, seasonOfDate, soundOf,
  tournamentTeams,
} from './lib/hockey-nations.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = file => readFileSync(path.join(root, file), 'utf8');

test('a tournament falls in the season of its start: from 1 August, the next', () => {
  assert.equal(seasonOfDate('1972-09-02'), 1973, 'the Summit Series: 1972/73');
  assert.equal(seasonOfDate('1987-08-28'), 1988, 'the Canada Cup of 1987');
  assert.equal(seasonOfDate('1979-04-14'), 1979);
  assert.equal(seasonOfDate('2026-02-11'), 2026);
});

test('names fold for comparing: accents, brackets and case; surnames by their sound across transliterations', () => {
  assert.equal(foldName('Peter Šťastný'), foldName('Peter Stastny'));
  assert.equal(foldName('Sergej Makarov (lední hokejista)'), 'sergej makarov');
  assert.equal(foldName('Steve Smith (1963-04-30)'), 'steve smith');
  assert.equal(foldName('Mats Næslund'), 'mats naeslund');
  assert.equal(soundOf('yakushev'), soundOf('jakusev'));
  assert.equal(soundOf('kharlamov'), soundOf('charlamov'));
  assert.equal(soundOf('tsygankov'), soundOf('cygankov'));
});

const NHL = [
  { key: 'hdb:stastpe01', name: 'Peter Stastny', pos: 'C', rating: 95, nation: '203', team: 'QUE' },
  { key: 'hdb:salmibo01', name: 'Borje Salming', pos: 'D', rating: 90, nation: '752', team: 'TOR' },
  { key: 'hdb:fetisvi01', name: 'Viacheslav Fetisov', pos: 'D', rating: 88, nation: '643', team: 'NJD' },
  { key: 'hdb:smithst01', name: 'Steve Smith (1963-04-30)', pos: 'D', rating: 80, nation: '826', team: 'EDM' },
  { key: 'hdb:smithst02', name: 'Steve Smith (1958-04-04)', pos: 'D', rating: 70, nation: '124', team: 'PHI' },
];

test('a roster player is the NHL\'s by Wikidata\'s id, else his one name, else his nation\'s one surname of that sound', () => {
  const index = poolIndex(NHL);
  assert.equal(linkOf({ keys: ['hdb:salmibo01'], name: 'Börje Salming', pos: 'D', nation: '752' }, index).key, 'hdb:salmibo01');
  assert.equal(linkOf({ keys: [], name: 'Peter Šťastný', pos: 'C', nation: '124' }, index).key, 'hdb:stastpe01',
    'one name in the whole league, whatever team he played for');
  assert.equal(linkOf({ keys: [], name: 'Steve Smith', pos: 'D', nation: '826' }, index).key, 'hdb:smithst01', 'of two namesakes, his nation\'s');
  assert.equal(linkOf({ keys: [], name: 'Vjačeslav Fetisov', pos: 'D', nation: '643' }, index).key, 'hdb:fetisvi01', 'Czech spelling');
  assert.equal(linkOf({ keys: [], name: 'Vjačeslav Fetisov', pos: 'C', nation: '643' }, index), null, 'not a forward');
  assert.equal(linkOf({ keys: [], name: 'Igor Larionov', pos: 'C', nation: '643' }, index), null);
});

test('the depth profile: each rank\'s offset from its club\'s played strength, the mean over the clubs', () => {
  const club = (team, base) => [
    ...Array.from({ length: 12 }, (_, i) => ({ name: `${team}F${i}`, pos: ['C', 'LW', 'RW'][i % 3], rating: base + 6 - i, team })),
    ...Array.from({ length: 6 }, (_, i) => ({ name: `${team}D${i}`, pos: 'D', rating: base + 3 - i, team })),
    { name: `${team}G`, pos: 'G', rating: base + 4, team }, { name: `${team}G2`, pos: 'G', rating: base - 6, team },
  ];
  const profile = depthProfile([...club('A', 80), ...club('B', 90)]);
  assert.equal(profile.F.length, 12);
  assert.ok(profile.F[0] > 0 && profile.F[11] < 0, 'the best forward above the club, the twelfth below');
  assert.ok(Math.abs(profile.F[0] - profile.F[1] - 1) < 1e-9, 'a point a rank, as both clubs');
  assert.equal(offsetAt(profile.F, 1.5), (profile.F[0] + profile.F[1]) / 2, 'a mid-rank reads between');
  assert.equal(offsetAt(profile.G, 9), profile.G[1], 'past the end, the last');
});

/** Two nations at a made-up tournament: the NHL's Canada, and a nation of nobody the NHL has. */
function madeUp(margin) {
  const canada = Array.from({ length: 23 }, (_, i) => ({ key: `hdb:c${i}`, name: `Canadian ${String.fromCharCode(65 + i)}`, pos: ['C', 'LW', 'RW', 'C', 'LW', 'RW', 'C', 'LW', 'RW', 'C', 'LW', 'RW', 'C', 'LW', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'G', 'G'][i],
    rating: 90 - (i % 7), nation: '124', team: i < 12 ? 'MTL' : 'TOR' }));
  const others = Array.from({ length: 22 }, (_, i) => [`name:643:Player ${i}`, i < 2 ? 'G' : i < 9 ? 'D' : 'F', null]);
  const facts = {
    tournaments: [{ id: 'made-up', kind: 'wc', start: '1980-04-10', host: 'Sweden', teams: [{ code: 'CAN', nation: '124', name: 'Canada' }, { code: 'URS', nation: '643', name: 'Soviet Union' }],
      games: Array.from({ length: 6 }, (_, i) => ['1980-04-1' + i, 'URS', 'CAN', 3 + margin, 3, 'REG']),
      rosters: { CAN: canada.map(p => [`en:${p.name}`, p.pos, null]), URS: others }, honours: [['best-goalie', 'name:643:Player 0']] }],
    players: {},
  };
  return { facts, pools: new Map([[1980, canada]]), perPoint: new Map([[1980, 0.35]]) };
}

test('a nation\'s level is what its margins against the anchored side say, a margin worth m a point', () => {
  const at = margin => {
    const { facts, pools, perPoint } = madeUp(margin);
    const { teams, games } = tournamentTeams(facts, pools);
    assert.deepEqual(teams.map(t => [t.code, t.rated.length, t.others.length]), [['CAN', 23, 0], ['URS', 0, 22]]);
    const seasons = nationSeasons(facts, teams);
    const fit = fitLevels({ teams, games, seasons, profiles: new Map([[1980, depthProfile(pools.get(1980))]]), perPoint, model: { ...MODEL, prior: 1e6 } });
    return fit.strengths[1] - fit.strengths[0];
  };
  assert.ok(Math.abs(at(0)) < 0.05, 'level games: level sides');
  assert.ok(Math.abs(at(2) - 2 / 0.35) < 0.1, `two goals a game: 2 ÷ m points (${at(2)})`);
});

test('players are ranked by honours, then selection; forwards take the places their nation-season has fewest of', () => {
  const { facts, pools } = madeUp(0);
  const { teams } = tournamentTeams(facts, pools);
  const seasons = nationSeasons(facts, teams);
  const soviets = seasons['643|1980'];
  assert.deepEqual(soviets.filter(p => p.group === 'G').map(p => [p.name, p.rank, p.honours]), [['Player 0', 1, 6], ['Player 1', 2, 0]],
    'the best goalie, his honour weighed by his own season');
  const forwards = soviets.filter(p => p.group === 'F');
  assert.equal(forwards.length, 13);
  assert.ok(forwards.every(p => p.rank === 7), 'equals share their mid-rank');
  assert.deepEqual(['C', 'LW', 'RW'].map(x => forwards.filter(p => p.pos === x).length), [5, 4, 4]);
});

test('Canada fields none of its players beyond the NHL; a nation below the floor fields none either', () => {
  const { facts, pools, perPoint } = madeUp(0);
  const model = nationModel({ facts, pools, perPoint });
  assert.equal(model.extras.get(1980).length, 22, 'the Soviet Union, level with the anchored Canada, fields its 22');
  assert.ok(model.extras.get(1980).every(p => p.nation === '643'));
  const routed = madeUp(-MODEL.cap);
  const weak = nationModel({ facts: routed.facts, pools: routed.pools, perPoint: routed.perPoint });
  assert.equal(weak.fielded.get('643|1980').fields, false, 'routed by six goals a game: below the floor');
  assert.equal(weak.extras.get(1980), undefined);
});

test('one player under two of his nation\'s keys is one: spellings of one sound, a name with and without its marks', () => {
  const roster = (...entries) => entries.map(([key, pos]) => [key, pos, null]);
  const tournament = (id, start, rosters) => ({ id, kind: 'wc', start, host: null, teams: Object.keys(rosters).map(code => ({ code, nation: { URS: '643', SWE: '752', TCH: '203' }[code], name: code })),
    games: [], rosters: Object.fromEntries(Object.entries(rosters).map(([code, list]) => [code, roster(...list)])), honours: [] });
  const facts = {
    tournaments: [
      tournament('a', '1972-04-07', { URS: [['en:Gennadiy Tsygankov', 'D'], ['en:Vladislav Tretiak', 'G']], SWE: [['name:752:Åke Lassas', 'D'], ['name:752:Ake Lassas', 'F']],
        TCH: [['en:Jiří Holík', 'F'], ['en:Jaroslav Holík', 'F']] }),
      tournament('b', '1973-04-07', { URS: [['cs:Gennadij Cygankov', 'F'], ['name:643:Vladislav Tretjak', 'G']], SWE: [], TCH: [] }),
    ],
    players: { 'en:Gennadiy Tsygankov': { name: 'Gennadiy Tsygankov' }, 'cs:Gennadij Cygankov': { name: 'Gennady Tsygankov' }, 'en:Vladislav Tretiak': { name: 'Vladislav Tretiak' },
      'en:Jiří Holík': { name: 'Jiří Holík' }, 'en:Jaroslav Holík': { name: 'Jaroslav Holík' } },
  };
  const { teams, same } = tournamentTeams(facts, new Map());
  assert.equal(same('643', 'cs:Gennadij Cygankov'), 'en:Gennadiy Tsygankov', 'a defenceman listed once as a forward: one sound, one player');
  assert.equal(same('643', 'name:643:Vladislav Tretjak'), 'en:Vladislav Tretiak', 'an article\'s key before a name as written');
  assert.equal(same('752', 'name:752:Ake Lassas'), 'name:752:Åke Lassas', 'listed twice on one roster, with and without his marks');
  assert.equal(same('203', 'en:Jaroslav Holík'), 'en:Jaroslav Holík', 'two brothers on one roster stay two');
  const soviets = nationSeasons(facts, teams, same);
  // Tsygankov is a defenceman, as two of his three listings say.
  assert.deepEqual(soviets['643|1973'].filter(p => /Tsygankov/.test(p.name)).map(p => [p.name, p.group]), [['Gennadiy Tsygankov', 'D']]);
});

test('namesakes of one nation-season take their year of birth, else their position; an extra the season\'s NHL has is none', () => {
  const facts = { players: { Q1: { born: '1987-01-02' } } };
  assert.deepEqual(distinctNames([{ key: 'Q1', name: 'Mads Christensen', pos: 'C' }, { key: 'en:Mads Christensen (ice hockey, born 1984)', name: 'Mads Christensen', pos: 'D' },
    { key: 'en:Patrick Fischer', name: 'Patrick Fischer', pos: 'C' }, { key: 'name:756:Patrick Fischer', name: 'Patrick Fischer', pos: 'D' }], facts).map(p => p.name),
  ['Mads Christensen (1987)', 'Mads Christensen (1984)', 'Patrick Fischer (C)', 'Patrick Fischer (D)']);
  // The made-up Soviet side's best forward is an NHL player of another nation that season: he plays for it, not as an extra.
  const { facts: made, pools, perPoint } = madeUp(0);
  const withHim = new Map([[1980, [...pools.get(1980), { key: 'hdb:p20', name: 'Player Twenty', pos: 'C', rating: 80, nation: '804', team: 'LAK' }]]]);
  made.tournaments[0].rosters.URS[20][0] = 'name:643:Player Twenty';
  const model = nationModel({ facts: made, pools: withHim, perPoint });
  assert.equal(model.extras.get(1980).length, 21);
  assert.ok(!model.extras.get(1980).some(p => p.name === 'Player Twenty'));
});

// Senior men's international ice hockey (scripts/sync-hockey-internationals.mjs): the parsers on small pages written
// here, the committed facts (scripts/data/hockey-internationals.json) held to their own rules, and, where the cache is
// at hand (data-src/hockey-internationals/, which CI lacks), the facts rebuilt from it byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  boxesOf, codeOfCsName, codeOfName, factsOf, gameDate, honoursOf, labelledRostersOf, lineGamesOf, linksOf, matchSheetOf,
  peopleOf, scoreOf, tableRostersOf, TEAMS,
} from './lib/hockey-internationals.mjs';
import { build, fileOf, identityOf, pageUrl } from './sync-hockey-internationals.mjs';
import { factsText } from './lib/hockey-internationals.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FACTS = path.join(root, 'scripts/data/hockey-internationals.json');
const SOURCES = path.join(root, 'scripts/data/hockey-internationals-sources.json');
const CACHE = path.join(root, 'data-src/hockey-internationals');

const a = (title, text = title, extra = '') => `<a rel="mw:WikiLink" href="https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}" title="${title}"${extra}>${text}</a>`;

// ---------- parsers ----------

test('scores: regulation, ties, overtime, shootouts, awarded results and series tiebreaks', () => {
  assert.deepEqual(scoreOf('4–2'), { a: 4, b: 2, decided: 'REG', aside: null });
  assert.deepEqual(scoreOf('3 – 3'), { a: 3, b: 3, decided: 'TIE', aside: null });
  assert.equal(scoreOf('2–1 OT').decided, 'OT');
  assert.equal(scoreOf('3–2 (2OT)').decided, 'OT');
  assert.equal(scoreOf('4–4 (OT)').decided, 'TIE', 'a round robin game still level after overtime is a tie');
  assert.equal(scoreOf('3–2 (SO)').decided, 'SO');
  assert.equal(scoreOf('2–3 GWS').decided, 'SO');
  assert.deepEqual(scoreOf('5–0 (1–4)'), { a: 5, b: 0, decided: 'REG', aside: '1–4' }, 'an awarded result, the score on the ice aside');
  assert.deepEqual(scoreOf('4–6 (3–4 GWS)'), { a: 4, b: 6, decided: 'REG', aside: '3–4 GWS' }, "a two-game series' tiebreak is not the game's");
  assert.deepEqual(scoreOf('0–2*'), { a: 0, b: 2, decided: 'REG', aside: null });
  assert.equal(scoreOf('v'), null);
  assert.equal(scoreOf(''), null);
  assert.throws(() => scoreOf('3–3 SO'), /level after a shootout/);
  assert.throws(() => scoreOf('3–2 (forfeit)'), /after it/);
});

test('dates: with and without the year, a weekday in front', () => {
  assert.equal(gameDate('17 April', 1975), '1975-04-17');
  assert.equal(gameDate('April 30, 2005', 2005), '2005-04-30');
  assert.equal(gameDate('Friday, 28 August 1987', 1987), '1987-08-28');
  assert.equal(gameDate('6 November 1992', 1993), '1992-11-06');
});

test("teams: the day's identity, Germany West Germany before 1991", () => {
  assert.equal(codeOfName('Soviet Union', 1975), 'URS');
  assert.equal(codeOfName('Germany', 1985), 'FRG');
  assert.equal(codeOfName('Germany', 1995), 'GER');
  assert.equal(codeOfName('Czech Republic', 2001), 'CZE');
  assert.equal(codeOfCsName('SSSR', 1975), 'URS');
  assert.equal(codeOfCsName('Soupiska Švédska', 1975), 'SWE');
  for (const code of ['URS', 'EUN', 'RUS', 'ROC', 'OAR']) assert.equal(TEAMS[code][0], '643', code);
  for (const code of ['TCH', 'CZE']) assert.equal(TEAMS[code][0], '203', code);
  for (const code of ['FRG', 'GER', 'EUA']) assert.equal(TEAMS[code][0], '276', code);
  assert.equal(TEAMS.GDR[0], '278');
  assert.equal(TEAMS.YUG[0], '688');
  assert.equal(TEAMS.EUR[0], null);
  assert.equal(TEAMS.NAM[0], null);
});

test('links: absolute Parsoid links, red links and redirects; files and categories left out', () => {
  const html = `${a('Wayne Gretzky')} <a href="https://cs.wikipedia.org/wiki/Jan_Nov%C3%A1k?action=edit&amp;redlink=1" class="new" title="Jan Novák">Jan Novák</a>`
    + ` ${a('Bobby Hull', 'Hull', ' class="mw-redirect"')} ${a('File:Flag.svg', '')} ${a('Category:Ice hockey', 'x')}`;
  const links = linksOf(html);
  assert.deepEqual(links.map(l => [l.title, l.red, l.redirect, l.lang]), [
    ['Wayne Gretzky', false, false, 'en'], ['Jan Novák', true, false, 'cs'], ['Bobby Hull', false, true, 'en'],
  ]);
});

test('game boxes: date, teams and score of each IceHockeybox in the sections asked for', () => {
  const box = (date, x, score, y) => `<table class="vevent"><tbody><tr class="summary"><td>${date}<br/>12:00</td><td>${a(x)}</td><td>${score}</td><td>${a(y)}</td></tr></tbody></table>`;
  const html = `<h2 id="Group_A">Group A</h2>${box('17 April', 'Sweden', '6–1', 'Finland')}<h2 id="Qualification">Q</h2>${box('10 April', 'Italy', '2–2', 'Japan')}`;
  assert.deepEqual(boxesOf(html, { skip: ['Qualification'] }).map(({ sections, date, a: x, b: y, score }) => [sections, date, x, y, score]),
    [[['Group_A'], '17 April', 'Sweden', 'Finland', '6–1']]);
});

test('game lines: older pages written as text', () => {
  const html = '<h2 id="Results">Results</h2><p>17 April 1955</p><p>Sweden – Finland 6:1 (2:0, 2:1, 2:0)</p><p>USA 4–0 Poland</p>';
  assert.deepEqual(lineGamesOf(html, 1955).map(g => [g.date, g.a, g.b, g.score]),
    [['1955-04-17', 'SWE', 'FIN', '6–1'], ['1955-04-17', 'USA', 'POL', '4–0']]);
});

test('people: lists split at commas, bullets and "a", links kept, captains and clubs dropped', () => {
  const people = peopleOf(`${a('Jiří Holeček')} (C), Vladimír Dzurilla a ${a('Jan Suchý', 'J. Suchý')} (Dukla Jihlava)`);
  assert.deepEqual(people.map(p => [p.title, p.name]), [['Jiří Holeček', 'Jiří Holeček'], [null, 'Vladimír Dzurilla'], ['Jan Suchý', 'J. Suchý']]);
});

test("Czech labelled rosters: goaltenders, defence, forwards; coaches out; each team's own list", () => {
  const html = '<p>1. Československo</p><p>Brankáři: ' + a('Jiří Holeček') + ', Vladimír Dzurilla.<br/>Obránci: '
    + a('Jan Suchý') + '.<br/>Útočníci: ' + a('Václav Nedomanský') + ' • Jaroslav Holík.<br/>Trenér: Vladimír Kostka.</p>';
  const rosters = labelledRostersOf(html, { teamOfLine: text => codeOfCsName(text.replace(/^\d+\.\s*/, ''), 1972) });
  assert.deepEqual(rosters.get('TCH').map(p => [p.pos, p.name]), [
    ['G', 'Jiří Holeček'], ['G', 'Vladimír Dzurilla'], ['D', 'Jan Suchý'], ['F', 'Václav Nedomanský'], ['F', 'Jaroslav Holík'],
  ]);
});

test('roster tables: the team from the heading, positions carried down, statistics read', () => {
  const html = '<h3 id="Canada">Canada</h3><table><tbody><tr><th>Pos.</th><th>Player</th><th>GP</th><th>G</th><th>A</th></tr>'
    + `<tr><td>G</td><td>${a('Martin Brodeur')}</td><td>4</td><td></td><td></td></tr>`
    + `<tr><td>F</td><td>${a('Joe Sakic')}</td><td>6</td><td>4</td><td>3</td></tr>`
    + `<tr><td></td><td>${a('Mario Lemieux')}</td><td>5</td><td>2</td><td>4</td></tr></tbody></table>`;
  const rosters = tableRostersOf(html, { year: 2002 });
  assert.deepEqual(rosters.get('CAN').map(p => [p.pos, p.title, p.stats?.g ?? null]), [['G', 'Martin Brodeur', null], ['F', 'Joe Sakic', 4], ['F', 'Mario Lemieux', 2]]);
});

test("honours: the directorate's best players, the all-star team and the MVP, by whatever wiki's labels", () => {
  const en = '<h2 id="Awards">Awards</h2><ul><li>Best players selected by the directorate:<ul><li>Best Goaltender: ' + a('Ryan Miller')
    + '</li><li>Best Defenceman: ' + a('Brian Rafalski') + '</li><li>Best Forward: ' + a('Jonathan Toews') + '</li></ul></li>'
    + '<li>Media All-Stars:<ul><li>Goaltender: ' + a('Ryan Miller') + '</li><li>Forwards: ' + a('Zach Parise') + ', ' + a('Pavol Demitra') + '</li></ul></li>'
    + '<li>MVP: ' + a('Ryan Miller') + '</li></ul>';
  assert.deepEqual(honoursOf(en, ['Awards'], 2010).map(h => [h.kind, h.person.name]), [
    ['best-goalie', 'Ryan Miller'], ['best-defence', 'Brian Rafalski'], ['best-forward', 'Jonathan Toews'],
    ['all-star', 'Ryan Miller'], ['all-star', 'Zach Parise'], ['all-star', 'Pavol Demitra'], ['mvp', 'Ryan Miller'],
  ]);
  const canadaCup = '<h2 id="Awards">Awards</h2><table><tbody><tr><th>Recipient</th><th>Team</th></tr><tr><th colspan="2">Most Valuable Player</th></tr>'
    + `<tr><td>${a('Bobby Orr')}</td><td>Canada</td></tr><tr><th colspan="2">All-Star team</th></tr>`
    + `<tr><td>G – ${a('Rogie Vachon')}</td><td>Canada</td></tr><tr><th colspan="2">Team MVPs</th></tr>`
    + `<tr><td>${a('Matti Hagman')}</td><td>Finland</td></tr></tbody></table>`;
  assert.deepEqual(honoursOf(canadaCup, ['Awards'], 1976).map(h => [h.kind, h.person.name]), [['mvp', 'Bobby Orr'], ['all-star', 'Rogie Vachon']],
    "each team's best player is not kept");
});

test("match sheets: each team's line-up, substitutes by their letter, French names decoded", () => {
  const sheet = '<P>Allemagne - Kazakhstan 4-2 (0-0, 2-1, 2-1)<BR>Samedi 24 avril</P><P><B>Allemagne</B><BR>Gardien : Olaf K&ouml;lzig.<BR>'
    + 'D&eacute;fenseurs : Stephan Retzer - Mirko L&uuml;demann ; Jan Benda - Rob Leask.<BR>Attaquants : Tomas Martinec - Stefan Ustorf.<BR>'
    + 'Rempla&ccedil;ant : Robert M&uuml;ller (G).</P><P><B>Kazakhstan</B><BR>Gardien :<BR>Vitali Ereme&iuml;ev<BR>Attaquants : Anatoli Filatov - Dmitri Upper.<BR>'
    + 'Entra&icirc;neur : Nikola&iuml; Myshagin</P><P>Retour aux championnats du monde</P>';
  const { a: x, b: y, lineups } = matchSheetOf(sheet);
  assert.deepEqual([x, y], ['GER', 'KAZ']);
  assert.deepEqual(lineups.get('GER').map(p => `${p.pos}:${p.name}`), ['G:Olaf Kölzig', 'D:Stephan Retzer', 'D:Mirko Lüdemann', 'D:Jan Benda', 'D:Rob Leask',
    'F:Tomas Martinec', 'F:Stefan Ustorf', 'G:Robert Müller']);
  assert.deepEqual(lineups.get('KAZ').map(p => `${p.pos}:${p.name}`), ['G:Vitali Eremeïev', 'F:Anatoli Filatov', 'F:Dmitri Upper']);
  assert.equal(matchSheetOf('<p>Nothing here</p>'), null);
});

test('player keys: the Wikidata item, else the article, else the name; a redirect followed; a player listed twice once', () => {
  const person = (lang, title, extra = {}) => ({ lang, title, red: null, redirect: false, name: title, pos: 'F', stats: null, ...extra });
  const tournament = {
    head: { id: 't', kind: 'wc', name: 'T', start: '2000-05-01', end: '2000-05-02', host: null, bestOnBest: false, alsoWorldChampionship: false },
    teams: [{ code: 'CAN', nation: '124', name: 'Canada' }, { code: 'SWE', nation: '752', name: 'Sweden' }],
    games: [{ date: '2000-05-01', a: 'CAN', b: 'SWE', ga: 2, gb: 1, decided: 'REG' }],
    rosters: new Map([
      ['CAN', [person('en', 'Wayne Gretzky'), person('en', 'The Great One', { redirect: true, name: 'Gretzky' }), person('en', 'No Item Player'),
        { lang: 'en', title: null, red: 'Red Link', redirect: false, name: 'R. Link', pos: 'D', stats: null }]],
      ['SWE', [person('cs', 'Börje Salming', { pos: 'D' }), { lang: 'en', title: null, red: null, redirect: false, name: 'Plain Name', pos: 'G', stats: null }]],
    ]),
    honours: [{ kind: 'mvp', person: { lang: 'en', title: null, red: null, redirect: false, name: 'Plain Name' } }],
    sources: [], notes: [], checks: [],
  };
  const items = { 'en:Wayne Gretzky': 'Q209518', 'en:No Item Player': null, 'cs:Börje Salming': 'Q312345' };
  const identity = {
    item: (lang, title) => items[`${lang}:${title}`],
    redirect: () => ({ title: 'Wayne Gretzky', item: 'Q209518' }),
    facts: qid => ({ label: qid === 'Q209518' ? 'Wayne Gretzky' : 'Börje Salming', born: null, positions: qid === 'Q209518' ? ['C'] : ['D'], hrefId: null, nhlId: null, epId: null }),
  };
  const { facts, unmatched } = factsOf([tournament], identity, 'note');
  const [t] = facts.tournaments;
  assert.deepEqual(t.rosters.CAN.map(([key]) => key), ['Q209518', 'en:No Item Player', 'name:124:Red Link'], 'the redirect is the same man: one entry');
  assert.deepEqual(t.rosters.SWE.map(([key]) => key), ['Q312345', 'name:752:Plain Name']);
  assert.deepEqual(t.honours, [['mvp', 'name:752:Plain Name']], "an honour's unlinked player is the roster's player of that name");
  assert.deepEqual(unmatched, []);
  assert.deepEqual(facts.players.Q209518.positions, ['C']);
  assert.deepEqual(facts.players['name:752:Plain Name'].positions, ['G'], "no item: the rosters' position");
});

test('cache paths: Wikipedia articles by title, hockeyarchives.info sheets by path', () => {
  assert.equal(fileOf("en:Ice hockey at the 2010 Winter Olympics – Men's tournament"), "en/Ice_hockey_at_the_2010_Winter_Olympics_–_Men's_tournament.html");
  assert.equal(fileOf('en:AC/DC: a "test"'), 'en/AC%2FDC%3A_a_%22test%22.html');
  assert.equal(fileOf('ha:matches/2004/2004-04-24-Allemagne-Kazakhstan.htm'), 'ha/matches/2004/2004-04-24-Allemagne-Kazakhstan.htm');
  assert.equal(pageUrl('cs', 'Mistrovství světa v ledním hokeji 1972'), 'https://cs.wikipedia.org/wiki/Mistrovstv%C3%AD_sv%C4%9Bta_v_ledn%C3%ADm_hokeji_1972');
  assert.equal(pageUrl('ha', 'mondial2004.htm'), 'https://www.hockeyarchives.info/mondial2004.htm');
});

test("Wikidata's answers: strict once consulted, articles without items before", () => {
  const redirects = { 'en:The Great One': { page: 'Wayne Gretzky', revision: 1, item: 'Q209518' } };
  const before = identityOf([], redirects);
  assert.equal(before.consulted, false);
  assert.equal(before.item('en', 'Wayne Gretzky'), null);
  assert.equal(before.facts('Q209518'), null);
  assert.deepEqual(before.redirect('en', 'The Great One'), { title: 'Wayne Gretzky', item: 'Q209518' });
  const answers = [
    { kind: 'items', lang: 'en', asked: ['Wayne Gretzky', 'Nobody'], answer: { results: { bindings: [{ title: { value: 'Wayne Gretzky' }, item: { value: 'http://www.wikidata.org/entity/Q209518' } }] } } },
    { kind: 'facts', asked: ['Q209518'], answer: { results: { bindings: [
      { item: { value: 'http://www.wikidata.org/entity/Q209518' }, label: { value: 'Wayne Gretzky' }, born: { value: '1961-01-26T00:00:00Z' }, position: { value: 'centre' }, href: { value: 'gretzwa01' } },
    ] } } },
  ];
  const after = identityOf(answers, redirects);
  assert.equal(after.item('en', 'Wayne Gretzky'), 'Q209518');
  assert.equal(after.item('en', 'Nobody'), null);
  assert.throws(() => after.item('en', 'Never Asked'), /never asked/);
  assert.deepEqual(after.facts('Q209518'), { label: 'Wayne Gretzky', born: '1961-01-26', positions: ['C'], hrefId: 'gretzwa01', nhlId: null, epId: null });
});

// ---------- the committed facts ----------

const facts = JSON.parse(readFileSync(FACTS, 'utf8'));
const KINDS = new Set(['wc', 'olympics', 'canada-cup', 'world-cup', 'summit', 'challenge-cup', 'rendez-vous', 'four-nations']);
const HONOURS = new Set(['best-goalie', 'best-defence', 'best-forward', 'all-star', 'mvp']);
const POSITIONS = new Set(['G', 'D', 'F', 'C', 'LW', 'RW', 'W', null]);

test('facts: tournaments are unique, of known kinds, flagged as the task defines', () => {
  const ids = facts.tournaments.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of facts.tournaments) {
    assert.ok(KINDS.has(t.kind), `${t.id}: kind ${t.kind}`);
    assert.match(t.start, /^\d{4}-\d\d-\d\d$/, t.id);
    assert.ok(t.start <= t.end, t.id);
    const year = Number(t.start.slice(0, 4));
    assert.equal(t.alsoWorldChampionship, t.kind === 'olympics' && year < 1972, `${t.id}: alsoWorldChampionship`);
    const bestOnBest = !['wc', 'olympics'].includes(t.kind) || (t.kind === 'olympics' && ((year >= 1998 && year <= 2014) || year === 2026));
    assert.equal(t.bestOnBest, bestOnBest, `${t.id}: bestOnBest`);
  }
  const wcYears = facts.tournaments.filter(t => t.kind === 'wc' || t.alsoWorldChampionship).map(t => Number(t.start.slice(0, 4)));
  for (let y = 1947; y <= 2026; y++) {
    if ([1980, 1984, 1988, 2020].includes(y)) assert.ok(!wcYears.includes(y), `no World Championship in ${y}`);
    else assert.ok(wcYears.includes(y), `the ${y} World Championship`);
  }
});

test("facts: every game's teams are the tournament's, once each, dated within it, scored by the rules", () => {
  for (const t of facts.tournaments) {
    const codes = t.teams.map(team => team.code);
    assert.equal(new Set(codes).size, codes.length, `${t.id}: a team twice`);
    for (const team of t.teams) assert.equal(team.nation, TEAMS[team.code][0], `${t.id}: ${team.code}'s nation`);
    const seen = new Set();
    for (const game of t.games) {
      const [date, x, y, gx, gy, decided] = game;
      const where = `${t.id} ${JSON.stringify(game)}`;
      assert.ok(codes.includes(x) && codes.includes(y) && x !== y, where);
      assert.ok(date >= t.start && date <= t.end, where);
      assert.ok(Number.isInteger(gx) && Number.isInteger(gy) && gx >= 0 && gy >= 0, where);
      assert.ok(['REG', 'OT', 'SO', 'TIE'].includes(decided), where);
      if (decided === 'TIE') assert.equal(gx, gy, where);
      else assert.notEqual(gx, gy, where);
      if (decided === 'SO') assert.equal(Math.abs(gx - gy), 1, where);
      const key = [date, ...[x, y].sort(), ...(x < y ? [gx, gy] : [gy, gx])].join('|');
      assert.ok(!seen.has(key), `${where}: twice`);
      seen.add(key);
    }
    for (const code of codes) assert.ok(t.games.some(g => g[1] === code || g[2] === code), `${t.id}: ${code} plays no game`);
  }
});

test("facts: rosters are the tournament's teams', each with a goaltender, a player once; honours' players known", () => {
  for (const t of facts.tournaments) {
    const codes = t.teams.map(team => team.code);
    for (const [code, roster] of Object.entries(t.rosters)) {
      assert.ok(codes.includes(code), `${t.id}: a roster for ${code}, no team of the tournament`);
      assert.ok(roster.some(([, pos]) => pos === 'G'), `${t.id} ${code}: no goaltender`);
      const keys = roster.map(([key]) => key);
      assert.equal(new Set(keys).size, keys.length, `${t.id} ${code}: a player twice`);
      for (const [key, pos, stats] of roster) {
        assert.ok(facts.players[key], `${t.id} ${code}: ${key} is not among the players`);
        assert.ok(POSITIONS.has(pos), `${t.id} ${code}: ${key}'s position ${pos}`);
        if (stats) assert.deepEqual(Object.keys(stats).filter(k => !(pos === 'G' ? ['gp', 'min', 'ga'] : ['gp', 'g', 'a']).includes(k)), [], `${t.id} ${key}`);
      }
    }
    for (const [kind, key] of t.honours) {
      assert.ok(HONOURS.has(kind), `${t.id}: honour ${kind}`);
      assert.ok(facts.players[key], `${t.id}: ${kind} ${key} is not among the players`);
    }
    assert.ok(t.sources.length, `${t.id}: no sources`);
  }
});

test('facts: players keyed by item, article or name; Wikidata facts well formed', () => {
  for (const [key, p] of Object.entries(facts.players)) {
    if (p.qid) assert.equal(key, p.qid);
    else assert.match(key, /^(?:[a-z]{2,3}:.+|name:(?:\d{3}|[A-Z]{3}):.+)$/, key);
    assert.ok(p.name, key);
    if (p.born) assert.match(p.born, /^-?\d{4}-\d\d-\d\d$/, key);
    for (const pos of p.positions) assert.ok(POSITIONS.has(pos) && pos, `${key}: position ${pos}`);
  }
  const used = new Set(facts.tournaments.flatMap(t => [...Object.values(t.rosters).flat().map(([key]) => key), ...t.honours.map(([, key]) => key)]));
  for (const key of Object.keys(facts.players)) assert.ok(used.has(key), `${key} is in no roster`);
});

test('facts: the Soviet Union fields a roster at every tournament it played from 1954', () => {
  for (const t of facts.tournaments.filter(t => t.teams.some(team => team.code === 'URS'))) {
    assert.ok(t.rosters.URS?.length >= 15, `${t.id}: the Soviet roster`);
  }
  const wc2016 = facts.tournaments.find(t => t.id === 'world-cup-2016');
  assert.deepEqual(wc2016.teams.filter(team => team.nation === null).map(team => team.code).sort(), ['EUR', 'NAM']);
});

// ---------- the facts rebuilt ----------

test('the facts rebuild byte for byte from the pinned cache', { skip: !existsSync(CACHE) && 'data-src/hockey-internationals/ is not here (CI has no data-src/)' }, async () => {
  const sources = JSON.parse(readFileSync(SOURCES, 'utf8'));
  const { facts: rebuilt } = await build(CACHE, sources);
  assert.ok(factsText(rebuilt) === readFileSync(FACTS, 'utf8').replace(/\r\n/g, '\n'), 'node scripts/sync-hockey-internationals.mjs --check shows it');
});

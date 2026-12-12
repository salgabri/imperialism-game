// The college football seasons before 2004 (docs/design/college-football.md, "Seasons before 2004"): the readers of
// the sources on invented pages (scripts/lib/cfb-early.mjs), the people merged and placed, the values; every committed
// early snapshot's invariants (its squads, gaps, SRS and moves recomputed from the snapshot alone, its champion among
// its strongest), the manifest's era maps and venues of those seasons; and, where data-src/cfb-early/ holds the pinned
// sources (CI has none), the snapshots, the trends table and the manifest rebuilt byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  draftListOf, EARLY_FORMATION, EARLY_VALUES, earlyValue, editDistance, headingPosition, homeStadiumOf,
  infoboxStadiumOf, kmBetween, listedRoster, MAX_EARLY_GAPS, mergePeople, nameKey, parseHowellIndex, parseHowellTeam,
  parseTeamArticle, placePeople, playerName, proRosterOf, rosterPosition, scheduleOf, schoolOf, seasonGames,
  seasonsOfSpan, selectionOf, spelledPosition, stadiumPageOf,
} from './lib/cfb-early.mjs';
import { POSITIONS, looseConferences } from './lib/cfb-history.mjs';
import { spearman, srsOf } from './lib/computed-ratings.mjs';
import { FORMATION, shortOf, squadOf } from './lib/nfl.mjs';
import { apartConferences, EARLY_FIRST, MIN_SCHOOLS, MIN_SQUAD } from './sync-cfb-early.mjs';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const SPORT = 'college-football';
/** A data-mw attribute as Parsoid writes one: JSON, its apostrophes and ampersands escaped. */
const mw = value => `data-mw='${JSON.stringify(value).replace(/&/g, '&amp;').replace(/'/g, '&#39;')}'`;
const template = (target, params) => ({ parts: [{ template: { target: { wt: target }, params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, { wt: v }])) } }] });

// ---------- James Howell's scores ----------

test('Howell\'s index and a school\'s page: its major seasons, each game\'s site, opponent, score and place', () => {
  assert.deepEqual(seasonsOfSpan('1960-1962, 1965, 2001-present', 2003), [1960, 1961, 1962, 1965, 2001, 2002, 2003]);
  assert.deepEqual(parseHowellIndex('<a href="Nebraska.htm">Nebraska (1900-present)</a><br><a href="Sewanee.htm">Sewanee (1900-1939)</a><br>', 2003)
    .map(e => [e.page, e.name, e.seasons.length]), [['Nebraska.htm', 'Nebraska', 104], ['Sewanee.htm', 'Sewanee', 40]]);
  const row = (date, site, opponent, result, pf, pa, place = '', name = '') => `<tr><td>${date}</td><td>${site}</td><td>${opponent}</td><td>${result}</td><td>${pf}</td><td>${pa}</td><td>${place}</td><td>${name}</td></tr>`;
  const page = `<table><tr><td><a name=1975>1975-Alabama (SEC)</a></td></tr>
    ${row('9/8', 'vs', '<a href="Missouri.htm#1975">Missouri</a>', 'L', 7, 20, 'Birmingham, AL')}
    ${row('9/20', 'vs', '<a href="Clemson.htm#1975">Clemson</a>', 'W', 56, 0)}
    ${row('9/27', '@', '<a href="Vanderbilt.htm#1975">*Vanderbilt</a>', 'W', 40, 7)}
    ${row('11/1', 'vs', 'Tampa (non-IA)', 'W', 41, 0)}
    ${row('12/31', 'vs', '<a href="PennState.htm#1975">Penn State</a>', 'W', 13, 6, 'New Orleans, LA', 'Sugar Bowl')}
    ${row('10/4', 'vs', 'Cancelled', 'C', '', '')}</table>`;
  const [season] = parseHowellTeam(page);
  assert.deepEqual([season.year, season.school, season.conference, season.games.length], [1975, 'Alabama', 'SEC', 5]);
  assert.deepEqual(season.games.map(g => [g.site, g.opponent, g.page, g.major, g.location, g.name]), [
    ['vs', 'Missouri', 'Missouri.htm', true, 'Birmingham, AL', null], ['vs', 'Clemson', 'Clemson.htm', true, null, null],
    ['@', 'Vanderbilt', 'Vanderbilt.htm', true, null, null], ['vs', 'Tampa', null, false, null, null], ['vs', 'Penn State', 'PennState.htm', true, 'New Orleans, LA', 'Sugar Bowl']]);
  assert.ok(season.games[2].conferenceGame);
});

test('a season\'s games come from both schools\' pages: who was at home, a neutral site, a bowl, and a score the pages disagree on', () => {
  const game = (date, site, page, pf, pa, name = null) => ({ date, site, page, opponent: page.replace('.htm', ''), for: pf, against: pa, name });
  const pages = new Map([
    ['A.htm', [{ year: 1980, school: 'A', games: [game('9/6', 'vs', 'B.htm', 21, 7), game('10/11', 'vs', 'C.htm', 10, 10), game('1/1', 'vs', 'C.htm', 24, 17, 'Rose Bowl')] }]],
    ['B.htm', [{ year: 1980, school: 'B', games: [game('9/6', '@', 'A.htm', 7, 21), game('9/20', 'vs', 'C.htm', 3, 0)] }]],
    ['C.htm', [{ year: 1980, school: 'C', games: [game('10/11', 'vs', 'A.htm', 10, 10), game('1/1', 'vs', 'A.htm', 17, 24, 'Rose Bowl'), game('9/20', '@', 'B.htm', 0, 6)] }]],
  ]);
  const { games, notes } = seasonGames(pages, new Map([['A.htm', 'a'], ['B.htm', 'b'], ['C.htm', 'c']]), 1980);
  assert.deepEqual(games.map(g => [g.home, g.away, g.homeScore, g.awayScore, g.neutral, g.postseason]), [
    ['a', 'b', 21, 7, false, false], ['b', 'c', 3, 0, false, false], ['a', 'c', 10, 10, true, false], ['a', 'c', 24, 17, true, true]]);
  assert.deepEqual(notes, ['1980: B 9/20 C: 3-0 on one page, 6-0 on the other']);
});

// ---------- Pro Football Archives ----------

test('a pro team-season page\'s draft list and roster: each pick\'s overall number, position and college, each player\'s', () => {
  const draft = `<table><tr><th>DRAFT LIST</th></tr><tr><td>1</td><td>1</td><td><a href="/players/selmlero01.html">Lee Roy Selmon</a></td><td>DT</td><td>Oklahoma</td>
    <tr><td>17</td><td>&nbsp;</td><td>Joe Smith</td><td>T-G</td><td>Texas A&amp;M</td></table>`;
  assert.deepEqual(draftListOf(draft), [{ round: 1, overall: 1, name: 'Lee Roy Selmon', pos: 'DT', college: 'Oklahoma', pid: 'selmlero01' },
    { round: 17, overall: null, name: 'Joe Smith', pos: 'T-G', college: 'Texas A&M', pid: null }]);
  const roster = `<table><tr><th colspan=4>1976 TAMPA BAY ROSTER</th></tr><tr><th>Player</th><th>Pos</th><th>College</th><th>Age</th></tr>
    <tr><td><a href="/players/selmdewe01.html">Dewey Selmon</a> 76</td><td>LB-DE</td><td>Oklahoma</td><td>22</td></tr></table>`;
  assert.deepEqual(proRosterOf(roster), [{ pid: 'selmdewe01', name: 'Dewey Selmon', positions: ['LB', 'DE'], college: 'Oklahoma', age: 22 }]);
});

// ---------- the honours ----------

test('an honours line names the player, his school and his best team; a school is Howell\'s name for it', () => {
  assert.deepEqual(selectionOf('Lee Roy Selmon, Oklahoma (AP-1; UPI-1; FWAA)'), { name: 'Lee Roy Selmon', school: 'Oklahoma', selectors: ['AP-1', 'UPI-1', 'FWAA'], team: 1 });
  assert.deepEqual(selectionOf('Joe Washington, Jr., Oklahoma (AP-2, UPI-HM)'), { name: 'Joe Washington Jr.', school: 'Oklahoma', selectors: ['AP-2', 'UPI-HM'], team: 2 });
  assert.equal(selectionOf('Coaches, staff and trainers'), null);
  assert.deepEqual(['USC', 'Ole Miss', 'Miami (Fla.)', 'Miami (OH)', 'Texas A & M', 'Kansas St.', 'Georgia (College Football Hall of Fame)', 'Notre Dame - Coaches-2']
    .map(schoolOf), ['Southern California', 'Mississippi', 'Miami (Florida)', 'Miami (Ohio)', 'Texas A&M', 'Kansas State', 'Georgia', 'Notre Dame']);
  // A heading's position, read with its section: two-way in the one-platoon years, a side's in two-platoon football.
  assert.deepEqual([headingPosition('', 'Tackles'), headingPosition('Offensive selections', 'Tackles'), headingPosition('Defensive selections', 'Tackles')],
    [['OL', 'DL'], 'OL', 'DL']);
  assert.deepEqual([headingPosition('', 'Ends'), headingPosition('Defense', 'Backs'), headingPosition('', 'Punters'), headingPosition('', 'Placekickers')],
    [['WR', 'TE', 'DL'], ['CB', 'S', 'LB'], null, 'K']);
});

// ---------- the team-season articles ----------

test('an article\'s roster template, depth chart and listed players, each position read as the game\'s', () => {
  const roster = mw(template('American football roster/Header', { 1: '{{American football roster/Player|first=Steve|last=Davis|pos=QB|class=Sr}}\n{{American football roster/Player|name=[[Lee Roy Selmon]]|pos=DT|class=RS Jr}}' }));
  const depth = mw(template('CFB Team Depth Chart', { QB_Starter: '[[Steve Davis]]', QB_Backup: 'Dean Blevins', DE_Starter: 'Jimbo Elrod' }));
  const article = parseTeamArticle(`<div ${roster}></div><table ${depth}></table>`);
  assert.deepEqual(article.roster, [{ name: 'Steve Davis', pos: 'QB', year: 4 }, { name: 'Lee Roy Selmon', pos: 'DT', year: 3 }]);
  assert.deepEqual(article.depth, [{ name: 'Steve Davis', slot: 'QB', rank: 1 }, { name: 'Dean Blevins', slot: 'QB', rank: 2 }, { name: 'Jimbo Elrod', slot: 'DE', rank: 1 }]);
  // Without the template: a letter winners' table, a list with heights and weights, a bold list and a coded list.
  const listed = listedRoster(`<h2 id="Personnel">Personnel</h2><h3 id="Letter_winners">Letter winners</h3>
    <table><tr><th>Player</th><th>Hometown</th><th>Position</th></tr><tr><td>Steve Allen</td><td>Athens</td><td>Guard</td></tr>
    <tr><td>Lee Roy Jordan</td><td>Excel</td><td>Linebacker</td></tr><tr><td>Morris Frank</td><td>Huntsville</td><td></td></tr></table>
    <ul><li>Bob Brown, 6'5", 226 pounds, senior, Kalamazoo, MI – started 6 games at left end</li>
    <li>Mel Anthony, 5'11", 195 pounds, sophomore, Cincinnati - fullback</li>
    <li>Donald Blanchard, 6'3", 233 pounds, junior, Sturgis, MI</li><li>QB Jimmy Sidle</li></ul>
    <p><b>Davis, Steve</b> #4 (Sr.) QB<br></p>
    <h2 id="NFL_draft">NFL draft</h2><table><tr><th>Player</th><th>Position</th></tr><tr><td>Not Listed</td><td>Tackle</td></tr></table>`);
  assert.deepEqual(listed.map(p => [p.name, p.position, p.year]), [['Steve Allen', ['OL', 'DL'], null], ['Lee Roy Jordan', 'LB', null],
    ['Steve Davis', 'QB', 4], ['Bob Brown', ['WR', 'TE', 'DL'], 4], ['Mel Anthony', ['RB', 'LB'], 2], ['Jimmy Sidle', 'QB', null]]);
  assert.deepEqual(['Offensive guard', 'Defensive tackle', 'Halfback', 'Center', 'Punter', 'Placekicker'].map(spelledPosition),
    ['OL', 'DL', ['RB', 'CB', 'S'], ['OL', 'LB'], null, 'K']);
  assert.deepEqual(['T', 'E', 'DB', 'SS', 'P', 'LS'].map(rosterPosition), [['OL', 'DL'], ['WR', 'TE', 'DL'], ['CB', 'S'], 'S', null, null]);
});

test('a schedule\'s home stadium: most home games, the name of the day, its article; the older unnamed form too', () => {
  const entry = (params) => `{{CFB schedule entry\n${Object.entries(params).map(([k, v]) => `| ${k} = ${v}`).join('\n')}\n}}`;
  const modern = mw(template('CFB schedule', {
    1: entry({ date: 'September 8', opponent: 'Missouri', site_stadium: '[[Legion Field]]', site_cityst: '[[Birmingham, Alabama|Birmingham, AL]]' }),
    2: entry({ date: 'September 20', opponent: 'Clemson', site_stadium: '[[Bryant–Denny Stadium|Denny Stadium]]', site_cityst: 'Tuscaloosa, AL' }),
    3: entry({ date: 'September 27', away: 'y', opponent: 'Vanderbilt', site_stadium: '[[FirstBank Stadium|Dudley Field]]', site_cityst: 'Nashville, TN' }),
    4: entry({ date: 'October 4', opponent: 'Ole Miss', site_stadium: 'Legion Field', site_cityst: 'Birmingham, AL' }),
    5: entry({ date: 'November 29', neutral: 'y', opponent: 'Auburn', site_stadium: 'Legion Field', site_cityst: 'Birmingham, AL' }),
  }));
  const games = scheduleOf(`<table ${modern}></table>`);
  assert.deepEqual(games.map(g => [g.away, g.neutral, g.stadium, g.name, g.city]), [[false, false, 'Legion Field', 'Legion Field', 'Birmingham'],
    [false, false, 'Bryant–Denny Stadium', 'Denny Stadium', 'Tuscaloosa'], [true, false, 'FirstBank Stadium', 'Dudley Field', 'Nashville'],
    [false, false, 'Legion Field', 'Legion Field', 'Birmingham'], [false, true, 'Legion Field', 'Legion Field', 'Birmingham']]);
  assert.deepEqual(homeStadiumOf(games), { stadium: 'Legion Field', name: 'Legion Field', city: 'Birmingham', games: 2, of: 3 });
  const older = mw(template('CFB schedule', { attend: 'y', 1: 'September 22', 2: '', 3: '[[BYU]]', 4: '[[Arizona Stadium]]', 5: '[[Tucson, Arizona|Tucson, AZ]]', 6: 'W 27–21', 7: '25,000',
    8: 'September 29', 9: 'at', 10: 'New Mexico', 11: '[[University Stadium (Albuquerque)|University Stadium]]', 12: 'Albuquerque, NM (rivalry)', 13: 'L 25–35', 14: '28,239' }));
  assert.deepEqual(scheduleOf(`<table ${older}></table>`).map(g => [g.away, g.stadium, g.city]), [[false, 'Arizona Stadium', 'Tucson'], [true, 'University Stadium (Albuquerque)', 'Albuquerque']]);
  const infobox = mw(template('Infobox college sports team season', { stadium: '[[Bryant–Denny Stadium|Denny Stadium]]<br>[[Legion Field]]' }));
  assert.deepEqual(infoboxStadiumOf(`<table ${infobox}></table>`), { stadium: 'Bryant–Denny Stadium', name: 'Denny Stadium', city: null, games: null, of: null });
  // A stadium's page: its own title, the revision served, its coordinates and its Location.
  const page = '<link rel="canonical" href="https://en.wikipedia.org/wiki/Legion_Field"><script>"wgRevisionId":1378606779</script>'
    + '<th class="infobox-label">Location</th><td class="infobox-data">400 Graymont Avenue West<br>Birmingham, Alabama</td>'
    + '<span class="geo-dec">33.5114°N 86.8428°W</span><span class="geo">33.5114; -86.8428</span>';
  assert.deepEqual(stadiumPageOf(page), { title: 'Legion Field', revision: 1378606779, home: [-86.8428, 33.5114], location: '400 Graymont Avenue West Birmingham, Alabama' });
  assert.ok(Math.abs(kmBetween([-86.8428, 33.5114], [-87.5503, 33.2083]) - 73.4) < 0.5, 'Legion Field to Bryant–Denny Stadium');
});

// ---------- a school's people ----------

test('a school\'s people: one player each however the sources spell him or place him, a full roster closed to the rest', () => {
  assert.equal(nameKey('Joe Washington, Jr.'), 'joe washington');
  // Initials run together, so "O. J." and "O.J." are one player.
  assert.equal(nameKey('O. J. Simpson'), nameKey('O.J. Simpson'));
  assert.equal(nameKey('D. J. Dozier'), 'dj dozier');
  // A jersey number before a name and a footnote mark after it are not the name.
  assert.deepEqual(['28 Maurice Hall', '#2 E. J. Underwood', 'Derek Abney*', 'Tommy Cook †', 'Lee Roy Selmon', 'Kevin Mays (C)',
    'Larry Kolic (LB/NG)', 'Sage Rosenfels *** C', 'Ryan Harklau*** C', 'Charles "Yogi" Jones', 'G.M. (Budge) Porter',
    'Eddie Fletcher, Jr'].map(playerName),
  ['Maurice Hall', 'E. J. Underwood', 'Derek Abney', 'Tommy Cook', 'Lee Roy Selmon', 'Kevin Mays', 'Larry Kolic', 'Sage Rosenfels',
    'Ryan Harklau', 'Charles Jones', 'G.M. Porter', 'Eddie Fletcher Jr.']);
  assert.equal(editDistance('leeroy', 'leroy'), 1);
  const people = mergePeople([
    { name: 'Lee Roy Selmon', position: 'DL', source: 'roster', year: 3 },
    { name: 'Leroy Selmon', position: 'DL', source: 'draft', pick: 1 },
    { name: 'Jimbo Elrod', position: 'DL', source: 'honours', honour: 0 },
    { name: 'Jimbo Elrod', position: 'LB', source: 'draft', pick: 144 },
    { name: 'J. Anderson', position: 'CB', source: 'roster' },
    { name: 'Jerry Anderson', position: ['CB', 'S'], source: 'draft', pick: 105 },
    { name: 'Bob Smith', position: 'OL', source: 'roster' },
    { name: 'Robert Smith', position: ['OL', 'DL'], source: 'pro', pro: true },
    { name: 'Walk On', position: 'RB', source: 'draft', pick: 300 },
  ], { closed: entry => entry.source === 'draft' && entry.name === 'Walk On' });
  assert.deepEqual(people.map(p => [p.name, p.position, p.pick, p.honour, p.pro, p.sources.join('+')]), [
    ['Lee Roy Selmon', 'DL', 1, null, false, 'roster+draft'], ['Jimbo Elrod', 'DL', 144, 0, false, 'honours+draft'],
    ['Jerry Anderson', 'CB', 105, null, false, 'roster+draft'], ['Bob Smith', 'OL', null, null, true, 'roster+pro']]);
  // Each two-way player takes the place his school most needs; the places left short are counted.
  const squad = [{ name: 'A', position: ['OL', 'DL'] }, { name: 'B', position: 'QB' }, { name: 'C', position: ['RB', 'CB', 'S'], value: 80 }];
  assert.deepEqual(placePeople(squad, { QB: 1, OL: 1, DL: 0, CB: 1 }), {});
  assert.deepEqual(squad.map(p => p.position), ['OL', 'QB', 'CB']);
  assert.equal(Object.values(EARLY_FORMATION).reduce((t, n) => t + n, 0), 23);
  assert.equal(MIN_SQUAD, 23, 'the game\'s lineup, which the loader asks of a squad');
  // A value: the base, a class, the best pick's band (else a pro career), the best honour.
  assert.equal(earlyValue({ year: 4, pick: 1, pro: true, honour: 0 }), Math.round((EARLY_VALUES.base + EARLY_VALUES.year[4] + EARLY_VALUES.draft[0] + EARLY_VALUES.honour.allAmerica) * 100) / 100);
  assert.equal(earlyValue({ year: null, pick: null, pro: true, honour: null }), Math.round((EARLY_VALUES.base + EARLY_VALUES.year[3] + EARLY_VALUES.pro) * 100) / 100);
  assert.ok(earlyValue({ year: 1 }) < earlyValue({ year: 5 }) && earlyValue({ year: 3, pick: 200 }) < earlyValue({ year: 3, pick: 30 }));
});

// ---------- the committed snapshots ----------

const manifest = JSON.parse(read('scripts/data/cfb-seasons.json'));
const snapshotOf = year => JSON.parse(read(`scripts/data/cfb-seasons/${year}.json`));
/** The seasons before 2004 the manifest lists: those whose schools field. */
const EARLY = manifest.seasons.filter(year => year < 2004);
/** A snapshot's games as srsOf reads them. */
const gamesOf = s => s.games.map(([home, away, homeScore, awayScore, neutral]) => ({ home, away, homeScore, awayScore, neutral: !!neutral }));
const conferenceOf = s => school => s.conferences[school];

test('the seasons before 2004 run from the first that fields enough schools, each snapshot named and fitted as its method says', () => {
  assert.ok(EARLY.length > 0 && EARLY[0] >= EARLY_FIRST && EARLY.at(-1) <= 2003);
  for (const year of EARLY) {
    const s = snapshotOf(year);
    assert.deepEqual([s.source.season, s.source.league, s.source.regime], [year, 'FBS', 'named']);
    assert.deepEqual(s.conversion.values, JSON.parse(JSON.stringify(EARLY_VALUES)));
    assert.deepEqual(s.conversion.formation, { ...EARLY_FORMATION });
    assert.ok(s.conversion.overall.startsWith(`Computed: no source rates or lists every player of the ${year} season.`));
    assert.ok(Object.keys(s.schools).every(id => /^cfb-/.test(id)), `${year}: only the game's schools field`);
    assert.ok(Object.keys(s.schools).length >= MIN_SCHOOLS, `${year}: ${Object.keys(s.schools).length} schools`);
    // Every major school of the season is listed with its conference; the fielded schools and the left-out make them all.
    const left = s.left.schools.map(l => l.school);
    assert.equal(Object.keys(s.schools).length + left.length, Object.keys(s.conferences).length, `${year}: every major school fields or is left out`);
  }
});

test('every early squad is its named players, the lineup of the day filled but for at most two places, none invented', () => {
  for (const year of EARLY) {
    const s = snapshotOf(year);
    assert.deepEqual(s.lineup.needs, FORMATION);
    for (const [school, rows] of Object.entries(s.squads)) {
      const label = `${year} ${school}`;
      assert.ok(rows.length >= MIN_SQUAD, `${label}: ${rows.length} players`);
      assert.equal(new Set(rows.map(row => row[0])).size, rows.length, `${label}: each player once`);
      assert.ok(rows.every(row => POSITIONS.includes(row[1]) && /^(R|C|D\d+|P|A|H)( (R|C|D\d+|P|A|H))*$/.test(row[8])), `${label}: positions and evidence`);
      assert.ok(rows.every(row => Number.isInteger(row[7]) && row[7] >= 1 && row[7] <= 99 && Number.isInteger(row[6]) && row[6] >= 1 && row[6] <= 99));
      // The lineup of the day, each player at his placed position, short of at most MAX_EARLY_GAPS.
      const short = placePeople(rows.map(([name, position]) => ({ name, position })), EARLY_FORMATION);
      assert.ok(Object.values(short).reduce((t, n) => t + n, 0) <= MAX_EARLY_GAPS, `${label} short of ${JSON.stringify(short)}`);
      // The game's own lineup: its gaps documented, the whole squad fielded.
      const pool = rows.map(([name, pos, , , , , , rating]) => ({ name, pos, rating }));
      const gaps = s.lineup.gaps[school] ?? {};
      assert.deepEqual(shortOf(pool), gaps, `${label}'s gaps`);
      assert.equal(squadOf(pool, label, { gaps, sport: SPORT }).squad.length, pool.length);
      // The move never reorders a school's players at a position.
      for (const pos of POSITIONS) {
        const at = rows.filter(row => row[1] === pos).sort((a, b) => b[6] - a[6]);
        for (let i = 1; i < at.length; i++) assert.ok(at[i][7] <= at[i - 1][7], `${label} ${pos}: ${at[i][0]} passed ${at[i - 1][0]}`);
      }
    }
    for (const left of s.left.schools) {
      const gaps = Object.values(left.short).reduce((t, n) => t + n, 0);
      assert.ok(gaps > MAX_EARLY_GAPS || left.players < MIN_SQUAD || left.game === false, `${year}: ${left.school} is left out only when it cannot field`);
      assert.equal(left.game === false, left.school.startsWith('howell:'), `${year}: ${left.school}`);
    }
  }
});

test('every early school moves toward its results: the SRS recomputed from the snapshot\'s games, a conference of absent schools left apart', () => {
  for (const year of EARLY) {
    const s = snapshotOf(year);
    const apart = s.conversion.move.srs.apart ?? [];
    const all = gamesOf(s);
    assert.deepEqual(apartConferences(all, conferenceOf(s)), apart, `${year}'s conferences left apart`);
    const games = all.filter(g => !apart.includes(conferenceOf(s)(g.home)) && !apart.includes(conferenceOf(s)(g.away)));
    const loose = looseConferences(games, conferenceOf(s));
    assert.deepEqual(Object.keys(s.conversion.move.srs.loose ?? {}), loose.map(entry => entry.conference), `${year}'s loose conferences`);
    if (loose.length) continue; // held toward the seasons either side, whose games the sources hold
    const srs = srsOf(games);
    assert.equal(Math.round(srs.reliability * 1000) / 1000, s.conversion.move.srs.reliability, `${year}'s reliability`);
    const scale = Math.sqrt(srs.reliability) / s.conversion.move.perPoint;
    for (const [school, m] of Object.entries(s.moves)) {
      assert.equal(m.srs, Math.round(srs.ratings[school] * 100) / 100 + 0, `${year} ${school}'s SRS`);
      assert.ok(Math.abs(m.target - (s.conversion.move.mean + scale * srs.ratings[school])) < 0.02, `${year} ${school}'s target`);
      assert.ok(Math.abs(m.after - m.target) <= 0.25 || m.after >= 98, `${year} ${school} lands at ${m.after} for ${m.target}`);
    }
    const after = Object.keys(s.moves);
    assert.ok(after.length < 3 || spearman(after.map(id => s.moves[id].after), after.map(id => s.moves[id].srs)) > 0.99, `${year}: played strength follows the SRS`);
  }
});

// Each season's national champion: the AP poll's, and the coaches' (UPI's) where theirs differed.
const CHAMPIONS = {
  1962: ['usc'], 1963: ['texas'], 1964: ['alabama', 'arkansas'], 1965: ['alabama', 'michigan-state'], 1966: ['notre-dame', 'michigan-state'],
  1967: ['usc'], 1968: ['ohio-state'], 1969: ['texas'], 1970: ['nebraska', 'texas'], 1971: ['nebraska'], 1972: ['usc'],
  1973: ['notre-dame', 'alabama'], 1974: ['oklahoma', 'usc'], 1975: ['oklahoma'], 1976: ['pittsburgh'], 1977: ['notre-dame'],
  1978: ['alabama', 'usc'], 1979: ['alabama'], 1980: ['georgia'], 1981: ['clemson'], 1982: ['penn-state'], 1983: ['miami'], 1984: ['byu'],
  1985: ['oklahoma'], 1986: ['penn-state'], 1987: ['miami'], 1988: ['notre-dame'], 1989: ['miami'], 1990: ['colorado', 'georgia-tech'],
  1991: ['miami', 'washington'], 1992: ['alabama'], 1993: ['florida-state'], 1994: ['nebraska'], 1995: ['nebraska'], 1996: ['florida'],
  1997: ['michigan', 'nebraska'], 1998: ['tennessee'], 1999: ['florida-state'], 2000: ['oklahoma'], 2001: ['miami'], 2002: ['ohio-state'],
  2003: ['lsu', 'usc'],
};

test('a national champion that fields is among its season\'s strongest by its results: the five strongest, mostly', () => {
  // A champion's place is its SRS place: the margins of its season's games. Those that won close games sit a little lower
  // (1968's Ohio State sixth, 1980's Georgia and 2002's Ohio State eighth); none lower than eighth.
  const places = [];
  for (const year of EARLY) {
    const s = snapshotOf(year);
    const order = Object.entries(s.moves).sort((a, b) => b[1].after - a[1].after).map(([id]) => id);
    const fielded = CHAMPIONS[year].map(id => order.indexOf(`cfb-${id}`) + 1).filter(place => place > 0);
    if (!fielded.length) continue;
    const place = Math.min(...fielded);
    places.push(place);
    assert.ok(place <= 8, `${year}: ${CHAMPIONS[year].join(' or ')} is ${place}th of ${order.length}`);
  }
  assert.ok(places.length >= EARLY.length * 0.9, `champions field in ${places.length} of ${EARLY.length} seasons`);
  assert.ok(places.filter(place => place <= 5).length >= places.length * 0.85, `in the five strongest in ${places.filter(p => p <= 5).length} of ${places.length}`);
});

// ---------- rebuilt from the pinned sources ----------

const HAS_SOURCES = existsSync(fileURLToPath(new URL('data-src/cfb-early/jhowell/', root)));
const sync = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('scripts/sync-cfb-early.mjs', root)), ...args],
  { cwd: fileURLToPath(root), encoding: 'utf8', maxBuffer: 1 << 26 });

test('the value table is the fit, and three early snapshots and the manifest rebuild byte for byte from the pinned sources', { skip: !HAS_SOURCES && 'data-src/cfb-early/ is not here' }, () => {
  assert.match(sync('--tune'), /EARLY_VALUES is the fit\./);
  const years = [EARLY[0], EARLY[Math.floor(EARLY.length / 2)], EARLY.at(-1)];
  for (const year of new Set(years)) assert.match(sync(`--season=${year}`, '--check'), /Verified 1 earlier college football snapshots/, `${year}`);
  assert.match(sync('--manifest', '--check'), /Verified scripts[\\/]data[\\/]cfb-seasons\.json/);
});

// The built-in earlier basketball seasons (docs/design/football-years.md, "Earlier basketball seasons"): the builder
// on invented players (scripts/lib/nba-seasons.mjs), the readers of the seasons before NBA 2K (a 2kratings MyNBA Eras
// page, NBA Live 99's dBase tables, Basketball-Reference's player seasons) and NBA Live 99's line on invented data, the
// computed seasons' value, score, ranking, positions and their clubs' move toward results on invented statistics, the
// shipped seasons against their era maps,
// the manifest and the audit, the loader's checks, and the running App: a season's Season row, its era's map, a launch
// with its fives, and a save that resumes as it was played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_KEY } from '../src/config.js';
import { BUILT_IN_BASKETBALL_SEASONS } from '../src/data/basketballSeasons.js';
import { BUILT_IN_FIBA_SEASONS } from '../src/data/fibaSeasons.js';
import { CLUB_MAPS } from '../src/data/clubMaps.js';
import { CLUBS } from '../src/data/clubs.basketball.js';
import { colourFor, contentHash } from '../src/data/footballSetBuild.js';
import { NBA_LEAGUE_AVERAGES } from '../src/data/nbaLeagueAverages.js';
import { ABA_LEAGUE_AVERAGES } from '../src/data/abaLeagueAverages.js';
import { abaBasketballIn, nbaBasketballIn } from '../src/sports/basketball.js';
import { matchSport } from '../src/sports/index.js';
import { decodeDomestic } from '../src/engine/domestic.js';
import { BUILT_IN_SETS, builtInSeasonOf, clearFootballSetIndex, decodeFootballSet, loadFootballSetIndex, seasonMapOf, seasonSport,
  setSportOf, sportOf } from '../src/engine/footballSets.js';
import { parseCampaign } from '../src/engine/storage.js';
import { buildSetupModel } from '../src/screens/setup/setupModel.js';
import { abaLink, abaManifest, brefPlayerSeasons, brefPositions, buildNbaSeason, checkScore, checkSpread, clubGamesOf, computedConversion, computedSeasonPlayers, editionOf,
  enginePerPoint, engineStrengthOf, extractYears, fitLine, isComputed, labelOf, leastSquares, leaveOneEditionOut, leftOutNotes, listedPositions,
  liveScale, mapOf, marginSigmaOf, nameKey, normalCdf, notListed, onLine, parseCsv, parseErasPage, parseLive99, positionsOf, rateComputedSeason,
  ratingSpread, rateAgainstNba, readDbf, readPlayerSeasons, readTable, realPlayers, reassignFolded, resultsMove, SCORE_INPUTS, scoreOf, seasonIdOf,
  setIdOf, srsReliabilityOf, teamsOf, trainingPairs, valueInputs, leagueAveragesOf } from './lib/nba-seasons.mjs';
import { pooled, priorFromReliability, replacementRate, shrunkRate } from './lib/computed-ratings.mjs';
import { bundleComponents, syncAppFixture } from './lib/app-harness.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('scripts/data/nba-seasons.json'));
const ARENAS = JSON.parse(read('scripts/data/nba-arenas.json')).clubs;
const seasonFile = id => JSON.parse(read(`public/basketball/${id}.json`));
// A season's NBA franchises (an ABA season's, its ABA clubs): from 1991/92 its file carries the EuroLeague's clubs too
// (scripts/euroleague.test.mjs).
const nbaClubs = doc => doc.clubs.filter(club => club.league !== 'EuroLeague');
// The ABA's seasons (`nba-aba-<year>`) read the manifest's `aba`.
const ABA = abaManifest(MANIFEST);
const isAba = id => id.startsWith('nba-aba-');
const manifestOf = id => (isAba(id) ? ABA : MANIFEST);
const mapFile = id => JSON.parse(read(`public/domestic/${id}.json`));

// ---------- the builder, on invented players ----------

const TEST_MANIFEST = {
  source: { name: 'Test Archive', url: 'https://example.test/ratings', file: 'home.html', sha256: '0'.repeat(64) },
  teams: {
    // Moved after 2001: its own city and arena before, then the game's club's.
    MOV: [{ to: 2001, id: 'b-old-town-movers', name: 'Old Town Movers', city: 'Old Town', arena: 'Old Hall', home: [-100, 40] },
      { from: 2002, id: 'b-boston-celtics', name: 'Boston Celtics' }],
    NEW: [{ id: 'b-new-city-testers', name: 'New City Testers', city: 'New City', arena: 'Test Dome', home: [-90, 35] }],
  },
  maps: [{ id: 'test2001', seasons: [2001] }, { id: 'test2002', seasons: [2002] }],
};
const player = (n, p, o, t) => ({ n, p, o, t });
const five = (team, base) => [player(`${team} Point`, 'PG', base + 4, team), player(`${team} Shooter`, 'SG/SF', base + 3, team),
  player(`${team} Wing`, 'SF', base + 2, team), player(`${team} Forward`, 'PF/C', base + 1, team), player(`${team} Centre`, 'C', base, team)];
const YEARS = {
  2001: [...five('MOV', 80), player('MOV Bench', 'C', 60, 'MOV'), player('Blank Guard', '', 99, 'MOV'),
    player('Nobody Knows', '', 98, 'NEW'), ...five('NEW', 70), player('Free Agent', 'PG', 97, 'FA')],
  2002: [...five('MOV', 81), player('Blank Guard', 'SG/C', 90, 'NEW'), ...five('NEW', 71)],
};

test('editions, ids and positions read as the game names them', () => {
  assert.deepEqual([2000, 2008, 2024].map(editionOf), ['NBA 2K', 'NBA 2K8', 'NBA 2K24']);
  assert.deepEqual([2000, 2008, 2024].map(seasonIdOf), ['nba-2k00', 'nba-2k08', 'nba-2k24']);
  assert.deepEqual(['SF/PF', 'C', 'PG/C', 'G', ''].map(positionsOf), [['SF', 'PF'], ['C'], ['PG'], null, null],
    'a second position that is no neighbour is dropped');
});

test('the YEARS table is read as data: braces inside strings do not end it, and nothing on the page runs', () => {
  const html = '<script>const NOTE = "}"; const YEARS = {"2001":[{"n":"Brace } \\"Quote\\" {","o":80,"p":"PG","t":"MOV"}]};'
    + ' globalThis.ran = true;</script>';
  assert.deepEqual(extractYears(html), { 2001: [{ n: 'Brace } "Quote" {', o: 80, p: 'PG', t: 'MOV' }] });
  assert.equal(globalThis.ran, undefined);
  assert.throws(() => extractYears('<p>No ratings here</p>'), /no YEARS table/);
  assert.throws(() => extractYears('const YEARS = {"2001": ['), /never closes/);
});

test('a season keeps each club\'s best five as 2K rated them, on its era\'s teams and map', () => {
  const builtIn = [{ id: 'b-boston-celtics', code: 'BCE', col: 'oklch(0.5 0.1 10)' }];
  const arenas = { 'b-boston-celtics': { city: 'Boston', arena: 'TD Garden', home: [-71.06, 42.37] } };
  assert.deepEqual(teamsOf(TEST_MANIFEST, 2002, arenas).map(team => [team.code, team.id, team.city]),
    [['MOV', 'b-boston-celtics', 'Boston'], ['NEW', 'b-new-city-testers', 'New City']]);
  assert.deepEqual([mapOf(TEST_MANIFEST, 2001), mapOf(TEST_MANIFEST, 2002)], ['test2001', 'test2002']);

  const { doc, text, audit } = buildNbaSeason(YEARS, 2001, TEST_MANIFEST, { arenas, builtIn });
  assert.equal(text, `${JSON.stringify(doc)}\n`);
  assert.deepEqual({ ...doc, clubs: undefined, version: undefined }, { format: 1, kind: 'nba2k', id: 'nba-2k01', version: undefined,
    year: 2001, season: '2000/01', label: 'NBA 2K1', local: false,
    source: { provider: '2K Sports', edition: 'NBA 2K1', compiler: 'Test Archive', url: 'https://example.test/ratings', rawScale: 99 },
    map: 'test2001', clubs: undefined, coverage: { players: 10, clubs: 2 } });
  assert.equal(doc.version, `nba-2k01-${contentHash(doc)}`, 'content-hash version');
  const [movers, testers] = doc.clubs;
  // The blank position comes from the nearest edition that lists him (2002's, the only one: 'SG/C' keeps SG). The five
  // is the strongest lineup the positions allow: the shooter covers SF, so the wing (82) sits for the centre (80).
  // 2K's ratings stay as rated.
  assert.deepEqual(movers, { id: 'b-old-town-movers', name: 'Old Town Movers', code: movers.code, league: 'NBA', country: '840',
    col: colourFor('b-old-town-movers'), str: 85,
    squad: [['Blank Guard', 'SG', 99], ['MOV Point', 'PG', 84], ['MOV Shooter', 'SG/SF', 83], ['MOV Forward', 'PF/C', 81], ['MOV Centre', 'C', 80]] });
  assert.match(movers.code, /^[A-Z]{3}$/);
  assert.equal(testers.str, 72, 'a player with no position in any edition is left out, never guessed');
  assert.deepEqual(audit.filledPositions, ['Blank Guard SG (NBA 2K2)']);
  assert.deepEqual(audit.droppedNoPosition, ['Nobody Knows']);
  assert.ok(!text.includes('Free Agent'), 'free agents play for nobody');

  // A club that kept its id keeps the game's code and colour.
  const later = buildNbaSeason(YEARS, 2002, TEST_MANIFEST, { arenas, builtIn }).doc;
  assert.deepEqual(later.clubs.map(club => [club.id, club.code, club.col]),
    [['b-boston-celtics', 'BCE', 'oklch(0.5 0.1 10)'], ['b-new-city-testers', later.clubs[1].code, colourFor('b-new-city-testers')]]);
});

// ---------- the seasons before NBA 2K, on invented sources ----------

const card = (team, rows) => `<div class="card"><span class="h5 card-title">${team}</span><table><tbody>${rows.map(([name, pos, ovr]) =>
  `<tr><td><div class="entries"> <span class="entry-font entry-font-narrow">${name} <small class="entry-pos">${pos}</small></span></div></td><td> `
  + `<span data-order="${ovr}.00" class="attribute-box gold">${ovr}</span></td><td> <span data-order="50" class="attribute-box low">50</span></td></tr>`).join('')}</tbody></table></div>`;

test('a MyNBA Eras page is read as data: each card\'s players with 2K\'s position and overall, by the manifest\'s team codes', () => {
  const html = `<html>${card('Old Town Movers', [['Moe O&#039;Neal', 'PF', 86], ['R. Filler', 'PG', 66]])}${card('New City Testers', [['Ana Ruiz &amp; Co', 'C', 70]])}</html>`;
  const teams = { 'Old Town Movers': 'MOV', 'New City Testers': 'NEW' };
  assert.deepEqual(parseErasPage(html, teams), [{ n: "Moe O'Neal", o: 86, p: 'PF', t: 'MOV' }, { n: 'R. Filler', o: 66, p: 'PG', t: 'MOV' },
    { n: 'Ana Ruiz & Co', o: 70, p: 'C', t: 'NEW' }]);
  assert.throws(() => parseErasPage(html, { 'Old Town Movers': 'MOV' }), /a team the manifest does not know: New City Testers/);
  assert.throws(() => parseErasPage(html, { ...teams, 'Gone Club': 'GON' }), /no card for GON/);
  assert.throws(() => parseErasPage(`${card('Old Town Movers', [])}`, { 'Old Town Movers': 'MOV' }), /no players for Old Town Movers/);
  assert.throws(() => parseErasPage('<p>nothing</p>', teams), /no team cards/);
});

/** A dBase III table of text fields, as NBA Live 99 writes them; a row may be marked deleted. */
function dbf(fields, rows) {
  const headerLength = 32 + fields.length * 32 + 1, recordLength = 1 + fields.reduce((sum, [, length]) => sum + length, 0);
  const buffer = Buffer.alloc(headerLength + rows.length * recordLength + 1, 0x20);
  buffer.fill(0, 0, headerLength);
  buffer[0] = 0x03;
  buffer.writeUInt32LE(rows.length, 4);
  buffer.writeUInt16LE(headerLength, 8);
  buffer.writeUInt16LE(recordLength, 10);
  fields.forEach(([name, length], i) => { buffer.write(name, 32 + i * 32, 'latin1'); buffer[32 + i * 32 + 11] = 0x43; buffer[32 + i * 32 + 16] = length; });
  buffer[headerLength - 1] = 0x0d;
  rows.forEach((row, r) => {
    let at = headerLength + r * recordLength;
    buffer[at++] = row.deleted ? 0x2a : 0x20;
    row.values.forEach((value, i) => { buffer.write(String(value).padEnd(fields[i][1]), at, 'latin1'); at += fields[i][1]; });
  });
  buffer[buffer.length - 1] = 0x1a;
  return buffer;
}

test('NBA Live 99\'s roster files are read as data: each NBA player\'s name, EA\'s overall, position and team', () => {
  const teams = readDbf(dbf([['TEAMNUM', 3], ['CITYNAME', 16], ['TEAMNAME', 15], ['ABBREV', 4]], [
    { values: [0, 'Old Town', 'Movers', 'OT'] }, { values: [1, 'New City', 'Testers', 'NC'] },
    { values: [29, 'Free Agents', 'Free Agents', 'FA'] }, { values: [30, 'East', 'All-Stars', 'ASE'] }])).rows;
  const players = readDbf(dbf([['NAME', 20], ['FNAME', 20], ['POSITION', 1], ['POSITION2', 2], ['OVERALLRTG', 3], ['TEAM', 3]], [
    { values: ['Centre', 'Ana', 0, 1, 61, 0] }, { values: ['Guard', 'Bo', 4, -1, 48, 1] }, { values: ['Wing', 'Cy', 2, 3, 55, 1] },
    { values: ['Free', 'Dee', 3, -1, 40, 29] }, { values: ['Centre', 'Ana', 0, 1, 61, 30] }, { values: ['Gone', 'Ed', 1, -1, 50, 0], deleted: true }])).rows;
  assert.deepEqual(players.map(p => p.NAME), ['Centre', 'Guard', 'Wing', 'Free', 'Centre'], 'a deleted row is left out');
  const codes = { OT: 'MOV', NC: 'NEW' };
  // POSITION 0-4 is C, PF, SF, SG, PG; POSITION2 -1 is none. Free agents and All-Stars play for no club.
  assert.deepEqual(parseLive99(players, teams, { codes, others: ['FA', 'ASE'] }), [
    { n: 'Ana Centre', raw: 61, p: 'C/PF', t: 'MOV' }, { n: 'Bo Guard', raw: 48, p: 'PG', t: 'NEW' }, { n: 'Cy Wing', raw: 55, p: 'SF/SG', t: 'NEW' }]);
  assert.throws(() => parseLive99(players, teams, { codes, others: ['FA'] }), /a team the manifest does not know: ASE/);
  assert.throws(() => parseLive99(players, teams, { codes: { ...codes, XX: 'GON' }, others: ['FA', 'ASE'] }), /no team for GON/);
  assert.throws(() => parseLive99([{ ...players[0], POSITION: '7' }], teams, { codes, others: ['FA', 'ASE'] }), /has position 7/);
  assert.throws(() => readDbf(Buffer.from('not a table at all, not a table at all')), /Not a dBase III table/);
});

// Basketball-Reference's seasons, invented: who played where, and for how long.
const PLAYED = readPlayerSeasons([
  'season,lg,player,player_id,team,g,mp',
  '2001,NBA,Real Starter,a,MVR,80,2500',
  '2001,NBA,Spelt Otherwise,b,MVR,10,100',
  '2001,NBA,Elsewhere Guy,c,OTH,50,1500',
  '2001,NBA,Missing Star,d,MVR,82,3000',
  '2000,NBA,Injured Veteran,e,MVR,60,1800',
  '2001,NBA,Renamed Later,f,MVR,70,2000',
  '2001,NBA,Traded Twice,g,2TM,40,900',
  '2001,ABA,Other League,h,MVR,30,800',
  '"2001","NBA","Quoted, Name",i,"NEW",5,"30"',
].join('\n'));

test('Basketball-Reference\'s player seasons are read as data, quotes and commas kept', () => {
  assert.deepEqual(parseCsv('a,"b, ""c""",d\r\n1,2\n'), [['a', 'b, "c"', 'd'], ['1', '2']]);
  assert.deepEqual(PLAYED.at(-1), { season: 2001, league: 'NBA', name: 'Quoted, Name', team: 'NEW', games: 5, minutes: 30 });
  assert.throws(() => readPlayerSeasons('season,lg,player,team\n'), /no g column/);
  assert.deepEqual(['Dražen Petrović', 'Gary Payton II', 'J.R. Reid', "Shaquille O'Neal", 'Abdul-Jabbar'].map(nameKey),
    ['drazen petrovic', 'gary payton', 'jr reid', 'shaquille oneal', 'abdul jabbar']);
});

test('only real players stay: those who played for their club, or whom the manifest documents on its roster', () => {
  const listed = [
    { n: 'Real Starter', o: 85, p: 'PG', t: 'MOV' }, { n: 'Spelled Otherwise', o: 80, p: 'SG', t: 'MOV' },
    { n: 'R. Filler', o: 66, p: 'SF', t: 'MOV' }, { n: 'Elsewhere Guy', o: 75, p: 'PF', t: 'MOV' },
    { n: 'I. Veteran', o: 82, p: 'C', t: 'MOV' }, { n: 'R. Later', o: 78, p: 'C', t: 'MOV' }, { n: 'O. League', o: 70, p: 'C', t: 'MOV' }];
  const options = { season: 2001, rule: 'club', codes: { MOV: 'MVR' }, aliases: { 'Spelled Otherwise': 'Spelt Otherwise' },
    roster: { 'MOV I. Veteran': { name: 'Injured Veteran', note: 'on injured reserve all season' },
      'MOV R. Later': { name: 'Before Rename', bref: 'Renamed Later', note: 'took his later name in 2003' } } };
  const { kept, leftOut, named } = realPlayers(listed, PLAYED, options);
  assert.deepEqual(kept.map(p => [p.n, p.o]), [['Real Starter', 85], ['Spelled Otherwise', 80], ['Injured Veteran', 82], ['Before Rename', 78]],
    'an initial becomes the real player\'s name; his rating stays the source\'s');
  assert.deepEqual(leftOut.map(p => p.n), ['R. Filler', 'Elsewhere Guy', 'O. League'], 'a filler, another club\'s player and another league\'s');
  assert.deepEqual(named, ['Spelled Otherwise (MOV) is Basketball-Reference\'s Spelt Otherwise',
    'I. Veteran (MOV) is Injured Veteran: did not play for the club in 2000/01; on injured reserve all season',
    'R. Later (MOV) is Before Rename (Basketball-Reference\'s Renamed Later)']);
  assert.deepEqual(leftOutNotes(leftOut, PLAYED, 2001, { MOV: 'MVR' }),
    ['R. Filler (MOV, SF 66)', 'Elsewhere Guy (MOV, PF 75): Elsewhere Guy played for OTH', 'O. League (MOV, C 70)']);
  // A real player of the season the source does not list at all, by the minutes he played for his club.
  assert.deepEqual(notListed(listed, PLAYED, 2001, { ...options, minutes: 1000 }), ['MOV Missing Star (3000 min)']);
  assert.deepEqual(notListed(listed, PLAYED, 2001, { ...options, minutes: 30 }), ['MOV Missing Star (3000 min)', 'NEW Quoted, Name (30 min)'],
    'a total over several clubs (Traded Twice) is no club\'s');

  // A roster entry must hold: a player who did not play needs the manifest's note and NBA seasons around it.
  const without = note => () => realPlayers(listed, PLAYED, { ...options, roster: { 'MOV I. Veteran': { name: 'Injured Veteran', note } } });
  assert.throws(without(undefined), /I. Veteran \(MOV\) is not Injured Veteran/);
  assert.throws(() => realPlayers(listed, PLAYED, { ...options, roster: { 'MOV R. Filler': { name: 'Nobody Real', note: 'made up' } } }),
    /R. Filler \(MOV\) is not Nobody Real/);
  assert.throws(() => realPlayers(listed, PLAYED, { ...options, roster: { 'NEW R. Filler': { name: 'X', note: 'y' } } }), /names no listed player/);
  assert.throws(() => realPlayers(listed, PLAYED, { ...options, aliases: { 'Not Listed': 'Somebody' } }), /matches 0 players/);
  // NBA Live 99's rule: a real NBA player, whatever his club.
  assert.deepEqual(realPlayers(listed, PLAYED, { season: 2001, rule: 'league', aliases: options.aliases }).kept.map(p => p.n),
    ['Real Starter', 'Spelled Otherwise', 'Elsewhere Guy']);
});

test('NBA Live 99\'s overalls go on NBA 2K\'s scale by one straight line, the least-squares one, fixed in the manifest', () => {
  assert.deepEqual(fitLine([[1, 3], [2, 5], [3, 7]]), { intercept: 1, slope: 2, correlation: 1 });
  // Worked in thousandths: 20.22 + 1.089 × 70 = 96.45 rounds to 96, never by a float's whim.
  assert.deepEqual([28, 61, 70].map(onLine({ intercept: 20.22, slope: 1.089 })), [51, 87, 96]);
  const players = [40, 45, 50, 55, 60, 65, 70].map((raw, i) => ({ n: `Player ${i}`, raw }));
  const others = [40, 45, 50, 55, 60, 65].map((raw, i) => ({ n: `Player ${i}`, o: raw + 25 })).concat({ n: 'Only In 2K', o: 99 });
  const { map, table, check } = liveScale(players, others, { intercept: 25, slope: 1 });
  assert.deepEqual(table, { 40: 65, 45: 70, 50: 75, 55: 80, 60: 85, 65: 90, 70: 95 });
  assert.equal(map(70), 95, 'a player only NBA Live 99 rates takes the line too');
  assert.deepEqual([check.common, check.correlation, check.line.meanAbsolute, check.splitHalves[0].meanAbsolute], [6, 1, 0, 0]);
  assert.deepEqual(check.rawPlus30, { players: 6, meanAbsolute: 5, rootMeanSquare: 5, bias: 5, above99: 1 });
  assert.throws(() => liveScale(players, others, { intercept: 24, slope: 1 }), /line through the 6 players both editions rate is 25 \+ 1 × raw, not the manifest's 24/);
  // A name either list holds twice is nobody's pair.
  assert.equal(liveScale([...players, { n: 'Player 0', raw: 41 }], others, { intercept: 25, slope: 1 }).check.common, 5);
});

test('a season from another source takes its id, label, edition and maker from the manifest, and its audit says what was checked', () => {
  const manifest = { ...TEST_MANIFEST, maps: [...TEST_MANIFEST.maps, { id: 'test1999', seasons: [1999] }],
    teams: { MOV: [{ id: 'b-old-town-movers', name: 'Old Town Movers', city: 'Old Town', arena: 'Old Hall', home: [-100, 40] }],
      NEW: TEST_MANIFEST.teams.NEW },
    extra: { 1999: { format: 'nba-live-dbf', id: 'nba-live-99', label: 'Old Game 99', edition: 'Old Game 99', provider: 'Old Games', name: 'A Fan Site',
      url: 'https://example.test/old-game-99' } } };
  const players = [...five('MOV', 80), ...five('NEW', 70)].map(p => ({ ...p, raw: p.o - 25 }));
  const source = { players, rows: 12, named: ['X (MOV) is Y'], leftOut: ['Roster Player (MOV, SG 71)'],
    scale: { table: { 45: 70 }, check: { common: 9 } } };
  const { doc, audit } = buildNbaSeason({ 1999: players }, 1999, manifest, { arenas: {}, source });
  assert.deepEqual([doc.id, doc.season, doc.label, doc.map], ['nba-live-99', '1998/99', 'Old Game 99', 'test1999']);
  assert.deepEqual(doc.source, { provider: 'Old Games', edition: 'Old Game 99', compiler: 'A Fan Site', url: 'https://example.test/old-game-99', rawScale: 99 });
  assert.equal(doc.version, `nba-live-99-${contentHash(doc)}`);
  assert.deepEqual([audit.label, audit.sourceRows, audit.kept, audit.named, audit.leftOut], ['Old Game 99', 12, 10, source.named, source.leftOut]);
  assert.equal(audit.scale.fives[0], 'Old Town Movers: MOV Point 59→84, MOV Shooter 58→83, MOV Wing 57→82, MOV Forward 56→81, MOV Centre 55→80');
  assert.deepEqual([setIdOf(manifest, 1999), labelOf(manifest, 1999), setIdOf(manifest, 2001), labelOf(manifest, 2001)],
    ['nba-live-99', 'Old Game 99', 'nba-2k01', 'NBA 2K1']);
});

test('the builder stops on an edition whose teams are not the manifest\'s, or a club short of five', () => {
  const arenas = { 'b-boston-celtics': { city: 'Boston', arena: 'TD Garden', home: [-71.06, 42.37] } };
  const build = years => () => buildNbaSeason(years, 2001, TEST_MANIFEST, { arenas });
  assert.throws(build({ 2001: [...YEARS[2001], player('Stranger', 'PG', 70, 'ZZZ')] }), /teams ZZZ are not the manifest's/);
  assert.throws(build({ 2001: five('MOV', 80) }), /missing NEW/);
  assert.throws(build({ 2001: [...five('MOV', 80), ...five('NEW', 70).slice(1)] }), /New City Testers has 4 players/);
  assert.throws(build({ 2001: [...five('MOV', 80), ...five('NEW', 70), player('Bad Rating', 'PG', 120, 'NEW')] }), /rating outside 1-99/);
  assert.throws(() => buildNbaSeason(YEARS, 2003, TEST_MANIFEST, { arenas }), /no NBA 2K3/);
});

// ---------- the computed seasons, on invented statistics ----------

// Basketball-Reference's tables as Sumitro Datta's copy holds them, invented: a traded player has a row per club after
// his total, an ABA season is another league's, and a position may be missing (NA).
const BREF = {
  advanced: ['season,lg,player,player_id,team,pos,g,mp,per,ws_48,dws',
    '1971,NBA,Star Centre,starce01,MOV,C,80,3200,25.0,0.250,6.0',
    '1971,NBA,Traded Wing,tradewi01,2TM,SF,70,2400,15.0,0.100,2.0',
    '1971,NBA,Traded Wing,tradewi01,NEW,SF,30,900,14.0,0.090,0.8',
    '1971,NBA,Traded Wing,tradewi01,MOV,SF,40,1500,15.6,0.105,1.2',
    '1971,NBA,Even Split,evensp01,2TM,PF,20,400,10.0,0.050,0.4',
    '1971,NBA,Even Split,evensp01,MOV,PF,10,200,10.0,0.050,0.2',
    '1971,NBA,Even Split,evensp01,NEW,PF,10,200,10.0,0.050,0.2',
    '1971,NBA,Bench Guard,benchgu01,NEW,NA,10,40,30.0,0.400,0.1',
    '1971,ABA,Other League,otherle01,ABQ,PG,80,3000,20.0,0.200,3.0',
    '1970,NBA,Bench Guard,benchgu01,NEW,PG,50,600,10.0,0.020,0.3'].join('\n'),
  totals: ['season,lg,player_id,team,pts,trb,ast',
    '1971,NBA,starce01,MOV,2000,1200,240', '1971,NBA,tradewi01,2TM,1050,350,140', '1971,NBA,evensp01,2TM,100,80,10',
    '1971,NBA,benchgu01,NEW,12,4,6', '1971,ABA,otherle01,ABQ,1500,300,600', '1970,NBA,benchgu01,NEW,150,40,90'].join('\n'),
  allStar: ['player,player_id,team,season,lg', 'Star Centre,starce01,West,1971,NBA', 'Other League,otherle01,East,1971,ABA'].join('\n'),
  endOfSeason: ['season,lg,type,number_tm,player,player_id', '1971,NBA,All-NBA,1st,Star Centre,starce01', '1971,NBA,All-Defense,2nd,Star Centre,starce01',
    '1971,NBA,All-NBA,2nd,Traded Wing,tradewi01'].join('\n'),
};
const ALL_NBA = { '1st': 3, '2nd': 2, '3rd': 1 };

test('Basketball-Reference\'s player seasons are read as data: a traded player\'s whole season, for the club of most minutes', () => {
  assert.deepEqual(readTable('a,b\n1,2\n3\n', ['a']), [{ a: '1', b: '2' }], 'a row of another length is left out');
  assert.throws(() => readTable('a,b\n1,2\n', ['c'], 'Some.csv'), /Some.csv has no c column/);
  const records = brefPlayerSeasons(BREF, ALL_NBA);
  assert.deepEqual(records.map(r => `${r.season} ${r.name} ${r.team}`), ['1971 Star Centre MOV', '1971 Traded Wing MOV', '1971 Even Split MOV',
    '1971 Bench Guard NEW', '1970 Bench Guard NEW'], 'NBA seasons only, in the table\'s order');
  const [star, traded, even, bench] = records;
  assert.deepEqual(star, { season: 1971, league: 'NBA', id: 'starce01', name: 'Star Centre', pos: 'C', team: 'MOV', stints: [{ team: 'MOV', minutes: 3200, games: 80 }],
    games: 80, minutes: 3200, per: 25, ws48: 0.25, dws: 6, points: 2000, rebounds: 1200, assists: 240, allStar: 1, allNba: 3 });
  // His total line, both clubs in the order he played for them, and the club he played the most minutes for.
  assert.deepEqual([traded.games, traded.minutes, traded.per, traded.points, traded.allNba, traded.allStar], [70, 2400, 15, 1050, 2, 0]);
  assert.deepEqual(traded.stints.map(s => s.team), ['NEW', 'MOV']);
  assert.equal(even.team, 'MOV', 'equal minutes and games: the earlier club');
  assert.equal(bench.pos, null, 'NA is no position');
  assert.throws(() => brefPlayerSeasons({ ...BREF, advanced: BREF.advanced.replace('2TM,SF', 'NEW,SF') }, ALL_NBA), /tradewi01 has 0 total rows/);
  assert.throws(() => brefPlayerSeasons({ ...BREF, endOfSeason: `${BREF.endOfSeason}\n1971,NBA,All-NBA,4th,Bench Guard,benchgu01` }, ALL_NBA),
    /an All-NBA team "4th"/);
  // Another league is read when asked for, with its own All-Star Game and All-League teams.
  const aba = brefPlayerSeasons({ ...BREF, endOfSeason: `${BREF.endOfSeason}\n1971,ABA,All-ABA,1st,Other League,otherle01` }, ALL_NBA, { leagues: ['ABA'] });
  assert.deepEqual(aba.map(r => [r.season, r.league, r.id, r.team, r.allStar, r.allNba]), [[1971, 'ABA', 'otherle01', 'ABQ', 1, 3]]);
});

/**
 * An invented league of three seasons (1969 to 1971), two clubs of 82 games: thirty players whose rates and playing time
 * follow a talent of their own plus a season's noise, every one playing all three seasons, and three more, `rule` (an All-Star whose last
 * season lasted four games, as Bob Rule's 1970/71), `rookie` (four games, his first season) and `regular` (a rookie of
 * full seasons). Records in brefPlayerSeasons' shape.
 */
function inventedLeague() {
  let seed = 11;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const records = [];
  const line = (season, id, team, games, minutes, per, ppg, apg, dwsg, honours = {}) => records.push({ season, id, name: id, pos: 'SF', team,
    stints: [{ team, minutes, games }], games, minutes, per, ws48: 0.1, dws: dwsg * games, points: ppg * games, rebounds: 3 * games,
    assists: apg * games, allStar: 0, allNba: 0, ...honours });
  for (let i = 0; i < 30; i++) {
    const talent = next();
    for (const season of [1969, 1970, 1971]) {
      const games = 21 + Math.round(40 * talent + 21 * next()), mpg = 10 + 25 * talent;
      line(season, `p${i}`, i % 2 ? 'AAA' : 'BBB', games, Math.round(games * mpg), 8 + 12 * talent + 3 * next(), 4 + 20 * talent + 4 * next(),
        1 + 5 * talent + next(), 0.02 + 0.06 * talent + 0.02 * next());
    }
  }
  line(1969, 'rule', 'AAA', 80, 3000, 20, 25, 2, 0.05);
  line(1970, 'rule', 'AAA', 80, 3100, 21, 28, 2, 0.05, { allStar: 1 });
  line(1971, 'rule', 'AAA', 4, 140, 30, 30, 3, 0.1);
  line(1971, 'rookie', 'BBB', 4, 140, 30, 30, 3, 0.1);
  line(1971, 'regular', 'BBB', 80, 3000, 30, 30, 3, 0.1, { allNba: 2 });
  const clubGames = clubGamesOf([1969, 1970, 1971].flatMap(season => ['AAA', 'BBB'].map(abbreviation => ({ season: String(season), team: abbreviation,
    abbreviation, w: '41', l: '41' }))));
  return { records, clubGames };
}

test('a player\'s value pools his rates over the window, shrunk toward the season\'s replacement level by a prior the data measure', () => {
  const { records, clubGames } = inventedLeague();
  assert.equal(clubGames.get('1971|AAA'), 82);
  assert.equal(clubGamesOf([{ season: '1971', team: 'League Average', abbreviation: '', w: '', l: '' }]).size, 0, 'the league average is no club');
  const window = [3, 2, 1];
  const { inputsOf, priorsOf } = valueInputs(records, { window, clubGames });
  const of = (id, season = 1971) => records.find(r => r.id === id && r.season === season);
  const priors = priorsOf(1971);
  // Each rate's prior is its reliability's (the season against the one before, among the thirty regulars), counted at
  // the season's weight; its replacement level is the pooled rate of the least-exposed quarter of the season's players.
  for (const [name, events, exposure] of [['per', r => r.per * r.minutes, r => r.minutes], ['ppg', r => r.points, r => r.games],
    ['apg', r => r.assists, r => r.games], ['dws', r => r.dws, r => r.games]]) {
    const { prior, reliability, typical, regulars, replacement } = priors[name];
    assert.ok(reliability > 0 && reliability < 1, `${name}: reliability ${reliability}`);
    assert.equal(regulars, 30, `${name}: only the thirty played a quarter of both seasons`);
    assert.equal(prior, priorFromReliability(reliability, typical) * 3);
    const pools = records.filter(r => r.season === 1971).map(r => pooled([0, 1, 2].map(back => {
      const season = records.find(s => s.id === r.id && s.season === 1971 - back);
      return season ? { exposure: exposure(season), events: events(season) } : null;
    }), window));
    assert.equal(replacement, replacementRate(pools));
  }
  // Four games after two full seasons: his points a game are mostly the seasons before (Bob Rule's case).
  const rule = inputsOf(of('rule'));
  const ppg = priors.ppg;
  assert.equal(rule.ppg, shrunkRate({ n: 3 * 4 + 2 * 80 + 80, x: 3 * 120 + 2 * 2240 + 2000 }, ppg.prior, ppg.replacement));
  assert.ok(rule.ppg > 20 && rule.ppg < 30);
  // The same four games with nothing before them count for little: a rookie is shrunk toward replacement.
  const rookie = inputsOf(of('rookie')), regular = inputsOf(of('regular'));
  assert.equal(rookie.ppg, shrunkRate({ n: 12, x: 360 }, ppg.prior, ppg.replacement));
  assert.ok(rookie.ppg < regular.ppg - 5 && rookie.per < regular.per - 3, 'a full season at the same rates counts for more');
  // Selection: his share of his club's minutes, pooled the same way, never shrunk.
  assert.equal(rule.share, (3 * 140 + 2 * 3100 + 3000) / (6 * 48 * 82));
  assert.equal(rookie.share, 140 / (48 * 82));
  // Honours are the season's own.
  assert.deepEqual([rule.allStar, rule.allNba, regular.allNba], [0, 0, 2]);
  assert.deepEqual(Object.keys(rule), SCORE_INPUTS);
  assert.equal(inputsOf({ ...of('regular'), per: null }), null, 'a season without PER has no score');
  assert.equal(inputsOf({ ...of('regular'), games: 0 }), null);
  assert.throws(() => valueInputs(records, { window: [3, 0], clubGames }), /positive weights/);
  const coefficients = Object.fromEntries(SCORE_INPUTS.map((name, i) => [name, i + 1]));
  assert.equal(scoreOf({ intercept: -1, coefficients })(Object.fromEntries(SCORE_INPUTS.map(name => [name, 1]))), -1 + 28);
});

/** Invented pairs whose z is exactly the score `score` gives their inputs. */
function invented(score, count = 40) {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    const inputs = Object.fromEntries(SCORE_INPUTS.map(name => [name, next() * 10]));
    const z = scoreOf(score)(inputs);
    return { edition: 2000 + (i % 3), inputs, z, rating: z };
  });
}

test('the score is the least-squares fit, fixed in the manifest: the build fits it again and stops if it has moved', () => {
  // y = 1 + 2a - 3b, exactly.
  const rows = [[1, 0, 0], [1, 1, 0], [1, 0, 1], [1, 2, 3], [1, 5, 1]];
  assert.deepEqual(leastSquares(rows, rows.map(([, a, b]) => 1 + 2 * a - 3 * b)).map(v => Number(v.toFixed(9))), [1, 2, -3]);
  assert.throws(() => leastSquares([[1, 1], [1, 1]], [1, 2]), /not independent/);
  const score = { intercept: -1.5, coefficients: Object.fromEntries(SCORE_INPUTS.map((name, i) => [name, (i + 1) / 8])) };
  const fit = checkScore(invented(score), score);
  assert.deepEqual([fit.pairs, fit.editions, fit.correlation], [40, 3, 1]);
  assert.deepEqual(fit.coefficients, { intercept: -1.5, ...score.coefficients });
  assert.throws(() => checkScore(invented(score), { ...score, coefficients: { ...score.coefficients, allNba: 0.5 } }),
    /fitted on the 40 pairs is not the manifest's: allNba 0\.875, not 0\.5/);
  const { per, ...short } = score.coefficients;
  assert.throws(() => checkScore(invented(score), { ...score, coefficients: { ...short, per } }), /inputs must be per, ppg/);
  // Each edition left out in turn is predicted by the others' fit: exactly, when the score is exact.
  assert.deepEqual(fit.leaveOneEditionOut, { editions: 3, rankCorrelation: 1, correlation: 1,
    weakest: ['NBA 2K (1999/00) 1', 'NBA 2K1 (2000/01) 1', 'NBA 2K2 (2001/02) 1'] });
  assert.deepEqual(leaveOneEditionOut(invented(score)), fit.leaveOneEditionOut);
});

test('the score is fitted on each 2K rating beside the player\'s season before, matched by name and club', () => {
  const records = brefPlayerSeasons(BREF, ALL_NBA);
  const inputsOf = record => (record.per == null ? null : { per: record.per });
  const years = { 1972: [{ n: 'Star Centre', o: 90, p: 'C', t: 'MOV' }, { n: 'Traded Wing', o: 80, p: 'SF', t: 'MOV' },
    { n: 'Nobody Matched', o: 70, p: 'PG', t: 'NEW' }, { n: 'Unrated', o: null, p: 'PG', t: 'NEW' }] };
  const pairs = trainingPairs(years, records, { editions: [1972, 1972], lag: 1 }, inputsOf);
  assert.deepEqual(pairs.map(pair => [pair.record.name, pair.rating]), [['Star Centre', 90], ['Traded Wing', 80]]);
  // z within the edition: mean 80, sample deviation 10.
  assert.deepEqual(pairs.map(pair => pair.z), [1, 0]);
  assert.throws(() => trainingPairs(years, records, { editions: [1972, 1973], lag: 1 }, inputsOf), /2K Archive has no NBA 2K.* to fit the score on/);
});

test('a computed season ranks the league by score onto the spread: no player passes another, ties go by player id', () => {
  const record = (id, team, minutes, value) => ({ season: 2001, id, name: `Player ${id}`, team, minutes, value, stints: [{ team, minutes, games: 50 }] });
  const records = [record('a1', 'AAA', 3000, 2), record('a2', 'AAA', 2000, 1), record('a3', 'AAA', 100, 5),
    record('b1', 'BBB', 2500, 1), record('b2', 'BBB', 2400, null), { ...record('c1', 'CCC', 3000, 9), season: 2000 }];
  const options = { roster: 2, inputsOf: r => (r.value == null ? null : { value: r.value }), scoreFor: inputs => inputs.value, spread: [70, 75, 80, 90] };
  const { rated, unscored } = rateComputedSeason(records, 2001, options);
  // Each club's two with the most minutes; one without a score is left out.
  assert.deepEqual(rated.map(entry => [entry.record.id, entry.rating]), [['a1', 90], ['a2', 70], ['b1', 80]]);
  assert.deepEqual(unscored.map(r => r.id), ['b2']);
  // Quantile (rank - 0.5) / N of the spread: the best takes its top, the worst its bottom.
  const many = Array.from({ length: 30 }, (_, i) => record(`p${String(i).padStart(2, '0')}`, `T${i % 3}`, 1000, i));
  const spread = ratingSpread([...Array.from({ length: 20 }, (_, i) => ({ t: `C${i % 2}`, o: 60 + i })), { t: 'FA', o: 99 }], 13);
  assert.equal(spread.length, 20, 'free agents are no club\'s');
  const ratings = rateComputedSeason(many, 2001, { roster: 13, inputsOf: r => ({ value: r.value }), scoreFor: inputs => inputs.value, spread }).rated
    .sort((a, b) => a.score - b.score).map(entry => entry.rating);
  assert.deepEqual([ratings[0], ratings.at(-1)], [60, 79]);
  assert.ok(ratings.every((rating, i) => i === 0 || rating >= ratings[i - 1]), 'no player passes another');
  // The manifest fixes the spread too: a page whose ratings moved stops the build.
  assert.equal(checkSpread([70, 70, 75], { 70: 2, 75: 1 }).length, 3);
  assert.throws(() => checkSpread([70, 71, 75], { 70: 2, 75: 1 }), /spread's ratings are not the manifest's: 1 rated 70, not 2; 1 rated 71, not 0/);
});

test('a computed player\'s positions: the season\'s, a neighbour he played elsewhere, else his career position\'s', () => {
  const careerPositions = { G: ['PG', 'SG'], F: ['SF', 'PF'], 'F-C': ['PF', 'C'] };
  const season = (id, season, pos, minutes) => ({ id, season, pos, minutes });
  const listed = listedPositions([season('wing', 1970, 'SG', 500), season('wing', 1969, 'PF', 800), season('wing', 1971, 'SF', 2000),
    season('even', 1970, 'SG', 500), season('even', 1975, 'PF', 500), season('none', 1970, null, 900)]);
  assert.deepEqual(brefPositions({ id: 'wing', pos: 'SF' }, listed, 'F', careerPositions), ['SF', 'PF'], 'the neighbour of most minutes');
  assert.deepEqual(brefPositions({ id: 'even', pos: 'SF' }, listed, 'F', careerPositions), ['SF', 'PF'], 'equal minutes: the later season\'s');
  assert.deepEqual(brefPositions({ id: 'big', pos: 'C' }, listed, 'F-C', careerPositions), ['C', 'PF'], 'his career position\'s neighbour');
  assert.deepEqual(brefPositions({ id: 'none', pos: null }, listed, 'G', careerPositions), ['PG', 'SG'], 'no position that season: his career\'s');
  assert.deepEqual(brefPositions({ id: 'lone', pos: 'PG' }, listed, undefined, careerPositions), ['PG']);
  assert.equal(brefPositions({ id: 'none', pos: null }, listed, 'NA', careerPositions), null, 'none at all: left out');
});

test('a computed season\'s players take the manifest\'s codes; a teammate\'s namesake with fewer minutes is left out', () => {
  const entry = (id, name, team, rating, pos = 'C', stints = [{ team, minutes: 1000 }]) => ({ record: { season: 2001, id, name, team, pos, minutes: 1000, stints },
    score: rating / 10, rating });
  const rated = [entry('sun1', 'Sun Centre', 'PHO', 85), entry('sun2', 'Sun Centre', 'PHO', 75),
    entry('tra1', 'Moved Man', 'PHO', 80, 'SF', [{ team: 'BOS', minutes: 300 }, { team: 'PHO', minutes: 700 }]), entry('nop1', 'No Place', 'BOS', 70, null)];
  const out = computedSeasonPlayers(rated, { listed: new Map(), career: new Map(), careerPositions: {}, codes: { PHX: 'PHO' } });
  assert.deepEqual(out.players, [{ n: 'Sun Centre', o: 85, p: 'C', t: 'PHX' }, { n: 'Moved Man', o: 80, p: 'SF', t: 'PHX' }]);
  assert.deepEqual(out.namesakes, ['Sun Centre (PHX, 75, 1000 min; Basketball-Reference\'s sun2)']);
  assert.deepEqual(out.noPosition, ['No Place (BOS, 70)']);
  assert.deepEqual(out.traded, ['Moved Man (BOS 300 min, PHX 700 min): PHX']);
  assert.equal(out.scores.get('PHX|Moved Man'), 8);
});

test('a computed season names its id, label and maker, and its source says how it was computed and moved', () => {
  const coefficients = Object.fromEntries(SCORE_INPUTS.map((name, i) => [name, (i + 1) / 100]));
  const computed = { label: 'Test Stats (computed)', provider: 'Test Reference', name: 'A Test Copy, CC0', url: 'https://example.test/stats', seasons: [2001],
    score: { intercept: -2, coefficients, window: [3, 2, 1], allNba: ALL_NBA, training: { editions: [2000, 2026], lag: 1 } },
    roster: 13, spread: { edition: 2027, perClub: 13 } };
  const manifest = { ...TEST_MANIFEST, computed };
  assert.deepEqual([isComputed(manifest, 2001), isComputed(manifest, 2002), setIdOf(manifest, 2001), labelOf(manifest, 2001), setIdOf(manifest, 2002)],
    [true, false, 'nba-stats-2001', 'Test Stats (computed)', 'nba-2k02']);
  const rule = computedConversion(computed);
  assert.match(rule, /^computed: score = -2 \+ 0\.01 \* PER \+ 0\.02 \* PPG \+ 0\.03 \* APG \+ 0\.04 \* DWS\/G \+ 0\.05 \* minutes share \+ 0\.06 \* All-Star \+ 0\.07 \* All-NBA; PER, PPG, APG and DWS\/G pooled over the season and the two before it, weighted 3:2:1, and shrunk toward the season's replacement level/);
  assert.match(computedConversion({ ...computed, score: { ...computed.score, window: [3, 1] } }), /pooled over the season and the season before, weighted 3:1,/);
  assert.match(rule, /NBA 2K to NBA 2K26, 2K Archive\) against each player's seasons before; each club's 13 players with the most minutes ranked by score and given NBA 2K27's ratings of each club's 13 best, rank for rank$/);
  // A completed season says how its clubs moved, with its own constants.
  const move = { sigma: 10.9, games: 82, reliability: 0.9, perPoint: 1.8, level: 77, scale: Math.sqrt(0.9) / 1.8,
    clubs: [['MOV', 5, 79.64, 82, 79.6, -2, 3], ['NEW', -5, 74.36, 72, 74.4, 2, 2]] };
  const conversion = computedConversion(computed, move);
  assert.ok(conversion.startsWith(`${rule}; then each club moved toward its results: target = 77.00 + sqrt(0.900) * SRS / 1.800 (`), conversion);
  assert.match(conversion, /SRS's reliability 1 - \(10\.90\^2 \/ 82\) \/ Var\(SRS\)/);
  assert.match(conversion, /every player shifted by a whole number and the best few one more, whichever brings the five the engine plays nearest its target$/);
  const players = [...five('MOV', 80), ...five('NEW', 70)];
  const source = { computed: true, players, ranked: players, move, priors: { per: { replacement: 10, prior: 900, reliability: 0.8, regulars: 40 } },
    rows: 12, rated: 12, unscored: ['Short Season (NEW)'], noPosition: [], namesakes: [], traded: ['MOV Point (NEW 10 min, MOV 900 min): MOV'],
    scores: new Map(players.map(p => [`${p.t}|${p.n}`, p.o / 50])), srs: new Map([['MOV', 5], ['NEW', -5]]), averages: { pace: 100, rating: 105, points: 105 } };
  const arenas = { 'b-boston-celtics': { city: 'Boston', arena: 'TD Garden', home: [-71.06, 42.37] } };
  const { doc, audit } = buildNbaSeason({ 2001: players }, 2001, manifest, { arenas, source });
  assert.deepEqual([doc.id, doc.season, doc.label, doc.map], ['nba-stats-2001', '2000/01', 'Test Stats (computed)', 'test2001']);
  assert.deepEqual(doc.source, { provider: 'Test Reference', edition: '2000/01 NBA regular season', compiler: 'A Test Copy, CC0', url: 'https://example.test/stats',
    rawScale: 99, method: 'computed', conversion });
  assert.equal(doc.version, `nba-stats-2001-${contentHash(doc)}`);
  assert.deepEqual([audit.label, audit.population, audit.rated, audit.unscored, audit.traded, audit.clubsAgainstSRS, audit.clubsAgainstSRSBeforeMove],
    ['Test Stats (computed)', 12, 12, ['Short Season (NEW)'], source.traded, 1, 1]);
  assert.deepEqual(audit.priors, source.priors);
  assert.deepEqual(audit.results, { sigma: 10.9, games: 82, reliability: 0.9, perPoint: 1.8, level: 77, pointsPerSrs: 0.527 });
  assert.deepEqual(audit.strengthSd, { beforeMove: 7.07, afterMove: 7.07 });
  assert.deepEqual(audit.moves, ['Old Town Movers: SRS +5.00, target 79.64; plays 82.00 → 79.60 (-2, 3 best +1 more)',
    'New City Testers: SRS -5.00, target 74.36; plays 72.00 → 74.40 (+2, 2 best +1 more)']);
  assert.equal(audit.fives[0], 'Old Town Movers 82: MOV Point PG 84 (1.680), MOV Shooter SG/SF 83 (1.660), MOV Wing SF 82 (1.640), MOV Forward PF/C 81 (1.620), MOV Centre C 80 (1.600)');
  assert.equal(audit.namesakes, undefined, 'no namesakes, no line');
});

// ---------- step 5: each club's move toward its results ----------

const POSITIONS_IN_ORDER = ['PG', 'SG', 'SF', 'PF', 'C'];

test('a season\'s game margins are measured from its records, and its SRS is as reliable as their spread over their luck', () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-7 && Math.abs(normalCdf(1.959964) - 0.975) < 1e-6 && Math.abs(normalCdf(-1) - 0.158655) < 1e-6);
  assert.ok(Math.abs(normalCdf(0.7) + normalCdf(-0.7) - 1) < 1e-12, 'symmetric');
  // Three seasons of twelve clubs whose wins are what an 11-point spread gives their SRS gaps: the fit finds about 11.
  const season = shift => {
    const srs = Array.from({ length: 12 }, (_, i) => -8 + (16 * i) / 11 + shift);
    return srs.map(own => {
      const share = srs.reduce((sum, other) => (other === own ? sum : sum + normalCdf((own - other) / 11)), 0) / 11;
      return { srs: own, w: Math.round(82 * share), l: 82 - Math.round(82 * share) };
    });
  };
  const sigma = marginSigmaOf([season(0), season(0.5), season(-0.5)]);
  assert.ok(Math.abs(sigma - 11) < 0.3, `σ ${sigma}`);
  assert.throws(() => marginSigmaOf([[{ srs: 0, w: 41, l: 41 }]]), /two clubs/);
  // r = 1 − (σ² ÷ games) ÷ Var(SRS): SRS of −6, −2, 2 and 6 vary by 20.
  const clubs = [-6, -2, 2, 6].map(srs => ({ srs, w: 41, l: 41 }));
  assert.equal(srsReliabilityOf(clubs, 11), 1 - (121 / 82) / 20);
  assert.equal(srsReliabilityOf(clubs.map(club => ({ ...club, srs: 0 })), 11), 0, 'no spread, no reliability');
});

test('the engine\'s strength of a five and its margin for a lineup point, under a season\'s own rules', () => {
  const fiveOf = ratings => POSITIONS_IN_ORDER.map((pos, i) => ({ name: `${pos} player`, positions: [pos], rating: ratings[i] }));
  assert.ok(Math.abs(engineStrengthOf(fiveOf([80, 80, 80, 80, 80])) - 80) < 1e-9);
  assert.ok(Math.abs(engineStrengthOf(fiveOf([81, 81, 81, 81, 81])) - 81) < 1e-9, 'a point on every slot is a point');
  // Ten points more at one slot: a guard's count most in offence, a centre's in defence, a power forward's least.
  const guard = engineStrengthOf(fiveOf([90, 80, 80, 80, 80])), centre = engineStrengthOf(fiveOf([80, 80, 80, 80, 90]));
  const power = engineStrengthOf(fiveOf([80, 80, 80, 90, 80]));
  assert.ok(power < centre && centre < guard && guard < 82.2 && power > 81.7, `${power} ${centre} ${guard}`);
  // About a point and two thirds of margin a lineup point at 1997/98's pace, two at 1960/61's faster one.
  const late = enginePerPoint('1997/98'), early = enginePerPoint('1960/61');
  assert.equal(enginePerPoint('1997/98'), late, 'seeded: the same every build');
  assert.ok(late > 1.55 && late < 1.75 && early > 1.95 && early < 2.15, `${late} ${early}`);
});

test('a completed season\'s clubs move toward their results by whole points, none passing a teammate', () => {
  // Three clubs of eight: equal on paper, their SRS +6, 0 and −6. Each club's shooting guard and small forward share a
  // rating; the forward scored higher.
  const starters = [84, 83, 83, 81, 80];
  const club = t => POSITIONS_IN_ORDER.flatMap((pos, i) => [{ n: `${t} ${pos}`, o: starters[i], p: pos, t },
    ...(i < 3 ? [{ n: `${t} ${pos} backup`, o: 75 - i, p: pos, t }] : [])]);
  const players = [...club('AAA'), ...club('BBB'), ...club('CCC')];
  const scores = new Map(players.map(player => [`${player.t}|${player.n}`, player.o + (/ SF$/.test(player.n) ? 0.5 : 0)]));
  const records = new Map([['AAA', { srs: 6, w: 58, l: 24 }], ['BBB', { srs: 0, w: 41, l: 41 }], ['CCC', { srs: -6, w: 24, l: 58 }]]);
  const { players: moved, move } = resultsMove(players, records, '1997/98', 10.9, scores);
  assert.equal(move.reliability, srsReliabilityOf([...records.values()], 10.9));
  assert.equal(move.perPoint, enginePerPoint('1997/98'));
  assert.equal(move.scale, Math.sqrt(move.reliability) / move.perPoint);
  assert.deepEqual(move.clubs.map(([code]) => code), ['AAA', 'BBB', 'CCC'], 'best target first');
  for (const [code, srs, target, before, after, shift] of move.clubs) {
    assert.ok(Math.abs(target - (move.level + move.scale * srs)) < 1e-9);
    assert.ok(Math.abs(after - target) < 0.3, `${code} plays ${after} for ${target}`);
    assert.equal(Math.sign(shift), Math.sign(srs), `${code} moves toward its results`);
    assert.ok(Math.abs(before - move.level) < 1e-9, 'equal on paper');
  }
  // Every player keeps his place inside his club, ties going by score, and his name, positions and club.
  const score = player => scores.get(`${player.t}|${player.n}`);
  for (const code of records.keys()) {
    const pairs = players.map((player, i) => [player, moved[i]]).filter(([player]) => player.t === code);
    assert.ok(pairs.every(([player, after]) => after.n === player.n && after.p === player.p && after.t === player.t));
    for (const [a, movedA] of pairs) {
      for (const [b, movedB] of pairs) if (a.o > b.o || (a.o === b.o && score(a) > score(b))) assert.ok(movedA.o >= movedB.o, `${a.n} and ${b.n}`);
    }
  }
  // The weakest club's two points more go to its guard and to the forward who scored higher, not to his equal by minutes.
  assert.deepEqual(move.clubs.at(-1).slice(5), [-4, 2]);
  assert.deepEqual(['CCC SG', 'CCC SF'].map(name => moved.find(player => player.n === name).o), [79, 80]);
  assert.throws(() => resultsMove(players, new Map([...records].slice(0, 2)), '1997/98', 10.9), /no record for CCC/);
  assert.throws(() => resultsMove(players, records, '1997/98', 10.9, new Map()), /no score for AAA PG/);
});

// ---------- the shipped seasons ----------

// Basketball's era maps; baseball's are scripts/baseball-seasons.test.mjs's.
const ERA_MAPS = CLUB_MAPS.filter(entry => entry.seasons && entry.sport === 'basketball');

test('the built-in seasons are the manifest\'s, newest first: every NBA 2K edition, every season back to the BAA\'s first, and the ABA\'s', () => {
  const nba = BUILT_IN_BASKETBALL_SEASONS.filter(set => !isAba(set.id)), aba = BUILT_IN_BASKETBALL_SEASONS.filter(set => isAba(set.id));
  assert.deepEqual(nba.map(set => set.year), MANIFEST.seasons.slice().sort((a, b) => b - a));
  assert.deepEqual(nba.map(set => set.id), MANIFEST.seasons.slice().sort((a, b) => b - a).map(year => setIdOf(MANIFEST, year)));
  assert.equal(BUILT_IN_BASKETBALL_SEASONS.length, 89);
  assert.deepEqual([BUILT_IN_BASKETBALL_SEASONS[0].label, BUILT_IN_BASKETBALL_SEASONS.at(-1).label], ['NBA 2K26', 'Basketball-Reference (computed)']);
  assert.deepEqual(MANIFEST.seasons, Array.from({ length: 80 }, (_, i) => 1947 + i), 'no season from 1946/47 to 2025/26 is missing');
  assert.equal(BUILT_IN_BASKETBALL_SEASONS.at(-1).season, '1946/47', 'the BAA\'s first');
  // The ABA's nine seasons, each a set of its own right after the NBA's of its year, on its own map.
  assert.deepEqual(aba.map(set => [set.id, set.season, set.label, set.map]),
    Array.from({ length: 9 }, (_, i) => 1976 - i).map(year => [`nba-aba-${year}`, `${year - 1}/${String(year).slice(2)}`, 'ABA (computed)', `aba${year}`]));
  for (const set of aba) assert.equal(BUILT_IN_BASKETBALL_SEASONS[BUILT_IN_BASKETBALL_SEASONS.indexOf(set) - 1].id, `nba-stats-${set.year}`);
  assert.deepEqual(ABA.seasons, Array.from({ length: 9 }, (_, i) => 1968 + i));
  // The seasons no game rated are computed; a season a game rated never is.
  const computed = MANIFEST.computed.seasons;
  assert.deepEqual(computed, MANIFEST.seasons.filter(year => year < 1999 && !MANIFEST.extra[String(year)]));
  assert.deepEqual(nba.filter(set => set.id.startsWith('nba-stats-')).map(set => [set.id, set.label]),
    computed.slice().reverse().map(year => [`nba-stats-${year}`, 'Basketball-Reference (computed)']));
  assert.deepEqual(BUILT_IN_BASKETBALL_SEASONS.filter(set => set.year >= 1983 && set.year <= 1985).map(set => set.id),
    ['nba-stats-1985', 'nba-eras-1984', 'nba-stats-1983'], 'computed and game seasons run by year');
  // 2K Archive lists only three Philadelphia and San Antonio players for NBA 2K12: that season is The Real 2K Insider's list.
  const twelve = BUILT_IN_BASKETBALL_SEASONS.find(set => set.year === 2012);
  assert.deepEqual([twelve.label, twelve.season, twelve.map], ['NBA 2K12', '2011/12', 'nba2009']);
  assert.equal(MANIFEST.extra['2012'].name, 'The Real 2K Insider');
  assert.deepEqual(builtInSeasonOf('basketball'), { year: MANIFEST.builtIn.year, season: MANIFEST.builtIn.season });
  // Listed with the football seasons, each with its map; a local index never adds a basketball season.
  for (const listed of BUILT_IN_BASKETBALL_SEASONS) {
    const set = BUILT_IN_SETS.find(entry => entry.id === listed.id);
    assert.deepEqual(set, { id: listed.id, version: listed.version, year: listed.year, season: listed.season, label: listed.label, map: listed.map });
    assert.equal(setSportOf(set.id), 'basketball');
    assert.equal(seasonMapOf(set.id), mapOf(manifestOf(set.id), set.year));
  }
  assert.ok(BUILT_IN_SETS.filter(set => setSportOf(set.id) === 'football').every(set => !('map' in set)));
});

test('a local index never lists a basketball season', async () => {
  clearFootballSetIndex();
  const index = { format: 1, sets: [{ id: 'nba-2k99', year: 2099, season: '2098/99', label: 'NBA 2K99', map: 'nba' }] };
  const sets = await loadFootballSetIndex({ fetch: async () => ({ ok: true, json: async () => index }) });
  assert.equal(sets, BUILT_IN_SETS);
  clearFootballSetIndex();
});

test('every season loads and fits its era\'s map: the same franchises, named and housed as that season had them', () => {
  const today = new Set(CLUBS.map(club => club.id));
  for (const listed of BUILT_IN_BASKETBALL_SEASONS) {
    const doc = seasonFile(listed.id);
    const set = decodeFootballSet(structuredClone(doc), listed.id);
    assert.equal(doc.version, listed.version);
    assert.equal(doc.version, `${listed.id}-${contentHash(doc)}`, `${listed.id} is the builder's file`);
    const manifest = manifestOf(listed.id);
    assert.equal(doc.label, labelOf(manifest, doc.year));
    assert.equal(doc.id, setIdOf(manifest, doc.year));
    const map = decodeDomestic(mapFile(listed.map), listed.map);
    const entry = CLUB_MAPS.find(item => item.id === listed.map);
    assert.equal(map.meta.version, entry.version);
    assert.equal(entry.league, isAba(listed.id) ? 'ABA' : 'NBA', 'the ABA\'s clubs on maps of their own');
    assert.ok(nbaClubs(set).every(club => club.league === entry.league));
    assert.deepEqual(nbaClubs(set).map(club => club.id).sort(), map.clubs.map(club => club.id).sort(), `${listed.id} has ${listed.map}'s franchises`);
    const teams = new Map(teamsOf(manifest, doc.year, ARENAS).map(team => [team.id, team]));
    for (const row of map.clubs) {
      const team = teams.get(row.id), club = set.clubs.find(item => item.id === row.id);
      assert.equal(club.name, team.name);
      assert.equal(map.sectionNames[row.homeSection], team.city, `${team.name} starts at home`);
      assert.deepEqual(row.homePoint, team.home);
      if (entry.seasons) assert.equal(row.name, club.name, 'an era map names its season\'s franchises');
      // The best five, rated as 2K rated them.
      assert.equal(club.squad.length, 5);
      assert.equal(club.str, Math.round(club.squad.reduce((sum, [, , rating]) => sum + rating, 0) / 5));
    }
    if (entry.seasons) assert.ok(entry.seasons.includes(listed.id));
    else assert.deepEqual(new Set(nbaClubs(set).map(club => club.id)), today,'today\'s map serves seasons with today\'s franchises');
  }
  // Every era map serves at least one season, and only seasons that name it, in the order they were played.
  for (const entry of ERA_MAPS) {
    assert.deepEqual(entry.seasons, BUILT_IN_BASKETBALL_SEASONS.filter(set => set.map === entry.id).sort((a, b) => a.year - b.year).map(set => set.id));
    assert.ok(!('top' in entry), 'an era\'s strongest clubs are its seasons\' own');
  }
  // 1981/82 to 1983/84 had the same franchises in the same arenas: one map.
  assert.deepEqual(CLUB_MAPS.find(entry => entry.id === 'nba1984').seasons, ['nba-stats-1982', 'nba-stats-1983', 'nba-eras-1984']);
  assert.deepEqual(ERA_MAPS.map(entry => entry.id), [...MANIFEST.maps, ...ABA.maps].map(map => map.id).filter(id => id !== 'nba'));
});

test('franchises that moved play where they played then', () => {
  const homeOf = (season, id) => {
    const listed = BUILT_IN_BASKETBALL_SEASONS.find(set => set.id === season);
    const map = decodeDomestic(mapFile(listed.map), listed.map);
    const row = map.clubs.find(club => club.id === id);
    return row && [seasonFile(season).clubs.find(club => club.id === id).name, map.sectionNames[row.homeSection]];
  };
  assert.deepEqual(homeOf('nba-2k00', 'b-vancouver-grizzlies'), ['Vancouver Grizzlies', 'Vancouver']);
  assert.deepEqual(homeOf('nba-2k02', 'b-memphis-grizzlies'), ['Memphis Grizzlies', 'Memphis']);
  assert.deepEqual(homeOf('nba-2k08', 'b-seattle-supersonics'), ['Seattle SuperSonics', 'Seattle']);
  assert.deepEqual(homeOf('nba-2k09', 'b-oklahoma-city-thunder'), ['Oklahoma City Thunder', 'Oklahoma City']);
  assert.deepEqual(homeOf('nba-2k07', 'b-new-orleans-oklahoma-city-hornets'), ['New Orleans/Oklahoma City Hornets', 'Oklahoma City']);
  assert.deepEqual(homeOf('nba-2k02', 'b-charlotte-hornets'), ['Charlotte Hornets', 'Charlotte']);
  assert.deepEqual(homeOf('nba-2k03', 'b-new-orleans-hornets'), ['New Orleans Hornets', 'New Orleans']);
  assert.deepEqual(homeOf('nba-2k11', 'b-new-jersey-nets'), ['New Jersey Nets', 'New Jersey']);
  assert.deepEqual(homeOf('nba-2k13', 'b-brooklyn-nets'), ['Brooklyn Nets', 'Brooklyn']);
  assert.equal(homeOf('nba-2k02', 'b-vancouver-grizzlies'), undefined, 'gone the season after');
  // Before 1999/00 every franchise names the arena it played in that season.
  assert.deepEqual(homeOf('nba-eras-1984', 'b-kansas-city-kings'), ['Kansas City Kings', 'Kansas City']);
  assert.deepEqual(homeOf('nba-eras-1984', 'b-san-diego-clippers'), ['San Diego Clippers', 'San Diego']);
  assert.deepEqual(homeOf('nba-eras-1984', 'b-washington-bullets'), ['Washington Bullets', 'Landover']);
  assert.deepEqual(homeOf('nba-eras-1984', 'b-detroit-pistons'), ['Detroit Pistons', 'Pontiac']);
  assert.deepEqual(homeOf('nba-eras-1984', 'b-cleveland-cavaliers'), ['Cleveland Cavaliers', 'Richfield']);
  assert.equal(homeOf('nba-eras-1984', 'b-charlotte-hornets'), undefined, 'no Hornets before 1988/89');
  assert.deepEqual(homeOf('nba-eras-1992', 'b-detroit-pistons'), ['Detroit Pistons', 'Auburn Hills']);
  assert.deepEqual(homeOf('nba-eras-1992', 'b-los-angeles-clippers'), ['Los Angeles Clippers', 'Los Angeles']);
  assert.deepEqual(homeOf('nba-eras-1992', 'b-charlotte-hornets'), ['Charlotte Hornets', 'Charlotte']);
  assert.deepEqual(homeOf('nba-live-99', 'b-vancouver-grizzlies'), ['Vancouver Grizzlies', 'Vancouver']);
  assert.deepEqual(homeOf('nba-live-99', 'b-washington-wizards'), ['Washington Wizards', 'Washington']);
  const arena = (season, id) => mapFile(BUILT_IN_BASKETBALL_SEASONS.find(set => set.id === season).map).clubs.find(club => club.id === id).arena;
  assert.deepEqual([arena('nba-eras-1984', 'b-los-angeles-lakers'), arena('nba-live-99', 'b-los-angeles-lakers'), arena('nba-2k00', 'b-los-angeles-lakers')],
    ['The Forum', 'Great Western Forum', 'Crypto.com Arena'], 'the 1999/00 maps keep their own rule');
  assert.deepEqual([arena('nba-live-99', 'b-atlanta-hawks'), arena('nba-live-99', 'b-toronto-raptors')], ['Georgia Dome', 'Air Canada Centre']);
  // The 1960s and 1970s: franchises long since moved, merged or renamed, each where it played that season.
  assert.deepEqual(homeOf('nba-stats-1961', 'b-philadelphia-warriors'), ['Philadelphia Warriors', 'Philadelphia']);
  assert.deepEqual(homeOf('nba-stats-1961', 'b-syracuse-nationals'), ['Syracuse Nationals', 'Syracuse']);
  assert.deepEqual(homeOf('nba-stats-1961', 'b-st-louis-hawks'), ['St. Louis Hawks', 'St. Louis']);
  assert.deepEqual(homeOf('nba-stats-1961', 'b-cincinnati-royals'), ['Cincinnati Royals', 'Cincinnati']);
  assert.deepEqual(homeOf('nba-stats-1961', 'b-los-angeles-lakers'), ['Los Angeles Lakers', 'Los Angeles']);
  assert.deepEqual(homeOf('nba-stats-1962', 'b-chicago-packers'), ['Chicago Packers', 'Chicago']);
  assert.deepEqual(homeOf('nba-stats-1966', 'b-san-francisco-warriors'), ['San Francisco Warriors', 'San Francisco']);
  assert.deepEqual(homeOf('nba-stats-1968', 'b-san-francisco-warriors'), ['San Francisco Warriors', 'Daly City'], 'back at the Cow Palace');
  assert.deepEqual(homeOf('nba-stats-1968', 'b-san-diego-rockets'), ['San Diego Rockets', 'San Diego']);
  assert.deepEqual(homeOf('nba-stats-1970', 'b-baltimore-bullets'), ['Baltimore Bullets', 'Baltimore']);
  assert.deepEqual(homeOf('nba-stats-1974', 'b-capital-bullets'), ['Capital Bullets', 'Landover']);
  assert.deepEqual(homeOf('nba-stats-1974', 'b-kansas-city-omaha-kings'), ['Kansas City-Omaha Kings', 'Kansas City']);
  assert.deepEqual(homeOf('nba-stats-1977', 'b-buffalo-braves'), ['Buffalo Braves', 'Buffalo']);
  assert.deepEqual(homeOf('nba-stats-1977', 'b-new-york-nets'), ['New York Nets', 'Uniondale']);
  assert.deepEqual(homeOf('nba-stats-1979', 'b-new-orleans-jazz'), ['New Orleans Jazz', 'New Orleans']);
  assert.deepEqual(homeOf('nba-stats-1980', 'b-utah-jazz'), ['Utah Jazz', 'Salt Lake City']);
  assert.equal(homeOf('nba-stats-1961', 'b-chicago-bulls'), undefined, 'no Bulls before 1966/67');
  assert.deepEqual([arena('nba-stats-1961', 'b-detroit-pistons'), arena('nba-stats-1962', 'b-detroit-pistons'), arena('nba-stats-1979', 'b-detroit-pistons')],
    ['Detroit Olympia', 'Cobo Arena', 'Pontiac Silverdome']);
});

test('the computed seasons are computed by the manifest\'s rule, moved toward their results, and say so', () => {
  const audit = JSON.parse(read('docs/design/basketball-seasons-audit.json'));
  const { computed } = audit;
  assert.match(MANIFEST.computed.terms, /CC0/);
  assert.deepEqual(computed.fit.coefficients, { intercept: MANIFEST.computed.score.intercept, ...MANIFEST.computed.score.coefficients },
    'the fit, run again on the pinned sources, is the manifest\'s');
  assert.ok(Object.values(MANIFEST.computed.score.coefficients).every(value => value > 0), 'every input counts for a player');
  assert.equal(computed.fit.pairs, 9970);
  assert.ok(computed.fit.correlation > 0.85, `in-sample r ${computed.fit.correlation}`);
  // Fitted on every edition but one, it ranks that one at least as well as the one-season score it replaced did (0.882).
  assert.equal(computed.fit.leaveOneEditionOut.editions, 27);
  assert.ok(computed.fit.leaveOneEditionOut.rankCorrelation >= 0.882, `left out: ${JSON.stringify(computed.fit.leaveOneEditionOut)}`);
  // End to end, the rule (before any move) rates the seasons NBA 2K27's MyNBA Eras rate as 2K does.
  for (const id of ['nba-eras-1984', 'nba-eras-1992']) {
    const check = computed.checks[id];
    assert.ok(check.matched > 200 && check.rankCorrelation >= 0.94 && check.meanError < 2.5, `${id}: ${JSON.stringify(check)}`);
  }
  assert.deepEqual([computed.spreadRatings.edition, computed.spreadRatings.ratings, computed.spreadRatings.quantiles['0'], computed.spreadRatings.quantiles['1']],
    ['NBA 2K27', 390, 69, 97]);
  const counts = Object.entries(MANIFEST.computed.spread.counts).map(([rating, count]) => [Number(rating), count]);
  assert.deepEqual([counts.reduce((sum, [, count]) => sum + count, 0), counts[0][0], counts.at(-1)[0]], [390, 69, 97], 'the manifest pins all 390');
  // One game-margin spread for every season, from their records: the NBA's games end about eleven points from form.
  assert.ok(computed.marginSigma.seasons === 36 && computed.marginSigma.points > 9 && computed.marginSigma.points < 13, JSON.stringify(computed.marginSigma));
  const rule = computedConversion(MANIFEST.computed);
  // The seasons from 1960/61; those before it, and the ABA's, have their own test below.
  const later = BUILT_IN_BASKETBALL_SEASONS.filter(set => set.id.startsWith('nba-stats-') && set.year >= 1961);
  assert.equal(later.length, 36);
  for (const listed of later) {
    const doc = seasonFile(listed.id);
    const entry = audit.seasons.find(season => season.id === listed.id);
    const { conversion, ...source } = doc.source;
    assert.deepEqual(source, { provider: 'Basketball-Reference', edition: `${doc.season} NBA regular season`, compiler: MANIFEST.computed.name,
      url: MANIFEST.computed.url, rawScale: 99, method: 'computed' }, `${listed.id} says where it comes from`);
    // Its conversion states the rule, then the season's own move: μ, r, m and σ, as the audit has them.
    assert.ok(conversion.startsWith(`${rule}; then each club moved toward its results: target = `), `${listed.id} says how it was computed`);
    const [, level, reliability, perPoint, sigma, games] = /target = ([\d.]+) \+ sqrt\(([\d.]+)\) \* SRS \/ ([\d.]+) \(.* 1 - \(([\d.]+)\^2 \/ (\d+)\)/
      .exec(conversion).map(Number);
    const { results } = entry;
    assert.ok(Math.abs(level - results.level) < 0.006 && Math.abs(reliability - results.reliability) < 0.0006
      && Math.abs(perPoint - results.perPoint) < 0.0006 && Math.abs(sigma - computed.marginSigma.points) < 0.006 && games === results.games,
    `${listed.id}: ${conversion.slice(rule.length)} against ${JSON.stringify(results)}`);
    assert.equal(results.sigma, computed.marginSigma.points);
    assert.equal(entry.fives.length, nbaClubs(doc).length);
    // Each five as the audit gives it: the season's own players, rated by their scores, none passing a teammate.
    for (const text of entry.fives) {
      const [, clubName, str, players] = /^(.+) (\d+): (.+)$/.exec(text);
      const club = doc.clubs.find(item => item.name === clubName);
      assert.equal(club.str, Number(str));
      const scored = players.split(', ').map((player, i) => {
        const [, name, positions, rating, score] = /^(.+) ([A-Z]{1,2}(?:\/[A-Z]{1,2})?) (\d+) \((-?\d+\.\d{3})\)$/.exec(player);
        assert.deepEqual(club.squad[i], [name, positions, Number(rating)]);
        return [Number(score), Number(rating)];
      }).sort((a, b) => a[0] - b[0]);
      assert.ok(scored.every(([score, rating], i) => i === 0 || score === scored[i - 1][0] || rating >= scored[i - 1][1]), `${clubName}: no player passes a teammate`);
    }
    // NBA 2K27's spread, each club moved by a few points: Kareem Abdul-Jabbar's 97 meets the top in 1971/72.
    assert.ok(nbaClubs(doc).every(club => club.squad.every(([, , rating]) => rating >= 60 && rating <= 99)), `${listed.id}: ratings 60-99`);
    assert.ok(entry.population >= nbaClubs(doc).length * 10 && entry.rated === entry.population, `${listed.id}: every club's rotation is rated`);
    // Moved, the clubs follow their season's SRS and spread as their results did.
    assert.ok(entry.clubsAgainstSRSBeforeMove > 0.4 && entry.clubsAgainstSRS >= 0.95, `${listed.id}: clubs against SRS ${entry.clubsAgainstSRSBeforeMove} → ${entry.clubsAgainstSRS}`);
    assert.equal(entry.moves.length, nbaClubs(doc).length);
    for (const move of entry.moves) {
      const [, target, after] = /target ([\d.]+); plays [\d.]+ → ([\d.]+)/.exec(move).map(Number);
      assert.ok(Math.abs(after - target) < 0.4, `${listed.id}: ${move}`);
    }
    assert.ok(entry.strengthSd.afterMove > 1.2 && entry.strengthSd.afterMove < 3.7, `${listed.id}: SD ${JSON.stringify(entry.strengthSd)}`);
    assert.deepEqual(entry.leagueAverages, NBA_LEAGUE_AVERAGES[doc.season], 'played at its league\'s averages');
  }
  // The club with the season's best SRS plays strongest (the audit lists the moves best target first).
  const top = id => {
    const moves = audit.seasons.find(season => season.id === id).moves.map(move => [/^(.+): SRS/.exec(move)[1], Number(/→ ([\d.]+)/.exec(move)[1])]);
    assert.ok(moves.every(([, after]) => after <= moves[0][1]), id);
    return moves[0][0];
  };
  assert.deepEqual(['nba-stats-1962', 'nba-stats-1968', 'nba-stats-1972', 'nba-stats-1973', 'nba-stats-1983'].map(top),
    ['Boston Celtics', 'Philadelphia 76ers', 'Los Angeles Lakers', 'Los Angeles Lakers', 'Philadelphia 76ers']);
  const player = (id, club, name) => seasonFile(id).clubs.find(item => item.name === club).squad.find(([who]) => who === name);
  assert.deepEqual(player('nba-stats-1962', 'Philadelphia Warriors', 'Wilt Chamberlain'), ['Wilt Chamberlain', 'C', 98]);
  assert.deepEqual(player('nba-stats-1965', 'San Francisco Warriors', 'Wilt Chamberlain'), ['Wilt Chamberlain', 'C', 93],
    'traded in January 1965, he plays for the club he played the most minutes for, moved with it toward its 17-63 record');
  assert.deepEqual(player('nba-stats-1972', 'Milwaukee Bucks', 'Kareem Abdul-Jabbar'), ['Kareem Abdul-Jabbar', 'C', 99]);
  // 1988/89's Bullets had two Charles Joneses: the one with more minutes plays.
  assert.deepEqual(audit.seasons.find(season => season.id === 'nba-stats-1989').namesakes, ['Charles Jones (WSB, 73, 516 min; Basketball-Reference\'s jonesch02)']);
});

// The audit's moves, best target first, as [club, strength after the move]; the first plays strongest.
const movesOf = (audit, id) => audit.seasons.find(season => season.id === id).moves.map(move => [/^(.+): SRS/.exec(move)[1], Number(/→ ([\d.]+)/.exec(move)[1])]);
const squadPlayer = (id, club, name) => seasonFile(id).clubs.find(item => item.name === club).squad.find(([who]) => who === name);

test('the BAA\'s and the 1950s\' seasons are computed by the same rule, with their own where the statistics were not kept, and say so', () => {
  const audit = JSON.parse(read('docs/design/basketball-seasons-audit.json'));
  const { early } = MANIFEST.computed, summary = audit.computed.early;
  assert.deepEqual(early.seasons, Array.from({ length: 14 }, (_, i) => 1947 + i));
  assert.deepEqual(MANIFEST.computed.seasons.slice(0, 14), early.seasons);
  // Before 1951/52 no minutes were kept: the early score takes every input but PER and the minutes share, fitted again on
  // the main score's pairs to the manifest's coefficients, and ranks the left-out editions nearly as well.
  assert.deepEqual(early.score.inputs, SCORE_INPUTS.filter(name => name !== 'per' && name !== 'share'));
  assert.deepEqual(summary.fit.coefficients, { intercept: early.score.intercept, ...early.score.coefficients });
  assert.ok(Object.values(early.score.coefficients).every(value => value > 0), 'every input counts for a player');
  assert.equal(summary.fit.pairs, 9971);
  assert.ok(summary.fit.leaveOneEditionOut.rankCorrelation >= 0.88, JSON.stringify(summary.fit.leaveOneEditionOut));
  // Their own game-margin spread; the seasons from 1960/61 keep the one of their thirty-six.
  assert.ok(summary.marginSigma.seasons === 14 && summary.marginSigma.points > 9 && summary.marginSigma.points < 13, JSON.stringify(summary.marginSigma));
  assert.equal(audit.computed.marginSigma.seasons, 36);
  // Basketball-Reference's pace from 1950/51; the four seasons before, the shooting count times the pinned ratio.
  assert.equal(Number(summary.paceRatio.toFixed(4)), early.pace.ratio);
  assert.deepEqual(early.pace.seasons, [1947, 1948, 1949, 1950]);
  assert.deepEqual(NBA_LEAGUE_AVERAGES['1946/47'], { pace: 103.4, rating: 65.6, points: 67.8 });
  const counted = [{ season: '1947', team: 'League Average', pace: 'NA', o_rtg: 'NA', pts_per_game: '67.8', fga_per_game: '83.0', fta_per_game: '22.0' }];
  assert.deepEqual(leagueAveragesOf(counted, counted, 1947, { ratio: 1 }), { pace: 92.7, rating: 73.2, points: 67.8 }, '83 + 0.44 × 22 = 92.68, 100 × 67.8 / 92.68 = 73.16');
  assert.equal(leagueAveragesOf(counted, counted, 1947), null, 'no pace, no estimate asked: none');
  for (const year of early.seasons) {
    const id = `nba-stats-${year}`, doc = seasonFile(id), entry = audit.seasons.find(season => season.id === id);
    const scored = early.score.seasons.includes(year);
    // The BAA's three seasons are the NBA's history: its clubs play in the NBA.
    assert.equal(doc.source.edition, `${doc.season} ${year <= 1949 ? 'BAA' : 'NBA'} regular season`);
    assert.ok(nbaClubs(doc).every(club => club.league === 'NBA'));
    const rule = computedConversion(MANIFEST.computed, null, { ...(scored ? { score: early.score, used: 'the most points (no minutes were kept before 1951/52)' } : {}),
      ...(year <= 1949 ? { honours: 'All-BAA' } : {}) });
    assert.ok(doc.source.conversion.startsWith(`${rule}; then each club moved toward its results`), `${id} says how it was computed`);
    assert.match(doc.source.conversion, /the game-margin spread fitted to the records of the seasons from 1946\/47 to 1959\/60;/);
    assert.equal(entry.results.sigma, summary.marginSigma.points);
    assert.deepEqual(entry.leagueAverages, NBA_LEAGUE_AVERAGES[doc.season], 'played at its league\'s averages');
    assert.ok(entry.population >= doc.clubs.length * 10 && entry.rated === entry.population, `${id}: every club's rotation is rated`);
    assert.ok(doc.clubs.every(club => club.squad.every(([, , rating]) => rating >= 60 && rating <= 99)), `${id}: ratings 60-99`);
    // Moved, the clubs follow their season's SRS (1954/55's records were close: its SRS is mostly luck).
    assert.ok(entry.clubsAgainstSRS >= 0.75, `${id}: clubs against SRS ${entry.clubsAgainstSRS}`);
    for (const move of entry.moves) {
      const [, target, after] = /target ([\d.]+); plays [\d.]+ → ([\d.]+)/.exec(move).map(Number);
      assert.ok(Math.abs(after - target) < 0.4, `${id}: ${move}`);
    }
  }
  // A rate the season before cannot measure is measured against the season after: 1946/47's, and PER in 1951/52.
  assert.equal(audit.seasons.find(season => season.id === 'nba-stats-1947').priors.ppg.against, '1947/48');
  assert.equal(audit.seasons.find(season => season.id === 'nba-stats-1952').priors.per.against, '1952/53');
  assert.equal(audit.seasons.find(season => season.id === 'nba-stats-1952').priors.ppg.against, undefined);
  // The clubs that folded during a season are left out; every club of 1949/50 is in.
  assert.deepEqual(early.folded, { 1951: ['WSC'], 1955: ['BLB'] });
  assert.ok(!seasonFile('nba-stats-1951').clubs.some(club => club.id === 'b-washington-capitols'), 'folded in January 1951');
  assert.ok(!seasonFile('nba-stats-1955').clubs.some(club => club.id === 'b-baltimore-bullets-1948'), 'folded in November 1954');
  assert.equal(seasonFile('nba-stats-1950').clubs.length, 17);
  for (const id of ['b-anderson-packers', 'b-sheboygan-red-skins', 'b-waterloo-hawks', 'b-denver-nuggets-1950', 'b-tri-cities-blackhawks']) {
    assert.ok(seasonFile('nba-stats-1950').clubs.some(club => club.id === id), id);
  }
  // The club with the season's best SRS plays strongest.
  for (const [id, club] of [['nba-stats-1947', 'Washington Capitols'], ['nba-stats-1950', 'Minneapolis Lakers'], ['nba-stats-1960', 'Boston Celtics']]) {
    const moves = movesOf(audit, id);
    assert.equal(moves[0][0], club, id);
    assert.ok(moves.every(([, after]) => after <= moves[0][1]), id);
  }
  assert.deepEqual(squadPlayer('nba-stats-1950', 'Minneapolis Lakers', 'George Mikan'), ['George Mikan', 'C', 99]);
  assert.deepEqual(squadPlayer('nba-stats-1959', 'St. Louis Hawks', 'Bob Pettit'), ['Bob Pettit', 'PF/C', 98]);
});

test('a club that folded during a season leaves its players to the club they played the most for, or keeps them out', () => {
  const stint = (team, minutes, games) => ({ team, minutes, games });
  const records = [
    { season: 1955, id: 'a', team: 'BLB', stints: [stint('BLB', 300, 14), stint('NYK', 900, 40), stint('BOS', 400, 20)] },
    { season: 1955, id: 'b', team: 'BLB', stints: [stint('BLB', 400, 14)] },
    { season: 1954, id: 'c', team: 'BLB', stints: [stint('BLB', 2000, 70)] },
  ];
  const moved = reassignFolded(records, { 1955: ['BLB'] });
  assert.deepEqual(moved.map(record => record.team), ['NYK', 'BLB', 'BLB'], 'one who played elsewhere plays for that club; one who did not keeps his');
  assert.deepEqual(moved[0].stints, records[0].stints, 'his season is his whole season');
  assert.equal(moved[2], records[2], 'another season is untouched');
  // A folded club Basketball-Reference keeps no record for takes its games from its players.
  const games = clubGamesOf([{ season: '1955', team: 'Baltimore Bullets', abbreviation: 'BLB', w: 'NA', l: 'NA' },
    { season: '1955', team: 'New York Knicks', abbreviation: 'NYK', w: '38', l: '34' }], records);
  assert.deepEqual([...games], [['1955|NYK', 72], ['1955|BLB', 14]]);
});

test('the ABA\'s seasons are computed by the NBA\'s score, put on its scale through the players who moved, and say so', () => {
  const audit = JSON.parse(read('docs/design/basketball-seasons-audit.json'));
  const { link } = audit.aba;
  // The link, fitted again, is the manifest's: the ABA's scores ran high at first, then drew level with the NBA's.
  assert.deepEqual([link.intercept, link.slope, link.centre], [MANIFEST.aba.link.intercept, MANIFEST.aba.link.slope, MANIFEST.aba.link.centre]);
  assert.equal(link.movers, 87);
  const inflation = year => link.intercept + link.slope * (year - link.centre);
  assert.ok(inflation(1968) > 0.5 && inflation(1972) > 0.25 && inflation(1976) > 0 && inflation(1976) < 0.1, `${inflation(1968)} → ${inflation(1976)}`);
  assert.equal(link.bySeason['1975/76'].toNba, 56, 'the merger\'s players, the most of any season');
  assert.ok(audit.aba.marginSigma.seasons === 9 && audit.aba.marginSigma.points > 9 && audit.aba.marginSigma.points < 13, JSON.stringify(audit.aba.marginSigma));
  assert.deepEqual(audit.aba.maps, ABA.maps.map(map => map.id));
  for (const year of ABA.seasons) {
    const id = `nba-aba-${year}`, doc = seasonFile(id), entry = audit.seasons.find(season => season.id === id);
    const nba = audit.seasons.find(season => season.id === `nba-stats-${year}`);
    assert.deepEqual([doc.label, doc.source.edition, doc.map, doc.euroleague], ['ABA (computed)', `${doc.season} ABA regular season`, `aba${year}`, undefined]);
    assert.ok(doc.clubs.every(club => club.league === 'ABA'), `${id}: the ABA's clubs, in the ABA`);
    assert.equal(decodeFootballSet(structuredClone(doc), id).meta.source.conversion, doc.source.conversion);
    const rule = computedConversion(MANIFEST.computed, null, { honours: 'All-ABA', placed: 'placed' });
    assert.ok(doc.source.conversion.startsWith(`${rule} on the NBA's scale of the season: each score less the ABA's inflation ${inflation(year).toFixed(3)} `
      + `(${link.intercept} - ${-link.slope} * (season end - 1972), fitted on the players who moved between the leagues) takes the rating it would `
      + 'hold among the NBA\'s players that season, given NBA 2K27\'s ratings of each club\'s 13 best, rank for rank; then each club moved toward its results'), id);
    assert.match(doc.source.conversion, /the game-margin spread fitted to the ABA's records of its nine seasons;/);
    assert.equal(entry.results.sigma, audit.aba.marginSigma.points);
    assert.deepEqual(entry.leagueAverages, ABA_LEAGUE_AVERAGES[doc.season], 'played at the ABA\'s averages');
    assert.ok(entry.population >= doc.clubs.length * 10 && entry.rated === entry.population, `${id}: every club's rotation is rated`);
    assert.ok(entry.clubsAgainstSRS >= 0.95, `${id}: clubs against SRS ${entry.clubsAgainstSRS}`);
    // On the NBA's scale: its first seasons well below the NBA's level, its last level with it.
    if (year <= 1973) assert.ok(entry.results.level < nba.results.level - 2, `${id}: ${entry.results.level} against the NBA's ${nba.results.level}`);
    if (year === 1976) assert.ok(Math.abs(entry.results.level - nba.results.level) < 1.5, `${id}: ${entry.results.level} against ${nba.results.level}`);
  }
  // 1975/76 lost the San Diego Sails and the Utah Stars in its first weeks: seven clubs, the four the NBA took among them.
  assert.deepEqual(MANIFEST.aba.folded, { 1976: ['SDS', 'UTS'] });
  assert.deepEqual(seasonFile('nba-aba-1976').clubs.map(club => club.id).sort(), ['b-denver-nuggets', 'b-indiana-pacers', 'b-kentucky-colonels',
    'b-new-york-nets', 'b-san-antonio-spurs', 'b-spirits-of-st-louis', 'b-virginia-squires']);
  assert.deepEqual(movesOf(audit, 'nba-aba-1976')[0][0], 'Denver Nuggets');
  assert.deepEqual(squadPlayer('nba-aba-1976', 'New York Nets', 'Julius Erving'), ['Julius Erving', 'SF/SG', 99]);
  assert.deepEqual(squadPlayer('nba-aba-1968', 'Pittsburgh Pipers', 'Connie Hawkins'), ['Connie Hawkins', 'C/PF', 92]);
  // The ABA's inflation is fitted on the movers: in an invented pair of leagues whose ABA scores 3 points a game more for
  // the same player, one who went to the ABA scores above the NBA's line from his season before, one who came back below
  // it by the line's slope times the inflation, and the fit finds the 3.
  let seed = 7;
  const noise = () => (seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5;
  const nbaRecords = [], abaRecords = [];
  const line = (records, id, season, league, talent, minutes = 2000) => records.push({ season, league, id, name: id, pos: 'C', team: league,
    stints: [{ team: league, minutes, games: 70 }], games: 70, minutes, per: 15, ws48: 0.1, dws: 2,
    points: 70 * (5 + 20 * talent + (league === 'ABA' ? 3 : 0) + noise()), rebounds: 0, assists: 100, allStar: 0, allNba: 0 });
  const years = [1969, 1970, 1971, 1972];
  for (let i = 0; i < 40; i++) for (const season of years) line(nbaRecords, `n${i}`, season, 'NBA', i / 40), line(abaRecords, `a${i}`, season, 'ABA', i / 40);
  for (let i = 0; i < 6; i++) {
    for (const season of [1969, 1970]) line(nbaRecords, `to-aba${i}`, season, 'NBA', (i + 1) / 8), line(abaRecords, `to-nba${i}`, season, 'ABA', (i + 1) / 8);
    for (const season of [1971, 1972]) line(abaRecords, `to-aba${i}`, season, 'ABA', (i + 1) / 8), line(nbaRecords, `to-nba${i}`, season, 'NBA', (i + 1) / 8);
  }
  // One who played in both leagues in 1970/71 is no mover.
  line(nbaRecords, 'both', 1970, 'NBA', 0.5); line(nbaRecords, 'both', 1971, 'NBA', 0.5, 600); line(abaRecords, 'both', 1971, 'ABA', 0.5, 1500);
  const clubGames = new Map(years.flatMap(season => [[`${season}|NBA`, 70], [`${season}|ABA`, 70]]));
  const score = { intercept: 0, coefficients: { per: 0, ppg: 1, apg: 0, dws: 0, share: 0, allStar: 0, allNba: 0 } };
  const fitted = abaLink({ records: nbaRecords, clubGames }, { records: abaRecords, clubGames }, { score, minutes: 500, seasons: [1969, 1972], centre: 1971 });
  assert.equal(fitted.movers, 12, 'six each way; the one in both leagues is left out');
  assert.deepEqual([fitted.bySeason['1969/70'].toNba, fitted.bySeason['1970/71'].toAba], [6, 6]);
  assert.ok(Math.abs(fitted.intercept - 3) < 0.5, `inflation ${fitted.intercept}`);
  assert.ok(Math.abs(fitted.slope) < 0.6, `the same in both seasons: slope ${fitted.slope}`);
  assert.throws(() => abaLink({ records: nbaRecords.filter(record => !/^to-/.test(record.id)), clubGames },
    { records: abaRecords.filter(record => !/^to-/.test(record.id)), clubGames }, { score, minutes: 500, seasons: [1969, 1972], centre: 1971 }),
  /Too few players moved/);
  // Placed among the NBA's: k NBA scores below of N, the spread's rating at (k + 0.5) / (N + 1).
  const spread = [70, 75, 80, 85, 90];
  const nbaRated = [1, 2, 3, 4].map(value => ({ score: value }));
  assert.deepEqual(rateAgainstNba([{ score: 0.5 }, { score: 2.6 }, { score: 9 }], nbaRated, spread, 0.1).map(entry => entry.rating), [70, 80, 90]);
  assert.deepEqual(rateAgainstNba([{ score: 3.05 }], nbaRated, spread, 0.1).map(entry => entry.rating), [80], 'less its inflation, 2.95 has two below it');
});

test('the seasons before NBA 2K come from their own pinned sources: every player real, every rating the source\'s', () => {
  const audit = JSON.parse(read('docs/design/basketball-seasons-audit.json'));
  const before = BUILT_IN_BASKETBALL_SEASONS.filter(set => set.year < 2000 && !isComputed(MANIFEST, set.year));
  assert.deepEqual(before.map(set => [set.id, set.season, set.label, set.map]), [
    ['nba-live-99', '1998/99', 'NBA Live 99', 'nba1999'],
    ['nba-eras-1992', '1991/92', 'NBA 2K27 (Jordan era)', 'nba1992'],
    ['nba-eras-1984', '1983/84', 'NBA 2K27 (Magic vs Bird era)', 'nba1984'],
  ]);
  assert.match(MANIFEST.check.sha256, /^[0-9a-f]{64}$/);
  for (const set of before) {
    const extra = MANIFEST.extra[String(set.year)];
    const pins = [extra.sha256, ...Object.values(extra.archive ?? {}), ...Object.values(extra.files ?? {}).map(file => file.sha256)].filter(Boolean);
    assert.ok(pins.length && pins.every(sha256 => /^[0-9a-f]{64}$/.test(sha256)), `${set.id}'s sources are pinned`);
    const doc = seasonFile(set.id);
    // NBA Live 99's overalls are put on NBA 2K's scale, and its file states the line; 2K's eras are not converted.
    const conversion = extra.scale ? { conversion: `round(${extra.scale.intercept} + ${extra.scale.slope} * raw): the least-squares line of `
      + `NBA 2K's overall (1999/00) on NBA Live 99's, through the players both rate` } : {};
    assert.deepEqual(doc.source, { provider: extra.provider, edition: extra.edition, compiler: extra.name, url: extra.url, rawScale: 99, ...conversion });
    assert.equal(!!extra.scale, set.id === 'nba-live-99', `${set.id}: only NBA Live 99 is converted`);
    const entry = audit.seasons.find(season => season.id === set.id);
    assert.equal(entry.kept + entry.leftOut.length, entry.sourceRows, 'every listed player is kept or left out, and the audit says which');
    // No five holds a player the check left out, or one by an initial alone.
    const clubOf = new Map(teamsOf(MANIFEST, set.year, ARENAS).map(team => [team.code, team.id]));
    for (const left of entry.leftOut) {
      const [, name, code] = /^(.+) \(([A-Z]{3}), /.exec(left);
      assert.ok(!doc.clubs.find(club => club.id === clubOf.get(code)).squad.some(([player]) => player === name), `${left} is in no five`);
    }
    assert.ok(doc.clubs.every(club => club.squad.every(([name]) => !/^[A-Z]\. /.test(name))), `${set.id}: every five is of named, real players`);
  }

  // NBA 2K27's eras: 2K's opening-night rosters, a player 2K names by an initial shown by his own name.
  const jordanEra = seasonFile('nba-eras-1992');
  const five = (doc, id) => doc.clubs.find(club => club.id === id).squad;
  assert.deepEqual(five(jordanEra, 'b-los-angeles-lakers').find(([name]) => name === 'Magic Johnson'), ['Magic Johnson', 'PG', 89]);
  assert.deepEqual(five(jordanEra, 'b-washington-bullets').find(([name]) => name === 'Bernard King'), ['Bernard King', 'SF', 82]);
  assert.deepEqual(five(jordanEra, 'b-denver-nuggets').find(([name]) => name === 'Chris Jackson'), ['Chris Jackson', 'SG', 78]);
  const named = audit.seasons.find(season => season.id === 'nba-eras-1992').named;
  assert.equal(named.length, Object.keys(MANIFEST.extra['1992'].roster).length);
  assert.ok(named.some(line => line.startsWith('M. Johnson (LAL) is Magic Johnson: did not play for the club in 1991/92;')));
  // 2K lists no player it has no licence for: the audit names the real ones its fives lack.
  assert.ok(audit.seasons.find(season => season.id === 'nba-eras-1992').notListed.includes('PHI Charles Barkley (2881 min)'));
  assert.ok(audit.seasons.find(season => season.id === 'nba-eras-1984').notListed.includes('PHI Andrew Toney (2556 min)'));
  // Indiana's 1983/84 roster has no power forward: by the game's own rule a forward plays there.
  assert.deepEqual(audit.seasons.find(season => season.id === 'nba-eras-1984').outOfPosition, ['Indiana Pacers: George Johnson (SF) at PF']);

  // NBA Live 99: every rating is the manifest's line on EA's raw overall, as the audit's table and fives show it.
  const live = audit.seasons.find(season => season.id === 'nba-live-99');
  const line = onLine(MANIFEST.extra['1999'].scale);
  for (const [raw, rating] of Object.entries(live.scale.table)) assert.equal(rating, line(Number(raw)));
  const liveDoc = seasonFile('nba-live-99');
  assert.equal(live.scale.fives.length, nbaClubs(liveDoc).length);
  for (const text of live.scale.fives) {
    const [clubName, players] = text.split(': ');
    const club = liveDoc.clubs.find(item => item.name === clubName);
    players.split(', ').forEach((player, i) => {
      const [, name, raw, rating] = /^(.+) (\d+)→(\d+)$/.exec(player);
      assert.deepEqual([club.squad[i][0], club.squad[i][2]], [name, Number(rating)]);
      assert.equal(line(Number(raw)), Number(rating));
    });
  }
  assert.ok(liveDoc.clubs.every(club => club.squad.every(([name]) => name !== 'Roster Player')), 'the made-up Roster Player plays nowhere');
  assert.ok(live.leftOut.some(text => text.startsWith('Roster Player (CHI,')));
  const { check } = live.scale;
  assert.ok(check.common > 250 && check.correlation > 0.75, 'fitted on the players both editions rate');
  assert.ok(check.line.meanAbsolute < 4.5 && Math.abs(check.line.bias) < 0.5, 'within about four points of NBA 2K\'s ratings, unbiased');
  assert.ok(check.splitHalves.every(half => half.meanAbsolute < 5), 'a line fitted on half the players does as well on the other half');
  assert.ok(check.rawPlus30.meanAbsolute > check.line.meanAbsolute, 'better than the raw overall plus 30');
});

test('the loader refuses a basketball season that is not the builder\'s', () => {
  const doc = seasonFile('nba-2k08');
  const broken = edit => { const copy = structuredClone(doc); edit(copy); return () => decodeFootballSet(copy, 'nba-2k08'); };
  assert.throws(broken(d => { d.map = 'nba2000'; }), /map "nba2000" is not a basketball map listing this season/);
  assert.throws(broken(d => { d.map = '826'; }), /is not a basketball map/);
  assert.throws(broken(d => { d.nations = {}; }), /clubs only/);
  assert.throws(broken(d => { d.clubs.shift(); }), /clubs must be the 30 of map nba2008, found 29/);
  // Its EuroLeague clubs, after the NBA's, are the 24 of its EuroLeague map.
  assert.throws(broken(d => { d.clubs.pop(); }), /the EuroLeague's clubs must be the 24 of map el2008, found 23/);
  assert.throws(broken(d => { delete d.euroleague; }), /EuroLeague clubs need their map/);
  assert.throws(broken(d => { d.euroleague = 'el2010'; }), /euroleague "el2010" is not a EuroLeague map listing this season/);
  assert.throws(broken(d => { d.clubs.at(-1).id = 'b-cska-moscow'; }), /must look like "el-<name>"/);
  assert.throws(broken(d => { d.clubs.unshift(d.clubs.pop()); }), /is a EuroLeague club before the NBA's/);
  assert.throws(broken(d => { d.kind = 'ea'; }), /kind "ea" is not the kind its id names/);
  assert.throws(broken(d => { d.clubs[0].id = 'f-phoenix-suns'; }), /must look like "b-<name>"/);
  assert.throws(broken(d => { d.clubs[1].code = d.clubs[0].code; }), /is duplicated/);
  assert.throws(broken(d => { d.clubs[0].league = 'EuroLeague'; }), /clubs must be the 30 of map nba2008, found 29/, 'an NBA franchise in the EuroLeague');
  assert.throws(broken(d => { d.clubs[0].league = 'ABA'; }), /not a built-in league/);
  assert.throws(broken(d => { d.clubs[0].squad.pop(); }), /needs at least five players/);
  assert.throws(broken(d => { d.clubs[0].squad[0][1] = 'PG/SF'; }), /one position or two neighbouring ones/);
  assert.throws(broken(d => { d.clubs[0].squad[0][2] = 95.5; }), /whole number 1-99/);
  assert.throws(broken(d => { d.clubs[0].squad[1][0] = d.clubs[0].squad[0][0]; }), /repeats/);
  assert.throws(broken(d => { d.source.rawScale = 100; }), /rawScale must be 99/);
  assert.throws(broken(d => { delete d.source.compiler; }), /who compiled its ratings/);
  assert.throws(broken(d => { d.source.conversion = 'raw + 1'; }), /NBA 2K ratings are not converted/);
  // NBA Live's overalls are converted, and its file has to say how.
  const live = seasonFile('nba-live-99');
  assert.equal(decodeFootballSet(structuredClone(live), 'nba-live-99').meta.source.conversion, live.source.conversion);
  const { conversion: _line, ...unstated } = live.source;
  assert.throws(() => decodeFootballSet({ ...structuredClone(live), source: unstated }, 'nba-live-99'),
    /source conversion must say how NBA Live's overalls were put on NBA 2K's scale/);
  // So are a computed season's: it says how they were computed.
  const stats = seasonFile('nba-stats-1975');
  assert.equal(decodeFootballSet(structuredClone(stats), 'nba-stats-1975').meta.source.conversion, stats.source.conversion);
  const { conversion: _rule, ...silent } = stats.source;
  assert.throws(() => decodeFootballSet({ ...structuredClone(stats), source: silent }, 'nba-stats-1975'),
    /source conversion must say how the overalls were computed from the statistics/);
  assert.throws(() => decodeFootballSet({ ...structuredClone(stats), map: 'nba1976' }, 'nba-stats-1975'), /not a basketball map listing this season/);
  // An ABA season's clubs play in the ABA, the league its map names, and on its own map; the NBA's seasons have none.
  const aba = seasonFile('nba-aba-1975');
  const abaBroken = edit => { const copy = structuredClone(aba); edit(copy); return () => decodeFootballSet(copy, 'nba-aba-1975'); };
  assert.equal(decodeFootballSet(structuredClone(aba), 'nba-aba-1975').clubs.length, 10);
  assert.throws(abaBroken(d => { d.clubs[0].league = 'NBA'; }), /league "NBA" is not its map's \(ABA\)/);
  assert.throws(abaBroken(d => { d.map = 'nba1975'; }), /not a basketball map listing this season/);
  assert.throws(abaBroken(d => { const { conversion: _gone, ...rest } = d.source; d.source = rest; }),
    /source conversion must say how the overalls were computed from the statistics/);
  assert.throws(broken(d => { d.clubs[0].league = 'ABA'; }), /not a built-in league/, 'no ABA club in an NBA season');
});

test('a basketball season binds the basketball sport to its clubs and map, for clubs only', () => {
  const set = decodeFootballSet(seasonFile('nba-2k08'), 'nba-2k08');
  const sport = seasonSport(set);
  assert.equal(sport.id, 'basketball');
  assert.equal(sport.clubs, set.clubs);
  assert.deepEqual([sport.clubMap, sport.dataSet, sport.dataYear, sport.dataSeason, sport.dataLabel], ['nba2008', 'nba-2k08', 2008, '2007/08', 'NBA 2K8']);
  assert.equal(set.rosters, null, 'no national teams');
  // Until it loads, a basketball season plays nothing; with nations it is not played at all.
  assert.equal(sportOf({ sport: 'basketball', layer: 'clubs', dataSet: 'nba-2k07' }), null);
  assert.equal(sportOf({ sport: 'basketball', layer: 'nations', dataSet: 'nba-2k07' }).dataSet, undefined);
  assert.equal(sportOf({ sport: 'football', layer: 'clubs', dataSet: 'nba-2k07' }).id, 'football');
});

// ---------- the running App ----------

const B = await bundleComponents({
  App: 'src/App.jsx',
  clearDomesticCache: ['src/engine/domestic.js', 'clearDomesticCache'],
  clearFootballSetCache: ['src/engine/footballSets.js', 'clearFootballSetCache'],
  clearFootballSetIndex: ['src/engine/footballSets.js', 'clearFootballSetIndex'],
}, { jsx: 'automatic' });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function withApp(fn) {
  const calls = [];
  const fetch = async url => {
    calls.push(String(url));
    const [, folder, id] = String(url).match(/^\/(domestic|basketball)\/([0-9A-Za-z-]+)\.json$/) || [];
    const file = folder === 'domestic' ? `public/domestic/${id}.json` : folder ? `public/basketball/${id}.json` : null;
    let text = null;
    try { text = file && read(file); } catch { text = null; }
    return text ? { ok: true, status: 200, json: async () => JSON.parse(text) }
      : { ok: false, status: 404, json: async () => { throw new Error('Not found'); } };
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetch });
  B.clearDomesticCache();
  B.clearFootballSetCache();
  B.clearFootballSetIndex();
  const f = syncAppFixture({ App: B.App, phase: 'setup', ids: ['840', '124', '484'],
    settings: { sport: 'basketball', layer: 'nations', scope: 'UEFA', clubScope: 'domestic:nba', role: 'spectator', seed: '11' } });
  f.app.opening = B.App.prototype.opening;
  try { return await fn({ ...f, calls }); } finally {
    f.close();
    if (prior) Object.defineProperty(globalThis, 'fetch', prior); else delete globalThis.fetch;
  }
}

/** Choose Clubs, then a season, and wait for it and its map, as the player waits on the setup screen. */
async function chooseSeason(app, time, id) {
  app.pickSetup('layer', 'clubs');
  app.pickSetup('dataSet', id);
  time.advance(200);
  await Promise.all([app.loadCountry(seasonMapOf(id)), app.loadSet(id)]);
  await settle();
  assert.equal(app.seasonStatus().state, 'ready');
  assert.equal(app.domesticStatus().state, 'ready');
}
const modelOf = app => buildSetupModel(app.state.setup, { managerTeams: app.setupTeams(), domestic: app.domesticStatus(), season: app.seasonStatus() });
const strongest = doc => nbaClubs(doc).sort((a, b) => b.str - a.str || a.name.localeCompare(b.name)).slice(0, 3).map(club => club.name);

test('basketball\'s Season choice lists its own seasons on Clubs; one takes them onto its era\'s map, and Nations goes back', async () => {
  await withApp(async ({ app, time }) => {
    // Nations: the built-in season and FIBA's seasons of national teams; a season of clubs is no choice.
    assert.equal(app.state.setup.layer, 'nations');
    assert.deepEqual(modelOf(app).season.options.map(option => option.name), ['2026/27', ...BUILT_IN_FIBA_SEASONS.map(set => set.season)]);
    app.pickSetup('dataSet', 'nba-2k08');
    assert.deepEqual([app.state.setup.layer, app.state.setup.dataSet], ['nations', null]);
    app.pickSetup('layer', 'clubs');
    const model = modelOf(app);
    assert.deepEqual(model.season.options.map(option => option.label),
      ['2026/27 · built in', ...BUILT_IN_BASKETBALL_SEASONS.map(set => `${set.season} · ${set.label}`)]);
    assert.equal(model.season.options.at(-1).label, '1946/47 · Basketball-Reference (computed)');
    assert.ok(model.season.options.some(option => option.label === '1983/84 · NBA 2K27 (Magic vs Bird era)'));
    assert.ok(model.season.options.some(option => option.label === '1971/72 · ABA (computed)'));
    // The dropdown names each by its season alone, a computed one too; a season the NBA and the ABA share adds the source.
    const shared = new Set(BUILT_IN_BASKETBALL_SEASONS.filter(set => isAba(set.id)).map(set => set.season));
    assert.deepEqual(model.season.options.map(option => option.name), ['2026/27', ...BUILT_IN_BASKETBALL_SEASONS.map(set => (shared.has(set.season)
      ? `${set.season} · ${isAba(set.id) ? 'ABA' : 'Basketball-Reference'}` : set.season))]);
    assert.equal(model.season.options.at(-1).name, '1946/47');
    assert.match(model.season.note, /NBA 2K ratings of that season, as compiled by 2K Archive/);
    assert.match(model.season.note, /seasons no game rated, back to the BAA's first in 1946\/47, are computed from Basketball-Reference's statistics/);
    assert.match(model.season.note, /the ABA's nine \(1967\/68 to 1975\/76\), each a season of its own/);
    assert.match(model.season.note, /Clubs: the NBA franchises of that season, on the map of their day, and from 1991\/92 the EuroLeague's clubs of that season/);
    assert.match(model.season.note, /Nations have seasons of their own, each the forty strongest by an Elo of every game at FIBA's championships/);
    assert.equal(model.season.id, null);

    app.pickSetup('dataSet', 'nba-2k08');
    assert.deepEqual([app.state.setup.layer, app.state.setup.clubScope], ['clubs', 'domestic:nba2008'], 'clubs only, on the 2007/08 map');
    const loading = modelOf(app);
    assert.deepEqual(loading.scopes.map(scope => [scope.id, scope.label, scope.count]), [['domestic:nba2008', 'NBA', 30], ['domestic:el2008', 'EuroLeague', 24]]);
    assert.equal(loading.canLaunch, false, 'Launch waits for the season and its map');
    assert.match(loading.countryNote, /^The strongest clubs lead the 30 NBA clubs/, 'no club named before the season loads');

    app.pickSetup('layer', 'nations');
    assert.equal(app.state.setup.dataSet, 'fiba-2008', 'Nations plays the same season\'s national teams');
    app.pickSetup('layer', 'clubs');
    assert.deepEqual([app.state.setup.dataSet, app.state.setup.clubScope], ['nba-2k08', 'domestic:nba2008'], 'Clubs straight back take 2007/08 again');
    app.pickSetup('dataSet', 'nba-2k15');
    assert.deepEqual([app.state.setup.layer, app.state.setup.clubScope], ['clubs', 'domestic:nba'], 'today\'s franchises play on today\'s map');
    app.pickSetup('sport', 'football');
    assert.equal(app.state.setup.dataSet, null, 'a season stays with its sport');
    assert.ok(modelOf(app).season.options.every(option => option.id == null || setSportOf(option.id) === 'football'));
    app.pickSetup('dataSet', 'ea-fifa-18');
    app.pickSetup('sport', 'basketball');
    assert.equal(app.state.setup.dataSet, null);
  });
});

test('a season launches its own fives on its era\'s map and resumes as it was played', async () => {
  await withApp(async ({ app, time, items, calls }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-2k08');
    const doc = seasonFile('nba-2k08');
    const model = modelOf(app);
    assert.equal(model.canLaunch, true);
    assert.equal(model.campaignSummary, 'Basketball · Clubs · NBA · USA and Canada · 2007/08');
    const [first, second, third] = strongest(doc);
    assert.match(model.countryNote, new RegExp(`^${first}, ${second} and ${third} lead the 30 NBA clubs`));
    const sonics = model.teams.find(team => team.id === 'b-seattle-supersonics');
    assert.equal(sonics.name, 'Seattle SuperSonics');

    app.startCampaign();
    const st = app.state;
    assert.equal(st.phase, 'playing');
    assert.deepEqual([st.settings.dataSet, st.settings.dataVersion, st.settings.dataYear, st.settings.dataSeason, st.settings.clubScope],
      ['nba-2k08', doc.version, 2008, '2007/08', 'domestic:nba2008']);
    assert.equal(st.settings.domesticVersion, CLUB_MAPS.find(entry => entry.id === 'nba2008').version);
    assert.equal(st.campaignName, 'Basketball 2007/08 · NBA · USA and Canada');
    assert.deepEqual(Object.keys(st.teams).sort(), nbaClubs(doc).map(club => club.id).sort());
    for (const club of nbaClubs(doc)) {
      const team = st.teams[club.id];
      assert.deepEqual([team.name, team.code, team.str], [club.name, club.code, club.str]);
      assert.deepEqual(team.squad.map(p => [p.name, p.rating]), club.squad.map(([name, , rating]) => [name, rating]), `${club.name}'s 2K8 five`);
      assert.equal(st.own[team.home], team.id);
    }
    assert.equal(app.territoryName(st.teams['b-seattle-supersonics'].home), 'Seattle');
    assert.ok(calls.includes('/basketball/nba-2k08.json') && calls.includes('/domestic/nba2008.json'));

    // The save holds every player as played, so it needs no season file to resume.
    const text = items.get(SAVE_KEY);
    assert.equal(JSON.parse(text).playerPack, undefined);
    const saved = parseCampaign(text);
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams));
    B.clearFootballSetCache();
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));

    // A season belongs on its own map, and an era's map belongs to its seasons.
    const edited = edit => { const data = JSON.parse(text); edit(data.settings); if (data.initialSettings) edit(data.initialSettings); return JSON.stringify(data); };
    const today = CLUB_MAPS.find(entry => entry.id === 'nba').version;
    assert.throws(() => parseCampaign(edited(s => { s.clubScope = 'domestic:nba'; s.domesticVersion = today; })), /Campaign data set is invalid/);
    assert.throws(() => parseCampaign(edited(s => { s.dataSet = null; s.dataVersion = null; s.dataYear = null; s.dataSeason = null; })), /Campaign data set is invalid/);
    assert.throws(() => parseCampaign(edited(s => { s.layer = 'nations'; })), /Campaign data set is invalid/);
    assert.throws(() => parseCampaign(edited(s => { s.sport = 'football'; })), /Campaign data set is invalid/);
  });
});

test('a season with today\'s franchises plays on today\'s map with that season\'s fives', async () => {
  await withApp(async ({ app, time }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-2k15');
    const doc = seasonFile('nba-2k15');
    assert.match(modelOf(app).countryNote, new RegExp(`^${strongest(doc).join(', ').replace(/, ([^,]*)$/, ' and $1')} lead the 30 NBA clubs`));
    app.startCampaign();
    const st = app.state;
    assert.equal(st.settings.clubScope, 'domestic:nba');
    const warriors = doc.clubs.find(club => club.id === 'b-golden-state-warriors');
    assert.deepEqual(st.teams['b-golden-state-warriors'].squad.map(p => p.name), warriors.squad.map(([name]) => name), 'the 2K15 five, not today\'s');
    assert.notDeepEqual(warriors.squad.map(([name]) => name), CLUBS.find(club => club.id === 'b-golden-state-warriors').squad.map(([name]) => name));
  });
});

test('1983/84 launches its 23 franchises on their own map, the Kings in Kansas City and the Bullets in Landover', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-eras-1984');
    const doc = seasonFile('nba-eras-1984');
    const model = modelOf(app);
    assert.deepEqual(model.scopes.map(scope => [scope.id, scope.count]), [['domestic:nba1984', 23]]);
    assert.match(model.countryNote, new RegExp(`^${strongest(doc).join(', ').replace(/, ([^,]*)$/, ' and $1')} lead the 23 NBA clubs`));
    app.startCampaign();
    const st = app.state;
    assert.deepEqual([st.settings.dataSet, st.settings.dataSeason, st.settings.clubScope], ['nba-eras-1984', '1983/84', 'domestic:nba1984']);
    assert.deepEqual(Object.keys(st.teams).sort(), nbaClubs(doc).map(club => club.id).sort());
    assert.equal(app.territoryName(st.teams['b-kansas-city-kings'].home), 'Kansas City');
    assert.equal(app.territoryName(st.teams['b-washington-bullets'].home), 'Landover');
    assert.deepEqual(st.teams['b-boston-celtics'].squad.map(p => [p.name, p.rating]), doc.clubs.find(club => club.id === 'b-boston-celtics').squad.map(([name, , rating]) => [name, rating]));
    // Its save holds every player as played.
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams));
  });
});

test('a 1983/84 campaign saved before 1981/82 and 1982/83 joined its map resumes on the map\'s new build', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-eras-1984');
    app.startCampaign();
    const st = app.state;
    // The build of nba1984 that served 1983/84 alone.
    const before = 'nba1984-c324172f', current = CLUB_MAPS.find(entry => entry.id === 'nba1984').version;
    assert.notEqual(current, before);
    const data = JSON.parse(items.get(SAVE_KEY));
    for (const settings of [data.settings, data.initialSettings].filter(Boolean)) settings.domesticVersion = before;
    app.continueSaved(parseCampaign(JSON.stringify(data)));
    assert.equal(app.state.phase, 'playing');
    assert.equal(app.state.settings.domesticVersion, current);
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams), 'every club as it was played');
    assert.deepEqual(app.state.own, st.own, 'every section with its holder');
  });
});

test('1960/61 launches its eight franchises on their own map, the Warriors in Philadelphia and the Nationals in Syracuse', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-stats-1961');
    const doc = seasonFile('nba-stats-1961');
    const model = modelOf(app);
    assert.deepEqual(model.scopes.map(scope => [scope.id, scope.count]), [['domestic:nba1961', 8]]);
    assert.match(model.countryNote, new RegExp(`^${strongest(doc).join(', ').replace(/, ([^,]*)$/, ' and $1')} lead the 8 NBA clubs`));
    assert.equal(model.campaignSummary, 'Basketball · Clubs · NBA · USA and Canada · 1960/61');
    app.startCampaign();
    const st = app.state;
    assert.deepEqual([st.settings.dataSet, st.settings.dataSeason, st.settings.clubScope], ['nba-stats-1961', '1960/61', 'domestic:nba1961']);
    assert.deepEqual(Object.keys(st.teams).sort(), nbaClubs(doc).map(club => club.id).sort());
    for (const [id, city] of [['b-los-angeles-lakers', 'Los Angeles'], ['b-philadelphia-warriors', 'Philadelphia'], ['b-cincinnati-royals', 'Cincinnati'],
      ['b-st-louis-hawks', 'St. Louis'], ['b-syracuse-nationals', 'Syracuse'], ['b-new-york-knicks', 'New York'], ['b-detroit-pistons', 'Detroit']]) {
      assert.equal(app.territoryName(st.teams[id].home), city);
    }
    for (const club of nbaClubs(doc)) {
      assert.deepEqual(st.teams[club.id].squad.map(p => [p.name, p.rating]), club.squad.map(([name, , rating]) => [name, rating]), `${club.name}'s 1960/61 five`);
    }
    // Its save holds every player as played, and resumes as it was.
    const saved = parseCampaign(items.get(SAVE_KEY));
    assert.equal(JSON.stringify(saved.teams), JSON.stringify(st.teams));
    B.clearFootballSetCache();
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
  });
});

test('1946/47 launches the BAA\'s eleven, the Huskies in Toronto; 1971/72\'s ABA its own eleven at the ABA\'s pace, and resumes', async () => {
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-stats-1947');
    const baa = seasonFile('nba-stats-1947');
    assert.deepEqual(modelOf(app).scopes.map(scope => [scope.id, scope.count]), [['domestic:nba1947', 11]]);
    app.startCampaign();
    assert.deepEqual([app.state.settings.dataSet, app.state.settings.dataSeason, app.state.settings.clubScope], ['nba-stats-1947', '1946/47', 'domestic:nba1947']);
    assert.deepEqual(Object.keys(app.state.teams).sort(), nbaClubs(baa).map(club => club.id).sort());
    for (const [id, city] of [['b-toronto-huskies', 'Toronto'], ['b-providence-steamrollers', 'Providence'], ['b-washington-capitols', 'Washington']]) {
      assert.equal(app.territoryName(app.state.teams[id].home), city);
    }
    assert.equal(matchSport(app.state.settings), nbaBasketballIn('1946/47'));
  });
  await withApp(async ({ app, time, items }) => {
    app.pickSetup('sport', 'basketball');
    await chooseSeason(app, time, 'nba-aba-1972');
    const doc = seasonFile('nba-aba-1972');
    const model = modelOf(app);
    assert.deepEqual(model.scopes.map(scope => [scope.id, scope.count]), [['domestic:aba1972', 11]]);
    assert.match(model.countryNote, new RegExp(`^${strongest(doc).join(', ').replace(/, ([^,]*)$/, ' and $1')} lead the 11 ABA clubs`));
    assert.match(model.campaignSummary, /^Basketball · Clubs · ABA · .* · 1971\/72$/);
    app.startCampaign();
    const st = app.state;
    assert.deepEqual([st.settings.dataSet, st.settings.dataSeason, st.settings.clubScope], ['nba-aba-1972', '1971/72', 'domestic:aba1972']);
    assert.deepEqual(Object.keys(st.teams).sort(), doc.clubs.map(club => club.id).sort());
    assert.ok(Object.values(st.teams).every(team => team.conf === 'ABA'), 'every club in the ABA');
    for (const club of doc.clubs) {
      assert.deepEqual(st.teams[club.id].squad.map(p => [p.name, p.rating]), club.squad.map(([name, , rating]) => [name, rating]), `${club.name}'s 1971/72 five`);
    }
    // The ABA's pace and scoring rate, not the NBA's of that season.
    assert.equal(matchSport(st.settings), abaBasketballIn('1971/72'));
    assert.equal(matchSport(st.settings).prepareMatch(st.teams['b-kentucky-colonels'], st.teams['b-utah-stars']).pace, 111.9);
    const saved = parseCampaign(items.get(SAVE_KEY));
    B.clearFootballSetCache();
    app.continueSaved(saved);
    assert.equal(app.state.phase, 'playing');
    assert.equal(JSON.stringify(app.state.teams), JSON.stringify(st.teams));
  });
});

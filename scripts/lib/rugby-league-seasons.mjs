// Rugby league's earlier seasons (docs/design/rugby-league.md, "Earlier seasons"): the 2008 NRL season from Rugby League
// 2: World Cup Edition's database. The database's reader, the Rugby League Project pages it is checked against, the rule
// that names a database player as a real one, and the overall, which is ours: the game rates twelve attributes from 1 to
// 10 and gives no overall. Then the seasons no game rated, 2009–2024, computed from NRL.com's match centre ("the
// computed seasons", below). No I/O here: scripts/sync-rugby-league-seasons.mjs reads the pinned inputs and writes the
// snapshots, scripts/build-rugby-league-seasons.mjs builds the seasons from them.
import { NATIONS, RUGBY_NEAR_PENALTY, buildClub, hashStr, makeRng, selectLineup, teamEff } from '../../src/data/teams.js';
import { BASELINE, marginPerStrength, rugbyLeague, rugbyLeagueStrength, SLICE_MODEL } from '../../src/sports/rugbyLeague.js';
import { rosterOf } from './nrl.mjs';

// ---------- the database (RLDatabase.xml) ----------

/**
 * The database's XML as a tree of `{ tag, text, children }`. The file has no attributes, entities or empty elements, so
 * elements and their text are all there is; comments and the declaration are skipped.
 */
export function parseXmlTree(text) {
  const root = { tag: '#root', text: '', children: [] };
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/([A-Za-z_]\w*)>|<([A-Za-z_]\w*)>|([^<]+)|(<)/g;
  let m;
  while ((m = token.exec(text))) {
    if (m[4]) throw new Error(`Unreadable markup at offset ${m.index}`);
    if (m[1]) {
      const node = stack.pop();
      if (node.tag !== m[1]) throw new Error(`</${m[1]}> closes <${node.tag}>`);
    } else if (m[2]) {
      const node = { tag: m[2], text: '', children: [] };
      stack.at(-1).children.push(node);
      stack.push(node);
    } else if (m[3] && stack.length > 1) stack.at(-1).text += m[3];
  }
  if (stack.length !== 1) throw new Error(`<${stack.at(-1).tag}> is never closed`);
  return root;
}

const child = (node, tag) => node.children.find(c => c.tag === tag);
const children = (node, tag) => node.children.filter(c => c.tag === tag);
const textOf = (node, tag) => {
  const found = child(node, tag);
  if (!found) throw new Error(`No <${tag}> in <${node.tag}>`);
  return found.text.trim();
};
const integer = (node, tag) => {
  const value = textOf(node, tag);
  if (!/^-?\d+$/.test(value)) throw new Error(`<${tag}> ${JSON.stringify(value)} is not a whole number`);
  return Number(value);
};

/**
 * The game's primary positions, by `primary_position` (0–12): its own order, read off the 2008 clubs (the fullbacks are
 * 0: Slater, Minichiello, Hornby; the halfbacks 1: Cronk, Kimmorley, Orford; the wingers 2 and 3; the centres 4 and 5;
 * the five-eighths 6: Lockyer, Marshall, Thurston; the props 7 and 9; the hookers 8: Cameron Smith, Buderus; the
 * second-rowers 10 and 11; the locks 12: Dallas Johnson, Tongue).
 */
export const PRIMARY_POSITION = Object.freeze(['FB', 'HB', 'WG', 'WG', 'CE', 'CE', 'FE', 'PR', 'HK', 'PR', 'SR', 'SR', 'LK']);

/** The twelve rated attributes, by the database's element names, and the keys this file uses for them. */
export const ATTRIBUTES = Object.freeze({
  fitness: 'FIT', speed: 'SPD', acceleration: 'ACC', aggressiveness: 'AGG', agility: 'AGI', break_tackle_ability: 'BRK',
  tackle_ability: 'TKL', pass_accuracy: 'PAS', offload_ability: 'OFF', general_kick_accuracy: 'KCK', goal_kick_accuracy: 'GKA',
  catch_ability: 'CAT',
});
/** The attributes in the order snapshots list them. */
export const ATTRIBUTE_ORDER = Object.freeze(Object.values(ATTRIBUTES));

/**
 * A team's own ratings, 1–10, by this file's keys and the database's element names: the five parts the database rates a
 * side by. It gives no overall; its three all-star sides (the NRL and Super League dream teams, and Sidhe's own) have 10
 * in all five, so all five measure a side.
 */
export const TEAM_RATING_PARTS = Object.freeze({ willingness: 'willingness_to_attack', attack: 'attack', defence: 'defense', flair: 'flair',
  support: 'support' });

/**
 * A database name as the game spells it: `\x20` joins the words of a first name ("Jean\x20Philippe Baile", "Jeremy\x20J
 * Smith"), so the first word is the first name and the rest the surname ("Hazem El Masri").
 */
export function nameParts(raw) {
  const [first, ...rest] = String(raw).trim().split(/\s+/);
  if (!first || !rest.length) throw new Error(`${JSON.stringify(raw)} is not a first name and a surname`);
  const given = first.replace(/\\x20/g, ' ');
  return { name: `${given} ${rest.join(' ')}`, first: given, last: rest.join(' ') };
}

/**
 * The players and teams of RLDatabase.xml: players `{ index, dbIndex, name, first, last, born, primary, pos, attributes, star }`
 * (`index` the entry's place in the file, which the teams' lists name: six entries an editor copied keep the copied
 * entry's `db_index`, `dbIndex`, Rhys Lovegrove's and Chaz I'Anson's among them, and only their place tells them apart;
 * `attributes` by ATTRIBUTES' keys, each 1–10, or 0 where the file omits it (its own comment: an omitted value is zero); `star` the database's 0–100 "star" value, whose meaning the game does not
 * document), teams `{ index, name, mnemonic, type, comp, available, players, goalKickers }` (`type` 0 club, 1 representative,
 * 2 national; `players` the database indexes it lists, in order).
 */
export function readRl2Database(xmlText) {
  const tree = parseXmlTree(String(xmlText).trimStart().replace(/\r\n/g, '\n'));
  const entry = child(child(child(child(tree, 'MabStream'), 'database'), 'dynamic_database'), 'entry');
  const players = children(child(entry, 'players'), 'entry').map((node, index) => {
    const primary = integer(node, 'primary_position');
    if (!PRIMARY_POSITION[primary]) throw new Error(`Unknown primary position ${primary} (${textOf(node, 'name')})`);
    const attributes = {};
    for (const [tag, key] of Object.entries(ATTRIBUTES)) {
      const value = integer(node, tag);
      if (value < 0 || value > 10) throw new Error(`${textOf(node, 'name')}: ${tag} ${value} is not 0–10`);
      attributes[key] = value;
    }
    // The file writes aggressiveness twice, once misspelt: both always agree.
    if (integer(node, 'agressiveness') !== attributes.AGG) throw new Error(`${textOf(node, 'name')}: the two aggressiveness values differ`);
    const [year, month, day] = ['year', 'month', 'day'].map(tag => integer(node, tag));
    return { index, dbIndex: integer(node, 'db_index'), ...nameParts(textOf(node, 'name')),
      born: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, primary, pos: PRIMARY_POSITION[primary],
      attributes, star: integer(node, 'star') };
  });
  const declared = integer(entry, 'num_players');
  if (players.length !== declared) throw new Error(`The database lists ${players.length} players, not its ${declared}`);
  const teams = children(child(entry, 'teams'), 'entry').map(node => {
    const listed = children(child(node, 'players'), 'entry').map(e => integer(e, 'index'));
    if (listed.length !== integer(node, 'num_players')) throw new Error(`${textOf(node, 'name')} lists ${listed.length} players, not its num_players`);
    if (listed.some(i => !players[i])) throw new Error(`${textOf(node, 'name')} lists a player the database does not have`);
    const ratings = Object.fromEntries(Object.entries(TEAM_RATING_PARTS).map(([key, tag]) => {
      const value = integer(node, tag);
      if (value < 1 || value > 10) throw new Error(`${textOf(node, 'name')}: ${tag} ${value} is not 1–10`);
      return [key, value];
    }));
    return { index: integer(node, 'db_index'), name: textOf(node, 'name'), mnemonic: textOf(node, 'short_mnemonic'), type: integer(node, 'team_type'),
      comp: integer(node, 'primary_comp'), available: integer(node, 'available'), players: listed, ratings,
      goalKickers: children(child(node, 'goal_kicker'), 'entry').map(e => Number(e.text.trim())) };
  });
  if (teams.length !== integer(entry, 'num_teams')) throw new Error('The team count disagrees with num_teams');
  return { players, teams };
}

// ---------- the Rugby League Project's pages ----------

// RLP's pages carry a build time, a render time and each player's current age, which change from one request to the
// next: a pin covers only the part read (`…Part`), which does not.
const decode = text => text.replace(/&#0*39;|&#x27;|&rsquo;|&#8217;/gi, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const between = (html, start, end, what) => {
  const from = html.indexOf(start);
  const to = from < 0 ? -1 : html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`RLP's page has no ${what}`);
  return html.slice(from, to + end.length);
};

/** A club season page's player list (`/seasons/<season>/<club>/players.html`): its "grid lines" table. */
export const gridPart = html => between(html, '<table class="grid lines">', '</table>', 'player grid');
/** The World Cup's squads page: its squad tables, one a nation. */
export function squadsPart(html) {
  const tables = html.match(/<table class="list(?: left)?"><tr><td colspan="\d+"><h3>[\s\S]*?<\/table>/g);
  if (!tables) throw new Error("RLP's page has no squad tables");
  return tables.join('\n');
}
/** A competition's players page (the 2008 Test matches): its "All Players" table. */
export const testsPart = html => between(html, '<table class="list x">', '</table>', 'players table');
/** A season's results page: its results table. */
export const resultsPart = html => between(html, '<table class="list is"', '</table>', 'results table');
/** A player page: his name, date of birth and career positions (which the computed seasons read). */
export function playerPart(html) {
  const name = between(html, '<h1>', '</h1>', 'name');
  const born = html.match(/<dt>Born<\/dt><dd>[^<]*<\/dd>/)?.[0] ?? '';
  const positions = html.match(/<dt>Position\(s\)<\/dt><dd>[^<]*<\/dd>/)?.[0] ?? '';
  return `${name}\n${born}\n${positions}`;
}

/**
 * RLP's "First SURNAME" as `{ first, last }`: the surname starts at the first word in capitals (after a Mc or Mac:
 * "Adam MacDOUGALL", "Hazem EL MASRI", "Sonny Bill WILLIAMS").
 */
export function rlpName(text) {
  const words = decode(text).trim().split(/\s+/);
  const at = words.findIndex((word, i) => i > 0 && /[A-Z]/.test(word) && word.replace(/^(Mc|Mac)/, '') === word.replace(/^(Mc|Mac)/, '').toUpperCase());
  if (at < 1) throw new Error(`No surname in RLP's ${JSON.stringify(text)}`);
  return { first: words.slice(0, at).join(' '), last: words.slice(at).join(' ') };
}
/** RLP's "SURNAME, First" as `{ first, last }`. */
export function rlpListName(text) {
  const [last, first] = decode(text).split(',').map(part => part.trim());
  if (!last || !first) throw new Error(`No surname, first name in RLP's ${JSON.stringify(text)}`);
  return { first, last };
}

/** The players a club season page lists: `[{ id, first, last }]`, RLP's player ids. */
export function rlpGrid(html) {
  return [...gridPart(html).matchAll(/<a href="\/players\/(\d+)">([^<]*)<\/a>/g)].map(m => ({ id: Number(m[1]), ...rlpName(m[2]) }));
}

/** The World Cup's squads, by RLP's name of each nation: `{ Australia: [{ id, first, last }], … }`. */
export function rlpSquads(html) {
  const squads = {};
  for (const part of squadsPart(html).split('<h3>').slice(1)) {
    const nation = decode(part.slice(0, part.indexOf('</h3>'))).trim();
    squads[nation] = [...part.matchAll(/<a href="\/players\/(\d+)">([^<]*)<\/a>/g)].map(m => ({ id: Number(m[1]), ...rlpListName(m[2]) }));
  }
  return squads;
}

/** Every player of a competition's players page: `[{ id, first, last, teams }]`, `teams` RLP's codes ('AUS', 'PNG' …). */
export function rlpTestPlayers(html) {
  return [...testsPart(html).matchAll(/<tr><td><a href="\/players\/(\d+)">([^<]*)<\/a><td>[^<]*<td>([^<]*)/g)].map(m => ({
    id: Number(m[1]), ...rlpListName(m[2]), teams: m[3].split(',').map(code => code.trim().replace(/-\d+$/, '')).filter(Boolean) }));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A player page's name and date of birth (YYYY-MM-DD, or null where RLP has none). */
export function rlpPlayer(html) {
  const part = playerPart(html);
  const name = decode(part.slice(4, part.indexOf('</h1>'))).trim();
  const born = part.match(/<dd>\w+, (\d+)\w\w (\w+), (\d{4})<\/dd>/);
  if (born && !MONTHS.includes(born[2])) throw new Error(`RLP's player ${name}: unreadable date of birth`);
  return { name, born: born ? `${born[3]}-${String(MONTHS.indexOf(born[2]) + 1).padStart(2, '0')}-${born[1].padStart(2, '0')}` : null };
}

/**
 * A season's games from its results page: `[{ competition, round, home, away, homeScore, awayScore, venue }]`, the clubs
 * by RLP's slug for the season ('melbourne', 'bulldogs' …), the regular season's rounds as 'Round 1' … and the finals by
 * name, `venue` RLP's `[id, name]` of the ground (null where it names none). A page that heads its rounds' games by month
 * as well ("March 1997", Super League's) reads the same: a month is no round.
 */
export function rlpResults(html) {
  const games = [];
  let round = null, competition = null;
  for (const row of resultsPart(html).split('<tr>').slice(1)) {
    const heading = row.match(/<h3[^>]*><a href="[^"]*">([^<]*)<\/a><\/h3>/);
    if (heading) { competition = decode(heading[1]).trim(); continue; }
    const roundHead = row.match(/^<th colspan="\d+">(?:<a [^>]*>)?([^<]+)/);
    if (roundHead) {
      const name = decode(roundHead[1]).trim();
      if (!new RegExp(`^(${MONTHS.join('|')}) \\d{4}$`).test(name)) round = name;
      continue;
    }
    const teams = [...row.matchAll(/<td(?: class="(?:team|pad)")?><a href="\/seasons\/[^/]+\/([^/]+)\/summary\.html">[^<]*<\/a><\/td><td class="(?:pad )?n">(\d+)<\/td>/g)];
    if (teams.length !== 2) continue;
    const venue = row.match(/<a href="\/venues\/(\d+)">([^<]*)<\/a>/);
    games.push({ competition, round, home: teams[0][1], away: teams[1][1], homeScore: Number(teams[0][2]), awayScore: Number(teams[1][2]),
      venue: venue ? [Number(venue[1]), decode(venue[2]).trim()] : null });
  }
  return games;
}

// ---------- the Rugby League Project's season lists (the seasons before 1998) ----------

/** A season's or a competition's players page: its "All Players" table, the part read and pinned. */
export const listPart = html => between(html, '<table class="list x">', '</table>', 'players table');

/**
 * A representative competition's players page: its "All Players" table, or, for a competition of one match (NSW City v
 * Country, the 1980 and 1981 State of Origin, Super League's Anzac Test), which RLP shows as that match, the match's
 * team lists.
 */
export const representativePart = html => (html.includes('<table class="list x">') ? listPart(html)
  : between(html, '<tbody id="match_teams">', '</tbody>', 'team lists'));

/**
 * Each player's games in a representative series that RLP shows by squads (the interstate series, State of Origin from
 * 1982): a squad table's "App" column, summed over the squads he is in.
 */
export function rlpSquadGames(html) {
  const games = new Map();
  for (const table of squadsPart(html).split('<h3>').slice(1)) {
    const head = table.match(/<tr><th colspan="2">Player<\/th>((?:<th[^>]*>[^<]*<\/th>)+)<\/tr>/);
    if (!head) throw new Error("RLP's squad has no Player and App columns");
    const app = [...head[1].matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]).indexOf('App');
    if (app < 0) throw new Error("RLP's squad has no App column");
    for (const row of table.matchAll(/<tr><td[^>]*colspan="2"><a href="\/players\/(\d+)">[^<]*<\/a><\/td>((?:<td[^>]*>[^<]*<\/td>)+)<\/tr>/g)) {
      const cells = [...row[2].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(m => m[1].trim());
      const n = cells[app] === '-' ? 0 : Number(cells[app]);
      if (!Number.isInteger(n)) throw new Error(`RLP's squad: unreadable App for player ${row[1]}`);
      if (n) games.set(Number(row[1]), (games.get(Number(row[1])) ?? 0) + n);
    }
  }
  if (!games.size) throw new Error("RLP's squads list nobody");
  return games;
}

/** Each player's games in a representative competition (representativePart): his games in its table, or 1 in its one match. */
export function rlpRepresentative(html) {
  if (html.includes('<table class="list x">')) return new Map(rlpSeasonList(html).map(player => [player.id, player.games]));
  const ids = [...representativePart(html).matchAll(/<a href="\/players\/(\d+)">/g)].map(m => Number(m[1]));
  if (!ids.length) throw new Error("RLP's match lists nobody");
  return new Map([...new Set(ids)].map(id => [id, 1]));
}

/** The positions a season's players list counts starts at ("FB-12, W-3, B-2", B the bench), as the game's. */
export const RLP_LIST_POSITION = Object.freeze({ FB: 'FB', W: 'WG', C: 'CE', FE: 'FE', HB: 'HB', FR: 'PR', HK: 'HK', '2R': 'SR', L: 'LK' });

/**
 * A surname as RLP's lists print it, in capitals but for a Mc or Mac ("BEETSON", "McARTHUR", "O'CONNOR", "ADDO-CARR"), as
 * it is written: Beetson, McArthur, O'Connor, Addo-Carr. A word in lower case already ("de", "van") stays as it is.
 */
export function rlpSurname(text) {
  return decode(text).trim().split(/\s+/).map(word => {
    if (word === word.toLowerCase()) return word;
    const prefix = word.match(/^(Mc|Mac)(?=\p{Lu})/u)?.[0] ?? '';
    return prefix + word.slice(prefix.length).toLowerCase().replace(/(^|['’-])(\p{L})/gu, (_, mark, letter) => mark + letter.toUpperCase());
  }).join(' ');
}

/**
 * A season's or a competition's players page, every row of its "All Players" table read by the table's own column heads
 * (they vary: "Perc" from 1986): `[{ id, name, teams, positions, starts, interchange, games, won, lost, drawn, tries }]`,
 * `teams` RLP's club or side codes with his games for each (`[['CBY', 13]]`, in RLP's order), `positions` his starts at
 * each position (RLP's codes; `B` the bench, which is no start).
 */
export function rlpSeasonList(html) {
  const part = listPart(html);
  const cellsOf = row => row.split(/<t[dh]\b/).slice(1).map(cell => decode(cell.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ')
    .replace(/&uarr;/g, ' ')).replace(/\s+/g, ' ').trim());
  const head = cellsOf(part.slice(part.indexOf('<thead>'), part.indexOf('</thead>')).split('<tr>').at(-1));
  const at = name => {
    const index = head.indexOf(name);
    if (index < 0) throw new Error(`RLP's players table has no ${name} column (it has ${head.join(', ')})`);
    return index;
  };
  const column = Object.fromEntries(['Player', 'Team(s)', 'Position(s)', 'APP', 'INT', 'TOT', 'W', 'L', 'D', 'T'].map(name => [name, at(name)]));
  const count = text => (text === '-' || text === '' ? 0 : /^\d+$/.test(text) ? Number(text) : NaN);
  const pairs = text => (text ? text.split(',').map(item => {
    const m = item.trim().match(/^(.+)-(\d+)$/);
    if (!m) throw new Error(`RLP's ${JSON.stringify(text)} is no list of codes and counts`);
    return [m[1], Number(m[2])];
  }) : []);
  const players = [];
  for (const row of part.slice(part.indexOf('</thead>')).split('<tr>').slice(1)) {
    const link = row.match(/^<td><a href="\/players\/(\d+)">([^<]*)<\/a>/);
    if (!link) continue;
    const cells = cellsOf(row);
    const { first, last } = rlpListName(link[2]);
    // A first name RLP does not know ("CONLON, ?": players of the 1910s) leaves the surname alone.
    const player = { id: Number(link[1]), name: first === '?' ? rlpSurname(last) : `${first} ${rlpSurname(last)}`, teams: pairs(cells[column['Team(s)']]),
      positions: Object.fromEntries(pairs(cells[column['Position(s)']])), starts: count(cells[column.APP]), interchange: count(cells[column.INT]),
      games: count(cells[column.TOT]), won: count(cells[column.W]), lost: count(cells[column.L]), drawn: count(cells[column.D]), tries: count(cells[column.T]) };
    for (const key of ['starts', 'interchange', 'games', 'won', 'lost', 'drawn', 'tries']) {
      if (!Number.isInteger(player[key])) throw new Error(`RLP's ${player.name} (${player.id}): unreadable ${key}`);
    }
    if (player.starts + player.interchange !== player.games || player.won + player.lost + player.drawn !== player.games) {
      throw new Error(`RLP's ${player.name} (${player.id}): ${player.starts} starts and ${player.interchange} off the bench are not his ${player.games} games`);
    }
    for (const code of Object.keys(player.positions)) if (code !== 'B' && !Object.hasOwn(RLP_LIST_POSITION, code)) throw new Error(`RLP's position ${code} is no position of the game's`);
    players.push(player);
  }
  if (!players.length) throw new Error("RLP's players table lists nobody");
  return players;
}

/**
 * Which club of a season each of RLP's club codes is: its slug in the season's results, by name (a code keeps one club
 * throughout but for NEW, Newtown until 1983 and Newcastle from 1988; the Newcastle of 1908 and 1909 is NWC).
 */
export const RLP_CLUB_CODES = Object.freeze({
  ADL: /^adelaide-rams$/, ANN: /^annandale$/, BAL: /^(balmain-tigers|sydney-tigers)$/, BRI: /^brisbane-broncos$/, CAN: /^canberra-raiders$/,
  CBY: /^(canterbury|canterbury-bankstown|sydney-bulldogs|canterbury-bulldogs)$/, CMB: /^cumberland--aus-$/, CRO: /^cronulla$/,
  GLD: /^gold-coast(-tweed-heads|-chargers)?$/, GLE: /^glebe$/, HUN: /^hunter-mariners$/, ILL: /^illawarra-steelers$/, MAN: /^manly-warringah-sea-eagles$/,
  NEW: /^(newtown|newtown-jets|newcastle-knights)$/, NOR: /^north-sydney(-bears)?$/, NQL: /^north-queensland-cowboys$/, NWC: /^newcastle$/,
  PAR: /^parramatta-eels$/, PEN: /^penrith-panthers$/, PER: /^(western-reds|perth-reds)$/, SOU: /^south-sydney-rabbitohs$/,
  SQL: /^south-queensland-crushers$/, STG: /^st-george-dragons$/, SYD: /^(eastern-suburbs|easts|sydney-city)$/, UNI: /^university$/, WAR: /^auckland$/,
  WES: /^western-suburbs-magpies$/,
});

/**
 * Each club of a season's results (`games`, rlpResults) under RLP's code for it: `{ code: { slug, games, won, drawn, lost } }`.
 * Every club must answer to exactly one code and every code to at most one club.
 */
export function clubsByCode(games) {
  const slugs = [...new Set(games.flatMap(game => [game.home, game.away]))].sort();
  const byCode = {};
  for (const slug of slugs) {
    const codes = Object.keys(RLP_CLUB_CODES).filter(code => RLP_CLUB_CODES[code].test(slug));
    if (codes.length !== 1) throw new Error(`RLP's club ${slug} answers to ${codes.length ? codes.join(' and ') : 'no code'}`);
    if (byCode[codes[0]]) throw new Error(`RLP's ${codes[0]} is both ${byCode[codes[0]].slug} and ${slug}`);
    byCode[codes[0]] = { slug, games: 0, won: 0, drawn: 0, lost: 0 };
  }
  const codeOf = new Map(Object.entries(byCode).map(([code, club]) => [club.slug, code]));
  for (const game of games) {
    for (const [side, other, mine, theirs] of [[game.home, game.away, game.homeScore, game.awayScore], [game.away, game.home, game.awayScore, game.homeScore]]) {
      const club = byCode[codeOf.get(side)];
      club.games++;
      club[mine > theirs ? 'won' : mine === theirs ? 'drawn' : 'lost']++;
    }
  }
  return byCode;
}

/**
 * The checks that a season's players list and its results tell of the same clubs: every code of the list is a club of
 * the results, and a player of one club played no more games, and won, drew and lost no more, than his club did.
 */
export function checkListAgainstResults(players, byCode, season) {
  for (const player of players) {
    for (const [code] of player.teams) if (!byCode[code]) throw new Error(`${season}: RLP lists ${player.name} at ${code}, no club of its results`);
    if (player.teams.length !== 1) continue;
    const club = byCode[player.teams[0][0]];
    if (player.games > club.games || player.won > club.won || player.drawn > club.drawn || player.lost > club.lost) {
      throw new Error(`${season}: ${player.name}'s ${player.games} games (${player.won}–${player.drawn}–${player.lost}) do not fit ${club.slug}'s `
        + `${club.games} (${club.won}–${club.drawn}–${club.lost})`);
    }
  }
}

/**
 * How a season before 1998 values a player (docs/design/rugby-league.md, "Computed seasons, 1960–1997"): his selections,
 * club starts and representative games (Tests, State of Origin or the interstate series, NSW City v Country), and his tries
 * at `tryWeight` selections each at `tryRate` tries a team game (about 2025's: 4.01), scaled to his season's rate.
 */
export const SELECTION = Object.freeze({ tryWeight: 2, tryRate: 4 });

/**
 * A season-before-1998 player's value: (selections + 2 tries at today's rate) per club game, the season before at half
 * weight (PREVIOUS_WEIGHT) when he played in it. `season` and `previous`: `{ selections, tries, tryRate, clubGames }`.
 */
export function selectionValue(season, previous = null) {
  const points = part => part.selections + SELECTION.tryWeight * part.tries * SELECTION.tryRate / part.tryRate;
  return seasonValue({ points: points(season), clubGames: season.clubGames }, previous ? { points: points(previous), clubGames: previous.clubGames } : null);
}

/**
 * The position a player started at most over one season's list or more (each his `positions` there, RLP's codes, or null
 * where he is not listed), as the game's; of two as often, the one nearer fullback (the lists say no more of the order).
 * Null if he started at none.
 */
export function mostStartedListed(...seasons) {
  const ORDER_OF = ['FB', 'WG', 'CE', 'FE', 'HB', 'HK', 'PR', 'SR', 'LK'];
  const starts = {};
  for (const positions of seasons) {
    for (const [code, n] of Object.entries(positions ?? {})) if (code !== 'B') starts[RLP_LIST_POSITION[code]] = (starts[RLP_LIST_POSITION[code]] ?? 0) + n;
  }
  return Object.keys(starts).sort((a, b) => starts[b] - starts[a] || ORDER_OF.indexOf(a) - ORDER_OF.indexOf(b))[0] ?? null;
}

// ---------- naming a database player ----------

const FOLD = { ø: 'o', đ: 'd', ð: 'd', ł: 'l', ß: 'ss', æ: 'ae', œ: 'oe' };
/** A name as the sources may spell it differently: no accents, case, spaces, hyphens or apostrophes. */
export const fold = name => String(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[øđðłßæœ]/g, c => FOLD[c]).replace(/[^a-z]/g, '');

export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

/**
 * The listed player (RLP's) a database player is, among `pool` (`[{ id, first, last }]`), or null: `{ entry, how }`.
 * - 'name': the whole name the same, folded (accents, case, spaces, hyphens and apostrophes aside: Nu'uausala, Seu Seu);
 * - 'surname and initial': the surname the same and the first names starting with the same letter (Dan and Danny,
 *   Darryl and Daryl), when exactly one listed player fits;
 * - 'near spelling': the first name the same and the surname a letter off (two in a surname of eight letters or more),
 *   when exactly one listed player fits.
 * Anything but 'name' names him only if RLP gives a date of birth like the database's (bornAlike; the sync checks it on
 * his player page).
 */
export function findListed(pool, { first, last }) {
  const whole = fold(first + last), given = fold(first), surname = fold(last);
  const unique = (list, how) => (new Set(list.map(entry => entry.id)).size === 1 ? { entry: list[0], how } : null);
  const named = pool.filter(entry => fold(entry.first + entry.last) === whole);
  if (named.length) return unique(named, 'name');
  const initial = pool.filter(entry => fold(entry.last) === surname && fold(entry.first)[0] === given[0]);
  if (initial.length) return unique(initial, 'surname and initial');
  const near = pool.filter(entry => fold(entry.first) === given
    && editDistance(fold(entry.last), surname) <= (surname.length >= 8 ? 2 : 1));
  return near.length ? unique(near, 'near spelling') : null;
}

/**
 * Whether two dates of birth (YYYY-MM-DD) are one player's: the same, or the same year with the day or the month alike (a
 * slip of one field: RLP's Sam Moa was born 14 August 1986, the database's Samuela Moa 14 June). A date RLP does not give
 * proves nothing.
 */
export function bornAlike(a, b) {
  if (!a || !b) return false;
  const [ya, ma, da] = a.split('-'), [yb, mb, db] = b.split('-');
  return a === b || (ya === yb && (ma === mb || da === db));
}

// ---------- the overall ----------

/**
 * The database's defaults: values most players were left at rather than rated (fitness 7 for 336 of the 2008 clubs' 462
 * players, general kicking 4 for 303, goal-kicking 3 for 350). A default says nothing of the player, so it never counts;
 * nor does a value the file omits (0).
 */
export const DEFAULTS = Object.freeze({ FIT: 7, KCK: 4, GKA: 3 });

/**
 * Each position's score: a weighted mean of the attributes its job asks for, the weights in per cent. Goal-kicking counts
 * nowhere: the match model converts every try at the NRL's rate, whoever kicks, and goal-kicking is no position's job.
 * General kicking counts only for the halves, whose job it is. Each weight's reason is REASONS'.
 */
export const WEIGHTS = Object.freeze({
  FB: Object.freeze({ CAT: 20, SPD: 15, ACC: 10, AGI: 15, BRK: 15, TKL: 10, PAS: 5, FIT: 10 }),
  WG: Object.freeze({ SPD: 25, ACC: 10, AGI: 10, BRK: 15, CAT: 20, TKL: 15, FIT: 5 }),
  CE: Object.freeze({ BRK: 20, SPD: 10, ACC: 10, AGI: 10, TKL: 20, PAS: 10, OFF: 5, CAT: 10, FIT: 5 }),
  FE: Object.freeze({ PAS: 25, KCK: 15, AGI: 15, SPD: 10, ACC: 10, BRK: 5, TKL: 10, CAT: 5, FIT: 5 }),
  HB: Object.freeze({ PAS: 30, KCK: 30, AGI: 10, ACC: 10, TKL: 5, CAT: 5, FIT: 10 }),
  HK: Object.freeze({ PAS: 30, TKL: 25, ACC: 10, AGI: 10, CAT: 5, AGG: 5, FIT: 15 }),
  PR: Object.freeze({ BRK: 25, TKL: 25, OFF: 15, AGG: 15, ACC: 5, CAT: 5, FIT: 10 }),
  SR: Object.freeze({ TKL: 25, BRK: 20, SPD: 10, ACC: 5, AGI: 5, OFF: 10, AGG: 10, CAT: 5, FIT: 10 }),
  LK: Object.freeze({ TKL: 30, BRK: 15, PAS: 15, OFF: 10, AGG: 10, CAT: 5, FIT: 15 }),
});

/** Why each weight is what it is. */
export const REASONS = Object.freeze({
  FB: {
    CAT: 'fields the kicks: the bomb and the grubber are his first duty',
    SPD: 'kick returns and support runs cover the length of the field',
    ACC: 'returns start from a standstill under the high ball',
    AGI: 'beats the first chaser on a return and in broken play',
    BRK: 'the kick return is a carry into contact: metres after it start the set',
    TKL: 'the last line of defence, one on one',
    PAS: 'joins the line as an extra ball-player, a small part of his game',
    FIT: 'covers the whole field for eighty minutes',
  },
  WG: {
    SPD: 'finishing on the edge is a race to the corner',
    ACC: 'beats a defender to the line from a standing start',
    AGI: 'steps the last defender in a narrow channel',
    BRK: 'carries the ball out of his own end on the early tackles',
    CAT: 'takes the cross-field bomb and the kick returns',
    TKL: 'defends the edge one on one, with no one outside him',
    FIT: 'repeated returns and chases; less than a forward\'s workload',
  },
  CE: {
    BRK: 'runs hard lines into the defence on the edge',
    SPD: 'turns a line-break into a try',
    ACC: 'hits the gap before it closes',
    AGI: 'steps the inside defender',
    TKL: 'defends the edge channel, where most attacks are aimed',
    PAS: 'gives the winger the last pass',
    OFF: 'keeps the ball alive in the tackle for his winger',
    CAT: 'takes the pass at speed and the high ball on the edge',
    FIT: 'chases and covers; less than a forward\'s workload',
  },
  FE: {
    PAS: 'the second receiver: his passing shapes the attack',
    KCK: 'the second kicker, for the attacking kick and the long kick',
    AGI: 'his running game is the step off the line',
    SPD: 'takes the line on and supports the break',
    ACC: 'hits the line from a flat start',
    BRK: 'holds his own in contact; not his job',
    TKL: 'defends in the line, a channel attacks aim at',
    CAT: 'handles under pressure in the line',
    FIT: 'eighty minutes of decisions; not a forward\'s workload',
  },
  HB: {
    PAS: 'runs the attack: the long and the short pass',
    KCK: 'the main kicker: the last-tackle kick, the grubber, the kick to touch',
    AGI: 'runs around the ruck and takes the short side',
    ACC: 'the dart from the ruck',
    TKL: 'defends, usually where the side shields him',
    CAT: 'handles every play: a small part, as all of them catch',
    FIT: 'involved in every set, at both ends',
  },
  HK: {
    PAS: 'passes from dummy-half on nearly every play',
    TKL: 'makes more tackles than anyone in the side',
    ACC: 'the dart out of dummy-half',
    AGI: 'steps the marker from dummy-half',
    CAT: 'picks the ball up at the ruck',
    AGG: 'stands up in the middle of the defence',
    FIT: 'at every ruck for most of the game',
  },
  PR: {
    BRK: 'the hit-up: metres after contact are his job',
    TKL: 'the middle defence',
    OFF: 'the second-phase play off the hit-up',
    AGG: 'dominance in contact, at both ends',
    ACC: 'leg drive off the mark',
    CAT: 'takes the pass into contact; a small part',
    FIT: 'work rate in his stints',
  },
  SR: {
    TKL: 'edge defence and high tackle counts',
    BRK: 'runs the edge lines into contact',
    SPD: 'edge running makes breaks a prop never sees',
    ACC: 'hits the hole from a short run',
    AGI: 'a step on the edge; a small part',
    OFF: 'offloads to his centre',
    AGG: 'contact at both ends',
    CAT: 'takes the pass on the edge',
    FIT: 'plays more minutes than the props',
  },
  LK: {
    TKL: 'leads the middle defence, the side\'s busiest tackler',
    BRK: 'carries in the middle',
    PAS: 'the link to the backs: a ball-playing forward',
    OFF: 'second-phase play',
    AGG: 'contact at both ends',
    CAT: 'handles as the extra ball-player',
    FIT: 'covers the most ground of the forwards',
  },
});

/**
 * A player's score at `position`: the weighted mean of the attributes WEIGHTS gives it, leaving out any attribute at its
 * database default (DEFAULTS) or omitted (0); six decimals.
 */
export function positionScore(position, attributes) {
  const weights = WEIGHTS[position];
  if (!weights) throw new Error(`No weights for ${position}`);
  let total = 0, weight = 0;
  for (const [key, w] of Object.entries(weights)) {
    const value = attributes[key];
    if (!Number.isInteger(value) || value < 0 || value > 10) throw new Error(`${position}: ${key} ${value} is not 0–10`);
    if (value === 0 || DEFAULTS[key] === value) continue;
    total += w * value;
    weight += w;
  }
  if (!weight) throw new Error(`${position}: no rated attribute`);
  return Math.round(total / weight * 1e6) / 1e6;
}

/**
 * The built-in season's overalls a position's 2008 players are read against, lowest first: as many of each 2025 club's
 * best at the position (its players' first position, Rugby League 26's overall) as the 2008 clubs carry per club
 * (`quota`, which may be fractional: every club's first whole number of players, then the best of the next rank across
 * the league), so that a 2008 backup meets 2025's backups rather than its development players. `players`:
 * `[{ club, pos, rating, name }]`.
 */
export function referenceOf(players, position, quota) {
  const byClub = new Map();
  for (const player of players.filter(p => p.pos === position)) {
    if (!byClub.has(player.club)) byClub.set(player.club, []);
    byClub.get(player.club).push(player);
  }
  const ranked = [];
  for (const list of byClub.values()) {
    list.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
    list.forEach((player, depth) => ranked.push({ ...player, depth }));
  }
  ranked.sort((a, b) => a.depth - b.depth || b.rating - a.rating || a.club.localeCompare(b.club) || a.name.localeCompare(b.name));
  return ranked.slice(0, Math.round(quota * byClub.size)).map(player => player.rating).sort((a, b) => a - b);
}

/**
 * A score's overall: its mid-rank percentile among `scores` (a position's 2008 club players; ties share one, and a score
 * no club player has falls between its neighbours), read off `reference` (ascending) by linear interpolation, rounded and
 * held to 1–99. A higher score never gets a lower overall.
 */
export function overallOf(score, scores, reference) {
  return Math.min(99, Math.max(1, Math.round(readOff(score, scores, reference))));
}

/**
 * `value`'s mid-rank percentile among `values` (ties share one; a value none has falls between its neighbours), read off
 * `reference` (ascending) by linear interpolation, unrounded: the percentile rule of the overall and of the club shift.
 */
export function readOff(value, values, reference) {
  if (!values.length || !reference.length) throw new Error('No values or no reference');
  const below = values.filter(v => v < value).length, equal = values.filter(v => v === value).length;
  const p = (below + equal / 2) / values.length;
  const m = reference.length;
  const h = Math.min(Math.max(p * m - 0.5, 0), m - 1);
  const lo = Math.floor(h), hi = Math.ceil(h);
  return reference[lo] + (reference[hi] - reference[lo]) * (h - lo);
}

// ---------- the club shift ----------

/** A team's rating: the equal-weight mean of its five parts (TEAM_RATING_PARTS), fixed before any result was read. */
export const teamRatingOf = ratings => Object.keys(TEAM_RATING_PARTS).reduce((sum, key) => sum + ratings[key], 0) / Object.keys(TEAM_RATING_PARTS).length;

/** A club's players `pool` with every rating moved by `shift`, held to 1–99: their order is kept. */
export const shifted = (pool, shift) => pool.map(player => ({ ...player, rating: Math.min(99, Math.max(1, player.rating + shift)) }));

/**
 * The whole number of points every player of a club moves by: the one that brings its lineup's strength (clubSquadOf, its
 * players `pool` shifted and held to 1–99) closest to `target`; of two as close, the smaller move, then the lower.
 * → `{ shift, before, after }`, the lineup's strength unshifted and shifted.
 */
export function clubShiftOf(pool, target) {
  const strength = shift => clubSquadOf(shifted(pool, shift)).lineup.rating;
  const before = strength(0);
  let best = null;
  for (let shift = -40; shift <= 40; shift++) {
    const after = strength(shift), miss = Math.abs(after - target);
    if (!best || miss < best.miss - 1e-9 || (Math.abs(miss - best.miss) <= 1e-9
      && (Math.abs(shift) < Math.abs(best.shift) || (Math.abs(shift) === Math.abs(best.shift) && shift < best.shift)))) best = { shift, after, miss };
  }
  return { shift: best.shift, before, after: best.after };
}

// ---------- the computed seasons' spread ----------
//
// 2008's shift reads a club's rank off the 2025 clubs' strengths, so its clubs spread as 2025's do. A computed season's
// clubs spread as its own results did (docs/design/rugby-league.md, "The spread"): each club's target is its Simple
// Rating System turned into points of the match model's strength, and the club moves in steps fine enough to keep the
// targets' order.

/**
 * `matched`: the match model's points of margin for a point of strength over the first order's (marginPerStrength), 0.95
 * on the 66 computed seasons (the late game's score effects take the rest), over its game-to-game margin spread against
 * the real game's, 1.06: 0.95 / 1.06 ≈ 0.9, so that a gap in strength gives two clubs the chance against each other that
 * the same gap in their margins gave them.
 */
export const SPREAD = Object.freeze({ matched: 0.9 });

/** A lineup's model strength (rugbyLeagueStrength), three decimals. */
const strengthOf = lineup => Math.round(rugbyLeagueStrength(lineup) * 1000) / 1000;

/** A club's model strength from its players `pool` (`[{ name, pos, rating }]`): its matchday 17's (clubSquadOf). */
export const modelStrengthOf = pool => strengthOf(clubSquadOf(pool).lineup);

/** Clubs of the game (src/data/clubs.rugby-league.js), each's model strength as the match model fields it. */
export const builtInStrengths = clubs => clubs.map(club => strengthOf(selectLineup(buildClub(club, rugbyLeague))));

/**
 * Each club's target, the model strength it plays at: `mean` (the built-in 2025 clubs') plus its Simple Rating System
 * (srsOf: `ratings`, `reliability`) scaled to the clubs' own spread, ×√reliability (the ratings' variance less their
 * games' luck), and turned into points of strength: ÷ `margin`, SPREAD.matched × marginPerStrength at the season's `tries`
 * a team game and its try's `tryPoints`. → `{ margin, scale, targets }`: `margin` and `scale` (= √reliability ÷ margin)
 * to four decimals, each club's target to two.
 */
export function spreadTargets({ ratings, reliability }, { mean, tries, tryPoints }) {
  const margin = SPREAD.matched * marginPerStrength(tries, tryPoints);
  const scale = Math.sqrt(reliability) / margin;
  const round = (x, places) => Math.round(x * 10 ** places) / 10 ** places + 0;
  return { margin: round(margin, 4), scale: round(scale, 4),
    targets: Object.fromEntries(Object.entries(ratings).map(([club, srs]) => [club, round(mean + scale * srs, 2)])) };
}

/** The order a club's players take a move's extra point in: the best first (overall, then value, then id). */
export const bestFirst = (a, b) => b.rating - a.rating || b.value - a.value || a.id - b.id;

/**
 * A computed club's move toward its `target`: every player by the whole number `shift` and its `plus` best players
 * (bestFirst) by one point more, each held to 1–99, whichever brings its model strength (modelStrengthOf) nearest the
 * target; of two as near, the smaller move, then the lower. A player never passes one rated above him, and the club moves
 * in steps of about a seventeenth of a point where a whole number for all moves it by whole points only, too coarse to
 * keep the order of clubs whose targets lie a tenth apart. `pool`: `[{ id, name, pos, rating, value }]`, the rating his
 * overall. → `{ shift, plus, before, after, rating, best }`: the model strength unmoved and moved, the moved matchday 17's
 * rating (as the season shows it), and the ids of the `plus` best.
 */
export function clubMoveOf(pool, target) {
  const ranked = pool.slice().sort(bestFirst), n = ranked.length;
  const moved = t => {
    const shift = Math.floor(t / n), plus = t - shift * n;
    return ranked.map((p, i) => ({ name: p.name, pos: p.pos, rating: Math.min(99, Math.max(1, p.rating + shift + (i < plus ? 1 : 0))) }));
  };
  const before = modelStrengthOf(moved(0));
  let best = null;
  // A whole number for all moves the model strength by as many points (its lineup unchanged), so the nearest move lies
  // within one point of the nearest whole one: every step from a point below it to a point above.
  const whole = Math.round(target - before);
  for (let t = (whole - 1) * n; t <= (whole + 1) * n; t++) {
    const after = modelStrengthOf(moved(t)), miss = Math.abs(after - target);
    if (!best || miss < best.miss - 1e-9 || (Math.abs(miss - best.miss) <= 1e-9
      && (Math.abs(t) < Math.abs(best.t) || (Math.abs(t) === Math.abs(best.t) && t < best.t)))) best = { t, after, miss };
  }
  const shift = Math.floor(best.t / n), plus = best.t - shift * n;
  return { shift, plus, before, after: best.after, rating: clubSquadOf(moved(best.t)).lineup.rating, best: ranked.slice(0, plus).map(p => p.id) };
}

/** Spearman's rank correlation (mid-ranks for ties). */
export function spearman(xs, ys) {
  const ranks = values => {
    const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const out = new Array(values.length);
    for (let i = 0; i < order.length;) {
      let j = i;
      while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
      for (let k = i; k <= j; k++) out[order[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return out;
  };
  const rx = ranks(xs), ry = ranks(ys);
  const mean = v => v.reduce((s, x) => s + x, 0) / v.length;
  const mx = mean(rx), my = mean(ry);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < rx.length; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** The chance a random positive outranks a random negative by `value` (ties half): the area under the ROC curve. */
export function areaUnderCurve(items, value, positive) {
  const pos = items.filter(positive).map(value), neg = items.filter(item => !positive(item)).map(value);
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return pos.length && neg.length ? wins / (pos.length * neg.length) : null;
}

// ---------- the season's clubs and nations ----------

/**
 * The data set id of a season by its key in the manifest's `teams` and `maps`: a premiership season's year ('nrl-2008',
 * 'nrl-1975', the NSWRFL's), or Super League's 1997, which ran beside the ARL's and is its own key ('nrl-sl-1997').
 */
export const seasonIdOf = key => (typeof key === 'number' ? `nrl-${key}` : key);

/** A manifest season's key in `teams` and `maps`: its year, but Super League's 1997, by its id. */
export const seasonKeyOf = entry => (entry.id === seasonIdOf(entry.year) ? entry.year : entry.id);

/**
 * The league the season of `key` (seasonKeyOf) was, as its clubs and its era map name it (a club's and a map's `league`,
 * which the setup and the campaign show): the manifest season's `competition`, the NSWRFL's to 1983, the NSWRL's from
 * 1984, the ARL's from 1995 and Super League's 1997, else the NRL's (1998 on).
 */
export function leagueOf(manifest, key) {
  const entry = manifest.seasons.find(season => seasonKeyOf(season) === key);
  if (!entry) throw new Error(`No rugby league season ${key} in the manifest`);
  return entry.competition ?? 'NRL';
}

/** The era map the season of `key` (seasonKeyOf) plays on (scripts/data/rugby-league-seasons.json `maps`). */
export function mapOf(manifest, key) {
  const map = manifest.maps.find(entry => entry.seasons.includes(key));
  if (!map) throw new Error(`No NRL map for ${key}`);
  return map.id;
}

/**
 * The clubs of the season of `year` (scripts/data/rugby-league-seasons.json `teams`): `{ list, franchise, id, name, code,
 * city, ground, base?, home, country }`, `franchise` today's club, `id` the season's own (today's unless the club has been
 * renamed or moved since).
 */
export function teamsOf(manifest, year) {
  const list = manifest.teams[String(year)];
  if (!list) throw new Error(`No NRL clubs listed for ${year}`);
  const teams = list.map(team => ({ ...team, id: team.id ?? team.franchise }));
  for (const key of ['list', 'id', 'code', 'city', 'franchise']) {
    const values = teams.map(team => team[key]);
    if (new Set(values).size !== values.length) throw new Error(`Two NRL clubs of ${year} share a ${key}`);
  }
  return teams;
}

const byRating = (a, b) => b.rating - a.rating || a.name.localeCompare(b.name);
const fielded = player => ({ ...player, others: [] });

/**
 * A club's squad from its players `pool` (`[{ name, pos, rating }]`, one position each): the matchday 17 the game picks,
 * then its best players left, up to 24 (scripts/lib/nrl.mjs rosterOf). Nobody is added: a place no player of the club's
 * own unit can fill is `open`, and the game plays whoever it puts there out of position.
 */
export function clubSquadOf(pool) {
  const { squad, lineup } = rosterOf(pool.map(fielded).sort(byRating));
  const open = lineup.slots.filter(slot => !slot.player || slot.penalty > RUGBY_NEAR_PENALTY).map(slot => slot.position);
  return { squad, lineup, open };
}

/**
 * A nation's team from its players `pool`, as the built-in nations are (scripts/lib/nrl.mjs nationsOf): the matchday
 * 17 and depth up to 24; `str` counts a place its own players cannot fill at the sport's baseline, where the game fields
 * a generated player.
 */
export function nationSquadOf(id, pool) {
  if (!NATIONS[id]) throw new Error(`The game has no nation ${id}`);
  const { squad, lineup } = rosterOf(pool.map(fielded).sort(byRating));
  const covered = lineup.slots.map(slot => (slot.player && slot.penalty <= RUGBY_NEAR_PENALTY ? slot.effectiveRating : BASELINE));
  const open = lineup.slots.filter(slot => !slot.player || slot.penalty > RUGBY_NEAR_PENALTY).map(slot => slot.position);
  return { id, name: NATIONS[id][0], str: Math.round(covered.reduce((s, v) => s + v, 0) / covered.length), squad, open };
}

// ---------- the season played ----------

/** Circle-method rounds for an even number of teams, as scripts/simulation-realism.mjs plays them. */
function roundRobin(n) {
  const ids = [...Array(n).keys()];
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) pairs.push(r % 2 ? [ids[n - 1 - i], ids[i]] : [ids[i], ids[n - 1 - i]]);
    rounds.push(pairs);
    ids.splice(1, 0, ids.pop());
  }
  return rounds;
}

/**
 * Plays `seasons` seeded seasons of `clubs` (a season file's), 24 games each, every game at a neutral venue at Balanced,
 * as scripts/simulation-realism.mjs plays the built-in clubs, and measures what it measures of the NRL: points, tries,
 * goals, margins and the standings, and each club's mean record (`clubs`, strongest first). An odd number of clubs (the
 * seventeen of 2023 on) adds a bye, as the NRL's draw has one: each round one club sits out, over enough rounds that each
 * plays 24 or 25, and records count by games played. `sport`: the rules played, the season's own (`rugbyLeagueIn`) or,
 * unless told, today's. Scores count as the league counted them: before golden point at full time (`level`, the share
 * of games level then, were draws), the campaign's extra time deciding only who wins.
 */
export function playSeasons(clubs, { seasons = 40, seed = 20261108, games = 24, sport = rugbyLeague } = {}) {
  const teams = clubs.map(club => buildClub(club, rugbyLeague));
  const eff = teams.map(teamEff);
  const rng = makeRng(seed);
  const n = teams.length, slots = n % 2 ? n + 1 : n;
  const roundsPlayed = slots === n ? games : Math.ceil(games * slots / n);
  const atFullTime = !sport.rules.golden;
  const points = [], margins = [], spreads = [], best = [], worst = [];
  const kinds = { try: 0, penalty: 0, field: 0 };
  let level = 0;
  const totals = teams.map(() => ({ wins: 0, for: 0, against: 0, played: 0 }));
  for (let s = 0; s < seasons; s++) {
    const order = [...Array(slots).keys()];
    for (let i = slots - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const rounds = roundRobin(slots);
    const table = teams.map(() => ({ won: 0, played: 0 }));
    for (let g = 0; g < roundsPlayed; g++) {
      const flip = Math.floor(g / rounds.length) % 2 === 1;
      for (const [x, y] of rounds[g % rounds.length]) {
        const [i, j] = flip ? [order[y], order[x]] : [order[x], order[y]];
        if (i >= n || j >= n) continue;
        const result = sport.simulate(rng, teams[i], teams[j], 6, eff[i], eff[j]);
        const [scoredI, scoredJ] = atFullTime ? [result.regA, result.regD] : [result.ga, result.gd];
        points.push(scoredI, scoredJ);
        margins.push(Math.abs(scoredI - scoredJ));
        if (result.tie) level++;
        for (const e of result.ev) if (!atFullTime || e.m <= SLICE_MODEL.MINUTES) kinds[e.kind]++;
        const winner = result.winner === teams[i].id ? i : j;
        for (const [k, own, other] of [[i, scoredI, scoredJ], [j, scoredJ, scoredI]]) {
          table[k].played++;
          totals[k].played++;
          totals[k].for += own;
          totals[k].against += other;
          if (winner === k) { table[k].won++; totals[k].wins++; }
        }
      }
    }
    const values = table.map(t => t.won / t.played);
    spreads.push(sd(values));
    best.push(Math.max(...values) * games);
    worst.push(Math.min(...values) * games);
  }
  return {
    pointsPerTeam: mean(points), teamPointsSd: sd(points), marginMean: mean(margins),
    triesPerTeam: kinds.try / points.length, penaltyGoalsPerTeam: kinds.penalty / points.length, fieldGoalsPerTeam: kinds.field / points.length,
    level: level / margins.length,
    byOne: share(margins, m => m === 1), withinSix: share(margins, m => m > 0 && m <= 6), withinTwelve: share(margins, m => m > 0 && m <= 12),
    byThirteenPlus: share(margins, m => m >= 13), byTwentyFivePlus: share(margins, m => m >= 25),
    nilRate: share(points, p => p === 0), fortyPlusRate: share(points, p => p >= 40),
    winPctSd: mean(spreads), bestWins: mean(best), worstWins: mean(worst),
    clubs: clubs.map((club, k) => ({ id: club.id, name: club.name, str: club.str, wins: totals[k].wins / totals[k].played * games,
      pointsFor: totals[k].for / totals[k].played, pointsAgainst: totals[k].against / totals[k].played }))
      .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name)),
  };
}

/**
 * Each club's expected wins of `games` in the model under `sport`'s rules: its chance against every other club, attacking
 * and defending, `samples` games each at Balanced at a neutral venue (seeded by `seed` and the pairing) → [{ id, wins }]
 * in the clubs' order. The 40 seasons' tallies move a club by about a third of a win from one seed to the next, enough to
 * swap close neighbours; these are steady to about a twentieth.
 */
export function expectedWins(clubs, { sport = rugbyLeague, games = 24, samples = 2000, seed = 'nrl' } = {}) {
  const teams = clubs.map(club => buildClub(club, rugbyLeague));
  const eff = teams.map(teamEff);
  const share = teams.map(() => 0);
  for (let i = 0; i < teams.length; i++) {
    for (let j = 0; j < teams.length; j++) {
      if (i === j) continue;
      const prepared = sport.prepareMatch(teams[i], teams[j], eff[i], eff[j]);
      const rng = makeRng(hashStr(`${seed}|${i}|${j}`));
      let won = 0;
      for (let k = 0; k < samples; k++) if (sport.sampleResult(rng, prepared, 6).winner === teams[i].id) won++;
      share[i] += won / samples;
      share[j] += 1 - won / samples;
    }
  }
  return teams.map((team, i) => ({ id: team.id, wins: share[i] / (2 * (teams.length - 1)) * games }));
}

// ---------- the real season ----------

const mean = xs => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const sd = xs => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };
const share = (xs, test) => xs.filter(test).length / Math.max(1, xs.length);
const round3 = x => Math.round(x * 1000) / 1000;

/**
 * A regular season's figures from its games (`[{ home, away, homeScore, awayScore }]`), as scripts/lib/nrl-seasons.mjs
 * measures the NRL's: points, margins, draws and the standings (`records` by club: won, drawn, lost, for, against).
 */
export function seasonFigures(games) {
  const points = games.flatMap(game => [game.homeScore, game.awayScore]);
  const margins = games.map(game => Math.abs(game.homeScore - game.awayScore));
  const records = {};
  for (const game of games) {
    for (const [club, own, other] of [[game.home, game.homeScore, game.awayScore], [game.away, game.awayScore, game.homeScore]]) {
      const record = (records[club] ||= { won: 0, drawn: 0, lost: 0, for: 0, against: 0 });
      record.for += own;
      record.against += other;
      if (own > other) record.won++; else if (own === other) record.drawn++; else record.lost++;
    }
  }
  const winPct = Object.values(records).map(r => (r.won + r.drawn / 2) / (r.won + r.drawn + r.lost));
  const decided = games.filter(game => game.homeScore !== game.awayScore);
  return {
    games: games.length,
    pointsPerTeam: round3(mean(points)), teamPointsSd: round3(sd(points)),
    draws: games.length - decided.length,
    marginMean: round3(mean(margins)),
    byOne: round3(share(margins, m => m === 1)), withinSix: round3(share(margins, m => m > 0 && m <= 6)),
    withinTwelve: round3(share(margins, m => m > 0 && m <= 12)), byThirteenPlus: round3(share(margins, m => m >= 13)),
    byTwentyFivePlus: round3(share(margins, m => m >= 25)),
    nilRate: round3(share(points, p => p === 0)), fortyPlusRate: round3(share(points, p => p >= 40)),
    homeWins: round3(share(decided, game => game.homeScore > game.awayScore)),
    winPctSd: round3(sd(winPct)),
    bestWins: Math.max(...Object.values(records).map(r => r.won)), worstWins: Math.min(...Object.values(records).map(r => r.won)),
    records,
  };
}

// ---------- the computed seasons: NRL.com's match centre ----------
//
// No game rated the NRL's seasons from 1998 to 2007 or from 2009 to 2024. Each is computed from what NRL.com's match
// centre recorded of it (its team lists and player stats): a player's season is scored at NRL Fantasy's points for the
// stats NRL.com kept that season (all eleven from 2003), ranked within his position and read off Rugby League 26's
// overalls there, as 2008's attribute overall is read; then each club moves by its results that season (its Simple
// Rating System), as 2008's moves by the game's own team rating, and as far from the others as its results put it
// ("the computed seasons' spread", above).

/** NRL.com's team-list positions, as the game's. A player listed at one started there, whatever his jersey number. */
export const NRLCOM_POSITION = Object.freeze({ Fullback: 'FB', Winger: 'WG', Centre: 'CE', 'Five-Eighth': 'FE', Halfback: 'HB',
  Prop: 'PR', Hooker: 'HK', '2nd Row': 'SR', Lock: 'LK' });
/** NRL.com's names for a place off the field at kick-off: the interchange, the 18th and 19th men, and one it did not record. */
export const NRLCOM_BENCH = Object.freeze(['Interchange', 'Replacement', 'Reserve', 'Unknown']);
/** The Rugby League Project's career positions (a player page's "Position(s)"), as the game's. */
export const RLP_POSITION = Object.freeze({ Fullback: 'FB', Wing: 'WG', Centre: 'CE', 'Five-eighth': 'FE', Halfback: 'HB',
  'Front row': 'PR', Hooker: 'HK', 'Second row': 'SR', Lock: 'LK' });

/**
 * The stats a player's game counts, by NRL.com's names, at NRL Fantasy's points: the eleven NRL.com has kept since 2003.
 * Least squares on NRL.com's own fantasy totals (7,344 player-games of 2025) recovers them: 8.03, 5.13, 3.98, 2.16, 1.02,
 * −1.95, 2.06, 3.66, −1.97, 0.1008 a metre run and 0.0328 a metre kicked. Goals and field goals count nowhere, as in
 * 2008's overall: the match model converts every try at the NRL's rate, whoever kicks. CORE_REASONS gives each its reason.
 */
export const CORE = Object.freeze({ tries: 8, tryAssists: 5, lineBreaks: 4, lineBreakAssists: 2, tacklesMade: 1, missedTackles: -2,
  tackleBreaks: 2, offloads: 4, errors: -2, allRunMetres: 1 / 10, kickMetres: 1 / 30 });
/** Why each stat counts, and at its weight. */
export const CORE_REASONS = Object.freeze({
  tries: 'the try is what the game is played for: NRL Fantasy\'s biggest award',
  tryAssists: 'the last pass or kick before a try',
  lineBreaks: 'a run through the defensive line, the best gain short of a try',
  lineBreakAssists: 'the pass that puts a runner through the line',
  tacklesMade: 'a point a tackle: defence is half the game, and most of the middle forwards\' work',
  missedTackles: 'a missed tackle lets the attack through: twice a tackle\'s worth taken away',
  tackleBreaks: 'beating a tackler in contact',
  offloads: 'keeping the ball alive through the tackle',
  errors: 'a knock-on or other error hands the ball over',
  allRunMetres: 'a point every ten metres carried: the forwards\' and outside backs\' work',
  kickMetres: 'a point every thirty metres kicked: territory, the halves\' and fullbacks\' work',
});
/**
 * The stats a snapshot keeps of a player's season, in this order: the counted ones, then his minutes, goals and field
 * goals (matchRecord says where it reads errors and goals from).
 */
export const KEPT = Object.freeze([...Object.keys(CORE), 'minutesPlayed', 'goals', 'fieldGoals']);
/** The season before counts at this weight beside the season itself, when he played in it. */
export const PREVIOUS_WEIGHT = 0.5;
// CORE in thirtieths of a point, whole numbers, so that a season's points add up exactly.
const CORE_30 = Object.values(CORE).map(points => Math.round(points * 30));

/**
 * A season's core points from its stats' sums (`sums`, CORE's order first): exact, four decimals. `counted`, the stats
 * that count (statCensus's `recorded`), all of CORE's unless named: a stat NRL.com did not record that season scores
 * nothing.
 */
export function corePoints(sums, counted = null) {
  if (!Array.isArray(sums) || sums.length < CORE_30.length) throw new Error('No stats to count');
  const stats = Object.keys(CORE);
  if (counted && counted.some(stat => !stats.includes(stat))) throw new Error(`${counted.join(', ')}: not CORE's stats`);
  let thirtieths = 0;
  CORE_30.forEach((points, i) => {
    if (!Number.isInteger(sums[i])) throw new Error(`${stats[i]} ${sums[i]} is not a whole number`);
    if (!counted || counted.includes(stats[i])) thirtieths += points * sums[i];
  });
  return Math.round(thirtieths / 30 * 1e4) / 1e4 + 0;
}

/**
 * The share of a season's games with team lists a stat must appear in (non-zero for at least one player) for NRL.com
 * to have recorded it that season. NRL.com did not keep all eleven of CORE's stats from 1998: try assists from 1999, line
 * breaks' assists, tackle breaks and kick metres from 2003 (a few finals before carry them all). From 2003 every stat
 * appears in 96% of games or more.
 */
export const RECORDED_SHARE = 0.95;

/**
 * Which of CORE's stats NRL.com recorded throughout a season (`games`, its games with team lists or without, as
 * nrlcomSeason gives them): those that appear in at least RECORDED_SHARE of its games with team lists, less any the
 * manifest marks as recorded only in part (`partial`: 1998's run metres, which cover some runs only). →
 * `{ games, given: { stat: games it appears in }, recorded: [stat …] }` in CORE's order.
 */
export function statCensus(games, partial = []) {
  const stats = Object.keys(CORE);
  if (partial.some(stat => !stats.includes(stat))) throw new Error(`${partial.join(', ')}: not CORE's stats`);
  const listed = games.filter(game => game.home.players && game.away.players);
  const given = Object.fromEntries(stats.map(stat => [stat, 0]));
  for (const game of listed) {
    const rows = [...game.home.players, ...game.away.players];
    stats.forEach((stat, i) => { if (rows.some(row => row[4 + i] !== 0)) given[stat]++; });
  }
  const recorded = stats.filter(stat => listed.length && given[stat] >= RECORDED_SHARE * listed.length && !partial.includes(stat));
  return { games: listed.length, given, recorded };
}

/**
 * A player's value, his core points a club game: the season's in full, and the season before's at PREVIOUS_WEIGHT when
 * he played in it, over his club's games in each (the mean of his clubs' where he played for two). `season` and
 * `previous` are `{ points, clubGames }`; six decimals.
 */
export function seasonValue(season, previous = null) {
  const points = season.points + (previous ? PREVIOUS_WEIGHT * previous.points : 0);
  const games = season.clubGames + (previous ? PREVIOUS_WEIGHT * previous.clubGames : 0);
  if (!(games > 0)) throw new Error('A value needs club games');
  return Math.round(points / games * 1e6) / 1e6 + 0;
}

/** The mean of the clubs' game counts: `clubs` a player's `[[club, his games there], …]`, `counts` each club's games. */
export function clubGamesOf(clubs, counts) {
  const values = clubs.map(([club]) => {
    if (!Number.isInteger(counts[club])) throw new Error(`No game count for ${club}`);
    return counts[club];
  });
  return values.reduce((s, v) => s + v, 0) / values.length;
}

/** A season's rounds, from its draw reply: `[[value, name]]` in order. */
export function drawRounds(body) {
  const rounds = (body?.filterRounds || []).map(round => [round.value, String(round.name)]);
  if (!rounds.length || rounds.some(([value]) => !Number.isInteger(value))) throw new Error('The draw offers no rounds');
  return rounds.sort((a, b) => a[0] - b[0]);
}

/**
 * A round's finished games, from its draw reply, in the draw's order: `[{ url, title, kickOff, venue, city, home: [teamId,
 * nickname, score], away: […] }]`. The draw's score is the result.
 */
export function drawGames(body) {
  return (body?.fixtures || []).filter(f => f.type === 'Match' && f.matchState === 'FullTime' && f.matchCentreUrl).map(f => ({
    url: f.matchCentreUrl, title: f.roundTitle, kickOff: f.clock?.kickOffTimeLong ?? null, venue: f.venue ?? null, city: f.venueCity ?? null,
    home: [f.homeTeam.teamId, f.homeTeam.nickName, f.homeTeam.score], away: [f.awayTeam.teamId, f.awayTeam.nickName, f.awayTeam.score] }));
}

/**
 * A game's team lists, from its match centre reply, as a snapshot reads them: `{ id, title, home, away }`, each side
 * `{ team, score, players }`, a row a player, `[playerId, name, position, jersey, ...KEPT]` (a stat the reply does not
 * give him 0); null when the reply has no team lists. Two of KEPT are not read by their own names. NRL.com's `goals`
 * is empty in every season, so a player's goals are his `conversions` and `penaltyGoals` (the goals scripts/sync-nrl.mjs
 * counts from the timeline). And its replies of 2013–2015 record no `errors` at all, only `handlingErrors`: in a game
 * whose reply gives no player an error, a player's errors are his handling errors.
 */
export function matchRecord(body) {
  if (!body?.homeTeam?.players?.length || !body?.awayTeam?.players?.length) return null;
  const count = value => (Number.isFinite(value) ? value : 0);
  const rowsOf = key => body.stats?.players?.[key] || [];
  const noErrors = [...rowsOf('homeTeam'), ...rowsOf('awayTeam')].every(row => !count(row.errors));
  const statOf = (row, stat) => (stat === 'goals' ? count(row.conversions) + count(row.penaltyGoals)
    : stat === 'errors' && noErrors ? count(row.handlingErrors) : count(row[stat]));
  const side = key => {
    const team = body[key];
    const stats = new Map(rowsOf(key).map(row => [row.playerId, row]));
    return { team: team.teamId, score: team.score, players: team.players.map(p => {
      const row = stats.get(p.playerId) || {};
      return [p.playerId, `${p.firstName ?? ''} ${p.lastName ?? ''}`.replace(/\s+/g, ' ').trim(), p.position, p.number,
        ...KEPT.map(stat => statOf(row, stat))];
    }) };
  };
  return { id: body.matchId, title: body.roundTitle, home: side('homeTeam'), away: side('awayTeam') };
}

/**
 * Whether a team-list row (matchRecord's) took the field: a player listed at a position started there; one named off
 * the field (NRLCOM_BENCH) played only if NRL.com gives him minutes or any counted stat. An unused interchange or 18th man
 * has neither; where NRL.com kept no minutes for a game, the bench count by their stats alone.
 */
export function tookField(row) {
  const [, name, position] = row;
  if (Object.hasOwn(NRLCOM_POSITION, position)) return true;
  if (!NRLCOM_BENCH.includes(position)) throw new Error(`${name}: the team-list place ${JSON.stringify(position)} is no position NRL.com uses`);
  return KEPT.some((stat, i) => row[4 + i] !== 0 && (stat === 'minutesPlayed' || Object.hasOwn(CORE, stat)));
}

/**
 * A season's players from its games (`[{ order, home: { club, players }, away: { club, players } }]`, `order` rising with
 * the games' kick-offs across seasons, `players` the side's team-list rows or null where NRL.com has none), by NRL.com's
 * player id: `{ id, name, games, clubs, lastAt, starts, lastStart, sums }`, the games he took the field in (tookField) by
 * club and the order of his last for each, his starts by position and the order of his last at each, and his KEPT
 * stats summed. His name is the one of his last game.
 */
export function seasonPlayers(games) {
  const players = new Map();
  for (const game of games) {
    for (const side of [game.home, game.away]) {
      for (const row of side.players || []) {
        if (!tookField(row)) continue;
        const [id, name, position] = row;
        let player = players.get(id);
        if (!player) players.set(id, player = { id, name, games: 0, clubs: {}, lastAt: {}, starts: {}, lastStart: {}, sums: KEPT.map(() => 0) });
        player.name = name;
        player.games++;
        player.clubs[side.club] = (player.clubs[side.club] || 0) + 1;
        player.lastAt[side.club] = game.order;
        const pos = NRLCOM_POSITION[position];
        if (pos) {
          player.starts[pos] = (player.starts[pos] || 0) + 1;
          player.lastStart[pos] = game.order;
        }
        KEPT.forEach((stat, i) => { player.sums[i] += row[4 + i]; });
      }
    }
  }
  return players;
}

/** The club a player played most games for; of two as many, the one he played for last. */
export function clubOf(player) {
  return Object.keys(player.clubs).sort((a, b) => player.clubs[b] - player.clubs[a] || player.lastAt[b] - player.lastAt[a])[0];
}

/**
 * The position a player started at most over `records` (his records of one season or more, seasonPlayers'); of two as
 * often, the one he started at last. Null if he started at none.
 */
export function mostStarted(records) {
  const starts = {}, last = {};
  for (const record of records) {
    for (const [pos, count] of Object.entries(record?.starts || {})) {
      starts[pos] = (starts[pos] || 0) + count;
      last[pos] = Math.max(last[pos] ?? -Infinity, record.lastStart[pos]);
    }
  }
  return Object.keys(starts).sort((a, b) => starts[b] - starts[a] || last[b] - last[a])[0] ?? null;
}

/**
 * A Rugby League Project player page's career positions (its "Position(s)"), as the game's, in its order. "Utility
 * Forward" (a bench forward's) names no position and is passed over; a page may list no position at all.
 */
export function rlpPositions(html) {
  const listed = String(html).match(/<dt>Position\(s\)<\/dt><dd>([^<]*)<\/dd>/);
  if (!listed) return [];
  return decode(listed[1]).split('/').map(name => name.trim()).filter(name => name && !/^Utility\b/.test(name)).map(name => {
    if (!Object.hasOwn(RLP_POSITION, name)) throw new Error(`RLP's position ${JSON.stringify(name)} is no position of the game's`);
    return RLP_POSITION[name];
  });
}

/**
 * The Simple Rating System of a season's games (`[{ home, away, homeScore, awayScore }]`): each club's rating and one home
 * edge that fit every margin as the home club's rating less the away club's, plus the edge, by least squares, the
 * ratings summing to zero. Solved exactly: the normal equations with that constraint, inverted by Gauss-Jordan
 * elimination. Also how much of the ratings' spread is the clubs' and how much the luck of their games: `sigma`, the
 * margins' spread about the fit (points a game, over the games less the n ratings and edge fitted, one of them fixed by
 * the constraint), and `reliability`, the share of the ratings' variance that is not their error's (each rating's error
 * variance σ² times its diagonal entry of the inverse, the constrained fit's covariance, averaged over the clubs; at
 * least 0). → `{ ratings: { club: rating }, homeEdge, sigma, reliability }`, ratings, edge and sigma in points a game to
 * three decimals, reliability to four.
 */
export function srsOf(games) {
  const clubs = [...new Set(games.flatMap(game => [game.home, game.away]))].sort();
  const n = clubs.length, at = new Map(clubs.map((club, i) => [club, i]));
  // Unknowns: the n ratings, the home edge and the constraint's multiplier.
  const size = n + 2;
  const m = Array.from({ length: size }, () => new Array(size).fill(0));
  const rhs = new Array(size).fill(0);
  for (const game of games) {
    const row = new Array(n + 1).fill(0);
    row[at.get(game.home)] += 1;
    row[at.get(game.away)] -= 1;
    row[n] = 1;
    const margin = game.homeScore - game.awayScore;
    for (let i = 0; i <= n; i++) {
      if (!row[i]) continue;
      for (let j = 0; j <= n; j++) m[i][j] += row[i] * row[j];
      rhs[i] += row[i] * margin;
    }
  }
  for (let i = 0; i < n; i++) { m[i][n + 1] = 1; m[n + 1][i] = 1; }
  // Gauss-Jordan on [m | I]: the right half becomes m's inverse.
  const a = m.map((row, i) => [...row, ...Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let r = col + 1; r < size; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    if (Math.abs(a[pivot][col]) < 1e-12) throw new Error('The games do not rate every club');
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const lead = a[col][col];
    for (let c = 0; c < 2 * size; c++) a[col][c] /= lead;
    for (let r = 0; r < size; r++) {
      if (r === col || !a[r][col]) continue;
      const factor = a[r][col];
      for (let c = 0; c < 2 * size; c++) a[r][c] -= factor * a[col][c];
    }
  }
  const inverse = a.map(row => row.slice(size));
  const solution = inverse.map(row => row.reduce((sum, x, j) => sum + x * rhs[j], 0));
  const rating = clubs.map((club, i) => solution[i]), edge = solution[n];
  const residuals = games.map(game => game.homeScore - game.awayScore - (rating[at.get(game.home)] - rating[at.get(game.away)] + edge));
  const variance = residuals.reduce((sum, r) => sum + r * r, 0) / (games.length - n);
  const error = variance * clubs.reduce((sum, club, i) => sum + inverse[i][i], 0) / n;
  const spread = rating.reduce((sum, r) => sum + r * r, 0) / n;
  const round = (value, places = 3) => Math.round(value * 10 ** places) / 10 ** places + 0;
  return { ratings: Object.fromEntries(clubs.map((club, i) => [club, round(rating[i])])), homeEdge: round(edge), sigma: round(Math.sqrt(variance)),
    reliability: round(Math.max(0, 1 - error / spread), 4) };
}

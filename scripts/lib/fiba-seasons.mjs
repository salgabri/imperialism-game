// Basketball's national teams of the earlier seasons (docs/design/basketball-nations-history.md), from FIBA's own history
// pages (scripts/data/fiba-history/*.json, npm run sync:fiba-history): who played for each nation at its championships of
// the season's two summers, how much and how well, and every game's score. Pure, apart from reading the committed facts.
//
// The steps, as docs/design/computed-ratings.md numbers them for national seasons:
// 1. squad: the players of each nation's championships in the summer that ends the season (counted twice) and the one
//    before (`seasonPlayers`), and of them the five that fill point guard to centre best (`chooseFive`);
// 3. value: each player's playing time (minutes, else his share of his team's efficiency or points) and contribution
//    (efficiency, else points, a game);
// 4. rating: an NBA or EuroLeague player of the season keeps the rating his club plays him at; every other player is
//    placed inside his five by his contribution, as the built-in season's fives are spread (`fiveProfile`, `rateFive`);
// 5. results: the five's level comes from the nation's Elo after that summer (`fittedElo`, `seasonElo`), read on the
//    scale of the built-in season's curated fives (`fitLine`).
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { NATIONS } from '../../src/data/teams.js';

// ---------- nations ----------

/**
 * FIBA's team codes that are not the game's own code of the nation (src/data/teams.js NATIONS[id][1], FIFA's): IOC codes,
 * the states of another day, and Great Britain (England's shape plays it). A code neither lists nor matches is a
 * federation the map has no shape for (Hong Kong, Malta, the Virgin Islands…): its team is left out.
 */
export const FIBA_CODES = Object.freeze({
  GBR: '826', ENG: '826', URS: '643', EUN: '643', CIS: '643', YUG: '688', SCG: '688', FRY: '688', SRB: '688', TCH: '203',
  FRG: '276', GDR: '278', ZAI: '180', IRI: '364', NGR: '566', LBA: '434', SUD: '729', SLO: '705', LAT: '428', INA: '360',
  ESA: '222', BIZ: '084', CAF: '140', BUR: '854', VOL: '854', DAH: '204', BIR: '104', CEY: '144', ROC: '158', UAR: '818',
  MAL: '458', RHO: '716', ROM: '642', LBN: '422', KHM: '116', VNM: '704', RVN: 'RVN', SAA: '276', CRC: '188', CGO: '178',
  KOS: 'KOS', BOH: '203', TAN: '834', TRI: '780', ISV: null, IVB: null, HKG: null, MAC: null, SIN: null, MLT: null, BRN: null,
  BER: null, BAR: null, ANT: null, AHO: null, GUM: null, CPV: null, COM: null, SEY: null, MRI: null, ARU: null, CAY: null,
  SKN: null, LCA: null, VIN: null, GRN: null, DMA: null, AND: null, SMR: null, MON: null, GIB: null, LIE: null, FRO: null,
  SCO: null, WAL: null, NIR: null, PLW: null, FSM: null, MHL: null, KIR: null, TUV: null, NRU: null, ASA: null, COK: '184',
  TAH: null, MDV: null, MYA: '104', TLS: '626', PLE: '275',
});
export const OWN_CODES = new Map(Object.entries(NATIONS).map(([id, record]) => [record[1], id]));

/**
 * A FIBA team code's states of another day and their years (season-end years, both ends included): a team under the
 * code plays for the seasons of those years only, as the game's federations of the day stand (scripts/lib/nhl-seasons.mjs
 * FEDERATIONS, src/data/namesOfTheDay.js). Yugoslavia's code stayed FR Yugoslavia's until it took Serbia and Montenegro's
 * in 2003.
 */
export const CODE_YEARS = Object.freeze({
  URS: [null, 1991], EUN: [1992, 1992], CIS: [1992, 1992], YUG: [null, 2002], FRY: [1992, 2002], SCG: [2003, 2006], TCH: [null, 1992],
  BOH: [null, 1992], FRG: [null, 1990], SAA: [null, 1956], GDR: [null, 1990], RUS: [1993, null], SRB: [2007, null], GER: [null, null],
});

/** The game's nation a FIBA team code plays for in the season ending in `year`, or null (none on the map, or not that year). */
export function nationOfCode(code, year) {
  const years = CODE_YEARS[code];
  if (years && ((years[0] != null && year < years[0]) || (years[1] != null && year > years[1]))) return null;
  if (Object.hasOwn(FIBA_CODES, code)) return FIBA_CODES[code];
  return OWN_CODES.get(code) ?? null;
}

/**
 * Seasons in which a nation fielded no team, its federation barred by FIBA: FR Yugoslavia under the United Nations'
 * sanctions from 1992 until EuroBasket 1995 (Yugoslavia men's national basketball team, Wikipedia).
 */
export const BARRED = Object.freeze([{ nation: '688', from: 1992, through: 1994 }]);
export const isBarred = (nation, year) => BARRED.some(bar => bar.nation === nation && bar.from <= year && year <= bar.through);

// ---------- facts ----------

/** The committed facts of every competition, `{ key: facts }` (scripts/data/fiba-history/<key>.json). */
export function readFibaHistory(root) {
  const dir = path.join(root, 'scripts/data/fiba-history');
  const facts = {};
  for (const file of readdirSync(dir).filter(name => name.endsWith('.json')).sort()) {
    const data = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
    facts[data.competition.key] = data;
  }
  return facts;
}

/** Column positions of a facts file's player rows. */
export const COLUMN = Object.freeze(Object.fromEntries(['team', 'player', 'name', 'born', 'position', 'games', 'gp', 'sec', 'pts', 'reb',
  'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'eff', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta'].map((key, i) => [key, i])));

/**
 * Every national-team edition, oldest first: `{ competition, event, season, start, hosts, teams: Map(teamId → code), players,
 * games }`, as the facts give them, `season` the end year of the season it was played in by its middle game (its start
 * where FIBA dates no game): its own year for one of January to September, the next for one of October to December (the
 * AfroBasket of 1972, from 25 December 1971, is 1971/72's). FIBA's own year is `nominal` (it files the Olympic
 * tournament of Tokyo 2020, played in 2021, under 2020).
 */
export function nationEditions(facts) {
  const editions = [];
  for (const [key, data] of Object.entries(facts)) {
    if (data.competition.kind !== 'nations') continue;
    for (const edition of data.editions) {
      const dates = edition.games.map(game => game[1]).filter(Boolean).sort();
      const middle = dates.length ? dates[Math.floor(dates.length / 2)] : edition.start;
      const played = middle ? Number(middle.slice(0, 4)) + (Number(middle.slice(5, 7)) >= 10 ? 1 : 0) : 0;
      editions.push({ competition: key, event: edition.event, season: played || edition.season, nominal: edition.season, start: edition.start, end: edition.end,
        hosts: edition.hosts, partial: edition.partial ?? null, teams: new Map(edition.teams.map(team => [team[0], team[2]])), names: new Map(edition.teams.map(team => [team[0], team[3]])),
        players: playersOf(edition.players), games: edition.games });
    }
  }
  return editions.sort((a, b) => (a.start ?? `${a.season}`).localeCompare(b.start ?? `${b.season}`) || a.event - b.event);
}

/**
 * A FIBA name as the game shows it: one space between words, no leading full stop (". Isasi Ndelo"), and a nickname in
 * brackets put before the surname ("William  (Bill) Warren Bradley" is Bill Bradley).
 */
export function cleanName(name) {
  const text = String(name ?? '').replace(/\s+/g, ' ').trim().replace(/^[.\s]+/, '');
  const nick = /^(.*?)\s*\(([^)]+)\)\s*(.*)$/.exec(text);
  if (!nick) return text;
  const rest = `${nick[1]} ${nick[3]}`.trim().split(' ');
  return `${nick[2].trim()} ${rest[rest.length - 1]}`.trim();
}

/**
 * An edition's player rows with clean names (`cleanName`), without the rows FIBA lists twice: one team, one name and the
 * same figures under a second id (Modestas Paulauskas at every championship from 1967 to 1974, the second born in 1995).
 * The first row stays.
 */
export function playersOf(rows) {
  const seen = new Set();
  const players = [];
  for (const row of rows) {
    const name = cleanName(row[COLUMN.name]);
    const key = JSON.stringify([row[COLUMN.team], name, row.slice(5)]);
    if (seen.has(key)) continue;
    seen.add(key);
    players.push(name === row[COLUMN.name] ? row : [...row.slice(0, COLUMN.name), name, ...row.slice(COLUMN.name + 1)]);
  }
  return players;
}

// ---------- results: Elo ----------

/** A game that was not played out: a forfeit's 20–0 or 2–0, or a score too small to be a game. */
export const isForfeit = (a, b) => (Math.min(a, b) === 0) || a + b < 20;

/**
 * Every played game of the editions, oldest first: `{ date, a, b, sa, sb, home }` with `a` and `b` FIBA codes and `home`
 * 'a', 'b' or null (a host nation plays at home). Forfeits are left out.
 */
export function gamesOfEditions(editions) {
  const games = [];
  for (const edition of editions) {
    for (const [gameId, date, , a, b, sa, sb] of edition.games) {
      const ca = edition.teams.get(a), cb = edition.teams.get(b);
      if (!ca || !cb || !Number.isFinite(sa) || !Number.isFinite(sb) || isForfeit(sa, sb)) continue;
      const home = edition.hosts.includes(ca) ? 'a' : edition.hosts.includes(cb) ? 'b' : null;
      games.push({ id: gameId, date: date ?? edition.start ?? `${edition.season}-07-01`, a: ca, b: cb, sa, sb, home, competition: edition.competition,
        season: edition.season });
    }
  }
  return games.sort((x, y) => x.date.localeCompare(y.date) || x.id - y.id);
}

/** Elo's expected score of a side `diff` points above its opponent. */
export const expected = diff => 1 / (1 + 10 ** (-diff / 400));

/**
 * FiveThirtyEight's NBA Elo margin multiplier: ((|margin| + 3)^0.8) ÷ (7.5 + 0.006 × the winner's Elo edge), so a big win
 * by the favourite moves less than one by the underdog.
 */
export const marginMultiplier = (margin, winnerEdge) => (Math.abs(margin) + 3) ** 0.8 / (7.5 + 0.006 * winnerEdge);

/**
 * Elo of the nations' teams over `games` (gamesOfEditions'), keyed by the nation each code plays for that year
 * (`nationOf(code, year)`), so the Soviet Union's rating passes to Russia's shape and on to Russia: `{ history: Map(nation →
 * [[date, rating]]), at(nation, date), logLoss, games }`. A nation's first game starts it at `start(nation)`.
 */
export function eloHistory(games, { k = 40, home = 60, start = () => 1500, nationOf = nationOfCode } = {}) {
  const rating = new Map(), history = new Map();
  let loss = 0, counted = 0;
  const get = nation => {
    if (!rating.has(nation)) { rating.set(nation, start(nation)); history.set(nation, []); }
    return rating.get(nation);
  };
  for (const game of games) {
    const year = Number(game.date.slice(0, 4));
    const a = nationOf(game.a, year) ?? `fiba:${game.a}`, b = nationOf(game.b, year) ?? `fiba:${game.b}`;
    if (a === b) continue;
    const ra = get(a), rb = get(b);
    const edge = ra - rb + (game.home === 'a' ? home : game.home === 'b' ? -home : 0);
    const ea = expected(edge);
    const won = game.sa > game.sb ? 1 : 0;
    loss -= Math.log(won ? ea : 1 - ea);
    counted++;
    const shift = k * marginMultiplier(game.sa - game.sb, won ? edge : -edge) * (won - ea);
    rating.set(a, ra + shift);
    rating.set(b, rb - shift);
    history.get(a).push([game.date, ra + shift]);
    history.get(b).push([game.date, rb - shift]);
  }
  const at = (nation, date) => {
    const list = history.get(nation);
    if (!list) return null;
    let found = null;
    for (const [day, value] of list) { if (day <= date) found = value; else break; }
    return found;
  };
  return { history, at, logLoss: counted ? loss / counted : null, games: counted };
}

/**
 * The points a team scored a game in the season ending in `year`: the mean over every played game (gamesOfEditions') of
 * the championships of its summer (counted twice) and the one before. `{ points, games }`, points to a tenth.
 */
export function seasonPoints(games, year) {
  let sum = 0, weight = 0, count = 0;
  for (const game of games) {
    const w = editionWeight(game.season, year);
    if (!w) continue;
    sum += w * (game.sa + game.sb) / 2;
    weight += w;
    count++;
  }
  return { points: weight ? Math.round((sum / weight) * 10) / 10 : null, games: count };
}

// ---------- squads ----------

/** The weight of an edition of `season` in the season ending in `year`: its own summer 2, the summer before 1. */
export const editionWeight = (season, year) => (season === year ? 2 : season === year - 1 ? 1 : 0);

/**
 * Each nation's players in the season ending in `year`: `Map(nation → Map(playerId → player))`, a player
 * `{ id, name, born, positions: [codes], editions: [{ weight, gp, sec, pts, reb, ast, eff, … }] }` from every edition of
 * that summer and the one before where the team played for the nation then. A barred nation fields none.
 */
export function nationPools(editions, year, { nationOf = nationOfCode } = {}) {
  const pools = new Map();
  for (const edition of editions) {
    const weight = editionWeight(edition.season, year);
    if (!weight) continue;
    for (const row of edition.players) {
      const code = edition.teams.get(row[COLUMN.team]);
      const nation = code && nationOf(code, year);
      if (!nation || isBarred(nation, year) || !Object.hasOwn(NATIONS, nation)) continue;
      if (!pools.has(nation)) pools.set(nation, new Map());
      const pool = pools.get(nation);
      const id = row[COLUMN.player];
      if (!pool.has(id)) pool.set(id, { id, name: row[COLUMN.name], born: row[COLUMN.born], positions: [], editions: [] });
      const player = pool.get(id);
      if (row[COLUMN.born] && !player.born) player.born = row[COLUMN.born];
      if (row[COLUMN.position]) player.positions.push(row[COLUMN.position]);
      const line = { weight, competition: edition.competition, season: edition.season, event: edition.event };
      for (const key of ['gp', 'sec', 'pts', 'reb', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'eff', 'fgm', 'fga', 'ftm', 'fta']) line[key] = row[COLUMN[key]] ?? 0;
      line.gp = Math.max(line.gp, row[COLUMN.games] ?? 0);
      player.editions.push(line);
    }
  }
  return pools;
}

// ---------- results: regions and the fitted Elo ----------

// FIBA's zones by the game's confederations (src/data/teams.js NATIONS[id][2]): a team's first game starts it at its zone's
// mean rating, so a newcomer from a weaker zone does not hand its first opponents a 1500 side's points.
const ZONES = Object.freeze({ UEFA: 'Europe', CONMEBOL: 'Americas', CONCACAF: 'Americas', CAF: 'Africa', AFC: 'Asia', OFC: 'Oceania' });
// The zones of the codes the map has no shape for (FIBA_CODES null): small federations, which still played the others.
const CODE_ZONES = Object.freeze({
  HKG: 'Asia', MAC: 'Asia', SIN: 'Asia', BRN: 'Asia', MDV: 'Asia',
  ISV: 'Americas', IVB: 'Americas', BER: 'Americas', BAR: 'Americas', ANT: 'Americas', AHO: 'Americas', ARU: 'Americas', CAY: 'Americas',
  SKN: 'Americas', LCA: 'Americas', VIN: 'Americas', GRN: 'Americas', DMA: 'Americas',
  MLT: 'Europe', AND: 'Europe', SMR: 'Europe', MON: 'Europe', GIB: 'Europe', LIE: 'Europe', FRO: 'Europe', SCO: 'Europe', WAL: 'Europe', NIR: 'Europe',
  CPV: 'Africa', COM: 'Africa', SEY: 'Africa', MRI: 'Africa',
  PLW: 'Oceania', FSM: 'Oceania', MHL: 'Oceania', KIR: 'Oceania', TUV: 'Oceania', NRU: 'Oceania', ASA: 'Oceania', TAH: 'Oceania', GUM: 'Oceania',
});
/** A rated side's zone: a nation's by its confederation, an unmapped code's (`fiba:<code>`) by CODE_ZONES. */
export function zoneOf(side) {
  if (side.startsWith('fiba:')) return CODE_ZONES[side.slice(5)] ?? null;
  return ZONES[NATIONS[side]?.[2]] ?? null;
}

/**
 * Elo in two passes: the first starts every side at 1500; the second starts each at the mean of every rating its zone's
 * sides held in the first (a side of no zone at 1500). `{ ...eloHistory, zones }`.
 */
export function fittedElo(games, { k, home }) {
  const first = eloHistory(games, { k, home });
  const sums = new Map();
  for (const [side, list] of first.history) {
    const zone = zoneOf(side);
    if (!zone) continue;
    const sum = sums.get(zone) ?? { total: 0, n: 0 };
    for (const [, value] of list) { sum.total += value; sum.n++; }
    sums.set(zone, sum);
  }
  const zones = Object.fromEntries([...sums].map(([zone, { total, n }]) => [zone, Math.round(total / n)]).sort());
  const second = eloHistory(games, { k, home, start: side => zones[zoneOf(side)] ?? 1500 });
  return { ...second, zones };
}

/**
 * A season's ratings of the nations: Elo at the end of `year` of every nation that played from `year - 3`, and that rating
 * less the mean of the 16 best (`relative`), so a season's field and the built-in season's sit on one line whatever
 * the ratings' drift. `Map(nation → { elo, relative, rank })`, best first.
 */
export function seasonElo(elo, year) {
  const date = `${year}-12-31`, since = `${year - 3}-01-01`;
  const rows = [];
  for (const [side, list] of elo.history) {
    if (side.startsWith('fiba:') || !list.length) continue;
    const at = elo.at(side, date);
    const last = list.filter(([day]) => day <= date).at(-1);
    if (at == null || !last || last[0] < since) continue;
    rows.push([side, at]);
  }
  rows.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = rows.slice(0, 16);
  const mean = top.reduce((sum, [, value]) => sum + value, 0) / Math.max(1, top.length);
  return new Map(rows.map(([side, value], i) => [side, { elo: value, relative: value - mean, rank: i + 1 }]));
}

/** The least-squares line of `pairs` ([x, y]): `{ intercept, slope, r, n, rmse }`. */
export function fitLine(pairs) {
  const n = pairs.length;
  const mx = pairs.reduce((s, [x]) => s + x, 0) / n, my = pairs.reduce((s, [, y]) => s + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  const slope = sxy / sxx, intercept = my - slope * mx;
  const rmse = Math.sqrt(pairs.reduce((s, [x, y]) => s + (y - intercept - slope * x) ** 2, 0) / n);
  return { intercept, slope, r: sxy / Math.sqrt(sxx * syy), n, rmse };
}

// ---------- squads: the five ----------

export const POSITIONS = Object.freeze(['PG', 'SG', 'SF', 'PF', 'C']);

/**
 * The positions a listed code allows, as indexes of POSITIONS: FIBA's ('G', 'F', 'C', 'PG', …, 'G/F', 'F/C'), Basketball-
 * Reference's ('G-F', 'F-C') and the game's own ('PG/SG'). Null for a code that names none.
 */
export function slotsOf(code) {
  if (typeof code !== 'string' || !code.trim()) return null;
  const parts = code.toUpperCase().split(/[-/ ]+/).filter(Boolean);
  // A guard-forward is a shooting guard or a small forward, a forward-centre a power forward or a centre.
  const pair = parts.slice().sort().join('-');
  if (pair === 'F-G') return [1, 2];
  if (pair === 'C-F') return [3, 4];
  const slots = new Set();
  for (const part of parts) {
    if (POSITIONS.includes(part)) slots.add(POSITIONS.indexOf(part));
    else if (part === 'G') { slots.add(0); slots.add(1); }
    else if (part === 'F') { slots.add(2); slots.add(3); }
    else if (part === 'GF') { slots.add(1); slots.add(2); }
    else if (part === 'FC') { slots.add(3); slots.add(4); }
  }
  return slots.size ? [...slots].sort((a, b) => a - b) : null;
}

/** How far slot `slot` is from the nearest of `slots` (0 inside them). */
const offBy = (slots, slot) => Math.min(...slots.map(s => Math.abs(s - slot)));

/** Every way to give `n` players distinct slots of POSITIONS (permutations of 5 taken n). */
function placements(n) {
  const out = [];
  const walk = (prefix, used) => {
    if (prefix.length === n) { out.push(prefix.slice()); return; }
    for (let s = 0; s < POSITIONS.length; s++) {
      if (used & (1 << s)) continue;
      prefix.push(s);
      walk(prefix, used | (1 << s));
      prefix.pop();
    }
  };
  walk([], 0);
  return out;
}
const PLACEMENTS = Object.freeze([0, 1, 2, 3, 4, 5].map(placements));

/**
 * The fewest slots off position the known players of a five can stand (`slots` each, or null for a player no record
 * places), and the placement that gives it: `{ cost, slots }`, `slots[i]` player i's slot or null for an unplaced one.
 */
export function bestPlacement(five) {
  const known = five.map((player, i) => [player, i]).filter(([player]) => player.slots);
  let best = { cost: Infinity, slots: null };
  for (const placement of PLACEMENTS[known.length]) {
    const cost = known.reduce((sum, [player], j) => sum + offBy(player.slots, placement[j]), 0);
    if (cost < best.cost) {
      const slots = five.map(() => null);
      known.forEach(([, i], j) => { slots[i] = placement[j]; });
      best = { cost, slots };
      if (!cost) break;
    }
  }
  return best;
}

/** Every k-subset of `list` (in order). */
function subsets(list, k, start = 0, prefix = [], out = []) {
  if (prefix.length === k) { out.push(prefix.slice()); return out; }
  for (let i = start; i <= list.length - (k - prefix.length); i++) {
    prefix.push(list[i]);
    subsets(list, k, i + 1, prefix, out);
    prefix.pop();
  }
  return out;
}

/** What a slot off position costs a five, against a player's share of a starter's minutes (`playing`). */
export const OFF_POSITION = 0.3;
/** How many of a nation's players, by playing time, a five is chosen from. */
export const CANDIDATES = 8;

/**
 * A nation's five: of its CANDIDATES players with the most playing time (`playing`), the five whose playing time less
 * OFF_POSITION a slot off position is greatest; then every player takes a slot of POSITIONS. A player no record places
 * takes an open slot by his game: by his assists less his rebounds a minute where his box scores count them (the most
 * a point guard), else by his points a game, the most scoring the biggest open slot (the frontcourt scored most before
 * box scores kept rebounds). Returns the five, each `{ ...player, slot, placedBy }`, in slot order.
 */
export function chooseFive(players) {
  const pool = players.slice().sort((a, b) => b.playing - a.playing || a.id - b.id).slice(0, CANDIDATES);
  if (pool.length < POSITIONS.length) return null;
  let best = null;
  for (const five of subsets(pool, POSITIONS.length)) {
    const { cost, slots } = bestPlacement(five);
    const value = five.reduce((sum, player) => sum + player.playing, 0) - OFF_POSITION * cost;
    if (!best || value > best.value + 1e-9) best = { value, five, slots };
  }
  const placed = best.five.map((player, i) => ({ ...player, slot: best.slots[i], placedBy: player.slots ? player.slotSource : null }));
  const open = POSITIONS.map((_, s) => s).filter(s => !placed.some(player => player.slot === s));
  const unplaced = placed.filter(player => player.slot == null);
  if (unplaced.length) {
    const byGame = unplaced.every(player => Number.isFinite(player.guard));
    const order = byGame ? unplaced.slice().sort((a, b) => b.guard - a.guard || a.id - b.id)
      : unplaced.slice().sort((a, b) => b.pointsPerGame - a.pointsPerGame || a.id - b.id).reverse();
    order.forEach((player, i) => { player.slot = open[i]; player.placedBy = byGame ? 'box score' : 'scoring'; });
  }
  return placed.sort((a, b) => a.slot - b.slot);
}

/** A placed player's positions as the game lists them: his slot, then a neighbouring one his record allows ('PG/SG'). */
export function positionsText(player) {
  const next = (player.slots || []).filter(s => Math.abs(s - player.slot) === 1).sort((a, b) => a - b)[0];
  return next == null ? POSITIONS[player.slot] : `${POSITIONS[player.slot]}/${POSITIONS[next]}`;
}

// ---------- squads: playing time and value ----------

/**
 * Each team's totals in an edition, `Map(teamId → { games, sec, pts, eff, reb, ast })`: its games played (the most any of
 * its players played, or its games on the schedule), its players' minutes, points and efficiency summed.
 */
export function teamTotals(edition) {
  const totals = new Map();
  for (const row of edition.players) {
    const team = row[COLUMN.team];
    if (!totals.has(team)) totals.set(team, { games: 0, sec: 0, pts: 0, eff: 0, reb: 0, ast: 0 });
    const t = totals.get(team);
    t.games = Math.max(t.games, row[COLUMN.gp] ?? 0, row[COLUMN.games] ?? 0);
    for (const key of ['sec', 'pts', 'eff', 'reb', 'ast']) t[key] += row[COLUMN[key]] ?? 0;
  }
  const scheduled = new Map();
  for (const game of edition.games) for (const team of [game[3], game[4]]) scheduled.set(team, (scheduled.get(team) ?? 0) + 1);
  for (const [team, t] of totals) t.games = Math.max(t.games, scheduled.get(team) ?? 0);
  return totals;
}

/** The leader tables' missing figures (an edition read from them, `partial`): half the last figure a game, times the games. */
const imputed = (edition, key, gp) => {
  const cutoff = edition.partial?.cutoffs?.[key];
  return Number.isFinite(cutoff) ? (cutoff / 2) * gp : 0;
};

/**
 * Each nation's players of the season ending in `year`, with what chooses and orders its five: `Map(nation → [player])`,
 * a player `{ id, name, born, codes: [FIBA position codes, every edition of his], lines, playing, contribution, guard,
 * pointsPerGame }`:
 * - `playing`, his playing time: in each edition of the two summers (weighted 2 and 1, editionWeight), his minutes over a
 *   starter's (the team's minutes ÷ 5), or where FIBA kept no minutes his efficiency (else points) over a starter's share,
 *   at most 1;
 * - `contribution`, his efficiency (points where FIBA kept none) over a starter's share, pooled over the editions he played;
 * - `guard`, his assists less his rebounds a minute (null where the box scores kept neither);
 * - `pointsPerGame`.
 * `codes` holds his FIBA position codes from every edition of every year, so a player of the newest editions, whose
 * pages list none, takes his earlier ones. A player of two nations in the season's championships (Tal Brody, the United
 * States' at the World Championship of 1970 and Israel's at EuroBasket 1971) is the one's he played for last.
 */
export function seasonPlayers(editions, year, { nationOf = nationOfCode } = {}) {
  const codes = new Map();
  for (const edition of editions) {
    for (const row of edition.players) {
      const code = row[COLUMN.position];
      if (!code) continue;
      if (!codes.has(row[COLUMN.player])) codes.set(row[COLUMN.player], []);
      codes.get(row[COLUMN.player]).push(code);
    }
  }
  const nations = new Map();
  for (const edition of editions) {
    const weight = editionWeight(edition.season, year);
    if (!weight) continue;
    const totals = teamTotals(edition);
    for (const row of edition.players) {
      const code = edition.teams.get(row[COLUMN.team]);
      const nation = code && nationOf(code, year);
      if (!nation || isBarred(nation, year) || !Object.hasOwn(NATIONS, nation)) continue;
      if (!nations.has(nation)) nations.set(nation, new Map());
      const pool = nations.get(nation);
      const id = row[COLUMN.player];
      if (!pool.has(id)) pool.set(id, { id, name: row[COLUMN.name], born: row[COLUMN.born] ?? null, codes: codes.get(id) ?? [], lines: [] });
      const player = pool.get(id);
      if (row[COLUMN.born] && !player.born) player.born = row[COLUMN.born];
      const team = totals.get(row[COLUMN.team]);
      const gp = Math.max(row[COLUMN.gp] ?? 0, row[COLUMN.games] ?? 0);
      const value = key => (row[COLUMN[key]] ?? imputed(edition, key, gp));
      player.lines.push({ weight, competition: edition.competition, season: edition.season, event: edition.event, gp,
        date: edition.end ?? edition.start ?? `${edition.season}`,
        sec: row[COLUMN.sec] ?? 0, pts: value('pts'), eff: value('eff'), reb: value('reb'), ast: value('ast'),
        team: { games: team.games, sec: Math.max(team.sec, team.games * 40 * 60 * 5), minutes: team.sec > 0, pts: team.pts, eff: team.eff,
          boxScore: team.reb > 0 && team.ast > 0, efficiency: team.eff !== 0 && team.eff !== team.pts } });
    }
  }
  const last = new Map(); // player id → [the date of his latest championship, its nation]
  for (const [nation, pool] of nations) {
    for (const player of pool.values()) {
      const date = player.lines.reduce((latest, line) => (line.date > latest ? line.date : latest), '');
      const seen = last.get(player.id);
      if (!seen || date > seen[0] || (date === seen[0] && nation < seen[1])) last.set(player.id, [date, nation]);
    }
  }
  const out = new Map();
  for (const [nation, pool] of nations) {
    out.set(nation, [...pool.values()].filter(player => last.get(player.id)[1] === nation).map(player => {
      let playing = 0, made = 0, share = 0, guardSum = 0, guardSec = 0, pts = 0, gp = 0;
      for (const line of player.lines) {
        const useEff = line.team.efficiency;
        const x = useEff ? line.eff : line.pts, teamX = useEff ? line.team.eff : line.team.pts;
        const slotShare = teamX > 0 ? x / (teamX / 5) : 0;
        playing += line.weight * (line.team.minutes ? line.sec / (line.team.sec / 5) : Math.max(0, Math.min(1, slotShare)));
        if (teamX > 0) { made += line.weight * x; share += line.weight * (teamX / 5); }
        if (line.team.boxScore && line.sec > 0) { guardSum += line.ast - line.reb; guardSec += line.sec; }
        pts += line.pts;
        gp += line.gp;
      }
      return { ...player, playing, contribution: share > 0 ? made / share : 0, guard: guardSec > 0 ? (guardSum / guardSec) * 60 : null,
        pointsPerGame: gp ? pts / gp : 0 };
    }));
  }
  return out;
}

/** The most frequent of a player's position codes that names a slot, or null. */
export function usualCode(codes) {
  const counts = new Map();
  for (const code of codes) if (slotsOf(code)) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

// ---------- ratings ----------

/**
 * The spread of a five around its mean, best to fifth: the mean of the built-in national teams' fives (src/data/
 * rosters.basketball.js), each sorted and less its own mean. `rosters` is `{ nation: [str, real, five] }`.
 */
export function fiveProfile(rosters) {
  const fives = Object.values(rosters).map(([, , five]) => five.map(player => player[2]).sort((a, b) => b - a)).filter(five => five.length === 5);
  const profile = [0, 1, 2, 3, 4].map(i => fives.reduce((sum, five) => sum + five[i] - five.reduce((s, v) => s + v, 0) / 5, 0) / fives.length);
  return profile.map(value => Math.round(value * 100) / 100);
}

/**
 * How far the players placed by contribution move together, at most, toward the nation's level when others of the five
 * are rated by the NBA or the EuroLeague: those ratings measure the five better than its Elo does, so one or two placed
 * players do not take up the whole gap between them and the level.
 */
export const RATED_SHIFT = 3;
/** A computed rating's bounds. */
export const RATING_FLOOR = 40, RATING_CEILING = 97;
const clampRating = value => Math.min(RATING_CEILING, Math.max(RATING_FLOOR, Math.round(value)));

/**
 * A nation's five rated: a player `rated` (an NBA or EuroLeague rating of the season, `{ rating, name, positions,
 * source }`) keeps it; every other is placed at his rank by contribution in the five (`profile`, best first) around
 * the nation's level `target`, and those placed move together so the five's mean is the target (by RATED_SHIFT at most
 * where the five has rated players), none of them above `ceiling` (scripts/build-fiba-seasons.mjs's, from 1991/92).
 * Returns the five, strongest first, each `{ ...player, rating, ratedBy }`.
 */
export function rateFive(five, target, profile, { ceiling = Infinity } = {}) {
  const ranked = five.slice().sort((a, b) => b.contribution - a.contribution || a.id - b.id);
  const placed = ranked.map((player, i) => (player.rated ? { ...player, rating: player.rated.rating, ratedBy: player.rated.source }
    : { ...player, rating: target + profile[i], ratedBy: 'computed' }));
  const computed = placed.filter(player => player.ratedBy === 'computed');
  if (computed.length) {
    const gap = (target * five.length - placed.reduce((sum, player) => sum + player.rating, 0)) / computed.length;
    const shift = computed.length === five.length ? gap : Math.max(-RATED_SHIFT, Math.min(RATED_SHIFT, gap));
    for (const player of computed) player.rating += shift;
  }
  for (const player of placed) player.rating = player.ratedBy === 'computed' ? Math.min(ceiling, clampRating(player.rating)) : player.rating;
  return placed.sort((a, b) => b.rating - a.rating || b.contribution - a.contribution || a.id - b.id);
}

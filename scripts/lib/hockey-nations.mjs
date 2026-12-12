// Ice hockey's national teams from beyond the NHL (docs/design/hockey.md, "National teams"). The senior men's
// international tournaments of 1947–2026 (scripts/data/hockey-internationals.json: the World Championships' and the
// Olympics' top groups and the best-on-best events, each team's roster and every game's score) give each nation's
// players outside the NHL a rating on the season's own scale:
//
//   1. Each roster's players are linked to the season's NHL players (Wikidata's Hockey-Reference or NHL.com id, else the
//      same name), whose ratings the season's file already gives: they anchor the scale.
//   2. A nation's other players of a season are ranked in their group (forwards, defencemen, goalies) by the honours the
//      tournaments gave them, then by how regularly the nation picked them over the seasons about it, and each takes the
//      offset from his club's played strength that a player of his rank in his group has in the season's NHL clubs.
//   3. Each nation's level that season (the L its other players' offsets are added to) is fitted to the margins of every
//      game it played, each team iced as its roster says, a margin worth m (the season's goals a game per point of
//      played strength) a point; from one season to the next a nation's level moves as a random walk.
//
// No I/O here: scripts/build-nhl-seasons.mjs reads the facts and the seasons' players and writes what this returns.
import { selectLineup } from '../../src/data/teams.js';
import { playedStrength } from './nhl-reconcile.mjs';
import { federationOf } from './nhl-seasons.mjs';
import { groupOf } from './nhl-computed.mjs';

/**
 * The model's constants. `window`: the weights of the seasons two before to two after a season (its own the heaviest) in
 * a player's selections and honours. `honours`: the points of each honour. `cap`: a margin of more goals counts as that
 * many (a rout tells no more than a clear win). `noise`: the SD of a game's margin about the model, in goals; `walk`: the SD
 * of a nation's level from one season to the next, in rating points (a gap of k seasons: √k times it): of the walks from
 * 0.25 to 5 tried, 1 best foretold the margins of the tournaments a fit was not shown (five folds of the 104; 0.5 to 2
 * within 0.01 goals of it). `prior`: the SD, in rating points, that ties every level to the anchored teams' mean (a guard;
 * every level has games).
 * `floor`: how far, in rating points, below the strongest team of one of its tournaments of the season a nation may play
 * and still field players beyond the NHL (nationModel).
 */
export const MODEL = Object.freeze({
  window: Object.freeze([1, 2, 3, 2, 1]),
  honours: Object.freeze({ mvp: 2, 'best-goalie': 2, 'best-defence': 2, 'best-forward': 2, 'all-star': 1 }),
  cap: 6,
  noise: 2.5,
  walk: 1,
  prior: 30,
  iterations: 12,
  floor: 15,
});

const FORWARD_PLACES = ['C', 'LW', 'RW'];

/** The hockey season a date falls in: the one ending in `year`, from 1 August of the year before to 31 July. */
export function seasonOfDate(date) {
  const [year, month] = date.split('-').map(Number);
  return month >= 8 ? year + 1 : year;
}

const SPECIAL = { ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };
/** A name folded for comparing: no accents, no bracketed note, lower case, letters and single spaces. */
export function foldName(name) {
  return String(name).replace(/\s*\([^)]*\)/g, '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[øæœßłđðþı]/g, c => SPECIAL[c]).replace(/[^a-z]+/g, ' ').trim();
}

/** A surname folded further, for transliterations of one name (Jakušev, Yakushev; Charlamov, Kharlamov). */
export function soundOf(name) {
  return name.replace(/x/g, 'ks').replace(/([kczs])h/g, '$1').replace(/j/g, 'y').replace(/ck|c|q/g, 'k').replace(/w/g, 'v').replace(/ts/g, 'k')
    .replace(/ii|iy|yi|ij/g, 'y').replace(/(.)\1/g, '$1');
}

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const next = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row[j];
      row[j] = next;
    }
  }
  return row[b.length];
}

/** The name a roster key goes by: Wikidata's label or the article's, else the name the source wrote. */
export function nameOf(key, facts) {
  const known = facts.players[key]?.name;
  if (known) return known;
  return key.replace(/^(?:name:[^:]*:|[a-z]{2}:)/, '').replace(/\s*\([^)]*\)$/, '');
}

/** The NHL season whose ratings a tournament of season `year` reads: its own, else (the 2004/05 lockout) the one before. */
export const ratingSeasonOf = (year, pools) => (pools.has(year) ? year : pools.has(year - 1) ? year - 1 : null);

/**
 * An index of one season's NHL players for linking: by key, by folded name, by nation, group and surname sound.
 * `players`: `[{ key, name, pos, rating, nation, team }]`.
 */
export function poolIndex(players) {
  const byKey = new Map(), byName = new Map(), bySound = new Map();
  for (const p of players) {
    if (p.key) byKey.set(p.key, p);
    const folded = foldName(p.name);
    if (!byName.has(folded)) byName.set(folded, []);
    byName.get(folded).push(p);
    const parts = folded.split(' ');
    const bucket = `${p.nation}|${groupOf(p.pos)}`;
    if (!bySound.has(bucket)) bySound.set(bucket, []);
    bySound.get(bucket).push({ p, initial: soundOf(parts[0] ?? '')[0], surname: soundOf(parts.at(-1) ?? '') });
  }
  return { byKey, byName, bySound };
}

/**
 * The season's NHL player a roster entry is, or null. `keys`: the NHL-season keys Wikidata's ids give the entry
 * (`hdb:…`, `nhl:…`). Else the one NHL player of that folded name (of the team's nation where two share it); else, for a
 * team of a nation, the one NHL player of that nation and group whose surname sounds within one letter of his and whose
 * first name starts alike.
 */
export function linkOf({ keys, name, pos, nation }, index) {
  for (const key of keys) if (index.byKey.has(key)) return index.byKey.get(key);
  const folded = foldName(name);
  const named = index.byName.get(folded) ?? [];
  if (named.length === 1) return named[0];
  if (named.length > 1) {
    const own = named.filter(p => p.nation === nation && groupOf(p.pos) === groupOf(pos));
    return own.length === 1 ? own[0] : null;
  }
  if (nation == null) return null;
  const parts = folded.split(' ');
  const initial = soundOf(parts[0] ?? '')[0], surname = soundOf(parts.at(-1) ?? '');
  if (surname.length < 4) return null;
  const near = (index.bySound.get(`${nation}|${groupOf(pos)}`) ?? []).filter(c => c.initial === initial && editDistance(c.surname, surname) <= 1);
  return near.length === 1 ? near[0].p : null;
}

/**
 * The offset from his club's played strength of a season's NHL player of each rank in his group: for every club of the
 * season, its players of the group by rating, each minus the strength the club's lineup plays at; the mean over the clubs
 * of each rank. → `{ F: [...], D: [...], G: [...] }`, index 0 the best.
 */
export function depthProfile(players) {
  const clubs = new Map();
  for (const p of players) {
    if (!p.team) continue;
    if (!clubs.has(p.team)) clubs.set(p.team, []);
    clubs.get(p.team).push(p);
  }
  const sums = { F: [], D: [], G: [] }, counts = { F: [], D: [], G: [] };
  for (const pool of clubs.values()) {
    const strength = playedStrength(selectLineup({ sport: 'hockey', squad: pool }));
    for (const g of ['F', 'D', 'G']) {
      pool.filter(p => groupOf(p.pos) === g).map(p => p.rating).sort((a, b) => b - a).forEach((rating, k) => {
        sums[g][k] = (sums[g][k] ?? 0) + rating - strength;
        counts[g][k] = (counts[g][k] ?? 0) + 1;
      });
    }
  }
  return Object.fromEntries(['F', 'D', 'G'].map(g => [g, sums[g].map((s, k) => s / counts[g][k])]));
}

/** The profile's offset at a (mid-)rank `rank`, 1 the best, read between whole ranks; past its end, its last. */
export function offsetAt(profile, rank) {
  const at = k => profile[Math.min(Math.max(k, 0), profile.length - 1)];
  const k = rank - 1, low = Math.floor(k);
  return at(low) + (at(low + 1) - at(low)) * (k - low);
}

/** Mid-ranks of `items` by `compare` (equal items share their mean rank), 1 the first. */
function midRanks(items, compare) {
  const sorted = items.slice().sort(compare);
  const ranks = new Map();
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j + 1 < sorted.length && compare(sorted[i], sorted[j + 1]) === 0) j++;
    for (let k = i; k <= j; k++) ranks.set(sorted[k], (i + j) / 2 + 1);
    i = j + 1;
  }
  return ranks;
}

/** A key's standing as a name: Wikidata's item first, then an English article, a Czech one, a name as written. */
const KEY_ORDER = key => (/^Q\d+$/.test(key) ? 0 : key.startsWith('en:') ? 1 : /^[a-z]{2}:/.test(key) ? 2 : 3);

/**
 * One person under two of his nation's keys (an article in one source, his name as written in another, before Wikidata
 * joins them): two keys of a nation are one player where both are of one group (forwards, defencemen, goalies), their
 * surnames sound alike (soundOf) within a letter and their first names within two, starting alike, and no roster lists
 * both; of two groups, where both names sound the same (Gennadiy Tsygankov, a defenceman, listed once as a forward); and
 * the same name but for its letters' marks always, a roster listing him twice too (Ake and Åke Lassas, 1954). → `same(nation, key)`: the key the nation's player goes by, the best named of his keys (KEY_ORDER).
 */
export function samePlayers(facts, teams) {
  const byNation = new Map();
  for (const team of teams) {
    if (team.nation == null) continue;
    if (!byNation.has(team.nation)) byNation.set(team.nation, { keys: new Map(), rosters: [] });
    const entry = byNation.get(team.nation);
    const keys = [...team.rated.map(p => [p.roster, p.pos]), ...team.others.map(p => [p.key, p.pos])];
    for (const [key, pos] of keys) if (!entry.keys.has(key)) entry.keys.set(key, groupOf(pos === 'F' ? 'C' : pos));
    entry.rosters.push(new Set(keys.map(([key]) => key)));
  }
  const canonical = new Map();
  for (const [nation, { keys, rosters }] of byNation) {
    const people = [...keys].map(([key, group]) => {
      const parts = foldName(nameOf(key, facts)).split(' ');
      return { key, group, first: soundOf(parts[0] ?? ''), last: soundOf(parts.at(-1) ?? ''), with: new Set() };
    });
    const at = new Map(people.map(p => [p.key, p]));
    for (const roster of rosters) for (const key of roster) for (const other of roster) at.get(key).with.add(other);
    const parent = new Map(people.map(p => [p.key, p.key]));
    const root = key => (parent.get(key) === key ? key : root(parent.get(key)));
    const buckets = new Map();
    for (const p of people) {
      const bucket = `${p.group}|${p.last.slice(0, 2)}`;
      if (!buckets.has(bucket)) buckets.set(bucket, []);
      buckets.get(bucket).push(p);
    }
    const join = (a, b, beside) => {
      const [ra, rb] = [root(a.key), root(b.key)];
      if (ra === rb) return;
      // Two keys already one player's may not take a third that played beside either.
      const members = key => people.filter(p => root(p.key) === key);
      if (!beside && members(ra).some(p => members(rb).some(q => p.with.has(q.key)))) return;
      // The better named key stays: by KEY_ORDER, then the name with its letters' marks (Åke before Ake).
      const marks = key => key.normalize('NFD').length - key.length;
      const first = KEY_ORDER(ra) - KEY_ORDER(rb) || marks(rb) - marks(ra) || (ra < rb ? -1 : 1);
      const [keep, drop] = first < 0 ? [ra, rb] : [rb, ra];
      parent.set(drop, keep);
    };
    const pairs = (groups, each) => {
      for (const list of groups.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) each(list[i], list[j]);
    };
    pairs(buckets, (a, b) => {
      if (a.first[0] !== b.first[0] || a.with.has(b.key) || editDistance(a.last, b.last) > 1 || editDistance(a.first, b.first) > 2) return;
      join(a, b, false);
    });
    const sounds = new Map();
    for (const p of people) {
      const sound = `${p.first}|${p.last}`;
      if (!sounds.has(sound)) sounds.set(sound, []);
      sounds.get(sound).push(p);
    }
    const marksOff = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    pairs(sounds, (a, b) => {
      if (a.last.length < 3) return;
      const marks = marksOff(nameOf(a.key, facts)) === marksOff(nameOf(b.key, facts));
      if (marks || !a.with.has(b.key)) join(a, b, marks);
    });
    for (const p of people) canonical.set(`${nation}|${p.key}`, root(p.key));
  }
  return (nation, key) => canonical.get(`${nation}|${key}`) ?? key;
}

/**
 * Every tournament's teams as the model reads them. `facts`: hockey-internationals.json; `pools`: Map season → its NHL
 * players (`{ key, name, pos, rating, nation, team }`); `keysOf(rosterKey)`: the NHL-season keys Wikidata gives a player.
 * → `{ teams: [{ tournament, code, nation, season, host, rated: [{ name, pos, rating, key }], others: [{ key, name, pos }] }],
 * games: [{ season, a, b, margin }] }`, a team's `others` its players the season's NHL does not have (none for a team of
 * no nation: an all-star side's), `a` and `b` indexes into `teams`.
 */
export function tournamentTeams(facts, pools, keysOf = () => []) {
  const teams = [], games = [];
  const indexes = new Map();
  for (const t of facts.tournaments) {
    const season = seasonOfDate(t.start);
    const from = ratingSeasonOf(season, pools);
    if (from != null && !indexes.has(from)) indexes.set(from, poolIndex(pools.get(from)));
    const index = from != null ? indexes.get(from) : null;
    const hosts = String(t.host ?? '').split(/,\s*|\s+and\s+/);
    const at = new Map();
    for (const team of t.teams) {
      const nation = team.nation == null ? null : federationOf(team.nation, season);
      const rated = [], others = [];
      for (const [key, pos] of t.rosters[team.code] ?? []) {
        const name = nameOf(key, facts);
        const linked = index ? linkOf({ keys: keysOf(key), name, pos, nation }, index) : null;
        if (linked) rated.push({ name: linked.name, pos: linked.pos, rating: linked.rating, key: linked.key, roster: key });
        else if (nation != null) others.push({ key, name, pos });
      }
      at.set(team.code, teams.length);
      teams.push({ tournament: t.id, kind: t.kind, code: team.code, nation, season, host: hosts.length === 1 && hosts[0] === team.name, rated, others });
    }
    for (const [, a, b, ga, gb, how] of t.games) {
      // A shoot-out's goal is no goal of the game's: its margin is the game's level score.
      const margin = how === 'SO' ? 0 : Math.max(-MODEL.cap, Math.min(MODEL.cap, ga - gb));
      games.push({ season, tournament: t.id, a: at.get(a), b: at.get(b), margin });
    }
  }
  const same = samePlayers(facts, teams);
  for (const team of teams) {
    for (const p of team.rated) p.roster = same(team.nation, p.roster);
    for (const p of team.others) { p.key = same(team.nation, p.key); p.name = nameOf(p.key, facts); }
  }
  return { teams, games, same };
}

/**
 * Each nation-season's players beyond the NHL, ranked: `{ [nation|season]: [{ key, name, pos, group, honours, selection,
 * rank }] }`. A player's honours are the window's (MODEL.window over the seasons two before to two after), each
 * honour's points (MODEL.honours) times its season's weight; his selection is the weighted mean, over the window's seasons
 * the nation played, of the share of its tournaments that season whose roster lists him. Ranked in his group by honours,
 * then selection; equals share their mid-rank. A forward without a place of his own (Wikidata's centre or wing) takes
 * the forward place his nation-season has fewest of, by rank, centres first.
 */
export function nationSeasons(facts, teams, same = (nation, key) => key) {
  const rostersOf = new Map(); // nation|season → [Set of roster keys], one per tournament
  for (const team of teams) {
    if (team.nation == null) continue;
    const id = `${team.nation}|${team.season}`;
    if (!rostersOf.has(id)) rostersOf.set(id, []);
    rostersOf.get(id).push(new Set([...team.rated.map(p => p.roster), ...team.others.map(p => p.key)]));
  }
  const honoursOf = new Map(); // nation|season|key → points
  const teamOf = new Map(teams.map(team => [`${team.tournament}|${team.code}`, team]));
  for (const t of facts.tournaments) {
    const season = seasonOfDate(t.start);
    for (const [kind, key] of t.honours ?? []) {
      const team = t.teams.find(x => (t.rosters[x.code] ?? []).some(([k]) => k === key));
      const nation = team && teamOf.get(`${t.id}|${team.code}`)?.nation;
      if (nation == null) continue;
      const id = `${nation}|${season}|${same(nation, key)}`;
      honoursOf.set(id, (honoursOf.get(id) ?? 0) + (MODEL.honours[kind] ?? 0));
    }
  }
  // A player's group: the one most of his nation's listings give him (the first listed where they tie).
  const listed = new Map(); // nation|key → Map group → count
  for (const team of teams) {
    if (team.nation == null) continue;
    for (const p of team.others) {
      const id = `${team.nation}|${p.key}`;
      if (!listed.has(id)) listed.set(id, new Map());
      const group = groupOf(p.pos === 'F' || p.pos == null ? 'C' : p.pos);
      listed.get(id).set(group, (listed.get(id).get(group) ?? 0) + 1);
    }
  }
  const groupFor = (nation, key) => [...listed.get(`${nation}|${key}`)].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
  const half = (MODEL.window.length - 1) / 2;
  const out = {};
  const members = new Map();
  for (const team of teams) {
    if (team.nation == null) continue;
    const id = `${team.nation}|${team.season}`;
    if (!members.has(id)) members.set(id, new Map());
    for (const p of team.others) if (!members.get(id).has(p.key)) members.get(id).set(p.key, p);
  }
  for (const [id, players] of members) {
    const [nation, seasonText] = id.split('|');
    const season = Number(seasonText);
    const list = [...players.values()].map(p => {
      let honours = 0, selected = 0, weights = 0;
      for (let d = -half; d <= half; d++) {
        const w = MODEL.window[d + half];
        honours += w * (honoursOf.get(`${nation}|${season + d}|${p.key}`) ?? 0);
        const rosters = rostersOf.get(`${nation}|${season + d}`);
        if (!rosters) continue;
        selected += w * rosters.filter(r => r.has(p.key)).length / rosters.length;
        weights += w;
      }
      const group = groupFor(nation, p.key);
      const pos = groupOf(p.pos === 'F' || p.pos == null ? 'C' : p.pos) === group ? p.pos : { F: 'F', D: 'D', G: 'G' }[group];
      return { key: p.key, name: p.name, pos, group, honours, selection: selected / weights };
    });
    for (const g of ['F', 'D', 'G']) {
      const group = list.filter(p => p.group === g);
      const ranks = midRanks(group, (a, b) => b.honours - a.honours || b.selection - a.selection);
      for (const p of group) p.rank = ranks.get(p);
    }
    // Forwards' places: Wikidata's where it names a centre or a wing, else the one the nation-season has fewest of.
    const forwards = list.filter(p => p.group === 'F').sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
    const count = { C: 0, LW: 0, RW: 0 };
    const own = p => (facts.players[p.key]?.positions ?? []).find(x => FORWARD_PLACES.includes(x));
    for (const p of forwards) if (own(p)) { p.pos = own(p); count[p.pos]++; }
    for (const p of forwards) {
      if (own(p)) continue;
      p.pos = FORWARD_PLACES.reduce((best, x) => (count[x] < count[best] ? x : best), 'C');
      count[p.pos]++;
    }
    out[id] = list.sort((a, b) => a.group.localeCompare(b.group) || a.rank - b.rank || a.name.localeCompare(b.name));
  }
  return out;
}

/** Solve A x = b for a symmetric positive definite A (row arrays), by Cholesky. */
function solve(A, b) {
  const n = b.length;
  const L = A.map(row => Float64Array.from(row));
  for (let j = 0; j < n; j++) {
    let d = L[j][j];
    for (let k = 0; k < j; k++) d -= L[j][k] * L[j][k];
    if (!(d > 0)) throw new Error('The nations\' levels are not determined');
    L[j][j] = Math.sqrt(d);
    for (let i = j + 1; i < n; i++) {
      let s = L[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = s / L[j][j];
    }
  }
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; }
  return [...x];
}

/**
 * Fit every nation-season's level. `teams`, `games`: tournamentTeams'; `seasons`: nationSeasons'; `profiles`: Map
 * season → depthProfile of the season its tournaments read; `perPoint`: Map season → m. `heldOut`: tournament ids whose
 * games the fit leaves out (the tuning's folds). → `{ levels: Map nation|season → L, homeEdge (goals), strengths: team
 * index → played strength, residual (the RMS of the games' margins about the model, in goals) }`.
 */
export function fitLevels({ teams, games, seasons, profiles, perPoint, heldOut = new Set(), model = MODEL }) {
  const ids = Object.keys(seasons).sort();
  const index = new Map(ids.map((id, j) => [id, j]));
  const H = ids.length; // the home edge's column
  const n = ids.length + 1;
  // Each team's players beyond the NHL, as offsets from its nation-season's level.
  const offsets = teams.map(team => {
    if (team.nation == null || !team.others.length) return [];
    const profile = profiles.get(team.season);
    const ranked = new Map(seasons[`${team.nation}|${team.season}`].map(p => [p.key, p]));
    return team.others.map(p => { const r = ranked.get(p.key); return { pos: r.pos, offset: offsetAt(profile[r.group], r.rank) }; });
  });
  const strengthAt = (i, level) => playedStrength(selectLineup({ sport: 'hockey', squad: [
    ...teams[i].rated.map(p => ({ name: p.name, pos: p.pos, rating: p.rating })),
    ...offsets[i].map((p, k) => ({ name: `#${k}`, pos: p.pos, rating: level + p.offset })),
  ] }));
  const anchored = teams.flatMap((team, i) => (team.rated.length >= 10 ? [strengthAt(i, 0)] : []));
  const start = anchored.length ? anchored.reduce((s, x) => s + x, 0) / anchored.length : 80;
  let levels = ids.map(() => start), home = 0;
  const used = games.filter(g => !heldOut.has(g.tournament) && g.a != null && g.b != null);
  // Each nation's seasons in order, for its walk.
  const walks = new Map();
  for (const id of ids) {
    const [nation, season] = id.split('|');
    if (!walks.has(nation)) walks.set(nation, []);
    walks.get(nation).push(Number(season));
  }
  const levelOf = i => (offsets[i].length ? levels[index.get(`${teams[i].nation}|${teams[i].season}`)] : 0);
  let strengths = [];
  for (let iteration = 0; iteration < model.iterations; iteration++) {
    const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
    strengths = teams.map((team, i) => strengthAt(i, levelOf(i)));
    const slopes = teams.map((team, i) => (offsets[i].length ? strengthAt(i, levelOf(i) + 0.5) - strengthAt(i, levelOf(i) - 0.5) : 0));
    const add = (terms, target, weight) => {
      for (const [p, cp] of terms) { b[p] += weight * cp * target; for (const [q, cq] of terms) A[p][q] += weight * cp * cq; }
    };
    for (const g of used) {
      const m = perPoint.get(g.season);
      const terms = [], hosting = (teams[g.a].host ? 1 : 0) - (teams[g.b].host ? 1 : 0);
      let fixed = m * (strengths[g.a] - strengths[g.b]);
      for (const [i, sign] of [[g.a, 1], [g.b, -1]]) {
        if (!slopes[i]) continue;
        const j = index.get(`${teams[i].nation}|${teams[i].season}`);
        terms.push([j, sign * m * slopes[i]]);
        fixed -= sign * m * slopes[i] * levels[j];
      }
      if (hosting) terms.push([H, hosting]);
      add(terms, g.margin - fixed, 1 / model.noise ** 2);
    }
    for (const [nation, list] of walks) {
      for (let k = 1; k < list.length; k++) {
        add([[index.get(`${nation}|${list[k]}`), 1], [index.get(`${nation}|${list[k - 1]}`), -1]], 0, 1 / (model.walk ** 2 * (list[k] - list[k - 1])));
      }
    }
    for (let j = 0; j < ids.length; j++) add([[j, 1]], start, 1 / model.prior ** 2);
    add([[H, 1]], 0, 1e-6);
    const x = solve(A, b);
    const change = Math.max(...x.slice(0, H).map((v, j) => Math.abs(v - levels[j])));
    levels = x.slice(0, H);
    home = x[H];
    if (change < 0.005) break;
  }
  strengths = teams.map((team, i) => strengthAt(i, levelOf(i)));
  const residuals = used.map(g => g.margin - perPoint.get(g.season) * (strengths[g.a] - strengths[g.b])
    - home * ((teams[g.a].host ? 1 : 0) - (teams[g.b].host ? 1 : 0)));
  return {
    levels: new Map(ids.map((id, j) => [id, levels[j]])), homeEdge: home, strengths,
    residual: Math.sqrt(residuals.reduce((s, r) => s + r * r, 0) / residuals.length),
  };
}

/**
 * Canada's players beyond the NHL (its senior amateurs, its national team of 1963–1969, its Olympic teams of 1980–1994)
 * were the hockey just below the NHL's in every era, never better than the NHL's own Canadians: Canada fields none of them.
 * Their games still count in the fit, as every team's do.
 */
export const CANADA = Object.freeze({ nation: '124' });

/** A key's year of birth: Wikidata's, else the one its article's title gives ("(ice hockey, born 1987)"), else null. */
function bornOf(key, facts) {
  const born = facts.players[key]?.born;
  if (born) return born.slice(0, 4);
  return key.match(/\((?:[^)]*\D)?((?:18|19|20)\d\d)\)$/)?.[1] ?? null;
}

/**
 * A nation-season's players with names of their own, as a squad needs them: namesakes (two Danes named Mads Christensen
 * in 2007/08) take their year of birth after the name, else their position; one still sharing a name is dropped.
 */
export function distinctNames(players, facts) {
  const count = list => list.reduce((m, p) => m.set(p.name, (m.get(p.name) ?? 0) + 1), new Map());
  let list = players.map(p => ({ ...p }));
  for (const tag of [p => bornOf(p.key, facts), p => p.pos]) {
    const counts = count(list);
    list = list.map(p => { const extra = counts.get(p.name) > 1 ? tag(p) : null; return extra ? { ...p, name: `${p.name} (${extra})` } : p; });
  }
  const seen = new Set();
  return list.filter(p => !seen.has(p.name) && seen.add(p.name));
}

/**
 * The whole model. `facts`: hockey-internationals.json; `pools`: Map season → the season's NHL players as its file rates
 * them (`{ key, name, pos, rating, nation, team }`); `perPoint`: Map season → m for every season a tournament falls in;
 * `floor`: rating points below the strongest team of each of its tournaments under which a nation fields nobody beyond the NHL,
 * unless it took half the points of its games there against the teams within it.
 * → `{ extras: Map season → [{ key, name, pos, rating, nation }], fit, teams, games, seasons, fielded: Map nation|season →
 * { strength, gap, share, fields } }`.
 */
export function nationModel({ facts, pools, perPoint, floor = MODEL.floor, model = MODEL }) {
  const keysOf = key => {
    const p = facts.players[key];
    return p ? [...(p.hdbId ? [`hdb:${p.hdbId}`] : []), ...(p.nhlId ? [`nhl:${p.nhlId}`] : [])] : [];
  };
  const { teams, games, same } = tournamentTeams(facts, pools, keysOf);
  const seasons = nationSeasons(facts, teams, same);
  const profiles = new Map();
  for (const team of teams) {
    if (profiles.has(team.season)) continue;
    const from = ratingSeasonOf(team.season, pools);
    if (from == null) throw new Error(`No NHL season for the tournaments of ${team.season}`);
    profiles.set(team.season, depthProfile(pools.get(from)));
  }
  const fit = fitLevels({ teams, games, seasons, profiles, perPoint, model });
  // A nation-season's strength: the best its teams of the season played at; its gap: the least it fell short of the
  // strongest team at any of its tournaments that season (a best-on-best event's stars and a World Championship's each
  // measured against their own).
  const strongest = new Map();
  teams.forEach((team, i) => strongest.set(team.tournament, Math.max(strongest.get(team.tournament) ?? -Infinity, fit.strengths[i])));
  // Each team's share of the points of its games against the teams within the floor of its tournament's strongest, a win
  // 1 and a level game (a shoot-out's too) a half.
  const within = i => strongest.get(teams[i].tournament) - fit.strengths[i] <= floor;
  const points = teams.map(() => [0, 0]);
  for (const g of games) {
    if (g.a == null || g.b == null) continue;
    const a = g.margin > 0 ? 1 : g.margin === 0 ? 0.5 : 0;
    if (within(g.b)) { points[g.a][0] += a; points[g.a][1]++; }
    if (within(g.a)) { points[g.b][0] += 1 - a; points[g.b][1]++; }
  }
  const fielded = new Map();
  teams.forEach((team, i) => {
    if (team.nation == null) return;
    const id = `${team.nation}|${team.season}`;
    const was = fielded.get(id) ?? { strength: -Infinity, gap: Infinity, share: 0 };
    const strength = Math.max(was.strength, fit.strengths[i]), gap = Math.min(was.gap, strongest.get(team.tournament) - fit.strengths[i]);
    const share = Math.max(was.share, points[i][1] ? points[i][0] / points[i][1] : 0);
    fielded.set(id, { strength, gap, share, fields: gap <= floor || share >= 0.5 });
  });
  const extras = new Map();
  for (const [id, players] of Object.entries(seasons)) {
    const [nation, seasonText] = id.split('|');
    const season = Number(seasonText);
    if (nation === CANADA.nation || !pools.has(season) || !fielded.get(id)?.fields) continue;
    const level = fit.levels.get(id), profile = profiles.get(season);
    // A player the season's NHL has, for this nation or another (Alexei Zhitnik, a King born in Kyiv in 1993/94, picked by
    // Russia's window from the Unified Team of 1992), is that player: no extra. Linked as a roster entry is (linkOf), and
    // any NHL player of this nation's of his folded name too, whatever the rosters' key.
    const index = poolIndex(pools.get(season));
    const nhlNames = new Set(pools.get(season).filter(p => p.nation === nation).map(p => foldName(p.name)));
    const beyond = p => !nhlNames.has(foldName(p.name)) && !linkOf({ keys: keysOf(p.key), name: p.name, pos: p.pos, nation }, index);
    const list = distinctNames(players.filter(beyond), facts).map(p => ({ key: p.key, name: p.name, pos: p.pos, nation,
      rating: Math.max(1, Math.min(99, Math.round(level + offsetAt(profile[p.group], p.rank)))) }));
    if (!extras.has(season)) extras.set(season, []);
    extras.get(season).push(...list);
  }
  return { extras, fit, teams, games, seasons, fielded };
}

// Women's football's squad seasons (docs/design/womens-football.md, "Squad seasons"): every season from the first
// women's Euro whose squads Wikipedia lists to the last before EA rated women, its nations and clubs computed from the
// squads of the tournaments around it, in the data set format the game loads (src/engine/footballSets.js, kind 'wsq').
//
// A nation's pool is every player named to its squads at the tournaments within two seasons of the season, each with a
// figure: her share of her team's minutes at each such tournament (where a source gives them; half a share where none
// does), weighed by half for each season away. Its XI is the computed tournament seasons' shape (GK 1, DF 4, MF 4, FW 2,
// the highest figures first), rated from the nation's Elo on the season's day by their line and profile; every other
// player of the pool is rated below the XI by the bench profile, her place among the rest by figure. A nation fields
// where its strength reaches the floor or it played the season's World Cup or Olympic tournament, with eleven players
// and a goalkeeper; a club where eleven of the season's rated players played for it, by the squad nearest the season.
// No I/O: scripts/build-womens-squad-seasons.mjs reads the committed facts and the manifest, and writes the files.
// Nothing is invented: every player is one a squad names, and her rating follows from her nation's Elo and the rule.
import { HISTORIC_NATIONS, NATIONS, selectLineup } from '../../src/data/teams.js';
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import { namesOfTheDay } from '../../src/data/namesOfTheDay.js';
import {
  FOOTBALL_SET_FORMAT, MIN_PLAYING_AGE, NO_TEAM, contentHash, dayNationResolver, identitiesFor, nationResolver, serializeFootballSet,
  territoryFor,
} from '../../src/data/footballSetBuild.js';
import { pickFootballSquad } from '../../src/data/footballSquad.js';
import { colourFor, makeCode } from './club-identity.mjs';
import { elevenRatings, seasonOfYear, strengthOf } from './world-cup-seasons.mjs';
import { wikiTitle } from './world-cup-facts.mjs';

export const ATTRIBUTION_FILE = 'public/womens-football/ATTRIBUTION-squads.txt';
export const SQUAD_SOURCE = 'squads';
export const SET_PREFIX = 'wsq-';
const ROLES = ['GK', 'DF', 'MF', 'FW'];
const round2 = x => Math.round(x * 100) / 100;
const round3 = x => Math.round(x * 1000) / 1000;
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const plus = x => (x > 0 ? `+${x.toFixed(1)}` : x === 0 ? '0.0' : `−${(-x).toFixed(1)}`);
// Scoreboard codes are three plain capitals: "Rosengård" makes ROS.
const ascii = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^ -~]/g, '');

/** A player's key across pages: her article, else her team and name. */
const personKey = (team, row) => (row[3] ? `wp:${row[3]}` : `nm:${team}|${row[2]}`);
const PLAYER = { shirt: 0, position: 1, name: 2, title: 3, born: 4, caps: 5, goals: 6, club: 7, table: 8 };

/**
 * The minutes a source gives for a tournament's players: from a computed tournament season's facts (or the 2019 World
 * Cup's), `{ tournament key → { share: Map(person key → share of her team's most), awards: Map(person key → [award]),
 * teams: Set(team) } }`. A share is her minutes over the most any of her team played (starts over the most starts where
 * a source gives no minutes, the 1996 Olympic tournament's); a squad player missing from the facts never played.
 */
export function tournamentUsage(facts, keyOf) {
  const out = {};
  for (const [key, f] of Object.entries(facts)) {
    const share = new Map(), awards = new Map(), teams = new Set();
    for (const nation of f.nations) {
      const value = p => (p.minutes ?? p.starts ?? 0);
      const most = Math.max(...nation.squad.map(value), 1);
      teams.add(keyOf(nation.team));
      for (const p of nation.squad) {
        const title = p.wikipedia ? wikiTitle(p.wikipedia) : null;
        const k = title ? `wp:${title}` : `nm:${keyOf(nation.team)}|${p.name}`;
        share.set(k, value(p) / most);
        if (p.awards?.length) awards.set(k, p.awards);
      }
    }
    out[key] = { share, awards, teams };
  }
  return out;
}

const foldName = name => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * One key for each player named two ways (an article and its redirect, "Martina Voss" and "Martina Voss-Tecklenburg";
 * a name with and without its accents): keys of one team and one date of birth whose names fold alike are one player,
 * and so are the pairs `same` lists (`[[key, key]]`: a married name, a nickname). Twins share a team and a day, never a
 * name. The key kept is an article's, then the one of the most squads, then the later, then the first in text order.
 * → Map(key → the player's key), for every key named another way
 */
export function samePeople(tournaments, same = []) {
  const parent = new Map(), stats = new Map(), groups = new Map();
  const find = key => { while (parent.get(key) !== key) key = parent.get(key); return key; };
  const add = key => { if (!parent.has(key)) parent.set(key, key); };
  const union = (a, b) => { add(a); add(b); const [x, y] = [find(a), find(b)]; if (x !== y) parent.set(y, x); };
  for (const t of tournaments) {
    for (const team of t.teams) {
      for (const row of team.players) {
        const key = personKey(team.results, row);
        const held = stats.get(key) ?? { squads: 0, latest: '' };
        stats.set(key, { squads: held.squads + 1, latest: t.start > held.latest ? t.start : held.latest });
        if (!row[PLAYER.born]) continue;
        const group = `${team.results}|${row[PLAYER.born]}|${foldName(row[PLAYER.name])}`;
        if (!groups.has(group)) groups.set(group, new Set());
        groups.get(group).add(key);
      }
    }
  }
  for (const keys of groups.values()) { const [first, ...rest] = keys; add(first); for (const key of rest) union(first, key); }
  for (const [a, b] of same) {
    if (!stats.has(a) || !stats.has(b)) throw new Error(`people.same names ${stats.has(a) ? b : a}, which no squad has`);
    union(a, b);
  }
  const members = new Map();
  for (const key of parent.keys()) {
    const root = find(key);
    if (!members.has(root)) members.set(root, []);
    members.get(root).push(key);
  }
  const keep = (a, b) => (b.startsWith('wp:') - a.startsWith('wp:')) || stats.get(b).squads - stats.get(a).squads
    || byText(stats.get(b).latest, stats.get(a).latest) || byText(a, b);
  const out = new Map();
  for (const keys of members.values()) {
    if (keys.length < 2) continue;
    const kept = keys.slice().sort(keep)[0];
    for (const key of keys) if (key !== kept) out.set(key, kept);
  }
  return out;
}

/** The weight of a tournament `away` seasons from the season: `decay` for each. */
export const weightOf = (away, decay) => decay ** Math.abs(away);

/** Whether a player born on `born` (YYYY-MM-DD, or '') is younger than MIN_PLAYING_AGE on `day`. */
const tooYoung = (born, day) => !!born && born > `${Number(day.slice(0, 4)) - MIN_PLAYING_AGE}${day.slice(4)}`;

/**
 * The season's pools, by results team: every player of each team's squads at the tournaments within `window` seasons,
 * `{ key, name, title, born, positions, team, figure, caps, goals, awards, squads: [tournament key], clubs: [[away, day, club]] }`.
 * `people` (samePeople's) gives each player one key; her minutes are looked up by the key of each page. A player younger
 * than MIN_PLAYING_AGE on `day` is left out. A team of `merge` (Great Britain) has no pool of its own:
 * its squads count for each player's own team among those it names, where she has a squad of it in the window, and
 * are dropped where she has none. A player named for two teams (a switch of nation) stays in the one where her figure is
 * higher, then her later squad's.
 */
export function seasonPools(tournaments, usage, year, { window, decay, unknownShare, awards: awardWeights }, { day, merge = {}, people = new Map() } = {}) {
  const players = new Map();
  for (const t of tournaments) {
    const away = t.season - year;
    if (Math.abs(away) > window) continue;
    const w = weightOf(away, decay), used = usage[t.key];
    for (const team of t.teams) {
      for (const row of team.players) {
        if (day && tooYoung(row[PLAYER.born], day)) continue;
        const pageKey = personKey(team.results, row), key = people.get(pageKey) ?? pageKey;
        const pk = `${key}#${team.results}`;
        if (!players.has(pk)) {
          players.set(pk, { key, team: team.results, name: row[PLAYER.name], title: row[PLAYER.title], born: row[PLAYER.born],
            positions: new Map(), figure: 0, caps: null, capsDay: '', goals: 0, awards: 0, squads: [], clubs: [], latest: '' });
        }
        const p = players.get(pk);
        const share = used ? (used.share.get(pageKey) ?? used.share.get(key) ?? (used.teams.has(team.results) ? 0 : unknownShare)) : unknownShare;
        p.figure += w * share;
        if (row[PLAYER.position]) p.positions.set(row[PLAYER.position], (p.positions.get(row[PLAYER.position]) ?? 0) + w);
        if (row[PLAYER.caps] != null && t.start >= p.capsDay) { p.caps = row[PLAYER.caps]; p.capsDay = t.start; }
        if (t.start >= p.latest) {
          p.latest = t.start;
          p.name = row[PLAYER.name];
          if (row[PLAYER.born]) p.born = row[PLAYER.born];
        }
        if (row[PLAYER.goals] != null) p.goals = Math.max(p.goals, row[PLAYER.goals]);
        for (const award of used?.awards.get(pageKey) ?? used?.awards.get(key) ?? []) p.awards += w * (awardWeights[award] ?? 0);
        p.squads.push(t.key);
        if (row[PLAYER.club]) p.clubs.push([away, t.start, row[PLAYER.club]]);
      }
    }
  }
  // A merged team's squads count for her own team's pool, where she has one.
  for (const [pk, p] of [...players]) {
    const into = merge[p.team];
    if (!into) continue;
    players.delete(pk);
    const own = into.map(team => players.get(`${p.key}#${team}`)).find(Boolean);
    if (!own) continue;
    own.figure += p.figure;
    for (const [position, w] of p.positions) own.positions.set(position, (own.positions.get(position) ?? 0) + w);
    own.awards += p.awards;
    own.goals = Math.max(own.goals, p.goals);
    own.squads.push(...p.squads);
    own.clubs.push(...p.clubs);
    if (p.capsDay > own.capsDay) { own.caps = p.caps; own.capsDay = p.capsDay; }
  }
  // One team per player: where her figure is higher (then her later squad).
  const best = new Map();
  for (const p of players.values()) {
    const held = best.get(p.key);
    if (!held || p.figure > held.figure || (p.figure === held.figure && p.latest > held.latest)) best.set(p.key, p);
  }
  const pools = new Map();
  for (const p of [...best.values()].sort((a, b) => byText(a.key, b.key))) {
    // Her position: the one her squads name most (weighed as the figure), then in the XI's order.
    const positions = [...p.positions].sort((a, b) => b[1] - a[1] || ROLES.indexOf(a[0]) - ROLES.indexOf(b[0])).map(([pos]) => pos);
    if (!positions.length) continue;
    const entry = { ...p, positions, figure: round3(p.figure), awards: round3(p.awards), squads: [...new Set(p.squads)].sort() };
    if (!pools.has(p.team)) pools.set(p.team, []);
    pools.get(p.team).push(entry);
  }
  return pools;
}

const byFigure = (a, b) => b.figure - a.figure || (b.caps ?? -1) - (a.caps ?? -1) || b.goals - a.goals || byText(a.key, b.key);

/**
 * The XI: for each role of `xi` the pool's players of that position, the highest figure first (then the most caps, then
 * the most goals); a role short of them takes the highest figures left, whatever their positions.
 * → { eleven: [{ ...player, role }], filled }
 */
export function pickSquadEleven(pool, xi) {
  const picked = [], taken = new Set();
  for (const [role, count] of Object.entries(xi)) {
    for (const player of pool.filter(p => p.positions[0] === role && !taken.has(p.key)).sort(byFigure).slice(0, count)) {
      picked.push({ ...player, role });
      taken.add(player.key);
    }
  }
  const short = Object.entries(xi).flatMap(([role, count]) => Array(count - picked.filter(p => p.role === role).length).fill(role));
  const filled = pool.filter(p => !taken.has(p.key)).sort(byFigure).slice(0, short.length).map((player, i) => ({ ...player, role: short[i] }));
  return { eleven: [...picked, ...filled], filled };
}

/** The XI strongest first: tournament awards (weighed as the figure), then caps, then the figure. */
export const orderSquadEleven = eleven => eleven.slice().sort((a, b) => b.awards - a.awards || (b.caps ?? -1) - (a.caps ?? -1) || byFigure(a, b));

/** The bench's ratings: the k-th player outside the XI (by figure) T + B_k, the profile's last value past its end. */
export const benchRating = (T, k, bench) => Math.max(1, Math.min(99, Math.round(T + bench[Math.min(k, bench.length) - 1])));

/**
 * Every rated player of the season, by person key: `{ team, T, teamElo, rating, position, xiRank | benchRank, player }`,
 * the XI's by the profile, the rest by the bench profile; and each team's `{ team, T, teamElo, pool, eleven, filled,
 * short }`. A team with no Elo of the season rates no one, nor does one short of eleven players or of a goalkeeper
 * (`short`): its XI would need a player no squad names.
 */
export function ratePools(pools, elo, manifest) {
  const { xi, profile, bench } = manifest.method;
  const rated = new Map(), teams = new Map();
  for (const [team, pool] of pools) {
    const teamElo = elo.teams[team]?.[0];
    if (teamElo == null) continue;
    const T = strengthOf(teamElo, elo.best[1], manifest.strength);
    if (pool.length < 11 || !pool.some(p => p.positions[0] === 'GK')) {
      teams.set(team, { team, T, teamElo, pool, eleven: [], filled: [], short: true });
      continue;
    }
    const picked = pickSquadEleven(pool, xi);
    const ratings = elevenRatings(T, profile);
    const eleven = orderSquadEleven(picked.eleven).map((p, k) => ({ ...p, rating: ratings[k], xiRank: k + 1 }));
    const inXI = new Set(eleven.map(p => p.key));
    for (const p of eleven) rated.set(p.key, { team, T, teamElo, rating: p.rating, position: p.role, xiRank: p.xiRank, player: p });
    pool.filter(p => !inXI.has(p.key)).sort(byFigure)
      .forEach((p, i) => rated.set(p.key, { team, T, teamElo, rating: benchRating(T, i + 1, bench), position: p.positions[0], benchRank: i + 1, player: p }));
    teams.set(team, { team, T, teamElo, pool, eleven, filled: picked.filled, short: false });
  }
  return { rated, teams };
}

/**
 * A player's club in the season: the club of her squad nearest the season's middle (31 December of its first year)
 * among those within a season of it, the later where two are as near; null where none names one, or names none
 * (`none`: "Free agent", a federation, a country). `aliases` maps a club's article (or name|flag) to its key.
 * → { key, name, title, flag } or null
 */
export function clubOf(player, year, { none = [], aliases = {} } = {}) {
  const middle = Date.parse(`${year - 1}-12-31`);
  const near = player.clubs.filter(([away]) => Math.abs(away) <= 1)
    .map(([away, day, club]) => ({ gap: Math.abs(Date.parse(day) - middle), day, club }))
    .sort((a, b) => a.gap - b.gap || byText(b.day, a.day));
  if (!near.length) return null;
  const [name, title, flag] = near[0].club;
  const raw = title ?? `${name}|${flag ?? ''}`;
  if (none.some(pattern => new RegExp(pattern, 'i').test(title ?? name))) return null;
  return { key: aliases[raw] ?? raw, name, title, flag };
}

/** The game nation a club cell's flag names ("the Czech Republic", "Belgium (civil)"), or null. */
export function flagNation(flag, resolve) {
  if (!flag) return null;
  const id = resolve(String(flag).replace(/^the /, '').replace(/\s*\([^)]*\)\s*$/, '').trim());
  return id && id !== NO_TEAM ? id : null;
}

/** A club's name in season `year`: the last of its `names` ([through year, name]) that reaches it, else its `name`. */
export const clubNameIn = (club, year) => (club.names ?? []).find(([through]) => year <= through)?.[1] ?? club.name;

/** The rule as a season's source names it. */
export function conversionText(manifest, elo) {
  const { best, perHundredElo } = manifest.strength;
  const { window, decay, unknownShare, xi, profile, bench } = manifest.method;
  const roles = Object.entries(xi).map(([role, count]) => `${count} ${role}`).join(', ');
  return `T = ${best} − ${perHundredElo} × (E_best − E) / 100, E the nation's Elo on ${elo.date} and E_best the best of the teams `
    + `active in the four years before (${elo.best[0]}, ${elo.best[1]}); each player's figure the sum over her squads within ${window} `
    + `seasons of ${decay}^seasons away × her share of her team's most minutes there (${unknownShare} where no source gives them); `
    + `the XI (${roles}, the highest figures) ordered by awards, caps and figure, its k-th player T + D_k, D = ${profile.map(plus).join(', ')}, `
    + `rounded so the XI sums to round(11 × T); the k-th of the rest by figure T + B_k, B = ${bench.map(plus).join(', ')}`;
}

/**
 * Build one season. `inputs`: `{ tournaments, usage, elo, results, people }` (every tournament's squads, tournamentUsage's
 * minutes, the season's Elo from elo.json, the results the Elo is computed from as the tournament manifest names them,
 * and samePeople's keys). Each team plays as the game nation its name resolves to in that year; a name that resolves to none stops the
 * build unless the manifest lists it as having no team, and so does one that would play as a federation of the day
 * under a name namesOfTheDay.js does not give women's football. Territory is the year's, every nation it does not
 * field inactive.
 * → { doc, text, audit }
 */
export function buildSquadSeason(year, { tournaments, usage, elo, results, people }, manifest, { federations = FOOTBALL_FEDERATIONS } = {}) {
  const id = `${SET_PREFIX}${year}`, season = seasonOfYear(year);
  const { nations: nationRules, clubs: clubRules } = manifest;
  const resolveName = nationResolver({ aliases: nationRules.aliases, noTeam: nationRules.noTeam });
  const resolve = dayNationResolver(resolveName, federations, year);
  const plain = territoryFor(federations, year);
  const pools = seasonPools(tournaments, usage, year, manifest.method, { day: elo.date, merge: nationRules.merge, people });
  const { rated, teams } = ratePools(pools, elo, manifest);
  // The season's World Cup and Olympic tournaments' sides, which field whatever their strength.
  const finalists = new Set(tournaments.filter(t => t.season === year && t.kind === 'world').flatMap(t => t.teams.map(team => team.results)));

  const fieldedBy = new Map(), dropped = [];
  for (const entry of [...teams.values()].sort((a, b) => b.T - a.T || byText(a.team, b.team))) {
    const nation = resolve(entry.team);
    const why = nation == null ? 'no game nation' : nation === NO_TEAM ? 'no team on the map'
      : Object.hasOwn(plain.merged, nation) || plain.inactive.includes(nation) ? 'no federation of its own'
        : entry.short ? `short: ${entry.pool.length} players${entry.pool.some(p => p.positions[0] === 'GK') ? '' : ', no goalkeeper'}`
          : entry.T < nationRules.floor && !finalists.has(entry.team) ? `below the floor (${round2(entry.T)})`
            : fieldedBy.has(nation) ? `${NATIONS[nation][0]} already fields ${fieldedBy.get(nation).team}` : null;
    if (nation == null) throw new Error(`${id}: ${entry.team} is no game nation; add it to the manifest's nations.aliases or nations.noTeam`);
    if (why) { dropped.push({ team: entry.team, T: round2(entry.T), why }); continue; }
    fieldedBy.set(nation, entry);
  }
  const fields = nation => fieldedBy.has(nation);
  // The year's territory, and every other nation inactive: a women's season fields only the nations it lists.
  const ofYear = territoryFor(federations, year, { fields });
  const territory = { merged: ofYear.merged, inactive: [...new Set([...ofYear.inactive, ...Object.keys(NATIONS)
    .filter(nation => !fields(nation) && !Object.hasOwn(ofYear.merged, nation) && !HISTORIC_NATIONS.includes(nation))])].sort(byText) };
  const ofTheDay = identitiesFor(federations, year, { fields });
  // A federation of the day (West Germany to 1990) plays under the name the game gives women's football that year
  // (src/data/namesOfTheDay.js): the file names none of its own.
  const named = namesOfTheDay('womens-football', year);
  for (const [holder, identity] of Object.entries(ofTheDay)) {
    if (named[holder]?.name !== identity.name) throw new Error(`${id}: ${NATIONS[holder][0]} would play as ${identity.name}, a name of the day namesOfTheDay.js does not give women's football`);
  }
  const edition = `${season} squads, computed`;
  const sourceOf = (r, extra = {}) => {
    const p = r.player;
    return {
      id: p.title ? `wp:${p.title}` : `sq:${p.team}|${p.name}`, source: SQUAD_SOURCE, edition, snapshotDate: elo.date,
      ...(p.title ? { url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}` } : {}),
      team: p.team, teamElo: r.teamElo, figure: p.figure, squads: p.squads.length,
      ...(r.xiRank ? { xiRank: r.xiRank } : { benchRank: r.benchRank }),
      ...(p.caps != null ? { caps: p.caps } : {}), ...(p.awards ? { awardPoints: p.awards } : {}),
      ...extra, ...(p.born ? { dateOfBirth: p.born } : {}),
    };
  };

  const nations = {}, nationAudit = [];
  for (const nation of Object.keys(NATIONS).filter(fields)) {
    const entry = fieldedBy.get(nation);
    const players = entry.eleven.map(p => [p.name, p.role, p.rating, sourceOf(rated.get(p.key))]);
    if (new Set(players.map(([name]) => name)).size !== players.length) throw new Error(`${id} ${entry.team}: two players of the XI share a name`);
    const lineup = selectLineup({ sport: 'womens-football', squad: players.map(([name, pos, rating]) => ({ name, pos, rating })) });
    nations[nation] = [Math.round(lineup.rating), entry.pool.length, players];
    nationAudit.push({
      id: nation, name: NATIONS[nation][0], team: entry.team, elo: entry.teamElo, T: round2(entry.T), strength: nations[nation][0],
      pool: entry.pool.length, finalist: finalists.has(entry.team),
      outOfPosition: lineup.slots.filter(slot => slot.outOfPosition).map(slot => `${slot.player.name} (${slot.player.pos} as ${slot.position})`),
      filled: entry.filled.map(p => `${p.name} (${p.positions[0]} as ${p.role})`),
      eleven: entry.eleven.map(p => `${p.name} ${p.role} ${p.rating} f${p.figure}${p.caps != null ? ` ${p.caps}c` : ''}`),
    });
  }

  // ---------- the clubs ----------
  const resolveFlag = flag => flagNation(flag, resolveName);
  const byClub = new Map();
  for (const r of rated.values()) {
    const club = clubOf(r.player, year, clubRules);
    if (!club) continue;
    if (!byClub.has(club.key)) byClub.set(club.key, { key: club.key, articles: new Set(), flags: new Set(), players: [] });
    const held = byClub.get(club.key);
    held.articles.add(club.title ?? `${club.name}|${club.flag ?? ''}`);
    held.flags.add(club.flag ?? '');
    held.players.push(r);
  }
  // A club of two articles (Arsenal L.F.C., Arsenal W.F.C.) is one club, its players together (clubs.aliases).
  const candidates = [], excluded = [];
  for (const club of [...byClub.values()].filter(c => c.players.length >= clubRules.least).sort((a, b) => b.players.length - a.players.length || byText(a.key, b.key))) {
    const record = Object.hasOwn(clubRules.ids, club.key) ? clubRules.ids[club.key] : null;
    if (!record) {
      const european = [...club.flags].some(flag => { const nation = resolveFlag(flag); return nation && NATIONS[nation][2] === 'UEFA'; });
      if (european) throw new Error(`${season}: ${club.key} (${club.players.length} rated players) has no game club; add it to the manifest's clubs.aliases and clubs.ids, or to clubs.none`);
      excluded.push({ club: club.key, flag: [...club.flags].join('/'), players: club.players.length });
      continue;
    }
    candidates.push({ id: club.key, record, articles: [...club.articles].sort(), players: club.players });
  }
  const codes = new Set();
  let clubs = candidates.map(club => {
    const name = clubNameIn(club.record, year);
    const pool = club.players.map(r => ({ r, rating: r.rating, positions: [r.position], sourceInfo: { id: r.player.title ? `wp:${r.player.title}` : `sq:${r.player.team}|${r.player.name}` } }));
    const squad = pickFootballSquad(pool);
    return { club, name, pool, squad, str: Math.round(squad.reduce((sum, p) => sum + p.rating, 0) / squad.length) };
  }).sort((a, b) => b.str - a.str || byText(a.name, b.name)).map(({ club, name, pool, squad, str }) => ({
    doc: { id: club.id, name, code: makeCode(ascii(name), codes), league: club.record.league, country: club.record.country, col: colourFor(club.id), str,
      squad: squad.map(p => [p.r.player.name, p.r.position, p.rating, sourceOf(p.r, { club: name })]) },
    audit: { id: club.id, name, articles: club.articles, players: pool.length, str, goalkeeper: squad.some(p => p.positions[0] === 'GK'),
      nations: [...new Set(pool.map(p => p.r.team))].sort() },
  }));
  const fewClubs = clubs.length < clubRules.minClubs;
  const clubAudit = clubs.map(club => club.audit);
  clubs = fewClubs ? [] : clubs.map(club => club.doc);
  for (const club of clubs) {
    if (new Set(club.squad.map(([name]) => name)).size !== club.squad.length) throw new Error(`${season} ${club.name}: two players share a name`);
  }

  const xi = Object.values(nations).flatMap(([, , players]) => players);
  const meanOf = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const coverage = {
    players: new Set([...xi, ...clubs.flatMap(club => club.squad)].map(([, , , source]) => source.id)).size,
    nations: nationAudit.length, completeXIs: nationAudit.filter(entry => !entry.outOfPosition.length).length,
    clubs: clubs.length, leagues: new Set(clubs.map(club => club.league)).size,
  };
  const used = tournaments.filter(t => Math.abs(t.season - year) <= manifest.method.window).sort((a, b) => byText(a.start, b.start) || byText(a.key, b.key));
  const nearest = used.slice().sort((a, b) => Math.abs(a.season - year) - Math.abs(b.season - year) || (a.kind === 'world' ? -1 : 0) - (b.kind === 'world' ? -1 : 0) || byText(b.start, a.start))[0];
  const doc = {
    format: FOOTBALL_SET_FORMAT, kind: 'wsq', id, version: '', year, season, label: `Computed · ${season} squads`, local: false,
    source: {
      provider: 'Computed', edition, method: 'computed', computed: true, snapshotDate: elo.date, retrieved: manifest.retrieved,
      url: `https://en.wikipedia.org/w/index.php?oldid=${nearest.revision}`, rawScale: 'Elo', conversion: conversionText(manifest, elo),
      licence: manifest.licence, attribution: ATTRIBUTION_FILE,
      results: { name: results.name, commit: results.commit, licence: results.licence },
      wikipedia: Object.fromEntries(used.map(t => [t.title, t.revision])),
    },
    nations, clubs, territory, coverage,
  };
  doc.version = `${doc.id}-${contentHash(doc)}`;
  const audit = {
    id, version: doc.version, season, elo: { date: elo.date, best: elo.best }, tournaments: used.map(t => t.key),
    teamShare: (() => {
      const all = nationAudit.flatMap(entry => nations[entry.id][2].map(([, , rating]) => ({ T: entry.T, rating })));
      if (!all.length) return null;
      const teamVariance = meanOf(all.map(x => x.T ** 2)) - meanOf(all.map(x => x.T)) ** 2;
      return round2(teamVariance / (teamVariance + meanOf(all.map(x => (x.rating - x.T) ** 2))));
    })(),
    merged: Object.keys(territory.merged).length, inactive: territory.inactive.length,
    nations: nationAudit.sort((a, b) => b.T - a.T || byText(a.id, b.id)), dropped,
    clubs: clubAudit, ...(fewClubs && clubAudit.length ? { clubsLeftOut: `${clubAudit.length} clubs, fewer than ${clubRules.minClubs}` } : {}),
    outsideEurope: excluded,
  };
  return { doc, text: serializeFootballSet(doc), audit };
}

/**
 * public/womens-football/ATTRIBUTION-squads.txt: the licence of the season files and the credits the CC BY-SA 4.0 data
 * asks for (author, notice, licence and source links, the changes made), naming every season's version and every
 * Wikipedia revision read.
 */
export function attributionText(manifest, docs, tournamentManifest) {
  const { wikipedia } = manifest.sources;
  const { worldCup, results } = tournamentManifest.sources;
  const pages = wikipedia.pages.map(page => `    ${page.title}, revision ${page.revision} (https://en.wikipedia.org/w/index.php?oldid=${page.revision})`).join('\n');
  return `Computed women's football seasons from the tournaments' squads (public/womens-football/wsq-<year>.json)
Generated by scripts/build-womens-squad-seasons.mjs; do not edit.

Seasons: ${docs.map(doc => doc.version).join(', ')}

These files are licensed under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0,
${wikipedia.licenceUrl}), as the data they are derived from asks.
Their ratings are computed by this project, not a game's: each nation's strength from its Elo on the season's day, its
eleven the players of its squads around the season who played the most, and each club's players those internationals
whose squads name it (docs/design/womens-football.md, "Squad seasons"; scripts/data/womens-squad-seasons.json).

${wikipedia.name}, by its contributors, ${wikipedia.licence} (${wikipedia.licenceUrl})
  The squads of the women's World Cups, Olympic tournaments, continental championships and invitational tournaments:
${pages}
  Changes: each squad's players, positions, dates of birth, caps, goals, clubs and articles kept; the squads around each
  season summed into a figure per player, reduced to each nation's eleven and each club's, and given a computed rating.

${worldCup.name}
  ${worldCup.notice}
  ${worldCup.url} (commit ${worldCup.commit})
  Licence: ${worldCup.licence} (${worldCup.licenceUrl})
  Used: the minutes each player played at the women's World Cups of 1991, 1995, 2003 to 2015 and 2019, and their awards.
  The minutes at the Olympic tournaments of 1996, 2004, 2008 and 2012 come from the computed tournament seasons' sources,
  credited in public/womens-football/ATTRIBUTION-computed.txt.

${results.name}
  ${results.url} (commit ${results.commit}), ${results.licence}
  Used: every women's full international in it, rated by the World Football Elo formula eloratings.net publishes.
`;
}

// League of Legends' clubs (docs/design/league-of-legends.md, "Clubs"): the teams of each year's first-tier leagues, read off
// the same series the players' Elo is (gol.gg's series pages, or each tournament's line-ups worked out from its two lists),
// each with the players who played for it that year; the strongest CLUB_COUNT of them a season's clubs, each under its org
// (scripts/data/league-of-legends-orgs.json) and at its org's home (scripts/data/esports-org-homes.json).
import { selectLineup } from '../../src/data/teams.js';
import { mostOf } from './esports-elo.mjs';
import { homeOf } from './esports-homes.mjs';
import { ROLES, SPORT, TEAM_SIZE } from './league-of-legends.mjs';

/** A season's clubs: its strongest this many first-tier teams, as the other esports' (the Elite 32 of football's maps). */
export const CLUB_COUNT = 32;

/**
 * The circuits whose first division is a league of the world stage, one that sends its champion to the World Championship
 * or to its qualifiers: Korea's, China's, Europe's (the LEC, the EU LCS before it; gol.gg's EUW, not the NLC), North
 * America's, the Pacific's (Chinese Taipei's LMS, then the PCS and the LCP), Vietnam's, Brazil's, Japan's, Turkey's, the
 * CIS's, Oceania's and Latin America's (the LLA, the LLN and CLS before it, the LTA's South conference). Europe's national
 * leagues (the LFL, the Prime League, the Superliga…) and every second tier are not: their teams play below these. From
 * 2025 the Pacific's first division is the LCP alone, the PCS, the VCS and the LJL its second (clubCircuit).
 */
export const FIRST_TIER = Object.freeze(['KR', 'CN', 'EUW', 'NA', 'TW', 'PCS', 'VN', 'BR', 'JP', 'TR', 'CIS', 'OCE', 'LAT', 'LAN', 'LAS', 'LTA South']);
/** A team plays in a first-tier league if it played this many of its year's games there. */
export const LEAGUE_GAMES = 10;
/** A team's games of a year's second half count this many times its first half's: who played for it is its year's end's. */
export const SECOND_HALF = 2;
/** Each team's players kept in a snapshot: its most played. */
const KEPT_PLAYERS = 10;

/** The year the LCP began: the PCS, the VCS and the LJL its second division from then. */
export const LCP_FROM = 2025;

/**
 * A series' circuit as the clubs count it: its tournament's (scripts/lib/league-of-legends.mjs circuitOf), except that from
 * LCP_FROM gol.gg files the PCS, now the LCP's second division, under the LCP's circuit, and the VCS and the LJL, its
 * other feeders, under their own: each is a second tier then ('PCS-2', 'VN-2', 'JP-2').
 */
export function clubCircuit(series) {
  const { circuit } = series;
  if (Number(series.date.slice(0, 4)) < LCP_FROM) return circuit;
  if (circuit === 'PCS' && !/\bLCP\b/.test(series.tournament)) return 'PCS-2';
  return circuit === 'VN' || circuit === 'JP' ? `${circuit}-2` : circuit;
}

/** The league of a first-tier circuit in a year, by the name it went by then. */
export function leagueName(circuit, year) {
  switch (circuit) {
    case 'KR': return 'LCK';
    case 'CN': return 'LPL';
    case 'EUW': return year <= 2018 ? 'EU LCS' : 'LEC';
    case 'NA': return year <= 2018 ? 'NA LCS' : year === 2025 ? 'LTA North' : 'LCS';
    case 'TW': return 'LMS';
    case 'PCS': return year >= 2025 ? 'LCP' : 'PCS';
    case 'VN': return 'VCS';
    case 'BR': return 'CBLOL';
    case 'LTA South': return 'LTA South';
    case 'JP': return 'LJL';
    case 'TR': return 'TCL';
    case 'CIS': return 'LCL';
    case 'OCE': return year <= 2020 ? 'OPL' : 'LCO';
    case 'LAT': return 'LLA';
    case 'LAN': return 'LLN';
    case 'LAS': return 'CLS';
    default: return null;
  }
}

/**
 * Each team of `series` (those of a year: from `from` to `to`, of the tournaments `within` names, if given): its games and
 * wins, its games in each circuit, and each player's games for it (his share of each series it played, a second half's
 * SECOND_HALF times a first half's) and the role he played most for it. → Map(team name → { name, games, wins, circuits:
 * Map, players: Map(key → { games, weighted, roles: Map }) })
 */
export function teamsIn(series, { from, to, within = null }) {
  const half = `${from.slice(0, 4)}-07-01`;
  const teams = new Map();
  for (const one of series) {
    if (one.date < from || one.date > to || (within && !within.has(one.tournament))) continue;
    const weight = one.date >= half ? SECOND_HALF : 1;
    one.teams.forEach((name, s) => {
      if (!name) return;
      if (!teams.has(name)) teams.set(name, { name, games: 0, wins: 0, circuits: new Map(), players: new Map() });
      const team = teams.get(name);
      const games = one.games.length;
      team.games += games;
      team.wins += one.games.filter(game => game.winner === s + 1).length;
      const circuit = clubCircuit(one);
      team.circuits.set(circuit, (team.circuits.get(circuit) ?? 0) + games);
      // A side's players over the series: a series whose page is read lists each game's (the same five, or six with a
      // substitute who counts in every game); a worked-out one gives each player's share of the side's games.
      const counted = new Map();
      for (const game of one.games) for (const entry of game.sides[s]) counted.set(entry.key, entry);
      for (const entry of counted.values()) {
        const played = games * (entry.share ?? 1);
        if (!team.players.has(entry.key)) team.players.set(entry.key, { games: 0, weighted: 0, roles: new Map() });
        const player = team.players.get(entry.key);
        player.games += played;
        player.weighted += played * weight;
        if (entry.role) player.roles.set(entry.role, (player.roles.get(entry.role) ?? 0) + played);
      }
    });
  }
  return teams;
}

/** A team's first-tier league in a year: the circuit of FIRST_TIER it played most there, LEAGUE_GAMES or more; else null. */
export function leagueOf(team) {
  const circuit = mostOf(new Map([...team.circuits].filter(([c]) => FIRST_TIER.includes(c))));
  return circuit != null && team.circuits.get(circuit) >= LEAGUE_GAMES ? circuit : null;
}

const round1 = x => Math.round(x * 10) / 10;

/**
 * A year's first-tier teams as a snapshot keeps them: `[name, circuit, games, wins, [[key, games, weighted, role], …]]`, its
 * KEPT_PLAYERS most played (the weighted games), most games first; the teams by name.
 */
export function teamRows(teams) {
  return [...teams.values()].map(team => [team, leagueOf(team)]).filter(([, circuit]) => circuit)
    .map(([team, circuit]) => [team.name, circuit, team.games, team.wins,
      [...team.players].sort((a, b) => b[1].weighted - a[1].weighted || a[0].localeCompare(b[0])).slice(0, KEPT_PLAYERS)
        .map(([key, p]) => [key, round1(p.games), round1(p.weighted), mostOf(p.roles) ?? null])])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

/** A teams file's text: its header's fields, then one line a team, so a new sync's diff reads team by team. */
export const teamsText = (head, rows) => `{\n${Object.entries(head).map(([key, value]) => ` ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')},
 "teams": [\n${rows.map(row => `  ${JSON.stringify(row)}`).join(',\n')}\n ]\n}\n`;

/**
 * The org a team's name of a year is (scripts/data/league-of-legends-orgs.json: each org's `names`, gol.gg's name of a
 * year → { name?, code }), or null.
 */
export function orgOfName(orgs, name) {
  for (const [id, org] of Object.entries(orgs)) if (Object.hasOwn(org.names, name)) return id;
  return null;
}

/**
 * A season's clubs, strongest first: its first-tier teams (`teams`, teamRows' rows) gathered under their orgs (`orgs`: id →
 * { names, code?, codes? }; a team of no org stands alone, named as gol.gg names it), each player at the org he played most
 * for in the year (a second half's games counting SECOND_HALF times), his role the one he played most there. A club names its
 * most played player in each role, then its most played others, TEAM_SIZE in all, rated players only. A role none of its
 * players played most for it goes to its most played player whose season's role it is, of those its others' roles leave
 * twice over (PawN, KT Rolster's mid of 2017, read in its worked-out line-ups as a second top; Chovy, DragonX's of 2020, as a
 * second bot beside Deft); a club still short of a
 * role fields no team, as a nation needs each (Ninjas in Pyjamas of 2026, its supports Top Esports' for more of the year).
 * Its strength is the lineup's rating as the game picks it (selectLineup). `players`: Map(key →
 * playerOf's player, the season's rated). → [{ org, name, names, circuit, games, wins, str, squad, players: rated players of
 * it }]
 */
export function clubsOf(teams, players, orgs) {
  const clubs = new Map();
  for (const [name, circuit, games, wins, roster] of teams) {
    const org = orgOfName(orgs, name);
    const key = org ?? `?${name}`;
    if (!clubs.has(key)) clubs.set(key, { org, names: new Map(), circuits: new Map(), games: 0, wins: 0, roster: new Map() });
    const club = clubs.get(key);
    club.names.set(name, (club.names.get(name) ?? 0) + games);
    club.circuits.set(circuit, (club.circuits.get(circuit) ?? 0) + games);
    club.games += games;
    club.wins += wins;
    for (const [player, played, weighted, role] of roster) {
      const kept = club.roster.get(player) ?? { games: 0, weighted: 0, roles: new Map() };
      kept.games += played;
      kept.weighted += weighted;
      if (role) kept.roles.set(role, (kept.roles.get(role) ?? 0) + played);
      club.roster.set(player, kept);
    }
  }
  // Each player plays for the club he played most for (his year's end's: a second half counts more).
  const home = new Map();
  for (const [key, club] of clubs) for (const [player, kept] of club.roster) {
    const best = home.get(player);
    if (!best || kept.weighted > best.weighted || (kept.weighted === best.weighted && key < best.club)) home.set(player, { club: key, weighted: kept.weighted });
  }
  const out = [];
  for (const [key, club] of clubs) {
    const own = [...club.roster].filter(([player]) => home.get(player).club === key && players.has(player))
      .map(([player, kept]) => ({ ...players.get(player), role: mostOf(kept.roles) ?? players.get(player).role, played: kept.weighted }))
      .sort((a, b) => b.played - a.played || b.elo - a.elo || a.name.localeCompare(b.name));
    if (own.length < 5) continue;
    for (const role of ROLES) {
      if (own.some(player => player.role === role)) continue;
      const twice = new Set(ROLES.filter(other => own.filter(player => player.role === other).length > 1));
      const switched = own.find(player => twice.has(player.role) && players.get(player.key)?.role === role);
      if (switched) switched.role = role;
    }
    const starters = ROLES.map(role => own.find(player => player.role === role)).filter(Boolean);
    if (starters.length < ROLES.length) continue;
    const rest = own.filter(player => !starters.includes(player));
    const squad = distinctNames([...starters, ...rest].slice(0, TEAM_SIZE));
    const str = selectLineup({ sport: SPORT, squad: squad.map(player => ({ name: player.name, pos: player.role ?? 'MID', rating: player.rating })) }).rating;
    out.push({ org: club.org, key, name: mostOf(club.names), names: [...club.names.keys()], circuit: mostOf(club.circuits), games: club.games, wins: club.wins,
      str, squad, players: own });
  }
  return out.sort((a, b) => b.str - a.str || b.wins / b.games - a.wins / a.games || a.name.localeCompare(b.name));
}

/**
 * A season's clubs as the game's files hold them, strongest first: the CLUB_COUNT strongest of clubsOf's, each `{ id:
 * 'lol-<org>', org, name, code, league, country, str, squad }`, its name and code those its org went by under the team's
 * name of the year (`orgs[org].names[name]`: { name?, code }), its country its org's home's. Each must have an org, a
 * name and code of the year and a home, or the build stops there. `tupleOf`: a squad player as the files hold him;
 * `colourOf(org)`: its colour; `builtIn`: the built-in season's, whose home is the org's of today (homeOf's null year).
 */
export function clubRows(clubs, { orgs, homes, year, tupleOf, colourOf, builtIn = false, count = CLUB_COUNT }) {
  const rows = [];
  const problems = [];
  for (const club of clubs.slice(0, count)) {
    if (!club.org) { problems.push(`${club.name} (${club.names.join(', ')}) has no org in scripts/data/league-of-legends-orgs.json`); continue; }
    const as = orgs[club.org].names[club.name];
    const home = homeOf(homes, club.org, SPORT, builtIn ? null : year);
    if (!as?.code) problems.push(`${club.org}: no code for ${club.name}`);
    if (!home) problems.push(`${club.org}: no home in scripts/data/esports-org-homes.json`);
    if (!as?.code || !home) continue;
    rows.push({ id: `lol-${club.org}`, org: club.org, name: as.name ?? club.name, code: as.code, league: leagueName(club.circuit, year),
      country: home.country, col: colourOf(club.org), str: club.str, squad: club.squad.map(tupleOf) });
  }
  const codes = new Map();
  for (const row of rows) {
    if (codes.has(row.code)) problems.push(`${year}: ${row.name} and ${codes.get(row.code)} share the code ${row.code}`);
    codes.set(row.code, row.name);
  }
  if (problems.length) throw new Error(`${year}'s clubs:\n  ${problems.join('\n  ')}`);
  return rows;
}

/** Two of a club's who go by one name: the second gets " II". */
function distinctNames(squad) {
  const seen = new Set();
  return squad.map(player => {
    const name = seen.has(player.name) ? `${player.name} II` : player.name;
    seen.add(player.name);
    return name === player.name ? player : { ...player, name };
  });
}

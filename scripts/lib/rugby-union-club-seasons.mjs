// Rugby union's earlier club seasons, 2021/22 to 2024/25 (docs/design/rugby-union-history.md, "The clubs"): the
// Premiership's, the Top 14's and the URC's clubs of each season, rated from RugbyPass's team sheets and match stats as the
// built-in season's are (scripts/lib/rugby-union.mjs seasonOf, `clubsOnly`), and each season's scoring solved so that its
// clubs score as its three leagues did. No I/O here.
//
// The snapshot (scripts/data/rugby-union-2021-25.json, node scripts/sync-rugby-union.mjs --earlier) holds every game of
// 2021/22, the first season RugbyPass holds team sheets for, to 2024/25. A season's window is the season and the two
// before it that the snapshot holds: 2021/22's is itself alone, 2022/23's two seasons, the rest three.
import { buildClub, hashStr, makeRng, teamEff } from '../../src/data/teams.js';
import { marginOfGap, rugbyUnionWith } from '../../src/sports/rugbyUnion.js';
import { WINDOW, perPointOf } from './computed-ratings.mjs';
import { LEAGUES, leagueClubsOf, realFigures, seasonOf, tupleOf } from './rugby-union.mjs';
import { rulesAt, solveScoring, teamsScoring } from './rugby-union-seasons.mjs';

const round = (x, digits = 2) => Math.round(x * 10 ** digits) / 10 ** digits;
/** A season's end year from its snapshot key ('2022/23' → 2023). */
export const yearOfKey = key => Number(key.slice(0, 4)) + 1;
/** The season's file id ('ru-2023' for 2022/23), as the nations' seasons are named. */
export const clubSeasonId = year => `ru-${year}`;

/**
 * Season `s` of the snapshot (0 its newest) as a snapshot of its own, as the built-in season's is read: the season and
 * the two before it that the snapshot holds, newest first, each game's season counted from it, and the players who took
 * the field that season for one of its three leagues' clubs (`leagueClubsOf`), each with his seasons of the window.
 */
export function windowOf(snapshot, s) {
  const keep = snapshot.seasons.map((_, k) => k).filter(k => k >= s && k < s + WINDOW.length);
  const games = snapshot.games.filter(row => keep.includes(row[1])).map(row => [row[0], row[1] - s, ...row.slice(2)]);
  const clubs = leagueClubsOf(games.filter(row => row[1] === 0), LEAGUES);
  const players = snapshot.players.filter(([, , rows]) => rows[s]?.[0].some(([team]) => clubs.has(team)))
    .map(([id, name, rows]) => [id, name, keep.map(k => rows[k])]);
  return { ...snapshot, seasons: keep.map(k => snapshot.seasons[k]), games,
    tryPlaces: snapshot.tryPlaces.filter(([k]) => keep.includes(k)).map(([k, competition, places]) => [k - s, competition, places]), players };
}

/**
 * The clubs' specs of season `year` (scripts/data/rugby-union-clubs.json): 2025/26's clubs and those of the earlier
 * seasons alone (`earlier.clubs`), each under its name of the day (`earlier.names`: the first entry whose `through`, the
 * last season's end year it was called so, is the season's or later).
 */
export function clubSpecsOf(file, year) {
  const specs = {};
  for (const [rpid, spec] of Object.entries({ ...file.clubs, ...file.earlier.clubs })) {
    const named = (file.earlier.names?.[rpid] ?? []).filter(entry => year <= entry.through).sort((a, b) => a.through - b.through)[0];
    specs[rpid] = { ...spec, ...(named ? { name: named.name } : {}) };
  }
  return specs;
}

/**
 * Where each of season `s`'s European clubs played (RugbyPass team id → { ground, home, at }): the ground it played most of
 * its league's home games at that season, the ground its spec names unless that venue is another place
 * (`earlier.grounds`, by RugbyPass's name for it: the Ospreys' Swansea.com Stadium, Leinster's RDS Arena). A venue's other
 * names (its sponsors') are the same place.
 */
export function groundsOf(snapshot, file, s) {
  const specs = clubSpecsOf(file, yearOfKey(snapshot.seasons[s]));
  const homes = new Map();
  for (const row of snapshot.games) {
    if (row[1] !== s || !LEAGUES.includes(row[2])) continue;
    const venues = homes.get(row[4]) ?? new Map();
    venues.set(row[8], (venues.get(row[8]) ?? 0) + 1);
    homes.set(row[4], venues);
  }
  const grounds = {};
  for (const [rpid, venues] of homes) {
    const spec = specs[rpid];
    if (!spec) throw new Error(`No club spec for ${snapshot.teams[rpid]?.[0]} (${rpid})`);
    if (spec.europe === false) continue;
    const venue = [...venues].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const other = file.earlier.grounds[venue];
    grounds[rpid] = { venue, ...(other ?? { ground: spec.ground, home: spec.home, at: spec.at }) };
  }
  return grounds;
}

/**
 * How `clubs` (the built clubs, the URC's South African sides among them) score under `sport`'s rules, every pairing of
 * two clubs of a league at a neutral venue at Balanced, about `games` games: a team a game, at full time.
 */
export function clubScoring(sport, clubs, { games = 8000, seed = 'ru clubs' } = {}) {
  const teams = clubs.map(club => buildClub({ ...club, squad: club.squad.map(tupleOf) }, sport));
  const pairs = [];
  for (let i = 0; i < clubs.length; i++) for (let j = 0; j < clubs.length; j++) if (i !== j && clubs[i].league === clubs[j].league) pairs.push([i, j]);
  return teamsScoring(sport, teams, { pairs, games, seed, eff: teams.map(teamEff) });
}

/** The engine's margin a point of strength under `rules`, as the built-in season measures it (6,000 games a gap). */
export const perPointUnder = (rules, seed) => perPointOf({ play: (delta, rng) => marginOfGap(delta, rng, rules), rng: makeRng(hashStr(seed)), games: 6000 });

/**
 * Season `s` of the snapshot (0 its newest): its clubs, rated and moved as the built-in season's (seasonOf `clubsOnly`),
 * then its scoring solved so its clubs score as its three leagues did (`realFigures`), and the clubs moved again at that
 * scoring's margin a point of strength, twice, as each solve changes it. `reliability`: the signals' reliabilities to read
 * a single season's window by (the next season's, measured between the two). → { year, clubs, players, left, report,
 * target, scoring, played }.
 */
export function clubSeasonOf(snapshot, file, s, { perPoint, reliability = null, rounds = 2 } = {}) {
  const window = windowOf(snapshot, s);
  const year = yearOfKey(window.seasons[0]);
  const id = clubSeasonId(year);
  const specs = clubSpecsOf(file, year);
  const real = realFigures(window)[0];
  const target = { games: real.games, points: real.pointsPerTeam, tries: real.triesPerTeam, conversions: real.conversionRate,
    penalties: real.penaltyGoalsPerTeam, drops: real.dropGoalsPerGame / 2 };
  let season = seasonOf(window, specs, { clubsOnly: true, perPoint, reliability });
  let scoring = null;
  for (let r = 0; r < rounds; r++) {
    scoring = solveScoring(id, year, target, sport => clubScoring(sport, season.clubs, { seed: id }));
    season = seasonOf(window, specs, { clubsOnly: true, perPoint: perPointUnder(rulesAt(id, year, scoring), `${id} clubs per point`), reliability });
  }
  const played = clubScoring(rugbyUnionWith(rulesAt(id, year, scoring)), season.clubs, { seed: `${id} check` });
  return { id, year, ...season, window: window.seasons, target, scoring, played: Object.fromEntries(Object.entries(played).map(([k, v]) => [k, round(v, 3)])) };
}

/** A squad player as a season file holds him: `[name, 'FL/N8', rating]`, and the goals he kicked that season where any. */
export const seasonTuple = p => [p.name, [p.pos, ...p.others].join('/'), p.rating, ...(p.goals ? [p.goals] : [])];

/** A season's signals' reliabilities, by position, as seasonOf's `reliability` takes them. */
const reliabilitiesOf = season => Object.fromEntries(Object.entries(season.report.groups).map(([pos, group]) => [pos, group.reliability]));

/**
 * The club seasons of `years` (end years) that the snapshot holds, each built by clubSeasonOf: the earliest the snapshot
 * holds, whose window is itself alone, so that no signal's hold from one season to the next can be read, at the
 * reliabilities of the season after it (read between the two). → Map end year → season.
 */
export function clubSeasonsOf(snapshot, file, years) {
  const held = snapshot.seasons.map(yearOfKey);
  const last = held.length - 1;
  const wanted = new Set(years.filter(year => held.includes(year)));
  if (wanted.has(held[last]) && last > 0) wanted.add(held[last - 1]);
  const built = new Map();
  for (let s = 0; s <= last; s++) {
    if (!wanted.has(held[s])) continue;
    const reliability = s === last && s > 0 ? reliabilitiesOf(built.get(held[s - 1])) : null;
    built.set(held[s], clubSeasonOf(snapshot, file, s, { reliability }));
  }
  return new Map([...built].filter(([year]) => years.includes(year)));
}

// A second player of one name in a squad is told apart by his position, never a number.
const POSITION_WORDS = Object.freeze({ PR: 'prop', HK: 'hooker', LK: 'lock', FL: 'flanker', N8: 'number eight', SH: 'scrum-half',
  FH: 'fly-half', CE: 'centre', WG: 'wing', FB: 'full-back' });

/**
 * A season's clubs as its file holds them, strongest first: the European ones (the URC's South African sides play their
 * league's games but on no map), each `{ id, name, code, league, country, col, str, squad }` as the built-in clubs are,
 * every player `[name, positions, rating]` or with his goals.
 */
export function clubEntriesOf(season, colourFor) {
  return season.clubs.filter(club => club.europe !== false).map(club => {
    const seen = new Set();
    const squad = club.squad.map(p => {
      const name = seen.has(p.name) ? `${p.name} (${POSITION_WORDS[p.pos] ?? 'another'})` : p.name;
      if (seen.has(name)) throw new Error(`${season.id}: two players named ${name} in ${club.name}'s squad`);
      seen.add(name);
      return seasonTuple({ ...p, name });
    });
    return { id: club.id, name: club.name, code: club.code, league: club.league, country: club.country, col: colourFor(club.id), str: club.str, squad };
  });
}

/** A season's clubs' audit: the window, the reliabilities, the move of each club to its results and the scoring. */
export function clubAuditOf(season) {
  const { report } = season;
  return {
    seasons: season.window,
    perPoint: round(report.perPoint, 4), scale: round(report.scale, 4), level: round(report.level), srs: {
      homeEdge: round(report.srs.homeEdge), sigma: round(report.srs.sigma), reliability: round(report.srs.reliability, 4) },
    reliability: Object.fromEntries(Object.entries(report.groups).map(([pos, group]) => [pos,
      Object.fromEntries(Object.entries(group.reliability).map(([key, r]) => [key, round(r, 3)]))])),
    clubs: season.clubs.map(club => {
      const move = report.moves[club.rpid];
      return `${club.name} (${club.league}${club.europe === false ? ', on no map' : ''}) ${club.str}: squad ${club.squad.length}`
        + `${club.crossing.length ? `, crossing ${club.crossing.join(' ')}` : ''}; SRS ${move.srs}, target ${move.target}, `
        + `move ${move.shift >= 0 ? '+' : ''}${move.shift}${move.plus ? ` (+1 for ${move.plus})` : ''}, ${move.before} → ${move.after}`;
    }),
    players: season.players.length,
    left: Object.entries(Object.groupBy(season.left, entry => entry.why)).map(([why, list]) => `${list.length}: ${why}`),
    scoring: { real: Object.fromEntries(Object.entries(season.target).map(([k, v]) => [k, round(v, 3)])), model: season.played, final: season.scoring },
  };
}

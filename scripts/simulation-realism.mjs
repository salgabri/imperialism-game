// Plays whole league seasons with the built-in clubs, each of football's five leagues whole (leagueClubs), and
// measures what a fan of each league would look at: scores, draws and overtime, margins, standings, and who scores.
// American football also plays a few earlier NFL and AFL seasons' clubs under their own day's rules (NFL_ERAS), the
// computed ones also on their own schedules beside the real standings' spread and margins (ownSchedule), and ice
// hockey and rugby league a few earlier seasons' clubs under theirs (NHL_ERAS, NRL_ERAS). College football plays the
// built-in season's schools in conference seasons (collegeSeason) and every computed FBS season, 2004–2025, on its own
// schedule beside the real one (collegeOwnSchedules).
// Tennis has no league: its nations play Davis Cup ties (the women's game's, Billie Jean King Cup ties), the sixteen
// strongest each meeting every other once a season; and a season of each earlier format the cups played, under its
// year's rules (formatsReport: best of five sets, advantage sets, three-rubber ties). Football's extra time is a
// knockout game's, so its strongest 32 nations also meet once a season to measure it against the World Cups' knockout
// games. Rocket League's sixteen strongest nations play each other once a season in best-of-seven series, beside every
// real game of the Liquipedia snapshot (rocketLeagueReal); Valorant's in best-of-three series of maps, beside the vlr.gg
// snapshot's real maps (valorantReal), and League of Legends' in best-of-five series, beside the gol.gg snapshot's real
// games (leagueOfLegendsReal).
// Each measure sits beside the real league's figure (REAL below, with its seasons). The defender of each fixture is
// its home side: at a neutral venue, as campaigns play by default, or at home with `--home` (the Home advantage
// launch rule).
// Run: node scripts/simulation-realism.mjs [--seasons=40] [--home] [--json]
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEaPlayers } from './lib/football-data.mjs';
import { EA_CLUB_SNAPSHOT, firstDivisionClubs, squadTuples } from './lib/first-divisions.mjs';
import { CLUBS as NBA_CLUBS } from '../src/data/clubs.basketball.js';
import { CLUBS as EUROLEAGUE_CLUBS } from '../src/data/clubs.euroleague.js';
import { CLUBS as NFL_CLUBS } from '../src/data/clubs.american-football.js';
import { CLUBS as MLB_CLUBS } from '../src/data/clubs.baseball.js';
import { BUILT_IN_BASEBALL_SEASONS } from '../src/data/baseballSeasons.js';
import { mlbRunsPerGame, mlbShutoutRate } from '../src/data/mlbLeagueAverages.js';
import { matchSport } from '../src/sports/index.js';
import { CLUBS as NHL_CLUBS } from '../src/data/clubs.hockey.js';
import { BUILT_IN_HOCKEY_SEASONS } from '../src/data/hockeySeasons.js';
import { NHL_LEAGUE_AVERAGES } from '../src/data/nhlLeagueAverages.js';
import { buildClub, buildTeam, hashStr, makeRng, selectLineup, teamEff } from '../src/data/teams.js';
import { fieldedNations } from '../src/engine/footballSets.js';
import { seasonClubs } from './lib/nhl-league.mjs';
import { football, FOOTBALL_MODEL, footballIn } from '../src/sports/football.js';
import { BENCH, euroleagueBasketball, nbaBasketballIn } from '../src/sports/basketball.js';
import { americanFootball } from '../src/sports/americanFootball.js';
import { baseball } from '../src/sports/baseball.js';
import { hockey, PERIOD_MODEL } from '../src/sports/hockey.js';
import { tennis } from '../src/sports/tennis.js';
import { womensTennis } from '../src/sports/womensTennis.js';
import { gameOdds, rocketLeague, TO_WIN } from '../src/sports/rocketLeague.js';
import { counterStrike } from '../src/sports/counterStrike.js';
import { mapOdds, valorant } from '../src/sports/valorant.js';
import { leagueOfLegends } from '../src/sports/leagueOfLegends.js';
import { decodeFootballSet, seasonSport } from '../src/engine/footballSets.js';
import { CLUBS as NRL_CLUBS } from '../src/data/clubs.rugby-league.js';
import { onField, rugbyLeague, scoreKind, SLICE_MODEL } from '../src/sports/rugbyLeague.js';
import { BUILT_IN_RUGBY_LEAGUE_SEASONS } from '../src/data/rugbyLeagueSeasons.js';
import { NRL_LEAGUE_AVERAGES } from '../src/data/nrlLeagueAverages.js';
import { seasonClubs as nrlSeasonClubs } from './lib/nrl-league.mjs';
import { CLUBS as UNION_CLUBS } from '../src/data/clubs.rugby-union.js';
import { onField as unionOnField, rugbyUnion, scoreKind as unionScoreKind, SLICE_MODEL as UNION_SLICE_MODEL } from '../src/sports/rugbyUnion.js';
import { realFigures as unionRealFigures } from './lib/rugby-union.mjs';
import UNION_SNAPSHOT from './data/rugby-union-2025-26.json' with { type: 'json' };
import { BUILT_IN_AMERICAN_FOOTBALL_SEASONS } from '../src/data/americanFootballSeasons.js';
import { NFL_LEAGUE_AVERAGES } from '../src/data/nflLeagueAverages.js';
import { CLUBS as CFB_CLUBS } from '../src/data/clubs.college-football.js';
import { collegeFootball } from '../src/sports/collegeFootball.js';
import { BUILT_IN_COLLEGE_FOOTBALL_SEASONS } from '../src/data/collegeFootballSeasons.js';
import { COLLEGE_LEAGUE_AVERAGES, FIRST_COUNTED_COLLEGE_SEASON } from '../src/data/collegeLeagueAverages.js';
import { srsOf } from './lib/computed-ratings.mjs';

const DRAMA = 6; // Balanced
const FOOTBALL_MINUTES = FOOTBALL_MODEL.MINUTES;

/** Circle-method rounds for an even number of teams: every pair meets once in n − 1 rounds. */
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
 * `games` rounds for each team, cycling the round robin (a second cycle swaps the sides), teams shuffled per season. An
 * odd number of teams (the NRL's 17) adds a bye: each round one team sits out, as in the NRL.
 */
function schedule(n, games, rng) {
  const slots = n % 2 ? n + 1 : n;
  const order = [...Array(slots).keys()];
  for (let i = slots - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const rounds = roundRobin(slots);
  const fixtures = [];
  for (let g = 0; g < games; g++) {
    const flip = Math.floor(g / rounds.length) % 2 === 1;
    for (const [a, b] of rounds[g % rounds.length]) {
      if (order[a] >= n || order[b] >= n) continue;
      fixtures.push(flip ? [order[b], order[a]] : [order[a], order[b]]);
    }
  }
  return fixtures;
}

const mean = xs => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const sd = xs => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };
const quantile = (xs, q) => {
  const sorted = xs.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
/** The `count` commonest keys of a tally, each with its share of `total`. */
const commonest = (tally, count, total) => [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, count)
  .map(([key, n]) => `${key} ${pct(n / total)}`);
const share = (xs, test) => xs.filter(test).length / Math.max(1, xs.length);
const pct = x => `${(100 * x).toFixed(1)}%`;
const num = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

/** Position of every starter by name, for the scorer shares. */
function positionsByName(team) {
  return new Map(selectLineup(team).starters.map(p => [p.name, p.assignedPos]));
}

/**
 * Plays `seasons` seasons of `games` rounds between `teams` under `sport` and returns every game and the
 * per-season tables. `full` builds the event feeds (scorers, minutes); otherwise only scores are drawn, with the
 * score-only path's own record of the game (American football's possessions, `plays`). `venue` is the sport's
 * ({ home: true }: the defender, `j`, plays at home; neutral by default).
 */
function playSeasons({ sport, teams, games, seasons, seed, full = true, venue }) {
  const rng = makeRng(seed);
  const eff = teams.map(teamEff);
  const prepared = new Map();
  const played = [];
  const tables = [];
  for (let s = 0; s < seasons; s++) {
    const table = teams.map(() => ({ w: 0, d: 0, l: 0, for: 0, against: 0, pts: 0 }));
    const scorers = new Map();
    for (const [i, j] of schedule(teams.length, games, rng)) {
      const a = teams[i], d = teams[j];
      let result;
      if (full) result = sport.simulate(rng, a, d, DRAMA, eff[i], eff[j], venue);
      else {
        const key = `${i}:${j}`;
        if (!prepared.has(key)) prepared.set(key, sport.prepareMatch(a, d, eff[i], eff[j], venue));
        result = sport.sampleResult(rng, prepared.get(key), DRAMA);
      }
      const regA = result.regA ?? result.ga, regD = result.regD ?? result.gd;
      const game = { i, j, effI: eff[i], effJ: eff[j], ga: result.ga, gd: result.gd, regA, regD, tie: result.tie,
        winner: result.winner === a.id ? i : j, ev: result.ev, plays: result.plays };
      played.push(game);
      const ti = table[i], tj = table[j];
      ti.for += regA; ti.against += regD; tj.for += regD; tj.against += regA;
      if (sport.id === 'football' && regA === regD) { ti.d++; tj.d++; ti.pts++; tj.pts++; }
      else if (game.winner === i) { ti.w++; tj.l++; ti.pts += 3; }
      else { tj.w++; ti.l++; tj.pts += 3; }
      for (const e of result.ev || []) {
        // A league game ends at ninety: football's extra time (a knockout game's) scores for nobody's season.
        if (sport.id === 'football' && e.m > FOOTBALL_MINUTES) continue;
        const key = `${e.tid}|${e.name}`;
        scorers.set(key, (scorers.get(key) || 0) + (sport.id === 'football' ? 1 : e.pts));
      }
    }
    tables.push({ table, scorers });
  }
  return { played, tables, eff };
}

/** Favourite (higher lineup rating) record over a set of games: wins, draws (football) and losses. */
function favouriteRecord(played, football = false) {
  const decided = played.filter(g => Math.abs(g.effI - g.effJ) >= 0.5);
  const fav = g => (g.effI > g.effJ ? g.i : g.j);
  const draws = football ? share(decided, g => g.regA === g.regD) : 0;
  const wins = share(decided, g => (football ? g.regA !== g.regD : true) && g.winner === fav(g)
    && (!football || (g.regA > g.regD ? g.i : g.j) === fav(g)));
  return { wins, draws, losses: 1 - wins - draws };
}

function seasonSpread(tables, games, key = 'win') {
  const spreads = [], best = [], worst = [];
  for (const { table } of tables) {
    const values = table.map(t => (key === 'pts' ? t.pts : (t.w + t.d / 2) / games));
    spreads.push(sd(values));
    best.push(Math.max(...values));
    worst.push(Math.min(...values));
  }
  return { sd: mean(spreads), best: mean(best), worst: mean(worst) };
}

// ---- Football -------------------------------------------------------------------------------------------------

// The club layer keeps only Europe's strongest clubs (TOP_CLUBS), so a league season takes its league's clubs from the
// EA snapshot the club layer is built from, each with the XI the club layer gives it (scripts/lib/first-divisions.mjs).
let firstDivisions;
function leagueClubs(league) {
  firstDivisions ??= firstDivisionClubs(parseEaPlayers(readFileSync(EA_CLUB_SNAPSHOT, 'utf8')).players);
  return firstDivisions.filter(c => c.league === league).map(c => buildClub({ id: c.id, name: c.name, league: c.league,
    country: c.country, str: Math.round(c.exact), squad: squadTuples(c.squad) }, football));
}

function footballLeague(league, seasons, seed, venue) {
  const clubs = leagueClubs(league);
  const games = 2 * (clubs.length - 1);
  const { played, tables } = playSeasons({ sport: football, teams: clubs, games, seasons, seed, venue });
  const totals = played.map(g => g.regA + g.regD);
  const teamGoals = played.flatMap(g => [g.regA, g.regD]);
  const scorelines = new Map();
  for (const g of played) {
    const [hi, lo] = g.regA >= g.regD ? [g.regA, g.regD] : [g.regD, g.regA];
    scorelines.set(`${hi}-${lo}`, (scorelines.get(`${hi}-${lo}`) || 0) + 1);
  }
  const positions = new Map(clubs.map(c => [c.id, positionsByName(c)]));
  const byPosition = { FW: 0, MF: 0, DF: 0, GK: 0 };
  const minutes = [0, 0, 0, 0, 0, 0];
  let goals = 0;
  for (const g of played) {
    // The ninety's goals: a level league game ends there (every match in the game is a knockout one, with extra time).
    for (const e of g.ev.filter(event => event.m <= FOOTBALL_MINUTES)) {
      byPosition[positions.get(e.tid).get(e.name)]++;
      minutes[Math.min(5, Math.floor((e.m - 1) / 15))]++;
      goals++;
    }
  }
  const topScorer = mean(tables.map(({ scorers }) => Math.max(...scorers.values())));
  const pts = seasonSpread(tables, games, 'pts');
  const shootouts = played.filter(g => g.tie?.by === 'penalties');
  return {
    league, clubs: clubs.length, games,
    goalsPerGame: mean(totals), teamGoalsVarianceToMean: sd(teamGoals) ** 2 / mean(teamGoals),
    drawRate: share(played, g => g.regA === g.regD), goallessRate: share(played, g => g.regA + g.regD === 0),
    homeWins: share(played, g => g.regD > g.regA),
    overFiveRate: share(totals, t => t >= 6),
    marginThreePlus: share(played, g => Math.abs(g.regA - g.regD) >= 3),
    commonScores: commonest(scorelines, 6, played.length),
    championPoints: pts.best, lastPoints: pts.worst, pointsSd: pts.sd,
    topScorerGoals: topScorer,
    favourite: favouriteRecord(played, true),
    goalShares: Object.fromEntries(Object.entries(byPosition).map(([k, v]) => [k, v / goals])),
    goalMinutes: minutes.map(v => v / goals),
    shootoutAttackerWins: share(shootouts, g => g.winner === g.i),
    penaltyConversion: mean(shootouts.flatMap(g => [...g.tie.A, ...g.tie.D])),
  };
}

// ---- Football's knockouts (extra time) ---------------------------------------------------------------------------

/** The field: the built-in season's 32 strongest nations by lineup rating, a World Cup's worth. */
export function knockoutField(count = 32) {
  return fieldedNations(football).map(id => buildTeam(id, makeRng(hashStr(`knockouts:${id}`)), football))
    .sort((a, b) => teamEff(b) - teamEff(a)).slice(0, count);
}

/**
 * The field meets once a season under the knockout rules of `year`'s season (today's by default, footballIn), at
 * Balanced: how often a game is level after ninety, still level after extra time, extra time's goals, the shoot-outs.
 */
function footballKnockouts(seasons, seed, venue, year = null) {
  const nations = knockoutField();
  const { played } = playSeasons({ sport: footballIn(year), teams: nations, games: nations.length - 1, seasons, seed, full: false, venue });
  const extra = played.filter(g => g.regA === g.regD);
  const shootouts = played.filter(g => g.tie?.by === 'penalties');
  return {
    nations: nations.length, games: played.length,
    levelAfter90: extra.length / played.length,
    levelAfterExtraTime: share(extra, g => g.ga === g.gd),
    extraTimeGoals: mean(extra.map(g => g.ga + g.gd - g.regA - g.regD)),
    penalties: shootouts.length / played.length,
    penaltyConversion: mean(shootouts.flatMap(g => [...g.tie.A, ...g.tie.D])),
    attackerWinsLevel: share(extra, g => g.winner === g.i),
  };
}

// ---- Basketball (NBA) -----------------------------------------------------------------------------------------

function nbaSeason(seasons, seed, venue) {
  const sport = nbaBasketballIn();
  const clubs = NBA_CLUBS.map(c => buildClub(c, sport));
  const { played, tables } = playSeasons({ sport, teams: clubs, games: 82, seasons, seed, venue });
  const regTotals = played.map(g => g.regA + g.regD);
  const teamPoints = played.flatMap(g => [g.ga, g.gd]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const topScorers = [];
  let benchPoints = 0, points = 0;
  for (const g of played) {
    for (const tid of [clubs[g.i].id, clubs[g.j].id]) {
      const totals = new Map();
      for (const e of g.ev) if (e.tid === tid && e.name !== BENCH) totals.set(e.name, (totals.get(e.name) || 0) + e.pts);
      topScorers.push(Math.max(...totals.values()));
    }
    for (const e of g.ev) { points += e.pts; if (e.name === BENCH) benchPoints += e.pts; }
  }
  const spread = seasonSpread(tables, 82);
  return {
    clubs: clubs.length,
    pointsPerTeam: mean(teamPoints), teamPointsSd: sd(teamPoints), regulationTotal: mean(regTotals),
    overtimeRate: share(played, g => g.tie),
    marginMean: mean(margins), marginMedian: quantile(margins, 0.5), closeGames: share(margins, m => m <= 3),
    blowouts: share(margins, m => m >= 20),
    winPctSd: spread.sd, bestWins: spread.best * 82, worstWins: spread.worst * 82,
    favourite: favouriteRecord(played),
    topScorerMean: mean(topScorers),
    fortyPointRate: share(topScorers, p => p >= 40), fiftyPointRate: share(topScorers, p => p >= 50),
    benchShare: benchPoints / points, homeWins: share(played, g => g.winner === g.j),
  };
}

// ---- Basketball (EuroLeague) ------------------------------------------------------------------------------------

/** The EuroLeague's regular season: its 20 clubs twice each, 38 games, under its own rules (FIBA's, at its pace). */
function euroleagueSeason(seasons, seed, venue) {
  const sport = euroleagueBasketball;
  const clubs = EUROLEAGUE_CLUBS.map(c => buildClub(c, sport));
  const games = 2 * (clubs.length - 1);
  const { played, tables } = playSeasons({ sport, teams: clubs, games, seasons, seed, venue });
  const teamPoints = played.flatMap(g => [g.ga, g.gd]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const spread = seasonSpread(tables, games);
  return {
    clubs: clubs.length, games,
    pointsPerTeam: mean(teamPoints), teamPointsSd: sd(teamPoints), overtimeRate: share(played, g => g.tie),
    marginMean: mean(margins), closeGames: share(margins, m => m <= 3), blowouts: share(margins, m => m >= 20),
    winPctSd: spread.sd, bestWins: spread.best * games, worstWins: spread.worst * games,
    favourite: favouriteRecord(played), homeWins: share(played, g => g.winner === g.j),
  };
}

// ---- American football (NFL) ----------------------------------------------------------------------------------

function nflSeason(seasons, seed, venue) {
  const clubs = NFL_CLUBS.map(c => buildClub(c, americanFootball));
  const { played, tables } = playSeasons({ sport: americanFootball, teams: clubs, games: 17, seasons, seed, venue });
  const teamPoints = played.flatMap(g => [g.ga, g.gd]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const scores = new Map();
  for (const p of teamPoints) scores.set(p, (scores.get(p) || 0) + 1);
  const positions = new Map(clubs.map(c => [c.id, positionsByName(c)]));
  const tdBy = {};
  let tds = 0;
  for (const g of played) {
    for (const e of g.ev) {
      if (e.pts < 6) continue; // a touchdown is 6 to 8 with its try
      const pos = positions.get(e.tid).get(e.name);
      const group = ['WR', 'RB', 'TE', 'QB'].includes(pos) ? pos : 'D/ST';
      tdBy[group] = (tdBy[group] || 0) + 1;
      tds++;
    }
  }
  // Tries and safeties, from the possessions of a score-only run: the feed keeps a touchdown's points, not its try.
  const tries = { touchdowns: 0, kicks: 0, kicked: 0, twos: 0, converted: 0, safeties: 0 };
  for (const { plays } of playSeasons({ sport: americanFootball, teams: clubs, games: 17, seasons, seed: seed + 1, full: false, venue }).played) {
    for (const p of plays) {
      if (p.pts === 2) tries.safeties++;
      if (p.pts < 6) continue;
      tries.touchdowns++;
      if (p.conversion === 'kick') { tries.kicks++; if (p.pts === 7) tries.kicked++; }
      if (p.conversion === 'two') { tries.twos++; if (p.pts === 8) tries.converted++; }
    }
  }
  const spread = seasonSpread(tables, 17);
  return {
    clubs: clubs.length,
    pointsPerTeam: mean(teamPoints), teamPointsSd: sd(teamPoints),
    overtimeRate: share(played, g => g.tie), shutoutRate: share(teamPoints, p => p === 0),
    marginMean: mean(margins), marginMedian: quantile(margins, 0.5),
    oneScore: share(margins, m => m <= 8), byThree: share(margins, m => m === 3), bySeven: share(margins, m => m === 7),
    byOneOrTwo: share(margins, m => m <= 2), blowouts: share(margins, m => m >= 21),
    commonScores: commonest(scores, 8, teamPoints.length),
    winPctSd: spread.sd, bestWins: spread.best * 17, worstWins: spread.worst * 17,
    favourite: favouriteRecord(played), homeWins: share(played, g => g.winner === g.j),
    tdShares: Object.fromEntries(Object.entries(tdBy).map(([k, v]) => [k, v / tds])),
    xpRate: tries.kicked / tries.kicks, twoPointShare: tries.twos / tries.touchdowns, twoPointRate: tries.converted / tries.twos,
    safetiesPerSeason: tries.safeties / seasons,
  };
}

// ---- American football by era ---------------------------------------------------------------------------------

/**
 * The earlier seasons played whole: a few eras' NFL and AFL clubs, each season under its own day's rules (matchSport),
 * against its league's regular season (src/data/nflLeagueAverages.js, scripts/data/nfl-scoring.json).
 */
// The last is the latest season the league table has (2024: Pro Football Archives had no 2025 on 2026-11-13).
export const NFL_ERAS = Object.freeze(['pfa-1965', 'pfa-afl-1965', 'pfa-1977', 'pfa-1985', 'tecmo-1993', 'pfa-2000', 'madden-2010',
  'madden-2024']);
const NFL_SCORING = JSON.parse(readFileSync(new URL('./data/nfl-scoring.json', import.meta.url), 'utf8')).seasons;

/**
 * Seasons of data set `id`'s clubs, as many games a club as its league played (a bye a round where the clubs are odd):
 * points a team (overtime included, as the league's), touchdowns, field goals and safeties a team, extra points made,
 * the touchdowns going for two, and the games level after sixty minutes, each beside its league's. The real share level
 * is the tied games' before 1974 (no overtime) and nflverse's overtime games' from 1999; Pro Football Archives' overtime
 * marks miss games, so the seasons between have none.
 */
function nflEra(id, seasons, seed, venue) {
  const meta = BUILT_IN_AMERICAN_FOOTBALL_SEASONS.find(season => season.id === id);
  const league = id.startsWith('pfa-afl-') ? 'AFL' : 'NFL';
  const sport = matchSport({ sport: 'american-football', layer: 'clubs', dataSet: id, dataYear: meta.year, dataSeason: meta.season });
  const clubs = JSON.parse(readFileSync(new URL(`../public/american-football/${id}.json`, import.meta.url), 'utf8')).clubs
    .map(club => buildClub(club, sport));
  const real = NFL_LEAGUE_AVERAGES[league][meta.year], scoring = NFL_SCORING[`${league} ${meta.year}`];
  const games = Math.round(real.games / clubs.length);
  const { played } = playSeasons({ sport, teams: clubs, games, seasons, seed, full: false, venue });
  const count = { touchdowns: 0, fieldGoals: 0, safeties: 0, kicks: 0, kicked: 0, twos: 0 };
  for (const { plays } of played) {
    for (const p of plays) {
      if (p.pts === 3) count.fieldGoals++;
      if (p.pts === 2) count.safeties++;
      if (p.pts < 6) continue;
      count.touchdowns++;
      if (p.conversion === 'kick') { count.kicks++; if (p.pts === 7) count.kicked++; }
      if (p.conversion === 'two') count.twos++;
    }
  }
  const sides = played.length * 2;
  const level = meta.year < 1974 ? scoring.ties / (real.games / 2) : scoring.nflverse ? scoring.nflverse.overtime / (real.games / 2) : null;
  return {
    ...ownSchedule(id, sport, clubs, seasons, hashStr(`${seed}:schedule`), venue),
    id, league, year: meta.year, clubs: clubs.length, games, overtimeRule: sport.prepareMatch(clubs[0], clubs[1]).rules.overtime,
    pointsPerTeam: mean(played.flatMap(g => [g.ga, g.gd])), realPoints: real.points / real.games,
    touchdowns: count.touchdowns / sides, realTouchdowns: real.td / real.games,
    fieldGoals: count.fieldGoals / sides, realFieldGoals: real.fgm / real.games,
    xpRate: count.kicked / count.kicks, realXpRate: real.xpm / real.xpa,
    twoPointShare: count.twos / count.touchdowns, realTwoPointShare: real.twoAtt / real.td,
    safeties: count.safeties / sides, realSafeties: real.safeties / real.games,
    overtimeRate: share(played, g => g.tie), realLevel: level,
    marginMean: mean(played.map(g => Math.abs(g.ga - g.gd))),
  };
}

/**
 * A computed season (pfa-*) played on its own schedule, every game of its snapshot's (scripts/data/pfa-seasons/, the
 * games its clubs' move toward their results read), `seasons` times: the standings' spread (win% SD) and the margins
 * (one-score games, by exactly 3 and by exactly 7), each beside the real season's. A schedule keeps the real spread
 * comparable: the 1960s clubs met their own conference twelve times in fourteen. Empty for any other season.
 */
function ownSchedule(id, sport, clubs, seasons, seed, venue) {
  const key = id.startsWith('pfa-afl-') ? `afl-${id.slice(8)}` : id.startsWith('pfa-') ? id.slice(4) : null;
  const file = key && new URL(`./data/pfa-seasons/${key}.json`, import.meta.url);
  const snapshot = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  if (!snapshot?.games?.length) return {};
  const at = new Map(Object.entries(snapshot.teams).map(([franchise, team]) => [franchise, clubs.findIndex(club => club.id === team.era)]));
  const games = snapshot.games.map(([, home, away, homeScore, awayScore]) => ({ home: at.get(home), away: at.get(away), homeScore, awayScore }));
  const marginsOf = list => ({ oneScore: share(list, m => m <= 8), byThree: share(list, m => m === 3), bySeven: share(list, m => m === 7) });
  const spreadOf = (wins, played) => sd(wins.map((w, i) => w / played[i]));
  const realWins = clubs.map(() => 0), realPlayed = clubs.map(() => 0);
  for (const g of games) {
    realPlayed[g.home]++; realPlayed[g.away]++;
    realWins[g.home] += g.homeScore > g.awayScore ? 1 : g.homeScore === g.awayScore ? 0.5 : 0;
    realWins[g.away] += g.awayScore > g.homeScore ? 1 : g.homeScore === g.awayScore ? 0.5 : 0;
  }
  const rng = makeRng(seed), eff = clubs.map(teamEff), prepared = new Map(), margins = [], spreads = [];
  for (let s = 0; s < seasons; s++) {
    const wins = clubs.map(() => 0);
    for (const g of games) {
      const key2 = `${g.away}:${g.home}`;
      if (!prepared.has(key2)) prepared.set(key2, sport.prepareMatch(clubs[g.away], clubs[g.home], eff[g.away], eff[g.home], venue));
      const result = sport.sampleResult(rng, prepared.get(key2), DRAMA);
      wins[result.ga > result.gd ? g.away : g.home]++;
      margins.push(Math.abs(result.ga - result.gd));
    }
    spreads.push(spreadOf(wins, realPlayed));
  }
  return {
    ownSchedule: { games: games.length, winPctSd: mean(spreads), ...marginsOf(margins) },
    realOwnSchedule: { winPctSd: spreadOf(realWins, realPlayed), ...marginsOf(games.map(g => Math.abs(g.homeScore - g.awayScore))) },
  };
}

// ---- College football (FBS) -----------------------------------------------------------------------------------

/** A list of games' margins as a fan reads them: the mean, one score (≤ 8), exactly 3 and 7, and 21 or more. */
const gridironMargins = margins => ({ marginMean: mean(margins), oneScore: share(margins, m => m <= 8), byThree: share(margins, m => m === 3),
  bySeven: share(margins, m => m === 7), blowouts: share(margins, m => m >= 21) });

/**
 * The built-in season's schools (College Football 27's 138) in conference seasons: each conference's schools (the
 * independents sit out) play a shuffled round robin cut to eight games a school in seven seasons of ten and nine in the
 * rest (all of it where a conference has fewer rounds), 8.3 on average as the FBS's conference schedules of 2024 and
 * 2025 had. Points, touchdowns and field goals made a team, overtime's included as the FBS's tables count them;
 * overtime, margins and tries; and the spread of the schools' average conference margins, each season's own, which the
 * college scale was fitted to (src/sports/collegeFootball.js).
 */
export function collegeSeason(seasons, seed, venue) {
  const teams = CFB_CLUBS.map(club => buildClub(club, collegeFootball));
  const eff = teams.map(teamEff);
  const conferences = new Map();
  teams.forEach((team, i) => { if (team.conf !== 'Independent') conferences.set(team.conf, [...(conferences.get(team.conf) ?? []), i]); });
  const rng = makeRng(seed), prepared = new Map(), played = [], spreads = [];
  const count = { touchdowns: 0, fieldGoals: 0, kicks: 0, kicked: 0, twos: 0 };
  for (let s = 0; s < seasons; s++) {
    const sum = teams.map(() => 0), games = teams.map(() => 0);
    for (const ids of conferences.values()) {
      const rounds = Math.min(s % 10 < 7 ? 8 : 9, ids.length % 2 ? ids.length : ids.length - 1);
      for (const [x, y] of schedule(ids.length, rounds, rng)) {
        const i = ids[x], j = ids[y], key = `${i}:${j}`;
        if (!prepared.has(key)) prepared.set(key, collegeFootball.prepareMatch(teams[i], teams[j], eff[i], eff[j], venue));
        const result = collegeFootball.sampleResult(rng, prepared.get(key), DRAMA);
        played.push({ i, j, effI: eff[i], effJ: eff[j], ga: result.ga, gd: result.gd, tie: result.tie, winner: result.winner === teams[i].id ? i : j });
        sum[i] += result.ga - result.gd; sum[j] += result.gd - result.ga; games[i]++; games[j]++;
        for (const p of result.plays) {
          // Overtime's two-point plays are neither touchdowns nor field goals; a safety is the defence's.
          if (p.kind === 'two') continue;
          if (p.pts === 3) count.fieldGoals++;
          if (p.pts < 6) continue;
          count.touchdowns++;
          if (p.conversion === 'kick') { count.kicks++; if (p.pts === 7) count.kicked++; }
          if (p.conversion === 'two') count.twos++;
        }
      }
    }
    spreads.push(sd(teams.map((team, i) => (games[i] ? sum[i] / games[i] : null)).filter(value => value !== null)));
  }
  const sides = played.length * 2;
  return {
    schools: teams.length, conferences: conferences.size, gamesPerSeason: played.length / seasons,
    pointsPerTeam: mean(played.flatMap(g => [g.ga, g.gd])), touchdowns: count.touchdowns / sides, fieldGoals: count.fieldGoals / sides,
    overtimeRate: share(played, g => g.tie), ...gridironMargins(played.map(g => Math.abs(g.ga - g.gd))),
    conferenceMarginSd: mean(spreads), favourite: favouriteRecord(played), homeWins: share(played, g => g.winner === g.j),
    xpRate: count.kicked / count.kicks, twoPointShare: count.twos / count.touchdowns,
  };
}

/** The luck between a season's schools: its margins' spread about their own Simple Rating System (srsOf's sigma). */
const srsSigma = games => srsOf(games.map(g => ({ home: g.home, away: g.away, homeScore: g.homeScore, awayScore: g.awayScore, neutral: g.neutral }))).sigma;
/** How many of each replay the luck is measured on (an SRS a season is the slow part). */
const SIGMA_REPLAYS = 10;

/**
 * Every computed FBS season (cfb-2004 to cfb-2025) on its own schedule, every game between two of its schools in its
 * snapshot (scripts/data/cfb-seasons/: the games its schools' move toward their results read), `seasons` times under its
 * own day's rules, each replay beside the real season as a fan would read one: the standings' spread (win% SD), the luck
 * (the margins' spread about the replay's own SRS, as the real season's about its own), points a team, margins and
 * overtime (REAL.collegeOvertime). The defender is each game's home side: at a neutral venue by default, at home with
 * Home advantage, where a game at a neutral site stays neutral. The seasons before 2004 (scripts/sync-cfb-early.mjs) field
 * only some of their major schools, whose games among themselves are no season's standings, and are not replayed.
 */
export function collegeOwnSchedules(seasons, seed, venue) {
  return BUILT_IN_COLLEGE_FOOTBALL_SEASONS.filter(meta => meta.year >= FIRST_COUNTED_COLLEGE_SEASON).sort((a, b) => a.year - b.year).map(meta => {
    const sport = matchSport({ sport: 'college-football', layer: 'clubs', clubScope: 'domestic:cfb', dataSet: meta.id, dataYear: meta.year,
      dataSeason: meta.season });
    const clubs = JSON.parse(readFileSync(new URL(`../public/college-football/${meta.id}.json`, import.meta.url), 'utf8')).clubs
      .map(club => buildClub(club, sport));
    const at = new Map(clubs.map((club, i) => [club.id, i]));
    const snapshot = JSON.parse(readFileSync(new URL(`./data/cfb-seasons/${meta.year}.json`, import.meta.url), 'utf8'));
    // A game against a school that does not play the season (Idaho; New Mexico State in 2020) is left out.
    const games = snapshot.games.filter(([home, away]) => at.has(home) && at.has(away))
      .map(([home, away, homeScore, awayScore, neutral]) => ({ home: at.get(home), away: at.get(away), homeScore, awayScore, neutral: neutral === 1 }));
    const played = clubs.map(() => 0), realWins = clubs.map(() => 0);
    for (const g of games) {
      played[g.home]++; played[g.away]++;
      realWins[g.homeScore > g.awayScore ? g.home : g.away]++;
    }
    const spreadOf = wins => sd(clubs.map((club, i) => wins[i] / played[i]));
    const eff = clubs.map(teamEff);
    const prepared = games.map(g => sport.prepareMatch(clubs[g.away], clubs[g.home], eff[g.away], eff[g.home], g.neutral ? undefined : venue));
    const rng = makeRng(hashStr(`${seed}:${meta.id}`));
    const spreads = [], sigmas = [], points = [], margins = [];
    let overtime = 0;
    for (let s = 0; s < seasons; s++) {
      const wins = clubs.map(() => 0), replay = [];
      games.forEach((g, k) => {
        const result = sport.sampleResult(rng, prepared[k], DRAMA);
        wins[result.gd > result.ga ? g.home : g.away]++;
        points.push(result.ga, result.gd);
        margins.push(Math.abs(result.ga - result.gd));
        if (result.tie) overtime++;
        replay.push({ ...g, homeScore: result.gd, awayScore: result.ga });
      });
      spreads.push(spreadOf(wins));
      if (s < SIGMA_REPLAYS) sigmas.push(srsSigma(replay));
    }
    const [realOvertime, realCounted] = REAL.collegeOvertime[meta.year];
    return {
      id: meta.id, year: meta.year, schools: clubs.length, games: games.length,
      winPctSd: mean(spreads), sigma: mean(sigmas), pointsPerTeam: mean(points), overtimeRate: overtime / (seasons * games.length),
      ...gridironMargins(margins),
      real: { winPctSd: spreadOf(realWins), sigma: srsSigma(games), pointsPerTeam: mean(games.flatMap(g => [g.homeScore, g.awayScore])),
        overtimeRate: realOvertime / realCounted, ...gridironMargins(games.map(g => Math.abs(g.homeScore - g.awayScore))) },
    };
  });
}

/**
 * The FBS's 2024 and 2025 seasons, games between two FBS schools: each season's scoring as ESPN's box scores and drives
 * give it (src/data/collegeLeagueAverages.js; cfbstats.com's tables over both: 26.5 points, 3.27 touchdowns, 1.59
 * field-goal tries made 76.1%, extra points 98.3%, two-point tries after 8.3% of touchdowns), and its conference games'
 * margins and the spread of its schools' average conference margins from its snapshot (scripts/data/cfb-seasons/: the
 * regular season's games between two schools of one conference; cfbstats' tables give the spread as 10.3 and 10.7).
 */
function collegeReal() {
  const range = values => [Math.min(...values), Math.max(...values)].map(x => Math.round(x * 1000) / 1000);
  const years = [2024, 2025];
  const figures = years.map(year => COLLEGE_LEAGUE_AVERAGES[year]);
  const conference = years.map(year => {
    const snapshot = JSON.parse(readFileSync(new URL(`./data/cfb-seasons/${year}.json`, import.meta.url), 'utf8'));
    const of = id => snapshot.schools[id]?.conference;
    const games = snapshot.games.filter(([home, away, , , , postseason]) => !postseason && of(home) && of(home) === of(away)
      && of(home) !== 'Independent');
    const sum = new Map(), count = new Map();
    for (const [home, away, homeScore, awayScore] of games) {
      for (const [school, margin] of [[home, homeScore - awayScore], [away, awayScore - homeScore]]) {
        sum.set(school, (sum.get(school) ?? 0) + margin);
        count.set(school, (count.get(school) ?? 0) + 1);
      }
    }
    return { spread: sd([...sum].map(([school, total]) => total / count.get(school))), gamesPerSchool: mean([...count.values()]),
      ...gridironMargins(games.map(([, , homeScore, awayScore]) => Math.abs(homeScore - awayScore))) };
  });
  const of = key => range(conference.map(season => season[key]));
  return {
    note: 'FBS seasons 2024 and 2025, games between FBS schools (scoring: ESPN\'s box scores, src/data/collegeLeagueAverages.js; '
      + 'margins and their spread: the conference games of scripts/data/cfb-seasons/; overtime: ESPN\'s drives)',
    pointsPerTeam: range(figures.map(s => s.points / s.games)), touchdowns: range(figures.map(s => s.td / s.games)),
    fieldGoals: range(figures.map(s => s.fgm / s.games)),
    // ESPN's 98.3% (2024) and 98.8% (2025), from cfbstats' 98.3% as it rounds it.
    xpRate: [0.9825, range(figures.map(s => s.xpm / s.xpa))[1]],
    // The touchdowns less the extra points tried, cfbstats' (8.3%) and ESPN's (8.7% in 2024, 8.4% in 2025).
    twoPointShare: [0.083, 0.087],
    // Conference games that went to overtime (REAL.collegeOvertime's way): 23 of 531 in 2024, 34 of 559 in 2025.
    overtimeRate: [0.043, 0.061],
    conferenceMarginSd: of('spread'), gamesPerSchool: of('gamesPerSchool'),
    marginMean: of('marginMean'), oneScore: of('oneScore'), byThree: of('byThree'), bySeven: of('bySeven'), blowouts: of('blowouts'),
  };
}

// ---- Baseball (MLB) -------------------------------------------------------------------------------------------

// Seasons of other eras the harness plays besides the built-in 2026, each by its own rules (src/sports/baseball.js
// baseballIn): the lowest-scoring season since 1960, the 1980s, the highest-scoring and the last before the runner on second.
export const MLB_ERAS = Object.freeze([1968, 1987, 2000, 2019]);

/** The built-in season's clubs, or `year`'s (public/baseball/<id>.json) under its own rules. */
function mlbClubs(year) {
  if (year == null) return { sport: baseball, clubs: MLB_CLUBS.map(c => buildClub(c, baseball)) };
  const season = BUILT_IN_BASEBALL_SEASONS.find(entry => entry.year === year);
  const sport = matchSport({ sport: 'baseball', layer: 'clubs', dataSet: season.id, dataYear: season.year, dataSeason: season.season });
  const doc = JSON.parse(readFileSync(new URL(`../public/baseball/${season.id}.json`, import.meta.url), 'utf8'));
  return { sport, clubs: doc.clubs.map(c => buildClub(c, baseball)) };
}

function mlbSeason(seasons, seed, venue, year = null) {
  const { sport, clubs } = mlbClubs(year);
  const { played, tables } = playSeasons({ sport, teams: clubs, games: 162, seasons, seed, full: false, venue });
  const teamRuns = played.flatMap(g => [g.ga, g.gd]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const extras = played.filter(g => g.tie);
  const spread = seasonSpread(tables, 162);
  return {
    year, clubs: clubs.length,
    runsPerTeam: mean(teamRuns), teamRunsSd: sd(teamRuns),
    extraInnings: share(played, g => g.tie), oneRun: share(margins, m => m === 1), shutoutRate: share(teamRuns, r => r === 0),
    endedInTenth: share(extras, g => g.tie.periods.length === 1), pastFifteen: share(played, g => g.tie?.periods.length > 6),
    tenPlusRate: share(teamRuns, r => r >= 10),
    marginMean: mean(margins), blowouts: share(margins, m => m >= 5),
    homeWins: share(played, g => g.winner === g.j),
    winPctSd: spread.sd, bestWins: spread.best * 162, worstWins: spread.worst * 162,
    favourite: favouriteRecord(played),
  };
}

/**
 * What a season of MLB looked like (src/data/mlbLeagueAverages.js; before 2018 its records from the committed WAR
 * season snapshot, scripts/data/mlb-war-seasons/<year>.json, the Baseball Databank's): runs and shutouts a team-game,
 * and the spread of its winning percentages and its best and worst records per 162 games.
 */
export function mlbEraReal(year) {
  const real = { runsPerTeam: mlbRunsPerGame(year), shutoutRate: mlbShutoutRate(year) };
  let snapshot = null;
  try { snapshot = JSON.parse(readFileSync(new URL(`./data/mlb-war-seasons/${year}.json`, import.meta.url), 'utf8')); } catch { snapshot = null; }
  if (!snapshot) return real;
  const shares = Object.values(snapshot.teams).map(team => team.w / (team.w + team.l));
  return { ...real, winPctSd: sd(shares), bestWins: Math.max(...shares) * 162, worstWins: Math.min(...shares) * 162 };
}

// ---- Ice hockey (NHL) -----------------------------------------------------------------------------------------

function nhlSeason(seasons, seed, venue) {
  const clubs = NHL_CLUBS.map(c => buildClub(c, hockey));
  const { played, tables } = playSeasons({ sport: hockey, teams: clubs, games: 82, seasons, seed, venue });
  // A shoot-out's extra goal is on the final score, not on anyone's goal count.
  const inShootout = g => g.tie?.periods.length > 1;
  const teamGoals = played.flatMap(g => [g.ga - (inShootout(g) && g.ga > g.gd ? 1 : 0), g.gd - (inShootout(g) && g.gd > g.ga ? 1 : 0)]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const positions = new Map(clubs.map(c => [c.id, positionsByName(c)]));
  const perSeason = played.length / seasons;
  const topScorers = [];
  let goals = 0, byDefenders = 0;
  for (let s = 0; s < seasons; s++) {
    const tally = new Map();
    for (const g of played.slice(s * perSeason, (s + 1) * perSeason)) {
      for (const e of g.ev) {
        if (e.m > PERIOD_MODEL.MINUTES + PERIOD_MODEL.OVERTIME) continue;
        const key = `${e.tid}|${e.name}`;
        tally.set(key, (tally.get(key) || 0) + 1);
        goals++;
        if (positions.get(e.tid).get(e.name) === 'D') byDefenders++;
      }
    }
    topScorers.push(Math.max(...tally.values()));
  }
  const spread = seasonSpread(tables, 82);
  return {
    clubs: clubs.length,
    goalsPerTeam: mean(teamGoals), teamGoalsSd: sd(teamGoals),
    overtime: share(played, g => g.tie), shootout: share(played, inShootout),
    decidedInOvertime: share(played.filter(g => g.tie), g => !inShootout(g)),
    oneGoal: share(margins, m => m === 1), twoGoal: share(margins, m => m === 2), threePlus: share(margins, m => m >= 3), fivePlus: share(margins, m => m >= 5),
    marginMean: mean(margins), shutoutRate: share(teamGoals, x => x === 0),
    homeWins: share(played, g => g.winner === g.j),
    winPctSd: spread.sd, bestWins: spread.best * 82, worstWins: spread.worst * 82,
    favourite: favouriteRecord(played), topScorer: mean(topScorers), defenderGoals: byDefenders / goals,
  };
}

/** The earlier NHL seasons played whole beside today's, each under its own rules (src/sports/hockey.js `hockeyIn`). */
export const NHL_ERAS = Object.freeze(['nhl-1971', 'nhl-1982', 'nhl-1993', 'nhl-2004', 'nhl-2011']);

/**
 * An earlier NHL season's clubs (public/hockey/<id>.json) over its own schedule's games, under its own scoring and
 * overtime: before 2005/06 the playoffs' twenty-minute periods, then four on four and the shoot-out.
 */
function nhlEraSeason(id, seasons, seed, venue) {
  const { year, season } = BUILT_IN_HOCKEY_SEASONS.find(entry => entry.id === id);
  const sport = matchSport({ sport: 'hockey', layer: 'clubs', dataSet: id, dataYear: year, dataSeason: season });
  const clubs = seasonClubs(fileURLToPath(new URL('..', import.meta.url)), id);
  const games = REAL.nhlEras[season].games;
  const { played, tables } = playSeasons({ sport, teams: clubs, games, seasons, seed, venue });
  // A shoot-out's goal sits on its own minute after the overtime; a season before it has none.
  const shootoutAt = sport.overtime.shootoutAt;
  const inShootout = g => shootoutAt != null && g.ev.some(e => e.m >= shootoutAt);
  const teamGoals = played.flatMap(g => [g.ga - (inShootout(g) && g.ga > g.gd ? 1 : 0), g.gd - (inShootout(g) && g.gd > g.ga ? 1 : 0)]);
  const level = played.filter(g => g.tie);
  const spread = seasonSpread(tables, games);
  return {
    id, season, clubs: clubs.length, games, league: NHL_LEAGUE_AVERAGES[season].goals, playoffOvertime: shootoutAt == null,
    goalsPerTeam: mean(teamGoals), overtime: level.length / played.length, shootout: share(played, inShootout),
    decidedInOvertime: share(level, g => !inShootout(g)), firstPeriod: share(level, g => g.tie.periods.length === 1 && !inShootout(g)),
    longest: Math.max(0, ...level.map(g => (inShootout(g) ? 1 : g.tie.periods.length))),
    marginMean: mean(played.map(g => Math.abs(g.ga - g.gd))), winPctSd: spread.sd, bestWins: spread.best * games, worstWins: spread.worst * games,
  };
}

// ---- Tennis (Davis Cup, Billie Jean King Cup) -------------------------------------------------------------------

/** The field: the sixteen strongest nations of a tennis sport (the men's, unless told), about a World Group's worth. */
export function davisCupField(count = 16, sport = tennis) {
  const rng = makeRng(1);
  return Object.keys(sport.rosters).map(id => buildTeam(id, rng, sport)).sort((a, b) => b.str - a.str).slice(0, count);
}

function davisCup(seasons, seed, venue, sport = tennis) {
  const nations = davisCupField(16, sport);
  const { played } = playSeasons({ sport, teams: nations, games: nations.length - 1, seasons, seed, venue });
  // Each rubber's sets, from its deciding event's score ("6–4 3–6 7–6(5)"); a walkover has none.
  const rubbers = played.flatMap(g => g.ev.filter(e => e.pts > 0 && e.score !== 'w/o').map(e => e.score.split(' ')));
  const sets = rubbers.flat();
  const score = (w, l) => share(played, g => Math.max(g.ga, g.gd) === w && Math.min(g.ga, g.gd) === l);
  return {
    nations: nations.length,
    ties: played.length,
    sweep: score(3, 0), threeOne: score(3, 1), decider: score(3, 2),
    threeSets: share(rubbers, r => r.length === 3),
    tiebreakSets: share(sets, set => set.includes('(')),
    bagels: share(sets, set => /^6–0/.test(set)),
    favourite: favouriteRecord(played),
    homeWins: share(played, g => g.winner === g.j),
  };
}

// ---- Rocket League (best-of-seven series) ------------------------------------------------------------------------

/** The field: the sixteen strongest nations of Rocket League, about a world championship's worth. */
export function rlcsField(count = 16) {
  const rng = makeRng(1);
  return Object.keys(rocketLeague.rosters).map(id => buildTeam(id, rng, rocketLeague)).sort((a, b) => b.str - a.str).slice(0, count);
}

/** The game's margin from a game's end event, its winner's side first ("3–1" → 2). */
const gameMargin = e => { const [w, l] = String(e.score).split('–').map(Number); return w - l; };

/**
 * The field's series, each meeting every other twice a season, once at each end (a single round would leave the home
 * share's sampling error near the test's own width): the games' goals, overtime and margins, the series' scores.
 */
function rlcs(seasons, seed, venue) {
  const nations = rlcsField(16);
  if (nations.length < 4) return null;
  const { played } = playSeasons({ sport: rocketLeague, teams: nations, games: 2 * (nations.length - 1), seasons, seed, venue });
  const ends = played.flatMap(g => g.ev.filter(e => e.pts > 0));
  const goals = played.reduce((sum, g) => sum + g.ev.filter(e => !(e.pts > 0)).length, 0);
  const score = (w, l) => share(played, g => Math.max(g.ga, g.gd) === w && Math.min(g.ga, g.gd) === l);
  return {
    nations: nations.length, series: played.length, games: ends.length,
    goalsPerGame: goals / Math.max(1, ends.length),
    overtime: share(ends, e => !!e.ot),
    byOne: share(ends, e => gameMargin(e) === 1), byTwo: share(ends, e => gameMargin(e) === 2),
    byThreePlus: share(ends, e => gameMargin(e) >= 3),
    sweep: score(4, 0), fourOne: score(4, 1), fourTwo: score(4, 2), fourThree: score(4, 3),
    favourite: favouriteRecord(played),
    homeWins: share(played, g => g.winner === g.j),
  };
}

/** A best-of-seven won by the side that wins each game with `p`. */
const bestOfSeven = p => {
  let chance = 0, ways = 1;
  for (let j = 0; j < TO_WIN; j++) {
    chance += ways * p ** TO_WIN * (1 - p) ** j;
    ways = ways * (TO_WIN + j) / (j + 1);
  }
  return chance;
};

/**
 * Rocket League's real figures, from the committed Liquipedia snapshot (scripts/data/rocket-league-elo.json): the last
 * three years' 3v3 games of the export's S-, A- and B-Tier events whose six players had each played 20 games before, as
 * every rated player has, with their goals (`play`), and the home crowd's edge measured at the LANs
 * (`source.home`, Elo points ± one standard error), as an equal side's best-of-seven at home, two errors each way (the
 * game's own Elo odds, no form). Null until the first export is synced.
 */
function rocketLeagueReal() {
  const file = new URL('./data/rocket-league-elo.json', import.meta.url);
  if (!existsSync(file)) return null;
  const { source, play } = JSON.parse(readFileSync(file, 'utf8'));
  const total = Object.values(play.margins).reduce((sum, n) => sum + n, 0);
  const marginShare = test => Object.entries(play.margins).filter(([m]) => test(Number(m))).reduce((sum, [, n]) => sum + n, 0) / total;
  const near = (value, width) => [Math.round((value - width) * 1000) / 1000, Math.round((value + width) * 1000) / 1000];
  const bo7 = play.series.bo7 ?? {};
  const seriesCount = Object.values(bo7).reduce((sum, n) => sum + n, 0);
  const home = source.home;
  return {
    note: `the ${play.games} games of the S-, A- and B-Tier events of ${play.from ?? source.from} to ${source.to} whose six players`
      + ` had each played ${play.minGames ?? source.minGames} games, as Liquipedia records them (CC BY-SA 3.0)`,
    goalsPerGame: near(play.goals, 0.3),
    overtime: near(play.ot, 0.035),
    // The real games' margins are a mix of matchups unlike the field's, so reported only.
    byOne: marginShare(m => m === 1), byTwo: marginShare(m => m === 2), byThreePlus: marginShare(m => m >= 3),
    bestOfSeven: seriesCount ? { series: seriesCount, sweep: (bo7['4-0'] ?? 0) / seriesCount, fourOne: (bo7['4-1'] ?? 0) / seriesCount,
      fourTwo: (bo7['4-2'] ?? 0) / seriesCount, fourThree: (bo7['4-3'] ?? 0) / seriesCount } : null,
    homeWins: home ? [bestOfSeven(gameOdds((home.elo - 2 * home.se) / 25)), bestOfSeven(gameOdds((home.elo + 2 * home.se) / 25))]
      .map(x => Math.round(x * 1000) / 1000) : null,
    homeEdge: home,
  };
}

// ---- Counter-Strike (best-of-three series of maps) -----------------------------------------------------------------

/** The field: the sixteen strongest nations of Counter-Strike, a Major's worth. */
export function csField(count = 16) {
  const rng = makeRng(1);
  return Object.keys(counterStrike.rosters).map(id => buildTeam(id, rng, counterStrike)).sort((a, b) => b.str - a.str).slice(0, count);
}

/**
 * The field's series, each meeting every other twice a season, once at each end: the maps' rounds, overtimes and the
 * loser's rounds, the series' scores.
 */
function csMajor(seasons, seed, venue) {
  const nations = csField(16);
  if (nations.length < 4) return null;
  const { played } = playSeasons({ sport: counterStrike, teams: nations, games: 2 * (nations.length - 1), seasons, seed, venue });
  const ends = played.flatMap(g => g.ev.filter(e => e.pts > 0));
  const rounds = played.reduce((sum, g) => sum + g.ev.filter(e => !(e.pts > 0)).length, 0);
  const loserOf = e => Number(String(e.score).split('–')[1]);
  const regulation = ends.filter(e => !e.ot);
  const score = (w, l) => share(played, g => Math.max(g.ga, g.gd) === w && Math.min(g.ga, g.gd) === l);
  return {
    nations: nations.length, series: played.length, maps: ends.length,
    roundsPerMap: rounds / Math.max(1, ends.length),
    overtime: share(ends, e => !!e.ot),
    lopsided: share(regulation, e => loserOf(e) <= 5), close: share(regulation, e => loserOf(e) >= 10),
    sweep: score(2, 0), twoOne: score(2, 1),
    favourite: favouriteRecord(played),
    homeWins: share(played, g => g.winner === g.j),
  };
}

/**
 * Counter-Strike's real figures, from the committed Liquipedia snapshot (scripts/data/counter-strike-elo.json): Counter-
 * Strike 2's maps (MR12) of the export's S-, A- and B-Tier events whose ten players had each played 20 maps before, as
 * every rated player has (`play`: its rounds a map and share to overtime, and by the favourite's odds the loser's rounds
 * in regulation), and the best-of-threes they made up. Null until the first export is synced.
 */
function counterStrikeReal() {
  const file = new URL('./data/counter-strike-elo.json', import.meta.url);
  if (!existsSync(file)) return null;
  const { source, play } = JSON.parse(readFileSync(file, 'utf8'));
  const near = (value, width) => [Math.round((value - width) * 1000) / 1000, Math.round((value + width) * 1000) / 1000];
  // bins: [maps, favourite's wins, overtimes, rounds, halves, half swing, the loser's rounds 0…11 in regulation].
  const loser = new Array(12).fill(0);
  for (const bin of play.bins) bin.slice(6).forEach((n, k) => { loser[k] += n; });
  const regulation = loser.reduce((sum, n) => sum + n, 0);
  const bo3 = play.series?.bo3;
  return {
    note: `the ${play.maps} CS2 maps of the S-, A- and B-Tier events of ${play.from} to ${source.to} whose ten players had each`
      + ` played ${play.minGames} maps, as Liquipedia records them (CC BY-SA 3.0)`,
    roundsPerMap: near(play.rounds, 0.6),
    overtime: near(play.ot, 0.035),
    // The real maps are a mix of matchups unlike the field's, so reported only.
    lopsided: loser.slice(0, 6).reduce((sum, n) => sum + n, 0) / regulation,
    close: loser.slice(10).reduce((sum, n) => sum + n, 0) / regulation,
    bestOfThree: bo3 ? { series: bo3.n, sweep: ((bo3.scores['2-0'] ?? 0) + (bo3.scores['0-2'] ?? 0)) / bo3.n,
      favourite: ((bo3.scores['2-0'] ?? 0) + (bo3.scores['2-1'] ?? 0)) / bo3.n } : null,
    homeEdge: source.home,
  };
}

// ---- Valorant (best-of-three series of maps) -------------------------------------------------------------------------

/** The field: the sixteen strongest nations of Valorant, about a Champions' worth. */
export function vctField(count = 16) {
  const rng = makeRng(1);
  return Object.keys(valorant.rosters).map(id => buildTeam(id, rng, valorant)).sort((a, b) => b.str - a.str).slice(0, count);
}

/**
 * The field's series, each meeting every other twice a season, once at each end: the maps' rounds, overtime and scores,
 * the series' scores.
 */
function vct(seasons, seed, venue) {
  const nations = vctField(16);
  if (nations.length < 4) return null;
  const { played } = playSeasons({ sport: valorant, teams: nations, games: 2 * (nations.length - 1), seasons, seed, venue });
  const ends = played.flatMap(g => g.ev.filter(e => e.pts > 0));
  const score = (w, l) => share(played, g => Math.max(g.ga, g.gd) === w && Math.min(g.ga, g.gd) === l);
  return {
    nations: nations.length, series: played.length, maps: ends.length,
    roundsPerMap: mean(ends.map(e => e.own + e.opp)), overtime: share(ends, e => !!e.ot),
    closeMaps: share(ends, e => !e.ot && e.opp >= 10), routs: share(ends, e => e.opp <= 4),
    sweep: score(2, 0), twoOne: score(2, 1),
    favourite: favouriteRecord(played),
    homeWins: share(played, g => g.winner === g.j),
  };
}

/** A best-of-three won by the side that wins each map with `p`. */
const bestOfThreeMaps = p => p * p * (3 - 2 * p);

/**
 * Valorant's real figures, from the committed vlr.gg snapshot (scripts/data/valorant-elo.json): the last two years' maps
 * of VCT, Challengers and the off-season whose ten players had each played 20 maps before, as every rated player has
 * (`play`), and the host nation's edge at the VCT's LANs (`source.home`, Elo points ± one standard error), as an equal
 * side's best-of-three at home, two errors each way. Null until the first sync.
 */
function valorantReal() {
  const file = new URL('./data/valorant-elo.json', import.meta.url);
  if (!existsSync(file)) return null;
  const { source, play } = JSON.parse(readFileSync(file, 'utf8'));
  if (!play?.maps) return null;
  const near = (value, width) => [Math.round((value - width) * 1000) / 1000, Math.round((value + width) * 1000) / 1000];
  const loser = test => Object.entries(play.losers).filter(([x]) => test(Number(x))).reduce((sum, [, n]) => sum + n, 0) / play.maps;
  const bo3 = play.series.bo3 ?? {};
  const seriesCount = Object.values(bo3).reduce((sum, n) => sum + n, 0);
  const home = source.home;
  const rate = ([n, yes]) => (n ? yes / n : null);
  return {
    note: `the ${play.maps} maps of VCT, Challengers and the off-season of ${play.from} to ${source.to} whose ten players had each played`
      + ` ${play.minGames} maps, as vlr.gg records them`,
    roundsPerMap: near(play.rounds / play.maps, 0.8),
    overtime: near(play.ot / play.maps, 0.04),
    // The real maps' scores are a mix of matchups unlike the field's, so reported only.
    closeMaps: loser(x => x >= 10), routs: loser(x => x <= 4),
    rounds: { afterPistol: rate(play.roundStats.afterPistol), bonus: rate(play.roundStats.bonus), broken: rate(play.roundStats.broken),
      lean: rate(play.roundStats.lean), defence: play.roundStats.rounds ? play.roundStats.defence / play.roundStats.rounds : null },
    bestOfThree: seriesCount ? { series: seriesCount, sweep: (bo3['2-0'] ?? 0) / seriesCount, twoOne: (bo3['2-1'] ?? 0) / seriesCount } : null,
    homeWins: home ? [bestOfThreeMaps(mapOdds((home.elo - 2 * home.se) / 25)), bestOfThreeMaps(mapOdds((home.elo + 2 * home.se) / 25))]
      .map(x => Math.round(x * 1000) / 1000) : null,
    homeEdge: home,
  };
}

// ---- League of Legends (best-of-five series) ------------------------------------------------------------------------

/** The field: the sixteen strongest nations of League of Legends, about a Worlds' worth. */
export function worldsField(count = 16) {
  const rng = makeRng(1);
  return Object.keys(leagueOfLegends.rosters).map(id => buildTeam(id, rng, leagueOfLegends)).sort((a, b) => b.str - a.str).slice(0, count);
}

/** A game's length in minutes from its end event's clock ("31:42"). */
const gameMinutes = e => { const [m, s] = String(e.clock).split(':').map(Number); return m + s / 60; };

/**
 * The field's series, each meeting every other twice a season, once at each end: the games' lengths, kills and Barons,
 * the series' scores.
 */
function worlds(seasons, seed, venue) {
  const nations = worldsField(16);
  if (nations.length < 4) return null;
  const { played } = playSeasons({ sport: leagueOfLegends, teams: nations, games: 2 * (nations.length - 1), seasons, seed, venue });
  const games = played.flatMap(g => g.ev.filter(e => e.pts > 0).map(end => ({ end, barons: g.ev.filter(e => e.kind === 'baron' && e.game === end.game) })));
  const kills = games.map(({ end }) => String(end.score).split('–').map(Number));
  const score = (w, l) => share(played, g => Math.max(g.ga, g.gd) === w && Math.min(g.ga, g.gd) === l);
  return {
    nations: nations.length, series: played.length, games: games.length,
    minutes: mean(games.map(({ end }) => gameMinutes(end))),
    winnerKills: mean(kills.map(k => k[0])), loserKills: mean(kills.map(k => k[1])),
    winnerBaron: share(games, ({ end, barons }) => barons.some(e => e.tid === end.tid)),
    loserBaron: share(games, ({ end, barons }) => barons.some(e => e.tid !== end.tid)),
    sweep: score(3, 0), threeOne: score(3, 1), threeTwo: score(3, 2),
    favourite: favouriteRecord(played),
    homeWins: share(played, g => g.winner === g.j),
  };
}

/**
 * League of Legends' real figures, from the committed gol.gg snapshot (scripts/data/league-of-legends-elo.json): the last
 * two years' games whose ten players had each played 20 games before (`play`): their lengths, and the kills and Barons of
 * the single games whose pages give them. Null until the first sync.
 */
function leagueOfLegendsReal() {
  const file = new URL('./data/league-of-legends-elo.json', import.meta.url);
  if (!existsSync(file)) return null;
  const { source, play } = JSON.parse(readFileSync(file, 'utf8'));
  if (!play?.games) return null;
  const near = (value, width) => [Math.round((value - width) * 1000) / 1000, Math.round((value + width) * 1000) / 1000];
  const bo5 = play.series.bo5 ?? {};
  const seriesCount = Object.values(bo5).reduce((sum, n) => sum + n, 0);
  return {
    note: `the ${play.games} games of ${play.from} to ${source.to} whose ten players had each played ${play.minGames} games, as gol.gg`
      + ` records them (kills and Barons: its ${play.kills.games} single games)`,
    minutes: near(play.minutes.mean, 1.5),
    winnerKills: near(play.kills.winner, 2), loserKills: near(play.kills.loser, 2),
    winnerBaron: near(play.barons.winner, 0.08), loserBaron: near(play.barons.loser, 0.08),
    bestOfFive: seriesCount ? { series: seriesCount, sweep: (bo5['3-0'] ?? 0) / seriesCount, threeOne: (bo5['3-1'] ?? 0) / seriesCount,
      threeTwo: (bo5['3-2'] ?? 0) / seriesCount } : null,
  };
}

/**
 * The cups of an earlier year (docs/design/tennis.md and womens-tennis.md, "Format by year"): `seasonId`'s sixteen
 * strongest nations from its season file, playing each other once a season under that year's format (matchSport). How
 * ties were decided, how many sets the rubbers went to, how many sets reached 6–6 and how the advantage sets that played
 * on ended.
 */
export function cupOfYear(sportId, seasonId, seasons, seed) {
  const folder = sportId === 'womens-tennis' ? 'womens-tennis' : 'tennis';
  const doc = JSON.parse(readFileSync(new URL(`../public/${folder}/${seasonId}.json`, import.meta.url), 'utf8'));
  const season = seasonSport(decodeFootballSet(doc, seasonId));
  const sport = matchSport({ sport: sportId, dataSet: seasonId, dataYear: season.dataYear });
  const nations = davisCupField(16, season);
  const { played } = playSeasons({ sport, teams: nations, games: nations.length - 1, seasons, seed });
  const rubbers = played.flatMap(g => g.ev.filter(e => e.pts > 0 && e.score !== 'w/o').map(e => e.score.split(' ')));
  // Each set's games, the set winner's first (a rubber's score reads from the rubber winner's side: "4–6 6–3 9–7").
  const sets = rubbers.flat().map(set => set.match(/^(\d+)–(\d+)/).slice(1).map(Number).sort((a, b) => b - a));
  const { toWin, bestOf } = sport.rules;
  const decided = Object.fromEntries(Array.from({ length: toWin }, (_, lost) => [`${toWin}–${lost}`,
    share(played, g => Math.max(g.ga, g.gd) === toWin && Math.min(g.ga, g.gd) === lost)]));
  const past = sets.filter(([w]) => w >= 8);
  return {
    season: seasonId, format: sport.rules.id, nations: nations.length, ties: played.length, decided,
    // A best-of-five rubber to its fifth set, a best-of-three one to its third.
    deciders: share(rubbers, r => r.length === bestOf),
    straight: share(rubbers, r => r.length === (bestOf + 1) / 2),
    reachedSixAll: share(sets, ([w, l]) => l >= 6),
    // Of the advantage sets that played on past 7–5: how many ended 8–6, 9–7 or longer.
    past: { sets: past.length, eightSix: share(past, ([w]) => w === 8), nineSeven: share(past, ([w]) => w === 9), longer: share(past, ([w]) => w >= 10) },
    longest: past.reduce((max, [w, l]) => (w > max[0] ? [w, l] : max), [0, 0]).join('–'),
    favourite: favouriteRecord(played),
  };
}

// ---- Rugby league (NRL) ---------------------------------------------------------------------------------------

/** Rounds a season: the NRL's 17 clubs play 24 games each, a bye in each round, as 26 rounds of this schedule give. */
const NRL_ROUNDS = 26;
const NRL_GAMES = 24;

export function nrlSeason(seasons, seed, venue) {
  const clubs = NRL_CLUBS.map(c => buildClub(c, rugbyLeague));
  const { played, tables } = playSeasons({ sport: rugbyLeague, teams: clubs, games: NRL_ROUNDS, seasons, seed, venue });
  const teamPoints = played.flatMap(g => [g.ga, g.gd]);
  const margins = played.map(g => Math.abs(g.ga - g.gd));
  const regulation = played.filter(g => !g.tie);
  // Each player's place: the thirteen by position, the interchange as the bench, as NRL.com's team lists count them.
  const positions = new Map(clubs.map(c => {
    const { starters, bench } = onField(selectLineup(c));
    return [c.id, new Map([...starters.map(slot => [slot.player.name, slot.position]), ...bench.map(slot => [slot.player.name, 'BENCH'])])];
  }));
  const events = played.flatMap(g => g.ev);
  const tries = events.filter(e => scoreKind(e) === 'try' && e.m <= SLICE_MODEL.MINUTES);
  const tryShares = {};
  for (const e of tries) {
    const position = positions.get(e.tid).get(e.name) || 'other';
    tryShares[position] = (tryShares[position] || 0) + 1 / tries.length;
  }
  const firstHalf = events.filter(e => e.m <= SLICE_MODEL.HALF).reduce((s, e) => s + e.pts, 0);
  // Win percentages and records by games played: the byes leave each club a game or two either side of 24.
  const spreads = [], best = [], worst = [];
  for (const { table } of tables) {
    const values = table.map(t => (t.w + t.d / 2) / Math.max(1, t.w + t.d + t.l));
    spreads.push(sd(values));
    best.push(Math.max(...values) * NRL_GAMES);
    worst.push(Math.min(...values) * NRL_GAMES);
  }
  return {
    clubs: clubs.length,
    pointsPerTeam: mean(teamPoints), teamPointsSd: sd(teamPoints),
    triesPerTeam: tries.length / teamPoints.length,
    conversionRate: tries.filter(e => e.pts === 6).length / Math.max(1, tries.length),
    penaltyGoalsPerTeam: events.filter(e => scoreKind(e) === 'penalty' && e.m <= SLICE_MODEL.MINUTES).length / teamPoints.length,
    fieldGoalsPerGame: events.filter(e => scoreKind(e) === 'field').length / played.length,
    goldenPoint: share(played, g => g.tie),
    marginMean: mean(margins), withinSix: share(margins, m => m > 0 && m <= 6), withinTwelve: share(margins, m => m > 0 && m <= 12),
    byThirteenPlus: share(margins, m => m >= 13), byTwentyFivePlus: share(margins, m => m >= 25), byOne: share(margins, m => m === 1),
    nilRate: share(teamPoints, p => p === 0), fortyPlusRate: share(teamPoints, p => p >= 40),
    firstHalfShare: firstHalf / Math.max(1, events.reduce((s, e) => s + e.pts, 0)),
    homeWins: share(played, g => g.winner === g.j),
    winPctSd: mean(spreads), bestWins: mean(best), worstWins: mean(worst),
    favourite: favouriteRecord(played), tryShares, regulationShare: regulation.length / played.length,
  };
}

// ---- Rugby union (the Premiership, the Top 14, the URC) ----------------------------------------------------------------

/**
 * Each league's regular season, rounds a club: the Premiership's ten clubs play 18, the Top 14's fourteen 26, and the URC's
 * twelve European clubs (its four South African sides play on no map) the URC's 18.
 */
export const UNION_LEAGUES = Object.freeze({ Premiership: 18, 'Top 14': 26, URC: 18 });

/** Rugby union's three leagues, each its own clubs over its regular season, their games pooled; each league's spread. */
export function unionSeason(seasons, seed, venue) {
  const played = [], spreads = [], positions = new Map();
  for (const [league, rounds] of Object.entries(UNION_LEAGUES)) {
    const clubs = UNION_CLUBS.filter(c => c.league === league).map(c => buildClub(c, rugbyUnion));
    const run = playSeasons({ sport: rugbyUnion, teams: clubs, games: rounds, seasons, seed: hashStr(`${seed}:${league}`), venue });
    played.push(...run.played);
    for (const { table } of run.tables) spreads.push(sd(table.map(t => (t.w + t.d / 2) / Math.max(1, t.w + t.d + t.l))));
    // Each player's place: the fifteen by position, the replacements as the bench, as RugbyPass's team sheets count them.
    for (const c of clubs) {
      const { starters, bench } = unionOnField(selectLineup(c));
      positions.set(c.id, new Map([...starters.map(slot => [slot.player.name, slot.position]), ...bench.map(slot => [slot.player.name, 'BENCH'])]));
    }
  }
  const teamPoints = played.flatMap(g => [g.regA, g.regD]);
  const margins = played.map(g => Math.abs(g.regA - g.regD));
  const events = played.flatMap(g => g.ev).filter(e => e.m <= UNION_SLICE_MODEL.MINUTES);
  const tries = events.filter(e => unionScoreKind(e) === 'try');
  const tryShares = {};
  for (const e of tries) {
    const position = positions.get(e.tid).get(e.name) || 'other';
    tryShares[position] = (tryShares[position] || 0) + 1 / tries.length;
  }
  return {
    clubs: UNION_CLUBS.length, games: played.length,
    pointsPerTeam: mean(teamPoints), teamPointsSd: sd(teamPoints), triesPerTeam: tries.length / teamPoints.length,
    conversionRate: tries.filter(e => e.pts === 7).length / Math.max(1, tries.length),
    penaltyGoalsPerTeam: events.filter(e => unionScoreKind(e) === 'penalty').length / teamPoints.length,
    dropGoalsPerGame: events.filter(e => unionScoreKind(e) === 'field').length / played.length,
    draws: share(played, g => g.tie), marginMean: mean(margins), byOneToSeven: share(margins, m => m > 0 && m <= 7),
    byFifteenPlus: share(margins, m => m >= 15), byThirtyPlus: share(margins, m => m >= 30),
    nilRate: share(teamPoints, p => p === 0), fortyPlusRate: share(teamPoints, p => p >= 40),
    homeWins: share(played, g => g.winner === g.j), winPctSd: mean(spreads), favourite: favouriteRecord(played), tryShares,
  };
}

/** The earlier NRL seasons played whole beside today's, each under its own rules (src/sports/rugbyLeague.js `rugbyLeagueIn`). */
export const NRL_ERAS = Object.freeze(['nrl-1968', 'nrl-1977', 'nrl-1986', 'nrl-1995', 'nrl-2005']);

/**
 * An earlier NRL season's clubs (public/rugby-league/<id>.json) over its own season's games, under its own points,
 * scoring and extra time: scores count as its league counted them, before golden point (2003) at full time, a level
 * game a draw (`level`), the campaign's extra time deciding only who wins. An odd number of clubs adds a bye, as for
 * today's seventeen.
 */
function nrlEraSeason(id, seasons, seed, venue) {
  const { year } = BUILT_IN_RUGBY_LEAGUE_SEASONS.find(entry => entry.id === id);
  const sport = matchSport({ sport: 'rugby-league', layer: 'clubs', dataSet: id, dataYear: year });
  const clubs = nrlSeasonClubs(fileURLToPath(new URL('..', import.meta.url)), id);
  const { games } = REAL.nrlEras[id];
  const rounds = clubs.length % 2 ? Math.ceil(games * (clubs.length + 1) / clubs.length) : games;
  const { played, tables } = playSeasons({ sport, teams: clubs, games: rounds, seasons, seed, venue });
  const counted = sport.rules.golden ? (g => [g.ga, g.gd]) : (g => [g.regA, g.regD]);
  const teamPoints = played.flatMap(counted);
  const events = played.flatMap(g => g.ev.filter(e => sport.rules.golden || e.m <= SLICE_MODEL.MINUTES));
  const spreads = [], best = [], worst = [];
  for (const { table } of tables) {
    const values = table.map(t => (t.w + t.d / 2) / Math.max(1, t.w + t.d + t.l));
    spreads.push(sd(values));
    best.push(Math.max(...values) * games);
    worst.push(Math.min(...values) * games);
  }
  return {
    id, year, clubs: clubs.length, games, golden: sport.rules.golden, points: [sport.rules.tryPoints, sport.rules.fieldGoalPoints],
    league: NRL_LEAGUE_AVERAGES[id].points,
    pointsPerTeam: mean(teamPoints), triesPerTeam: events.filter(e => scoreKind(e) === 'try').length / teamPoints.length,
    fieldGoalsPerTeam: events.filter(e => scoreKind(e) === 'field').length / teamPoints.length,
    penaltyGoalsPerTeam: events.filter(e => scoreKind(e) === 'penalty').length / teamPoints.length,
    level: share(played, g => g.tie), marginMean: mean(played.map(g => Math.abs(counted(g)[0] - counted(g)[1]))),
    longest: Math.max(0, ...played.filter(g => g.tie).map(g => g.tie.periods.length)),
    winPctSd: mean(spreads), bestWins: mean(best), worstWins: mean(worst),
  };
}

// ---- Real leagues ---------------------------------------------------------------------------------------------

/**
 * What each league looks like in life: the range over the seasons named in `note`, gathered 2026-11-01 from ESPN's and
 * NFL.com's season tables (league totals computed from the per-team tables), Land of Basketball, StatMuse, TSN, The
 * Analyst, RSSSF and the NFL margin data for 1999–2025. Ranges marked "est." are estimates, not sourced figures; a
 * figure no source gave has no range and is reported only.
 */
/**
 * Rugby union's real figures: each the range of its three leagues' pooled seasons 2023/24–2025/26, computed from the
 * committed snapshot (scripts/data/rugby-union-2025-26.json, scripts/lib/rugby-union.mjs `realFigures`), so a resync moves
 * them with it. The model is tuned to 2025/26, the built-in season (`latest`).
 */
function unionReal() {
  const seasons = unionRealFigures(UNION_SNAPSHOT);
  const range = values => [Math.min(...values), Math.max(...values)].map(x => Math.round(x * 1000) / 1000);
  const keys = ['pointsPerTeam', 'teamPointsSd', 'triesPerTeam', 'conversionRate', 'penaltyGoalsPerTeam', 'dropGoalsPerGame', 'draws', 'marginMean',
    'byOneToSeven', 'byFifteenPlus', 'byThirtyPlus', 'nilRate', 'fortyPlusRate', 'homeWins', 'winPctSd'];
  const places = [...new Set(seasons.flatMap(s => Object.keys(s.tryShares)))];
  return {
    note: "the Premiership, Top 14 and URC seasons 2023/24–2025/26, pooled, from RugbyPass's match centre (scripts/lib/rugby-union.mjs)",
    ...Object.fromEntries(keys.map(key => [key, range(seasons.map(s => s[key]))])),
    tryShares: Object.fromEntries(places.map(place => [place, range(seasons.map(s => s.tryShares[place] ?? 0))])),
    latest: seasons[0],
  };
}

export const REAL = Object.freeze({
  rocketLeague: rocketLeagueReal(),
  counterStrike: counterStrikeReal(),
  valorant: valorantReal(),
  leagueOfLegends: leagueOfLegendsReal(),
  football: {
    note: 'Premier League, La Liga, Serie A, Bundesliga and Ligue 1, 2021/22–2024/25',
    goalsPerGame: [2.5, 3.28], drawRate: [0.203, 0.295], goallessRate: [0.029, 0.096],
    // Points per 38 games (the Bundesliga's and Ligue 1's 34 scaled up).
    championPoints38: [79, 101], lastPoints38: [12, 32],
    // The five leagues' top scorers, per 38 games.
    topScorerGoals38: [18, 40],
    // est.: forwards 45–50%, midfielders 30–35%, defenders 10–13% and own goals about 3% of all goals.
    goalShares: { FW: [0.45, 0.55], MF: [0.29, 0.37], DF: [0.1, 0.14] },
    // 44.9% before half-time across 11,000 goals in Europe (Alberti et al., 2013); about 47% in the 2024-25 Premier League.
    firstHalfShare: [0.44, 0.48],
    // World Cup shoot-outs 1982–2026 68.6%, Euros 1976–2024 77.0%, the major tournaments 73.1%.
    penaltyConversion: [0.686, 0.77],
    // Home wins in ninety minutes: the Premier League's 40.8% in 2024/25 and 42.9% in 2021/22 (FootballRates), La
    // Liga's 47.9% in 2022/23 (Statista), the five leagues' mean 45.8% in 2022/23 and 43.0% in 2023/24.
    homeWins: [0.408, 0.479],
  },
  footballKnockouts: {
    note: "men's World Cup knockout games played to the plain rule, 1986–1994 and 2006–2022, counted 2026-11-10 from the "
      + 'Fjelstul World Cup Database (CC BY-SA 4.0: matches.csv, goals.csv); each range runs from the first period to the second',
    // Level after ninety: 17 of 48 games, 28 of 80. Still level after extra time: 10 of 17, 19 of 28. Extra time's goals:
    // 14 in 17, 20 in 28. Shoot-outs: 10 of 48 games, 19 of 80.
    levelAfter90: [0.35, 0.354], levelAfterExtraTime: [0.588, 0.679], extraTimeGoals: [0.714, 0.824], penalties: [0.208, 0.238],
    // The golden goal's World Cups, 1998 and 2002: 9 of 32 level after ninety, 5 of the 9 still level after extra time.
    goldenLevelAfterExtraTime: 0.556,
  },
  nba: {
    note: 'NBA regular seasons 2021/22–2024/25 (2025/26 for the points a team the built-in season plays at)',
    pointsPerTeam: [110.6, 116.5], overtimeRate: [0.047, 0.064], marginMean: [11.2, 13], closeGames: [0.136, 0.157],
    blowouts: [0.15, 0.228], winPctSd: [0.12, 0.161], bestWins: [58, 68], worstWins: [14, 20],
    fortyPointRate: [0.048, 0.083], fiftyPointRate: [0.0073, 0.0102], benchShare: [0.301, 0.312], homeWins: [0.543, 0.58],
  },
  euroleague: {
    note: 'EuroLeague regular seasons 2021/22–2025/26, computed 2026-11-08 from every game in its API; records per 38 games',
    // The built-in clubs play at 2025/26's pace and scoring rate (86.2 points a team); scoring rose from 77.2 in 2021/22.
    pointsPerTeam: [84.1, 86.2], overtimeRate: [0.033, 0.052], marginMean: [10.2, 10.8], closeGames: [0.15, 0.193],
    blowouts: [0.105, 0.158], winPctSd: [0.126, 0.159],
    // 24–27 wins of 34 and 5–8 at the bottom, 26 and 8 of 38 in 2025/26, scaled to 38 games.
    bestWins: [26, 30.2], worstWins: [5.6, 8.9], homeWins: [0.611, 0.655],
  },
  nfl: {
    note: 'NFL regular seasons 2021–2025 (margins 2020–2025, playoffs included)',
    pointsPerTeam: [21.8, 23.0], overtimeRate: [0.048, 0.077], marginMean: [10.6, 11.6], oneScore: [0.507, 0.576],
    byThree: [0.142, 0.162], bySeven: [0.067, 0.087], winPctSd: [0.159, 0.215], bestWins: [13, 15], worstWins: [2, 3],
    homeWins: [0.515, 0.557],
    // Passing 57–59% of touchdowns, rushing 35.5–37%, returns and the defence 4.8–6%, split by position (2023–2025).
    tdShares: { WR: [0.35, 0.4], RB: [0.32, 0.35], TE: [0.128, 0.165], QB: [0.075, 0.09], 'D/ST': [0.048, 0.06] },
    // Extra points made and safeties a season, 2021–2025. Two-point tries made 56.5% of the time in 2023 and 40% in
    // 2024 (47.6% over 2020–2024), after 9.8% of touchdowns in 2024 (Laura Albert's NFL analytics recaps, UW–Madison);
    // est.: about one touchdown in ten goes for two each season.
    xpRate: [0.934, 0.959], twoPointShare: [0.085, 0.11], twoPointRate: [0.4, 0.565], safetiesPerSeason: [8, 17],
  },
  college: collegeReal(),
  // Each FBS season's games between FBS schools that went to overtime, of those ESPN's drives cover to the fourth
  // quarter (sportsdataverse's cfbfastR-cfb-data, cached in data-src/cfb-history/, counted 2026-11-18, 2004–2008 on
  // 2026-11-20): a drive in a fifth period or later, the final margin within 8 (ESPN numbers a few other games' last
  // drives past the fourth quarter).
  collegeOvertime: Object.freeze({ 2004: [21, 441], 2005: [32, 562], 2006: [31, 624], 2007: [30, 622], 2008: [29, 685], 2009: [25, 696],
    2010: [27, 694], 2011: [30, 703], 2012: [44, 717], 2013: [33, 736], 2014: [29, 746],
    2015: [32, 758], 2016: [37, 745], 2017: [28, 769], 2018: [30, 763], 2019: [23, 770], 2020: [21, 528], 2021: [30, 741], 2022: [44, 747],
    2023: [43, 785], 2024: [38, 782], 2025: [44, 807] }),
  mlb: {
    note: 'MLB regular seasons 2022–2025',
    runsPerTeam: [4.28, 4.62], extraInnings: [0.083, 0.089], oneRun: [0.278, 0.294],
    // est.: 7.1% over the first 1,734 games of 2022.
    shutoutRate: [0.06, 0.072],
    homeWins: [0.521, 0.543], winPctSd: [0.071, 0.089], bestWins: [97, 111], worstWins: [41, 55],
  },
  mlbEras: {
    note: 'MLB regular seasons 1968, 1987, 2000 and 2019, each played by its own rules: runs and shutouts a team-game from '
      + 'src/data/mlbLeagueAverages.js (the Baseball Databank), records from the WAR seasons\' snapshots (the Databank\'s)',
    // 43.9% of 2019's extra-inning games ended in the tenth, the last season before the runner on second; 69.1% of 2020's
    // with it (Wikipedia, "Extra innings", https://en.wikipedia.org/w/index.php?oldid=1380896790, read 2026-11-10, citing
    // The Boston Globe of 18 July 2023).
    endedInTenth: { 2019: 0.439, withRunner: 0.691 },
  },
  nhl: {
    note: "NHL regular seasons 2021/22–2025/26, computed 2026-11-07 from every game in the league's own API",
    // Goals a team without a shoot-out's extra goal; the margins are the final scores', which count it.
    goalsPerTeam: [3.01, 3.14], overtime: [0.207, 0.249], shootout: [0.059, 0.091], decidedInOvertime: [0.635, 0.716],
    oneGoal: [0.381, 0.432], twoGoal: [0.175, 0.219], threePlus: [0.393, 0.417], fivePlus: [0.055, 0.065], marginMean: [2.2, 2.31],
    shutoutRate: [0.043, 0.058], homeWins: [0.522, 0.563], winPctSd: [0.082, 0.127], bestWins: [55, 65], worstWins: [19, 25],
    topScorer: [52, 69],
    // est.: 15.2% of the 2025/26 goals of the players on today's rosters.
    defenderGoals: [0.14, 0.17],
  },
  // The earlier seasons NHL_ERAS plays, from the Hockey Databank's Teams.csv (computed 2026-11-10): the games a club
  // played; goals a club a game (NHL_LEAGUE_AVERAGES); the share of games level after sixty (to 1982/83 the ties, none
  // being played on; from 1999/2000 the ties and overtime losses; unknown between, when an overtime win was not kept);
  // the ties left after the five minutes of overtime, 1983/84 to 2003/04; shoot-outs, and level games settled before
  // them (overtime losses less shoot-out losses, of overtime losses; 2003/04: of the overtimes with or without a goal);
  // the spread of the clubs' win shares and the best and worst records in wins, a tie counted as half. A season before
  // the shoot-out plays the playoffs' overtime, so its share of level games settled in the first twenty minutes is the
  // playoffs' of its day (`firstPeriod`, NHL.com's lists: scripts/data/nhl-playoff-overtimes.json).
  nhlEras: {
    '1970/71': { games: 78, goalsPerTeam: 3.12, overtime: 0.158, firstPeriod: 0.89, winPctSd: 0.143, bestWins: 60.5, worstWins: 22.5 },
    '1981/82': { games: 80, goalsPerTeam: 4.01, overtime: 0.176, firstPeriod: 0.904, winPctSd: 0.117, bestWins: 59, worstWins: 24.5 },
    '1992/93': { games: 84, goalsPerTeam: 3.63, ties: 0.099, firstPeriod: 0.761, winPctSd: 0.142, bestWins: 59.5, worstWins: 12 },
    '2003/04': { games: 82, goalsPerTeam: 2.57, overtime: 0.256, ties: 0.138, decidedInOvertime: 0.46, firstPeriod: 0.761, winPctSd: 0.097,
      bestWins: 53.5, worstWins: 25.5 },
    '2010/11': { games: 82, goalsPerTeam: 2.73, overtime: 0.241, shootout: 0.121, decidedInOvertime: 0.498, winPctSd: 0.083, bestWins: 54,
      worstWins: 25 },
  },
  davisCup: {
    note: 'Davis Cup World Group and play-off ties 2003–2016 and the ATP tour, as Tennis Abstract (Jeff Sackmann) measured them',
    // Hosts won 60.9% of 322 ties where Elo expected 53.1%, 7.8 points more, the field's favourites hosting about as often
    // as not.
    homeWins: [0.55, 0.62],
    // About 35% of the ATP's best-of-three matches go to a third set (36% in 2014, 35% in 2023), a mix of matchups
    // unlike a Davis Cup field's, so reported only.
    tourThreeSets: 0.35,
    // The ATP's tour-level best-of-three matches 2022–2025 in Jeff Sackmann's match files (9,454 completed, computed
    // 2026-11-08): 35.9% to a third set, 19.1% of the sets to a tie-break, 2.0% won 6–0. Reported beside the model's.
    tourTiebreakSets: 0.191, tourBagels: 0.02,
  },
  billieJeanKingCup: {
    note: 'the WTA tour\'s best-of-three matches 2022–2025 in Jeff Sackmann\'s match files, 10,229 completed, computed '
      + '2026-11-08; no study of the cup\'s hosts was found, so the hosts\' range is the Davis Cup\'s',
    homeWins: [0.55, 0.62],
    // A mix of matchups unlike a Billie Jean King Cup field's, so reported only: 33.7% of the matches to a third set
    // (35.8% between two top-20 players, the ATP's 36.1%), 11.1% of the sets to a tie-break, 5.0% won 6–0.
    tourThreeSets: 0.337, tourTiebreakSets: 0.111, tourBagels: 0.05,
  },
  // The cups of earlier years, by format (formatsReport): computed 2026-11-10 from Jeff Sackmann's match files (the
  // pinned archives of docs/design/tennis.md and womens-tennis.md), which hold the singles but not the doubles. Reported
  // beside the model's, not tested: a real year's field is not the game's sixteen strongest.
  davisCupFormats: {
    note: "the Davis Cup World Group's best-of-five singles that were live (not shortened to best of three), by era",
    // `deciders` the rubbers to a fifth set, `straight` in three; `reachedSixAll` the sets that reached 6–6; `past` how
    // the advantage sets that played on past 7–5 ended: 8–6, 9–7, longer. 1981–1988: 390 rubbers, 1,448 sets, 186 past
    // 7–5. 1989–2015: 1,721 rubbers, 6,373 sets; its fifth sets, 53 past 7–5. 2016–2018: 160 rubbers, 620 sets.
    // scripts/tennis-formats-real.mjs counts them.
    'davis-cup-advantage': { years: '1981–1988', deciders: 0.213, straight: 0.5, reachedSixAll: 0.128, past: [0.349, 0.247, 0.403] },
    // `decided` the ties settled in the third, fourth and fifth rubber, from 613 ties: a dead rubber was shortened to best
    // of three or not played, so the live ones say when a tie was decided (4 ties read otherwise and are left out).
    'davis-cup-tiebreaks': { years: '1989–2015', deciders: 0.203, straight: 0.5, reachedSixAll: 0.165, decided: [0.349, 0.357, 0.294],
      past: [0.377, 0.189, 0.434] },
    'davis-cup-fifth-set-tiebreak': { years: '2016–2018', deciders: 0.244, straight: 0.369, reachedSixAll: 0.182 },
  },
  fedCupFormats: {
    note: "the Fed Cup World Group's singles, every tie's two or four (the doubles decided only a level tie), by era",
    // `decided` 2–0 and 2–1, or 3–0, 3–1 and 3–2; `deciders` the rubbers to a third set. 1968–1975: 250 ties, 1,118 sets,
    // and with 1977–1979 99 sets past 7–5. 1980–1994: 806 ties, 3,607 sets. 1995–2017: 265 ties, 2,399 sets. From 1980
    // only a deciding set played on past 7–5: the World Group's 70 of 1980–2017.
    'fed-cup-three-advantage': { years: '1968–1975', decided: [0.648, 0.352], deciders: 0.236, reachedSixAll: 0.06, past: [0.545, 0.212, 0.242] },
    'fed-cup-three': { years: '1980–1994', decided: [0.576, 0.424], deciders: 0.238, reachedSixAll: 0.072, past: [0.386, 0.243, 0.371] },
    'fed-cup-five': { years: '1995–2017', decided: [0.385, 0.34, 0.275], deciders: 0.316, reachedSixAll: 0.103, past: [0.386, 0.243, 0.371] },
  },
  union: unionReal(),
  nrl: {
    note: "NRL regular seasons 2021–2025, computed 2026-11-08 from every game in NRL.com's draw and match centre "
      + '(scripts/lib/nrl-seasons.mjs)',
    pointsPerTeam: [21.6, 23.5], teamPointsSd: [11.6, 13.0], triesPerTeam: [3.8, 4.11], conversionRate: [0.738, 0.766],
    penaltyGoalsPerTeam: [0.375, 0.444], fieldGoalsPerGame: [0.083, 0.198],
    // Level after eighty minutes: 1.6% of 2021's games, 3.6% of 2022's and 4.9% of each season since.
    goldenPoint: [0.016, 0.049],
    marginMean: [14.6, 18.3], withinSix: [0.219, 0.338], withinTwelve: [0.391, 0.539], byThirteenPlus: [0.456, 0.609],
    byTwentyFivePlus: [0.181, 0.302], byOne: [0.034, 0.069], nilRate: [0.01, 0.036], fortyPlusRate: [0.078, 0.128],
    firstHalfShare: [0.481, 0.501], homeWins: [0.536, 0.589], winPctSd: [0.154, 0.223], bestWins: [18, 21], worstWins: [3, 6],
    // 2023–2025, by the scorer's place in the team list.
    tryShares: { WG: [0.292, 0.3], CE: [0.155, 0.184], FB: [0.086, 0.114], SR: [0.104, 0.111], FE: [0.062, 0.066],
      HB: [0.048, 0.054], PR: [0.038, 0.04], HK: [0.029, 0.034], LK: [0.015, 0.025], BENCH: [0.111, 0.134] },
  },
  // The earlier seasons NRL_ERAS plays, from their snapshots (scripts/data/rugby-league-seasons/<id>.json: the Rugby
  // League Project's results to 1997, NRL.com's draw from 1998) and src/data/nrlLeagueAverages.js: the games a club
  // played; points a team a game; tries and field goals a team a game; the share of games drawn (level at full time
  // before golden point; 2005's, still level after its ten minutes); the mean margin; the spread of the clubs' win shares
  // and the best and worst records in wins.
  nrlEras: {
    'nrl-1968': { games: 22, pointsPerTeam: 14.818, triesPerTeam: 2.189, fieldGoalsPerTeam: 0.743, draws: 0.03, marginMean: 9.5,
      winPctSd: 0.199, bestWins: 16, worstWins: 2 },
    'nrl-1977': { games: 22, pointsPerTeam: 15.811, triesPerTeam: 2.914, fieldGoalsPerTeam: 0.04, draws: 0.023, marginMean: 12.227,
      winPctSd: 0.236, bestWins: 19, worstWins: 2 },
    'nrl-1986': { games: 24, pointsPerTeam: 15.997, triesPerTeam: 2.517, fieldGoalsPerTeam: 0.233, draws: 0.032, marginMean: 11.853,
      winPctSd: 0.125, bestWins: 16, worstWins: 7 },
    'nrl-1995': { games: 22, pointsPerTeam: 21.066, triesPerTeam: 3.685, fieldGoalsPerTeam: 0.102, draws: 0.014, marginMean: 17.941,
      winPctSd: 0.234, bestWins: 20, worstWins: 2 },
    'nrl-2005': { games: 24, pointsPerTeam: 23.494, triesPerTeam: 4.14, fieldGoalsPerTeam: 0.077, draws: 0.006, marginMean: 15.756,
      winPctSd: 0.104, bestWins: 16, worstWins: 8 },
  },
});

const row = (label, value, range, format = num) => {
  const inside = !range || (value >= range[0] && value <= range[1]);
  const real = range ? `${format(range[0])} – ${format(range[1])}` : '';
  return `  ${inside ? ' ' : '!'} ${label.padEnd(34)} ${String(format(value)).padStart(10)}   ${real}`;
};

/** `home`: every fixture is played at its defender's home (the Home advantage launch rule); neutral by default. */
export function realismReport({ seasons = 40, seed = 20261101, home = false } = {}) {
  const leagues = ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1'];
  const venue = home ? { home: true } : undefined;
  return {
    home,
    football: leagues.map(league => footballLeague(league, seasons, hashStr(`${seed}:${league}`), venue)),
    // Today's rules, and the golden goal's (1997/98) and the silver goal's (2003/04) seasons: ten rounds a season, as only
    // the scores are drawn and a quarter of the games go to extra time.
    footballKnockouts: footballKnockouts(seasons * 10, hashStr(`${seed}:football-knockouts`), venue),
    goldenGoalKnockouts: footballKnockouts(seasons * 10, hashStr(`${seed}:golden-goal-knockouts`), venue, 1998),
    silverGoalKnockouts: footballKnockouts(seasons * 10, hashStr(`${seed}:silver-goal-knockouts`), venue, 2004),
    nba: nbaSeason(seasons, hashStr(`${seed}:nba`), venue),
    euroleague: euroleagueSeason(seasons, hashStr(`${seed}:euroleague`), venue),
    nfl: nflSeason(seasons * 4, hashStr(`${seed}:nfl`), venue),
    nflEras: NFL_ERAS.map(id => nflEra(id, seasons * 4, hashStr(`${seed}:${id}`), venue)),
    college: collegeSeason(seasons * 4, hashStr(`${seed}:college`), venue),
    collegeSeasons: collegeOwnSchedules(seasons, hashStr(`${seed}:college-seasons`), venue),
    mlb: mlbSeason(seasons, hashStr(`${seed}:mlb`), venue),
    mlbEras: MLB_ERAS.map(year => mlbSeason(seasons, hashStr(`${seed}:mlb:${year}`), venue, year)),
    nhl: nhlSeason(seasons, hashStr(`${seed}:nhl`), venue),
    nhlEras: NHL_ERAS.map(id => nhlEraSeason(id, seasons, hashStr(`${seed}:${id}`), venue)),
    davisCup: davisCup(seasons, hashStr(`${seed}:davis-cup`), venue),
    billieJeanKingCup: davisCup(seasons, hashStr(`${seed}:billie-jean-king-cup`), venue, womensTennis),
    union: unionSeason(seasons, hashStr(`${seed}:union`), venue),
    nrl: nrlSeason(seasons, hashStr(`${seed}:nrl`), venue),
    nrlEras: NRL_ERAS.map(id => nrlEraSeason(id, seasons, hashStr(`${seed}:${id}`), venue)),
    rocketLeague: rlcs(seasons, hashStr(`${seed}:rocket-league`), venue),
    counterStrike: csMajor(seasons, hashStr(`${seed}:counter-strike`), venue),
    valorant: vct(seasons, hashStr(`${seed}:valorant`), venue),
    leagueOfLegends: worlds(seasons, hashStr(`${seed}:league-of-legends`), venue),
  };
}

/** A season of each earlier format the cups played (docs/design/tennis.md and womens-tennis.md, "Format by year"). */
export const FORMAT_SEASONS = Object.freeze([['tennis', 'tennis-1985'], ['tennis', 'tennis-2005'], ['tennis', 'tennis-2017'],
  ['womens-tennis', 'wta-1972'], ['womens-tennis', 'wta-1985'], ['womens-tennis', 'wta-2005']]);

/** The earlier years' cups (cupOfYear), each season's sixteen strongest nations, at a neutral venue. */
export function formatsReport({ seasons = 40, seed = 20261101 } = {}) {
  return FORMAT_SEASONS.map(([sport, id]) => cupOfYear(sport, id, seasons, hashStr(`${seed}:${id}`)));
}

function printFormats(formats) {
  const lines = ['\nThe cups by year — each season\'s sixteen strongest nations under its year\'s format (real: the World Group of the years named)'];
  const line = (label, value, real) => `  ${label.padEnd(36)} ${String(value).padStart(10)}   ${real == null ? '' : pct(real)}`;
  for (const cup of formats) {
    const real = REAL.davisCupFormats[cup.format] || REAL.fedCupFormats[cup.format] || null;
    lines.push(`\n${cup.season} (${cup.format}), ${cup.ties} ties${real ? ` — real: ${real.years}` : ''}`);
    Object.entries(cup.decided).forEach(([score, value], i) => lines.push(line(`ties won ${score}`, pct(value), real?.decided?.[i])));
    lines.push(line('rubbers to the deciding set', pct(cup.deciders), real?.deciders));
    lines.push(line('rubbers in straight sets', pct(cup.straight), real?.straight));
    lines.push(line('sets that reached 6–6', pct(cup.reachedSixAll), real?.reachedSixAll));
    if (cup.past.sets) {
      ['8–6', '9–7', 'longer'].forEach((label, i) => lines.push(line(`sets past 7–5 ending ${label}`, pct([cup.past.eightSix, cup.past.nineSeven, cup.past.longer][i]), real?.past?.[i])));
      lines.push(line('the longest set', cup.longest));
    }
    lines.push(line('favourite wins', pct(cup.favourite.wins)));
  }
  return lines.join('\n');
}

function print(report) {
  const lines = [`Venue: ${report.home ? 'the defender at home (Home advantage on)' : 'neutral (Home advantage off, the default)'}`];
  for (const f of report.football) {
    const scale = 38 / f.games;
    const r = REAL.football;
    lines.push(`\n${f.league} — ${f.clubs} clubs, ${f.games} games (real: ${r.note})`);
    lines.push(row('goals a game', f.goalsPerGame, r.goalsPerGame));
    lines.push(row('team goals variance / mean', f.teamGoalsVarianceToMean, r.teamGoalsVarianceToMean));
    lines.push(row('draws', f.drawRate, r.drawRate, pct));
    lines.push(row('home (defending) side wins in 90', f.homeWins, r.homeWins, pct));
    lines.push(row('0-0', f.goallessRate, r.goallessRate, pct));
    lines.push(row('six or more goals', f.overFiveRate, null, pct));
    lines.push(row('won by three or more', f.marginThreePlus, null, pct));
    lines.push(row('champion points (per 38)', f.championPoints * scale, r.championPoints38, x => num(x, 0)));
    lines.push(row('bottom club points (per 38)', f.lastPoints * scale, r.lastPoints38, x => num(x, 0)));
    lines.push(row('points SD (per 38)', f.pointsSd * scale, r.pointsSd38, x => num(x, 1)));
    lines.push(row('top scorer goals (per 38)', f.topScorerGoals * scale, r.topScorerGoals38, x => num(x, 0)));
    lines.push(row('favourite wins / draws', f.favourite.wins, null, x => `${pct(x)} / ${pct(f.favourite.draws)}`));
    for (const pos of ['FW', 'MF', 'DF']) lines.push(row(`goals by ${pos}`, f.goalShares[pos], r.goalShares[pos], pct));
    lines.push(row('first-half goals', f.goalMinutes[0] + f.goalMinutes[1] + f.goalMinutes[2], r.firstHalfShare, pct));
    lines.push(row('penalty conversion (shoot-outs)', f.penaltyConversion, r.penaltyConversion, pct));
    lines.push(`    scorelines: ${f.commonScores.join(', ')}`);
  }
  const k = report.footballKnockouts, rk = REAL.footballKnockouts;
  lines.push(`\nFootball knockouts — the ${k.nations} strongest nations, ${k.games} games (real: ${rk.note})`);
  lines.push(row('level after 90', k.levelAfter90, rk.levelAfter90, pct));
  lines.push(row('extra times still level after 120', k.levelAfterExtraTime, rk.levelAfterExtraTime, pct));
  lines.push(row('extra time goals a game', k.extraTimeGoals, rk.extraTimeGoals));
  lines.push(row('games to penalties', k.penalties, rk.penalties, pct));
  lines.push(row('penalty conversion (shoot-outs)', k.penaltyConversion, REAL.football.penaltyConversion, pct));
  lines.push(row('attacker wins a level game', k.attackerWinsLevel, null, pct));
  lines.push(row('golden goal: extra times still level', report.goldenGoalKnockouts.levelAfterExtraTime, null, pct));
  lines.push(`      (the World Cups of 1998 and 2002: ${pct(rk.goldenLevelAfterExtraTime)}, 5 of 9)`);
  lines.push(row('silver goal: extra times still level', report.silverGoalKnockouts.levelAfterExtraTime, null, pct));
  const n = report.nba, rn = REAL.nba;
  lines.push(`\nNBA — ${n.clubs} clubs, 82 games (real: ${rn.note})`);
  lines.push(row('points a team', n.pointsPerTeam, rn.pointsPerTeam, x => num(x, 1)));
  lines.push(row('team points SD', n.teamPointsSd, rn.teamPointsSd, x => num(x, 1)));
  lines.push(row('overtime', n.overtimeRate, rn.overtimeRate, pct));
  lines.push(row('mean margin', n.marginMean, rn.marginMean, x => num(x, 1)));
  lines.push(row('decided by 3 or fewer', n.closeGames, rn.closeGames, pct));
  lines.push(row('decided by 20 or more', n.blowouts, rn.blowouts, pct));
  lines.push(row('win% SD', n.winPctSd, rn.winPctSd, x => num(x, 3)));
  lines.push(row('best record (wins)', n.bestWins, rn.bestWins, x => num(x, 0)));
  lines.push(row('worst record (wins)', n.worstWins, rn.worstWins, x => num(x, 0)));
  lines.push(row('favourite wins', n.favourite.wins, rn.favouriteWins, pct));
  lines.push(row("team's top scorer (points)", n.topScorerMean, rn.topScorerMean, x => num(x, 1)));
  lines.push(row('40-point games (per team game)', n.fortyPointRate, rn.fortyPointRate, pct));
  lines.push(row('50-point games (per team game)', n.fiftyPointRate, rn.fiftyPointRate, pct));
  lines.push(row("bench's share of the points", n.benchShare, rn.benchShare, pct));
  lines.push(row('home (defending) side wins', n.homeWins, rn.homeWins, pct));
  const e = report.euroleague, re = REAL.euroleague;
  lines.push(`
EuroLeague — ${e.clubs} clubs, ${e.games} games (real: ${re.note})`);
  lines.push(row('points a team', e.pointsPerTeam, re.pointsPerTeam, x => num(x, 1)));
  lines.push(row('team points SD', e.teamPointsSd, null, x => num(x, 1)));
  lines.push(row('overtime', e.overtimeRate, re.overtimeRate, pct));
  lines.push(row('mean margin', e.marginMean, re.marginMean, x => num(x, 1)));
  lines.push(row('decided by 3 or fewer', e.closeGames, re.closeGames, pct));
  lines.push(row('decided by 20 or more', e.blowouts, re.blowouts, pct));
  lines.push(row('win% SD', e.winPctSd, re.winPctSd, x => num(x, 3)));
  lines.push(row('best record (wins)', e.bestWins, re.bestWins, x => num(x, 1)));
  lines.push(row('worst record (wins)', e.worstWins, re.worstWins, x => num(x, 1)));
  lines.push(row('favourite wins', e.favourite.wins, null, pct));
  lines.push(row('home (defending) side wins', e.homeWins, re.homeWins, pct));
  const a = report.nfl, ra = REAL.nfl;
  lines.push(`\nNFL — ${a.clubs} clubs, 17 games (real: ${ra.note})`);
  lines.push(row('points a team', a.pointsPerTeam, ra.pointsPerTeam, x => num(x, 1)));
  lines.push(row('team points SD', a.teamPointsSd, ra.teamPointsSd, x => num(x, 1)));
  lines.push(row('overtime', a.overtimeRate, ra.overtimeRate, pct));
  lines.push(row('shutouts (per team game)', a.shutoutRate, ra.shutoutRate, pct));
  lines.push(row('mean margin', a.marginMean, ra.marginMean, x => num(x, 1)));
  lines.push(row('one-score games (≤ 8)', a.oneScore, ra.oneScore, pct));
  lines.push(row('decided by exactly 3', a.byThree, ra.byThree, pct));
  lines.push(row('decided by exactly 7', a.bySeven, ra.bySeven, pct));
  lines.push(row('win% SD', a.winPctSd, ra.winPctSd, x => num(x, 3)));
  lines.push(row('best record (wins)', a.bestWins, ra.bestWins, x => num(x, 1)));
  lines.push(row('worst record (wins)', a.worstWins, ra.worstWins, x => num(x, 1)));
  lines.push(row('favourite wins', a.favourite.wins, ra.favouriteWins, pct));
  lines.push(row('home (defending) side wins', a.homeWins, ra.homeWins, pct));
  for (const group of ['WR', 'RB', 'TE', 'QB', 'D/ST']) {
    lines.push(row(`touchdowns by ${group}`, a.tdShares[group] || 0, ra.tdShares[group], pct));
  }
  lines.push(row('extra points made', a.xpRate, ra.xpRate, pct));
  lines.push(row('touchdowns going for two', a.twoPointShare, ra.twoPointShare, pct));
  lines.push(row('two-point tries made', a.twoPointRate, ra.twoPointRate, pct));
  lines.push(row('safeties a season', a.safetiesPerSeason, ra.safetiesPerSeason, x => num(x, 1)));
  lines.push(`    team scores: ${a.commonScores.join(', ')}`);
  lines.push('\nNFL and AFL seasons by era — each season\'s clubs under its own day\'s rules (real: its league\'s regular season)');
  lines.push(`  ${'season'.padEnd(10)} ${'overtime'.padEnd(9)} ${'points a team'.padEnd(15)} ${'touchdowns'.padEnd(13)} ${'field goals'.padEnd(13)}`
    + ` ${'extra points'.padEnd(15)} ${'going for two'.padEnd(15)} ${'level at 60'.padEnd(14)}`);
  const pair = (sim, real, format) => `${format(sim)} (${real == null ? '—' : format(real)})`;
  for (const e of report.nflEras) {
    lines.push(`  ${`${e.league} ${e.year}`.padEnd(10)} ${e.overtimeRule.padEnd(9)} ${pair(e.pointsPerTeam, e.realPoints, x => num(x, 1)).padEnd(15)}`
      + ` ${pair(e.touchdowns, e.realTouchdowns, x => num(x, 2)).padEnd(13)} ${pair(e.fieldGoals, e.realFieldGoals, x => num(x, 2)).padEnd(13)}`
      + ` ${pair(e.xpRate, e.realXpRate, pct).padEnd(15)} ${pair(e.twoPointShare, e.realTwoPointShare, pct).padEnd(15)}`
      + ` ${pair(e.overtimeRate, e.realLevel, pct).padEnd(14)}`);
  }
  lines.push('  the computed seasons on their own schedules (real: the season\'s games)');
  lines.push(`  ${'season'.padEnd(10)} ${'win% SD'.padEnd(15)} ${'one-score (≤ 8)'.padEnd(17)} ${'by exactly 3'.padEnd(15)} ${'by exactly 7'.padEnd(15)}`);
  for (const e of report.nflEras.filter(era => era.ownSchedule)) {
    const own = e.ownSchedule, real = e.realOwnSchedule;
    lines.push(`  ${`${e.league} ${e.year}`.padEnd(10)} ${pair(own.winPctSd, real.winPctSd, x => num(x, 3)).padEnd(15)}`
      + ` ${pair(own.oneScore, real.oneScore, pct).padEnd(17)} ${pair(own.byThree, real.byThree, pct).padEnd(15)} ${pair(own.bySeven, real.bySeven, pct).padEnd(15)}`);
  }
  const c = report.college, rc = REAL.college;
  lines.push(`\nCollege football — ${c.schools} FBS schools of College Football 27 in conference seasons, ${num(c.gamesPerSeason, 0)} games a`
    + ` season (real: ${rc.note})`);
  lines.push(row('points a team', c.pointsPerTeam, rc.pointsPerTeam, x => num(x, 2)));
  lines.push(row('touchdowns a team', c.touchdowns, rc.touchdowns, x => num(x, 2)));
  lines.push(row('field goals made a team', c.fieldGoals, rc.fieldGoals, x => num(x, 2)));
  lines.push(row('overtime', c.overtimeRate, rc.overtimeRate, pct));
  lines.push(row('conference margin SD (schools)', c.conferenceMarginSd, rc.conferenceMarginSd, x => num(x, 2)));
  lines.push(row('mean margin', c.marginMean, rc.marginMean, x => num(x, 1)));
  lines.push(row('one-score games (≤ 8)', c.oneScore, rc.oneScore, pct));
  lines.push(row('decided by exactly 3', c.byThree, rc.byThree, pct));
  lines.push(row('decided by exactly 7', c.bySeven, rc.bySeven, pct));
  lines.push(row('decided by 21 or more', c.blowouts, rc.blowouts, pct));
  lines.push(row('extra points made', c.xpRate, rc.xpRate, pct));
  lines.push(row('touchdowns going for two', c.twoPointShare, rc.twoPointShare, pct));
  lines.push(row('favourite wins', c.favourite.wins, null, pct));
  lines.push('\nFBS seasons 2004–2025 on their own schedules — each season\'s computed schools under its own day\'s rules, every'
    + ' game between two of them (real: the season\'s games)');
  lines.push(`  ${'season'.padEnd(7)} ${'win% SD'.padEnd(15)} ${'luck (SRS σ)'.padEnd(13)} ${'points a team'.padEnd(15)} ${'mean margin'.padEnd(13)}`
    + ` ${'one-score (≤ 8)'.padEnd(17)} ${'overtime'.padEnd(13)}`);
  const seasonRow = (label, s, real) => `  ${label.padEnd(7)} ${pair(s.winPctSd, real.winPctSd, x => num(x, 3)).padEnd(15)}`
    + ` ${pair(s.sigma, real.sigma, x => num(x, 1)).padEnd(13)} ${pair(s.pointsPerTeam, real.pointsPerTeam, x => num(x, 1)).padEnd(15)}`
    + ` ${pair(s.marginMean, real.marginMean, x => num(x, 1)).padEnd(13)} ${pair(s.oneScore, real.oneScore, pct).padEnd(17)}`
    + ` ${pair(s.overtimeRate, real.overtimeRate, pct).padEnd(13)}`;
  for (const s of report.collegeSeasons) lines.push(seasonRow(String(s.year), s, s.real));
  const average = key => mean(report.collegeSeasons.map(s => s[key])), realAverage = key => mean(report.collegeSeasons.map(s => s.real[key]));
  const keys = ['winPctSd', 'sigma', 'pointsPerTeam', 'marginMean', 'oneScore', 'overtimeRate'];
  lines.push(seasonRow('mean', Object.fromEntries(keys.map(key => [key, average(key)])), Object.fromEntries(keys.map(key => [key, realAverage(key)]))));
  const m = report.mlb, rm = REAL.mlb;
  lines.push(`\nMLB — ${m.clubs} clubs, 162 games (real: ${rm.note})`);
  lines.push(row('runs a team', m.runsPerTeam, rm.runsPerTeam));
  lines.push(row('team runs SD', m.teamRunsSd, rm.teamRunsSd));
  lines.push(row('extra innings', m.extraInnings, rm.extraInnings, pct));
  lines.push(row('one-run games', m.oneRun, rm.oneRun, pct));
  lines.push(row('shutouts (per team game)', m.shutoutRate, rm.shutoutRate, pct));
  lines.push(row('home (defending) side wins', m.homeWins, rm.homeWins, pct));
  lines.push(row('win% SD', m.winPctSd, rm.winPctSd, x => num(x, 3)));
  lines.push(row('best record (wins)', m.bestWins, rm.bestWins, x => num(x, 0)));
  lines.push(row('worst record (wins)', m.worstWins, rm.worstWins, x => num(x, 0)));
  lines.push(row('favourite wins', m.favourite.wins, rm.favouriteWins, pct));
  lines.push(row('extras ended in the tenth', m.endedInTenth, null, pct));
  lines.push(`      (${pct(REAL.mlbEras.endedInTenth.withRunner)} in 2020, the runner's first season)`);
  // A real season's figure as a range of itself: runs within 3%, shutouts within a point and a half.
  const around = (value, part) => (value == null ? null : [value * (1 - part), value * (1 + part)]);
  for (const era of report.mlbEras) {
    const real = mlbEraReal(era.year);
    lines.push(`\nMLB ${era.year} by its own rules — ${era.clubs} clubs, 162 games (real: ${REAL.mlbEras.note})`);
    lines.push(row('runs a team', era.runsPerTeam, around(real.runsPerTeam, 0.03)));
    lines.push(row('shutouts (per team game)', era.shutoutRate, real.shutoutRate == null ? null : [real.shutoutRate - 0.015, real.shutoutRate + 0.015], pct));
    lines.push(row('extra innings', era.extraInnings, null, pct));
    lines.push(row('extras ended in the tenth', era.endedInTenth, REAL.mlbEras.endedInTenth[era.year] == null ? null
      : [REAL.mlbEras.endedInTenth[era.year] - 0.04, REAL.mlbEras.endedInTenth[era.year] + 0.04], pct));
    lines.push(row('games past fifteen innings', era.pastFifteen, null, x => `${(100 * x).toFixed(2)}%`));
    lines.push(row('one-run games', era.oneRun, null, pct));
    lines.push(row('win% SD', era.winPctSd, null, x => num(x, 3)));
    if (real.winPctSd != null) lines.push(`      (the real ${era.year}: ${num(real.winPctSd, 3)}, best ${num(real.bestWins, 0)} wins, worst ${num(real.worstWins, 0)} a 162)`);
    lines.push(row('best record (wins)', era.bestWins, null, x => num(x, 0)));
    lines.push(row('worst record (wins)', era.worstWins, null, x => num(x, 0)));
  }
  const h = report.nhl, rh = REAL.nhl;
  lines.push(`\nNHL — ${h.clubs} clubs, 82 games (real: ${rh.note})`);
  lines.push(row('goals a team', h.goalsPerTeam, rh.goalsPerTeam));
  lines.push(row('team goals SD', h.teamGoalsSd, rh.teamGoalsSd));
  lines.push(row('overtime or shoot-out', h.overtime, rh.overtime, pct));
  lines.push(row('shoot-outs', h.shootout, rh.shootout, pct));
  lines.push(row('overtimes decided before a shoot-out', h.decidedInOvertime, rh.decidedInOvertime, pct));
  lines.push(row('won by one', h.oneGoal, rh.oneGoal, pct));
  lines.push(row('won by two', h.twoGoal, rh.twoGoal, pct));
  lines.push(row('won by three or more', h.threePlus, rh.threePlus, pct));
  lines.push(row('won by five or more', h.fivePlus, rh.fivePlus, pct));
  lines.push(row('mean margin', h.marginMean, rh.marginMean));
  lines.push(row('shutouts (per team game)', h.shutoutRate, rh.shutoutRate, pct));
  lines.push(row('home (defending) side wins', h.homeWins, rh.homeWins, pct));
  lines.push(row('win% SD', h.winPctSd, rh.winPctSd, x => num(x, 3)));
  lines.push(row('best record (wins)', h.bestWins, rh.bestWins, x => num(x, 0)));
  lines.push(row('worst record (wins)', h.worstWins, rh.worstWins, x => num(x, 0)));
  lines.push(row('favourite wins', h.favourite.wins, rh.favouriteWins, pct));
  lines.push(row('top scorer (goals)', h.topScorer, rh.topScorer, x => num(x, 0)));
  lines.push(row('goals by defenders', h.defenderGoals, rh.defenderGoals, pct));
  // Each earlier season beside its own league's figure, within what a season's sampling and the season's records allow.
  const near = (value, tolerance) => (Number.isFinite(value) ? [value - tolerance, value + tolerance] : null);
  for (const era of report.nhlEras) {
    const real = REAL.nhlEras[era.season];
    const overtime = era.playoffOvertime ? "the playoffs' twenty-minute overtimes" : 'five minutes at four on four, then a shoot-out';
    lines.push(`\nNHL ${era.season} — ${era.clubs} clubs, ${era.games} games, ${overtime} (real: the Hockey Databank, NHL.com's playoff overtimes)`);
    lines.push(row('goals a team', era.goalsPerTeam, near(real.goalsPerTeam, 0.05)));
    lines.push(row('level after sixty', era.overtime, near(real.overtime, 0.02), pct));
    if (real.ties !== undefined) lines.push(`      (ties after the regular season's five-minute overtime: ${pct(real.ties)})`);
    if (era.playoffOvertime) lines.push(row('level games settled in the first period', era.firstPeriod, near(real.firstPeriod, 0.03), pct));
    else {
      lines.push(row('shoot-outs', era.shootout, near(real.shootout, 0.02), pct));
      lines.push(row('level games settled in the overtime', era.decidedInOvertime, near(real.decidedInOvertime, 0.04), pct));
    }
    lines.push(row('longest overtime (periods)', era.longest, null, x => num(x, 0)));
    lines.push(row('mean margin', era.marginMean, null));
    lines.push(row('win% SD', era.winPctSd, near(real.winPctSd, 0.02), x => num(x, 3)));
    lines.push(row(`best record (wins of ${era.games})`, era.bestWins, near(real.bestWins, 4), x => num(x, 0)));
    lines.push(row(`worst record (wins of ${era.games})`, era.worstWins, near(real.worstWins, 4), x => num(x, 0)));
  }
  for (const [cup, t, rt, tour] of [['Davis Cup', report.davisCup, REAL.davisCup, 'ATP'],
    ['Billie Jean King Cup', report.billieJeanKingCup, REAL.billieJeanKingCup, 'WTA']]) {
    lines.push(`\n${cup} — the ${t.nations} strongest nations, ${t.ties} ties (real: ${rt.note})`);
    lines.push(row('ties won 3–0', t.sweep, null, pct));
    lines.push(row('ties won 3–1', t.threeOne, null, pct));
    lines.push(row('ties won 3–2', t.decider, null, pct));
    lines.push(row('rubbers to a third set', t.threeSets, null, pct));
    lines.push(`      (the ${tour} tour's best-of-three matches: about ${pct(rt.tourThreeSets)}, a different mix of matchups)`);
    lines.push(row('sets decided in a tie-break', t.tiebreakSets, null, pct));
    lines.push(`      (the ${tour} tour's sets: ${pct(rt.tourTiebreakSets)})`);
    lines.push(row('sets won 6–0', t.bagels, null, pct));
    lines.push(`      (the ${tour} tour's sets: ${pct(rt.tourBagels)})`);
    lines.push(row('favourite wins', t.favourite.wins, null, pct));
    lines.push(row('host (defending) side wins', t.homeWins, rt.homeWins, pct));
  }
  const rl = report.rocketLeague, rlReal = REAL.rocketLeague;
  if (rl && rlReal) {
    lines.push(`\nRocket League — the ${rl.nations} strongest nations, ${rl.series} series of best of seven, ${rl.games} games (real: ${rlReal.note})`);
    lines.push(row('goals a game', rl.goalsPerGame, rlReal.goalsPerGame, x => num(x, 2)));
    lines.push(row('games to overtime', rl.overtime, rlReal.overtime, pct));
    lines.push(row('games won by one', rl.byOne, null, pct));
    lines.push(`      (the real games: ${pct(rlReal.byOne)}, a different mix of matchups)`);
    lines.push(row('games won by two', rl.byTwo, null, pct));
    lines.push(`      (the real games: ${pct(rlReal.byTwo)})`);
    lines.push(row('games won by three or more', rl.byThreePlus, null, pct));
    lines.push(`      (the real games: ${pct(rlReal.byThreePlus)})`);
    for (const [label, key] of [['series won 4–0', 'sweep'], ['series won 4–1', 'fourOne'], ['series won 4–2', 'fourTwo'], ['series won 4–3', 'fourThree']]) {
      lines.push(row(label, rl[key], null, pct));
      if (rlReal.bestOfSeven) lines.push(`      (the real best-of-sevens, ${rlReal.bestOfSeven.series}: ${pct(rlReal.bestOfSeven[key])})`);
    }
    lines.push(row('favourite wins', rl.favourite.wins, null, pct));
    lines.push(row('home (defending) side wins', rl.homeWins, report.home ? rlReal.homeWins : null, pct));
  }
  const cs = report.counterStrike, csReal = REAL.counterStrike;
  if (cs && csReal) {
    lines.push(`\nCounter-Strike — the ${cs.nations} strongest nations, ${cs.series} series of best of three, ${cs.maps} maps (real: ${csReal.note})`);
    lines.push(row('rounds a map', cs.roundsPerMap, csReal.roundsPerMap, x => num(x, 2)));
    lines.push(row('maps to overtime', cs.overtime, csReal.overtime, pct));
    lines.push(row('maps won 13–5 or wider', cs.lopsided, null, pct));
    lines.push(`      (the real maps: ${pct(csReal.lopsided)}, a different mix of matchups)`);
    lines.push(row('maps won 13–10 or 13–11', cs.close, null, pct));
    lines.push(`      (the real maps: ${pct(csReal.close)})`);
    lines.push(row('series won 2–0', cs.sweep, null, pct));
    if (csReal.bestOfThree) lines.push(`      (the real best-of-threes, ${csReal.bestOfThree.series}: ${pct(csReal.bestOfThree.sweep)})`);
    lines.push(row('favourite wins', cs.favourite.wins, null, pct));
    lines.push(row('home (defending) side wins', cs.homeWins, null, pct));
  }
  const va = report.valorant, vaReal = REAL.valorant;
  if (va && vaReal) {
    lines.push(`\nValorant — the ${va.nations} strongest nations, ${va.series} series of best of three, ${va.maps} maps (real: ${vaReal.note})`);
    lines.push(row('rounds a map', va.roundsPerMap, vaReal.roundsPerMap, x => num(x, 2)));
    lines.push(row('maps to overtime', va.overtime, vaReal.overtime, pct));
    lines.push(row('maps won 13–10 or 13–11', va.closeMaps, null, pct));
    lines.push(`      (the real maps: ${pct(vaReal.closeMaps)}, a different mix of matchups)`);
    lines.push(row('maps won 13–4 or wider', va.routs, null, pct));
    lines.push(`      (the real maps: ${pct(vaReal.routs)})`);
    for (const [label, key] of [['series won 2–0', 'sweep'], ['series won 2–1', 'twoOne']]) {
      lines.push(row(label, va[key], null, pct));
      if (vaReal.bestOfThree) lines.push(`      (the real best-of-threes, ${vaReal.bestOfThree.series}: ${pct(vaReal.bestOfThree[key])})`);
    }
    lines.push(row('favourite wins', va.favourite.wins, null, pct));
    lines.push(row('home (defending) side wins', va.homeWins, report.home ? vaReal.homeWins : null, pct));
  }
  const lol = report.leagueOfLegends, lolReal = REAL.leagueOfLegends;
  if (lol && lolReal) {
    lines.push(`\nLeague of Legends — the ${lol.nations} strongest nations, ${lol.series} series of best of five, ${lol.games} games (real: ${lolReal.note})`);
    lines.push(row('minutes a game', lol.minutes, lolReal.minutes, x => num(x, 1)));
    lines.push(row('winner\'s kills', lol.winnerKills, lolReal.winnerKills, x => num(x, 1)));
    lines.push(row('loser\'s kills', lol.loserKills, lolReal.loserKills, x => num(x, 1)));
    lines.push(row('winner took a Baron', lol.winnerBaron, lolReal.winnerBaron, pct));
    lines.push(row('loser took a Baron', lol.loserBaron, lolReal.loserBaron, pct));
    for (const [label, key] of [['series won 3–0', 'sweep'], ['series won 3–1', 'threeOne'], ['series won 3–2', 'threeTwo']]) {
      lines.push(row(label, lol[key], null, pct));
      if (lolReal.bestOfFive) lines.push(`      (the real best-of-fives, ${lolReal.bestOfFive.series}: ${pct(lolReal.bestOfFive[key])})`);
    }
    lines.push(row('favourite wins', lol.favourite.wins, null, pct));
    lines.push(row('home (defending) side wins', lol.homeWins, null, pct));
  }
  const u = report.union, ur = REAL.union;
  lines.push(`\nRugby union — ${u.clubs} clubs, three leagues (real: ${ur.note})`);
  lines.push(row('points a team', u.pointsPerTeam, ur.pointsPerTeam, x => num(x, 1)));
  lines.push(row('team points SD', u.teamPointsSd, ur.teamPointsSd, x => num(x, 1)));
  lines.push(row('tries a team', u.triesPerTeam, ur.triesPerTeam));
  lines.push(row('conversions made', u.conversionRate, ur.conversionRate, pct));
  lines.push(row('penalty goals a team', u.penaltyGoalsPerTeam, ur.penaltyGoalsPerTeam));
  lines.push(row('drop goals a game', u.dropGoalsPerGame, ur.dropGoalsPerGame, x => num(x, 3)));
  lines.push(row('level after eighty', u.draws, ur.draws, pct));
  lines.push(row('mean margin', u.marginMean, ur.marginMean, x => num(x, 1)));
  lines.push(row('won by 1–7', u.byOneToSeven, ur.byOneToSeven, pct));
  lines.push(row('won by 15 or more', u.byFifteenPlus, ur.byFifteenPlus, pct));
  lines.push(row('won by 30 or more', u.byThirtyPlus, ur.byThirtyPlus, pct));
  lines.push(row('nil (per team game)', u.nilRate, ur.nilRate, pct));
  lines.push(row('40 or more (per team game)', u.fortyPlusRate, ur.fortyPlusRate, pct));
  lines.push(row('home (defending) side wins', u.homeWins, ur.homeWins, pct));
  lines.push(row('win% SD', u.winPctSd, ur.winPctSd, x => num(x, 3)));
  lines.push(row('favourite wins', u.favourite.wins, null, pct));
  for (const position of ['WG', 'CE', 'FB', 'FL', 'N8', 'HK', 'SH', 'LK', 'PR', 'FH', 'BENCH']) {
    lines.push(row(`tries by ${position}`, u.tryShares[position] || 0, ur.tryShares[position], pct));
  }
  const r = report.nrl, rr = REAL.nrl;
  lines.push(`\nNRL — ${r.clubs} clubs, ${NRL_GAMES} games (real: ${rr.note})`);
  lines.push(row('points a team', r.pointsPerTeam, rr.pointsPerTeam, x => num(x, 1)));
  lines.push(row('team points SD', r.teamPointsSd, rr.teamPointsSd, x => num(x, 1)));
  lines.push(row('tries a team', r.triesPerTeam, rr.triesPerTeam));
  lines.push(row('conversions made', r.conversionRate, rr.conversionRate, pct));
  lines.push(row('penalty goals a team', r.penaltyGoalsPerTeam, rr.penaltyGoalsPerTeam));
  lines.push(row('field goals a game', r.fieldGoalsPerGame, rr.fieldGoalsPerGame, x => num(x, 3)));
  lines.push(row('golden point', r.goldenPoint, rr.goldenPoint, pct));
  lines.push(row('mean margin', r.marginMean, rr.marginMean, x => num(x, 1)));
  lines.push(row('won by 1', r.byOne, rr.byOne, pct));
  lines.push(row('won by 1–6', r.withinSix, rr.withinSix, pct));
  lines.push(row('won by 1–12', r.withinTwelve, rr.withinTwelve, pct));
  lines.push(row('won by 13 or more', r.byThirteenPlus, rr.byThirteenPlus, pct));
  lines.push(row('won by 25 or more', r.byTwentyFivePlus, rr.byTwentyFivePlus, pct));
  lines.push(row('nil (per team game)', r.nilRate, rr.nilRate, pct));
  lines.push(row('40 or more (per team game)', r.fortyPlusRate, rr.fortyPlusRate, pct));
  lines.push(row('first-half points', r.firstHalfShare, rr.firstHalfShare, pct));
  lines.push(row('home (defending) side wins', r.homeWins, rr.homeWins, pct));
  lines.push(row('win% SD', r.winPctSd, rr.winPctSd, x => num(x, 3)));
  lines.push(row(`best record (wins of ${NRL_GAMES})`, r.bestWins, rr.bestWins, x => num(x, 1)));
  lines.push(row(`worst record (wins of ${NRL_GAMES})`, r.worstWins, rr.worstWins, x => num(x, 1)));
  lines.push(row('favourite wins', r.favourite.wins, rr.favouriteWins, pct));
  for (const position of ['WG', 'CE', 'FB', 'SR', 'FE', 'HB', 'PR', 'HK', 'LK', 'BENCH']) {
    lines.push(row(`tries by ${position}`, r.tryShares[position] || 0, rr.tryShares[position], pct));
  }
  // Each earlier season beside its own record, within what a season's sampling allows.
  const close = (value, tolerance) => [value - tolerance, value + tolerance];
  for (const era of report.nrlEras) {
    const real = REAL.nrlEras[era.id];
    const rules = `a try ${era.points[0]}, a field goal ${era.points[1]}, ${era.golden ? 'golden point' : 'extra time (a draw at full time in the league)'}`;
    lines.push(`\nNRL ${era.year} — ${era.clubs} clubs, ${era.games} games, ${rules} (real: the season's snapshot)`);
    lines.push(row('points a team', era.pointsPerTeam, close(real.pointsPerTeam, 0.4), x => num(x, 1)));
    lines.push(row('tries a team', era.triesPerTeam, close(real.triesPerTeam, 0.1)));
    lines.push(row('field goals a team', era.fieldGoalsPerTeam, close(real.fieldGoalsPerTeam, 0.04), x => num(x, 3)));
    lines.push(row('penalty goals a team', era.penaltyGoalsPerTeam, null));
    lines.push(row(era.golden ? 'golden point' : 'level at full time (draws)', era.level, era.golden ? null : close(real.draws, 0.02), pct));
    lines.push(row('mean margin', era.marginMean, close(real.marginMean, 1.5), x => num(x, 1)));
    lines.push(row('win% SD', era.winPctSd, close(real.winPctSd, 0.04), x => num(x, 3)));
    lines.push(row(`best record (wins of ${era.games})`, era.bestWins, close(real.bestWins, 3), x => num(x, 1)));
    lines.push(row(`worst record (wins of ${era.games})`, era.worstWins, close(real.worstWins, 3), x => num(x, 1)));
  }
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1];
  const seasons = Number(option('seasons')) || 40;
  const report = realismReport({ seasons, home: process.argv.includes('--home') });
  // The earlier years' cups play at a neutral venue: Home advantage is the built-in seasons' measure.
  const formats = process.argv.includes('--home') ? null : formatsReport({ seasons });
  process.stdout.write(process.argv.includes('--json') ? `${JSON.stringify({ ...report, ...(formats ? { formats } : {}) }, null, 2)}\n`
    : `${print(report)}${formats ? printFormats(formats) : ''}\n`);
}

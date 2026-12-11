// Rocket League's ratings from Liquipedia's results (npm run sync:rocket-league) and its national teams (npm run
// build-rocket-league). No I/O: scripts/sync-rocket-league.mjs reads the export, scripts/build-rocket-league.mjs the
// snapshot this computes.
//
// Every rating is an Elo, built game by game from every 3v3 series the export holds, in date order: a team plays at
// the mean of its three players' Elo, the winner of each game takes K × (1 − E) from the loser (E, Elo's expected
// score for the gap), and each player moves by his team's amount. A player's K shrinks with the games he has played
// (`kFactor`), so a newcomer finds his level quickly and a veteran's rating holds. Nothing is estimated: a player is
// rated only from the games Liquipedia records him in, and only a player who has played lately (ACTIVE_DAYS) plays.
//
// A newcomer starts at his region's level: the RLCS region whose events he has played most games in, else his nation's
// (regionOfNation), each region's level fitted at once with every player's own strength (liquipedia-elo.mjs regionLevels),
// so a region whose teams mostly play each other is not rated as the world's equal (docs/design/rocket-league.md,
// "Regions").
//
// On the game's scale a rating is Elo / 25 − 2, so a rating point is 25 Elo points, as in tennis, and the match model
// plays Elo's own odds for each game (src/sports/rocketLeague.js); the levels are anchored so that Europe's newcomers start
// at 1,500 (58), as every newcomer once did. A nation names its best players by Elo (TEAM_SIZE); it needs three for a team,
// so a nation with fewer fields none and its land stays neutral.
import { colourOf, homeOf } from './esports-homes.mjs';
import { createLiquipediaClubs, seasonCodes } from './liquipedia-clubs.mjs';
import { createLiquipediaElo, regionByConfederation } from './liquipedia-elo.mjs';

export const SPORT = 'rocket-league';
export const TEAM_SIZE = 5;
export const MIN_PLAYERS = 3;
export const LINEUP = 3;
export const ELO_PER_POINT = 25;
const ELO_OFFSET = -50;
export const START = 1500;
export const SOURCE_ID = 'liquipedia';
export const EDITION = 'Liquipedia Elo';
export const WIKI = 'https://liquipedia.net/rocketleague/';
/** How long since his last game a player still plays for his nation: a year. */
export const ACTIVE_DAYS = 365;
/** The fewest games a player needs behind him to be rated at all. */
export const MIN_GAMES = 20;
/** The tiers that count: S-Tier (1), A-Tier (2) and B-Tier (3) 3v3 events. */
export const TIERS = Object.freeze([1, 2, 3]);

// K per game: K_SCALE / (games + 5) ^ 0.4, FiveThirtyEight's shape, never below K_FLOOR. A newcomer's first game moves
// him about 5.2 times a 300-game veteran's. K_SCALE is the one that best foresaw the last 180 days of the exports of
// 2026-11-14 and 15 (2,462 games, each scored before it was played; the regions' levels on, fitted on the games before):
// log loss 0.5759 at 320, 0.5924 at 110, 0.5815 at 180, 0.5774 at 240, 0.5771 at 400, 0.5809 at 500 (re-run 2026-11-21).
// Rocket League's form moves fast: rosters change and a team's level with them.
export const K_SCALE = 320;
export const K_FLOOR = 8;

/**
 * A nation's RLCS region, for a player no regional event places (homesOf): its confederation's, Australia with Oceania and
 * the Arab states (North Africa's among them) and Iran with the Middle East and North Africa, as the RLCS draws them.
 */
export const MENA_NATIONS = Object.freeze(['682', '784', '414', '634', '048', '512', '400', '422', '760', '368', '364', '275', '887',
  '818', '434', '788', '012', '504', '478', '736']);
export const regionOfNation = regionByConfederation({
  confederations: { UEFA: 'EU', CONMEBOL: 'SAM', CONCACAF: 'NA', AFC: 'APAC', CAF: 'SSA', OFC: 'OCE' },
  nations: { OCE: ['036'], MENA: MENA_NATIONS },
});


// ---------- the export, read ----------

/** Whether an event is a school's (Collegiate Rocket League): its players a pool of their own, outside the RLCS's regions. */
const isSchool = (title, tournament) => /^school$/i.test(tournament.tierType ?? '') || /^Collegiate Rocket League\//.test(title);

/**
 * Whether an event is played by national teams: the FIFAe World Cup and its regionals, the Esports Nations Cup and its
 * regionals (Rocket League's, on this wiki), whose rosters say whom each player plays for.
 */
const isNationsEvent = (title, tournament) => /FIFAe|Nations Cup/i.test(`${title} ${tournament.series ?? ''}`);

// The rules are the ones every Liquipedia esport shares (scripts/lib/liquipedia-elo.mjs), with Rocket League's numbers:
// the 3v3 events of the counted tiers, no school's.
const elo = createLiquipediaElo({
  wiki: WIKI, sourceId: SOURCE_ID, edition: EDITION, lineup: LINEUP, teamSize: TEAM_SIZE, minPlayers: MIN_PLAYERS,
  minGames: MIN_GAMES, activeDays: ACTIVE_DAYS, start: START, eloPerPoint: ELO_PER_POINT, eloOffset: ELO_OFFSET,
  kScale: K_SCALE, kFloor: K_FLOOR, position: 'PLR',
  skips: {
    mode: tournament => tournament.mode !== '3v3',
    tier: tournament => !TIERS.includes(tournament.tier),
    school: (tournament, title) => isSchool(title, tournament),
  },
  isNationsEvent,
  // A player's home is the RLCS region whose events he has played most games in, else his nation's.
  homeBy: 'event',
  regionOfNation,
});

export { abbreviationScore, ANCHOR, baseTeamName, BORROW_DAYS, binOdds, expected, flagOf, foldPlayers, homeOf, isRegionFlag, LEVEL_TAU,
  looseKey, nationalTeams, nationOfFlag, nationOfPlayer, ODDS_BINS, OFFSET_TAU, oddsBin, playerKey, rowOf, scoreOf } from './liquipedia-elo.mjs';

/** A player's Elo on the game's scale: Elo / 25 − 2, rounded. */
export const gameRating = elo.gameRating;
/** A player's K after `games` games. */
export const kFactor = elo.kFactor;
/**
 * Liquipedia's pages (readExport, every file's) → what the ratings play: the 3v3 tournaments of the counted tiers but no
 * school's, each with its teams and series, and what was left out and why (skipped: mode, tier, school, noInfobox).
 */
export const readTournaments = elo.readTournaments;
/** The three who start for a roster: its first three players who are no substitutes and did play. */
export const startersOf = elo.startersOf;
export const { seriesInOrder, runElo, crossRegion, homeEdge, homesOf, regionLevels, ratedPlayers, playersAsOf, playerOf, tupleOf,
  nationsOf, leftOut } = elo;

// ---------- clubs ----------

// The clubs (docs/design/esports-clubs.md, docs/design/rocket-league.md "Clubs"): the organisations whose rosters played
// the season's RLCS, as scripts/lib/liquipedia-clubs.mjs reads them, each season's strongest by the three it fields.

/**
 * The names the wiki gives one organisation that its words alone do not fold (a team name's key → its org's slug in
 * scripts/data/esports-org-homes.json): a sponsor's name beside the org's ("Renault Vitality", "Gen.G Mobil1 Racing",
 * "Gentle Mates Alpine", "G2 Stride", "Vodafone Giants"), a city before it ("Susquehanna Soniqs"), an org's old name
 * ("Team SoloMid", "mousesports").
 */
export const CLUB_ALIASES = Object.freeze({
  'renault-vitality': 'vitality',
  'renault-sport-team-vitality': 'vitality',
  'gentle-mates-alpine': 'gentle-mates',
  'geng-mobil1-racing': 'geng',
  'g2-stride': 'g2',
  'vodafone-giants': 'giants',
  'susquehanna-soniqs': 'soniqs',
  'orlando-pirates-exdee': 'orlando-pirates',
  'helfie-chiefs': 'chiefs',
  'endpoint-cex': 'endpoint',
  solomid: 'tsm',
  mousesports: 'mouz',
  'man-city': 'manchester-city',
  // A namesake: Oceania's Legacy eSports of 2017–18 (its players all Australians), not Brazil's Legacy.
  legacy: 'legacy-oceania',
});
/**
 * The tiers a season's clubs must have played: the S-Tier (the Majors, the Worlds, the RLCS of its first seasons) and the
 * A-Tier (the RLCS's regional events since 2021), at events the wiki calls no qualifier, CLUB_MIN_TOP_GAMES games of them
 * in the season at least.
 */
export const CLUB_TOP_TIERS = Object.freeze([1, 2]);
export const CLUB_MIN_TOP_GAMES = 10;
/** How many clubs a season holds at most: the Elite 32's size. */
export const CLUB_COUNT = 32;
/**
 * How many a season's snapshot keeps, strongest first: the clubs are its first CLUB_COUNT whose organisation has a home
 * (scripts/data/esports-org-homes.json), a team of players with no organisation behind it having none; the rest stay so
 * that a home added later lets its club in without a new sync.
 */
export const CLUB_CANDIDATES = 64;
/** The fewest clubs a season fields on its map: a season with fewer has nations only. */
export const MIN_CLUBS = 8;

/** Rocket League's clubs over an export's tournaments (readTournaments'): `clubsOf(series, { from, to, rated })`. */
export const clubsFor = tournaments => createLiquipediaClubs({ lineup: LINEUP, aliases: CLUB_ALIASES, topTiers: CLUB_TOP_TIERS,
  minTopGames: CLUB_MIN_TOP_GAMES, squad: TEAM_SIZE, count: CLUB_CANDIDATES, tournaments });

/** A snapshot's line for a club: [org, name, code, region, str, top games, games, [[player key, games for it]…]]. */
export const clubRowOf = club => [club.org, club.name, club.code, club.league, club.str, club.top, club.played,
  club.squad.map(member => [member.key, member.games])];

/** A club's league: the RLCS region it played most games in (regionOfNation's ids), else its home's. */
export const CLUB_LEAGUES = Object.freeze({ EU: 'Europe', NA: 'North America', SAM: 'South America', MENA: 'Middle East and North Africa',
  OCE: 'Oceania', APAC: 'Asia-Pacific', SSA: 'Sub-Saharan Africa' });

const byRating = (a, b) => b.elo - a.elo || a.name.localeCompare(b.name, 'en');

/** A club's players' names, two alike told apart by their wiki keys ("Juicy (French Player)" stays "Juicy" alone). */
function distinctSquad(squad) {
  const count = new Map();
  for (const player of squad) count.set(player.name, (count.get(player.name) ?? 0) + 1);
  const seen = new Set();
  return squad.map(player => {
    let name = count.get(player.name) > 1 ? player.key.replace(/_/g, ' ') : player.name;
    if (seen.has(name)) name = `${name} II`;
    seen.add(name);
    return name === player.name ? player : { ...player, name };
  });
}

/**
 * A season's clubs (docs/design/rocket-league.md, "Clubs"), strongest first, from its club snapshot's rows
 * (scripts/data/rocket-league-clubs/<year>.json, clubRowOf's): the first CLUB_COUNT whose organisation has a home in
 * `homes` (scripts/data/esports-org-homes.json, readHomes'), each { id, name, code, league, country, org, col, str,
 * squad }, its squad the season's `players` (playerOf's, by key) it fields, the best first, as a nation's (tupleOf);
 * and the rows passed over, with no home: a team of players no organisation signed, or an org whose base no source
 * records. `year`: the season's
 * (null: the built-in season's, its org's latest home).
 */
export function seasonClubs(rows, players, homes, year = null) {
  const byKey = new Map(players.map(player => [player.key, player]));
  const kept = [], homeless = [];
  for (const row of rows) {
    const [org, name, code, region, str, , , squad] = row;
    const place = homeOf(homes, org, 'rocket-league', year);
    if (!place) { homeless.push(row); continue; }
    if (kept.length >= CLUB_COUNT) continue;
    const fielded = squad.map(([key]) => byKey.get(key));
    if (fielded.some(player => !player)) throw new Error(`${year ?? 'built-in'}: ${name} fields a player the season does not rate`);
    kept.push({ org, name, code, region, str, place, squad: distinctSquad(fielded.slice().sort(byRating)) });
  }
  const codes = seasonCodes(kept);
  const clubs = kept.map((club, i) => ({
    id: `rl-${club.org}`, name: club.name, code: codes[i],
    league: CLUB_LEAGUES[club.region] ?? CLUB_LEAGUES[regionOfNation(club.place.country)] ?? 'International',
    country: club.place.country, org: club.org, col: colourOf(homes, club.org), str: club.str, squad: club.squad.map(tupleOf),
  }));
  return { clubs, homeless };
}

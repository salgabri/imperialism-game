// Data sets: one dated database's nations and clubs, played instead of a sport's built-in season. A football set is
// one of the built-in earlier seasons (src/data/footballSeasons.js: an EA FIFA / FC roster, FIFA 05 and FIFA 06 with
// nations only; before them SI's Championship Manager databases, Sensible World of Soccer's, two fans' and, from
// 1960/61 to 1993/94, nations computed from their Elo and squads) or a CM 01/02 database built on this
// computer; a basketball set is a built-in earlier NBA season (an NBA 2K edition, or computed from the season's
// statistics), clubs only, on its era's map; a baseball set a built-in earlier MLB season (an MLB The Show edition,
// or computed from WAR), its nations by birthplace and its clubs on its era's map; the other sports' alike. Each is a
// `public/<sport>/<id>.json` (format 1, see docs/design/football-years.md), validated strictly and exposed as that sport
// bound to the season. The built-in data (src/data/rosters.js, clubs.football.js, the basketball and baseball modules)
// never changes.

import { DEPENDENCIES, GREAT_BRITAIN, HISTORIC_NATIONS, HISTORIC_THROUGH, HOME_NATIONS, NATIONS, PACIFIC_ISLANDS, fieldsRealSide } from '../data/teams.js';
import { namesOfTheDay } from '../data/namesOfTheDay.js';
import { CM_CONVERSION, CM_ROLES, CM_SCALE, cmTupleOf, expandCmTuple } from '../data/cmPlayers.js';
import { EA_ROLES, EA_SCALE, eaTupleOf, expandEaTuple } from '../data/eaPlayers.js';
import { SWOS_CONVERSION, SWOS_ROLES, SWOS_SCALE, expandSwosTuple, swosTupleOf } from '../data/swosPlayers.js';
import { BUILT_IN_SEASONS } from '../data/footballSeasons.js';
import { BUILT_IN_BASKETBALL_SEASONS } from '../data/basketballSeasons.js';
import { BUILT_IN_FIBA_SEASONS } from '../data/fibaSeasons.js';
import { BUILT_IN_BASEBALL_SEASONS } from '../data/baseballSeasons.js';
import { BUILT_IN_WOMENS_SEASONS } from '../data/womensFootballSeasons.js';
import { BUILT_IN_AMERICAN_FOOTBALL_SEASONS } from '../data/americanFootballSeasons.js';
import { BUILT_IN_COLLEGE_FOOTBALL_SEASONS } from '../data/collegeFootballSeasons.js';
import { BUILT_IN_TENNIS_SEASONS } from '../data/tennisSeasons.js';
import { BUILT_IN_WOMENS_TENNIS_SEASONS } from '../data/womensTennisSeasons.js';
import { BUILT_IN_HOCKEY_SEASONS } from '../data/hockeySeasons.js';
import { BUILT_IN_RUGBY_LEAGUE_SEASONS } from '../data/rugbyLeagueSeasons.js';
import { BUILT_IN_RUGBY_UNION_SEASONS } from '../data/rugbyUnionSeasons.js';
import { BUILT_IN_ROCKET_LEAGUE_SEASONS } from '../data/rocketLeagueSeasons.js';
import { BUILT_IN_COUNTER_STRIKE_SEASONS } from '../data/counterStrikeSeasons.js';
import { BUILT_IN_VALORANT_SEASONS } from '../data/valorantSeasons.js';
import { BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS } from '../data/leagueOfLegendsSeasons.js';
import { CLUB_MAPS as BUILT_CLUB_MAPS } from '../data/clubMaps.js';
import { ESPORTS_MAPS } from '../data/esportsMaps.js';
import { EUROPE_MAPS } from '../data/europeMaps.js';
import { DOMESTIC_SEASON_ROWS } from '../data/domesticSeasons.js';
import { mapFileId } from './clubSplit.js';
import { EUROPEAN_LEAGUES } from '../data/footballLeagues.js';
import { FLAG_CODES } from '../data/flags.js';
import { basketball } from '../sports/basketball.js';
import { americanFootball } from '../sports/americanFootball.js';
import { collegeFootball } from '../sports/collegeFootball.js';
import { tennis } from '../sports/tennis.js';
import { womensTennis } from '../sports/womensTennis.js';
import { hockey } from '../sports/hockey.js';
import { rugbyLeague } from '../sports/rugbyLeague.js';
import { rugbyUnion } from '../sports/rugbyUnion.js';
import { rocketLeague } from '../sports/rocketLeague.js';
import { counterStrike } from '../sports/counterStrike.js';
import { valorant } from '../sports/valorant.js';
import { leagueOfLegends } from '../sports/leagueOfLegends.js';
import { baseball } from '../sports/baseball.js';
import { football } from '../sports/football.js';
import { womensFootball } from '../sports/womensFootball.js';
import { getSport } from '../sports/index.js';
import { loadSportData, sportDataLoaded } from '../sports/sportData.js';

// The maps a sport's clubs play on instead of the world: the leagues' (src/data/clubMaps.js) and the esports' world maps of
// their clubs (src/data/esportsMaps.js, docs/design/esports-clubs.md), one list.
const CLUB_MAPS = [...BUILT_CLUB_MAPS, ...ESPORTS_MAPS];

export const FOOTBALL_SET_FORMAT = 1;
/** The built-in data's season (EA FC 27 + FM 26). Year N is the season ending in N. */
export const BUILT_IN_SEASON = Object.freeze({ year: 2027, season: '2026/27' });
// Basketball's built-in clubs and national fives' NBA ratings are NBA 2K27's (2026/27), the women's game's EA FC 27's and
// ice hockey's NHL 27's.
// The NFL's season is one calendar year: Madden NFL 27 rates the 2026 season. So is MLB's: MLB The Show 26 rates 2026.
// Tennis's is the ATP's, women's tennis's the WTA's: the Elo ratings of November 2026.
const BUILT_IN_SEASONS_OF = Object.freeze({ football: BUILT_IN_SEASON, 'womens-football': BUILT_IN_SEASON,
  basketball: Object.freeze({ year: 2027, season: '2026/27' }), hockey: Object.freeze({ year: 2027, season: '2026/27' }),
  'american-football': Object.freeze({ year: 2026, season: '2026' }), baseball: Object.freeze({ year: 2026, season: '2026' }),
  // College Football 27 rates the 2026 college season, played in the autumn of one calendar year.
  'college-football': Object.freeze({ year: 2026, season: '2026' }),
  tennis: Object.freeze({ year: 2026, season: '2026' }), 'womens-tennis': Object.freeze({ year: 2026, season: '2026' }),
  // Rugby union's computed ratings are of the 2025/26 club season, the 2026 Six Nations its last championship.
  'rugby-union': Object.freeze({ year: 2026, season: '2025/26' }),
  // Rugby League 26 rates the 2025 NRL season, a calendar year.
  'rugby-league': Object.freeze({ year: 2025, season: '2025' }),
  // Rocket League's is the RLCS's 2026 season, a calendar year: Liquipedia's results up to its world championship and after.
  'rocket-league': Object.freeze({ year: 2026, season: '2026' }),
  // Counter-Strike's likewise: Liquipedia's results of CS:GO and CS2 to November 2026.
  'counter-strike': Object.freeze({ year: 2026, season: '2026' }),
  // Valorant's is the VCT's 2026 season and League of Legends' its 2026 season, calendar years: vlr.gg's and gol.gg's results
  // up to their world championships.
  valorant: Object.freeze({ year: 2026, season: '2026' }), 'league-of-legends': Object.freeze({ year: 2026, season: '2026' }) });
/** The season a sport's built-in data plays. */
export const builtInSeasonOf = sportId => BUILT_IN_SEASONS_OF[getSport(sportId).id];

// The kinds of data set, told apart by their ids' prefixes: the sport each plays in, the shape of its ids, whether it
// fields national teams (`nations: false`: clubs only), which of its ids have nations only (`nationsOnly`), whether its
// clubs play on a map of their era (`mapped`, src/data/clubMaps.js) rather than on the world, and whether its season is
// a calendar year (`calendar`: '2025') rather than a winter's ('2025/26'). A CM 01/02 database is the kind of any id
// no other prefix claims: `cm0102-<release month>[-variant]`.
const SET_KINDS = Object.freeze({
  // `ea-fifa-<nn>` / `ea-fc-<nn>`: an EA edition. SoFIFA, this game's only source of EA's clubs before FIFA 15, starts
  // with FIFA 07, so the editions before it have nations only.
  ea: { prefix: 'ea-', id: /^ea-(?:fifa|fc)-\d{2}$/, sport: 'football', nationsOnly: /^ea-fifa-0[0-6]$/ },
  // `eaw-fifa-<nn>` / `eaw-fc-<nn>`: an EA edition's women. EA rated national teams alone until FIFA 22, and the women's
  // clubs from FIFA 23 on.
  eaw: { prefix: 'eaw-', id: /^eaw-(?:fifa|fc)-\d{2}$/, sport: 'womens-football', nationsOnly: /^eaw-fifa-(?:1\d|2[0-2])$/ },
  // `wwc-<tournament year>` / `wol-<tournament year>`: a women's World Cup or Olympic tournament before EA rated women,
  // its finalists' squads computed from the nations' Elo and the players' records (source.conversion), nations only. The
  // id names the tournament's year, the file its season's (`wwc-1991` is 1991/92, `wwc-1995` 1994/95).
  wwc: { prefix: 'wwc-', id: /^wwc-\d{4}$/, sport: 'womens-football', nationsOnly: /^wwc-/ },
  wol: { prefix: 'wol-', id: /^wol-\d{4}$/, sport: 'womens-football', nationsOnly: /^wol-/ },
  // `wsq-<season end year>`: a women's season before EA rated women, its nations and clubs computed from the squads of
  // the tournaments around it (scripts/lib/womens-squad-seasons.mjs, source.conversion): each nation its XI, each club the
  // eleven of its internationals. Clubs from 2010/11 on, the first season six of them field eleven internationals.
  wsq: { prefix: 'wsq-', id: /^wsq-\d{4}$/, sport: 'womens-football', nationsOnly: /^wsq-(?:19\d{2}|200\d|2010)$/ },
  // `nba-2k<nn>`: an NBA 2K edition, the NBA's clubs only.
  // Also, by the season they rate: NBA 2K's MyNBA Eras leagues (`nba-eras-<season end year>`), NBA 2K's classic teams
  // of one season (`nba-classic-<season end year>`), EA's NBA Live editions (`nba-live-<nn>`) and the seasons no game
  // rated, computed from the players' season statistics (`nba-stats-<season end year>`, source.conversion says how), and
  // the ABA's seasons of 1967/68 to 1975/76, computed the same way and on the NBA's scale (`nba-aba-<season end year>`).
  nba2k: { prefix: 'nba-', id: /^nba-(?:2k\d{2}|eras-\d{4}|classic-\d{4}|live-\d{2}|stats-\d{4}|aba-\d{4})$/, sport: 'basketball', nations: false, mapped: true },
  // `fiba-<season end year>`: basketball's national teams of a season no game rated, from FIBA's championships of its
  // summer and the one before (source.conversion says how), nations only. `fiba-1976` is 1975/76, with the Olympic
  // tournament of 1976 and the EuroBasket of 1975.
  fiba: { prefix: 'fiba-', id: /^fiba-\d{4}$/, sport: 'basketball', nationsOnly: /^fiba-/ },
  // `mlb-the-show-<nn>`: an MLB The Show edition, its nations by birthplace and the MLB's clubs. `mlb-war-<year>`: a
  // season no game rated, computed from the players' WAR (source.computed, source.conversion), the same shape. Before
  // 1959 fewer than three nations field a real side (the United States; Cuba or Canada in some seasons) but in 1944 and
  // 1945 (the United States, Cuba and Canada), so those seasons have clubs only (`clubsOnly`).
  show: { prefix: 'mlb-', id: /^mlb-(?:the-show-\d{2}|war-\d{4})$/, sport: 'baseball', mapped: true, calendar: true,
    clubsOnly: /^mlb-war-19(?:[0-3]\d|4[0-36-9]|5[0-8])$/ },
  // `madden-<season>`: a Madden NFL edition, by the NFL season it rates (Madden NFL 06 rates 2005), the NFL's clubs only.
  // An edition that kept its players' attributes but no overall has its overalls converted (source.overall 'converted',
  // source.conversion).
  madden: { prefix: 'madden-', id: /^madden-\d{4}$/, sport: 'american-football', nations: false, mapped: true, calendar: true },
  // `tecmo-<season>`: a Tecmo Super Bowl edition, by the NFL season it rates (the NES game rates 1990), the NFL's clubs
  // only. Tecmo rates attributes, not players: each overall is converted (source.conversion).
  tecmo: { prefix: 'tecmo-', id: /^tecmo-\d{4}$/, sport: 'american-football', nations: false, mapped: true, calendar: true },
  // `pfa-<season>` / `pfa-afl-<season>`: an NFL (or, before the 1970 merger, AFL) season no game rated, computed from the
  // players' season facts (starts, positions, box scores; source.method 'computed', source.conversion), clubs only.
  pfa: { prefix: 'pfa-', id: /^pfa-(?:afl-)?\d{4}$/, sport: 'american-football', nations: false, mapped: true, calendar: true },
  // `cfb-<season>`: an FBS college football season no game rated, computed from the players' season facts (box scores,
  // plays, recruiting; source.method 'computed', source.conversion), its schools only, on its era's map.
  cfb: { prefix: 'cfb-', id: /^cfb-\d{4}$/, sport: 'college-football', nations: false, mapped: true, calendar: true },
  // `tennis-<year>`: the ATP's men at the end of a year, by Elo, the Davis Cup's nations only.
  elo: { prefix: 'tennis-', id: /^tennis-\d{4}$/, sport: 'tennis', nationsOnly: /^tennis-/, calendar: true },
  // `wta-<year>`: the WTA's women at the end of a year, by Elo, the Fed Cup's nations only.
  wta: { prefix: 'wta-', id: /^wta-\d{4}$/, sport: 'womens-tennis', nationsOnly: /^wta-/, calendar: true },
  // The esports' seasons: each year's players at its end, its nations and, where its listing names a map of its clubs
  // (`clubsListed`: src/data/esportsMaps.js, docs/design/esports-clubs.md), its strongest clubs on that world map; a
  // season whose listing names none has nations only.
  // `rl-<year>`: Rocket League's players at the end of a year, by the Elo of Liquipedia's results.
  rl: { prefix: 'rl-', id: /^rl-\d{4}$/, sport: 'rocket-league', mapped: true, clubsListed: true, calendar: true },
  // `cs-<year>`: Counter-Strike's players at the end of a year, by the Elo of Liquipedia's results (1.6's and Source's to
  // 2012, then Global Offensive's and Counter-Strike 2's).
  cs: { prefix: 'cs-', id: /^cs-\d{4}$/, sport: 'counter-strike', mapped: true, clubsListed: true, calendar: true },
  // `val-<year>`: Valorant's players at the end of a year, by the Elo of vlr.gg's results.
  val: { prefix: 'val-', id: /^val-\d{4}$/, sport: 'valorant', mapped: true, clubsListed: true, calendar: true },
  // `lol-<year>`: League of Legends' players at the end of a year, by the Elo of gol.gg's results.
  lol: { prefix: 'lol-', id: /^lol-\d{4}$/, sport: 'league-of-legends', mapped: true, clubsListed: true, calendar: true },
  // `nhl-<season end year>`: an NHL season's ratings from an EA NHL edition (NHL 94 rates 1993/94 → `nhl-1994`), its
  // nations by nationality and the NHL's clubs. A season no edition rated is computed from the NHL's statistics, or
  // converted from an edition's attributes (source.method, source.conversion). From 1946/47 its nations field their
  // players from beyond the NHL too: their rosters at the season's World Championship, Olympics and best-on-best events
  // (docs/design/hockey.md, "National teams"). Before, fewer than three nations field a real side (Canada, and the USA in two
  // wartime seasons), so 1942/43 to 1945/46 have clubs only (`clubsOnly`). `nhl-wha-<season end year>`: a WHA season,
  // 1972/73 to 1978/79, computed from its statistics, its clubs only (league 'WHA'), on its own map.
  nhl: { prefix: 'nhl-', id: /^nhl-(?:wha-)?\d{4}$/, sport: 'hockey', mapped: true, clubsOnly: /^nhl-(?:wha-|194[3-6]$)/ },
  // `nrl-<season>`: an NRL season from a rugby league game's database (Rugby League 2: World Cup Edition rates 2008), the
  // NRL's clubs only. The game rates attributes, not players: each overall is converted (source.conversion). A season
  // no game rated is computed from the players' match statistics (source.method 'computed', source.metric), or before
  // 1998 from who started where and how often (the NSWRFL's, the NSWRL's and the ARL's premierships); `nrl-sl-<season>`
  // Super League's of 1997, which ran beside the ARL's.
  nrl: { prefix: 'nrl-', id: /^nrl-(?:sl-)?\d{4}$/, sport: 'rugby-league', nations: false, mapped: true, calendar: true },
  // `ru-<season end year>`: a rugby union season before the built-in one (`ru-1975` is 1974/75), no game rated: its
  // nations computed from World Rugby's record of its Tests, who was picked where and how often and the results
  // (source.method 'computed', source.conversion). From 2021/22 (`ru-2022`), the first season RugbyPass holds team
  // sheets for, its European clubs too, the Premiership's, the Top 14's and the URC's, computed from those sheets as the
  // built-in season's are (`clubSource`), on a map of Europe of their own; before, nations only.
  ru: { prefix: 'ru-', id: /^ru-\d{4}$/, sport: 'rugby-union', nationsOnly: /^ru-(?:1\d{3}|20[01]\d|202[01])$/ },
  // `cm-<season>`: a Championship Manager edition's database before CM 01/02 (CM 97/98 → `cm-9798`, CM 99/00 →
  // `cm-9900`, CM 00/01 → `cm-0001`), its players CM 01/02's tuples.
  cm: { prefix: 'cm-', id: /^cm-\d{4}$/, sport: 'football' },
  // `wc-<season end year>`: a World Cup season no game rated, its finalists' squads computed from the nations' Elo and
  // the players' records (source.conversion), nations only.
  wc: { prefix: 'wc-', id: /^wc-\d{4}$/, sport: 'football', nationsOnly: /^wc-/ },
  // `nt-<season end year>`: a season between two computed World Cups, every nation whose Wikidata records name eleven
  // players of it, rated from its Elo and their caps (source.conversion), nations only.
  nt: { prefix: 'nt-', id: /^nt-\d{4}$/, sport: 'football', nationsOnly: /^nt-/ },
  // `swos-<season>`: a Sensible World of Soccer edition (SWOS 96/97 → `swos-9697`): its national squads and the seven
  // big leagues' top-division clubs, from the edition's own team files.
  swos: { prefix: 'swos-', id: /^swos-\d{4}$/, sport: 'football' },
  // Simon Treanor's fan-made 1989/90 database has nations only: its clubs cannot field 1989/90's top divisions.
  cm0102: { prefix: '', id: /^cm0102-\d{4}-\d{2}(-[a-z0-9]+)?$/, sport: 'football', nationsOnly: /^cm0102-2017-04-cm89$/ },
});
const kindRecord = id => {
  const text = String(id);
  return Object.values(SET_KINDS).find(kind => kind.prefix && text.startsWith(kind.prefix)) || SET_KINDS.cm0102;
};
export const isFootballSetId = id => typeof id === 'string' && kindRecord(id).id.test(id);
/** Whose players a set holds, by its id: 'ea', 'eaw', 'nba2k', 'show', 'cm', 'swos' or 'cm0102' (and the other sports' kinds). */
export const setKindOf = id => Object.keys(SET_KINDS).find(kind => SET_KINDS[kind] === kindRecord(id));
/** The sport a set is played in, by its id. */
export const setSportOf = id => kindRecord(id).sport;
/** Whether a set fields national teams: every one but the clubs-only kinds' (the NBA's, the NFL's, the NRL's) and the
 * early NHL seasons, when fewer than three nations fielded a real side. */
export const setHasNations = id => kindRecord(id).nations !== false && !kindRecord(id).clubsOnly?.test(String(id));
/** Whether a set has clubs: every one but those with nations only (the EA editions before FIFA 07, the 1989/90 fan database,
 * the computed World Cup and national-team seasons, tennis's, basketball's FIBA seasons), and an esport's season whose
 * listing names no map of its clubs (`clubsListed`). */
export const setHasClubs = id => (kindRecord(id).clubsListed ? seasonMapOf(id) != null : !kindRecord(id).nationsOnly?.test(String(id)));
/** Whether a set fields the teams of a layer: its clubs for 'clubs', else its nations. */
export const setHasLayer = (id, layer) => (layer === 'clubs' ? setHasClubs(id) : setHasNations(id));
/** Whether a set's clubs play on a map of their era (src/data/clubMaps.js) rather than on the world. */
export const setIsMapped = id => !!kindRecord(id).mapped;
export const isDataYear = year => Number.isInteger(year) && year >= 1872 && year <= 2100;
/** '2025/26' for 2026. */
export const seasonOf = year => `${year - 1}/${String(year % 100).padStart(2, '0')}`;
/** A set's season as it names it: football's and basketball's '2025/26', baseball's calendar year, '2025'. */
export const seasonLabelOf = (id, year) => (kindRecord(id).calendar ? String(year) : seasonOf(year));
const versionPattern = id => new RegExp(`^${id}-[0-9a-f]{8}$`);
// The builder's `f-<slug>` ids. The fixed prefix also keeps a club clear of Object.prototype names such as
// `__proto__`, which the campaign's team maps would swallow.
const CLUB_ID = /^f-[a-z0-9-]{0,62}$/;
// The women's game's clubs, `w-<slug>` as its built-in clubs' (scripts/build-womens-football.mjs).
const WOMENS_CLUB_ID = /^w-[a-z0-9-]{1,62}$/;
// Kinds whose players are EA's tuples (src/data/eaPlayers.js).
const EA_KINDS = new Set(['ea', 'eaw']);
// Kinds of computed nations-only seasons, each nation its XI of `[name, position, rating, source]`: men's football's
// World Cups and the seasons between them, women's football's World Cups and Olympic tournaments.
const COMPUTED_NATION_KINDS = new Set(['wc', 'nt', 'wwc', 'wol']);

let builtInIds = null;
// Football's and women's football's built-in sets, the ones onePerSeason chooses among.
const builtInFootball = id => ['football', 'womens-football'].includes(setSportOf(id)) && (builtInIds ||= new Set(BUILT_IN_SETS.map(set => set.id))).has(id);

/**
 * Football's Season choice names each season once (docs/design/football-years.md): of `sets` (one sport's, fielding one
 * layer), a built-in football set gives way to another built-in one of its season that comes first: the set chosen
 * (`keep`), then a game's or a fan's database over a season rated from results (1993/94's and 1989/90's World Cups give
 * way to the fans' CM databases), then the first listed. The set left out stays loadable, so a campaign played on it
 * plays on. Women's football's alike: a squad season (wsq) over the World Cup or Olympic season of its year (wwc, wol). A
 * CM 01/02 database built on this computer always stays, and other sports' sets of one season are separate leagues (the
 * AFL's and the NFL's 1960s, Super League's and the ARL's 1997) and all stay. Pure.
 */
export function onePerSeason(sets, keep = null) {
  const rank = set => (set.id === keep ? 0 : COMPUTED_NATION_KINDS.has(setKindOf(set.id)) ? 2 : 1);
  const first = new Map();
  for (const set of sets) {
    if (!builtInFootball(set.id)) continue;
    const best = first.get(set.season);
    if (!best || rank(set) < rank(best)) first.set(set.season, set);
  }
  return sets.filter(set => !builtInFootball(set.id) || first.get(set.season) === set);
}
// A computed player an EA season's nation lists beside EA's (scripts/lib/football-fills.mjs): `[name, 'DF/MF', rating,
// source]`, a real player capped for the nation that season (Wikidata's) or recorded for it by the CM 01/02 Update Team's
// database of the season, rated from its Elo and marked as an estimate (src/data/estimates.js) of international
// football's. EA's tuples have nine fields.
const FILL_LEAGUE = 'International football';
const FILL_ROLES = new Set(['GK', 'DF', 'MF', 'FW']);
const isFilledPlayer = tuple => Array.isArray(tuple) && tuple.length === 4;
/** A filled club's player's rating on its season's scale (`clubFill.scale`): a + b × its source's, rounded, held to 1-99. */
export const fillRating = (rating, { a, b }) => Math.min(99, Math.max(1, Math.round(a + b * rating)));

// What build-rosters writes for a nation with no players.
const EMPTY_STRENGTH = 40;
const NO_TERRITORY = Object.freeze({ merged: Object.freeze({}), inactive: Object.freeze([]) });
// A set built before the map had the home nations lists none of them: England holds their land, as it did on the map
// the set was built for, and their players played for no nation.
const beforeHomeNations = nations => HOME_NATIONS.every(id => !Object.hasOwn(nations, id));
// Nor does a set built before the map had Tonga, Samoa and the Cook Islands list them: they field no team, and their
// land stays neutral, as on the map the set was built for (no source it was built from rated their players).
const beforePacificIslands = nations => PACIFIC_ISLANDS.every(id => !Object.hasOwn(nations, id));
// A nation of the map's earlier years (East Germany) is listed only by a season whose source rates its players: unlisted,
// it fields no team (and has no shape on today's map).
const unlistedHistoric = nations => HISTORIC_NATIONS.filter(id => !Object.hasOwn(nations, id));

// ---------- index ----------

let index = null;

// Whether to ask for `football/index.json` at all. Git ignores it, so only a computer that built CM 01/02 sets has one:
// a build made without it (vite.config.js localSeasonIndex) never asks, so a deployed page load makes no request that
// can only fail. The dev server, the tests and the scripts always ask.
const LOCAL_INDEX = typeof __LOCAL_SEASON_INDEX__ === 'undefined' || __LOCAL_SEASON_INDEX__;

/** Forget the data set index (tests, or after a rebuild). */
export function clearFootballSetIndex() {
  index = null;
}

// Within a season the later id sorts first: a later CM release, or an EA edition before a CM database.
const newestFirst = (a, b) => b.year - a.year || (a.id < b.id ? 1 : -1);

/**
 * The data sets present, newest season first: `[{ id, version, year, season, label, map?, credit? }]` (`map`: a
 * basketball season's era map; `credit`: the plain text a season's sources ask to be shown with it, which setup shows
 * under the Season choice), every sport's together (`setSportOf` tells them apart). The built-in earlier seasons are always
 * there; CM 01/02 sets built on this computer are read once from `football/index.json`, where a missing or unreadable
 * index means none, and a build made without one does not ask (LOCAL_INDEX). A listing that fails the checks is skipped
 * (each set is validated in full when it loads).
 */
export function loadFootballSetIndex({ baseUrl = '/', fetch: fetchImpl = globalThis.fetch } = {}) {
  index ||= (async () => {
    let files = [];
    try {
      if (LOCAL_INDEX) {
        const res = await fetchImpl(`${baseUrl}football/index.json`);
        if (res?.ok) files = listing(await res.json());
      }
    } catch {
      files = [];
    }
    // Only CM 01/02 builds are local: every basketball season is built in.
    const local = files.filter(set => setSportOf(set.id) === 'football' && !BUILT_IN_SETS.some(builtIn => builtIn.id === set.id));
    return local.length ? Object.freeze([...BUILT_IN_SETS, ...local].sort(newestFirst)) : BUILT_IN_SETS;
  })();
  return index;
}

function listing(data) {
  // The builder writes `{ format: 1, sets }`; an index of another format lists nothing this build can read.
  if (data?.format != null && data.format !== FOOTBALL_SET_FORMAT) return [];
  const entries = Array.isArray(data) ? data : data?.sets;
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  const valid = entries.filter(entry => entry && isFootballSetId(entry.id) && !seen.has(entry.id) && seen.add(entry.id)
    && isDataYear(entry.year) && entry.season === seasonLabelOf(entry.id, entry.year) && typeof entry.label === 'string' && entry.label.trim()
    && (entry.version == null || (typeof entry.version === 'string' && versionPattern(entry.id).test(entry.version)))
    && (entry.credit == null || (typeof entry.credit === 'string' && entry.credit.trim()))
    && (!setIsMapped(entry.id) || (kindRecord(entry.id).clubsListed && entry.map == null) || eraMapOf(entry.id, entry.map) != null));
  // A credit stays exactly as written: a source's terms can ask for its statement word for word.
  return Object.freeze(valid.sort(newestFirst).map(({ id, version = null, year, season, label, map, credit }) => Object.freeze({
    id, version, year, season, label: label.trim(), ...(setIsMapped(id) && map != null ? { map } : {}), ...(credit != null ? { credit } : {}) })));
}

// A basketball or baseball season's map (src/data/clubMaps.js), or null: an earlier era's that lists the season, or
// today's for a season with today's teams in today's arenas.
const eraMapOf = (id, map) => CLUB_MAPS.find(entry => entry.id === map && entry.sport === setSportOf(id)
  && (entry.seasons == null || entry.seasons.includes(id))) || null;

// The earlier football seasons' own country maps (src/data/domesticSeasons.js): map id ('826y2011') → its season's id.
const SEASON_COUNTRY_MAPS = new Map(DOMESTIC_SEASON_ROWS.flatMap(([season, year, maps]) => maps.map(([country]) => [`${country}y${year}`, season])));

/** Whether a club map is an earlier era's, played only with its seasons' clubs: an era's club map, or an earlier season's country map. */
export const isEraMap = id => [...CLUB_MAPS, ...EUROPE_MAPS].some(entry => entry.id === id && entry.seasons != null) || SEASON_COUNTRY_MAPS.has(mapFileId(id));

/**
 * Whether a map is one of football season `id`'s own country maps ('826y2011', England's of 2010/11), or one cut to fewer
 * clubs ('826y2011c20', engine/clubSplit.js).
 */
export const isSeasonCountryMap = (mapId, id) => SEASON_COUNTRY_MAPS.get(mapFileId(mapId)) === id;

/**
 * Whether a map its clubs choose between is one of data set `id`'s: a football season's Europe map, or a women's
 * football season's Europe or NWSL map (src/data/europeMaps.js, clubMaps.js).
 */
export const isSeasonTheatreMap = (mapId, id) => [...EUROPE_MAPS, ...CLUB_MAPS]
  .some(entry => entry.id === mapId && entry.sport === setSportOf(id) && !setIsMapped(id) && !!entry.seasons?.includes(id));

/** The built-in earlier seasons of every sport, newest first, as the index lists them. */
export const BUILT_IN_SETS = listing([...BUILT_IN_SEASONS, ...BUILT_IN_WOMENS_SEASONS, ...BUILT_IN_BASKETBALL_SEASONS, ...BUILT_IN_FIBA_SEASONS,
  ...BUILT_IN_AMERICAN_FOOTBALL_SEASONS, ...BUILT_IN_COLLEGE_FOOTBALL_SEASONS, ...BUILT_IN_BASEBALL_SEASONS, ...BUILT_IN_HOCKEY_SEASONS, ...BUILT_IN_TENNIS_SEASONS,
  ...BUILT_IN_WOMENS_TENNIS_SEASONS, ...BUILT_IN_RUGBY_UNION_SEASONS, ...BUILT_IN_RUGBY_LEAGUE_SEASONS, ...BUILT_IN_ROCKET_LEAGUE_SEASONS, ...BUILT_IN_COUNTER_STRIKE_SEASONS,
  ...BUILT_IN_VALORANT_SEASONS, ...BUILT_IN_LEAGUE_OF_LEGENDS_SEASONS]);

/** The era map a basketball or baseball season's clubs play on (null for any other set). */
export const seasonMapOf = id => BUILT_IN_SETS.find(set => set.id === id)?.map ?? null;

/**
 * Whether a map is one a season's clubs may play on: its era's (`seasonMapOf`), or for a basketball season from
 * 2000/01 the EuroLeague's map of that season (src/data/europeMaps.js).
 */
export const isSeasonMap = (mapId, id) => mapId === seasonMapOf(id) || (setKindOf(id) === 'nba2k' && euroleagueMapOf(id, mapId) != null);

// ---------- loading ----------

// A decoded set holds every nation's and club's players. Keep the retained ones (the set the setup has chosen) plus
// this many recently used others; in-flight loads are always kept, so repeated calls share one request.
export const FOOTBALL_SET_CACHE_LIMIT = 2;
const cache = new Map();
let retained = new Set();

function touch(key, entry) {
  cache.delete(key);
  cache.set(key, entry);
}

function trimCache() {
  let spare = FOOTBALL_SET_CACHE_LIMIT;
  for (const [key, entry] of [...cache].reverse()) {
    if (!entry.value || retained.has(key)) continue;
    if (spare > 0) spare--;
    else cache.delete(key);
  }
}

/** Forget loaded data sets (tests, or a forced reload after a failed one). */
export function clearFootballSetCache(id) {
  if (id == null) cache.clear();
  else cache.delete(String(id));
}

/** Keep exactly these data sets loaded (null ids are ignored); others are evicted beyond FOOTBALL_SET_CACHE_LIMIT. */
export function retainFootballSets(ids = []) {
  retained = new Set([...ids].filter(id => id != null).map(String));
  trimCache();
}

/** Decoded data set ids in the cache, least recently used first (diagnostics and tests). */
export function loadedFootballSetIds() {
  return [...cache].filter(([, entry]) => entry.value).map(([key]) => key);
}

/** The already-loaded data set, or null; for synchronous paths after loadFootballSet resolved. */
export function getLoadedFootballSet(id) {
  const key = String(id), entry = cache.get(key);
  if (!entry?.value) return null;
  touch(key, entry);
  return entry.value;
}

let normsLoad = null;
/**
 * The one scale of men's football's built-in seasons (src/engine/footballNorms.js, its data src/data/footballNorms.js):
 * chunks of their own, loaded with the first season that needs them. `normalized(set)` puts a decoded season on it
 * when its data was fitted on that very version (any other set is returned as it is); `seasonClub(club, id)` puts a
 * season country map's club (src/engine/domestic.js) on its season's scale.
 */
export function loadFootballNorms() {
  normsLoad ||= Promise.all([import('./footballNorms.js'), import('../data/footballNorms.js')]).then(([scale, data]) => {
    const normOf = (id, version = null) => {
      const norm = Object.hasOwn(data.FOOTBALL_NORMS, id) ? data.FOOTBALL_NORMS[id] : null;
      return norm && (version == null || norm.version === version) ? norm : null;
    };
    return Object.freeze({
      normOf,
      normalized: set => {
        const norm = normOf(set.meta.id, set.meta.version);
        return norm ? scale.normalizeFootballSet(set, norm, data.FOOTBALL_NORMS_REFERENCE) : set;
      },
      seasonClub: (club, id) => {
        const norm = normOf(id);
        return norm ? scale.normalizedClub(club, norm.map) : club;
      },
    });
  });
  normsLoad.catch(() => { normsLoad = null; });
  return normsLoad;
}

/**
 * Fetch, validate and decode one data set. Resolves to `{ meta, rosters, clubs, territory }`; concurrent and repeated
 * calls share one request per id, and a failed load is not cached.
 */
export function loadFootballSet(id, { baseUrl = '/', fetch: fetchImpl = globalThis.fetch } = {}) {
  const key = String(id);
  const hit = cache.get(key);
  if (hit) {
    touch(key, hit);
    return hit.promise;
  }
  const entry = {};
  entry.promise = (async () => {
    if (!isFootballSetId(key)) throw new Error(`Unknown football data set "${key}"`);
    if (typeof fetchImpl !== 'function') throw new Error('No fetch available to load football data sets');
    // A set is checked against its sport's own clubs and plays its rules, so their players load beside it. Only a
    // loaded sport's seasons are asked for (src/sports/sportData.js): in play this waits for nothing.
    const sport = setSportOf(key), players = sportDataLoaded(sport) ? null : loadSportData(sport);
    players?.catch(() => { /* reported once the set itself has arrived */ });
    // Men's football's seasons are played on one scale, which loads beside the first of them.
    const scale = sport === 'football' ? loadFootballNorms() : null;
    scale?.catch(() => { /* reported once the set itself has arrived */ });
    let res;
    try {
      res = await fetchImpl(`${baseUrl}${sport}/${key}.json`);
    } catch (e) {
      throw new Error(`Football data set ${key} failed to load: ${(e && e.message) || e}`);
    }
    if (!res || !res.ok) throw new Error(`Football data set ${key} failed to load (HTTP ${res?.status ?? '?'})`);
    let data;
    try {
      data = await res.json();
    } catch (e) {
      throw new Error(`Football data set ${key} is not valid JSON: ${(e && e.message) || e}`);
    }
    try {
      await players;
    } catch (e) {
      throw new Error(`Football data set ${key} could not be checked: the ${getSport(sport).name} players failed to load (${(e && e.message) || e})`);
    }
    const decoded = decodeFootballSet(data, key);
    let scaled;
    try {
      scaled = scale ? (await scale).normalized(decoded) : decoded;
    } catch (e) {
      throw new Error(`Football data set ${key} could not be put on one scale: ${(e && e.message) || e}`);
    }
    entry.value = scaled;
    if (cache.get(key) === entry) {
      touch(key, entry);
      trimCache();
    }
    return entry.value;
  })();
  entry.promise.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
  cache.set(key, entry);
  return entry.promise;
}

// ---------- decoding ----------

/**
 * Validate a parsed format-1 file and expand its players (no caching): `{ meta, rosters, clubs, territory }`, where
 * `rosters` and `clubs` have the built-in shapes buildTeam and buildClub read. A basketball season has clubs only
 * (`rosters` null), whose `[name, positions, rating]` players are already the built-in shape.
 */
export function decodeFootballSet(data, id = data?.id) {
  validateFootballSet(data, String(id));
  // The federations of the day it plays (`meta.identities`, men's football only): seasonSport plays them as playsAs.
  if (data.identities !== undefined) data = { ...data, identities: frozenIdentities(data.identities) };
  if (['nba2k', 'madden', 'tecmo', 'pfa', 'cfb', 'nrl'].includes(setKindOf(data.id))) {
    const { clubs, ...meta } = data;
    // A basketball season's EuroLeague players are rated by estimate, and say so wherever they are shown (src/data/estimates.js).
    const playerOf = club => (club.league === EUROLEAGUE && setKindOf(data.id) === 'nba2k' ? player => [...player, euroleagueEstimate()] : player => [...player]);
    return { meta, rosters: null, clubs: clubs.map(club => ({ ...club, squad: club.squad.map(playerOf(club)) })), territory: NO_TERRITORY };
  }
  // A rugby union season: its nations and, from 2021/22, its European clubs, each player the built-in shape, his rating
  // marked as the estimate it is (src/data/estimates.js), as the built-in season's are, with the goals he kicked where he
  // kicked any (the kicker).
  if (setKindOf(data.id) === 'ru') {
    const { nations, clubs, territory, ...meta } = data;
    const player = ([name, pos, rating, goals]) => [name, pos, rating, { ...unionEstimate(), ...(goals ? { goals } : {}) }];
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, real, players]]) => [nation, [str, real, players.map(player)]])),
      clubs: clubs.map(club => ({ ...club, squad: club.squad.map(player) })),
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  // Basketball's FIBA seasons: nations only, each player `[name, positions, rating]` as the built-in national teams hold
  // them, or with a fourth element when his rating is an estimate (src/data/estimates.js).
  if (setKindOf(data.id) === 'fiba') {
    const { nations, clubs, territory, ...meta } = data;
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, real, players]]) => [nation, [str, real,
        players.map(player => (player.length > 3 ? [player[0], player[1], player[2], { ...player[3] }] : [...player]))]])),
      clubs: [],
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  // Tennis's seasons, Rocket League's, Counter-Strike's, Valorant's and League of Legends': nations, each player
  // `[name, position, rating, source]`, and an esport's clubs where its season has them, their players the same.
  if (['elo', 'wta', 'rl', 'cs', 'val', 'lol'].includes(setKindOf(data.id))) {
    const { nations, clubs, territory, ...meta } = data;
    const player = ([name, position, rating, source]) => [name, position, rating, { ...source }];
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, real, players]]) => [nation, [str, real, players.map(player)]])),
      clubs: clubs.map(club => ({ ...club, squad: club.squad.map(player) })),
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  // A computed World Cup season lists only its finalists, and a computed national-team season the nations its Wikidata
  // records field, each with its XI as the built-in rosters hold players: every other nation fields no team, and its
  // land stays neutral. Its identities stay in `meta`. A computed women's World Cup or Olympic season is the same shape.
  if (COMPUTED_NATION_KINDS.has(setKindOf(data.id))) {
    const { nations, clubs, territory, ...meta } = data;
    const record = source => ({ ...source, ...(source.awards ? { awards: [...source.awards] } : {}),
      ...(source.ballonDor ? { ballonDor: { ...source.ballonDor } } : {}) });
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, size, players]]) => [nation, [str, size,
        players.map(([name, pos, rating, source]) => [name, pos, rating, record(source)])]])),
      clubs: [],
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  // A women's squad season: its nations' XIs and its clubs' elevens, each player as the built-in rosters hold players.
  if (setKindOf(data.id) === 'wsq') {
    const { nations, clubs, territory, ...meta } = data;
    const player = ([name, pos, rating, source]) => [name, pos, rating, { ...source }];
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, size, players]]) => [nation, [str, size, players.map(player)]])),
      clubs: clubs.map(club => ({ ...club, squad: club.squad.map(player) })),
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  if (setKindOf(data.id) === 'show' || setKindOf(data.id) === 'nhl') {
    const { nations, clubs, territory, ...meta } = data;
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, real, players]]) => [nation, [str, real, players.map(player => [...player])]])),
      clubs: clubs.map(club => ({ ...club, squad: club.squad.map(player => [...player]) })),
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  const { nations, clubs, territory, ...meta } = data;
  const expand = tuple => expandSetPlayer(tuple, meta.source, setKindOf(meta.id));
  // A women's season lists only the nations with a rated player; every other one fields no team (`territory.inactive`).
  if (setKindOf(meta.id) === 'eaw') {
    return {
      meta,
      rosters: Object.fromEntries(Object.entries(nations).map(([nation, [str, pool, players]]) => [nation, [str, pool, players.map(expand)]])),
      clubs: clubs.map(club => ({ ...club, squad: club.squad.map(expand) })),
      territory: { merged: { ...territory.merged }, inactive: [...territory.inactive] },
    };
  }
  const englandHolds = beforeHomeNations(nations);
  // An EA season's nation can list computed players beside EA's (scripts/lib/football-fills.mjs): plain records, as the
  // computed national-team seasons' are.
  const nationPlayer = tuple => (isFilledPlayer(tuple) ? [tuple[0], tuple[1], tuple[2], { ...tuple[3] }] : expand(tuple));
  // A club another source fills (`fill`): that source's player, on the season's scale by `clubFill`'s line, its own
  // rating kept in its record (`unscaledRating`).
  const clubPlayer = club => (!club.fill ? expand : tuple => {
    const [name, pos, rating, sourceInfo] = expandSetPlayer(tuple, meta.clubFill.source, 'cm0102');
    return [name, pos, fillRating(rating, meta.clubFill.scale), { ...sourceInfo, unscaledRating: rating, scale: meta.clubFill.scale.conversion }];
  });
  return {
    meta,
    rosters: Object.fromEntries(Object.keys(NATIONS).map(nation => {
      const [str, pool, players] = nations[nation] || [EMPTY_STRENGTH, 0, []];
      return [nation, [str, pool, players.map(nationPlayer)]];
    })),
    clubs: clubs.map(club => ({ ...club, squad: club.squad.map(clubPlayer(club)) })),
    territory: { merged: { ...territory.merged, ...(englandHolds ? Object.fromEntries(HOME_NATIONS.map(id => [id, '826'])) : {}) },
      inactive: [...territory.inactive, ...(beforePacificIslands(nations) ? PACIFIC_ISLANDS : []),
        ...unlistedHistoric(nations).filter(id => !territory.inactive.includes(id))] },
  };
}

/**
 * One player of a data set as buildTeam and buildClub read it. A CM player is expandCmTuple's record, credited to the
 * database's provider: expandCmTuple leaves the provider out, and not every database is the Update Team's (SI's own
 * releases among them), so the record names it. An EA player is expandEaTuple's record. Saves rebuild players through
 * this too.
 */
export function expandSetPlayer(tuple, source, kind = 'cm0102') {
  if (EA_KINDS.has(kind)) return expandEaTuple(tuple, source);
  if (kind === 'swos') {
    const player = expandSwosTuple(tuple, source);
    if (source.provider != null) player[3].provider = source.provider;
    return player;
  }
  const player = expandCmTuple(tuple, source);
  if (source.provider != null && player[3].provider === undefined) player[3].provider = source.provider;
  return player;
}

// Each kind's player tuples (the position keys are their fifth field, the date of birth their eighth) and source block.
const KINDS = {
  cm0102: { size: 8, roles: CM_ROLES, tupleOf: cmTupleOf,
    source: src => (!['edition', 'version', 'snapshotDate'].every(key => typeof src[key] === 'string' && src[key].trim())
      ? 'source must name the edition, database version and snapshotDate'
      : src.rawScale !== CM_SCALE ? `source rawScale must be ${CM_SCALE}`
        : src.conversion !== CM_CONVERSION ? `source conversion must be "${CM_CONVERSION}"` : '') },
  ea: { size: 9, roles: EA_ROLES, tupleOf: eaTupleOf,
    source: src => (!['edition', 'snapshotDate'].every(key => typeof src[key] === 'string' && src[key].trim())
      || !Number.isInteger(src.update) || src.update < 0 || !/^\d{6}$/.test(String(src.roster))
      ? 'source must name the edition, roster update, SoFIFA roster and snapshotDate'
      : src.rawScale !== EA_SCALE ? `source rawScale must be ${EA_SCALE}`
        : src.conversion !== undefined ? 'EA ratings are not converted' : '') },
  // Clubs only, each player `[name, positions, rating]` as the built-in basketball clubs hold them.
  // NBA 2K's overalls are used as they are; NBA Live's are put on NBA 2K's scale by a line its source states, and a
  // computed season's are derived from the players' statistics by a rule its source states.
  nba2k: { size: 3,
    source: (src, id) => (!['edition', 'compiler'].every(key => typeof src[key] === 'string' && src[key].trim())
      ? 'source must name the edition and who compiled its ratings'
      : src.rawScale !== NBA_SCALE ? `source rawScale must be ${NBA_SCALE}`
        : /^nba-live-/.test(id) ? (typeof src.conversion === 'string' && src.conversion.trim() ? ''
          : 'source conversion must say how NBA Live\'s overalls were put on NBA 2K\'s scale')
          : /^nba-(?:stats|aba)-/.test(id) ? (typeof src.conversion === 'string' && src.conversion.trim() ? ''
            : 'source conversion must say how the overalls were computed from the statistics')
            : src.conversion !== undefined ? 'NBA 2K ratings are not converted' : '') },
  // Nations and clubs, each player `[name, positions, rating]` as the built-in baseball teams hold them. A season no
  // game rated is computed from the players' WAR: its source says so (computed, method) and how (conversion).
  show: { size: 3,
    source: (src, id) => (/^mlb-war-/.test(id)
      ? (!['edition', 'retrieved', 'method', 'conversion'].every(key => typeof src[key] === 'string' && src[key].trim())
        ? 'source must name the edition, when it was read, the method and how the ratings were derived'
        : src.computed !== true ? 'source must say the ratings are computed'
          : src.rawScale !== 'WAR' ? 'source rawScale must be "WAR"' : '')
      : !['edition', 'update', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
        ? 'source must name the edition, its roster update and when it was read'
        : src.rawScale !== SHOW_SCALE ? `source rawScale must be ${SHOW_SCALE}`
          : src.conversion !== undefined ? 'MLB The Show ratings are not converted' : '') },
};
// The women's EA seasons hold the same tuples and source block as the men's.
KINDS.eaw = KINDS.ea;
// A Championship Manager database before CM 01/02 (CM 97/98) holds CM 01/02's tuples and source block.
KINDS.cm = KINDS.cm0102;
// SWOS's national squads: CM's tuple layout plus the seven skill digits (src/data/swosPlayers.js), its price step converted.
KINDS.swos = { size: 9, roles: SWOS_ROLES, tupleOf: swosTupleOf,
  source: src => (!['edition', 'version', 'snapshotDate'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, database version and snapshotDate'
    : src.rawScale !== SWOS_SCALE ? `source rawScale must be ${SWOS_SCALE}`
      : src.conversion !== SWOS_CONVERSION ? `source conversion must be "${SWOS_CONVERSION}"` : '') };
// Each football kind's player tuple, as an error names it.
const TUPLE_NAMES = { ea: 'an EA', eaw: 'an EA', swos: 'a SWOS' };
// Nations only, each player `[name, 'SGL', rating, source]` as the built-in tennis rosters hold them; the women's the same.
KINDS.elo = { size: 4,
  source: src => (!['edition', 'name', 'snapshotDate', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, its publisher, the date the ratings are of and when they were read'
    : src.rawScale !== 'Elo' ? 'source rawScale must be "Elo"' : '') };
KINDS.wta = KINDS.elo;
// Rocket League's the same, each player `[name, 'PLR', rating, source]` as its built-in rosters hold them.
KINDS.rl = KINDS.elo;
// Counter-Strike's and Valorant's too, and League of Legends', each player at the role he plays.
KINDS.cs = KINDS.elo;
KINDS.val = KINDS.elo;
KINDS.lol = KINDS.elo;
// Basketball's FIBA seasons: nations only, each player `[name, positions, rating]` (an estimate's with its source as a
// fourth element). Every rating is computed (method 'computed'), by a rule its source states (conversion).
KINDS.fiba = { size: 3,
  source: src => (!['edition', 'compiler', 'conversion'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the championships, who compiled their records and how the ratings were computed'
    : src.method !== 'computed' ? 'source method must be "computed"'
      : src.rawScale !== NBA_SCALE ? `source rawScale must be ${NBA_SCALE}` : '') };
// A computed World Cup season: nations only, each its XI as `[name, position, rating, source]`, the built-in rosters'
// shape. Its source says the ratings are computed (method 'computed'), from Elo of which day, by what rule
// (conversion), and under which licence.
KINDS.wc = { size: 4,
  source: src => (!['edition', 'snapshotDate', 'retrieved', 'conversion', 'licence'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, the day its Elo is of, when it was read, how the ratings were computed and their licence'
    : src.method !== 'computed' || src.computed !== true ? 'source must say the ratings are computed (method "computed")'
      : src.rawScale !== 'Elo' ? 'source rawScale must be "Elo"' : '') };
// A computed national-team season: the same shape and source rule as a computed World Cup season's; so are a computed
// women's World Cup's and Olympic tournament's.
KINDS.nt = KINDS.wc;
KINDS.wwc = KINDS.wc;
KINDS.wol = KINDS.wc;
// A women's squad season: the same source rule, its nations' and clubs' players `[name, position, rating, source]`.
KINDS.wsq = KINDS.wc;
// Nations and clubs, each player `[name, position, rating]`. A season no edition rated says how its ratings were made
// (source.method 'computed' from the NHL's statistics, or 'converted' from an edition's attributes) and the rule
// (source.conversion).
KINDS.nhl = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled its ratings and when they were read'
    : src.method !== undefined ? (!['computed', 'converted'].includes(src.method) ? 'source method must be "computed" or "converted"'
      : !(typeof src.conversion === 'string' && src.conversion.trim()) ? 'source conversion must say how the ratings were derived'
        : !(Number.isInteger(src.rawScale) || (typeof src.rawScale === 'string' && src.rawScale.trim())) ? 'source rawScale must be a number or name the measure' : '')
      : !Number.isInteger(src.rawScale) ? 'source rawScale must be a number' : '') };
// Clubs only, each player `[name, position, rating]` as the built-in NFL clubs hold them. An edition that kept its
// players' attributes but no overall says so (source.overall 'converted') and how its overalls were derived.
KINDS.madden = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled its ratings and when they were read'
    : src.overall === 'converted' ? (!Number.isInteger(src.rawScale) || src.rawScale < 1 ? 'source rawScale must be the attributes\' scale'
      : !(typeof src.conversion === 'string' && src.conversion.trim()) ? 'source conversion must say how the overalls were derived' : '')
      : src.overall !== undefined ? 'source overall must be "converted" or absent'
        : src.rawScale !== 99 ? 'source rawScale must be 99'
          : src.conversion !== undefined ? 'Madden ratings are not converted' : '') };
// The same clubs in a season no game rated: their overalls computed from the season's facts by a documented rule.
KINDS.pfa = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled its facts and when they were read'
    : src.method !== 'computed' ? 'source method must be "computed"'
      : src.rawScale !== 'value' ? 'source rawScale must be "value"'
        : !(typeof src.conversion === 'string' && src.conversion.trim()) ? 'source conversion must say how the overalls were derived' : '') };
// An FBS season's schools, their overalls computed from the season's facts by a documented rule, as the NFL's are.
KINDS.cfb = KINDS.pfa;
// The same clubs, their overalls converted from Tecmo's attributes by a documented rule.
KINDS.tecmo = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled its ratings and when they were read'
    : !(typeof src.conversion === 'string' && src.conversion.trim()) ? 'source conversion must say how the overalls were derived' : '') };
// Clubs only, each player `[name, position, rating]` as the built-in rugby league clubs hold them, their overalls
// converted from the game's 1–10 attributes by a documented rule (source.conversion), as Tecmo's are. A season no game
// rated is computed from the players' match statistics (source.method 'computed', the measure in source.metric).
KINDS.nrl = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled its ratings and when they were read'
    : !(typeof src.conversion === 'string' && src.conversion.trim()) ? 'source conversion must say how the overalls were derived'
      : src.method === 'computed' ? (!(typeof src.metric === 'string' && src.metric.trim()) ? 'source metric must name the measure the ratings rank' : '')
        : src.method !== undefined ? 'source method must be "computed" or absent'
          : !Number.isInteger(src.rawScale) ? 'source rawScale must be a number' : '') };
// A rugby union season before the built-in one: nations only, each player `[name, positions, rating]` (or with the goals he
// kicked in the Tests of the season's window, `[name, positions, rating, goals]`), every rating computed from World Rugby's record
// of the nation's Tests (method 'computed', the measure ranked its `metric`, how it was turned into ratings its
// `conversion`).
KINDS.ru = { size: 3,
  source: src => (!['edition', 'compiler', 'retrieved', 'conversion', 'metric'].every(key => typeof src[key] === 'string' && src[key].trim())
    ? 'source must name the edition, who compiled the record, when it was read, the measure ranked and how the ratings were derived'
    : src.method !== 'computed' || src.computed !== true ? 'source must say the ratings are computed (method "computed")' : '') };
const NBA_SCALE = 99;
const SHOW_SCALE = 99;
const BASKETBALL_POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];
// The built-in basketball clubs' `b-<slug>` ids, with the same guard against Object.prototype names; the EuroLeague's `el-<slug>`.
const BASKETBALL_CLUB_ID = /^b-[a-z0-9-]{1,62}$/;
const EUROLEAGUE_CLUB_ID = /^el-[a-z0-9-]{1,62}$/;
const EUROLEAGUE = 'EuroLeague';
/** A EuroLeague player's rating in a season's file is the game's estimate from his box scores, as the built-in ones are. */
const euroleagueEstimate = () => ({ source: 'estimate', edition: 'Estimated', league: EUROLEAGUE });

/** A rugby union player's rating in a season's file is the game's estimate, as every union rating is. */
const unionEstimate = () => ({ source: 'estimate', edition: 'Estimated', league: 'Rugby union' });

/** The map of Europe a rugby union season's clubs play on (src/data/europeMaps.js), or null: one with nations only has none. */
const unionMapOf = id => EUROPE_MAPS.find(entry => entry.sport === 'rugby-union' && !entry.theatre && !!entry.seasons?.includes(id)) || null;
// The built-in rugby union clubs' `ru-<slug>` ids, with the same guard against Object.prototype names.
const UNION_CLUB_ID = /^ru-[a-z0-9-]{1,62}$/;

/** The EuroLeague's map of Europe that serves basketball season `id` (src/data/europeMaps.js), or null. */
const euroleagueMapOf = (id, map) => EUROPE_MAPS.find(entry => entry.id === map && entry.sport === 'basketball' && !entry.theatre
  && !!entry.seasons?.includes(id)) || null;

function validateFootballSet(data, id) {
  const fail = message => { throw new Error(`Football data set ${id}: ${message}`); };
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const rating = v => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 99;
  const nation = v => typeof v === 'string' && Object.hasOwn(NATIONS, v);

  if (!isFootballSetId(id)) fail('id must look like "cm0102-<yyyy>-<mm>", "cm-<yyyy>", "swos-<yyyy>", "wc-<yyyy>", "nt-<yyyy>", "ea-fifa-<nn>", "eaw-fifa-<nn>", "wwc-<yyyy>", "wol-<yyyy>", "wsq-<yyyy>", "nba-2k<nn>", "nba-stats-<yyyy>", "nba-aba-<yyyy>", "fiba-<yyyy>", "mlb-the-show-<nn>", "mlb-war-<yyyy>", "madden-<yyyy>", "pfa-<yyyy>", "cfb-<yyyy>", "nhl-<yyyy>", "nrl-<yyyy>", "nrl-sl-<yyyy>", "ru-<yyyy>", "tennis-<yyyy>", "wta-<yyyy>", "rl-<yyyy>", "cs-<yyyy>", "val-<yyyy>" or "lol-<yyyy>"');
  if (!isObject(data)) fail('file is not a JSON object');
  if (data.format !== FOOTBALL_SET_FORMAT) fail(`unsupported format ${JSON.stringify(data.format)} (expected ${FOOTBALL_SET_FORMAT})`);
  if (data.id !== id) fail(`file id ${JSON.stringify(data.id)} does not match the requested data set`);
  // A set without `kind` is a CM 01/02 one, as every set was before the EA seasons.
  const kind = KINDS[setKindOf(id)];
  if (!kind) fail(`this build cannot read ${setKindOf(id)} sets`);
  if ((data.kind ?? 'cm0102') !== setKindOf(id)) fail(`kind ${JSON.stringify(data.kind)} is not the kind its id names`);
  if (typeof data.version !== 'string' || !versionPattern(id).test(data.version)) {
    fail(`version ${JSON.stringify(data.version)} must look like "${id}-<8 hex>"`);
  }
  if (!isDataYear(data.year)) fail(`year ${JSON.stringify(data.year)} must be an integer from 1872 to 2100`);
  if (data.season !== seasonLabelOf(id, data.year)) fail(`season ${JSON.stringify(data.season)} must be "${seasonLabelOf(id, data.year)}", the season ending in ${data.year}`);
  if (!text(data.label)) fail('label is missing');
  if (data.local != null && typeof data.local !== 'boolean') fail('local must be true or false');
  const src = data.source;
  if (!isObject(src)) fail('source is missing');
  const sourceProblem = kind.source(src, id);
  if (sourceProblem) fail(sourceProblem);
  if (src.provider != null && !text(src.provider)) fail('source provider is empty');
  if (typeof src.url !== 'string' || !/^https?:\/\/\S+$/i.test(src.url)) fail('source url must be an http(s) link');
  if (data.coverage != null && (!isObject(data.coverage)
    || Object.values(data.coverage).some(n => !Number.isInteger(n) || n < 0))) fail('coverage must hold counts');
  if (data.identities !== undefined) validateIdentities(data, id, fail);
  if (setKindOf(id) === 'nba2k') return validateBasketballClubs(data, id, fail);
  if (setKindOf(id) === 'fiba') return validateFibaSeason(data, id, fail);
  if (setKindOf(id) === 'show') return validateBaseballSeason(data, id, fail);
  if (setKindOf(id) === 'elo' || setKindOf(id) === 'wta') return validateTennisSeason(data, id, fail);
  if (setKindOf(id) === 'rl') return validateEsportsSeason(data, id, fail, ROCKET_LEAGUE_SEASON);
  if (setKindOf(id) === 'cs') return validateEsportsSeason(data, id, fail, COUNTER_STRIKE_SEASON);
  if (setKindOf(id) === 'val') return validateEsportsSeason(data, id, fail, VALORANT_SEASON);
  if (setKindOf(id) === 'lol') return validateEsportsSeason(data, id, fail, LEAGUE_OF_LEGENDS_SEASON);
  if (setKindOf(id) === 'wc') return validateWorldCupSeason(data, id, fail);
  if (setKindOf(id) === 'nt') return validateNationalTeamSeason(data, id, fail);
  if (setKindOf(id) === 'wwc' || setKindOf(id) === 'wol') return validateWomensTournamentSeason(data, id, fail);
  if (setKindOf(id) === 'wsq') return validateWomensSquadSeason(data, id, fail);
  if (setKindOf(id) === 'nhl') return validateNationsAndClubsOnMap(data, id, fail, { sport: hockey, clubId: NHL_CLUB_ID,
    positions: new Set(Object.keys(hockey.formation)), clubLeast: 12, noun: 'an NHL season',
    clubsOnlyNoun: id.startsWith('nhl-wha-') ? 'a WHA season' : 'an NHL season before 1946/47', leagues: id.startsWith('nhl-wha-') ? ['WHA'] : [] });
  if (setKindOf(id) === 'ru') return validateUnionSeason(data, id, fail);
  // A rugby league club names a side of thirteen: five clubs of the founding seasons took the field with 15 or 16 players
  // all season (Western Suburbs in 1918), and the bench shirts they leave count as any unfilled shirt does (selectLineup).
  if (setKindOf(id) === 'nrl') return validateClubsOnMap(data, id, fail, { sport: rugbyLeague, clubId: NRL_CLUB_ID,
    positions: new Set(Object.keys(rugbyLeague.formation)), least: Object.values(rugbyLeague.formation).reduce((sum, n) => sum + n, 0),
    noun: 'an NRL season' });
  if (['madden', 'tecmo', 'pfa'].includes(setKindOf(id))) return validateClubsOnMap(data, id, fail, { sport: americanFootball, clubId: NFL_CLUB_ID,
    positions: new Set(Object.keys(americanFootball.formation)), least: americanFootball.squadSize, noun: 'an NFL season' });
  if (setKindOf(id) === 'cfb') return validateClubsOnMap(data, id, fail, { sport: collegeFootball, clubId: CFB_CLUB_ID,
    positions: new Set(Object.keys(collegeFootball.formation)), least: collegeFootball.squadSize, noun: 'an FBS season', leagues: FBS_CONFERENCES });

  // A men's EA season's nation may list computed players (isFilledPlayer) beside EA's, and then the season says how they
  // were rated (`fill`, beside EA's source): each names himself on Wikidata, his team, its Elo of the fill's day and the
  // stint that covers the season, or, where the fill names the CM 01/02 Update Team's database of the season
  // (`fill.database`), in that database with his caps there; each is marked as an estimate of international football's.
  const fill = data.fill;
  const filling = setKindOf(id) === 'ea' && fill !== undefined;
  if (fill !== undefined && (setKindOf(id) !== 'ea' || !isObject(fill) || fill.method !== 'computed' || fill.computed !== true
    || !text(fill.conversion) || fill.rawScale !== 'Elo' || !/^\d{4}-\d{2}-\d{2}$/.test(String(fill.snapshotDate)))) {
    fail('fill must say its players are computed (method "computed"), from Elo of which day and by what rule');
  }
  if (filling && fill.database !== undefined) {
    const problem = isObject(fill.database) ? KINDS.cm0102.source(fill.database, id) : 'is not a source';
    if (problem) fail(`fill database ${problem}`);
    if (typeof fill.database.url !== 'string' || !/^https?:\/\/\S+$/i.test(fill.database.url)) fail('fill database url must be an http(s) link');
  }
  const filledPlayer = (where, [name, listed, value, info]) => {
    const roles = String(listed).split('/');
    if (!text(name) || !roles.every(role => FILL_ROLES.has(role)) || new Set(roles).size !== roles.length || !Number.isInteger(value)
      || !rating(value)) fail(`${where} is not a computed player [name, position, rating, source]`);
    const common = isObject(info) && info.source === 'estimate' && info.league === FILL_LEAGUE && text(info.edition) && text(info.team)
      && Number.isFinite(info.teamElo) && info.snapshotDate === fill.snapshotDate;
    if (/^cm:\d+$/.test(String(info?.id))) {
      if (!common || fill.database === undefined || info.url !== fill.database.url || !Number.isInteger(info.caps) || info.caps < 0
        || (info.dateOfBirth !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(info.dateOfBirth)))) {
        fail(`${where} must name the computed player in the fill's database, his team, its Elo of ${fill.snapshotDate} and his caps, as an estimate of ${FILL_LEAGUE}`);
      }
      return;
    }
    if (!common || !/^wd:Q\d+$/.test(String(info.id))
      || !Number.isInteger(info.from) || !Number.isInteger(info.to) || info.from > info.to
      || typeof info.url !== 'string' || !/^https:\/\/(?:en\.wikipedia\.org\/wiki\/|www\.wikidata\.org\/wiki\/Q\d+$)\S*$/.test(info.url)) {
      fail(`${where} must name the computed player on Wikidata, his team, its Elo of ${fill.snapshotDate} and his stint, as an estimate of ${FILL_LEAGUE}`);
    }
  };

  // A men's EA season's club EA lacks comes from another source of the same season, the CM 01/02 Update Team's database
  // (`fill: true`, its tuples that source's), and plays on EA's scale by the line `clubFill.scale` gives
  // (scripts/lib/europe-field.mjs): each rating a + b × the database's, rounded and held to 1-99.
  const clubFill = data.clubFill;
  if (clubFill !== undefined) {
    const scale = clubFill?.scale;
    if (setKindOf(id) !== 'ea' || !isObject(clubFill) || !isObject(clubFill.source) || !isObject(scale) || !Number.isFinite(scale.a)
      || !(Number.isFinite(scale.b) && scale.b > 0) || !text(scale.conversion)) {
      fail('clubFill must name its source and the line that puts its ratings on the season\'s scale');
    }
    const problem = KINDS.cm0102.source(clubFill.source, id);
    if (problem) fail(`clubFill ${problem}`);
    if (typeof clubFill.source.url !== 'string' || !/^https?:\/\/\S+$/i.test(clubFill.source.url)) fail('clubFill source url must be an http(s) link');
  }

  // The builder writes only tuples that rebuild exactly, so anything else (an unknown or repeated position key, a
  // full name equal to the name, a malformed date) is a file it did not write. A filled club's tuples are its source's.
  const players = (at, tuples, { nation: inNation = false, filled = false } = {}) => {
    if (!Array.isArray(tuples)) fail(`${at} must be a list of players`);
    const [own, ownSource, ownKind] = filled ? [KINDS.cm0102, clubFill.source, 'cm0102'] : [kind, src, setKindOf(id)];
    const ids = new Set();
    tuples.forEach((tuple, j) => {
      const where = `${at}[${j}]`;
      if (inNation && filling && isFilledPlayer(tuple)) {
        filledPlayer(where, tuple);
        if (ids.has(tuple[3].id)) fail(`${where} repeats player ${tuple[3].id}`);
        ids.add(tuple[3].id);
        return;
      }
      if (!Array.isArray(tuple) || tuple.length !== own.size) fail(`${where} is not ${TUPLE_NAMES[ownKind] ?? 'a CM'} player tuple`);
      const [playerId, , , , positions, , , dateOfBirth] = tuple;
      if (ids.has(playerId)) fail(`${where} repeats player ${playerId}`);
      ids.add(playerId);
      const keys = String(positions).split(',');
      // Own keys only: 'constructor' must not pass as a position.
      if (!keys.every(key => Object.hasOwn(own.roles, key)) || new Set(keys).size !== keys.length) {
        fail(`${where} has unknown or repeated positions ${JSON.stringify(positions)}`);
      }
      if (dateOfBirth !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) fail(`${where} date of birth ${JSON.stringify(dateOfBirth)} is not YYYY-MM-DD`);
      let rebuilt;
      try {
        const [name, , , sourceInfo] = expandSetPlayer(tuple, ownSource, ownKind);
        rebuilt = own.tupleOf(name, sourceInfo);
      } catch (e) {
        fail(`${where}: ${e.message}`);
      }
      if (JSON.stringify(rebuilt) !== JSON.stringify(tuple)) fail(`${where} does not rebuild exactly`);
    });
  };

  // Every nation has an entry, even an empty one, so no season falls back to the built-in hand-tuned strength. A women's
  // season lists only the nations with a rated player instead: every other one fields no team and is inactive.
  const women = setKindOf(id) === 'eaw';
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  const unknown = Object.keys(nations).filter(key => !nation(key));
  if (unknown.length) fail(`nations has unknown ids ${unknown.slice(0, 5).join(', ')}`);
  const older = beforeHomeNations(nations), islandless = beforePacificIslands(nations);
  const missing = women ? [] : Object.keys(NATIONS).filter(key => !Object.hasOwn(nations, key) && !(older && HOME_NATIONS.includes(key))
    && !(islandless && PACIFIC_ISLANDS.includes(key)) && !HISTORIC_NATIONS.includes(key));
  if (missing.length) fail(`nations must list all ${Object.keys(NATIONS).length} nations; missing ${missing.slice(0, 5).join(', ')}`);
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, poolSize, players]`);
    const [str, pool, list] = entry;
    if (!rating(str)) fail(`${at} strength must be a rating 1-99`);
    players(at, list, { nation: true });
    if (!Number.isInteger(pool) || pool < list.length) fail(`${at} poolSize must be an integer of at least its ${list.length} players`);
    if (women && !list.length) fail(`${at} has no players: a nation with none is inactive, not listed`);
    // A nation the map has only in earlier years (East Germany) plays only in a season of its years.
    if (HISTORIC_NATIONS.includes(key) && list.length && !(data.year <= HISTORIC_THROUGH[key])) {
      fail(`${at} has players, but ${NATIONS[key][0]} is on the map only up to ${HISTORIC_THROUGH[key]}`);
    }
  }

  // A men's club plays in one of Europe's first divisions (src/data/footballLeagues.js), named as in every other season; a
  // women's club in a league of the built-in women's clubs.
  const leagues = new Set(women ? womensFootball.clubs.map(club => club.league) : Object.keys(EUROPEAN_LEAGUES));
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (!setHasClubs(id) && data.clubs.length) fail('this season has nations only');
  const clubIds = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !(women ? WOMENS_CLUB_ID : CLUB_ID).test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like "${women ? 'w' : 'f'}-<name>"`);
    if (clubIds.has(club.id)) fail(`${at} id is duplicated`);
    clubIds.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not ${women ? 'a built-in league' : "one of Europe's first divisions"}`);
    if (!nation(club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (!rating(club.str)) fail(`${at} str must be a rating 1-99`);
    // A season whose field is Europe's strongest by results (scripts/lib/europe-field.mjs) ranks every club, in its order.
    if ((club.rank !== undefined || data.clubs[0]?.rank !== undefined) && club.rank !== i + 1) fail(`${at} rank must be its place in the field, ${i + 1}`);
    if (club.fill !== undefined && (club.fill !== true || clubFill === undefined)) fail(`${at} fill must be true, in a season with a clubFill`);
    players(`${at} squad`, club.squad, { filled: club.fill === true });
  });

  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  const inactive = new Set();
  for (const shape of territory.inactive) {
    if (!nation(shape)) fail(`territory.inactive ${JSON.stringify(shape)} is not a nation id`);
    if (inactive.has(shape)) fail(`territory.inactive repeats ${shape}`);
    inactive.add(shape);
  }
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!nation(shape)) fail(`territory.merged ${JSON.stringify(shape)} is not a nation id`);
    if (!nation(holder) || holder === shape) fail(`territory.merged ${shape} names no other nation as its holder`);
    if (inactive.has(shape)) fail(`territory ${shape} is both merged and inactive`);
    if (inactive.has(holder) || Object.hasOwn(territory.merged, holder)) fail(`territory.merged ${shape}: holder ${holder} fields no team that year`);
  }
  // In a women's season a nation fields a team exactly when it is listed: the others' land stays neutral.
  if (women) {
    const fielded = Object.keys(NATIONS).filter(key => !inactive.has(key) && !Object.hasOwn(territory.merged, key)
      && (Object.hasOwn(nations, key) || !HISTORIC_NATIONS.includes(key)));
    const unlisted = fielded.filter(key => !Object.hasOwn(nations, key)), idle = Object.keys(nations).filter(key => !fielded.includes(key));
    if (unlisted.length) fail(`territory leaves ${unlisted.slice(0, 5).join(', ')} active with no players`);
    if (idle.length) fail(`territory makes listed nations ${idle.slice(0, 5).join(', ')} inactive or merged`);
  }
}

const foldName = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * A men's football season of another era names the federations of its day it plays (`identities`, from
 * src/data/footballSetBuild.js identitiesFor: `{ '643': { name: 'Soviet Union', code: 'URS', flagId: 'URS' } }`), any
 * football kind. Each names a nation the season fields (listed with players, neither merged nor inactive), a name and a
 * three-capital code no other nation of the season plays under, and a flag the game has (src/data/flags.js). Checked
 * before the kind's own rules, so it reads nations and territory warily.
 */
function validateIdentities(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  // A women's Olympic season may play Great Britain, on the United Kingdom's shape, and nothing else (validateWomensTournamentSeason).
  if (setSportOf(id) !== 'football' && setKindOf(id) !== 'wol') fail('only a men\'s football season plays nations under identities of their day');
  const identities = data.identities;
  if (!isObject(identities) || !Object.keys(identities).length) fail('identities must name at least one nation');
  const nations = isObject(data.nations) ? data.nations : {};
  const merged = isObject(data.territory?.merged) ? data.territory.merged : {};
  const inactive = Array.isArray(data.territory?.inactive) ? data.territory.inactive : [];
  const fielded = shape => Object.hasOwn(NATIONS, shape) && Object.hasOwn(nations, shape) && Array.isArray(nations[shape]?.[2])
    && nations[shape][2].length > 0 && !Object.hasOwn(merged, shape) && !inactive.includes(shape);
  // The names and codes the season's other nations play under.
  const codes = new Map(), names = new Map();
  for (const shape of Object.keys(nations)) {
    if (!fielded(shape) || Object.hasOwn(identities, shape)) continue;
    codes.set(NATIONS[shape][1], shape);
    names.set(foldName(NATIONS[shape][0]), shape);
  }
  for (const [shape, identity] of Object.entries(identities)) {
    const at = `identities[${shape}]`;
    if (!fielded(shape)) fail(`${at} names no nation the season fields`);
    if (!isObject(identity) || Object.keys(identity).sort().join() !== 'code,flagId,name') fail(`${at} must be { name, code, flagId }`);
    const { name, code, flagId } = identity;
    if (typeof name !== 'string' || !name.trim() || name !== name.trim()) fail(`${at} has no name`);
    if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) fail(`${at} code ${JSON.stringify(code)} must be three capitals`);
    if (typeof flagId !== 'string' || !Object.hasOwn(FLAG_CODES, flagId)) fail(`${at} flag ${JSON.stringify(flagId)} is not one the game has`);
    if (codes.has(code)) fail(`${at} code ${code} is ${codes.get(code)}'s too`);
    if (names.has(foldName(name))) fail(`${at} name ${JSON.stringify(name)} is ${names.get(foldName(name))}'s too`);
    codes.set(code, shape);
    names.set(foldName(name), shape);
  }
}

/** A set's identities, copied and frozen, so a decoded set's sport cannot change the file it came from. */
const frozenIdentities = identities => Object.freeze(Object.fromEntries(Object.entries(identities)
  .map(([shape, { name, code, flagId }]) => [shape, Object.freeze({ name, code, flagId })])));

/**
 * A basketball season's clubs: the NBA's of that season, one per section of its era's map (`map`), then from 2000/01 the
 * EuroLeague's, one per section of its own map of Europe (`euroleague`), each with its best five as `[name, 'PG' or
 * 'PG/SG', rating]`. Saved names resolve against them, so ids, codes and leagues follow the built-in clubs' rules: NBA
 * franchises ('b-' ids) in the NBA, the EuroLeague's clubs ('el-' ids) in the EuroLeague, codes distinct in each league.
 * An ABA season's clubs ('b-' ids too) play in the ABA, the league its map names.
 */
function validateBasketballClubs(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const rating = v => Number.isInteger(v) && v >= 1 && v <= 99;
  if (data.nations !== undefined || data.territory !== undefined) fail('an NBA season has clubs only');
  const map = eraMapOf(id, data.map);
  if (!map) fail(`map ${JSON.stringify(data.map)} is not a basketball map listing this season`);
  const europe = data.euroleague === undefined ? null : euroleagueMapOf(id, data.euroleague);
  if (data.euroleague !== undefined && !europe) fail(`euroleague ${JSON.stringify(data.euroleague)} is not a EuroLeague map listing this season`);
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  const nba = data.clubs.filter(club => club?.league !== EUROLEAGUE).length;
  if (nba !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${nba}`);
  const euroleague = data.clubs.length - nba;
  if (euroleague !== (europe?.clubs ?? 0)) {
    fail(europe ? `the EuroLeague's clubs must be the ${europe.clubs} of map ${europe.id}, found ${euroleague}` : 'EuroLeague clubs need their map (euroleague)');
  }
  // The NBA's franchises play in the NBA; the EuroLeague's clubs come after them. A map of another league of its day
  // (the ABA's) names its clubs' league.
  const builtInLeagues = new Set(basketball.clubs.filter(club => BASKETBALL_CLUB_ID.test(club.id)).map(club => club.league));
  const leagues = map.seasons != null && typeof map.league === 'string' && !builtInLeagues.has(map.league) ? new Set([map.league]) : builtInLeagues;
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    const inEuroleague = club.league === EUROLEAGUE;
    if (inEuroleague && i < nba) fail(`${at} is a EuroLeague club before the NBA's`);
    if (typeof club.id !== 'string' || !(inEuroleague ? EUROLEAGUE_CLUB_ID : BASKETBALL_CLUB_ID).test(club.id)) {
      fail(`${at} id ${JSON.stringify(club.id)} must look like "${inEuroleague ? 'el' : 'b'}-<name>"`);
    }
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(`${club.league}|${club.code}`)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(`${club.league}|${club.code}`);
    if (!inEuroleague && !leagues.has(club.league)) {
      fail(`${at} league ${JSON.stringify(club.league)} is not ${leagues === builtInLeagues ? 'a built-in league' : `its map's (${map.league})`}`);
    }
    if (typeof club.country !== 'string' || !Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (!rating(club.str)) fail(`${at} str must be a rating 1-99`);
    if (!Array.isArray(club.squad) || club.squad.length < BASKETBALL_POSITIONS.length) fail(`${at} squad needs at least five players`);
    const names = new Set();
    club.squad.forEach((player, j) => {
      const where = `${at} squad[${j}]`;
      if (!Array.isArray(player) || player.length !== KINDS.nba2k.size) fail(`${where} is not [name, positions, rating]`);
      const [name, positions, value] = player;
      if (!text(name) || name !== name.trim()) fail(`${where} has no name`);
      if (names.has(name)) fail(`${where} repeats ${name}`);
      names.add(name);
      // One position, or two neighbouring ones (primary first), as the built-in clubs list them.
      const [first, second, ...rest] = String(positions).split('/');
      const at1 = BASKETBALL_POSITIONS.indexOf(first), at2 = BASKETBALL_POSITIONS.indexOf(second);
      if (typeof positions !== 'string' || at1 < 0 || rest.length || (second !== undefined && (at2 < 0 || Math.abs(at1 - at2) !== 1))) {
        fail(`${where} positions ${JSON.stringify(positions)} must be one position or two neighbouring ones`);
      }
      if (!rating(value)) fail(`${where} rating must be a whole number 1-99`);
    });
  });
}

// The leagues whose estimates a FIBA season's players may carry: the EuroLeague's (a player its estimates of the season
// rate) and international basketball's (one no game rates, src/data/estimates.js).
const FIBA_ESTIMATE_LEAGUES = Object.freeze([EUROLEAGUE, 'International basketball']);
// A computed international player's id: his FIBA person id.
const FIBA_PLAYER_ID = /^fiba:\d{1,12}$/;

/**
 * A FIBA season: basketball's national teams of a season no game rated, nations only. Each nation lists its five
 * starters strongest first as the built-in national teams do (`[name, 'PG' or 'PG/SG', rating]`), a player whose rating
 * is an estimate with a fourth element saying so (`{ source: 'estimate', edition: 'Estimated', league }`, league the
 * EuroLeague's or 'International basketball', the latter with his FIBA id). The home nations play as Great Britain, as
 * in FIBA's championships; a federation of the day (the Soviet Union, Yugoslavia, Czechoslovakia) holds its republics'
 * shapes; East Germany fields a team only in its years; every other nation the season neither lists nor merges fields
 * no team (`territory.inactive`).
 */
function validateFibaSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!Array.isArray(data.clubs) || data.clubs.length) fail('a FIBA season has nations only');
  if (Object.keys(nations).length < 2) fail('a FIBA season needs at least two nations');
  const ids = new Set();
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (HOME_NATIONS.includes(key)) fail(`${at} is a home nation, which plays as Great Britain`);
    if (HISTORIC_NATIONS.includes(key) && !(data.year <= HISTORIC_THROUGH[key])) fail(`${at} has players, but ${NATIONS[key][0]} is on the map only up to ${HISTORIC_THROUGH[key]}`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, players, five]`);
    const [str, real, five] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    if (!Array.isArray(five) || five.length !== BASKETBALL_POSITIONS.length) fail(`${at} must name its five starters`);
    if (!Number.isInteger(real) || real < five.length) fail(`${at} counts ${real} players but names ${five.length}`);
    const names = new Set();
    five.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length < 3 || player.length > 4) fail(`${where} is not [name, positions, rating] or [name, positions, rating, source]`);
      const [name, positions, value, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      // One position, or two neighbouring ones (primary first), as the built-in national teams list them.
      const [first, second, ...rest] = String(positions).split('/');
      const at1 = BASKETBALL_POSITIONS.indexOf(first), at2 = BASKETBALL_POSITIONS.indexOf(second);
      if (typeof positions !== 'string' || at1 < 0 || rest.length || (second !== undefined && (at2 < 0 || Math.abs(at1 - at2) !== 1))) {
        fail(`${where} positions ${JSON.stringify(positions)} must be one position or two neighbouring ones`);
      }
      if (!Number.isInteger(value) || value < 1 || value > 99) fail(`${where} rating must be a whole number 1-99`);
      if (j && value > five[j - 1][2]) fail(`${at} must run strongest first`);
      if (player.length === 4) {
        if (!isObject(source) || source.source !== 'estimate' || source.edition !== 'Estimated' || !FIBA_ESTIMATE_LEAGUES.includes(source.league)) {
          fail(`${where} source must mark an estimate of the EuroLeague's or international basketball's`);
        }
        if (source.league !== EUROLEAGUE && !(typeof source.id === 'string' && FIBA_PLAYER_ID.test(source.id))) fail(`${where} source must name his FIBA id`);
        if (source.id !== undefined) {
          if (ids.has(source.id)) fail(`${where} repeats player ${source.id}`);
          ids.add(source.id);
        }
      }
    });
  }
  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  // The home nations play as Great Britain, as in FIBA's championships (its land inactive in a season it fields no team);
  // a federation of the day holds its members' shapes where it fields a team.
  if (HOME_NATIONS.some(home => territory.merged[home] !== '826')) fail('territory.merged must put the home nations in the United Kingdom, as Great Britain plays');
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || shape === holder || (!Object.hasOwn(nations, holder) && holder !== '826')) fail(`territory.merged ${shape} names no nation of this season as its holder`);
    if (Object.hasOwn(nations, shape)) fail(`territory.merged ${shape} fields a team of its own`);
  }
  // Every other nation on the map of its year fields no team: East Germany is on it only up to 1990.
  const onMap = key => !HISTORIC_NATIONS.includes(key) || data.year <= HISTORIC_THROUGH[key];
  const inactive = Object.keys(NATIONS).filter(key => onMap(key) && !Object.hasOwn(territory.merged, key) && !Object.hasOwn(nations, key));
  if (JSON.stringify(territory.inactive) !== JSON.stringify(inactive)) fail('territory.inactive must be every nation the season neither lists nor merges');
}

// What a nations-only season of Elo ratings holds: tennis's (two to five singles players a cup team) and Rocket League's
// (three to five, of whom three play). Each also says why the home nations play as one.
const TENNIS_SEASON = Object.freeze({ noun: 'a tennis season', least: 2, most: 5, count: 'two to five', positions: ['SGL'],
  asOne: 'as the Davis Cup does' });
const ROCKET_LEAGUE_SEASON = Object.freeze({ noun: 'a Rocket League season', least: 3, most: 5, count: 'three to five',
  positions: ['PLR'], asOne: 'as Great Britain plays as one' });
// Counter-Strike's and Valorant's: five to seven a nation, of whom five play.
const COUNTER_STRIKE_SEASON = Object.freeze({ noun: 'a Counter-Strike season', least: 5, most: 7, count: 'five to seven',
  positions: ['PLR'], asOne: 'as Great Britain plays as one' });
const VALORANT_SEASON = Object.freeze({ noun: 'a Valorant season', least: 5, most: 7, count: 'five to seven',
  positions: ['PLR'], asOne: 'as Great Britain plays as one' });
// League of Legends': five to seven a nation too, each at his role.
const LEAGUE_OF_LEGENDS_SEASON = Object.freeze({ noun: 'a League of Legends season', least: 5, most: 7, count: 'five to seven',
  positions: Object.keys(leagueOfLegends.formation), asOne: 'as Great Britain plays as one' });

/**
 * A tennis season, the men's or the women's: the nations that field a cup team (two to five rated players each, strongest first, as
 * `[name, 'SGL', rating, source]`), no clubs, and its territory: the home nations held by the United Kingdom, every
 * nation it does not list inactive. Ratings are the season's Elo on the game's scale. A Rocket League season the same
 * (`rules` ROCKET_LEAGUE_SEASON): three to five `[name, 'PLR', rating, source]` a nation; a Counter-Strike or a Valorant
 * season's five to seven (COUNTER_STRIKE_SEASON, VALORANT_SEASON), and a League of Legends season's, at their roles
 * (LEAGUE_OF_LEGENDS_SEASON).
 */
function validateTennisSeason(data, id, fail, rules = TENNIS_SEASON, { clubs = false } = {}) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const positions = rules.positions.map(position => `'${position}'`).join(' | ');
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!clubs && (!Array.isArray(data.clubs) || data.clubs.length)) fail(`${rules.noun} has nations only`);
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, players, squad]`);
    const [str, real, squad] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    if (!Array.isArray(squad) || squad.length < rules.least || squad.length > rules.most) fail(`${at} must name ${rules.count} players`);
    if (!Number.isInteger(real) || real < squad.length) fail(`${at} counts ${real} players but names ${squad.length}`);
    const names = new Set();
    squad.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== 4) fail(`${where} is not [name, ${positions}, rating, source]`);
      const [name, pos, rating, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      if (!rules.positions.includes(pos)) fail(`${where} position must be ${rules.positions.join(', ')}`);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (!isObject(source) || !text(source.id) || !text(source.source) || typeof source.rawRating !== 'number') {
        fail(`${where} source must name the player and his Elo`);
      }
    });
    if (squad.some((player, j) => j && player[3].rawRating > squad[j - 1][3].rawRating)) fail(`${at} squad must run strongest first`);
  }
  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  // The home nations play as Great Britain, as in the Davis Cup; a season of another era may also merge the shapes of a
  // federation of its day into the nation that played for it (the Soviet Union's republics into Russia's).
  if (HOME_NATIONS.some(home => territory.merged[home] !== '826')) fail(`territory.merged must put the home nations in the United Kingdom, ${rules.asOne}`);
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || shape === holder || !Object.hasOwn(nations, holder) && holder !== '826') {
      fail(`territory.merged ${shape} names no nation of this season as its holder`);
    }
    if (Object.hasOwn(nations, shape)) fail(`territory.merged ${shape} fields a team of its own`);
  }
  // East Germany (HISTORIC_NATIONS) never played the Davis Cup or the Fed Cup, nor Rocket League: no such season lists it.
  const inactive = Object.keys(NATIONS).filter(key => !HISTORIC_NATIONS.includes(key) && !Object.hasOwn(territory.merged, key) && !Object.hasOwn(nations, key));
  if (JSON.stringify(territory.inactive) !== JSON.stringify(inactive)) fail('territory.inactive must be every nation the season neither lists nor merges');
}

// An esports club's id: its sport's prefix (src/data/esportsClubMaps.js), then its org's slug (cs-natus-vincere).
const ESPORTS_CLUB_ID = { rl: /^rl-[a-z0-9-]{1,62}$/, cs: /^cs-[a-z0-9-]{1,62}$/, val: /^val-[a-z0-9-]{1,62}$/, lol: /^lol-[a-z0-9-]{1,62}$/ };
// The shapes an esports club may stand on though no nation plays there (scripts/lib/esports-homes.mjs CLUB_ONLY_SHAPES).
const CLUB_ONLY_SHAPES = new Set(['702', '344', '446']);

/**
 * An esport's season (docs/design/esports-clubs.md): its nations as validateTennisSeason has them, and, where its listing
 * names a map of its clubs (setHasClubs), those clubs, one per section of that map (src/data/esportsMaps.js), strongest
 * first, each `{ id, name, code, league, country, org, col, str, squad }` with `rules.least` to `rules.most` players
 * `[name, position, rating, source]` as a nation's; else no clubs.
 */
function validateEsportsSeason(data, id, fail, rules) {
  const hasClubs = setHasClubs(id);
  validateTennisSeason(data, id, fail, rules, { clubs: hasClubs });
  if (!hasClubs) {
    if (data.map != null) fail(`${rules.noun} with nations only names no map`);
    return;
  }
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const map = eraMapOf(id, data.map);
  if (!map || data.map !== seasonMapOf(id)) fail(`map ${JSON.stringify(data.map)} is not the map its listing names for this season`);
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (data.clubs.length !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${data.clubs.length}`);
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !ESPORTS_CLUB_ID[setKindOf(id)].test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must be the sport's prefix and its org`);
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(club.code)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(club.code);
    if (!text(club.league)) fail(`${at} names no league`);
    if (typeof club.country !== 'string' || !(Object.hasOwn(NATIONS, club.country) || CLUB_ONLY_SHAPES.has(club.country))) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (typeof club.org !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(club.org)) fail(`${at} names no org`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (typeof club.str !== 'number' || !(club.str >= 1 && club.str <= 99)) fail(`${at} str must be a rating 1-99`);
    if (i && club.str > data.clubs[i - 1].str) fail(`${at} clubs must run strongest first`);
    if (!Array.isArray(club.squad) || club.squad.length < rules.least || club.squad.length > rules.most) fail(`${at} must name ${rules.count} players`);
    const names = new Set();
    club.squad.forEach((player, j) => {
      const where = `${at} squad[${j}]`;
      if (!Array.isArray(player) || player.length !== 4) fail(`${where} is not [name, position, rating, source]`);
      const [name, pos, rating, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      if (!rules.positions.includes(pos)) fail(`${where} position must be ${rules.positions.join(', ')}`);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (!isObject(source) || !text(source.id) || !text(source.source) || typeof source.rawRating !== 'number') fail(`${where} source must name the player and his Elo`);
    });
  });
}

/**
 * A rugby union season before the built-in one: its nations (`nations`, those that field a side; every other nation's
 * land stays neutral, as in the built-in season), each `[strength, players, squad]` with its squad's players
 * `[name, positions, rating]` or `[name, positions, rating, goals]` (positions the sport's, 'PR' or 'PR/HK'; goals the
 * conversions and penalty goals he kicked in the Tests of the season and the two before, which pick the goal-kicker).
 * Northern Ireland plays in Ireland, as the built-in season merges it, and a federation of the day's members in its
 * holder (the Soviet Union's, Czechoslovakia's), which fields a team. From 2021/22 its European clubs too (`clubs`, as
 * many as its map of Europe holds, `{ id, name, code, league, country, col, str, squad }` with players as the nations'
 * and at least a matchday's fifteen, the built-in leagues'), rated from RugbyPass's sheets (`clubSource`); before, none.
 */
// A rugby union season's nation needs a starting fifteen of its own players; the game generates the rest of its 23.
const UNION_LEAST_PLAYERS = 15;
function validateUnionSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const positions = new Set(Object.keys(rugbyUnion.formation));
  const nations = data.nations;
  if (!isObject(nations) || !Object.keys(nations).length) fail('nations is missing');
  const players = (at, squad) => {
    const names = new Set();
    squad.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || (player.length !== 3 && player.length !== 4)) fail(`${where} is not [name, positions, rating] or [name, positions, rating, goals]`);
      const [name, listed, rating, goals] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      const roles = String(listed).split('/');
      if (!roles.every(role => positions.has(role)) || new Set(roles).size !== roles.length) fail(`${where} positions ${JSON.stringify(listed)} are not the sport's`);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (player.length === 4 && (!Number.isInteger(goals) || goals < 1)) fail(`${where} goals must be a whole number from 1`);
    });
  };
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, players, squad]`);
    const [str, real, squad] = entry;
    if (!Number.isInteger(str) || str < 1 || str > 99) fail(`${at} strength must be a whole number 1-99`);
    if (!Array.isArray(squad) || squad.length < UNION_LEAST_PLAYERS) fail(`${at} needs at least ${UNION_LEAST_PLAYERS} players, a starting fifteen`);
    if (real !== squad.length) fail(`${at} counts ${real} players but names ${squad.length}`);
    players(at, squad);
  }
  validateUnionClubs(data, id, fail, players);
  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  if (territory.merged.NIR !== '372') fail('territory.merged must put Northern Ireland in Ireland, as rugby union plays it');
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || !Object.hasOwn(NATIONS, holder) || holder === shape) fail(`territory.merged ${shape} names no other nation as its holder`);
    if (Object.hasOwn(nations, shape)) fail(`territory.merged ${shape} fields a team of its own`);
    if (!Object.hasOwn(nations, holder)) fail(`territory.merged ${shape}'s holder ${holder} fields no team`);
  }
  if (!territory.inactive.every(shape => Object.hasOwn(NATIONS, shape) && !Object.hasOwn(nations, shape))) fail('territory.inactive lists a shape that is not a nation, or one that fields a team');
}

/** A rugby union season's clubs (validateUnionSeason): none before 2021/22, from then its map's, with their source. */
function validateUnionClubs(data, id, fail, players) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (!setHasClubs(id)) {
    if (data.clubs.length || data.clubSource !== undefined) fail('a rugby union season before 2021/22 has nations only');
    return;
  }
  const src = data.clubSource;
  if (!isObject(src) || !['provider', 'edition', 'compiler', 'retrieved', 'conversion', 'metric'].every(key => text(src[key]))
    || src.method !== 'computed' || src.computed !== true || typeof src.url !== 'string' || !/^https?:\/\/\S+$/i.test(src.url)) {
    fail('clubSource must name the provider, the edition, who compiled it, when it was read, the measure ranked, how the ratings were derived and a link, the ratings computed');
  }
  const map = unionMapOf(id);
  if (!map) fail('no map of Europe lists this season\'s clubs');
  if (data.clubs.length !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${data.clubs.length}`);
  const leagues = new Set(rugbyUnion.clubs.map(club => club.league));
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !UNION_CLUB_ID.test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like the built-in clubs'`);
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(club.code)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(club.code);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not a built-in league`);
    if (typeof club.country !== 'string' || !Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (typeof club.str !== 'number' || !(club.str >= 1 && club.str <= 99)) fail(`${at} str must be a rating 1-99`);
    if (!Array.isArray(club.squad) || club.squad.length < UNION_LEAST_PLAYERS) fail(`${at} squad needs at least ${UNION_LEAST_PLAYERS} players, a starting fifteen`);
    players(`${at} squad`, club.squad);
  });
}

const WORLD_CUP_POSITIONS = new Set(['GK', 'DF', 'MF', 'FW']);
// A computed player's id: the Fjelstul World Cup Database's player id.
const WORLD_CUP_PLAYER_ID = /^wc:P-\d{5}$/;

/**
 * A computed World Cup season: the finalists, each with the eleven of its World Cup squad strongest first, as `[name,
 * 'GK' | 'DF' | 'MF' | 'FW', rating, source]`, `source` naming the player (`wc:<database id>`), the team's Elo, his
 * place in the XI and his record; the other nations of the day whose Wikidata records field a team, each with the
 * players a computed national-team season would name for it (validateNationalTeamPlayer), one to eleven of them; no
 * clubs; and its territory, whose holders field teams. Every nation it does not list fields no team.
 */
function validateWorldCupSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const count = v => Number.isInteger(v) && v >= 0;
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!Array.isArray(data.clubs) || data.clubs.length) fail('a World Cup season has nations only');
  if (Object.keys(nations).length < 2) fail('a World Cup season needs at least two nations');
  const ids = new Set();
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, squad size, eleven]`);
    const [str, size, eleven] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    // A finalist names its World Cup eleven; another nation the players Wikidata names for it, as its first one shows.
    const other = Array.isArray(eleven) && Array.isArray(eleven[0]) && eleven[0][3]?.source === 'wikidata';
    if (!Array.isArray(eleven) || (other ? eleven.length < 1 || eleven.length > 11 : eleven.length !== 11)) {
      fail(other ? `${at} must name one to eleven players` : `${at} must name its eleven`);
    }
    if (!Number.isInteger(size) || size < eleven.length) fail(`${at} squad of ${size} cannot hold its ${eleven.length}`);
    if (HISTORIC_NATIONS.includes(key) && !(data.year <= HISTORIC_THROUGH[key])) fail(`${at} has players, but ${NATIONS[key][0]} is on the map only up to ${HISTORIC_THROUGH[key]}`);
    const names = new Set();
    eleven.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== KINDS.wc.size) fail(`${where} is not [name, position, rating, source]`);
      const [name, position, rating, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      if (other) validateNationalTeamPosition(position, where, fail);
      else if (!WORLD_CUP_POSITIONS.has(position)) fail(`${where} position ${JSON.stringify(position)} must be GK, DF, MF or FW`);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (j && rating > eleven[j - 1][2]) fail(`${at} must run strongest first`);
      if (other) validateNationalTeamSource(source, j, where, data, fail);
      else {
        if (!isObject(source) || source.source !== 'world-cup' || typeof source.id !== 'string' || !WORLD_CUP_PLAYER_ID.test(source.id)
          || !text(source.edition) || source.snapshotDate !== data.source.snapshotDate || typeof source.teamElo !== 'number'
          || source.xiRank !== j + 1 || ![source.shirt, source.minutes, source.starts, source.goals].every(count)) {
          fail(`${where} source must name the player, his team's Elo, his place in the XI and his record`);
        }
        if (source.url !== undefined && !/^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/.test(source.url)) fail(`${where} source url must be his Wikipedia article`);
        if (source.dateOfBirth !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(source.dateOfBirth)) fail(`${where} date of birth ${JSON.stringify(source.dateOfBirth)} is not YYYY-MM-DD`);
      }
      if (ids.has(source.id)) fail(`${where} repeats player ${source.id}`);
      ids.add(source.id);
    });
  }
  validateFieldedTerritory(data, nations, fail);
}

// A computed women's player's id: the Fjelstul World Cup Database's player id at a World Cup; at an Olympic tournament,
// the tournament's year, her team's FIFA code and her shirt number (the squad lists no other id).
const WOMENS_PLAYER_IDS = { wwc: { source: 'world-cup', id: WORLD_CUP_PLAYER_ID }, wol: { source: 'olympics', id: /^ol:\d{4}-[A-Z]{3}-\d{1,2}$/ } };

/**
 * A computed women's World Cup or Olympic season: as a computed World Cup season (validateWorldCupSeason), the finalists
 * that field a team, each with the eleven of its squad strongest first, `source` naming the player, her team's Elo, her
 * place in the XI and her record: minutes where the line-ups give them, else her appearances (`apps`); no Ballon d'Or,
 * no clubs, and no names of the day of its own (src/data/namesOfTheDay.js gives women's football's).
 */
function validateWomensTournamentSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const count = v => Number.isInteger(v) && v >= 0;
  const ids = WOMENS_PLAYER_IDS[setKindOf(id)];
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!Array.isArray(data.clubs) || data.clubs.length) fail('a women\'s tournament season has nations only');
  // Its only identity: Great Britain at an Olympic tournament, on the United Kingdom's shape, holding the home nations' land.
  if (data.identities !== undefined && (setKindOf(id) !== 'wol' || JSON.stringify(data.identities) !== JSON.stringify({ 826: GREAT_BRITAIN })
    || HOME_NATIONS.some(home => data.territory?.merged?.[home] !== '826'))) {
    fail('a women\'s tournament season plays no identity but Great Britain\'s at an Olympic tournament, holding the home nations');
  }
  if (Object.keys(nations).length < 2) fail('a women\'s tournament season needs at least two nations');
  const seen = new Set();
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (HISTORIC_NATIONS.includes(key)) fail(`${at} is a nation of the map's earlier years only`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, squad size, eleven]`);
    const [str, size, eleven] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    if (!Array.isArray(eleven) || eleven.length !== 11) fail(`${at} must name its eleven`);
    if (!Number.isInteger(size) || size < eleven.length) fail(`${at} squad of ${size} cannot hold its ${eleven.length}`);
    const names = new Set();
    eleven.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== KINDS.wc.size) fail(`${where} is not [name, position, rating, source]`);
      const [name, position, rating, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      if (!WORLD_CUP_POSITIONS.has(position)) fail(`${where} position ${JSON.stringify(position)} must be GK, DF, MF or FW`);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (j && rating > eleven[j - 1][2]) fail(`${at} must run strongest first`);
      if (!isObject(source) || source.source !== ids.source || typeof source.id !== 'string' || !ids.id.test(source.id)
        || !text(source.edition) || source.snapshotDate !== data.source.snapshotDate || !text(source.team) || typeof source.teamElo !== 'number'
        || source.xiRank !== j + 1 || ![source.shirt, source.starts, source.goals].every(count)
        || !(source.minutes === undefined ? count(source.apps) : count(source.minutes) && source.apps === undefined)) {
        fail(`${where} source must name the player, her team, its Elo, her place in the XI and her record`);
      }
      if (source.ballonDor !== undefined) fail(`${where} has Ballon d'Or points, which no women's season has`);
      if (source.awards !== undefined && !(Array.isArray(source.awards) && source.awards.length && source.awards.every(text))) fail(`${where} awards must name them`);
      if (source.url !== undefined && !/^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/.test(source.url)) fail(`${where} source url must be her Wikipedia article`);
      if (source.dateOfBirth !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(source.dateOfBirth)) fail(`${where} date of birth ${JSON.stringify(source.dateOfBirth)} is not YYYY-MM-DD`);
      if (seen.has(source.id)) fail(`${where} repeats player ${source.id}`);
      seen.add(source.id);
    });
  }
  validateFieldedTerritory(data, nations, fail);
}

// A squad season's player id: her English Wikipedia article, else her team and her name as the squads give them.
const SQUAD_PLAYER_ID = /^(?:wp:\S.*|sq:[^|]+\|.+)$/;

/**
 * A women's squad season (scripts/lib/womens-squad-seasons.mjs): the nations that field a team, each with its XI
 * strongest first, and from 2010/11 the clubs that field eleven internationals, each with its eleven. `source` names the
 * player (her article, else her team and name), her team, its Elo, her figure (the minutes of her squads around the
 * season), how many squads named her, and her place in her nation's XI or after it; a club's players name the club. No
 * identities of its own: women's football's names of the day are src/data/namesOfTheDay.js's.
 */
function validateWomensSquadSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const count = v => Number.isInteger(v) && v >= 0;
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (data.identities !== undefined) fail('a squad season plays no identity of its own: women\'s football\'s names of the day are namesOfTheDay.js\'s');
  if (Object.keys(nations).length < 2) fail('a squad season needs at least two nations');
  const player = (where, tuple, { xiRank = null, club = null } = {}) => {
    if (!Array.isArray(tuple) || tuple.length !== KINDS.wsq.size) fail(`${where} is not [name, position, rating, source]`);
    const [name, position, rating, source] = tuple;
    if (!text(name) || name !== name.trim()) fail(`${where} has no name`);
    if (!WORLD_CUP_POSITIONS.has(position)) fail(`${where} position ${JSON.stringify(position)} must be GK, DF, MF or FW`);
    if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
    const rank = source?.xiRank !== undefined ? source.xiRank : source?.benchRank;
    if (!isObject(source) || source.source !== 'squads' || typeof source.id !== 'string' || !SQUAD_PLAYER_ID.test(source.id)
      || source.edition !== data.source.edition || source.snapshotDate !== data.source.snapshotDate || !text(source.team)
      || typeof source.teamElo !== 'number' || typeof source.figure !== 'number' || !(source.figure >= 0)
      || !(Number.isInteger(source.squads) && source.squads >= 1) || (source.xiRank !== undefined) === (source.benchRank !== undefined)
      || !(Number.isInteger(rank) && rank >= 1) || (source.xiRank !== undefined && source.xiRank > 11)
      || (xiRank != null && source.xiRank !== xiRank)) {
      fail(`${where} source must name the player, her team, its Elo, her figure, her squads and her place in its XI or after it`);
    }
    if (club != null ? source.club !== club : source.club !== undefined) fail(`${where} source club must be ${club == null ? 'absent from a nation\'s player' : JSON.stringify(club)}`);
    if (source.caps !== undefined && !count(source.caps)) fail(`${where} caps must be a count`);
    if (source.awardPoints !== undefined && !(typeof source.awardPoints === 'number' && source.awardPoints > 0)) fail(`${where} awardPoints must be positive`);
    if (source.url !== undefined && !/^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/.test(source.url)) fail(`${where} source url must be her Wikipedia article`);
    if (source.dateOfBirth !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(source.dateOfBirth)) fail(`${where} date of birth ${JSON.stringify(source.dateOfBirth)} is not YYYY-MM-DD`);
    return { name, id: source.id };
  };
  const eleven = (at, list, options = () => ({})) => {
    if (!Array.isArray(list) || list.length !== 11) fail(`${at} must name its eleven`);
    const names = new Set(), ids = new Set();
    list.forEach((tuple, j) => {
      const { name, id: playerId } = player(`${at}[${j}]`, tuple, options(j));
      if (names.has(name)) fail(`${at}[${j}] repeats the name ${name}`);
      if (ids.has(playerId)) fail(`${at}[${j}] repeats player ${playerId}`);
      names.add(name);
      ids.add(playerId);
    });
  };
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (HISTORIC_NATIONS.includes(key)) fail(`${at} is a nation of the map's earlier years only`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, pool size, eleven]`);
    const [str, size, list] = entry;
    if (!Number.isInteger(str) || str < 1 || str > 99) fail(`${at} strength must be a rating 1-99`);
    eleven(at, list, j => ({ xiRank: j + 1 }));
    if (!Number.isInteger(size) || size < list.length) fail(`${at} pool of ${size} cannot hold its ${list.length}`);
    list.forEach((tuple, j) => { if (j && tuple[2] > list[j - 1][2]) fail(`${at} must run strongest first`); });
  }
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (!setHasClubs(id) && data.clubs.length) fail('this season has nations only');
  if (setHasClubs(id) && !data.clubs.length) fail('this season has clubs, and lists none');
  const leagues = new Set(womensFootball.clubs.map(club => club.league));
  const clubIds = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !WOMENS_CLUB_ID.test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like "w-<name>"`);
    if (clubIds.has(club.id)) fail(`${at} id is duplicated`);
    clubIds.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not a built-in league`);
    if (!Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (!Number.isInteger(club.str) || club.str < 1 || club.str > 99) fail(`${at} str must be a rating 1-99`);
    eleven(`${at} squad`, club.squad, () => ({ club: club.name }));
  });
  validateFieldedTerritory(data, nations, fail);
  // A nation fields a team exactly when it is listed: the others' land stays neutral.
  const { merged, inactive } = data.territory;
  const unlisted = Object.keys(NATIONS).filter(key => !Object.hasOwn(nations, key) && !inactive.includes(key) && !Object.hasOwn(merged, key)
    && !HISTORIC_NATIONS.includes(key));
  if (unlisted.length) fail(`territory leaves ${unlisted.slice(0, 5).join(', ')} active with no players`);
}

/**
 * The territory of a season that lists only the nations fielding a team (a computed World Cup or national-team
 * season): every shape it neither lists nor merges is inactive, and a federation of the day holds its members' shapes
 * only where it fields a team (the Soviet Union in 1969/70).
 */
function validateFieldedTerritory(data, nations, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  const inactive = new Set();
  for (const shape of territory.inactive) {
    if (!Object.hasOwn(NATIONS, shape)) fail(`territory.inactive ${JSON.stringify(shape)} is not a nation id`);
    if (inactive.has(shape)) fail(`territory.inactive repeats ${shape}`);
    if (Object.hasOwn(nations, shape)) fail(`territory.inactive ${shape} fields a team of its own`);
    inactive.add(shape);
  }
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || shape === holder || !Object.hasOwn(nations, holder)) fail(`territory.merged ${shape} names no nation of this season as its holder`);
    if (Object.hasOwn(nations, shape)) fail(`territory.merged ${shape} fields a team of its own`);
    if (inactive.has(shape)) fail(`territory ${shape} is both merged and inactive`);
  }
}

// A computed national-team player's id: his Wikidata item.
const WIKIDATA_PLAYER_ID = /^wd:Q[1-9]\d*$/;
// His listed position: the role he fills, then his other positions, each once ('MF/FW').
const NATIONAL_TEAM_POSITION = /^(GK|DF|MF|FW)(?:\/(GK|DF|MF|FW))*$/;
// His link: his English Wikipedia article, else his Wikidata item.
const NATIONAL_TEAM_URL = /^https:\/\/(?:en\.wikipedia\.org\/wiki\/\S+|www\.wikidata\.org\/wiki\/Q[1-9]\d*)$/;

/** A computed national-team player's listed position: 'GK', 'DF', 'MF' or 'FW', then any other positions of his ('MF/FW'). */
function validateNationalTeamPosition(position, where, fail) {
  const roles = typeof position === 'string' && NATIONAL_TEAM_POSITION.test(position) ? position.split('/') : [];
  if (!roles.length || new Set(roles).size !== roles.length) fail(`${where} position ${JSON.stringify(position)} must be GK, DF, MF or FW, then any others once`);
}

/**
 * A computed national-team player's `source` (`j` his place in the side), in a national-team season or among a World Cup
 * season's other nations: naming the player (`wd:<Wikidata item>`), his team, its Elo, his place in the side and the
 * stint that covers the season (from, to, and his caps and goals where Wikidata gives them), his link, and his Ballon
 * d'Or points of the season's two years.
 */
function validateNationalTeamSource(source, j, where, data, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const count = v => Number.isInteger(v) && v >= 0;
  if (!isObject(source) || source.source !== 'wikidata' || typeof source.id !== 'string' || !WIKIDATA_PLAYER_ID.test(source.id)
    || !text(source.edition) || source.snapshotDate !== data.source.snapshotDate || !text(source.team) || typeof source.teamElo !== 'number'
    || source.xiRank !== j + 1 || !Number.isInteger(source.from) || !Number.isInteger(source.to) || source.from > source.to
    || source.from > data.year || source.to < data.year - 1) {
    fail(`${where} source must name the player, his team, its Elo, his place in the XI and a stint covering the season`);
  }
  if ([source.caps, source.goals].some(value => value !== undefined && !count(value))) fail(`${where} caps and goals must be counts`);
  if (source.toEstimated !== undefined && source.toEstimated !== true) fail(`${where} toEstimated must be true or absent`);
  if (typeof source.url !== 'string' || !NATIONAL_TEAM_URL.test(source.url)) fail(`${where} source url must be his Wikipedia article or Wikidata item`);
  if (source.ballonDor !== undefined && (!isObject(source.ballonDor) || !Object.entries(source.ballonDor)
    .every(([year, points]) => [data.year - 1, data.year].includes(Number(year)) && typeof points === 'number' && points > 0))) {
    fail(`${where} Ballon d'Or points must be the season's two years'`);
  }
  if (source.dateOfBirth !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(source.dateOfBirth)) fail(`${where} date of birth ${JSON.stringify(source.dateOfBirth)} is not YYYY-MM-DD`);
}

/**
 * A computed national-team season: the nations whose Wikidata records field a team, each with its eleven strongest
 * first, or the one to ten players Wikidata names for it, or an eleven's outfield where it names no keeper (generated
 * players take the other places, src/engine/footballNorms.js), as `[name, position, rating, source]`, each player's
 * position and record as validateNationalTeamPosition and validateNationalTeamSource hold them; no clubs; and its
 * territory, whose holders field teams. Every nation it does not list fields no team.
 */
function validateNationalTeamSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!Array.isArray(data.clubs) || data.clubs.length) fail('a national-team season has nations only');
  if (Object.keys(nations).length < 2) fail('a national-team season needs at least two nations');
  const ids = new Set();
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, squad size, eleven]`);
    const [str, size, eleven] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    if (!Array.isArray(eleven) || eleven.length < 1 || eleven.length > 11) fail(`${at} must name one to eleven players`);
    if (!Number.isInteger(size) || size < eleven.length) fail(`${at} squad of ${size} cannot hold its ${eleven.length}`);
    // A nation the map has only in earlier years (East Germany) plays only in a season of its years.
    if (HISTORIC_NATIONS.includes(key) && !(data.year <= HISTORIC_THROUGH[key])) fail(`${at} has players, but ${NATIONS[key][0]} is on the map only up to ${HISTORIC_THROUGH[key]}`);
    const names = new Set();
    eleven.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== KINDS.nt.size) fail(`${where} is not [name, position, rating, source]`);
      const [name, position, rating, source] = player;
      if (!text(name) || name !== name.trim() || names.has(name)) fail(`${where} has no name, or repeats one`);
      names.add(name);
      validateNationalTeamPosition(position, where, fail);
      if (!Number.isInteger(rating) || rating < 1 || rating > 99) fail(`${where} rating must be a whole number 1-99`);
      if (j && rating > eleven[j - 1][2]) fail(`${at} must run strongest first`);
      validateNationalTeamSource(source, j, where, data, fail);
      if (ids.has(source.id)) fail(`${where} repeats player ${source.id}`);
      ids.add(source.id);
    });
  }
  validateFieldedTerritory(data, nations, fail);
}

// The built-in NHL clubs' `nhl-<slug>` ids, with the same guard against Object.prototype names.
const NHL_CLUB_ID = /^nhl-[a-z0-9-]{1,62}$/;

/**
 * A season of nations and clubs, its clubs on its era's map (`map`), each player `[name, position, rating]`: an NHL
 * season. Its nations are those with players (a nation it does not list fields its generated minnows, as the built-in
 * season's would); its clubs one per section of the map, at least `clubLeast` players each (a place a club cannot fill
 * is the sport's baseline, as in the built-in season). Ids, codes and leagues follow the built-in clubs' rules. A season
 * its id makes clubs only (`setHasNations`: the NHL's before 1946/47 and the WHA's, `clubsOnlyNoun`) lists no nation, as a clubs-only
 * kind's file has none (validateClubsOnMap).
 */
function validateNationsAndClubsOnMap(data, id, fail, { sport, clubId, positions, clubLeast, noun, clubsOnlyNoun = noun, leagues: dayLeagues = [] }) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const squad = (at, list, least) => {
    if (!Array.isArray(list) || list.length < least) fail(`${at} needs at least ${least} players`);
    const names = new Set();
    list.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== 3) fail(`${where} is not [name, position, rating]`);
      const [name, position, value] = player;
      if (!text(name) || name !== name.trim()) fail(`${where} has no name`);
      if (names.has(name)) fail(`${where} repeats ${name}`);
      names.add(name);
      if (!positions.has(position)) fail(`${where} position ${JSON.stringify(position)} is not one of the sport's`);
      if (!Number.isInteger(value) || value < 1 || value > 99) fail(`${where} rating must be a whole number 1-99`);
    });
  };
  const map = eraMapOf(id, data.map);
  if (!map) fail(`map ${JSON.stringify(data.map)} is not one of ${sport.name}'s maps listing this season`);
  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  if (!setHasNations(id) && Object.keys(nations).length) fail(`${clubsOnlyNoun} has clubs only`);
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, players, squad]`);
    const [str, real, list] = entry;
    if (typeof str !== 'number' || !(str >= 1 && str <= 99)) fail(`${at} strength must be a rating 1-99`);
    squad(`${at} squad`, list, 1);
    if (!Number.isInteger(real) || real < list.length) fail(`${at} counts ${real} players but lists ${list.length}`);
  }
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (data.clubs.length !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${data.clubs.length}`);
  // A league of its day besides the built-in clubs' (the WHA's, on its own map) names its clubs' league.
  const leagues = new Set(dayLeagues.length ? dayLeagues : sport.clubs.map(club => club.league));
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !clubId.test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like the built-in clubs'`);
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(club.code)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(club.code);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not a built-in league`);
    if (typeof club.country !== 'string' || !Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (typeof club.str !== 'number' || !(club.str >= 1 && club.str <= 99)) fail(`${at} str must be a rating 1-99`);
    squad(`${at} squad`, club.squad, clubLeast);
  });
  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || !Object.hasOwn(NATIONS, holder) || holder === shape) fail(`territory.merged ${shape} names no other nation as its holder`);
  }
  if (!territory.inactive.every(shape => Object.hasOwn(NATIONS, shape))) fail('territory.inactive lists a shape that is not a nation');
}

// The built-in NFL clubs' `nfl-<slug>` ids, with the same guard against Object.prototype names.
const NFL_CLUB_ID = /^nfl-[a-z0-9-]{1,62}$/;
// The built-in rugby league clubs' `nrl-<slug>` ids, likewise.
const NRL_CLUB_ID = /^nrl-[a-z0-9-]{1,62}$/;
// The built-in college football schools' `cfb-<slug>` ids, likewise.
const CFB_CLUB_ID = /^cfb-[a-z0-9-]{1,62}$/;
// The FBS's conferences of the seasons from 2009, today's and those since gone: the Pac-10 (to 2010), the Big East (to
// 2012) and the WAC (to 2012). A school's league is its conference of its season. They are listed here because college
// football's built-in schools, whose leagues name today's, load only when the sport is played.
const FBS_CONFERENCES = Object.freeze(['ACC', 'Big 12', 'Big Ten', 'Conference USA', 'Independent', 'MAC', 'Mountain West', 'Pac-12', 'SEC',
  'Sun Belt', 'The American', 'Pac-10', 'Big East', 'WAC',
  // The major conferences of the seasons before 2004 (scripts/sync-cfb-early.mjs, Howell's names as the game shows them).
  'AAWU', 'Pac-8', 'Southwest', 'Big Eight', 'Southern', 'Missouri Valley', 'Skyline', 'Border', 'PCAA', 'Big West', 'Southland']);

/**
 * A season of clubs only on its era's map (`map`), each player `[name, position, rating]` as the sport's built-in clubs
 * hold them: an NFL season. One club per section of the map; ids, codes and leagues follow the built-in clubs' rules,
 * so saved names resolve against them, except that a map of another league of its day (the AFL's, before the 1970
 * merger; rugby league's premierships before the NRL, the NSWRFL's …) names its clubs' league. `least` is the lineup a
 * club must be able to name.
 */
function validateClubsOnMap(data, id, fail, { sport, clubId, positions, least, noun, leagues: dayLeagues = [] }) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const rating = v => Number.isInteger(v) && v >= 1 && v <= 99;
  if (data.nations !== undefined || data.territory !== undefined) fail(`${noun} has clubs only`);
  const map = eraMapOf(id, data.map);
  if (!map) fail(`map ${JSON.stringify(data.map)} is not one of ${sport.name}'s maps listing this season`);
  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (data.clubs.length !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${data.clubs.length}`);
  // An era's map of another league of its day names that league. A sport whose clubs' leagues are not its maps' (college
  // football's schools play in conferences, its maps are the FBS's) lists every league its seasons may name
  // (`dayLeagues`: the FBS's conferences, today's and those since gone).
  const builtInLeagues = dayLeagues.length ? null : new Set(sport.clubs.map(club => club.league));
  const leagues = dayLeagues.length ? new Set(dayLeagues)
    : map.seasons != null && typeof map.league === 'string' && !builtInLeagues.has(map.league) ? new Set([map.league]) : builtInLeagues;
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !clubId.test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like the built-in clubs'`);
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(club.code)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(club.code);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not a built-in league`);
    if (typeof club.country !== 'string' || !Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (typeof club.str !== 'number' || !(club.str >= 1 && club.str <= 99)) fail(`${at} str must be a rating 1-99`);
    if (!Array.isArray(club.squad) || club.squad.length < least) fail(`${at} squad needs at least ${least} players`);
    club.squad.forEach((player, j) => {
      const where = `${at} squad[${j}]`;
      if (!Array.isArray(player) || player.length !== 3) fail(`${where} is not [name, position, rating]`);
      const [name, position, value] = player;
      if (!text(name) || name !== name.trim()) fail(`${where} has no name`);
      if (!positions.has(position)) fail(`${where} position ${JSON.stringify(position)} is not one of the sport's`);
      if (!rating(value)) fail(`${where} rating must be a whole number 1-99`);
    });
  });
}

const BASEBALL_POSITIONS = new Set(['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH', 'SP', 'RP']);
// The built-in baseball clubs' `mlb-<slug>` ids, with the same guard against Object.prototype names.
const BASEBALL_CLUB_ID = /^mlb-[a-z0-9-]{1,62}$/;

/**
 * A baseball season: its nations (only those with players; the rest are the sport's minnows) and the MLB's clubs of
 * that season, one per section of its era's map (`map`), each player `[name, 'SS/2B', rating]`, and the home nations
 * merged into the United Kingdom. Saved names resolve against them, so ids, codes and leagues follow the built-in
 * clubs' rules.
 */
function validateBaseballSeason(data, id, fail) {
  const isObject = v => v != null && typeof v === 'object' && !Array.isArray(v);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const rating = v => Number.isInteger(v) && v >= 1 && v <= 99;
  const squad = (at, list, least) => {
    if (!Array.isArray(list) || list.length < least) fail(`${at} needs at least ${least} players`);
    const names = new Set();
    list.forEach((player, j) => {
      const where = `${at}[${j}]`;
      if (!Array.isArray(player) || player.length !== KINDS.show.size) fail(`${where} is not [name, positions, rating]`);
      const [name, positions, value] = player;
      if (!text(name) || name !== name.trim()) fail(`${where} has no name`);
      if (names.has(name)) fail(`${where} repeats ${name}`);
      names.add(name);
      const listed = typeof positions === 'string' ? positions.split('/') : [];
      if (!listed.length || !listed.every(pos => BASEBALL_POSITIONS.has(pos)) || new Set(listed).size !== listed.length) {
        fail(`${where} positions ${JSON.stringify(positions)} must be baseball positions, primary first`);
      }
      if (!rating(value)) fail(`${where} rating must be a whole number 1-99`);
    });
  };
  const map = eraMapOf(id, data.map);
  if (!map) fail(`map ${JSON.stringify(data.map)} is not a baseball map listing this season`);

  const nations = data.nations;
  if (!isObject(nations)) fail('nations is missing');
  for (const [key, entry] of Object.entries(nations)) {
    const at = `nations[${key}]`;
    if (!Object.hasOwn(NATIONS, key)) fail(`${at} is not a nation id`);
    if (!Array.isArray(entry) || entry.length !== 3) fail(`${at} must be [strength, players, squad]`);
    const [str, real, list] = entry;
    if (!rating(str)) fail(`${at} strength must be a whole number 1-99`);
    squad(`${at} squad`, list, 1);
    if (real !== list.length) fail(`${at} counts ${real} players but lists ${list.length}`);
  }

  if (!Array.isArray(data.clubs)) fail('clubs must be a list');
  if (data.clubs.length !== map.clubs) fail(`clubs must be the ${map.clubs} of map ${map.id}, found ${data.clubs.length}`);
  const leagues = new Set(baseball.clubs.map(club => club.league));
  const ids = new Set(), codes = new Set();
  data.clubs.forEach((club, i) => {
    const at = `clubs[${i}] (${JSON.stringify(club?.name ?? club?.id)})`;
    if (!isObject(club)) fail(`${at} is not an object`);
    if (typeof club.id !== 'string' || !BASEBALL_CLUB_ID.test(club.id)) fail(`${at} id ${JSON.stringify(club.id)} must look like "mlb-<name>"`);
    if (ids.has(club.id)) fail(`${at} id is duplicated`);
    ids.add(club.id);
    if (!text(club.name)) fail(`${at} has no name`);
    if (typeof club.code !== 'string' || !/^[A-Z0-9]{3}$/.test(club.code)) fail(`${at} code ${JSON.stringify(club.code)} must be three capitals`);
    if (codes.has(club.code)) fail(`${at} code ${club.code} is duplicated`);
    codes.add(club.code);
    if (!leagues.has(club.league)) fail(`${at} league ${JSON.stringify(club.league)} is not a built-in league`);
    if (typeof club.country !== 'string' || !Object.hasOwn(NATIONS, club.country)) fail(`${at} country ${JSON.stringify(club.country)} is not a nation id`);
    if (!text(club.col)) fail(`${at} has no colour`);
    if (typeof club.str !== 'number' || !(club.str >= 1 && club.str <= 99)) fail(`${at} str must be a rating 1-99`);
    squad(`${at} squad`, club.squad, 13);
  });

  const territory = data.territory;
  if (!isObject(territory) || !isObject(territory.merged) || !Array.isArray(territory.inactive)) {
    fail('territory must be { merged: { shape: holder }, inactive: [shape] }');
  }
  for (const [shape, holder] of Object.entries(territory.merged)) {
    if (!Object.hasOwn(NATIONS, shape) || !Object.hasOwn(NATIONS, holder) || holder === shape) fail(`territory.merged ${shape} names no other nation as its holder`);
  }
  if (!territory.inactive.every(shape => Object.hasOwn(NATIONS, shape))) fail('territory.inactive lists a shape that is not a nation');
}

// ---------- the season-bound sport ----------

const sports = new WeakMap();

/** An esport's season's clubs and their map, where it has them; a season without them is nations only, whatever its rulebook. */
const esportsClubs = (clubs, meta) => (clubs.length ? { clubs, clubMap: meta.map, nationsOnly: false } : { clubs: [], nationsOnly: true });

/**
 * The sport bound to a decoded data set, plus the set's identity for setup caches and settings. A football set's
 * nations, clubs and territory replace the built-in ones; a basketball season's clubs replace the built-in clubs and
 * play on its era's map (`clubMap`), its national teams never playing with it; a baseball season's nations and clubs
 * replace the built-in ones, its clubs on its era's map, and a nation it does not list is the sport's minnow. Memoised per decoded set, so a version
 * keeps one sport while it stays loaded.
 */
export function seasonSport(set) {
  let sport = sports.get(set);
  if (!sport) {
    const { meta, rosters, clubs, territory } = set;
    const identity = { dataSet: meta.id, dataVersion: meta.version, dataYear: meta.year, dataSeason: meta.season, dataLabel: meta.label };
    sport = setKindOf(meta.id) === 'nba2k' ? { ...basketball, clubs, clubMap: meta.map, ...identity }
      // A FIBA season's nations play FIBA's rules, as the built-in national teams do.
      : setKindOf(meta.id) === 'fiba' ? { ...basketball, rosters, territory, ...identity }
      : setKindOf(meta.id) === 'show' ? { ...baseball, rosters, clubs, territory, clubMap: meta.map, ...identity }
      : ['madden', 'tecmo', 'pfa'].includes(setKindOf(meta.id)) ? { ...americanFootball, clubs, clubMap: meta.map, ...identity }
      : setKindOf(meta.id) === 'cfb' ? { ...collegeFootball, clubs, clubMap: meta.map, ...identity }
      : setKindOf(meta.id) === 'elo' ? { ...tennis, rosters, territory, ...identity }
      : setKindOf(meta.id) === 'wta' ? { ...womensTennis, rosters, territory, ...identity }
      // An esport's season: its nations, and its clubs on its map where it has them (docs/design/esports-clubs.md).
      : setKindOf(meta.id) === 'rl' ? { ...rocketLeague, rosters, territory, ...esportsClubs(clubs, meta), ...identity }
      : setKindOf(meta.id) === 'cs' ? { ...counterStrike, rosters, territory, ...esportsClubs(clubs, meta), ...identity }
      : setKindOf(meta.id) === 'val' ? { ...valorant, rosters, territory, ...esportsClubs(clubs, meta), ...identity }
      : setKindOf(meta.id) === 'lol' ? { ...leagueOfLegends, rosters, territory, ...esportsClubs(clubs, meta), ...identity }
      : setKindOf(meta.id) === 'nhl' ? { ...hockey, rosters, clubs, territory, clubMap: meta.map, ...identity }
      : setKindOf(meta.id) === 'nrl' ? { ...rugbyLeague, clubs, clubMap: meta.map, ...identity }
      // A rugby union season's unlisted nations field no team: nothing reads their strength in play. Its clubs, from
      // 2021/22, play on its own map of Europe.
      : setKindOf(meta.id) === 'ru' ? { ...rugbyUnion, rosters, clubs, territory, ...identity }
      // A women's season's unlisted nations are inactive, so nothing reads their strength in play; a computed one's
      // ('wwc', 'wol', 'wsq') field no team, as a computed men's season's do.
      : ['eaw', 'wwc', 'wol', 'wsq'].includes(setKindOf(meta.id)) ? { ...womensFootball, rosters, clubs, territory, fallbackStrength: () => EMPTY_STRENGTH, ...identity }
      // Every other football season, a computed World Cup or national-team one ('wc', 'nt') too, whose unlisted nations field
      // no team.
      : { ...football, rosters, clubs, territory,
        // A season on one scale (src/engine/footballNorms.js) names the nations that field a team.
        ...(set.fielded ? { fielded: set.fielded } : {}),
        // Every nation has an entry (validated), so this only guards the rule that no other season borrows it.
        fallbackStrength: () => EMPTY_STRENGTH, ...identity };
    // A season of another era plays the federations of its day under their own names, codes and flags (the Soviet
    // Union on Russia's shape), as Great Britain plays on England's: teams.js nationIdentity reads `playsAs`. A file's
    // own (men's football's to 1995/96) win over the names of the day the game knows for its sport and year
    // (src/data/namesOfTheDay.js: tennis's federations, FR Yugoslavia, Swaziland, Macedonia).
    // A women's Olympic season's own is Great Britain's (2012).
    const identities = { ...namesOfTheDay(sport.id, meta.year), ...(sport.id === 'football' || setKindOf(meta.id) === 'wol' ? meta.identities : null) };
    if (Object.keys(identities).length) sport = { ...sport, playsAs: { ...sport.playsAs, ...identities } };
    sports.set(set, sport);
  }
  return sport;
}

/**
 * The sport a setup or saved campaign's settings play with: the data set's once it has loaded (null until then),
 * else the built-in sport. A set plays only in its own sport, a basketball season only with clubs, and a season with
 * nations only never with clubs.
 */
export function sportOf(config) {
  const sport = getSport(config?.sport);
  const id = config?.dataSet;
  if (id == null || setSportOf(id) !== sport.id || (!setHasNations(id) && config.layer !== 'clubs')
    || (config.layer === 'clubs' && !setHasClubs(id))) return sport;
  const loaded = getLoadedFootballSet(id);
  return loaded ? seasonSport(loaded) : null;
}

const fieldedCache = new WeakMap();
/**
 * Nations fielding a team in the sport's season (a sport object): a data set leaves out shapes merged into another
 * federation or with none, and only a nation with a real side plays (teams.js `fieldsRealSide`: its own rated players
 * hold at least half its lineup), so no team is made up or nearly empty; a season on one scale (`fielded`,
 * src/engine/footballNorms.js) fields every nation of its day that played, generated players in the places its source
 * leaves empty. Every other nation's land stays neutral. Frozen and cached per sport object.
 */
export function fieldedNations(sport) {
  const cacheable = !!sport && typeof sport === 'object';
  if (cacheable && fieldedCache.has(sport)) return fieldedCache.get(sport);
  const { merged, inactive } = sport?.territory || NO_TERRITORY;
  // A nation the map has only in earlier years (East Germany) plays only in a season of those years, whose map draws it.
  const onMap = id => !HISTORIC_NATIONS.includes(id) || (Number.isInteger(sport?.dataYear) && sport.dataYear <= HISTORIC_THROUGH[id]);
  const fielded = Object.freeze(Object.keys(NATIONS)
    .filter(id => onMap(id) && !Object.hasOwn(merged, id) && !inactive.includes(id)
      && (sport?.fielded ? sport.fielded.includes(id) : fieldsRealSide(id, sport))));
  if (cacheable) fieldedCache.set(sport, fielded);
  return fielded;
}

/** Shapes that start in another nation's empire, as [shape, holder]: overseas dependencies, then a set's merged federations. */
export function heldShapes(sport) {
  return [...Object.entries(DEPENDENCIES).map(([shape, dep]) => [shape, dep.of]),
    ...Object.entries((sport?.territory || NO_TERRITORY).merged)];
}

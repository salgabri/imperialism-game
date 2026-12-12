// Owner: WP-SETUP (see PLAN.md §4). Pure view model for the three-step setup wizard (PLAN A-5, M§1.8, M§3):
// Campaign → Rules (the draw, Show matches, More rules) → Your role (role, team and, for a manager, the opponent choice).
// The in-game settings panel reads the same option lists, Show matches helpers and `campaignFacts`.
// Everything here is a pure function of the setup record and the opening teams App already computes
// (`setupTeams()` → `managerTeams`): no window/document, no RNG, no timers. Caches are keyed by immutable data.
import { NATIONS, SCOPES, isTennisSport, nationIdentity } from '../../data/teams.js';
import { CLUB_SCOPES, TOP_CLUBS, nationTheatre, nationTheatres, strongerClub, strongestClubs as topClubs } from '../../data/scopes.js';
import { nationPriority } from '../../data/domesticTiers.js';
import { clubMapOf, countryMapsOf, countryOfEntry, domesticEntry, domesticLabel, fullMapOf, isDomesticScope, isTheatreMap, theatreMapsOf } from '../../data/domesticScope.js';
import { SPLIT_MIN_CLUBS, mapFileId } from '../../engine/clubSplit.js';
import { CARD_LIST, cardOf, cardSports, getSport, matchSport } from '../../sports/index.js';
import { builtInSeasonOf, fieldedNations, onePerSeason, setHasLayer, setHasNations, setSportOf } from '../../engine/footballSets.js';
import { domesticLands } from '../../engine/domestic.js';
import { V4, ratingTierOf } from '../../theme.js';
import { politicalFill } from '../../data/empireColours.js';
import { clubRanks, empirePalette } from '../../engine/mapPalette.js';
import { plainSourceOf } from '../../viewModels/format.js';
import { ESPORTS } from '../../data/esportsClubMaps.js';

export const PACING_OPTIONS = [['duel', 'One by one'], ['blitz', 'Blitz round'], ['chaos', 'Chaos draw']];
export const RESOLUTION_OPTIONS = [['ticker', 'Live ticker'], ['instant', 'Instant result']];
export const PACING_HELP = {
  duel: 'One attacker and a compass direction choose one reachable opponent. One match per round. Separated teams use coastal sea routes or a neutral transit treaty; neutral land stays unclaimed.',
  blitz: 'Pair every team, preferring neighbours, then other opponents. The field roughly halves each round; an odd team gets a bye. Distant pairings ignore directional route restrictions; neutral land stays unclaimed.',
  chaos: 'Draw neighbour-preferred matchups until a team would repeat, then resolve the batch. Round size varies. Distant pairings ignore directional route restrictions; neutral land stays unclaimed.',
};

export function campaignPreview(count, sport, setup) {
  const matches = Math.max(0, count - 1);
  // A best-of-three final plays two or three games where a single final plays one.
  const range = setup.finale === 'best-of-three' && matches > 0 ? `${matches + 1}–${matches + 2}` : `${matches}`;
  // The clock of the rules the campaign will play: its season's day's, read from a season's sport object (seasonSport
  // carries the season's identity), else today's.
  const { clock } = matchSport({ sport: sport.id, layer: setup.layer, clubScope: setup.clubScope, dataSet: sport.dataSet,
    dataYear: sport.dataYear, dataSeason: sport.dataSeason });
  // Matches whose scores you type in last as long as you take to play them.
  if (setup.results === 'entered') return { matches: range, duration: 'at your pace' };
  const seconds = setup.express ? 2.5 : setup.resolution === 'instant' ? 5 : clock.length * clock.msPerUnit / 1000 + 7;
  const minutes = Math.max(1, Math.ceil(matches * seconds / 60));
  return { matches: range, duration: `about ${minutes}–${Math.ceil(minutes * 1.35)} min at 1× autoplay` };
}

/** Wizard steps (M§1.8, M§3.3). */
export const SETUP_STEPS = Object.freeze([
  { n: 1, id: 'campaign', title: 'Campaign', next: 'Next: Rules' },
  { n: 2, id: 'rules', title: 'Rules', next: 'Next: Your role' },
  { n: 3, id: 'role', title: 'Your role', next: 'Launch campaign' },
]);

/** The draw's name in setup, the rail summary and the in-game settings: one-by-one turn order, else the pacing. */
export const DRAW_NAMES = Object.freeze({ random: 'Random draw', 'round-robin': 'Round robin', blitz: 'Blitz round', chaos: 'Chaos draw' });

/**
 * Step 2's one rules choice: pacing and the one-by-one turn order as four cards (M§3.4 card pattern). `pacing` /
 * `turnOrder` are the stored values a card writes; Blitz and Chaos leave `turnOrder` alone (DEC D2 normalises it at
 * launch). `dots`: on | current | off squares. `dotStyle` picks the fill rule: `rand` filled squares are `muted` until
 * that card is selected; the others are always `you`.
 */
export const DRAW_CARDS = Object.freeze([
  { value: 'random', title: DRAW_NAMES.random, tag: 'Recommended', tone: 'you', dotStyle: 'rand', dots: ['off', 'on', 'off', 'off', 'on'],
    pacing: 'duel', turnOrder: 'random',
    body: 'One match a turn. A random team attacks.' },
  { value: 'round-robin', title: DRAW_NAMES['round-robin'], dotStyle: 'rr', dots: ['on', 'on', 'current', 'off', 'off'],
    pacing: 'duel', turnOrder: 'round-robin',
    body: 'One match a turn. Every team attacks in order.' },
  { value: 'blitz', title: DRAW_NAMES.blitz, dotStyle: 'all', dots: ['on', 'on', 'on', 'on', 'on'], pacing: 'blitz',
    body: 'Everyone is paired. The field halves each round.' },
  { value: 'chaos', title: DRAW_NAMES.chaos, dotStyle: 'rand', dots: ['on', 'off', 'on', 'on', 'off'], pacing: 'chaos',
    body: 'A random batch of matches each round.' },
]);

/** Step 3's opponent choice: a manager under a one-match draw only (DEC D2). `body` is the help under the control. */
export const TARGETING_CARDS = Object.freeze([
  { value: 'player', title: 'You choose',
    body: "On your team's turn you pick any rival in reach on the map. Every other team spins the compass." },
  { value: 'compass', title: 'Compass',
    body: 'A spinning compass picks your opponent, as it does for every other team.' },
]);

export const ROLE_CARDS = Object.freeze([
  { value: 'manager', title: 'Manager', body: 'Run one team.' },
  { value: 'spectator', title: 'Spectator', body: 'Just watch.' },
]);

/** "More rules": the launch-fixed options behind step 2's disclosure, shared with the in-game settings. */
export const UNCERTAINTY_OPTIONS = Object.freeze([['predictable', 'Predictable'], ['balanced', 'Balanced'], ['wild', 'Wild']]);
export const UNCERTAINTY_HELP = {
  predictable: 'The stronger team usually wins.',
  balanced: 'The stronger team is favoured, but upsets happen.',
  wild: 'Underdogs win more often.',
};
export const FINALE_OPTIONS = Object.freeze([['single', 'Single match'], ['best-of-three', 'Best of three']]);
export const FINALE_HELP = {
  single: 'One match decides the champion.',
  'best-of-three': 'The last two teams play until one has won twice.',
};
export const RECRUITMENT_OPTIONS = Object.freeze([['highest-rated', 'Best-rated player'], ['best-fit', 'Best lineup fit']]);
/**
 * Whether Computer signings is a choice in a sport (an id). In tennis, and in Rocket League (`signings` false), any player
 * plays any place, so the best-rated player is always the best fit and the two settings sign the same player: the choice
 * is left out there.
 */
export const signingsOffered = sportId => !isTennisSport(sportId) && getSport(sportId).signings !== false;
export const RECRUITMENT_HELP = {
  'highest-rated': "After a win, a team you don't manage signs the loser's highest-rated player.",
  'best-fit': "After a win, a team you don't manage signs the loser's player who most improves its starting lineup.",
};
export const ROSTER_OPTIONS = Object.freeze([['authentic', 'Real-world'], ['competitive', 'Evened out']]);
export const ROSTER_HELP = {
  authentic: 'Teams start at their real-world strength.',
  competitive: 'The gaps between strong and weak teams shrink; each roster keeps its own stars.',
};
export const HOME_OPTIONS = Object.freeze([['off', 'Off'], ['on', 'On']]);
/**
 * Whether Home advantage is a choice in a sport (an id): not in one whose data shows no home edge (`homeAdvantage` false:
 * Rocket League, whose LANs' host nations did as Elo expected), where both settings play the same matches.
 */
export const homeOffered = sportId => getSport(sportId).homeAdvantage !== false;
export const HOME_HELP = {
  off: 'Every match is played on neutral ground.',
  on: 'The defending team plays at home and wins a little more often, as home teams do, so conquests are harder.',
};

/**
 * "Show matches": `resolution` and `express` as one choice that can change any time, and scores entered by you
 * (`results`, src/engine/enteredResult.js) as its fourth mode. Express reveals every match at once except your team's,
 * which plays live (matchMethods `presentMatch`), so Fast-forward is the third mode. Scores entered by you plays no match
 * at all: each one is played somewhere else, in another game or for real, and waits for the score the player types in.
 * Read: entered scores win over express, and express over resolution.
 */
export const SHOW_MATCH_OPTIONS = Object.freeze([['ticker', 'Live, minute by minute'], ['instant', 'Final score only'], ['express', 'Fast-forward'],
  ['entered', 'Scores entered by you']]);
export const SHOW_MATCH_HELP = {
  ticker: 'Scores and events appear as the match clock runs. Your team’s matches play at 1× whatever the speed.',
  instant: 'Each match skips straight to its final score.',
  express: 'Routine matches flash past; upsets and the final pause on their score. Your team’s matches still play live. Your decisions still wait.',
  entered: 'Play each match yourself, in another game or for real, and type in its score: the campaign waits for every result. Simulate lets the game play one.',
};
export const SHOW_MATCH_BUSY = 'You can switch between Live and Final score only after this draw or match.';

const nameOf = (options, id, fallback) => (options.find(([key]) => key === id) || options.find(([key]) => key === fallback))[1];
const valid = (options, id, fallback) => (options.some(([key]) => key === id) ? id : fallback);

export const showMatchesOf = (settings = {}) => (settings?.results === 'entered' ? 'entered' : settings?.express ? 'express'
  : settings?.resolution === 'instant' ? 'instant' : 'ticker');

/**
 * The [key, value] writes that select Show matches `mode`, only for keys that change. Fast-forward writes `express`
 * only, so it never needs the `resolution` write `setSetting` refuses during a draw or a live match; nor do entered
 * scores, which also leave Fast-forward (the draws and notices keep their pace). Leaving entered scores writes
 * `results` last, after the mode the game then shows its matches in: a match waiting for its score kicks off in it.
 */
export function showMatchesWrites(mode, settings = {}) {
  const entered = settings?.results === 'entered';
  const express = !!settings?.express;
  const resolution = settings?.resolution === 'instant' ? 'instant' : 'ticker';
  if (mode === 'entered') return [...(express ? [['express', false]] : []), ...(entered ? [] : [['results', 'entered']])];
  const back = entered && ['ticker', 'instant', 'express'].includes(mode) ? [['results', 'simulated']] : [];
  if (mode === 'express') return [...(express ? [] : [['express', true]]), ...back];
  const writes = express ? [['express', false]] : [];
  if ((mode === 'ticker' || mode === 'instant') && mode !== resolution) writes.push(['resolution', mode]);
  return [...writes, ...back];
}

/**
 * Show matches options; while `busy` (a draw or live match), the modes that need a `resolution` write are disabled.
 * Entered scores never are: they start at the next kick-off.
 */
export function showMatchOptions(settings = {}, { busy = false } = {}) {
  const current = showMatchesOf(settings);
  const resolution = settings?.resolution === 'instant' ? 'instant' : 'ticker';
  return SHOW_MATCH_OPTIONS.map(([value, label]) => ({
    value, label, disabled: busy && value !== current && value !== 'express' && value !== 'entered' && value !== resolution,
  }));
}

/** The More rules summary line: "Standard", or only what differs from the defaults. */
export function moreRulesSummary(setup = {}) {
  const parts = [];
  const uncertainty = valid(UNCERTAINTY_OPTIONS, setup.uncertainty, 'balanced');
  if (uncertainty !== 'balanced') parts.push(`Upsets: ${nameOf(UNCERTAINTY_OPTIONS, uncertainty)}`);
  if (setup.finale === 'best-of-three') parts.push(`Final: ${nameOf(FINALE_OPTIONS, 'best-of-three')}`);
  if (setup.acquisitionPolicy === 'best-fit' && signingsOffered(getSport(setup.sport).id)) {
    parts.push(`Computer signings: ${nameOf(RECRUITMENT_OPTIONS, 'best-fit')}`);
  }
  if (setup.homeAdvantage === 'on' && homeOffered(getSport(setup.sport).id)) parts.push(`Home advantage: ${nameOf(HOME_OPTIONS, 'on')}`);
  if (setup.rosterPreset === 'competitive' && getSport(setup.sport).id === 'basketball') {
    parts.push(`Team strengths: ${nameOf(ROSTER_OPTIONS, 'competitive')}`);
  }
  const seed = String(setup.seed ?? '').trim();
  if (seed) parts.push(`Seed ${seed}`);
  return parts.length ? parts.join(' · ') : 'Standard';
}

/**
 * The in-game settings' read-only "This campaign" rows, from the launched settings. Missing or unknown values read as
 * their defaults, so old saves and partial fixtures never show `undefined`. `stored` is the value behind the text.
 * Home advantage has a row only when it is on (and none in Rocket League), as team strengths has one only in basketball
 * and computer signings none in tennis.
 * → [{ id, label, value, stored, inner?: { id, stored }, num? }]
 */
export function campaignFacts(settings = {}, { seed = null, managementEnded = false, managedName = null } = {}) {
  const s = settings || {};
  const pacing = valid(PACING_OPTIONS, s.pacing, 'duel');
  const duel = pacing === 'duel';
  const turnOrder = s.turnOrder === 'round-robin' ? 'round-robin' : 'random';
  const targeting = s.targeting === 'player' ? 'player' : 'compass';
  const role = s.role === 'manager' ? 'manager' : 'spectator';
  const uncertainty = valid(UNCERTAINTY_OPTIONS, s.uncertainty, 'balanced');
  const finale = valid(FINALE_OPTIONS, s.finale, 'single');
  const recruitment = valid(RECRUITMENT_OPTIONS, s.acquisitionPolicy, 'highest-rated');
  const roster = valid(ROSTER_OPTIONS, s.rosterPreset, 'authentic');
  const roleText = role !== 'manager' ? 'Spectator'
    : managementEnded ? (managedName ? `Spectator · ${managedName} knocked out` : 'Spectator · knocked out')
      : managedName ? `Manager · ${managedName}` : 'Manager';
  const rows = [
    { id: 'role', label: 'Your role', value: roleText, stored: role },
    { id: 'pacing', label: 'Draw', value: DRAW_NAMES[duel ? turnOrder : pacing], stored: pacing,
      ...(duel ? { inner: { id: 'turn-order', stored: turnOrder } } : {}) },
  ];
  if (duel) {
    const choosing = targeting === 'player' && role === 'manager' && !managementEnded;
    rows.push({ id: 'targeting', label: 'Opponents', value: choosing ? 'You choose on your turns' : 'Compass', stored: targeting });
  }
  rows.push(
    { id: 'uncertainty', label: 'Upsets', value: nameOf(UNCERTAINTY_OPTIONS, uncertainty), stored: uncertainty },
    { id: 'finale', label: 'Final', value: nameOf(FINALE_OPTIONS, finale), stored: finale },
  );
  if (signingsOffered(getSport(s.sport).id)) {
    rows.push({ id: 'recruitment', label: 'Computer signings', value: nameOf(RECRUITMENT_OPTIONS, recruitment), stored: recruitment });
  }
  if (s.homeAdvantage === 'on' && homeOffered(getSport(s.sport).id)) {
    rows.push({ id: 'home-advantage', label: 'Home advantage', value: nameOf(HOME_OPTIONS, 'on'), stored: 'on' });
  }
  if (s.sport === 'basketball') rows.push({ id: 'roster-preset', label: 'Team strengths', value: nameOf(ROSTER_OPTIONS, roster), stored: roster });
  if (seed != null && String(seed) !== '') rows.push({ id: 'seed', label: 'Seed', value: String(seed), stored: String(seed), num: true });
  return rows;
}

/** Step 1's estimate footnote: which Show matches mode the length assumes, and what adds time. */
export function estimateNote(showMatches, role) {
  if (showMatches === 'entered') return 'Every match waits for the score you type in.';
  const mode = { ticker: 'live matches', instant: 'final scores only', express: 'Fast-forward' }[showMatches] || 'live matches';
  const extra = role === 'manager'
    ? (showMatches === 'ticker' ? ' Ties and your decisions add time.' : ' Your decisions add time.')
    : (showMatches === 'ticker' ? ' Ties add time.' : '');
  return `Estimated with ${mode} at 1× speed.${extra}`;
}

/** Setup caches key on the data set build, so a set's nations and clubs never collide with the built-in ones. */
const sportKey = sport => sport.dataVersion || sport.id;

const nationCountCache = new Map();
function nationCounts(sport) {
  const key = sportKey(sport);
  if (!nationCountCache.has(key)) {
    // A data set's season can leave out shapes merged into another federation or with none.
    const nations = fieldedNations(sport);
    nationCountCache.set(key, Object.fromEntries(SCOPES.map(scope => [scope.id, scope.id === 'world'
      ? nations.length
      : scope.id === 'elite' ? Math.min(32, nations.length) : nations.filter(id => scope.filter({ id, conf: NATIONS[id][2] })).length])));
  }
  return nationCountCache.get(key);
}

/**
 * One theatre row. A trailing "*" on a scope's data name ("Asia & Oceania*") is a footnote marker: `label` drops it
 * (summaries, where no footnote is shown) and `note` carries the scope's own description (shown under the list). A
 * marked scope without a description just loses the marker.
 */
export function theatreRow(scope, count) {
  const name = String(scope.name);
  const marked = /\*\s*$/.test(name);
  const label = marked ? name.replace(/\s*\*\s*$/, '') : name;
  return { id: scope.id, name, label, count, note: marked && scope.desc ? String(scope.desc) : '' };
}

const clubScopeCache = new Map();
function clubTheatres(sport) {
  const key = sportKey(sport);
  if (!clubScopeCache.has(key)) {
    clubScopeCache.set(key, CLUB_SCOPES(sport).map(scope => theatreRow(scope, sport.clubs.filter(scope.filter).length)));
  }
  return clubScopeCache.get(key);
}

// Keyed on the club list itself: a data set's clubs hold every squad, so the index must not outlive the decoded set.
const clubIndexCache = new WeakMap();
function clubIndex(sport) {
  if (!clubIndexCache.has(sport.clubs)) clubIndexCache.set(sport.clubs, new Map(sport.clubs.map(club => [club.id, club])));
  return clubIndexCache.get(sport.clubs);
}

const clubMapRows = new Map();
/** The one theatre of a sport whose clubs have their own map: 'NFL', on the USA. */
function clubMapTheatre(map) {
  if (!clubMapRows.has(map.id)) {
    clubMapRows.set(map.id, Object.freeze([Object.freeze({ id: `domestic:${map.id}`, name: map.league, label: map.league, count: map.clubs, note: '' })]));
  }
  return clubMapRows.get(map.id);
}

const mapRows = new Map();
/**
 * The club theatres of a sport whose clubs choose between maps, in a season (`dataSet`, null for the built-in one):
 * football's Europe maps, women's football's and its NWSL map (`theatreMapsOf`), or none for a set without them.
 */
function mapTheatres(sportId, dataSet = null) {
  const key = `${sportId}|${dataSet}`;
  if (!mapRows.has(key)) {
    mapRows.set(key, Object.freeze(theatreMapsOf(sportId, dataSet).map(map => Object.freeze({ id: `domestic:${map.id}`, name: map.league, label: map.league, count: map.clubs, note: '' }))));
  }
  return mapRows.get(key);
}

const cardRows = new WeakMap();
/**
 * The club theatres of a sport's card (`cardSports`): its own rows (`own`), and each other sport's of the card on the
 * maps of its built-in season, in the card's order. Rugby's clubs choose between union's European clubs and the NRL,
 * which plays rugby league; choosing the other's map changes sport (App's `cardPick`). A sport alone on its card keeps
 * its own rows.
 */
function cardTheatres(sport, own) {
  const sports = cardSports(cardOf(sport.id));
  if (sports.length < 2) return own;
  if (!cardRows.has(own)) {
    cardRows.set(own, Object.freeze(sports.flatMap(item => {
      if (item.id === sport.id) return own;
      const map = clubMapOf(item.id);
      return map ? clubMapTheatre(map) : mapTheatres(item.id);
    })));
  }
  return cardRows.get(own);
}

/** Theatre rows for the active layer: [{ id, name, label, count, note }] (counts as in HEAD's setup). */
export function theatreOptions(sport, clubLayer) {
  if (clubLayer) {
    // A basketball season plays on its era's map (`clubMap`).
    const map = clubMapOf(sport.id, sport.clubMap);
    if (map) return clubMapTheatre(map);
    const maps = mapTheatres(sport.id, sport.dataSet ?? null);
    return maps.length ? maps : clubTheatres(sport);
  }
  // Only where the sport is played (data/scopes.js `nationTheatres`).
  const counts = nationCounts(sport);
  return nationTheatres(sport).map(scope => theatreRow(scope, counts[scope.id]));
}

/**
 * Theatre rows while a chosen data set loads, with no counts (`count: null`): its nations and leagues are not known
 * yet. Clubs offer every club and the elite, plus a league already chosen, which the set keeps or drops once loaded.
 * The maps a season's clubs play on are known already, clubs counted: a basketball season's era map, a football
 * season's Europe maps, a women's football season's Europe and NWSL maps.
 */
function pendingTheatres(builtIn, clubLayer, clubScope) {
  if (!clubLayer) return SCOPES.filter(scope => !scope.sports || scope.sports.includes(builtIn.id)).map(scope => theatreRow(scope, null));
  const map = domesticEntry(clubScope);
  if (isTheatreMap(map)) return mapTheatres(map.sport, map.seasons?.[0] ?? null);
  if (map?.sport === builtIn.id) return clubMapTheatre(map);
  const [all, elite, ...leagues] = CLUB_SCOPES(builtIn);
  return [all, elite, ...leagues.filter(scope => scope.id === clubScope)].map(scope => theatreRow(scope, null));
}

/** Theatre list group headings (and the `#setup-theatre` mirror's optgroup labels) when countries are offered. */
export const LEAGUE_GROUP = 'Europe';
export const DOMESTIC_GROUP = 'One country · top clubs';

const domesticRowCache = new Map();
/**
 * One country's own top clubs (docs/design/domestic-campaigns.md): one row per shipped map of a season (`dataSet`;
 * null: today's), in the leagues' priority order (data/domesticTiers.js), in the theatre row shape. Offered for football
 * clubs only (`domesticOffered`).
 */
export function domesticTheatres(dataSet = null) {
  if (!domesticRowCache.has(dataSet)) {
    domesticRowCache.set(dataSet, Object.freeze([...countryMapsOf(dataSet)]
      .sort((a, b) => nationPriority(countryOfEntry(a)) - nationPriority(countryOfEntry(b)) || a.name.localeCompare(b.name))
      .map(entry => Object.freeze({ id: `domestic:${entry.id}`, name: entry.name, label: entry.name, count: entry.clubs, note: '' }))));
  }
  return domesticRowCache.get(dataSet);
}

/**
 * Football's clubs choose a country of today's season, or of a chosen earlier season that has country maps of its own
 * (a CM 01/02 database built on this computer has none).
 */
export const domesticOffered = (sport, clubLayer, dataSet = null) => !!clubLayer && sport?.id === 'football'
  && countryMapsOf(dataSet).length > 0;

/** Copy under the Season choice, per sport: where the earlier seasons' players come from, and what that leaves out. */
export const SEASON_NOTES = Object.freeze({
  football: 'Every season fields each nation of its day that played in the four years before, its ratings on one scale: '
    + 'the spread of today\'s national XIs (EA FC 27\'s and FM 26\'s), each nation at its place by World Football Elo. A place '
    + 'no source names goes to a generated player, starred, rated so the XI meets the nation\'s strength. Earlier seasons use '
    + 'EA FIFA ratings of that season, before 2004/05 SI\'s Championship Manager ratings (2003/04: Alex Sawczuk\'s fan update of '
    + 'them; 1994/95 to 1996/97: Sensible World of Soccer\'s; 1993/94 and 1989/90: fans\' ratings, Cam F\'s and Simon '
    + 'Treanor\'s), with Europe\'s 124 strongest clubs, and a map of each country whose clubs that season\'s source rates, ten '
    + 'or more, holding its top clubs of that season (from 2007/08, the countries EA does not rate: the CM 01/02 Update '
    + 'Team\'s ratings of that season). In EA\'s seasons the places EA leaves empty go first to players capped for the nation '
    + 'that season on Wikidata, then (from 2007/08) to those the Update Team\'s database of that season records for it, '
    + 'rated from its Elo and marked as estimates. 2005/06, 2004/05 and '
    + '1989/90 have nations only. So does every season from 1960/61 to 1992/93, each nation\'s eleven taken from its World '
    + 'Cup squad or its players\' caps on Wikidata and rated from its Elo (1989/90: the fans\' ratings above).',
  'womens-football': 'EA SPORTS FC ratings of the women\'s game in each season (2026/27: EA FC 27, as of 7 November 2026). '
    + 'EA rated national teams only until 2021/22. A nation with fewer than six rated players fields no team, and one '
    + 'without eleven starts short-handed. Before EA, every season from 1983/84 to 2014/15 is computed from the squads of '
    + 'the World Cups, Olympic tournaments and continental championships around it: each nation rated from its Elo, its '
    + 'eleven those of its squads who played most, and fielding a team if it rates 65 or more or played that season\'s '
    + 'World Cup or Olympic tournament. From 2010/11 the clubs with eleven of those internationals play too.',
  hockey: 'EA publishes NHL 27 ratings for its top 300 players only. Everyone else\'s is an estimate from ice time and '
    + 'scoring (a goalie\'s minutes and saves), marked as one. Rosters as of 7 November 2026. Five earlier seasons use '
    + 'EA\'s ratings of that season, nothing '
    + 'estimated: NHL 22 as NHLRatings.net lists them, NHL 07 from IGN\'s pages, NHL 95, NHL \'94 and NHLPA \'93 from the '
    + 'cartridges (NHLPA \'93\'s overall by NHL \'94\'s formula), the 1990s rescaled onto NHL 27\'s ratings. NHL 08 and '
    + 'NHL 09 are EA\'s attributes, the overall converted by us. Every other season back to 1942/43 is computed from the '
    + 'players\' statistics, not a game\'s ratings: to 2009/10 from the Hockey Databank, after from MoneyPuck.com, each '
    + 'club then moved by its results that season. Clubs play on the map of their day. The WHA\'s seven seasons, 1972/73 '
    + 'to 1978/79, are computed the same way from its own players: clubs only, on maps of their own. Nations field the NHL players of '
    + 'each country and, from 1946/47, its other players at that season\'s World Championship, Olympics and best-on-best '
    + 'events, rated from the tournaments\' results against the NHL players there (Canada fields its NHL players only, and '
    + 'nations far below the best none), only where they hold at least half the lineup.',
  'rugby-union': 'No game publishes rugby union ratings, so every rating here is computed and marked as an estimate: from '
    + 'RugbyPass\'s team sheets and match stats of 2023/24 to 2025/26, each player\'s share of his club\'s minutes, his Test '
    + 'minutes and his production (scored by the points table of the Six Nations\' own game for fans), ranked within his position, each club '
    + 'then moved by its 2025/26 results and each nation by its Tests. The 2025/26 season: the Premiership\'s, the Top 14\'s '
    + 'and the URC\'s European clubs, each on its own country\'s land. Nations field these clubs\' players (the URC\'s four '
    + 'South African sides among them) and Super Rugby Pacific\'s and Japan\'s League One\'s, each league rated within itself '
    + 'and set on the same scale by its nations\' Tests, by their latest Test side, only where they hold at least half a '
    + 'matchday 23. Earlier seasons, back to 1905/06 but the world wars\', field the nations of real standing in their day '
    + 'by their Tests (at most sixteen), each player rated from World Rugby\'s record of who was picked for them, where and '
    + 'how often, and his tries, each nation then moved by its results, under the points and replacements of its day. '
    + '2024/25 back to 2021/22, the seasons RugbyPass holds team sheets for, field their European clubs too, the '
    + 'Premiership\'s, the Top 14\'s and the URC\'s of the day, rated from that season\'s sheets and the two before as '
    + '2025/26\'s are, each club moved by its results and playing at its leagues\' scoring, on a map of its own.',
  'rugby-league': 'Rugby League 26 ratings from Big Ant Studios, as Zero Tackle listed them at the game\'s release in '
    + 'July 2025: the 2025 NRL season. No game rated 1908–2007 or 2009–2024: they are computed, each player\'s NRL.com match '
    + 'stats (fewer before 2003), or before 1998 the Rugby League Project\'s record of who started, where and how often, '
    + 'his Test and state selections and his tries, ranked at his position onto Rugby League 26\'s ratings, each club then '
    + 'moved by its results that season. 2008 comes from Rugby League 2: World Cup Edition\'s database, every player checked '
    + 'against the Rugby League Project. The game rates attributes, not players, so the overall is ours, each club then moved '
    + 'by the game\'s own team rating. Earlier seasons have their premiership\'s clubs only (the NSWRFL\'s from its first, '
    + '1908, Super League\'s beside the ARL\'s in 1997), on the map of their day, with the clubs since gone: Glebe, '
    + 'Annandale, University, Newtown, Balmain, Western Suburbs, the North Sydney Bears, the Adelaide Rams and more.',
  basketball: 'Earlier seasons use the NBA 2K ratings of that season, as compiled by 2K Archive (2011/12 by The '
    + 'Real 2K Insider; 1991/92 and 1983/84 from NBA 2K27\'s MyNBA Eras; 1998/99 from NBA Live 99, put on 2K\'s scale). '
    + 'The seasons no game rated, back to the BAA\'s first in 1946/47, are computed from Basketball-Reference\'s statistics, '
    + 'fitted to NBA 2K and put on NBA 2K27\'s scale; so are the ABA\'s nine (1967/68 to 1975/76), each a season of its own '
    + 'on the map of its day, put on the NBA\'s scale through the players who moved between the leagues. '
    + 'Clubs: the NBA franchises of that season, on the map of their day, and from 1991/92 the '
    + 'EuroLeague\'s clubs of that season, on a map of Europe of theirs. No game rates EuroLeague players, so the '
    + 'EuroLeague\'s ratings are estimates from its box scores, each season\'s put on 2025/26\'s level, marked as such. '
    + 'Nations have seasons of their own, each the forty strongest by an Elo of every game at FIBA\'s championships, '
    + 'its five those who played most at the championships of that summer and the one before: an NBA player at his 2K '
    + 'rating (from 1989/90), a EuroLeague player at his estimate, anyone else estimated from his minutes and efficiency '
    + 'around his nation\'s level, marked as such.',
  'college-football': 'EA SPORTS College Football 27 ratings, as of the week 10 update (15 November 2026): the 2026 '
    + 'season\'s 138 FBS schools, each in its conference. No game rated 2004–2025: they are computed, each player\'s box '
    + 'scores (from 2014 the tackles, sacks and passes defended the plays name), his 247Sports recruiting grade and his years in '
    + 'college, ranked at his position onto College Football 27\'s ratings, each school then moved by its results that '
    + 'season; before 2009, when no roster lists every player, each squad is rebuilt from the box scores and recruiting '
    + 'classes. Before 2004 (1966 and 1968–2003) a season fields only the major schools whose players Wikipedia\'s team '
    + 'rosters and honours and Pro Football Archives\' drafts name in full, each valued by his class, draft pick and honours, '
    + 'none invented. Schools only: that season\'s FBS, each in its conference of the day, on the map of their day.',
  'american-football': 'Madden NFL ratings of each season at its launch (2026: Madden NFL 27, as of the week 7 update), '
    + 'from EA SPORTS and the fan archives that kept them; 1995–1992 and 1990 from Tecmo Super Bowl\'s attributes, the '
    + 'overall ours. 2000 back to 1996, 1991 and 1989 back to 1960 are computed from Pro Football Archives\' records of '
    + 'each player\'s starts and season, and so are the AFL\'s 1960s, on maps of their own. Clubs only: the franchises of '
    + 'that season, on the map of their day.',
  baseball: 'MLB The Show ratings of each season, at its last roster update (2026: 2 October; 2018–2020 as the fan site '
    + 'ShowZone keeps them). 1901–2017 are computed: each player\'s WAR (Baseball-Reference\'s and FanGraphs\', averaged) '
    + 'put on The Show\'s scale, the American and National Leagues\' clubs of each season. Nations field the players born '
    + 'there, where they hold at least half the lineup: before 1959 too few could, so those seasons have clubs only (1944 and '
    + '1945 aside). Clubs play on the map of their day, the Athletics in Oakland until 2024.',
  'womens-tennis': 'Elo ratings of the WTA\'s women: Tennis Abstract\'s own as of 2 November 2026 and at the end of 2016–2025; '
    + 'before 2016 computed from Jeff Sackmann\'s match results by its method (1963–1979 rough; before 1968 the majors and the '
    + 'Federation Cup only, as Wikipedia records them). Each nation names its five '
    + 'best; one with fewer than two rated players fields no team.',
  'rocket-league': 'Elo ratings computed from every 3v3 series Liquipedia records (CC BY-SA 3.0): to November 2026, and '
    + 'at the end of each year from 2016 (2016–2017 rough), each year at its own scoring. A '
    + 'player plays for the nation he last played for at the FIFAe World Cup or the Esports Nations Cup, else the flag '
    + 'Liquipedia files him under, and only if he has played within the year. Each nation fields its best three; one with '
    + 'fewer fields no team. From 2017 the clubs are the year\'s strongest organisations of the RLCS and its majors, up to '
    + '32, each with the players who played most for it and at its organisation\'s home; a team no organisation signed is no club.',
  'counter-strike': 'Elo ratings computed map by map from every 5v5 series Liquipedia records (CC BY-SA 3.0): to November '
    + '2026, and at the end of each year from 2001 (2001–2004 and 2013 rough): Counter-Strike 1.6\'s and, from 2006, Source\'s to 2012, then '
    + 'CS:GO\'s and CS2\'s. Each year plays its own rounds: a map is first to 16 from 2005 to 2023, first to 13 before and since. A '
    + 'player plays for the nation he last played for at a national-team event (the Esports Nations Cup, WESG, the IESF\'s '
    + 'world championships), else the country Liquipedia files him under, and only if he has played five maps within the '
    + 'year. Each nation fields its best five; one with fewer fields no team. From 2003 a year\'s clubs are the 32 strongest '
    + 'orgs of its S- and A-Tier events, each player at the club he settled at by the year\'s end, each club on land in its '
    + 'org\'s home country (its Wikipedia article\'s headquarters, else its players\' country).',
  valorant: 'Elo ratings computed from every map vlr.gg records of VCT, Challengers and the off-season: to November 2026, '
    + 'and at the end of each year from 2023, each year on its own map pool. A player plays for the nation he last played for '
    + 'at the Esports Nations Cup, else the flag vlr.gg files him under, and only if he has played within the year. Each '
    + 'nation fields its best five; one with fewer fields no team.',
  'league-of-legends': 'Elo ratings computed from every game gol.gg records of the leagues and international events: to November '
    + '2026, and at the end of each year from 2016 (2016 rough), each year at its own length of game and its own kills. A player '
    + 'plays for the country gol.gg files him under, in the role he plays most, and only if he has played within the year. Each '
    + 'nation fields its best player in each role; one with fewer than five fields no team.',
  tennis: 'Elo ratings of the ATP\'s men: Tennis Abstract\'s own as of 2 November 2026 and at the end of 2016–2025; before '
    + '2016 computed from Jeff Sackmann\'s match results by its method (back to 1923, none for 1940–1945; 1923–1979 rough; before 1968 the amateurs\' '
    + 'majors and Davis Cup only). Each nation names its five best; one with fewer than two rated players, or whose only '
    + 'men are its Davis Cup\'s newcomers and weak, fields no team.',
});

// A season's source as the Season choice shows it beside its years, when it must: its listing label without the words on
// how its ratings were made (src/viewModels/format.js).
export { plainSourceOf };

/**
 * The Season choice (docs/design/football-years.md): the sport's built-in season, then each of its listed data sets
 * (`sets`: those fielding the teams chosen) newest first, as `{ id, key, season, source, label, name, credit, checked }`.
 * `credit` is the plain text the set's listing asks to be shown with it ('' for none). `sport` names a chosen set the
 * listing no longer has. Football lists each season once (onePerSeason).
 */
function seasonOptions(sets, dataSet, sport) {
  const row = (id, season, source, credit = '') => ({ id, key: id ?? 'built-in', season, source,
    label: [season, source].filter(Boolean).join(' · '), credit, checked: id === dataSet });
  const rows = [row(null, builtInSeasonOf(sport.id).season, 'built in'),
    ...onePerSeason(sets, dataSet).map(set => row(set.id, set.season, set.label, set.credit || ''))];
  if (dataSet != null && !sets.some(set => set.id === dataSet)) rows.push(row(dataSet, sport.dataSeason || '', sport.dataLabel || dataSet));
  // The dropdown names a season by its years alone, never by how its ratings were made. Two leagues of one season (the
  // AFL's and the NFL's 1960s) add each one's league ("1969 · AFL"); a set with no season, its source.
  const shared = season => !season || rows.filter(other => other.season === season).length > 1;
  return rows.map(option => ({ ...option,
    name: shared(option.season) ? [option.season, plainSourceOf(option.source)].filter(Boolean).join(' · ') : option.season }));
}

/**
 * A sport's three strongest clubs' names on a map (`entry`), as a club map's index lists them: the clubs of its league
 * when the sport has others (a basketball season's NBA map leaves out its EuroLeague's clubs).
 */
const strongestClubs = (sport, entry = null) => {
  const own = sport.clubs.filter(club => club.league === entry?.league);
  return (own.length ? own : sport.clubs).slice().sort((a, b) => strongerClub(a, b) || a.name.localeCompare(b.name)).slice(0, 3).map(club => club.name);
};

/** "Arsenal, Chelsea and Liverpool lead 100 clubs fighting over England, …" */
export function domesticDescription(entry) {
  const top = entry.top || [];
  const leaders = top.length > 1 ? `${top.slice(0, -1).join(', ')} and ${top.at(-1)} lead` : top.length ? `${top[0]} leads` : 'The strongest clubs lead';
  // Format-1 index entries have no `sections`: one section per club.
  const clubs = entry.clubs, sections = entry.sections ?? clubs;
  // A league's clubs in its sport's word (college football's schools), once: rugby's league is named "European clubs".
  const noun = (entry.sport && getSport(entry.sport).clubNoun) || 'clubs';
  const leagueClubs = /\bclubs$/i.test(entry.league || '') ? `${clubs} ${entry.league}` : `${clubs} ${entry.league} ${noun}`;
  // A map of Europe: football's strongest clubs, women's football's every European club, or a league's (basketball's
  // EuroLeague, whose Dubai holds the Emirates).
  // An esport's world map of its strongest clubs (src/data/esportsMaps.js): each org on land in its home country.
  if (ESPORTS.includes(entry.sport)) {
    return `${leaders} the world's ${clubs} strongest clubs, each on land in its org's home country: alone it holds all of it, `
      + 'and clubs that share a country split it along its regional borders. A country with no club stays grey.';
  }
  if (entry.theatre || entry.countries) {
    const field = !entry.theatre ? `the ${leagueClubs}`
      : entry.theatre === 'all' && entry.sport !== 'football' ? `the ${clubs} European clubs EA rates` : `Europe's ${clubs} strongest clubs`;
    return `${leaders} ${field}, each on land in its own country: alone it holds all of it, and clubs that `
      + 'share a country split it along its regional borders. A country with no club stays grey.';
  }
  if (entry.league) {
    // 'state' (the NFL's USA), 'state or region' (the NRL's Australia and New Zealand), else 'state or province'.
    const place = entry.lines || 'state or province';
    // "the USA and Canada", but "Australia and New Zealand".
    const land = /^(?:USA|United)\b/.test(entry.name) ? `the ${entry.name}` : entry.name;
    return `${leaders} the ${leagueClubs} fighting over ${land}, each starting with only its ${entry.venue || 'arena'}'s ${place}. `
      + `A state with several ${noun} is divided between them; one with none stays empty.`;
  }
  const fewer = Math.floor(sections / clubs), more = Math.ceil(sections / clubs);
  const share = sections === clubs ? '' : `; each club starts with ${fewer === more ? fewer : `${fewer} or ${more}`} of them`;
  // A country map cut to fewer clubs (src/engine/clubSplit.js): its land shared out again, so the sections per club
  // vary. Where the build drew a map for the country's top clubs alone (`builtCut`, scripts/build-domestic.mjs), that
  // many play on it, sharing the sections as on a full map, and a smaller count on a cut of it where that shares the
  // land better than a cut of the full map (mapFileId).
  const file = entry.cut ? mapFileId(entry.id) : null;
  if (entry.cut && file === entry.id) {
    return `${leaders} the top ${clubs} of ${entry.name}'s ${entry.baseClubs} clubs fighting over its ${sections} sections, drawn from its `
      + `administrative divisions for those ${clubs} alone${share}.`;
  }
  if (entry.cut && file !== entry.base) {
    return `${leaders} the top ${clubs} of ${entry.name}'s ${entry.baseClubs} clubs fighting over its ${sections} sections, drawn from its `
      + `administrative divisions for its top ${entry.builtCut}; each keeps its land there, and the land of the ${entry.builtCut - clubs} left out `
      + 'is shared among them, nearest first.';
  }
  if (entry.cut) {
    return `${leaders} the top ${clubs} of ${entry.name}'s ${entry.baseClubs} clubs fighting over its ${sections} sections drawn from its `
      + `administrative divisions; each keeps its own land, and the land of the ${entry.baseClubs - clubs} left out is shared among them, nearest first.`;
  }
  return `${leaders} ${clubs} clubs fighting over ${entry.name}, split into ${sections} sections drawn from its administrative divisions${share}.`;
}

const countryPreviewCache = new WeakMap();
/**
 * Step 1's static country card (the v4 form of the setup preview): a decoded country map's lands (engine/lands.js:
 * each club's starting sections as one piece, so no line runs between them), each in the pastel its starting club takes
 * at kick-off (engine/mapPalette.js: its own colour unless that looks like a neighbour's, DEC D18), over the
 * neighbouring land (`backdrop`: [{ id, d }], App's
 * `surroundings(map).shapes`). Framed on the map's opening focus, else on all sections, in the fitted 960×540 frame. A
 * land's `owner` is the club starting on it (null for none): a click on it previews that club. Pure; memoised per
 * decoded map, fitted paths and backdrop.
 * → { viewBox, sections: [{ id, d, fill, owner }] (one per land), backdrop: [{ id, d }] } | null
 */
export function countryMapPreview(domestic, backdrop = null) {
  const paths = domestic?.geo?.paths;
  if (!paths || !domestic.sectionNames) return null;
  const hit = countryPreviewCache.get(domestic);
  if (hit && hit.paths === paths && hit.backdrop === backdrop) return hit.value;
  // Section -> starting club id for every section (a club's whole starting group); home sections without startOwners.
  const starter = domestic.startOwners || Object.fromEntries((domestic.clubs || []).map(club => [club.homeSection, club.id]));
  const ids = Object.keys(domestic.sectionNames).filter(id => paths[id]?.d);
  if (!ids.length) return null;
  // A land is named by its home section, which its club starts on; it takes the colour the campaign map gives it.
  const clubs = Object.fromEntries((domestic.clubs || []).map(club => [club.id, club]));
  const { political } = domestic.geo.adj ? empirePalette({ own: starter, adj: domestic.geo.adj, teams: clubs,
    areaOf: id => domestic.geo.surfaceOf?.(id)?.area ?? 1, ranks: clubRanks(domestic.clubs) }) : { political: new Map() };
  const sections = domesticLands(domestic).map(({ id, d }) => Object.freeze({ id, d,
    fill: starter[id] ? political.get(starter[id]) || politicalFill(starter[id]) : V4.landNeutral, owner: starter[id] ?? null }));
  let box = domestic.focus && typeof domestic.geo.focusView === 'function' ? domestic.geo.focusView(domestic.focus) : null;
  if (!(box && box.w > 0 && box.h > 0)) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) {
      const b = paths[id].fullBounds || paths[id].bbox;
      if (!b) continue;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    }
    box = Number.isFinite(x0) && x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 960, h: 540 };
  }
  const pad = Math.max(box.w, box.h) * .04;
  const viewBox = [box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2].map(n => Number(n.toFixed(1))).join(' ');
  const shapes = Array.isArray(backdrop) ? backdrop.filter(shape => shape?.d).map(shape => Object.freeze({ id: shape.id, d: shape.d })) : [];
  const value = Object.freeze({ viewBox, sections: Object.freeze(sections), backdrop: Object.freeze(shapes) });
  countryPreviewCache.set(domestic, { paths, backdrop, value });
  return value;
}

const theatrePreviewCache = new WeakMap();
/**
 * Step 1's world card, the country card's counterpart for every world theatre: the opening board, each held
 * territory in its team's kick-off pastel (`palette`: the colours the campaign map gives that board, App's
 * setupBoardPalette, so no two neighbours look alike; DEC D18) over the land nobody holds. `countries` is the
 * chart's draw order ([{ id }]); a shape comes from `paths` (the display atlas, as WorldMap draws it), else `basePaths`
 * (the topology), both fitted. `own` is territory → team at kick-off (overseas territory included): a section's `owner`,
 * the team a click on it previews. The card frames `focus` (a fitted { x, y, w, h }) when given, else the main polygons
 * of `frameIds`, the teams' starting land. Pure; memoised per opening board, paths and focus.
 * → { viewBox, teams, sections: [{ id, d, fill, owner }], backdrop: [{ id, d }] } | null
 */
export function theatreMapPreview({ countries, paths = null, basePaths, palette = null, own, frameIds = [], focus = null } = {}) {
  if (!Array.isArray(countries) || !basePaths || !own) return null;
  const focusKey = focus ? [focus.x, focus.y, focus.w, focus.h].join(' ') : '';
  const hit = theatrePreviewCache.get(own);
  if (hit && hit.countries === countries && hit.paths === paths && hit.basePaths === basePaths && hit.palette === palette
    && hit.frameIds === frameIds && hit.focusKey === focusKey) return hit.value;
  const pathOf = id => paths?.[id] || basePaths[id];
  const sections = [], backdrop = [];
  for (const { id } of countries) {
    const d = pathOf(id)?.d;
    if (!d) continue;
    if (own[id]) sections.push(Object.freeze({ id, d, fill: palette?.political.get(own[id]) || politicalFill(own[id]), owner: own[id] }));
    else backdrop.push(Object.freeze({ id, d }));
  }
  if (!sections.length) return null;
  let box = focus && focus.w > 0 && focus.h > 0 ? focus : null;
  if (!box) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of frameIds) {
      const b = pathOf(id)?.bbox;
      if (!b) continue;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    }
    box = Number.isFinite(x0) && x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 960, h: 540 };
  }
  const pad = Math.max(box.w, box.h) * .04;
  const viewBox = [box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2].map(n => Number(n.toFixed(1))).join(' ');
  const value = Object.freeze({ viewBox, teams: new Set(Object.values(own)).size,
    sections: Object.freeze(sections), backdrop: Object.freeze(backdrop) });
  theatrePreviewCache.set(own, { countries, paths, basePaths, palette, frameIds, focusKey, value });
  return value;
}

/**
 * Sport card subtitle, derived from the sport's own club data so it never overstates the leagues. `clubsOnly`: the
 * chosen season has no nations (a basketball season's clubs: the NBA's, and from 1991/92 the EuroLeague's).
 */
export function sportNote(sport, { clubsOnly = false } = {}) {
  // Football fields only its strongest clubs, whatever a season holds.
  const clubs = sport.id === 'football' ? topClubs(sport.clubs || [], TOP_CLUBS) : sport.clubs || [];
  const leagues = [...new Set(clubs.map(club => club.league))];
  if (!clubs.length) return 'Nations';
  // A sport with clubs only (American football) has no nations to offer; basketball names its two leagues. College
  // football names its division and its word for its clubs (`clubLeague`, `clubNoun`): "138 FBS schools".
  if (sport.clubsOnly || clubsOnly) {
    if (sport.clubLeague && sport.clubNoun) return `${clubs.length} ${sport.clubLeague} ${sport.clubNoun}`;
    return leagues.length === 1 ? `${clubs.length} ${leagues[0]} clubs`
      : sport.id === 'basketball' && leagues.length === 2 ? `${leagues[0]} and ${leagues[1]} clubs` : `${clubs.length} clubs`;
  }
  if (leagues.length === 1) return `Nations · ${clubs.length} ${leagues[0]} clubs`;
  // Basketball names its two leagues, each on its own map: the NBA and the EuroLeague.
  if (sport.id === 'basketball' && leagues.length === 2) return `Nations · ${leagues[0]} and ${leagues[1]} clubs`;
  // An esport's clubs play in regions (`clubLeagues`), not leagues: "32 clubs from 6 regions".
  return `Nations · ${clubs.length} clubs from ${leagues.length} ${sport.clubLeagues ?? 'leagues'}`;
}

/**
 * Each sport card's note for its built-in season: `sportNote` of each sport, written out so the cards need no sport's
 * players but the chosen one's (every other sport's load only when it is played, sportData.js). A roster rebuild that
 * changes a club count fails npm test (scripts/sport-data.test.mjs) until this follows; the build scripts do not write it.
 * Rugby's card is two sports' (`cardSports`), so its note names both, uncounted, as basketball's names its two leagues.
 */
export const SPORT_NOTES = Object.freeze({
  football: 'Nations · 124 clubs from 26 leagues',
  'womens-football': 'Nations · 84 clubs from 6 leagues',
  basketball: 'Nations · NBA and EuroLeague clubs',
  'american-football': '32 NFL clubs',
  'college-football': '138 FBS schools',
  baseball: 'Nations · 30 MLB clubs',
  hockey: 'Nations · 32 NHL clubs',
  tennis: 'Nations',
  'womens-tennis': 'Nations',
  'rugby-union': 'Nations · European and NRL clubs',
  'rocket-league': 'Nations · 18 clubs from 6 regions',
  'counter-strike': 'Nations · 32 clubs from 6 regions',
  valorant: 'Nations',
  'league-of-legends': 'Nations · 32 clubs from 6 leagues',
});

/**
 * Board 03 tier (V1 L1969). The cut-offs (4 / 12 / 30) suit a field of Europe's 46 or more; a smaller field scales them
 * down, so the last of ten clubs reads "Long shot" rather than "Contender".
 */
export function tierOf(rank, field = Infinity) {
  const cut = limit => Math.min(limit, Math.ceil(field * limit / 46));
  return rank <= cut(4) ? 'Favourite' : rank <= cut(12) ? 'Contender' : rank <= cut(30) ? 'Outsider' : 'Long shot';
}

/** Board 03 front label (V1 L1971): a neighbour more than one strength point away is Stronger / Weaker. */
export function frontRelation(neighbourRating, ownRating) {
  const diff = (Number.isFinite(neighbourRating) ? neighbourRating : 0) - (Number.isFinite(ownRating) ? ownRating : 0);
  return diff > 1 ? { rel: 'Stronger', tone: 'loss' } : diff < -1 ? { rel: 'Weaker', tone: 'gain' } : { rel: 'Level', tone: 'even' };
}

/**
 * Board 03 "Fronts" (V1 L929-944). `picked.neighbours` is the optional list of team ids sharing a land border with the
 * picked team on the opening board; without it (no map geometry yet) the block is left out (`null`).
 * Rows: the four strongest neighbours, strongest first. `openLand`: the map has empty land between its territories
 * (an American league's), so a team without a land border reaches its rivals over that, not by sea.
 */
function frontsOf(picked, managerTeams, row, openLand = false) {
  if (!Array.isArray(picked.neighbours)) return null;
  const byId = new Map(managerTeams.map(team => [team.id, team]));
  const neighbours = [...new Set(picked.neighbours)].filter(id => id !== picked.id && byId.has(id)).map(id => byId.get(id));
  const rows = neighbours
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || String(a.name).localeCompare(String(b.name)))
    .slice(0, 4)
    .map(team => ({ ...row(team), ...frontRelation(team.rating, picked.rating) }));
  const count = neighbours.length;
  return { count, countText: `${count} land border${count === 1 ? '' : 's'}`, rows,
    emptyText: openLand ? 'No land borders — every war crosses open ground.' : 'No land borders — every war goes by sea.' };
}

/**
 * Effective rules (DEC D2, the same outcome as engine/turns.js `launchRules` for a known pacing): turn order applies to
 * one-by-one pacing only, and "You choose" to a manager under it (`canPick`). `draw` is the step-2 card; `stored` keeps
 * the raw values a hidden choice leaves behind, which launch normalises.
 */
export function rulesOf(setup = {}) {
  const pacing = valid(PACING_OPTIONS, setup.pacing, 'duel');
  const turnOrder = setup.turnOrder === 'round-robin' ? 'round-robin' : 'random';
  const targeting = setup.targeting === 'player' ? 'player' : 'compass';
  const applies = pacing === 'duel';
  const canPick = applies && setup.role === 'manager';
  const draw = applies ? turnOrder : pacing;
  const drawName = DRAW_NAMES[draw];
  return {
    pacing, pacingName: nameOf(PACING_OPTIONS, pacing, 'duel'), applies, canPick, draw, drawName,
    turnOrder: applies ? turnOrder : 'random', targeting: canPick ? targeting : 'compass',
    targetingHelp: TARGETING_CARDS.find(card => card.value === (canPick ? targeting : 'compass')).body,
    stored: { turnOrder, targeting },
    note: applies ? '' : `${drawName} pairs every match itself.`,
    summary: drawName,
  };
}

function bestPlayers(sport, team, clubLayer, setup) {
  if (Array.isArray(team.players)) return team.players.slice(0, 5);
  // Competitive starting ratings rescale every roster; raw source ratings would contradict the shown strength.
  if (setup.rosterPreset === 'competitive' && sport.id === 'basketball') return [];
  const raw = clubLayer ? clubIndex(sport).get(team.id)?.squad : sport.rosters?.[team.id]?.[2];
  if (!Array.isArray(raw)) return [];
  return raw.map(([name, pos, rating]) => ({ name, pos, rating }))
    .filter(player => Number.isFinite(player.rating))
    .sort((a, b) => b.rating - a.rating || String(a.name).localeCompare(String(b.name)))
    .slice(0, 5);
}

function teamIdentity(sport, id, clubLayer) {
  if (clubLayer) {
    const club = clubIndex(sport).get(id);
    return { code: club?.code || String(id).slice(0, 3).toUpperCase(), group: club?.league || '', isClub: true, flagId: null };
  }
  // As the sport plays it: the United Kingdom is Great Britain (GBR, the Union Jack) outside football.
  const nation = nationIdentity(id, sport);
  return { code: nation?.code || String(id), group: NATIONS[id]?.[2] || '', isClub: false, flagId: nation?.flagId ?? null };
}

const NO_ROWS = Object.freeze([]);
// What step 1 shows for a chosen data set that has not loaded: no clubs counted, no matches or length estimated.
const PENDING_PREVIEW = Object.freeze({ matches: '–', duration: '–' });
/**
 * The sport card's note while its chosen season loads: what the season fields, uncounted ("Nations", or for a season
 * or sport with clubs only, "Clubs", college football's "Schools"), where `sportNote` counts the loaded season's clubs.
 */
const pendingNote = (sport, dataSet) => (sport.clubsOnly || (dataSet != null && !setHasNations(dataSet))
  ? (sport.clubNoun ? sport.clubNoun[0].toUpperCase() + sport.clubNoun.slice(1) : 'Clubs') : 'Nations');

/** Strongest first, then by name: the order of the Favourites list and the suggested team's tie-break. */
const byRating = (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || String(a.name).localeCompare(String(b.name));

/**
 * The team a manager plays when none is picked: the favourite, the strongest in the theatre, for a long first campaign
 * with decisions to make. Shared by the wizard (shown as suggested) and App's launch, so both name the same team.
 * `managerTeams` is App's `setupTeams()` list → an id, or null for an empty list.
 */
export function suggestedTeamId(managerTeams = []) {
  return Array.isArray(managerTeams) && managerTeams.length ? managerTeams.slice().sort(byRating)[0].id : null;
}

/**
 * The wizard model. `ctx.managerTeams` is App's `setupTeams()` list: [{ id, name, rating }] sorted by name
 * (optional extras: `code`, `isClub`, `meta`, `players: [{ pos, name, rating }]`, `neighbours: [teamId]`).
 * `ctx.domestic` is App's load state of the chosen country map ({ state: idle | loading | ready | error, message });
 * `ctx.launching` is true while App prepares a country campaign after Launch. `ctx.season` is App's `seasonStatus()`:
 * the listed data sets and the chosen one's load state ({ sets, state, message, sport }), `sport` once it has loaded.
 * A manager with no team picked has the suggested one (suggestedTeamId) unless `ctx.suggest` is false ("Another team"
 * after a defeat waits for a pick). `ctx.peek` is a team id clicked on step 1's map: `peek` is its card, or null.
 */
export function buildSetupModel(setup = {}, ctx = {}) {
  const managerTeams = Array.isArray(ctx.managerTeams) ? ctx.managerTeams : [];
  const sportId = getSport(setup.sport).id;
  // A chosen data set plays with its own nations and clubs once it has loaded; a basketball season with clubs only, and
  // FIFA 05 and FIFA 06 with nations only.
  const dataSet = setup.dataSet != null && setSportOf(setup.dataSet) === sportId
    && setHasLayer(setup.dataSet, setup.layer === 'clubs' ? 'clubs' : 'nations') ? setup.dataSet : null;
  const seasonCtx = ctx.season || {};
  const sport = dataSet != null && seasonCtx.sport?.dataSet === dataSet ? seasonCtx.sport : getSport(setup.sport);
  // Until then no figure from the built-in season stands in for the set's.
  const pending = dataSet != null && sport.dataSet !== dataSet;
  const clubLayer = setup.layer === 'clubs' && !sport.nationsOnly;
  const noun = clubLayer ? 'club' : 'nation';
  const nouns = `${noun}s`;
  const ownScopes = pending ? pendingTheatres(sport, clubLayer, setup.clubScope) : theatreOptions(sport, clubLayer);
  // Rugby's clubs list union's European clubs and rugby league's NRL, whichever of the two is set up.
  const scopes = clubLayer ? cardTheatres(sport, ownScopes) : ownScopes;
  // One country's own top clubs: football clubs only, listed after the leagues.
  const domesticOn = domesticOffered(sport, clubLayer, dataSet);
  const domesticScopes = domesticOn ? domesticTheatres(dataSet) : NO_ROWS;
  // A chosen country (football), or the map a sport's clubs play on (basketball: the NBA's USA and Canada).
  const chosenMap = clubLayer && isDomesticScope(setup.clubScope) ? domesticEntry(setup.clubScope) : null;
  const country = chosenMap && (chosenMap.sport ? chosenMap.sport === sport.id : domesticOn) ? chosenMap : null;
  // Changing sport can leave another sport's theatre in the saved setup; same fallback as startCampaign. A nation
  // theatre the sport does not offer gives way to its heartland (`nationTheatre`); while a season loads, every theatre
  // is listed, the choice with it.
  const chosenScope = clubLayer ? setup.clubScope : pending ? setup.scope : nationTheatre(sport, setup.scope).id;
  const activeScope = scopes.find(scope => scope.id === chosenScope) || scopes[0];
  const scopeId = country ? setup.clubScope : activeScope.id;
  // One country's own map (not a map of Europe or a league's): how many of its clubs play can be chosen, from two to all
  // of them, the map cut for them (src/engine/clubSplit.js). The dropdown names the country by its full map.
  const fullMap = country && !country.sport && !country.theatre && !country.league && !country.countries ? fullMapOf(country) : null;
  const clubCount = fullMap && fullMap.clubs > SPLIT_MIN_CLUBS
    ? { value: country.clubs, min: SPLIT_MIN_CLUBS, max: fullMap.clubs, cut: !!country.cut } : null;
  const scopeName = country ? domesticLabel(setup.clubScope) : activeScope.label;
  const count = country ? country.clubs : activeScope.count;
  const preview = pending ? PENDING_PREVIEW : campaignPreview(count, sport, setup);
  const rules = rulesOf(setup);
  const showMatches = showMatchesOf(setup);
  // The Season choice lists only the seasons that field the teams chosen: on Clubs, no FIFA 05; on Nations, no NBA season.
  const seasonSets = Array.isArray(seasonCtx.sets)
    ? seasonCtx.sets.filter(set => setSportOf(set.id) === sportId && setHasLayer(set.id, clubLayer ? 'clubs' : 'nations')) : NO_ROWS;
  const seasonRows = seasonOptions(seasonSets, dataSet, sport);
  const chosenSeason = seasonRows.find(row => row.checked && row.id != null) || null;
  // Summaries use the label: the "*" footnote is only drawn under the theatre list in step 1.
  const campaignSummary = `${sport.name} · ${clubLayer ? 'Clubs' : 'Nations'} · ${scopeName}${chosenSeason?.season ? ` · ${chosenSeason.season}` : ''}`;
  const launching = !!ctx.launching;
  const countryState = country && ['loading', 'ready', 'error'].includes(ctx.domestic?.state) ? ctx.domestic.state : 'idle';
  const countryWaits = countryState === 'loading' || countryState === 'error';
  // A chosen set is ready once its sport is here; a failed load stays failed until Retry.
  const seasonState = dataSet == null ? 'idle' : !pending ? 'ready' : seasonCtx.state === 'error' ? 'error' : 'loading';
  const seasonWaits = pending;
  // Messages name a season by its years too ("Loading the 1979/80 season…").
  const setName = chosenSeason?.season || dataSet;
  const setLoading = dataSet != null ? `Loading the ${setName} season…` : '';
  const setFailed = dataSet != null ? `The ${setName} season could not be loaded.` : '';
  // A sport picked before its players have loaded (App's `sportLoad`, src/sports/sportData.js): its card shows as picked
  // while setup keeps the sport it had, and the steps after this one and Launch wait for it.
  const sportLoad = ctx.sportLoad?.id != null && ctx.sportLoad.id !== sportId ? ctx.sportLoad : null;
  const sportPick = sportLoad ? getSport(sportLoad.id) : sport;
  const sportFailed = sportLoad?.state === 'error';
  const sportWait = !sportLoad ? '' : sportFailed ? sportLoad.message || `${sportPick.name} could not be loaded.` : `Loading ${sportPick.name}…`;

  const ranked = managerTeams.slice().sort(byRating);
  const rankOf = new Map(ranked.map((team, index) => [team.id, index + 1]));
  const field = managerTeams.length;
  const row = team => {
    const identity = teamIdentity(sport, team.id, clubLayer);
    const rank = rankOf.get(team.id);
    return {
      id: team.id, name: team.name, code: team.code || identity.code, isClub: team.isClub ?? identity.isClub,
      // The flag a nation flies (Great Britain's is not its shape's); none for a club.
      flagId: team.flagId ?? identity.flagId,
      rating: team.rating, ratingText: Number.isFinite(team.rating) ? team.rating.toFixed(1) : '–', rank,
    };
  };
  const teams = managerTeams.map(row);
  const role = setup.role === 'manager' ? 'manager' : 'spectator';
  const chosenTeam = managerTeams.find(team => team.id === setup.managedTeamId) || null;
  // No pick yet: the suggested team stands in (checked, described and launched) until the player picks another.
  const suggestion = role === 'manager' && !chosenTeam && ctx.suggest !== false && ranked.length ? ranked[0] : null;
  const picked = chosenTeam || suggestion;
  // A team's card: who it is, its rank and tier in the field, and its best players. Step 3's selected team adds its
  // fronts; step 1's map preview (a click on the team's land) shows the card alone.
  const card = team => {
    const identity = teamIdentity(sport, team.id, clubLayer);
    const rank = rankOf.get(team.id);
    return {
      ...row(team),
      meta: team.meta || [identity.group || country?.name, `${sport.name} ${noun}`].filter(Boolean).join(' · '),
      rankText: `${rank} / ${field}`, tier: tierOf(rank, field),
      players: bestPlayers(sport, team, clubLayer, setup).map(player => ({
        ...player, ratingText: String(Math.round(player.rating)), tier: ratingTierOf(player.rating),
      })),
    };
  };
  const managed = role === 'manager' && picked ? {
    ...card(picked), suggested: !!suggestion,
    // The American leagues' maps have empty land between clubs; a map of Europe (football's, the EuroLeague's) has none.
    fronts: frontsOf(picked, managerTeams, row, Boolean(country?.league && !country.theatre && !country.countries)),
  } : null;
  // `ctx.peek`: the team whose land was clicked on step 1's map. A team the field no longer holds previews nothing.
  const peekTeam = ctx.peek != null ? managerTeams.find(team => team.id === ctx.peek) : null;
  const favourites = ranked.slice(0, 5).map(row);
  const teamChosen = role !== 'manager' || !!picked;
  // A country campaign also waits for its map (and never launches twice while App prepares it), a data set for its file.
  const canLaunch = teamChosen && !countryWaits && !seasonWaits && !launching && !sportLoad;
  const mapLoading = country ? `Loading the map of ${country.name}…` : '';
  const mapFailed = country ? `The map of ${country.name} could not be loaded.` : '';
  const launchNote = sportLoad ? sportWait
    : launching ? `Preparing the map of ${country?.name || 'the country'}…`
    : countryState === 'loading' ? mapLoading
      : countryState === 'error' ? mapFailed
        : seasonState === 'loading' ? setLoading
          : seasonState === 'error' ? setFailed
            : teamChosen ? '' : `Choose a ${noun} to manage`;

  return {
    sport: { id: sport.id, name: sport.name },
    // The chosen set's card counts its own clubs.
    // One card per sport, but Rugby's two (`cardOf`): its note names both, whichever is set up.
    sports: CARD_LIST.map(item => ({ id: item.id, name: item.name,
      note: item.id !== sport.id || cardSports(item.id).length > 1 ? SPORT_NOTES[item.id] : pending ? pendingNote(sport, dataSet)
        : sportNote(sport, { clubsOnly: dataSet != null && !setHasNations(dataSet) }),
      selected: item.id === cardOf(sportPick.id), busy: !!sportLoad && !sportFailed && item.id === cardOf(sportPick.id) })),
    // The card the cards show as picked (rugby league's is Rugby's), and the wait for a sport picked before its players
    // loaded (null for none).
    sportPick: cardOf(sportPick.id),
    sportLoad: sportLoad ? { id: sportPick.id, name: sportPick.name, state: sportFailed ? 'error' : 'loading', note: sportWait } : null,
    season: {
      id: dataSet, options: seasonRows, state: seasonState, note: SEASON_NOTES[sportId] || '', loading: setLoading,
      message: seasonState === 'error' ? (seasonCtx.message || setFailed) : '',
      // The chosen season's credit, shown as text under the choice (docs/design/hockey.md, "Credits"): known from the
      // listing, so it shows while the season loads.
      credit: chosenSeason?.credit || '',
    },
    layer: clubLayer ? 'clubs' : 'nations', clubLayer, noun, nouns,
    // A sport with clubs only names its league ('NFL'): the Nations choice is off. Rugby league's is on: Rugby's nations
    // are union's (App's `cardPick`).
    clubsOnly: sport.clubsOnly && !sport.card ? sport.clubLeague ?? [...new Set(sport.clubs.map(club => club.league))].join(' and ') : null,
    clubsNoun: sport.clubNoun ?? 'clubs',
    // A sport with nations only (tennis) has no clubs: the Clubs choice is off.
    nationsOnly: !!sport.nationsOnly,
    // `scopes` stays the league / region rows; countries are their own group (`domesticScopes`) after them.
    scopes, scopeId, scopeName, scopeKey: clubLayer ? 'clubScope' : 'scope',
    theatreNotes: scopes.filter(scope => scope.note),
    domesticScopes, leagueGroup: LEAGUE_GROUP, domesticGroup: DOMESTIC_GROUP,
    // The chosen country's full map, as the dropdown lists it ('domestic:724' for Spain cut to 20 clubs), and the number
    // of its clubs that play (null for any other theatre).
    countryScopeId: fullMap ? `domestic:${fullMap.id}` : null, clubCount,
    country: country ? { id: country.id, name: country.name, clubs: country.clubs, sections: country.sections ?? country.clubs, countries: country.countries ?? null,
      cut: country.cut ?? null } : null,
    // A basketball season's own strongest clubs lead its map, named once it has loaded. A season's map with only some of
    // its clubs (women's football's: Europe's, the NWSL's) names its own, and an earlier season's country map those its
    // decoded map holds (App's domesticStatus `top`).
    countryNote: !country ? '' : domesticDescription(country.season || country.cut ? { ...country, top: ctx.domestic?.top ?? [] }
      : dataSet == null || (country.top && country.seasons?.includes(dataSet)) ? country
        : { ...country, top: pending ? [] : strongestClubs(sport, country) }),
    countryState, countryMessage: countryState === 'error' ? (ctx.domestic?.message || mapFailed) : '',
    mapLoading, launching,
    // Step 3's team list is empty until a country's map decodes.
    teamsEmpty: countryState === 'loading' ? mapLoading : countryState === 'error' ? mapFailed
      : seasonState === 'loading' ? setLoading : seasonState === 'error' ? setFailed : `No ${nouns} in this theatre.`,
    count, preview,
    stats: [
      { id: 'teams', label: clubLayer ? 'Clubs' : 'Nations', value: pending ? '–' : String(count) },
      { id: 'matches', label: 'Matches', value: preview.matches },
      { id: 'length', label: 'Length', value: preview.duration.replace(' at 1× autoplay', ''), small: true },
    ],
    status: pending ? (seasonState === 'error' ? setFailed : setLoading)
      : `${count} ${nouns} · ${preview.matches} ${preview.matches === '1' ? 'match' : 'matches'} · ${preview.duration}`,
    estimateNote: estimateNote(showMatches, setup.role),
    campaignSummary,
    rules,
    showMatches, showMatchesHelp: SHOW_MATCH_HELP[showMatches],
    uncertainty: valid(UNCERTAINTY_OPTIONS, setup.uncertainty, 'balanced'),
    finale: valid(FINALE_OPTIONS, setup.finale, 'single'),
    acquisitionPolicy: valid(RECRUITMENT_OPTIONS, setup.acquisitionPolicy, 'highest-rated'),
    rosterPreset: valid(ROSTER_OPTIONS, setup.rosterPreset, 'authentic'),
    homeAdvantage: valid(HOME_OPTIONS, setup.homeAdvantage, 'off'),
    moreRules: moreRulesSummary(setup),
    role, teams, field, managed, managedId: role === 'manager' ? picked?.id ?? null : null, favourites, canLaunch,
    peek: peekTeam ? card(peekTeam) : null,
    // Spectators pick no team, so their step-3 heading names what they do choose.
    roleTitle: role === 'manager' ? `Choose your ${noun}` : 'Choose your role',
    stepSummaries: {
      1: campaignSummary,
      2: rules.summary,
      3: role === 'manager' ? (picked ? `Manager · ${picked.name}` : 'Manager') : 'Spectator',
    },
    launchNote,
  };
}

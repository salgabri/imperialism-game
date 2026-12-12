// Owner: WP-SQUAD (see PLAN.md §4). Squad view-models (PLAN §3.6, C§16, DEC D8/D9).
// Pure: no window/document/timers/RNG; tolerates missing teams, history, stats and baseEff.
import { isGridironSport, isTennisSport, selectLineup, teamSportId } from '../data/teams.js';
import { estimateReason, estimateTitle, isEstimated } from '../data/estimates.js';
import { footballProfile } from '../sports/football.js';
import { basketballProfile } from '../sports/basketball.js';
import { americanFootballProfile } from '../sports/americanFootball.js';
import { baseballProfile } from '../sports/baseball.js';
import { hockeyProfile } from '../sports/hockey.js';
import { tennisProfile } from '../sports/tennis.js';
import { rugbyLeagueProfile } from '../sports/rugbyLeague.js';
import { rugbyUnionProfile } from '../sports/rugbyUnion.js';
import { rocketLeagueProfile } from '../sports/rocketLeague.js';
import { counterStrikeProfile } from '../sports/counterStrike.js';
import { valorantProfile } from '../sports/valorant.js';
import { leagueOfLegendsProfile } from '../sports/leagueOfLegends.js';
import { getSport, SPORTS } from '../sports/index.js';
import { historyRound, memo, plainSourceOf, ratingTier, roman, shortName, signedDelta, teamChip } from './format.js';

/** Position order for the table, groups and formation fill (C§5.7; basketball C§17). Unknown codes sort last. */
const POSITION_ORDER = { GK: 0, DF: 1, MF: 2, FW: 3, PG: 0, SG: 1, SF: 2, PF: 3, C: 4,
  QB: 0, RB: 1, WR: 2, TE: 3, OL: 4, DL: 5, LB: 6, CB: 7, S: 8, K: 9 };
/** Group-header copy (C§5.3; DEC misc for basketball: Guards / Forwards / Centres). */
const GROUPS = {
  GK: 'Goalkeeper', DF: 'Defence', MF: 'Midfield', FW: 'Attack',
  PG: 'Guards', SG: 'Guards', SF: 'Forwards', PF: 'Forwards', C: 'Centres',
  QB: 'Quarterback', RB: 'Running back', WR: 'Receivers', TE: 'Receivers', OL: 'Offensive line',
  DL: 'Defensive line', LB: 'Linebackers', CB: 'Secondary', S: 'Secondary', K: 'Kicker',
};
/**
 * A sport whose codes clash with another's has its own order and groups: baseball's catcher shares basketball's 'C'.
 * The batting order's positions first (catcher, infield, outfield, designated hitter), then the pitchers.
 */
const SPORT_ORDER = { baseball: { C: 0, '1B': 1, '2B': 2, '3B': 3, SS: 4, LF: 5, CF: 6, RF: 7, DH: 8, SP: 9, RP: 10 },
  // Ice hockey's centre shares it too: the forwards, then the defence and the goalie.
  hockey: { C: 0, LW: 1, RW: 2, D: 3, G: 4 },
  // A Davis Cup (or Billie Jean King Cup) team: the singles, then the doubles.
  tennis: { SGL: 0, DBL: 1 },
  'womens-tennis': { SGL: 0, DBL: 1 },
  // Rugby league numbers its thirteen from the back: the fullback, the outside backs, the halves, then the pack.
  'rugby-league': { FB: 0, WG: 1, CE: 2, FE: 3, HB: 4, PR: 5, HK: 6, SR: 7, LK: 8 },
  // Rugby union numbers its fifteen from the front: the front row, the locks, the back row, the halves, then the backs.
  'rugby-union': { PR: 0, HK: 1, LK: 2, FL: 3, N8: 4, SH: 5, FH: 6, CE: 7, WG: 8, FB: 9 },
  // Rocket League's three have no positions, nor Counter-Strike's five or Valorant's.
  'rocket-league': { PLR: 0 },
  'counter-strike': { PLR: 0 },
  valorant: { PLR: 0 },
  // League of Legends' roles, from the top lane down the map to the support.
  'league-of-legends': { TOP: 0, JGL: 1, MID: 2, BOT: 3, SUP: 4 } };
const SPORT_GROUPS = {
  baseball: { C: 'Catcher', '1B': 'Infield', '2B': 'Infield', '3B': 'Infield', SS: 'Infield', LF: 'Outfield', CF: 'Outfield',
    RF: 'Outfield', DH: 'Designated hitter', SP: 'Starting pitcher', RP: 'Bullpen' },
  hockey: { C: 'Centres', LW: 'Wings', RW: 'Wings', D: 'Defence', G: 'Goalie' },
  tennis: { SGL: 'Singles', DBL: 'Doubles' },
  'womens-tennis': { SGL: 'Singles', DBL: 'Doubles' },
  'rugby-league': { FB: 'Outside backs', WG: 'Outside backs', CE: 'Outside backs', FE: 'Halves', HB: 'Halves', PR: 'Front row',
    HK: 'Front row', SR: 'Back row', LK: 'Back row' },
  'rugby-union': { PR: 'Front row', HK: 'Front row', LK: 'Second row', FL: 'Back row', N8: 'Back row', SH: 'Halves', FH: 'Halves',
    CE: 'Centres', WG: 'Back three', FB: 'Back three' },
  'rocket-league': { PLR: 'Players' },
  'counter-strike': { PLR: 'Players' },
  valorant: { PLR: 'Players' },
  'league-of-legends': { TOP: 'Top', JGL: 'Jungle', MID: 'Mid', BOT: 'Bot', SUP: 'Support' },
};
/**
 * Formation slots in % of the pitch box (C§7.4, design V442), the basketball half court (C§17), the American football
 * field (the offence driving up from below the line of scrimmage, the nickel defence above it, the kicker aside) and
 * the baseball diamond.
 */
const SLOTS = {
  football: {
    GK: [[50, 88]],
    DF: [[13, 69], [37, 72], [63, 72], [87, 69]],
    MF: [[13, 44], [37, 47], [63, 47], [87, 44]],
    FW: [[36, 20], [64, 20]],
  },
  basketball: { PG: [[50, 82]], SG: [[20, 62]], SF: [[80, 62]], PF: [[30, 30]], C: [[70, 30]] },
  'american-football': {
    OL: [[50, 60], [37, 63], [63, 63], [24, 60], [76, 60]],
    WR: [[8, 58], [92, 58], [16, 68]],
    TE: [[88, 70]], QB: [[50, 74]], RB: [[50, 87]], K: [[88, 90]],
    DL: [[37, 41], [63, 41], [24, 44], [76, 44]],
    LB: [[38, 29], [62, 29]],
    CB: [[8, 40], [92, 40], [18, 30]],
    S: [[30, 13], [70, 13]],
  },
  // Home plate at the foot of the box, the infield diamond above it, the outfield beyond; the designated hitter on
  // deck and the bullpen beyond the right-field line.
  baseball: {
    C: [[50, 89]], SP: [[50, 62]], '1B': [[70, 58]], '2B': [[61, 42]], SS: [[39, 42]], '3B': [[30, 58]],
    LF: [[22, 30]], CF: [[50, 21]], RF: [[78, 30]], DH: [[16, 86]], RP: [[91, 50], [91, 68], [91, 86]],
  },
  // The goalie in his crease at the foot of the box, the three defence pairs below the blue line, the first furthest
  // forward, and the four forward lines above it, the first line at the top.
  hockey: {
    G: [[50, 91]],
    D: [[32, 63], [68, 63], [32, 73], [68, 73], [32, 83], [68, 83]],
    C: [[50, 9], [50, 21], [50, 33], [50, 45]],
    LW: [[17, 9], [17, 21], [17, 33], [17, 45]],
    RW: [[83, 9], [83, 21], [83, 33], [83, 45]],
  },
  // Tennis: the No. 1 and No. 2 at the near baseline, the doubles pair in the far half, across the net.
  tennis: { SGL: [[30, 82], [70, 82]], DBL: [[30, 22], [70, 22]] },
  'womens-tennis': { SGL: [[30, 82], [70, 82]], DBL: [[30, 22], [70, 22]] },
  // The pack up front, attacking the try line at the top: the front row, the back row behind it, then the halves, the
  // centres and wings across the field and the fullback at the back. Each position's best starts; the rest of the 17 sit
  // on the interchange bench along the foot of the box.
  'rugby-league': {
    PR: [[31, 15], [69, 15], [39, 92], [61, 92]], HK: [[50, 15], [17, 92]], SR: [[19, 31], [81, 31]], LK: [[50, 32], [83, 92]],
    HB: [[38, 47]], FE: [[62, 47]], CE: [[28, 60], [72, 60]], WG: [[8, 64], [92, 64]], FB: [[50, 74]],
  },
  // Rugby union's pack up front, attacking the try line at the top: the front row, the locks behind it and the back row
  // on its flanks and at its base, then the halves, the centres and wings across the field and the fullback at the back.
  // The eight replacements sit along the foot of the box in their numbers' order (16 to 23).
  'rugby-union': {
    PR: [[31, 13], [69, 13], [21, 92], [33, 92]], HK: [[50, 13], [9, 92]], LK: [[40, 24], [60, 24], [45, 92]], FL: [[19, 29], [81, 29], [57, 92]],
    N8: [[50, 35]], SH: [[40, 46], [69, 92]], FH: [[62, 49], [81, 92]], CE: [[30, 59], [70, 59], [93, 92]], WG: [[8, 64], [92, 64]],
    FB: [[50, 75]],
  },
  // Rocket League's rotation, attacking the goal at the top: the best player up front as first man, the others behind him.
  'rocket-league': { PLR: [[50, 28], [27, 60], [73, 60]] },
  // Counter-Strike's five holding a map as its defenders do: two at the A site, one in mid, two at the B site, the best
  // player first.
  'counter-strike': { PLR: [[50, 44], [20, 22], [80, 22], [31, 40], [69, 40]] },
  // Valorant's five taking a map's lanes, attacking the two sites at the top: two on each site's lane and one through the
  // middle.
  valorant: { PLR: [[20, 42], [32, 56], [50, 36], [68, 56], [80, 42]] },
  // League of Legends' five where the game begins, the team's base in the corner at the foot: the top laner up the left
  // lane, the jungler between the lanes, the mid laner on the diagonal, the bot laner and the support along the bottom.
  'league-of-legends': { TOP: [[12, 26]], JGL: [[32, 52]], MID: [[50, 50]], BOT: [[74, 86]], SUP: [[86, 76]] },
};
// College football fields the NFL's lineup on the same field.
SLOTS['college-football'] = SLOTS['american-football'];
/** Squad-screen copy per sport: the box the lineup is drawn on and its names. */
const LAYOUTS = {
  football: { layout: 'pitch', viewLabel: 'Pitch' },
  'womens-football': { layout: 'pitch', viewLabel: 'Pitch' },
  basketball: { layout: 'court', viewLabel: 'Court' },
  'american-football': { layout: 'field', viewLabel: 'Field' },
  'college-football': { layout: 'field', viewLabel: 'Field' },
  baseball: { layout: 'diamond', viewLabel: 'Diamond' },
  hockey: { layout: 'rink', viewLabel: 'Rink' },
  tennis: { layout: 'tennis', viewLabel: 'Court' },
  'womens-tennis': { layout: 'tennis', viewLabel: 'Court' },
  'rugby-league': { layout: 'rugby', viewLabel: 'Field' },
  'rugby-union': { layout: 'rugby', viewLabel: 'Field' },
  'rocket-league': { layout: 'arena', viewLabel: 'Arena' },
  // Not "Map": the campaign's own Map tab sits beside the squad screen's tabs.
  'counter-strike': { layout: 'site', viewLabel: 'Sites' },
  valorant: { layout: 'spike', viewLabel: 'Sites' },
  'league-of-legends': { layout: 'rift', viewLabel: 'Lanes' },
};
const BACK_LABELS = { map: 'Back to map', ledger: 'Back to standings', chronicle: 'Back to history', match: 'Back to match' };

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const finite = value => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : null);

function byPosition(position, sportId) {
  const order = SPORT_ORDER[sportId] || POSITION_ORDER;
  return player => order[position(player)] ?? 99;
}

/** Stable sort by position order, then base rating descending (design `byPos`, C§5.7). */
function sortByPosition(players, position, sportId) {
  const order = byPosition(position, sportId);
  return players.slice().sort((a, b) => order(a) - order(b) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
}

/**
 * `EA FC 26` / `FM 26` / `CM 01/02`: the edition (DEC misc, C§15 #1), without the words on how its ratings were made
 * ("1971/72 national team", not "…, computed": plainSourceOf); `—` without source data.
 */
export function sourceLabel(player) {
  const info = player?.sourceInfo;
  if (!info) return '—';
  const short = info.source === 'ea-fc' ? 'EA FC' : info.source === 'football-manager' ? 'FM' : info.source === 'cm0102' ? 'CM 01/02' : info.source === 'swos' ? 'SWOS' : '';
  const edition = plainSourceOf(info.edition);
  if (edition) return /^\d+$/.test(edition) && short ? `${short} ${edition}` : edition;
  return short || '—';
}

/**
 * The roster evidence PlayerRow exposed (sourced rosters): edition, database version and snapshot, the raw rating on
 * its own scale and the conversion from the database's current ability, joined by " · "; '' without source data. A
 * Championship Manager rating is the CM 01/02 Update Team's own assessment, so the title names them.
 */
export function sourceTitle(player) {
  const info = player?.sourceInfo;
  if (!info) return '';
  const cm = info.source === 'cm0102';
  // Sensible World of Soccer rates a price step, not an ability (src/data/swosPlayers.js).
  const swos = info.source === 'swos';
  // A computed World Cup or women's Olympic player's date is the team's Elo's, the day after the final, and a computed
  // national-team or women's squad-season player's the team's Elo's of the season's day, not a database's
  // (scripts/lib/world-cup-seasons.mjs, national-team-seasons.mjs, womens-tournament-seasons.mjs, womens-squad-seasons.mjs).
  const worldCup = ['world-cup', 'wikidata', 'olympics', 'squads'].includes(info.source);
  const name = info.source === 'ea-fc' ? 'EA FC' : cm ? 'CM 01/02' : swos ? 'SWOS' : 'Football Manager';
  const edition = plainSourceOf(info.edition);
  const label = edition ? (/^\d+$/.test(edition) ? `${name} ${edition}` : edition) : name;
  if (info.source === 'estimate') return estimateTitle(player);
  const raw = Number.isFinite(info.rawRating)
    ? `Source rating ${info.rawRating}${Number.isFinite(info.rawScale) ? `/${info.rawScale}` : info.rawScale ? ` (${info.rawScale} scale)` : ''}`
    : null;
  return [label, cm && (info.provider || 'CM 01/02 Update Team'), swos && (info.provider || 'Sensible Software'),
    info.version && `Database ${info.version}`,
    info.snapshotDate && (worldCup ? `Team Elo ${info.teamElo} on ${info.snapshotDate}` : `Database snapshot ${info.snapshotDate}`), raw,
    info.conversion && `Game rating converted from ${swos ? 'SWOS\'s price step' : `${cm ? 'CM' : 'Football Manager'} current ability`}: ${info.conversion}`]
    .filter(Boolean).join(' · ');
}

/** The player's page on the source database (sofifa / FM), http(s) only; null otherwise. */
export function sourceUrl(player) {
  const url = player?.sourceInfo?.url;
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null;
}

/** The C1 segment count: clamp((v − 60)/35·100, 4, 100) rounded to 0.1, then /10 rounded (C§8). */
export function profileSegments(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return 0;
  const width = Math.max(4, Math.min(100, (v - 60) / 35 * 100));
  return Math.round(Number(width.toFixed(1)) / 10);
}

/**
 * Attack / Defence / Goalkeeping (football), Offence / Defence (basketball), Offence / Defence / Kicking (American
 * football), Batting / Pitching / Fielding (baseball), Attack / Defence / Goaltending (ice hockey), Singles / Doubles
 * (tennis), Backs / Halves / Forwards (both rugby codes) or Team / Best player (the esports) from the sports engines' profiles
 * of the lineup (ED§4c;
 * no match-day offset), with the C1 segment count.
 */
export function strengthProfile(lineup, sportId) {
  const rows = sportId === 'basketball'
    ? (({ offence, defence }) => [['offence', 'Offence', offence], ['defence', 'Defence', defence]])(basketballProfile(lineup))
    : isGridironSport(sportId)
      ? (({ offence, defence, kicking }) => [['offence', 'Offence', offence], ['defence', 'Defence', defence], ['kicking', 'Kicking', kicking]])(americanFootballProfile(lineup))
      : sportId === 'baseball'
        ? (({ batting, pitching, fielding }) => [['batting', 'Batting', batting], ['pitching', 'Pitching', pitching], ['fielding', 'Fielding', fielding]])(baseballProfile(lineup))
        : sportId === 'hockey'
          ? (({ attack, defence, goaltending }) => [['attack', 'Attack', attack], ['defence', 'Defence', defence], ['goaltending', 'Goaltending', goaltending]])(hockeyProfile(lineup))
          : isTennisSport(sportId)
            ? (({ singles, doubles }) => [['singles', 'Singles', singles], ['doubles', 'Doubles', doubles]])(tennisProfile(lineup))
          : sportId === 'rugby-league' || sportId === 'rugby-union'
            ? (({ backs, halves, forwards }) => [['backs', 'Backs', backs], ['halves', 'Halves', halves], ['forwards', 'Forwards', forwards]])((sportId === 'rugby-union' ? rugbyUnionProfile : rugbyLeagueProfile)(lineup))
          : sportId === 'rocket-league'
            ? (({ team, best }) => [['team', 'Team', team], ['best', 'Best player', best]])(rocketLeagueProfile(lineup))
          : sportId === 'counter-strike'
            ? (({ team, best }) => [['team', 'Team', team], ['best', 'Best player', best]])(counterStrikeProfile(lineup))
          : sportId === 'valorant'
            ? (({ team, best }) => [['team', 'Team', team], ['best', 'Best player', best]])(valorantProfile(lineup))
          : sportId === 'league-of-legends'
            ? (({ team, best }) => [['team', 'Team', team], ['best', 'Best player', best]])(leagueOfLegendsProfile(lineup))
          : (({ attack, defence, keeper }) => [['attack', 'Attack', attack], ['defence', 'Defence', defence], ['goalkeeping', 'Goalkeeping', keeper]])(footballProfile(lineup));
  return rows.map(([key, label, value]) => {
    const raw = Number.isFinite(Number(value)) ? Number(value) : 0;
    return { key, label, value: raw.toFixed(1), raw: Math.round(raw * 10) / 10, segments: profileSegments(raw) };
  });
}

function loserOf(entry) {
  if (!entry) return null;
  const winnerId = entry.winnerId ?? entry.result?.winnerId;
  const aId = entry.aId ?? entry.a?.teamId ?? entry.a?.tid;
  const dId = entry.dId ?? entry.bId ?? entry.b?.teamId ?? entry.b?.tid;
  const loserSide = winnerId != null && String(winnerId) === String(aId) ? entry.b : entry.a;
  return {
    id: entry.result?.loserId ?? (winnerId != null && String(winnerId) === String(aId) ? dId : aId) ?? null,
    code: loserSide?.code ?? null,
    name: entry.result?.loserName ?? loserSide?.name ?? null,
    flagId: loserSide?.id ?? null,
    isClub: !!loserSide?.isClub,
  };
}

/** Newest history entry in which `teamId` (if given) won and signed this player from the team coded `player.from`. */
function claimEntry(player, history, teamId) {
  if (!Array.isArray(history) || !player?.name) return null;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    const signed = entry?.result?.player;
    if (!signed || signed.name !== player.name) continue;
    const winnerId = entry.winnerId ?? entry.result?.winnerId;
    if (teamId != null && winnerId != null && String(winnerId) !== String(teamId)) continue;
    const loser = loserOf(entry);
    if (player.from != null && loser?.code != null && loser.code !== player.from) continue;
    return entry;
  }
  return null;
}

/**
 * Claimed-player provenance (DEC D8): `fromId`, `from` (code), `joined` (round) and `claimGain` stored on the
 * player by applyConquest; for older saves each missing field is read from the matching `history` entry, and the
 * former team is finally looked up by code (the round then stays unknown). `teamId` (optional) is the owning
 * team, used to pick the right history entry. Returns null for home-grown players.
 */
export function provenanceOf(player, st, teamId = null) {
  if (!player || (player.fromId == null && player.from == null)) return null;
  const teams = st?.teams || {};
  let fromId = player.fromId ?? null;
  let joined = finite(player.joined);
  let claimGain = finite(player.claimGain);
  const entry = claimEntry(player, st?.history, teamId);
  const loser = loserOf(entry);
  if (entry) {
    if (fromId == null) fromId = loser?.id ?? null;
    if (joined == null) joined = historyRound(entry) || null;
    if (claimGain == null) claimGain = finite(entry.result?.strengthGain);
  }
  if ((fromId == null || !teams[fromId]) && player.from != null) {
    const byCode = Object.values(teams).find(team => team?.code === player.from);
    if (byCode && fromId == null) fromId = byCode.id;
  }
  const from = fromId != null ? teams[fromId] || null : null;
  const replaced = entry?.result?.replacedPlayer;
  return {
    fromId: fromId ?? null,
    from: player.from ?? from?.code ?? loser?.code ?? null,
    fromName: from?.name ?? loser?.name ?? player.from ?? '',
    flagId: from ? from.flagId ?? null : loser?.flagId ?? null,
    isClub: from ? from.kind === 'club' : !!loser?.isClub,
    joined: joined && joined > 0 ? joined : null,
    claimGain,
    replaced: replaced ? (typeof replaced === 'string' ? replaced : replaced.name || null) : null,
  };
}

function acquiredOf(prov) {
  if (!prov) return null;
  const code = prov.from || '';
  const round = prov.joined ? `R ${roman(prov.joined)}` : '';
  return { flagId: prov.flagId, teamId: prov.fromId, isClub: prov.isClub, code, roman: round, label: [code, round].filter(Boolean).join(' · ') };
}

function gainOf(prov) {
  if (!prov || prov.claimGain == null) return { text: '—', tone: 'muted' };
  const { text, tone } = signedDelta(prov.claimGain);
  // The gain at signing is never negative in practice; anything ≤ 0 reads as unchanged (C§9).
  return tone === 'gain' ? { text, tone } : { text: '±0.0', tone: 'muted' };
}

/**
 * The Squad screen model for `teamId` (C§16, PLAN §3.5) or null when the team is unknown.
 * Rows: { key, no, pos, name, short, fullName, natural, inRole, outOfPosition, rating, tier, acquired, source, sourceTitle,
 * sourceUrl, generated, estimated, player }.
 */
export function buildSquad(st, ctx, teamId) {
  const teams = st?.teams || {};
  const team = teamId != null ? teams[teamId] : null;
  if (!team) return null;
  return memo(ctx?.cache, 'squad:model', [team, teams, st.history, st.aliveIds, st.fallen, st.followedId, st.squadReturn,
    teamId, ctx?.managedId ?? null, ctx?.sport?.id ?? null], () => computeSquad(st, ctx, team));
}

function computeSquad(st, ctx, team) {
  const teams = st.teams || {};
  const teamId = team.id;
  const sportId = Object.hasOwn(SPORTS, ctx?.sport?.id ?? '') ? ctx.sport.id : teamSportId(team);
  const words = getSport(sportId).words;
  // Football's lineup has a shape ("4-4-2"); a five and an NFL lineup are named instead.
  const shaped = sportId === 'football' || sportId === 'womens-football';
  const squad = Array.isArray(team.squad) ? team.squad : [];
  const lineup = selectLineup(team);
  const plan = lineup.slots.length;
  const indexOf = player => {
    const at = squad.indexOf(player);
    return at >= 0 ? at : player?.originalIndex ?? -1;
  };
  const provenance = new Map();
  const provOf = player => {
    const at = indexOf(player);
    if (!provenance.has(at)) provenance.set(at, provenanceOf(squad[at] || player, st, teamId));
    return provenance.get(at);
  };

  const rowOf = (player, i, starter) => {
    const prov = provOf(player);
    const rating = Math.round(Number(player.rating) || 0);
    return {
      key: `p-${indexOf(player)}-${i}`,
      pos: (starter ? player.assignedPos || player.pos : player.pos) || '',
      name: player.name || '',
      fullName: player.sourceInfo?.fullName || player.name || '',
      natural: player.positions?.length ? player.positions.join(' / ') : player.pos || '',
      inRole: starter ? String(Math.round(Number(player.effectiveRating ?? player.rating) || 0)) : '—',
      outOfPosition: starter && !!player.outOfPosition,
      rating,
      tier: ratingTier(rating),
      acquired: acquiredOf(prov),
      source: sourceLabel(player),
      sourceTitle: sourceTitle(player),
      sourceUrl: sourceUrl(player),
      generated: !!player.gen,
      estimated: isEstimated(player),
      player,
    };
  };

  // Tennis lists every place, a singles player who doubles in the doubles twice (a small nation's).
  const placed = isTennisSport(sportId) ? lineup.slots.filter(slot => slot.player).map(slot => slot.player) : lineup.starters;
  const starters = sortByPosition(placed, player => player.assignedPos || player.pos, sportId);
  const starterRows = starters.map((player, i) => rowOf(player, i, true));
  const groups = [];
  for (const row of starterRows) {
    const label = (SPORT_GROUPS[sportId] || GROUPS)[row.pos] || row.pos;
    const last = groups.at(-1);
    if (last && last.label === label) last.rows.push(row);
    else groups.push({ key: `g-${groups.length}-${label}`, label, rows: [row] });
  }
  const bench = sortByPosition(lineup.bench, player => player.pos, sportId);
  const benchRows = bench.map((player, i) => rowOf(player, i, false));
  const depth = {
    all: benchRows,
    count: benchRows.length,
  };

  const slots = SLOTS[sportId] || SLOTS.football;
  const used = {};
  const pitch = starters.map((player, i) => {
    const pos = player.assignedPos || player.pos;
    const list = slots[pos] || [[50, 50]];
    const at = used[pos] = (used[pos] ?? -1) + 1;
    const [x, y] = list[at % list.length];
    return {
      key: `d-${indexOf(player)}-${i}`, x: `${x}%`, y: `${y}%`, pos,
      name: shortName(player.name), fullName: player.name || '',
      rating: Math.round(Number(player.effectiveRating ?? player.rating) || 0),
      claimed: !!provOf(player),
      estimated: isEstimated(player),
      ...(isEstimated(player) ? { estimateTitle: estimateTitle(player) } : {}),
    };
  });

  const counts = {};
  for (const slot of lineup.slots) counts[slot.position] = (counts[slot.position] || 0) + 1;
  const formation = shaped ? ['DF', 'MF', 'FW'].map(pos => counts[pos] || 0).join('-') : words.lineup;

  const starterSet = new Set(lineup.starters.map(player => player.originalIndex));
  const claims = squad
    .map((player, index) => ({ player, index, prov: provOf(player) }))
    .filter(item => item.prov)
    .sort((a, b) => (b.prov.joined ?? -1) - (a.prov.joined ?? -1) || b.index - a.index)
    .map(({ player, index, prov }) => {
      const gain = gainOf(prov);
      const starter = starterSet.has(index);
      const rating = Math.round(Number(player.rating) || 0);
      return {
        key: `c-${index}`, roman: prov.joined ? `R ${roman(prov.joined)}` : '', joined: prov.joined,
        flagId: prov.flagId, teamId: prov.fromId, isClub: prov.isClub, code: prov.from || '', name: player.name || '',
        fromName: prov.fromName || prov.from || '', gain: gain.text, tone: gain.tone,
        pos: player.pos || '', rating, tier: ratingTier(rating),
        status: starter ? 'Starter' : 'Depth', detail: starter && prov.replaced ? `Starts ahead of ${prov.replaced}` : null,
      };
    });
  const claimedCount = claims.length;
  const claimedStarters = claims.filter(claim => claim.status === 'Starter').length;

  const delta = signedDelta(lineup.rating - (Number.isFinite(team.baseEff) ? team.baseEff : lineup.rating));
  const alive = Array.isArray(st.aliveIds) ? st.aliveIds.includes(teamId) : true;
  const fell = Array.isArray(st.fallen) ? st.fallen.find(entry => entry?.id === teamId) : null;
  const notes = [];
  const filled = lineup.slots.filter(slot => slot.player).length;
  if (filled < plan && !squad.some(player => player.gen)) {
    notes.push(`Source data covers ${filled} of ${plan} starting places. Unfilled places use a 40-point team-strength baseline.`);
  }
  const doubling = lineup.slots.filter(slot => slot.player?.doubling).map(slot => shortName(slot.player.name));
  if (doubling.length) notes.push(`${doubling.join(' and ')} ${doubling.length === 1 ? 'plays' : 'play'} the singles and the doubles: the team has ${plural(squad.length, 'rated player')}.`);
  const estimated = lineup.starters.filter(isEstimated);
  if (estimated.length) {
    notes.push(`${estimated.length} of the ${plan} starting ratings ${estimated.length === 1 ? 'is an estimate, marked' : 'are estimates, each marked'}: `
      + `${estimateReason(estimated[0])}.`);
  }
  // The manager's own team for the "Your squad" shortcut (spectators follow instead).
  const ownId = ctx?.managedId ?? null;
  const back = BACK_LABELS[st.squadReturn] ? { label: BACK_LABELS[st.squadReturn] } : null;

  return {
    teamId,
    team: teamChip(team),
    name: team.name || '',
    sport: sportId,
    layout: LAYOUTS[sportId].layout,
    kicker: `First team · ${plural(squad.length, 'player')} · ${claimedCount} claimed in conquest`,
    playerCount: squad.length,
    xi: {
      label: words.lineup, short: words.lineupShort,
      value: lineup.rating.toFixed(1), delta: delta.text, tone: delta.tone,
    },
    claimedCount,
    formation,
    // Basketball reads "Court" / "Starting five" (DEC misc), American football "Field" / "Starting lineup"; the
    // football kicker carries the shape (C§7.1).
    viewLabel: LAYOUTS[sportId].viewLabel,
    formationTitle: shaped ? 'Formation' : words.lineup,
    formationAside: shaped ? `${formation} · ● claimed` : '● claimed',
    pitchLabel: shaped ? `Formation ${formation}` : `${LAYOUTS[sportId].viewLabel}, ${words.lineup.toLowerCase()}`,
    groups,
    depth,
    pitch,
    profile: strengthProfile(lineup, sportId),
    profileScale: 'Scale 60–95',
    acquisitions: {
      rows: claims,
      aside: claimedCount ? `${plural(claimedCount, 'player')} · ${claimedStarters} of ${plan} starters ${claimedStarters === 1 ? 'was' : 'were'} claimed in conquest` : '',
      empty: 'No players claimed yet. Win a conquest to claim one player from the fallen squad.',
    },
    status: alive ? 'alive' : 'fallen',
    statusLabel: alive ? null : `Eliminated${fell?.r ? ` · Round ${roman(fell.r)}` : ''}`,
    canFollow: !ownId,
    following: st.followedId != null && st.followedId === teamId,
    back,
    home: ownId && ownId !== teamId && teams[ownId] ? { teamId: ownId, label: 'Your squad' } : null,
    notes,
  };
}

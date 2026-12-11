// A rating the game estimated rather than read: every place that shows one says so, in its league's words. Hockey's
// (scripts/lib/nhl.mjs) fill in below EA's top 300; the EuroLeague's (scripts/lib/euroleague-ratings.mjs) are all
// estimates.
const REASONS = Object.freeze({
  NHL: Object.freeze({ reason: "EA publishes only NHL 27's top 300 players", basis: "ice time and scoring (a goalie's minutes and saves)" }),
  EuroLeague: Object.freeze({ reason: 'no game rates EuroLeague players',
    basis: "his EuroLeague minutes and PIR, ranked on NBA 2K27's scale (a past season's also moved toward his club's results)" }),
  // Football's computed fills (scripts/lib/football-fills.mjs): an EA season's nation short of an XI, its empty places
  // taken by players capped for it that season (then by the Update Team's, DATABASE_FILL below).
  'International football': Object.freeze({ reason: 'EA rated too few of this nation\'s players for an XI',
    basis: 'his caps for it that season and its World Football Elo, levelled across confederations' }),
  // Basketball's national teams of the earlier seasons (scripts/lib/fiba-seasons.mjs): a player neither the NBA's ratings
  // of the season nor the EuroLeague's estimates rate.
  'International basketball': Object.freeze({ reason: 'no game rates this national team\'s players',
    basis: 'his minutes and efficiency at FIBA\'s championships of that summer and the one before, placed in his five around his nation\'s level from its results' }),
  // Rugby union's (scripts/lib/rugby-union.mjs): every player's, as no game publishes its ratings.
  'Rugby union': Object.freeze({ reason: 'no game publishes rugby union ratings',
    basis: 'his minutes for his club and in Tests and his RugbyPass match stats, ranked within his position, then moved by his club\'s results (his nation\'s Tests, for his country)' }),
});
// A computed football player the CM 01/02 Update Team's database of the season names, where Wikidata's caps run out (his
// id `cm:<staff id>`, scripts/lib/football-fills.mjs namedPlayer).
const DATABASE_FILL = Object.freeze({ reason: REASONS['International football'].reason,
  basis: 'his caps in the CM 01/02 Update Team\'s database of that season and its World Football Elo, levelled across confederations' });
const reasonOf = player => (player?.sourceInfo?.league === 'International football' && String(player.sourceInfo.id).startsWith('cm:')
  ? DATABASE_FILL : REASONS[player?.sourceInfo?.league]) || REASONS.NHL;

/** Hockey's words, which a player whose estimate names no league (an NHL player) takes. */
export const ESTIMATE_TITLE = `Estimated rating: ${REASONS.NHL.reason}, so this one comes from ${REASONS.NHL.basis}`;

/** Whether a squad player's rating is an estimate. */
export const isEstimated = player => player?.sourceInfo?.source === 'estimate';

/** Why a player's rating is an estimate, and from what: his league's words. */
export const estimateTitle = player => {
  const { reason, basis } = reasonOf(player);
  return `Estimated rating: ${reason}, so this one comes from ${basis}`;
};

/** The short reason, for a note under a squad ("…, each marked: no game rates EuroLeague players."). */
export const estimateReason = player => reasonOf(player).reason;

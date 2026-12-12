// World Rugby's match database, as rugby union's earlier seasons read it (scripts/sync-rugby-union-tests.mjs,
// docs/design/rugby-union-history.md "The source"): the service world.rugby's own pages read their results, team lists
// and scorers from. Its host has no robots.txt (it answers 404, which RFC 9309 reads as no rule), and world.rugby's own
// robots.txt allows every agent everything.
//
// Three kinds of reply, all JSON:
// - a year's men's fifteens games (`/match?startDate=…&endDate=…&sport=mru`, a hundred a page): Tests, tour games
//   against provinces and clubs, age-grade and A sides alike, each with its date, sides, score, venue and event;
// - a team (`/team/<id>`): whether it is a country's side (`type: 'Country'`) or something else;
// - a game's summary (`/match/<id>/summary`): both team lists (each player's World Rugby id, name, number, position and
//   whether he was a replacement) and each side's scoring (every try, conversion, penalty goal and drop goal, by whom).
// The parsers keep only what the game reads, so the cache holds that, not the replies.

/** The service's address. */
export const WORLD_RUGBY = 'https://api.wr-rims-prod.pulselive.com/rugby/v3';
/** world.rugby, credited for the data. */
export const WORLD_RUGBY_SITE = 'https://www.world.rugby/';
export const PAGE_SIZE = 100;

/** A page of a year's men's fifteens games, oldest first. */
export const yearUrl = (year, page) =>
  `${WORLD_RUGBY}/match?startDate=${year}-01-01&endDate=${year}-12-31&sort=asc&pageSize=${PAGE_SIZE}&page=${page}&sport=mru`;
export const teamUrl = id => `${WORLD_RUGBY}/team/${id}`;
export const summaryUrl = id => `${WORLD_RUGBY}/match/${id}/summary?language=en`;

const venueOf = venue => (venue ? { name: venue.name ?? null, city: venue.city ?? null, country: venue.country ?? null } : null);

/**
 * A page of a year's games: `{ pages, games: [{ id, date, event, sides: [[id, name, abbreviation], …], score, status,
 * venue }] }`. `event` is the game's competition or tour as the service labels it ('Five Nations 1975', 'Tour 1962').
 */
export function yearPageOf(reply) {
  if (!reply || !Array.isArray(reply.content) || !reply.pageInfo) throw new Error('Not a page of games');
  return {
    pages: reply.pageInfo.numPages,
    games: reply.content.map(game => ({
      id: String(game.matchId),
      date: game.time?.label ?? null,
      event: game.competition ?? game.events?.[0]?.label ?? null,
      sides: game.teams.map(team => [String(team.id), team.name, team.abbreviation ?? null]),
      score: Array.isArray(game.scores) ? game.scores.map(n => (n == null ? null : Number(n))) : null,
      status: game.status ?? null,
      venue: venueOf(game.venue),
    })),
  };
}

/** A team: `{ id, name, type, country, code }` (`type` 'Country' for a country's side). */
export function teamOf(reply) {
  if (!reply || reply.id == null) throw new Error('Not a team');
  return { id: String(reply.id), name: reply.name ?? null, type: reply.type ?? null, country: reply.country ?? null,
    code: reply.countryCode ?? null };
}

/**
 * A game's summary as the game keeps it: `{ id, date, event, venue, score, sides: [{ id, name, list, scoring }], players }`,
 * where `list` is the team list in its order, `[playerId, name, number, position, replacement, label]` (`number` and
 * `position` null where the service has none: a replacement's position reads 'Rep', and the head coach, listed with the
 * players, has neither, his `label` 'Head Coach'), and `scoring` every score as the service groups and types it,
 * `[group, type, playerId]` ('Try', 'T5'; 'Con', 'C2'; 'Pen', 'P3'; 'dropGoals', 'DG3'): the snapshot reads them
 * (scripts/lib/rugby-union-history.mjs), so the cache keeps the service's own words. A score's type gives today's value
 * even in a game of another day (a 1975 try reads 'T5'), so only the group says what the score was.
 */
export function summaryOf(reply) {
  const match = reply?.match;
  if (!match || !Array.isArray(reply.teams)) throw new Error('Not a game summary');
  const players = new Map();
  const sides = match.teams.map((team, i) => {
    const entry = reply.teams[i] ?? {};
    const list = (entry.teamList?.list ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(row => {
      const player = row.player;
      const name = player.name?.display ?? [player.name?.first?.known, player.name?.last?.known].filter(Boolean).join(' ');
      players.set(String(player.id), { name, dob: player.dob?.label ?? null, pob: player.pob ?? null, forward: player.isForward ?? null });
      return [String(player.id), name, row.number == null ? null : Number(row.number), row.position ?? null, !!player.isReplacement,
        row.positionLabel ?? null];
    });
    const scoring = [];
    for (const [group, scores] of Object.entries(entry.scoring ?? {})) {
      if (!Array.isArray(scores)) continue;
      for (const score of scores) scoring.push([group, score.type ?? null, score.playerId == null ? null : String(score.playerId)]);
    }
    return { id: String(team.id), name: team.name, list, scoring };
  });
  return {
    id: String(match.matchId),
    date: match.time?.label ?? null,
    event: match.competition ?? match.events?.[0]?.label ?? null,
    venue: venueOf(match.venue),
    score: Array.isArray(match.scores) ? match.scores.map(n => (n == null ? null : Number(n))) : null,
    sides,
    players: Object.fromEntries(players),
  };
}

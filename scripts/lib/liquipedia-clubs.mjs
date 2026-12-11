// A team esport's clubs from a Liquipedia export: the organisations whose rosters played its series, each season's
// strongest that played the top tier, and the players each fields. Shared by the esports rated from Liquipedia (Rocket
// League, Counter-Strike: scripts/lib/liquipedia-elo.mjs makes their series and their players' Elo); each passes its own
// numbers and the names its wiki gives one organisation. No I/O.
//
// A club is an organisation, not a roster: "Renault Vitality" and "Team Vitality" are one, and a roster that changes
// organisation changes club. Its key never changes with its name (`orgOf`): the slug the shared homes file knows it by
// (scripts/data/esports-org-homes.json), its words without "team", "esports", "gaming" and the like, joined by hyphens,
// or the organisation a sport's `aliases` name for it (a sponsor's name in front: "Gen.G Mobil1 Racing").
// A series names its teams by the wiki's templates ("kc", "flcn"); the club is the one of the team card it was matched to
// (seriesInOrder's `rosters`), so "fnc" and "fnatic" are one club by the card's name.
//
// A season is the clubs as they stood on its last day, as the nations are: each player plays for the club he settled at
// (the one he played most games for in his last SETTLE_DAYS of club games of the season, the later on a tie), so a player
// who moved in the summer is his new club's, and one who stood in for a weekend is not. A club fields its rated players
// (the season's rated: the Elo's MIN_GAMES and its activity rule) by the games they played for it in the season, the most
// first; it plays its `lineup` best of them, as a nation does, and needs that many to play at all. An organisation with two
// divisions at once (Mock-It's European and North American rosters of 2016, told apart by their names' region tags) is the
// division that played most at the top tier: the other's players play for nobody that season. A team that changed its name
// in the year (Team Dignitas, then Dignitas) is one division.
//
// A season's clubs are those that played the top tier in it (`topTiers`, S-Tier by default, at an event the wiki does not
// call a qualifier or a showmatch: its `liquipediatiertype`), the strongest `count` of them by the rating of the lineup
// they field: no open qualifier's one-weekend team (Rocket League's Last Chance Qualifiers are S-Tier on the wiki), no
// academy that never reached a Major.
import { baseTeamName, playerKey } from './liquipedia-elo.mjs';
import { plainText } from './liquipedia.mjs';

/** How far back from a player's last club game of a season his club is settled: three months. */
export const SETTLE_DAYS = 90;
/** How many clubs a season holds: the Elite 32's size. */
export const CLUB_COUNT = 32;

const DAY = 86400000;
const daysBefore = (date, days) => new Date(Date.parse(date) - days * DAY).toISOString().slice(0, 10);
/** The wiki's tier types whose events are no top-tier event, whatever their tier: open qualifiers and exhibitions. */
const NOT_TOP = /^(?:qualifier|showmatch|school|weekly|monthly)$/i;

// Words that say an organisation fields teams, not which one it is: "Team Vitality" is Vitality, "G2 Esports" G2.
const FILLER = new Set(['team', 'esports', 'esport', 'e', 'sports', 'gaming', 'club', 'gg', 'the', 'clan']);
const words = name => plainText(name).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '')
  .split(/[^a-z0-9]+/).filter(Boolean);

/**
 * A team name's own key, the slug the shared homes file (scripts/data/esports-org-homes.json) knows an organisation by: its
 * words without its region tag, disambiguation or filler words, joined by hyphens ("Mock-It eSports EU" → "mock-it",
 * "Ninjas in Pyjamas" → "ninjas-in-pyjamas").
 */
export function nameKey(name) {
  const all = words(baseTeamName(name));
  const own = all.filter(word => !FILLER.has(word));
  return (own.length ? own : all).join('-');
}

/** A full name's key, tag and all, for an alias that tells two divisions apart ("FaZe Clan EU"). */
export const fullKey = name => words(name).join('-');

/**
 * The division of its organisation a team name is: its region tag ("Mock-It eSports EU" → "eu"), '' for none. Two
 * divisions of an org play at once in two regions; a team that changed its name (Team Dignitas, then Dignitas; Renault
 * Vitality, then Team Vitality) stays one.
 */
export function divisionKey(name) {
  const full = plainText(name).replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  return full.slice(baseTeamName(name).length).trim().toLowerCase();
}

const CODE = /^[A-Z0-9]{3}$/;
const CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** The three-letter codes a club could go by, the likeliest first (seasonCodes'). */
function* codeChoices({ code, name, templates }) {
  const upper = text => String(text ?? '').trim().toUpperCase();
  yield upper(code);
  const entries = templates instanceof Map ? [...templates] : Object.entries(templates ?? {});
  for (const [template] of entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) yield upper(template);
  if (upper(code).length === 4) yield upper(code).slice(0, 3);
  const all = words(name ?? '');
  const own = all.filter(word => !FILLER.has(word));
  const named = own.length ? own : all;
  yield named.map(word => word[0]).join('').toUpperCase();
  const letters = named.join('').toUpperCase();
  yield letters.slice(0, 3);
  yield all.join('').toUpperCase().slice(0, 3);
  for (let i = 1; i < letters.length; i++) for (let j = i + 1; j < letters.length; j++) yield letters[0] + letters[i] + letters[j];
  const first = (letters[0] ?? 'C');
  for (let digit = 2; digit <= 9; digit++) yield `${letters.slice(0, 2).padEnd(2, 'X')}${digit}`;
  for (const second of CODE_CHARS) for (const third of CODE_CHARS) yield first + second + third;
}

/**
 * A season's codes, three capitals each and none twice, as a season's clubs need them (footballSets validateEsportsSeason):
 * `clubs` strongest first, each { code, name, templates } (clubsOf's), the strongest keeping its likeliest. A club's own
 * code when it has three letters ("NRG"), else a three-letter template its series named it by, else a four-letter code's
 * first three (FLCN FLC), else its own words' initials (Gentle Mates Alpine GMA), else its first three letters (Karmine
 * Corp KAR, G2 Esports G2E), else its first letter and two of the rest, else its first two and a digit, else its first
 * letter and any two: always one, for a season of fewer than 1,296 clubs of one first letter. No I/O.
 */
export function seasonCodes(clubs) {
  const taken = new Set();
  return clubs.map(club => {
    for (const choice of codeChoices(club)) {
      if (!CODE.test(choice) || taken.has(choice)) continue;
      taken.add(choice);
      return choice;
    }
    throw new Error(`seasonCodes: no code left for ${club.name}`);
  });
}

/**
 * The clubs of a team esport. `config`: `lineup` (how many play), `aliases` (a team name's key, fullKey's or nameKey's →
 * its organisation's slug, where its words alone do not say it), `topTiers` (the tiers a season's clubs must have played:
 * [1], S-Tier), `count` (CLUB_COUNT), `squad` (how many a club names, the most-played first), `minTopGames` (games at
 * the top tier a club needs in the season) and `tournaments` (readTournaments', for each event's tier type: without
 * them every event of a top tier counts).
 * → { orgOf, clubsOf, codeOf }
 */
export function createLiquipediaClubs({ lineup, aliases = {}, topTiers = [1], count = CLUB_COUNT, squad = 7, minTopGames = 1,
  settleDays = SETTLE_DAYS, tournaments = [] } = {}) {
  if (!Number.isInteger(lineup) || lineup < 1) throw new Error('createLiquipediaClubs needs a lineup');
  const alias = new Map(Object.entries(aliases));
  const tierTypeOf = new Map(tournaments.map(tournament => [tournament.title, tournament.tierType ?? '']));
  /** Whether a series is the top tier's: an event of a top tier that is no qualifier or showmatch. */
  const isTop = one => topTiers.includes(one.tier) && !NOT_TOP.test(tierTypeOf.get(one.event) ?? '');

  /** The organisation a team name is: its alias's, else its own words' (nameKey). */
  const orgOf = name => alias.get(fullKey(name)) ?? alias.get(nameKey(name)) ?? nameKey(name);

  /**
   * Who played for which club in the series of a season (`from` to `to`, both days in): every club series' starters, by
   * organisation and division (divisionKey's). National teams' series are no club's.
   * → { byPlayer: Map(key → [{ org, team: division, date, games }]), byOrg: Map(org → { teams: Map(division → { games, top,
   *     last, cards: Map(card's team name → games) }),
   *     names: Map(name → games), cards: Map(card's team name → games), codes: Map(series' template → games),
   *     regions: Map(region → games), games, top, last }) }
   */
  function playedIn(series, from, to) {
    const byPlayer = new Map(), byOrg = new Map();
    for (const one of series) {
      if (one.nations || one.date < from || one.date > to) continue;
      const top = isTop(one);
      one.rosters.forEach((roster, side) => {
        const org = orgOf(roster.team);
        if (!org) return;
        const games = one.games.length;
        const row = byOrg.get(org) ?? { org, teams: new Map(), names: new Map(), cards: new Map(), codes: new Map(), regions: new Map(),
          games: 0, top: 0, last: '' };
        const division = divisionKey(roster.team);
        const team = row.teams.get(division) ?? { games: 0, top: 0, last: '', cards: new Map() };
        team.games += games;
        if (top) team.top += games;
        if (one.date > team.last) team.last = one.date;
        team.cards.set(roster.team, (team.cards.get(roster.team) ?? 0) + games);
        row.teams.set(division, team);
        const name = baseTeamName(roster.team) || roster.team;
        row.names.set(name, (row.names.get(name) ?? 0) + games);
        row.cards.set(roster.team, (row.cards.get(roster.team) ?? 0) + games);
        const template = one.names?.[side];
        if (template) row.codes.set(template, (row.codes.get(template) ?? 0) + games);
        if (one.region && !one.international) row.regions.set(one.region, (row.regions.get(one.region) ?? 0) + games);
        row.games += games;
        if (top) row.top += games;
        if (one.date > row.last) row.last = one.date;
        byOrg.set(org, row);
        for (const player of one.teams[side]) {
          const key = playerKey(player);
          if (!byPlayer.has(key)) byPlayer.set(key, []);
          byPlayer.get(key).push({ org, team: division, date: one.date, games });
        }
      });
    }
    return { byPlayer, byOrg };
  }

  /** The club and division a player settled at: the one he played most games for in his last `settleDays` of club games, the later on a tie. */
  function settledAt(rows) {
    const last = rows.reduce((latest, row) => (row.date > latest ? row.date : latest), '');
    const since = daysBefore(last, settleDays);
    const tally = new Map();
    for (const row of rows) {
      if (row.date < since) continue;
      const key = `${row.org}\u0000${row.team}`;
      const entry = tally.get(key) ?? { org: row.org, team: row.team, games: 0, last: '' };
      entry.games += row.games;
      if (row.date > entry.last) entry.last = row.date;
      tally.set(key, entry);
    }
    // An organisation's games count together, whichever of its divisions he played them in.
    const orgGames = new Map(), orgLast = new Map();
    for (const entry of tally.values()) {
      orgGames.set(entry.org, (orgGames.get(entry.org) ?? 0) + entry.games);
      if (entry.last > (orgLast.get(entry.org) ?? '')) orgLast.set(entry.org, entry.last);
    }
    const org = [...orgGames.keys()].sort((a, b) => orgGames.get(b) - orgGames.get(a) || orgLast.get(b).localeCompare(orgLast.get(a)))[0];
    const team = [...tally.values()].filter(entry => entry.org === org).sort((a, b) => b.games - a.games || b.last.localeCompare(a.last))[0].team;
    return { org, team };
  }

  /** The most-used of a tally's keys (Map(key → count)), the first of equals by `tie`. */
  const mostOf = (tally, tie = (a, b) => a.localeCompare(b)) => [...tally.entries()].sort((a, b) => b[1] - a[1] || tie(a[0], b[0]))[0]?.[0] ?? null;

  /**
   * A club's short code, as a scoreboard shows it: the short template its series name it by most ("kc", "nrg", "g2",
   * "flcn"), else its own words' initials ("Gentle Mates" GM), else its first three letters (Vitality VIT). `row`: a club's
   * `templates` (series' template → games), as an object or a Map.
   */
  function codeOf(templates, name) {
    const entries = templates instanceof Map ? [...templates] : Object.entries(templates ?? {});
    const shorts = new Map(entries.filter(([template]) => /^[a-z0-9]{2,4}$/i.test(template.trim()) && !/^(?:tbd|tba)$/i.test(template.trim())));
    const short = mostOf(shorts);
    if (short) return short.trim().toUpperCase();
    const all = words(name);
    const own = all.filter(word => !FILLER.has(word));
    const named = own.length ? own : all;
    const initials = (named.length > 1 ? named : []).map(word => word[0]).join('');
    if (initials.length >= 2 && initials.length <= 4) return initials.toUpperCase();
    return (named[0] ?? 'clb').slice(0, 3).toUpperCase();
  }

  /**
   * A season's clubs (`series`: seriesInOrder's, every season's; `from` and `to`: the season's first and last days; `rated`:
   * the season's rated players, each with his `key`, `name` and `rating`, its playerOf's), strongest first:
   * [{ org, name: the name it went by last, code, league: the region it played most games in (null: only international
   *    events), team: the division (a card's full name), players: its rated players, the most-played first (at most
   *    `squad`), squad: [{ key, name, games }] the same, str: its `lineup` best players' mean rating, played: its games,
   *    top: those at the top tier, names: { name: games }, cards: { card's team name: games }, templates: { series'
   *    template: games } (what was folded into it, for an audit) }]. `all` true returns every club that could field a
   *    lineup, of any tier, ranked the same way.
   */
  function clubsOf(series, { from, to, rated, all = false }) {
    const ratedBy = new Map(rated.map(player => [player.key, player]));
    const { byPlayer, byOrg } = playedIn(series, from, to);
    // Each organisation's division: the one that played most at the top tier, then most, then last.
    const divisionOf = new Map([...byOrg].map(([org, row]) => [org, [...row.teams].sort((a, b) => b[1].top - a[1].top
      || b[1].games - a[1].games || b[1].last.localeCompare(a[1].last))[0][0]]));
    const members = new Map();
    for (const [key, rows] of byPlayer) {
      const { org, team } = settledAt(rows);
      if (team !== divisionOf.get(org)) continue;
      const games = rows.filter(row => row.org === org).reduce((sum, row) => sum + row.games, 0);
      if (!members.has(org)) members.set(org, []);
      members.get(org).push({ key, games });
    }
    const clubs = [];
    for (const [org, list] of members) {
      const row = byOrg.get(org);
      if (!all && row.top < minTopGames) continue;
      const players = list.filter(member => ratedBy.has(member.key))
        .sort((a, b) => b.games - a.games || ratedBy.get(b.key).rating - ratedBy.get(a.key).rating || a.key.localeCompare(b.key))
        .slice(0, squad);
      if (players.length < lineup) continue;
      const fielded = players.map(member => ratedBy.get(member.key));
      const best = fielded.map(player => player.rating).sort((a, b) => b - a).slice(0, lineup);
      const str = Math.round(best.reduce((sum, rating) => sum + rating, 0) / lineup * 10) / 10;
      // The name it went by last: its most-used name in its own last `settleDays`.
      const since = daysBefore(row.last, settleDays);
      const recentNames = new Map();
      for (const one of series) {
        if (one.nations || one.date < since || one.date > to) continue;
        for (const roster of one.rosters) {
          if (orgOf(roster.team) !== org) continue;
          const name = baseTeamName(roster.team) || roster.team;
          recentNames.set(name, (recentNames.get(name) ?? 0) + one.games.length);
        }
      }
      const name = mostOf(recentNames.size ? recentNames : row.names);
      const team = mostOf(row.teams.get(divisionOf.get(org)).cards);
      clubs.push({ org, name, code: codeOf(row.codes, name), league: mostOf(row.regions), team, players: fielded,
        squad: players.map(member => ({ key: member.key, name: ratedBy.get(member.key).name, games: member.games })),
        str, played: row.games, top: row.top, names: Object.fromEntries(row.names), cards: Object.fromEntries(row.cards),
        templates: Object.fromEntries(row.codes) });
    }
    clubs.sort((a, b) => b.str - a.str || b.top - a.top || a.org.localeCompare(b.org));
    return all ? clubs : clubs.slice(0, count);
  }

  return { orgOf, clubsOf, codeOf };
}

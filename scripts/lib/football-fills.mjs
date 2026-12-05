// The computed fills (docs/design/football-years.md, "Computed fills"; docs/design/computed-ratings.md, "Where it applies
// now"): an EA season's nation of the day that is short of a natural XI takes, for each place EA's own players leave
// empty, a real player capped for it around the season (Wikidata's national-team stints, the computed national-team
// seasons' rule), and where those run out one the CM 01/02 Update Team's database of the season records for it (from
// 2007/08 on), each rated so its XI meets the strength its World Football Elo gives on the season's ratings date. Every
// EA-rated player keeps EA's rating; nothing is generated. No I/O: scripts/sync-football-fills.mjs writes the facts
// (scripts/data/football-fills/), scripts/build-ea-seasons.mjs hands them and the databases' players
// (scripts/lib/update-team-fill.mjs updateTeamNations) to assembleEaSeason (scripts/lib/ea-seasons.mjs).
import { NATIONS, selectLineup } from '../../src/data/teams.js';
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import { NO_TEAM, dayNationResolver, nationResolver, territoryFor } from '../../src/data/footballSetBuild.js';
import { naturalFootballRoles } from '../../src/data/footballSquad.js';
import { listedPosition, seasonPools } from './national-team-seasons.mjs';
import { playerRange, profileOf, spreadRatings } from './football-side-ratings.mjs';
import { nameWords, namesAgree, wordsAgree } from './person-names.mjs';
import { RESULTS_NAMES } from './results-names.mjs';
import { levelOf, levelled, levelsText } from './confederation-levels.mjs';
import { nameDamaged } from './roster-audit.mjs';

/** The calendar years the fills' seasons reach: FIFA 05's 2004/05 window (2004, 2005) to the built-in 2026/27's (2026, 2027). */
export const FILL_YEARS = Object.freeze([2004, 2027]);
/** A computed player's `source`: an estimate, marked wherever it is shown (src/data/estimates.js), in international football's words. */
export const FILL_SOURCE = 'estimate';
export const FILL_LEAGUE = 'International football';
const ROLES = ['GK', 'DF', 'MF', 'FW'];
const QUOTA = { GK: 1, DF: 4, MF: 4, FW: 2 };
const XI = 11;

const WIKIDATA_DAY = /^\d{4}-\d{2}-\d{2}T00:00:00Z$/;
/** Wikidata's female (sex or gender, P21). */
export const FEMALE = 'Q6581072';

/**
 * The players QLever's sex-or-gender answer (sparqlRows' rows of `sexes`: player, sex) records as women: a membership of
 * a men's team of theirs is Wikidata's error, as for three of Haiti's women's internationals filed under its men's team.
 * An unknown value is no answer. → Set(qid)
 */
export function womenOf(rows) {
  return new Set(rows.filter(row => String(row.sex).endsWith(`/entity/${FEMALE}`)).map(row => String(row.player).split('/').pop()));
}

/**
 * QLever's stint rows with each start or end that is no Wikidata day (a typed year such as 112020) read as unknown, so
 * the stint has no start (and is left out) or no end. → `{ rows, malformed: [[statement, qualifier, value]] }`.
 */
export function withoutMalformedDays(rows) {
  const malformed = [];
  const cleaned = rows.map(row => {
    const copy = { ...row };
    for (const key of ['start', 'end']) {
      const value = copy[key];
      if (value == null || WIKIDATA_DAY.test(value) || /\/\.well-known\/genid\//.test(value)) continue;
      malformed.push([String(row.st), key, value]);
      copy[key] = null;
    }
    return copy;
  });
  return { rows: cleaned, malformed: malformed.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1)) };
}

const median = xs => {
  const s = xs.slice().sort((a, b) => a - b), n = s.length;
  if (!n) throw new Error('No values to take the median of');
  return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const qidNumber = qid => Number(qid.slice(1));
const round2 = x => Math.round(x * 100) / 100;

/**
 * Each Wikidata team's game nation in the season ending in `year` (`teams`: [[qid, country]]), by the computed
 * national-team seasons' resolver and the manifest's names; a team whose country has no shape, or whose shape the year
 * merges into another or leaves out, has none. → Map(qid → nation id)
 */
export function teamNations(teams, year, names, federations = FOOTBALL_FEDERATIONS) {
  const resolve = dayNationResolver(nationResolver(names.nations), federations, year);
  const { merged, inactive } = territoryFor(federations, year);
  const out = new Map();
  for (const [qid, country] of teams) {
    const nation = resolve(country);
    if (nation == null || nation === NO_TEAM || Object.hasOwn(merged, nation) || inactive.includes(nation)) continue;
    out.set(qid, nation);
  }
  return out;
}

/**
 * The level of the season's line at its best Elo: the median, over the nations whose own EA players make a full natural
 * XI (`points`: [{ strength, elo }], strength the XI's mean), of strength + perHundredElo × (E_best − E) / 100. With the
 * computed seasons' slope, this puts the line where the season's own full XIs sit.
 */
export function lineLevel(points, bestElo, perHundredElo) {
  return median(points.map(({ strength, elo }) => strength + perHundredElo * (bestElo - elo) / 100));
}

/** A nation's target strength: the line's level less perHundredElo for every 100 Elo below the season's best. */
export const fillTarget = (elo, bestElo, level, perHundredElo) => level - perHundredElo * (bestElo - elo) / 100;

// The deviations m added players take (profileOf), where one added player's rating may lie (playerRange) and whole
// ratings spread around their mean (spreadRatings): scripts/lib/football-side-ratings.mjs, beside the XI's own
// rounding and a short national side's (partialRatings).
export { playerRange, profileOf, spreadRatings };

/**
 * The sum of m added players' ratings: the one that brings an XI of `size` whose EA players sum to `eaSum` to
 * round(size × T), but never further from m × T than the profile reaches (their mean within T + min D … T + max D), so
 * the added players are rated as members of an XI at T, not as a correction of how EA rated the rest of it.
 * → `{ sum, held }` (held: −1 or 1 where the range stopped it, else 0)
 */
export function addedSum(m, eaSum, size, T, profile) {
  const wanted = Math.round(size * T) - eaSum;
  const lo = Math.ceil(m * (T + Math.min(...profile))), hi = Math.floor(m * (T + Math.max(...profile)));
  return wanted < lo ? { sum: lo, held: -1 } : wanted > hi ? { sum: hi, held: 1 } : { sum: wanted, held: 0 };
}

/**
 * The EA players of an edition indexed for samePersonIn: by birth date and by each name word of three letters or more.
 * `players` are eaPlayersOf's.
 */
export function personIndex(players) {
  const byDob = new Map(), byWord = new Map();
  const add = (map, key, player) => (map.get(key) || map.set(key, []).get(key)).push(player);
  for (const player of players) {
    const { dateOfBirth, fullName } = player.sourceInfo;
    if (dateOfBirth) add(byDob, dateOfBirth, player);
    for (const word of new Set([...nameWords(player.name), ...nameWords(fullName)])) if (word.length >= 3) add(byWord, word, player);
  }
  return { byDob, byWord };
}

/**
 * The EA player who is this Wikidata player (`{ name, born }`, of `nation`), or null: one born the same day whose name
 * shares a word with his, or one whose short or full name agrees with his (namesAgree) and who plays for the same nation
 * or was born the same year. EA's birth dates are not always right (FIFA 05 and 06 have many wrong ones), so a name of the
 * same nation is enough.
 */
export function samePersonIn(index, { name, born }, nation) {
  const words = nameWords(name);
  const namesOf = player => [player.name, player.sourceInfo.fullName];
  if (born) {
    for (const player of index.byDob.get(born) || []) {
      if (namesOf(player).some(other => nameWords(other).some(a => a.length >= 3 && words.some(b => wordsAgree(a, b))))) return player;
    }
  }
  const seen = new Set();
  for (const word of words.filter(w => w.length >= 3)) {
    for (const player of index.byWord.get(word) || []) {
      if (seen.has(player)) continue;
      seen.add(player);
      if (!namesOf(player).some(other => namesAgree(other, name))) continue;
      const year = player.sourceInfo.dateOfBirth?.slice(0, 4);
      if (player.nationId === nation || (born && year === born.slice(0, 4))) return player;
    }
  }
  return null;
}

/**
 * A Wikidata candidate under a name the roster audit accepts: a label it calls damaged (nameDamaged: "Siёvush Asrori", a
 * Cyrillic letter in a Latin name) gives way to the title of his English Wikipedia article, less its disambiguation
 * ("Siyovush Asrorov"). → the candidate, renamed where needed, or null where neither name will do.
 */
export function wikidataName(candidate) {
  if (!nameDamaged(candidate.name)) return candidate;
  const title = candidate.title ? candidate.title.replace(/ \([^)]*\)$/, '') : null;
  return title && !nameDamaged(title) ? { ...candidate, name: title } : null;
}

/** Candidates strongest claim first: caps a year in the window (the figure), then caps for the nation by the season's end, then the lower id. */
const byFigure = (a, b) => b.figure - a.figure || b.total - a.total || qidNumber(a.qid) - qidNumber(b.qid);

/**
 * One nation's XI, filled. `pool` is the nation's EA players (eaPlayersOf's), `squad` pickFootballSquad's pick of them,
 * `candidates` its Wikidata pool for the season (seasonPools' entries) less anyone EA rates, and `rate(m, eaSum, size)`
 * gives the ratings of m added players, strongest first, for an XI of `size` whose EA players' ratings sum to eaSum.
 * EA's natural part stays; each role it leaves short takes the candidates of that position, the strongest claim first;
 * a place still empty keeps EA's own player out of position (as the unfilled squad has him), and only then takes a
 * candidate out of position. → `{ ea: [EA players kept], added: [{ ...candidate, role, rating }], droppedEa: [EA players
 * left out] }`, or null when no candidate is added.
 */
export function fillEleven({ pool, squad, candidates, rate }) {
  const natural = naturalFootballRoles(pool);
  const short = Object.fromEntries(ROLES.map(role => [role, { GK: 1, DF: 4, MF: 4, FW: 2 }[role] - natural.roles.filter(r => r === role).length]));
  const ordered = candidates.slice().sort(byFigure);
  const taken = new Set(), added = [];
  for (const role of ROLES) {
    for (const candidate of ordered) {
      if (short[role] <= 0) break;
      if (taken.has(candidate.qid) || !candidate.positions.includes(role)) continue;
      taken.add(candidate.qid);
      added.push({ ...candidate, role });
      short[role]--;
    }
  }
  if (!added.length) return null;
  const left = ROLES.flatMap(role => Array(Math.max(0, short[role])).fill(role));
  const topUps = squad.filter(player => !natural.squad.includes(player));
  const keptTopUps = topUps.slice(0, left.length);
  const rest = left.slice(keptTopUps.length);
  for (const candidate of ordered) {
    if (!rest.length) break;
    if (taken.has(candidate.qid)) continue;
    taken.add(candidate.qid);
    added.push({ ...candidate, role: rest.shift() });
  }
  const ea = [...natural.squad, ...keptTopUps];
  const size = ea.length + added.length;
  const ratings = rate(added.length, ea.reduce((sum, player) => sum + player.rating, 0), size);
  const strongestFirst = added.slice().sort(byFigure);
  return {
    ea,
    added: strongestFirst.map((candidate, k) => ({ ...candidate, rating: ratings[k] })),
    droppedEa: topUps.slice(keptTopUps.length),
  };
}

/**
 * A computed player as an EA season writes him: `[name, position, rating, source]`, his position the role he fills then
 * his other positions, his source naming him (`wd:Q…`), the season, his team, its Elo and day, and his stint.
 */
export function filledPlayer(player, { edition, eloDate, teamElo, country, name = player.name }) {
  return [name, listedPosition(player), player.rating, {
    id: `wd:${player.qid}`, source: FILL_SOURCE, edition, league: FILL_LEAGUE, snapshotDate: eloDate,
    url: player.title ? `https://en.wikipedia.org/wiki/${encodeURIComponent(player.title.replace(/ /g, '_'))}` : `https://www.wikidata.org/wiki/${player.qid}`,
    team: country, teamElo,
    ...(player.caps != null ? { caps: player.caps } : {}), ...(player.goals != null ? { goals: player.goals } : {}),
    from: player.from, to: player.to, ...(player.ended ? { toEstimated: true } : {}),
    ...(player.born ? { dateOfBirth: player.born } : {}),
  }];
}

/**
 * A computed player the Update Team's database names, as an EA season writes him: `[name, position, rating, source]`,
 * his position the role he fills then his other positions, his source naming him in the database (`cm:<staff id>`,
 * `url` the database's page), the season, his nation and its Elo and day, and his caps, club and date of birth there.
 */
export function namedPlayer(player, { edition, eloDate, teamElo, database, name = player.name }) {
  return [name, listedPosition(player), player.rating, {
    id: `cm:${player.cmId}`, source: FILL_SOURCE, edition, league: FILL_LEAGUE, snapshotDate: eloDate, url: database.url,
    team: player.nationality, teamElo, caps: player.caps,
    ...(player.fullName && player.fullName !== player.name ? { fullName: player.fullName } : {}),
    ...(player.club ? { club: player.club } : {}), ...(player.born ? { dateOfBirth: player.born } : {}),
  }];
}

/** The rule as a season's source names it; `database` the source of the Update Team's database, where it names players. */
export function fillConversion(manifest, { eloDate, best, level, levels, database = null }) {
  const plus = x => (x > 0 ? `+${x.toFixed(1)}` : x === 0 ? '0.0' : `−${(-x).toFixed(1)}`);
  return `T = L − ${manifest.strength.perHundredElo} × (E′_best − E′) / 100, E′ = E + the level of the nation's confederation: E its Elo on ${eloDate}, `
    + `the levels ${levelsText(levels)}, one step ahead, E′_best the best E′ of the teams active in the four years before (${best.team}, ${best.elo}) `
    + `and L = ${level.toFixed(2)}, the median over this season's full EA XIs of their mean + ${manifest.strength.perHundredElo} × (E′_best − E′) / 100; `
    + 'each place EA\'s players leave empty in the natural XI of a nation of the day with an Elo '
    + 'taken by a player of that position whose Wikidata stint for the nation covers the season\'s year or the year before, '
    + 'the most caps a year first, then by an EA player out of position, then by such a player of another position '
    + '(a nation EA rates too few players of to field a side keeps every one of them, those such a player displaces listed beyond its XI)'
    + (database ? `; each place still empty taken by a player of that position the ${database.provider}'s ${database.version} database records `
      + 'for the nation, not one EA or Wikidata names already, the most caps first, then its rating, then by such a player of another position' : '')
    + '; the m players each source adds rated so the side so far sums to round(n × T), n its players, ordered by caps, each R + d_j, '
    + `d the profile D = ${manifest.profile.map(plus).join(', ')} read at m evenly spaced places and centred, their mean R and `
    + 'each rating held within T + min D and T + max D, where a member of an XI at T can be';
}

/**
 * `places` of an XI taken from `ordered` (candidates, strongest claim first), `short` the places of each role its
 * players leave in a natural position: each role short of players takes the candidates of that position, GK first,
 * then DF, MF and FW, while places are left; a place still empty then takes the next candidate out of position.
 * → [{ ...candidate, role, outOfPosition? }], in the order taken
 */
export function placeCandidates(short, places, ordered) {
  const need = { ...short }, taken = new Set(), added = [];
  for (const role of ROLES) {
    for (const candidate of ordered) {
      if (need[role] <= 0 || added.length >= places) break;
      if (taken.has(candidate) || !candidate.positions.includes(role)) continue;
      taken.add(candidate);
      added.push({ ...candidate, role });
      need[role]--;
    }
  }
  const rest = ROLES.flatMap(role => Array(Math.max(0, need[role])).fill(role));
  for (const candidate of ordered) {
    if (added.length >= places || !rest.length) break;
    if (taken.has(candidate)) continue;
    taken.add(candidate);
    added.push({ ...candidate, role: rest.shift(), outOfPosition: true });
  }
  return added;
}

/** The database's order of a nation's players (scripts/lib/update-team-fill.mjs): the most caps, then its rating, then the lower staff id. */
const byDatabaseClaim = (a, b) => b.caps - a.caps || b.own - a.own || a.cmId - b.cmId;

/**
 * The fill of one EA season. `nations` maps each nation the season lists to `{ pool, squad }` (its EA players and
 * pickFootballSquad's pick); `players` are every EA player of the edition (eaPlayersOf's), so nobody EA rates is added
 * again; `fill` is `{ year, season, elo: { date, best, ratings }, wikidata: { teams, players, stints }, manifest }`;
 * `named`, where the Update Team made a database of the season, its players by nation and its source
 * (scripts/lib/update-team-fill.mjs updateTeamNations). A nation of the day (neither merged nor inactive) with an Elo
 * (so one that played in the four years before) and short of a natural XI is filled: the places EA's players leave by
 * Wikidata's (fillEleven), as many as it names; a nation that fields no side of EA's (its EA players hold less than half
 * the lineup) keeps every EA player, those a capped player displaces listed beyond the XI; then the places still empty
 * by the database's players of the nation, neither EA's nor Wikidata's, in its order (placeCandidates). Each source's
 * players are rated so the side so far meets the nation's strength (addedSum). → `{ squads: Map(nation → players for the
 * file, strongest first), source, audit }`.
 */
export function fillSeason({ nations, players, fill, named = null, federations = FOOTBALL_FEDERATIONS }) {
  const { year, season, elo, wikidata, manifest } = fill;
  const { perHundredElo } = manifest.strength;
  // A nation's Elo with its confederation's level (scripts/lib/confederation-levels.mjs): E′ = E + the level, which the line reads.
  const eloOf = new Map(elo.ratings.map(([team, value, rank, confederation]) => {
    const level = levelOf(elo.levels, confederation);
    return [team, { value, rank, confederation, level, levelled: level == null ? null : levelled(value, level) }];
  }));
  const nationElo = nation => {
    const found = eloOf.get(RESULTS_NAMES[nation]) ?? null;
    if (found && found.level == null) throw new Error(`${season}: ${RESULTS_NAMES[nation]} has an Elo but no confederation`);
    return found;
  };
  const lineupOf = squad => selectLineup({ sport: 'football', squad });
  const fields = squad => lineupOf(squad).slots.filter(slot => slot.player).length * 2 >= XI;
  const fullXI = squad => squad.length === XI && lineupOf(squad).slots.every(slot => slot.player && !slot.outOfPosition);

  const { merged, inactive } = territoryFor(federations, year);
  const ofTheDay = Object.entries(nations).filter(([nation]) => !Object.hasOwn(merged, nation) && !inactive.includes(nation));
  const fielding = new Set(ofTheDay.filter(([, { squad }]) => squad.length && fields(squad)).map(([nation]) => nation));
  const points = ofTheDay.filter(([nation, { squad }]) => fielding.has(nation) && fullXI(squad) && nationElo(nation))
    .map(([nation, { squad }]) => ({ strength: squad.reduce((sum, p) => sum + p.rating, 0) / XI, elo: nationElo(nation).levelled }));
  const level = lineLevel(points, elo.levelledBest.elo, perHundredElo);

  const teamNation = teamNations(wikidata.teams, year, manifest.names, federations);
  // The national-team seasons' ages: a stint whose player would be under 14 or over 45 when the season starts names the wrong
  // person or the wrong years (the roster audit's age-impossible).
  const pools = seasonPools(wikidata, year, team => teamNation.get(team) ?? null, { ages: manifest.selection.ages });
  const countryOf = new Map(wikidata.teams);
  const index = personIndex(players);
  // The database's player is one of these when either of his names is.
  const samePerson = (people, { name, fullName, born }, nation) => samePersonIn(people, { name, born }, nation)
    || (fullName && fullName !== name ? samePersonIn(people, { name: fullName, born }, nation) : null);
  const edition = `${season} national team, computed`;
  // The national-team seasons' ages hold for the database's players too: under 14 or over 45 when the season starts is a
  // record of the wrong person or the wrong years.
  const { least, most } = manifest.selection.ages;
  const youngest = `${year - 1 - least}-07-01`, oldest = `${year - 2 - most}-07-01`;
  const ofAge = born => !/^\d{4}-\d{2}-\d{2}$/.test(born ?? '') || (born <= youngest && born > oldest);
  // First Wikidata's players, for every nation; then the database's, so that none is anyone Wikidata adds to any nation.
  const sides = [];
  for (const [nation, { pool, squad }] of ofTheDay) {
    if (fullXI(squad)) continue;
    const fielded = fielding.has(nation);
    const before = lineupOf(squad).rating;
    const row = { id: nation, name: NATIONS[nation][0], ea: squad.length, before, ...(fielded ? {} : { fielded: false }) };
    const teamElo = nationElo(nation);
    if (!teamElo) {
      // A nation of the day with no Elo played no match in the four years before, and fields no team (scripts/lib/football-norms.mjs).
      if (fielded) sides.push({ row, why: 'no Elo' });
      continue;
    }
    const T = fillTarget(teamElo.levelled, elo.levelledBest.elo, level, perHundredElo);
    let sameAsEa = 0; // candidates who are EA players already
    const candidates = (pools.get(nation) || []).map(wikidataName).filter(candidate => {
      if (!candidate || candidate.caps === 0) return false;
      const ea = samePersonIn(index, candidate, nation);
      if (ea) sameAsEa++;
      return !ea;
    });
    let held = 0;
    const rate = (m, eaSum, size) => {
      const added = addedSum(m, eaSum, size, T, manifest.profile);
      held = added.held;
      return spreadRatings(added.sum, profileOf(m, manifest.profile), playerRange(T, manifest.profile));
    };
    const filled = fillEleven({ pool, squad, candidates, rate });
    // The side so far: EA's players and Wikidata's.
    sides.push({ nation, pool, row, teamElo, T, held, sameAsEa, ea: filled ? filled.ea : squad, fromWikidata: filled ? filled.added : [],
      droppedEa: filled && fielded ? filled.droppedEa : [], benched: filled && !fielded ? filled.droppedEa : [] });
  }
  const wikidataPeople = personIndex(sides.flatMap(({ nation, fromWikidata = [] }) => fromWikidata.map(player => ({ name: player.name, nationId: nation,
    sourceInfo: { dateOfBirth: player.born ?? '', fullName: player.name } }))));

  const squads = new Map(), audit = [];
  let namedPlayers = 0;
  for (const { nation, pool, row, why, teamElo, T, held, sameAsEa, ea, fromWikidata, droppedEa, benched } of sides) {
    if (why) { audit.push({ ...row, why }); continue; }
    // The places still empty: the database's players of the nation, neither EA's nor Wikidata's.
    const theirs = named?.nations.get(nation) ?? null;
    let fromDatabase = [], heldNamed = 0, namedLeftOut = null;
    if (named && ea.length + fromWikidata.length < XI) {
      namedLeftOut = { age: 0, ea: 0, wikidata: 0 };
      const ordered = (theirs?.list ?? []).filter(candidate => {
        if (!ofAge(candidate.born)) namedLeftOut.age++;
        else if (samePerson(index, candidate, nation)) namedLeftOut.ea++;
        else if (samePerson(wikidataPeople, candidate, nation)) namedLeftOut.wikidata++;
        else return true;
        return false;
      }).map(candidate => ({ ...candidate, own: candidate.rating }));
      const side = [...ea, ...fromWikidata.map(player => ({ name: player.name, positions: player.positions, rating: player.rating,
        sourceInfo: { source: FILL_SOURCE, id: `wd:${player.qid}` } }))];
      const natural = naturalFootballRoles(side);
      const short = Object.fromEntries(ROLES.map(role => [role, QUOTA[role] - natural.roles.filter(r => r === role).length]));
      const places = XI - side.length;
      const taken = placeCandidates(short, places, ordered);
      // A nation's list stops at updateTeamNations' `most`: enough wherever every place is taken by a player in his own position.
      if (theirs?.cut && (taken.length < places || taken.some(player => player.outOfPosition))) {
        throw new Error(`${season}: ${NATIONS[nation][0]} reads past the ${theirs.list.length} players kept of the database's; raise updateTeamNations' most`);
      }
      if (taken.length) {
        const added = addedSum(taken.length, side.reduce((sum, player) => sum + player.rating, 0), side.length + taken.length, T, manifest.profile);
        heldNamed = added.held;
        const ratings = spreadRatings(added.sum, profileOf(taken.length, manifest.profile), playerRange(T, manifest.profile));
        fromDatabase = taken.sort(byDatabaseClaim).map((player, k) => ({ ...player, rating: ratings[k] }));
      }
    }

    const levelRow = { confederation: teamElo.confederation, level: teamElo.level, levelled: teamElo.levelled };
    if (!fromWikidata.length && !fromDatabase.length) {
      audit.push({ ...row, elo: teamElo.value, ...levelRow, T: round2(T), why: `no candidate for the ${XI - naturalFootballRoles(pool).squad.length} places`,
        sameAsEa, ...(namedLeftOut ? { namedLeftOut } : {}) });
      continue;
    }
    const used = new Set(ea.map(player => player.name));
    // Namesakes in one XI carry their birth year, as the computed seasons' do; one with no birth date keeps his name.
    const nameOf = (player, from) => {
      const shared = used.has(player.name) || from.filter(other => other.name === player.name).length > 1;
      used.add(player.name);
      return shared && player.born ? `${player.name} (${player.born.slice(0, 4)})` : player.name;
    };
    const records = [
      ...fromWikidata.map(player => filledPlayer(player, { edition, eloDate: elo.date, teamElo: teamElo.value, country: countryOf.get(player.team), name: nameOf(player, fromWikidata) })),
      ...fromDatabase.map(player => namedPlayer(player, { edition, eloDate: elo.date, teamElo: teamElo.value, database: named.source, name: nameOf(player, fromDatabase) })),
    ];
    namedPlayers += fromDatabase.length;
    const eaEntry = player => ({ rating: player.rating, id: player.sourceInfo.id, row: player.tuple, player });
    const file = [...ea.map(eaEntry), ...benched.map(eaEntry), ...records.map(record => ({ rating: record[2], id: record[3].id, row: record,
      player: { name: record[0], pos: record[1].split('/')[0], positions: record[1].split('/'), rating: record[2] } }))]
      .sort((a, b) => b.rating - a.rating || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const after = lineupOf(file.map(entry => entry.player));
    squads.set(nation, { players: file.map(entry => entry.row), strength: after.rating, added: records.length });
    const eaText = player => `${player.name} ${player.positions.join('/')} ${player.rating}`;
    audit.push({
      ...row, elo: teamElo.value, rank: teamElo.rank, ...levelRow, T: round2(T), after: after.rating, kept: ea.length,
      ...(held ? { held: held < 0 ? 'up to T + min D' : 'down to T + max D' } : {}),
      ...(fromWikidata.length ? { added: fromWikidata.map((player, k) => `${records[k][0]} ${records[k][1]} ${player.rating} ${player.caps ?? '?'} caps ${player.from}–${player.to}${player.ended ? '*' : ''} (${round2(player.figure)})`) } : {}),
      ...(fromDatabase.length ? { named: fromDatabase.map((player, k) => `${records[fromWikidata.length + k][0]} ${records[fromWikidata.length + k][1]} ${player.rating} ${player.caps} caps (${player.own})`),
        ...(heldNamed ? { namedHeld: heldNamed < 0 ? 'up to T + min D' : 'down to T + max D' } : {}) } : {}),
      ...(droppedEa.length ? { droppedEa: droppedEa.map(eaText) } : {}), ...(benched.length ? { benched: benched.map(eaText) } : {}),
      outOfPosition: after.slots.filter(slot => slot.outOfPosition).map(slot => `${slot.player.name} (${slot.player.pos} as ${slot.position})`),
      ...(after.slots.some(slot => !slot.player) ? { empty: after.slots.filter(slot => !slot.player).map(slot => slot.position) } : {}),
      sameAsEa, ...(namedLeftOut ? { namedLeftOut } : {}),
    });
  }
  const database = namedPlayers ? named.source : null;
  const source = {
    method: 'computed', computed: true, rawScale: 'Elo', snapshotDate: elo.date, retrieved: manifest.retrieved,
    conversion: fillConversion(manifest, { eloDate: elo.date, best: elo.levelledBest, level, levels: elo.levels, database }),
    players: { name: 'Wikidata', endpoint: manifest.sources.wikidata.endpoint, licence: manifest.sources.wikidata.licence,
      files: Object.fromEntries(manifest.sources.wikidata.files.map(file => [file.name, file.sha256])) },
    ...(database ? { database } : {}),
    results: { name: manifest.sources.results.name, commit: manifest.sources.results.commit, licence: manifest.sources.results.licence },
  };
  return { squads, source, audit: { level: round2(level), fullXIs: points.length, best: elo.best, levels: elo.levels, levelledBest: elo.levelledBest,
    ...(database ? { named: { database: database.version, players: namedPlayers } } : {}), nations: audit } };
}

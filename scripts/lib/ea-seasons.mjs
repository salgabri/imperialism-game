// The built-in earlier football seasons (docs/design/football-years.md): one roster of one EA FIFA / FC edition
// becomes that season's national squads, top-flight clubs and territory, in the data set format the game loads
// (src/engine/footballSets.js, kind 'ea'). No I/O here: scripts/build-ea-seasons.mjs reads the sources and writes the
// files, and tests build seasons from invented rows. Every EA player written is EA's own record, rating unchanged. A
// nation with fewer than eleven natural players keeps the ones it has; given the computed fills' facts (`fill`), a nation
// of the day has the places EA leaves empty filled by players capped for it that season, and given the Update Team's
// database of the season (`named`), the places still empty by players it records for the nation, each rated from its
// Elo and marked as an estimate (scripts/lib/football-fills.mjs).
//
// buildEaSeason reads the FIFA 15 – EA FC 24 export, buildSnapshotEaSeason the committed EA FC 26 snapshot and
// scripts/lib/ea-legacy-seasons.mjs joins the FIFA 07 – FIFA 14 sources. All hand their players to assembleEaSeason,
// so every season is made the same way.
import { NATIONS, HISTORIC_NATIONS, PACIFIC_ISLANDS, selectLineup } from '../../src/data/teams.js';
import { EA_ROLES, EA_SCALE, eaTupleOf, expandEaTuple } from '../../src/data/eaPlayers.js';
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import { FOOTBALL_SET_FORMAT, contentHash, presentClubs, serializeFootballSet, strongestBuilt, territoryFor } from '../../src/data/footballSetBuild.js';
import { BIG_LEAGUES } from '../../src/data/footballLeagues.js';
import { TOP_CLUBS } from '../../src/data/scopes.js';
import { pickFootballSquad } from '../../src/data/footballSquad.js';
import { NATION_ALIASES } from './football-data.mjs';
import { FOOTBALL_LEAGUES } from './first-divisions.mjs';
import { fillSeason } from './football-fills.mjs';

/**
 * EA's competition ids of Europe's first divisions, as the built-in club layer keys them (scripts/lib/first-divisions.mjs):
 * game league, map shape. A season takes its clubs from all of them and keeps the strongest TOP_CLUBS, as the built-in
 * season does.
 */
export const EA_LEAGUES = Object.freeze(Object.fromEntries(Object.entries(FOOTBALL_LEAGUES).map(([id, { league, country }]) => [id, [league, country]])));
/** EA's Rest of World: clubs of leagues an edition had no licence for (FIFA 20's Olympiacos, Shakhtar Donetsk, Spartak Moscow). */
export const REST_OF_WORLD = 76;

/** EA's nationality names as the game names its nations: the built-in rosters' aliases, plus older spellings. */
export const EA_NATION_ALIASES = {
  ...NATION_ALIASES,
  'Brunei Darussalam': 'Brunei', 'Czech Republic': 'Czechia', 'Guinea Bissau': 'Guinea-Bissau', 'Korea DPR': 'North Korea',
  Swaziland: 'Eswatini',
  // EA's website (EA FC 25).
  Holland: 'Netherlands',
};

/**
 * Nationalities with no shape of their own on the game's map, so no national team; their players still play for
 * their clubs. The built-in rosters leave the same people out of every nation.
 */
export const EA_NO_TEAM = [
  'Andorra', 'Antigua and Barbuda', 'Aruba', 'Bahrain', 'Barbados', 'Bermuda', 'Cabo Verde', 'Cape Verde Islands', 'Comoros', 'Curacao',
  'Faroe Islands', 'Gibraltar', 'Grenada', 'Guam', 'Hong Kong', 'Liechtenstein', 'Macau', 'Malta', 'Mauritius',
  'Montserrat', 'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines', 'San Marino',
  'São Tomé e Príncipe', 'Singapore', 'Turks and Caicos Islands',
  // EA's website (EA FC 25).
  'Curaçao', 'St. Kitts and Nevis', 'St. Lucia',
];

/** The CSV columns the build reads. */
export const EA_COLUMNS = ['player_id', 'player_url', 'fifa_version', 'fifa_update', 'update_as_of', 'short_name', 'long_name',
  'player_positions', 'overall', 'dob', 'club_team_id', 'club_name', 'league_id', 'nationality_name'];

export const SET_ID = /^ea-(?:fifa|fc)-\d{2}$/;
const CLUB_SIZE = 11;
// A SoFIFA link, absolute in older rows of the export and relative in newer ones.
const PLAYER_LINK = /^(?:https:\/\/sofifa\.com)?\/player\/(\d{1,10})\/([a-z0-9-]+)\/(\d{6})\/?$/;

// The audit lists the seven big leagues first, in their order, then the rest by name.
const leagueOrder = league => (BIG_LEAGUES.includes(league) ? BIG_LEAGUES.indexOf(league) : BIG_LEAGUES.length);
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const seasonOf = year => `${year - 1}/${String(year % 100).padStart(2, '0')}`;
const count = (map, key) => { map[key] = (map[key] || 0) + 1; };

/**
 * Build one season. `rows` are the export's rows as objects keyed by EA_COLUMNS (other editions' rows are skipped);
 * `edition` is `{ id, fifaVersion, edition, update }` from scripts/data/ea-seasons.json; `dataset` the export's page.
 * Returns `{ doc, text, audit, warnings }`. Throws on a nationality that is neither a game nation nor listed in
 * EA_NO_TEAM, a row EA's format does not allow, or rows from more than one roster or date.
 */
export function buildEaSeason(rows, { id, fifaVersion, edition, update }, { dataset, federations = FOOTBALL_FEDERATIONS, assemble = assembleEaSeason } = {}) {
  if (!SET_ID.test(id)) throw new Error(`Season id ${id} is not like ea-fifa-15 or ea-fc-24`);
  const mine = rows.filter(row => Number(row.fifa_version) === fifaVersion && Number(row.fifa_update) === update);
  if (!mine.length) throw new Error(`${edition}: the export has no rows of roster update ${update}`);
  const dates = [...new Set(mine.map(row => row.update_as_of))];
  if (dates.length !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(dates[0])) throw new Error(`${edition}: roster dates ${dates.join(', ')}, not one`);
  const rosters = new Set();
  for (const row of mine) {
    const link = PLAYER_LINK.exec(row.player_url);
    if (!link || link[1] !== row.player_id) throw new Error(`${edition}: player ${row.player_id} links to ${JSON.stringify(row.player_url)}`);
    rosters.add(link[3]);
  }
  if (rosters.size !== 1) throw new Error(`${edition}: rows from rosters ${[...rosters].join(', ')}, not one`);
  const source = { provider: 'EA Sports', edition, update, roster: [...rosters][0], snapshotDate: dates[0], url: dataset, rawScale: EA_SCALE };
  const restOfWorld = new Map();
  const leagueOf = row => {
    const league = Number(row.league_id), club = Number(row.club_team_id);
    if (league !== REST_OF_WORLD || !club) return EA_LEAGUES[league] || null;
    if (!restOfWorld.has(club)) restOfWorld.set(club, { name: row.club_name, ...restOfWorldLeague(rows, club, fifaVersion, update) });
    return restOfWorld.get(club).league;
  };
  const records = mine.map(row => ({
    eaId: row.player_id, name: row.short_name, fullName: row.long_name, overall: row.overall, positions: row.player_positions,
    keys: row.player_positions.split(',').map(key => key.trim()), dob: row.dob, nationality: row.nationality_name,
    club: row.club_name, slug: PLAYER_LINK.exec(row.player_url)[2],
    // Clubs by EA's competition id: the export names each club's league as it is in a later edition (FIFA 15's
    // Burnley sits in "Championship"), but its id is the edition's own.
    clubKey: Number(row.club_team_id) || null, league: leagueOf(row),
    // Every club's own competition, first division or not, for the earlier seasons' country maps (scripts/lib/season-country-clubs.mjs).
    leagueId: Number(row.league_id) || null,
  }));
  // The audit names each Rest of World club and the league it plays in, or why it plays in none.
  const placed = [...restOfWorld.values()].map(({ name, league, from }) => `${name}: ${league ? `${league[0]}, as in ${from}` : 'in no European first division in any edition'}`).sort();
  return assemble(records, { id, year: 2000 + fifaVersion, edition, update, source, federations, ...(placed.length ? { auditExtra: { restOfWorld: placed } } : {}) });
}

// Each export's clubs by EA club id: the first division each is in, edition by edition (a WeakMap, so one export is read once).
const clubLeagues = new WeakMap();

/**
 * The first division a Rest of World club plays in: the one EA puts the same club id in, in the export's nearest other
 * edition (launch rosters, roster update `update`), the later of two as near: FIFA 20's Olympiacos is FIFA 21's Greek
 * Super League club. `{ league: EA_LEAGUES entry or null, from: 'FIFA 21' }`.
 */
export function restOfWorldLeague(rows, club, fifaVersion, update) {
  let byClub = clubLeagues.get(rows);
  if (!byClub) {
    byClub = new Map();
    for (const row of rows) {
      const league = Number(row.league_id), id = Number(row.club_team_id);
      if (!id || !EA_LEAGUES[league] || Number(row.fifa_update) !== update) continue;
      const versions = byClub.get(id) || byClub.set(id, new Map()).get(id);
      versions.set(Number(row.fifa_version), league);
    }
    clubLeagues.set(rows, byClub);
  }
  const versions = [...(byClub.get(club) || new Map())].filter(([version]) => version !== fifaVersion)
    .sort(([a], [b]) => Math.abs(a - fifaVersion) - Math.abs(b - fifaVersion) || b - a);
  if (!versions.length) return { league: null, from: null };
  const [version, league] = versions[0];
  return { league: EA_LEAGUES[league], from: version >= 24 ? `EA FC ${version}` : `FIFA ${version}` };
}

/**
 * Build one season from a committed EA snapshot (scripts/data/ea-fc26.csv): the players loadEaPlayers keeps, so EA's
 * generated players are already gone, all of one SoFIFA roster and date. `edition` is a snapshots entry of
 * scripts/data/ea-seasons.json; `dataset` the snapshot's page. Returns `{ doc, text, audit, warnings }`.
 */
export function buildSnapshotEaSeason(players, { id, fifaVersion, edition, update }, { dataset, federations = FOOTBALL_FEDERATIONS, assemble = assembleEaSeason } = {}) {
  if (!SET_ID.test(id)) throw new Error(`Season id ${id} is not like ea-fifa-15 or ea-fc-24`);
  const rosters = new Set(), dates = new Set();
  const records = players.map(player => {
    const info = player.sourceInfo;
    const link = PLAYER_LINK.exec(info.url);
    if (!link || `ea:${link[1]}` !== info.id) throw new Error(`${edition}: player ${info.id} links to ${JSON.stringify(info.url)}`);
    if (info.edition !== edition || info.update !== update) throw new Error(`${edition}: player ${info.id} is from ${info.edition} update ${info.update}`);
    rosters.add(link[3]);
    dates.add(info.snapshotDate);
    return { eaId: link[1], name: player.name, fullName: info.fullName, overall: player.rating, positions: info.naturalPositions.join(', '),
      keys: info.naturalPositions, dob: info.dateOfBirth, nationality: info.nationality, club: info.club, slug: link[2],
      clubKey: info.clubId, league: EA_LEAGUES[player.leagueId] || null, leagueId: player.leagueId ?? null };
  });
  if (rosters.size !== 1) throw new Error(`${edition}: rows from rosters ${[...rosters].join(', ')}, not one`);
  if (dates.size !== 1) throw new Error(`${edition}: roster dates ${[...dates].join(', ')}, not one`);
  const source = { provider: 'EA Sports', edition, update, roster: [...rosters][0], snapshotDate: [...dates][0], url: dataset, rawScale: EA_SCALE };
  return assemble(records, { id, year: 2000 + fifaVersion, edition, update, source, federations });
}

/**
 * One season from its players, whatever the source. `records` are EA's player records:
 * `{ eaId, name, fullName, overall, positions, keys, dob, nationality, club, slug, clubKey, league }`, where `keys`
 * are EA position codes, `positions` the source's own text of them (for messages), `dob` is YYYY-MM-DD or empty,
 * `clubKey` groups a club's players and `league` is an EA_LEAGUES entry `[game league, map shape]` or null (not one of
 * Europe's first divisions). The season is `{ id, year, edition, update, source, federations }`, plus `auditExtra` (fields
 * the audit adds after the snapshot date), `everyLeague` (stop, not warn, on one of the seven big leagues left with no
 * club), `noClubs` (a season with nations only, so a league with no club is no news), `fill` (the computed fills'
 * facts for the season: `{ elo, wikidata, manifest }`, scripts/lib/football-fills.mjs fillSeason), `named` (the Update
 * Team's database of the season, its players by nation: scripts/lib/update-team-fill.mjs updateTeamNations) and `field`
 * (the season's field by results, scripts/lib/europe-field.mjs resultsField). The season keeps Europe's strongest TOP_CLUBS
 * clubs: by results where `field` is given, else by the ratings of their XIs. Returns `{ doc, text, audit, warnings }`.
 */
export function assembleEaSeason(records, { id, year, edition, update, source, federations = FOOTBALL_FEDERATIONS, auditExtra = {}, everyLeague = false, noClubs = false, fill = null, named = null, field = null }) {
  const warnings = [];
  const warn = message => warnings.push(message);
  const { players, noTeam } = eaPlayersOf(records, { edition, source });

  const pools = new Map();
  for (const player of players) if (player.nationId) (pools.get(player.nationId) || pools.set(player.nationId, []).get(player.nationId)).push(player);
  const nations = {}, nationAudit = [], picks = {};
  // Tonga, Samoa and the Cook Islands are listed only when the edition rates a player of theirs, as none does, or when the
  // fill completes the season's nations: the one scale fields them (src/engine/footballNorms.js), and Wikidata and the
  // Update Team's databases name their players. Without them a season plays as on the map it was built for, where they
  // field no team (src/engine/footballSets.js).
  const islands = !!fill || PACIFIC_ISLANDS.some(nation => pools.get(nation)?.length);
  for (const [nation, rec] of Object.entries(NATIONS)) {
    if (!islands && PACIFIC_ISLANDS.includes(nation)) continue;
    // East Germany is no EA nation: a nation of the map's earlier years is listed only with players of its own.
    if (HISTORIC_NATIONS.includes(nation) && !pools.get(nation)?.length) continue;
    const pool = pools.get(nation) || [];
    const squad = pickFootballSquad(pool);
    const lineup = selectLineup({ sport: 'football', squad });
    nations[nation] = [Math.round(lineup.rating), pool.length, squad.map(player => player.tuple)];
    nationAudit.push({ id: nation, name: rec[0], pool: pool.length, players: squad.length, strength: nations[nation][0],
      naturalLineup: squad.length === CLUB_SIZE && lineup.slots.every(slot => slot.player && !slot.outOfPosition) });
    picks[nation] = { pool, squad };
  }
  let fillSource = null, fillAudit = null;
  if (fill) {
    const filled = fillSeason({ nations: picks, players, fill: { ...fill, year, season: seasonOf(year) }, named, federations });
    for (const [nation, { players: list, strength, added }] of filled.squads) {
      nations[nation] = [Math.round(strength), nations[nation][1] + added, list];
      const row = nationAudit.find(entry => entry.id === nation);
      const lineup = selectLineup({ sport: 'football', squad: list.map(expandListed) });
      // A nation EA fields no side of keeps every EA player, so one may list more than an XI.
      Object.assign(row, { players: list.length, strength: nations[nation][0], computed: added,
        naturalLineup: list.length >= CLUB_SIZE && lineup.slots.every(slot => slot.player && !slot.outOfPosition) });
    }
    if (filled.squads.size) fillSource = filled.source;
    fillAudit = filled.audit;
  }
  return assembleEaClubs(players, { id, year, edition, update, source, fill: fillSource, federations,
    auditExtra: fillAudit ? { ...auditExtra, fill: fillAudit } : auditExtra, everyLeague, noClubs, warnings, warn, noTeam, nations, nationAudit, records, field });
}

/** A nation's listed player as selectLineup reads him: an EA tuple, or a computed record `[name, 'DF/MF', rating, source]`. */
function expandListed(entry) {
  if (entry.length === 4) {
    const [name, listed, rating] = entry;
    const positions = listed.split('/');
    return { name, pos: positions[0], positions, rating };
  }
  const [name, pos, rating, sourceInfo] = expandEaTuple(entry, { edition: '', update: 0, snapshotDate: '', roster: '000000' });
  return { name, pos, positions: sourceInfo.positions, rating };
}

/**
 * EA's player records (assembleEaSeason's `records`) as the season writes them: `{ players, noTeam }`, each player
 * `{ name, pos, positions, rating, sourceInfo, tuple, nationId, clubKey, league }` with EA's tuple, checked to rebuild
 * exactly, and `noTeam` the nationalities with no national team, counted. Throws on a row EA's format does not allow or a
 * nationality that is neither a game nation nor listed in EA_NO_TEAM. Shared with the earlier seasons' country maps
 * (scripts/lib/season-country-clubs.mjs), so a club's players are the same tuples in both.
 */
export function eaPlayersOf(records, { edition, source }) {
  const nationIds = new Map(Object.entries(NATIONS).map(([nation, rec]) => [rec[0], nation]));
  const noTeamNames = new Set(EA_NO_TEAM);
  const unmapped = {}, noTeam = {}, seen = new Set();
  const players = records.map(record => {
    const eaId = Number(record.eaId);
    if (!Number.isInteger(eaId) || seen.has(eaId)) throw new Error(`${edition}: invalid or repeated player id ${record.eaId}`);
    seen.add(eaId);
    const { keys } = record;
    if (keys.some(key => !Object.hasOwn(EA_ROLES, key))) throw new Error(`${edition}: player ${eaId} has positions ${record.positions}`);
    const overall = Number(record.overall);
    if (!Number.isInteger(overall) || overall < 1 || overall > EA_SCALE) throw new Error(`${edition}: player ${eaId} has overall ${record.overall}`);
    if (record.dob && !/^\d{4}-\d{2}-\d{2}$/.test(record.dob)) throw new Error(`${edition}: player ${eaId} has date of birth ${record.dob}`);
    const name = record.name.trim(), fullName = record.fullName.trim(), nationality = record.nationality.trim();
    if (!name || !nationality) throw new Error(`${edition}: player ${eaId} has no name or nationality`);
    const nationId = nationIds.get(EA_NATION_ALIASES[nationality] || nationality) ?? null;
    if (!nationId) count(noTeamNames.has(nationality) ? noTeam : unmapped, nationality);
    const tuple = [eaId, name, fullName && fullName !== name ? fullName : 0, overall, keys.join(','), nationality,
      record.club.trim(), record.dob || '', record.slug];
    const [, pos, rating, sourceInfo] = expandEaTuple(tuple, source);
    if (JSON.stringify(eaTupleOf(name, sourceInfo)) !== JSON.stringify(tuple)) throw new Error(`${edition}: player ${eaId} does not rebuild from its tuple`);
    return { name, pos, positions: sourceInfo.positions, rating, sourceInfo, tuple, nationId, clubKey: record.clubKey, league: record.league };
  });
  const unmappedNames = Object.keys(unmapped).sort();
  if (unmappedNames.length) {
    throw new Error(`${edition}: nationalities with no game nation, and not listed as having no team: `
      + `${unmappedNames.map(nation => `${nation} (${unmapped[nation]} players)`).join(', ')}. Add them to EA_NATION_ALIASES or EA_NO_TEAM`);
  }
  return { players, noTeam };
}

/** assembleEaSeason's clubs, territory and document, from its players and nations. */
function assembleEaClubs(players, { id, year, edition, update, source, fill = null, federations, auditExtra, everyLeague, noClubs, warnings, warn, noTeam, nations, nationAudit, records, field = null }) {
  const byClub = new Map();
  for (const player of players) {
    const { league } = player;
    if (!league || !player.clubKey) continue;
    if (!byClub.has(player.clubKey)) byClub.set(player.clubKey, { name: player.sourceInfo.club, league: league[0], country: league[1], pool: [] });
    const club = byClub.get(player.clubKey);
    if (club.name !== player.sourceInfo.club || club.league !== league[0]) throw new Error(`${edition}: club ${player.clubKey} has two names or leagues`);
    club.pool.push(player);
  }
  // Every first division's clubs with eleven players; the season keeps Europe's strongest TOP_CLUBS of them. The audit
  // lists the seven big leagues and every other league the edition has, each with its clubs, those kept and those short.
  const built = [], leagueAudit = new Map(BIG_LEAGUES.map(league => [league, { clubs: 0, kept: 0, short: [] }]));
  const auditOf = league => leagueAudit.get(league) || leagueAudit.set(league, { clubs: 0, kept: 0, short: [] }).get(league);
  for (const club of byClub.values()) {
    const squad = pickFootballSquad(club.pool);
    if (squad.length < CLUB_SIZE) {
      auditOf(club.league).short.push({ name: club.name, players: squad.length });
      continue;
    }
    auditOf(club.league).clubs++;
    built.push({ name: club.name, league: club.league, country: club.country, str: Math.round(mean(squad.map(p => p.rating))), squad });
  }
  for (const league of BIG_LEAGUES) {
    if (leagueAudit.get(league).clubs || noClubs) continue;
    if (everyLeague) throw new Error(`${edition}: no ${league} club has eleven players`);
    warn(`No ${league} clubs in ${edition}`);
  }
  // The season's clubs: by results (`field`), a club EA lacks filled from another source where the field has one, else
  // the strongest XIs.
  const picked = field ? field(built) : { clubs: strongestBuilt(built, TOP_CLUBS), clubFill: null, audit: null };
  const clubs = presentClubs(picked.clubs, warn, { ranked: !!field, idOf: picked.idOf, reserved: picked.reserved });
  for (const club of clubs) auditOf(club.league).kept++;

  const territory = territoryFor(federations, year);
  // A computed player (`[name, position, rating, source]`) is no EA record: `computed` counts them, where a season has any;
  // a filled club's players are the other source's (`filled`).
  const isEa = tuple => tuple.length !== 4;
  const listed = Object.values(nations).flatMap(([, , squad]) => squad);
  const written = new Set([...listed.filter(isEa), ...clubs.filter(club => !club.fill).flatMap(club => club.squad)].map(tuple => tuple[0]));
  const computed = listed.filter(tuple => !isEa(tuple)).length;
  const filled = clubs.filter(club => club.fill).reduce((sum, club) => sum + club.squad.length, 0);
  const coverage = {
    players: written.size, nations: nationAudit.filter(n => n.players).length,
    completeXIs: nationAudit.filter(n => n.naturalLineup).length, clubs: clubs.length, leagues: new Set(clubs.map(club => club.league)).size,
    ...(computed ? { computed } : {}), ...(filled ? { filled } : {}),
  };
  const doc = { format: FOOTBALL_SET_FORMAT, kind: 'ea', id, version: '', year, season: seasonOf(year), label: edition, local: false,
    // The computed fills' rule and inputs, where the season lists any (scripts/lib/football-fills.mjs): beside EA's source, which
    // the season's country maps credit as it is. A club EA lacks comes from `clubFill`'s source, on EA's scale by its line.
    source, ...(fill ? { fill } : {}), ...(picked.clubFill ? { clubFill: picked.clubFill } : {}), nations, clubs, territory, coverage };
  doc.version = `${id}-${contentHash(doc)}`;
  // The nations short of a natural XI, as "id name (players)": the rest is in the season file itself.
  const shortNations = nationAudit.filter(n => !n.naturalLineup).map(n => `${n.id} ${n.name} (${n.players})`);
  const audit = { id, version: doc.version, edition, update, roster: source.roster, snapshotDate: source.snapshotDate, ...auditExtra,
    rows: records.length, noTeam, coverage, leagues: Object.fromEntries([...leagueAudit].sort(([a], [b]) => leagueOrder(a) - leagueOrder(b) || (a < b ? -1 : 1))),
    ...(picked.audit ? { field: picked.audit } : {}), territory, shortNations, warnings };
  return { doc, text: serializeFootballSet(doc), audit, warnings };
}

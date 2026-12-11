// Build basketball's national teams of the earlier seasons (docs/design/basketball-nations-history.md) from FIBA's own
// history pages (scripts/data/fiba-history/*.json, npm run sync:fiba-history): one nations-only season a year, each
// nation's five starters of the championships of the season's summer and the one before.
//
//   npm run build:fiba-seasons            writes public/basketball/fiba-<year>.json, src/data/fibaSeasons.js and
//                                         docs/design/fiba-seasons-audit.json
//   --check                               builds every file and compares it byte for byte, writes nothing
//
// It reads data-src/ too: the NBA's ratings of each season (scripts/build-nba-seasons.mjs's sources: 2K Archive's NBA
// 2K table, the computed seasons' Basketball-Reference tables) and Basketball-Reference's player careers (birth dates),
// so an NBA player of the season keeps the rating his club plays him at. The EuroLeague's estimates come from the
// committed snapshots (scripts/data/euroleague-seasons/).
//
// A season's nations: those whose championships of the two summers name at least five players, the FIELDED best of
// them by Elo after the season's summer (the Elo of every FIBA championship game since 1932, fitted here). Each fields
// its five starters (scripts/lib/fiba-seasons.mjs chooseFive): an NBA or EuroLeague player of the season at his rating
// there, every other player placed in the five by his contribution around the nation's level, read off its Elo by the
// line the built-in national teams draw (levelLine below).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { contentHash, serializeFootballSet } from '../src/data/footballSetBuild.js';
import { HISTORIC_NATIONS, HISTORIC_THROUGH, HOME_NATIONS, NATIONS } from '../src/data/teams.js';
import { NBA_LEAGUE_AVERAGES } from '../src/data/nbaLeagueAverages.js';
import { ABA_LEAGUE_AVERAGES } from '../src/data/abaLeagueAverages.js';
import { ROSTERS } from '../src/data/rosters.basketball.js';
import { prepareMatch, sampleResult } from '../src/sports/basketball.js';
import { makeRng } from '../src/data/teams.js';
import { nameKey, positionsOf, readArchive, readComputedSources, readSeasonSources, readTable } from './lib/nba-seasons.mjs';
import { euroleagueSeasons, gameYearOf } from './lib/euroleague-seasons.mjs';
import { federationLands, federationOf } from './lib/nhl-seasons.mjs';
import {
  FIBA_CODES, OFF_POSITION, OWN_CODES, POSITIONS, RATED_SHIFT, chooseFive, fitLine, fittedElo, fiveProfile, gamesOfEditions, nationEditions, positionsText, rateFive,
  readFibaHistory, seasonElo, seasonPlayers, seasonPoints, slotsOf, usualCode,
} from './lib/fiba-seasons.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(root, 'public/basketball');
const LISTING = path.join(root, 'src/data/fibaSeasons.js');
const AVERAGES = path.join(root, 'src/data/fibaLeagueAverages.js');
const AUDIT = path.join(root, 'docs/design/fiba-seasons-audit.json');
const CAREERS = 'data-src/research-gaps/basketball/kaggle-sumitrodatta-v57/Player Career Info.csv';

// The seasons built: from 1946/47, the first after the war (EuroBasket 1946 and 1947), to 2025/26, the last before the
// built-in season.
const FIRST_YEAR = Number(process.argv.find(arg => arg.startsWith('--from='))?.slice(7) ?? 1947);
const LAST_YEAR = 2026;
// The nations a season fields at most, best first by Elo: as many as the built-in season's real sides (40), so a
// season's weakest championship sides stay out.
const FIELDED = 40;
// The fewest nations a season fields: a year whose two summers gave fewer is left out (the audit names it).
const LEAST_NATIONS = 8;
// The Elo constants tried; the pair with the least log loss over every game is used (the audit lists them all).
const ELO_GRID = Object.freeze({ k: [30, 40, 50, 60, 70, 80, 100], home: [30, 60, 90, 120, 150, 180] });
const SOURCE_URL = 'https://www.fiba.basketball/en/history';
// FIBA opened its championships to the NBA's players in April 1989: before 1989/90 a national team's players were
// amateurs when they played for it, and none takes an NBA rating, even one who turned professional that season.
const FIRST_PROFESSIONAL_YEAR = 1990;
// The rank of the EuroLeague player whose rating a player of neither league may not pass (main's ceilings).
const CEILING_RANK = 10;

const args = process.argv.slice(2);
const unknown = args.filter(arg => arg !== '--check' && !arg.startsWith('--from='));
if (unknown.length) throw new Error(`Unknown option ${unknown[0]}`);
const check = args.includes('--check');

// ---------- the NBA's and the EuroLeague's ratings ----------

/** Each NBA season's players by name key → `{ name, rating, positions }`, as scripts/build-nba-seasons.mjs rates them. */
async function nbaRatings() {
  const { manifest, arenas, years, archived } = await readArchive(root);
  const sources = await readSeasonSources(root, manifest, years);
  const computed = await readComputedSources(root, manifest, { ...years, ...archived }, { arenas, sources, leagueAverages: NBA_LEAGUE_AVERAGES, abaLeagueAverages: ABA_LEAGUE_AVERAGES });
  const byYear = new Map();
  for (const year of manifest.seasons) {
    const players = sources[String(year)]?.players ?? computed?.seasons[String(year)]?.players ?? years[String(year)] ?? [];
    const roster = new Map();
    for (const p of players) {
      if (p.t === 'FA' || !Number.isInteger(p.o) || typeof p.n !== 'string') continue;
      const key = nameKey(p.n);
      // A player listed for two clubs (traded) is one man: his better rating.
      if (roster.has(key) && roster.get(key).rating >= p.o) continue;
      roster.set(key, { key, name: p.n.trim(), rating: p.o, positions: positionsOf(p.p) });
    }
    byYear.set(Number(year), roster);
  }
  return byYear;
}

/**
 * Basketball-Reference's careers: `{ byBorn: Map(date → [career]), byKey: Map(name key → [career]), bySurname: Map(last
 * name → [career]) }`.
 */
function careers() {
  const rows = readTable(readFileSync(path.join(root, CAREERS), 'utf8'), ['player', 'pos', 'birth_date', 'from', 'to'], 'Player Career Info.csv');
  const byBorn = new Map(), byKey = new Map(), bySurname = new Map();
  for (const row of rows) {
    const career = { name: row.player, key: nameKey(row.player), pos: row.pos, born: row.birth_date || null, from: Number(row.from), to: Number(row.to) };
    if (career.born) { if (!byBorn.has(career.born)) byBorn.set(career.born, []); byBorn.get(career.born).push(career); }
    if (!byKey.has(career.key)) byKey.set(career.key, []);
    byKey.get(career.key).push(career);
    const last = career.key.split(' ').at(-1);
    if (!bySurname.has(last)) bySurname.set(last, []);
    bySurname.get(last).push(career);
  }
  return { byBorn, byKey, bySurname };
}

/** A nation id for a EuroLeague nationality code, whatever the year (its players' nationality is today's). */
const nationOfNationality = code => (Object.hasOwn(FIBA_CODES, code) ? FIBA_CODES[code] : OWN_CODES.get(code) ?? null);

/** Each EuroLeague season's players by the NBA season it is played beside: `[{ key, code, name, nation, rating, positions }]`. */
function euroleagueRatings() {
  const { seasons } = euroleagueSeasons(root);
  const byYear = new Map();
  for (const season of seasons) {
    const shift = new Map(season.clubs.map(club => [club.source, club.move?.shift ?? 0]));
    byYear.set(gameYearOf(season.year), season.players.filter(player => Number.isFinite(player.rating)).map(player => ({
      key: nameKey(player.name), code: player.code, name: player.name, nation: nationOfNationality(player.nationality),
      rating: Math.max(1, Math.min(99, player.rating + (shift.get(player.club) ?? 0))), positions: player.positions })));
  }
  return byYear;
}

const tokens = key => key.split(' ').filter(Boolean);
/**
 * Whether one name key holds the other's every name, both first names the same: FIBA's full names (Emanuel David
 * Ginobili, Sergio Llull Melia) and the EuroLeague's short ones (Emanuel Ginobili, Sergio Llull).
 */
const within = (a, b) => {
  const [short, long] = tokens(a).length <= tokens(b).length ? [tokens(a), tokens(b)] : [tokens(b), tokens(a)];
  return short.length >= 2 && short[0] === long[0] && short.every(name => long.includes(name));
};
/** Whether two name keys can be one man's: a surname of either among the other's names. */
const sameSurname = (a, b) => tokens(a).includes(tokens(b).at(-1)) || tokens(b).includes(tokens(a).at(-1));

// FIBA's pages give some birth dates with the day and the month the other way round (Roko Ukić's 1984-12-05, 5 December
// 1984 for Basketball-Reference's 12 May).
const swapped = born => (/^\d{4}-\d{2}-\d{2}$/.test(born ?? '') ? `${born.slice(0, 4)}-${born.slice(8, 10)}-${born.slice(5, 7)}` : null);

/**
 * A player's Basketball-Reference career, or null: by his birth date (or that date's day and month swapped) and surname;
 * else by his whole name while his career spans the season; else by his surname and first initial while his career
 * spans the season and, where FIBA gives one, in his birth year. Only a single match counts.
 */
function careerOf(career, player, key, year) {
  const spans = c => c.from <= year && year <= c.to;
  const steps = [
    () => (player.born ? [...new Set([...(career.byBorn.get(player.born) || []), ...(career.byBorn.get(swapped(player.born)) || [])])].filter(c => sameSurname(c.key, key)) : []),
    () => (career.byKey.get(key) || []).filter(spans),
    () => (career.bySurname.get(tokens(key).at(-1)) || []).filter(c => spans(c) && c.key[0] === key[0]
      && (!player.born || !c.born || c.born.slice(0, 4) === player.born.slice(0, 4))),
  ];
  for (const step of steps) {
    const found = step();
    if (found.length) return found.length === 1 ? found[0] : null;
  }
  return null;
}

/**
 * The ratings a player of nation `nation` takes in the season ending in `year`: his NBA club's (his career found by
 * careerOf, then his name in the season's game, by Basketball-Reference's or FIBA's, else, the one of his surname and
 * first initial: Patty Mills is Patrick Mills there), else his EuroLeague club's (by his FIBA id where the season is
 * FIBA's own, 1991/92 to 1999/2000, else by his whole name, else the names of his shorter one (within), else his
 * surname, first initial and nationality: Emanuel David Ginobili is the EuroLeague's Emanuel Ginobili, of Italy's
 * passport, and Sergio Llull Melia its Sergio Llull).
 * `{ rated, career }`.
 */
function matcher(nba, career, euroleague) {
  return (player, nation, year) => {
    const key = nameKey(player.name);
    const man = careerOf(career, player, key, year);
    const roster = year >= FIRST_PROFESSIONAL_YEAR ? nba.get(year) : null;
    const initialed = () => {
      const hits = [...roster.values()].filter(p => tokens(p.key).at(-1) === tokens(man.key).at(-1) && p.key[0] === man.key[0]);
      return hits.length === 1 ? hits[0] : null;
    };
    const inNba = man && roster ? roster.get(man.key) ?? roster.get(key) ?? (man.from <= year && year <= man.to ? initialed() : null) : null;
    if (inNba) return { rated: { name: inNba.name, rating: inNba.rating, positions: inNba.positions, source: 'nba' }, career: man };
    const list = euroleague.get(year) || [];
    const unique = hits => [...new Map(hits.map(hit => [hit.code, hit])).values()];
    let hits = list.filter(p => p.code === `F${player.id}`);
    if (hits.length !== 1) hits = unique(list.filter(p => p.key === key));
    if (hits.length !== 1) hits = unique(list.filter(p => within(p.key, key)));
    if (hits.length !== 1) {
      const compatible = p => p.nation && (p.nation === nation || federationOf(p.nation, year) === nation);
      hits = unique(list.filter(p => tokens(p.key).at(-1) === tokens(key).at(-1) && p.key[0] === key[0] && compatible(p)));
    }
    if (hits.length === 1) return { rated: { name: hits[0].name, rating: hits[0].rating, positions: hits[0].positions, source: 'euroleague' }, career: man };
    return { rated: null, career: man };
  };
}

// ---------- a season ----------

const onMap = (nation, year) => !HISTORIC_NATIONS.includes(nation) || year <= HISTORIC_THROUGH[nation];

/** The estimate's mark (src/data/estimates.js) a player rated here carries, by who rated him. */
const sourceOf = player => (player.ratedBy === 'computed' ? { source: 'estimate', edition: 'Estimated', league: 'International basketball', id: `fiba:${player.id}` }
  : player.ratedBy === 'euroleague' ? { source: 'estimate', edition: 'Estimated', league: 'EuroLeague' } : null);

function conversionText(line, profile) {
  const fixed = value => Number(value.toFixed(3));
  return `computed: each nation's level = ${fixed(line.intercept)} + ${fixed(line.slope)} * (its Elo after the season's summer - the mean Elo of the season's 16 best), `
    + `the line of the built-in national teams' strengths on their Elo (r ${fixed(line.r)}); its five the players of its championships of the season's summer (counted twice) and the one before `
    + `with the most playing time whose positions fit, a slot off position costing ${OFF_POSITION} of a starter's minutes; an NBA player of the season at his NBA rating, `
    + `a EuroLeague player at his EuroLeague estimate; every other at the nation's level ${profile.map(value => (value >= 0 ? `+${value}` : `${value}`)).join(', ')} `
    + 'by his rank in the five by efficiency (points before FIBA kept it) over a starter\'s share, those so placed moved together to give the five the nation\'s level '
    + `(by ${RATED_SHIFT} at most beside NBA or EuroLeague players); NBA ratings from ${FIRST_PROFESSIONAL_YEAR - 1}/${String(FIRST_PROFESSIONAL_YEAR % 100).padStart(2, '0')}, when FIBA opened its championships to them`;
}

function buildSeason(year, { editions, elo, line, profile, match, ceilings }) {
  const players = seasonPlayers(editions, year);
  const ranks = seasonElo(elo, year);
  const candidates = [...players].filter(([nation, list]) => list.length >= POSITIONS.length && ranks.has(nation) && onMap(nation, year)
    && !HOME_NATIONS.includes(nation)).sort((a, b) => ranks.get(b[0]).elo - ranks.get(a[0]).elo || a[0].localeCompare(b[0]));
  const fielded = candidates.slice(0, FIELDED);
  const nations = {}, audit = [];
  const counts = { nba: 0, euroleague: 0, computed: 0 };
  for (const [nation, list] of fielded) {
    const enriched = list.map(player => {
      const { rated, career } = match(player, nation, year);
      const fromRated = rated?.positions?.length ? rated.positions.map(p => POSITIONS.indexOf(p)).filter(i => i >= 0) : null;
      const fiba = slotsOf(usualCode(player.codes));
      const nba = career ? slotsOf(career.pos) : null;
      const slots = fromRated?.length ? fromRated : fiba ?? nba;
      return { ...player, rated, slots, slotSource: fromRated?.length ? rated.source : fiba ? 'fiba' : nba ? 'basketball-reference' : null };
    });
    const five = chooseFive(enriched);
    if (!five) continue;
    const level = ranks.get(nation);
    const target = line.intercept + line.slope * level.relative;
    const rated = rateFive(five, target, profile, { ceiling: ceilings.get(year) });
    const named = new Set();
    const squad = rated.map(player => {
      let name = player.rated?.name ?? player.name;
      // Two of one name in a five (Ibrahima Mbengue, Senegal 2015): the second is told apart by his birth year.
      if (named.has(name)) name = `${name} (${player.born?.slice(0, 4) ?? player.id})`;
      named.add(name);
      counts[player.ratedBy]++;
      const source = sourceOf(player);
      return source ? [name, positionsText(player), player.rating, source] : [name, positionsText(player), player.rating];
    });
    const str = Math.round(squad.reduce((sum, player) => sum + player[2], 0) / squad.length);
    nations[nation] = [str, squad.length, squad];
    audit.push({ nation, name: NATIONS[nation][0], elo: Math.round(level.elo), rank: level.rank, target: Number(target.toFixed(1)), str, pool: list.length,
      five: rated.map(player => [player.rated?.name ?? player.name, POSITIONS[player.slot], player.rating, player.ratedBy, player.placedBy,
        Number(player.playing.toFixed(2)), Number(player.contribution.toFixed(2))]) });
  }
  const ids = Object.keys(nations).sort();
  const sorted = Object.fromEntries(ids.map(id => [id, nations[id]]));
  const fieldedSet = new Set(ids);
  const merged = Object.fromEntries(HOME_NATIONS.map(home => [home, '826']));
  Object.assign(merged, federationLands(year, fieldedSet));
  const inactive = Object.keys(NATIONS).filter(key => onMap(key, year) && !fieldedSet.has(key) && !Object.hasOwn(merged, key));
  const window = editions.filter(edition => edition.season === year || edition.season === year - 1);
  const doc = {
    format: 1, kind: 'fiba', id: `fiba-${year}`, version: '', year, season: `${year - 1}/${String(year % 100).padStart(2, '0')}`, label: 'FIBA championships (computed)', local: false,
    source: { provider: 'FIBA', edition: `FIBA championships of ${year - 1} and ${year}`, compiler: 'FIBA, the history pages of fiba.basketball', url: SOURCE_URL,
      rawScale: 99, method: 'computed', conversion: conversionText(line, profile) },
    nations: sorted, clubs: [], territory: { merged: Object.fromEntries(Object.entries(merged).sort()), inactive },
    coverage: { nations: ids.length, players: ids.length * POSITIONS.length, ...counts },
  };
  doc.version = `${doc.id}-${contentHash(doc)}`;
  return { doc, text: serializeFootballSet(doc), audit: { id: doc.id, season: doc.season, championships: window.map(edition => `${edition.competition} ${edition.season}`),
    candidates: candidates.length, fielded: audit.sort((a, b) => b.elo - a.elo), left: candidates.slice(FIELDED).map(([nation]) => [nation, Math.round(ranks.get(nation).elo)]) } };
}

/**
 * The points a team scores a game when a season's nations meet under FIBA's built-in rules: every pairing of its fives,
 * four games each, one seed.
 */
function enginePoints(doc) {
  const sides = Object.entries(doc.nations).map(([id, [, , five]]) => ({ id, sport: 'basketball',
    squad: five.map(([name, positions, rating]) => ({ name, pos: positions.split('/')[0], rating })) }));
  const rng = makeRng(1947);
  let points = 0, count = 0;
  for (const attacker of sides) {
    for (const defender of sides) {
      if (attacker === defender) continue;
      const pairing = prepareMatch(attacker, defender);
      for (let k = 0; k < 4; k++) { const result = sampleResult(rng, pairing, 6); points += result.ga + result.gd; count += 2; }
    }
  }
  return points / count;
}

/**
 * Each season's points a team a game at its championships and the rate that brings its nations there under FIBA's
 * rules (`scoring`: those points over enginePoints'), for src/sports/basketball.js fibaBasketballIn.
 */
function averagesModule(docs, games) {
  const rows = docs.map(doc => {
    const { points, games: count } = seasonPoints(games, doc.year);
    return [doc.season, { points, games: count, scoring: Number((points / enginePoints(doc)).toFixed(3)) }];
  });
  return `// GENERATED by npm run build:fiba-seasons; do not edit.
//
// The points a team scored a game at FIBA's championships of each earlier national-team season's summer (counted twice)
// and the one before (scripts/data/fiba-history/, every played game, overtime included), how many games, and \`scoring\`:
// the rate that brings the season's own fives to those points under FIBA's rules (its points over what every pairing of
// its fives scores at the built-in rate, 1). A season's nations play at that rate (src/sports/basketball.js
// fibaBasketballIn): their fives are rated on today's level, whatever the era's scoring.
export const FIBA_LEAGUE_AVERAGES = Object.freeze({
${rows.map(([season, { points, games: count, scoring }]) => `  '${season}': Object.freeze({ points: ${points.toFixed(1)}, games: ${count}, scoring: ${scoring} }),`).join('\n')}
});
`;
}

function listingModule(docs) {
  const lines = docs.map(doc => `  Object.freeze({ id: '${doc.id}', version: '${doc.version}', year: ${doc.year}, season: '${doc.season}', label: '${doc.label}' }),`);
  return `// GENERATED by npm run build:fiba-seasons; do not edit.
// The built-in earlier basketball seasons of national teams, newest first: FIBA's championships of the season's summer
// and the one before, nations only. Each is public/basketball/<id>.json, loaded when a setup chooses it
// (src/engine/footballSets.js).
export const BUILT_IN_FIBA_SEASONS = Object.freeze([
${lines.join('\n')}
]);
`;
}

async function main() {
  const facts = readFibaHistory(root);
  const editions = nationEditions(facts);
  const games = gamesOfEditions(editions);
  // The Elo constants with the least log loss.
  const grid = [];
  for (const k of ELO_GRID.k) for (const home of ELO_GRID.home) grid.push({ k, home, logLoss: fittedElo(games, { k, home }).logLoss });
  const best = grid.slice().sort((a, b) => a.logLoss - b.logLoss)[0];
  const elo = fittedElo(games, best);
  // The level line: the built-in national teams' strengths on their Elo after the last summer of the facts.
  const lastYear = Number(games.at(-1).date.slice(0, 4));
  const latest = seasonElo(elo, lastYear);
  const anchors = Object.entries(ROSTERS).filter(([nation]) => latest.has(nation)).map(([nation, [str]]) => [latest.get(nation).relative, str, nation]);
  const line = fitLine(anchors.map(([x, y]) => [x, y]));
  const profile = fiveProfile(ROSTERS);
  const euroleague = euroleagueRatings();
  const match = matcher(await nbaRatings(), careers(), euroleague);
  // From 1991/92, when the EuroLeague's players are rated as well as the NBA's, a player of neither league is rated no
  // higher than the EuroLeague's tenth best of the season: the United States' squads of the CBA's and the G League's
  // players (1992/93, 1996/97, 1997/98, 2016/17, 2017/18, 2021/22, 2024/25, 2025/26) had taken the level its NBA
  // players' results gave it.
  const ceilings = new Map([...euroleague].map(([year, players]) => [year,
    players.map(p => p.rating).sort((x, y) => y - x)[CEILING_RANK - 1]]));
  const results = [], skipped = [];
  for (let year = LAST_YEAR; year >= FIRST_YEAR; year--) {
    const result = buildSeason(year, { editions, elo, line, profile, match, ceilings });
    if (result.doc.coverage.nations >= LEAST_NATIONS) results.push(result);
    else skipped.push({ id: result.doc.id, nations: result.doc.coverage.nations, championships: result.audit.championships });
  }
  for (const { doc, audit } of results) {
    const top = audit.fielded.slice(0, 4).map(row => `${row.name} ${row.str}`).join(', ');
    console.log(`${doc.id} ${doc.season}: ${doc.coverage.nations} nations of ${audit.candidates} (${doc.coverage.nba} NBA, ${doc.coverage.euroleague} EuroLeague, `
      + `${doc.coverage.computed} computed players); best ${top}`);
  }
  for (const row of skipped) console.log(`${row.id} left out: ${row.nations} nations (${row.championships.join(', ') || 'no championships'})`);
  console.log(`Elo: k ${best.k}, home ${best.home}, log loss ${best.logLoss.toFixed(4)} over ${elo.games} games; zones ${JSON.stringify(elo.zones)}`);
  console.log(`Level line: ${line.intercept.toFixed(2)} + ${line.slope.toFixed(4)} * relative Elo (r ${line.r.toFixed(3)}, rmse ${line.rmse.toFixed(2)}, ${line.n} nations); five ${profile.join(', ')}`);
  const audit = { generatedBy: 'scripts/build-fiba-seasons.mjs', elo: { chosen: best, grid: grid.map(row => ({ ...row, logLoss: Number(row.logLoss.toFixed(5)) })), zones: elo.zones, games: elo.games },
    line: { intercept: Number(line.intercept.toFixed(4)), slope: Number(line.slope.toFixed(6)), r: Number(line.r.toFixed(4)), rmse: Number(line.rmse.toFixed(3)), year: lastYear,
      anchors: anchors.map(([x, y, nation]) => [nation, Number(x.toFixed(1)), y]) }, profile, fielded: FIELDED, leastNations: LEAST_NATIONS, skipped,
    seasons: results.map(result => result.audit) };
  const outputs = [
    ...results.map(({ doc, text }) => [path.join(OUT, `${doc.id}.json`), text]),
    [LISTING, listingModule(results.map(result => result.doc))],
    [AVERAGES, averagesModule(results.map(result => result.doc), games)],
    [AUDIT, `${JSON.stringify(audit, null, 1)}\n`],
  ];
  // A season file this build no longer writes (a year left out) goes.
  const written = new Set(results.map(({ doc }) => `${doc.id}.json`));
  const stale = existsSync(OUT) ? readdirSync(OUT).filter(name => /^fiba-\d{4}\.json$/.test(name) && !written.has(name)) : [];
  if (check) {
    const differs = stale.map(name => path.join(OUT, name));
    for (const [file, text] of outputs) {
      const current = existsSync(file) ? (await readFile(file, 'utf8')).replace(/\r\n/g, '\n') : null;
      if (current !== text) differs.push(path.relative(root, file));
    }
    if (differs.length) {
      for (const file of differs) console.error(`differs: ${file}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Verified ${results.length} seasons, the listing and the audit byte for byte`);
    return;
  }
  await mkdir(OUT, { recursive: true });
  for (const [file, text] of outputs) await writeFile(file, text);
  for (const name of stale) await rm(path.join(OUT, name));
  console.log(`Wrote ${results.length} seasons to public/basketball/, ${path.relative(root, LISTING)} and ${path.relative(root, AUDIT)}`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });

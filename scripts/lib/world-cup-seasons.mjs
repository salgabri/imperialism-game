// A computed World Cup season (docs/design/football-years.md, "Computed World Cup seasons"): a World Cup's finalists, each
// rated from its Elo the day after the final, its XI chosen and ordered by the players' records of the tournament, in the
// data set format the game loads (src/engine/footballSets.js, kind 'wc'). No I/O: scripts/build-world-cup-seasons.mjs
// reads the committed facts (scripts/lib/world-cup-facts.mjs) and the manifest, and writes the files. Every constant is
// the manifest's, so a later change of the built-in data changes nothing; nothing is invented: every player is one of
// the World Cup squad, and his rating follows from the nation's Elo and the rule.
import { NATIONS, selectLineup } from '../../src/data/teams.js';
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import {
  FOOTBALL_SET_FORMAT, NO_TEAM, contentHash, dayNationResolver, identitiesFor, nationResolver, serializeFootballSet, territoryFor,
} from '../../src/data/footballSetBuild.js';
import { levelOf, levelled, levelsText } from './confederation-levels.mjs';
import { elevenRatings, seasonOfYear, strengthOf } from './football-side-ratings.mjs';
import { nationalSideOf, nationalTeamEntries, sideAudit, sideLineup } from './national-team-seasons.mjs';

// The ratings' helpers, where the women's tournament seasons and older callers import them.
export { elevenRatings, partialRatings, playerRange, profileOf, seasonOfYear, spreadRatings, strengthOf } from './football-side-ratings.mjs';

/** A computed player's `source`, as his record names it. */
export const WORLD_CUP_SOURCE = 'world-cup';

// A player's appearances count where the line-ups give no minutes (the women's 1996 Olympic tournament, whose records
// have `apps` and no `minutes`); a men's World Cup player has minutes, and no `apps`.
const byMinutes = (a, b) => (b.minutes ?? 0) - (a.minutes ?? 0) || b.starts - a.starts || (b.apps ?? 0) - (a.apps ?? 0) || a.shirt - b.shirt
  || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** Whether a squad player played: minutes, a start (1962's and 1966's minutes are the line-ups' starts) or an appearance. */
const played = player => player.minutes > 0 || player.starts > 0 || player.apps > 0;

/**
 * The XI: for each role of `xi` ({ GK: 1, DF: 4, MF: 4, FW: 2 }) the squad's players of that position who played, the
 * most minutes first (then starts, then the lower shirt number); a role short of them takes the most-used players left,
 * whatever their position: every one who played before any who did not, who come in, by the lower shirt number, only
 * for a squad still short. → { eleven, filled } (filled: those who took a short role's places).
 */
export function pickEleven(squad, xi) {
  const picked = [];
  for (const [role, count] of Object.entries(xi)) {
    picked.push(...squad.filter(player => player.position === role && played(player)).sort(byMinutes).slice(0, count));
  }
  const size = Object.values(xi).reduce((sum, count) => sum + count, 0);
  // byMinutes ranks every player who played (minutes, else a start) above every one who did not.
  const filled = squad.filter(player => !picked.includes(player)).sort(byMinutes).slice(0, size - picked.length);
  if (picked.length + filled.length !== size) throw new Error(`A squad of ${squad.length} cannot field ${size}`);
  return { eleven: [...picked, ...filled], filled };
}

/**
 * A player's Ballon d'Or points over the season's two years (none for a women's World Cup player, who has no votes),
 * and his World Cup awards' points (`weights`).
 */
export const ballonDorPoints = player => Object.values(player.ballonDor ?? {}).reduce((sum, points) => sum + points, 0);
export const awardPoints = (player, weights) => player.awards.reduce((sum, award) => {
  if (!Object.hasOwn(weights, award)) throw new Error(`No weight for the award ${award}`);
  return sum + weights[award];
}, 0);

/**
 * The XI strongest first: by Ballon d'Or points, then World Cup awards, then goals a minute (none without minutes;
 * goals an appearance where the line-ups give no minutes), then minutes, then the lower shirt number.
 */
export function orderEleven(eleven, weights) {
  const rate = player => (player.minutes ? [player.goals, player.minutes] : player.minutes == null && player.apps ? [player.goals, player.apps] : [0, 1]);
  const goalsAMinute = (a, b) => { const [ga, ma] = rate(a), [gb, mb] = rate(b); return gb * ma - ga * mb; };
  return eleven.slice().sort((a, b) => ballonDorPoints(b) - ballonDorPoints(a) || awardPoints(b, weights) - awardPoints(a, weights)
    || goalsAMinute(a, b) || byMinutes(a, b));
}

/**
 * public/football/ATTRIBUTION-world-cup.txt: the licence of the season files and the credits the CC BY-SA 4.0 data asks
 * for (author, notice, licence and source links, the changes made), naming every season's version and every
 * Wikipedia revision read; and Wikidata's, where the other nations' players come from (`national`: the computed
 * national-team seasons' manifest).
 */
export function attributionText(manifest, docs, national = null) {
  const { worldCup, results, ballonDor, lineups, crossCheck } = manifest.sources;
  const pages = list => list.map(page => `    ${page.title}, revision ${page.revision} (https://en.wikipedia.org/w/index.php?oldid=${page.revision})`).join('\n');
  const wikidata = national?.sources.wikidata;
  return `Computed World Cup seasons (public/football/wc-<year>.json)
Generated by scripts/build-world-cup-seasons.mjs; do not edit.

Seasons: ${docs.map(doc => doc.version).join(', ')}

These files are licensed under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0,
${worldCup.licenceUrl}), as the data they are derived from asks.
Their ratings are computed by this project, not a game's: each finalist's strength from its Elo the day after the
final, its eleven the players of its World Cup squad with the most minutes, ordered by their records${wikidata ? `;
each other nation's from its Elo that day, its players those of its Wikidata records with the most caps a year that
season, ordered by Ballon d'Or votes and caps` : ''}
(docs/design/football-years.md, "Computed World Cup seasons"; scripts/data/world-cup-seasons.json).

${worldCup.name}
  ${worldCup.notice}
  ${worldCup.url} (commit ${worldCup.commit})
  Licence: ${worldCup.licence} (${worldCup.licenceUrl})
  Used: the men's World Cups of ${manifest.seasons[0].year} to ${manifest.seasons.at(-1).year}: squads, positions and shirt numbers;
  appearances, substitutions and sendings-off (from 1970); goals; awards; the players' dates of birth and Wikipedia links.
  Changes: minutes and starts summed per player; each squad reduced to an eleven, ordered and given a computed rating;
  names written given name first.
${wikidata ? `
Wikidata (${wikidata.url}), ${wikidata.licence} (${wikidata.licenceUrl})
  Read through ${wikidata.endpoint} on ${national.retrieved}: ${wikidata.name}.
  Used: the other nations' players, every nation of the day but the finalists (scripts/data/national-team-seasons/).
  Changes: each player's stints reduced to the seasons they cover and his caps a year; a finalist's squad player left
  out; each team's players reduced to an eleven, or every one where Wikidata names fewer, ordered and given a computed
  rating.
` : ''}
Wikipedia (English), by its contributors, ${ballonDor.licence} (${ballonDor.licenceUrl})
  Ballon d'Or voting tables (the votes are France Football's):
${pages(ballonDor.pages)}
  Starting line-ups of 1962 and 1966:
${pages(lineups.pages)}
  Changes: the votes summed into points per player and year${wikidata ? ' (and matched to the other nations\' Wikidata players)' : ''}, and the
  line-ups into starts and minutes per player.

${results.name}
  ${results.url} (commit ${results.commit}), ${results.licence}
  Used: every men's full international to 1994, rated by the World Football Elo formula eloratings.net publishes.

${crossCheck.name} (${crossCheck.url})
  Served only to check the computed Elo: nothing of theirs is in these files.
`;
}

const round2 = x => Math.round(x * 100) / 100;
const plus = x => (x > 0 ? `+${x.toFixed(1)}` : x === 0 ? '0.0' : `−${(-x).toFixed(1)}`);

/**
 * A finalist's Elo with its confederation's level (scripts/lib/confederation-levels.mjs): `{ level, value }`, value E′ = E +
 * the level, which its strength reads. A finalist without a confederation stops the build.
 */
export function levelledEloOf(nation, facts) {
  const level = levelOf(facts.elo.levels, nation.confederation);
  if (level == null) throw new Error(`${facts.id}: ${nation.team} has no confederation`);
  return { level, value: levelled(nation.elo, level) };
}

/** The rule as a season's source names it. */
export function conversionText(manifest, facts) {
  const { best, perHundredElo } = manifest.strength;
  const roles = Object.entries(manifest.xi).map(([role, count]) => `${count} ${role}`).join(', ');
  return `T = ${best} − ${perHundredElo} × (E′_best − E′) / 100, E′ = E + the level of the nation's confederation: E its Elo on ${facts.elo.date} `
    + `(the day after the final), the levels ${levelsText(facts.elo.levels)}, one step ahead, and E′_best the best E′ of the teams active in the `
    + `four years before (${facts.elo.levelledBest.team}, ${facts.elo.levelledBest.elo}); the XI (${roles}, the most minutes) `
    + 'ordered by Ballon d\'Or points, World Cup awards, goals a minute and minutes; its k-th player T + D_k, '
    + `D = ${manifest.profile.map(plus).join(', ')}, rounded so the XI sums to round(11 × T)`;
}

/** The constants a World Cup season's other nations are rated by, which must be the finalists'. */
const SHARED_CONSTANTS = ['elo', 'strength', 'levels', 'xi', 'profile'];
/** An English Wikipedia article's title from its link, as Wikidata's sitelinks give it ('Gerd Müller'). */
const articleTitle = url => decodeURIComponent(url.replace(/^https:\/\/en\.wikipedia\.org\/wiki\//, '')).replace(/_/g, ' ');

/**
 * The World Cup's other nations (`others`: the computed national-team seasons' `manifest`, their Wikidata facts
 * `wikidata` and Ballon d'Or `votes`, and `elo`, the season's every team active in the four years before, rated on the
 * finalists' day: scripts/data/football-norms/elo.json), named as a computed national-team season names its own
 * (scripts/lib/national-team-seasons.mjs): every nation of the day but a finalist fields the players Wikidata names for
 * it, an XI where it names eleven or more and a keeper. A finalist's World Cup squad player (by his Wikipedia article, or
 * his name and date of birth) is none of theirs: his Wikidata records go. → `{ entries, dropped, sideOf(entry) }`
 */
export function otherNationsOf(facts, manifest, season, { manifest: national, wikidata, votes, elo }, finalists, { federations = FOOTBALL_FEDERATIONS } = {}) {
  for (const key of SHARED_CONSTANTS) {
    if (JSON.stringify(national[key]) !== JSON.stringify(manifest[key])) throw new Error(`${facts.id}: the national-team seasons' ${key} is not the World Cup seasons'`);
  }
  for (const key of ['date', 'levels', 'levelledBest']) {
    if (JSON.stringify(elo[key]) !== JSON.stringify(facts.elo[key])) throw new Error(`${facts.id}: the other nations' Elo ${key} is not the finalists'`);
  }
  const missing = season.ballonDor.filter(y => !votes[y]);
  if (missing.length) throw new Error(`${facts.id}: no Ballon d'Or facts for ${missing.join(', ')}`);
  const squads = facts.nations.flatMap(nation => nation.squad);
  const titles = new Set(squads.filter(player => player.wikipedia).map(player => articleTitle(player.wikipedia)));
  const births = new Set(squads.filter(player => player.born).map(player => `${player.born} ${player.name}`));
  const finalistPlayer = ([, name, born, title]) => (title != null && titles.has(title)) || (born != null && births.has(`${born} ${name}`));
  const others = { ...wikidata, players: wikidata.players.filter(player => !finalistPlayer(player)) };
  const { entries, dropped, countryOf } = nationalTeamEntries({ wikidata: others, elo }, national, { id: facts.id, year: facts.year }, { federations });
  const yearVotes = Object.fromEntries(season.ballonDor.map(y => [y, new Map(votes[y].points)]));
  const edition = `${seasonOfYear(facts.year)} national team, computed`;
  return {
    entries: entries.filter(entry => !finalists.has(entry.nation)), dropped,
    sideOf: entry => nationalSideOf(entry, { manifest: national, elo, ballonDor: season.ballonDor, votes: yearVotes, edition, countryOf, where: facts.id }),
  };
}

/** The other nations' rule, after the finalists', as a season's source names it. */
const otherNationsText = 'other nations: the players of their Wikidata stints covering the season, the XI with the most caps a year where they '
  + 'are eleven or more with a keeper, else every one of them, ordered by Ballon d\'Or points and caps for the team by then; '
  + 'a side of m short of an XI T plus D read at m evenly spaced places, rounded so it sums to round(m × T)';

/**
 * Build one season from its facts and the manifest. Each finalist plays as the game nation its name resolves to in that
 * year (dayNationResolver: the Soviet Union, West Germany, Yugoslavia, Czechoslovakia and Zaire are their holders), and
 * one whose shape the year merges or leaves out stops the build. `others`, when given, names the World Cup's other
 * nations from Wikidata (otherNationsOf). Territory and identities are the year's, with only the nations named fielding
 * a side. → { doc, text, audit }
 */
export function buildWorldCupSeason(facts, manifest, { federations = FOOTBALL_FEDERATIONS, others = null } = {}) {
  const { year } = facts;
  const season = manifest.seasons.find(entry => entry.id === facts.id);
  if (!season || season.year !== year) throw new Error(`${facts.id} is not a season of the manifest`);
  const resolve = dayNationResolver(nationResolver(manifest.names.nations), federations, year);
  const plain = territoryFor(federations, year);
  const entries = [], dropped = [];
  for (const nation of facts.nations) {
    const id = resolve(nation.team);
    if (id === NO_TEAM) { dropped.push({ team: nation.team, why: 'no shape on the map' }); continue; }
    if (id == null) throw new Error(`${facts.id}: ${nation.team} is no game nation; add it to the manifest's names.nations`);
    if (Object.hasOwn(plain.merged, id) || plain.inactive.includes(id)) throw new Error(`${facts.id}: ${nation.team} (${id}) has no federation of its own in ${seasonOfYear(year)}`);
    if (entries.some(entry => entry.id === id)) throw new Error(`${facts.id}: two finalists are ${NATIONS[id][0]}`);
    entries.push({ id, nation });
  }
  const finalists = new Set(entries.map(entry => entry.id));
  const other = others ? otherNationsOf(facts, manifest, season, others, finalists, { federations }) : { entries: [], dropped: [] };
  const fielded = new Set([...finalists, ...other.entries.map(entry => entry.nation)]);
  const fields = id => fielded.has(id);
  const territory = territoryFor(federations, year, { fields });
  const identities = identitiesFor(federations, year, { fields });
  const edition = `${year} World Cup, computed`;

  const nations = {}, nationAudit = [], otherAudit = [];
  for (const id of Object.keys(NATIONS).filter(fields)) {
    if (!finalists.has(id)) {
      const entry = other.entries.find(({ nation }) => nation === id);
      const sideOf = other.sideOf(entry);
      const lineup = sideLineup(sideOf.players);
      nations[id] = [Math.round(lineup.rating), entry.pool.length, sideOf.players];
      otherAudit.push(sideAudit(entry, sideOf, lineup, { name: identities[id]?.name ?? NATIONS[id][0], strength: nations[id][0] }));
      continue;
    }
    const { nation } = entries.find(entry => entry.id === id);
    const { level, value: levelledElo } = levelledEloOf(nation, facts);
    const strength = strengthOf(levelledElo, facts.elo.levelledBest.elo, manifest.strength);
    const { eleven, filled } = pickEleven(nation.squad, manifest.xi);
    const order = orderEleven(eleven, manifest.awards);
    const ratings = elevenRatings(strength, manifest.profile);
    const players = order.map((player, k) => [player.name, player.position, ratings[k], {
      id: `wc:${player.id}`, source: WORLD_CUP_SOURCE, edition, snapshotDate: facts.elo.date,
      ...(player.wikipedia ? { url: player.wikipedia } : {}),
      team: nation.team, shirt: player.shirt, teamElo: nation.elo, xiRank: k + 1,
      minutes: player.minutes, starts: player.starts, goals: player.goals,
      ...(player.awards.length ? { awards: player.awards } : {}),
      ...(Object.keys(player.ballonDor).length ? { ballonDor: player.ballonDor } : {}),
      ...(player.born ? { dateOfBirth: player.born } : {}),
    }]);
    if (new Set(players.map(([name]) => name)).size !== players.length) throw new Error(`${facts.id} ${nation.team}: two players of the XI share a name`);
    const lineup = selectLineup({ sport: 'football', squad: players.map(([name, pos, rating]) => ({ name, pos, rating })) });
    nations[id] = [Math.round(lineup.rating), nation.squad.length, players];
    nationAudit.push({
      id, name: identities[id]?.name ?? NATIONS[id][0], team: nation.team, elo: nation.elo, rank: nation.rank,
      confederation: nation.confederation, level, levelled: levelledElo, T: round2(strength),
      strength: nations[id][0], mean: round2(ratings.reduce((sum, r) => sum + r, 0) / ratings.length),
      outOfPosition: lineup.slots.filter(slot => slot.outOfPosition).map(slot => `${slot.player.name} (${slot.player.pos} as ${slot.position})`),
      filled: filled.map(player => `${player.name} (${player.position}, ${player.minutes}')`),
      eleven: order.map((player, k) => `${player.name} ${player.position} ${ratings[k]}${ballonDorPoints(player) ? ` BdO ${ballonDorPoints(player)}` : ''}`
        + `${player.awards.length ? ` ${player.awards.join('/')}` : ''} ${player.goals}g ${player.minutes}'`),
    });
  }
  const all = [...nationAudit, ...otherAudit].flatMap(entry => nations[entry.id][2].map(([, , rating]) => ({ T: entry.T, rating })));
  const meanOf = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const teamVariance = meanOf(all.map(x => x.T ** 2)) - meanOf(all.map(x => x.T)) ** 2;
  const withinVariance = meanOf(all.map(x => (x.rating - x.T) ** 2));
  const coverage = {
    players: all.length, nations: fielded.size,
    completeXIs: [...nationAudit, ...otherAudit].filter(entry => entry.named === undefined && !entry.outOfPosition.length).length, clubs: 0, leagues: 0,
  };
  const { worldCup, results, ballonDor, lineups } = manifest.sources;
  const wikidata = others?.manifest.sources.wikidata;
  const doc = {
    format: FOOTBALL_SET_FORMAT, kind: 'wc', id: facts.id, version: '', year, season: seasonOfYear(year),
    label: `Computed · ${year} World Cup`, local: false,
    source: {
      provider: 'Computed', edition, method: 'computed', computed: true, snapshotDate: facts.elo.date, retrieved: manifest.retrieved,
      url: `${worldCup.url}/tree/${worldCup.commit}`, rawScale: 'Elo',
      conversion: `${conversionText(manifest, facts)}${others ? `; ${otherNationsText}` : ''}`,
      licence: manifest.licence, attribution: 'public/football/ATTRIBUTION-world-cup.txt',
      squads: { name: worldCup.name, author: worldCup.author, commit: worldCup.commit, licence: worldCup.licence },
      ...(others ? { players: { name: 'Wikidata', endpoint: wikidata.endpoint, licence: wikidata.licence,
        files: Object.fromEntries(wikidata.files.map(file => [file.name, file.sha256])) } } : {}),
      results: { name: results.name, commit: results.commit, licence: results.licence },
      wikipedia: {
        ballonDor: Object.fromEntries(season.ballonDor.map(y => [y, ballonDor.pages.find(page => page.title === `${y} Ballon d'Or`).revision])),
        ...(season.lineupPages ? { lineups: Object.fromEntries(season.lineupPages.map(title => [title, lineups.pages.find(page => page.title === title).revision])) } : {}),
      },
    },
    nations, clubs: [], territory, ...(Object.keys(identities).length ? { identities } : {}), coverage,
  };
  doc.version = `${doc.id}-${contentHash(doc)}`;
  const audit = {
    id: doc.id, version: doc.version, season: doc.season, tournament: facts.tournament, elo: facts.elo,
    teamShare: round2(teamVariance / (teamVariance + withinVariance)), dropped,
    identities, merged: Object.keys(territory.merged).length, inactive: territory.inactive.length,
    nations: nationAudit.sort((a, b) => b.T - a.T || (a.id < b.id ? -1 : 1)),
    ...(others ? { others: otherAudit.sort((a, b) => b.T - a.T || (a.id < b.id ? -1 : 1)), othersDropped: other.dropped } : {}),
    unmatchedVotes: facts.unmatchedVotes,
  };
  return { doc, text: serializeFootballSet(doc), audit };
}

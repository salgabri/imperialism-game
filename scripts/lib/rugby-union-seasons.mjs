// Rugby union's earlier seasons, built (docs/design/rugby-union-history.md, "The method"): a season's nations from the
// snapshots of its window (scripts/data/rugby-union-tests/, scripts/lib/rugby-union-history.mjs), every rating computed,
// as the built-in season's are (scripts/lib/rugby-union.mjs, docs/design/computed-ratings.md), from what the record
// holds: who was picked for each Test, where and how often, his tries, and each nation's results. No I/O.
//
// 1. Who plays: the nations the season fields (`fieldOf`), each with at least a starting fifteen of players its team
//    lists place at a position.
// 2. Each player's nation (the fielded one he played his latest Test for), position (where he started most in his latest
//    season with a start) and value: his selection (his starts, a replacement's listing at a third, a Lions Test as one
//    more, over his nation's Tests since his first of the window) blended with his tries (a game, at his season's rate of
//    tries), each weighed by how well it held from one season to the next.
// 3. Each value's rank within its position, read off the built-in season's shape (`referenceFor`): the matchday places
//    of every fielded nation on its 73–92 curve, the rest on the depth line below.
// 4. Each nation moved toward its Tests (`clubMoveOf`): the eight best at the built-in season's eight best's level, every
//    other by its rating gap to them, each rating's gap from the field's mean taken at √ of its own reliability (a nation
//    of few Tests is pulled toward the field), in points of the season's own match model.
// 5. The season's scoring (`scoringOf`): the try rates, penalty goals, drop goals and conversions at which its nations
//    score as its Tests did, solved on the nations it fields under its own day's points and replacements.
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import { NATIONS, RUGBY_NEAR_PENALTY, buildTeam, hashStr, makeRng, selectLineup, teamEff } from '../../src/data/teams.js';
import { BASELINE, POINTS, RULES_TODAY, SLICE_MODEL, marginOfGap, markPointsOf, rugbyUnionStrength, rugbyUnionWith, rulesOf } from '../../src/sports/rugbyUnion.js';
import {
  blend, clubMoveOf, perPointOf, pooled, priorFromReliability, ratingsOf, replacementRate, seasonReliability, shrunkRate, WINDOW,
} from './computed-ratings.mjs';
import { LINEUP_PLACES, referenceFor, rosterOf } from './rugby-union.mjs';
import {
  LIONS_KEY, POSITIONS, REACH_BACK, SCORES, UNKNOWN, fieldOf, keyOf, ratedSeasonsOf, seasonName, snapshotTests, spreadSeasonsOf,
} from './rugby-union-history.mjs';

/** A replacement's listing, in starts: about the third of a game today's replacements play. */
export const BENCH_WEIGHT = 0.35;
/** The positions in words, to tell a squad's namesakes apart. */
const POSITION_WORDS = Object.freeze({ PR: 'prop', HK: 'hooker', LK: 'lock', FL: 'flanker', N8: 'number eight', SH: 'scrum-half',
  FH: 'fly-half', CE: 'centre', WG: 'wing', FB: 'full-back' });

/** A Lions Test, in his nation's Tests: one more selection, beyond its own (the four nations' best, picked again). */
export const LIONS_WEIGHT = 1;
/** Appearances in each of two seasons that make a player a regular, whose seasons measure a signal's reliability. */
const REGULAR = 3;
/** The fewest players at a position for a reliability to be measured; below it, a half. */
const RELIABILITY_LEAST = 8;
/** The fewest Tests between fielded nations a season's scoring is read from; short of it, the seasons before join. */
const FIGURES_LEAST = 12;
/**
 * A starting fifteen: a nation needs at least this many players placed at a position to field a side. The record lacks
 * many old team lists, and before 1968/69 nobody could be replaced: the places its own players do not fill are generated
 * at its Test level (`storedStrength`), as the built-in season fills Georgia's.
 */
export const LEAST_PLAYERS = 15;

const sum = xs => xs.reduce((s, x) => s + x, 0);
const mean = xs => (xs.length ? sum(xs) / xs.length : 0);
const median = xs => { const s = xs.slice().sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const round = (x, places = 2) => Math.round(x * 10 ** places) / 10 ** places;
const most = counts => POSITIONS.reduce((best, code) => ((counts[code] ?? 0) > (counts[best] ?? 0) ? code : best), POSITIONS[0]);
const known = counts => POSITIONS.some(code => counts[code]);

/** The rules of season `id` ending in `year` at scoring level `scoring` (rugbyUnion.js `rulesIn`, before the table holds it). */
export const rulesAt = (id, year, scoring) => Object.freeze({ ...RULES_TODAY, ...rulesOf(year), season: id, ...scoring });

/**
 * The federations of the day whose members' land a fielded holder holds, by the year a season ends in, as the names of
 * the day (src/data/namesOfTheDay.js) name them: the Soviet Union's to 1990/91, the CIS's in 1991/92, Czechoslovakia's to
 * 1991/92, Yugoslavia's to 1990/91, each with its members as men's football's (src/data/footballFederations.js) lists them.
 */
const FEDERATIONS = Object.freeze([['URS', null, 1991], ['CIS', 1992, 1992], ['TCH', null, 1992], ['YUG', null, 1991]].map(([code, from, through]) => {
  const federation = FOOTBALL_FEDERATIONS.federations.find(entry => entry.id === code);
  return Object.freeze({ name: federation.name, holder: federation.holder, members: federation.members, from: from ?? -Infinity, through });
}));

/**
 * Germany before its division (docs/design/historic-maps.md, "The cup's states of 1923–1959"): East Germany's shape is
 * its land to 1945, when it fields (1926/27 and 1927/28, 1933/34 to 1935/36).
 */
const UNDIVIDED = Object.freeze([Object.freeze({ name: 'Germany', holder: '276', members: Object.freeze(['278']), from: -Infinity, through: 1945 })]);

/**
 * A season's territory: Northern Ireland in Ireland, as rugby union plays it, a fielded federation's members in it, and
 * East Germany's land in Germany's before 1946.
 */
export function territoryOf(year, fielded) {
  const merged = { NIR: '372' };
  for (const federation of [...FEDERATIONS, ...UNDIVIDED]) {
    if (year < federation.from || year > federation.through || !fielded.has(federation.holder)) continue;
    for (const shape of federation.members) if (!fielded.has(shape)) merged[shape] = federation.holder;
  }
  return { merged: Object.fromEntries(Object.entries(merged).sort((a, b) => (a[0] < b[0] ? -1 : 1))), inactive: [] };
}

/** A squad player as the match model's sport reads him, while the season is built: his goals in his source. */
const playingTuple = p => [p.name, [p.pos, ...p.others].join('/'), p.rating, { source: 'estimate', ...(p.goals ? { goals: p.goals } : {}) }];

/** A place a nation's own players cannot fill within their units: the game fields a generated player there. */
const isOpen = slot => !slot.player || slot.penalty > RUGBY_NEAR_PENALTY;

/**
 * A nation's stored strength, its roster entry's first figure, from which the game generates the players of the places its
 * own cannot fill (teams.js buildTeam: each at it − 3, ± 4): its lineup's mean, an open place counted at `fill`. Every
 * player of a nation's Tests is in its pool, so an open place is one its Test side did not need (a replacement's, before
 * replacements, or a second hooker's): it counts at the nation's Test level (`fill`, its target), as the built-in season
 * counts a side its Tests move (scripts/lib/rugby-union.mjs); before the moves, at its own players' mean.
 */
function storedStrength(lineup, fill = null) {
  const own = lineup.slots.filter(slot => !isOpen(slot)).map(slot => slot.effectiveRating);
  const at = Math.min(99, fill ?? (own.length ? mean(own) : BASELINE));
  return Math.min(99, Math.round(mean(lineup.slots.map(slot => (isOpen(slot) ? at : slot.effectiveRating)))));
}

/** A nation's roster entry from `pool` (its open places at `fill`), as the season file stores it and the game reads it. */
const rosterEntryOf = (pool, fill = null) => {
  const { squad, lineup } = rosterOf(pool);
  return [storedStrength(lineup, fill), squad.length, squad.map(playingTuple)];
};

// The middle of a generated player's draw: genPlayer's draws at one half give the stored strength − 3 and no jitter.
const middleDraw = () => 0.5;

/**
 * The strength nation `id` plays at with `pool` under `rules`, as the game fields it: its roster (open places at `fill`), then the generated
 * players at the middle of their draw wherever its own players cannot fill a place (buildTeam), the lineup picked from
 * them all (as the built-in season's playedStrength, scripts/lib/rugby-union.mjs).
 */
export function playedStrength(id, pool, rules, fill = null) {
  const team = buildTeam(id, middleDraw, { id: 'rugby-union', rosters: { [id]: rosterEntryOf(pool, fill) } });
  return rugbyUnionStrength(selectLineup(team), rules);
}

/**
 * How the nations `pools` (nation → players; `fills`: nation → its open places' level) score under `sport`'s rules over every pairing, about `games` games at
 * Balanced at a neutral venue, a team a game, at full time (a Test level at full time was a draw): tries, conversions a
 * try, penalty goals, drop goals and points.
 */
export function modelScoring(sport, pools, { games = 8000, seed = 'ru', fills = new Map() } = {}) {
  const ids = [...pools.keys()];
  const rosters = Object.fromEntries(ids.map(id => [id, rosterEntryOf(pools.get(id), fills.get(id) ?? null)]));
  const playing = { ...sport, rosters };
  const teams = ids.map(id => buildTeam(id, makeRng(hashStr(`${seed} team ${id}`)), playing));
  return teamsScoring(sport, teams, { games, seed });
}

/**
 * How `teams` (built) score under `sport`'s rules over `pairs` ([i, j]: every ordered pairing unless named), about `games`
 * games at Balanced at a neutral venue, a team a game, at full time: tries, conversions a try, penalty goals, drop goals
 * and points. A nation's season pairs its nations (`modelScoring`), a club season the clubs of each league
 * (scripts/lib/rugby-union-club-seasons.mjs).
 */
export function teamsScoring(sport, teams, { pairs = null, games = 8000, seed = 'ru', eff = teams.map(teamEff) } = {}) {
  const pairings = pairs ?? teams.flatMap((_, i) => teams.map((__, j) => [i, j])).filter(([i, j]) => i !== j);
  const draws = Math.max(1, Math.round(games / pairings.length));
  let played = 0, points = 0, tries = 0, conversions = 0, penalties = 0, drops = 0;
  for (const [i, j] of pairings) {
    const prepared = sport.prepareMatch(teams[i], teams[j], eff[i], eff[j]);
    for (let k = 0; k < draws; k++) {
      const result = sport.sampleResult(makeRng(hashStr(`${seed}|${i}|${j}|${k}`)), prepared, 6);
      played++;
      points += result.regA + result.regD;
      for (const score of result.scores) {
        if (score.slice >= SLICE_MODEL.SLICES) continue;
        if (score.kind === 'try') {
          tries++;
          if (score.pts > sport.rules.tryPoints) conversions++;
        } else if (score.kind === 'field') drops++;
        else penalties++;
      }
    }
  }
  const perTeam = x => x / (2 * played);
  return { games: played, points: perTeam(points), tries: perTeam(tries), conversions: tries ? conversions / tries : 0,
    penalties: perTeam(penalties), drops: perTeam(drops) };
}

/**
 * The scoring of season `id` ending in `year` that brings the nations `pools` to its Tests' figures (`target`: tries,
 * conversions a try, penalty goals and drop goals a team a game), to four decimals: the try rates scaled to its tries, its
 * conversions its own rate, its penalty goals scaled to its own, its drop goals from the late game's chances (at most
 * today's) and, beyond them, open play's. Each round moves each part by how far the last fell short.
 */
export function scoringOf(id, year, pools, target, { games = 8000, rounds = 6, fills = new Map() } = {}) {
  return solveScoring(id, year, target, sport => modelScoring(sport, pools, { games, seed: id, fills }), { rounds });
}

/**
 * The scoring of season `id` ending in `year` at which `model` (sport → its figures, as `teamsScoring` gives them) scores
 * `target`'s figures, solved as `scoringOf` solves a season's nations'.
 */
export function solveScoring(id, year, target, model, { rounds = 6 } = {}) {
  let scoring = { tries: 1, penalties: RULES_TODAY.penalties, fieldGoals: 1, openFieldGoals: RULES_TODAY.openFieldGoals,
    conversions: target.conversions };
  for (let r = 0; r < rounds; r++) {
    const m = model(rugbyUnionWith(rulesAt(id, year, scoring)));
    const tries = m.tries > 0 ? scoring.tries * target.tries / m.tries : scoring.tries;
    const penalties = m.penalties > 0 ? scoring.penalties * target.penalties / m.penalties : target.penalties;
    let { fieldGoals, openFieldGoals } = scoring;
    if (target.drops <= 0) [fieldGoals, openFieldGoals] = [0, 0];
    else if (openFieldGoals > 0 || (fieldGoals >= 1 && m.drops < target.drops)) openFieldGoals = Math.max(0, openFieldGoals + target.drops - m.drops);
    else fieldGoals = m.drops > 0 ? Math.min(1, fieldGoals * target.drops / m.drops) : 1;
    scoring = { tries, penalties, fieldGoals, openFieldGoals, conversions: target.conversions };
  }
  return Object.fromEntries(Object.entries(scoring).map(([key, value]) => [key, round(value, 4)]));
}

/**
 * A season's real scoring, from its Tests between nations it fields whose both team lists and scorers were read (the
 * seasons before joining, newest first, until FIGURES_LEAST): a team a game, its tries, penalty goals (a goal from a mark
 * among them) and drop goals, its conversions a try, its points; and how many of those Tests' scores the scorers add up to
 * at the points of their day (`agree`).
 */
function realFigures(window, snaps, sides, fielded) {
  const rows = [];
  for (let k = 0; k < window.length && rows.length < FIGURES_LEAST; k++) {
    for (const row of snaps[k].tests) {
      const [, , a, b, sa, sb, , ca, cb] = row;
      if (ca && cb && fielded.has(keyOf(a, sides)) && fielded.has(keyOf(b, sides))) rows.push({ year: window[k], sa, sb, ca, cb });
    }
  }
  const scored = (counts, year) => {
    const { tryPoints, fieldGoalPoints } = rulesOf(year);
    return counts[0] * tryPoints + counts[1] * POINTS.CONVERSION + counts[2] * POINTS.PENALTY_GOAL + counts[3] * fieldGoalPoints + counts[4] * markPointsOf(year);
  };
  const teamGames = 2 * rows.length;
  const total = k => sum(rows.map(row => row.ca[k] + row.cb[k]));
  return {
    tests: rows.length, seasons: [...new Set(rows.map(row => row.year))].map(seasonName),
    tries: total(0) / teamGames, conversions: total(0) ? total(1) / total(0) : 0, penalties: (total(2) + total(4)) / teamGames,
    drops: total(3) / teamGames, points: sum(rows.map(row => row.sa + row.sb)) / teamGames,
    agree: rows.length ? rows.filter(row => scored(row.ca, row.year) === row.sa && scored(row.cb, row.year) === row.sb).length / rows.length : 1,
  };
}

/** A player's appearances in one season's record for one side: his starts and his listings on the bench. */
const appearances = record => (record ? sum(Object.values(record.starts)) + record.bench : 0);

// Each snapshots map's seasons' fielding (`fieldingOf`), as a season and its neighbours read one another's.
const fieldings = new WeakMap();

/**
 * Who season `season` fields and its players (steps 1 and the field of the method), from `snapshots` (`unionSeasonOf`):
 * every local the season's build goes on from. Kept per snapshots map.
 */
function fieldingOf(season, snapshots) {
  if (!fieldings.has(snapshots)) fieldings.set(snapshots, new Map());
  const cache = fieldings.get(snapshots);
  if (!cache.has(season)) cache.set(season, fieldingAt(season, snapshots));
  return cache.get(season);
}

/**
 * The true spread of the field's ratings in season `season` (unionSeasonOf's step 4): its fielded nations' spread about
 * their mean less their mean error, at least 0. Before 1960/61 a season fields five to fifteen nations (nine at most
 * before 1946/47), too few to measure it on their own, and it is measured over the built seasons within SPREAD_POOL of
 * it, none across a war (`spreadSeasonsOf`): their mean. → `{ truth, seasons, own }`.
 */
export function fieldTruthOf(season, snapshots) {
  const measured = year => {
    const { fielded, fielding: { fit } } = fieldingOf(year, snapshots);
    const centre = mean(fielded.map(key => fit.ratings[key]));
    return mean(fielded.map(key => (fit.ratings[key] - centre) ** 2)) - mean(fielded.map(key => fit.errors[key]));
  };
  const seasons = spreadSeasonsOf(season);
  return { truth: Math.max(0, mean(seasons.map(measured))), seasons, own: Math.max(0, measured(season)) };
}

function fieldingAt(season, snapshots) {
  const id = `ru-${season}`;
  const window = WINDOW.map((_, k) => season - k);
  const ratedYears = ratedSeasonsOf(season);
  const ratedSnaps = ratedYears.map(year => snapshots.get(year));
  if (ratedSnaps.some(snap => !snap)) throw new Error(`${id}: the snapshots of ${ratedYears.map(seasonName).join(', ')} are needed`);
  const snaps = ratedSnaps.slice(0, window.length);
  const sides = Object.assign({}, ...ratedSnaps.slice().reverse().map(snap => snap.sides));
  const tests = ratedSnaps.flatMap((snap, k) => snapshotTests(snap, ratedYears[k]));
  const fielding = fieldOf(tests, sides, season);
  const candidates = new Set(fielding.candidates);

  // Each side's Tests with its team list read, a season at a time, and the season's tries a team a game between candidates.
  const listed = snaps.map(snap => {
    const n = {};
    for (const [, , a, b, , , , ca, cb] of snap.tests) {
      if (ca) n[keyOf(a, sides)] = (n[keyOf(a, sides)] ?? 0) + 1;
      if (cb) n[keyOf(b, sides)] = (n[keyOf(b, sides)] ?? 0) + 1;
    }
    return n;
  });
  const triesRate = snaps.map(snap => {
    let tries = 0, games = 0;
    for (const [, , a, b, , , , ca, cb] of snap.tests) {
      if (!ca || !cb || !candidates.has(keyOf(a, sides)) || !candidates.has(keyOf(b, sides))) continue;
      tries += ca[0] + cb[0];
      games += 2;
    }
    return games ? tries / games : null;
  });

  // Step 1: the players, by World Rugby id: each season's record for each candidate nation and the Lions.
  const people = new Map();
  snaps.forEach((snap, k) => {
    for (const [pid, [name, records]] of Object.entries(snap.players)) {
      for (const [side, starts, bench, ...scores] of records) {
        const key = keyOf(side, sides);
        if (key !== LIONS_KEY && !candidates.has(key)) continue;
        if (!people.has(pid)) people.set(pid, { pid, name, seasons: window.map(() => new Map()) });
        const person = people.get(pid);
        const at = person.seasons[k];
        const record = at.get(key) ?? { starts: {}, bench: 0, scores: SCORES.map(() => 0) };
        for (const [code, n] of Object.entries(starts)) record.starts[code] = (record.starts[code] ?? 0) + n;
        record.bench += bench;
        scores.forEach((n, i) => { record.scores[i] += n; });
        at.set(key, record);
      }
    }
  });
  const order = new Map(fielding.candidates.map((key, i) => [key, i]));
  const left = [];
  const players = [];
  for (const person of people.values()) {
    // His nation: the candidate he played his latest Test for (of two that season, the one he played more for).
    let nation = null;
    for (let k = 0; k < window.length && !nation; k++) {
      const own = [...person.seasons[k].entries()].filter(([key]) => key !== LIONS_KEY);
      if (own.length) nation = own.sort((a, b) => appearances(b[1]) - appearances(a[1]) || order.get(a[0]) - order.get(b[0]))[0][0];
    }
    if (!nation) continue;
    // His position: where he started most in the latest season he started at a known one (his Lions starts too).
    let pos = null;
    const startsIn = k => {
      const counts = {};
      for (const record of person.seasons[k].values()) for (const [code, n] of Object.entries(record.starts)) counts[code] = (counts[code] ?? 0) + n;
      return counts;
    };
    for (let k = 0; k < window.length && !pos; k++) if (known(startsIn(k))) pos = most(startsIn(k));
    if (!pos) { left.push({ name: person.name, nation, why: 'no start at a known position in the window' }); continue; }
    const allStarts = {};
    for (let k = 0; k < window.length; k++) for (const [code, n] of Object.entries(startsIn(k))) allStarts[code] = (allStarts[code] ?? 0) + n;
    const others = POSITIONS.filter(code => code !== pos && code !== UNKNOWN && (allStarts[code] ?? 0) >= 2);
    players.push({ ...person, nation, pos, others });
  }

  // The nations fielded: the candidates in their order, each with a starting fifteen of placed players, at most FIELD.most.
  const byNation = new Map();
  for (const p of players) {
    if (!byNation.has(p.nation)) byNation.set(p.nation, []);
    byNation.get(p.nation).push(p);
  }
  const fielded = [], short = [];
  for (const key of fielding.candidates) {
    if (fielded.length >= fielding.field.length) break;
    if ((byNation.get(key)?.length ?? 0) >= LEAST_PLAYERS) fielded.push(key);
    else short.push({ nation: key, players: byNation.get(key)?.length ?? 0 });
  }
  const fieldSet = new Set(fielded);
  return { id, window, snaps, sides, fielding, candidates, listed, triesRate, people, left, players, byNation, fielded, short, fieldSet };
}

/**
 * Season `season` (the year it ends in) from its window's snapshots (`snapshots`: season → snapshot, the season and the
 * two before, before 1960/61 those its field's ratings reach back to (`ratedSeasonsOf`), and those of the seasons its
 * field's true spread is measured over: `spreadSeasonsOf`), the eight best nations' level (`anchor`: the built-in
 * season's eight best's mean strength) and the season's retrieval date. → `{ doc, scoring, audit }`.
 */
export function unionSeasonOf({ season, snapshots, anchor }) {
  const { id, window, snaps, sides, fielding, listed, triesRate, left, players, byNation, fielded, short, fieldSet } = fieldingOf(season, snapshots);
  const rated = players.filter(p => fieldSet.has(p.nation));

  // Step 2: each player's signals over the window, from his first Test of it for his nation.
  for (const p of rated) {
    let first = -1;
    for (let k = window.length - 1; k >= 0 && first < 0; k--) if (appearances(p.seasons[k].get(p.nation))) first = k;
    p.records = window.map((year, k) => {
      const exposure = listed[k][p.nation] ?? 0;
      if (k > first || !exposure) return null;
      const own = p.seasons[k].get(p.nation), lions = p.seasons[k].get(LIONS_KEY);
      const starts = record => (record ? sum(Object.values(record.starts)) : 0);
      const games = starts(own) + BENCH_WEIGHT * (own?.bench ?? 0);
      const lionsGames = starts(lions) + BENCH_WEIGHT * (lions?.bench ?? 0);
      const tries = (own?.scores[0] ?? 0) + (lions?.scores[0] ?? 0);
      const apps = games + lionsGames;
      return {
        selection: { exposure, events: games + LIONS_WEIGHT * lionsGames },
        production: apps > 0 && triesRate[k] ? { exposure: apps, events: tries / triesRate[k] } : null,
        apps,
      };
    });
    p.selection = pooled(p.records.map(r => r?.selection));
    p.production = pooled(p.records.map(r => r?.production));
    p.share = p.selection.n > 0 ? p.selection.x / p.selection.n : 0;
    // The goals he kicked for his nation and the Lions in the window: who kicks for his side.
    p.goals = sum(p.seasons.flatMap(at => [at.get(p.nation), at.get(LIONS_KEY)]).filter(Boolean).map(r => r.scores[1] + r.scores[2] + r.scores[4]));
  }

  // Step 3: values within each position, every fielded nation's players together, read off the built-in season's shape.
  const groups = {};
  for (const pos of POSITIONS) {
    const group = rated.filter(p => p.pos === pos);
    if (!group.length) continue;
    const regulars = group.filter(p => p.records[0]?.apps >= REGULAR && p.records[1]?.apps >= REGULAR);
    const single = (p, k, key) => (key === 'selection' ? p.records[k].selection.events / p.records[k].selection.exposure
      : p.records[k].production ? p.records[k].production.events / p.records[k].production.exposure : 0);
    const reliability = Object.fromEntries(['selection', 'production'].map(key => [key, regulars.length >= RELIABILITY_LEAST
      ? seasonReliability(regulars.map(p => single(p, 0, key)), regulars.map(p => single(p, 1, key))) : 0.5]));
    const typical = median(group.filter(p => p.records[0]?.apps >= REGULAR).map(p => p.records[0].apps)) || 5;
    const prior = priorFromReliability(Math.min(0.95, Math.max(0.05, reliability.production)), typical);
    const scored = group.filter(p => p.production.n > 0);
    const replacement = scored.length ? replacementRate(scored.map(p => ({ n: p.production.n, x: p.production.x }))) : 0;
    for (const p of group) p.rate = p.production.n > 0 ? shrunkRate(p.production, prior, replacement) : replacement;
    const { values, weights } = blend([
      { values: group.map(p => p.share), reliability: reliability.selection },
      { values: group.map(p => p.rate), reliability: reliability.production },
    ]);
    group.forEach((p, i) => { p.value = Math.round(values[i] * 1e6) / 1e6; });
    const reference = referenceFor(group.length, LINEUP_PLACES[pos] * fielded.length);
    const rating = ratingsOf(group.map(p => p.value), reference);
    for (const p of group) p.rating = p.base = rating.get(p.value);
    groups[pos] = { players: group.length, regulars: regulars.length, reliability: Object.fromEntries(Object.entries(reliability).map(([k, v]) => [k, round(v, 3)])),
      weights: weights.map(w => round(w, 3)), prior: round(prior), typical: round(typical), replacement: round(replacement, 3) };
  }
  const poolsOf = () => new Map(fielded.map(key => [key, byNation.get(key).map(p => ({ ...p, rating: p.base }))]));

  // Step 4: each nation moved toward its Tests, under the season's rules at scoring level `scoring`.
  const fit = fielding.fit;
  const ratingOf = key => fit.ratings[key];
  const centre = mean(fielded.map(ratingOf));
  const spread = mean(fielded.map(key => (ratingOf(key) - centre) ** 2));
  const reliability = spread > 0 ? Math.max(0, 1 - mean(fielded.map(key => fit.errors[key])) / spread) : 0;
  // Each nation's own reliability: the fielded ratings' true variance over it and its own error (fit.errors), so a nation
  // of the usual error keeps the field's, and one of few or loosely linked Tests counts its gap from the mean for less.
  // The true variance is the season's own from 1960/61, and before it its neighbours' too (`fieldTruthOf`).
  const eraTruth = season < REACH_BACK.before ? fieldTruthOf(season, snapshots) : null;
  const truth = eraTruth ? eraTruth.truth : reliability * spread;
  const reliabilityOf = key => (truth > 0 ? truth / (truth + fit.errors[key]) : 0);
  const gapOf = key => Math.sqrt(reliabilityOf(key)) * (ratingOf(key) - centre);
  const best = fielded.slice().sort((a, b) => gapOf(b) - gapOf(a) || (a < b ? -1 : 1)).slice(0, 8);
  const bestLevel = mean(best.map(gapOf));
  const moveAll = scoring => {
    const rules = rulesAt(id, season, scoring);
    const perPoint = perPointOf({ play: (delta, rng) => marginOfGap(delta, rng, rules), rng: makeRng(hashStr(`${id} per point`)), games: 4000 });
    const pools = poolsOf(), moves = {}, fills = new Map();
    for (const key of fielded) {
      const target = anchor + (gapOf(key) - bestLevel) / perPoint;
      fills.set(key, target);
      const move = clubMoveOf(pools.get(key), target, pool => playedStrength(key, pool, rules, target), { bestFirst: (a, b) => b.rating - a.rating });
      pools.set(key, move.pool);
      moves[key] = { srs: round(ratingOf(key)), reliability: round(reliabilityOf(key), 3), target: round(target), shift: move.shift, plus: move.plus,
        before: round(move.before), after: round(move.after) };
    }
    return { pools, moves, fills, perPoint };
  };

  // Step 5: the season's scoring, solved on its nations, and the moves made again at it, twice.
  const target = realFigures(window, snaps, sides, fieldSet);
  if (target.tests < 4) throw new Error(`${id}: only ${target.tests} Tests between its nations with their scorers`);
  const first = scoringOf(id, season, poolsOf(), target);
  let moved = moveAll(first);
  const second = scoringOf(id, season, moved.pools, target, { fills: moved.fills });
  moved = moveAll(second);
  const scoring = scoringOf(id, season, moved.pools, target, { fills: moved.fills });
  const played = modelScoring(rugbyUnionWith(rulesAt(id, season, scoring)), moved.pools, { seed: `${id} check`, fills: moved.fills });

  // The nations' squads, strongest first by the strength they play at, each player's name once within his squad: a
  // second of one name is told apart by his position ("John Bevan (fly-half)", Wales's two of 1974/75), never a number.
  const nations = fielded.map(key => {
    const { squad, lineup } = rosterOf(moved.pools.get(key));
    const seen = new Set();
    const named = squad.map(p => {
      const name = seen.has(p.name) ? `${p.name} (${POSITION_WORDS[p.pos] ?? 'another'})` : p.name;
      if (seen.has(name)) throw new Error(`${id}: two players named ${name} in ${NATIONS[key][0]}'s squad`);
      seen.add(name);
      return name === p.name ? p : { ...p, name };
    });
    return { id: key, name: NATIONS[key][0], str: storedStrength(lineup, moved.fills.get(key)), squad: named, open: lineup.slots.filter(isOpen).map(slot => slot.position),
      players: byNation.get(key).length };
  }).sort((a, b) => moved.moves[b.id].after - moved.moves[a.id].after || a.name.localeCompare(b.name));
  const tuple = p => [p.name, [p.pos, ...p.others].join('/'), p.rating, ...(p.goals ? [p.goals] : [])];
  const retrieved = snaps.map(snap => snap.source.retrieved).sort().at(-1);
  const doc = {
    format: 1, kind: 'ru', id, version: '', year: season, season: seasonName(season), label: 'Computed from World Rugby Test records', local: false,
    source: {
      provider: 'World Rugby', edition: `World Rugby's record of the Tests of ${seasonName(window.at(-1))} to ${seasonName(season)}`,
      compiler: 'computed by imperialism-game from World Rugby\'s record of each Test: both team lists, every scorer and the result',
      url: 'https://www.world.rugby/', retrieved, method: 'computed', computed: true,
      metric: 'selection for his nation\'s Tests (a start, a replacement\'s listing at a third, a Lions Test as one more) and tries a game at the season\'s rate, the two seasons before at 2 and 1 to the season\'s 3',
      conversion: 'Value: the two signals blended by how well each held from one season to the next. Rating: the value\'s rank within the position '
        + 'among every fielded nation\'s players, read off the built-in season\'s shape (the matchday places at 73/76/80/84/90 at p5/p25/p50/p75/p95, '
        + 'the rest on a line from 60). Nation: every player moved by one whole number, the best by one more, so that the matchday 23 plays at its '
        + 'Tests\' level: the eight best at the built-in season\'s eight best\'s, each other by its weighted Simple Rating System gap to them, '
        + 'its gap from the field\'s mean taken at √ of its own reliability, ÷ the season\'s points of margin a point of strength.',
    },
    nations: Object.fromEntries(nations.map(n => [n.id, [n.str, n.squad.length, n.squad.map(tuple)]])),
    clubs: [],
    territory: territoryOf(season, fieldSet),
    coverage: { tests: snaps[0].tests.length, listed: snaps[0].tests.filter(row => row[7] && row[8]).length, players: rated.length, nations: nations.length },
  };
  const audit = {
    id, season: seasonName(season),
    field: fielding.candidates.map(key => ({ nation: NATIONS[key][0], ...fielding.sides[key], fielded: fieldSet.has(key) })),
    short: short.map(s => `${NATIONS[s.nation][0]}: ${s.players} players placed`),
    srs: { ...fielding.srs, fieldedReliability: round(reliability, 4), centre: round(centre), bestLevel: round(bestLevel),
      ...(eraTruth ? { truth: round(eraTruth.truth), ownTruth: round(eraTruth.own), truthSeasons: eraTruth.seasons.map(seasonName) } : {}) },
    perPoint: round(moved.perPoint, 4), anchor: round(anchor),
    nations: nations.map(n => `${n.name} ${n.str}: ${n.players} players, squad ${n.squad.length}${n.open.length ? `, open ${n.open.join(' ')}` : ''}; `
      + `SRS ${moved.moves[n.id].srs} (reliability ${moved.moves[n.id].reliability}), target ${moved.moves[n.id].target}, move ${moved.moves[n.id].shift >= 0 ? '+' : ''}${moved.moves[n.id].shift}`
      + `${moved.moves[n.id].plus ? ` (+1 for ${moved.moves[n.id].plus})` : ''}, ${moved.moves[n.id].before} → ${moved.moves[n.id].after}`),
    groups,
    best: fielded.flatMap(key => moved.pools.get(key)).sort((a, b) => b.rating - a.rating || b.value - a.value || a.name.localeCompare(b.name)).slice(0, 12)
      .map(p => `${p.name} (${NATIONS[p.nation][0]} ${p.pos}) ${p.rating}`),
    left: left.length,
    scoring: { real: Object.fromEntries(Object.entries(target).map(([k, v]) => [k, typeof v === 'number' ? round(v, 3) : v])),
      model: Object.fromEntries(Object.entries(played).map(([k, v]) => [k, round(v, 3)])), first, second, final: scoring },
  };
  return { doc, scoring, target, audit };
}

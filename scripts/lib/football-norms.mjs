// Every football season on one scale (docs/design/football-years.md, "Every nation, one scale"): the pure steps of
// scripts/build-football-norms.mjs. A season's order is every nation of its day (src/data/footballFederations.js) that
// played in the four years before its ratings date, strongest levelled World Football Elo first; its map is one rising
// line through knots, fitted so the XIs of the nations its source rates in full come out with the spread their places in
// the order are given on the built-in season's scale (src/engine/footballNorms.js targetAt).
import { HISTORIC_NATIONS, HISTORIC_THROUGH, NATIONS, selectLineup } from '../../src/data/teams.js';
import { identitiesFor, territoryFor } from '../../src/data/footballSetBuild.js';
import { FOOTBALL_FEDERATIONS } from '../../src/data/footballFederations.js';
import { mapRating, targetAt } from '../../src/engine/footballNorms.js';
import { RESULTS_NAMES } from './results-names.mjs';
import { levelOf, levelled } from './confederation-levels.mjs';

const XI = 11;
const round1 = x => Math.round(x * 10) / 10;
const round2 = x => Math.round(x * 100) / 100;

// The results' own names for the federations of the day whose matches martj42 keeps apart from today's team (the rest
// file every match under today's name: the Soviet Union's under Russia's, West Germany's under Germany's), and for the
// map's nations of earlier years.
const RESULTS_OF_THE_DAY = Object.freeze({ Czechoslovakia: 'Czechoslovakia', Yugoslavia: 'Yugoslavia' });
const HISTORIC_RESULTS = Object.freeze({ 278: 'German DR', RVN: 'Vietnam Republic' });

/** The results' name for a nation in a season whose federations of the day are `identities` (identitiesFor's). */
export function resultsNameOf(nation, identities = {}) {
  const ofTheDay = identities[nation]?.name;
  if (ofTheDay && Object.hasOwn(RESULTS_OF_THE_DAY, ofTheDay)) return RESULTS_OF_THE_DAY[ofTheDay];
  return HISTORIC_RESULTS[nation] ?? RESULTS_NAMES[nation] ?? null;
}

/**
 * The nations of season-end year `year` that take part: on the map that year, neither merged into another federation
 * nor without a team (territoryFor, no side asked about).
 */
export function nationsOfTheDay(year, federations = FOOTBALL_FEDERATIONS) {
  const { merged, inactive } = territoryFor(federations, year);
  return Object.keys(NATIONS).filter(id => (!HISTORIC_NATIONS.includes(id) || year <= HISTORIC_THROUGH[id])
    && !Object.hasOwn(merged, id) && !inactive.includes(id));
}

/**
 * A season's order: each nation of the day (`nationsOfTheDay`) with a match in the four years before its Elo's date
 * (`elo`: a season's Elo facts, seasonEloWithLevels'), by its levelled Elo, strongest first (the lower id first on a tie).
 * A nation with an Elo but no confederation stops the build. → `{ order: [{ nation, team, elo, level, levelled }],
 * idle: [{ nation, team }] }`, idle the nations of the day without a match in those years.
 */
export function seasonOrder(year, elo, federations = FOOTBALL_FEDERATIONS) {
  const identities = identitiesFor(federations, year);
  const eloOf = new Map(elo.ratings.map(([team, value, , confederation]) => [team, { value, confederation }]));
  const order = [], idle = [];
  for (const nation of nationsOfTheDay(year, federations)) {
    const team = resultsNameOf(nation, identities);
    if (!team) throw new Error(`${year}: ${NATIONS[nation][0]} (${nation}) has no name in the results`);
    const found = eloOf.get(team);
    if (!found) { idle.push({ nation, team }); continue; }
    const level = levelOf(elo.levels, found.confederation);
    if (level == null) throw new Error(`${year}: ${team} has an Elo but no confederation`);
    order.push({ nation, team, elo: found.value, level, levelled: levelled(found.value, level) });
  }
  order.sort((a, b) => b.levelled - a.levelled || (a.nation < b.nation ? -1 : 1));
  return { order, idle };
}

/** A roster tuple as the lineup reads it (teams.js rosterPlayer's positions). */
export const lineupPlayer = ([name, listed, rating, info]) => {
  const [pos, ...others] = listed.split('/');
  return { name, pos, rating, ...(others.length ? { positions: [pos, ...others] } : {}),
    ...(Array.isArray(info?.positions) && info.positions.length ? { positions: [...new Set([pos, ...info.positions])] } : {}) };
};
const lineupOf = players => selectLineup({ sport: 'football', squad: players.map(lineupPlayer) });
const xiOf = players => lineupOf(players).rating;
const mappedPlayers = (players, knots) => players.map(([name, listed, rating, info]) => [name, listed, mapRating(knots, rating), info]);

const quantile = (sorted, q) => {
  const at = q * (sorted.length - 1), lo = Math.floor(at), hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
};

/** The least and the most one source rating point may come to: the map neither flattens a stretch nor makes a cliff. */
export const MAP_SLOPES = Object.freeze([0.5, 2]);
/** Knots stand this far apart at least, in source rating points. */
export const KNOT_GAP = 3;
/** The shares of the XIs' spread the fit is reported at (`fit.meanShareMiss`, `fit.largestShareMiss`). */
export const FIT_SHARES = Object.freeze([0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]);

/** Knots' source ratings: `count` evenly spaced shares of the sorted XIs `xs`, KNOT_GAP apart, both ends kept. */
function knotXs(xs, count) {
  const wanted = Array.from({ length: count }, (_, j) => round1(quantile(xs, j / (count - 1))));
  const kept = [wanted[0]];
  for (const x of wanted.slice(1, -1)) if (x - kept.at(-1) >= KNOT_GAP) kept.push(x);
  const top = wanted.at(-1);
  if (top - kept.at(-1) >= KNOT_GAP) kept.push(top);
  else if (kept.length > 1) kept[kept.length - 1] = top;
  else kept.push(Math.max(top, kept[0] + KNOT_GAP));
  return kept;
}

/**
 * The box-held least squares under the map: rows `a` (one per squad, each a weight per unknown), `c` what each XI holds
 * beyond them, `t` each XI's target; `smooth` the weight on each change of slope from one stretch to the next, `widths` the
 * stretches' source widths, the unknowns the first knot's rating and then each stretch's rise, held to `bounds`.
 * Coordinate descent: each unknown in turn set where the sum of squares is least, then held to its bounds.
 */
function heldLeastSquares(a, c, t, { widths, smooth, bounds }) {
  const size = bounds.length;
  const h = Array.from({ length: size }, () => new Float64Array(size));
  const g = new Float64Array(size);
  a.forEach((row, s) => {
    for (let i = 0; i < size; i++) {
      g[i] += row[i] * (c[s] - t[s]);
      for (let j = 0; j < size; j++) h[i][j] += row[i] * row[j];
    }
  });
  // (rise_k / width_k - rise_(k-1) / width_(k-1))², the unknowns' index of rise k being k.
  for (let k = 2; k < size; k++) {
    const d = new Float64Array(size);
    d[k] = 1 / widths[k - 1];
    d[k - 1] = -1 / widths[k - 2];
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) h[i][j] += smooth * d[i] * d[j];
  }
  const theta = bounds.map(([lo, hi]) => Math.min(hi, Math.max(lo, Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : 0)));
  for (let sweep = 0; sweep < 5000; sweep++) {
    let moved = 0;
    for (let i = 0; i < size; i++) {
      let grad = g[i];
      for (let j = 0; j < size; j++) grad += h[i][j] * theta[j];
      const next = Math.min(bounds[i][1], Math.max(bounds[i][0], theta[i] - grad / h[i][i]));
      moved = Math.max(moved, Math.abs(next - theta[i]));
      theta[i] = next;
    }
    if (moved < 1e-9) break;
  }
  return theta;
}

/**
 * A season's map: `squads` the full squads its source rates (each roster tuples, eleven or more) with `target` each, the
 * XI their place in the order gives. One rising line through `knots` knots at most (one more for each ten squads, two at
 * least) at evenly spaced shares of the XIs' spread, KNOT_GAP apart, each stretch's slope held to MAP_SLOPES, fitted by
 * least squares so the XIs, the weakest given the lowest of their targets and so on up, land on their targets, a weight
 * `smooth` (times the squads) on each change of slope; `rounds` times over, each squad's XI picked again under the map so
 * far. → `{ knots: [[source rating, rating]], fit }`, `fit` the mean and largest miss of the XIs at FIT_SHARES of their
 * spread, the root mean square miss of each squad from its own target and how strongly the source's order of XIs agrees
 * with the order by Elo (Spearman's rho).
 */
export function fitSeasonMap(squads, { knots: wanted = 6, rounds = 3, smooth = 1, slopes = MAP_SLOPES } = {}) {
  if (squads.length < 2) throw new Error(`A season's map needs two full squads at least, not ${squads.length}`);
  const raw = squads.map(({ players }) => xiOf(players));
  const ts = squads.map(({ target }) => target).sort((a, b) => a - b);
  const xs = knotXs(raw.slice().sort((a, b) => a - b), Math.max(2, Math.min(wanted, 1 + Math.floor(squads.length / 10))));
  const widths = xs.slice(1).map((x, k) => x - xs[k]);
  const bounds = [[-Infinity, Infinity], ...widths.map(width => [slopes[0] * width, slopes[1] * width])];
  // A source rating's weight on each unknown, and what it holds beyond them (slope one past either end).
  const weights = rating => [1, ...widths.map((width, k) => Math.min(1, Math.max(0, (rating - xs[k]) / width)))];
  const beyond = rating => (rating < xs[0] ? rating - xs[0] : rating > xs.at(-1) ? rating - xs.at(-1) : 0);
  let knots = xs.map(x => [x, x]);
  for (let round = 0; round < rounds; round++) {
    const rows = squads.map(({ players }) => {
      const source = players.map(([, , rating]) => rating);
      const { slots, rating: xi } = lineupOf(mappedPlayers(players, knots));
      const a = new Float64Array(xs.length);
      let c = 0;
      for (const slot of slots) {
        if (!slot.player) { c += slot.effectiveRating; continue; }
        const rating = source[slot.player.originalIndex];
        weights(rating).forEach((w, i) => { a[i] += w; });
        c += beyond(rating) - slot.penalty;
      }
      return { a: [...a].map(w => w / slots.length), c: c / slots.length, xi };
    });
    // The weakest XI so far takes the lowest target, and so on up (the source's own order, ties by the source's XIs).
    const byXI = rows.map((row, s) => s).sort((p, q) => rows[p].xi - rows[q].xi || raw[p] - raw[q] || p - q);
    const t = new Array(squads.length);
    byXI.forEach((s, k) => { t[s] = ts[k]; });
    const theta = heldLeastSquares(rows.map(row => row.a), rows.map(row => row.c), t, { widths, smooth: smooth * squads.length, bounds });
    let y = 0;
    knots = xs.map((x, k) => [x, (y += theta[k])]);
  }
  // What ships: tenths.
  knots = knots.map(([x, y]) => [round1(x), round1(y)]);
  const final = squads.map(({ players }) => xiOf(mappedPlayers(players, knots)));
  const ys = final.slice().sort((a, b) => a - b);
  const misses = FIT_SHARES.map(q => quantile(ts, q) - quantile(ys, q));
  const rank = values => {
    const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const ranks = new Array(values.length);
    for (let i = 0; i < order.length;) {
      let j = i;
      while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
      for (let k = i; k <= j; k++) ranks[order[k][1]] = (i + j) / 2;
      i = j + 1;
    }
    return ranks;
  };
  const rx = rank(raw), rt = rank(squads.map(({ target }) => target));
  const mean = list => list.reduce((s, v) => s + v, 0) / list.length;
  const mx = mean(rx), mt = mean(rt);
  const cov = rx.reduce((s, v, i) => s + (v - mx) * (rt[i] - mt), 0);
  const spread = Math.sqrt(rx.reduce((s, v) => s + (v - mx) ** 2, 0) * rt.reduce((s, v) => s + (v - mt) ** 2, 0));
  return {
    knots,
    fit: {
      squads: squads.length,
      meanShareMiss: round2(mean(misses.map(Math.abs))), largestShareMiss: round2(Math.max(...misses.map(Math.abs))),
      rmsFromTarget: round2(Math.sqrt(mean(final.map((y, i) => (y - squads[i].target) ** 2)))),
      spearman: spread ? round2(cov / spread) : null,
    },
  };
}

/**
 * One season's entry (`set`: the decoded season, `elo` its Elo facts, `reference` the built-in season's XIs strongest
 * first): `{ norm: { version, map, order }, audit }`. A nation of the order whose source names eleven players or more is
 * a full squad the map is fitted on.
 */
export function seasonNorm(set, elo, reference, options = {}) {
  const { meta } = set;
  const { order, idle } = seasonOrder(meta.year, elo, options.federations);
  const squads = [];
  const counts = { full: 0, partial: 0, none: 0 };
  order.forEach((entry, k) => {
    const players = set.rosters?.[entry.nation]?.[2] ?? [];
    const target = targetAt(k + 1, order.length, reference);
    if (players.length >= XI) { counts.full++; squads.push({ nation: entry.nation, players, target }); }
    else counts[players.length ? 'partial' : 'none']++;
  });
  const { knots, fit } = fitSeasonMap(squads, options);
  return {
    norm: { version: meta.version, map: knots, order: order.map(entry => entry.nation) },
    audit: {
      id: meta.id, version: meta.version, season: meta.season, eloDate: elo.date, nations: order.length, ...counts,
      idle: idle.map(({ nation, team }) => `${NATIONS[nation][0]} (${team})`), map: knots, fit,
      order: order.map((entry, k) => `${entry.nation} ${entry.team} ${entry.levelled} → ${targetAt(k + 1, order.length, reference)}`),
    },
  };
}

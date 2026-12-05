// The computed football seasons' ratings (docs/design/football-years.md, "Computed World Cup seasons"): a nation's
// strength T from its Elo, its XI's ratings T + D_k, and a side short of an XI rated by the profile read at its places.
// Shared by the computed World Cup and national-team seasons (scripts/lib/world-cup-seasons.mjs, national-team-seasons.mjs),
// the women's tournament seasons and the computed fills (football-fills.mjs). No I/O, no state.

/** The season a year ends: 1990 → '1989/90'. */
export const seasonOfYear = year => `${year - 1}/${String(year % 100).padStart(2, '0')}`;

/** The nation's strength from its Elo: best − perHundredElo × (E_best − E) / 100. */
export const strengthOf = (elo, bestElo, { best, perHundredElo }) => best - perHundredElo * (bestElo - elo) / 100;

/**
 * The XI's ratings, strongest first: T + D_k for the k-th of the profile, rounded by largest remainders so they sum to
 * round(11 × T): each rounded down, then the largest fractions (the earlier first on a tie) up. So the XI's mean is
 * within 1/22 of T, rounds as T does, and the order never inverts.
 */
export function elevenRatings(strength, profile) {
  const exact = profile.map(d => strength + d);
  const ratings = exact.map(Math.floor);
  const up = Math.round(profile.length * strength) - ratings.reduce((sum, r) => sum + r, 0);
  const order = exact.map((x, k) => [x - ratings[k], k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  if (up < 0 || up > profile.length) throw new Error(`Cannot round ${strength} to a sum of ${Math.round(profile.length * strength)}`);
  for (const [, k] of order.slice(0, up)) ratings[k]++;
  if (ratings.some(r => r < 1 || r > 99)) throw new Error(`Ratings ${ratings.join(', ')} fall outside 1–99`);
  return ratings;
}

/**
 * The deviations `m` players take: the XI profile (the computed seasons' D, strongest first) read at m evenly spaced
 * places of the eleven, by straight lines between them, less their mean. Eleven take D itself (less its mean, a
 * hundredth); one takes 0. The computed fills' (scripts/lib/football-fills.mjs) and a short national side's.
 */
export function profileOf(m, profile) {
  if (!Number.isInteger(m) || m < 1 || m > profile.length) throw new Error(`Cannot spread ${m} players over a profile of ${profile.length}`);
  const n = profile.length;
  const at = place => {
    const lo = Math.min(n, Math.max(1, Math.floor(place))), hi = Math.min(n, lo + 1), f = place - lo;
    return profile[lo - 1] * (1 - f) + profile[hi - 1] * f;
  };
  const raw = Array.from({ length: m }, (_, j) => at((j + 0.5) * n / m + 0.5));
  const mean = raw.reduce((sum, d) => sum + d, 0) / m;
  return raw.map(d => d - mean);
}

/** Where one player's rating may lie: where an XI member at T can, T + min D to T + max D, within 1–99. */
export const playerRange = (T, profile) => [Math.max(1, Math.ceil(T + Math.min(...profile))), Math.min(99, Math.floor(T + Math.max(...profile)))];

/**
 * Whole ratings that sum to `sum`, around their mean by `deviations` (which sum to zero): each rounded down, then the
 * largest fractions (the earlier first on a tie) up, so the order never inverts; then each held to `[lo, hi]`.
 */
export function spreadRatings(sum, deviations, [lo, hi]) {
  const mean = sum / deviations.length;
  const exact = deviations.map(d => mean + d);
  const ratings = exact.map(Math.floor);
  const up = sum - ratings.reduce((total, r) => total + r, 0);
  const order = exact.map((x, k) => [x - ratings[k], k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, k] of order.slice(0, up)) ratings[k]++;
  return ratings.map(r => Math.min(hi, Math.max(lo, r)));
}

/**
 * The ratings of a side its source names fewer than eleven of (`m`), strongest first, as the computed fills spread the
 * players they add: T + the profile read at m places (profileOf), rounded as an XI's are (elevenRatings), so they sum to
 * round(m × T) and their mean is within 1/(2m) of the nation's strength, as an XI's is within 1/22.
 */
export function partialRatings(strength, m, profile) {
  const sum = Math.round(m * strength);
  const ratings = spreadRatings(sum, profileOf(m, profile), [1, 99]);
  if (ratings.reduce((total, r) => total + r, 0) !== sum) throw new Error(`Ratings ${ratings.join(', ')} fall outside 1–99`);
  return ratings;
}

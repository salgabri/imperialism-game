// Every football season on one scale (docs/design/football-years.md, "Every nation, one scale"). Each built-in season
// of men's football fields every nation of its day that played in the four years before, ranked by its World Football
// Elo; a nation's strength is the built-in season's XI at the same rank of its own field (the baseline: EA FC 27's and
// FM 26's spread), and each season's player ratings go through one rising map, fitted so the full XIs its source rates
// land on that spread. The places no source names are held by generated players, marked as such, rated so the XI meets
// the nation's strength. scripts/build-football-norms.mjs fits each season's map and order into src/data/footballNorms.js,
// which footballSets.js loads beside a season (a chunk of its own) and applies here. Pure.
import { NAME_POOLS, NATIONS, selectLineup, makeRng, hashStr } from '../data/teams.js';
import { identitiesFor, territoryFor } from '../data/footballSetBuild.js';
import { FOOTBALL_FEDERATIONS } from '../data/footballFederations.js';

const round1 = x => Math.round(x * 10) / 10;
const XI = 11;

/**
 * The XI of the built-in season at the same place in its field: `rank` 1 the strongest of `count` nations, `reference`
 * the built-in season's XIs strongest first. Its own place is the middle of its share of the field, read off the
 * reference by straight lines between neighbours, so a season of any size spans the same spread.
 */
export function targetAt(rank, count, reference) {
  const size = reference.length;
  const at = Math.min(size, Math.max(1, ((rank - 0.5) / count) * size + 0.5));
  const lo = Math.floor(at), hi = Math.min(size, lo + 1);
  return round1(reference[lo - 1] + (reference[hi - 1] - reference[lo - 1]) * (at - lo));
}

/**
 * A rating through a season's map (`knots`: [[source rating, rating], …], both rising): straight lines between the
 * knots, and beyond the end ones a point for a point; a whole number held to 1–99.
 */
export function mapRating(knots, rating) {
  if (!Number.isFinite(rating)) return rating;
  const last = knots.length - 1;
  let value;
  if (rating <= knots[0][0]) value = knots[0][1] + (rating - knots[0][0]);
  else if (rating >= knots[last][0]) value = knots[last][1] + (rating - knots[last][0]);
  else {
    let i = 1;
    while (knots[i][0] < rating) i++;
    const [x0, y0] = knots[i - 1], [x1, y1] = knots[i];
    value = y0 + (y1 - y0) * (rating - x0) / (x1 - x0);
  }
  return Math.min(99, Math.max(1, Math.round(value)));
}

// A generated XI's spread around its mean, the strongest place first: the computed national-team seasons' (scripts/data/
// national-team-seasons.json `profile`), so a generated side looks like a computed one.
export const GENERATED_PROFILE = Object.freeze([5.3, 3.3, 2.1, 1, 0, -0.4, -1, -1.7, -2.1, -2.7, -3.9]);
// How far below and above the nation's strength a generated player may be rated.
export const GENERATED_RANGE = Object.freeze([20, 8]);

const lineupOf = squad => selectLineup({ sport: 'football', squad });
const playerOf = ([name, listed, rating, info]) => {
  const [pos, ...others] = listed.split('/');
  return { name, pos, rating, ...(others.length ? { positions: [pos, ...others] } : {}),
    ...(Array.isArray(info?.positions) && info.positions.length ? { positions: [...new Set([pos, ...info.positions])] } : {}),
    ...(info?.generated ? { gen: true } : {}) };
};

/**
 * A nation's squad (`players`: roster tuples, its source's ratings already mapped) with generated players in the places
 * it leaves empty or fills out of position, when it is short of an XI; each named from the nation's naming culture by a
 * draw of its own (`seed`), rated so the XI comes to `target`: the gap shared out by GENERATED_PROFILE, each held within
 * GENERATED_RANGE of it. A squad of eleven or more is the source's own. → `{ players, generated }`
 */
export function generatedSquad(nation, players, target, seed) {
  if (players.length >= XI) return { players, generated: 0 };
  const rng = makeRng(hashStr(seed));
  const pool = NAME_POOLS[NATIONS[nation]?.[3]] || NAME_POOLS.eng;
  const names = new Set(players.map(([name]) => name));
  const draw = list => list[Math.floor(rng() * list.length)];
  const nameOne = () => {
    let name = '';
    for (let tries = 0; tries < 40 && (!name || names.has(name)); tries++) name = `${draw(pool.f)[0]}. ${draw(pool.l)}`;
    for (let n = 2; names.has(name); n++) name = `${name.replace(/ \d+$/, '')} ${n}`;
    names.add(name);
    return name;
  };
  const squad = players.slice();
  // The places the lineup leaves empty or fills out of position, a few times over: picked anew, a real player can move
  // into a place a generated one opened for him. Two beyond an XI at most.
  for (let round = 0; round < 3 && squad.length < XI + 2; round++) {
    const gaps = lineupOf(squad.map(playerOf)).slots.filter(slot => !slot.player || slot.outOfPosition);
    if (!gaps.length) break;
    for (const slot of gaps.slice(0, XI + 2 - squad.length)) squad.push([nameOne(), slot.position, Math.round(target), { generated: true }]);
  }
  const added = squad.length - players.length;
  if (!added) return { players, generated: 0 };
  // The ratings: what the real starters leave of the XI's total, shared by the generated starters, each a place in the
  // profile (the strongest places, as many as start) in an order drawn once; the rest left on the bench a little below
  // them. Picked anew with those ratings, a real player can take a place back (an outfielder in goal, say, ahead of a
  // generated goalkeeper rated low): the total is shared again among those still starting, until the lineup holds.
  const places = Array.from({ length: XI }, (_, i) => i);
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  const [below, above] = GENERATED_RANGE;
  const held = x => Math.min(Math.min(99, Math.round(target + above)), Math.max(Math.max(1, Math.round(target - below)), Math.round(x)));
  let rated = squad;
  for (let round = 0; round < 6; round++) {
    const lineup = lineupOf(rated.map(playerOf));
    const real = lineup.slots.filter(slot => slot.player && !slot.player.gen);
    const starting = lineup.slots.filter(slot => slot.player?.gen);
    const left = XI * target - real.reduce((sum, slot) => sum + slot.effectiveRating, 0);
    const mean = starting.length ? left / starting.length : target;
    const offsets = GENERATED_PROFILE.slice(0, starting.length);
    const centre = offsets.reduce((sum, x) => sum + x, 0) / (offsets.length || 1);
    const order = places.filter(place => place < starting.length);
    const ratingOf = new Map(starting.map((slot, k) => [slot.player.originalIndex, held(mean + offsets[order[k]] - centre)]));
    const next = squad.map((player, index) => (index < players.length ? player
      : [player[0], player[1], ratingOf.get(index) ?? held(mean - 4), player[3]]));
    const settled = next.every((player, index) => player[2] === rated[index][2]);
    rated = next;
    if (settled) break;
  }
  return { players: rated, generated: added };
}

/**
 * A decoded built-in season of men's football on the one scale (`norm`: src/data/footballNorms.js's entry for it,
 * `{ version, map, order }`, `reference` the built-in season's XIs strongest first): every player's rating, nations' and
 * clubs', through the season's map, each club's strength too; every nation of `order` (the season's nations by Elo,
 * strongest first) fielding a team, generated players in the places its source leaves empty, its strength its XI's; the
 * map and the names of the day redrawn for the nations that take part. → a decoded set, `fielded` the nations that field
 * a team.
 */
export function normalizeFootballSet(set, norm, reference) {
  const { meta } = set;
  const map = rating => mapRating(norm.map, rating);
  const mapped = tuple => (Array.isArray(tuple) && Number.isFinite(tuple[2]) ? [tuple[0], tuple[1], map(tuple[2]), tuple[3]] : tuple);
  const order = norm.order;
  const rosters = {};
  for (const [nation, [str, pool, players]] of Object.entries(set.rosters || {})) rosters[nation] = [str, pool, players.map(mapped)];
  order.forEach((nation, k) => {
    const [, pool = 0, players = []] = rosters[nation] || [];
    const target = targetAt(k + 1, order.length, reference);
    const squad = generatedSquad(nation, players, target, `${meta.id} ${nation}`).players;
    rosters[nation] = [Math.round(lineupOf(squad.map(playerOf)).rating), pool, squad];
  });
  const clubs = set.clubs.map(club => ({ ...club, ...(Number.isFinite(club.str) ? { str: map(club.str) } : {}), squad: club.squad.map(mapped) }));
  const fielded = new Set(order);
  const fields = nation => fielded.has(nation);
  const territory = territoryFor(FOOTBALL_FEDERATIONS, meta.year, { fields });
  const identities = identitiesFor(FOOTBALL_FEDERATIONS, meta.year, { fields });
  const { identities: _identities, ...rest } = meta;
  return {
    meta: Object.keys(identities).length ? { ...rest, identities: Object.freeze(identities) } : rest,
    rosters, clubs, territory, fielded: Object.freeze([...order]),
  };
}

/** A season country map's club on its season's scale (`knots`: the season's map): its players' ratings and its strength. */
export const normalizedClub = (club, knots) => ({ ...club, ...(Number.isFinite(club.str) ? { str: mapRating(knots, club.str) } : {}),
  squad: club.squad.map(player => (Array.isArray(player) && Number.isFinite(player[2]) ? [player[0], player[1], mapRating(knots, player[2]), player[3]] : player)) });

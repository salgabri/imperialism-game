// The esports' club maps (docs/design/esports-clubs.md): each esport's clubs of a season play on a world map of their own,
// every club on land in its org's home country, a country shared among its clubs along its administrative borders, as
// Europe's football clubs share theirs. scripts/build-esports-maps.mjs draws them, one for the built-in season and one
// for each earlier season with clubs, and lists them in src/data/esportsMaps.js; a season's listing names its map
// (`map`), which is this id.
export const ESPORTS_MAP_PREFIX = Object.freeze({
  'counter-strike': 'cs',
  'rocket-league': 'rl',
  valorant: 'val',
  'league-of-legends': 'lol',
});

/** The esports whose clubs play on these maps, in the setup's order. */
export const ESPORTS = Object.freeze(Object.keys(ESPORTS_MAP_PREFIX));

/**
 * The id of an esport's club map: the built-in season's (`year` null: 'cs') or an earlier season's ('cs2025' for the
 * end of 2025). Throws for a sport with no such maps.
 */
export function esportsMapId(sportId, year = null) {
  const prefix = ESPORTS_MAP_PREFIX[sportId];
  if (!prefix) throw new Error(`No esports club maps for ${sportId}`);
  if (year == null) return prefix;
  if (!Number.isInteger(year)) throw new Error(`Season year ${year} is not a whole year`);
  return `${prefix}${year}`;
}

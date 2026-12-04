// Owner: WP-0 (see PLAN.md §4). Frozen constants and helpers shared by App.jsx and the method modules (§1.4, §3.8).
import { C } from '../theme.js';
import { DEFAULT_SPORT, getSport } from '../sports/index.js';
import { domesticScope, domesticScopeId } from '../engine/domestic.js';
import { clubMapScope, countryMapOf, countryMapWith, countryOfEntry, domesticEntry, hasTheatreMaps, isCountryScope, isEuropeScope,
  theatreMapsOf, theatreOf } from '../data/domesticScope.js';
import { BUILT_IN_SETS, builtInSeasonOf, getLoadedFootballSet, onePerSeason, seasonMapOf, setHasClubs, setHasLayer, setHasNations, setSportOf } from '../engine/footballSets.js';

export const LOG_CAP = 220;
export const FEED_CAP = 90;
export const BATTLE_SCARS = 7;
export const DEFAULT_SETUP = { sport: DEFAULT_SPORT, layer: 'nations', scope: 'UEFA', clubScope: 'all', pacing: 'duel', resolution: 'ticker',
  preset: 'standard', seed: '', uncertainty: 'balanced', express: false, finale: 'single', role: 'spectator',
  managedTeamId: '', acquisitionPolicy: 'highest-rated', rosterPreset: 'authentic',
  // Home advantage: 'on' plays every match at the defender's home; 'off' (the default) at a neutral venue.
  homeAdvantage: 'off',
  // Results: 'simulated' (the default) plays every match on the sport's model; 'entered' waits for each match's score,
  // typed in by the player who played it somewhere else (src/engine/enteredResult.js).
  results: 'simulated',
  // Turn modes (DEC D1): the defaults reproduce the original random draw with compass targets.
  turnOrder: 'random', targeting: 'compass',
  // An earlier season's data set id (docs/design/football-years.md); null plays the built-in season.
  dataSet: null,
  // How many of a country map's clubs play (src/engine/clubSplit.js): its first that many, the map cut for them; null for
  // all. Kept when the country changes, each map taking as many as it has.
  clubCount: null };

/**
 * The map a setup or saved campaign is played on instead of the world: a country's or a Europe map (football clubs), a
 * Europe map or the NWSL's USA (women's football clubs), or a sport's own (basketball clubs: the NBA's USA and Canada),
 * or null for the world. Pure.
 */
export function domesticIdOf(settings) {
  const id = settings?.layer === 'clubs' ? domesticScopeId(settings.clubScope) : null;
  if (!id) return null;
  const own = domesticEntry(settings.clubScope);
  return (own?.sport ?? 'football') === getSport(settings.sport).id ? id : null;
}

/**
 * The data set a setup or saved campaign is played on, or null for the built-in data. A set plays in its own sport: a
 * football season on its Europe maps or its own country maps, or the world for a set without them (today's country maps
 * use the built-in data, and so do clubs with a season of nations only: FIFA 05 and FIFA 06), a
 * basketball season with clubs only, on its era's map, a baseball season with its nations or with its clubs on its
 * era's map, and a women's football season with its nations or with its clubs on its own maps. Pure.
 */
export function dataSetOf(settings) {
  const id = settings?.dataSet ?? null, sport = getSport(settings?.sport).id;
  if (id == null || setSportOf(id) !== sport) return null;
  if (sport === 'football') {
    // A country's map is played with the data it is built from: today's, or its own season's.
    if (domesticIdOf(settings) && !isEuropeScope(settings.clubScope)) return domesticEntry(settings.clubScope)?.season === id ? id : null;
    return settings.layer === 'clubs' && !setHasClubs(id) ? null : id;
  }
  // Any other sport's season plays the layer it has: its clubs (on its era's map or its own maps, if it has them), or its
  // nations.
  return (settings.layer === 'clubs' ? setHasClubs(id) : setHasNations(id)) ? id : null;
}

/**
 * The year whose world map a setup or saved campaign plays (src/engine/historicMap.js): the end year of the season it
 * is played on (a campaign's `dataYear`, else the listed or loaded season's), or null for today's map (the built-in
 * season, or a country map's built-in data). Pure.
 */
export function mapYearOf(settings) {
  const id = dataSetOf(settings);
  if (id == null) return null;
  if (Number.isInteger(settings.dataYear)) return settings.dataYear;
  const year = BUILT_IN_SETS.find(set => set.id === id)?.year ?? getLoadedFootballSet(id)?.meta.year;
  return Number.isInteger(year) ? year : null;
}

/**
 * The year whose world map a country or club map was drawn on (scripts/build-season-countries.mjs, build-europe-maps.mjs):
 * an earlier season's map its season's end year (`year`, else the latest of the `seasons` it serves), today's null. Its
 * neighbouring land is drawn from the same map, so an earlier Ukraine holds Crimea beneath the map too. Pure.
 */
export function domesticMapYear(meta) {
  if (Number.isInteger(meta?.year)) return meta.year;
  const years = (meta?.seasons || []).map(id => BUILT_IN_SETS.find(set => set.id === id)?.year).filter(Number.isInteger);
  return years.length ? Math.max(...years) : null;
}

/**
 * The season a setup plays once its teams become `layer`'s ('nations' or 'clubs'): its own when it fields them, else
 * the nearest season of its sport that does, a set listed in `sets` or the built-in season (null), the later of two as
 * near. Another source's set of the same season is the nearest of all: 1993/94's World Cup, nations only, gives way to
 * CM 93/94's 1993/94 for clubs. A set the Season choice leaves out (onePerSeason) is never moved to. Pure.
 */
export function seasonForLayer(setup, layer, sets = BUILT_IN_SETS) {
  const id = setup?.dataSet ?? null, sport = getSport(setup?.sport).id;
  if (id == null || setSportOf(id) !== sport) return null;
  if (setHasLayer(id, layer)) return id;
  const year = sets.find(set => set.id === id)?.year ?? getLoadedFootballSet(id)?.meta.year;
  if (!Number.isInteger(year)) return null;
  const away = set => Math.abs(set.year - year);
  return [{ id: null, year: builtInSeasonOf(sport).year }, ...onePerSeason(sets.filter(set => setSportOf(set.id) === sport && setHasLayer(set.id, layer)))]
    .reduce((best, set) => (away(set) < away(best) || (away(set) === away(best) && set.year > best.year) ? set : best)).id;
}

/**
 * The setup's club theatre. A sport with its own map plays only there (American football: the NFL's USA). An earlier
 * season with a map of its era plays there (baseball's MLB seasons), or, where the season offers more than one map
 * (basketball's from 2000/01: the NBA's of its era and the EuroLeague's of that season), on the one of the chosen
 * theatre, else its era's. Football's clubs play on Europe's maps, the season's own: its strongest clubs, or its elite;
 * women's football's on Europe's (every club, or the elite) or on the NWSL's USA; basketball's on the NBA's USA and
 * Canada or the EuroLeague's Europe. The theatre carries over between seasons and sports that have it; a league's
 * theatre of before, or a map with no counterpart, falls back to the season's era map, Europe's strongest clubs, or a
 * sport's first map (the NBA's). One country's map stays chosen: today's with the built-in football data, an earlier
 * season's own map of that country with the season (England's of 2010/11 holds that season's English clubs); a season
 * with no map of it plays its Europe maps. A set with no maps (a CM 01/02 database built on
 * this computer) plays football's two theatres on the world. Shared by App's setup and challenge links.
 */
export function setClubScope(setup) {
  const sportId = getSport(setup.sport).id;
  const dataSet = setup.dataSet != null && setSportOf(setup.dataSet) === sportId ? setup.dataSet : null;
  const era = dataSet != null ? seasonMapOf(dataSet) : null;
  if (era && !hasTheatreMaps(sportId)) return domesticScope(era);
  const own = clubMapScope(sportId);
  if (own) return own;
  if (!hasTheatreMaps(sportId)) return domesticEntry(setup.clubScope)?.sport ? 'all' : setup.clubScope;
  if (sportId === 'football' && isCountryScope(setup.clubScope)) {
    const entry = domesticEntry(setup.clubScope);
    // A country no longer shipped stays chosen with the built-in data, so its save says why it cannot resume.
    if (!entry && dataSet == null) return setup.clubScope;
    const map = entry ? countryMapOf(countryOfEntry(entry), dataSet) : null;
    // The number of clubs chosen (`clubCount`, null for all) cuts the map to its first that many, where it has more;
    // a setup that names none keeps its map's.
    if (map) return domesticScope(countryMapWith(map, setup.clubCount !== undefined ? setup.clubCount : entry.cut ?? null).id);
  }
  const chosen = domesticEntry(setup.clubScope);
  const theatre = chosen ? theatreOf(chosen) : setup.clubScope;
  const maps = theatreMapsOf(sportId, dataSet);
  const map = maps.find(entry => theatreOf(entry) === theatre) || maps.find(entry => entry.id === era)
    || maps.find(entry => theatreOf(entry) === 'all') || maps[0];
  return map ? domesticScope(map.id) : era ? domesticScope(era) : theatre === 'elite' ? 'elite' : 'all';
}

/**
 * A setup as its sport sets one up now: a sport with clubs only plays clubs, on its map. Rugby league's nations, which
 * Rugby's card no longer offers (its nations are union's), still play the campaigns saved with them, and a setup made
 * from one (a retry's, Another team's) opens on the NRL. Any other setup is returned as it is.
 */
export function offeredSetup(setup) {
  if (!getSport(setup?.sport).clubsOnly || setup.layer === 'clubs') return setup;
  const clubs = { ...setup, layer: 'clubs', managedTeamId: '' };
  return { ...clubs, clubScope: setClubScope(clubs) };
}

/** A rating delta as an explicitly signed string, plus the colour to show it in. */
export function signed(delta) {
  const rounded = Math.round(delta * 10) / 10;
  if (Math.abs(rounded) < 0.05) return { text: '±0.0', color: C.textFaint };
  return {
    text: (rounded > 0 ? '+' : '−') + Math.abs(rounded).toFixed(1),
    color: rounded > 0 ? C.green : C.red,
  };
}

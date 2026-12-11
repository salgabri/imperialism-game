// Where the esports' orgs stand (docs/design/esports-clubs.md): scripts/data/esports-org-homes.json, one line per org,
// shared by every esport, as `{ orgs: { <slug>: { name, country, city, home: [lon, lat], source, bySport? } } }`. An org's
// home is its base (its headquarters), not its players' passports, which already make the nations. Where a source
// places one game's team elsewhere, `bySport[<sport id>]` names that team's home: one object, or a list of them each
// with optional `from` and `to` (season years, inclusive) for a team that moved. An org may name its brand colour,
// `col` ('oklch(L C H)'), which its clubs wear in every esport; one with none wears its slug's (colourOf).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NATIONS } from '../../src/data/teams.js';
import { colourFor } from './club-identity.mjs';

export const HOMES_FILE = 'scripts/data/esports-org-homes.json';

// The world shapes a club may stand on though no nation plays there (src/data/teams.js leaves them off the nations'
// map): Singapore, Hong Kong and Macao, whose clubs hold their whole shape.
export const CLUB_ONLY_SHAPES = Object.freeze({ 702: 'Singapore', 344: 'Hong Kong', 446: 'Macao' });

const isPoint = home => Array.isArray(home) && home.length === 2 && home.every(Number.isFinite)
  && Math.abs(home[0]) <= 180 && Math.abs(home[1]) <= 90;
const COLOUR = /^oklch\(0?\.\d+ 0?\.\d+ \d{1,3}(?:\.\d+)?\)$/;
const isCountry = country => typeof country === 'string' && (Object.hasOwn(NATIONS, country) || Object.hasOwn(CLUB_ONLY_SHAPES, country));

/** Throws unless `place` is a home: a country the map knows, a city, a [lon, lat] point and a source. */
function checkPlace(place, where) {
  if (!place || typeof place !== 'object') throw new Error(`${where} is not an object`);
  if (!isCountry(place.country)) throw new Error(`${where} country ${JSON.stringify(place.country)} is no nation or club shape`);
  if (typeof place.city !== 'string' || !place.city.trim()) throw new Error(`${where} has no city`);
  if (!isPoint(place.home)) throw new Error(`${where} home must be [lon, lat]`);
  if (typeof place.source !== 'string' || !place.source.trim()) throw new Error(`${where} names no source`);
}

/** The homes file, checked: `{ about, orgs }`. */
export async function readHomes(root) {
  const data = JSON.parse(await readFile(path.join(root, HOMES_FILE), 'utf8'));
  checkHomes(data);
  return data;
}

/** Throws at the first org whose home is not one. */
export function checkHomes(data) {
  if (!data?.orgs || typeof data.orgs !== 'object') throw new Error(`${HOMES_FILE} has no orgs`);
  const keys = Object.keys(data.orgs);
  const sorted = [...keys].sort();
  if (keys.some((key, i) => key !== sorted[i])) throw new Error(`${HOMES_FILE}: orgs must be in key order (${keys.find((key, i) => key !== sorted[i])})`);
  for (const [slug, org] of Object.entries(data.orgs)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`${HOMES_FILE}: org key ${JSON.stringify(slug)} is not a slug`);
    if (typeof org.name !== 'string' || !org.name.trim()) throw new Error(`${HOMES_FILE}: ${slug} has no name`);
    checkPlace(org, `${HOMES_FILE}: ${slug}`);
    if (org.col != null && !COLOUR.test(org.col)) throw new Error(`${HOMES_FILE}: ${slug} col ${JSON.stringify(org.col)} is not 'oklch(L C H)'`);
    for (const [sport, value] of Object.entries(org.bySport ?? {})) {
      const list = Array.isArray(value) ? value : [value];
      list.forEach((place, i) => {
        const where = `${HOMES_FILE}: ${slug}.bySport.${sport}${Array.isArray(value) ? `[${i}]` : ''}`;
        checkPlace(place, where);
        for (const bound of ['from', 'to']) if (place[bound] != null && !Number.isInteger(place[bound])) throw new Error(`${where} ${bound} is not a year`);
      });
      if (Array.isArray(value)) {
        const years = value.map(place => [place.from ?? -Infinity, place.to ?? Infinity]).sort((a, b) => a[0] - b[0]);
        if (years.some((span, i) => span[0] > span[1] || (i && span[0] <= years[i - 1][1]))) throw new Error(`${HOMES_FILE}: ${slug}.bySport.${sport} years overlap`);
      }
    }
  }
}

/**
 * An org's home for a sport's season (`year`: its end year; null, the built-in season, takes the latest): its `bySport`
 * entry whose years hold the season, else its own. `{ name, country, city, home, source }`, or null for an org the file
 * does not list.
 */
export function homeOf(homes, org, sport, year = null) {
  const own = homes.orgs[org];
  if (!own) return null;
  const value = own.bySport?.[sport];
  const list = value == null ? [] : Array.isArray(value) ? value : [value];
  const fits = place => (year == null ? place.to == null : (place.from ?? -Infinity) <= year && year <= (place.to ?? Infinity));
  const place = list.find(fits) ?? own;
  return { name: own.name, country: place.country, city: place.city, home: [...place.home], source: place.source };
}

/**
 * The colour an org's clubs wear in every esport: its brand colour (`col` on its line), else one of its slug's, spread
 * around the hue wheel as every sport's clubs without a crest colour are (scripts/lib/club-identity.mjs colourFor).
 */
export const colourOf = (homes, org) => homes.orgs[org]?.col ?? colourFor(org);

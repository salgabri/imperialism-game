// Football data sets beyond the built-in season (docs/design/football-years.md). A
// Championship Manager 01/02 Data folder, read by src/data/cm0102.js, becomes one season's
// national squads, top-flight clubs and territory. No I/O here, and only src/ imports, so
// the same build runs in Node and in the browser: scripts/build-football-set.mjs reads the
// folder and writes the results, and tests build sets from synthetic folders.
// Every player written is a stored CM record that rebuilds exactly from its tuple; a
// nation with fewer than eleven natural players keeps exactly the ones it has.
import { HISTORIC_NATIONS, HISTORIC_THROUGH, NATIONS, PACIFIC_ISLANDS, selectLineup } from './teams.js';
import { CM_CONVERSION, CM_SCALE, cmNaturalPositions, cmTupleOf, expandCmTuple } from './cmPlayers.js';
import { cmMonthDay, decodeCmDate, fileSignature, readCm0102 } from './cm0102.js';
import { CM0102_RELEASES } from './cm0102Releases.js';
import { CM0102_NATIONS } from './cm0102Nations.js';
import { FOOTBALL_FEDERATIONS } from './footballFederations.js';
import { BIG_LEAGUES, EUROPEAN_LEAGUES, firstDivisionOf } from './footballLeagues.js';
import { pickFootballSquad } from './footballSquad.js';
import { sha256 } from './sha256.js';

export const FOOTBALL_SET_FORMAT = 1;
export const SET_ID = /^cm0102-\d{4}-\d{2}(?:-[a-z0-9]+)?$/;
// A Championship Manager edition before CM 01/02 whose own files are CM 01/02's tables (SI's CM 99/00 and CM 00/01):
// `cm-<season>`, the loader's kind 'cm' (src/engine/footballSets.js), which its set names.
const CM_EDITION_ID = /^cm-\d{4}$/;
/**
 * The earliest season-end year a set is built for: 1960/61, the first computed national-team season the game covers.
 * footballFederations.js gives every year from then on its federations: the shapes held by another, those with no team,
 * and the federations of the day (the Soviet Union, Yugoslavia, Czechoslovakia, West Germany, the United Arab Republic,
 * Zaire) with the names, codes and flags their holders play under (identitiesFor).
 */
export const FIRST_YEAR = 1961;
/** The last season-end year the game loads (isDataYear in src/engine/footballSets.js). */
export const LAST_YEAR = 2100;
export const NO_TEAM = 'noTeam';
const DEFAULT_PROVIDER = 'CM 01/02 Update Team';
const CLUB_SIZE = 11;
/**
 * The youngest a database's player can be when its season starts (1 July of its first year) to play in it. A fan's
 * back-dated database keeps later players as children: Cam F's 1993/94 one has a twelve-year-old in Nigeria's XI and at
 * Wisła Kraków, and six of Niger's XI are 14 or 15. SI's own databases have no one this young in any XI.
 */
export const MIN_PLAYING_AGE = 16;

// Europe's first divisions as the game names them (src/data/footballLeagues.js), with their map shapes, so a club theatre
// means the same in every set: the seven big leagues, then every other one a CM database holds. Each is found by its
// stored CM name or CM0102Patcher's rename, in a competition of that nation. SI's CM 99/00 stores the Eredivisie under its
// sponsor's name of 1999/00, 'Dutch KPN-Telecompetition'; CM 00/01 names the Süper Lig and FR Yugoslavia's first league
// in its own way.
const CM_LEAGUE_NAMES = {
  'Premier League': ['English Premier Division', 'English Premier League'],
  'La Liga': ['Spanish First Division', 'Spanish La Liga'],
  'Serie A': ['Italian Serie A'],
  Bundesliga: ['German First Division', 'German Bundesliga'],
  'Ligue 1': ['French First Division', 'French Ligue 1'],
  Eredivisie: ['Dutch Premier Division', 'Dutch Eredivisie', 'Dutch KPN-Telecompetition'],
  'Liga Portugal': ['Portuguese Premier League', 'Liga Portugal 1'],
  'Süper Lig': ['Turkish Premier Division', 'Turkish First Division'],
  'Belgian Pro League': ['Belgian First Division'],
  'Greek Super League': ['Greek National A Division', 'Greek Premier Division'],
  'Czech First League': ['Czech First Division'],
  'Scottish Premiership': ['Scottish Premier Division'],
  'Danish Superliga': ['Danish Premier Division'],
  Eliteserien: ['Norwegian Premier Division'],
  'Croatian HNL': ['Croatian First Division'],
  Ekstraklasa: ['Polish First Division'],
  'Swiss Super League': ['Swiss National Division A'],
  'Austrian Bundesliga': ['Austrian Premier Division'],
  Allsvenskan: ['Swedish Premier Division'],
  Veikkausliiga: ['Finnish Premier Division'],
  'League of Ireland': ['Irish Premier Division'],
  'Russian Premier League': ['Russian Premier Division'],
  'Yugoslav First League': ['Yugoslav First Division', 'Yugoslavian Premier Division'],
  'Irish League': ['Northern Irish League Premier Division'],
  'Welsh Premier League': ['Welsh Premier Division'],
  'Luxembourg National Division': ['Luxembourg National Division'],
};
export const LEAGUES = Object.freeze(Object.fromEntries(Object.entries(CM_LEAGUE_NAMES).map(([league, names]) => {
  if (!EUROPEAN_LEAGUES[league]) throw new Error(`CM league ${league} is not one of src/data/footballLeagues.js's`);
  return [league, Object.freeze({ country: EUROPEAN_LEAGUES[league], names })];
})));

// Real birthdays of players spread across the database era, to check the stored birth-year shift. Players only,
// because the reader returns players (so no managers such as Alex Ferguson).
export const FAMOUS_BIRTHDAYS = [
  ['Ryan Giggs', '1973-11-29'], ['Thierry Henry', '1977-08-17'], ['Gianluigi Buffon', '1978-01-28'],
  ['Frank Lampard', '1978-06-20'], ['Steven Gerrard', '1980-05-30'], ['John Terry', '1980-12-07'],
  ['Iker Casillas', '1981-05-20'], ['Cristiano Ronaldo', '1985-02-05'], ['Luka Modric', '1985-09-09'],
  ['Wayne Rooney', '1985-10-24'], ['Sergio Ramos', '1986-03-30'], ['Lionel Messi', '1987-06-24'],
  ['Gareth Bale', '1989-07-16'], ['Mohamed Salah', '1992-06-15'], ['Harry Kane', '1993-07-28'],
  ['Erling Haaland', '2000-07-21'], ['Bukayo Saka', '2001-09-05'], ['Jude Bellingham', '2003-06-29'],
];

const fold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// Club codes must be three capitals (src/engine/footballSets.js), and makeCode keeps letters such as Ü.
const ascii = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '');
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const signed = n => (n < 0 ? String(n) : `+${n}`);
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

// ---- Club presentation: copied from scripts/build-clubs.mjs, and must stay in step with it ----

const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A club's three-letter code, unique within `taken` (which it extends), as build-clubs makes it. */
export function makeCode(name, taken) {
  const words = name.replace(/[^A-Za-zÀ-ÿ ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !/^(de|do|da|of|the|fc|cf|ac|sc|as|ss|us|club|calcio|deportivo)$/i.test(w));
  const candidates = [];
  if (words.length >= 3) candidates.push(words.slice(0, 3).map(w => w[0]).join(''));
  if (words.length >= 2) candidates.push(words[0][0] + words[1].slice(0, 2));
  if (words.length >= 2) candidates.push(words[0].slice(0, 2) + words[1][0]);
  if (words.length) candidates.push(words[0].slice(0, 3));
  candidates.push(name.replace(/[^A-Za-z]/g, '').slice(0, 3));
  for (const c of candidates) {
    const code = c.toUpperCase().padEnd(3, 'X').slice(0, 3);
    if (code.length === 3 && !taken.has(code)) { taken.add(code); return code; }
  }
  for (let i = 0; i < 999; i++) {
    const code = (name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() + i).slice(0, 3);
    if (!taken.has(code)) { taken.add(code); return code; }
  }
  return 'CLB';
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** A club's colour from its id, as build-clubs gives it. */
export const colourFor = id => `oklch(0.72 0.16 ${hashStr(id) % 360})`;

// A set's clubs, strongest first (equals by name): the order its rows are written in and the order its Europe maps' fields
// are taken in (src/data/scopes.js strongestClubs keeps the file's order among equals).
const strongestFirst = (a, b) => b.str - a.str || byText(a.name, b.name);

/**
 * The `count` strongest of a season's clubs (`built`, as presentClubs takes them), in the order presentClubs writes
 * them: a season keeps Europe's strongest first-division clubs, as the built-in club layer does (TOP_CLUBS,
 * src/data/scopes.js). With no count, every one.
 */
export const strongestBuilt = (built, count = null) => (count == null ? built.slice() : built.slice().sort(strongestFirst).slice(0, count));

/**
 * A set's club rows, strongest first, from `built` ([{ name, league, country, str, squad }], each squad player
 * carrying its `tuple`): `f-<slug>` ids (a clash gets a suffix, and a warning), three-capital codes and colours, as
 * build-clubs makes them. Shared by the CM 01/02 and EA season builders. A field `ranked` by results
 * (scripts/lib/europe-field.mjs) keeps its order and writes each club's `rank`, and a club another source fills, `fill`;
 * `idOf` gives a club the id it already has (on its season's country map), in place of its name's, and no other club
 * takes one of `reserved` (every id those maps give), so a club's id never moves from season build to season build.
 */
export function presentClubs(built, warn, { ranked = false, idOf = null, reserved = null } = {}) {
  const codes = new Set(), ids = new Set();
  return (ranked ? built.slice() : built.slice().sort(strongestFirst)).map(club => {
    const own = idOf?.(club) ?? null;
    const base = own ?? `f-${slug(club.name)}`;
    let id = base;
    for (let n = 2; ids.has(id) || (id !== own && reserved?.has(id)); n++) id = `${base}-${n}`;
    if (id !== base) warn(reserved?.has(base) && !ids.has(base) ? `${base} is another club's on its season's country maps, so ${club.name} is ${id}` : `Two clubs make the id ${base}; the weaker is ${id}`);
    ids.add(id);
    const code = makeCode(ascii(club.name), codes);
    if (!/^[A-Z0-9]{3}$/.test(code)) throw new Error(`No three-capital code for the club ${club.name} (got ${code})`);
    return { id, name: club.name, code, league: club.league, country: club.country, col: colourFor(id), str: club.str,
      ...(ranked ? { rank: club.rank } : {}), ...(club.fill ? { fill: true } : {}), squad: club.squad.map(p => p.tuple) };
  });
}

// ---- Identification ----

/** The manifest entry whose club.dat and staff.dat sizes match, with the matching signature, or null. */
export function identifyDatabase(signature, databases) {
  for (const database of databases) {
    const match = database.signatures.find(s => s.club === signature.clubSize && s.staff === signature.staffSize);
    if (match) return { database, match };
  }
  return null;
}

/** '2025/26' -> 2026, the season-end year a set is filed under. */
export function seasonYear(season) {
  const m = /^(\d{4})\/(\d{2})$/.exec(String(season));
  if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) throw new Error(`Season "${season}" is not like 2025/26`);
  return Number(m[1]) + 1;
}

/** Every known release from July on starts a season, and earlier ones update the season in progress. */
export function seasonOfRelease(released) {
  const [year, month] = released.split('-').map(Number);
  const start = month >= 7 ? year : year - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

const FLAGS = { id: '--id', label: '--label', provider: '--provider', season: '--season', released: '--released', url: '--url', dobShift: '--dob-shift' };

/**
 * Who made the folder and for which season: a known database by its signature, or an unknown one named by the
 * identity flags (label, released, url and dobShift required; id, season and provider derived when left out).
 */
export function resolveDatabase(signature, databases, identity = {}) {
  // A flag of only spaces is not given: the game refuses a set with a blank label or provider.
  const flag = Object.fromEntries(Object.keys(FLAGS).map(key => [key, identity[key] == null ? '' : String(identity[key]).trim()]));
  const given = Object.keys(FLAGS).filter(key => flag[key] !== '');
  const found = identifyDatabase(signature, databases);
  if (found) {
    const { database, match } = found;
    return {
      known: true, id: database.id, label: database.label, provider: database.provider, season: database.season,
      year: database.year, released: database.released, url: database.url, dobShift: database.shifts.birth, match,
      ...(database.edition ? { edition: database.edition } : {}), ...(database.snapshotDate ? { snapshotDate: database.snapshotDate } : {}),
      ignored: given.map(key => FLAGS[key]), defaulted: [],
    };
  }
  const missing = ['label', 'released', 'url', 'dobShift'].filter(key => !given.includes(key));
  if (missing.length) {
    throw new Error(`Unknown CM 01/02 database (club.dat ${signature.clubSize} bytes, staff.dat ${signature.staffSize} bytes, `
      + `staff format ${signature.staffFormat}): it is not in src/data/cm0102Releases.js. Name it with `
      + `${missing.map(key => `${FLAGS[key]}=...`).join(' ')} (and optionally --id, --season, --provider)`);
  }
  const { label, released, url } = flag;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(released)) throw new Error(`--released=${released} is not a month like 2026-05`);
  if (!/^https:\/\/\S+$/.test(url)) throw new Error(`--url=${url} is not an https URL`);
  // Digits only, so a hex or exponent spelling is not read as a number.
  const dobShift = /^[+-]?\d{1,3}$/.test(flag.dobShift) ? Number(flag.dobShift) : NaN;
  if (Number.isNaN(dobShift) || Math.abs(dobShift) > 100) throw new Error(`--dob-shift=${flag.dobShift} is not a whole number of years from -100 to 100`);
  const season = given.includes('season') ? flag.season : seasonOfRelease(released);
  const year = seasonYear(season);
  if (year > LAST_YEAR) throw new Error(`Season ${season} ends after ${LAST_YEAR}, the last year the game loads`);
  const id = given.includes('id') ? flag.id : `cm0102-${released}`;
  if (!SET_ID.test(id)) throw new Error(`--id=${id} is not like cm0102-2026-05 (or cm0102-2012-03-odb)`);
  const clash = databases.find(d => d.id === id);
  if (clash) throw new Error(`Data set id ${id} belongs to the known database ${clash.label}, which this folder is not; give it its own --id, such as ${id}-custom`);
  return {
    known: false, id, label, provider: given.includes('provider') ? flag.provider : DEFAULT_PROVIDER,
    season, year, released, url, dobShift, match: null, ignored: [],
    defaulted: ['id', 'season', 'provider'].filter(key => !given.includes(key)).map(key => FLAGS[key]),
  };
}

function fileNamed(files, name) {
  const key = Object.keys(files).find(k => k.toLowerCase() === name);
  return key ? files[key] : null;
}

// ---- Mapping, territory, birth shift ----

/** CM nation name -> game nation id, NO_TEAM, or null when neither cm0102Nations.js nor a game nation's name knows it. */
export function nationResolver({ aliases = {}, noTeam = [] } = {}) {
  const map = new Map(Object.entries(NATIONS).map(([id, rec]) => [fold(rec[0]), id]));
  for (const [name, id] of Object.entries(aliases)) {
    if (!NATIONS[id]) throw new Error(`cm0102Nations.js maps "${name}" to ${id}, which is not a game nation`);
    map.set(fold(name), id);
  }
  for (const name of noTeam) {
    if (map.has(fold(name))) throw new Error(`cm0102Nations.js lists "${name}" as having no team, but it maps to ${map.get(fold(name))}`);
    map.set(fold(name), NO_TEAM);
  }
  return name => map.get(fold(name)) ?? null;
}

/**
 * `resolve` (nationResolver's) for season-end year `year`: a nation named after a federation of that year (its name or
 * one of its `aliases` in src/data/footballFederations.js: 'Soviet Union' to 1991, 'Czechoslovakia' to 1993, 'West
 * Germany' to 1990, 'Zaire' from 1972 to 1996) plays for the federation's holder, though cm0102Nations.js lists SI's
 * placeholders of those names as having no team. In any other year, and from 1996/97 on, `resolve` alone.
 */
export function dayNationResolver(resolve, { federations = [] } = {}, year) {
  const ofTheDay = new Map();
  for (const federation of federations) {
    if (!inYears(federation, year)) continue;
    for (const name of [federation.name, ...(federation.aliases || [])]) ofTheDay.set(fold(name), federation.holder);
  }
  return name => ofTheDay.get(fold(name)) ?? resolve(name);
}

// A day, or a month where the source gives no day ('1963-01'), compared as text with a cutoff day.
const FEDERATION_DATE = /^\d{4}-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/;
const inYears = (federation, year) => (federation.from ?? -Infinity) <= year && year <= (federation.through ?? Infinity);

/** Refuse a federations table that names a shape the map does not have, or dates that cannot be compared. */
function checkFederations({ cutoff, shapes, federations, suspensions }) {
  const game = id => typeof id === 'string' && Object.hasOwn(NATIONS, id);
  for (const [shape, federation] of Object.entries(shapes)) {
    if (!game(shape) || (federation.heldBy && !game(federation.heldBy))) throw new Error(`footballFederations.js names ${shape} held by ${federation.heldBy}, not both game nations`);
    if (federation.heldUntil && (!federation.heldBy || federation.heldUntil > federation.member)) {
      throw new Error(`footballFederations.js gives ${shape} a holder until ${federation.heldUntil}, which needs a holder and a date before its membership`);
    }
  }
  const overlap = (a, b) => Math.max(a.from ?? -Infinity, b.from ?? -Infinity) <= Math.min(a.through ?? Infinity, b.through ?? Infinity);
  for (const federation of federations) {
    const at = `footballFederations.js federation ${federation.id}`;
    if (!game(federation.holder) || !federation.members.every(game) || federation.members.includes(federation.holder)) {
      throw new Error(`${at} must hold game nations other than its holder ${federation.holder}`);
    }
    if ([federation.from, federation.through].some(year => year != null && !Number.isInteger(year)) || (federation.from ?? -Infinity) > (federation.through ?? Infinity)) {
      throw new Error(`${at} has no years from ${federation.from} through ${federation.through}`);
    }
    if (!federation.name?.trim() || !/^[A-Z]{3}$/.test(federation.code ?? '') || !federation.flagId) throw new Error(`${at} needs a name, a three-capital code and a flag`);
    for (const other of federations) {
      if (other === federation || !overlap(federation, other)) continue;
      if (other.holder === federation.holder) throw new Error(`${at} and ${other.id} both play on ${federation.holder} in the same years`);
      const twice = federation.members.find(member => other.members.includes(member) || other.holder === member);
      if (twice) throw new Error(`${at} holds ${twice}, which ${other.id} holds or plays on in the same years`);
    }
  }
  for (const suspension of suspensions) {
    const at = `footballFederations.js suspension of ${suspension.shape}`;
    if (!game(suspension.shape)) throw new Error(`${at}: not a game nation`);
    for (const date of [suspension.from, suspension.until].filter(Boolean)) {
      if (!FEDERATION_DATE.test(date)) throw new Error(`${at}: ${date} is not a date like 1992-05-31 or 1963-01`);
      // A month alone cannot be told from a cutoff of the same month.
      if (date.length === 7 && date.slice(5) === cutoff.slice(0, 2)) throw new Error(`${at}: ${date} falls in the cutoff's month; give the day`);
    }
    if (!suspension.from || (suspension.until && suspension.until <= suspension.from)) throw new Error(`${at} must start before it ends`);
  }
}

/**
 * Shapes merged into another nation's empire, and shapes with no team, in season-end year `year`, from the state on
 * the cutoff (30 June) of that year (src/data/footballFederations.js):
 * - a member of a federation of the day (`federations`) is merged into its holder in the federation's years;
 * - otherwise an association takes part once it was a FIFA member by the cutoff; before then its shape is held by
 *   `heldBy`, until `heldUntil` if the holder lost it earlier (by the same cutoff), and neutral otherwise;
 * - a suspended association's shape (`suspensions`) is neutral;
 * - a shape whose holder fields no team that year is neutral: a holder that is neutral or held itself, or, given
 *   `fields` (a nation id → whether the season fields its team), one that does not field a side.
 * Every season from 1996/97 on keeps the territory it was built with: no federation of the day or suspension reaches it.
 */
export function territoryFor({ cutoff = '06-30', shapes = {}, federations = [], suspensions = [] } = {}, year, { fields } = {}) {
  checkFederations({ cutoff, shapes, federations, suspensions });
  const end = `${year}-${cutoff}`;
  const suspended = new Set(suspensions.filter(s => s.from <= end && !(s.until && s.until <= end)).map(s => s.shape));
  const ofTheDay = new Map();
  for (const federation of federations) if (inYears(federation, year)) for (const member of federation.members) ofTheDay.set(member, federation.holder);
  // Each shape's holder that year, null when it takes part itself, or false when it has no team.
  const holderOf = shape => {
    if (suspended.has(shape)) return false;
    if (ofTheDay.has(shape)) return ofTheDay.get(shape);
    const federation = shapes[shape];
    if (!federation || federation.member <= end) return null;
    return federation.heldBy && !(federation.heldUntil && federation.heldUntil <= end) ? federation.heldBy : false;
  };
  const merged = {}, inactive = [];
  for (const shape of [...new Set([...Object.keys(shapes), ...ofTheDay.keys(), ...suspended])].sort(byText)) {
    const holder = holderOf(shape);
    if (holder === null) continue;
    if (holder !== false && holderOf(holder) === null && !(fields && !fields(holder))) merged[shape] = holder;
    else inactive.push(shape);
  }
  return { merged, inactive };
}

/**
 * The name, code and flag the federations of the day play under in season-end year `year`, by holder shape:
 * `{ '643': { name: 'Soviet Union', code: 'URS', flagId: 'URS' } }` for each federation of that year whose holder takes
 * part (neither neutral nor held: FR Yugoslavia's suspended years have none) and, given `fields` (a nation id →
 * whether the season fields its team), fields a side. A season file carries it as `identities`; the game shows the
 * holder's team under it (src/engine/footballSets.js `seasonSport` playsAs). Empty for every season from 1996/97 on.
 */
export function identitiesFor(table = {}, year, { fields } = {}) {
  const { merged, inactive } = territoryFor(table, year);
  const identities = {};
  for (const federation of [...(table.federations || [])].sort((a, b) => byText(a.holder, b.holder))) {
    const { holder } = federation;
    if (!inYears(federation, year) || inactive.includes(holder) || Object.hasOwn(merged, holder) || (fields && !fields(holder))) continue;
    identities[holder] = { name: federation.name, code: federation.code, flagId: federation.flagId };
  }
  return identities;
}

/**
 * Whose team a nation's players play for in a season with these `identities` and `territory`: a shape merged into a
 * federation of the day plays for it (a Ukrainian in 1990 for the Soviet Union, a Croat for Yugoslavia, a Slovak for
 * Czechoslovakia), every other shape for itself. A shape merged into a nation without an identity (New Caledonia into
 * France, South Sudan into Sudan) keeps its own players apart, as the seasons from 1996/97 were built.
 */
export const federationTeamOf = (identities, territory) => id => {
  const holder = territory.merged[id];
  return holder && Object.hasOwn(identities, holder) ? holder : id;
};

const MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const dayIndex = (month, day) => MONTH_START[month - 1] + day;

/** Of two stored copies of one person, the one to keep: at a club, then the higher CA, then the lower id. */
const preferred = (a, b) => (a.club != null) - (b.club != null) || a.ca - b.ca || b.id - a.id;

/**
 * Estimate the birth-year shift (real = stored + shift) from players whose name and stored day and month match a known
 * birthday, within a day of jitter. Conclusive with at least five agreeing famous players making up 80% of those
 * matched. A person stored twice is one witness: the copy de-duplication would keep (`duplicates` counts the others).
 */
export function estimateBirthShift(players, famous = FAMOUS_BIRTHDAYS) {
  const wanted = new Map(famous.map(([name, date]) => [fold(name), { name, date }]));
  const chosen = new Map();
  let duplicates = 0;
  for (const player of players) {
    if (!player.dob) continue;
    const forms = [player.name, player.fullName, player.commonName, [player.firstName, player.secondName].filter(Boolean).join(' ')];
    const known = forms.filter(Boolean).map(form => wanted.get(fold(form))).find(Boolean);
    if (!known) continue;
    const stored = cmMonthDay(player.dob.dayOfYear, player.dob.leap);
    const [, month, day] = known.date.split('-').map(Number);
    if (Math.abs(dayIndex(stored.month, stored.day) - dayIndex(month, day)) > 1) continue;
    const prior = chosen.get(known.name);
    if (prior) duplicates++;
    if (!prior || preferred(player, prior.player) > 0) chosen.set(known.name, { player, known });
  }
  const samples = [...chosen.values()].map(({ player, known }) => ({
    name: known.name, cmId: player.id, stored: player.dob.year, shift: Number(known.date.slice(0, 4)) - player.dob.year,
  }));
  const tally = new Map();
  for (const sample of samples) tally.set(sample.shift, (tally.get(sample.shift) || 0) + 1);
  const [shift = null, agreeing = 0] = [...tally].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [];
  return { matches: samples.length, shift, agreeing, conclusive: agreeing >= 5 && agreeing * 5 >= samples.length * 4, duplicates, samples };
}

// ---- The data set ----

/** Version hash: the first 8 hex of the SHA-256 of the set's compact JSON without its version field. */
export function contentHash(doc) {
  const { version, ...rest } = doc;
  return sha256(JSON.stringify(rest)).slice(0, 8);
}

export const serializeFootballSet = doc => `${JSON.stringify(doc)}\n`;

/**
 * The folder with the bytes a known database's staff.dat carries past its last table cut off (`staffTrailing` in
 * its signature), so the strict reader reads it. Only a file with exactly the recorded size gets here (the signature
 * matched it), and its SHA-256, when checked, matched the recorded one, so exactly the recorded bytes go.
 */
function withoutTrailingBytes(files, trailing) {
  const key = Object.keys(files).find(name => name.toLowerCase() === 'staff.dat');
  return { ...files, [key]: files[key].subarray(0, files[key].length - trailing) };
}

/**
 * Build one data set from a Data folder `{ fileName: Uint8Array }`. Options: `databases` (default CM0102_RELEASES),
 * `nationMap` (default CM0102_NATIONS), `federations` (default FOOTBALL_FEDERATIONS), `identity` (the flags for an
 * unknown folder), `allowUnmapped`, `famous` (birthdays for the shift check), `verifyFiles` (false skips the
 * SHA-256 of a known database's club.dat and staff.dat, tens of MB), and for a season the game ships
 * (scripts/build-retro-seasons.mjs) `local: false`, `sourceExtra`, fields added to its source block (who
 * compiled it, when it was read), and `kind`, the set kind its manifest names, checked against the one its id makes.
 * `noNationAt` (`{ nationality, clubs, label, playsFor }`) makes the players of that stored nationality at those clubs (by
 * name) play for nation `playsFor` instead, or with none for no nation, though still for their clubs: a 1989/90 database
 * that files East Germans as 'Germany' names its East German clubs, whose Germans play for East Germany (278). `clubs: false` builds the nations alone (a season whose clubs are not its year's).
 * Clubs come from every European first division the database holds (LEAGUES); `topClubs` keeps only that many of the
 * strongest (a built-in season keeps TOP_CLUBS, src/data/scopes.js), and with none every one stays. A `field`
 * (scripts/lib/europe-field.mjs resultsField) keeps Europe's strongest by results instead, from those and every other
 * club of a European nation with a first division the game names (src/data/footballLeagues.js firstDivisionOf). Returns
 * `{ doc, text, audit, summary, warnings }`, with `everyPlayer` also `players`, every eligible player with his nation as
 * the game names it (`nationId`) and his caps for it (`caps`), for the EA seasons' nations the database names more of
 * (scripts/lib/football-fills.mjs); throws on an unknown layout, an unmapped nation (unless allowed) or an unnamed
 * database.
 */
export function buildFootballSet(files, {
  databases = CM0102_RELEASES, nationMap = CM0102_NATIONS, federations = FOOTBALL_FEDERATIONS, identity = {}, allowUnmapped = false,
  famous = FAMOUS_BIRTHDAYS, verifyFiles = true, local = true, sourceExtra = {}, kind, noNationAt = null, clubs: withClubs = true, topClubs = null,
  everyClub = false, everyPlayer = false, field = null,
} = {}) {
  const warnings = [];
  const warn = message => warnings.push(message);
  const signature = fileSignature(files);
  const database = resolveDatabase(signature, databases, identity);
  const setKind = CM_EDITION_ID.test(database.id) ? 'cm' : 'cm0102';
  if (kind !== undefined && kind !== setKind) throw new Error(`${database.id} makes a set of kind ${setKind}, not ${kind}`);
  if (database.ignored.length) warn(`${database.label} is a known database, so ${database.ignored.join(', ')} ${database.ignored.length > 1 ? 'are' : 'is'} ignored`);
  if (database.year < FIRST_YEAR) {
    throw new Error(`Season ${database.season} ends in ${database.year}: seasons ending before ${FIRST_YEAR} are refused, because `
      + 'src/data/footballFederations.js gives no federations before then (docs/design/football-years.md)');
  }
  const digests = {};
  if (database.match) {
    for (const key of ['club', 'staff']) {
      const expected = database.match[`${key}Sha256`];
      digests[key] = !expected ? 'not known' : !verifyFiles ? 'not checked'
        : sha256(fileNamed(files, `${key}.dat`)) === expected ? 'match' : 'mismatch';
      if (digests[key] === 'mismatch') warn(`${key}.dat has the size of ${database.label} but not its SHA-256: the folder may have been edited`);
    }
  }
  const trailing = database.match?.staffTrailing ?? 0;
  if (trailing) {
    if (digests.staff === 'mismatch') throw new Error(`staff.dat is not the ${database.label} file whose ${trailing} trailing bytes are known, so they are not cut`);
    files = withoutTrailingBytes(files, trailing);
    warn(`staff.dat: cut the ${trailing} bytes ${database.label} carries after its last table, as src/data/cm0102Releases.js records`);
  }

  const parsed = readCm0102(files);
  const oracle = estimateBirthShift(parsed.players, famous);
  const { dobShift } = database;
  const shiftSource = database.known ? 'the manifest' : '--dob-shift';
  if (oracle.conclusive && oracle.shift !== dobShift) {
    if (!database.known) {
      throw new Error(`--dob-shift=${dobShift} disagrees with known birthdays, which give ${signed(oracle.shift)} `
        + `(${oracle.agreeing} of ${oracle.matches} famous players): check the database's season and shift`);
    }
    warn(`BIRTH SHIFT MISMATCH: known birthdays give ${signed(oracle.shift)} (${oracle.agreeing} of ${oracle.matches} famous players), `
      + `but the manifest gives ${database.label} ${signed(dobShift)}; dates of birth use the manifest`);
  } else if (!oracle.conclusive) {
    warn(`Birth shift check inconclusive (${oracle.matches} famous players found, ${oracle.agreeing} agreeing); using ${signed(dobShift)} from ${shiftSource}`);
  }

  const dayResolve = dayNationResolver(nationResolver(nationMap), federations, database.year);
  // A nation of the map's earlier years (East Germany) after its last year has no team: its land is another's then.
  const resolve = name => {
    const id = dayResolve(name);
    return HISTORIC_NATIONS.includes(id) && database.year > HISTORIC_THROUGH[id] ? NO_TEAM : id;
  };
  const nationRows = parsed.nations.map(n => {
    const id = resolve(n.name);
    return { name: n.name, id: id === NO_TEAM ? null : id, key: id && id !== NO_TEAM ? id : `cm:${fold(n.name)}`, noTeam: id === NO_TEAM, unmapped: id == null };
  });
  const clubByRow = new Map(parsed.clubs.map(c => [c.row, c]));
  // The clubs whose players of `noNationAt.nationality` play for no nation, each name one live club of that nation.
  let noNationClubs = null;
  if (noNationAt) {
    noNationClubs = new Set();
    for (const name of noNationAt.clubs) {
      const rows = parsed.clubs.filter(club => club.name === name && club.nation != null && parsed.nations[club.nation].name === noNationAt.nationality);
      if (rows.length !== 1) throw new Error(`noNationAt names ${name}, which is ${rows.length ? 'more than one club' : 'no club'} of ${noNationAt.nationality} in this database`);
      noNationClubs.add(rows[0].row);
    }
    if (!nationRows.some(row => row.name === noNationAt.nationality)) throw new Error(`noNationAt names ${noNationAt.nationality}, which is no nationality of this database`);
  }
  // A database of another edition's data in the CM 01/02 format (SI's CM3, ported) names that edition.
  const edition = database.edition ?? 'CM 01/02';
  const source = {
    provider: database.provider, edition, version: database.label, snapshotDate: database.snapshotDate ?? database.released,
    url: database.url, rawScale: CM_SCALE, conversion: CM_CONVERSION, dobShift, ...sourceExtra,
  };

  // Eligible players: a CA on the 1-200 scale, natural positions, a nation that is mapped or deliberately teamless, and
  // MIN_PLAYING_AGE by the season's start (a player born after `youngest` is younger).
  const dropped = { nameless: 0, noAbility: 0, noPositions: 0, noNationality: 0, unmapped: 0, duplicates: 0, tooYoung: 0 };
  const youngest = `${database.year - 1 - MIN_PLAYING_AGE}-07-01`;
  const unmapped = {}, noTeam = {};
  const kept = new Map();
  for (const [row, player] of parsed.players.entries()) {
    if (!player.name) { dropped.nameless++; continue; }
    if (!Number.isInteger(player.ca) || player.ca < 1 || player.ca > CM_SCALE) { dropped.noAbility++; continue; }
    const keys = cmNaturalPositions(player.ratings);
    if (!keys.length) { dropped.noPositions++; continue; }
    if (player.nation == null) { dropped.noNationality++; continue; }
    const nation = nationRows[player.nation];
    if (nation.unmapped) { dropped.unmapped++; unmapped[nation.name] = (unmapped[nation.name] || 0) + 1; continue; }
    const dateOfBirth = decodeCmDate(player.dob, dobShift) || '';
    if (dateOfBirth > youngest) { dropped.tooYoung++; continue; }
    const stateless = !!noNationClubs && nation.name === noNationAt.nationality && noNationClubs.has(player.club);
    const candidate = { player, keys, nation, dateOfBirth, stateless };
    // The same person can be stored twice, with or without diacritics, or once at a club and once unattached. Without
    // a date of birth two namesakes cannot be told from one person, so both stay.
    const key = dateOfBirth ? `${fold(player.fullName || player.name)}|${dateOfBirth}|${nation.key}` : `row:${row}`;
    const prior = kept.get(key);
    if (prior) dropped.duplicates++;
    if (!prior || preferred(player, prior.player) > 0) kept.set(key, candidate);
  }
  const unmappedNames = Object.keys(unmapped).sort(byText);
  if (unmappedNames.length && !allowUnmapped) {
    throw new Error(`CM nations with no game nation, and not listed as having no team: ${unmappedNames.map(name => `${name} (${unmapped[name]} players)`).join(', ')}. `
      + 'Add them to src/data/cm0102Nations.js (aliases or noTeam), or pass --allow-unmapped to leave their players out');
  }
  if (unmappedNames.length) warn(`Left out the players of unmapped nations: ${unmappedNames.map(name => `${name} (${unmapped[name]})`).join(', ')}`);

  const seen = new Set();
  const players = [...kept.values()].sort((a, b) => a.player.id - b.player.id).map(({ player, keys, nation, dateOfBirth, stateless }) => {
    if (seen.has(player.id)) throw new Error(`Two eligible players share CM staff id ${player.id}`);
    seen.add(player.id);
    // Players of nations without a team still play for their clubs.
    if (nation.noTeam) noTeam[nation.name] = (noTeam[nation.name] || 0) + 1;
    else if (stateless && !noNationAt.playsFor) noTeam[`${nation.name} at ${noNationAt.label}`] = (noTeam[`${nation.name} at ${noNationAt.label}`] || 0) + 1;
    const tuple = [player.id, player.name, player.fullName && player.fullName !== player.name ? player.fullName : 0, player.ca,
      keys.join(','), nation.name, player.club == null ? '' : clubByRow.get(player.club).name, dateOfBirth];
    const [name, pos, rating, sourceInfo] = expandCmTuple(tuple, source);
    if (JSON.stringify(cmTupleOf(name, sourceInfo)) !== JSON.stringify(tuple)) throw new Error(`CM player ${player.id} (${player.name}) does not rebuild from its tuple`);
    return { name, pos, positions: sourceInfo.positions, rating, sourceInfo, tuple, club: player.club,
      nationId: stateless ? noNationAt.playsFor ?? null : nation.id, caps: player.caps };
  });

  // A federation of the day fields its members' players: a Ukrainian of a 1989/90 database plays for the Soviet Union.
  const territory = territoryFor(federations, database.year);
  const teamOf = federationTeamOf(identitiesFor(federations, database.year), territory);
  const pools = new Map(), pooled = {};
  for (const player of players) {
    if (!player.nationId) continue;
    const team = teamOf(player.nationId);
    if (team !== player.nationId) pooled[team] = { ...pooled[team], [player.nationId]: (pooled[team]?.[player.nationId] || 0) + 1 };
    (pools.get(team) || pools.set(team, []).get(team)).push(player);
  }
  const nations = {}, nationAudit = [];
  // Tonga, Samoa and the Cook Islands are listed only when the database rates a player of theirs; without them they
  // field no team (src/engine/footballSets.js), as in an EA season.
  const islands = PACIFIC_ISLANDS.some(id => pools.get(id)?.length);
  for (const [id, rec] of Object.entries(NATIONS)) {
    if (!islands && PACIFIC_ISLANDS.includes(id)) continue;
    // A nation of the map's earlier years (East Germany) is listed only with players of its own.
    if (HISTORIC_NATIONS.includes(id) && !pools.get(id)?.length) continue;
    const pool = pools.get(id) || [];
    const squad = pickFootballSquad(pool);
    const lineup = selectLineup({ sport: 'football', squad });
    nations[id] = [Math.round(lineup.rating), pool.length, squad.map(p => p.tuple)];
    nationAudit.push({ id, name: rec[0], pool: pool.length, players: squad.length, strength: nations[id][0],
      goalkeeper: squad.some(p => p.positions.includes('GK')),
      naturalLineup: squad.length === CLUB_SIZE && lineup.slots.every(slot => slot.player && !slot.outOfPosition) });
  }

  const clubPools = new Map();
  for (const player of players) if (player.club != null) (clubPools.get(player.club) || clubPools.set(player.club, []).get(player.club)).push(player);
  const built = [], leagueAudit = [];
  for (const [league, { country, names }] of Object.entries(LEAGUES)) {
    const wanted = new Set(names.map(fold));
    // Members by division, never by club nation (cross-border clubs exist); an extinct club has no players.
    const membersOf = comp => parsed.clubs.filter(club => club.division === comp.row && club.nation != null);
    const comps = parsed.competitions.filter(c => wanted.has(fold(c.name)) && c.nation != null && nationRows[c.nation].id === country)
      .map(comp => ({ comp, members: membersOf(comp) }));
    // Every database has the seven big leagues; most have only some of the others.
    if (!comps.length) {
      if (!BIG_LEAGUES.includes(league)) continue;
      warn(`No ${league} in this database: no ${names.join(' or ')} of ${NATIONS[country][0]}`);
      leagueAudit.push({ league, country, competition: null, members: 0, clubs: 0, kept: 0, short: [] });
      continue;
    }
    const { comp, members } = comps.reduce((best, c) => (c.members.length > best.members.length ? c : best));
    if (comps.length > 1) warn(`${comps.length} competitions could be ${league}; using ${comp.name} (${members.length} clubs)`);
    const short = [];
    for (const club of members) {
      const squad = pickFootballSquad(clubPools.get(club.row) || []);
      if (squad.length < CLUB_SIZE) { short.push({ name: club.name, players: squad.length }); continue; }
      built.push({ name: club.name, league, country, str: Math.round(mean(squad.map(p => p.rating))), squad, row: club.row });
    }
    leagueAudit.push({ league, country, competition: comp.name, members: members.length, clubs: members.length - short.length, kept: 0, short });
  }
  // A season keeps Europe's strongest clubs: by results where a `field` is given (scripts/lib/europe-field.mjs), from
  // those first divisions and every other club of a European country with a first division the game names, as its
  // nation's; else the `topClubs` strongest XIs. One with nations only keeps its leagues in the audit, as the reason it
  // has no clubs.
  let picked = null;
  if (withClubs && field) {
    // A country whose first division LEAGUES reads keeps it as the database stores it (Sawczuk's 2003/04 La Liga, with
    // Real Oviedo for Málaga); every other country's clubs come by their nation.
    const inLeagues = new Set(built.map(entry => entry.row)), read = new Set(built.map(entry => entry.country));
    const others = [];
    for (const club of parsed.clubs) {
      if (club.nation == null || !clubPools.has(club.row) || inLeagues.has(club.row)) continue;
      const country = nationRows[club.nation].id, league = firstDivisionOf(country, database.year);
      if (!league || read.has(country)) continue;
      const squad = pickFootballSquad(clubPools.get(club.row));
      if (squad.length < CLUB_SIZE) continue;
      others.push({ name: club.name, league, country, str: Math.round(mean(squad.map(p => p.rating))), squad, division: club.division ?? null });
    }
    // Only a country's top division: the one most of its eight strongest XIs play in (the strongest's, if two tie), so a
    // namesake lower down is never taken for a club the database lacks. A nation whose league the database does not play
    // files its clubs in no division (null), and where its strongest are so filed, those are its top division.
    const top = new Map();
    for (const country of new Set(others.map(club => club.country))) {
      const strongest = others.filter(club => club.country === country).sort((a, b) => b.str - a.str).slice(0, 8);
      const counts = new Map();
      for (const club of strongest) counts.set(club.division, (counts.get(club.division) || 0) + 1);
      const most = Math.max(...counts.values());
      top.set(country, strongest.find(club => counts.get(club.division) === most).division);
    }
    picked = field([...built, ...others.filter(club => top.get(club.country) === club.division)]);
  }
  const clubs = !withClubs ? [] : picked ? presentClubs(picked.clubs, warn, { ranked: true, idOf: picked.idOf, reserved: picked.reserved }) : presentClubs(strongestBuilt(built, topClubs), warn);
  // Every live club of every nation, for the season's own country maps (scripts/build-season-countries.mjs, `everyClub`):
  // its division, its nation as the game names it, and its squad as a season file picks one (a club with no player
  // has none).
  const allClubs = everyClub ? parsed.clubs.filter(club => club.nation != null && clubPools.has(club.row)).map(club => ({
    key: `cm:${club.row}`, name: club.name, short: club.shortName || null, nation: parsed.nations[club.nation].name,
    country: nationRows[club.nation].id, league: club.division == null ? null : parsed.competitions[club.division]?.name || null,
    squad: pickFootballSquad(clubPools.get(club.row)),
  })) : null;
  for (const club of clubs) {
    let entry = leagueAudit.find(row => row.league === club.league);
    // A league the database holds under no name LEAGUES knows: its clubs reached by their nation.
    if (!entry) leagueAudit.push(entry = { league: club.league, country: club.country, competition: null, byNation: true, members: 0, clubs: 0, kept: 0, short: [] });
    entry.kept++;
  }

  // The names, codes and flags of the federations of the day that field players (none from 1996/97 on).
  const identities = identitiesFor(federations, database.year, { fields: id => nations[id]?.[2].length > 0 });
  const written = new Set([...Object.values(nations).flatMap(([, , squad]) => squad), ...clubs.flatMap(club => club.squad)].map(tuple => tuple[0]));
  const coverage = {
    players: written.size, nations: nationAudit.filter(n => n.players).length,
    completeXIs: nationAudit.filter(n => n.naturalLineup).length, clubs: clubs.length, leagues: new Set(clubs.map(c => c.league)).size,
  };
  // A CM 01/02 set names no kind, as every set did before the EA seasons.
  const doc = {
    format: FOOTBALL_SET_FORMAT, ...(setKind === 'cm' ? { kind: setKind } : {}), id: database.id, version: '', year: database.year,
    season: database.season, label: `${edition} · ${database.label}`, local, source, nations, clubs, territory,
    ...(Object.keys(identities).length ? { identities } : {}), coverage,
  };
  doc.version = `${doc.id}-${contentHash(doc)}`;

  const audit = {
    generatedBy: 'scripts/build-football-set.mjs',
    id: doc.id, version: doc.version,
    database: {
      known: database.known, label: database.label, provider: database.provider, season: database.season, released: database.released,
      url: database.url, signature, digests, defaulted: database.defaulted,
    },
    parser: { format: parsed.format, counts: parsed.counts, index: parsed.index, warnings: parsed.warnings },
    birthShift: { used: dobShift, from: shiftSource, oracle },
    players: { read: parsed.players.length, eligible: players.length, written: coverage.players, dropped },
    unmapped, noTeam, ...(noNationAt ? { noNationAt: { nationality: noNationAt.nationality, label: noNationAt.label, clubs: noNationClubs.size,
      ...(noNationAt.playsFor ? { playsFor: noNationAt.playsFor } : {}) } } : {}),
    ...(withClubs ? {} : { nationsOnly: true }), leagues: leagueAudit, ...(picked ? { field: picked.audit } : {}), territory,
    // A season of federations of the day records them and whose players they field (by shape, how many).
    ...(Object.keys(identities).length || Object.keys(pooled).length ? { federations: { identities, pooled } } : {}),
    nations: nationAudit, warnings,
  };
  const summary = [
    `${doc.id}: ${database.label}, season ${database.season} (${database.known ? 'known database' : `named by flags${database.defaulted.length ? `; defaulted ${database.defaulted.join(', ')}` : ''}`})`,
    `National squads: ${coverage.completeXIs}/${Object.keys(nations).length} complete natural XIs, ${coverage.nations} nations with players, ${coverage.players} players written`,
    `Clubs: ${clubs.length} (${leagueAudit.map(l => `${l.league} ${l.clubs}`).join(', ')})`,
    `Birth shift ${signed(dobShift)} from ${shiftSource}; famous players: ${oracle.matches} found, ${oracle.agreeing} agree${oracle.shift == null ? '' : ` on ${signed(oracle.shift)}`}`
      + `${oracle.duplicates ? ` (${oracle.duplicates} more stored ${oracle.duplicates > 1 ? 'copies' : 'copy'} not counted)` : ''}`,
    `Unmapped nations: ${unmappedNames.length ? unmappedNames.map(name => `${name} (${unmapped[name]})`).join(', ') : 'none'}`,
    `Dropped: ${Object.entries(dropped).map(([why, n]) => `${n} ${why}`).join(', ')}`,
  ];
  return { doc, text: serializeFootballSet(doc), audit, summary, warnings: [...parsed.warnings.map(w => `cm0102: ${w}`), ...warnings],
    ...(allClubs ? { allClubs } : {}), ...(everyPlayer ? { players } : {}) };
}

/** index.json for the sets present, newest season first, checking each set's format, id and version. */
export function buildFootballIndex(docs) {
  for (const doc of docs) {
    if (doc?.format !== FOOTBALL_SET_FORMAT || !SET_ID.test(doc.id) || doc.version !== `${doc.id}-${contentHash(doc)}`) {
      throw new Error(`${doc?.id ?? 'A data set'} is not a format-${FOOTBALL_SET_FORMAT} football data set with a matching version`);
    }
  }
  const sets = docs.map(doc => ({ id: doc.id, version: doc.version, year: doc.year, season: doc.season, label: doc.label,
    provider: doc.source.provider, local: doc.local, coverage: doc.coverage }));
  return { format: FOOTBALL_SET_FORMAT, sets: sets.sort((a, b) => b.year - a.year || byText(b.id, a.id)) };
}

// Every club the game can show wears a crest, in every sport, season and map (docs/design/period-marks.md, "No club
// without a crest"): today's country maps, each earlier season's country maps, the Europe maps, the sports' own maps and
// the seasons that play on them, each club-season by its country and id (the crest census, scripts/lib/crest-census.mjs).
// A club shows its monogram chip only where its crest is a retired caricature of Native Americans (the user's "Keep
// monograms", 15 November 2026) or where no allowed source pictures any crest it wore: NO_PICTURE outside football; in
// football, mostly lower-division clubs of the country maps, whose number may only fall (FOOTBALL_WITHOUT_CREST); and the
// esports' clubs, their organisations, whose logos the game does not ship yet (isEsports). No club
// wears another's crest because the seasons give their ids the same name: a club is its country and its id.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CREST_ERAS } from '../src/data/clubCrestEras.js';
import { crestFile, rememberTwins, twinOf as rememberedTwin } from '../src/data/crests.js';
import { crestCensus, crestCountry, oneClub, sameClubs } from './lib/crest-census.mjs';

const root = new URL('../', import.meta.url);
const files = new Set(readdirSync(new URL('public/club-logos/', root)).filter(name => name.endsWith('.webp')).map(name => name.slice(0, -5)));

// The retired caricatures of Native Americans keep their monogram (the user's choice, 15 November 2026): Washington's
// logo to 2019, Cleveland's warbonnet patch of 1928-1938 and Chief Wahoo of 1947-2018 (with the years of event patches
// only between them), the Philadelphia Warriors', the Boston Braves' Native American heads of 1912-1952 (Tamanend, the
// shouting head of 1929-1935, the warrior of 1945-1952, and the years between, which nothing pictures), the Milwaukee
// Braves' warrior and laughing brave and the Atlanta Braves' of 1966 (with the unidentified logo of 1967-1986 that
// followed it), the Anderson Packers' chief in a war bonnet of 1949/50, the one picture of theirs (Commons, from their
// 1947-48 media guide), and the Tri-Cities Blackhawks' head in a feathered headdress of 1949-51 (he.wikipedia's Atlanta
// Hawks gallery). No Wikipedia, Commons or it.wiki page pictures the Philadelphia Warriors' logo of 1946-62; theirs is
// kept to the monogram all the same (the logo of the 1950s usually reproduced is a Native American caricature).
const CARICATURES = {
  'nfl-washington': [1960, 2019], 'mlb-cleveland-indians': [1928, 2018], 'b-philadelphia-warriors': [1947, 1962],
  'mlb-boston-braves': [1912, 1952], 'mlb-milwaukee-braves': [1953, 1965], 'mlb-atlanta-braves': [1966, 1986],
  'b-anderson-packers': [1950, 1950], 'b-tri-cities-blackhawks': [1950, 1951],
};
// Clubs no Wikipedia, Commons file or archived page pictures any crest of (club id → why), outside football.
const NO_PICTURE = {
  'el-st-petersburg-lions': 'a one-season club of 2000/01: no article, file or archived page in any language shows a logo',
  // Not yet reached rather than not found: web.archive.org refused every request on 11 and 12 December 2026 (HTTP 429).
  // Give it its archived crest (kind 'wayback' in scripts/data/crest-eras.json) and drop this line once it answers.
  'w-1-ffc-frankfurt': 'its seasons 2010/11 to 2013/14 (merged into Eintracht Frankfurt in 2020): no article, file or Wikidata item in any language shows its logo today, and its archived English articles of 2011 to 2015 are still to be read',
  'nrl-sydney-university': 'the NSWRFL club of 1920-1937: its article shows only the university\'s sport wordmark of today, no club crest',
  // FIBA's European League of 1991/92 to 1999/2000 (docs/design/euroleague.md): clubs whose articles picture only a
  // later club's crest, 11 December 2026.
  'el-caserta': 'Juvecaserta of 1991/92, bankrupt in 1998: en.wiki and it.wiki picture only the crest of the club founded in 2004',
  'el-den-helder': 'Den Helder of 1991/92, which left in 2005: en.wiki pictures only the Seals\' (2007-09) and the Kings\' (from 2012), nl.wiki none',
  'el-kalev': 'Kalev of 1991/92, merged away in 2005: en.wiki and et.wiki picture no logo of it, only BC Kalev\'s (founded 1998)',
  'el-samara': 'Samara of 1998/99, bankrupt in 2009: en.wiki pictures only the crest of 2022 of the club revived in 2011-12',
  'el-sevilla': 'Caja San Fernando Sevilla of 1996/97 and 1999/2000: en.wiki pictures only the Real Betis logo of 2016-19, es.wiki none',
  // The BAA's and the NBA's of 1946/47 to 1959/60 and the ABA's of 1967/68 to 1975/76 (docs/design/period-marks.md),
  // 11 December 2026: the franchises that folded whose articles (en and es) and Commons categories show no logo.
  'b-cleveland-rebels': 'the BAA\'s of 1946/47: Commons holds only a fan\'s drawing of 2021 that "may be" the lettering of their warm-up tops',
  'b-detroit-falcons': 'the BAA\'s of 1946/47: en.wiki shows only kit drawings, es.wiki an arena photograph',
  'b-pittsburgh-ironmen': 'the BAA\'s of 1946/47: en.wiki shows only kit drawings, es.wiki no logo',
  'b-indianapolis-jets': 'the BAA\'s of 1948/49: en.wiki shows only kit drawings, es.wiki no logo',
  'b-sheboygan-red-skins': 'the NBA\'s of 1949/50: no infobox picture in en.wiki or es.wiki, and their Commons category holds only players',
  'b-pittsburgh-pipers': 'the ABA\'s of 1967/68 and 1969/70: en.wiki (Pittsburgh Condors) pictures only the Condors\' logo, es.wiki none',
  'b-minnesota-pipers': 'the ABA\'s of 1968/69: en.wiki (Pittsburgh Condors) pictures only the Condors\' logo',
  'b-floridians': 'The Floridians of 1970-72: en.wiki (Miami Floridians) pictures only the logo lettered MIAMI FLORIDIANS, of 1968-70',
  'b-memphis-pros': 'the ABA\'s of 1970-72: en.wiki (Memphis Sounds) pictures only the Sounds\' logo of 1974/75',
  'b-memphis-tams': 'the ABA\'s of 1972-74: en.wiki (Memphis Sounds) describes the tam o\'shanter logo in words only, and pictures the Sounds\'',
  // The Braves' franchise before its Native American heads: no source pictures an emblem of these names, and the
  // franchise's nearest pictures are the heads, which keep the monogram, or Atlanta's of 1987.
  'mlb-boston-beaneaters': 'the National League club of 1901-1906: no source pictures an emblem',
  'mlb-boston-doves': 'the club of 1907-1910: no source pictures an emblem',
  'mlb-boston-rustlers': 'the club of 1911: no source pictures an emblem',
  'mlb-boston-bees': 'the club of 1936-1940: no source pictures an emblem',
};
// Football's club appearances (a club on a map in a season) with no crest, 23 November 2026 after the fifth pass: 1,378
// of about 60,400, 710 clubs by country and id (269 of today's country maps, 441 of the earlier seasons'), whose articles
// show no crest, show another club's, or do not exist (1,412 after the fourth pass, 1,501 after the third, the USA's San
// Francisco of 1996/97 included since the namesakes' fix). The same day five Mexican clubs of 2002/03 to 2003/04 and
// 2022/23 lost the twin a place in their names had given them (another club's crest: Promotora Deportiva Tijuana, CF
// Oaxaca, CF México, Atlético Chiapas, Pumas Tabasco; +9) and SWOS's "UN Leon" took Tigres' (-2). On 24 November 2026
// 242 season names spelt otherwise than their club's other seasons took that spelling's home, and with it two clubs
// their twin's crest (KS Erzeni Shijak Tiranë, Veria NPS: -11), 1,367; clubs twinned to another club through a word of
// their name lost its crest, all for their own but Železničar Belgrade of 2001/02, which had worn Železničar Pančevo's
// (+1), and Latvia's FK Daugava Riga, JFK Olimps and Dinamo Riga of 2011/12 to 2020/21, which had worn Riga FC's (+6),
// 1,374 (1,373 counted). On 5 December 2026 (round 5, period-marks.md) 238 season clubs were cut from a twin that was
// another club, and Deportiva Venados lost Venados FC's file. Those with no picture of their own now show their monogram:
// Jakarta FC (Persijatim), Mladost Univerzal Lux, Dublin City University, Profesor Miyazaki, Anyang LG Cheetahs, Selena
// Bacău and others, +55. Xiamen Hongshi took the Blue Lions crest by the nearest-picture rule (-8), 1,420. On 11 December
// 2026 (round 6) 24 more were cut from a twin that was another club: 13 clubs (16 ids) with no picture of their own now
// show their monogram (A.D. Ceuta, CD Badajoz, Talavera CF, NTT Kumamoto, Atlético Celaya, Union Luxembourg and others,
// +49), and SV Wüstenrot Salzburg's 2001/02-2003/04, which no source pictures, no longer wear Red Bull Salzburg's crest
// of today (+3), 1,472 (751 clubs). A crest found for one lowers it.
const FOOTBALL_WITHOUT_CREST = 1472;
const isFootball = id => /^(f-|d[0-9A-Z]+-)/.test(id);
// The esports' clubs (docs/design/esports-clubs.md, December 2026) are their organisations (cs-vitality, rl-vitality …):
// an org's logo is the org's, not one game's, so it is to be fetched once and worn by its club in every esport. Until
// then every esports club shows its monogram chip, as any club without a crest does, and is counted apart here.
const isEsports = id => /^(cs|rl|val|lol)-/.test(id);

const excused = (id, year) => (CARICATURES[id] && year != null && CARICATURES[id][0] <= year && year <= CARICATURES[id][1]) || id in NO_PICTURE;
const census = crestCensus();
const season = year => year ?? 'today';

test('every club of every map, season and sport shows a crest the game ships', () => {
  const missing = [];
  for (const { where, id, year, file } of census) {
    if (file) assert.ok(files.has(file), `${where} ${id} ${season(year)}: ${file}.webp ships`);
    else if (!excused(id, year)) missing.push(`${where} ${id} ${season(year)}`);
  }
  assert.ok(census.length > 70000, `${census.length} club appearances checked`);
  const football = missing.filter(row => isFootball(row.split(' ')[1]));
  const others = missing.filter(row => !isFootball(row.split(' ')[1]) && !isEsports(row.split(' ')[1]));
  assert.deepEqual(others, [], 'every other sport\'s clubs show a crest in every season, the esports\' aside');
  assert.ok(football.length <= FOOTBALL_WITHOUT_CREST, `${football.length} football club appearances without a crest (at most ${FOOTBALL_WITHOUT_CREST})`);
});

test('the retired caricatures keep their monogram, and every other club-season with eras a picture', () => {
  for (const [id, [from, through]] of Object.entries(CARICATURES)) {
    assert.equal(crestFile(id, from), null, `${id} ${from}`);
    assert.equal(crestFile(id, through), null, `${id} ${through}`);
  }
  for (const [id, eras] of Object.entries(CREST_ERAS)) {
    for (const [from, through, file] of eras) {
      if (file === null) assert.ok(CARICATURES[id] && CARICATURES[id][0] <= from && through <= CARICATURES[id][1] || id in NO_PICTURE,
        `${id} ${from}-${through}: a monogram era outside the caricatures`);
    }
  }
});

test('no club wears a namesake\'s crest: none of another country\'s club, none worn in two countries', () => {
  // A crest of today's country maps (d<country>-…) is that country's club's; a period crest, the club's it was drawn for.
  // The census of 21 November 2026 grouped club-seasons by id across countries, and five clubs wore a namesake's crest
  // in every mode: Peru's León of 1994/95-1996/97 Club León's (Mexico), New Zealand's Rangers of 1994/95 and 1996/97
  // Rangers de Talca's (Chile), the USA's San Francisco of 1996/97 Atlético San Francisco's (Mexico), Venezuela's
  // Valencia FC of 1995/96-1996/97 Valencia CF's (Spain) and South Africa's Vasco da Gama of 2010/11-2014/15 Brazil's.
  // Serbia's maps hold Montenegro's clubs, the same clubs as Montenegro's of today (sameClubs).
  const foreign = [];
  const countries = new Map(); // crest file → the countries whose club-seasons wear it
  for (const { where, country, id, year, file } of census) {
    if (!file) continue;
    const owner = crestCountry(file);
    if (owner && !(country && sameClubs(country, owner))) foreign.push(`${where} ${id} ${season(year)} (${country ?? 'no country'}): ${file}`);
    if (!country) continue;
    if (!countries.has(file)) countries.set(file, new Set());
    countries.get(file).add(country);
  }
  assert.deepEqual(foreign, [], 'no club-season wears the crest of another country\'s club of today');
  const shared = [...countries].filter(([, worn]) => !oneClub(worn)).map(([file, worn]) => `${file}: ${[...worn].sort().join(', ')}`);
  assert.deepEqual(shared, [], 'no crest is worn by clubs of two countries');
  // The five by name: their own crest, or their monogram where no allowed source pictures one.
  const wears = (where, id) => census.find(row => row.where === where && row.id === id)?.file;
  assert.equal(wears('604y1996', 'f-leon'), 'd604-5290586', 'León de Huánuco, its twin of today');
  assert.equal(wears('554y1995', 'f-rangers-2'), 'f-rangers-3.1996', 'Christchurch\'s Rangers A.F.C., whose 1995/96 id is f-rangers-3');
  assert.equal(wears('840y1997', 'f-san-francisco'), null, 'the San Francisco Bay Blackhawks, whom no source pictures');
  assert.equal(wears('484y1996', 'f-san-francisco'), 'f-san-francisco.1995', 'Mexico\'s Atlético San Francisco keeps its own');
  assert.equal(wears('862y1997', 'f-valencia'), 'd862-5300226', 'Valencia FC, Carabobo FC since February 1997');
  assert.equal(wears('710y2013', 'f-vasco-da-gama'), 'f-vasco-da-gama.2011', 'Cape Town\'s Vasco da Gama, its own logo');
  assert.equal(wears('076y2016', 'f-vasco-da-gama'), 'd076-339', 'Brazil\'s keeps its own');
});

test('no two clubs of a country\'s map of today wear one crest', () => {
  // Each crest of today is its own club's (public/club-logos/SOURCES.tsv). On 5 December 2026 four clubs of today's maps
  // wore another club's file, which their Wikidata match had given them: CSA Steaua FCSB's logo, FCV Farul Viitorul's
  // 2017 badge, Kedah's state side (Kedah FA) Kedah Darul Aman FC's crest and Deportiva Venados Venados FC's (it has none
  // of its own). FM 26 lists Delhi FC twice, its I-League side and a lower-division one that may be its own second side.
  const allowed = new Set(['356|Delhi FC logo.png']);
  const rows = readFileSync(new URL('public/club-logos/SOURCES.tsv', root), 'utf8').split(/\r?\n/).filter(line => line && !line.startsWith('#')).slice(1).map(line => line.split('\t'));
  const byFile = new Map();
  for (const [club, , image, file] of rows) {
    const country = /^d([0-9A-Z]+)-\d+$/.exec(club)?.[1];
    if (!country || image !== `${club}.webp`) continue;
    const key = `${country}|${file}`;
    if (!byFile.has(key)) byFile.set(key, []);
    byFile.get(key).push(club);
  }
  const shared = [...byFile].filter(([key, clubs]) => clubs.length > 1 && !allowed.has(key)).map(([key, clubs]) => `${key}: ${clubs.join(', ')}`);
  assert.deepEqual(shared, [], 'every club of today wears a file of its own');
  assert.ok(byFile.size > 3500, `${byFile.size} crests of today checked`);
});

test('a namesake\'s crest eras each name a country, and cover none of another country\'s seasons', () => {
  // A season year gives an id to one country's club only, so the id alone finds a club's eras and twin there
  // (src/data/crests.js). An id the seasons give to clubs of two countries keys every era by country in
  // scripts/data/crest-eras.json ('<id>@<country>'; CREST_ERAS carries it fourth), and each era covers only that
  // country's club-seasons.
  const seasons = new Map(); // id → year → the countries whose club-seasons it names that year
  for (const { country, id, year } of census) {
    if (year == null || !country) continue;
    if (!seasons.has(id)) seasons.set(id, new Map());
    const years = seasons.get(id);
    if (!years.has(year)) years.set(year, new Set());
    years.get(year).add(country);
  }
  const twice = [], untagged = [], strays = [];
  for (const [id, years] of seasons) {
    for (const [year, countries] of years) if (countries.size > 1) twice.push(`${id} ${year}: ${[...countries].sort().join(', ')}`);
  }
  for (const [id, eras] of Object.entries(CREST_ERAS)) {
    const years = seasons.get(id);
    if (!years) continue;
    const countries = new Set([...years.values()].flatMap(set => [...set]));
    for (const [from, through, , country] of eras) {
      if (!country) {
        if (countries.size > 1) untagged.push(`${id} ${from}-${through} (${[...countries].sort().join(', ')})`);
        continue;
      }
      for (const [year, here] of years) {
        if (from <= year && year <= through) for (const other of here) if (other !== country) strays.push(`${id}@${country} ${from}-${through}: ${other}'s ${year}`);
      }
    }
  }
  assert.deepEqual(twice, [], 'an id names one country\'s club in a season year');
  assert.deepEqual(untagged, [], 'an id of two countries\' clubs keys every era by country');
  assert.deepEqual(strays, [], 'a country\'s era covers no other country\'s club-season');
  assert.deepEqual(CREST_ERAS['f-valencia'], [[1996, 1997, 'd862-5300226', '862'], [2015, 2024, 'd724-1775', '724']]);
});

test('a namesake club of another country and season never lends its crest: twins are remembered by season', () => {
  // Uruguay's Nacional (1994/95) and Portugal's CD Nacional (2015/16) share the season id f-nacional. Kept by id alone,
  // the twin was whichever map decoded last, and a map the loader serves again from its cache is not decoded again.
  // Since round 6 (11 December 2026) Uruguay's 1994/95-1996/97 wear the club's shield of 1994-2003, an era of their own,
  // so the twins remembered by season are checked as such.
  const map = name => JSON.parse(readFileSync(new URL(`../public/domestic/${name}.json`, import.meta.url), 'utf8'));
  const uruguay = map('858y1995'), portugal = map('620y2016');
  const twinOf = data => data.clubs.find(club => club.id === 'f-nacional')?.twin;
  assert.deepEqual([twinOf(uruguay), twinOf(portugal)], ['d858-1921', 'd620-2433']);
  rememberTwins(uruguay.clubs, uruguay.year);
  rememberTwins(portugal.clubs, portugal.year);
  assert.deepEqual([rememberedTwin('f-nacional', 1995), rememberedTwin('f-nacional', 2016)], ['d858-1921', 'd620-2433'],
    'each season remembers its own map\'s twin');
  assert.equal(crestFile('f-nacional', 1995), 'f-club-nacional-de-futbol.2002', 'Uruguay 1994/95 wears its own Nacional\'s crest of the day');
  assert.equal(crestFile('f-nacional', 2016), crestFile('d620-2433', 2016), 'Portugal 2015/16 its own');
  assert.notEqual(crestFile('f-nacional', 1995), crestFile('f-nacional', 2016));
});

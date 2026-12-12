// Senior men's international ice hockey, 1947–2026, read from saved Wikipedia article pages and hockeyarchives.info
// match sheets (scripts/sync-hockey-internationals.mjs downloads, caches and writes; this file only parses and
// assembles). No I/O here: a page reader `page(ref)` ('en:Title', 'cs:Title', 'ha:<path>' → its HTML) is passed in.
//
// - Games: English Wikipedia's game boxes (Template:IceHockeybox, a `table.vevent` per game: `boxesOf`), or older
//   pages' games written as lines of text (`lineGamesOf`), in the sections a tournament's config names; `scoreOf` and
//   `gameDate` read them. Each page's standings tables (`standingsOf`) are set against its games (`standingsCheck`).
// - Rosters: Czech Wikipedia's per-team 'Soupiska' lists ('Brankáři: …, Obránci: …, Útočníci: …': `labelledRostersOf`
//   under `sectionRostersOf`), English Wikipedia's roster tables (`tableRostersOf`, with statistics where given),
//   Rendez-vous '87's line-up table (`lineupRostersOf`) and hockeyarchives.info's match sheets (`matchSheetOf`,
//   `sheetRostersOf`), a team's longest list kept (`rostersOfTournament`).
// - Honours: the IIHF directorate's best goaltender, defenceman and forward, the all-star team and the MVP, from Czech
//   ('Nejlepší hráči podle direktoriátu IIHF', 'All Stars') or English ('Awards', 'All-Star team') sections
//   (`honoursOf`).
// - `tournamentOf` assembles one tournament; `factsOf` keys its people (a linked article's Wikidata item, else
//   '<lang>:<article>', else 'name:<nation>:<name as written>', red links as unlinked names) and lists the players;
//   `factsText` writes the facts one team, game, roster entry or player a line.

// ---------- HTML ----------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', minus: '−', thinsp: ' ', ensp: ' ', emsp: ' ',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', hellip: '…', deg: '°', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ' };
// Latin-1's letters by name (hockeyarchives.info writes them so): Agrave … yuml are U+00C0 … U+00FF.
'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'
  .split(' ').forEach((name, i) => { ENTITIES[name] = String.fromCharCode(0xc0 + i); });
export const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#'
  ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? m));

/** A tag, its attributes' quoted values allowed to hold '>' (Parsoid's data-mw JSON does). */
const TAG = /<(?:[^>"']|"[^"]*"|'[^']*')*>/g;

/** A fragment's text: footnotes, styles and hidden spans out, tags out, entities decoded, white space collapsed. */
export const textOf = html => decode(String(html).replace(/<sup\b[\s\S]*?<\/sup>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '')
  .replace(/<span\b[^>]*(?:visibility:\s*hidden|display:\s*none)[^>]*>[^<]*<\/span>/g, '').replace(TAG, ''))
  .replace(/[\s   ]+/g, ' ').trim();

/** A table row's cells (td and th) as `{ head, attrs, html }`, a nested table left inside the cell that holds it. */
export function cellsOf(row) {
  const cells = [];
  let depth = 0, open = null;
  const re = /<(\/?)(table|td|th)\b([^>]*)>/g;
  for (let m; (m = re.exec(row));) {
    if (m[2] === 'table') { depth += m[1] ? -1 : 1; continue; }
    if (depth) continue;
    if (!m[1]) {
      if (open) cells.push({ ...open, html: row.slice(open.start, m.index) });
      open = { head: m[2] === 'th', attrs: m[3], start: m.index + m[0].length };
    } else if (open) { cells.push({ ...open, html: row.slice(open.start, m.index) }); open = null; }
  }
  if (open) cells.push({ ...open, html: row.slice(open.start) });
  return cells.map(({ start, ...cell }) => cell);
}

/** A table's rows, as HTML, nested tables left inside the cell that holds them. */
export function rowsOf(table) {
  const rows = [];
  let depth = 0, start = -1;
  const re = /<(\/?)(table|tr)\b[^>]*>/g;
  for (let m; (m = re.exec(table));) {
    if (m[2] === 'table') { depth += m[1] ? -1 : 1; continue; }
    if (depth !== 1) continue;
    if (!m[1]) start = m.index + m[0].length;
    else if (start >= 0) { rows.push(table.slice(start, m.index)); start = -1; }
  }
  return rows;
}

/** The top-level tables of a fragment, each as its whole HTML, with its offset. */
export function tablesOf(html) {
  const tables = [];
  let depth = 0, start = -1;
  const re = /<(\/?)table\b[^>]*>/g;
  for (let m; (m = re.exec(html));) {
    if (!m[1]) { if (depth++ === 0) start = m.index; } else if (depth > 0 && --depth === 0) tables.push({ at: start, html: html.slice(start, m.index + m[0].length) });
  }
  return tables;
}

/**
 * Every table of a fragment, nested ones too, each as its whole HTML with its offset and the captions of the tables
 * that hold it and its own (outermost first).
 */
export function everyTableOf(html) {
  const tables = [];
  const open = [];
  const re = /<(\/?)table\b[^>]*>/g;
  for (let m; (m = re.exec(html));) {
    if (!m[1]) { open.push(m.index); continue; }
    const start = open.pop();
    if (start === undefined) continue;
    tables.push({ at: start, html: html.slice(start, m.index + m[0].length) });
  }
  tables.sort((a, b) => a.at - b.at);
  const captionOf = table => {
    const own = table.replace(/^<table\b[^>]*>/, '').replace(/<table\b[\s\S]*<\/table>/, '');
    const m = /<caption\b[^>]*>([\s\S]*?)<\/caption>/.exec(own);
    return m ? textOf(m[1]) : null;
  };
  return tables.map(table => ({ ...table,
    captions: tables.filter(t => t.at <= table.at && t.at + t.html.length >= table.at + table.html.length).map(t => captionOf(t.html)).filter(Boolean) }));
}

/** A fragment without its headings' '[edit | edit source]' links. */
export const withoutEditLinks = html => html.replace(/<span class="mw-editsection">[\s\S]*?\]<\/span><\/span>/g, '');

/** A saved Wikipedia article page's own name, revision, Wikidata item and the title it was asked for when it redirected there. */
export function pageOf(html) {
  const revision = Number(/"wgRevisionId":(\d+)/.exec(html)?.[1]);
  const name = /"wgPageName":"((?:[^"\\]|\\.)*)"/.exec(html)?.[1];
  if (!Number.isInteger(revision) || revision <= 0 || !name) throw new Error('The page names no revision: is it a saved Wikipedia article?');
  const from = /"wgRedirectedFrom":"((?:[^"\\]|\\.)*)"/.exec(html)?.[1];
  const title = text => JSON.parse(`"${text}"`).replace(/_/g, ' ');
  return { page: title(name), revision, item: /"wgWikibaseItemId":"(Q\d+)"/.exec(html)?.[1] ?? null, redirectedFrom: from ? title(from) : null };
}

/** The headings of a page in order: `{ level, id, text, at }` (h2–h4). */
export function headingsOf(html) {
  return [...html.matchAll(/<h([2-4])\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)]
    .map(m => ({ level: Number(m[1]), id: decode(m[2]), text: textOf(m[3]), at: m.index }));
}

/** The ids of the headings enclosing `at` (its h2, h3 and h4, as far as they go). */
export function enclosingOf(headings, at) {
  const chain = [];
  for (const heading of headings) {
    if (heading.at > at) break;
    while (chain.length && chain.at(-1).level >= heading.level) chain.pop();
    chain.push(heading);
  }
  return chain.map(heading => heading.id);
}

/** A heading's section: from it to the next heading of its level or above. */
export function sectionOf(html, id) {
  const headings = headingsOf(html);
  const index = headings.findIndex(heading => heading.id === id);
  if (index < 0) return null;
  const { level, at } = headings[index];
  const next = headings.slice(index + 1).find(heading => heading.level <= level);
  return html.slice(at, next?.at ?? html.length);
}

/** Whether a heading id matches a source's pattern: the id itself, or a prefix ending in '*'. */
const idMatches = (id, pattern) => (pattern.endsWith('*') ? id.startsWith(pattern.slice(0, -1)) : id === pattern);

/** Whether `at` lies in the sections a source names: `only` (any enclosing heading listed), minus `skip`. */
export function inSections(headings, at, { only, skip } = {}) {
  const chain = enclosingOf(headings, at);
  if (only?.length && !chain.some(id => only.some(pattern => idMatches(id, pattern)))) return false;
  if (skip?.length && chain.some(id => skip.some(pattern => idMatches(id, pattern)))) return false;
  return true;
}

/**
 * The article links of a fragment, in order: `{ title, text, red, redirect, lang, at }`, `lang` the wiki an absolute link
 * points at (null for a relative one). Files, categories, external links,
 * fragments of the same page and links to other namespaces are left out. A red link's title is the article it asks
 * for. Parsoid's pages write links absolute (`https://cs.wikipedia.org/wiki/Title`), the parser's relative.
 */
export function linksOf(html) {
  const links = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const attrs = m[1];
    const href = decode(/\bhref="([^"]*)"/.exec(attrs)?.[1] ?? '');
    const path = /^(?:https:\/\/([a-z-]+)\.wikipedia\.org)?\/wiki\/([^?#]+)(\?[^#]*)?/.exec(href) ?? /^\.\/()([^?#]+)(\?[^#]*)?/.exec(href);
    if (!path || /\bmw-file-description\b|\bexternal\b|mw-selflink/.test(attrs) || /^(?:ExtLink)/.test(attrs)) continue;
    let title;
    try { title = decodeURIComponent(path[2]).replace(/_/g, ' '); } catch { title = path[2].replace(/_/g, ' '); }
    if (/^[A-Za-zÀ-ž ]+:(?!\s)/.test(title) && /^(Soubor|File|Kategorie|Category|Wikipedie|Wikipedia|Šablona|Template|Nápověda|Help|Speciální|Special|Portál|Portal|Image|Datei|Kategorie|Файл|Категория)\s*:/i.test(title)) continue;
    const red = /\bclass="[^"]*\bnew\b/.test(attrs) || /redlink=1/.test(path[3] ?? '');
    links.push({ title, text: textOf(m[2]), red, redirect: /\bmw-redirect\b/.test(attrs), lang: path[1] || null, at: m.index });
  }
  return links;
}

// ---------- teams ----------

/**
 * The IIHF codes of the teams of the day, each with its nation (src/data/teams.js's NATIONS id; the Soviet Union, the
 * CIS's Unified Team, Russia and the ROC are all '643', Czechoslovakia and Czechia '203', West and united Germany and
 * the United Team of Germany '276') and its English name. Teams that are not nations have no nation.
 */
export const TEAMS = Object.freeze({
  URS: ['643', 'Soviet Union'], EUN: ['643', 'Unified Team'], RUS: ['643', 'Russia'], ROC: ['643', 'ROC'],
  TCH: ['203', 'Czechoslovakia'], CZE: ['203', 'Czechia'], FRG: ['276', 'West Germany'], GER: ['276', 'Germany'],
  EUA: ['276', 'United Team of Germany'], GDR: ['278', 'East Germany'], YUG: ['688', 'Yugoslavia'],
  CAN: ['124', 'Canada'], USA: ['840', 'United States'], SWE: ['752', 'Sweden'], FIN: ['246', 'Finland'], SUI: ['756', 'Switzerland'],
  NOR: ['578', 'Norway'], DEN: ['208', 'Denmark'], LAT: ['428', 'Latvia'], BLR: ['112', 'Belarus'], KAZ: ['398', 'Kazakhstan'],
  UKR: ['804', 'Ukraine'], SVK: ['703', 'Slovakia'], SLO: ['705', 'Slovenia'], AUT: ['040', 'Austria'], ITA: ['380', 'Italy'],
  FRA: ['250', 'France'], POL: ['616', 'Poland'], HUN: ['348', 'Hungary'], JPN: ['392', 'Japan'], GBR: ['826', 'Great Britain'],
  NED: ['528', 'Netherlands'], BEL: ['056', 'Belgium'], ROU: ['642', 'Romania'], KOR: ['410', 'South Korea'], CHN: ['156', 'China'],
  BUL: ['100', 'Bulgaria'], AUS: ['036', 'Australia'], OAR: ['643', 'Olympic Athletes from Russia'], NHL: [null, 'NHL All-Stars'], EUR: [null, 'Team Europe'], NAM: [null, 'Team North America'],
});

/**
 * English names (as game boxes, standings and headings write them) → code. 'Germany' is West Germany's until its
 * reunion: `codeOfName` reads it by year.
 */
const EN_NAMES = {
  'Soviet Union': 'URS', USSR: 'URS', 'U.S.S.R.': 'URS', 'Unified Team': 'EUN', CIS: 'EUN', Russia: 'RUS', ROC: 'ROC', 'Russian Olympic Committee': 'ROC',
  'Olympic Athletes from Russia': 'OAR', OAR: 'OAR', Australia: 'AUS', Czechoslovakia: 'TCH', 'Czech Republic': 'CZE', Czechia: 'CZE',
  'West Germany': 'FRG', 'East Germany': 'GDR', 'United Team of Germany': 'EUA', 'Unified Team of Germany': 'EUA',
  Yugoslavia: 'YUG', Canada: 'CAN', 'United States': 'USA', USA: 'USA', 'U.S.A.': 'USA', 'U.S.': 'USA', Sweden: 'SWE', Finland: 'FIN',
  Switzerland: 'SUI', Norway: 'NOR', Denmark: 'DEN', Latvia: 'LAT', Belarus: 'BLR', Kazakhstan: 'KAZ', Ukraine: 'UKR',
  Slovakia: 'SVK', Slovenia: 'SLO', Austria: 'AUT', Italy: 'ITA', France: 'FRA', Poland: 'POL', Hungary: 'HUN', Japan: 'JPN',
  'Great Britain': 'GBR', Netherlands: 'NED', Belgium: 'BEL', Romania: 'ROU', 'South Korea': 'KOR', Korea: 'KOR', China: 'CHN',
  Bulgaria: 'BUL', 'NHL All-Stars': 'NHL', 'NHL All-Star Team': 'NHL', 'NHL All Stars': 'NHL', NHL: 'NHL',
  'Team Europe': 'EUR', Europe: 'EUR', 'Team North America': 'NAM', 'North America': 'NAM',
  'Team Canada': 'CAN', 'Team USA': 'USA', 'Team Sweden': 'SWE', 'Team Finland': 'FIN', 'Team Russia': 'RUS', 'Team Czech Republic': 'CZE',
};

/** An English team name → its code in `year` (West Germany's 'Germany' before 1991), or null. */
export function codeOfName(name, year) {
  const clean = String(name).replace(/\s*\((?:host|H|[A-Z]{1,3})\)\s*$/, '').replace(/\s+men's national ice hockey team$/i, '')
    .replace(/\s+national ice hockey team$/i, '').replace(/^Team\s+(?=(?:Canada|USA|Sweden|Finland|Russia|Czech Republic|Europe|North America)$)/, m => m).trim();
  if (clean === 'Germany') return year < 1991 ? 'FRG' : 'GER';
  return EN_NAMES[clean] ?? null;
}

/** Czech national-team article titles and the names Czech roster headings give a team (genitive) → code. */
const CS_TEAMS = {
  'Sovětská hokejová reprezentace': 'URS', SSSR: 'URS', 'Sovětského svazu': 'URS', 'Společenství nezávislých států': 'EUN', SNS: 'EUN',
  'Hokejová reprezentace Společenství nezávislých států': 'EUN', 'Sjednoceného týmu': 'EUN', 'Ruská hokejová reprezentace': 'RUS', Ruska: 'RUS',
  ROC: 'ROC', 'Olympijských sportovců z Ruska': 'OAR', OAR: 'OAR', Austrálie: 'AUS',
  'Československá hokejová reprezentace': 'TCH', Československa: 'TCH', ČSSR: 'TCH', ČSR: 'TCH', 'Česká hokejová reprezentace': 'CZE', Česka: 'CZE', 'České republiky': 'CZE',
  'Západoněmecká hokejová reprezentace': 'FRG', SRN: 'FRG', 'Východoněmecká hokejová reprezentace': 'GDR', NDR: 'GDR', 'Německá hokejová reprezentace': 'GER', Německa: 'GER',
  'Společného německého družstva': 'EUA', 'Jugoslávská hokejová reprezentace': 'YUG', Jugoslávie: 'YUG',
  'Kanadská hokejová reprezentace': 'CAN', Kanady: 'CAN', 'Americká hokejová reprezentace': 'USA', USA: 'USA', 'Švédská hokejová reprezentace': 'SWE', Švédska: 'SWE',
  'Finská hokejová reprezentace': 'FIN', Finska: 'FIN', 'Švýcarská hokejová reprezentace': 'SUI', Švýcarska: 'SUI', 'Norská hokejová reprezentace': 'NOR', Norska: 'NOR',
  'Dánská hokejová reprezentace': 'DEN', Dánska: 'DEN', 'Lotyšská hokejová reprezentace': 'LAT', Lotyšska: 'LAT', 'Běloruská hokejová reprezentace': 'BLR', Běloruska: 'BLR',
  'Kazachstánská hokejová reprezentace': 'KAZ', Kazachstánu: 'KAZ', 'Ukrajinská hokejová reprezentace': 'UKR', Ukrajiny: 'UKR',
  'Slovenská hokejová reprezentace': 'SVK', Slovenska: 'SVK', 'Slovinská hokejová reprezentace': 'SLO', Slovinska: 'SLO',
  'Rakouská hokejová reprezentace': 'AUT', Rakouska: 'AUT', 'Italská hokejová reprezentace': 'ITA', Itálie: 'ITA', 'Francouzská hokejová reprezentace': 'FRA', Francie: 'FRA',
  'Polská hokejová reprezentace': 'POL', Polska: 'POL', 'Maďarská hokejová reprezentace': 'HUN', Maďarska: 'HUN', 'Japonská hokejová reprezentace': 'JPN', Japonska: 'JPN',
  'Britská hokejová reprezentace': 'GBR', 'Velké Británie': 'GBR', 'Nizozemská hokejová reprezentace': 'NED', Nizozemska: 'NED', 'Belgická hokejová reprezentace': 'BEL', Belgie: 'BEL',
  'Rumunská hokejová reprezentace': 'ROU', Rumunska: 'ROU', 'Jihokorejská hokejová reprezentace': 'KOR', 'Jižní Koreje': 'KOR', 'Čínská hokejová reprezentace': 'CHN', Číny: 'CHN',
  'Bulharská hokejová reprezentace': 'BUL', Bulharska: 'BUL', Československo: 'TCH', 'Západní Německo': 'FRG', 'Východní Německo': 'GDR',
  // Other names roster headings use: the Germans' joint team of 1956–64, West Germany as NSR, nominatives.
  'SRN (SND)': 'EUA', SND: 'EUA', NSR: 'FRG', ČSFR: 'TCH', 'Československa / ČSFR': 'TCH', 'ČSSR / ČSFR': 'TCH', Německo: 'GER',
  Norsko: 'NOR', Švýcarsko: 'SUI', Polsko: 'POL', Nizozemsko: 'NED', Rakousko: 'AUT', Švédsko: 'SWE', Finsko: 'FIN', Kanada: 'CAN',
  Itálie: 'ITA', Francie: 'FRA', Japonsko: 'JPN', Rusko: 'RUS', Slovensko: 'SVK', Česko: 'CZE', 'Spojené státy': 'USA', 'Velká Británie': 'GBR',
};

/** The adjectives Czech roster articles name a team by ('Soupiska českého týmu') → code. */
const CS_ADJECTIVES = {
  českého: 'CZE', kanadského: 'CAN', ruského: 'RUS', švédského: 'SWE', slovenského: 'SVK', amerického: 'USA', finského: 'FIN',
  německého: 'GER', švýcarského: 'SUI', lotyšského: 'LAT', běloruského: 'BLR', ukrajinského: 'UKR', kazašského: 'KAZ',
  kazachstánského: 'KAZ', slovinského: 'SLO', rakouského: 'AUT', dánského: 'DEN', norského: 'NOR', italského: 'ITA',
  japonského: 'JPN', francouzského: 'FRA', polského: 'POL', maďarského: 'HUN', britského: 'GBR', korejského: 'KOR',
  jihokorejského: 'KOR', československého: 'TCH', sovětského: 'URS', západoněmeckého: 'FRG', východoněmeckého: 'GDR',
};

/** A Czech team name or national-team article title → code in `year` ('Německa' is West Germany's before 1991), or null. */
export function codeOfCsName(name, year) {
  const clean = String(name).replace(/_/g, ' ').replace(/^Soupiska\s+/, '').trim();
  const code = CS_TEAMS[clean] ?? CS_ADJECTIVES[/^(\S+) týmu$/.exec(clean)?.[1]] ?? null;
  if (code === 'GER' && year < 1991) return 'FRG';
  return code;
}

// ---------- games ----------

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/**
 * A game box's date → ISO: '17 April', 'April 30, 2005', '6 November 1992', 'Friday, 28 August 1987', '2005-04-30'. A
 * date without its year takes `year`.
 */
export function gameDate(text, year) {
  const t = String(text).replace(/\s+/g, ' ').trim().replace(/^(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,? /i, '');
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  let day, month, y = year;
  if ((m = /^(\d{1,2}) ([A-Za-z]+),? ?(\d{4})?/.exec(t))) [day, month, y] = [m[1], m[2], m[3] ?? year];
  else if ((m = /^([A-Za-z]+) (\d{1,2}),? ?(\d{4})?/.exec(t))) [month, day, y] = [m[1], m[2], m[3] ?? year];
  const index = month ? MONTHS.indexOf(month.toLowerCase()) : -1;
  if (index < 0 || !y) throw new Error(`Not a date: ${JSON.stringify(text)}`);
  return `${y}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * A game box's score → `{ a, b, decided, aside }`: 'REG' (a tie, 'TIE', when the goals are level), 'OT' after
 * overtime (a tie still when level: the round robins of 2004's World Cup), 'SO' after a shootout (game-winning shots),
 * the score the official one (the shootout's winner one goal up). A footnote mark ('0–2*') is dropped. `aside` is a
 * parenthesis after the score: another score ('5–0 (1–4)': 1974's results awarded after doping cases, the score on the
 * ice beside them) or a two-game series' tiebreak ('2–1 (0–1 OT)', 1999), neither of them this game's result. Null for
 * a game not played ('v', 'vs.', blank).
 */
export function scoreOf(text) {
  const t = String(text).replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').replace(/\s*[*†‡]+$/, '').trim();
  if (!t || /^(v|vs\.?|–|-|TBD|cancelled|canceled)$/i.test(t)) return null;
  const m = /^(\d+) ?- ?(\d+)(.*)$/.exec(t);
  if (!m) throw new Error(`Not a score: ${JSON.stringify(text)}`);
  let rest = m[3].trim();
  const aside = /^\((\d+ ?- ?\d+(?: (?:OT|GWS|SO))?)\)$/.exec(rest)?.[1] ?? null;
  if (aside) rest = '';
  const a = Number(m[1]), b = Number(m[2]);
  let decided;
  if (!rest) decided = a === b ? 'TIE' : 'REG';
  else if (/^\(?\s*(?:\d*\s*OT|o\.?t\.?|overtime|a\.?e\.?t\.?)\s*\)?$/i.test(rest)) decided = a === b ? 'TIE' : 'OT';
  else if (/^\(?\s*(?:SO|s\.?o\.?|GWS|PS|shootout|penalty shots?)\s*\)?$/i.test(rest)) decided = 'SO';
  else throw new Error(`A score with ${JSON.stringify(rest)} after it: ${JSON.stringify(text)}`);
  if (decided === 'SO' && a === b) throw new Error(`${JSON.stringify(text)}: level after a shootout`);
  return { a, b, decided, aside: aside?.replace(/ ?- ?/, '–') ?? null };
}

/**
 * The game boxes of a page (Template:IceHockeybox: a `table.vevent` whose summary row holds the date, the two teams
 * and the score) in the sections `scope` names (`only`, `skip`: heading ids), in page order:
 * `{ at, sections, date, a, b, score }`, the teams as their links' text.
 */
export function boxesOf(html, scope = {}) {
  const headings = headingsOf(html);
  const boxes = [];
  for (const m of html.matchAll(/<table\b[^>]*class="vevent[^"]*"[^>]*>/g)) {
    if (!inSections(headings, m.index, scope)) continue;
    const end = html.indexOf('</table>', m.index);
    const summary = /<tr class="summary">([\s\S]*?)<\/tr>/.exec(html.slice(m.index, end + 8))?.[1];
    if (!summary) throw new Error(`A game box at ${m.index} has no summary row`);
    const cells = cellsOf(summary).map(cell => cell.html);
    if (cells.length < 4) throw new Error(`A game box at ${m.index} has ${cells.length} cells`);
    const first = html => textOf(html.split(/<br\b[^>]*>/)[0]);
    const team = cell => { const link = linksOf(cell)[0]; return link ? link.text || link.title : textOf(cell); };
    boxes.push({ at: m.index, sections: enclosingOf(headings, m.index), date: first(cells[0]), a: team(cells[1]), b: team(cells[3]), score: first(cells[2]) });
  }
  return boxes;
}

// ---------- standings ----------

const STANDING_COLUMNS = { Pld: 'gp', GP: 'gp', W: 'w', D: 't', T: 't', L: 'l', OTW: 'otw', OTL: 'otl', SOW: 'otw', SOL: 'otl', GWS: 'otw', GF: 'gf', GA: 'ga', Pts: 'pts', PTS: 'pts', P: 'pts' };

/**
 * The standings tables of a page (Module:Sports table's: a header row of Pos, Team, Pld, W, … GF, GA, GD, Pts) in the
 * sections `scope` names: `{ at, sections, rows: [{ team, gp, w, t, l, otw, otl, gf, ga, pts }] }`, a team as its
 * name's text.
 */
export function standingsOf(html, scope = {}) {
  const headings = headingsOf(html);
  const tables = [];
  for (const { at, html: table } of tablesOf(html)) {
    if (!/<abbr title="(?:Played|Games played)">(?:Pld|GP)<\/abbr>/.test(table) || !inSections(headings, at, scope)) continue;
    const rows = rowsOf(table).map(cellsOf);
    const header = rows.find(row => row.some(cell => /\b(?:Pld|GP)\b/.test(textOf(cell.html))));
    const names = header.map(cell => textOf(cell.html));
    const teamAt = names.findIndex(name => /^Team$/i.test(name));
    if (teamAt < 0) continue;
    const out = [];
    const needed = Math.max(teamAt, ...names.map((name, i) => (STANDING_COLUMNS[name] ? i : -1)));
    for (const row of rows.slice(rows.indexOf(header) + 1)) {
      // A row may lack trailing cells another row spans (the qualification column).
      if (row.length <= needed || row.length > header.length) continue;
      const entry = { team: (linksOf(row[teamAt].html)[0]?.text) || textOf(row[teamAt].html).replace(/\s*\([A-Z, ]+\)$/, '') };
      names.forEach((name, i) => {
        const key = STANDING_COLUMNS[name];
        if (key && row[i]) entry[key] = Number(textOf(row[i].html).replace(/[−–]/g, '-'));
      });
      out.push(entry);
    }
    tables.push({ at, sections: enclosingOf(headings, at), rows: out });
  }
  return tables;
}

/**
 * A fragment as lines of text: a table row is one line, its cells joined by ' | '; a paragraph, a list item or a
 * line break ends a line. Each line keeps `at`, its offset in the fragment.
 */
export function linesOf(html) {
  const lines = [];
  const marked = html.replace(/<style\b[\s\S]*?<\/style>/g, m => ' '.repeat(m.length)).replace(/<sup\b[\s\S]*?<\/sup>/g, m => ' '.repeat(m.length));
  let start = 0;
  const flush = end => {
    const text = textOf(marked.slice(start, end).replace(/<\/t[dh]>/g, ' | ').replace(/<t[dh]\b[^>]*>/g, ' ')).replace(/(?:\s*\|\s*)+$/, '').replace(/^(?:\s*\|\s*)+/, '').replace(/(?:\s*\|\s*){2,}/g, ' | ');
    if (text) lines.push({ at: start, text });
  };
  for (const m of marked.matchAll(/<tr\b[^>]*>|<\/tr>|<\/?(?:p|li|ul|ol|dl|dd|dt|h[1-6]|table|tbody|div)\b[^>]*>|<br\b[^>]*>/g)) {
    flush(m.index);
    start = m.index + m[0].length;
  }
  flush(marked.length);
  return lines;
}

const EN_MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December)';
const CS_MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
/** A date written anywhere in a line ('15. February 1947', '13 February 1949', 'January 27', '4. března 1965') → ISO, or null. */
export function dateInLine(text, year) {
  let m = new RegExp(`(?:^|[^\\d])(\\d{1,2})\\.? ${EN_MONTH}(?:,? (\\d{4}))?`).exec(text);
  if (m) return gameDate(`${m[1]} ${m[2]} ${m[3] ?? year}`, year);
  m = new RegExp(`${EN_MONTH} (\\d{1,2})(?:,? (\\d{4}))?(?![\\d:])`).exec(text);
  if (m) return gameDate(`${m[2]} ${m[1]} ${m[3] ?? year}`, year);
  m = new RegExp(`(\\d{1,2})\\. ?(${CS_MONTHS.join('|')})(?: (\\d{4}))?`).exec(text);
  if (m) return `${m[3] ?? year}-${String(CS_MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

/** A side as a game line writes it ('USA (6th)', 'Germany (UTG)', '*Canada') → its code in `year`, or null. */
function sideCode(text, year) {
  const clean = String(text).replace(/\((?:UTG|\d+(?:st|nd|rd|th)|H)\)/g, '').replace(/[*†‡#]/g, '').replace(/^\s*\d+\.\s*/, '').replace(/\s+/g, ' ').trim();
  if (clean === 'Germany (UTG)' || /^Germany$/.test(clean) && /UTG/.test(text)) return 'EUA';
  return codeOfName(clean, year);
}

/**
 * The games written as lines of text (older pages' tables and paragraphs) in the sections `scope` names:
 * 'A – B 6:1 (1:0, 2:1, 3:0)', 'A vs. B | 3–0 | 0–0, 1–0, 2–0', 'A 4–0 B', 'August 29, Vancouver: A 3–5 B', a table row
 * 'date | place | A | – | B | 7:0', 'A 4 – B 2', and a line 'A | B' followed by 'Final score | 4 | 3' (Rendez-vous '87).
 * A line is a game when its two sides are teams this file knows and its first score follows or sits between them.
 * The date is the one on the line, else as `dates` says: 'before' (the last date line above, the default) or 'after'
 * (the first date line below, before the next game). → `{ at, sections, date, a, b, score }`, the score's text.
 */
export function lineGamesOf(html, year, { dates = 'before', ...scope } = {}) {
  const headings = headingsOf(html);
  const games = [];
  let last = null, pending = [], pair = null;
  const SIDES_AND_SCORES = /^(.+?)\s+(\d{1,2})\s*[–\-−]\s*(.+?)\s+(\d{1,2})$/;
  const FINAL_SCORE = /^Final score \| (\d{1,2}) \| (\d{1,2})$/;
  const SCORE = /(?<![\d(,:])(\d{1,2})\s*[:–\-−]\s*(\d{1,2})(?![\d:])(\s*\(?(?:\d?OT|SO|GWS)\)?)?/;
  for (const line of linesOf(html)) {
    if (!inSections(headings, line.at, scope)) continue;
    const text = line.text.replace(/\s*\(annulled\)/i, ' (annulled)');
    const score = SCORE.exec(text.replace(/\([^)]*\)/g, m => (/^\((?:\d?OT|SO|GWS)\)$/.test(m) ? m : ' '.repeat(m.length))));
    let game = null;
    if (score) {
      const before = text.slice(0, score.index), after = text.slice(score.index + score[0].length);
      const cells = before.split('|').map(cell => cell.trim()).filter(cell => cell && !/^[–\-−:]$|^vs\.?$/.test(cell));
      const tail = cells.at(-1) ?? '';
      const split = /^(.+?)(?:\s*[–\-−]\s*|\s+vs\.?\s+)(.+)$/.exec(tail);
      const sides = split ? [split[1], split[2]] : cells.length >= 2 ? [cells.at(-2), tail] : [];
      const a1 = sides.length && sideCode(sides[0], year), b1 = sides.length && sideCode(sides[1], year);
      if (a1 && b1 && a1 !== b1) game = { a: a1, b: b1 };
      else {
        const a2 = sideCode(tail, year) || sideCode(tail.split(/[:,]\s*/).at(-1), year);
        const b2 = sideCode(after.split('|')[0].replace(/\(.*$/, ''), year);
        if (a2 && b2 && a2 !== b2) game = { a: a2, b: b2 };
      }
      if (game) {
        // 'A 4–3 B (OT)': the marker after the second side.
        const marker = score[3] ?? /\((\d?OT|SO|GWS)\)/.exec(after)?.[1];
        game.score = `${score[1]}–${score[2]}${marker ? ` ${marker.replace(/[()\s]/g, '')}` : ''}`;
        game.annulled = /\(annulled\)/.test(text);
      }
    }
    const both = SIDES_AND_SCORES.exec(text), final = FINAL_SCORE.exec(text);
    if (!game && both && sideCode(both[1], year) && sideCode(both[3], year)) {
      game = { a: sideCode(both[1], year), b: sideCode(both[3], year), score: `${both[2]}–${both[4]}`, annulled: false };
    } else if (!game && final && pair) game = { ...pair, score: `${final[1]}–${final[2]}`, annulled: false };
    const cells = text.split(' | ');
    if (cells.length === 2 && sideCode(cells[0], year) && sideCode(cells[1], year)) pair = { a: sideCode(cells[0], year), b: sideCode(cells[1], year) };
    const date = dateInLine(game ? text.replace(SCORE, ' ') : text, year);
    if (game) {
      const entry = { at: line.at, sections: enclosingOf(headings, line.at), date: date ?? (dates === 'before' ? last : null), ...game };
      if (!entry.date && dates === 'after') pending.push(entry);
      games.push(entry);
    } else if (date) {
      last = date;
      for (const entry of pending) entry.date = date;
      pending = [];
    }
  }
  for (const entry of games) if (!entry.date) throw new Error(`A game at ${entry.at} (${entry.a}–${entry.b}) has no date`);
  return games;
}

// ---------- rosters ----------

/**
 * A roster's position label (Czech or English, singular or plural, as a label or a table cell) → G, D, F, C, LW, RW,
 * W, 'S' (a skater, the source saying no more: 'Hráči', a skaters' table without a position column) or 'coach'.
 */
export function positionOf(label) {
  const t = String(label).trim().replace(/[:.]$/, '').trim();
  if (/^(?:G|GK|Brankář[ií]?|Gólman|Goal(?:tend|keep)ers?|Goalies?|Goaltenders?)$/i.test(t)) return 'G';
  if (/^(?:D|Obránc[ei]|Obránce|Defen[cs]e(?:men|man)|Defenders?|Backs?)$/i.test(t)) return 'D';
  if (/^(?:F|Útočníci|Útočník|Forwards?|Attackers?)$/i.test(t)) return 'F';
  if (/^(?:C|Centre|Center)$/i.test(t)) return 'C';
  if (/^(?:LW|Left wing)$/i.test(t)) return 'LW';
  if (/^(?:RW|Right wing)$/i.test(t)) return 'RW';
  if (/^(?:W|Wing|Winger)$/i.test(t)) return 'W';
  if (/^(?:Hráči|Players|Skaters)$/i.test(t)) return 'S';
  if (/^(?:Trenéři?|Trenér|Asistenti?(?: trenéra)?|Vedoucí|Kouč|Head coach|Coach(?:es)?|Assistant coach(?:es)?|Manager|General manager)$/i.test(t)) return 'coach';
  return null;
}

const LABEL = /(?:^|[\s\]>.)])((?:Brankáři|Brankáří|Brankář|Hráči|Obránci|Obránce|Útočníci|Útočník|Trenéři|Trenér|Asistenti trenéra|Asistent trenéra|Asistenti|Asistent|Vedoucí|Goaltenders|Goaltender|Goalkeepers|Goalies|Defencemen|Defensemen|Defenders|Defence|Defense|Forwards|Coaches|Coach|Head coach|Assistant coaches|Assistant coach))\s*(?::|–|-|—)\s*/;

/** The people a list writes after its label ('A, B a C.', 'A • B • C'), each as its link or its plain name. */
export function peopleOf(html) {
  const clean = html.replace(/<sup\b[\s\S]*?<\/sup>/g, '').replace(/<span class="flagicon"[^>]*>(?:\s*<span\b[^>]*>[\s\S]*?<\/span>)?\s*<\/span>/g, ' ')
    .replace(/<span\b[^>]*typeof="mw:(?:Transclusion )?mw:File"[^>]*>[\s\S]*?<\/span>/g, ' ').replace(/<span\b[^>]*typeof="mw:File"[^>]*>[\s\S]*?<\/span>/g, ' ')
    .replace(/<img\b[^>]*>/g, ' ');
  // Split at commas, bullets, semicolons, slashes and the word 'a'/'and' outside tags.
  const parts = [];
  let depth = 0, from = 0;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (c === '<') { const close = clean.indexOf('>', i); const tag = clean.slice(i, close + 1); if (/^<a\b/.test(tag)) depth++; else if (/^<\/a>/.test(tag)) depth--; i = close; continue; }
    if (depth) continue;
    const rest = clean.slice(i);
    const sep = /^(?:,|•|;|·| a (?=\S)| and (?=\S)| – (?=\S)|\s+\/\s+)/.exec(rest);
    if (sep) { parts.push(clean.slice(from, i)); from = i + sep[0].length; i = from - 1; }
  }
  parts.push(clean.slice(from));
  const people = [];
  for (const part of parts) {
    const link = linksOf(part).find(l => !/^(?:Kapitán|Kapitán \(sport\)|Captain \(ice hockey\))$/.test(l.title));
    const text = textOf(part).replace(/\((?:C|A|K|kapitán|captain)\)/gi, '').replace(/\([^)]*\)/g, '').replace(/^[\s–\-.]+|[\s.;:]+$/g, '').trim();
    if (link) people.push({ title: link.red ? null : link.title, red: link.red ? link.title : null, redirect: link.redirect, ...(link.lang ? { lang: link.lang } : {}), name: link.text.replace(/\s*\([^)]*\)$/, '').trim() || text });
    else if (text && /\p{L}{2}/u.test(text) && text.length < 60) people.push({ title: null, red: null, redirect: false, name: text });
  }
  return people;
}

/**
 * Rosters written as labelled lists (Czech Wikipedia's 'Brankáři: A, B. Obránci: … Útočníci: … Trenéři: …', English
 * pages' 'Goaltenders: … Defencemen: … Forwards: …'): `teamOfLine(text, links)` names the team a line starting a new
 * team's list stands for (or null), `team` the team when the fragment is one team's. → Map code → [{ pos, title, red,
 * redirect, name }], coaches left out, a skater the list gives no position for at pos null.
 */
export function labelledRostersOf(html, { team = null, teamOfLine = () => null } = {}) {
  const rosters = new Map();
  let current = team;
  const pieces = html.split(/<br\b[^>]*>|<\/li>|<\/p>|<\/dd>|<\/dt>/);
  for (const piece of pieces) {
    const text = textOf(piece);
    if (!text) continue;
    const label = LABEL.exec(text);
    if (!label) {
      const found = teamOfLine(text, linksOf(piece));
      if (found) current = found;
      continue;
    }
    const pos = positionOf(label[1]);
    if (!pos || pos === 'coach' || !current) continue;
    // The HTML after the label: everything after the first ':' or dash that follows the label's text.
    const at = piece.search(new RegExp(`${label[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:</[^>]+>\\s*)*(?::|–|-|—)`));
    const body = at >= 0 ? piece.slice(at).replace(/^[^:–\-—]*[:–\-—]/, '') : piece;
    if (!rosters.has(current)) rosters.set(current, []);
    for (const person of peopleOf(body)) rosters.get(current).push({ pos: pos === 'S' ? null : pos, ...person });
  }
  return rosters;
}

const STAT_COLUMNS = { GP: 'gp', G: 'g', A: 'a', Min: 'min', MIN: 'min', TOI: 'min', GA: 'ga' };

/**
 * Rosters written as tables (English Wikipedia's roster articles: a header row with Player or Name, and Position, Pos.
 * or none for a goaltenders' table; statistics where the page has them; nested tables too). The team is the nearest
 * caption or else enclosing heading that names one (`teamOfHeading`), a goaltenders' table's players goaltenders. A blank position cell keeps the one
 * above it ('Goaltenders', then blanks); a skaters' table without a position column gives pos null. A table listing two
 * teams' players together (1974's goaltenders) names each row's team by its club column: `clubTeams` maps a club as
 * written to its team, '*' every other club; `team` names the team when the fragment is one team's. → Map code → [{ pos, title, red, redirect, name, stats }].
 */
export function tableRostersOf(html, { year, team = null, teamOfHeading = text => codeOfName(text, year), scope = {}, clubTeams = null } = {}) {
  const headings = headingsOf(html);
  const rosters = new Map();
  for (const { at, html: table, captions } of everyTableOf(html)) {
    if (!inSections(headings, at, scope)) continue;
    const rows = rowsOf(table).map(cellsOf);
    const headerAt = rows.findIndex(row => row.some(cell => /^(?:Player|Name|Players|Hráč)$/i.test(textOf(cell.html))));
    if (headerAt < 0) continue;
    const names = rows[headerAt].map(cell => textOf(cell.html));
    const playerCol = names.findIndex(name => /^(?:Player|Name|Players|Hráč)$/i.test(name));
    const posCol = names.findIndex(name => /^(?:Pos\.?|Position|Pos|Pozice)$/i.test(name));
    const chain = headings.filter(h => enclosingOf(headings, at).includes(h.id));
    const clubCol = names.findIndex(name => /^(?:Team|Club|Klub)$/i.test(name));
    const headingTeam = team ?? [...captions.reverse(), ...[...chain].reverse().map(h => h.text)].map(text => teamOfHeading(text)).find(Boolean);
    if (!headingTeam && !(clubTeams && clubCol >= 0)) continue;
    const goalies = chain.some(h => /^Goal(?:tend|keep)ers?$/i.test(h.text)) || (posCol < 0 && names.includes('GA'));
    let carried = goalies ? 'G' : posCol < 0 ? 'S' : null;
    for (const row of rows.slice(headerAt + 1)) {
      if (row.length < names.length - 1 || row.every(cell => cell.head)) continue;
      const cell = row[playerCol];
      if (!cell) continue;
      const people = peopleOf(cell.html);
      if (people.length !== 1) continue;
      if (posCol >= 0) {
        const written = positionOf(textOf(row[posCol]?.html ?? '').replace(/\s*\(.*\)$/, ''));
        if (written && written !== 'coach') carried = written;
        else if (textOf(row[posCol]?.html ?? '')) carried = null;
      }
      if (!carried) continue;
      const stats = {};
      names.forEach((name, i) => {
        const key = STAT_COLUMNS[name];
        if (!key || i === playerCol || !row[i]) return;
        if (key === 'g' && (carried === 'G' || goalies)) return;
        const value = textOf(row[i].html).replace(/,/g, '');
        const number = key === 'min' ? Number(value.split(':')[0]) : Number(value);
        if (value !== '' && Number.isFinite(number)) stats[key] = number;
      });
      const club = clubCol >= 0 ? textOf(row[clubCol]?.html ?? '') : '';
      const team = headingTeam ?? clubTeams[club] ?? clubTeams['*'];
      if (!rosters.has(team)) rosters.set(team, []);
      rosters.get(team).push({ pos: carried === 'S' ? null : carried, ...people[0], stats: Object.keys(stats).length ? stats : null });
    }
  }
  return rosters;
}

/** Two roster maps as one: a team's list from `b` replaces `a`'s when it is longer. */
function mergeRosters(a, b) {
  for (const [team, list] of b) if (list.length > (a.get(team)?.length ?? 0)) a.set(team, list);
  return a;
}

/**
 * Rosters under team headings: each heading `teamOfHeading` names a team (Czech pages' 'Soupiska Kanady', 'Soupiska
 * českého týmu', English pages' 'Canada') heads that team's list, labelled ('Brankáři: …') or a table, whichever
 * gives more. A heading that names none ('Soupisky', 1957) holds several teams' lists, each after a line naming its
 * team ('1. Švédsko'). `headings` picks the headings to read (heading ids, '*' a prefix); `teamOfLine` reads those
 * lines. → Map code → [{ pos, title, red, redirect, name, stats? }].
 */
export function sectionRostersOf(html, { teamOfHeading, teamOfLine = () => null, headings: picked, scope = {} }) {
  const all = headingsOf(html);
  const rosters = new Map();
  for (const heading of all) {
    if (picked && !picked.some(pattern => idMatches(heading.id, pattern))) continue;
    if (!inSections(all, heading.at, scope)) continue;
    const next = all.find(other => other.at > heading.at);
    const own = withoutEditLinks(html.slice(heading.at, next?.at ?? html.length).replace(/^<h[2-4]\b[\s\S]*?<\/h[2-4]>/, ''));
    const team = teamOfHeading(heading.text);
    if (team) {
      const labelled = labelledRostersOf(own, { team });
      const tabled = tableRostersOf(own, { team });
      mergeRosters(rosters, mergeRosters(labelled, tabled));
    } else if (picked) mergeRosters(rosters, labelledRostersOf(own, { teamOfLine }));
  }
  return rosters;
}

/**
 * Line-ups written one player a line, 'number – position Name (club…)', in a table whose columns are the teams
 * (Rendez-vous '87's 'Lineups'): `teams` the last columns' codes in order. → Map code → [{ pos, title, red, redirect, name }].
 */
export function lineupRostersOf(html, teams) {
  const rosters = new Map();
  for (const { html: table } of everyTableOf(html)) {
    for (const row of rowsOf(table).map(cellsOf)) {
      if (row.length < teams.length) continue;
      row.slice(-teams.length).forEach((cell, i) => {
        for (const line of cell.html.split(/<br\b[^>]*>|<\/p>|<\/li>/)) {
          const m = /^\s*\d+\s*[–-]\s*(G|D|LW|RW|C|F)\s+(.+)$/.exec(textOf(line));
          if (!m) continue;
          const person = peopleOf(line.replace(/\([^()]*\)\s*$/, ''))[0];
          if (!person) continue;
          if (!rosters.has(teams[i])) rosters.set(teams[i], []);
          rosters.get(teams[i]).push({ pos: m[1], ...person, stats: null });
        }
      });
    }
  }
  return rosters;
}

// ---------- match sheets (hockeyarchives.info) ----------

/** hockeyarchives.info's French team names → codes (its match sheets of 2002–2005). */
const FR_NAMES = { Allemagne: 'GER', Autriche: 'AUT', Biélorussie: 'BLR', Bélarus: 'BLR', Belarus: 'BLR', Canada: 'CAN', Danemark: 'DEN', 'États-Unis': 'USA', 'Etats-Unis': 'USA', USA: 'USA',
  Finlande: 'FIN', France: 'FRA', Italie: 'ITA', Japon: 'JPN', Kazakhstan: 'KAZ', Lettonie: 'LAT', Norvège: 'NOR', Pologne: 'POL',
  'République tchèque': 'CZE', Tchéquie: 'CZE', Russie: 'RUS', Slovaquie: 'SVK', Slovénie: 'SLO', Suède: 'SWE', Suisse: 'SUI', Ukraine: 'UKR' };
const SHEET_LABEL = /^(Gardiens?|Défenseurs?|Attaquants?|Remplaçants?|Entraîneurs?(?: adjoints?)?|Coachs?)\s*:\s*(.*)$/;
const SHEET_POSITION = { Gardien: 'G', Défenseur: 'D', Attaquant: 'F' };

/**
 * A hockeyarchives.info match sheet (text, '`A - B 3-0 (1-0, 1-0, 1-0)`', then each team's name and its line-up as
 * 'Gardien :', 'Défenseurs :', 'Attaquants :' and 'Remplaçant : Name (G)', names apart by ' - ', ' ; ' or line breaks):
 * `{ a, b, lineups: Map code → [{ name, pos }] }`, or null for a sheet with no line-ups. Names are as the sheet writes
 * them (French transliterations: 'Evgueni', 'Andreï'); a substitute's position is the letter after his name.
 */
export function matchSheetOf(html) {
  const lines = decode(String(html).replace(/<br\b[^>]*>|<\/(?:p|tr|td|div|h\d|li)>/gi, '\n').replace(TAG, ''))
    .split('\n').map(line => line.replace(/[\s ]+/g, ' ').trim()).filter(Boolean);
  const head = lines.map(line => /^(.+?) - (.+?) \d+-\d+\b/.exec(line)).find(m => m && FR_NAMES[m[1]] && FR_NAMES[m[2]]);
  if (!head) return null;
  const a = FR_NAMES[head[1]], b = FR_NAMES[head[2]];
  const lineups = new Map();
  let team = null, label = null;
  const add = (text, pos) => {
    for (const piece of text.split(/\s+-\s+|\s*;\s*|\s*,\s*|\s+puis\s+|\s+et\s+/)) {
      const marked = /\(([GDA])\)/.exec(piece)?.[1];
      const name = piece.replace(/\([^)]*\)/g, '').replace(/[.\s]+$/, '').trim();
      if (!/\p{L}{2}/u.test(name) || /\d/.test(name) || name.split(' ').length > 5) continue;
      const list = lineups.get(team);
      if (list.some(p => p.name === name)) continue;
      list.push({ name, pos: pos ?? (marked === 'G' ? 'G' : marked === 'D' ? 'D' : marked === 'A' ? 'F' : null) });
    }
  };
  for (const line of lines) {
    if (/^Retour\b/.test(line)) break;
    if (line === head[1] || line === head[2]) { team = FR_NAMES[line]; label = null; if (!lineups.has(team)) lineups.set(team, []); continue; }
    if (!team) continue;
    const m = SHEET_LABEL.exec(line);
    if (m) label = m[1];
    if (!label || /^(Entraîneur|Coach)/.test(label)) continue;
    add(m ? m[2] : line, SHEET_POSITION[label.replace(/s$/, '')] ?? null);
  }
  if (![...lineups.values()].some(list => list.length)) return null;
  return { a, b, lineups };
}

/** Edit distance between two strings. */
function distance(x, y) {
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    row = next;
  }
  return row[y.length];
}

/** A name with transliteration's variants folded ('Chakhraïtchouk', 'Shakhraychuk' → 'cakraicuk'; 'Sergueï' → 'sergei'). */
const folded = name => plainName(name).replace(/ou/g, 'u').replace(/[yj]/g, 'i').replace(/(?<=[a-z])h/g, '').replace(/tc|ts(?=c)/g, 'c')
  .replace(/gu(?=[ei])/g, 'g').replace(/ii/g, 'i').replace(/w/g, 'v');

/** Whether two names are one person's in two transliterations: surnames as `sameSheetPlayer` has them, first names alike or one an initial. */
function similarNames(x, y) {
  const [fx, ...sx] = folded(x).split(' '), [fy, ...sy] = folded(y).split(' ');
  const lx = sx.join(' '), ly = sy.join(' ');
  if (!lx || !ly || fx[0] !== fy[0]) return false;
  return distance(lx, ly) <= (Math.min(lx.length, ly.length) >= 6 ? 2 : 1) && (fx.length === 1 || fy.length === 1 || distance(fx, fy) <= 3);
}

/**
 * Whether two spellings of a team's line-ups are one player: the sheets transliterate a name differently from game to
 * game ('Yuri Gunko', 'Yuri Gougnko'; 'Valeri Shiriaev', 'Valeri Chiriaiev'). Their folded surnames differ by at most
 * one letter (two from six letters on) and their first names by at most two (brothers' first names differ more:
 * 'Alekseï', 'Andreï' Trochshinsky).
 */
function sameSheetPlayer(x, y) {
  const [fx, ...sx] = folded(x).split(' '), [fy, ...sy] = folded(y).split(' ');
  const lx = sx.join(' '), ly = sy.join(' ');
  if (!lx || !ly) return false;
  return distance(lx, ly) <= (Math.min(lx.length, ly.length) >= 6 ? 2 : 1) && distance(fx, fy) <= 2;
}

/**
 * A tournament's rosters from match sheets (`refs`, 'ha:matches/2005/2005-04-30-Autriche-Russie.htm', each dated by its
 * name): every player a team dressed in a game the tournament's `games` hold, his spellings across the sheets taken as
 * one (`sameSheetPlayer`; the commonest, else the first, kept; his commonest position), goaltenders, then defencemen,
 * then forwards, each in order of first appearance. → Map code → [{ pos, name, stats: null }].
 */
export function sheetRostersOf(refs, page, games) {
  const rosters = new Map();
  for (const ref of refs) {
    const date = /(\d{4}-\d\d-\d\d)/.exec(ref)?.[1];
    const sheet = matchSheetOf(page(ref));
    if (!sheet || !games.some(g => g.date === date && [g.a, g.b].sort().join() === [sheet.a, sheet.b].sort().join())) continue;
    for (const [code, list] of sheet.lineups) {
      if (!rosters.has(code)) rosters.set(code, []);
      const roster = rosters.get(code);
      for (const player of list) {
        const known = roster.find(p => p.names.has(player.name)) ?? roster.find(p => [...p.names.keys()].some(name => sameSheetPlayer(name, player.name)));
        const entry = known ?? { names: new Map(), positions: new Map() };
        if (!known) roster.push(entry);
        entry.names.set(player.name, (entry.names.get(player.name) ?? 0) + 1);
        if (player.pos) entry.positions.set(player.pos, (entry.positions.get(player.pos) ?? 0) + 1);
      }
    }
  }
  const ORDER = ['G', 'D', 'F', null];
  const commonest = counts => [...counts].reduce((best, entry) => (!best || entry[1] > best[1] ? entry : best), null)?.[0] ?? null;
  for (const [code, roster] of rosters) {
    rosters.set(code, roster.map((p, i) => ({ name: commonest(p.names), pos: commonest(p.positions), i }))
      .sort((x, y) => ORDER.indexOf(x.pos) - ORDER.indexOf(y.pos) || x.i - y.i).map(({ name, pos }) => ({ pos, name, stats: null })));
  }
  return rosters;
}

// ---------- honours ----------

/** An honour's label (Czech or English) → its kind in the facts, or null. `context` is the kind of the list it sits in. */
function honourOf(label, context) {
  const t = String(label).replace(/[:.]$/, '').trim();
  if (/^(?:MVP|Most Valuable Player|Tournament MVP|Nejužitečnější hráč|Nejužitečnější hráč turnaje|Nejlepším hráčem turnaje|Nejlepší hráč turnaje)$/i.test(t)) return 'mvp';
  const best = context === 'best';
  if (/^(?:Best Goal(?:tender|keeper|ie)|Nejlepší brankář)$/i.test(t)) return 'best-goalie';
  if (/^(?:Best Defen[cs]e(?:man|men)?|Nejlepší obránce)$/i.test(t)) return 'best-defence';
  if (/^(?:Best Forward|Nejlepší útočník)$/i.test(t)) return 'best-forward';
  if (/^(?:G|Goal(?:tender|keeper|ie)s?|Brankář)$/i.test(t)) return best ? 'best-goalie' : context === 'all-star' ? 'all-star' : null;
  if (/^(?:D|Defen[cs]e(?:man|men)?|Defenders?|Obránce|Obránci)$/i.test(t)) return best ? 'best-defence' : context === 'all-star' ? 'all-star' : null;
  if (/^(?:F|Forwards?|Útočník|Útočníci)$/i.test(t)) return best ? 'best-forward' : context === 'all-star' ? 'all-star' : null;
  if (/^(?:Levý obránce|Pravý obránce|Levé křídlo|Pravé křídlo|Střední útočník|Centr|Left wing|Right wing|Cent(?:re|er)|Left defen[cs]e|Right defen[cs]e)$/i.test(t)) return context === 'all-star' || context === 'best' ? 'all-star' : null;
  return null;
}

/**
 * A list's heading or lead line → the kind of honours it lists: 'best' (the directorate's), 'all-star', 'mvp', 'none'
 * (each team's best player, which the facts do not keep), or null.
 */
function honourContext(text) {
  if (/Team MVPs?|each team|jednotlivých týmů/i.test(text)) return 'none';
  if (/directorate|direktoriát|Individual awards|Best players/i.test(text)) return 'best';
  if (/All[- ]?Stars?|All-star team|Media All/i.test(text)) return 'all-star';
  if (/^(?:Tournament )?MVP$|Most Valuable Player$/i.test(text.trim())) return 'mvp';
  return null;
}

/** The HTML after a line's label: after its first ':' or ' – ' outside tags, or after its first table cell. */
function afterLabel(html) {
  for (let i = 0; i < html.length; i++) {
    if (html[i] === '<') {
      const close = html.indexOf('>', i);
      if (/^<\/t[dh]>$/.test(html.slice(i, close + 1))) return html.slice(close + 1);
      i = close;
    } else if (html[i] === ':' || (html[i] === '–' && html[i - 1] === ' ' && html[i + 1] === ' ')) return html.slice(i + 1);
  }
  return '';
}

/**
 * The honours a page's sections list (`ids`: the sections, in order, each giving its own kind of list by its heading;
 * Czech pages' 'Nejlepší hráči podle direktoriátu IIHF' and 'All Stars', English pages' 'Tournament awards', 'Awards',
 * 'Media All-Stars', 'Individual awards', 'All-star team', 'Tournament MVP'): `[{ kind, person }]` in page order, a
 * person as `peopleOf` gives it. A country or team named beside a player is not a person.
 */
export function honoursOf(html, ids, year) {
  const out = [];
  const seen = new Set();
  for (const id of ids) {
    let section = sectionOf(html, id);
    if (!section) continue;
    section = withoutEditLinks(section);
    const headings = headingsOf(section);
    let context = honourContext(headings[0]?.text ?? '');
    const pieces = section.split(/<br\b[^>]*>|<\/?(?:li|ul|ol|dl|dd|dt|p|tr)\b[^>]*>|<\/h[2-4]>/);
    for (const piece of pieces) {
      const text = textOf(piece.replace(/<\/t[dh]>/g, ' | '));
      if (!text) continue;
      const lead = honourContext(text.replace(/\s*\|.*$/, '').replace(/:.*$/, ''));
      const label = /^([^:|–]+?)\s*(?::|\||\s–\s)\s*(.+)$/.exec(text);
      let kind = label && context !== 'none' ? honourOf(label[1], context) : null;
      let body = kind ? afterLabel(piece, label[1]) : null;
      // A list of one honour ('Most Valuable Player', then 'Bobby Orr | Canada'): the line is its player.
      if (!kind && !lead && context === 'mvp') { kind = 'mvp'; body = piece.split(/<\/t[dh]>/)[0]; }
      if (!kind) { if (lead && (text.length < 80 || /all-star team|all stars/i.test(text))) context = lead; continue; }
      const people = peopleOf(body).filter(person => !codeOfName(person.name, year) && !codeOfCsName(person.name, year)
        && !/national ice hockey team|hokejová reprezentace|^(?:Kanada|Švédsko|Finsko|Rusko|Česko|Slovensko|USA|SSSR|ČSSR)$/.test(person.title ?? person.name));
      for (const person of people) {
        const key = `${kind}|${person.title ?? person.red ?? person.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ kind, person });
      }
    }
  }
  return out;
}

// ---------- one tournament ----------

/** A page's infobox rows, label → text (a list's items and line breaks joined by ', '), or → the cell's HTML with `cells`. */
export function infoboxOf(html, { cells = false } = {}) {
  const table = tablesOf(html).find(({ html: t }) => /^<table\b[^>]*class="[^"]*\binfobox\b/.test(t));
  const out = {};
  if (!table) return out;
  for (const row of rowsOf(table.html).map(cellsOf)) {
    if (row.length !== 2 || !row[0].head) continue;
    out[textOf(row[0].html)] = cells ? row[1].html
      : textOf(row[1].html.replace(/<br\b[^>]*>|<\/li>|<\/div>/g, ', ')).replace(/\s*,\s*(?:,\s*)*/g, ', ').replace(/^, |, $/g, '');
  }
  return out;
}

/** The sources a tournament names, each as 'lang:Title'. */
const sourceOf = ref => { const m = /^([a-z]{2,3}):(.+)$/.exec(ref); if (!m) throw new Error(`Not a page: ${ref}`); return { lang: m[1], title: m[2] }; };

/** A team's code read from a source by its tournament's renames ({ FRG: 'EUA' } for the Germans' joint Olympic team). */
const renamed = (code, rename = {}) => rename[code] ?? code;

/**
 * A tournament's games from its sources (`config.games`: `{ page, parser: 'boxes' | 'lines', only, skip, dates }`),
 * renamed, annulled games out: `[{ date, a, b, ga, gb, decided, sections, page }]` in source order, a game two sources
 * both give kept once. A result awarded after the game that its page gives as played (`config.awarded`: `[[date, A, B,
 * A's goals, B's goals]]`) takes the awarded score.
 */
export function gamesOf(config, page) {
  const games = [];
  const seen = new Set();
  for (const source of config.games) {
    const html = page(source.page);
    const scope = { only: source.only, skip: source.skip };
    const found = source.parser === 'boxes'
      ? boxesOf(html, scope).map(box => {
        const a = codeOfName(box.a, config.year), b = codeOfName(box.b, config.year);
        if (!a || !b) throw new Error(`${config.id}: a game box's team is unknown: ${JSON.stringify(box.a)} – ${JSON.stringify(box.b)}`);
        return { ...box, a, b, date: box.score && gameDate(box.date, config.year) };
      })
      : lineGamesOf(html, config.year, { dates: source.dates, ...scope }).filter(game => !game.annulled);
    for (const game of found) {
      const score = scoreOf(game.score);
      if (!score) continue;
      const entry = { date: game.date, a: renamed(game.a, config.rename), b: renamed(game.b, config.rename), ga: score.a, gb: score.b,
        decided: score.decided, sections: game.sections, page: source.page };
      const key = [entry.date, entry.a, entry.b, entry.ga, entry.gb].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      games.push(entry);
    }
  }
  for (const [date, a, b, ga, gb] of config.awarded ?? []) {
    const game = games.find(g => g.date === date && g.a === a && g.b === b);
    if (!game) throw new Error(`${config.id}: no game ${date} ${a}–${b} to award`);
    Object.assign(game, { ga, gb, decided: 'REG' });
  }
  return games;
}

/** A roster source's parse (`parser`: 'cs' Czech team headings, 'en' English tables or team headings, 'lineup'). */
function rostersFromSource(source, html, year) {
  const extra = source.headingTeams ?? {};
  if (source.parser === 'cs') {
    return sectionRostersOf(html, { teamOfHeading: text => extra[text] ?? codeOfCsName(text, year),
      teamOfLine: text => codeOfCsName(text.replace(/^\d+\.\s*/, ''), year), headings: source.headings ?? ['Soupisk*'] });
  }
  if (source.parser === 'lineup') return lineupRostersOf(sectionOf(html, source.section) ?? '', source.teams);
  const teamOfHeading = text => extra[text] ?? codeOfName(text, year);
  const scope = { only: source.only, skip: source.skip };
  const tabled = tableRostersOf(html, { year, teamOfHeading, scope, clubTeams: source.clubTeams ?? null });
  return mergeRosters(tabled, sectionRostersOf(html, { teamOfHeading, scope }));
}

/**
 * A tournament's rosters from its sources (`config.rosters`), for the teams that played its games only: a team's list
 * is the longest a source gives (the earlier source on a tie). A source marked `fill` (match sheets: `{ parser:
 * 'sheets', index, pages }`) gives only the teams no other source does. → Map code → [{ pos, lang, title, red,
 * redirect, name, stats }].
 */
export function rostersOfTournament(config, page, teams, games) {
  const rosters = new Map();
  const sources = config.rosters ?? [];
  for (const source of [...sources.filter(x => !x.fill), ...sources.filter(x => x.fill)]) {
    const found = source.parser === 'sheets' ? sheetRostersOf(source.pages, page, games) : rostersFromSource(source, page(source.page), config.year);
    const { lang } = sourceOf(source.page ?? source.index);
    for (const [code, list] of found) {
      const team = renamed(code, config.rename);
      if (!teams.includes(team) || (source.fill && rosters.has(team)) || list.length <= (rosters.get(team)?.length ?? 0)) continue;
      rosters.set(team, list.map(entry => ({ lang, ...entry })));
    }
  }
  return rosters;
}

/** Standings tables of a tournament's game pages, set against its games: `[{ page, section, teams, ok, rows }]`. */
export function standingsCheck(config, page, games) {
  const out = [];
  for (const source of config.games) {
    if (source.parser !== 'boxes') continue;
    // The tables of the source's sections, and of a 'Standings' section beside them (a group page's, above its 'Matches').
    const tables = standingsOf(page(source.page), { only: source.only && [...source.only, 'Standings'], skip: source.skip });
    for (const table of tables) {
      const codes = table.rows.map(row => renamed(codeOfName(row.team, config.year), config.rename));
      // The games among the table's teams in its section, or in a section around it (a final round's table counting
      // the first round's games between its teams too), or in its section and the rounds before it (a second round
      // carrying its teams' first-round games over), or in a section beside it (a 'Standings' section after the
      // games'), or all its teams' games (a final round's table counting the whole tournament): the table agrees when
      // any of them gives its every row, else the one that gives the most rows is reported.
      const mine = games.filter(game => game.page === source.page);
      const among = game => codes.includes(game.a) && codes.includes(game.b);
      const candidates = [];
      for (let depth = table.sections.length; depth >= 0; depth--) {
        const prefix = table.sections.slice(0, depth);
        candidates.push(mine.filter(game => prefix.every((id, i) => game.sections[i] === id) && among(game)));
      }
      for (let depth = 0; depth < table.sections.length; depth++) {
        const within = mine.filter(game => table.sections.slice(0, depth).every((id, i) => game.sections[i] === id));
        const order = [...new Set(within.map(game => game.sections[depth]))];
        const upTo = order.indexOf(table.sections[depth]);
        if (upTo >= 0) candidates.push(within.filter(game => order.indexOf(game.sections[depth]) <= upTo && among(game)));
      }
      for (const chain of new Set(mine.map(game => game.sections.join('>')))) candidates.push(mine.filter(game => game.sections.join('>') === chain && among(game)));
      candidates.push(mine.filter(game => codes.includes(game.a) || codes.includes(game.b)));
      let best = null;
      for (const own of candidates) {
        if (best?.ok) break;
        if (!own.length) continue;
        const rows = table.rows.map((row, i) => {
          const code = codes[i];
          const mine = own.filter(game => game.a === code || game.b === code);
          const gf = mine.reduce((sum, game) => sum + (game.a === code ? game.ga : game.gb), 0);
          const ga = mine.reduce((sum, game) => sum + (game.a === code ? game.gb : game.ga), 0);
          return { team: code ?? row.team, ok: row.gp === mine.length && row.gf === gf && row.ga === ga, want: [row.gp, row.gf, row.ga], got: [mine.length, gf, ga] };
        });
        const found = { page: source.page, section: table.sections.join('>'), ok: rows.every(row => row.ok), rows };
        if (!best || found.rows.filter(r => r.ok).length > best.rows.filter(r => r.ok).length) best = found;
      }
      out.push(best ?? { page: source.page, section: table.sections.join('>'), ok: false, rows: [] });
    }
  }
  return out;
}

/**
 * One tournament from its config and its pages (`page(ref)` → the saved HTML of 'lang:Title'): its head (id, kind,
 * name, start, end, host, bestOnBest, alsoWorldChampionship), teams, games, rosters and honours, people as their
 * sources give them (keys come later, in `factsOf`), and its standings checks.
 */
export function tournamentOf(config, page) {
  const games = gamesOf(config, page);
  if (!games.length) throw new Error(`${config.id}: no games`);
  const teams = [];
  for (const game of games) for (const code of [game.a, game.b]) if (!teams.includes(code)) teams.push(code);
  for (const code of teams) if (!TEAMS[code]) throw new Error(`${config.id}: team ${code} is not in TEAMS`);
  const dates = games.map(game => game.date).sort();
  const infobox = infoboxOf(page(config.infobox ?? config.games[0].page));
  const host = config.host ?? infobox['Host country'] ?? infobox['Host countries'] ?? infobox['Host city'] ?? null;
  const rosters = rostersOfTournament(config, page, teams, games);
  // Honours from the first source that lists any, and the infobox's MVP when they name none.
  const honours = [];
  const used = new Set([...config.games, ...(config.rosters ?? [])].map(source => source.page ?? source.index));
  if (config.infobox) used.add(config.infobox);
  for (const source of config.honours ?? []) {
    const { lang } = sourceOf(source.page);
    for (const { kind, person } of honoursOf(page(source.page), source.sections, config.year)) honours.push({ kind, person: { lang, ...person } });
    if (honours.length) { used.add(source.page); break; }
  }
  const infoboxPage = config.infobox ?? config.games[0].page;
  const mvp = peopleOf(infoboxOf(page(infoboxPage), { cells: true }).MVP ?? '').find(person => !codeOfName(person.name, config.year));
  if (mvp && !honours.some(honour => honour.kind === 'mvp')) honours.push({ kind: 'mvp', person: { lang: sourceOf(infoboxPage).lang, ...mvp } });
  return {
    head: { id: config.id, kind: config.kind, name: config.name, start: dates[0], end: dates.at(-1), host,
      bestOnBest: Boolean(config.bestOnBest), alsoWorldChampionship: Boolean(config.alsoWorldChampionship) },
    teams: teams.map(code => ({ code, nation: TEAMS[code][0], name: TEAMS[code][1] })),
    games, rosters, honours, sources: [...used], notes: config.notes ?? [], checks: standingsCheck(config, page, games),
  };
}

// ---------- players ----------

/** A name for matching: no diacritics, no punctuation, lower case. */
export const plainName = name => String(name).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/** Wikidata's position labels (P413) → the facts' positions. */
export const POSITION_LABELS = { centre: 'C', center: 'C', 'left wing': 'LW', 'left winger': 'LW', 'right wing': 'RW', 'right winger': 'RW',
  defenceman: 'D', defenseman: 'D', defender: 'D', goaltender: 'G', goalkeeper: 'G', winger: 'W', forward: 'F' };

/**
 * Every linked article the tournaments' people stand for: Map lang → Set(title), redirects among them (their targets
 * come from the pages they redirect to), red links not (an article that does not exist has no item).
 */
export function titlesOf(tournaments) {
  const titles = new Map();
  const add = person => {
    if (!person.title) return;
    if (!titles.has(person.lang)) titles.set(person.lang, new Set());
    titles.get(person.lang).add(person.title);
  };
  for (const t of tournaments) {
    for (const list of t.rosters.values()) list.forEach(add);
    t.honours.forEach(h => add(h.person));
  }
  return titles;
}

/**
 * The facts: tournaments with their people keyed, and the players. `identity` answers for each linked article:
 * `redirect(lang, title)` → the article a redirect leads to (`{ title, item }`) or null, `item(lang, title)` → its
 * Wikidata item or null, `facts(qid)` → `{ label, born, positions, hrefId, nhlId, epId }`. A person is keyed by their
 * article's item, else by '<lang>:<article>', else (no article, a red link's title kept as the name) by
 * 'name:<nation or team code>:<name>'. An honour's person not linked is the tournament's roster player of that name (or
 * surname, or that name in another transliteration, when one player alone answers).
 */
export function factsOf(tournaments, identity, note) {
  const players = new Map();
  const unmatched = [];
  const keyOf = (person, team) => {
    let lang = person.lang, title = person.title, item = null;
    if (title) {
      const target = person.redirect ? identity.redirect(lang, title) : null;
      if (target) { title = target.title; item = target.item ?? null; } else item = identity.item(lang, title);
    }
    const nationOrTeam = TEAMS[team]?.[0] ?? team;
    const key = item ?? (title ? `${lang}:${title}` : `name:${nationOrTeam}:${person.red ?? person.name}`);
    if (!players.has(key)) players.set(key, { key, item, names: new Map(), links: new Set(), positions: new Map() });
    const player = players.get(key);
    const name = person.red ?? person.name;
    player.names.set(name, (player.names.get(name) ?? 0) + 1);
    if (title) player.links.add(`${lang}:${title}`);
    return key;
  };
  const out = [];
  for (const t of tournaments) {
    const rosters = {};
    const byName = new Map();
    for (const team of t.teams.map(team => team.code)) {
      const list = t.rosters.get(team);
      if (!list) continue;
      // A player a source lists twice (a goaltender in the roster and the goaltenders' table, a man listed in goal and
      // up front) is one entry: the first, with the later one's position or statistics where it lacks them.
      const entries = new Map();
      for (const entry of list) {
        const key = keyOf(entry, team);
        if (entry.pos) players.get(key).positions.set(entry.pos, (players.get(key).positions.get(entry.pos) ?? 0) + 1);
        for (const name of [entry.name, entry.red, entry.title?.replace(/\s*\(.*\)$/, '')].filter(Boolean)) byName.set(plainName(name), key);
        const known = entries.get(key);
        if (!known) entries.set(key, [key, entry.pos ?? null, statsOf(entry)]);
        else {
          known[1] ??= entry.pos ?? null;
          known[2] ??= statsOf({ ...entry, pos: known[1] });
        }
      }
      rosters[team] = [...entries.values()];
    }
    const surnames = new Map();
    for (const [name, key] of byName) { const last = name.split(' ').at(-1); surnames.set(last, surnames.has(last) && surnames.get(last) !== key ? null : key); }
    const honours = [];
    for (const { kind, person } of t.honours) {
      let key = person.title ? keyOf(person, null) : byName.get(plainName(person.name)) ?? surnames.get(plainName(person.name).split(' ').at(-1)) ?? null;
      // Else the one roster player whose name is this one in another transliteration ('Nikita Zajcev', 'Nikita Zaitsev').
      if (!key) {
        const near = new Set([...byName].filter(([name]) => similarNames(name, person.name)).map(([, k]) => k));
        if (near.size === 1) [key] = near;
      }
      if (!key) { unmatched.push(`${t.head.id}: ${kind} ${person.name}`); continue; }
      if (!honours.some(([k, p]) => k === kind && p === key)) honours.push([kind, key]);
    }
    out.push({ ...t.head, teams: t.teams, games: t.games.map(g => [g.date, g.a, g.b, g.ga, g.gb, g.decided]), rosters, honours,
      sources: t.sources, ...(t.notes.length ? { notes: t.notes } : {}) });
  }
  const sorted = [...players.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const playersOut = {};
  for (const player of sorted) {
    const facts = player.item ? identity.facts(player.item) ?? {} : {};
    const written = [...player.names].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
    const fromRosters = [...player.positions].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([pos]) => pos);
    playersOut[player.key] = { name: facts.label ?? written, qid: player.item, links: [...player.links].sort(), born: facts.born ?? null,
      positions: facts.positions?.length ? facts.positions : fromRosters, hrefId: facts.hrefId ?? null, nhlId: facts.nhlId ?? null, epId: facts.epId ?? null };
  }
  return { facts: { note, tournaments: out, players: playersOut }, unmatched };
}

/** A roster entry's statistics as the facts keep them: skaters' { gp, g, a }, goaltenders' { gp, min, ga }, or null. */
function statsOf(entry) {
  if (!entry.stats) return null;
  const keys = entry.pos === 'G' ? ['gp', 'min', 'ga'] : ['gp', 'g', 'a'];
  const out = {};
  for (const key of keys) if (Number.isFinite(entry.stats[key])) out[key] = entry.stats[key];
  return Object.keys(out).length ? out : null;
}

/** The facts as text: a tournament's head on its first line, then a team, a game, a roster entry or an honour a line, then a player a line. */
export function factsText(facts) {
  const lines = ['{', ` "note": ${JSON.stringify(facts.note)},`, ' "tournaments": ['];
  facts.tournaments.forEach((t, i) => {
    const { teams, games, rosters, honours, sources, notes, ...head } = t;
    lines.push(`  {${JSON.stringify(head).slice(1, -1)},`);
    lines.push('   "teams": [', ...teams.map((team, k) => `    ${JSON.stringify(team)}${k < teams.length - 1 ? ',' : ''}`), '   ],');
    lines.push('   "games": [', ...games.map((game, k) => `    ${JSON.stringify(game)}${k < games.length - 1 ? ',' : ''}`), '   ],');
    const codes = Object.keys(rosters);
    lines.push('   "rosters": {');
    codes.forEach((code, c) => {
      lines.push(`    ${JSON.stringify(code)}: [`, ...rosters[code].map((entry, k) => `     ${JSON.stringify(entry)}${k < rosters[code].length - 1 ? ',' : ''}`), `    ]${c < codes.length - 1 ? ',' : ''}`);
    });
    lines.push('   },');
    lines.push(`   "honours": ${JSON.stringify(honours)},`);
    lines.push(`   "sources": ${JSON.stringify(sources)}${notes ? ',' : ''}`);
    if (notes) lines.push(`   "notes": ${JSON.stringify(notes)}`);
    lines.push(`  }${i < facts.tournaments.length - 1 ? ',' : ''}`);
  });
  lines.push(' ],', ' "players": {');
  const keys = Object.keys(facts.players);
  keys.forEach((key, i) => lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(facts.players[key])}${i < keys.length - 1 ? ',' : ''}`));
  lines.push(' }', '}');
  return `${lines.join('\n')}\n`;
}

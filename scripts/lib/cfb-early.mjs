// The college football seasons before 2004 (docs/design/college-football.md, "Seasons before 2004"): reading their
// sources, with no I/O. scripts/sync-cfb-early.mjs runs it over the pinned pages.
//
// - James Howell's historical scores (https://jhowell.net/cf/scores/): one page a school he counts as major college
//   football (Division I-A, the FBS, or its equivalent), every season's games with the opponent, the site, the result
//   and, away from the school's own ground, where it was played and the game's name (a bowl).
// - Pro Football Archives' team-season pages: each club's draft list, every pick's round, overall number, name, position
//   and college.
// - English Wikipedia's yearly All-America and all-conference team pages: each selection's name, school, position and
//   selectors.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** A cell's text: tags dropped, entities decoded, white space collapsed. */
export const textOf = html => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) => (hex
  ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITIES[name.toLowerCase()] ?? whole))
  .replace(/\s+/g, ' ').trim();

// ---------- Howell's scores ----------

/** The seasons an index entry lists ('1902-1917, 1919-1942, 1944-present'), `present` being `last`. */
export function seasonsOfSpan(span, last) {
  const out = [];
  for (const part of String(span).split(',')) {
    const m = /^\s*(\d{4})(?:\s*-\s*(\d{4}|present))?\s*$/.exec(part);
    if (!m) continue;
    const from = Number(m[1]), to = m[2] ? (m[2] === 'present' ? last : Number(m[2])) : from;
    for (let year = from; year <= to; year++) out.push(year);
  }
  return out;
}

/**
 * Howell's index of schools ("byname.htm"): `[{ page: 'Nebraska.htm', name: 'Nebraska', seasons: [1900, …] }]`, each the
 * seasons he counts it major (to `last` for 'present').
 */
export function parseHowellIndex(html, last) {
  const out = [];
  for (const [, page, inner] of html.matchAll(/<a href="([^"#/]+\.htm)">([^<]+?)(?:<\/a>)?\s*<br>/gi)) {
    if (/^ScoresIndex\.htm$/i.test(page)) continue;
    const text = textOf(inner);
    const m = /^(.*\S)\s+\(([\d\s,\-a-z]+)\)$/.exec(text);
    if (!m) throw new Error(`Howell's index: no seasons for "${text}"`);
    out.push({ page, name: m[1], seasons: seasonsOfSpan(m[2], last) });
  }
  return out;
}

const COLOURS = { '#00FF00': 'verified', '#FFFF00': 'disputed', '#FF0000': 'unverified' };

/**
 * One school's page: `[{ year, school, conference, games }]`, newest first as the page has them. A game:
 * `{ date: 'M/D', site: 'vs' | '@', opponent, page, major, conferenceGame, result, for, against, location, name, status }`:
 * `page` the opponent's own page where Howell counts it major ('Oregon.htm'), `major` false for an opponent he marks
 * "(non-IA)" or does not link; `location` where a game away from the home ground was played ('Miami, FL'), `name` its
 * name (a bowl); `status` his colour: verified, disputed or unverified (white: mostly correct, not yet verified).
 */
export function parseHowellTeam(html) {
  const seasons = [];
  let season = null;
  for (const [, row] of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const head = /<a name=(\d{4})>\s*(\d{4})-([^<]+?)\s*\(([^()]*(?:\([^()]*\))?[^()]*)\)\s*<\/a>/i.exec(row);
    if (head) {
      season = { year: Number(head[1]), school: textOf(head[3]), conference: textOf(head[4]), games: [] };
      seasons.push(season);
      continue;
    }
    if (!season) continue;
    const cells = [...row.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].map(([, attrs, inner]) => ({ attrs, inner }));
    if (cells.length < 6 || !/^\d{1,2}\/\d{1,2}$/.test(textOf(cells[0].inner))) continue;
    const [date, site, opponentCell, result, pf, pa, location, name] = cells.map(c => textOf(c.inner));
    if (!/^\d+$/.test(pf) || !/^\d+$/.test(pa)) continue; // a game without a score (cancelled, forfeited unscored)
    const link = /<a href="([^"#]+\.htm)#\d{4}">([^<]*)<\/a>/i.exec(opponentCell.inner ?? cells[2].inner);
    const label = link ? textOf(link[2]) : textOf(cells[2].inner).replace(/\s*\((?:non-IA|\d+-\d+(?:-\d+)?)\)\s*$/i, '');
    const colour = /bgcolor="(#[0-9A-F]{6})"/i.exec(cells[0].attrs)?.[1]?.toUpperCase();
    season.games.push({
      date, site: site.startsWith('@') ? '@' : 'vs', opponent: label.replace(/^\*/, ''), page: link ? link[1] : null,
      major: Boolean(link) && !/\(non-IA\)/i.test(textOf(cells[2].inner)), conferenceGame: label.startsWith('*'),
      result, for: Number(pf), against: Number(pa),
      location: location ? location.replace(/^@\s*/, '') : null, name: name || null, status: COLOURS[colour] ?? 'mostly correct',
    });
  }
  return seasons;
}

/** A date 'M/D' of season `year` as a sortable day: January's games (bowls) belong to the season before. */
export const dayOf = (date, year) => {
  const [month, day] = date.split('/').map(Number);
  return (month < 7 ? year + 1 : year) * 10000 + month * 100 + day;
};

/**
 * Season `year`'s games between two of its major schools, from both schools' pages (`pages`: Map page → parsed
 * seasons; `schools`: Map page → school id, the season's major schools): `{ games, notes }`, each game
 * `{ home, away, homeScore, awayScore, neutral, postseason, day }`. Each is read from both pages: the side that lists it
 * "vs." while the other lists it "@" is at home; both "vs." (or both "@") is a neutral site. A game only one side lists,
 * or whose scores the two pages give differently, is noted and played as the first school's page (by id) has it.
 * `postseason`: a named game after the school's last unnamed one (a bowl, a conference championship).
 */
export function seasonGames(pages, schools, year) {
  const games = [], notes = [];
  const seen = new Set();
  const seasonOf = page => pages.get(page)?.find(s => s.year === year) ?? null;
  const lastRegular = new Map();
  for (const [page] of schools) {
    const s = seasonOf(page);
    if (!s) continue;
    lastRegular.set(page, Math.max(0, ...s.games.filter(g => !g.name).map(g => dayOf(g.date, year))));
  }
  const ids = [...schools].sort((a, b) => a[1].localeCompare(b[1]));
  for (const [page, id] of ids) {
    const s = seasonOf(page);
    if (!s) continue;
    for (const g of s.games) {
      if (!g.page || !schools.has(g.page) || g.page === page) continue;
      const day = dayOf(g.date, year);
      const key = [id, schools.get(g.page)].sort().join('|') + `|${day}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const other = seasonOf(g.page)?.games.find(o => o.page === page && dayOf(o.date, year) === day) ?? null;
      if (!other) notes.push(`${year}: ${s.school} ${g.date} ${g.site} ${g.opponent} ${g.for}-${g.against} is not on ${g.opponent}'s page`);
      else if (other.for !== g.against || other.against !== g.for) {
        notes.push(`${year}: ${s.school} ${g.date} ${g.opponent}: ${g.for}-${g.against} on one page, ${other.against}-${other.for} on the other`);
      }
      const us = id, them = schools.get(g.page);
      const usHome = g.site === 'vs' && (!other || other.site === '@');
      const themHome = g.site === '@' && (!other || other.site === 'vs');
      const neutral = !usHome && !themHome;
      const postseason = Boolean(g.name) && day > (lastRegular.get(page) ?? 0);
      const [home, away, homeScore, awayScore] = themHome ? [them, us, g.against, g.for] : [us, them, g.for, g.against];
      games.push({ home, away, homeScore, awayScore, neutral, postseason, day });
    }
  }
  games.sort((a, b) => a.day - b.day || a.home.localeCompare(b.home));
  return { games, notes };
}

// ---------- Pro Football Archives' draft lists ----------

/**
 * A PFA team-season page's draft list: `[{ round, overall, name, pos, college, pid }]` (`pid` his player page where
 * he played in the league, else null). The page of season Y lists the draft held for it, whose players' last college
 * season was Y − 1.
 */
export function draftListOf(html) {
  const at = html.indexOf('DRAFT LIST');
  if (at < 0) return [];
  const table = html.slice(at, html.indexOf('</table>', at));
  const out = [];
  for (const [, inner] of table.matchAll(/<tr[^>]*>([\s\S]*?)(?=<tr|$)/gi)) {
    const cells = [...inner.matchAll(/<td\b[^>]*>([\s\S]*?)(?:<\/td>|(?=<td))/gi)].map(c => textOf(c[1]));
    if (cells.length < 5 || !/^\d+$/.test(cells[0])) continue;
    out.push({ round: Number(cells[0]), overall: /^\d+$/.test(cells[1]) ? Number(cells[1]) : null, name: cells[2], pos: cells[3], college: cells[4],
      pid: /href="\/?players\/([^"]+)\.html"/i.exec(inner)?.[1] ?? null });
  }
  return out;
}

/**
 * A PFA team-season page's roster: `[{ pid, name, positions, college, age }]`, `age` the season less his year of birth
 * (null where the page gives none). The names lose a stray note after them, as scripts/lib/pfa.mjs's do.
 */
export function proRosterOf(html) {
  const at = html.indexOf('ROSTER</th>');
  if (at < 0) return [];
  const table = html.slice(at, html.indexOf('</table>', at));
  const heads = [...table.slice(0, table.indexOf('</tr>', table.indexOf('</tr>') + 5)).matchAll(/<th\b[^>]*>([^<]*)<\/th>/gi)].map(m => m[1].trim());
  const col = key => heads.indexOf(key);
  const out = [];
  for (const [, inner] of table.matchAll(/<tr>(<td[\s\S]*?)<\/tr>/gi)) {
    const cells = [...inner.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
    const pid = /href="\/players\/([^"]+)\.html"/.exec(cells[0] ?? '')?.[1];
    if (!pid) continue;
    const cell = key => (col(key) >= 0 ? textOf(cells[col(key)]) : '');
    out.push({ pid, name: textOf(cells[0]).replace(/(?:\s+\S*[\d?]\S*)+$/, ''), positions: cell('Pos').split('-').map(p => p.trim()).filter(Boolean),
      college: cell('College'), age: Number(cell('Age')) || null });
  }
  return out;
}

// ---------- the NCAA's national trends ----------

const num = text => Number(String(text).replace(/[*#,]/g, ''));

/**
 * The NCAA's FBS records book's "Major-College Statistics Trends" (its text as `pdftotext -layout` gives it): by year,
 * `{ games, plays, td, fg, points }` a team-game (total offence's plays, touchdowns, field goals made, points), the
 * field goals made and tried in all (`fgm`, `fga`: tries from 1965), and the extra points (`kicks`, `kicksMade`,
 * `twos`, `twosMade`: tries by kick and by run or pass, in all). From `from` to `to`.
 */
export function parseNcaaTrends(text, from, to) {
  const lines = text.split(/\r?\n/);
  const out = {};
  const at = title => lines.findIndex(line => line.includes(title));
  const year = y => (out[y] ??= {});
  // The main table: Year [Teams] Games, rushing (plays, yards, a play), passing (tries, completions, share, yards, a
  // try), total offence (plays, yards, a play), touchdowns, field goals, points.
  const main = at('MAJOR-COLLEGE STATISTICS TRENDS'), extra = at('ADDITIONAL MAJOR-COLLEGE STATISTICS TRENDS');
  for (const line of lines.slice(main, extra)) {
    const tokens = line.trim().split(/\s+/);
    if (!/^(19|20)\d\d$/.test(tokens[0])) continue;
    const y = Number(tokens[0]);
    if (y < from || y > to) continue;
    const rest = tokens.slice(1);
    if (rest.length !== 15 && rest.length !== 16) throw new Error(`NCAA trends ${y}: ${rest.length} figures`);
    const f = rest.length === 16 ? rest.slice(1) : rest;
    Object.assign(year(y), { games: num(f[0]), plays: num(f[9]), td: num(f[12]), fg: num(f[13]), points: num(f[14]) });
  }
  // Field goals: made only to 1964 (1938–68's table), made and tried from 1965.
  const early = at('FIELD GOAL TRENDS (1938-68)'), late = at('FIELD GOAL TRENDS (FROM 1969)');
  for (const line of lines.slice(early, late)) {
    const m = /^\s*((?:19|20)\d\d)\s+([\d,]+)(?:\s+([\d,]+)\s+\.\d{3})?\s*$/.exec(line);
    if (m && Number(m[1]) >= from && Number(m[1]) <= to) Object.assign(year(Number(m[1])), { fgm: num(m[2]), ...(m[3] ? { fga: num(m[3]) } : {}) });
  }
  for (const line of lines.slice(late, late + 400)) {
    const m = /^\s*((?:19|20)\d\d)\s+([\d,]+)\s+([\d,]+)\s+\.\d{3}\b/.exec(line);
    if (m && Number(m[1]) >= from && Number(m[1]) <= to && !year(Number(m[1])).fga) Object.assign(year(Number(m[1])), { fgm: num(m[2]), fga: num(m[3]) });
  }
  // Extra points (from 1958): Year Games, the shares of tries by kick and for two, kicks tried, made and their share,
  // two-point tries, made and their share. Two years may share a line, beside another table.
  for (const line of lines.slice(at('FBS EXTRA-POINT TRENDS') - 60, at('FBS EXTRA-POINT TRENDS') + 80)) {
    for (const m of line.matchAll(/\b((?:19|20)\d\d)\s+(\d{3})\s+[#*]?\.\d{3}\s+[#*]?\.\d{3}\s+([\d,]+)\s+[*#]?([\d,]+)\s+[*#]?\.\d{3}(?:\s+[*#]?([\d,]+)\s+[*#]?([\d,]+)\s+[*#]?\.\d{3})?/g)) {
      const y = Number(m[1]);
      if (y < from || y > to) continue;
      Object.assign(year(y), { kicks: num(m[3]), kicksMade: num(m[4]), ...(m[5] ? { twos: num(m[5]), twosMade: num(m[6]) } : {}) });
    }
  }
  return out;
}

// ---------- Wikipedia's All-America and all-conference teams ----------

/** The headings under which a page lists no selections. */
const NOT_SELECTIONS = /^(see also|references|notes?|key|footnotes|external links|bibliography|official selectors|other selectors|selectors|contents|sources|further reading|coaches?|head coach(es)?|awards?|individual awards|all-conference teams?.*key)$/i;

/**
 * One honours page's selections, `[{ section, heading, name, school, selectors, team }]`: each player listed as
 * "Name, School (selectors)" under a position's heading (`heading`, the last h3/h4; `section` the h2 above it:
 * "Offensive selections", "Defense"…), or in a table row whose cells give the position, the player and his school. `team`
 * is the best team any selector put him on (a selector named without a number is its first team; "HM" honourable
 * mention is 4).
 */
export function parseHonours(html) {
  const body = html.slice(Math.max(0, html.indexOf('mw-content-text')));
  const out = [];
  let section = '', heading = '';
  const tokens = body.matchAll(/<h([234])\b[^>]*>([\s\S]*?)<\/h\1>|<li\b[^>]*>([\s\S]*?)<\/li>|<table\b[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi);
  for (const m of tokens) {
    if (m[1]) {
      const text = textOf(m[2]).replace(/\[edit\]$/i, '').trim();
      if (m[1] === '2') { section = text; heading = ''; } else heading = text;
      continue;
    }
    if (NOT_SELECTIONS.test(heading) || NOT_SELECTIONS.test(section)) continue;
    if (m[3] != null) {
      const sel = selectionOf(textOf(m[3].replace(/<sup\b[\s\S]*?<\/sup>/gi, '')));
      if (sel) out.push({ section, heading, ...sel });
      continue;
    }
    // A table: its header names the position, player and school columns, or each row is "Position | Name, School (…)".
    const rows = [...m[4].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r => [...r[1].matchAll(/<t([hd])\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)]
      .map(c => ({ head: c[1] === 'h', text: textOf(c[2].replace(/<sup\b[\s\S]*?<\/sup>/gi, '')), html: c[2] })));
    const header = rows.find(r => r.length && r.every(c => c.head));
    const col = header ? (re => header.findIndex(c => re.test(c.text))) : () => -1;
    const pos = col(/^pos(ition)?\.?$/i), player = col(/^(player|name)$/i), school = col(/^(school|team|college)$/i);
    for (const row of rows) {
      if (row === header || !row.length) continue;
      if (player >= 0 && school >= 0) {
        const name = row[player]?.text, team = row[school]?.text;
        if (name && team) out.push({ section, heading: pos >= 0 ? row[pos]?.text ?? heading : heading, name: cleanSelectionName(name), school: team, selectors: [], team: teamOfTable(header, row) });
        continue;
      }
      // "Position | First team … | Second team …": each later cell one selection or several, one to a line.
      const label = row[0]?.text;
      for (let i = 1; i < row.length; i++) {
        const level = header ? levelOfHeader(header[i]?.text) : i;
        for (const piece of row[i].html.split(/<br\s*\/?>|<\/?p>|<li\b[^>]*>/i)) {
          const sel = selectionOf(textOf(piece));
          if (sel) out.push({ section, heading: label || heading, ...sel, team: Math.min(sel.team, level ?? sel.team) });
        }
      }
    }
  }
  return out;
}

const levelOfHeader = text => {
  if (/first|1st/i.test(text ?? '')) return 1;
  if (/second|2nd/i.test(text ?? '')) return 2;
  if (/third|3rd/i.test(text ?? '')) return 3;
  if (/honou?rable/i.test(text ?? '')) return 4;
  return null;
};
const teamOfTable = (header, row) => {
  for (let i = 0; i < (header?.length ?? 0); i++) { const level = levelOfHeader(header[i].text); if (level && row[i]?.text) return level; }
  return 1;
};
/** A name as a list gives it: footnote marks, asterisks and daggers dropped. */
const cleanSelectionName = name => name.replace(/[*†‡#^§¶]+/g, '').replace(/\s*\((?:[^()]*)\)\s*$/, '').trim();

/**
 * One "Name, School (AP-1; UPI-2)" line → `{ name, school, selectors, team }`, or null if it is none. The selectors may
 * be split by commas or semicolons; "AP-1" is the AP's first team, a selector without a number its first team, "HM" or
 * "-HM" an honourable mention (team 4).
 */
export function selectionOf(line) {
  const text = line.replace(/\s+/g, ' ').trim().replace(/\s*,\s*(Jr\.?|Sr\.?|II|III|IV)\s*,/, ' $1,');
  const m = /^(.+?),\s*(.+?)(?:\s*\(([^()]*(?:\([^()]*\))?[^()]*)\))?\s*$/.exec(text);
  if (!m) return null;
  const name = cleanSelectionName(m[1]), school = m[2].replace(/[*†‡#^§¶]+/g, '').trim();
  if (!/^[\p{L}'’.\- ]+$/u.test(name) || name.split(' ').length < 2 || name.length > 40 || !school || school.length > 40) return null;
  const selectors = (m[3] ?? '').split(/[;,]/).map(s => s.trim()).filter(Boolean);
  const levels = selectors.map(s => (/(^|[-\s])HM$/i.test(s) ? 4 : /-(\d)\b/.test(s) ? Number(/-(\d)\b/.exec(s)[1]) : 1));
  return { name, school, selectors, team: levels.length ? Math.min(...levels) : 1 };
}

// ---------- tying the sources together ----------

/**
 * The spellings the honours pages and the draft lists give a school, beside Howell's name for it: 'USC' and Pro Football
 * Archives' 'Southern California' are both Howell's 'Southern California'. A name not listed is Howell's as it stands.
 */
export const SCHOOL_ALIASES = Object.freeze({
  'USC': 'Southern California', 'LSU': 'Louisiana State', 'Ole Miss': 'Mississippi', 'Mississippi (Ole Miss)': 'Mississippi',
  'Miss. St.': 'Mississippi State', 'Miss St.': 'Mississippi State', 'Miss. State': 'Mississippi State',
  'NC State': 'North Carolina State', 'N.C. State': 'North Carolina State', 'North Carolina St.': 'North Carolina State',
  'SMU': 'Southern Methodist', 'TCU': 'Texas Christian', 'BYU': 'Brigham Young', 'Pitt': 'Pittsburgh', 'Cal': 'California',
  'Miami': 'Miami (Florida)', 'Miami (Fla.)': 'Miami (Florida)', 'Miami (Fla)': 'Miami (Florida)', 'Miami (FL)': 'Miami (Florida)',
  'Miami (Florida)': 'Miami (Florida)', 'University of Miami (Fla.)': 'Miami (Florida)', 'Miami, Florida': 'Miami (Florida)',
  'Miami (OH)': 'Miami (Ohio)', 'Miami (O.)': 'Miami (Ohio)', 'Miami of Ohio': 'Miami (Ohio)', 'Miami University': 'Miami (Ohio)',
  'Texas A & M': 'Texas A&M', 'Texas A. & M.': 'Texas A&M', 'The Citadel': 'Citadel', 'VMI': 'Virginia Military Institute', 'VPI': 'Virginia Tech',
  'Memphis State': 'Memphis', 'UTEP': 'Texas-El Paso', 'Texas Western': 'Texas-El Paso', 'College of the Pacific': 'Pacific',
  'Grambling': 'Grambling State', 'Southern Miss': 'Southern Mississippi', 'Southern University': 'Southern', 'Ohio Univ.': 'Ohio',
  'Ohio University': 'Ohio', 'Boston Univ.': 'Boston University', 'UNLV': 'Nevada-Las Vegas', 'Nevada (Reno)': 'Nevada', 'Nevada-Reno': 'Nevada',
  'West Texas State': 'West Texas A&M', 'Cal State Fullerton': 'Fullerton State', 'Tenn State': 'Tennessee State', 'Prairie View': 'Prairie View A&M',
  'Florida A. & M.': 'Florida A&M', 'Florida A. & M': 'Florida A&M', 'Alcorn A&M': 'Alcorn State', 'OKlahoma': 'Oklahoma', 'Oklahima': 'Oklahoma',
  'Ohlahoma State': 'Oklahoma State', 'Bowling Green State': 'Bowling Green', 'Louisiana-Lafayette': 'Louisiana', 'Southwestern Louisiana': 'Louisiana',
  'Northeast Louisiana': 'Louisiana-Monroe', 'Northwestern State (Louisiana)': 'Northwestern State', 'Xavier (Ohio)': 'Xavier',
  'California-Santa Barbara': 'Santa Barbara', 'UCF': 'Central Florida', 'UAB': 'Alabama-Birmingham', 'UConn': 'Connecticut',
  'Hawai\'i': 'Hawaii', 'Hawaiʻi': 'Hawaii', 'Penn': 'Pennsylvania', 'Arkansas-Monticello': null, 'Chattanooga': 'Tennessee-Chattanooga',
  'Mississippi Valley': 'Mississippi Valley State', 'Miss. Valley State': 'Mississippi Valley State', 'Southwest Texas State': null,
  'Western Kentucky State': 'Western Kentucky', 'Middle Tennessee': 'Middle Tennessee State', 'Louisiana-Monroe': 'Louisiana-Monroe',
  'USF': 'South Florida', 'UL Monroe': 'Louisiana-Monroe', 'ULM': 'Louisiana-Monroe', 'UL Lafayette': 'Louisiana', 'FAU': 'Florida Atlantic',
  'FIU': 'Florida International',
});

/**
 * Howell's name for a school as an honours page or a draft list spells it: footnote marks, a parenthesis that is not
 * part of the name ('Georgia (College Football Hall of Fame)', 'Texas (AP-1)') and a trailing comma dropped, 'St.'
 * read as 'State', then SCHOOL_ALIASES. Null for a name it cannot read.
 */
export function schoolOf(text) {
  let name = String(text ?? '').replace(/\s+[-–]\s+.*$/, '').replace(/\[[^\]]*\]/g, '').replace(/[*†‡#^§¶]+/g, '').replace(/\s+/g, ' ').trim().replace(/,$/, '').trim();
  if (Object.hasOwn(SCHOOL_ALIASES, name)) return SCHOOL_ALIASES[name];
  name = name.replace(/\s*\((?!Fla|FL|OH|Ohio|O\.|Florida|Reno|Ole Miss|Louisiana)[^()]*\)?\s*$/, '').trim().replace(/,$/, '').trim();
  if (Object.hasOwn(SCHOOL_ALIASES, name)) return SCHOOL_ALIASES[name];
  name = name.replace(/\bSt\.$/, 'State');
  if (Object.hasOwn(SCHOOL_ALIASES, name)) return SCHOOL_ALIASES[name];
  return name || null;
}

/**
 * The game's position (or a two-way list of them) an honours heading names, read with its section ('Defensive
 * selections', 'Offense'): 'Tackles' under offence is OL, under defence DL, and alone, before two-platoon football, a
 * tackle who played both ways (`['OL', 'DL']`). → a position, an array of the positions it may be, or null (a
 * punter, a returner, an all-purpose or "utility" selection the lineup has no place for).
 */
export function headingPosition(section, heading) {
  const s = `${section ?? ''}`.toLowerCase(), h = `${heading ?? ''}`.toLowerCase().replace(/[^a-z/ -]/g, ' ').replace(/\s+/g, ' ').trim();
  const side = /defen/.test(s) || /^defensive|\bdefensive\b/.test(h) ? 'defence' : /offen/.test(s) || /^offensive|\boffensive\b/.test(h) ? 'offence' : null;
  if (!h) return null;
  if (/punt|return|all-purpose|utility|specialist|long snap|kick returner/.test(h) && !/place|kicker|kicking/.test(h)) return null;
  if (/place|kicker|kicking/.test(h)) return 'K';
  if (/quarterback/.test(h)) return 'QB';
  if (/tight end/.test(h)) return 'TE';
  if (/wide receiver|split end|flanker|receiver|wingback/.test(h)) return /end/.test(h) && !/split/.test(h) && /tight|ends\/|and flank/.test(h) ? ['WR', 'TE'] : 'WR';
  if (/linebacker/.test(h)) return 'LB';
  if (/cornerback/.test(h)) return 'CB';
  if (/safet/.test(h)) return 'S';
  if (/defensive back|secondary|defensive halfback|def back/.test(h)) return ['CB', 'S'];
  if (/middle guard|nose guard|nose tackle|defensive tackle|defensive end|defensive line|front five|down line|interior line|rush end|defensive guard/.test(h)) return 'DL';
  if (/offensive tackle|offensive guard|offensive line|center/.test(h) && side !== 'defence') return 'OL';
  if (/running back|halfback|fullback|tailback/.test(h)) return side === 'defence' ? ['CB', 'S'] : 'RB';
  if (/^backs?$/.test(h)) return side === 'defence' ? ['CB', 'S', 'LB'] : side === 'offence' ? ['RB', 'QB'] : ['RB', 'QB', 'CB', 'S'];
  if (/^(tackles?|guards?|linem[ae]n|line)$/.test(h)) return side === 'defence' ? 'DL' : side === 'offence' ? 'OL' : ['OL', 'DL'];
  if (/^centers?$/.test(h)) return side === 'defence' ? 'LB' : side === 'offence' ? 'OL' : ['OL', 'LB'];
  if (/^ends?$/.test(h) || /^ends and/.test(h)) return side === 'defence' ? 'DL' : side === 'offence' ? ['WR', 'TE'] : ['WR', 'TE', 'DL'];
  return null;
}

// ---------- Wikipedia's team-season articles ----------

const decodeAttribute = text => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) => (hex
  ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITIES[name.toLowerCase()] ?? whole));

/** Wikitext as plain text: links read as their label, comments, references and markup dropped. */
export function wikiText(wt) {
  return String(wt ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<ref\b[^>]*\/>|<ref\b[\s\S]*?<\/ref>/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

/** A template call's parameters, `{ key: value }` (unnamed ones by their number), its nested calls kept whole. */
function templateParams(body) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body.startsWith('{{', i) || body.startsWith('[[', i)) { depth++; i++; } else if (body.startsWith('}}', i) || body.startsWith(']]', i)) { depth--; i++; } else if (body[i] === '|' && depth === 0) { parts.push(body.slice(start, i)); start = i + 1; }
  }
  parts.push(body.slice(start));
  const out = {};
  let n = 0;
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq > 0 && /^\s*[\w -]+\s*$/.test(part.slice(0, eq))) out[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim();
    else out[String(++n)] = part.trim();
  }
  return out;
}

/** Each call of the template named `name` in wikitext `wt` (its name matched case-insensitively), as its parameters. */
function callsOf(wt, name) {
  const out = [], re = new RegExp(`\\{\\{\\s*${name.replace(/[/]/g, '\\/').replace(/ /g, '[ _]')}\\s*\\|`, 'gi');
  for (const m of wt.matchAll(re)) {
    let depth = 1, i = m.index + m[0].length;
    for (; i < wt.length && depth; i++) {
      if (wt.startsWith('{{', i)) { depth++; i++; } else if (wt.startsWith('}}', i)) { depth--; if (!depth) break; i++; }
    }
    out.push(templateParams(wt.slice(m.index + m[0].length, i)));
  }
  return out;
}

/**
 * A team-season article's games, from its schedule's CFB schedule entry calls: `[{ away, neutral, stadium, name, city }]`,
 * `stadium` the article the stadium's name links to (an entry that names it unlinked takes the article another entry
 * links the same name to, else its name), `name` the stadium's name as the entry writes it (the name of the day),
 * `city` its town ('Birmingham, AL' → 'Birmingham'). An older article's CFB schedule call that lists its games' cells in
 * a row of unnamed parameters is read the same way (positionalSchedule). An article with neither gives [].
 */
export function scheduleOf(html) {
  const entries = [];
  for (const m of String(html).matchAll(/data-mw='([^']*)'/g)) {
    let json;
    try { json = JSON.parse(decodeAttribute(m[1])); } catch { continue; }
    for (const part of json.parts ?? []) {
      const template = part.template;
      if (!template) continue;
      const target = template.target.wt.trim().replace(/_/g, ' ');
      const params = template.params ?? {};
      let calls = /^CFB schedule entry$/i.test(target)
        ? [Object.fromEntries(Object.entries(params).map(([k, v]) => [k.toLowerCase(), v.wt]))]
        : callsOf(Object.values(params).map(p => p.wt).join('\n'), 'CFB schedule entry');
      if (!calls.length && /^CFB schedule$/i.test(target)) calls = positionalSchedule(params);
      for (const call of calls) {
        const site = String(call.site_stadium ?? '').trim();
        if (!site) continue;
        const link = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/.exec(site);
        const yes = key => /^y(es)?$/i.test(String(call[key] ?? '').trim());
        entries.push({ away: yes('away'), neutral: yes('neutral'), stadium: link ? link[1].trim().replace(/_/g, ' ') : null,
          name: wikiText(site), city: wikiText(call.site_cityst).replace(/,.*$/, '').trim() || null });
      }
    }
  }
  // A stadium named without a link is the one another entry links under the same name in the same town: the Big Ten's
  // Memorial Stadiums (Bloomington's, Champaign's, Minneapolis's, Lincoln's) are four.
  const key = e => `${e.name}|${e.city ?? ''}`;
  const linked = new Map(entries.filter(e => e.stadium).map(e => [key(e), e.stadium]));
  for (const e of entries) e.stadium ??= linked.get(key(e)) ?? e.name;
  return entries;
}

const MONTH = /^(Jan|Feb|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}\b/;
const PLACE = /^[A-Z][\p{L} .'’-]+, (?:[A-Z]{2}|[A-Z][a-z]+\.?(?: [A-Z][a-z]+)?)$/u;

/**
 * An older CFB schedule call's games, its cells unnamed parameters row by row: `[{ site_stadium, site_cityst, away, neutral }]`
 * as CFB schedule entry names them. A row starts at each date ('September 22'); its town is the cell that reads as
 * 'Tucson, AZ' (a note in brackets after it dropped), its stadium the cell before; 'at' or '@' in a cell marks it away,
 * 'vs.' or 'n' neutral.
 */
function positionalSchedule(params) {
  const cells = Object.keys(params).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b).map(k => params[k].wt);
  const starts = cells.map((c, i) => (MONTH.test(wikiText(c)) ? i : -1)).filter(i => i >= 0);
  const out = [];
  starts.forEach((start, k) => {
    const row = cells.slice(start, starts[k + 1] ?? cells.length).map(c => ({ wt: c, text: wikiText(c).replace(/\s*\(.*\)\s*$/, '') }));
    const at = row.findIndex((c, i) => i > 1 && PLACE.test(c.text));
    if (at < 2) return;
    const marks = row.slice(1, at - 1).map(c => c.text.toLowerCase());
    out.push({ site_stadium: row[at - 1].wt, site_cityst: row[at].text, away: marks.some(m => m === 'at' || m === '@') ? 'y' : '',
      neutral: marks.some(m => /^(vs\.?|n)$/.test(m)) ? 'y' : '' });
  });
  return out;
}

/**
 * The stadium a school played most of its home games in (`scheduleOf`'s entries: neither away nor neutral), as
 * `{ stadium, name, city, games, of }` (`of` its home games in all), or null where none is home. A tie goes to the
 * stadium of its first home game.
 */
export function homeStadiumOf(entries) {
  const home = entries.filter(e => !e.away && !e.neutral);
  if (!home.length) return null;
  const counts = new Map();
  for (const e of home) counts.set(e.stadium, (counts.get(e.stadium) ?? 0) + 1);
  const best = Math.max(...counts.values());
  const first = home.find(e => counts.get(e.stadium) === best);
  return { stadium: first.stadium, name: first.name, city: first.city, games: best, of: home.length };
}

/**
 * The stadium a team-season article's infobox names first (`{ stadium, name, city: null }`, as homeStadiumOf), for an
 * article whose schedule names no sites; null if it names none.
 */
export function infoboxStadiumOf(html) {
  for (const m of String(html).matchAll(/data-mw='([^']*)'/g)) {
    let json;
    try { json = JSON.parse(decodeAttribute(m[1])); } catch { continue; }
    for (const part of json.parts ?? []) {
      const template = part.template;
      if (!template || !/^Infobox/i.test(template.target.wt.trim())) continue;
      const wt = template.params?.stadium?.wt;
      const link = /\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/.exec(wt ?? '');
      if (link) return { stadium: link[1].trim().replace(/_/g, ' '), name: wikiText(link[2] ?? link[1]), city: null, games: null, of: null };
    }
  }
  return null;
}

/**
 * A stadium's English Wikipedia page as served at /wiki/: `{ title, revision, home: [lon, lat], location }`, its title the
 * page's own (a redirect's target), its revision the one served, its place its coordinates (the {{coord}} the page heads
 * with; null where it gives none), `location` its infobox's Location as text ('400 Graymont Avenue West Birmingham,
 * Alabama'; '' where it has none).
 */
export function stadiumPageOf(html) {
  const text = String(html);
  const title = decodeURIComponent(/<link rel="canonical" href="https:\/\/en\.wikipedia\.org\/wiki\/([^"]+)"/.exec(text)?.[1] ?? '').replace(/_/g, ' ') || null;
  const revision = Number(/"wgRevisionId":(\d+)/.exec(text)?.[1]) || null;
  const geo = /<span class="geo">\s*(-?\d+(?:\.\d+)?)\s*;\s*(-?\d+(?:\.\d+)?)\s*<\/span>/.exec(text);
  const home = geo ? [Math.round(Number(geo[2]) * 1e4) / 1e4, Math.round(Number(geo[1]) * 1e4) / 1e4] : null;
  const at = text.search(/>Location<\/th>/);
  const location = at < 0 ? '' : textOf(text.slice(at + 1, text.indexOf('</td>', at)).replace(/<style[\s\S]*?<\/style>/g, '')).replace(/^Location\s*/, '').replace(/\s+/g, ' ').trim();
  return { title, revision, home, location };
}

/** The distance in km between two [lon, lat] points. */
export function kmBetween([lon1, lat1], [lon2, lat2]) {
  const rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** "Last, First" as "First Last"; a name as a list writes it otherwise unchanged. */
const forename = name => { const m = /^([^,]+),\s*([^,]+?)(?:,\s*(Jr\.?|Sr\.?|II|III|IV))?$/.exec(name); return m ? `${m[2]} ${m[1]}${m[3] ? ` ${m[3]}` : ''}` : name; };

const CLASSES = { FR: 1, SO: 2, JR: 3, SR: 4, GR: 5, '5TH': 5 };
/** A roster's class ('SR', 'RS JR', 'Jr.', 'So'): its year in college, 1 (freshman) to 5 (a graduate); null if none. */
export function classOf(text) {
  const t = String(text ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\bRS\b|\bR\b/g, '').trim().split(/\s+/).pop();
  return CLASSES[t] ?? null;
}

/**
 * A team-season article's players: `{ roster: [{ name, pos, position?, year }], depth: [{ name, slot, rank }] }`. The
 * roster from its American football roster template (each player's name, position code as listed and class as `year`,
 * 1–5), else as its sections list them (listedRoster, which reads each position: `position`);
 * the depth chart from its CFB Team Depth Chart template, each slot's starter (`rank` 1), backup (2) and third (3).
 */
export function parseTeamArticle(html) {
  const roster = [], depth = [];
  for (const m of String(html).matchAll(/data-mw='([^']*)'/g)) {
    let json;
    try { json = JSON.parse(decodeAttribute(m[1])); } catch { continue; }
    for (const part of json.parts ?? []) {
      const template = part.template;
      if (!template) continue;
      const target = template.target.wt.trim().replace(/_/g, ' ');
      if (/^American football roster\/Header$/i.test(target)) {
        const text = Object.values(template.params ?? {}).map(p => p.wt).join('\n');
        for (const p of callsOf(text, 'American football roster/Player')) {
          const name = playerName(wikiText(p.name ?? `${p.first ?? ''} ${p.last ?? ''}`));
          if (name.split(' ').length < 2) continue;
          roster.push({ name, pos: wikiText(p.pos).toUpperCase(), year: classOf(p.class ?? p.year) });
        }
      } else if (/^CFB Team Depth Chart$/i.test(target)) {
        for (const [key, value] of Object.entries(template.params ?? {})) {
          const k = /^(.+)_(Starter|Backup|Third)$/i.exec(key);
          if (!k) continue;
          const name = playerName(wikiText(value.wt));
          if (name.split(' ').length >= 2) depth.push({ name, slot: k[1].toUpperCase(), rank: { starter: 1, backup: 2, third: 3 }[k[2].toLowerCase()] });
        }
      }
    }
  }
  if (!roster.length) roster.push(...listedRoster(html));
  return { roster, depth };
}

/** A section of a team-season article that lists its players: Roster, Personnel, Letter winners and the like, not its drafts, honours or staff. */
const PLAYER_SECTION = /roster|personnel|players|letter|lettermen|varsity|squad/i;
const OTHER_SECTION = /draft|professional|nfl|afl|statistic|leader|award|honou?r|coach|staff|all-|future|depth/i;
const CLASS_WORDS = { freshman: 1, sophomore: 2, junior: 3, senior: 4 };

/**
 * A position as a list spells it ('left end', 'Offensive guard', 'started 3 games at right halfback') as rosterPosition
 * reads it: the code, or the positions a two-way one may be; null for a punter or a word it cannot read.
 */
export function spelledPosition(text) {
  const t = String(text ?? '').toLowerCase().replace(/\b(left|right|starting|strong|weak|free)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const WORDS = [
    [/^(offensive )?(tackle|guard)s?$/, null], [/^offensive (lineman|tackle|guard)/, 'OL'], [/^(defensive (tackle|end|lineman|guard)|middle guard|nose (guard|tackle))/, 'DL'],
    [/^(quarterback)/, 'QB'], [/^(tailback|running back)/, 'RB'], [/^(wingback|split end|flanker|wide receiver|receiver)/, 'WR'], [/^tight end/, 'TE'],
    [/^(linebacker|line backer)/, 'LB'], [/^(cornerback|corner)/, 'CB'], [/^(safety|rover|monster)/, 'S'], [/^(defensive (back|halfback))/, 'DB'],
    [/^(place ?kicker|kicker)/, 'K'], [/^(halfback|half back)/, ['RB', 'CB', 'S']], [/^(fullback|full back)/, ['RB', 'LB']], [/^back$/, 'B'],
    [/^end$/, 'E'], [/^center$/, ['OL', 'LB']], [/^(lineman)$/, 'LINE'],
  ];
  for (const [re, code] of WORDS) {
    if (!re.test(t)) continue;
    if (code === null) return rosterPosition(/tackle/.test(t) ? (t.startsWith('offensive') ? 'OT' : 'T') : (t.startsWith('offensive') ? 'OG' : 'G'));
    return Array.isArray(code) ? code : rosterPosition(code);
  }
  return null;
}

/**
 * The players an article lists outside a roster template, in any section PLAYER_SECTION names: `[{ name, pos, position,
 * year }]`, `pos` as the list writes it, `position` as rosterPosition reads it (a code, or a two-way position's array). It reads a table with a Player (or Name)
 * and a Position column; a list of "<b>Last, First</b> #57 (Sr.) DE"; a list of "Name, 6'1", 212 pounds, sophomore,
 * Trenton, MI – started 3 games at center" (its first position started, else the one after the last dash); and a list of
 * "QB Jimmy Sidle". A player named twice is listed once, at his first.
 */
export function listedRoster(html) {
  const text = String(html).replace(/<span[^>]*data-mw='[^']*'[^>]*>/g, '<span>');
  const heads = [...text.matchAll(/<h([23]) id="([^"]+)"/g)].map(m => ({ at: m.index, level: Number(m[1]), id: m[2] }));
  const out = [], seen = new Set();
  const add = (name, written, position, year) => {
    const clean = playerName(textOf(name));
    if (!position || clean.split(' ').length < 2 || seen.has(clean)) return;
    seen.add(clean);
    out.push({ name: clean, pos: String(written).trim(), position, year: year ?? null });
  };
  heads.forEach((head, i) => {
    if (!PLAYER_SECTION.test(head.id) || OTHER_SECTION.test(head.id)) return;
    const section = text.slice(head.at, heads[i + 1]?.at ?? text.length);
    // A table of players.
    for (const [table] of section.matchAll(/<table\b[\s\S]*?<\/table>/g)) {
      const rows = [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/g)].map(([row]) => [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g)].map(c => textOf(c[1]).trim()));
      const header = rows.find(r => r.some(c => /^(player|name)s?$/i.test(c)));
      if (!header) continue;
      const nameCol = header.findIndex(c => /^(player|name)s?$/i.test(c)), posCol = header.findIndex(c => /^(position|pos\.?)$/i.test(c));
      const classCol = header.findIndex(c => /^(class|year|yr\.?|cl\.?)$/i.test(c));
      if (posCol < 0) continue;
      for (const row of rows.slice(rows.indexOf(header) + 1)) {
        const pos = /^[A-Z/]{1,5}$/.test(row[posCol] ?? '') ? rosterPosition(row[posCol]) : spelledPosition(row[posCol]);
        add(forename(row[nameCol] ?? ''), row[posCol], pos, classCol >= 0 ? classOf(row[classCol]) ?? CLASS_WORDS[String(row[classCol]).toLowerCase()] : null);
      }
    }
    // Lists of players.
    for (const m of section.matchAll(/<b\b[^>]*>(?:<a\b[^>]*>)?([^<]+?)(?:<\/a>)?<\/b>([\s\S]{0,160}?)(?:<br\b|<\/p>|<\/td>|<\/li>)/g)) {
      const after = textOf(m[2]);
      const pos = /(?:^|\s)([A-Z]{1,4})\s*$/.exec(after)?.[1];
      if (!pos || !/#\s*\d|\((?:R?S?-?)?(Fr|So|Jr|Sr)/i.test(after)) continue;
      add(forename(textOf(m[1]).trim()), pos, rosterPosition(pos), classOf(/\(([^)]*)\)/.exec(after)?.[1]));
    }
    for (const [, item] of section.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)) {
      const line = textOf(item).replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
      const measured = /^([^,]+?),\s*\d['’]\s*\d{1,2}(?:["”]|'')?,\s*\d{3} (?:pounds|lbs?\.?),\s*(freshman|sophomore|junior|senior)\b(.*)$/i.exec(line);
      if (measured) {
        const started = /started \d+ games? at ([a-z ]+?)(?:,| and|\d|$)/i.exec(measured[3])?.[1];
        const dash = /[-–—]\s*([a-z][a-z ]+)$/i.exec(measured[3])?.[1];
        add(measured[1], started ?? dash ?? '', spelledPosition(started ?? dash), CLASS_WORDS[measured[2].toLowerCase()]);
        continue;
      }
      const coded = /^([A-Z]{1,3}) ([A-Z][\p{L}.'’ -]+?)(?:,? (?:Jr|Sr)\.?)?$/u.exec(line);
      if (coded && rosterPosition(coded[1])) add(coded[2], coded[1], rosterPosition(coded[1]), null);
    }
  });
  return out;
}

/**
 * The game's position a roster or depth chart code names, or the positions a two-way code may be (`['OL', 'DL']` for
 * a tackle of the one-platoon years); null for a punter, a long snapper or a code it cannot read.
 */
export function rosterPosition(code) {
  const c = String(code ?? '').toUpperCase().replace(/[^A-Z0-9/ -]/g, '').split(/[/ -]/)[0].replace(/\d+$/, '');
  const MAP = {
    QB: 'QB', RB: 'RB', TB: 'RB', FB: 'RB', HB: 'RB', TAILBACK: 'RB', SB: 'WR', WB: 'WR', WR: 'WR', SE: 'WR', FL: 'WR', X: 'WR', Z: 'WR', TE: 'TE', Y: 'TE',
    OT: 'OL', OG: 'OL', OL: 'OL', LT: 'OL', LG: 'OL', RG: 'OL', RT: 'OL', C: 'OL', OC: 'OL', SNAP: 'OL',
    DT: 'DL', DE: 'DL', NT: 'DL', NG: 'DL', MG: 'DL', DL: 'DL', LDE: 'DL', RDE: 'DL', LDT: 'DL', RDT: 'DL', DG: 'DL', DET: 'DL', EDGE: 'DL', RUSH: 'DL',
    LB: 'LB', ILB: 'LB', OLB: 'LB', MLB: 'LB', WLB: 'LB', SLB: 'LB', LLB: 'LB', RLB: 'LB', ROLB: 'LB', LOLB: 'LB', RILB: 'LB', LILB: 'LB', MIKE: 'LB', WILL: 'LB', SAM: 'LB', STAR: 'LB', BANDIT: 'LB',
    CB: 'CB', LCB: 'CB', RCB: 'CB', NB: 'CB', NICKEL: 'CB', S: 'S', SS: 'S', FS: 'S', ROV: 'S', ROVER: 'S', MONSTER: 'S', M: 'S', WHIP: 'S', HERO: 'S', SPUR: 'S',
    K: 'K', PK: 'K',
    T: ['OL', 'DL'], G: ['OL', 'DL'], E: ['WR', 'TE', 'DL'], END: ['WR', 'TE', 'DL'], B: ['RB', 'QB', 'CB', 'S'], DB: ['CB', 'S'], LINE: ['OL', 'DL'], ATH: ['WR', 'RB', 'CB', 'S'],
  };
  return MAP[c] ?? null;
}

// ---------- a school's players of a season ----------

/**
 * A player's name as an article writes it, less a jersey number before it ("28 Maurice Hall", Ohio State's rosters), a
 * nickname or note in quotes or brackets (Charles "Yogi" Jones, "Kevin Mays (C)", "Larry Kolic (LB/NG)") and a mark after
 * it ("Derek Abney*", a starter; "Sage Rosenfels *** C", a captain), a suffix after a comma written as the others write it
 * ("Eddie Fletcher, Jr" is "Eddie Fletcher Jr."), its spaces single: the name the other sources give.
 */
export const playerName = name => String(name ?? '').replace(/\s*(?:"[^"]*"|“[^”]*”|\([^)]*\))\s*/g, ' ')
  .replace(/\s+/g, ' ').trim().replace(/^#?\d{1,3}\s+(?=\p{L})/u, '').replace(/\s*\*+\s*C$/, '')
  .replace(/\s*[*†‡§¶^#]+$/u, '').replace(/,\s*(Jr|Sr)\.?$/, ' $1.').trim();

/**
 * A name to match by: letters only, lower case, accents and a Jr./Sr./II–IV dropped, initials run together ("O. J." and
 * "O.J." are one: "oj").
 */
export const nameKey = name => String(name ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim()
  .replace(/\b([a-z])\s+(?=[a-z]\b)/g, '$1');

/** Short forenames and the names they stand for, so that "Bob Smith" on a roster is the draft's "Robert Smith". */
const FORENAMES = Object.freeze({
  bob: 'robert', bobby: 'robert', rob: 'robert', robbie: 'robert', bill: 'william', billy: 'william', will: 'william', willie: 'william',
  jim: 'james', jimmy: 'james', jimmie: 'james', mike: 'michael', mickey: 'michael', tom: 'thomas', tommy: 'thomas', dick: 'richard',
  rick: 'richard', ricky: 'richard', rich: 'richard', richie: 'richard', chuck: 'charles', charlie: 'charles', joe: 'joseph', joey: 'joseph',
  dave: 'david', dan: 'daniel', danny: 'daniel', steve: 'steven', stephen: 'steven', ron: 'ronald', ronnie: 'ronald', don: 'donald',
  donnie: 'donald', ken: 'kenneth', kenny: 'kenneth', larry: 'lawrence', jerry: 'gerald', jack: 'john', johnny: 'john', jon: 'john',
  ed: 'edward', eddie: 'edward', ted: 'edward', tony: 'anthony', andy: 'andrew', pat: 'patrick', matt: 'matthew', chris: 'christopher',
  greg: 'gregory', jeff: 'jeffrey', tim: 'timothy', timmy: 'timothy', sam: 'samuel', sammy: 'samuel', al: 'albert', fred: 'frederick',
  freddie: 'frederick', gene: 'eugene', hank: 'henry', herb: 'herbert', nick: 'nicholas', phil: 'phillip', philip: 'phillip', stan: 'stanley',
  terry: 'terrence', vince: 'vincent', walt: 'walter', zach: 'zachary', ray: 'raymond', rod: 'rodney', russ: 'russell', doug: 'douglas',
  randy: 'randall', ben: 'benjamin', alex: 'alexander', abe: 'abraham', len: 'leonard', lenny: 'leonard', leo: 'leonard', les: 'lester',
  mitch: 'mitchell', nate: 'nathan', pete: 'peter', ernie: 'ernest', frank: 'francis', frankie: 'francis', gus: 'augustus', jake: 'jacob',
  josh: 'joshua', jay: 'james', lou: 'louis', marty: 'martin', mel: 'melvin', monte: 'montgomery', reggie: 'reginald', ronny: 'ronald',
  sonny: 'sonny', skip: 'skip', butch: 'butch', bud: 'bud', buddy: 'buddy', cliff: 'clifford', curt: 'curtis', dennis: 'dennis', denny: 'dennis',
  gerry: 'gerald', jerome: 'gerald', jody: 'joseph', kurt: 'curtis', lonnie: 'alonzo', manny: 'manuel', moe: 'maurice', ollie: 'oliver',
  rudy: 'rudolph', ty: 'tyrone', wes: 'wesley', woody: 'woodrow', bert: 'albert', burt: 'burton', cal: 'calvin', dwight: 'dwight', eli: 'elijah',
});
/** A name's forename as the long form it stands for, and its surname: 'bob smith' → 'robert smith'. */
export const fullKey = key => { const words = key.split(' '); return [FORENAMES[words[0]] ?? words[0], ...words.slice(1)].join(' '); };

/**
 * Whether two position readings can be one player's: a position, or the positions a two-way code may be.
 * → the positions they share (a string where one), or null.
 */
export function sharedPosition(a, b) {
  if (a == null) return b;
  if (b == null) return a;
  const x = [a].flat(), y = [b].flat(), both = x.filter(p => y.includes(p));
  return both.length ? (both.length === 1 ? both[0] : both) : null;
}

/** How far apart two words are: the fewest letters to add, drop or change to make one the other. */
export function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The sources in the order their reading of a player's position wins when two cannot be one player's: the season's own lists first. */
export const POSITION_SOURCES = Object.freeze(['roster', 'depth', 'honours', 'draft', 'pro']);

/**
 * One school's people of one season, each player once, from every source that names him: `[{ name, position, year,
 * pick, pro, honour, depth, sources }]`. `entries`: `[{ name, position, source, year?, pick?, pro?, honour?, depth? }]`,
 * the roster's first. Two entries are one player when their names match (nameKey), whatever positions they give (the
 * reading of the source first in POSITION_SOURCES kept where they cannot be one player's); else, where their positions
 * can be one player's (sharedPosition, the more particular reading kept), when their names do once a short forename is
 * read as its long form (fullKey), when the surname and initial match and nothing else at the school shares them, or when
 * the surname matches and the forenames, run together, are at most two letters apart ('Lee Roy' and 'Leroy'). The name
 * kept is the first source's (the roster's where it names him), unless it gives only an initial where a later one spells
 * the forename. An entry `closed(entry)` holds true for only adds to a player already named (a draft pick an article's
 * full roster does not list was not on the squad that season).
 */
export function mergePeople(entries, { closed = null } = {}) {
  const people = [];
  const byKey = new Map(), byFull = new Map(), byShort = new Map(), bySurname = new Map();
  const words = key => key.split(' ');
  const shortOf = key => `${key[0]} ${words(key).slice(1).join(' ')}`;
  const surnameOf = key => words(key).at(-1);
  const forenameOf = key => words(key).slice(0, -1).join('');
  const index = person => {
    const key = nameKey(person.name);
    byKey.set(key, person);
    byFull.set(fullKey(key), person);
    const short = shortOf(key);
    byShort.set(short, byShort.has(short) && byShort.get(short) !== person ? null : person);
    const surname = surnameOf(key);
    if (!bySurname.has(surname)) bySurname.set(surname, new Set());
    bySurname.get(surname).add(person);
  };
  const rank = source => POSITION_SOURCES.indexOf(source);
  for (const entry of entries) {
    const key = nameKey(entry.name);
    if (words(key).length < 2) continue;
    const fits = p => p && sharedPosition(p.position, entry.position) != null;
    const near = [...(bySurname.get(surnameOf(key)) ?? [])].filter(p => fits(p) && forenameOf(nameKey(p.name)).length > 2
      && forenameOf(key).length > 2 && editDistance(forenameOf(nameKey(p.name)), forenameOf(key)) <= 2);
    const found = byKey.get(key) ?? [byFull.get(fullKey(key)), byShort.get(shortOf(key))].find(fits) ?? (near.length === 1 ? near[0] : null);
    if (!found) {
      if (closed?.(entry)) continue;
      const person = { name: entry.name, position: entry.position, positionSource: entry.source, year: entry.year ?? null, pick: entry.pick ?? null,
        pro: !!entry.pro, honour: entry.honour ?? null, depth: entry.depth ?? null, sources: [entry.source] };
      people.push(person);
      index(person);
      continue;
    }
    const shared = sharedPosition(found.position, entry.position);
    if (shared != null) {
      if (typeof shared === 'string' && typeof found.position !== 'string') found.positionSource = entry.source;
      found.position = shared;
    } else if (rank(entry.source) < rank(found.positionSource)) Object.assign(found, { position: entry.position, positionSource: entry.source });
    if (/^\p{L}\.?$/u.test(found.name.split(' ')[0]) && !/^\p{L}\.?$/u.test(entry.name.split(' ')[0])) found.name = entry.name;
    if (found.year == null && entry.year != null) found.year = entry.year;
    if (entry.pick != null && (found.pick == null || entry.pick < found.pick)) found.pick = entry.pick;
    if (entry.pro) found.pro = true;
    if (entry.honour != null && (found.honour == null || entry.honour < found.honour)) found.honour = entry.honour;
    if (entry.depth != null && (found.depth == null || entry.depth < found.depth)) found.depth = entry.depth;
    if (!found.sources.includes(entry.source)) found.sources.push(entry.source);
    index(found);
  }
  return people;
}

/**
 * The places of the lineup of the day, before the three-receiver sets and the nickel defence College Football 27's
 * lineup (scripts/lib/nfl.mjs FORMATION) fields: two backs and two receivers beside the tight end, four linemen, three
 * linebackers, two corners and two safeties, and the kicker. A school of a season before 2004 plays when its named
 * players fill these places but for at most MAX_EARLY_GAPS; the game's own lineup then starts a second back or a third
 * linebacker where it has no natural third receiver or third corner.
 */
export const EARLY_FORMATION = Object.freeze({ QB: 1, RB: 2, WR: 2, TE: 1, OL: 5, DL: 4, LB: 3, CB: 2, S: 2, K: 1 });
export const MAX_EARLY_GAPS = 2;

/**
 * Each player's one position: a player whose sources leave two or more (a tackle of the one-platoon years, `['OL',
 * 'DL']`) takes the one his school most needs, `formation`'s places less those its other players fill; those with the
 * fewest choices first, then by value; a tie goes to the first his sources list. Mutates each person's `position`.
 * → the places left short, `{ K: 1 }`.
 */
export function placePeople(people, formation = EARLY_FORMATION) {
  const need = { ...formation };
  for (const p of people) if (typeof p.position === 'string' && need[p.position] > 0) need[p.position]--;
  const open = people.filter(p => Array.isArray(p.position))
    .sort((a, b) => a.position.length - b.position.length || (b.value ?? 0) - (a.value ?? 0) || a.name.localeCompare(b.name));
  for (const p of open) {
    const best = p.position.reduce((m, pos) => ((need[pos] ?? 0) > (need[m] ?? 0) ? pos : m), p.position[0]);
    p.position = best;
    if (need[best] > 0) need[best]--;
  }
  return Object.fromEntries(Object.entries(need).filter(([, n]) => n > 0));
}

/**
 * How the players of a season before 2004 are valued, on College Football 27's scale of ratings (the sync's --tune refits
 * it): a player's value is `base`, plus his year in college's (`year`: 1 a freshman to 5 a graduate), plus what his
 * school's draft pick in the NFL or AFL says (`draft`: by the overall pick, 1–64, 65–160 and later, the best of his picks),
 * plus `pro` for a player of a pro club's roster no draft named, plus his best honour of the season (`honour`: an
 * All-America team's, an all-conference team's). Fitted by least squares on the players of the computed seasons 2004–2008
 * (scripts/data/cfb-seasons/), their ratings before the move against the same facts of theirs.
 */
export const EARLY_VALUES = Object.freeze({
  base: 75, year: Object.freeze({ 1: 0, 2: 2.05, 3: 4.37, 4: 5.77, 5: 7.26 }), draft: Object.freeze([5.06, 3.81, 2.73]), pro: 2.54,
  honour: Object.freeze({ allAmerica: 6.31, conference: 4.54 }),
});
/** The draft's bands: the overall picks to 64, to 160, and later. */
export const draftBand = pick => (pick <= 64 ? 0 : pick <= 160 ? 1 : 2);
/** An honour's level: 0 an All-America team, 1 an all-conference team. */
export const HONOUR_LEVELS = Object.freeze(['allAmerica', 'conference']);

/**
 * A person's value (EARLY_VALUES): `year` his year in college (null: a junior's, 3), `pick` his best overall pick (null:
 * none), `pro` a pro roster's player no draft named, `honour` 0 (All-America) or 1 (all-conference) or null.
 */
export function earlyValue({ year, pick, pro, honour }, values = EARLY_VALUES) {
  let v = values.base + values.year[Math.min(5, Math.max(1, year ?? 3))];
  if (pick != null) v += values.draft[draftBand(pick)];
  else if (pro) v += values.pro;
  if (honour != null) v += values.honour[HONOUR_LEVELS[honour]];
  return Math.round(v * 100) / 100;
}

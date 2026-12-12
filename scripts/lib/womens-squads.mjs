// Wikipedia's women's tournament squad pages ("2011 FIFA Women's World Cup squads", "UEFA Women's Euro 1993 squads",
// "2006 AFC Women's Asian Cup squads" …), read whatever their layout: a team per heading (second, third or fourth level),
// its squad a table of `nat-fs-player` rows whose columns its header names (number, position, player, date of birth,
// caps, goals, club; a page may leave out caps, goals or club). Pure: the sync (scripts/sync-womens-squad-seasons.mjs)
// hands it the saved pages.
import { htmlText, wikiTitle } from './world-cup-facts.mjs';

const POSITIONS = ['GK', 'DF', 'MF', 'FW'];
const rowsOf = html => [...html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map(m => ({ attrs: m[1],
  cells: [...m[2].matchAll(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/g)].map(cell => cell[2]) }));
// The language links an interlanguage template adds after a name with no English article ("AS Tigresses [fr]").
const withoutLanguageLinks = text => text.replace(/\s*\[[a-z]{2,3}(?:;\s*[a-z]{2,3})*\]$/, '').trim();
const linksOf = html => [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)]
  .map(m => ({ title: wikiTitle(m[1]), text: htmlText(m[2]), html: m[0] }));

/** A header cell's column: 'shirt', 'position', 'player', 'born', 'caps', 'goals' or 'club' (null for any other). */
function columnOf(text) {
  const t = text.replace(/^[\s\S]*['"]>/, '').toLowerCase().replace(/[.\s]+$/, '').trim();
  if (/^(no|number|#)$/.test(t)) return 'shirt';
  if (/^(pos|position)$/.test(t)) return 'position';
  if (/^(player|name)$/.test(t)) return 'player';
  if (/^(date of birth|born|age|dob)/.test(t)) return 'born';
  if (/^(caps|apps|appearances)$/.test(t)) return 'caps';
  if (/^goals?$/.test(t)) return 'goals';
  if (/^(club|team)$/.test(t)) return 'club';
  return null;
}

/**
 * A club cell: the club's article (`title`, null where it has none), its name as the page writes it (`name`) and the
 * flag beside it (`flag`, the flag file's name less "Flag of" and its extension: "the United States", "Germany"), null
 * where the page gives no club.
 */
export function clubCell(html) {
  const flagFile = /\/File:Flag_of_([^"/]+?)\.(?:svg|png)"/.exec(html)?.[1] ?? /\/File:([^"/]+?)\.(?:svg|png)"/.exec(html)?.[1];
  const flag = flagFile ? decodeURIComponent(flagFile).replace(/_/g, ' ').normalize('NFC') : null;
  const withoutFlag = html.replace(/<span class="flagicon">[\s\S]*?<\/span>(?:\s*<\/span>)?/g, '');
  const link = linksOf(withoutFlag).find(l => l.title && !/^File:/.test(l.title));
  const name = withoutLanguageLinks(link?.text || htmlText(withoutFlag));
  if (!name) return null;
  return { name, title: link?.title ?? null, flag };
}

const count = text => (/^\d+$/.test(text) ? Number(text) : null);

/**
 * The squads a page lists: `[{ team, heading, players }]`, a team per heading whose section holds a squad table, its
 * players `{ shirt, position, name, title, born, caps, goals, club, table }` in page order (`table` 0 for the first
 * table under the heading, 1 and on for others: standby players or alternates). `title` is the player's article (null
 * where she has none); `position` GK, DF, MF or FW (null where the page gives none); `born` her date of birth
 * (YYYY-MM-DD) or ''; `caps` and `goals` as the page gives them (null where it gives none); `club` clubCell's.
 */
export function squadPage(html) {
  const start = html.indexOf('id="mw-content-text"');
  if (start < 0) throw new Error('Not a saved Wikipedia article');
  const body = html.slice(start);
  const squads = [];
  for (const part of body.split(/(?=<h[2-5]\b)/).slice(1)) {
    const level = Number(part[2]);
    const close = part.indexOf(`</h${level}>`);
    const heading = htmlText(part.slice(0, close)).replace(/\[\s*edit\s*\]$/i, '').trim();
    const players = [];
    let tables = 0;
    for (const table of part.slice(close).split(/<table\b/).slice(1)) {
      // A squad table: its header names a player and a position column. Its rows are the template's `nat-fs-player`
      // ones, or (the "no caps" template's) every row of the header's width that is not a separator.
      const rows = rowsOf(table.split('</table>')[0]);
      const headerAt = rows.findIndex(row => !/nat-fs-player/.test(row.attrs) && row.cells.length >= 4);
      if (headerAt < 0) continue;
      const columns = rows[headerAt].cells.map(cell => columnOf(htmlText(cell)));
      if (!columns.includes('player') || !columns.includes('position')) continue;
      const classed = rows.some(row => /class="nat-fs-player"/.test(row.attrs));
      const squadRows = rows.slice(headerAt + 1).filter(row => (classed ? /class="nat-fs-player"/.test(row.attrs) : !/sortbottom/.test(row.attrs) && row.cells.length === columns.length));
      if (!squadRows.length) continue;
      for (const { cells } of squadRows) {
        if (cells.length !== columns.length) throw new Error(`${heading}: a squad row of ${cells.length} cells under ${columns.length} columns`);
        const cell = key => (columns.includes(key) ? cells[columns.indexOf(key)] : null);
        const nameCell = cell('player');
        // Her article: the cell's first link with text, past any flag (Great Britain's 2020 squad flies each player's
        // home nation, linked to its team) and a captain's mark.
        const link = linksOf(nameCell).find(l => l.title && l.text && !/^Captain \(/.test(l.title) && !/^File:/.test(l.title));
        const name = withoutLanguageLinks((link?.text || htmlText(nameCell)).replace(/\s*\((?:captain|c|vice-captain|vc)\)\s*$/i, '').trim());
        if (!name) throw new Error(`${heading}: a squad row without a name`);
        const shirt = count(htmlText(cell('shirt') ?? ''));
        const position = new RegExp(`(${POSITIONS.join('|')})\\s*$`).exec(htmlText(cell('position') ?? ''))?.[1] ?? null;
        const born = /class="bday">(\d{4}-\d{2}-\d{2})</.exec(cell('born') ?? '')?.[1] ?? '';
        players.push({
          shirt, position, name, title: link?.title ?? null, born,
          caps: cell('caps') == null ? null : count(htmlText(cell('caps'))),
          goals: cell('goals') == null ? null : count(htmlText(cell('goals'))),
          club: cell('club') == null ? null : clubCell(cell('club')),
          table: tables,
        });
      }
      tables++;
    }
    if (players.length) squads.push({ team: heading, level, players });
  }
  if (!squads.length) throw new Error('The page lists no squads');
  return squads;
}

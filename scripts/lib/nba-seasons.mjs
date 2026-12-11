// The built-in earlier basketball seasons (docs/design/football-years.md): one NBA 2K edition's ratings, as compiled by
// 2K Archive, become that season's NBA clubs, each with its best five, in the data set format the game loads
// (src/engine/footballSets.js, kind 'nba2k'). Clubs only: no source rates the national teams' other players. The
// built-in season's clubs (scripts/build-clubs.mjs) and its national fives' NBA ratings (scripts/build-basketball.mjs)
// come from the same page. The seasons before NBA 2K come from other sources, each a season of the manifest's `extra`
// with a `format`: NBA 2K27's MyNBA Eras leagues as 2kratings.com lists them, and NBA Live 99's own roster files, each
// player checked against Basketball-Reference's seasons (realPlayers). The seasons no game rated (the manifest's
// `computed`, 1960/61 to 1997/98 but 1983/84 and 1991/92) are computed from Basketball-Reference's player seasons by
// docs/design/computed-ratings.md: one score fitted to NBA 2K's overalls on rates pooled over the manifest's window of
// seasons (the season and the one before, 3:1), each season ranked onto NBA 2K27's ratings, then its clubs moved toward
// their real results (readComputedSources). Only
// readArchive, readSeasonSources and readComputedSources do I/O: scripts/build-nba-seasons.mjs writes the files,
// scripts/build-club-maps.mjs takes each era's teams and arenas from `teamsOf`, and tests build seasons from invented
// players. Every rating is 2K's, unchanged, but NBA Live 99's, which one documented straight line puts on NBA 2K's
// scale (liveScale), and the computed seasons', which say how they were computed.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hashStr, makeRng, selectLineup } from '../../src/data/teams.js';
import { colourFor, contentHash, makeCode, serializeFootballSet } from '../../src/data/footballSetBuild.js';
import { abaBasketballIn, nbaBasketballIn, prepareMatch, sampleResult } from '../../src/sports/basketball.js';
import { clubMoveOf, mean, perPointOf, pooled, priorFromReliability, replacementRate, resultsTargets, seasonReliability, shrunkRate,
  variance } from './computed-ratings.mjs';

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];
export const SET_ID = /^nba-2k\d{2}$/;
const FIVE = 5;

const seasonOf = year => `${year - 1}/${String(year % 100).padStart(2, '0')}`;
/** 2000 → 'NBA 2K', 2008 → 'NBA 2K8': the edition named for the season ending that year. */
export const editionOf = year => `NBA 2K${year === 2000 ? '' : year - 2000}`;
export const seasonIdOf = year => `nba-2k${String(year - 2000).padStart(2, '0')}`;
/** Whether the season ending `year` is one no game rated, computed from the players' statistics (`nba-stats-1975`). */
export const isComputed = (manifest, year) => !!manifest?.computed?.seasons?.includes(Number(year));
/**
 * The id of the season ending `year`: its `extra` source's (`nba-eras-1984`), a computed season's (`nba-stats-1975`),
 * else its NBA 2K edition's (`nba-2k08`).
 */
export const setIdOf = (manifest, year) => manifest?.extra?.[String(year)]?.id
  ?? (isComputed(manifest, year) ? `${manifest.computed.idPrefix ?? 'nba-stats'}-${year}` : seasonIdOf(year));
/**
 * The manifest as the ABA's seasons read it (its `aba`: 1967/68 to 1975/76, computed, each a season of its own beside
 * the NBA's of that year): its teams, maps and seasons in place of the NBA's, its clubs in league 'ABA', its seasons'
 * ids `nba-aba-<season end year>`. Null without an `aba`.
 */
export function abaManifest(manifest) {
  const aba = manifest?.aba;
  if (!aba) return null;
  return { ...manifest, league: aba.league, extra: {}, teams: aba.teams, maps: aba.maps, seasons: aba.seasons,
    computed: { ...manifest.computed, label: aba.label, idPrefix: aba.idPrefix, seasons: aba.seasons, early: undefined } };
}

/** The league a season's clubs played in, as Basketball-Reference names it: the ABA's, the BAA's before 1949/50, else the NBA's. */
const leagueOf = (manifest, year) => manifest.league ?? (year <= LAST_BAA_SEASON ? 'BAA' : 'NBA');
const LAST_BAA_SEASON = 1949;

/** The name the season ending `year` goes by: its `extra` source's label, a computed season's, else its NBA 2K edition. */
export const labelOf = (manifest, year) => manifest?.extra?.[String(year)]?.label
  ?? (isComputed(manifest, year) ? manifest.computed.label : editionOf(year));

/**
 * The page's ratings: `const YEARS = { "2000": [{ n, o, p, t, ... }], ... }`, read as data. The object literal is cut
 * out by matching braces outside strings and parsed as JSON; nothing on the page runs.
 */
export function extractYears(html) {
  const at = html.indexOf('const YEARS =');
  if (at < 0) throw new Error('The 2K Archive page has no YEARS table');
  const start = html.indexOf('{', at);
  let depth = 0, quoted = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  throw new Error('The YEARS table on the 2K Archive page never closes');
}

const POSITION_HEADINGS = { 'POINT GUARD': 'PG', 'SHOOTING GUARD': 'SG', 'SMALL FORWARD': 'SF', 'POWER FORWARD': 'PF', CENTER: 'C' };
const FREE_AGENTS = 'FREE AGENT';

/** A page's text, one line per line break, with its tags dropped and its character references decoded. */
function pageLines(html) {
  const named = { amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>' };
  return html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (entity, name) => named[name.toLowerCase()] ?? entity)
    .split('\n').map(line => line.replace(/\s+/g, ' ').trim());
}

/**
 * The NBA 2K12 launch ratings as The Real 2K Insider listed them on 27 September 2011, transcribed from 2K's ratings
 * video, read as data: under each team's nickname (`nicknames` maps it to the manifest's code) and position heading,
 * one line per player, "<2K12 overall> – <name> (<2K11 final>/<2K11 default>)". Returns the YEARS shape
 * `[{ n, o, p, t }]`, the free agents with `t: 'FA'`. Throws on a line it cannot read inside the list.
 */
export function parseInsiderRatings(html, nicknames) {
  const lines = pageLines(html);
  const first = lines.findIndex(line => /^2K12 rating - Player/.test(line));
  const last = lines.findIndex((line, i) => i > first && /^TOP 10 NBA 2K12/.test(line));
  if (first < 0 || last < 0) throw new Error('The 2K12 page has no ratings list');
  const players = [];
  let team = null, position = null;
  for (const line of lines.slice(first + 1, last)) {
    if (!line) continue;
    if (line === FREE_AGENTS || Object.hasOwn(nicknames, line)) { team = line === FREE_AGENTS ? 'FA' : nicknames[line]; position = null; continue; }
    if (Object.hasOwn(POSITION_HEADINGS, line)) { position = POSITION_HEADINGS[line]; continue; }
    // A player the video did not rate ("X - Chris Johnson (MISSING since April...)") is left out.
    if (/^X\s*[-–]/.test(line)) continue;
    // "47 – Tony Battie (C) (57/57)": a letter in brackets after the name is the blog's note, not the name. The 2K11
    // ratings in brackets may be NA, missing or mistyped ("(57/)", "(65/6500)"), or a rookie has none ("(ROOKIE)"); only
    // the 2K12 overall is read.
    const row = /^(\d{1,2})\s*[-–]\s*(.+?)(?: \([A-Z]\))? \((?:[\dNA]*\/[\dNA]*|ROOKIE)\)$/.exec(line);
    if (!row || !team || !position) throw new Error(`The 2K12 list has a line it cannot read: ${JSON.stringify(line)}`);
    players.push({ n: row[2], o: Number(row[1]), p: position, t: team });
  }
  const teams = new Set(players.map(p => p.t));
  const missing = Object.values(nicknames).filter(code => !teams.has(code));
  if (missing.length) throw new Error(`The 2K12 list has no players for ${missing.join(', ')}`);
  return players;
}

// ---------- the seasons before NBA 2K ----------

/** A name as two lists may spell it: no accents, case, dots or apostrophes, no closing Jr. or III; hyphens as spaces. */
export const nameKey = name => String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[.'’]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/ (?:jr|sr|ii|iii|iv)$/, '');

const decodeEntities = text => text.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, name) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' })[name]);

/**
 * A 2kratings.com MyNBA Eras page (https://www.2kratings.com/mynba-eras/<era>), read as data: under each team card's
 * title, one table row per player with his name, 2K's position and 2K's overall. `teams` maps each card's team name to
 * the manifest's code. Returns the YEARS shape `[{ n, o, p, t }]`; throws on a team it does not know, a card without
 * players or an overall that is not a whole number 1-99.
 */
export function parseErasPage(html, teams) {
  const cards = [...html.matchAll(/<span class="h5 card-title">([^<]*)<\/span>/g)].map(m => ({ team: decodeEntities(m[1]).trim(), at: m.index }));
  if (!cards.length) throw new Error('The 2kratings page has no team cards');
  const players = [];
  cards.forEach((card, i) => {
    if (!Object.hasOwn(teams, card.team)) throw new Error(`The 2kratings page has a team the manifest does not know: ${card.team}`);
    const body = html.slice(card.at, i + 1 < cards.length ? cards[i + 1].at : html.length);
    const rows = [...body.matchAll(/<span class="entry-font entry-font-narrow">([^<]*)<small class="entry-pos">([^<]*)<\/small><\/span><\/div><\/td><td>\s*<span data-order="([\d.]+)"[^>]*>(\d+)<\/span>/g)];
    if (!rows.length) throw new Error(`The 2kratings page lists no players for ${card.team}`);
    for (const [, name, position, order, shown] of rows) {
      const o = Number(shown);
      if (!Number.isInteger(o) || o < 1 || o > 99 || Number(order) !== o) throw new Error(`${card.team}: ${name} has overall ${order}`);
      players.push({ n: decodeEntities(name).replace(/\s+/g, ' ').trim(), o, p: position.trim(), t: teams[card.team] });
    }
  });
  const missing = [...new Set(Object.values(teams))].filter(code => !players.some(p => p.t === code));
  if (missing.length) throw new Error(`The 2kratings page has no card for ${missing.join(', ')}`);
  return players;
}

/**
 * A dBase III table (NBA Live 99's PLAYERS.DBF and TEAMS.DBF), read as data: its `fields` and `rows`, each row an
 * object of the fields' text, trimmed, rows marked deleted left out. Throws on anything but a dBase III file.
 */
export function readDbf(buffer) {
  if (buffer.length < 33 || buffer[0] !== 0x03) throw new Error('Not a dBase III table');
  const count = buffer.readUInt32LE(4), headerLength = buffer.readUInt16LE(8), recordLength = buffer.readUInt16LE(10);
  const fields = [];
  let offset = 1;
  for (let at = 32; buffer[at] !== 0x0d; at += 32) {
    if (at + 32 > headerLength) throw new Error('The dBase table\'s field list never ends');
    const length = buffer[at + 16];
    fields.push({ name: buffer.toString('latin1', at, at + 11).replace(/\0[\s\S]*$/, ''), type: String.fromCharCode(buffer[at + 11]), length, offset });
    offset += length;
  }
  if (offset !== recordLength || headerLength + count * recordLength > buffer.length) throw new Error('The dBase table\'s records do not fit its header');
  const rows = [];
  for (let r = 0; r < count; r++) {
    const start = headerLength + r * recordLength;
    if (buffer[start] === 0x2a) continue;
    rows.push(Object.fromEntries(fields.map(f => [f.name, buffer.toString('latin1', start + f.offset, start + f.offset + f.length).trim()])));
  }
  return { fields, rows };
}

// NBA Live 99's POSITION and POSITION2 codes; POSITION2 -1 is none.
const LIVE_POSITIONS = ['C', 'PF', 'SF', 'SG', 'PG'];

/**
 * NBA Live 99's players, read from its roster files (PLAYERS.DBF and TEAMS.DBF, readDbf's rows): each player's name
 * (FNAME NAME), EA's computed overall (OVERALLRTG, `raw`), position (POSITION/POSITION2) and team. `teams` maps each
 * TEAMS.DBF ABBREV to the manifest's code; `others` lists the teams that are no NBA club (free agents, All-Stars), whose
 * players are left out. Returns `[{ n, raw, p, t }]`; throws on a team or position it does not know.
 */
export function parseLive99(players, teams, { codes, others = [] }) {
  const teamOf = new Map();
  for (const team of teams) {
    if (Object.hasOwn(codes, team.ABBREV)) teamOf.set(team.TEAMNUM, codes[team.ABBREV]);
    else if (!others.includes(team.ABBREV)) throw new Error(`NBA Live 99 has a team the manifest does not know: ${team.ABBREV} (${team.CITYNAME} ${team.TEAMNAME})`);
  }
  const missing = Object.values(codes).filter(code => ![...teamOf.values()].includes(code));
  if (missing.length) throw new Error(`NBA Live 99 has no team for ${missing.join(', ')}`);
  const out = [];
  for (const row of players) {
    if (!teamOf.has(row.TEAM)) {
      if (!teams.some(team => team.TEAMNUM === row.TEAM)) throw new Error(`NBA Live 99: ${row.FNAME} ${row.NAME} plays for team ${row.TEAM}, which TEAMS.DBF does not list`);
      continue;
    }
    const first = LIVE_POSITIONS[Number(row.POSITION)], second = Number(row.POSITION2) < 0 ? null : LIVE_POSITIONS[Number(row.POSITION2)];
    const raw = Number(row.OVERALLRTG);
    if (!first || (second === undefined) || !/^-?\d+$/.test(row.POSITION2)) throw new Error(`NBA Live 99: ${row.FNAME} ${row.NAME} has position ${row.POSITION}/${row.POSITION2}`);
    if (!Number.isInteger(raw) || raw < 1 || raw > 99) throw new Error(`NBA Live 99: ${row.FNAME} ${row.NAME} has overall ${row.OVERALLRTG}`);
    out.push({ n: `${row.FNAME} ${row.NAME}`.replace(/\s+/g, ' ').trim(), raw, p: second ? `${first}/${second}` : first, t: teamOf.get(row.TEAM) });
  }
  return out;
}

/** A CSV file's rows, as arrays of fields; quoted fields may hold commas, quotes ("") and line breaks. */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/**
 * Basketball-Reference's player seasons, from Sumitro Datta's 'Player Totals.csv' (one row per player, season and team,
 * plus his total over several teams, team '2TM', '3TM'...): `[{ season, league, name, team, games, minutes }]`,
 * `season` the year it ends.
 */
export function readPlayerSeasons(csv) {
  const [head, ...rows] = parseCsv(csv);
  const at = Object.fromEntries(head.map((name, i) => [name, i]));
  for (const name of ['season', 'lg', 'player', 'team', 'g', 'mp']) if (!(name in at)) throw new Error(`Player Totals.csv has no ${name} column`);
  return rows.filter(row => row.length === head.length).map(row => ({ season: Number(row[at.season]), league: row[at.lg],
    name: row[at.player], team: row[at.team], games: Number(row[at.g]), minutes: Number(row[at.mp]) }));
}

const isTotal = team => /^(?:TOT|\dTM)$/.test(team);

/**
 * The real players of a source's rosters, by Basketball-Reference's seasons (`playerSeasons`, readPlayerSeasons' rows).
 * `rule: 'club'`: a player stays if he played for his own club in season `season` (`codes` maps a manifest code to
 * Basketball-Reference's where they differ), under his own name or the spelling `aliases` gives it (by name). `roster`
 * names, by '<code> <listed name>', the players a source lists by an initial ('M. Johnson'): each entry's `name` is the
 * real player the game shows, `bref` his name there if it differs; one who did not play for the club that season stays
 * only with the manifest's `note` saying he was on its roster, and only if Basketball-Reference has him in the NBA the
 * season before or after. `rule: 'league'`: a player stays if he played in the NBA in any season. Everyone else, a
 * made-up bench filler or a player who was not on that club, is left out. Returns `{ kept, leftOut, named }`, `kept`
 * with each player's real name; throws on an alias or roster entry that names no listed player or does not hold.
 */
export function realPlayers(players, playerSeasons, { season, rule, codes = {}, aliases = {}, roster = {} }) {
  if (!['club', 'league'].includes(rule)) throw new Error(`Unknown rule ${rule}`);
  const rows = playerSeasons.filter(row => row.league === 'NBA' && row.games > 0);
  const onClub = new Set(rows.filter(row => row.season === season && !isTotal(row.team)).map(row => `${nameKey(row.name)}|${row.team}`));
  const inLeague = new Set(rows.map(row => nameKey(row.name)));
  const near = new Set(rows.filter(row => Math.abs(row.season - season) === 1).map(row => nameKey(row.name)));
  for (const name of Object.keys(aliases)) {
    const listed = players.filter(p => p.n === name).length;
    if (listed !== 1) throw new Error(`The alias of ${name} matches ${listed} players`);
  }
  for (const key of Object.keys(roster)) if (!players.some(p => `${p.t} ${p.n}` === key)) throw new Error(`The roster entry ${key} names no listed player`);
  const kept = [], leftOut = [], named = [];
  for (const p of players) {
    const entry = roster[`${p.t} ${p.n}`];
    const real = entry ? entry.bref ?? entry.name : aliases[p.n] ?? p.n;
    const club = `${nameKey(real)}|${codes[p.t] ?? p.t}`;
    if (entry) {
      if (rule !== 'club') throw new Error(`${p.n}: roster entries are for rule 'club'`);
      const played = onClub.has(club);
      if (!played && !(entry.note && near.has(nameKey(real)))) {
        throw new Error(`${p.n} (${p.t}) is not ${real}: he did not play for the club in ${seasonOf(season)}, and the manifest shows no roster place or NBA seasons around it`);
      }
      kept.push({ ...p, n: entry.name });
      named.push(`${p.n} (${p.t}) is ${entry.name}${entry.bref ? ` (Basketball-Reference's ${entry.bref})` : ''}${played ? '' : `: did not play for the club in ${seasonOf(season)}; ${entry.note}`}`);
    } else if (rule === 'club' ? onClub.has(club) : inLeague.has(nameKey(real))) {
      kept.push(p);
      if (Object.hasOwn(aliases, p.n)) named.push(`${p.n} (${p.t}) is Basketball-Reference's ${aliases[p.n]}`);
    } else leftOut.push(p);
  }
  return { kept, leftOut, named };
}

/**
 * Why each left-out player is: a player Basketball-Reference has in the NBA that season under his initial and surname
 * (any club), or none, as `'R. Adams (ATL, PF 66)'`, `'C. Johnson (LAL, SG 70): Clay Johnson played for SEA'`.
 */
export function leftOutNotes(leftOut, playerSeasons, season, codes = {}) {
  const rows = playerSeasons.filter(row => row.league === 'NBA' && row.season === season && row.games > 0 && !isTotal(row.team));
  const back = Object.fromEntries(Object.entries(codes).map(([ours, theirs]) => [theirs, ours]));
  return leftOut.map(p => {
    const rating = p.raw ?? p.o;
    const [, initial, surname] = /^([A-Z])[A-Z.]*\.? (.+)$/.exec(p.n) ?? [];
    const same = rows.filter(row => (initial ? nameKey(row.name).startsWith(initial.toLowerCase()) && nameKey(row.name).endsWith(` ${nameKey(surname)}`)
      : nameKey(row.name) === nameKey(p.n)));
    const elsewhere = [...new Set(same.map(row => `${row.name} played for ${back[row.team] ?? row.team}`))];
    return `${p.n} (${p.t}, ${p.p} ${rating})${elsewhere.length ? `: ${elsewhere.join('; ')}` : ''}`;
  });
}

/**
 * The real players Basketball-Reference has playing at least `minutes` for a club in `season` whom a source does not
 * list at all (2K's eras leave out the players it has no licence for, and list opening night's rosters): `'PHI Andrew
 * Toney (2556 min)'`, by club and name.
 */
export function notListed(players, playerSeasons, season, { codes = {}, minutes = 1000, aliases = {}, roster = {} } = {}) {
  const listed = new Set(players.map(p => nameKey(roster[`${p.t} ${p.n}`]?.bref ?? roster[`${p.t} ${p.n}`]?.name ?? aliases[p.n] ?? p.n)));
  const back = Object.fromEntries(Object.entries(codes).map(([ours, theirs]) => [theirs, ours]));
  return playerSeasons.filter(row => row.league === 'NBA' && row.season === season && !isTotal(row.team) && row.minutes >= minutes
    && !listed.has(nameKey(row.name)))
    .map(row => ({ team: back[row.team] ?? row.team, name: row.name, minutes: row.minutes }))
    .sort((a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name))
    .map(row => `${row.team} ${row.name} (${row.minutes} min)`);
}

/** How far `map(raw)` falls from the other scale on `pairs`: mean absolute and root mean square error, and mean bias. */
export function scaleError(pairs, map) {
  const errors = pairs.map(([raw, other]) => map(raw) - other);
  const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;
  const two = v => Math.round(v * 100) / 100;
  return { players: pairs.length, meanAbsolute: two(mean(errors.map(Math.abs))), rootMeanSquare: two(Math.sqrt(mean(errors.map(e => e * e)))),
    bias: two(mean(errors)) };
}

/** The least-squares line through `pairs` ([x, y]): `{ intercept, slope, correlation }`. */
export function fitLine(pairs) {
  if (pairs.length < 2) throw new Error('A line needs at least two players');
  const xs = pairs.map(([x]) => x), ys = pairs.map(([, y]) => y);
  const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;
  const mx = mean(xs), my = mean(ys);
  const sxy = xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0), sxx = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  const syy = ys.reduce((sum, y) => sum + (y - my) ** 2, 0);
  if (!(sxx > 0) || !(syy > 0)) throw new Error('A line needs players rated differently');
  const slope = sxy / sxx;
  return { intercept: my - slope * mx, slope, correlation: sxy / Math.sqrt(sxx * syy) };
}

/**
 * A raw overall on the game's scale by the manifest's line, `{ intercept, slope }`: round(intercept + slope × raw),
 * worked in thousandths so that no float decides a rounding.
 */
export const onLine = ({ intercept, slope }) => raw => Math.round((Math.round(intercept * 1000) + Math.round(slope * 1000) * raw) / 1000);

/**
 * NBA Live 99's overalls on NBA 2K's scale: the players both NBA Live 99 (`players`, raw overalls) and NBA 2K (`others`,
 * 2K Archive's edition `scale.year`) rate, matched by name or the alias the season gives, each once, are fitted with one
 * straight line by least squares, and the manifest's `scale` must be that line (intercept to 0.01, slope to 0.001).
 * Every rating is then onLine(scale)(raw): one line, so no player passes another. Returns `{ map, table, check }`: the
 * map, every raw overall the rosters hold with its rating, and how the line does on the common players, beside the line
 * fitted on each half of them alone (checked on the other) and the raw overall plus 30.
 */
export function liveScale(players, others, scale, aliases = {}) {
  const count = list => list.reduce((map, key) => map.set(key, (map.get(key) ?? 0) + 1), new Map());
  const ours = count(players.map(p => nameKey(aliases[p.n] ?? p.n))), theirs = count(others.map(p => nameKey(p.n)));
  const rating = new Map(others.map(p => [nameKey(p.n), p.o]));
  const pairs = players.map(p => [nameKey(aliases[p.n] ?? p.n), p]).filter(([key]) => ours.get(key) === 1 && theirs.get(key) === 1)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, p]) => [p.raw, rating.get(key)]);
  const fit = fitLine(pairs);
  const shown = { intercept: Math.round(fit.intercept * 100) / 100, slope: Math.round(fit.slope * 1000) / 1000 };
  if (shown.intercept !== scale.intercept || shown.slope !== scale.slope) {
    throw new Error(`The line through the ${pairs.length} players both editions rate is ${shown.intercept} + ${shown.slope} × raw, not the manifest's ${scale.intercept} + ${scale.slope} × raw`);
  }
  if (!(scale.slope > 0)) throw new Error('The line must keep every player\'s order');
  const map = onLine(scale);
  const halves = [pairs.filter((_, i) => i % 2 === 0), pairs.filter((_, i) => i % 2 === 1)];
  const half = list => { const line = fitLine(list); return onLine(line); };
  const raws = [...new Set(players.map(p => p.raw))].sort((a, b) => a - b);
  return {
    map,
    table: Object.fromEntries(raws.map(raw => [raw, map(raw)])),
    check: {
      common: pairs.length,
      correlation: Math.round(fit.correlation * 1000) / 1000,
      line: scaleError(pairs, map),
      splitHalves: [scaleError(halves[1], half(halves[0])), scaleError(halves[0], half(halves[1]))],
      rawPlus30: { ...scaleError(pairs, raw => raw + 30), above99: raws.filter(raw => raw + 30 > 99).length },
    },
  };
}

/**
 * The manifest (scripts/data/nba-seasons.json), the arenas (scripts/data/nba-arenas.json) and the pinned page's whole
 * table, read from data-src/bball-2karchive/ (ignored) after checking it is the pinned copy. A season of the manifest's
 * `extra` without a `format` (NBA 2K12) comes from its own pinned page instead, in data-src/<folder>/; those with a
 * `format` are readSeasonSources'.
 */
export async function readArchive(root) {
  const manifest = JSON.parse(await readFile(path.join(root, 'scripts/data/nba-seasons.json'), 'utf8'));
  const arenas = JSON.parse(await readFile(path.join(root, 'scripts/data/nba-arenas.json'), 'utf8')).clubs;
  const years = extractYears((await pinnedFile(root, 'bball-2karchive', manifest.source)).toString('utf8'));
  const archived = {};
  for (const [year, source] of Object.entries(manifest.extra || {})) {
    if (source.format) continue;
    archived[year] = years[year] ?? [];
    years[year] = parseInsiderRatings((await pinnedFile(root, source.folder, source)).toString('utf8'), source.nicknames);
  }
  return { manifest, arenas, years, archived };
}

/** data-src/<folder>/<file>, after checking it is the copy `sha256` pins. */
async function pinnedFile(root, folder, source, file = source.file, sha256 = source.sha256) {
  const bytes = await readFile(path.join(root, 'data-src', folder, file));
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== sha256) throw new Error(`data-src/${folder}/${file} is not the pinned copy (SHA-256 ${actual}); save ${source.capture ?? source.url} there`);
  return bytes;
}

/**
 * The players of each season of the manifest's `extra` with a `format`, read from its pinned sources in data-src/:
 * `{ [year]: { players, rows, leftOut, named, notListed?, scale? } }`, `players` in the YEARS shape. 'mynba-eras' is a
 * 2kratings MyNBA Eras page (parseErasPage), checked club by club (realPlayers' rule 'club'), with the real players it
 * does not list (notListed); 'nba-live-dbf' NBA Live 99's PLAYERS.DBF and TEAMS.DBF (parseLive99), checked for real NBA
 * players (rule 'league'), its overalls put on NBA 2K's scale by the manifest's line (liveScale) against 2K Archive's
 * `years`. Basketball-Reference's seasons are the manifest's pinned `check`.
 */
export async function readSeasonSources(root, manifest, years) {
  const sources = {};
  let playerSeasons = null;
  for (const [year, source] of Object.entries(manifest.extra || {})) {
    if (!source.format) continue;
    playerSeasons ??= readPlayerSeasons((await pinnedFile(root, manifest.check.folder, manifest.check)).toString('utf8'));
    const options = { season: Number(year), rule: source.rule, codes: manifest.check.codes, aliases: source.aliases, roster: source.roster };
    if (source.format === 'mynba-eras') {
      const rows = parseErasPage((await pinnedFile(root, source.folder, source)).toString('utf8'), source.teams);
      const { kept, leftOut, named } = realPlayers(rows, playerSeasons, options);
      sources[year] = { players: kept, rows: rows.length, named, leftOut: leftOutNotes(leftOut, playerSeasons, Number(year), manifest.check.codes),
        notListed: notListed(rows, playerSeasons, Number(year), { ...options, minutes: manifest.check.rotation }) };
    } else if (source.format === 'nba-live-dbf') {
      for (const [file, sha256] of Object.entries(source.archive ?? {})) await pinnedFile(root, source.folder, source, file, sha256);
      const table = async name => readDbf(await pinnedFile(root, source.folder, source, source.files[name].file, source.files[name].sha256)).rows;
      const rows = parseLive99(await table('players'), await table('teams'), { codes: source.teams, others: source.others });
      const { kept, leftOut, named } = realPlayers(rows, playerSeasons, options);
      const scale = liveScale(kept, (years[String(source.scale.year)] || []).filter(p => p.t !== 'FA'), source.scale, source.aliases);
      sources[year] = { players: kept.map(p => ({ n: p.n, o: scale.map(p.raw), p: p.p, t: p.t, raw: p.raw })), rows: rows.length, named,
        leftOut: leftOut.map(p => `${p.n} (${p.t}, ${p.p} ${p.raw})`), scale };
    } else throw new Error(`Unknown source format ${source.format} for ${year}`);
  }
  return sources;
}

/** How many of a season's players another list rates the same, on the same team: `{ shared, same, differ: [...] }`. */
export function agreement(players, others) {
  const byName = new Map(others.map(p => [`${p.t} ${p.n}`, p]));
  const differ = [];
  let shared = 0;
  for (const p of players) {
    const other = byName.get(`${p.t} ${p.n}`);
    if (!other) continue;
    shared++;
    if (other.o !== p.o) differ.push(`${p.n} (${p.t}) ${p.o}, 2K Archive ${other.o}`);
  }
  return { shared, same: shared - differ.length, differ };
}

/**
 * The teams of season `year` from the manifest (scripts/data/nba-seasons.json), as `{ code, id, name, city, arena,
 * home }`. A team that kept its name and city takes its city and arena from `arenas` (scripts/data/nba-arenas.json,
 * by club id); one that has moved since names its own.
 */
export function teamsOf(manifest, year, arenas) {
  const teams = [];
  for (const [code, eras] of Object.entries(manifest.teams)) {
    const era = eras.find(e => (e.from ?? -Infinity) <= year && year <= (e.to ?? Infinity));
    if (!era) continue;
    const here = era.home ? era : arenas[era.id];
    if (!here) throw new Error(`No arena for ${era.name} in ${year}`);
    teams.push({ code, id: era.id, name: era.name, city: here.city, arena: here.arena, home: here.home });
  }
  return teams;
}

/** The era map season `year` plays on. */
export function mapOf(manifest, year) {
  const map = manifest.maps.find(m => m.seasons.includes(year));
  if (!map) throw new Error(`No map for the season ending ${year}`);
  return map.id;
}

/** 'SF/PF' → ['SF', 'PF']; a second position that is not the first's neighbour is dropped, as the game allows. */
export function positionsOf(listed) {
  const [first, second] = String(listed).split('/');
  if (!POSITIONS.includes(first)) return null;
  if (second == null || !POSITIONS.includes(second) || Math.abs(POSITIONS.indexOf(first) - POSITIONS.indexOf(second)) !== 1) return [first];
  return [first, second];
}

/**
 * A pool's best five, the strongest lineup its positions allow (build-clubs' startingFive), and any of them the lineup
 * plays out of position, as 'Clark Kellogg (SF) at PF'.
 */
function startingFive(pool) {
  const byRating = pool.slice().sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
  const { starters } = selectLineup({ sport: 'basketball', squad: byRating });
  return {
    five: starters.map(starter => byRating[starter.originalIndex]).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)),
    offPosition: starters.filter(starter => starter.outOfPosition)
      .map(starter => `${byRating[starter.originalIndex].name} (${byRating[starter.originalIndex].positions.join('/')}) at ${starter.assignedPos}`),
  };
}

/**
 * The clubs of season `year`, strongest first, each with its best five as `[name, 'PG/SG', rating]`, as both the
 * season files and the built-in clubs (scripts/build-clubs.mjs) hold them. `years` is the page's whole table (a player
 * whose position is blank takes the one 2K gave him in the nearest edition, earlier first); `builtIn` are the game's
 * NBA clubs, whose codes and colours a club that kept its id keeps. Returns `{ clubs, rows, filled, dropped, narrowed,
 * outOfPosition, warnings }`; throws when the edition's teams are not the manifest's.
 */
export function nbaSeasonClubs(years, year, manifest, { arenas, builtIn = [] }) {
  const warnings = [];
  const players = years[String(year)];
  const label = labelOf(manifest, year);
  if (!Array.isArray(players)) throw new Error(`2K Archive has no ${label}`);
  const teams = teamsOf(manifest, year, arenas);
  const byCode = new Map(teams.map(team => [team.code, team]));
  const codes = new Set(players.map(p => p.t).filter(code => code !== 'FA'));
  const unknown = [...codes].filter(code => !byCode.has(code));
  const absent = teams.filter(team => !codes.has(team.code)).map(team => team.code);
  if (unknown.length || absent.length) throw new Error(`${label}: teams ${unknown.join(', ') || 'none'} are not the manifest's; missing ${absent.join(', ') || 'none'}`);

  // A blank position takes the player's own from the nearest edition that lists him.
  const nearest = name => {
    for (let d = 1; d <= 30; d++) {
      for (const other of [year - d, year + d]) {
        const listed = (years[String(other)] || []).find(p => p.n === name && positionsOf(p.p));
        if (listed) return { positions: positionsOf(listed.p), from: other };
      }
    }
    return null;
  };
  const filled = [], dropped = [], narrowed = [];
  const pools = new Map(teams.map(team => [team.code, []]));
  for (const p of players) {
    if (p.t === 'FA') continue;
    if (!Number.isInteger(p.o) || p.o < 1 || p.o > 99 || typeof p.n !== 'string' || !p.n.trim()) {
      throw new Error(`${label}: player ${JSON.stringify(p)} has no name or a rating outside 1-99`);
    }
    let positions = positionsOf(p.p);
    if (!positions && p.p) throw new Error(`${label}: ${p.n} has position ${JSON.stringify(p.p)}`);
    if (!positions) {
      const near = nearest(p.n);
      if (!near) { dropped.push(p.n); continue; }
      positions = near.positions;
      filled.push(`${p.n} ${positions.join('/')} (${editionOf(near.from)})`);
    } else if (String(p.p).includes('/') && positions.length === 1) narrowed.push(`${p.n} ${p.p}`);
    pools.get(p.t).push({ name: p.n.trim(), pos: positions[0], positions, rating: p.o });
  }

  const known = new Map(builtIn.map(club => [club.id, club]));
  const taken = new Set(teams.filter(team => known.has(team.id)).map(team => known.get(team.id).code));
  const outOfPosition = [];
  const clubs = teams.map(team => {
    const { five: squad, offPosition } = startingFive(pools.get(team.code));
    if (squad.length < FIVE) throw new Error(`${label}: ${team.name} has ${squad.length} players`);
    outOfPosition.push(...offPosition.map(note => `${team.name}: ${note}`));
    const club = known.get(team.id);
    // The BAA's clubs are the NBA's history, in its league; the ABA's are in their own.
    return { id: team.id, name: team.name, code: club ? club.code : makeCode(team.name, taken), league: manifest.league ?? 'NBA', country: '840',
      col: club ? club.col : colourFor(team.id), str: Math.round(squad.reduce((sum, p) => sum + p.rating, 0) / squad.length),
      squad: squad.map(p => [p.name, p.positions.join('/'), p.rating]) };
  }).sort((a, b) => b.str - a.str || a.name.localeCompare(b.name));
  if (dropped.length) warnings.push(`${dropped.length} players with no position in any edition were left out`);
  return { clubs, rows: players.length, filled, dropped, narrowed, outOfPosition: outOfPosition.sort(), warnings };
}

/**
 * Build season `year` (nbaSeasonClubs' clubs, in the data set format). A season of the manifest's `extra` takes its
 * id, label, edition, provider and compiler from there; `source` is readSeasonSources' account of it, for the audit
 * (rows read, players left out and named, real players its rosters lack, NBA Live 99's line). Returns
 * `{ doc, text, audit, warnings }`.
 */
export function buildNbaSeason(years, year, manifest, { arenas, builtIn = [], archived = {}, source = null }) {
  const { clubs, rows, filled, dropped, narrowed, outOfPosition, warnings } = nbaSeasonClubs(years, year, manifest, { arenas, builtIn });
  // A season of the manifest's `extra` credits its own compiler (NBA 2K12: The Real 2K Insider), and one from another
  // game names its own id, label, edition and maker. A computed season credits Basketball-Reference and the copy of its
  // tables it was computed from.
  const extra = manifest.extra?.[String(year)];
  const computed = !extra && isComputed(manifest, year) ? manifest.computed : null;
  const compiled = extra ?? computed ?? manifest.source;
  const edition = extra?.edition ?? (computed ? `${seasonOf(year)} ${leagueOf(manifest, year)} regular season` : editionOf(year));
  // Another game's overalls put on NBA 2K's scale (NBA Live 99's) say so, with the line; a computed season says how.
  const scale = extra?.scale;
  const conversion = scale ? { conversion: `round(${scale.intercept} + ${scale.slope} * raw): the least-squares line of ${scale.edition}'s overall `
    + `(${seasonOf(scale.year)}) on ${edition}'s, through the players both rate` }
    : computed ? { method: 'computed', conversion: source?.conversion ?? computedConversion(computed, source?.move) } : {};
  const doc = { format: 1, kind: 'nba2k', id: setIdOf(manifest, year), version: '', year, season: seasonOf(year), label: labelOf(manifest, year), local: false,
    source: { provider: extra?.provider ?? computed?.provider ?? '2K Sports', edition, compiler: compiled.name, url: compiled.url, rawScale: 99, ...conversion },
    map: mapOf(manifest, year), clubs, coverage: { players: clubs.length * FIVE, clubs: clubs.length } };
  doc.version = `${doc.id}-${contentHash(doc)}`;
  const checked = archived[String(year)] ? { checkedAgainst2KArchive: agreement(years[String(year)], archived[String(year)]) } : {};
  const teams = teamsOf(manifest, year, arenas);
  // A computed season's clubs before their move, for the audit's comparison.
  const unmoved = source?.computed && source.ranked ? nbaSeasonClubs({ [year]: source.ranked }, year, manifest, { arenas, builtIn }).clubs : null;
  const told = !source ? {} : source.computed ? computedAudit(source, clubs, doc, teams, unmoved) : sourceAudit(source, clubs, doc, teams);
  const audit = { id: doc.id, version: doc.version, edition, rows, map: doc.map, clubs: clubs.length,
    filledPositions: filled, droppedNoPosition: dropped, narrowedPositions: narrowed.length, ...checked,
    ...(outOfPosition.length ? { outOfPosition } : {}), ...told, warnings };
  return { doc, text: serializeFootballSet(doc), audit, warnings };
}

/**
 * What the audit says of a season from another source: its rows, the players it names, leaves out or lacks, and for
 * NBA Live 99 its line, with each five's raw overalls beside their ratings.
 */
function sourceAudit(source, clubs, doc, teams) {
  const codeOf = new Map(teams.map(team => [team.id, team.code]));
  const raw = new Map(source.players.filter(p => p.raw != null).map(p => [`${p.t}|${p.n}`, p.raw]));
  const rawOf = (club, name) => {
    const value = raw.get(`${codeOf.get(club.id)}|${name}`);
    if (value == null) throw new Error(`${club.name}: no raw overall for ${name}`);
    return value;
  };
  return {
    label: doc.label,
    sourceRows: source.rows,
    kept: source.players.length,
    named: source.named,
    leftOut: source.leftOut,
    ...(source.notListed ? { notListed: source.notListed } : {}),
    ...(source.scale ? {
      scale: { table: source.scale.table, check: source.scale.check,
        fives: clubs.map(club => `${club.name}: ${club.squad.map(([name, , rating]) => `${name} ${rawOf(club, name)}→${rating}`).join(', ')}`) },
    } : {}),
  };
}

// ---------- the seasons no game rated: computed from Basketball-Reference's player seasons ----------

/**
 * The score's inputs, in the order of the manifest's coefficients: four production rates (PER, points, assists and
 * defensive win shares a game), the selection (`share`, his share of his club's minutes) and two season honours.
 */
export const SCORE_INPUTS = Object.freeze(['per', 'ppg', 'apg', 'dws', 'share', 'allStar', 'allNba']);
const INPUT_NAMES = { per: 'PER', ppg: 'PPG', apg: 'APG', dws: 'DWS/G', share: 'minutes share', allStar: 'All-Star', allNba: 'All-NBA' };
const number = value => (value === '' || value === 'NA' || value == null ? null : Number(value));
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const average = values => values.reduce((sum, v) => sum + v, 0) / values.length;

/** A CSV table's rows as objects by its header (parseCsv), after checking it has every column of `required`. */
export function readTable(text, required = [], name = 'The table') {
  const [head = [], ...rows] = parseCsv(text);
  const missing = required.filter(column => !head.includes(column));
  if (missing.length) throw new Error(`${name} has no ${missing.join(', ')} column`);
  return rows.filter(row => row.length === head.length).map(row => Object.fromEntries(head.map((column, i) => [column, row[i]])));
}

/**
 * Basketball-Reference's NBA player seasons, read as data from Sumitro Datta's tables (`advanced`: Advanced.csv,
 * `totals`: Player Totals.csv, `allStar`: All-Star Selections.csv, `endOfSeason`: End of Season Teams.csv): one record
 * per player and season, in the tables' order (newest season first). A player who played for several clubs has a row
 * per club and a total row ('2TM', '3TM'...): his record is the total, `stints` each club in the order he played for
 * it, and `team` the club he played the most minutes for (then the most games, then the earlier). `allStar` is 1 if
 * he was picked for the All-Star Game, `allNba` the points `allNbaPoints` gives his All-NBA team ({ '1st': 3, ... }).
 * `leagues` are the leagues read (Basketball-Reference's `lg`: the NBA, the BAA it was before 1949/50, the ABA), each
 * with its own All-Star Game and All-League teams (All-NBA, All-BAA, All-ABA); `league` is a record's. The NBA alone
 * unless named. A season before 1951/52 has no minutes (nor PER or WS/48): `minutes` is null and each stint's 0.
 */
export function brefPlayerSeasons({ advanced, totals, allStar, endOfSeason }, allNbaPoints, { leagues = ['NBA'] } = {}) {
  const read = new Set(leagues);
  const rows = readTable(advanced, ['season', 'lg', 'player', 'player_id', 'team', 'pos', 'g', 'mp', 'per', 'dws', 'ws_48'], 'Advanced.csv')
    .filter(row => read.has(row.lg));
  const lines = new Map(readTable(totals, ['season', 'lg', 'player_id', 'team', 'pts', 'trb', 'ast'], 'Player Totals.csv')
    .filter(row => read.has(row.lg)).map(row => [`${row.season}|${row.player_id}|${row.team}`, row]));
  const stars = new Set(readTable(allStar, ['season', 'lg', 'player_id'], 'All-Star Selections.csv')
    .filter(row => read.has(row.lg)).map(row => `${row.season}|${row.player_id}`));
  const allNba = new Map();
  for (const row of readTable(endOfSeason, ['season', 'lg', 'type', 'number_tm', 'player_id'], 'End of Season Teams.csv')) {
    if (!read.has(row.lg) || row.type !== `All-${row.lg}`) continue;
    if (!Object.hasOwn(allNbaPoints, row.number_tm)) throw new Error(`End of Season Teams.csv: an All-NBA team "${row.number_tm}"`);
    const key = `${row.season}|${row.player_id}`;
    allNba.set(key, Math.max(allNba.get(key) ?? 0, allNbaPoints[row.number_tm]));
  }
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.season}|${row.player_id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups].map(([key, list]) => {
    const totalRows = list.filter(row => isTotal(row.team));
    if (totalRows.length > 1 || (list.length > 1 && totalRows.length !== 1)) throw new Error(`Advanced.csv: ${key} has ${totalRows.length} total rows`);
    const whole = totalRows[0] ?? list[0];
    const stints = list.filter(row => !isTotal(row.team)).map(row => ({ team: row.team, minutes: number(row.mp) ?? 0, games: number(row.g) ?? 0 }));
    const main = stints.reduce((best, s) => (!best || s.minutes > best.minutes || (s.minutes === best.minutes && s.games > best.games) ? s : best), null);
    const line = lines.get(`${whole.season}|${whole.player_id}|${whole.team}`);
    return { season: Number(whole.season), league: whole.lg, id: whole.player_id, name: whole.player.trim(), pos: POSITIONS.includes(whole.pos) ? whole.pos : null,
      team: main.team, stints, games: number(whole.g), minutes: number(whole.mp), per: number(whole.per), ws48: number(whole.ws_48),
      dws: number(whole.dws), points: line ? number(line.pts) : null, rebounds: line ? number(line.trb) : null, assists: line ? number(line.ast) : null,
      allStar: stars.has(key) ? 1 : 0, allNba: allNba.get(key) ?? 0 };
  });
}

/**
 * Each club's games a season, from Basketball-Reference's team summaries (`[{ season, abbreviation, w, l }]`, readTable's
 * rows of Team Summaries.csv, its League Average row left out): a Map '<season>|<team>' → wins plus losses. A club that
 * folded during a season Basketball-Reference keeps no record for (the Baltimore Bullets of 1954/55: 'NA') takes the
 * most games any of its players played for it, when `records` (brefPlayerSeasons') are given.
 */
export function clubGamesOf(summaries, records = []) {
  const games = new Map(summaries.filter(row => row.team !== 'League Average' && Number.isFinite(Number(row.w) + Number(row.l)))
    .map(row => [`${row.season}|${row.abbreviation}`, Number(row.w) + Number(row.l)]));
  const unrecorded = new Set(summaries.filter(row => row.team !== 'League Average' && !games.has(`${row.season}|${row.abbreviation}`))
    .map(row => `${row.season}|${row.abbreviation}`));
  for (const record of records) {
    for (const stint of record.stints) {
      const key = `${record.season}|${stint.team}`;
      if (unrecorded.has(key)) games.set(key, Math.max(games.get(key) ?? 0, stint.games));
    }
  }
  return games;
}

/**
 * The score's production rates: each a player season's events over its exposure (a brefPlayerSeasons record), null
 * when the season lacks them. PER is a rate a minute played; points, assists and defensive win shares are rates a game.
 */
const RATES = Object.freeze({
  per: record => (record.minutes > 0 && record.per != null ? { exposure: record.minutes, events: record.per * record.minutes } : null),
  ppg: record => (record.games > 0 && record.points != null ? { exposure: record.games, events: record.points } : null),
  apg: record => (record.games > 0 && record.assists != null ? { exposure: record.games, events: record.assists } : null),
  dws: record => (record.games > 0 && record.dws != null ? { exposure: record.games, events: record.dws } : null),
});
const MINUTES_A_GAME = 48;
// The fewest regulars a rate's reliability is measured on between two seasons (valueInputs).
const MIN_REGULARS = 20;
// Basketball-Reference's leagues of the NBA's own history: the BAA of 1946/47 to 1948/49, then the NBA.
export const NBA_LEAGUES = Object.freeze(['BAA', 'NBA']);

/**
 * Every player season's score inputs, by the design doc's step 3 (docs/design/computed-ratings.md, "Each player's
 * value"), over `records` (brefPlayerSeasons'), `clubGames` (clubGamesOf) and the window's weights `window` (the season
 * itself first, then the seasons before it; a season he did not play adds nothing):
 * - each production rate pooled over the window (Σ weight × events ÷ Σ weight × exposure, so a season of few games
 *   counts for little) and shrunk toward the season's replacement level by a prior measured from the data: p̂ =
 *   (Σ w·events + k·r₀) ÷ (Σ w·exposure + k);
 * - the replacement level r₀ is the pooled rate of the quarter of the season's players with the least exposure
 *   (`replacementRate`);
 * - the prior k = n̄(1 − rel) ÷ rel (`priorFromReliability`), rel the rate's rank correlation between the season and
 *   the one before among the players with a quarter of each season's games in both, n̄ their mean exposure in the
 *   season; it is one season's evidence, so it counts at the season's own weight (× window[0]): a player with the season
 *   alone is shrunk as exactly one season's record;
 * - `share`, the selection: his minutes over his club's (48 a game), pooled over the window, not shrunk;
 * - All-Star (1 if picked) and All-NBA (the manifest's points), the season's own.
 * `inputs` are the inputs taken (SCORE_INPUTS unless named; the early score's leave out what the seasons before 1951/52
 * did not keep). A season whose rate cannot be measured against the season before (a league's first season, or one
 * before it that did not keep the rate: no minutes, so no PER, before 1951/52), on fewer than MIN_REGULARS players,
 * measures it against the season after instead (`against`).
 * Returns `{ inputsOf(record), priorsOf(season) }`: a record's inputs by `inputs`, null when its own season lacks a
 * rate; a season's `{ [rate]: { replacement, prior, reliability, typical, regulars, against? } }`.
 */
export function valueInputs(records, { window, clubGames, inputs: taken = SCORE_INPUTS }) {
  if (!Array.isArray(window) || !window.length || window.some(weight => !(weight > 0))) throw new Error('The window needs positive weights');
  const rates = Object.entries(RATES).filter(([name]) => taken.includes(name));
  const byId = new Map(), bySeason = new Map(), length = new Map();
  for (const record of records) {
    if (!byId.has(record.id)) byId.set(record.id, new Map());
    byId.get(record.id).set(record.season, record);
    if (!bySeason.has(record.season)) bySeason.set(record.season, []);
    bySeason.get(record.season).push(record);
  }
  for (const [key, games] of clubGames) {
    const season = Number(key.split('|')[0]);
    length.set(season, Math.max(length.get(season) ?? 0, games));
  }
  const windowOf = record => window.map((_, back) => byId.get(record.id).get(record.season - back) ?? null);
  const pooledOf = (seasons, rate) => pooled(seasons.map(record => (record ? rate(record) : null)), window);
  const clubMinutes = record => {
    const games = clubGames.get(`${record.season}|${record.team}`);
    if (!(games > 0)) throw new Error(`${record.season}: no games for ${record.team}`);
    return MINUTES_A_GAME * games;
  };
  const selection = record => (record.minutes != null ? { exposure: clubMinutes(record), events: record.minutes } : null);
  const priors = new Map();
  const priorsOf = season => {
    if (priors.has(season)) return priors.get(season);
    const players = (bySeason.get(season) ?? []).filter(record => record.games > 0);
    if (!players.length || !length.has(season)) throw new Error(`No players or schedule to measure ${season}'s priors`);
    const regular = (record, year) => record.games >= length.get(year) / 4;
    // The pairs of a rate between the season and another (`other`, the season before or after): each player's rate in
    // both, his own season's first, and his exposure in the season.
    const pairsWith = (rate, other) => {
      const latest = [], before = [], exposure = [];
      if (!length.has(other)) return { latest, before, exposure };
      for (const record of players) {
        const then = byId.get(record.id).get(other);
        const now = rate(record), was = then ? rate(then) : null;
        if (!now || !was || !regular(record, season) || !regular(then, other)) continue;
        const [later, earlier] = other < season ? [now, was] : [was, now];
        latest.push(later.events / later.exposure);
        before.push(earlier.events / earlier.exposure);
        exposure.push(now.exposure);
      }
      return { latest, before, exposure };
    };
    const measured = {};
    for (const [name, rate] of rates) {
      let pairs = pairsWith(rate, season - 1), against = null;
      if (pairs.latest.length < MIN_REGULARS) {
        pairs = pairsWith(rate, season + 1);
        against = season + 1;
        if (pairs.latest.length < MIN_REGULARS) throw new Error(`${season}: too few regulars to measure ${name}'s reliability`);
      }
      const { latest, before, exposure } = pairs;
      const reliability = seasonReliability(latest, before);
      const typical = mean(exposure);
      measured[name] = { replacement: replacementRate(players.map(record => pooledOf(windowOf(record), rate))),
        prior: priorFromReliability(reliability, typical) * window[0], reliability, typical, regulars: latest.length,
        ...(against ? { against } : {}) };
    }
    priors.set(season, measured);
    return measured;
  };
  const inputsOf = record => {
    if (!(record.games > 0) || rates.some(([, rate]) => !rate(record)) || (taken.includes('share') && !selection(record))) return null;
    const seasons = windowOf(record), measured = priorsOf(record.season);
    const inputs = {};
    for (const [name, rate] of rates) inputs[name] = shrunkRate(pooledOf(seasons, rate), measured[name].prior, measured[name].replacement);
    const share = taken.includes('share') ? pooledOf(seasons, selection) : null;
    return Object.fromEntries(taken.map(name => [name, name === 'share' ? share.x / share.n
      : name === 'allStar' ? record.allStar : name === 'allNba' ? record.allNba : inputs[name]]));
  };
  return { inputsOf, priorsOf };
}

/**
 * The manifest's score (`{ intercept, coefficients }`) of a player's inputs, summed in its inputs' order (SCORE_INPUTS,
 * or the early score's `inputs`).
 */
export const scoreOf = ({ intercept, coefficients, inputs = SCORE_INPUTS }) => values => inputs.reduce((sum, name) => sum + coefficients[name] * values[name], intercept);

/**
 * The least-squares coefficients of `targets` on `rows` (each row starting with 1 for the intercept): the normal
 * equations, solved by Gauss-Jordan elimination with partial pivoting, every sum in the rows' order.
 */
export function leastSquares(rows, targets) {
  if (!rows.length || rows.length !== targets.length) throw new Error('Least squares needs one target per row');
  const p = rows[0].length;
  const A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < p; j++) {
      b[j] += rows[i][j] * targets[i];
      for (let k = 0; k < p; k++) A[j][k] += rows[i][j] * rows[i][k];
    }
  }
  for (let c = 0; c < p; c++) {
    let pivot = c;
    for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[pivot][c])) pivot = r;
    [A[c], A[pivot]] = [A[pivot], A[c]];
    [b[c], b[pivot]] = [b[pivot], b[c]];
    if (!(Math.abs(A[c][c]) > 0)) throw new Error('Least squares: the inputs are not independent');
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < p; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, j) => v / A[j][j]);
}

/**
 * The pairs the score is fitted on: every player an NBA 2K edition of `editions` ([first, last], from 2K Archive's
 * whole table `years`) rates, his overall as a z-score within the edition (the sample's mean and standard deviation),
 * beside his Basketball-Reference season `lag` seasons before: 2K rates a season's players from the season before. He
 * is matched by name in that season, and by club too where two players share his name; one who is not matched, or
 * whose season lacks an input (`inputsOf` null), is left out. Pairs run edition by edition, in the table's order.
 */
export function trainingPairs(years, records, { editions: [first, last], lag }, inputsOf) {
  const bySeason = new Map();
  for (const record of records) {
    if (!bySeason.has(record.season)) bySeason.set(record.season, new Map());
    const names = bySeason.get(record.season), key = nameKey(record.name);
    if (!names.has(key)) names.set(key, []);
    names.get(key).push(record);
  }
  const pairs = [];
  for (let edition = first; edition <= last; edition++) {
    const list = (years[String(edition)] || []).filter(p => Number.isInteger(p.o));
    if (list.length < 2) throw new Error(`2K Archive has no ${editionOf(edition)} to fit the score on`);
    const mean = average(list.map(p => p.o));
    const sd = Math.sqrt(list.reduce((sum, p) => sum + (p.o - mean) ** 2, 0) / (list.length - 1));
    const names = bySeason.get(edition - lag) ?? new Map();
    for (const p of list) {
      const candidates = names.get(nameKey(p.n)) ?? [];
      const record = candidates.length === 1 ? candidates[0] : candidates.find(r => r.stints.some(s => s.team === p.t));
      const inputs = record && inputsOf(record);
      if (inputs) pairs.push({ edition, rating: p.o, z: (p.o - mean) / sd, inputs, record });
    }
  }
  return pairs;
}

/** Ranks from 1, lowest first, tied values sharing their mean rank. */
function meanRanks(values) {
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const ranks = new Array(values.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    for (let k = i; k <= j; k++) ranks[order[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return ranks;
}
/** Pearson's correlation of two lists. */
export function correlation(xs, ys) {
  const mx = average(xs), my = average(ys);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}
/** Spearman's rank correlation of two lists. */
export const rankCorrelation = (xs, ys) => correlation(meanRanks(xs), meanRanks(ys));
const two = v => Math.round(v * 100) / 100;
const three = v => Math.round(v * 1000) / 1000;

/**
 * Fit the score again on the training pairs and check it is the manifest's `score`, every coefficient to six
 * significant figures, as NBA Live 99's line is checked (liveScale): the ratings use the manifest's coefficients, so a
 * later copy of a source cannot move them unseen. Returns how the fit does on its pairs. The early score (one with its
 * own `inputs`, fewer than SCORE_INPUTS) is checked the same way, on the same pairs' inputs it takes.
 */
export function checkScore(pairs, score) {
  const names = Object.keys(score.coefficients), taken = score.inputs ?? SCORE_INPUTS;
  if (names.join() !== taken.join() || taken.some(name => !SCORE_INPUTS.includes(name))) {
    throw new Error(`The score's inputs must be ${taken.join(', ')}, in that order, each one of ${SCORE_INPUTS.join(', ')}`);
  }
  const beta = leastSquares(pairs.map(pair => [1, ...taken.map(name => pair.inputs[name])]), pairs.map(pair => pair.z));
  const fitted = [['intercept', beta[0], score.intercept], ...taken.map((name, i) => [name, beta[i + 1], score.coefficients[name]])];
  const differ = fitted.filter(([, value, fixed]) => Number(value.toPrecision(6)) !== fixed);
  if (differ.length) {
    throw new Error(`The score fitted on the ${pairs.length} pairs is not the manifest's: ${differ.map(([name, value, fixed]) => `${name} ${Number(value.toPrecision(6))}, not ${fixed}`).join('; ')}`);
  }
  const predicted = pairs.map(pair => scoreOf(score)(pair.inputs)), z = pairs.map(pair => pair.z);
  return { pairs: pairs.length, editions: new Set(pairs.map(pair => pair.edition)).size,
    coefficients: Object.fromEntries(fitted.map(([name, value]) => [name, Number(value.toPrecision(6))])),
    correlation: three(correlation(predicted, z)), rankCorrelation: three(rankCorrelation(predicted, z)),
    leaveOneEditionOut: leaveOneEditionOut(pairs, taken) };
}

/**
 * How the score does on an edition it was not fitted on: for each edition of the pairs, the score fitted on every
 * other edition's pairs predicts this one's, and Spearman's correlation of the prediction with 2K's overall (Pearson's
 * with its z-score) is taken within the edition. → `{ editions, rankCorrelation, correlation, weakest }`, the means over
 * the editions and the three weakest by rank.
 */
export function leaveOneEditionOut(pairs, inputs = SCORE_INPUTS) {
  const row = pair => [1, ...inputs.map(name => pair.inputs[name])];
  const editions = [...new Set(pairs.map(pair => pair.edition))].sort((a, b) => a - b);
  const each = editions.map(edition => {
    const fit = pairs.filter(pair => pair.edition !== edition), held = pairs.filter(pair => pair.edition === edition);
    const beta = leastSquares(fit.map(row), fit.map(pair => pair.z));
    const predicted = held.map(pair => row(pair).reduce((sum, x, j) => sum + x * beta[j], 0));
    return { edition, rankCorrelation: rankCorrelation(predicted, held.map(pair => pair.rating)), correlation: correlation(predicted, held.map(pair => pair.z)) };
  });
  return { editions: each.length, rankCorrelation: three(average(each.map(e => e.rankCorrelation))), correlation: three(average(each.map(e => e.correlation))),
    weakest: each.slice().sort((a, b) => a.rankCorrelation - b.rankCorrelation).slice(0, 3)
      .map(e => `${editionOf(e.edition)} (${seasonOf(e.edition)}) ${two(e.rankCorrelation)}`) };
}

/** The ratings a computed season goes onto: an edition's ratings of each club's `perClub` best (free agents aside), lowest first. */
export function ratingSpread(players, perClub) {
  const byTeam = new Map();
  for (const p of players) {
    if (p.t === 'FA' || !Number.isInteger(p.o)) continue;
    if (!byTeam.has(p.t)) byTeam.set(p.t, []);
    byTeam.get(p.t).push(p.o);
  }
  const spread = [...byTeam.keys()].sort().flatMap(team => byTeam.get(team).sort((a, b) => b - a).slice(0, perClub)).sort((a, b) => a - b);
  if (!spread.length) throw new Error('The spread has no ratings');
  return spread;
}

/**
 * Check a spread against the manifest's `counts` (how many of its ratings are each rating), as the score is checked:
 * a later copy of the page whose ratings moved stops the build rather than moving every computed season.
 */
export function checkSpread(spread, counts) {
  const found = {};
  for (const rating of spread) found[rating] = (found[rating] ?? 0) + 1;
  const ratings = [...new Set([...Object.keys(found), ...Object.keys(counts ?? {})])].sort((a, b) => a - b);
  const differ = ratings.filter(rating => (found[rating] ?? 0) !== (counts?.[rating] ?? 0));
  if (differ.length) {
    throw new Error(`The spread's ratings are not the manifest's: ${differ.map(rating => `${found[rating] ?? 0} rated ${rating}, not ${counts?.[rating] ?? 0}`).join('; ')}`);
  }
  return spread;
}

/** A spread's ratings at quantiles 0, 5%, 25%, 50%, 75%, 95% and 1. */
export const spreadQuantiles = spread => Object.fromEntries([0, 0.05, 0.25, 0.5, 0.75, 0.95, 1]
  .map(q => [q, spread[Math.min(spread.length - 1, Math.floor(q * spread.length))]]));

/**
 * A computed season's ratings. Each club's `roster` players with the most minutes are its own (a traded player counts
 * once, for his `team`; equal minutes go by player id), each is scored (`inputsOf`, `scoreFor`), and the league is
 * ranked by score, lowest first, scores worked in millionths and ties going by player id. The player at rank quantile
 * q = (rank - 0.5) / N takes the `spread`'s rating at q (spread[floor(q × length)]): no player passes another, and the
 * season has the spread's shape. A player whose season lacks an input is left out (`unscored`). Returns
 * `{ rated: [{ record, inputs, score, rating }], unscored }`, rated in club and minutes order.
 */
export function rateComputedSeason(records, season, { roster, inputsOf, scoreFor, spread }) {
  const clubs = new Map();
  for (const record of records) {
    if (record.season !== season) continue;
    if (!clubs.has(record.team)) clubs.set(record.team, []);
    clubs.get(record.team).push(record);
  }
  // Before 1951/52 no minutes were kept: a club's most-used players are then those who scored the most points.
  const played = record => record.minutes ?? record.points ?? 0;
  const population = [...clubs.keys()].sort().flatMap(team => clubs.get(team).slice()
    .sort((a, b) => played(b) - played(a) || byText(a.id, b.id)).slice(0, roster));
  const rated = [], unscored = [];
  for (const record of population) {
    const inputs = inputsOf(record);
    if (inputs) rated.push({ record, inputs, score: scoreFor(inputs), rating: null });
    else unscored.push(record);
  }
  const micro = entry => Math.round(entry.score * 1e6);
  rated.slice().sort((a, b) => micro(a) - micro(b) || byText(a.record.id, b.record.id)).forEach((entry, i, order) => {
    entry.rating = spread[Math.floor(((2 * i + 1) * spread.length) / (2 * order.length))];
  });
  return { rated, unscored };
}

/** Every player's listed positions over his NBA seasons: id → Map of position → { minutes, latest season }. */
export function listedPositions(records) {
  const listed = new Map();
  for (const record of records) {
    if (!record.pos) continue;
    if (!listed.has(record.id)) listed.set(record.id, new Map());
    const at = listed.get(record.id).get(record.pos) ?? { minutes: 0, latest: record.season };
    listed.get(record.id).set(record.pos, { minutes: at.minutes + (record.minutes ?? 0), latest: Math.max(at.latest, record.season) });
  }
  return listed;
}

/**
 * A computed player's positions: the season's (Basketball-Reference lists PG, SG, SF, PF or C), else the first his
 * career position implies (`careerPositions`: G is PG/SG, F-C is PF/C...). The second is the neighbouring position he
 * was listed at in other seasons, the one with the most minutes there (then the latest), else the neighbour his career
 * position implies. Null when he has none: he is left out, as a 2K player with no position is.
 */
export function brefPositions(record, listed, careerPosition, careerPositions) {
  const implied = careerPositions[careerPosition] ?? [];
  const first = record.pos ?? implied[0];
  if (!POSITIONS.includes(first)) return null;
  const neighbours = POSITIONS.filter(p => Math.abs(POSITIONS.indexOf(p) - POSITIONS.indexOf(first)) === 1);
  const seen = [...(listed.get(record.id) ?? new Map())].filter(([p]) => neighbours.includes(p))
    .sort(([a, x], [b, y]) => y.minutes - x.minutes || y.latest - x.latest || POSITIONS.indexOf(a) - POSITIONS.indexOf(b));
  const second = seen[0]?.[0] ?? neighbours.find(p => implied.includes(p));
  return second ? [first, second] : [first];
}

/**
 * A computed season's players in the shape of 2K Archive's table, `[{ n, o, p, t }]` with `t` the manifest's code
 * (`codes` maps the manifest's codes to Basketball-Reference's where they differ), so nbaSeasonClubs fields each club's
 * five as it does an edition's. `rated` runs club by club, most minutes first. A five names its players by name alone,
 * so of two teammates with one name the one with fewer minutes is left out (`namesakes`). Returns `{ players,
 * noPosition, namesakes, traded, scores }`: the players left out, every traded player with the club he plays for, and
 * each player's score by '<code>|<name>'.
 */
export function computedSeasonPlayers(rated, { listed, career, careerPositions, codes = {} }) {
  const back = Object.fromEntries(Object.entries(codes).map(([ours, theirs]) => [theirs, ours]));
  const codeOf = team => back[team] ?? team;
  const players = [], noPosition = [], namesakes = [], traded = [], scores = new Map();
  for (const { record, score, rating } of rated) {
    const t = codeOf(record.team);
    if (record.stints.length > 1) {
      traded.push(`${record.name} (${record.stints.map(s => `${codeOf(s.team)} ${record.minutes == null ? `${s.games} g` : `${s.minutes} min`}`).join(', ')}): ${t}`);
    }
    const positions = brefPositions(record, listed, career.get(record.id), careerPositions);
    if (!positions) {
      noPosition.push(`${record.name} (${t}, ${rating})`);
      continue;
    }
    if (scores.has(`${t}|${record.name}`)) {
      namesakes.push(`${record.name} (${t}, ${rating}, ${record.minutes == null ? `${record.points} pts` : `${record.minutes} min`}; Basketball-Reference's ${record.id})`);
      continue;
    }
    scores.set(`${t}|${record.name}`, score);
    players.push({ n: record.name, o: rating, p: positions.join('/'), t });
  }
  return { players, noPosition, namesakes, traded, scores };
}

// ---------- step 5: each club's move toward its results ----------

/** The standard normal distribution function, by erfc's Chebyshev fit (Numerical Recipes; fractional error under 1.2e-7). */
export function normalCdf(x) {
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.5 * z);
  const tail = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806
    + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - tail / 2 : tail / 2;
}

/**
 * The game-margin spread σ of a run of seasons, from their clubs' records alone, since the copy of Basketball-Reference
 * keeps no games: the one σ under which each club's expected win share, Φ((SRS_i − SRS_j) ÷ σ) averaged over every other
 * club j of its season, best explains every club's wins and losses (binomial maximum likelihood, golden-section search
 * between 3 and 40 points). It assumes a balanced schedule and folds the home edge into σ. One σ for all the seasons:
 * fitted season by season it jumps by several points between neighbouring seasons, more than the game changes, so a
 * season's own fit is mostly noise. `seasons`: `[[{ srs, w, l }]]`, each season's clubs. → σ in points a game.
 */
export function marginSigmaOf(seasons) {
  if (!seasons.length || seasons.some(clubs => clubs.length < 2)) throw new Error('Every season needs two clubs to measure its margins');
  const surprise = sigma => seasons.reduce((sum, clubs) => clubs.reduce((total, club) => {
    const expected = clubs.reduce((share, other) => (other === club ? share : share + normalCdf((club.srs - other.srs) / sigma)), 0) / (clubs.length - 1);
    return total - club.w * Math.log(expected) - club.l * Math.log(1 - expected);
  }, sum), 0);
  const golden = (Math.sqrt(5) - 1) / 2;
  let low = 3, high = 40;
  let a = high - golden * (high - low), b = low + golden * (high - low), fa = surprise(a), fb = surprise(b);
  while (high - low > 1e-7) {
    if (fa < fb) { high = b; b = a; fb = fa; a = high - golden * (high - low); fa = surprise(a); } else { low = a; a = b; fa = fb; b = low + golden * (high - low); fb = surprise(b); }
  }
  return (low + high) / 2;
}

/**
 * The share of a season's SRS spread that is not luck: r = 1 − (σ² ÷ games) ÷ Var(SRS), σ the season's game-margin spread
 * (marginSigmaOf) and `games` each club's (its SRS is a mean of that many margins), at least 0. An approximation: the
 * copy keeps no games to fit srsOf on. `clubs`: `[{ srs, w, l }]`.
 */
export function srsReliabilityOf(clubs, sigma) {
  const games = mean(clubs.map(club => club.w + club.l));
  const spread = variance(clubs.map(club => club.srs));
  return spread > 0 ? Math.max(0, 1 - (sigma * sigma / games) / spread) : 0;
}

/** A five as the engine fields it (`[{ name, positions, rating }]`), each player at his first position unless the lineup moves him. */
const engineSide = (id, five) => ({ id, sport: 'basketball',
  squad: five.map(player => ({ name: player.name, pos: player.positions[0], positions: player.positions, rating: player.rating })) });
const evenFive = rating => engineSide(`even-${rating}`, POSITIONS.map(pos => ({ name: pos, positions: [pos], rating })));
const ENGINE_LEVEL = 74;
/** A side's net efficiency (points a possession) against a five of 74s, under FIBA's rules (prepareMatch's default). */
const netEfficiency = side => { const match = prepareMatch(side, evenFive(ENGINE_LEVEL)); return match.efficiencyA - match.efficiencyD; };
const NET_PER_POINT = netEfficiency(evenFive(ENGINE_LEVEL + 1)) - netEfficiency(evenFive(ENGINE_LEVEL));

/**
 * The strength the match engine plays a five at (src/sports/basketball.js): its offence lifts its own efficiency and its
 * defence lowers its opponent's, each a weighted sum of the five's ratings by the slots selectLineup gives them; the net
 * of the two, against a five of 74s, in lineup points (one point on every slot is one). It differs from the five's mean
 * where its players differ by position: a centre counts more in defence, a guard in offence.
 */
export const engineStrengthOf = five => ENGINE_LEVEL + netEfficiency(engineSide('five', five)) / NET_PER_POINT;

/**
 * The engine's margin, in points a game, for a lineup point (perPointOf): two fives of 80s, one `delta` points better on
 * every slot, play `games` games at each gap of perPointOf's under season `season`'s NBA rules (its pace and offensive
 * rating, nbaBasketballIn) at a neutral venue, Balanced drama, on a generator seeded by the season. The ABA's seasons
 * play its own rules (`league` 'ABA': abaBasketballIn), on a generator seeded by the league and season.
 */
export function enginePerPoint(season, { games = 20000, league = 'NBA' } = {}) {
  const sport = league === 'ABA' ? abaBasketballIn(season) : nbaBasketballIn(season), side = evenFive(80);
  return perPointOf({ rng: makeRng(hashStr(`${league === 'ABA' ? 'aba' : 'nba'}-stats margin per point ${season}`)), games,
    play: (delta, rng) => { const result = sampleResult(rng, sport.prepareMatch(side, side, 80 + delta, 80)); return result.ga - result.gd; } });
}

/**
 * A completed season's clubs moved toward their real results (docs/design/computed-ratings.md, step 5): `players` in the
 * table's shape (`[{ n, o, p, t }]`, computedSeasonPlayers'), `clubs` Basketball-Reference's records by the same codes
 * (`Map code → { srs, w, l }`), `season` its label and `sigma` the game-margin spread (marginSigmaOf). Each club's
 * target is T = μ + √r × SRS ÷ m (resultsTargets): μ the season's mean engine strength before the move, r its SRS's
 * reliability (srsReliabilityOf), m the engine's margin a lineup point (enginePerPoint). Each club then moves by a whole
 * number for all its players and one more for its best few (clubMoveOf: best by rating, then by score where `scores`
 * gives them by '<code>|<name>', then minutes), whichever brings the five the engine plays (selectLineup's,
 * engineStrengthOf) nearest its target; no player passes a teammate he was rated or scored below. Returns `{ players,
 * move }`: the moved players in their order and the season's constants with each club's `[code, srs, target, before,
 * after, shift, plus]`, best target first. An ABA season (`league` 'ABA') measures m under the ABA's rules; μ is its
 * own clubs' mean, as each league's SRS is measured against its own.
 */
export function resultsMove(players, clubs, season, sigma, scores = null, { league = 'NBA' } = {}) {
  const rows = [...clubs.values()];
  const reliability = srsReliabilityOf(rows, sigma), perPoint = enginePerPoint(season, { league });
  const pools = new Map();
  players.forEach((player, index) => {
    if (!clubs.has(player.t)) throw new Error(`${season}: no record for ${player.t}`);
    if (!pools.has(player.t)) pools.set(player.t, []);
    const score = scores ? scores.get(`${player.t}|${player.n}`) : 0;
    if (!Number.isFinite(score)) throw new Error(`${season}: no score for ${player.n} (${player.t})`);
    pools.get(player.t).push({ index, name: player.n, positions: player.p.split('/'), rating: player.o, score });
  });
  const missing = [...clubs.keys()].filter(code => !pools.has(code));
  if (missing.length) throw new Error(`${season}: no players for ${missing.join(', ')}`);
  const strengthOf = pool => engineStrengthOf(startingFive(pool).five);
  const before = new Map([...pools].map(([code, pool]) => [code, strengthOf(pool)]));
  const level = mean([...before.values()]);
  const { scale, targets } = resultsTargets({ ratings: Object.fromEntries([...clubs].map(([code, club]) => [code, club.srs])), reliability },
    { mean: level, perPoint });
  const moved = players.slice(), lines = [];
  for (const [code, pool] of pools) {
    const move = clubMoveOf(pool, targets[code], strengthOf, { bestFirst: (a, b) => b.rating - a.rating || b.score - a.score });
    move.pool.forEach(player => { moved[player.index] = { ...players[player.index], o: player.rating }; });
    lines.push([code, clubs.get(code).srs, targets[code], move.before, move.after, move.shift, move.plus]);
  }
  lines.sort((a, b) => b[2] - a[2] || byText(a[0], b[0]));
  return { players: moved, move: { sigma, games: mean(rows.map(club => club.w + club.l)), reliability, perPoint, level, scale, clubs: lines } };
}

/**
 * What a computed season's source says of how its ratings were made: the score, how it was fitted, the rule that puts it
 * on NBA 2K's scale and, for a completed season, its clubs' move toward their results with the season's own constants
 * (`move`, resultsMove's). A season whose score, honours, playing time, placing or margins are another's says so:
 * `score` (the early score of the seasons before 1951/52, with its own `inputs`), `honours` (its league's All-League
 * teams: 'All-BAA', 'All-ABA'), `used` (how a club's most-used players are found: by points before minutes were kept),
 * `placed` (how the scores become ratings: the ABA's, through the NBA's of that season) and `margins` (the records σ
 * was fitted to).
 */
export function computedConversion({ score: main, roster, spread }, move = null,
  { score = main, honours = 'All-NBA', used = 'the most minutes', placed = null, margins = 'every computed season\'s records' } = {}) {
  const c = score.coefficients, points = Object.entries(main.allNba), inputs = score.inputs ?? SCORE_INPUTS;
  const terms = inputs.map(name => `${c[name] < 0 ? '-' : '+'} ${Math.abs(c[name])} * ${INPUT_NAMES[name]}`).join(' ');
  const rates = ['per', 'ppg', 'apg', 'dws'].filter(name => inputs.includes(name)).map(name => INPUT_NAMES[name]);
  const before = ['', 'the season before', 'the two before it', 'the three before it'][main.window.length - 1] ?? `the ${main.window.length - 1} before it`;
  const rated = `computed: score = ${score.intercept} ${terms}; ${rates.slice(0, -1).join(', ')} and ${rates.at(-1)} pooled over the season${before ? ` and ${before}` : ''}, `
    + `weighted ${main.window.join(':')}, and shrunk toward the season's replacement level by a prior from their reliability between seasons; `
    + `${inputs.includes('share') ? 'minutes share = minutes / (48 * the club\'s games), pooled the same way; ' : ''}`
    + `${honours} ${points.map(([, value]) => value).join(', ')} for the `
    + `${points.map(([team]) => team).join(', ')} team; fitted by least squares on NBA 2K's overall (a z-score within each edition, `
    + `${editionOf(main.training.editions[0])} to ${editionOf(main.training.editions[1])}, 2K Archive) against each player's seasons before; `
    + `each club's ${roster} players with ${used} ranked by score and `
    + (placed ?? `given ${editionOf(spread.edition)}'s ratings of each club's ${spread.perClub} best, rank for rank`);
  if (!move) return rated;
  const f = (value, digits) => value.toFixed(digits);
  return `${rated}; then each club moved toward its results: target = ${f(move.level, 2)} + sqrt(${f(move.reliability, 3)}) * SRS / ${f(move.perPoint, 3)} `
    + `(the season's mean strength before the move; SRS's reliability 1 - (${f(move.sigma, 2)}^2 / ${f(move.games, 0)}) / Var(SRS), the game-margin `
    + `spread fitted to ${margins}; the engine's margin a lineup point at the season's pace and offensive rating), every player `
    + `shifted by a whole number and the best few one more, whichever brings the five the engine plays nearest its target`;
}

/**
 * Check that Basketball-Reference's teams of season `year` (`summaries`, Team Summaries.csv's rows; the clubs `folded`
 * during it left out) are the manifest's (`teams`, teamsOf's), by code (`back` maps Basketball-Reference's to ours) and
 * name.
 */
function checkTeams(summaries, year, teams, { back = {}, folded = new Set(), label }) {
  const ours = new Map(teams.map(team => [team.code, team.name]));
  const named = summaries.filter(row => Number(row.season) === year && row.team !== 'League Average' && !folded.has(row.abbreviation))
    .map(row => [back[row.abbreviation] ?? row.abbreviation, row.team]);
  const differ = named.filter(([code, name]) => ours.get(code) !== name);
  if (differ.length || named.length !== ours.size) {
    throw new Error(`${label}: Basketball-Reference's teams (${named.map(([code, name]) => `${code} ${name}`).join(', ')}) are not the manifest's`);
  }
}

/** One decimal place, as Basketball-Reference gives its league averages. */
const tenth = value => Math.round(value * 10) / 10;

/**
 * The possessions a game of a season before Basketball-Reference gives its pace (1946/47 to 1949/50): its shooting
 * count, field-goal attempts plus 0.44 free-throw attempts a game (Team Stats Per Game.csv's League Average), times the
 * mean of Basketball-Reference's pace over that count in the seasons `from` (`paceRatio`'s), the first it gives a pace
 * for, all before the shot clock: no offensive rebounds or turnovers were kept, which its own estimate counts.
 */
const shootingCount = points => Number(points.fga_per_game) + 0.44 * Number(points.fta_per_game);
export function paceRatio(summaries, perGame, from) {
  return average(from.map(year => {
    const league = summaries.find(row => Number(row.season) === year && row.team === 'League Average');
    const points = perGame.find(row => Number(row.season) === year && row.team === 'League Average');
    if (!league || !points || number(league.pace) == null) throw new Error(`${seasonOf(year)}: no pace to estimate the earlier seasons' from`);
    return Number(league.pace) / shootingCount(points);
  }));
}

/**
 * A season's league averages from Basketball-Reference's League Average rows (`summaries`' pace and ORtg, `perGame`'s
 * points), `{ pace, rating, points }`; a season it gives no pace for takes `estimate` (`{ ratio }`, the manifest's
 * paceRatio): pace = ratio × shootingCount, rating = 100 × points ÷ that pace, each to one decimal. Null without them.
 */
export function leagueAveragesOf(summaries, perGame, year, estimate = null) {
  const league = summaries.find(row => Number(row.season) === year && row.team === 'League Average');
  const points = perGame.find(row => Number(row.season) === year && row.team === 'League Average');
  if (!league || !points) return null;
  if (number(league.pace) != null) return { pace: Number(league.pace), rating: Number(league.o_rtg), points: Number(points.pts_per_game) };
  if (!estimate) return null;
  const pace = estimate.ratio * shootingCount(points);
  return { pace: tenth(pace), rating: tenth((100 * Number(points.pts_per_game)) / pace), points: Number(points.pts_per_game) };
}

/**
 * The player seasons with the clubs that folded during a season (`folded`: { [season]: [Basketball-Reference's code] })
 * left behind: a player who also played for another club that season counts for it, the one he played the most minutes
 * (then games) for; one who played for the folded club alone keeps it, so his season still counts in his later seasons'
 * windows, and rateFolded leaves him out of the season's ratings.
 */
export function reassignFolded(records, folded = {}) {
  return records.map(record => {
    const gone = new Set(folded[String(record.season)] ?? []);
    if (!gone.has(record.team)) return record;
    const main = record.stints.filter(stint => !gone.has(stint.team))
      .reduce((best, s) => (!best || s.minutes > best.minutes || (s.minutes === best.minutes && s.games > best.games) ? s : best), null);
    return main ? { ...record, team: main.team } : record;
  });
}

/** A season's priors as the audit gives them, each figure to four significant figures or three decimals. */
const priorsAudit = priors => Object.fromEntries(Object.entries(priors).map(([name, prior]) => [name, { replacement: Number(prior.replacement.toPrecision(4)),
  prior: Number(prior.prior.toPrecision(4)), reliability: three(prior.reliability), regulars: prior.regulars,
  ...(prior.against ? { against: seasonOf(prior.against) } : {}) }]));

/**
 * The ABA's level against the NBA's, measured on the players who moved between them (docs/design/football-years.md):
 * each player season of either league from `seasons` [first, last] with at least `minutes` minutes is scored by
 * `score` on its own season (window [1]) within its own league (`nba`, `aba`: `{ records, clubGames }`). From one season
 * to the next, a player who stayed in the NBA gives the NBA's line y = a + b·x for that step (least squares, on at least
 * `least` such players). A player who went from the NBA to the ABA then scores y − (a + b·x) above it, which is the ABA's
 * inflation g of the season he went to; one who went from the ABA to the NBA scores −b·g of the season he left. A player
 * who played in both leagues in either season is left out. g is fitted on every mover as a line in the season, g =
 * intercept + slope × (season − `centre`) (least squares, each mover's residual against his weight 1 or −b). Returns
 * `{ intercept, slope, centre, movers, bySeason, lines }`.
 */
export function abaLink(nba, aba, { score, minutes, seasons: [first, last], centre, least = 10 }) {
  const scoreFor = scoreOf(score);
  const scored = side => {
    const { inputsOf } = valueInputs(side.records, { window: [1], clubGames: side.clubGames });
    const list = new Map();
    for (const record of side.records) {
      if (record.season < first || record.season > last || !(record.minutes >= minutes)) continue;
      const inputs = inputsOf(record);
      if (inputs) list.set(`${record.season}|${record.id}`, scoreFor(inputs));
    }
    return list;
  };
  const leagues = { N: scored(nba), A: scored(aba) };
  const inAba = new Set(aba.records.map(record => `${record.season}|${record.id}`));
  const both = new Set(nba.records.map(record => `${record.season}|${record.id}`).filter(key => inAba.has(key)));
  const steps = [];
  for (const from of ['N', 'A']) {
    for (const to of ['N', 'A']) {
      for (const [key, x] of leagues[from]) {
        const [season, id] = key.split('|'), t = Number(season), next = `${t + 1}|${id}`;
        const y = leagues[to].get(next);
        if (y == null || both.has(key) || both.has(next)) continue;
        steps.push({ kind: from + to, t, x, y });
      }
    }
  }
  const lines = {};
  for (let t = first; t < last; t++) {
    const stayed = steps.filter(step => step.kind === 'NN' && step.t === t);
    if (stayed.length < least) continue;
    const [a, b] = leastSquares(stayed.map(step => [1, step.x]), stayed.map(step => step.y));
    lines[t] = { a, b, players: stayed.length };
  }
  const movers = [];
  for (const step of steps) {
    const line = lines[step.t];
    if (!line || step.kind === 'NN' || step.kind === 'AA') continue;
    const residual = step.y - (line.a + line.b * step.x);
    movers.push(step.kind === 'NA' ? { season: step.t + 1, weight: 1, residual, kind: 'toAba' } : { season: step.t, weight: -line.b, residual, kind: 'toNba' });
  }
  if (movers.length < 2) throw new Error('Too few players moved between the NBA and the ABA to link them');
  const [intercept, slope] = leastSquares(movers.map(mover => [mover.weight, mover.weight * (mover.season - centre)]), movers.map(mover => mover.residual));
  const bySeason = {};
  for (const season of [...new Set(movers.map(mover => mover.season))].sort((a, b) => a - b)) {
    const list = movers.filter(mover => mover.season === season);
    const g = list.reduce((sum, mover) => sum + mover.weight * mover.residual, 0) / list.reduce((sum, mover) => sum + mover.weight ** 2, 0);
    bySeason[seasonOf(season)] = { inflation: three(g), toAba: list.filter(mover => mover.kind === 'toAba').length,
      toNba: list.filter(mover => mover.kind === 'toNba').length };
  }
  return { intercept, slope, centre, movers: movers.length, bySeason,
    lines: Object.fromEntries(Object.entries(lines).map(([t, line]) => [`${seasonOf(Number(t))} to ${seasonOf(Number(t) + 1)}`,
      { a: three(line.a), b: three(line.b), players: line.players }])) };
}

/**
 * The ABA's players of a season rated on the NBA's scale of that season: each ABA score less the season's inflation
 * (`inflation`, abaLink's line) is placed among the NBA's scores that season (`nbaRated`, rateComputedSeason's), and
 * takes the spread's rating at the rank quantile it would hold there: k NBA players below it of N, q = (k + 0.5) ÷
 * (N + 1). Scores are compared in millionths, as rateComputedSeason ranks them.
 */
export function rateAgainstNba(rated, nbaRated, spread, inflation) {
  const micro = score => Math.round(score * 1e6);
  const nba = nbaRated.map(entry => micro(entry.score)).sort((a, b) => a - b);
  const below = value => { let low = 0, high = nba.length; while (low < high) { const mid = (low + high) >> 1; if (nba[mid] < value) low = mid + 1; else high = mid; } return low; };
  return rated.map(entry => ({ ...entry,
    rating: spread[Math.floor(((2 * below(micro(entry.score - inflation)) + 1) * spread.length) / (2 * (nba.length + 1)))] }));
}

/**
 * The seasons of the manifest's `computed`, read from its pinned copy of Basketball-Reference's tables in
 * data-src/<folder>/: each player season's inputs are taken over the score's window (valueInputs), the score is fitted
 * again on 2K Archive's whole table (`years`, NBA 2K12 its own) and checked against the manifest's (checkScore, with how
 * it does on each edition left out), and so is the spread (checkSpread); each season is rated onto the spread
 * (rateComputedSeason), its players put in the table's shape (computedSeasonPlayers), and its clubs moved toward their
 * real results (resultsMove: Basketball-Reference's SRS and records). Each season's franchises must have
 * Basketball-Reference's names for its teams, and src/data/nbaLeagueAverages.js (`leagueAverages`) its league averages.
 * The audit's checks rate the MyNBA Eras seasons by the same score and spread, unmoved, and compare with 2K's own ratings
 * (`sources`, readSeasonSources'). Returns `{ seasons: { [year]: source }, summary }`, or null without a `computed`.
 */
export async function readComputedSources(root, manifest, years, { arenas = {}, sources = {}, leagueAverages = {}, abaLeagueAverages = {} } = {}) {
  const computed = manifest.computed;
  if (!computed) return null;
  const text = async name => (await pinnedFile(root, computed.folder, computed, computed.files[name].file, computed.files[name].sha256)).toString('utf8');
  // The NBA's seasons and the BAA's before it (1946/47 to 1948/49), one league; the clubs that folded during a season
  // left behind (`early.folded`).
  const early = computed.early ?? { seasons: [], folded: {} };
  const tables = { advanced: await text('advanced'), totals: await text('totals'), allStar: await text('allStar'), endOfSeason: await text('endOfSeason') };
  const records = reassignFolded(brefPlayerSeasons(tables, computed.score.allNba, { leagues: NBA_LEAGUES }), early.folded);
  const career = new Map(readTable(await text('career'), ['player_id', 'pos'], 'Player Career Info.csv').map(row => [row.player_id, row.pos]));
  const allSummaries = readTable(await text('summaries'), ['season', 'lg', 'team', 'abbreviation', 'w', 'l', 'srs', 'pace', 'o_rtg'], 'Team Summaries.csv');
  const allPerGame = readTable(await text('perGame'), ['season', 'lg', 'team', 'pts_per_game', 'fga_per_game', 'fta_per_game'], 'Team Stats Per Game.csv');
  const summaries = allSummaries.filter(row => NBA_LEAGUES.includes(row.lg));
  const perGame = allPerGame.filter(row => NBA_LEAGUES.includes(row.lg));
  const clubGames = clubGamesOf(summaries, records);
  const { inputsOf, priorsOf } = valueInputs(records, { window: computed.score.window, clubGames });
  const scoreFor = scoreOf(computed.score);
  const fit = checkScore(trainingPairs(years, records, computed.score.training, inputsOf), computed.score);
  const spread = checkSpread(ratingSpread(years[String(computed.spread.edition)] || [], computed.spread.perClub), computed.spread.counts);
  const listed = listedPositions(records);
  const options = { roster: computed.roster, inputsOf, scoreFor, spread };
  const codes = manifest.check?.codes ?? {};
  const back = Object.fromEntries(Object.entries(codes).map(([ours, theirs]) => [theirs, ours]));

  // The seasons before 1960/61 (`early`): the clubs that folded during a season left out, the seasons before 1951/52
  // scored without minutes (the early score, fitted on the same pairs and checked the same way), and their own σ.
  const foldedIn = year => new Set(early.folded?.[String(year)] ?? []);
  const stayed = (list, year) => list.filter(record => record.season !== year || !foldedIn(year).has(record.team));
  let ratio = null;
  if (early.pace) {
    ratio = paceRatio(summaries, perGame, early.pace.from);
    if (Number(ratio.toFixed(4)) !== early.pace.ratio) throw new Error(`The pace ratio is ${ratio.toFixed(4)}, not the manifest's ${early.pace.ratio}`);
  }
  const earlyValues = early.score ? valueInputs(records, { window: computed.score.window, clubGames, inputs: early.score.inputs }) : null;
  const earlyFit = early.score ? checkScore(trainingPairs(years, records, computed.score.training, earlyValues.inputsOf), early.score) : null;
  const earlyOptions = early.score ? { ...options, inputsOf: earlyValues.inputsOf, scoreFor: scoreOf(early.score) } : null;

  // Each season's records, by the manifest's codes, and the game-margin spread of each run of seasons: those from
  // 1960/61 (one σ, as before the early seasons came) and the early ones.
  const recordsOf = year => new Map(summaries.filter(row => Number(row.season) === year && row.team !== 'League Average' && !foldedIn(year).has(row.abbreviation))
    .map(row => [back[row.abbreviation] ?? row.abbreviation, { srs: Number(row.srs), w: Number(row.w), l: Number(row.l) }]));
  const later = computed.seasons.filter(year => !early.seasons.includes(year));
  const sigma = marginSigmaOf(later.map(year => [...recordsOf(year).values()]));
  const earlySigma = early.seasons.length ? marginSigmaOf(early.seasons.map(year => [...recordsOf(year).values()])) : null;
  const run = list => `the records of the seasons from ${seasonOf(list[0])} to ${seasonOf(list.at(-1))}`;

  const seasons = {}, nbaRated = new Map();
  for (const year of computed.seasons) {
    const label = seasonOf(year), isEarly = early.seasons.includes(year), scoredEarly = !!early.score?.seasons.includes(year);
    checkTeams(summaries, year, teamsOf(manifest, year, arenas), { back, folded: foldedIn(year), label });
    // Its league averages are the game's.
    const averages = leagueAveragesOf(summaries, perGame, year, early.pace?.seasons.includes(year) ? { ratio: early.pace.ratio } : null);
    const game = leagueAverages[label];
    if (!averages || !game || ['pace', 'rating', 'points'].some(key => game[key] !== averages[key])) {
      throw new Error(`${label}: src/data/nbaLeagueAverages.js has ${JSON.stringify(game ?? null)}, Basketball-Reference ${JSON.stringify(averages ?? null)}`);
    }
    const { rated, unscored } = rateComputedSeason(foldedIn(year).size ? stayed(records, year) : records, year, scoredEarly ? earlyOptions : options);
    nbaRated.set(year, rated);
    const { players: ranked, noPosition, namesakes, traded, scores } = computedSeasonPlayers(rated, { listed, career, careerPositions: computed.positions, codes });
    // Every computed season is a completed one: its clubs move toward their real results.
    const results = recordsOf(year);
    const { players, move } = resultsMove(ranked, results, label, isEarly ? earlySigma : sigma, scores);
    const priors = (scoredEarly ? earlyValues.priorsOf : priorsOf)(year);
    const conversion = computedConversion(computed, move, !isEarly ? {} : {
      ...(scoredEarly ? { score: early.score, used: 'the most points (no minutes were kept before 1951/52)' } : {}),
      ...(year <= LAST_BAA_SEASON ? { honours: 'All-BAA' } : {}), margins: run(early.seasons) });
    seasons[year] = { computed: true, players, ranked, move, conversion, rows: rated.length + unscored.length, rated: rated.length,
      unscored: unscored.map(record => `${record.name} (${back[record.team] ?? record.team})`), noPosition, namesakes, traded, scores,
      srs: new Map([...results].map(([code, club]) => [code, club.srs])), averages, priors: priorsAudit(priors),
      ...(scoredEarly ? { score: 'early' } : {}), ...(foldedIn(year).size ? { folded: [...foldedIn(year)] } : {}) };
  }

  // The same rule on the seasons NBA 2K27's MyNBA Eras rate, against 2K's own ratings of them.
  const checks = {};
  for (const [year, source] of Object.entries(manifest.extra || {})) {
    if (source.format !== 'mynba-eras' || !sources[year]) continue;
    const { rated } = rateComputedSeason(records, Number(year), options);
    const byName = new Map();
    for (const entry of rated) {
      const key = nameKey(entry.record.name);
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(entry);
    }
    const brefName = p => {
      const entry = Object.entries(source.roster ?? {}).find(([key, value]) => key.startsWith(`${p.t} `) && value.name === p.n)?.[1];
      return entry ? entry.bref ?? entry.name : source.aliases?.[p.n] ?? p.n;
    };
    const hits = [];
    for (const p of sources[year].players) {
      const candidates = byName.get(nameKey(brefName(p))) ?? [];
      const hit = candidates.length === 1 ? candidates[0] : candidates.find(entry => entry.record.stints.some(s => s.team === (codes[p.t] ?? p.t)));
      if (hit) hits.push([hit, p.o]);
    }
    const errors = hits.map(([hit, theirs]) => hit.rating - theirs);
    checks[source.id] = { label: source.label, players: sources[year].players.length, matched: hits.length,
      rankCorrelation: two(rankCorrelation(hits.map(([hit]) => hit.score), hits.map(([, theirs]) => theirs))),
      meanError: two(average(errors.map(Math.abs))), bias: two(average(errors)) };
  }
  const aba = manifest.aba ? abaSources(manifest, { tables, career, allSummaries, allPerGame, records, summaries, clubGames, nbaRated, spread, arenas,
    leagueAverages: abaLeagueAverages, scoreFor, roster: computed.roster }) : null;
  return {
    seasons,
    summary: { fit, spreadRatings: { edition: editionOf(computed.spread.edition), ratings: spread.length, quantiles: spreadQuantiles(spread) }, checks,
      marginSigma: { points: two(sigma), seasons: later.length },
      ...(early.seasons.length ? { early: { seasons: `${seasonOf(early.seasons[0])} to ${seasonOf(early.seasons.at(-1))}`,
        ...(earlyFit ? { fit: earlyFit } : {}), ...(ratio != null ? { paceRatio: Number(ratio.toFixed(6)) } : {}),
        marginSigma: { points: two(earlySigma), seasons: early.seasons.length } } } : {}) },
    ...(aba ? { aba } : {}),
  };
}

/**
 * The ABA's seasons (the manifest's `aba`, 1967/68 to 1975/76), computed as the NBA's are and put on the NBA's scale:
 * its player seasons (Basketball-Reference's lg 'ABA') take the NBA's score over the same window, with priors measured
 * within the ABA; its level against the NBA's is abaLink's line, fitted again and checked against the manifest's `link`
 * (six significant figures); each season's scores, less the line's inflation, are rated among the NBA's of that season
 * (rateAgainstNba), and its clubs move toward their results within the ABA, by its own σ and under its own pace and
 * offensive rating (src/data/abaLeagueAverages.js, `leagueAverages`). Returns `{ seasons, summary }` as the NBA's.
 */
function abaSources(manifest, { tables, career, allSummaries, allPerGame, records: nbaRecords, summaries: nbaSummaries, clubGames: nbaGames, nbaRated,
  spread, arenas, leagueAverages, scoreFor, roster }) {
  const { computed } = manifest, aba = manifest.aba, view = abaManifest(manifest);
  const foldedIn = year => new Set(aba.folded?.[String(year)] ?? []);
  const records = reassignFolded(brefPlayerSeasons(tables, computed.score.allNba, { leagues: ['ABA'] }), aba.folded);
  const summaries = allSummaries.filter(row => row.lg === 'ABA'), perGame = allPerGame.filter(row => row.lg === 'ABA');
  const clubGames = clubGamesOf(summaries, records);
  const { inputsOf, priorsOf } = valueInputs(records, { window: computed.score.window, clubGames });
  // A player's positions over both leagues' seasons.
  const listed = listedPositions([...nbaRecords, ...records]);

  const link = abaLink({ records: nbaRecords.filter(record => record.season >= aba.link.seasons[0] - 1 && record.season <= aba.link.seasons[1] + 1),
    clubGames: nbaGames }, { records, clubGames }, { score: computed.score, minutes: aba.link.minutes, seasons: aba.link.seasons, centre: aba.link.centre });
  const differ = [['intercept', link.intercept], ['slope', link.slope]].filter(([name, value]) => Number(value.toPrecision(6)) !== aba.link[name]);
  if (differ.length) {
    throw new Error(`The ABA's link fitted on ${link.movers} movers is not the manifest's: ${differ.map(([name, value]) => `${name} ${Number(value.toPrecision(6))}, not ${aba.link[name]}`).join('; ')}`);
  }
  const inflationOf = year => aba.link.intercept + aba.link.slope * (year - aba.link.centre);

  const recordsOf = year => new Map(summaries.filter(row => Number(row.season) === year && row.team !== 'League Average' && !foldedIn(year).has(row.abbreviation))
    .map(row => [row.abbreviation, { srs: Number(row.srs), w: Number(row.w), l: Number(row.l) }]));
  const sigma = marginSigmaOf(aba.seasons.map(year => [...recordsOf(year).values()]));
  const seasons = {};
  for (const year of aba.seasons) {
    const label = seasonOf(year);
    checkTeams(summaries, year, teamsOf(view, year, arenas), { folded: foldedIn(year), label: `ABA ${label}` });
    const averages = leagueAveragesOf(summaries, perGame, year);
    const game = leagueAverages[label];
    if (!averages || !game || ['pace', 'rating', 'points'].some(key => game[key] !== averages[key])) {
      throw new Error(`ABA ${label}: src/data/abaLeagueAverages.js has ${JSON.stringify(game ?? null)}, Basketball-Reference ${JSON.stringify(averages ?? null)}`);
    }
    if (!nbaRated.has(year)) throw new Error(`ABA ${label}: no NBA season to rate it against`);
    const scored = rateComputedSeason(records.filter(record => record.season !== year || !foldedIn(year).has(record.team)), year,
      { roster, inputsOf, scoreFor, spread });
    const rated = rateAgainstNba(scored.rated, nbaRated.get(year), spread, inflationOf(year));
    const { players: ranked, noPosition, namesakes, traded, scores } = computedSeasonPlayers(rated, { listed, career, careerPositions: computed.positions });
    const results = recordsOf(year);
    const { players, move } = resultsMove(ranked, results, label, sigma, scores, { league: 'ABA' });
    const g = inflationOf(year);
    const conversion = computedConversion(computed, move, { honours: 'All-ABA', margins: `the ABA's records of its nine seasons`,
      placed: `placed on the NBA's scale of the season: each score less the ABA's inflation ${g.toFixed(3)} (${aba.link.intercept} ${aba.link.slope < 0 ? '-' : '+'} `
        + `${Math.abs(aba.link.slope)} * (season end - ${aba.link.centre}), fitted on the players who moved between the leagues) takes the rating it would hold among `
        + `the NBA's players that season, given ${editionOf(computed.spread.edition)}'s ratings of each club's ${computed.spread.perClub} best, rank for rank` });
    seasons[year] = { computed: true, players, ranked, move, conversion, rows: scored.rated.length + scored.unscored.length, rated: scored.rated.length,
      unscored: scored.unscored.map(record => `${record.name} (${record.team})`), noPosition, namesakes, traded, scores,
      srs: new Map([...results].map(([code, club]) => [code, club.srs])), averages, priors: priorsAudit(priorsOf(year)), inflation: three(g),
      ...(foldedIn(year).size ? { folded: [...foldedIn(year)] } : {}) };
  }
  return { seasons, summary: { link: { intercept: Number(link.intercept.toPrecision(6)), slope: Number(link.slope.toPrecision(6)), centre: link.centre,
    movers: link.movers, bySeason: link.bySeason, lines: link.lines }, marginSigma: { points: two(sigma), seasons: aba.seasons.length } } };
}

/** The sample standard deviation of a list. */
const sampleSd = values => Math.sqrt(values.reduce((sum, v) => sum + (v - average(values)) ** 2, 0) / (values.length - 1));

/**
 * What the audit says of a computed season: its population and who was left out, every traded player and the club he
 * plays for, the priors its rates were shrunk by, its clubs' move toward their results (the season's constants and each
 * club's SRS, target and strength before and after), each five with each player's score, and how the clubs' strengths
 * (`str`) follow the season's SRS and spread, before the move (`unmoved`, the same players unmoved) and after.
 */
function computedAudit(source, clubs, doc, teams, unmoved) {
  const codeOf = new Map(teams.map(team => [team.id, team.code])), nameOf = new Map(teams.map(team => [team.code, team.name]));
  const scoreText = (club, name) => {
    const value = source.scores.get(`${codeOf.get(club.id)}|${name}`);
    if (value == null) throw new Error(`${club.name}: no score for ${name}`);
    return value.toFixed(3);
  };
  const againstSrs = list => two(correlation(list.map(club => club.str), list.map(club => source.srs.get(codeOf.get(club.id)))));
  const { move } = source;
  const signed = (value, digits) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
  return {
    label: doc.label,
    population: source.rows,
    rated: source.rated,
    unscored: source.unscored,
    noPosition: source.noPosition,
    ...(source.namesakes.length ? { namesakes: source.namesakes } : {}),
    traded: source.traded,
    leagueAverages: source.averages,
    priors: source.priors,
    results: { sigma: two(move.sigma), games: move.games, reliability: three(move.reliability), perPoint: three(move.perPoint), level: two(move.level),
      pointsPerSrs: Number(move.scale.toPrecision(4)) },
    clubsAgainstSRS: againstSrs(clubs),
    ...(unmoved ? { clubsAgainstSRSBeforeMove: againstSrs(unmoved) } : {}),
    strengthSd: { ...(unmoved ? { beforeMove: two(sampleSd(unmoved.map(club => club.str))) } : {}), afterMove: two(sampleSd(clubs.map(club => club.str))) },
    moves: move.clubs.map(([code, srs, target, before, after, shift, plus]) => `${nameOf.get(code)}: SRS ${signed(srs, 2)}, target ${target.toFixed(2)}; `
      + `plays ${before.toFixed(2)} → ${after.toFixed(2)} (${signed(shift, 0)}${plus ? `, ${plus} best +1 more` : ''})`),
    fives: clubs.map(club => `${club.name} ${club.str}: ${club.squad.map(([name, positions, rating]) => `${name} ${positions} ${rating} (${scoreText(club, name)})`).join(', ')}`),
  };
}

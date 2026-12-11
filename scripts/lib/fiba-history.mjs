// Read FIBA's history pages (https://www.fiba.basketball/en/history/…): each edition of a competition, its teams, every
// player's box-score totals for his team in it, and its games. The pages are Next.js pages whose data rides in the
// page as the React Server Components payload (`self.__next_f.push([1, "…"])` strings); flightOf joins those strings
// and the readers below take the JSON values they need out of it. Pure: scripts/sync-fiba-history.mjs fetches and
// caches the pages, and these turn a page's text into facts.

export const HISTORY = 'https://www.fiba.basketball/en/history';

/** The page's server payload: every `self.__next_f.push([1, "…"])` string, decoded and joined in order. */
export function flightOf(html) {
  const parts = [];
  const pattern = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let match;
  while ((match = pattern.exec(html))) parts.push(JSON.parse(match[1]));
  if (!parts.length) throw new Error('the page carries no server payload (self.__next_f)');
  return parts.join('');
}

/** The JSON value that starts at `at` in `text` (an object, an array, a string, a number or a literal), parsed. */
export function jsonAt(text, at) {
  const first = text[at];
  if (first !== '{' && first !== '[') {
    const literal = /^(?:"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|true|false|null)/.exec(text.slice(at, at + 4096));
    if (!literal) throw new Error(`no JSON value at ${at}`);
    return JSON.parse(literal[0]);
  }
  let depth = 0, inString = false, end = at;
  for (; end < text.length; end++) {
    const c = text[end];
    if (inString) {
      if (c === '\\') end++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) { end++; break; }
    }
  }
  return JSON.parse(text.slice(at, end));
}

/** Every value of `"key":` in `text`, in order. */
export function valuesOf(text, key) {
  const needle = `"${key}":`;
  const values = [];
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
    try { values.push(jsonAt(text, at + needle.length)); } catch { /* a "$L…" reference or a cut value: not data */ }
  }
  return values;
}

/** The edition ids a competition's sitemap index lists: `<history>/<slug>/<event>/sitemap.xml`. */
export function editionIdsOf(xml, slug) {
  const ids = new Set();
  const pattern = new RegExp(`/history/${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(\\d+)/sitemap\\.xml`, 'g');
  let match;
  while ((match = pattern.exec(xml))) ids.add(Number(match[1]));
  return [...ids].sort((a, b) => a - b);
}

const day = text => (typeof text === 'string' && /^\d{4}-\d{2}-\d{2}/.test(text) && !text.startsWith('0001') ? text.slice(0, 10) : null);

/**
 * An edition page's facts (its /teams page): `{ event, season, name, code, type, start, end, hosts, teams }`, each team
 * `{ teamId, organisationId, slug, code, name }` as FIBA lists them; null for an edition page that shows none (a few of the
 * newest editions' pages carry no data).
 */
export function editionOf(flight, event) {
  const source = valuesOf(flight, 'fibaSourceDatas').find(value => value && value.competitionId === event);
  if (!source) return null;
  const teams = valuesOf(flight, 'teams').find(list => Array.isArray(list) && list.length && list.every(team => team && Number.isInteger(team.teamId) && typeof team.slug === 'string'));
  return {
    event,
    season: source.season,
    name: source.officialName,
    code: source.competitionCode,
    type: source.competitionType,
    age: source.ageCategory,
    gender: source.gender,
    start: day(source.start),
    end: day(source.end),
    hosts: [...new Set((source.hosts || []).map(host => host.countryCode).filter(Boolean))],
    teams: (teams || []).map(({ teamId, organisationId, slug, code, officialName }) => ({ teamId, organisationId, slug, code, name: officialName })),
  };
}

const NUMBER_KEYS = Object.freeze(['totalGamesPlayed', 'totalPlayTimeInSeconds', 'totalPoints', 'totalRebounds', 'totalReboundsOffensive',
  'totalReboundsDefensive', 'totalAssists', 'totalSteals', 'totalBlocks', 'totalTurnovers', 'totalFouls', 'totalEfficiency', 'totalFieldGoalsMade',
  'totalFieldGoalsAttempted', 'totalThreePointsMade', 'totalThreePointsAttempted', 'totalFreeThrowsMade', 'totalFreeThrowsAttempted']);
/** The order a player's numbers are written in (scripts/data/fiba-history/*.json `playerColumns`). */
export const PLAYER_COLUMNS = Object.freeze(['gp', 'sec', 'pts', 'reb', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'eff', 'fgm', 'fga', 'tpm',
  'tpa', 'ftm', 'fta']);

/**
 * A team page's players (its /teams/<slug> page): each `{ playerId, name, born, position, number, games, stats }`, `stats`
 * the PLAYER_COLUMNS totals or null where FIBA keeps none, in the order the page's roster lists them. A player in the
 * statistics but not the roster is added after it.
 */
export function teamPlayersOf(flight) {
  const roster = valuesOf(flight, 'players').find(list => Array.isArray(list) && list.every(p => p && Number.isInteger(p.playerId) && 'gamesPlayed' in p)) || [];
  const statistics = valuesOf(flight, 'playerInCompetitionTeamStatistics').find(Array.isArray) || [];
  const byId = new Map(statistics.map(row => [row.playerId, row]));
  const name = p => [p.firstName, p.lastName].map(part => String(part ?? '').trim()).filter(Boolean).join(' ');
  const statsOf = row => (row ? NUMBER_KEYS.map(key => (Number.isFinite(row[key]) ? row[key] : 0)) : null);
  const players = roster.map(p => ({ playerId: p.playerId, name: name(p), born: day(p.dateOfBirth), position: p.positionCode || null,
    number: p.uniformNumber ?? null, games: p.gamesPlayed ?? null, stats: statsOf(byId.get(p.playerId)) }));
  const listed = new Set(players.map(p => p.playerId));
  for (const row of statistics) {
    if (listed.has(row.playerId)) continue;
    players.push({ playerId: row.playerId, name: name(row), born: null, position: null, number: row.uniformNumber ?? null, games: row.totalGamesPlayed ?? null,
      stats: statsOf(row) });
  }
  return players;
}

// The leader tables' figures (an event page's `initialLeadersData<category>` lists), by PLAYER_COLUMNS name: a total, or
// a per-game figure times the games played.
const LEADER_TOTALS = Object.freeze({ pts: 'PTS', reb: 'REB', oreb: 'OFF', dreb: 'DEF', ast: 'AST', stl: 'STL', blk: 'BLK', tov: 'TO', pf: 'PF',
  eff: 'EFF', fgm: 'FGM', fga: 'FGA', tpm: '3PM', tpa: '3PA', ftm: 'FTM', fta: 'FTA' });

/**
 * The newest editions' players, which their team pages show only in the event's leader tables (`initialLeadersData<category>`:
 * the top 50 of the whole event in points, rebounds, assists, efficiency, blocks and steals a game): each
 * `{ playerId, teamId, name, games, stats }` of every player any table lists, `stats` the PLAYER_COLUMNS totals (minutes from
 * the games and minutes a game every table gives, a figure no table of his gives null), and `cutoffs`, each table's last
 * figure a game (`{ pts, reb, ast, eff, blk, stl }`): a player missing from a table had less. Empty for a page without tables.
 */
export function leadersOf(flight) {
  const tables = {};
  for (const match of flight.matchAll(/"initialLeadersData([A-Z0-9]+)":/g)) {
    const list = valuesOf(flight, `initialLeadersData${match[1]}`).find(Array.isArray);
    if (list && !tables[match[1]]) tables[match[1]] = list;
  }
  const players = new Map();
  for (const list of Object.values(tables)) {
    for (const row of list) {
      if (!row || !Number.isInteger(row.personId) || !row.statistics) continue;
      if (!players.has(row.personId)) {
        players.set(row.personId, { playerId: row.personId, teamId: row.teamId, name: [row.firstName, row.lastName].map(part => String(part ?? '').trim()).filter(Boolean).join(' '),
          games: row.statistics.GP ?? null, figures: {} });
      }
      Object.assign(players.get(row.personId).figures, row.statistics);
    }
  }
  const out = [...players.values()].map(({ figures, ...player }) => {
    const gp = Number.isFinite(figures.GP) ? figures.GP : null;
    const stats = PLAYER_COLUMNS.map(key => {
      if (key === 'gp') return gp;
      if (key === 'sec') return gp != null && Number.isFinite(figures.MPG) ? Math.round(figures.MPG * gp * 60) : null;
      const value = figures[LEADER_TOTALS[key]];
      return Number.isFinite(value) ? value : null;
    });
    return { ...player, stats };
  }).sort((a, b) => a.teamId - b.teamId || a.playerId - b.playerId);
  const last = (category, key) => {
    const list = tables[category];
    const values = (list || []).map(row => row?.statistics?.[key]).filter(Number.isFinite);
    return values.length ? Math.min(...values) : null;
  };
  const cutoffs = { pts: last('PPG', 'PPG'), reb: last('RBD', 'RPG'), ast: last('AST', 'APG'), eff: last('EFF', 'EFFPG'), blk: last('BLK', 'BLKPG'), stl: last('STL', 'STLPG') };
  return { players: out, cutoffs };
}

/**
 * An edition's games (its /games page): each `{ gameId, date, round, roundName, a, b, scoreA, scoreB, status }`, `a` and `b`
 * the teams' FIBA team ids. The page also shows the site's games of the day: only those of this edition are kept.
 */
export function gamesOf(flight, event) {
  const games = new Map();
  for (const list of valuesOf(flight, 'games')) {
    if (!Array.isArray(list)) continue;
    for (const game of list) {
      if (!game || game.competition?.competitionId !== event || !game.teamA || !game.teamB) continue;
      games.set(game.gameId, {
        gameId: game.gameId,
        date: day(game.gameDateTime) ?? day(game.round?.startDate),
        round: game.round?.roundCode ?? null,
        roundName: game.round?.roundName ?? null,
        a: game.teamA.teamId,
        b: game.teamB.teamId,
        scoreA: game.teamAScore,
        scoreB: game.teamBScore,
        status: game.statusCode ?? null,
      });
    }
  }
  return [...games.values()].sort((x, y) => (x.date ?? '').localeCompare(y.date ?? '') || x.gameId - y.gameId);
}

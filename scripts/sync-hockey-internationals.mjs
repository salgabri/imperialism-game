// Read senior men's international ice hockey, 1947–2026, into its committed facts: the World Championships' top
// group, the Olympic tournaments and the best-on-best events (Summit Series, Canada Cup, Challenge Cup, Rendez-vous '87,
// World Cup of Hockey, 4 Nations Face-Off), with their games, rosters, honours and the players' identities.
//
//   node scripts/sync-hockey-internationals.mjs                  writes scripts/data/hockey-internationals.json from the pinned cache
//   node scripts/sync-hockey-internationals.mjs --check          builds it and compares byte for byte, writes nothing
//   node scripts/sync-hockey-internationals.mjs --fetch          first downloads what the cache lacks: pages, the
//                                                                articles player links redirect to, Wikidata's answers
//   node scripts/sync-hockey-internationals.mjs --pin            records each cached file's revision, SHA-256 and size in
//                                                                scripts/data/hockey-internationals-sources.json
//   node scripts/sync-hockey-internationals.mjs --data=<dir>     the cache elsewhere (default data-src/)
//
// The tournaments, and which sections of which pages each is read from, are in scripts/data/hockey-internationals-
// sources.json ("tournaments"): games from English Wikipedia (game boxes, or older pages' lines of text), rosters from
// Czech Wikipedia's "Soupiska" sections (World Championships to 1997, and the roster articles of 2001–2007) and English
// Wikipedia's roster articles (World Championships from 1998, every Olympics, the best-on-best events), honours from
// either. The nine teams of 2002, 2004 and 2005 that neither wiki gives a roster take theirs from hockeyarchives.info's
// match sheets (each game's line-ups; refs 'ha:<path>'). Pages are Wikipedia article pages (/wiki/, which robots.txt
// allows) and those sheets, downloaded through scripts/lib/polite-fetch.mjs one at a time, 2 s apart, and pinned by
// SHA-256 (Wikipedia's at the revision read); the sync stops on any other.
//
// Players: an article a player links to is asked of Wikidata through QLever (scripts/lib/wikidata-sparql.mjs; at least
// 65 s between queries, up to 1,500 titles or items a query, one retry 3 minutes after an HTTP 429), and each item's
// English label, birth date (P569), positions (P413), Hockey-Reference id (P3598), NHL.com id (P3522) and Elite
// Prospects id (P2481) with it. A link to a redirect is followed by downloading the article it leads to (its item is on
// the page). Each answer is cached in data-src/hockey-internationals/ under its query's hash, so a rerun is offline.
// The facts' players are keyed by Wikidata item, else '<lang>:<article>', else 'name:<nation>:<name as written>'.
// Until Wikidata has answered at all (none of its answers cached and pinned), the build keys a linked player by his
// article (or the item his redirect's page names) and its note says so; once any answer is pinned, a title never asked
// is an error.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { POSITION_LABELS, factsOf, factsText, pageOf, tournamentOf } from './lib/hockey-internationals.mjs';
import { csvRecords } from './lib/nhl-stats.mjs';
import { politeFetch } from './lib/polite-fetch.mjs';
import { askWikidata } from './lib/wikidata-sparql.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCES = path.join(root, 'scripts/data/hockey-internationals-sources.json');
const FACTS = path.join(root, 'scripts/data/hockey-internationals.json');
const FOLDER = 'hockey-internationals';
const REDIRECTS = 'redirects.json';
const WIKIDATA = 'wikidata';
const GAP = 2_000;
const QUERY_GAP = 65_000;
const RETRY_AFTER_429 = 180_000;
const BATCH = 1_500;
const HOCKEYARCHIVES = 'ha';
const DATABANK_MASTER = 'hockey-databank/Master.csv';
/** A saved page's text: Wikipedia's UTF-8, hockeyarchives.info's windows-1252. */
const textOfPage = (lang, bytes) => (lang === HOCKEYARCHIVES ? new TextDecoder('windows-1252').decode(bytes) : bytes.toString('utf8'));

const NOTE = 'Senior men\'s international ice hockey, 1947–2026 (scripts/sync-hockey-internationals.mjs, scripts/data/hockey-internationals-sources.json): '
  + 'the World Championships\' top group (every game among its teams: round robin, medal and placement rounds; not qualification or lower groups), '
  + 'the Olympic tournaments\' top group (before 1972 also the World Championship: alsoWorldChampionship), and the best-on-best events (bestOnBest, '
  + 'with the Olympics of 1998–2014 and 2026). A game is [date, team A, team B, A\'s goals, B\'s goals, REG | OT | SO | TIE], a shootout\'s score the '
  + 'official one (its winner one goal up), a result awarded after a doping case the awarded one (a tournament\'s notes give the score on the ice). A team is its code of the day and its nation (src/data/teams.js NATIONS; null for a team of no nation). '
  + 'A roster entry is [player, position as the source gives it (G, D, F, C, LW, RW, W; null for a skater it gives none), statistics or null]: '
  + 'skaters {gp, g, a}, goaltenders {gp, min, ga}; the nine smaller teams of 2002, 2004 and 2005 every player of their match-sheet line-ups. Honours are the '
  + 'IIHF directorate\'s best goaltender, defenceman and forward, the all-star team and the MVP, where a source names them. Players are keyed by Wikidata item, else <lang>:<article>, else name:<nation>:<name as written>; '
  + 'their positions are Wikidata\'s (P413), else their rosters\'. Dates only: seasons are the reader\'s to assign.';

const NOT_CONSULTED = 'Wikidata was not consulted for this build (QLever refused every query): a linked player is keyed by his article '
  + '(<lang>:<article>), or by the item his redirect\'s page names; positions are his rosters\'; born, hrefId, nhlId and epId are null. '
  + 'node scripts/sync-hockey-internationals.mjs --fetch, then --pin, completes it.';

function parseArgs(argv) {
  const args = {};
  for (const arg of argv) {
    const [, key, value] = /^--([a-z]+)(?:=(.*))?$/s.exec(arg) || [];
    if (['check', 'fetch', 'pin'].includes(key) && value === undefined) args[key] = true;
    else if (key === 'data' && value) args.data = value;
    else throw new Error(`Unknown option ${arg}`);
  }
  if (args.check && (args.fetch || args.pin)) throw new Error('--check writes nothing: run it without --fetch or --pin');
  return args;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** 'lang:Title' → its parts. */
export const refOf = ref => { const [, lang, title] = /^([a-z]{2,3}):(.+)$/s.exec(ref); return { lang, title }; };
/** A page's address: an article's /wiki/ address, the only Wikipedia path read, or a hockeyarchives.info ('ha') path. */
export const pageUrl = (lang, title) => (lang === HOCKEYARCHIVES ? `https://www.hockeyarchives.info/${title}`
  : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`);
/**
 * Where a page is cached: <lang>/<title, spaces as underscores, characters a file name may not hold percent-encoded>.html,
 * a hockeyarchives.info page at ha/<its path>.
 */
export const fileOf = ref => {
  const { lang, title } = refOf(ref);
  if (lang === HOCKEYARCHIVES) return `${HOCKEYARCHIVES}/${title}`;
  return `${lang}/${title.replace(/ /g, '_').replace(/[\\/:*?"<>|%]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)}.html`;
};

/** Every page the tournaments read, each with what it is read for. */
export function pagesOf(sources) {
  const pages = new Map();
  const use = (ref, what) => {
    if (!pages.has(ref)) pages.set(ref, new Set());
    pages.get(ref).add(what);
  };
  for (const t of sources.tournaments) {
    for (const source of t.games) use(source.page, `${t.id} games`);
    for (const source of t.rosters ?? []) for (const ref of [source.page ?? source.index, ...(source.pages ?? [])]) use(ref, `${t.id} rosters`);
    for (const source of t.honours ?? []) use(source.page, `${t.id} honours`);
  }
  return [...pages].map(([ref, uses]) => ({ ...refOf(ref), ref, file: fileOf(ref), usedFor: [...uses] }));
}

/** Download each page not yet in the cache, one at a time. */
async function fetchPages(dir, sources) {
  for (const page of pagesOf(sources)) {
    const at = path.join(dir, page.file);
    if (existsSync(at)) continue;
    const url = pageUrl(page.lang, page.title);
    console.log(`Saving ${url}`);
    const response = await politeFetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (page.lang !== HOCKEYARCHIVES) pageOf(bytes.toString('utf8'));
    await mkdir(path.dirname(at), { recursive: true });
    await writeFile(at, bytes);
    await wait(GAP);
  }
}

/** A page reader: 'lang:Title' → its HTML, checked against its pin when `pins` are given. */
function pageReader(dir, pins) {
  const cache = new Map();
  const byRef = new Map((pins ?? []).map(pin => [`${pin.lang}:${pin.title}`, pin]));
  return ref => {
    if (cache.has(ref)) return cache.get(ref);
    const file = fileOf(ref);
    const at = path.join(dir, file);
    if (!existsSync(at)) throw new Error(`${at} is missing: node scripts/sync-hockey-internationals.mjs --fetch downloads ${pageUrl(refOf(ref).lang, refOf(ref).title)}`);
    const bytes = readFileSync(at);
    const html = textOfPage(refOf(ref).lang, bytes);
    if (pins) {
      const pin = byRef.get(ref);
      if (!pin) throw new Error(`${ref} is not pinned: run --pin after a deliberate download`);
      if (sha256(bytes) !== pin.sha256 || bytes.length !== pin.bytes) throw new Error(`${at} is not the pinned page (SHA-256 ${sha256(bytes)}, ${bytes.length} bytes)`);
      const shown = pin.lang === HOCKEYARCHIVES ? { page: null, revision: null } : pageOf(html);
      if (shown.page !== pin.page || shown.revision !== pin.revision) throw new Error(`${file} shows ${shown.page} revision ${shown.revision}, not ${pin.page} revision ${pin.revision}`);
    }
    cache.set(ref, html);
    return html;
  };
}

/** Every tournament, parsed. */
const parseAll = (sources, page) => sources.tournaments.map(config => tournamentOf(config, page));

/** The linked people of the parsed tournaments: `{ titles: Map lang → Set, redirects: Set 'lang:title' }`. */
function linkedOf(parsed) {
  const titles = new Map();
  const redirects = new Set();
  const add = person => {
    if (!person.title) return;
    if (person.redirect) { redirects.add(`${person.lang}:${person.title}`); return; }
    if (!titles.has(person.lang)) titles.set(person.lang, new Set());
    titles.get(person.lang).add(person.title);
  };
  for (const t of parsed) {
    for (const list of t.rosters.values()) list.forEach(add);
    t.honours.forEach(h => add(h.person));
  }
  return { titles, redirects };
}

/** Follow each redirect not yet followed: the article it leads to, its revision and item (from the page), saved in the cache. */
async function fetchRedirects(dir, redirects) {
  const at = path.join(dir, REDIRECTS);
  const known = existsSync(at) ? JSON.parse(await readFile(at, 'utf8')) : {};
  const todo = [...redirects].filter(ref => !known[ref]).sort();
  if (todo.length) console.log(`Following ${todo.length} redirects`);
  for (const ref of todo) {
    const { lang, title } = refOf(ref);
    const url = pageUrl(lang, title);
    const response = await politeFetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    const shown = pageOf(await response.text());
    known[ref] = { page: shown.page, revision: shown.revision, item: shown.item };
    await writeFile(at, `${JSON.stringify(sortKeys(known), null, 1)}\n`);
    await wait(GAP);
  }
}

const sortKeys = object => Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const literal = text => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** The query asking which Wikidata item each of `titles` (one wiki's articles) is about. */
export const itemsQuery = (lang, titles) => `SELECT ?title ?item WHERE {
  VALUES ?title { ${titles.map(title => `${literal(title)}@${lang}`).join(' ')} }
  ?article schema:name ?title ; schema:isPartOf <https://${lang}.wikipedia.org/> ; schema:about ?item .
}`;

/** The query asking each item's English label, birth date, positions and Hockey-Reference, NHL.com and Elite Prospects ids. */
export const factsQuery = items => `SELECT ?item ?label ?born ?position ?href ?nhl ?ep WHERE {
  VALUES ?item { ${items.map(item => `wd:${item}`).join(' ')} }
  OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }
  OPTIONAL { ?item wdt:P569 ?born }
  OPTIONAL { ?item wdt:P413 ?p . ?p rdfs:label ?position . FILTER(LANG(?position) = "en") }
  OPTIONAL { ?item wdt:P3598 ?href }
  OPTIONAL { ?item wdt:P3522 ?nhl }
  OPTIONAL { ?item wdt:P2481 ?ep }
}`;

/** The cached Wikidata answers: `[{ file, kind, lang?, asked, answer }]`. */
async function cachedAnswers(dir, pins) {
  const folder = path.join(dir, WIKIDATA);
  const files = pins ? pins.map(pin => pin.file) : existsSync(folder) ? (await readdir(folder)).filter(f => f.endsWith('.json')).sort().map(f => `${WIKIDATA}/${f}`) : [];
  const out = [];
  for (const file of files) {
    const bytes = await readFile(path.join(dir, file));
    const pin = pins?.find(p => p.file === file);
    if (pin && (sha256(bytes) !== pin.sha256 || bytes.length !== pin.bytes)) throw new Error(`${file} is not the pinned Wikidata answer`);
    out.push({ file, ...JSON.parse(bytes.toString('utf8')) });
  }
  return out;
}

let lastQuery = 0;
/** Ask QLever once, at least 65 s after the last query; after an HTTP 429, once more 3 minutes later. */
async function ask(query) {
  await wait(Math.max(0, lastQuery + QUERY_GAP - Date.now()));
  try {
    lastQuery = Date.now();
    return await askWikidata(query, { signal: AbortSignal.timeout(300000) });
  } catch (error) {
    if (error.status !== 429) throw error;
    console.log('QLever answered HTTP 429: asking once more in 3 minutes');
    await wait(RETRY_AFTER_429);
    lastQuery = Date.now();
    return askWikidata(query, { signal: AbortSignal.timeout(300000) });
  }
}

/** Ask, in batches, what the cache has not answered, saving each answer under its query's hash. */
async function askMissing(dir, answers, kind, lang, wanted, queryOf) {
  const asked = new Set(answers.filter(a => a.kind === kind && (a.lang ?? null) === lang).flatMap(a => a.asked));
  const todo = [...wanted].filter(x => !asked.has(x)).sort();
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const query = queryOf(batch);
    console.log(`Asking Wikidata (${kind}${lang ? ` ${lang}` : ''}): ${batch.length} of ${todo.length - i}`);
    const answer = await ask(query);
    const file = `${WIKIDATA}/${sha256(query).slice(0, 16)}.json`;
    const record = { query, kind, ...(lang ? { lang } : {}), asked: batch, answer };
    await mkdir(path.join(dir, WIKIDATA), { recursive: true });
    await writeFile(path.join(dir, file), `${JSON.stringify(record)}\n`);
    answers.push({ file, ...record });
  }
}

/**
 * Wikidata's answers and the followed redirects as the facts read them. With no answers at all (Wikidata not yet
 * consulted: `consulted` false) an article has no item and an item no facts beyond its page's; with any, an article or
 * item never asked is an error.
 */
export function identityOf(answers, redirects) {
  const consulted = answers.length > 0;
  const items = new Map();
  const facts = new Map();
  for (const a of answers) {
    if (a.kind === 'items') {
      for (const title of a.asked) if (!items.has(`${a.lang}:${title}`)) items.set(`${a.lang}:${title}`, null);
      for (const row of a.answer.results.bindings) items.set(`${a.lang}:${row.title.value}`, row.item.value.replace(/^.*\//, ''));
    } else if (a.kind === 'facts') {
      for (const qid of a.asked) if (!facts.has(qid)) facts.set(qid, { labels: new Set(), born: new Set(), positions: new Set(), href: new Set(), nhl: new Set(), ep: new Set() });
      for (const row of a.answer.results.bindings) {
        const f = facts.get(row.item.value.replace(/^.*\//, ''));
        if (!f) continue;
        if (row.label) f.labels.add(row.label.value);
        if (row.born && /^\d{4}-\d\d-\d\d/.test(row.born.value)) f.born.add(row.born.value.slice(0, 10));
        if (row.position) f.positions.add(row.position.value.toLowerCase());
        if (row.href) f.href.add(row.href.value);
        if (row.nhl) f.nhl.add(row.nhl.value);
        if (row.ep) f.ep.add(row.ep.value);
      }
    }
  }
  const first = set => [...set].sort()[0] ?? null;
  const ORDER = ['G', 'D', 'C', 'LW', 'RW', 'W', 'F'];
  return {
    items,
    consulted,
    item(lang, title) {
      const key = `${lang}:${title}`;
      if (!items.has(key) && !consulted) return null;
      if (!items.has(key)) throw new Error(`${key} was never asked of Wikidata: run --fetch`);
      return items.get(key);
    },
    redirect(lang, title) {
      const found = redirects[`${lang}:${title}`];
      if (!found) throw new Error(`${lang}:${title} is a redirect never followed: run --fetch`);
      return { title: found.page, item: found.item };
    },
    facts(qid) {
      const f = facts.get(qid);
      if (!f && !consulted) return null;
      if (!f) throw new Error(`${qid}'s facts were never asked of Wikidata: run --fetch`);
      const positions = [...new Set([...f.positions].map(label => POSITION_LABELS[label]).filter(Boolean))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      return { label: first(f.labels), born: first(f.born), positions, hrefId: first(f.href), nhlId: first(f.nhl), epId: first(f.ep) };
    },
    asked: qid => facts.has(qid),
  };
}

/** Record each cached page's revision, the page it shows, its SHA-256 and size, and the cached answers'. */
async function pinAll(dir, sources) {
  const pages = [];
  for (const page of pagesOf(sources)) {
    const bytes = await readFile(path.join(dir, page.file));
    const shown = page.lang === HOCKEYARCHIVES ? { page: null, revision: null } : pageOf(bytes.toString('utf8'));
    pages.push({ lang: page.lang, title: page.title, file: page.file, page: shown.page, revision: shown.revision, sha256: sha256(bytes), bytes: bytes.length, usedFor: page.usedFor });
  }
  if (!existsSync(path.join(dir, REDIRECTS))) await writeFile(path.join(dir, REDIRECTS), '{}\n');
  const redirectBytes = await readFile(path.join(dir, REDIRECTS));
  const answers = [];
  for (const a of await cachedAnswers(dir, null)) {
    const bytes = await readFile(path.join(dir, a.file));
    answers.push({ file: a.file, kind: a.kind, ...(a.lang ? { lang: a.lang } : {}), asked: a.asked.length, sha256: sha256(bytes), bytes: bytes.length });
  }
  Object.assign(sources, { retrieved: new Date().toISOString().slice(0, 10), pages, redirects: { file: REDIRECTS, sha256: sha256(redirectBytes), bytes: redirectBytes.length }, wikidata: answers });
  await writeFile(SOURCES, `${JSON.stringify(sources, null, 1)}\n`);
  console.log(`Pinned ${pages.length} pages, ${answers.length} Wikidata answers and the followed redirects in ${path.relative(root, SOURCES)}`);
}

/** The followed redirects, checked against their pin when there is one. */
async function redirectsOf(dir, pin) {
  const at = path.join(dir, REDIRECTS);
  if (!existsSync(at)) return {};
  const bytes = await readFile(at);
  if (pin && (sha256(bytes) !== pin.sha256 || bytes.length !== pin.bytes)) throw new Error(`${at} is not the pinned file of followed redirects`);
  return JSON.parse(bytes.toString('utf8'));
}

/**
 * The Hockey Databank's player id of each Hockey-Reference id it lists (its Master.csv, as scripts/sync-nhl-seasons.mjs
 * pinned it in data-src/nhl-seasons/: 69 of its players' ids are not their Hockey-Reference ids), so that the season build
 * finds a player in a season computed from the databank (scripts/lib/hockey-nations.mjs) without the databank. Null where
 * the databank is not in the cache.
 */
async function databankIds(dir) {
  const at = path.join(dir, '..', 'nhl-seasons', DATABANK_MASTER);
  if (!existsSync(at)) return null;
  const pin = JSON.parse(await readFile(path.join(root, 'scripts/data/nhl-seasons-sources.json'), 'utf8'));
  const pinned = Object.entries(pin).flatMap(([, v]) => (v && typeof v === 'object' && v[DATABANK_MASTER] ? [v[DATABANK_MASTER]] : []))[0];
  const bytes = await readFile(at);
  if (!pinned || sha256(bytes) !== pinned.sha256) throw new Error(`${at} is not the Hockey Databank's pinned Master.csv`);
  return new Map(csvRecords(bytes.toString('utf8')).filter(r => r.hrefID && r.playerID).map(r => [r.hrefID, r.playerID]));
}

/** Build the facts from the cache (checked against the pins unless `unpinned`): `{ facts, parsed, unmatched }`. */
export async function build(dir, sources, { unpinned = false } = {}) {
  const page = pageReader(dir, unpinned ? null : sources.pages);
  const parsed = parseAll(sources, page);
  const answers = await cachedAnswers(dir, unpinned ? null : sources.wikidata ?? []);
  const identity = identityOf(answers, await redirectsOf(dir, unpinned ? null : sources.redirects));
  const { facts, unmatched } = factsOf(parsed, identity, identity.consulted ? NOTE : `${NOTE} ${NOT_CONSULTED}`);
  // Each player's Hockey Databank id beside his Hockey-Reference id.
  const databank = await databankIds(dir);
  for (const [key, { hrefId, nhlId, epId, ...rest }] of Object.entries(facts.players)) {
    facts.players[key] = { ...rest, hrefId, hdbId: (hrefId && databank?.get(hrefId)) ?? null, nhlId, epId };
  }
  return { facts, parsed, unmatched, consulted: identity.consulted };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sources = JSON.parse(await readFile(SOURCES, 'utf8'));
  const dir = path.join(path.resolve(args.data ?? path.join(root, 'data-src')), FOLDER);
  if (args.fetch) {
    await fetchPages(dir, sources);
    const parsed = parseAll(sources, pageReader(dir, null));
    const { titles, redirects } = linkedOf(parsed);
    await fetchRedirects(dir, redirects);
    const answers = await cachedAnswers(dir, null);
    for (const [lang, set] of [...titles].sort(([a], [b]) => a.localeCompare(b))) await askMissing(dir, answers, 'items', lang, set, batch => itemsQuery(lang, batch));
    const followed = await redirectsOf(dir, null);
    const qids = new Set([...identityOf(answers, followed).items.values(), ...Object.values(followed).map(r => r.item)].filter(Boolean));
    await askMissing(dir, answers, 'facts', null, qids, factsQuery);
  }
  if (args.pin) await pinAll(dir, sources);
  const { facts, parsed, unmatched, consulted } = await build(dir, sources);
  if (!consulted) console.warn('Wikidata\'s answers are not in the cache: players are keyed by article, without Wikidata\'s facts (run --fetch, then --pin)');
  const text = factsText(facts);
  const games = facts.tournaments.reduce((n, t) => n + t.games.length, 0);
  const summary = `${facts.tournaments.length} tournaments, ${games} games, ${Object.keys(facts.players).length} players`;
  for (const line of unmatched) console.warn(`An honour's player not found among the rosters: ${line}`);
  const checks = parsed.flatMap(t => t.checks.map(check => ({ id: t.head.id, ...check })));
  console.log(`Standings checked: ${checks.filter(c => c.ok).length} of ${checks.length} tables agree with the games`);
  if (args.check) {
    const current = existsSync(FACTS) ? (await readFile(FACTS, 'utf8')).replace(/\r\n/g, '\n') : null;
    if (current !== text) { console.error(`differs: ${path.relative(root, FACTS)}`); process.exit(1); }
    console.log(`Verified ${path.relative(root, FACTS)} byte for byte: ${summary}.`);
    return;
  }
  await writeFile(FACTS, text);
  console.log(`Wrote ${path.relative(root, FACTS)}: ${summary}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

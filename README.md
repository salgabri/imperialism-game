# Imperialism

A world-conquest simulation where sport decides borders. Every nation starts
holding its own territory. Win a match and you annex **everything** the loser
holds and claim one player. Spectators automatically sign the highest-rated
player; managers choose from three candidates ranked by lineup improvement.
Last team standing takes the map.

Pick your sport at kick-off:

| Sport | Lineup | Clock | Level game |
| --- | --- | --- | --- |
| Football, and women's football | XI in a 4-4-2 | 90 minutes | extra time, then a penalty shootout (in earlier seasons the rules of their day: the drawing of lots to 1969/70, the golden goal 1995/96–2001/02, the silver goal 2002/03–2003/04; women's football's golden goal 1996/97–2003/04) |
| Basketball | starting five | 40 minutes for nations and EuroLeague clubs (FIBA), 48 for NBA clubs | overtime periods |
| American football | 23 starters: 11 on offence, the nickel defence, the kicker | 60 minutes | overtime periods |
| College football | 23 starters, as American football's | 60 minutes | college overtime: a possession each from the 25, two-point plays from the third period |
| Baseball | the batting order's nine (with a designated hitter), the starter and three relievers | 9 innings | extra innings (each half from 2020 with a runner on second) |
| Ice hockey | four lines, three pairs and the goalie | 60 minutes | sudden-death overtime, then a shoot-out |
| Tennis, and women's tennis | a Davis Cup (or Billie Jean King Cup) team: No. 1 and No. 2 in the singles, a doubles pair | five rubbers, first to three, each best of three sets; an earlier season plays its year's ([format by year](#tennis-seasons)) | none: a tie always has a winner |
| Rugby: nations and European clubs (union) | the matchday 23: fifteen and eight replacements (in earlier seasons the replacements of their day: none before 1968/69, injuries only to 1995/96) | 80 minutes, a try five points (three to 1970/71, four to 1991/92) | extra time in sudden death: the first score wins, and after twenty minutes a last drop goal |
| Rugby: NRL clubs (rugby league) | the matchday 17: thirteen and four on the bench | 80 minutes | golden point (in earlier seasons the rules of their day: before 2003 the finals' twenty minutes of extra time, played in full) |
| Rocket League | three a side, a nation's best of its five | best of seven five-minute games | sudden-death overtime in a level game; a series always has a winner |
| Counter-Strike | five a side, a nation's best of its seven | best of three maps, each first to 13 rounds | overtimes of six rounds from 12–12; a series always has a winner |
| Valorant | five a side, a nation's best of its seven | best of three maps, each first to 13 rounds | two clear rounds in overtime from 12–12; a series always has a winner |
| League of Legends | one player in each of five roles, a nation's or a club's seven | best of five games, each until a Nexus falls | none: a game always has a winner |

And pick who fights:

- **Nations** — 176 nations on the map, each team starting on its own homeland. England,
  Scotland, Wales and Northern Ireland are four teams on four shapes, as in football.
  Basketball, baseball, ice hockey, both tennis games and the esports field them as one team, Great
  Britain (GBR), under the Union Jack, and so does women's football's 2012 Olympic tournament
  ([its season](#the-world-cups-and-olympic-tournaments-1991-to-2015-computed)). A sport fields 173 at most: those four play Great Britain
  as one, and football leaves out Tonga, Samoa and the Cook Islands, whose players no
  source rates ([Pacific islands](docs/design/pacific-islands.md)). A nation fields a team
  only with a **real side**, its own rated players holding at least half the lineup, and
  every other nation's land stays neutral: 173 nations play football, 63 Valorant, 57 Rocket League, 52
  tennis, 45 women's tennis, 47 basketball, 40 Counter-Strike, 40 League of Legends, 36 women's football, 15 rugby, 12
  baseball and 7 ice hockey. Football's earlier seasons go further: each fields every nation of its day that
  played, a generated player in each place no source names ([one scale](#every-nation-one-scale)). Otherwise no team is
  made up of generated players or nearly empty.
- **Clubs** — Europe's 124 strongest football clubs on [their map of
  Europe](#the-europe-maps), each on land in its own country, 84 women's clubs (Europe's 68
  on [their maps of Europe](#womens-football-on-the-europe-maps), the NWSL's 16 on [theirs](#the-nwsl-map) of the USA), all 30 NBA
  franchises on [their own map](#the-nba-map) of the USA and Canada, the EuroLeague's 20 clubs
  on [theirs](#the-euroleague-map) of Europe, all 32 NFL
  franchises on [theirs](#the-nfl-map) of the USA, all 138 FBS college football schools on [theirs](#the-fbs-map) of
  the USA, Hawaii included, all 30 MLB clubs on
  [theirs](#the-mlb-map) of the USA and Canada, all 32 NHL clubs on
  [theirs](#the-nhl-map), and rugby's: the 36 European clubs of the Premiership, the Top 14 and the URC on [theirs](#the-rugby-europe-map)
  of Europe, playing union, or all 17 NRL clubs on [theirs](#the-nrl-map) of Australia and New Zealand, playing rugby league, and
  Counter-Strike's 32 orgs of the year on [their world map](#counter-strike-clubs), each in its org's home country. Real Madrid annexes territory
  exactly the way Spain does. American football and college football are played by clubs only, tennis,
  women's tennis and the other esports by nations only.
- **One country's clubs** — a country's top football clubs (100 for the biggest
  leagues, fewer for smaller ones, or as many as you choose) on that country's own
  map, split into 100 sections ([domestic campaigns](#domestic-campaigns)).

Everything outside the match — territory, the spinner, targeting, conquest,
autosave, the map — is sport- and layer-agnostic. A sport supplies its own roster
data, lineup shape, match model and vocabulary (`words`) from `src/sports/`; adding
American football took one module, its club file, its lineup plan and its squad
field ([design notes](docs/design/american-football.md)), and college football plays that model under college
rules: more possessions, the college game's kicking and tries, a steeper edge for its wider spread of schools, and
college overtime ([design notes](docs/design/college-football.md)). Baseball added the sport's
own match clock (half-innings, not minutes) and nations by birthplace
([design notes](docs/design/baseball.md)). Ice hockey's ratings are partly estimates, each
marked as one ([design notes](docs/design/hockey.md)), women's football plays
under football's rulebook with its own players ([design notes](docs/design/womens-football.md)), and rugby is one sport of
two codes, as basketball's NBA and EuroLeague each keep their own rules. Its NRL clubs play rugby league, Rugby League 26's
NRL in five-minute slices to golden point ([design notes](docs/design/rugby-league.md)); its nations (the Six Nations
among them) and Europe's Premiership, Top 14 and URC clubs play union, the same slices under union's points (a try five, a
penalty goal and a drop goal three) and sudden-death extra time. As no game publishes union ratings, union's are computed
from RugbyPass's team sheets and match stats, the nations down to New Zealand's, Australia's and Japan's from Super Rugby
Pacific and League One, every rating marked an estimate ([design notes](docs/design/rugby-union.md)).
Tennis plays Davis Cup ties between nations, its players rated by their Elo
([design notes](docs/design/tennis.md)), and women's tennis the Billie Jean King Cup's, the WTA's players
by their Elo, with the WTA's serve ([design notes](docs/design/womens-tennis.md)). Rocket League, the first esport, plays
the RLCS's best-of-seven series between nations and between its organisations, each on a world map of their own, its
players rated by an Elo built from every series Liquipedia records ([design notes](docs/design/rocket-league.md)). Counter-Strike, the second, plays best-of-three series of maps
round by round, its players rated by the same Elo, map by map ([design notes](docs/design/counter-strike.md)). Valorant, the
third, plays best-of-three series of maps round by round with the economy of its pistol rounds, its players rated by an Elo
of vlr.gg's results ([design notes](docs/design/valorant.md)), and League of Legends, the fourth, best-of-five series between
nations, or the strongest 32 clubs of the first-tier leagues, of one player a role, its players rated by an Elo of gol.gg's
results ([design notes](docs/design/league-of-legends.md)).

Originally implemented from the `Football Imperialism.dc.html` design in the
[Football Imperialism Game](https://claude.ai/design/p/440e3f09-8445-4fa3-8acb-531957f27c9b)
Claude Design project.

The current interface is that project's **v4 redesign**: modern, flat and calm.
It pairs a grand-strategy map (Europa Universalis) with dense football-management
data (Football Manager). Surfaces are light (`#f5f5f2` with white panels) with
square corners and no textures, glows or gradients. One clay accent (`#9c5a43`)
marks your team and the primary action, and cobalt (`#2f54eb`) marks the next
opponent. Archivo and Archivo Narrow are the only faces loaded. They are
self-hosted with their open-font licenses in `public/fonts`, so no external font
service is needed. The Alegreya files and `public/textures/cartographic-paper.png`
remain in the repository but are no longer used. Map names wait for their font
metrics before switching faces. The [v4 redesign record](docs/design/v4-redesign.md)
lists the binding decisions, the architecture and the known deviations. Earlier
notes in `docs/design/` are kept as history.

## Running it

```bash
npm install
npm run dev         # dev server, prints a localhost URL
npm run build       # production bundle into dist/: installable, plays offline
npm run preview     # serve dist/ locally (the dev server has no service worker)
npm test            # complete automated regression suite
npm run smoke       # headless: plays campaigns to completion and checks invariants
npm run smoke -- --scenarios=england # only the smoke scenarios whose names match
npm run smoke -- --campaign-only=7   # one scenario by index (also --resume-only=<i>, --manager-only)
npm run balance -- --runs=12 # seeded odds, acquisitions and campaign balance report
npm run test:simulation # score distributions, RNG, tie-breaks, odds, live ticker and real-league realism
npm run simulation:report -- --samples=200000 --out=docs/design/match-simulation-report.json
npm run simulation:realism -- --seasons=40 # whole league seasons beside the real leagues' figures
npm run test:experience # pause, manager choice, series and checkpoint integration
npm run test:reachability # every offered theatre and disconnected final opponents
npm run test:map-fonts # font-loading, fallback and geographic remeasurement checks
npm run test:duel-draw # selection, staged timing, cancellation and kickoff checks
npm run test:draw-compass # compass, route, zoom and reduced-motion rendering
npm run test:map-viewport # minimal camera reveal and world-edge checks
npm run test:targeting # intervening borders, islands, neutral land and real Europe
npm run test:flag-symbols # symbol proportions, land fitting and generated asset integrity
npm run build:flag-symbols # regenerate reviewed field/emblem assets after source review
npm run build:flag-fits # re-read every flag's stretch kind and edge colours after a flag changes (--check to verify)
npm run preview:flag-fits # before/after sheet of whole-flag fitting, docs/design/flag-fit-review.html
npm run sync-flags  # re-vendor flag SVGs after editing src/data/flags.js
npm run build:historic-flags # redraw the federations of the day's public-domain flags (--check to verify)
npm run sync:ea-fc       # snapshot EA FC 27 from EA's ratings API into scripts/data/ea-fc27.csv (network, cached)
npm run build-rosters   # regenerate football squads from an EA FC player CSV
npm run sync:reep-bridge # reduce the pinned Reep register in data-src/reep/ to the football person keys, scripts/data/reep-bridge.json (--check to verify)
npm run validate:football # score the football squads against World Football Elo and real results (docs/design/football-gate/; fetches eloratings.net's tables once)
npm run engine-scale:football # measure the built-in football squads' scale, odds and campaign length against the squads they replaced (about a minute); then validate:football -- --engine-scale-only carries it into the report without Elo
npm run build-basketball # regenerate the basketball fives, rated by the built-in NBA 2K (pinned 2K Archive page)
npm run sync:fiba-results # FIBA's 2023–2026 men's games from 34 pinned Wikipedia articles in data-src/fiba-results/, the evidence the nations' check reads (--fetch reads missing pages; --check compares byte for byte)
npm run build-clubs      # regenerate the club layer for both sports
npm run sync:domestic-clubs # country club snapshots from the cache (EFEM requests need permission)
npm run sync:club-logos  # club crests: Wikidata via QLever (network, cached), Wikipedia's answers from the pinned cache only
npm run sync:club-logos -- --pages # only the crests club-logos.json "pages" and "cuts" name, from their file pages (network, cached)
npm run build:club-colours # re-read each club's colour from its crest after a crest or correction changes (--check to verify)
npm run build:domestic   # rebuild country maps from snapshots and boundaries (about 3 minutes)
npm run test:domestic    # country maps, sections and seeded country campaigns
npm run map:score        # score every club map and cut against docs/design/map-score.json (--base: what changed; --write: record it, with the review page)
npm run build:ea-seasons # rebuild the built-in earlier seasons from the pinned EA export in data-src/ea-leone/
npm run sync:early-nationalities # ask Wikidata (via QLever) for the FIFA 05 and FIFA 06 nationalities no later edition has (network, cached)
npm run sync:world-cup-seasons # read the pinned World Cup, results and Wikipedia sources in data-src/ into scripts/data/world-cup-seasons/
npm run build:world-cup-seasons # rebuild the computed World Cup seasons 1961/62 to 1993/94 from those facts (offline; --check to verify)
npm run sync:national-team-seasons # read the pinned Wikidata answers (via QLever), results and Ballon d'Or pages in data-src/ into scripts/data/national-team-seasons/ (--fetch downloads what is missing)
npm run build:national-team-seasons # rebuild the computed seasons before and between those World Cups, 1960/61 and 1962/63 to 1992/93, from those facts (offline; --check to verify)
npm run build:football-set -- --cm0102=data-src/cm0102/<folder> # local season from your own CM 01/02 database
npm run build:nba-seasons # rebuild the earlier basketball seasons from the pinned 2K Archive page and sources in data-src/, with each season's EuroLeague from 1991/92
npm run sync:euroleague  # snapshot the EuroLeague's rosters and box scores from its public API into scripts/data/euroleague-2026-27.json (network, cached)
npm run sync:euroleague-seasons # snapshot its seasons 2000/01 to 2025/26 (clubs, every player's box score) into scripts/data/euroleague-seasons/ (network, cached)
npm run sync:fiba-history # read FIBA's history pages (championships, every game and player line, cached in data-src/fiba-history/) into scripts/data/fiba-history/ (--fetch downloads what is missing)
npm run build:european-cup-snapshots # rebuild the EuroLeague's seasons 1991/92 to 1999/2000 (FIBA's European League) from those facts into scripts/data/euroleague-seasons/ (--check to verify)
npm run build:fiba-seasons # rebuild basketball's national-team seasons 1946/47 to 2025/26 from those facts (--check compares byte for byte)
npm run build:euroleague # rebuild the EuroLeague's clubs, every rating an estimate from that snapshot, and the earlier seasons' league figures and audit (--check compares byte for byte)
npm run sync:madden      # snapshot Madden NFL ratings from EA's site into scripts/data/madden-nfl-27.json (network, cached)
npm run build-nfl        # rebuild the NFL clubs from that snapshot (--check compares byte for byte)
npm run sync:college-football # snapshot College Football 27 ratings from EA's site into scripts/data/college-football-27.json (network, cached)
npm run build-college-football # rebuild the 138 FBS schools from that snapshot (--check compares byte for byte)
npm run sync:cfb-seasons # snapshot the FBS seasons 2004–2025 from sportsdataverse's pinned files in data-src/cfb-history/ (--fetch downloads them politely, --tune refits the weights, --validate measures 2004–2008's rebuilt rosters; --check compares byte for byte)
npm run sync:cfb-early # snapshot the college football seasons before 2004 from the pinned sources in data-src/cfb-early/ (James Howell's scores, Wikipedia's team-season articles and honours, Pro Football Archives' drafts; --fetch downloads them politely, --pin, --tune, --coverage, --manifest; --check compares byte for byte)
npm run build:cfb-seasons # rebuild the earlier college football seasons from those snapshots (--check compares byte for byte)
npm run build:college-scoring # the FBS's scoring season by season, 2004–2025, from the same pinned tables (before 2004 from the NCAA records book's yearly trends), and each season's matchup (--check compares byte for byte; rerun after the seasons change)
npm run build:nfl-scoring # the NFL's and AFL's scoring season by season, 1960–2024, from Pro Football Archives' pages (--fetch saves missing pages politely; --check compares byte for byte)
npm run sync:mlb-the-show # snapshot MLB The Show's Live cards from its public API into scripts/data/mlb-the-show-26.json (network, cached)
npm run build-mlb        # rebuild the MLB clubs and the baseball nations from that snapshot (--check compares byte for byte)
npm run import:mlb-war   # rebuild the 1901–2017 baseball snapshots from the pinned WAR and Baseball Databank files in data-src/mlb-war/ (--check compares byte for byte)
npm run sync:mlb-league-runs # each club's runs and shutouts from MLB's Stats API for the seasons after the Databank's (network; writes scripts/data/mlb-league-runs.json)
npm run sync:mlb-interleague # the AL's and NL's interleague records of 1997–2017 from the pinned Wikipedia article in data-src/mlb-interleague/ (--fetch reads it once; --check compares byte for byte)
npm run build:mlb-map    # rebuild MLB's maps of the USA and Canada, today's and the 43 of earlier seasons (about 12 minutes; --check compares byte for byte)
npm run sync:nhl         # snapshot EA's NHL 27 ratings and the NHL's rosters and statistics into scripts/data/nhl-27.json (the NHL's from the cache only; no --refresh)
npm run build-hockey     # rebuild the NHL clubs and the hockey nations from that snapshot (--check compares byte for byte)
npm run build:nhl-map    # rebuild the NHL's maps of the USA and Canada, today's and the earlier seasons' (about 10 minutes; --check compares byte for byte)
npm run build:nhl-league # each earlier NHL season's goals and scoring factor, and the playoff overtimes (--fetch saves missing NHL.com pages; --check compares byte for byte)
npm run sync:rugby-union # snapshot RugbyPass's games of 2023/24–2025/26 (the Premiership, Top 14, URC, both European cups, Super Rugby Pacific, League One and every Test) into scripts/data/rugby-union-2025-26.json (--fetch downloads what data-src/rugby-union/ lacks; network, cached)
npm run build-rugby-union # compute rugby union's clubs, nations and audit from that snapshot (--check compares byte for byte)
npm run sync:rugby-union -- --earlier # the same for the earlier club seasons, every game of 2021/22–2024/25, into scripts/data/rugby-union-2021-25.json (read by npm run build:rugby-union-seasons)
npm run sync:nrl         # snapshot Rugby League 26's NRL ratings, Zero Tackle's profiles and NRL.com's 2025 team lists into scripts/data/rugby-league-26.json (network, cached)
npm run build-rugby-league # rebuild the NRL clubs and the rugby league nations from that snapshot (--check compares byte for byte)
npm run build:nrl-map    # rebuild the NRL's map of Australia and New Zealand (seconds; --check compares byte for byte)
npm run build:nrl-league # each earlier rugby league season's tries, field goals and points and its scoring (about 30 seconds; --check compares byte for byte)
npm run sync:ea-fc-women # snapshot EA FC's women's players from its public API into scripts/data/ea-fc27-women.csv (network, cached)
npm run build-womens-football # rebuild the women's nations and clubs from that snapshot (--check compares byte for byte)
npm run sync:womens-tournament-seasons # read the pinned World Cup database, women's results, Wikipedia and RSSSF pages in data-src/ into scripts/data/womens-tournament-seasons/ (--fetch downloads what is missing)
npm run build:womens-tournament-seasons # rebuild the computed women's World Cups and Olympic tournaments, 1991/92 to 2014/15, from those facts (offline; --check to verify)
npm run sync:tennis      # snapshot Tennis Abstract's men's Elo ratings and countries into scripts/data/tennis-elo.json (network, cached)
npm run build-tennis     # rebuild the tennis nations from that snapshot (--check compares byte for byte)
npm run sync:womens-tennis # snapshot Tennis Abstract's women's Elo ratings and countries into scripts/data/womens-tennis-elo.json (network, cached)
npm run build-womens-tennis # rebuild the women's tennis nations from that snapshot (--check compares byte for byte)
npm run sync:rocket-league # Rocket League's player Elo from a Liquipedia export saved by hand in data-src/liquipedia/ (no network) into scripts/data/rocket-league-elo.json
npm run build-rocket-league # rebuild the Rocket League nations and clubs from that snapshot (--check compares byte for byte)
npm run build:rocket-league-seasons # rebuild Rocket League's earlier seasons, 2016-2025, from the sync's year-end snapshots (--check)
npm run sync:counter-strike # Counter-Strike's player Elo from Liquipedia exports saved by hand in data-src/liquipedia-counterstrike/ (no network) into scripts/data/counter-strike-elo.json
npm run build-counter-strike # rebuild the Counter-Strike nations from that snapshot (--check compares byte for byte)
npm run build:counter-strike-seasons # rebuild Counter-Strike's earlier seasons, 2001-2025, from the sync's year-end snapshots (--check)
node scripts/build-esports-maps.mjs --only=counter-strike # rebuild Counter-Strike's club world maps (cs, cs2003-cs2025) from the clubs and scripts/data/esports-org-homes.json (--check)
npm run sync:valorant    # Valorant's player Elo from vlr.gg's results cached in data-src/vlr/ into scripts/data/valorant-elo.json (--fetch fetches the pages the cache lacks)
npm run build-valorant   # rebuild the Valorant nations from that snapshot (--check compares byte for byte)
npm run build:valorant-seasons # rebuild Valorant's earlier seasons, 2023-2025, from the sync's year-end snapshots (--check)
npm run sync:league-of-legends # League of Legends' player Elo from gol.gg's results cached in data-src/golgg/ into scripts/data/league-of-legends-elo.json (--fetch fetches the pages the cache lacks)
npm run build-league-of-legends # rebuild the League of Legends nations from that snapshot (--check compares byte for byte)
npm run sync:league-of-legends-countries # the countries gol.gg lacks for players of 2016-2025, from esportsearnings.com and Wikidata, into scripts/data/league-of-legends-countries.json (--fetch)
npm run sync:league-of-legends-seasons # League of Legends' 2016-2025 line-ups worked out from gol.gg's match and players lists, rated at each year's end into scripts/data/league-of-legends-seasons/ (--fetch, a page every 10 s)
npm run build:league-of-legends-seasons # rebuild League of Legends' earlier seasons, 2016-2025, from those year-end snapshots (--check)
node scripts/build-esports-maps.mjs --only=league-of-legends # rebuild League of Legends' club world maps (lol, lol2016-lol2025) from the clubs and scripts/data/esports-org-homes.json (--check)
npm run test:football-sets # EA and NBA 2K seasons, CM 01/02 parser and builder, loader, setup and saves
npm run build:icons      # render favicon.ico, apple-touch-icon.png and the app icons from public/favicon.svg
npm run build:fonts      # cut the Latin Extended + Vietnamese font files from the pinned Archivo sources (--check compares byte for byte)
```

The production build installs as an app (Chrome's install button, or Share › Add
to Home Screen on an iPhone) and plays offline. `npm run build` writes
`manifest.webmanifest` and a service worker, `sw.js`, which
[vite-plugin-pwa](https://vite-pwa-org.netlify.app/) builds from `src/pwa.js`.
The worker precaches only the app shell, about 3.5 MB: `index.html` and
`assets/`, which holds the hashed bundle (every sport's players among it), the
Archivo fonts and the two world maps. The build copies the fonts and maps there
under content-hashed names (`hashedShell` in `vite.config.js`), so the worker
takes the copies a first visit's page has just downloaded instead of fetching
them again. Everything else in `public/` (about 100 MB), the icons included, is
cached the first time the game uses it. Seasons and
country maps come from the network while online, so they always match the
deployed build, and from the cache offline. Flags and crests show from the cache
at once and refresh in the background, which the browser answers from its own
copy for a month. In the installed app, starting or resuming a campaign online
also fetches the packs that hold its teams' crests and flags (see **Mark packs**
below), and file by file any mark that no pack holds, so teams the game never
showed online still show offline. A browser tab skips that: it fetches a pack
the first time the game shows one of its marks, and every request counts against
the host's allowance (see **Caching** below). A
first visit installs the worker only once the setup screen is up and the page
is idle, or about 10 seconds after the game starts if setup takes longer, so its
downloads leave the game's own alone. After one online visit that got that far,
the game opens offline and plays nations and club campaigns,
plus every country whose map was opened online. A country never opened online
fails to load, with **Retry**, and a flag or crest the game has neither shown
online nor, in the installed app, kept for a campaign stays blank.

The first download holds the game and football's players, the default setup's.
Women's football's players are a file of their own (50 KB compressed) and the
seven other sports' share one (56 KB), loaded the first time one of its sports is
picked, a challenge link names it, or a saved or imported campaign of it opens.
Until they arrive, the sport's card shows as
picked and setup holds its next steps and Launch; picking another sport first
drops the wait. Players that fail to load say so, with **Retry** and **Reload**.

A new version never reloads the page by itself. Its worker downloads in the
background and waits, and a **New version ready** panel offers **Reload** or
**Later**. Reload writes the open campaign's checkpoint, as closing the page
does, and reloads that tab only. Other tabs keep the version they loaded until
they reload, all but the players of a sport they have not loaded yet when the new
version changed them: once another tab has reloaded, picking that sport there
fails until **Reload**. Later hides the panel for that page; closing every tab
also updates. The page looks for a new version every six hours, and when you
return to it after an hour or more.

### Network requests

The game itself fetches only its own files. The data scripts that download sources
(`sync:*`, `fetch:pfa`, `validate:football` for eloratings.net's Elo tables, and the
map builders on a cache miss) send every request
through `scripts/lib/polite-fetch.mjs`, and `npm test` checks that none calls the
network any other way:

- One generic User-Agent, `imperialism-game-data/1.0`, naming no person, address or
  account; a script never sets its own.
- Each host's robots.txt is read first, once a run, and obeyed as RFC 9309 reads it,
  for this agent and for the names of Anthropic's crawlers (ClaudeBot, anthropic-ai,
  Claude-Web): a path any of them may not fetch is refused, a Crawl-delay is kept,
  and every redirect is checked the same way before it is followed. A host whose
  robots.txt cannot be read (a server or network error) is not fetched from; one
  with no robots.txt (HTTP 4xx) has no restrictions.
- The Sports-Reference sites and the NHL's APIs (`api.nhle.com`, `api-web.nhle.com`)
  are never fetched, whatever their robots.txt says.
- A site's written permission stands in for its robots.txt only where a flag says it
  was given (`--efem-permission-granted`, for EFEM's `/api/`).

Where an audit of 2026-11-10 found a script reaching a disallowed path, it now uses an
allowed source of the same facts, or reads only its pinned cache and keeps the
committed outputs:

| Source | Disallowed path | Now |
| --- | --- | --- |
| Wikidata Query Service | `query.wikidata.org/sparql` | QLever's Wikidata endpoint, `qlever.dev/api/wikidata` (`scripts/lib/wikidata-sparql.mjs`), for the crests, home towns, FIFA 05/06 nationalities and the women's tennis seasons' joins of Wikipedia's players to Sackmann's |
| Wikidata's search API | `www.wikidata.org/w/api.php` | its answers pinned in `scripts/data/ea-early-search.json` |
| English Wikipedia's API | `en.wikipedia.org/w/api.php` | its cached answers only, once pinned in `scripts/data/club-logos-wikipedia.json`; none is yet, so the committed crests stay, and a crest that changes is read from its file page under `/wiki/` instead (`pages`, [crests](#club-crests)) |
| geoBoundaries files on GitHub | `github.com/*/raw/` | `raw.githubusercontent.com`, and `media.githubusercontent.com` for Git LFS objects, checked against the pointer's SHA-256 |
| GeoNames dumps | `download.geonames.org/` (everything) | the cached copies only |
| CommonCrawl records | `data.commoncrawl.org/` (everything) | the pinned cached copies only (ice hockey's NHL 22 pages) |
| The NHL's API | never fetched | the cached answers only: `sync:nhl` cannot refresh, `sync:nhl-seasons` reads its pinned rosters |
| Liquipedia | `liquipedia.net/` (everything, for ClaudeBot and Claude-Web), `/rocketleague/api.php` and `/rocketleague/index.php` (every agent); `api.liquipedia.net/` (everything) | never fetched: `sync:rocket-league` and `sync:counter-strike` read exports saved by hand from each wiki's Special:Export in a browser ([design notes](docs/design/rocket-league.md#the-liquipedia-export), [Counter-Strike's](docs/design/counter-strike.md#the-liquipedia-export)) |

## Deployment

The game is live at <https://imperialism-game.vercel.app>. Vercel builds every
push to `main`, and the build goes live once its tests pass.

**Continuous integration.** [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
runs `npm test`, `npm run build` and `npm run smoke` on Node 26 for every push,
in about eight minutes, as the job **Tests, build and smoke**. GitHub Actions is
free for public repositories. A newer push cancels the older run, and the Actions
tab's **Run workflow** button runs it without a push.

**Deploys wait for the tests.** Vercel's [Deployment Checks](https://vercel.com/docs/deployment-checks)
(project Settings → Build and Deployment → Deployment Checks) require the GitHub
check **Tests, build and smoke**. Vercel still builds each push to `main` itself,
but holds the build back from the production domain until that check passes. A
failed or cancelled run leaves the last good deployment live. **Force Promote** on
a deployment's page skips the wait. The check is matched by the job's name, so
renaming the job means updating the check. Vercel's native **Lint** and
**TypeCheck** checks are listed there too. They are skipped because `package.json`
has no `lint` or `typecheck` script; adding either script would turn them into
real gates. This needs no tokens or secrets. A first attempt that deployed from
CI with the Vercel CLI was dropped on 1 November 2026, because the CLI rejected
the Hobby account's access tokens ("User not found. (404)").

**Caching.** [`vercel.json`](vercel.json) marks `/assets/` immutable for a
year: the hashed bundle, and the fonts and world maps the build copies there
under hashed names. The worker's runtime, `workbox-<hash>.js`, is named by its
content too and kept as long, so checking for a new version fetches `sw.js`
alone. Flags, flag symbols, club crests and the icons are cached for 30 days,
then revalidated in the background for 30 more. Kept a day, they cost a
returning player about 185 requests a day on the Flags map, since the worker's
background refresh of each one reached the host once the browser's copy was a
day old. An image changed under the same name keeps its old look for up to a
month, so a fix that must show at once needs a new file name, or, for crests, a
new drawing in their address (`CREST_DRAWING` in `src/data/crests.js`, which
makes every returning player ask once more for each crest it shows). `public/fonts/`
is cached for a day and revalidated in the background for a week.
Everything else revalidates on every load: `index.html` and the season and
country files keep their names from one release to the next and must match the
code that reads them. That includes `sw.js`, which must never be cached for
long, or players would only see a release once the cache expired.

**Requests are the scarce allowance.** Vercel's free Hobby plan includes
1,000,000 requests and 100 GB of transfer a month. A static site uses nothing
else, and going over either can pause the site for up to 30 days. A request costs as
much of the allowance as 100 KB, and most files here are far smaller (a flag is
about 2.5 KB, a crest about 7 KB), so every one counts, a 304 or a 404 too. A
deployed build never asks for `football/index.json` unless it was built with
one (`localSeasonIndex` in `vite.config.js`), the worker leaves the icons out of
its precache, and only the installed app fetches a campaign's crests and flags
ahead of time. A first visit asks for 19 files: the seven smaller sports' players
share one chunk, each font family's Latin Extended and Vietnamese characters
share one file (`npm run build:fonts`), and React and football's players are a
chunk of their own (`chunkOf` in `vite.config.js`). That chunk keeps a release
cheap: when only the game's code changed, a returning player downloads about
290 KB, not 500 KB. An open page looks for a new version every six hours.

**Mark packs.** Flags and crests reach the page in packs, a few files per map
instead of a request for each one. On 5 December 2026, before the packs, a world
map in Flags mode asked for 127 flags, and a Europe clubs map in Crests mode
for 119 crests. `npm run build` writes the packs into `dist/marks/`
(`markPacks` in `vite.config.js`, `scripts/lib/mark-packs.mjs`), and none is
committed. `src/data/markPacks.js` says which pack holds each file, and
`src/engine/markPacks.js` loads them in the page.

- **Ten flag packs.** Each nation theatre's region has one for today's flags,
  with their separated emblems: Europe, Africa, Asia with Oceania, North and
  Central America, and South America. Each region's flags of another day sit in
  a pack of their own, so a season of today never loads them. The packs are
  JSON, which the host compresses: as served on 5 December 2026, Europe's was
  133 KB and the five of today 379 KB together.
- **One crest pack per club map, about 2,220.** Each holds the crest every club
  on that map wears in every season played on it. A country's top 20 have their
  own pack where the build drew them a map (`builtCut`), and a game of fewer is
  cut from that map, so it uses the same pack. The format is binary: a short
  JSON index, then each crest's WebP bytes. A crest is copied into every pack of
  a map it plays on, so the packs come to about 375 MB. A build writes them in
  about two seconds, byte for byte the same each time. Maps kept only for old
  saves (`replacedBy`) have none.

A pack is asked for the first time one of its marks is shown. A chip asks once
it nears the screen, as a lazy image would. The map's banners in Flags mode ask
at once. Until its pack arrives, a mark shows its placeholder. A crest pack
comes whole: the first crest a club map shows costs its whole pack. That is
125 KB for the median map and under 170 KB for a country's top 20. The biggest
are 650–850 KB: England's 100 clubs, and Europe's top 124. A single crest is
about 7 KB. That trades data for requests, the allowance that runs out first.
A mark that no pack holds, or whose pack failed, loads from its own file in
`public/`, which a build still ships: for example a former club's crest in the
squad tables, or a crest of another drawing. Packs are cached like the files (30 days, then
revalidated), and the worker keeps each pack the first time it is used. The dev
server and the tests have no packs, so they load each file.

**Link previews.** `index.html` carries a description, a canonical URL, and
Open Graph and Twitter tags, so a shared link shows a card. Crawlers need
absolute URLs, so the canonical URL and `og:image` name
`imperialism-game.vercel.app`: change them with the address. There is no
`og:url`: Facebook would open every shared challenge link at the address it
names, and without it a share keeps its own.
`public/og-image.png` (1200×630) is a Europe campaign after 29 matches,
captured from the game with its overlays hidden, beside the wordmark.
`public/favicon.svg` is the draw compass's needle on the clay accent, and
`npm run build:icons` renders from it `favicon.ico` (16, 32 and 48 px), the 180 px
`apple-touch-icon.png` and the web app manifest's `icon-192.png` and
`icon-512.png`. The manifest's maskable icon, `icon-maskable-512.png`, shrinks the
needle into the central circle that every icon mask keeps. `public/robots.txt`
allows every crawler.

## How a campaign plays

### Setup

A new campaign is set up in three steps: **Campaign → Rules → Your role**.
Space moves to the next step and launches the campaign from the last one. Every
default suits a first campaign, so pressing Space three times starts one: as the
manager of the theatre's favourite, with decisions from the first match.

1. **Campaign** — choose a sport, nations or clubs, and a **theatre** (where
   the war is fought). Nation campaigns default to Europe (UEFA). The other
   choices are the whole world (173 nations in football), another confederation, or the
   Elite 32. A sport offers a confederation only where it is played: once at least four
   of its nations field a real side, their own rated players holding at least half the
   lineup, and the Elite 32 once 32 nations do. Rugby offers the world, Europe and Asia &
   Oceania, baseball the world and N. & C. America, ice hockey the world and Europe;
   neither tennis game nor women's football has Africa, and an earlier season can offer
   fewer still. A choice the sport doesn't offer plays its heartland, the confederation
   with the most real sides (ice hockey's Europe), and comes back with a sport
   that offers it. Basketball's nations also offer **EuroBasket**, the 24 nations of EuroBasket 2025, and rugby's
   the **Six Nations**: England, France, Ireland, Italy, Scotland and Wales, framed on Europe. Rugby's nations play union;
   in Asia & Oceania, New Zealand, Australia, Japan, Fiji, Tonga and Samoa field real sides.
   Football club campaigns offer Europe's 124 strongest clubs or its
   Elite 32 on [the map of Europe](#the-europe-maps); basketball clubs play the NBA on its own
   map of the USA and Canada or [the EuroLeague](#the-euroleague-map) on its map of Europe, American football (clubs only: choosing it
   switches Teams to clubs and disables Nations) the NFL on its map of the USA, college football (its schools only, the same
   way) the FBS on its own map of the USA,
   baseball clubs MLB on its map of the USA and Canada, ice hockey clubs the NHL on its own, rugby clubs
   [Europe's](#the-rugby-europe-map) Premiership, Top 14 and URC on their map of Europe, playing union, or the NRL on its
   map of Australia and New Zealand, playing rugby league: Rugby is one card of two codes, so choosing the NRL, or
   Nations or European clubs from it, changes code, and the Season choice lists the chosen code's seasons. Tennis and women's tennis are nations only
   (choosing either switches Teams to nations and disables Clubs). Women's football's clubs
   offer every European club or its Elite 32 on [maps of Europe](#womens-football-on-the-europe-maps), or the NWSL
   on [its map of the USA](#the-nwsl-map). The step opens on a map of the chosen theatre:
   the board it starts on, each team's land in its kick-off colour, framed as
   the campaign's opening camera frames it (the continent for Europe). The map
   zooms and pans like the campaign's: scroll or pinch, drag, and double-click
   or the −/+/reset buttons (phones pinch). Its **Political** / **Flags** switch
   (**Crests** with clubs) puts each team's flag or club crest (a club without
   one, its monogram) on its land, as the campaign's Flags mode does. Its foot
   shows the number of teams, the number of matches and the estimated length
   (the length's title names the Show matches mode the estimate assumes). With
   clubs in football, the **One country · top clubs** dropdown under the
   theatres starts a [domestic campaign](#domestic-campaigns), and its map shows that
   country. Football also has a **Season** choice: the built-in 2026/27 (the
   current season), then the [earlier seasons](#football-seasons) 2025/26 back
   to 1989/90 (EA FIFA and FC ratings of each to 2004/05, then SI's
   Championship Manager, for 2003/04 as Alex Sawczuk's fan update of it,
   Sensible World of Soccer for 1996/97 to 1994/95, and fans' databases for
   1993/94 and 1989/90; 2005/06, 2004/05 and 1989/90 have nations
   only), the World Cups of 1961/62 to 1993/94 (computed from each
   finalist's Elo and its players' records, nations only) and every season
   between them and 1960/61 (computed from each nation's Elo and its players'
   Wikidata caps, nations only), so every year has a season, and any local
   CM 01/02 season built on this computer. Basketball's lists the built-in
   2026/27, then its [earlier seasons](#basketball-seasons) 2025/26 back to
   1999/00 (NBA 2K ratings of each), then 1998/99 (NBA Live 99), 1991/92 and
   1983/84 (NBA 2K27's MyNBA Eras) and every other season back to the BAA's
   first, 1946/47, with the ABA's of 1967/68 to 1975/76 (computed from
   Basketball-Reference's statistics), which play NBA or ABA clubs on the map of their era (and from
   1991/92 the EuroLeague's on a map of Europe); with Nations, its seasons of national teams 2025/26 back to
   1946/47 (computed from FIBA's championships). American
   football's lists its built-in 2026 season (Madden NFL 27), then its
   [earlier seasons](#american-football-seasons) 2025 back to 2001 (Madden ratings
   of each launch), then 1995 to 1992 and 1990 (Tecmo Super Bowl, the overall
   ours) and every other season back to 1960, with the AFL's of 1960 to 1969
   (computed from Pro Football Archives' facts), NFL or AFL clubs on the map of
   their day, college football's its built-in 2026 (College Football 27), then its
   [earlier seasons](#college-football-seasons) 2025 back to 2004 (computed from the
   players' box scores, plays and recruiting) and 2003 back to 1968 and 1966 (the major
   schools whose players their sources name), the schools on the map of their
   day, and baseball's its
   built-in 2026 (MLB The Show 26), then its [earlier seasons](#baseball-seasons)
   2025 back to 2018 (MLB The Show of each), then 2017 back to 1901 (computed from
   WAR), with nations or with clubs on the map of their day (clubs only before 1959, 1944
   and 1945 aside). Women's football lists its
   built-in 2026/27, then its [earlier seasons](#womens-football-seasons) 2025/26
   back to 2015/16 (EA ratings of each; national teams only before 2022/23), then
   2014/15 back to 1983/84 (computed from the squads of the tournaments around each
   season and their Elo, with clubs from 2010/11), ice
   hockey its built-in 2026/27, then its [earlier seasons](#ice-hockey-seasons)
   2025/26 back to 1942/43 but the cancelled 2004/05 (EA's NHL ratings where an
   edition published them, else converted or computed from the players'
   statistics) and the WHA's 1972/73 to 1978/79, nations or clubs on the map of their day, tennis its 2026 (Elo of 2 November) then its
   [earlier seasons](#tennis-seasons) 2025 back to 1960, women's tennis its 2026 (Elo of
   2 November) then its [earlier seasons](#womens-tennis-seasons) 2025 back to 1963, rugby's nations (union) its built-in
   2025/26 then [their earlier seasons](#rugby-union-seasons) 2024/25 back to 1905/06 but the wars' (computed from World
   Rugby's record of each Test), its European clubs 2024/25 back to 2021/22 too (computed from RugbyPass's team sheets) on
   the map of their day, rugby's NRL (rugby league) its built-in 2025
   (Rugby League 26) then [its earlier seasons](#rugby-league-seasons) 2024 back to 1908 (computed from
   NRL.com's match statistics, but 2008: Rugby League 2, the overall ours; before 1998 from the Rugby League
   Project's team lists), the premiership's clubs on the map of their day, Rocket League its 2026 then its
   [earlier seasons](#rocket-league-seasons) 2025 back to 2016 (the Elo of Liquipedia's results at each year's end),
   Counter-Strike its 2026 (the Elo of Liquipedia's results to November) then its
   [earlier seasons](#counter-strike-seasons) 2025 back to 2001 (1.6's and Source's to 2012, each year in its own rounds),
   Valorant its 2026 then its
   [earlier seasons](#valorant-seasons) 2025 back to 2023 (the Elo of vlr.gg's results at each year's end) and League of
   Legends its 2026 (the Elo of gol.gg's results to November) then its [earlier seasons](#league-of-legends-seasons) 2025
   back to 2016 (the Elo of gol.gg's results at each year's end).
   The Season list names a season by its years alone, never by how its ratings were
   made ("1969/70", a computed season too). Football lists each season once (of two
   built-in sets of a season, the database's: 1993/94 is CM 93/94's, 1989/90 Simon
   Treanor's; the World Cup seasons of those years still load from a save or a link),
   and a year with two leagues (the NFL's and AFL's of the 1960s, rugby league's ARL and
   Super League of 1997) adds each one's ("1960 · AFL", "1997 · Super League"). The list holds only the seasons that field the Teams chosen (with
   Clubs, no season of nations only; with Nations, no NBA, NRL or early NHL season),
   so choosing a season never changes Teams. Choosing Nations or Clubs keeps the
   season if it fields them, else takes the nearest season that does, and choosing
   back straight away gives the season back. Only ice hockey's seasons
   carry a credit, the Hockey Databank's and MoneyPuck.com's as their sources ask,
   shown whole as small text under the Season choice. A one-line quick-resume
   strip (**Resume**, the save, ✕) appears when a save exists, and a page opened
   from a challenge link shows a one-line note about the link
   ([Sharing a campaign](#sharing-a-campaign)). The header holds the save actions
   as icons; a failed save or a refused file shows on a strip under it.
2. **Rules of war** — one choice, **The draw** (below). Beside it, **Show
   matches** picks *Live, minute by minute*, *Final score only* or
   *Fast-forward*; it can be changed at any time during play. A collapsed
   **More rules** section holds upsets, the final, computer signings, home
   advantage, basketball team strengths and the seed. Its line reads "Standard",
   or lists only the rules you changed.
3. **Your role** — **Manager** runs one team. You choose an approach before
   its matches and one of up to three signings after its wins, and, under a
   one-match draw, the **Opponent** rule (who picks it). Manager is the default.
   The teams are a wall of flags (crests for clubs), strongest first. A field
   too large for the window pages (‹ 1 / 4 ›), and the arrow keys, Home, End
   and type-ahead walk the wall across its pages. Until you pick a team, the
   theatre's strongest is **Suggested**: checked on the wall and launched if you
   pick none. **Another team** after a defeat turns the suggestion off, so
   Launch waits for a pick. **Spectator** leaves draws, results and signings to
   the game, and you can follow any empire once the campaign starts. **Copy
   challenge link** copies a link to this setup and its seed. **Launch
   campaign** starts it. Saves from before the role existed still load as
   spectator campaigns.

### Rules of war

**The draw** decides how matches are made. Each card stores the existing
`pacing` and `turnOrder` settings:

| Card | Stored | Draw |
| --- | --- | --- |
| Random draw (recommended) | `duel` · `random` | One match per turn. Any surviving empire can be drawn to attack. |
| Round robin | `duel` · `round-robin` | One match per turn. Every surviving empire attacks once per round, strongest first (by starting strength, then name). |
| Blitz round | `blitz` | Pair everyone, preferring neighbours; otherwise use another opponent. An odd team gets a bye. |
| Chaos draw | `chaos` | Draw neighbour-preferred matchups until a name repeats, then resolve the batch. |

Blitz and chaos allow distant pairings without the directional route restrictions
used in one-by-one mode. Neither mode annexes neutral land to connect teams; the
empty land between a pair can only be [claimed](#claimed-land).

A manager under Random draw or Round robin also chooses, on the Your role step,
the **Opponent** rule, which decides who picks the opponent (`targeting`):

| Opponent | Whom they attack |
| --- | --- |
| You choose | On your turns you pick any empire in reach; every other empire spins the compass. |
| Compass | The compass picks the target for every attacker, you included. |

Blitz and chaos always use a random draw and the compass; a manager who picks
one sees a note, with a way back to the draw, instead of the opponent cards.
Spectators never see the choice and always use the compass. A stored *You
choose* becomes the compass when a spectator launches, and again when an
eliminated manager continues as a spectator. Rules are fixed at launch. The
defaults, **random draw × compass**, reproduce the original behaviour exactly.
Every one-by-one turn consumes exactly three campaign random samples in every
mode, so seeds recorded before the rules existed still replay the same campaign.

An empire is **in reach** if it is a land neighbour with a legal direct route.
If there is none, direct sea strikes count; after that, the fallback sea and
treaty routes. If nothing is in reach, that turn uses the compass and the log
says so.

Under round robin, a round is one full cycle. On the Map view a turn strip under
the masthead shows "Turn N of M this round" and the flags in turn order. Played
and fallen empires are dimmed (fallen ones are also struck through), the current
attacker is ringed, and "Next" names the following attacker. A round-robin
attacker with no route at all skips its turn. Under a random draw, spectators
get a strip with the number of empires that can be drawn and the recent
attackers.

On your turn under *You choose*, every empire in reach gets a dashed cobalt
outline and the land out of reach is veiled. The column's **Choose a target**
panel lists flag, name, strength, the territories you would gain and your win
chance. The list is sorted by win chance × territories, with the top row
preselected. When more empires are in reach than the column holds, the list
pages (‹ 1 / 2 ›) and the arrow keys walk it across its pages. A card on the map spells out what winning and losing would mean,
and the primary action becomes **Attack <team>**. The campaign waits for your
choice; no timer runs.

### Match rules

**Show matches** is *Live, minute by minute* (a live ticker), *Final score
only* (an instant final score), *Fast-forward* (Express playback: final scores,
with shorter pauses for routine matches, but your team's matches still on the live
ticker) or *Scores entered by you* ([below](#scores-entered-by-you)). It stores the
existing `resolution` and `express` settings, and `results`. Under Live and
Fast-forward your team's match (the managed team, or the followed team while
spectating) plays at 1× whatever the speed, and the chosen speed returns with the
result; a speed picked during the match is kept. Level games go to extra time in football, then
penalties (an earlier season plays the knockout rules of its day: [match-simulation.md](docs/design/match-simulation.md#knockout-rules-by-era)), and
overtime in basketball and American football. The draw, the opponent choice, upsets, the final, computer
signings, home advantage and your role are fixed at launch. During a campaign the masthead's
**Settings** button (More on phones) changes Show matches at any time, except
that switching between Live and Final score only waits for the current draw or
match. Under **This campaign** it lists the launch rules as read-only text.
**Upsets** has predictable, balanced and wild presets that adjust match-day
rating variation; even Predictable retains scoring and tie-break randomness.
Football uses the selected forwards and midfield to create chances against the
opposing defence and goalkeeper. Shared match tempo, form and Poisson scoring
produce varied low-scoring games, with as many draws as Europe's top leagues.
Basketball uses shared possessions, positional offence/defence, form and shooting
variance, scaled to the NBA's margins and its share of overtime games. Nations play FIBA's four ten-minute
quarters at about 73 possessions; NBA clubs play the NBA's four twelve-minute
quarters at their season's league pace and scoring rate, so games score like
their season did: about 93 a side in 2003/04, 116 today; EuroLeague clubs play FIBA's quarters at the
EuroLeague's pace and scoring rate, 74 possessions and 86 points a side. American football plays about 11
possessions a side, each ending in a touchdown and its try (the extra point or two points),
a field goal, now and then a safety, or nothing by its offence against the opposing defence,
with late-game play-calling that makes 3 the commonest margin, as in the NFL, and playoff overtime. An earlier season
plays its own day's: its league's scoring and kicking (about 17 points a side in 1977, 23 in 2024), no two-point try in
the NFL before 1994, and its playoffs' overtime (sudden death to 2009 and in the AFL, fifteen-minute periods before 2017).
College football plays the same model under the FBS's rules and rates of 2024 and 2025 (about 12 possessions and 26.5
points a side, extra points from the 3), each rating point of edge counting for more, as the schools differ far more than
EA's ratings show, and college overtime: a possession each from the opponent's 25 (two-point tries only in the second
period), then two-point plays.
Ice hockey plays three-minute slices whose rates follow the score (a level game tightens up late, a side behind
pushes and at the end pulls its goalie), then five minutes of sudden death and a shoot-out. An earlier season plays its
own day's: its league's goals (four a side in 1981/82, two and a half in 2003/04), a calmer late game before 1999/2000,
and before the shoot-out came in (2005/06) the playoffs' twenty-minute overtime periods until a goal; four on four, then
the shoot-out, to 2014/15. Women's football plays
football's model. Tennis plays a Davis Cup tie: four singles and a doubles, first to three rubbers, each rubber won with
Elo's odds for the gap between the players and played out set by set, game by game. Women's tennis plays the Billie Jean
King Cup's tie the same way, its games with the WTA's serve: more breaks, fewer tie-breaks. An earlier season plays its
year's format: to 2018 the Davis Cup's rubbers are best of five sets (Elo's odds over five sets, so the favourite wins
more often), with no tie-break until 1989 and none in the fifth set until 2016, so a set can run to 13–11; the Fed
Cup's ties are three rubbers, first to two, until 1994.
Stronger teams are favourites, while
every Upsets setting retains scoring randomness and possible upsets.
**Home advantage** is off by default: every match is played on neutral ground, so
the defending team wins half of even games. On, the defender plays at home and
wins about as often as home teams do in its sport's league: 45% of even football
games in ninety minutes (59% with extra time and the shoot-outs), 56% in basketball (64% in the EuroLeague), 54% in
American football and ice hockey, 56% in college football and 53% in baseball. A Davis Cup host picks the surface and fills the stands:
even ties go its way 60% of the time. Attacks fail more often, and a failed
attack hands the defender the attacker's territory, so conquests change hands but
campaigns run as many matches. A best-of-three final keeps its attacker, so its
defender hosts every game.
#### Scores entered by you

Under *Scores entered by you* (Show matches) the game plays no match: you play each one somewhere else, in another
game (EA FC, NBA 2K, Madden, MLB The Show, NHL, Rocket League…) or for real, and type in its score, as imperialism
videos do with a console game deciding every fixture. The draw, the map, the conquest and a manager's signings go on
as usual; only the result is yours. After the draw the match waits in the column (the phone's sheet), in place of Next
fixture, as **Enter the result**: the two scores, the attacker's first, and a line saying what the score does ("Bolivia
wins 3–1 and takes Paraguay") or what it lacks. A level football score asks for its penalty shoot-out's score (only the
shoot-out's score is kept, no kicks), one a shoot-out can end on: one kick apart, or a lead the other side could no
longer catch within five kicks each (3–0, 4–2, 5–3), never 4–0 or 7–4. Every other sport plays on until one side wins, so its final score has a winner:
after overtime, extra innings or golden point, an ice hockey shoot-out's winner one goal up as the NHL counts it, and a
tennis tie or a Rocket League series won outright. **Confirm result** (Enter, or Space from outside the form) settles
the match at once, with no kick-off notice, live clock or chart, and autoplay carries on to the next draw. **Simulate**
lets the game play that one match after all, decided at once (a manager's own with the recommended approach). There is
no tactical gate, since no approach plays a match played elsewhere, and no skipping to your next match: every match
waits. A reload or a save keeps the match waiting (the typed scores start blank again). The Match view and the
Chronicle show an entered score with no events ("Result entered by you"). Picking another Show matches mode in game
kicks a waiting match off on the model; picking this one starts with the next kick-off.

Pre-match percentages estimate this model with an independent seeded sample.
They do not consume the campaign's random stream.
Odds prepare the two lineups once and sample scores without building hundreds of
event timelines. The [match simulation notes](docs/design/match-simulation.md)
describe the rules, calibration checks and measured performance.

### Masthead and controls

The masthead has two rows. Row 1 holds the wordmark, the dateline ("Round XIX ·
22 of 55 remain"), the screen navigation **Map / Squad / Match / Ledger /
Chronicle**, the one primary action and the Settings button. Row 2 shows your
team (flag, name, "Managed by you") with Strength and its change since Round I,
Territories, Conquests and Claimed. A spectator sees "Spectating · Following
<team>" with Empires, Matches, Upsets and Largest. Row 2 ends with the playback
controls, "Autoplay off · Speed 2×": the first toggles autoplay and the second
cycles 1× / 2× / 4×. Spectators also get a step button there (**Next match** /
**Finish match**).

There is one primary action per screen, and **Space** runs it on desktop. At
1200px and wider the button carries a "SPACE" hint. Focused controls keep their
own Space, and open dialogs block it.

| Primary | When |
| --- | --- |
| **Continue** | Draw the next match, move on after a result, or kick off at a tactical gate with the recommended approach (the best displayed win chance; Balanced on a tie) |
| **Finish match** | Reveal a live ticker match's result |
| **Attack <team>** | Confirm your target under *You choose* |
| **Sign <player>** | Confirm the signing on the conquest screen (the masthead button reads "Sign player") |
| **Enter result** / **Confirm result** | A match waits for the score you type in (*Scores entered by you*): go to its form, then confirm a complete score (the masthead button reads "Confirm") |
| **Pause** / **Resume** | Autoplay is running / the clock is paused |
| **Play campaign** | A spectator's primary (it becomes **Pause** while autoplay runs) |
| **Results** | The campaign is over |

**Pause** freezes the draw, the ticker and scheduled presentation. A pending
target choice or signing holds the screen: only Map stays available in the
navigation. **Fast-forward** (Show matches) compresses routine presentation while
keeping your team's matches live and upsets and finales visible. It uses the same
draw and match results.

### Map view

The map fills the screen next to a campaign column (500px at 1600px and wider,
360px from 1200px). For a manager, the column shows:

- **Next fixture.** Before the draw, round robin shows "<TEAM> to attack" with
  "Compass decides the target" or "You choose the target". A random draw shows
  "Next draw · Any of N empires can be drawn". Once the fixture is known, it
  shows "<A> v <B>", the route when there is no land border ("By sea — no shared
  border") and the odds bar, whose title reads "Strength 82.1 v 78.4 · from N
  simulated matches". When your team plays, the odds bar shows the **recommended
  approach** (the one with the best displayed win chance; Balanced on a tie), and
  the block's kicker names it ("Attack"; its title says Continue kicks off with
  it). **Match preview** opens the approach choice, with that option tagged
  Recommended and focused. **Simulate** reveals this match at once with the
  recommended approach, and **Continue** kicks off with it. During and
  after the match the block holds the compact match card with the score and minute.
  Between your decisions the block offers **Skip to your next match**: every
  match without your team plays at Fast-forward pace (4×, autoplay on) until
  your next tactical gate or target choice, which hands back the speed and
  autoplay you had. While it runs the block reads "Skipping · N matches played"
  with **Stop**; Pause also ends it, and a speed picked meanwhile is the one
  handed back.
- **Your fronts** — neighbouring empires with strength, territories and your
  win chance: green at 60% or more, amber at 45–59%, red below 45%.
- **Latest results** — "Germany beat Austria", the score and the claimed
  player. The ticker already lists them, so the column shows them only where
  there's room: on desktops at least 860px tall, on tablets in place of the
  fronts, and in a phone's expanded sheet unless the phone is short.
  **Chronicle** opens the full history.

A spectator's column shows **This turn** instead: attacker, "compass points
to", defender and the odds, then the live match card. It also shows
**Following**, where you change the followed team and switch on "Pause when
<team> plays", and the autoplay and speed controls.

The map carries a one-line caption (campaign title │ "Map after Round XVIII";
"Your turn │ Pick a neighbour to attack"; the spectator draw and its route), a
key, the map-mode switch and the zoom −/+/reset control. A live
ticker runs along the bottom: a LIVE label and results newest first, such as
"R XVIII  GERMANY 2  AUSTRIA 0 · AUSTRIA OUT". It is static, not a marquee.

Map modes:

| Mode | Shows |
| --- | --- |
| **Political** (default) | A flat pastel of each empire's own colour. A nation takes its own colour, a shade of it or one of its flag's, whichever keeps it apart from its neighbours: the largest nations keep theirs and smaller neighbours make room (`npm run build:nation-colours` solves the world once). A club takes its crest colour (`npm run build:club-colours`, corrected in `scripts/data/club-colours.json`) in one of three lightness steps by team id; an earlier season's club the colour of the crest it wears, and a club with no crest colour its Flags colour. White and black teams are grey. Your empire is clay; the next opponent turns cobalt once the fixture is known. Two bordering empires never look alike, in either theme (see [Map colours](#map-colours)). |
| **Strength** | Five grey steps by strength percentile; your empire keeps its colour. |
| **Fronts** | Your fronts tinted by your win chance (green / amber / red); other land is neutral. |
| **Flags** | Each empire's flag across its land (see [Flags](#flags)); clubs keep their colours, apart from their neighbours'. |

### Map colours

Two empires that share a border are never painted in look-alike colours
(`src/engine/mapPalette.js`, asked for on 21 November 2026). On the board on
screen, every empire takes its own colour unless a neighbour already looks like
it; then the weaker of the two moves to the nearest colour that stands clearly
apart: the same hue turned a little, a nation's other flag colour, else another
hue. Clubs choose strongest first, so the clubs people know keep their colours;
nations by their land, largest first; your clay comes first and your neighbours
keep clear of it. "Clearly apart" is an OKLab distance of 0.065 with lightness
counted at 0.4 (two pastels of one hue read as one colour however light), in
whichever theme has them nearer; Flags mode keeps clubs' colours 0.1 apart.
Two empires' pastels can round to one light colour with different dark-theme
twins, and the map paints one twin a light colour: the one that keeps every
empire wearing it clear of its neighbours (Cartaginés's and San Carlos's on Costa
Rica's maps of 2009/10 and 2010/11).

The colours of kick-off hold all campaign long: as empires grow, an empire
changes colour only when a conquest brings a look-alike to its border (about
one empire a conquest, none in most). The setup previews, the map, its key, the
ledger and the share image all read the same palette. `scripts/map-palette.test.mjs`
checks every shipped map at kick-off, the world map, and campaigns played out.

The map mode is not saved: a reloaded campaign opens on Political. The setup
map's own Political / Flags switch does not carry into the campaign. Hovering land
shows its owner, since when it has been held and the deciding result. Clicking
land opens that team's squad.

### Claimed land

Land in a theatre that no team plays on (an American league's states without a
club, a world theatre's nations that field no team, a Europe map's countries
without a club) can be **claimed**. On the map it looks exactly like the team's
territory, in every map mode (a claimed nation flies the team's flag and sits
inside its borders), but it is never territory: it doesn't count in the
standings, can't be targeted or clicked, changes no route or neighbour, and
passes to whoever beats its holder. Land is claimed in two ways:

- **Crossing.** The empty land a match's line of attack passes over goes to the
  match's winner (a loser's land goes to the winner anyway). Blitz, chaos and the
  final series draw no line; they use the route the attacker would take to that
  opponent. A line that only grazes a corner claims nothing, and land another team
  already claimed stays that team's.
- **Landlocked.** A patch of empty land (one shape, or several neighbouring ones)
  that borders one team only, and whose edge is mostly land rather than coast or
  land outside the theatre, is that team's. In tennis, Lesotho (no team) is South
  Africa's from kick-off; Ireland, which touches only Great Britain's Northern
  Ireland but is mostly coast, stays empty. It is checked at kick-off and after every match, and
  a patch one team claimed passes to another team that landlocks it.

Hovering claimed land reads "Claimed by <team> · Not a territory". The share image
shows the champion's claims the same way. A campaign saved before claims existed
works them out when it resumes. Design notes: [claimed-land.md](docs/design/claimed-land.md).

### Match, squad and conquest screens

**Match** shows the live match. A score header holds attack and defence, the
scorers, the score and the minute ("67' · LIVE", then FULL TIME, FINAL for
basketball, or PENALTIES). Below it, a **win-probability chart** follows the
match from your side: the managed team, else the followed team, else the
attacker. It marks goals and half-time. Football uses a Poisson model of the
goals still to come, built from the match's own lineups, through extra time
(the axis runs on to 105' and 120' when a level game reaches them). Basketball uses a
normal approximation of the remaining margin. **Chart | Lineups** switches to
both lineups, with claimed players tagged and ratings coloured by tier. Lineups
longer than the window (American football's 23) page together. A dark match feed lists
events newest first and has 1× / 2× / 4× speed chips and Pause. When a live
ticker match involving your team (or, as a spectator, the followed team) kicks
off while you are on Map, the game switches to Match, under Fast-forward too; the
match plays at 1×. It returns to Map at the next turn if the switch was
automatic. Fast-forward's routine matches and "simulate the result" never switch.
Without a live match, the screen shows the last finished match, or the
next fixture before the first one.

**Squad** shows one team: the flag, "First team · N players · K claimed in
conquest", the starting-lineup strength and its change, and the claimed count.
Tabs switch between **List**, **Pitch** and **Acquisitions** (phones: List,
Pitch and Bench). The list columns are Pos · Player · Rtg · Acquired, grouped by
position. A player out of position shows the in-role rating with ↓. The natural
positions and the data source are on the row's title, and the name links to the
source. The side column has a strength profile on a 60–95 scale and the squad
depth, paged to fit. The pitch marks claimed players in teal.
Basketball uses a court, Guards / Forwards / Centres and an offence/defence
profile. Squad opens from the navigation, from map land or from a Ledger row;
Back returns to where you came from.

The **conquest screen** appears after your managed team wins, and the campaign
waits for your choice. The map hatches the taken land under a "+N territories
taken" callout. Beside it, an article reads "SERBIA IS OUT", with the result
("Italy beat Serbia 2–0.") and the territory and empire effects. **Claim one
player** lists the candidates, with the best lineup fit preselected. Each one
reads "FW · 86 rating · Starts ahead of <player>" or "Adds depth · the XI is
unchanged", with the strength gain. The position lists every natural position,
so a basketball combo guard reads "PG/SG · 88 rating". A collapsible **Lineup
changes** lists the places the signing changes, before and after, or says the
lineup stays the same. **Sign <player>** confirms. If your
team is knocked out, the same article layout ("ITALY IS OUT") offers
**Continue as spectator**, which follows the team that knocked you out (change it
under Following), or **Try again**: **Same draw** replays the campaign's seed, so
the opening repeats; **New draw** keeps the team and the rules with a fresh seed;
**Another team** opens setup on Your role with the same campaign and rules and no
team chosen. The eliminated campaign stays saved until a new one is launched.
Conquests by other teams never wait: a notice on the map, the ticker and a brief
hatch flash report them.

**Ledger** shows the standings (# · Team · Terr · Strength · Conq · Claimed),
the share of the map and the fallen empires, a wall of grey flags. **Chronicle**
shows the match history, the archived match card, turning points and the
activity feed. The standings, the history and the feed show the rows that fit
and page through the rest. Below 1200px a switch shows one panel at a time:
Standings · Map share · Fallen, and Matches · Result · Story.

### Phones and tablets

Below 700px the masthead shrinks to the flag, wordmark and round over four stat
cells. The map zooms to your empire and the next opponent, with a **Whole map** /
**Your fronts** toggle. The campaign column becomes a bottom sheet with a grab
handle; tapping it expands the sheet to show your fronts and latest results (the
fronts alone on a short phone). A
full-width primary bar sits above a tab bar of **Map · Squad · Match · Ledger ·
More**. While nothing waits on a decision, the bar ends with **Auto** (a manager's
autoplay toggle; a spectator's primary already plays and pauses) and the speed
button (1× / 2× / 4×). A manager also gets **Skip** there (Skip to your next
match), in place of the round, because the sheet's own Skip button sits below
its fold whenever a match card fills it. Under 360px these keep their 44px
targets as icons and figures. **More** holds the Chronicle, the playback controls,
Settings and saves.
From 700px to 1199px a portrait tablet has the map on top and the column
content in two columns below. In landscape the map and the column, the conquest
article and the match feed sit side by side, as on a desktop. No screen scrolls
in a normal state: lists page and team fields become flag walls. On a short
phone (its browser bars showing) the extras give way first: the
[compact pass record](docs/design/compact-pass.md) lists what goes where. Touch
targets are at least 44px. Reduced motion keeps only opacity transitions.

### Finale, seeds and saves

The optional best-of-three finale starts when two teams remain. Interim games
award no territory or player; the second win resolves one conquest. A numeric
seed reproduces a campaign when settings, manager choices and simulation version
match. Updating the model can change future results for older seeds; already
generated matches in saved campaigns retain their outcome and events. A
[challenge link](#sharing-a-campaign) carries a setup and its seed to someone else.

Progress autosaves at every draw, kickoff, final whistle and result, and after
signings, preserving the seed, random state, queue, history and pending manager
choice. A match's outcome is fixed at kickoff, so the goals and kicks revealed since
are written with the next checkpoint, on pause, or when the page is hidden or
closed; a save with nothing new to write is skipped. A fast-forwarded match is
usually written once, with its result: its final score waits like the goals do,
and so does its kickoff when it follows straight on from the last saved result,
since resuming that save draws and plays the same match again. Save status reports
storage errors. Each checkpoint is kept with a recovery copy. A save is all or
nothing: when browser storage is full, a campaign may drop its own recovery copy to
fit, but never another campaign's; otherwise nothing is written and save status
says storage is full. **Saved campaigns** can delete a campaign (after a
confirmation; not the one in play) to free space. Country campaigns store their
players compactly, so a 100-club checkpoint is about 0.1 MB at kick-off and 0.3 MB
at the final. Export/import JSON provides a portable checkpoint, with download
and clipboard copy options. Entering new
campaign setup retains the previous save until a replacement is launched.
Older version-one saves migrate, but their original random stream was never
recorded, so exact continuation from that historical stream cannot be recovered.

Saves live in the browser's `localStorage` for the site, so they belong to one
browser on one device. After its first checkpoint a page asks the browser to keep
them (`navigator.storage.persist()`). Chrome grants that by engagement or
installation without asking; Firefox asks you. Without it a browser may clear the
site's storage when the disk runs low. Safari also clears it after seven days of
Safari use without a visit, unless the game runs from the Home Screen. On an
iPhone or iPad, add Imperialism to the Home Screen to keep campaigns: Home Screen
apps are exempt from the seven-day rule, and Safari 17 weighs them in granting
the request. The Home Screen app has its own storage, apart from Safari's, so
move a campaign into it with Export in Safari and Import in the app. Export any
campaign you can't afford to lose.
Checkpoints stay in `localStorage` rather than IndexedDB. Both sit in the same
storage bucket, so IndexedDB is cleared by the same eviction. Its writes are also
asynchronous, while compare-and-save across tabs, the all-or-nothing write and the
checkpoint written as the page closes all rely on a save that finishes before
the next line runs.

An error while rendering shows a **crash screen** instead of a blank page
(`src/components/ErrorBoundary.jsx`, around the App in `main.jsx`). The App's
autosaves stop with it, so the stored checkpoint is the last good one.
**Reload** returns to setup and its resume card, on the new version when one is
waiting (a plain reload would open the cached one). **Export campaign** downloads
that checkpoint exactly as stored, which Import campaign reads: the campaign this
page was playing, even when another tab has saved since (outside a campaign, the
quick-resume save). A campaign that never saved offers no export. **Report it on
GitHub** opens a new issue with the error filled in, and **Error details** shows
the message and the first stack frames.

The Chronicle's history filters by team and opens full match events and
conquest rewards. **View conquest on map** reveals the gained holdings. Final
results include the biggest upset, the decisive match, the transfer impact, the
leader changes and the elapsed time. A manager whose team fell gets a **Your
campaign** block: the placement ("25th of 49"), who knocked the team out and with
what score, what became of that team, conquests, signings, territories taken and
the biggest haul; a manager who won sees "Managed by you". The playtest timing
(active viewing, time choosing, skipped presentations, acquisitions improving the
lineup) appears only with `?playtest` in the address; exports always carry it.
The masthead trophy reopens the results after you view the map. The map has one
keyboard tab stop, arrow navigation and a skip link.

### Sharing a campaign

Sharing needs no server: a campaign travels in its link.

**Challenge links.** **Copy challenge link** copies a link to the game with a
setup in its query. It is on the last setup step, under **Challenge a friend**,
and on the final results. Opening the link fills in setup without launching it,
and a note at the top of step 1 says so. **Launch campaign** then plays the same
campaign, since a seed replays a campaign when the settings and the manager's
choices match. The setup's link names the seed that setup would launch, so a blank
seed field shares the opening seed. The results' link names the seed that was
played. Where the browser won't copy, the link shows selected for a manual copy.
Each key names a setup choice, and a key left at its default is left out:

| Key | Setup choice | Values | Left out when |
| --- | --- | --- | --- |
| `sport` | Sport | `football`, `womens-football`, `basketball`, `american-football`, `baseball`, `hockey`, `tennis`, `womens-tennis`, `rugby-union` (Rugby), `rugby-league` (Rugby's NRL clubs, playing rugby league) | football |
| `teams` | Teams | `nations`, `clubs` | nations, or clubs-only (American football, college football, an NBA season); tennis and women's tennis are nations only |
| `theatre` | Theatre | `world`, `UEFA`, `CONMEBOL`, `CAF`, `AFC`, `CONCACAF`, `elite` where the sport offers it, `eurobasket` in basketball and `six-nations` in rugby; for clubs a map of Europe (`domestic:eu32`; `all` and `elite` still open on them), a country (`domestic:826`), women's football's maps (`domestic:weu32`, `domestic:nwsl`; `all`, `elite` and `NWSL` still open on them), rugby's (`domestic:rugbyeurope`), or the EuroLeague's (`domestic:euroleague`; an earlier season's, `domestic:el2010`, which with another season becomes that season's own) | Europe for nations, the Top 124 for football clubs, Europe for women's football clubs, the NBA's for basketball clubs, a sport's own map (NFL, FBS, MLB, NHL) |
| `season` | Season | a built-in earlier season (`ea-fifa-18`, `nba-2k09`, `mlb-the-show-24`) | the built-in season |
| `draw` | The draw | `random`, `round-robin`, `blitz`, `chaos` | Random draw |
| `opponent` | Who picks your opponent | `player` (You choose), `compass` | Compass, and whenever launch would drop it (a spectator, a pairing draw) |
| `show` | Show matches | `ticker`, `instant`, `express`, `entered` (scores entered by you) | Live |
| `upsets` | Upsets | `predictable`, `balanced`, `wild` | Balanced |
| `final` | Final | `single`, `best-of-three` | Single match |
| `signings` | Computer signings (not in tennis, where both sign the same player) | `highest-rated`, `best-fit` | Best-rated player |
| `home` | Home advantage | `off`, `on` | Off |
| `strengths` | Team strengths (basketball) | `authentic`, `competitive` | Real-world |
| `role` | Your role | `manager`, `spectator` | Spectator |
| `team` | A manager's team | a team id: `276` (Germany), `f-real-madrid`, `d826-679` | no team chosen |
| `seed` | Seed | 0 to 4294967295 | never |

For example, `https://imperialism-game.vercel.app/?sport=basketball&theatre=CAF&draw=round-robin&role=manager&team=566&seed=4242`
sets up Nigeria's basketball five against Africa under round robin.

A value this version doesn't offer stays at its default: an unknown sport, draw or
seed, a theatre or season no longer built in, a theatre the sport doesn't offer
(ice hockey in Africa; with a season, setup falls back once it has loaded), a CM 01/02 season built on another
computer, a country map with an earlier season, team strengths outside basketball,
a team for a spectator. A manager's team is checked once its theatre's teams are
known, after a country map or season has loaded. If the team doesn't play there,
setup asks for one. The note on step 1 lists what the link could not use. Other
query keys (`?playtest`) are left alone, and the address stays as opened.
`src/screens/setup/challenge.js` writes and reads links (`scripts/challenge-link.test.mjs`),
and nothing in it draws from a campaign's random stream.

**Share image.** **Share image** on the final results makes a 1200×630 picture,
drawn at twice that so it stays sharp on a phone. The final map is framed as the
campaign's opening camera framed its theatre (Europe for the UEFA nations, a
country's own frame), with the champion's land in the colour the map gave it (clay
for the team you managed). A band under it holds the champion's flag or crest,
"Campaign complete · Round IX", the champion and one line of stats: "has conquered
Europe in 45 battles · 12 conquests · 9 players claimed". On a phone or tablet
whose browser can share files, the share sheet opens with the image and a line
carrying the challenge link. Elsewhere, or if sharing fails, the image downloads
as `imperialism-<champion>-<seed>.png`. Drawing starts when the results open, so
the share sheet opens straight from the tap. The image is drawn on a canvas from
the map's own paths, without flag patterns or labels (`src/viewModels/shareCard.js`,
`src/engine/shareImage.js`).

### Draw compass, flags and navigation

In one-by-one mode, the [draw compass](docs/design/duel-draw.md) selects an
attacker, slows to the chosen opponent's exact bearing, and briefly reveals the
route before kickoff. The compass and route share the same origin. Animation
and kickoff use one captured playback speed; changing speed during a draw takes
effect after that draw. Off-screen draws are brought into view, and reduced
motion replaces spinning with a short, static directional reveal.

In **Flags** mode each nation has its flag as the territory background, and
conquered land adopts its owner's banner. Countries outside the active campaign
stay neutral without flags. Clubs keep their own colours and fly their
[crest](#club-crests) on them.

Fourteen [symbol-aware flag designs](docs/design/flag-symbols.md) separate the
continuous field from their emblem. Crosses, discs and coats of arms keep their
proportions and fit on owned land instead of stretching across the region's box.
The field remains continuous across nearby islands, and camera movement cannot
relocate or repeat the emblem. Every other flag is [fitted whole](docs/design/flag-fit.md)
to the body of its land: stripes stretch only along themselves, a Nordic cross
or Greece's canton at most a quarter, and anything with an emblem, a star or a
diagonal keeps its own proportions. Norway's cross sits on southern Norway and
Croatia's shield on Croatia, not over Sweden and Bosnia, the middles of their
boxes; the flag's edge colours carry on over islands and long coasts beyond it.
The small UI flag chips keep their original artwork.

Scroll to zoom (up to 16×, anchored on the pointer), drag to pan, double-click or
press the zoom readout to reset; the setup screen's map card works the same way. The view is clamped to the world, so the map
cannot be lost off-screen. Borders, labels and markers hold a constant weight on
screen at every zoom level. The v4 map has no scale bar or coordinate readout.

## Squads

Football fields source-backed players; each squad row links to its rating evidence.
Game ratings use a 1–99 display range, with the original source values retained.

**Football** — `src/data/rosters.js` is the current season, 2026/27. It combines
the committed EA SPORTS FC 27 snapshot (EA's ratings site as of 1 November 2026;
17,849 men) with Football Manager 26 database 26.3.0 (released 30 March 2026,
the date shown as its rating date) from [EFEM.club](https://efem.club/players),
retrieved on 2 October 2026. FM is a season behind EA until a Football Manager
27 database is available.
All **173 nations football fields have eleven source-backed players** (1,257 EA and 646 FM
shirts), with natural coverage for a 4-4-2. The map's other three, Tonga, Samoa and the
Cook Islands, field no team, and their land stays neutral, as in women's football: EA FC 27
rates none of their players, and the FM 26 snapshot was taken before they were on the map
([Pacific islands](docs/design/pacific-islands.md)). The builder prioritises unchanged EA
overall ratings and uses FM to fill coverage gaps. It retains database IDs,
full/display names, all natural roles, source URLs, versions, dates and original
ratings through transfers and saves. Each real player is **one person in one
nation** ([design notes](docs/design/football-squad-identity.md)): the open
[Reep](https://reep.football/data) register links his EA and FM records, a
hand-checked overrides file and an age-checked name match cover the rest, so no
one starts twice in an XI or for two nations, and FM fills a shirt only with a
player EA does not rate. When EA and FM name different nations, the source dated
later decides (EA FC 27 today), unless his senior caps say otherwise: Nair
Tiknizyan plays for Armenia and Filimon Gerezgiher for Eritrea. EA
fills unlicensed clubs with generated players born on 29 February; the builder
drops any club where at least half the squad has that birthday, plus clubless
29-February players. EA's ratings site lists none, so the rule removes nothing
from EA FC 27 (it removed 316 from EA FC 26, now the 2025/26
[earlier season](#football-seasons)). EA FC 27's unlicensed Serie A clubs carry
placeholder names on EA's site (Lombardia FC is Inter, Milano FC AC Milan, Bergamo
Calcio Atalanta). The snapshot keeps each club's EA FC 26 name, so clubs keep the
same id, crest and colour from season to season. Nationalities with no map nation
(18 names, such as Cabo Verde and Malta) are listed in the audit rather than
silently dropped.

EFEM displays FM Current Ability on a normalised 1–100 scale. The game converts
it once using `round(currentAbility * 99 / 100)` and exposes both values in the
rating tooltip. It does not use potential or the site's separate EFEM Score.
EA overall and FM Current Ability remain different measures; the conversion
does not claim an official equivalence. These are **dated fantasy XIs by database
nationality**, including international retirees, rather than current call-ups.
Existing campaigns retain their saved squads; start a new campaign to use the
updated data. A campaign saved on the 2025/26 data keeps every player's name,
positions and rating, but its EA FC 26 players lose their evidence link, because
the game now holds EA FC 27's records (a checkpoint names the source editions it
referenced, and an exported file keeps its sources inline). See
`docs/design/football-roster-audit.json` for per-nation coverage.

**Football data sources and attribution.** The earlier seasons' fields of Europe's
strongest clubs are ranked from the results of David Schoch's
[football-data](https://github.com/schochastics/football-data)
(`data/results/games.parquet`, every game of 207 top divisions and the international club
cups), licensed under the
[Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/);
`scripts/data/club-strength.json` names the commit and SHA-256 it reads, and
`npm run build:club-strength -- --fetch` fetches that file into `data-src/football-results/`.
`scripts/data/ea-fc27.csv` holds
selected columns of every man in EA SPORTS FC 27. They come from EA's public
ratings API (`drop-api.ea.com`, the data behind EA's ratings site), and
`npm run sync:ea-fc` reduces it with nations, leagues and club names spelt as in
EA FC 26. Squad rows link to each player's page on EA's ratings site as rating
evidence. EA's User Agreement allows non-commercial use only.
`src/data/rosters.js` and `src/data/clubs.football.js` are derived from it.
`scripts/data/ea-fc26.csv` is a reduced copy (selected columns only) of
[*FC 26 (FIFA 26) Player Data*](https://www.kaggle.com/datasets/rovnez/fc-26-fifa-26-player-data)
by rovnez on Kaggle, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). That dataset was
collected from [sofifa.com](https://sofifa.com), which the 2025/26 season's
squad rows link to. It is the 2025/26 season, and the reference the FC 27
snapshot takes its names from. FM ratings come from Football Manager 26 database
26.3.0 as displayed by EFEM.club. Person keys come from
[Reep](https://reep.football/data)'s identity register (release 2026-10-18.1,
[CC0](https://creativecommons.org/publicdomain/zero/1.0/)), reduced to the
committed snapshots' ids in `scripts/data/reep-bridge.json`. The squad gate
(`npm run validate:football`, [design notes](docs/design/football-squad-gate.md))
compares the squads offline with World Football Elo
([eloratings.net](https://www.eloratings.net/)), whose values never ship, and
with martj42's international results (CC0).

This project is not affiliated with, endorsed or sponsored by Electronic Arts
(EA SPORTS FC, FIFA, Madden NFL, EA SPORTS College Football, EA SPORTS NHL), World Rugby (RugbyPass), Sports Interactive and SEGA (Football Manager),
2K (NBA 2K), Sony Interactive Entertainment (MLB The Show), Big Ant Studios (Rugby League 26), Psyonix and Epic Games (Rocket
League and the RLCS), Valve (Counter-Strike), Riot Games (Valorant, League of Legends and the VCT), Liquipedia, vlr.gg, Game of
Legends (gol.gg), the NBA, the NFL, the NCAA, MLB, the NHL, the NRL, or the clubs, schools, leagues, conferences, organisers
and federations it names.
All trademarks, names and ratings belong to their respective owners.

**American football** — `src/data/clubs.american-football.js`, the 32 NFL
franchises of Madden NFL 27 (Week 7 Ratings, retrieved 2026-10-30 from EA SPORTS'
ratings site; `scripts/data/madden-nfl-27.json` holds all 1,946 players). Madden's
positions are grouped into ten (its five line spots are OL, edges and tackles DL,
Sam, Mike and Will LB, both safeties S); punters and long snappers are left out.
Each franchise fields 23 starters at natural positions (QB, RB, three WR, TE, five
OL; four DL, two LB, three CB, two S; K) and keeps eleven backups. Ratings are
Madden's overalls, unchanged. Positions are specialised, so playing out of
position costs 25 points in this sport, not 12. There are no national teams: no
source rates American football players by nation. See the
[design notes](docs/design/american-football.md).

**College football** — `src/data/clubs.college-football.js`, the 138 FBS schools of
College Football 27 (Week 10 Ratings, retrieved 2026-11-15 from EA SPORTS' ratings
site; `scripts/data/college-football-27.json` holds all 10,935 players and each
school's conference). The squads follow the NFL's rules: 23 starters at natural
positions and eleven backups (Western Michigan has no fourth cornerback), EA's
overalls unchanged, a school's league its conference. EA lists Air Force with no
kicker, so its punter kicks. Codes, territory names, stadiums and crests are in
`scripts/data/cfb-teams.json` (stadiums from English Wikipedia's list of FBS
stadiums, CC BY-SA 4.0). The match model's college rates come from cfbstats.com's
2024 and 2025 tables of games between FBS schools. The seasons before 2004 name their
players from English Wikipedia's team-season articles and All-America and all-conference
teams (CC BY-SA 4.0) and Pro Football Archives' draft lists and rosters, take their games
from James Howell's college football scores (https://jhowell.net/cf/scores/) and their
scoring from the NCAA's FBS records book. See the
[design notes](docs/design/college-football.md).

**Baseball** — `src/data/clubs.baseball.js` and `src/data/rosters.baseball.js`, from
MLB The Show 26's Live series as of roster update 26 (2 October 2026), read from the
game's public JSON API (`scripts/data/mlb-the-show-26.json` holds all 2,084 cards). The
30 MLB clubs come from their 40-man rosters; each fields the lineup the game picks (C,
1B, 2B, 3B, SS, LF, CF, RF and a designated hitter; the starter and three relievers)
and keeps the rest of an active roster of 26. Positions are The Show's primary one first,
then the others it lists; any hitter can be the designated hitter. A position outside a
player's list costs 20 points, a hitter pitching or a pitcher hitting 40. The **nations**
are every Live card (free agents included) by **birthplace**: a US state is the United
States', Curaçao and Aruba are the Kingdom of the Netherlands', as in the World Baseball
Classic. 23 nations have MLB players, from the United States (88) and the Dominican
Republic (85) down. The 12 whose players hold at least half the lineup field a team, a
place their own players cannot fill getting a generated player; every other nation's land
stays neutral. Ratings are The Show's overalls, unchanged. See the [design notes](docs/design/baseball.md).

**Ice hockey** — `src/data/clubs.hockey.js` and `src/data/rosters.hockey.js`, from
EA SPORTS NHL 27's ratings and the NHL's rosters and statistics, retrieved 2026-11-07
(`scripts/data/nhl-27.json`). **EA publishes its top 300 players only, so every other rating
is an estimate**, marked as one wherever it is shown: the players EA leaves out are ranked by
ice time and scoring and spread from 83 down to 72 (goalies 70). EA's own ratings are unchanged. The 32 clubs
field the lineup the game picks and keep up to 23; nations field the NHL's players, by EA's
nationality or else birth country, and a place they cannot fill gets a generated player. The seven
whose players hold at least half the lineup field a team; every other nation's land stays neutral. See the
[design notes](docs/design/hockey.md).

**Tennis** — `src/data/rosters.tennis.js`, from the men's Elo ratings Tennis Abstract (Jeff
Sackmann) published on 2026-11-02, with each player's country from its ATP rankings report
(`scripts/data/tennis-elo.json`, 547 players). There is no video-game list for tennis: a rating is
the player's Elo / 25 + 4, rounded (Sinner's 2297 is 96), so the match model plays Elo's own odds,
and nothing is estimated. Each nation names its five best; 52 have the two a tie needs, and the
rest stay neutral. See the [design notes](docs/design/tennis.md).

**Women's tennis** — `src/data/rosters.womens-tennis.js`, from the women's Elo ratings Tennis Abstract
published on 2026-11-02, with each player's country from its WTA rankings report
(`scripts/data/womens-tennis-elo.json`, 505 players), on the same scale (Rybakina's 2159 is 90). Nothing is
estimated: 45 nations have the two a tie needs, and the rest, Denmark and the Philippines among them with one
player each, stay neutral. See the [design notes](docs/design/womens-tennis.md).

**Rugby (union)** — `src/data/clubs.rugby-union.js` and `src/data/rosters.rugby-union.js`, computed: no game or site publishes
rugby union ratings. RugbyPass's match centre (World Rugby's own site) gives every game of the Premiership, the Top 14, the URC, the
Champions Cup, the Challenge Cup, Super Rugby Pacific, Japan's League One and every Test of 2023/24 to 2025/26, both team
sheets and each player's stats (`scripts/data/rugby-union-2025-26.json`, 2,584 games and 2,855 players). Each player's value,
by the method of [computed ratings](docs/design/computed-ratings.md), weighs his share of his club's minutes, his Test
minutes and his production (RugbyPass's stats at the Six Nations' own game-for-fans points table) by their year-to-year
stability, ranked within his position onto the default shape of a sport no game rates: the three European leagues'
players together, Super Rugby's and League One's each within its league, then set on the European scale by an offset
measured from their nations' Tests (+0.7 and −1.2). Each club then moves by its 2025/26 results and each nation the rated
players cover (the Six Nations', the Rugby Championship's four, Japan and Fiji) by its Tests; Georgia, Tonga and Samoa,
which they cover less, move toward their Test level too (Tonga and Samoa by the share of their Tests the rated players
played, Georgia's generated places at its Test level), so Tonga and Samoa no longer stand above Georgia. The 36 European clubs field
their matchday 23 and keep up to 30; Super Rugby's and League One's clubs, like the URC's four South African sides, are
rated but play on no map. Nations field the rated players by their latest Test side, fifteen holding at least half a
matchday 23. Every rating is marked an estimate. See the [design notes](docs/design/rugby-union.md).

**Rugby league** — `src/data/clubs.rugby-league.js` and `src/data/rosters.rugby-league.js`, from Big Ant's Rugby League 26
ratings of every NRL player as Zero Tackle listed them on the game's release (17 July 2025), Zero Tackle's player profiles
and NRL.com's 2025 team lists and Tests (`scripts/data/rugby-league-26.json`). Ratings are the game's overalls, unchanged;
positions are each player's most-started place in 2025, with Zero Tackle's kept as a second. The 17 clubs field their
matchday 17 and keep up to 24. Nations field the NRL's players, by their 2025 Test side, else birthplace. Eight have them,
Australia, New Zealand, Samoa, Tonga, England, Fiji, Papua New Guinea and the Cook Islands; the first six hold at least half
a matchday 17 and field a team, while Papua New Guinea's six and the Cook Islands' five fall short and their land stays
neutral. Rugby's card sets up rugby league's clubs only (its nations are union's): these nations play only the campaigns
saved with them. See the
[design notes](docs/design/rugby-league.md).

**Rocket League** — `src/data/rosters.rocket-league.js`, from every 3v3 series Liquipedia records (CC BY-SA 3.0),
read from five exports of the wiki saved by hand on 2026-11-14 and 15 (no script fetches Liquipedia: its robots.txt
shuts Anthropic's crawlers out) into `scripts/data/rocket-league-elo.json`: 1,009 events of S- and A-Tier, 90,966 games
from 2015 to November 2026. There is no game's rating list for an esport: each player's rating is an Elo built game by
game, a team playing at its three players' mean, on the game's scale Elo / 25 − 2 (dralii's 2,333 is 91), so the match
model plays Elo's own odds. The regions meet only at the international events, so each region's newcomers start at its
own level, fitted with every player's strength on the games between regions (Europe 1,500, North America 1,487, MENA
1,405, South America 1,298, Oceania 1,240, Asia-Pacific 1,012, Sub-Saharan Africa 984): a region's best no longer rate
like the world's. Held out on the last 180 days its predictions were calibrated (log loss 0.576). A player
plays for the nation he last played for at the FIFAe World Cup or the Esports Nations Cup, else the flag Liquipedia
files him under; 817 players have played within the year, and 57 nations have the three a series needs, from the United
States, France and Saudi Arabia down. Nothing is estimated. Its clubs (`src/data/clubs.rocket-league.js`, 18 in
2026) are the year's strongest organisations of the RLCS with a recorded base, up to 32, each fielding the players who
settled there, at its org's home (`scripts/data/esports-org-homes.json`, from Wikipedia in several languages); a team no
organisation signed is no club. Each year from 2016 is an [earlier season](#rocket-league-seasons), with its clubs from
2017. See the [design notes](docs/design/rocket-league.md).

**Counter-Strike** — `src/data/rosters.counter-strike.js`, from every 5v5 series of CS:GO and CS2 Liquipedia records
(CC BY-SA 3.0), read from four exports of the wiki saved by hand on 2026-11-15 (no script fetches Liquipedia) into
`scripts/data/counter-strike-elo.json`: 2,969 events of S-, A- and B-Tier, 109,313 maps from 2012 to November 2026
(women's events, a circuit that plays itself, left out). Each
player's rating is Rocket League's Elo, built map by map, a team playing at its five players' mean, on the same scale
(huNter-'s 2,336 is 91), each region's newcomers starting at its level fitted on the maps between regions (Europe
1,500, the CIS 1,550, South America 1,445, North America 1,331, Asia 1,325, MENA 1,304, Oceania 1,260, Africa 1,216);
held out on the last 180 days its predictions were calibrated (log loss 0.640). A player the wiki renamed is one player
(Device and Dev1ce, the pages of 277 older titles the exports hold no redirect of, joined by the line-ups they share). A player plays
for the nation he last played for at a national-team event (the Esports Nations Cup, WESG, the IESF's world
championships), else his Liquipedia page's country; 1,522 players have played five maps within the year, and 40 nations have the
five a map needs, from Russia, Ukraine, France and Brazil down. Nothing is estimated. Its [clubs](#counter-strike-clubs),
the year's 32 strongest orgs, are in `src/data/clubs.counter-strike.js`. Each year from 2001 is an
[earlier season](#counter-strike-seasons). See the [design notes](docs/design/counter-strike.md).

**Valorant** — `src/data/rosters.valorant.js`, from every map vlr.gg records of VCT, Challengers and the off-season,
from 2023's season (its first qualifiers in September 2022) to 15 November 2026, fetched a page at a time through
`scripts/lib/polite-fetch.mjs` (vlr.gg's robots.txt keeps no agent from its events and matches) and cached in
`data-src/vlr/`, into `scripts/data/valorant-elo.json`: 534 events, 21,142 matches, 44,939 maps. Each player's rating is
the same Elo, map by map, a team playing at its five players' mean, on the same scale (RieNs's 2,485 is 97), each
newcomer starting at his circuit's level, fitted on the maps between circuits (VCT Americas 1,812 down to Challengers
Vietnam 1,306): with every newcomer at 1,500, the VCT's sides had beaten the Challengers' by 59 Elo more than expected and
South Asia's, Oceania's and MENA's sides had stood 140–190 above their results. Held out on the last 180 days its
predictions were calibrated (log loss 0.638). A player plays for the nation he last played for at the Esports Nations
Cup, else the flag vlr.gg files him under; 2,437 players have played within the year, and 63 nations have the five a map
needs, from Canada, Turkey and South Korea down. Nothing is estimated. Each year from 2023 is an
[earlier season](#valorant-seasons). See the [design notes](docs/design/valorant.md).

**League of Legends** — `src/data/rosters.league-of-legends.js`, from every game gol.gg records of the leagues and the
international events from July 2025 (where gol.gg stopped answering the fetch) to 14 November 2026, fetched the same way
and cached in `data-src/golgg/`, into `scripts/data/league-of-legends-elo.json`: 211 tournaments, 4,865 series, 10,940
games. Each player's rating is the same Elo, game by game, a newcomer starting at his league's level as every link between
the leagues sets it, on a scale of (Elo − 100) / 25 (Bin's 2,511 is 96); held out on the last 180 days its predictions
were calibrated (log loss 0.609). A player plays for the country gol.gg files him under, in the role he plays most; 1,315
players have played within the year, and 40 nations have the five a game needs, from South Korea and China down. Nothing
is estimated. Its clubs, `src/data/clubs.league-of-legends.js`, are the strongest 32 teams of the first-tier leagues
(the LCK, the LPL, the LEC, the LCS, the LCP, the CBLOL…), each its org (T1, Gen.G, G2…) with the players who played most
for it, on a world map of their own where each stands in its org's home country. Each year from 2016 is an
[earlier season](#league-of-legends-seasons). See the [design notes](docs/design/league-of-legends.md#clubs).

**Women's football** — `src/data/clubs.womens-football.js` and
`src/data/rosters.womens-football.js`, from EA SPORTS FC 27's women's players, pulled 2026-11-07
(`scripts/data/ea-fc27-women.csv`, 1,940 players). Ratings are EA's, unchanged, and nothing is
invented: 27 of the 78 nations with a rated player field a full XI. The 36 with at least six, half an
XI, field a team, short-handed below eleven; the rest, and a nation with none, field no team. See the [design notes](docs/design/womens-football.md).

**Basketball** — `src/data/rosters.basketball.js`, 47 federations, 235 players.
No public dataset carries both current basketball ratings *and* nationality: NBA
2K has real 1–99 overalls but no country, and every NBA bio dataset with a
country column stops in 2014. So the split is deliberate — nationality and
position are curated in `scripts/fiba-squads.json`, and ratings are resolved by
name from NBA 2K27 (2026/27, as [2K Archive](https://2karchive.com/) compiles it:
the page the [basketball seasons](#basketball-seasons) come from), with a curated
rating for EuroLeague players it doesn't cover. A listed NBA player who has left
the league since keeps his latest NBA 2K rating: ten of them, such as Valančiūnas
(79, NBA 2K26) and Theis (74, NBA 2K24). Curating nationality is the right call regardless: FIBA squads are not NBA
rosters (Serbia, Spain, Greece and Lithuania field mostly EuroLeague players, and
eligibility follows the federation — Banchero plays for the USA rather than
Italy). The fives were last checked against FIBA records in October 2026: every
player has played for his national team since 2023, players who had retired
from it were replaced by current internationals at the same position, and no
five fields more than the one naturalized player FIBA allows. In November 2026 the
seven nations of EuroBasket 2025 that had no five (Belgium, Cyprus, Estonia, Great
Britain, Iceland, Portugal and Sweden) got the players who started or played most
for them there, so all 24 of the **EuroBasket** theatre field real fives
([design notes](docs/design/euroleague.md#eurobasket)).

**The EuroLeague** — `src/data/clubs.euroleague.js`, its 20 clubs of 2026/27, each
with its best five. No game or dataset rates EuroLeague players, so every rating is
an estimate on NBA 2K's scale from the player's EuroLeague box scores (his PIR a
game over three seasons), marked as one wherever it is shown; the rosters and box
scores come from the EuroLeague's public API (`npm run sync:euroleague`). Its earlier
seasons, 1991/92 to 2025/26 (FIBA's European League to 1999/2000), are rated the same way,
each season's box scores put on 2025/26's level ([Basketball seasons](#basketball-seasons)). See the
[design notes](docs/design/euroleague.md).

Basketball positions are fluid, so most players list two neighbouring positions,
primary first: Dončić is PG/SG, Giannis PF/C, Melli PF/C. Pure point guards and
centres such as Calathes and Jokić list one, and so do players whose sources
show a single position. 150 of the 235 national players cover two positions.
Every listed position is one the player really plays, and every five has a
real player for each of the five positions. The lineup optimizer fields each
five from these positions, so Italy starts Pajola (PG/SG) at shooting guard and
Melli at centre.

Nations with no roster in a sport fall back to *that sport's* baseline, never to
another's. Getting this wrong first time ranked England third at basketball.

A team's **strength** is the mean effective rating of its best positional lineup.
An assignment optimizer fills all eleven football, five basketball, 23 American
football, 13 baseball, 19 ice hockey, 23 rugby or 17 rugby league slots. Tennis picks its team instead: the two best in the singles, the next two
in the doubles (a team of two or three plays its singles players there too), its strength weighing each place by the
rubbers it plays. Playing outside a natural position costs 12 rating
points (25 in American football, 20 in baseball, where a hitter pitching or a pitcher
hitting costs 40 and any hitter can be the designated hitter; in ice hockey 4 between the forward places, 15
between forwards and defence and 40 in or out of goal; in rugby league 4 within the outside backs, the halves or the
pack, 8 for a common move between them, such as a centre to the second row, and 15 for any other). A player may have
more than one natural position, and each one is penalty-free: a claimed PG/SG
can start at either guard spot. Missing legacy slots
use the team's sport baseline. The same starters determine strength and appear
in match scoring and tie-break events. Squad lists separate starters from bench
and identify positional penalties; bench depth does not directly inflate strength.

Football never invents a missing player or rating: an incomplete future source
is shown as an incomplete squad. The shipped sources cover every football XI.
Basketball is curated to the 47 federations that matter, so **28% of shirts are
real** but every serious basketball nation is. Basketball gaps retain generated
players at the sport's baseline (45, the same on every continent), shown dimmed and asterisked. The fives' curated
players were checked against 706 FIBA games of 2023–2026 (World Cup, Olympics and their qualifiers, the 2025
continental championships): no continent's curated players sit off the line the NBA- and EuroLeague-rated nations
set, and moving each five to its results forecast held-out games worse, so they stay as curated
([the check](docs/design/euroleague.md#the-nations-level-against-fibas-results)).

To rebuild after swapping datasets:

```bash
npm run build-rosters [path/to/players.csv]   # football
npm run build-basketball                     # basketball
```

Football builders default to the committed reduced source snapshots in
`scripts/data/`, so regeneration works without network access. An optional EA
CSV must also include player IDs/URLs, full names, database version/update/date,
birth dates and club/competition IDs. The original large exports remain in
ignored `data-src/`; only fields used for roster construction and evidence are
retained in the committed snapshots.

**Do not run `npm run sync:football-manager`.** It refreshes the FM supplement
through EFEM's `/api/`, which [efem.club/robots.txt](https://efem.club/robots.txt)
disallows. It must not be run until EFEM grants permission, and it refuses to
fetch without `--efem-permission-granted`.

## The club layer

A club is a combatant with the same shape as a nation — id, code, colour,
strength, lineup — so every rule already in the game applies unchanged.

The one problem clubs create is territory: twenty Premier League sides share one
homeland. So football clubs play on [a map of Europe of their own](#the-europe-maps),
where a club holds land only in its own country: alone it holds all of it, clubs
that share a country split it along its regional borders, and a country with no
club stays grey. Women's football's European clubs play [maps of Europe](#womens-football-on-the-europe-maps) of
their own on the same rule, and each NBA franchise holds its own state or province of
[the USA and Canada](#the-nba-map). Only the strongest clubs of a CM 01/02 database built on your own
computer (see [Football seasons](#football-seasons)) have no map and are still **dealt** onto the world:
working down the strength order, each club claims the nearest country to its homeland that nobody has
taken. So were women's football's until 9 November 2026; a campaign saved on the world then still
plays there.

A club's territory is painted in a generated colour rather than a flag —
identical national flags would tell you nothing — and wherever a nation shows its
flag, a club shows its [crest](#club-crests). Everything else (capital markers,
the power table, squad panels, conquest, player theft) behaves identically.

Each NFL franchise holds its own state of [the USA](#the-nfl-map), each FBS school its own of [the USA](#the-fbs-map), each
MLB and NHL club its own of
[the USA and Canada](#the-mlb-map) ([the NHL's](#the-nhl-map)), each NRL club its own of
[Australia and New Zealand](#the-nrl-map), and each NWSL club its own of [the USA](#the-nwsl-map).

Club lineups come from the same sources as the national squads:
`clubs.football.js` from the EA FC 27 snapshot and today's FM 26 country maps: Europe's
124 strongest clubs by results (see [the Europe maps](#the-europe-maps)), each with its best
XI, EA's for 116 of them, FM 26's for the eight in leagues EA rates only in part (from
Liverpool to Legia Warszawa, 26 countries: 15 clubs each from England and Spain, one each
from Serbia, Azerbaijan, Hungary and Croatia; until 23 November 2026 the 124 strongest of
EA's 309 European first-division clubs by the mean of their best XI, which the list still
keeps, unranked, for today's maps of before), and `clubs.basketball.js` from NBA 2K27 as
2K Archive compiles it. 2K Archive lists each player's positions as 2K gives
them, primary first; a second position that is not the first's neighbour is
dropped, and 123 of the 150 NBA starters cover two positions. Each franchise's
five is then the lineup the game itself would field from its whole roster.

## Domestic campaigns

With **Clubs** and football, a dropdown under the theatres, **One country · top
clubs**, lists the countries biggest leagues first. Pick a country and its top clubs
fight over that country alone. How many depends on the league's tier
(`src/data/domesticTiers.js`): 100 for England, Spain, Germany, Italy, France,
Turkey, Brazil and Argentina; 60 for strong leagues such as Portugal, the
Netherlands and Japan; 40 for established ones such as Austria, Croatia and
Colombia; 24 for smaller leagues; 16 for the smallest nations. A country with
fewer viable sides plays with all of them (Mexico 58, the United States 81), and
every club is real. A country with fewer than ten has no map: its campaign would
be over in a few matches. The map is always
split into 100 sections, built from the country's real administrative divisions
(England's from its districts). Land goes to the nearest club, then passes from
clubs with a lot of it to their smaller neighbours, in compact shapes; clubs
crowded into one city share the land around it in wedges, and every club starts
in its own city.
Each club starts on the section around its home town; with fewer than 100 clubs
it also starts on the sections around that one, a group of 100/N rounded down or
up (the stronger clubs take the extra ones where they have room), so Fiji's 16
clubs start with 6 or 7 sections each and Cambodia's ten with 10. Conquest is
unchanged: the winner annexes everything the loser holds and claims one player,
so a starting group always changes hands whole. Every section is held from
kick-off, so there is no neutral land and no transit treaty. Neighbouring
countries are drawn as muted land beneath the map. They are never territory, but
attacks go around them, by sea if need be; only an exclave (Nakhchivan, Gaza,
Kaliningrad) may have to cross one, labelled "Crossing foreign territory".
Attack routes start from a point well inside each section (the home town when it
is clear of the border), while the home marker shows the town itself. Tooltips
and conquest results use section names, such as "Burnley" or "Verona (north-west)",
where Hellas Verona starts.

**How many clubs.** Beside the country, a second dropdown picks how many of its clubs
play: **All 100** (the map as built) or **Top 2** to **Top 99**, the first that many in
the map's own order. The game works that map out when it loads, from the same file
(`src/engine/clubSplit.js`): each club keeps the land it starts on in the full map
and takes a share of the land of the clubs left out, nearest first, balanced by land
as the build balances it, each club's land in one piece. The 100 sections are only
regrouped, so a club starts on as many as its land takes, and a club the full map
squeezed into a city wedge can stay small. So where it shares the land better, a
country's top 20 have a map drawn for them alone (`public/domestic/<id>c20.json`,
50 of the 84 countries with more than 20 clubs): a game of 20 of its clubs plays on
that map, and a game of fewer on a cut of it or of the full map, whichever shares
that many clubs' land better. England at 20, for one: Chelsea starts
with about 2,700 km² instead of 21.
The number stays when the country or the season changes, each map taking as many
clubs as it has; a save or challenge link names the cut map, such as
`domestic:724c20` (Spain, 20 clubs). Design notes: [Choosing the number of
clubs](docs/design/domestic-campaigns.md#choosing-the-number-of-clubs) and [Maps of
the top 20](docs/design/domestic-campaigns.md#maps-of-the-top-20).

In the v4 interface, choosing **Clubs** in setup step 1 adds the **One country ·
top clubs** dropdown below Europe's two theatres (football only). Picking a country shows a
preview card: each club's land in its kick-off colour over the neighbouring land,
captioned with the number of sections. The sections decide where the borders
run, but the map never draws them: a club's starting sections are one land
(`src/engine/lands.js`), so only the borders between clubs show, and a conquered
club's land keeps a quiet seam inside its holder's, as a conquered nation does.
The map uses the same flat style as the world map: pastel fills, white borders
and the clay and cobalt identity colours. Neighbouring countries form an inert
land-neutral backdrop, and every home town is marked at any zoom. The title
card reads the theatre itself, such as "England · top 100 clubs", and the key
labels the marker **Home town** instead of Capital. Tooltips name the section
and read "Home of Burnley", "Held by … since Round …" or "Unclaimed". The
conquest screen and results name the sections taken. When an exclave's attack
has to cross a neighbour, the Next fixture route line reads "Through foreign
land — never claimed". In Flags mode, clubs keep their own colours and carry their crests (a club without one, its monogram).

Each country is one file, `public/domestic/<id>.json`, fetched only when chosen.
The setup screen shows a loading state, and Retry if the fetch fails. The setup
wizard previews the country in step 1, every club's land in its colour, and
Launch shows that it is preparing the map. The file holds
the sections as TopoJSON with shared borders, the clubs with their starting
sections and squads, and a projection centred on the country, so distances are
true at the map's centre. The generated index `src/data/domestic.js` lists the
shipped countries. Saves record `clubScope: 'domestic:<id>'` and the map's
version. Resuming, importing or reloading a save loads the map first. The
saved-campaign dialog says so meanwhile, and closing it (or Cancel import, or
Clear quick resume) cancels the restore. A save from another build of the same
map resumes club by club: section ids follow club rank, and a club's starting
sections always share one holder, so all of its new starting sections go to
whoever held its old home section. Saves from the earlier one-section-per-club
maps move onto the 100-section maps the same way. A moved save is re-stamped
with the new version and restarts an interrupted draw. A save whose clubs differ
from the new build's, or whose holdings split a starting group, is refused, and
kept.

**Sources.** All of this is fetched at build time and committed; nothing loads
from these services at runtime.

- **Clubs and squads**: Football Manager 26 database 26.3.0 (released 30 March
  2026, the date shown as its rating date) from
  [EFEM.club](https://efem.club), in reputation order (clubs of equal reputation
  are re-read whole, since EFEM's pages shuffle them). A club is viable if it is a
  men's first team (not a reserve, B, academy or youth side of a stronger club)
  with at least eleven natural-position players, including a goalkeeper. Squads
  keep up to 16 players: a natural 4-4-2 in the game's own roles (wingers count
  as forwards) first, then the best by Current Ability, converted to the 1–99
  range as for nations. Loans are not applied: EFEM lists only a player's
  contract club. FM's placeholder names for unlicensed clubs (Portugal's "BRG")
  are replaced from `scripts/data/domestic-names.json`.
- **Home towns**: manual overrides in `scripts/data/domestic-locations.json`, then
  Wikidata (CC0, asked of QLever's Wikidata endpoint), then GeoNames `cities1000`
  (CC BY 4.0, the cached copy only; see [Network requests](#network-requests)). Each club records which
  one placed it. Some overrides are region-level (marked "approximate:"), and the
  38 clubs with no known home start at a populous place no other club holds
  (`homeSource` `placed:<geonameid>`, an estimate).
- **Boundaries**: [geoBoundaries](https://www.geoboundaries.org) gbOpen layers,
  pinned to one commit (downloaded from raw.githubusercontent.com and, for their Git
  LFS objects, media.githubusercontent.com), with Natural Earth admin-1 (public domain) as a fallback;
  GeoNames places repair broken unit names and name the extra sections. Licences
  differ by country: 34 maps derive from ODbL layers and 13 from CC BY-SA ones,
  and those terms also cover the section shapes. Land the game's own world map
  gives to another country is cut out (Pakistan's side of Kashmir from India,
  Crimea from today's Ukraine). An earlier season's map is cut by the world map of
  its year, so Ukraine's maps to 2013/14 keep Crimea.

`public/domestic/ATTRIBUTION.txt` is generated with every build and lists each
country's boundary source and licence, its cuts and fills, plus the GeoNames,
Wikidata and EFEM notes. 128 of the game's 176 nations ship, with 4,184 clubs (8
countries have 100, four have ten); the maps total 18.8 MB (46–250 KB each), and
a session fetches only the one chosen. 42 nations have fewer than ten viable clubs,
from Bhutan's nine to none in Sri Lanka and Cuba, so they do not ship
([the list](docs/design/domestic-campaigns.md#tiers)), and Scotland, Wales,
Northern Ireland, Tonga, Samoa and the Cook Islands have no club data yet. All of them
still play as nations where a sport fields them.

**How sections are built.** For each country the builder takes the coarsest
boundary level with at least 200 units (twice the 100 sections), or else the
finest level with at least 100, checking each layer's real unit count and
coverage, and fills land a layer misses from the next coarser one (Kuwait's
Bubiyan). England uses the UK's districts inside the England border. Units with
separate parts become one unit per part, and far overseas islands without a club
are dropped. Units are split until there are at least 100: first those holding
the most club homes, by a Voronoi diagram of those homes, then the largest. A
unit shared by clubs is also cut, one piece per club, when a club would
otherwise start far from home, and the piece holding a shared town goes to its
strongest club. In reputation order, each club claims the unit holding its home,
or the nearest free unit. The smallest territory then repeatedly takes an
adjacent free unit, as long as no other club's start is much nearer, until every
unit is claimed; islands join a club within reach. With 100 clubs each territory
is one section. With fewer, each territory is cut into its club's group: extra
sections are seeded at its towns and villages (GeoNames, mildly favouring the
populous ones), and each grows inside the territory only, so a group is always
contiguous on land. Where every club gets two or more sections (50 clubs or
fewer), territories also stop growing at about 1.5 times their fair share of
land, clubs crowded into one city start in wedges fanned out around it (Dhaka's
ten clubs), and every club starts on its own ground: since 21 November 2026 a
club's land always holds its city and stadium, and a club crowded into a city
keeps what its neighbours leave it there (it used to start just outside); when a
club still ends up with too little land, the partition is redone with its city
fanned. Each section is
dissolved, simplified and quantized. Names come from the source units, or for an
extra section from the town it was built around, repaired from GeoNames where
broken, and are unique on each map; a club pushed off its home unit names its
town, as in Everton's "Sefton (near Liverpool)". Codes are three letters, and
colours differ between neighbouring clubs' groups, also across straits. The
output is deterministic.

To refresh or rebuild:

```bash
npm run sync:domestic-clubs -- --only=826  # EFEM, Wikidata and GeoNames → scripts/data/domestic/826.json
npm run build:domestic -- --only=826       # boundaries + snapshot → public/domestic/, index, ATTRIBUTION.txt
npm run build:domestic                     # every country and the top-20 builds: about 3 minutes with --jobs=12
npm run build:domestic -- --check          # offline rebuild must match the committed files byte for byte (as long)
npm run test:domestic                      # shipped data, section geometry, seeded country campaigns (about 40 s)
npm run map:score -- --base                # the maps' shapes against the committed scorecard (about 40 s); --write records a rebuild
```

Both stages cache downloads under the ignored `data-src/`, so reruns work offline;
from a warm cache the sync of every nation takes about 30 s. The sync is polite:
three requests at a time with pauses and retries. Leave out `--only` to process
every nation. **EFEM's `/api/`, which the sync reads, is disallowed by
[efem.club/robots.txt](https://efem.club/robots.txt)**, so without
`--efem-permission-granted` the sync uses only cached EFEM responses and stops at
any request that would reach EFEM (an uncached nation, or `--refresh`). Do not
pass the flag until EFEM grants permission. A full build or `--check` runs countries in parallel worker threads
(`--jobs=N`, up to 8 by default) and is best run in the background. Country
routing (anchors, foreign land, border routes) is tested by
`scripts/domestic-routing.test.mjs`; `npm test` runs every test file, the domestic
ones included. The [design notes](docs/design/domestic-campaigns.md) give the
sources and queries, the partition, the file format, saves, acceptance checks and
known limitations.

### Earlier seasons' country maps

A country's top clubs are those of the season played. Every earlier football season
with clubs has its own country maps, one for each country whose clubs that season's
source rates, ten or more of them: England's of 2010/11 holds FIFA 11's 89 English
league clubs, its 2003/04 map CM 01/02's top 100 English clubs down to the
Conference, and Scotland, Wales and Northern Ireland get maps wherever a season rates
ten of their clubs. In an EA season, the countries EA does not rate come from the CM 01/02
Update Team's database of that season, credited to them, from 2007/08 on: 28 to 71 more
countries a season (826 maps), Greece, Croatia, Serbia, Egypt and Iran among them, and Brazil
and Russia in the seasons EA lacks them. Their databases come from the champman0102.co.uk
forum, behind its login (`node scripts/sync-cm0102-updates.mjs --zip=<downloaded release>`),
and December 2025's from archive.org (`node scripts/sync-cm0102-updates.mjs`). With **Clubs** and an earlier season chosen, **One country · top
clubs** lists that season's countries; a country chosen before stays chosen, on that
season's map of it, and a season with none plays its Europe maps. The clubs are the
season's own (EA's editions from 2006/07, Championship Manager's databases and SWOS's
before), with the season file's players and ids, so a club fields the same eleven on
a Europe map and a country map. Their homes come from today's maps where the club is
on one (its crest too), else from Wikidata and GeoNames, and are listed with their
sources in `scripts/data/season-club-homes.json`. Each map is
`public/domestic/<country>y<year>.json`, built by the same partition as today's:

```bash
node scripts/build-season-countries.mjs --homes --data=<EA sources> --retro-data=<CM and SWOS sources>
node scripts/build-season-countries.mjs --data=<EA sources> --retro-data=<CM and SWOS sources>   # every map, about 17 minutes with --jobs=12
node scripts/build-season-countries.mjs --check --data=... --retro-data=...                     # offline, byte for byte
```

The [design notes](docs/design/domestic-campaigns.md#earlier-seasons) give the rules,
the counts and the limitations.

### The NBA map

Basketball clubs have two theatres: **NBA**, here, and [EuroLeague](#the-euroleague-map). In
the NBA the 30 franchises fight over the USA and Canada and nothing else. A franchise holds the state or province its arena
stands in (geoBoundaries) and nothing else, so Portland holds Oregon, Toronto
Ontario and Boston Massachusetts. California, Texas, Florida and New York,
which host two or more franchises, are divided between them along county lines by
the same partition as the country maps (the Nets hold Brooklyn, Queens and Long
Island). Every other state and province stays empty: drawn as land, nobody's. A
club with no land neighbour reaches its rivals over that open ground. The two
layers draw the border slightly apart, so the build fits the Canadian side to the
US line, and neighbours across it share it. Territories are named after their
cities and coloured apart from their neighbours; the franchises keep their own
names, crests and fives. Mexico, Greenland and the rest of the world lie beneath as
inert land. The map is `public/domestic/nba.json`, played through the
country-map runtime; NBA campaigns saved before it still resume on the world map.
Each [earlier season](#basketball-seasons) plays on a map of its own era, drawn
the same way from the arenas of that season: the Grizzlies hold British Columbia
until 2000/01, the SuperSonics Washington until 2007/08 and the Nets New Jersey
until 2010/11; in 1960/61 the Warriors hold Pennsylvania and the Syracuse
Nationals share New York with the Knicks. 54 era maps
(`public/domestic/nba1947.json` to `nba2014.json`) cover 1946/47 to 2013/14;
later seasons have today's franchises and play on this map. The ABA's nine
seasons have maps of their own, `aba1968.json` to `aba1976.json`
(`npm run build:club-maps -- --league=aba`).

```bash
npm run build:nba-map                      # boundaries + arenas → public/domestic/nba*.json, src/data/clubMaps.js (about 12 minutes)
npm run build:nba-map -- --check           # offline rebuild must match the committed files byte for byte
npm run build:club-maps                    # the NBA's and the NFL's maps together
```

Arenas are in `scripts/data/nba-arenas.json`; the
[design notes](docs/design/domestic-campaigns.md#the-nba-map) cover the border
fitting and the file additions. `scripts/build-club-maps.mjs` builds every
league's map (`--league=nba` or `nfl` for one; the index keeps the other's entries).

### The EuroLeague map

Basketball's other club theatre, **EuroLeague**: the EuroLeague's 20 clubs of 2026/27 on a
map of Europe built by the same rules as football's (below), from their arenas. A club alone
in its country holds all of it (Bayern Munich Germany, Žalgiris Lithuania, Dubai Basketball
the United Arab Emirates); clubs that share a country split it along its regional borders
(Spain's four, Istanbul's three, two each in Italy, France, Greece, Serbia and Israel), and a
country with no club stays grey. Its games are FIBA's forty minutes at the EuroLeague's pace and
scoring rate, with its larger home edge. The map is `public/domestic/euroleague.json`
(`node scripts/build-europe-maps.mjs --only=euroleague`), the built-in season's. Each earlier
season from 1991/92 has the EuroLeague of its own year on a map of its own (`el1992` to `el2026`,
one for each run of seasons with the same clubs, 33 in all): CSKA Moscow and Russia's other clubs
hold European Russia, the rest of it grey, and Croatia, Slovenia and Lithuania are shared
when two of their clubs played. See the [design notes](docs/design/euroleague.md#earlier-seasons-200001-to-202526).

### The Europe maps

Football clubs have two theatres, **Top 124** and **Elite 32**: the 124 and the 32
strongest clubs of the season, on a map of Europe where a club's land lies in its
own country.

- **A country's only club holds all of it**, on the outline the world map gives it:
  Dinamo Zagreb holds Croatia, Red Star Serbia, Ferencváros Hungary, and in the Elite 32
  Paris Saint-Germain holds France and Galatasaray Turkey.
- **Clubs that share a country split it along its administrative borders, level by
  level, down to the communes.** A region with one club goes whole to it, and one with
  two or more is split one level down, between them only, and so on: Bavaria's clubs
  share Bavaria along its districts, Lisbon's split the city along its parishes, Paris's
  along its arrondissements, Prague's along its cadastral areas. Every European
  country has its levels (`scripts/lib/admin-levels.mjs`), England its counties,
  councils and districts. A region with no club goes to the nearest clubs, whole unless
  it is large for a club's share, borders a crowded region or lies beside a crowded city,
  whose clubs then share it a level down (Moscow Oblast around Moscow's clubs, the counties
  round London in districts). A city-state is too small for its
  clubs and shares its largest neighbour's land too (Berlin and Brandenburg,
  Madrid and Castile). Only a commune two clubs share is ever cut (Milan's San Siro).
  Land goes to the nearest club and then evens out along broad fronts, as on the
  country maps, so no club's land curls round another's. Clubs crowded into one city
  share the land around it in sectors, each club growing out from its own ground along
  its own side of the city: Madrid's four each hold a side of central Spain, and Istanbul's
  clubs cross the Bosphorus where their land runs short. Every club holds its own
  ground however crowded its city (since 21 November 2026; on the maps of before, kept
  for their saves, a club boxed in by the others could start next door: Beşiktaş played
  out of Anatolia on the Top 124 of before). A stray piece of a club's land under
  400 km² that lies inside another's goes to that club.
- **A country with no club stays grey**: it is not on the map, only drawn beneath it
  as any country map's neighbours are. It is never territory, and attacks go around
  it, by sea if need be. The Elite 32 has no Swiss or Austrian club, so Switzerland and Austria stay grey.

Welsh clubs of the Premier League (Swansea, Cardiff, in earlier seasons) hold Wales,
not England. AS Monaco, a Ligue 1 club, holds the land around Monaco in France.
**Russia's clubs hold European Russia only**, the regions of its five federal districts
west of the Urals; the rest of Russia lies grey beneath the map, as a country with no
club does, so a Moscow club never stretches to the Pacific.

The earlier [football seasons](#football-seasons) play Europe's strongest clubs of
their own year **by results** (since 21 November 2026): a game's ratings rank a
league's clubs against each other, not one league against another (FIFA 10 rated every
Premier League and La Liga side above Salzburg, Basel and every Ukrainian club), so each
season's clubs are ranked on one scale across every country instead. Each league's level
comes from every UEFA cup game since 1955, fitted at once and moving smoothly from season
to season, and each club's place in it from its own league's results and its form in
Europe (`npm run build:club-strength`, `scripts/data/club-strength.json`, from David
Schoch's [football-data](https://github.com/schochastics/football-data) results, Open
Data Commons Attribution License). The 124 strongest are each season's Top 124 and the
first 32 its Elite 32, each club with its season's squad: from the season's own source,
or, where an EA edition lacks the club (Shakhtar before FIFA 14, Dynamo Kyiv and Dinamo
Zagreb before FIFA 19, Red Star, Ludogorets, Zenit from FIFA 19 and every Russian club from
FIFA 23), from the CM 01/02 Update
Team's database of the same season, its ratings put on EA's scale by a line fitted over
the clubs both rate. Each season now fields 20 to 27 countries (12 to 20 before); 2006/07
has no Update Team database, so FIFA 07's leagues alone. A ranked club no source gives
eleven players is passed over, and so are Kazakhstan's, a UEFA member in Asia. Names
that differ between the results and a source (PSG and Paris Saint-Germain, FCSB and
Steaua) are listed in `scripts/data/club-strength-names.json`. 2005/06, 2004/05, 1989/90
and the computed seasons have nations only, so no maps. A campaign saved on an earlier
season's map of before (when its 124 came from the seven leagues, or from all of Europe by
the players' ratings) still resumes there; a new one plays the season's map by results.

Today's season (2026/27) plays its Top 124 and Elite 32 **by results** too (since 23
November 2026): Europe's strongest clubs by the newest season the results hold (2025/26,
to 30 September 2025), each with its EA FC 27 XI, or, where EA rates the club's league only
in part (Serbia, Russia, Israel, Cyprus), the XI of the FM 26 squad its country map plays
(Red Star, Zenit, Maccabi Tel Aviv). FM 26's club XIs sit on EA FC 27's scale (over the 196
clubs both rate, EA = −1.02 + 1.022 × FM, r 0.96), so their ratings stay as the country maps
play them. A club relegated since those results (West Ham, Wolves, Wolfsburg, St. Pauli,
Mallorca, Girona) is in no first division of EA's and is passed over. The field spans 26
countries, the five big leagues 70 of its 124 (17 countries and 90 before). The same day
the results' newest rows were read whole: the source leaves the continent blank on 935
European league games of June to September 2025, every Turkish and Czech game of 2025/26
among them, and 2025/26's 124 had lacked Galatasaray, Fenerbahçe, Slavia, Sparta and Plzeň.
Football's "One country · top clubs" campaigns play the chosen season's own top clubs (below). A world campaign saved before these maps
stays on the world, and resumes as it was; a CM 01/02 set built on your own computer
has no map of Europe, so it deals its clubs onto the world.

Each map is `public/domestic/eu<clubs>[<b, r, e or s><season year>].json`, fetched when chosen,
with the index `src/data/europeMaps.js`: `eu124b2027` and `eu32b2027` today's, `eu124r2018` an
earlier season's by results (64 maps in play). The maps of before stay as they were, never
rebuilt and never offered, for the campaigns saved on them: today's of before (`eu124`,
`eu32`, the strongest XIs, until 23 November 2026; their clubs stay in
`src/data/clubs.football.js`, unranked after the field, so the maps still decode), 2025/26's
first by results (`eu124r2026`, replaced by `eu124r2026b`), the seven-league maps
(`eu124s2018`; the EA and Championship Manager seasons' until 14 November 2026, SWOS's until
17 November 2026) and those of all of Europe by the players' ratings (`eu124e2018`, until 21
November 2026). They follow the clubs, so rebuild them after
`npm run build-clubs`, `npm run build:ea-seasons`, `npm run build:retro-seasons`,
`npm run build-womens-football` or `npm run build:womens-seasons`:

```bash
npm run build:europe-maps                  # eight --only sets side by side take about 5 minutes; --only=eu124,eu32 builds just those
npm run build:europe-maps -- --index       # after runs of disjoint --only sets side by side: the index and attribution from the maps on disk
npm run build:europe-maps -- --check       # offline rebuild must match the committed files byte for byte
```

Where each club stands comes from `scripts/data/europe-clubs.json`. Boundary layers
and licences are listed in `public/domestic/ATTRIBUTION-europe.txt`, and
[the design notes](docs/design/domestic-campaigns.md#the-europe-maps) describe the build.

#### Women's football on the Europe maps

Women's football's clubs play the same way: **Europe**, every European club EA rates (68 in
2026/27, in thirteen countries), and **Elite 32**, the 32 strongest of them (in six), each on
a map of Europe where a club holds land only in its own country, by the rules above. The NWSL's
clubs play [their own map](#the-nwsl-map) instead, so European and American clubs never meet. Glasgow
City holds Scotland, Benfica Portugal, Brann Norway, Breiðablik Iceland; England's fourteen clubs share
England, seven of them London's. A club stands at the women's own ground, not the men's: Manchester
United's land is Leigh's, Chelsea's Kingston's. The earlier seasons with clubs, 2025/26 back to
2023/24, have their own pair; 2022/23 rated only the WSL and D1 Arkema, so one map of its 24 clubs.
The maps are `public/domestic/weu[32][s<season year>].json` (9 files, 140–170 KB). There are no
single-league theatres any more: a world campaign saved on one before still plays on the world
under its name, and a new setup or challenge link that names one plays Europe.

### The NFL map

American football has one theatre, **NFL**: the 32 franchises fight over the USA,
each holding the state its stadium stands in and nothing else, as on the NBA's map.
California and Florida (three franchises each), Texas, Pennsylvania, Ohio, Maryland
and New Jersey (two each) are divided between their franchises along county lines.
The Giants and Jets share MetLife Stadium in New Jersey, and the Rams and Chargers
SoFi Stadium, so those four are placed at their training grounds; and because the
Giants and Jets are New York's, New York's counties may go to them as well as to the
Bills: the Giants hold Manhattan and Long Island, the Bills western and northern New
York. Northwest Stadium stands in Maryland, but the Commanders are Washington's, so
they hold DC as well. Denver holds Colorado and Kansas City Missouri, and the 25
states without a franchise stay empty. Alaska and Hawaii lie off the map; Canada and
Mexico lie beneath as inert land. The map is `public/domestic/nfl.json` (141 KB);
stadiums are in `scripts/data/nfl-teams.json`.

```bash
npm run build:nfl-map                      # boundaries + stadiums → public/domestic/nfl.json and its index entry (seconds)
npm run build:nfl-map -- --check           # offline rebuild must match the committed files byte for byte
```

### The FBS map

College football has one theatre, **FBS**: the 138 schools fight over the USA, each
holding the state its stadium stands in and nothing else, as on the NFL's map. A
state with several schools is divided between them along county lines (Texas
thirteen, Ohio and California eight, Florida and North Carolina seven …), and six
counties with two stadiums are cut between them: Georgia Tech holds the north of
Atlanta's Fulton County and Georgia State the south, Houston the east of Harris
County and Rice the west, and so Miami and FIU, UCLA's Rose Bowl and USC, Stanford
and San Jose State, Michigan and Eastern Michigan. A territory is named after its
college town (Tuscaloosa, State College, South Bend). Hawaii is the Rainbow
Warriors', at its true place in the Pacific; Montana, South Dakota, Maine, New
Hampshire, Vermont, Rhode Island and DC hold no FBS school and stay empty, and
Alaska lies off the map. The map is `public/domestic/cfb.json` (165 KB); stadiums
are in `scripts/data/cfb-teams.json`.

```bash
npm run build:cfb-map                      # boundaries + stadiums → public/domestic/cfb.json and its index entry (seconds)
npm run build:cfb-map -- --check           # offline rebuild must match the committed files byte for byte
```

### The MLB map

Baseball clubs have one theatre, **MLB**: the 30 clubs fight over the USA and
Canada, each holding the state or province its ballpark stands in and nothing else,
as on the NBA's map. California (five clubs), New York, Illinois, Texas, Florida,
Ohio, Pennsylvania and Missouri (two each) are divided between their clubs along
county lines; Wrigley Field and Rate Field both stand in Cook County, so the map
cuts that county between the Cubs (the North Side) and the White Sox (the South
Side). The Yankees start from the Bronx and the Mets from Queens; Toronto holds
Ontario and Seattle Washington, and every state and province without a club stays
empty. The map is `public/domestic/mlb.json` (162 KB); ballparks are in
`scripts/data/mlb-teams.json`, their coordinates Wikidata's.

```bash
npm run build:mlb-map                      # boundaries + ballparks → public/domestic/mlb*.json and their index entries (about 12 minutes)
npm run build:mlb-map -- --check           # offline rebuild must match the committed files byte for byte
```

### The NHL map

Ice hockey clubs have one theatre, **NHL**: the 32 clubs fight over the USA and Canada, each
holding the state or province its arena stands in and nothing else, as on the NBA's map.
California and New York (three clubs each), Florida, Pennsylvania, Ontario and Alberta (two
each) are divided between their clubs, and every state and province without a club stays empty.
A scrap of a divided state that only another state's land touches, such as Staten Island beside
New Jersey, stays with its own state's nearest club. The map is `public/domestic/nhl.json`
(157 KB); arenas are in `scripts/data/nhl-teams.json`.

```bash
npm run build:nhl-map                      # boundaries + arenas → public/domestic/nhl*.json and their index entries (about 10 minutes)
npm run build:nhl-map -- --check           # offline rebuild must match the committed files byte for byte
```

### The rugby Europe map

Rugby's clubs have two theatres: **European clubs**, playing union, and [the NRL](#the-nrl-map), playing rugby league.
European clubs are the Premiership's ten, the Top 14's fourteen and the URC's twelve European sides on a map of Europe, each on land in its own country, divided between a country's clubs as the football
Europe maps divide theirs ([the Europe maps](#the-europe-maps)): England among ten, France among fourteen, Ireland among
three and Ulster on Northern Ireland, Wales among four, Scotland and Italy among two each; every other country stays grey.
The URC's four South African sides are rated (their players play for South Africa) but play on no map. The map is
`public/domestic/rugbyeurope.json`; clubs, grounds and homes are in `scripts/data/rugby-union-clubs.json`, built by
`npm run build:europe-maps` ([design notes](docs/design/rugby-union.md#the-map)). The [earlier seasons](#rugby-union-seasons)
2024/25 to 2021/22 play on maps of their own, `rugbyeurope2025` to `rugbyeurope2022` (36, 36, 37 and 39 clubs), each
club at the ground it played most of its league's home games at that season: the Ospreys at the Swansea.com Stadium,
Leinster at the RDS to 2023/24.

### The NRL map

Rugby's other club theatre is the **NRL**, playing rugby league: the 17 clubs fight over Australia and New Zealand, each holding the state,
territory or region its ground stands in and nothing else. New South Wales (ten clubs, eight of them in Sydney) and
Queensland (four) are divided between their clubs; the Storm hold Victoria, the Raiders the Australian Capital Territory
and the Warriors the Auckland Region, and every other state and region stays empty. The map is `public/domestic/nrl.json`
(134 KB); grounds are in `scripts/data/nrl-teams.json`. The [earlier seasons](#rugby-league-seasons) play on maps of
their day, `nrl1908` to `nrl2020` and Super League's `sl1997`, built by the same command (Sydney's clubs alone from
1910 to 1981, Newcastle beside them in 1908 and 1909; the Adelaide Rams hold South Australia in 1997 and 1998).

```bash
npm run build:nrl-map                      # boundaries + grounds → public/domestic/nrl.json and its index entry (seconds)
npm run build:nrl-map -- --check           # offline rebuild must match the committed files byte for byte
```

### The NWSL map

Women's football's NWSL clubs have one theatre of their own, **NWSL**, beside [Europe's two](#womens-football-on-the-europe-maps):
the 16 clubs fight over the USA, each holding the state its stadium stands in and nothing else. California's three
(Bay FC, Angel City and the San Diego Wave) divide it along its counties; the Washington Spirit holds only DC, as
the NBA's Wizards do. Boston Legacy FC plays at Centreville Bank Stadium in Pawtucket, Rhode Island, until White
Stadium opens in 2028, so it holds Rhode Island and, as Boston's club, Massachusetts. Gotham FC holds New Jersey,
its stadium's. Every other state stays empty. Each earlier season with NWSL clubs (2025, 2024 and 2023, from EA FC
26, 25 and 24) has its own map, its clubs where they played then: in 2023 the Current played in Kansas City,
Kansas, so they hold Kansas. The maps are `public/domestic/nwsl[s<season year>].json` (about 135 KB each);
stadiums are in `scripts/data/nwsl-teams.json`.

```bash
npm run build:nwsl-map                     # boundaries + stadiums → public/domestic/nwsl*.json and their index entries (seconds)
npm run build:nwsl-map -- --check          # offline rebuild must match the committed files byte for byte
```

## Football seasons

Football can be played on forty-three earlier seasons as well as the built-in
2026/27: every season from 2004/05 to 2025/26, each from EA's FIFA or EA FC of
that season (FIFA 05 to EA FC 26), twelve before them, from 2003/04 back to
1989/90, from the games of their day and three fans' databases ([below](#before-200405)),
and the nine World Cups from 1962 to 1994, computed
([below](#the-world-cups-1962-to-1994-computed)). They ship with
the game: pick one under **Season** in setup. Each is a file in
`public/football/` (100–580 KB) that loads only when chosen.

- **What a season holds:** every nation's best natural XI by EA nationality,
  and Europe's 124 strongest clubs of that edition, from every European first
  division it rates (130–177 clubs beyond the seven big leagues a season, of which
  18–27 make the 124), each with its best XI, on [the season's own maps](#the-europe-maps);
  2005/06 and 2004/05 have nations only. A club EA filed under Rest of World for want of
  a licence (FIFA 20's Olympiacos, Spartak Moscow and Shakhtar Donetsk) plays in the league
  the same club is in in the nearest other edition. Ratings are EA's overalls, put on [one scale](#every-nation-one-scale)
  with every other season's (for EA's, close to a point for a point).
  EA rates only part of the world, so 49–82 nations have a full XI of EA's own each season (fewer in the older
  editions). Every nation of its day that played fields a side ([one scale](#every-nation-one-scale)), and the
  places EA leaves empty in its natural XI, all of them where EA rates no player of it, go to real players: first
  those capped for it that season on Wikidata, then, from 2007/08, those the CM 01/02 Update Team's database of the
  season lists for it (credited to them), each rated from the nation's World Football Elo (levelled across
  confederations, as the computed seasons' is) and marked as an estimate
  ([computed fills](docs/design/football-years.md#computed-fills)). Generated players hold only the places neither
  names: none from 2019/20 on, 1 to 63 starters a season from 2007/08 to 2018/19, 133 to 208 in FIFA 05 to 07, before
  the databases. Tonga, Samoa and the Cook Islands, whom no edition rates, are filled the same way in the seasons they
  played. Scotland, Wales and Northern Ireland field their own
  teams; places with no shape on the map (Malta, the Faroe Islands, …) have
  none, and their players still play for their clubs.
- **Rosters:** EA FC 26 is update 4 of 19 September 2025, the snapshot the
  built-in season came from until 2026/27, so its clubs are the built-in clubs
  of 2025/26; FM no longer fills its nations, so 80 field a full XI. EA FC 25
  has EA's release ratings as its website showed them on 26 September 2024.
  FIFA 15 to EA FC 24 are each edition's launch roster. FIFA 07 to
  FIFA 11 take their ratings from the launch roster and the clubs and
  nationalities from the winter update; FIFA 12 to FIFA 14 use one roster each,
  from later in the season. FIFA 05 and FIFA 06 have the one roster their source
  lists, dated by the game's release.
- **Sources:** EA FC 26 is the committed `scripts/data/ea-fc26.csv` (rovnez on
  Kaggle, CC BY 4.0; its 316 generated players stay out). EA FC 25 joins two
  Kaggle files by EA's player id: an export of EA's ratings website
  (`nyagami/ea-sports-fc-25-database-ratings-and-stats`, Apache-2.0 as set by its
  compiler) for the overall, positions, nationality and club, and a SoFIFA scrape
  of June 2025 (`aniss7/fifa-player-data-from-sofifa-2025-06-03`, MIT) for the
  date of birth, the full name and the clubs' usual names (EA's website calls
  Inter "Lombardia FC"). FIFA 15 – EA FC 24 come from one Kaggle export
  (`stefanoleone992/ea-sports-fc-24-complete-player-dataset`, `male_players.csv`,
  labelled CC0 by its compiler). FIFA 07 – FIFA 14 join two scrapes by EA's
  player id: a FIFA Index mirror on Kaggle
  (`daguizer/fifa-2021-to-2005-complete-player-attributes`, licence "other";
  FIFA Index's terms forbid scraping) for the overall, positions, full name and
  date of birth, and a SoFIFA scrape on GitHub (`Big-Data-FC/datasets`, no
  licence stated) for the nationality and club. SoFIFA's own rating is never
  read, and a player missing from either file is left out. FIFA 05 and FIFA 06
  come from the same FIFA Index mirror; SoFIFA has neither, so they have no
  clubs, and a player's nationality is the one the same EA id has in the nearest
  later edition, else Wikidata's (`scripts/data/ea-early-nationalities.json`, CC0,
  refreshed by `npm run sync:early-nationalities`). A player with neither is
  left out. EA's own rights are
  not cleared, as for the built-in EA FC 27 data. `scripts/data/ea-seasons.json`
  pins every file by SHA-256. To rebuild, download them into the ignored
  `data-src/` (the manifest names each folder) and run:

  ```bash
  npm run build:ea-seasons
  ```

  It writes the season files, their listing `src/data/footballSeasons.js` and
  `docs/design/football-seasons-audit.json`, and every file rebuilds byte for
  byte.

### Every nation, one scale

Every earlier season fields every nation of its day (the federations of that year) that played a match in the four
years before, as the built-in season fields its 173: 81 in 1960/61, 126 in 1979/80, 172–176 from 2004/05. And every
season's ratings are put on one scale, today's: the nations are ranked by their World Football Elo of the season
(levelled across confederations), each is given the XI the built-in season's nation at the same place in its field
has (EA FC 27's and FM 26's ratings: 87.2 at the top, 68.8 in the middle, 38 at the bottom), and one rising line per
season takes every rating of its source, nations' and clubs' players alike, to where the XIs its source rates in full
land on that spread, a source point worth between half a point and two. Real players come first: the national-team
seasons keep every nation Wikidata names even one player of, the World Cups name the nations beyond the finals from
Wikidata's caps, and EA's seasons fill the nations EA rates short from Wikidata and the CM 01/02 Update Team's
databases, each such player rated from the nation's Elo (EA's marked as estimates). Only a place no source names goes
to a generated player, named in the nation's style and starred wherever squads are listed, rated so the XI meets the
nation's strength: 27,668 generated starters over the 68 seasons, down from 53,210 (EA's 22 seasons from 17,466 to
826, the World Cups from 10,373 to 5,290, the national-team seasons from 18,469 to 14,650). The Season choice lists each season once, by its years
alone. `npm run build:football-norms` fits the lines into `src/data/footballNorms.js` (a chunk loaded with the first
season) and `docs/design/football-norms-audit.json`; the game applies them as a season loads
([details](docs/design/football-years.md#every-nation-one-scale)).

### Before 2004/05

EA has no source here before FIFA 05 (the FIFA Index mirror starts there), so
twelve earlier seasons come from Sports Interactive's Championship Manager, a
fan's update of it, Sensible World of Soccer and two fans' Championship Manager
databases, one source each:

| Season | Source | Nations with a full XI | Clubs (beyond the seven big leagues) |
| --- | --- | --- | --- |
| 2003/04 | Alex Sawczuk's October 2003 update of SI's Championship Manager 01/02 (fan-made) | 109 | 124 (31) |
| 2002/03 | SI's Championship Manager 01/02, 3.9.68 | 108 | 124 (27) |
| 2001/02 | SI's Championship Manager 01/02, 3.9.60 | 96 | 124 (31) |
| 2000/01 | SI's Championship Manager 00/01, 3.81 | 82 | 124 (28) |
| 1999/00 | SI's Championship Manager 99/00, 3.70 | 74 | 124 (21) |
| 1998/99 | SI's Championship Manager 3, ported to CM 01/02 | 64 | 124 (24) |
| 1997/98 | SI's Championship Manager 97/98 | 52 | 124 (13) |
| 1996/97 | Sensible World of Soccer 96/97, the game's own team files | 133 | 134 (none) |
| 1995/96 | Sensible World of Soccer 95/96, the game's own team files | 132 | 134 (none) |
| 1994/95 | Sensible World of Soccer (the original, 1994), the game's own team files | 131 | 134 (none) |
| 1993/94 | Cam F's 93/94 for CM 01/02, fan-made | 77 | 124 (26) |
| 1989/90 | Simon Treanor's 89/90 for CM 01/02, fan-made (Beta 5) | 88 | nations only |

1993/94 and 1989/90 are rated by fans, not by a game's makers, and say so in the
Season choice. 1989/90 plays the federations of its day: the Soviet Union,
Yugoslavia and Czechoslovakia field their republics' players, West Germany plays
as West Germany, and a German at an East German club plays for no nation.

- **Ratings:** CM's current ability (1–200) becomes `round(ca * 99 / 200)`, as
  for a local CM database (below); CM 97/98 rates the same players about five
  game points above CM3. SWOS rates no overall: a player's price step (0–49, an
  outfield player's seven skills summed, a keeper's price alone) becomes
  `round(40 + value * 59 / 49)`, from an empty shirt's 40 to 99. The raw values
  stay with each player.
- **Clubs:** Europe's 124 strongest by results (see [the Europe maps](#the-europe-maps)),
  each with its squad in the database: its first divisions as it stores them, and every
  other European country's top division by nation. A club the database rates with fewer
  than eleven players (Shakhtar, Galatasaray or Basel in some of the late 1990s'
  databases) is passed over for the next.
- **Credits and rights:** Championship Manager is Sports Interactive's; Eidos
  made CM 01/02 free to download in December 2008 for personal, non-commercial
  use, the data's rights reserved. 3.9.60 and 3.9.68 are SI's own files as
  nckstwrt's CM0102 Starter Kit ships them; CM 00/01 (3.81) and CM 99/00 (3.70),
  never made free, are SI's own files too, read from users' uploads of the retail
  CDs to archive.org; 2003/04 is Alex Sawczuk's fan-made October 2003 update of
  3.9.68, its Premier League re-rated by hand, as the Official Championship
  Manager Magazine's issue 5 cover CD carries it (archive.org), shipped only if
  the user chooses; CM3's data was ported to CM 01/02 by
  Gio and released by Cam F on champman0102.co.uk; CM 97/98's database is as
  baskeyx extracted it. SWOS is Sensible Software's (now Codemasters'):
  SWOS 96/97 (read until 2026-11-14 from Whiteulver's database and xflea's
  spreadsheet as keyser1884's SWOS-MCP holds them), 94/95 and 95/96 are the game's own team files as the SWOS
  United server keeps them. The fan-made 1993/94 is Cam F's ("Season 93/94 For
  0102") and 1989/90 Simon Treanor's ("Championship Manager 1989/90 update for CM
  01/02", cm8990.wordpress.com), both as the CM0102 Starter Kit ships them. None
  of them grants redistribution: each season's source block names its maker, who
  compiled it, where it comes from and when it was read.
  `scripts/data/retro-seasons.json` pins every file by SHA-256. To rebuild:

  ```bash
  npm run sync:retro-cds        # the CD seasons' tables, read by byte range from their CD images
  npm run build:retro-seasons   # the twelve season files, the listing and the audit (--check compares byte for byte)
  ```

Other Championship Manager 01/02 databases, the CM 01/02 Update Team's for
2001/02 to 2025/26, can be built on your own computer: their authors have not
allowed redistribution, so those seasons stay **local**. Download a database
from [champman0102.co.uk](https://www.champman0102.co.uk) (a free forum account
is needed) into the ignored `data-src/cm0102/<folder>/`, then run:

```bash
npm run build:football-set -- --cm0102=data-src/cm0102/<folder>
```

The builder writes the season to `public/football/` (those files are ignored),
where setup lists it beside the built-in ones. It also takes a database it does
not know, once you name its season and date shift (`--label`, `--released`,
`--url`, `--dob-shift`). The
[permission requests](docs/design/football-year-permissions.md) ask the authors
whether those files may be committed, and the
[sources note](docs/design/football-year-sources.md) compares every other source
considered, back to 1872, and their terms.

- **What the CM 01/02 builder does:**
  - It identifies the database from its file sizes (53 known: 48 releases, the
    CM3 port, two fan databases, CM 99/00 and CM 00/01, each with its season,
    author, forum topic and date shifts) and refuses seasons ending before 1962
    (`FIRST_YEAR`).
  - It reads the binary files with the game's own parser (`src/data/cm0102.js`,
    format in [cm0102-format.md](docs/design/cm0102-format.md)).
  - Every one of the 176 nations gets an entry, and clubs come from every European
    first division the database holds (`LEAGUES`, by CM's stored names). Tonga, Samoa and the Cook Islands are
    left out when the database rates none of their players: a season without them
    fields no team of theirs, as in every built-in EA season (none rates one).
  - Ratings are CM's current ability (1–200) converted once with
    `round(ca * 99 / 200)`. Natural positions are the slots rated 20.
  - It never invents a player or a rating. It stops on an unmapped nation unless
    `--allow-unmapped` is given, and then leaves those players out.
- **Federations by year:** a nation plays only once its association was a FIFA
  member by the end of the season. Montenegro is held by Serbia until 2006, New
  Caledonia by France until 2003 and South Sudan by Sudan until 2011. Kosovo is
  Serbia's until June 1999 (1996/97 and 1997/98), then stays neutral until 2015,
  as Timor-Leste does until 2005. Bosnia and Herzegovina plays from 1996/97,
  Eritrea and Palestine from 1997/98, Mongolia from 1998/99 and Bhutan from
  2000/01. The table goes back to 1960/61: a season of then plays the federations
  of its day under their own names and flags (the Soviet Union on Russia's shape,
  holding the other republics, to 1990/91; the CIS in 1991/92; Yugoslavia to
  1990/91; FR Yugoslavia in 1994/95 and 1995/96; Czechoslovakia to 1992/93; West
  Germany to 1989/90; the United Arab Republic, Egypt holding Syria in 1960/61 and
  alone to 1970/71; Zaire from 1971/72), and leaves suspended associations out (South
  Africa, FR Yugoslavia, China PR). Seasons from 1996/97 play FR Yugoslavia and Serbia
  and Montenegro, Swaziland and Macedonia under their names of the day
  (src/data/namesOfTheDay.js). Up to 1989/90 the map has **East Germany**, cut from
  Germany along the inner German border, which fields a team where a season rates
  its players (1973/74, 1989/90): see [Earlier maps](#earlier-maps).
- **Saves are self-contained:** players are packed as compact EA or CM tuples,
  so a season campaign resumes or imports without its season file.

### The World Cups, 1962 to 1994 (computed)

No game rates the players of most nations before 1994 in a form the game can
read, so nine seasons, 1961/62 to 1993/94, are **computed**, named in the Season
list by their years alone ("1969/70"; 1993/94 and 1989/90 give way there to the fan
databases of those seasons, and still load from a save or a link): each World Cup's
finalists, 15 to 24 of them, and every other nation of the day that played whose
players Wikidata's caps name that season (57 in 1961/62 to 111 in 1993/94, rated
as the national-team seasons rate theirs); nations only. As the
game plays them, generated players take the places no source names
([one scale](#every-nation-one-scale)).

- **Ratings:** a nation's strength comes from its Elo the day after the final,
  `T = 87 − 3.2 × (best Elo − its Elo) / 100`, with the Elo computed from every
  international result to that day (martj42's results, CC0) by eloratings.net's
  formula, plus its confederation's level: the matches between confederations within
  eight years of the day show how far each confederation's Elo sits from Europe's
  (CONCACAF, the AFC and the OFC 57–128 points below it at the World Cups, CAF 42–67),
  so a continent's champion no longer rates like the world's best
  ([confederation levels](docs/design/football-years.md#confederation-levels)). Its eleven are the players of its World Cup squad with the most
  minutes in each role (1 GK, 4 DF, 4 MF, 2 FW; a role short of players who
  played takes the most-used left, out of position), ordered by Ballon d'Or
  votes, World Cup awards, goals a minute and minutes, and rated T plus today's
  spread of an XI, so the team's Elo sets most of each rating. Squads, minutes,
  goals and awards come from the Fjelstul World Cup Database, the 1962 and 1966
  line-ups and the Ballon d'Or votes from Wikipedia (all CC BY-SA 4.0, credited
  in `public/football/ATTRIBUTION-world-cup.txt`, which licenses the season
  files the same way). The game puts them on [one scale](#every-nation-one-scale)
  with every other season's as it loads them.
- **Federations of the day:** the Soviet Union, Yugoslavia, Czechoslovakia, West
  Germany and Zaire play under their own names and flags, holding their members'
  land (in the season files where they are finalists; as the game plays them,
  wherever they played). East Germany plays on its own land of the day:
  all sixteen finalists of 1974 take part.
- **Theatres:** as the game plays them, with every nation of the day, the world,
  every continent and the Elite 32 (the finalists alone offer the world, Europe,
  and South America where it had four).
- **Rebuild:** `npm run sync:world-cup-seasons` reads the pinned sources in
  `data-src/` into the committed facts; `npm run build:world-cup-seasons` turns
  them into the season files, offline, and `--check` compares byte for byte.

### The seasons before and between the World Cups, 1960/61 to 1992/93 (computed)

The 24 seasons between those World Cups, and 1960/61 before the first, are
computed the same way, so football has a season ending in every year from 1961
on ("1971/72"). Their
players come from Wikidata's national-team records (CC0, read through QLever):
each player's stints for his national team with their years, caps and goals.

- **Who plays:** every nation whose players' stints cover the season name at least
  one with a position, and that played a full international in the four years
  before: its XI where they name eleven with a goalkeeper (39 nations in 1960/61, 37
  in 1963/64, 81 in 1992/93), else every one of them (30 to 46 more a season). Each plays under the
  federation of its day, as in the World Cup seasons (Syria the United Arab Republic's in 1960/61; the CIS in 1991/92;
  Yugoslavia sits out its suspension of 1992). As the game plays them, every other nation of the day that
  played fields a side too, generated players taking the places no record names, all on
  [one scale](#every-nation-one-scale): 81 nations in 1960/61, 146 in 1992/93.
- **Ratings:** the World Cup seasons' line from the nation's Elo on 1 July of the
  season's end year; its eleven the players of each role with the most caps a
  year, ordered by Ballon d'Or votes, then caps by then (Cruyff leads the
  Netherlands in 1971/72, Gullit and van Basten in 1987/88).
- **Theatres:** the world, the Elite 32, and each continent with four sides of its
  own: as the game plays them, every continent throughout (the named sides alone:
  Europe and South America throughout, Asia from 1966/67, Africa from 1970/71,
  North America from 1971/72).
- **Rebuild:** `npm run sync:national-team-seasons` reads the pinned sources in
  `data-src/` (`--fetch` downloads what is missing) into the committed facts;
  `npm run build:national-team-seasons` turns them into the season files, and
  `--check` compares byte for byte. `public/football/ATTRIBUTION-national-teams.txt`
  credits the sources and licenses the season files under CC BY-SA 4.0.

The [design notes](docs/design/football-years.md) give the file format, the
runtime, the saves and the known limits.

## Basketball seasons

Basketball can be played on 89 earlier seasons as well as the built-in 2026/27:
every season from 1999/00 to 2025/26, each from that season's NBA 2K (NBA 2K to
NBA 2K26), three before them from other games (below: 1998/99 from NBA Live 99,
1991/92 and 1983/84 from NBA 2K27's MyNBA Eras), the 50 others back to the
BAA's first, 1946/47, and the ABA's nine, 1967/68 to 1975/76, which no game
rated, computed from Basketball-Reference's statistics (below). Choose
**Clubs** and pick one under **Season** in setup: it plays clubs only, the NBA's
of that season (or the ABA's) and, from 1991/92, the EuroLeague's. With **Nations**,
Season lists the national teams' own seasons, 2025/26 back to 1946/47 (below). Each season
is a file in `public/basketball/` (3 to 20 KB) that loads only when chosen, with
the map of its era.

- **The EuroLeague, 1991/92 to 2025/26:** each season's clubs as the EuroLeague's
  API lists them (16 to 32) from 2000/01, and before it the group stage of FIBA's
  European League (15 to 24 clubs, from FIBA's history pages, the first seasons whose
  pages list players), every player who played for them that season, each
  club with its best five, on a map of Europe of its own. No game rates EuroLeague
  players, so every rating is an estimate from the box scores, by the built-in
  season's rule, each season's PIR, assists, rebounds and threes first put on
  2025/26's level (league scoring rose from 74 to 86 points a team). Each season
  plays at its own pace and scoring rate. Every club wears its crest of the day,
  the 90 not in today's EuroLeague (CSKA Moscow, Siena, Benetton Treviso…) too;
  where no allowed source pictures it, the club shows its nearest picture (since
  21 November 2026; only the one-season Saint Petersburg Lions of 2000/01 and five
  clubs of the 1990s whose articles picture only a later club's crest, Kalev, Den
  Helder, Juvecaserta, Samara and Sevilla, keep their code). See the
  [design notes](docs/design/euroleague.md#earlier-seasons-200001-to-202526).

- **National teams, 1946/47 to 2025/26:** 79 seasons of their own (`fiba-1947` to
  `fiba-2026`; 1949/50 had too few), each the championships of the summer that
  ends it and the one before, from FIBA's history pages (the Olympics, World Cups,
  every continental championship and the Olympic qualifiers). Each fields at most
  the forty strongest nations by an Elo of every game since 1932, so no minnows:
  52 seasons field every nation that played, the most crowded (2011/12, 84) drop
  the weakest 44. A nation's five are the players who played most for it then: an
  NBA player (from 1989/90) at his NBA rating of that season, a EuroLeague player
  (from 1991/92) at his estimate, anyone else estimated from his minutes and
  efficiency around his nation's level, marked as such (2,522 fives: 786 NBA, 1,226
  EuroLeague, 10,598 estimated). Each season plays FIBA's rules at its
  championships' scoring, about 43 points a team in the late 1940s to 80 today. See
  the [design notes](docs/design/basketball-nations-history.md).

- **What a season holds:** the franchises of that season, each with the best
  five its players' positions allow. Ratings are 2K's overalls, unchanged.
  Franchises that have moved since keep their name and city of the time: the
  Vancouver Grizzlies, Seattle SuperSonics, New Jersey Nets, Charlotte Bobcats
  and the New Orleans (and, for 2005/06 and 2006/07, Oklahoma City) Hornets.
- **Before NBA 2K:** 1983/84 and 1991/92 are NBA 2K27's MyNBA Eras ('Magic vs
  Bird' and 'Jordan'), as 2kratings.com lists them: 2K's opening-night rosters,
  with 2K's overalls. A player stays only if Basketball-Reference has him
  playing for that club that season (checked against Sumitro Datta's CC0 copy of
  its totals), so 2K's made-up bench players are left out; eight 1991/92 players
  2K lists by an initial are named from evidence (Magic Johnson, on the Lakers'
  opening-night roster before he retired on 7 November 1991). 2K lists no
  player it has no licence for, so some fives are weaker than the real club's
  (the 1991/92 76ers without Charles Barkley, the Pacers without Reggie Miller).
  1998/99 is EA's NBA Live 99, from its own roster files (the NLSC's original
  1998 rosters): the lockout season, so the 1997/98 rosters with the trades of
  May and June 1998. Its overalls run low (28–71), so one line puts them on NBA
  2K's scale, `round(20.22 + 1.089 * raw)`, fitted on the 296 players NBA 2K
  rates in 1999/00 (3.95 points out on average).
- **Computed seasons:** 1960/61 to 1982/83, 1984/85 to 1990/91 and 1992/93 to
  1997/98, labelled 'Basketball-Reference (computed)'. One score per player
  season from Basketball-Reference's statistics in Sumitro Datta's copy on
  Kaggle, whose CC0 label is the compiler's: PER, DWS and SRS are
  Basketball-Reference's own figures, under Sports-Reference's data-use terms
  ([Rights and terms](docs/design/football-year-sources.md#rights-and-terms)).
  The score weighs PER, points, assists and defensive win shares a game, each
  pooled over the season and the one before it (3:1, the user's choice for the
  NBA over the method's 3:2:1) and shrunk toward the season's replacement level
  by a prior the data measure, the player's share of his club's minutes, and
  All-Star and All-NBA picks, its weights fitted by least squares to NBA 2K's
  overalls of 1999/00 to 2025/26 (0.896 rank correlation on an edition left
  out); each club's 13 players with the most
  minutes are ranked by it and given NBA 2K27's ratings rank for rank. Then each
  club moves toward its real results (Basketball-Reference's SRS, at the match
  engine's margin a rating point), by the user's decision of 2026-11-17
  ([computed-ratings.md](docs/design/computed-ratings.md)): clubs follow their
  season's SRS at 0.99. A player traded during a season plays for the club he
  played the most minutes for. Rated this way before the move, 1983/84 and
  1991/92 match NBA 2K27's own ratings of them at a rank correlation of 0.95 and
  0.94 (about 2 points out). Specialists rate low (Dennis Rodman does not start
  for the 1995/96 Bulls), and the engine plays every season with today's rules
  at that season's pace.
- **The BAA, the 1950s and the ABA (computed):** 1946/47 to 1959/60 by the
  same score, with an early score of points, assists, defensive win shares and
  honours where no minutes were kept (to 1950/51) and an estimated pace before
  1950/51; the ABA's nine seasons each a season of their own, 'ABA (computed)',
  on maps of their own, put on the NBA's scale through the 87 players who moved
  between the leagues (its scores ran higher, by less each year to the merger).
  A club that folded during a season is left out; 25 of the 36 franchises
  since folded wear their own logo from Wikipedia, the other 11 their monogram
  (ten with no picture anywhere, and the Anderson Packers' chief in a war bonnet).
  See the [design notes](docs/design/football-years.md#the-baa-the-1950s-and-the-aba-194647-to-195960-and-196768-to-197576).
- **What is missing:** national teams of 1949/50 and before 1946/47, and EuroLeague
  clubs before 1991/92 (FIBA's pages list no players for its earlier seasons).
- **Source:** [2K Archive](https://2karchive.com/), a fan compilation of every
  edition's ratings that names no licence (2K's own rights are not cleared).
  2011/12 comes from [The Real 2K Insider](https://thereal2kinsider.blogspot.com/2011/09/official-nba-2k12-ratings-released.html)'s
  transcription of 2K's NBA 2K12 launch ratings, since 2K Archive's 2K12 table
  lacks two teams; the build pins that page too (`data-src/bball-2k12/`).
  The built-in season, NBA 2K27, comes from the same page.
  `scripts/data/nba-seasons.json` pins one saved copy of its page by SHA-256
  and lists each season's franchises and the arenas of those that moved. To rebuild, save the page as
  `data-src/bball-2karchive/home.html` (ignored) and run:

  ```bash
  npm run build:nba-seasons
  ```

  It writes the season files, their listing `src/data/basketballSeasons.js` and
  `docs/design/basketball-seasons-audit.json`; `npm run build:nba-map` then
  draws the era maps. The computed seasons need the CC0 copy's tables in
  `data-src/research-gaps/basketball/kaggle-sumitrodatta-v57/` (ignored, pinned
  by SHA-256 in the manifest's `computed`).
- **Saves** hold every player as played, so a season campaign resumes without
  its season file. It still needs its era's map, as any NBA campaign does.

The [design notes](docs/design/football-years.md#earlier-basketball-seasons)
give the file format, the era maps and the known limits.

## American football seasons

American football can be played on 76 earlier seasons as well as the built-in
2026: every NFL season from 1960 to 2025, and the AFL's ten seasons before the
1970 merger. 2001 to 2025 come from that season's Madden (Madden NFL 2002 to
Madden NFL 26) as it launched, 1990 and 1992 to 1995 from Tecmo Super Bowl,
and the rest (1960 to 1989, 1991 and 1996 to 2000, and the AFL's) are computed
from what the players did (below). Pick one under **Season** in setup; it
plays the clubs of that season on the map of their day. Each season is a
file in `public/american-football/` (about 30 KB) that loads only when chosen.

- **What a season holds:** every club of that season (from 13 in 1960 to 32
  since 2002; the AFL's 8 to 10), each with the lineup the game picks from its
  whole roster and its best backups, by the built-in season's rules. Madden's
  overalls are used unchanged (Madden NFL 2002 on); every other overall is ours,
  as each season's source block says (and the computed ones' label).
- **Clubs of their day:** the St. Louis Rams until 2015, the San Diego Chargers
  until 2016, the Oakland Raiders until 2019, Washington (named by its city until
  2019) and the Washington Football Team in 2020 and 2021, no Texans in 2001, the
  Saints in Baton Rouge in 2005: each on an era map (`nfl2001` … `nfl2022`; 2024
  and 2025 play on today's `nfl`). A stadium move starts a new map.
- **Sources:** each launch roster from a copy made at the time, because EA has
  since edited its live launch lists: maddenratings.net's per-team spreadsheets
  (2001-2020, 2022, 2023), Madden 22's launch workbook (GitHub `kellerdevin`),
  and EA's site as copied in GitHub `theedgepredictor` (2024, 2025). Where EA's own
  lists survive (Madden 16, 17, 22, 23, 24, 26) they agree player for player.
  2011 is Madden 12's pre-lockout default roster. Placeholder names ("C.#25") are
  left out. All are fan compilations of EA's ratings; EA's rights are not cleared.
  `scripts/data/nfl-seasons.json` pins every file by SHA-256. To rebuild:

  ```bash
  npm run sync:madden-seasons   # the snapshots in scripts/data/madden-seasons/, from the pinned files in data-src/
  npm run build:nfl-seasons     # the season files, src/data/americanFootballSeasons.js and the audit (--check compares byte for byte)
  npm run build:nfl-map         # today's map and the era maps
  ```
- **Tecmo Super Bowl, 1990 and 1992–1995:** the NES game (1990), the SNES one
  (1993), Tecmo Super Bowl II (1992 and 1994, its first and third seasons) and
  III (1995, 30 clubs with the Panthers and Jaguars), read from BAD-AL/tsbtools'
  roster dumps (`npm run sync:tecmo` writes `scripts/data/tecmo/`, `--check`)
  and checked against Tecmo Geek, a GameFAQs transcription and the NFTGL's Book
  of Armaments. Tecmo rates attributes, never a player, so **the overall is
  ours**: a position score by Tecmo Geek's or the NFTGL's weights, ranked within
  the season and read off Madden NFL 2002's overalls at that position, which
  each season's source states. Names come from nflverse's rosters (CC BY 4.0);
  the games' unlicensed stars ("QB BILLS") are named only where nflverse leaves
  no doubt, so the 1990 Bills and Browns start without Jim Kelly and Bernie
  Kosar. The games' 3-4 and one-back lineups leave documented places short
  (every 1990 club a lineman and a corner, every 1993 club a lineman), filled
  out of position as the game always does; nobody is added. Clubs of the day:
  the Phoenix Cardinals, Los Angeles Raiders and Rams, Houston Oilers and the
  first Cleveland Browns, and in 1995 the Panthers at Clemson (holding South
  Carolina) and the St. Louis Rams, on the maps `nfl1990` … `nfl1995`.
- **Computed seasons (1960 to 1989, 1991, 1996 to 2000, and the AFL 1960 to
  1969):** no game's ratings are used, so **the overall is ours**, from Pro
  Football Archives' facts (profootballarchives.com: who played where, games and
  starts, the season's box-score totals): each club's points against the
  league's shared out by starts and production, ranked at each position and
  read off Madden NFL 2002 (labelled "computed"). It is a hindsight rating: it
  follows each season's results more closely than a game's pre-season ratings
  do. 1987 counts the clubs' own players, not the strike games' replacements.
  Each AFL season is ranked within the AFL and plays on a map of its own
  (`afl1960` … `afl1969`); the NFL's seasons before 2001 play on era maps from
  `nfl1960`, with the clubs of their day (the St. Louis Cardinals, Baltimore
  Colts, Boston Patriots, Dallas Texans and New York Titans, the Giants at the
  Yale Bowl holding Connecticut in 1973–74). 1998 to 2000's pages were saved
  apart (`npm run fetch:pfa -- --years=1998-2000 --into=pfa-1998-2000`, into
  `data-src/pfa-1998-2000/`), which the sync reads beside `data-src/pfa/`.
  To rebuild:
  `npm run fetch:pfa` (polite, resumable), `npm run sync:pfa`, then
  `npm run build:nfl-seasons`, `npm run build:nfl-map` and
  `node scripts/build-club-maps.mjs --league=afl`.
- **Rules of their day:** each season plays its league's own scoring that year,
  touchdowns, field goals and extra points made, two-point tries (none in the NFL
  before 1994; the AFL had them), safeties, and its playoffs' overtime: sudden
  death to 2009 and in the AFL, a first-possession field goal answered from 2010
  to 2021, both sides possessing from 2022, in fifteen-minute periods before 2017.
  The totals come from Pro Football Archives' club pages, checked against
  nflverse's scores from 1999 (`npm run build:nfl-scoring`, which writes
  `src/data/nflLeagueAverages.js`; `-- --fetch` saves the pages no cache holds,
  `-- --check` rebuilds byte for byte). The built-in 2026 keeps today's rules.
  [The design notes](docs/design/american-football.md#rules-by-era) have the table and sources.
- **What is missing:** anything before 1960. Madden NFL 97 and 98 are not used
  (their ratings check poorly, so 1996 and 1997 are computed), nor is NFL Draft
  Buzz's copy of Madden NFL 97 to 2001, because its site refuses automated
  clients (so 1998 to 2000 are computed too), nor are the fan-made Tecmo Super
  Bowl ROM hacks.

## College football seasons

College football can be played on 59 earlier seasons as well as the built-in 2026:
every FBS season from 2004 to 2025, and 37 seasons before it, 1966 and 1968 to 2003,
which field only the major schools whose real players their sources name (**Before
2004**, below). No game rated them for this game (EA's ratings site keeps only College
Football 27), so each is computed from what its players did (below), labelled "FBS
(computed)" and shown in the Season list by its year alone ("2013"). Pick one under
**Season** in setup; it plays that season's schools, each in its conference of the day
(the Pac-10, the Big East, the WAC, the Southwest, the Big Eight …), on the map of their
day. College football has no national teams. Each season is a file in
`public/college-football/` (107–138 KB from 2004, 12–41 KB before) that loads only when chosen.

- **What a season holds:** every FBS school that played another that season and can
  field a squad (112 in 2004 to 136 in 2025), each with the lineup the game picks from
  its rated players and its best backups (34), by the built-in season's rules. Idaho,
  FBS to 2017, plays 2004–2008 but not 2009–2017, whose rosters list no offensive
  linemen; New Mexico State does not play 2020, whose only games were against non-FBS
  sides.
- **2004 to 2008:** no roster lists these seasons' players in full, so each school's
  squad is rebuilt: its players with a box-score line, the recruits it signed whom a
  later season places there again, and its newest signings whom nothing places
  elsewhere. Rebuilding 2010 and 2012 this way and comparing them with their real
  rosters, 87–93% of a rebuilt squad's players were on the team, fewer the further back
  the season (`scripts/data/cfb-seasons/rebuild-check.json`); a few schools whose
  recruits the sources barely list cannot field (Army, Navy and Air Force in 2004, FAU
  2004–2007 …).
- **Where the facts come from:** [sportsdataverse](https://github.com/sportsdataverse)'s
  cfbfastR-data (season rosters, CollegeFootballData.com's; CC BY 4.0) and
  cfbfastR-cfb-data (ESPN's box scores and the plays' named tacklers, pass rushers and
  pass defenders, 247Sports' recruiting grades), each pinned at one commit, every file
  by SHA-256 (`scripts/data/cfb-seasons-sources.json`), read from raw.githubusercontent.com.
  Data provided by CollegeFootballData.com. The Parquet files are read by a small reader of
  our own (`scripts/lib/parquet.mjs`).
- **How a player is rated:** a weighted sum of his position's signals over the season and
  the two before it 3:2:1 (passing, rushing and receiving yards and shares; from 2014 the
  tackles, sacks and passes defended the plays name; interceptions; field goals; his
  recruiting grade and years in college), the weights fitted once to College Football
  27's launch ratings of the players of 2025 and frozen (they order those ratings at
  0.65–0.86 within position, held out). Each school's best at each position are ranked
  across the season and read off College Football 27's ratings at that position; each
  school then moves toward its results (its Simple Rating System over its games against
  FBS schools), every player by the same whole number, never reordered. Every national
  champion is among its season's five strongest schools.
- **Rebuilding:** `npm run sync:cfb-seasons -- --fetch` (polite, pinned), `npm run sync:cfb-seasons`
  (`--check`, `--tune`, `--validate`), `npm run build:cfb-seasons`, `npm run build:cfb-map` and
  `npm run build:college-scoring`.
- **Rules of their day:** each season plays its own scoring (possessions, touchdowns,
  field goals and extra points made, safeties, from ESPN's drives and box scores of its
  games between FBS schools; 2024 and 2025 agree with cfbstats.com's tables the built-in
  season was fitted on) and the NCAA overtime of its day: to 2018 possessions from the 25
  in every period, a touchdown going for two from the third; in 2019 and 2020 two-point
  plays from the fifth period; from 2021 today's. Two-point tries keep 2024–25's rates
  (no source counts them). `npm run build:college-scoring` writes the figures
  (`src/data/collegeLeagueAverages.js`; rerun it whenever the season files change). The
  built-in 2026 keeps today's rules. [The design notes](docs/design/college-football.md#rules-by-era) have the table.
- **Before 2004:** 37 seasons, 1966 and 1968 to 2003 (1962–1965 and 1967 are not
  offered: three to six schools each field), each fielding only the major schools whose
  **real players** the sources name in full: 11 in 1966, then 15 to 43 a season (1,008
  school-seasons). A school's players come from its Wikipedia team-season article
  (roster, depth chart, list of letter winners), Wikipedia's All-America and
  all-conference teams, and Pro Football Archives' NFL and AFL draft lists and rosters
  (a pick played for his college in the three seasons before his draft, four from 1972);
  it fields when they fill the lineup of the day short of at most two places, 23 players
  or more. None is invented, and schools the game has no place for (the Ivy League,
  Richmond …) are left out. A player's value is his class, his draft pick or pro career
  and his honours, fitted on the players of 2004 to 2008; each school then moves toward
  its results over every game between two major schools (James Howell's scores,
  https://jhowell.net/cf/scores/). Each plays at its stadium of the day (Alabama at
  Legion Field in Birmingham, Arkansas in Little Rock …), under the scoring of its day
  (the NCAA records book's yearly trends) and, before 1996, when a level game stood as a tie,
  1996's first overtime. Rebuilding: `npm run sync:cfb-early -- --fetch`, then `npm run
  sync:cfb-early` and `-- --manifest`.
- **What is missing:** before 2004, the major schools whose players the sources do not
  name in full (most of each season's 104–144), and 1962–1965 and 1967, which field three
  to six schools each; no player is generated to fill them. College Football 25 and 26 are not used:
  EA's site no longer serves them, and the one full copy found (a fan site's) forbids
  automated copying. The offensive line has no statistic of its own, so linemen are
  ranked by recruiting, years and weight; 2004–2013 name no tacklers, so their defenders
  are read from interceptions, recruiting and years. [The design notes](docs/design/college-football.md#earlier-seasons) have the detail.

## Baseball seasons

Baseball can be played on 66 earlier seasons as well as the built-in 2026:
2018 to 2025, each from that year's MLB The Show (18 to 25) at its last roster
update: 2021 to 2025 read from the game's own public API, 2018 to 2020 from the
fan site ShowZone's copies of Sony's cards; and 1960 to 2017, which no game rated,
computed from the players' WAR (below). Pick one under
**Season** in setup. A baseball season keeps both layers: **Nations** field that
year's players by birthplace, and **Clubs** play that year's MLB on the map of
their day. Each season is a file in `public/baseball/` (17–35 KB) that loads
only when chosen.

- **What a season holds:** every nation with MLB players born there and the
  season's clubs (30 since 1998, 16 in 1960), each club's lineup and active roster of
  26, by the same rules as the built-in season (a club of the computed seasons that
  used fewer than 13 pitchers all season keeps every one it used, so 23 to 25). The
  MLB The Show seasons' ratings are The Show's overalls, unchanged.
- **Clubs of their day:** the Cleveland Indians until 2021, the Oakland Athletics
  until 2024 (the Athletics play in West Sacramento from 2025), the Blue Jays in
  Buffalo in 2020, the Rangers at Globe Life Park until 2019 and the Rays at
  Steinbrenner Field in Tampa in 2025, each on its era's map (`mlb2018`, `mlb2019`,
  `mlb2020`, `mlb2021`, `mlb2022` for 2022–24, `mlb2025`; 2026 plays on today's
  `mlb`).
- **2018 to 2020:** Sony's mlb18 to mlb20 APIs are gone; ShowZone keeps each
  edition's final Live cards, read once through its data API and pinned. ShowZone's
  MLB 21 equals Sony's own snapshot card for card (the import stops otherwise), and
  Sony's archived pages of the last roster updates agree. ShowZone states "All
  Rights Reserved" and gives no terms; its site's robots.txt disallows `/api`, its
  data host has no rules. MLB The Show 18 has no secondary positions and no
  birthplaces: birthplaces come from MLB 19–21 by name, else MLB's Stats API.
- **1960 to 2017 are computed** (listed "Computed from WAR, end of <year>"): ShowZone
  keeps no game's ratings before 2018, and no dataset of every player's ratings for
  those years turned up. Each player's WAR (Neil Paine's JEFFBAGWELL file, the average
  of Baseball-Reference's and FanGraphs' WAR) per playing time over the season and the
  two before it is put rank for rank, within hitters, starters and relievers, on MLB
  The Show 18 to 24's scale; tested on 2018–2024, it misses the Show by about 4.4
  points a player. Each club then moves toward its won-lost record; from 1997 the two
  leagues are read on one scale through their interleague games (Wikipedia's
  "Interleague play", pinned, checked against the Databank's league totals), so the
  AL's lead of 2004–2017 (about 1.9 points in those games) is in the ratings, where
  reading each league alone had centred it away. Before 1997 nothing links the leagues
  soundly, and they stay level. Names, birthplaces and each club's main ballpark are the Chadwick
  Baseball Bureau's Baseball Databank's (`e9f247e` of November 2023, the latest commit
  its forks hold, read from the fork `infonuum/baseballdatabank`, as the Bureau's own
  repository is gone), with one birthplace corrected from Wikipedia (Elmer Valo's).
  The clubs of their day (the Boston Beaneaters, the Philadelphia Athletics, the St. Louis
  Browns, the Milwaukee Braves, the Senators, the Expos…) play on 67 era maps, `mlb1901`
  to `mlb2017` ([design notes](docs/design/baseball.md#seasons-before-2018-computed-from-war),
  [before 1960](docs/design/baseball.md#seasons-before-1960)). The American and National
  Leagues only: nothing before 1901, no Federal League and no Negro Leagues, which nothing
  sets on one scale with them. Before 1959 too few nations field a side, so those seasons
  have clubs only (1944 and 1945 aside).
- **Licence of the computed seasons:** JEFFBAGWELL is MIT; the Baseball Databank is
  CC BY-SA 3.0 (share-alike), so the season files and their snapshots are shared
  under it. `public/baseball/ATTRIBUTION.txt` credits both, repeats the MIT notice,
  the Databank's licence statement and Retrosheet's notice (the Databank's home games
  come from Retrosheet's game logs), and names Baseball-Reference and FanGraphs as the
  WAR's origin.
- **Rules of their day:** a season plays its league's runs a game (3.42 in 1968,
  5.14 in 2000, 4.48 in 2026; the Baseball Databank's totals to 2022, MLB's Stats API's
  after, in `src/data/mlbLeagueAverages.js`) and its extra innings: each half starts
  with a runner on second from 2020, and before it plays as the ninth, up to twelve
  extra innings. Every season still bats a designated hitter, though the National
  League had none until 2020 and nobody before 1973
  ([design notes](docs/design/baseball.md#rules-by-era)).
- **A source error:** MLB The Show 24's API gives the wrong country for players
  born outside the United States (Juan Soto "At Sea", Ronald Acuña Jr. "Slovenia").
  The build takes each such player's birthplace from the nearest sound edition
  and lists every one in `docs/design/baseball-seasons-audit.json`.
- **Source:** the snapshots `scripts/data/mlb-the-show-<nn>.json` (committed),
  each refreshed by `npm run sync:mlb-the-show -- --edition=<nn>` (add
  `--parallel=3` for the older hosts, which take 15–25 s a page). To rebuild:

  ```bash
  npm run import:mlb-showzone   # 2018–2020's snapshots, from the pinned ShowZone cache in data-src/showzone/ (--check)
  npm run sync:mlb-birthplaces  # MLB 18's missing birthplaces from MLB's Stats API, pinned in scripts/data/mlb-birthplaces.json
  npm run import:mlb-war      # 1901–2017's snapshots, from the pinned WAR and Baseball Databank files in data-src/mlb-war/ (--check)
  npm run build:mlb-seasons   # the season files, src/data/baseballSeasons.js, each season's pitching premium and the audits (--check compares byte for byte)
  node scripts/sync-mlb-league-runs.mjs  # each club's games, runs, shutouts and outs from MLB's Stats API (network) into scripts/data/mlb-league-runs.json
  npm run build:mlb-map       # today's map and the era maps from scripts/data/mlb-seasons.json and mlb-war-seasons.json
  ```
- **Saves** hold every player as played, so a season campaign resumes without
  its season file; a club campaign still needs its era's map.

## Ice hockey seasons

Ice hockey can be played on every NHL season from 1942/43 to 2025/26 but the
cancelled 2004/05, as well as the built-in 2026/27. Five are one EA edition's
ratings of an NHL season: 2021/22 (NHL 22), 2006/07 (NHL 07), 1994/95 (NHL 95),
1993/94 (NHL '94) and 1992/93 (NHLPA '93); 2007/08 and 2008/09 are NHL 08's and
NHL 09's attributes, the overall converted; the other 76 are computed from the
players' statistics, the Hockey Databank's to 2009/10 and MoneyPuck.com's after
([design notes](docs/design/hockey.md#computed-seasons)). The rival WHA's seven
seasons, 1972/73 to 1978/79, are computed the same way from its own players:
its clubs only (Bobby Hull's Jets, the Howes' Aeros, Gretzky's first Oilers),
each under its crest of the day, on maps of their own, listed as "1974/75 · WHA" beside the NHL's
([design notes](docs/design/hockey.md#the-wha)).
Pick one under **Season** in setup; it plays its nations, by birth country or
by nationality as its source gives them, or its clubs on the map of their day
(the Hartford Whalers, Quebec Nordiques, Minnesota North Stars and the first
Winnipeg Jets among them). From 1946/47 a nation also fields its players from
beyond the NHL at that season's World Championship, Olympics and best-on-best
events (the Soviet Union from 1953/54, Tretiak and Kharlamov among them),
rated from the tournaments' results against the NHL players there; Canada
fields its NHL players only, and nations far below the best none
([design notes](docs/design/hockey.md#national-teams)). The wartime seasons,
1942/43 to 1945/46, and the WHA's have clubs only. Each
season is a file in `public/hockey/` that loads only when chosen.

- **Nothing is estimated:** unlike the built-in season, a player the edition
  does not rate is not there, and a club it leaves short fields what it has
  (Anaheim and Florida in 1993/94, Ottawa and Tampa Bay in 1992/93, eight clubs
  in 2021/22). In the seasons from EA's editions each club is the edition's
  roster at release; in a computed season a player plays for the club he played
  most games for.
- **Credits:** setup shows a season's credit as small text under the Season
  choice, whole: the Hockey Databank's statement, as its terms ask, on every
  season that takes anything from it (the 61 computed from it, NHL 08 and NHL
  09, and the MoneyPuck seasons whose birth countries it fills), and "Data:
  MoneyPuck.com" on the 15 computed from MoneyPuck's data, which MoneyPuck allows
  for non-commercial use only. `public/hockey/ATTRIBUTION.txt` lists the sources
  and their terms ([design notes](docs/design/hockey.md#credits)).
- **Sources:** NHL 22 from NHLRatings.net's team pages as CommonCrawl kept them
  (EA's own launch lists agree on all 60 players they rate); NHL 07 from IGN's
  pages of EA's ratings (Wayback Machine); NHL 95 from Jon Morris's sheet
  (nhl-95.com), the Rangers from Segathon's list; NHL '94 from KinGraph's sheet
  of the cartridge and NHLPA '93 from the cartridge's attributes
  (forum.nhl94.com). Positions and birth countries come from the NHL's own
  season rosters. EA's rights are not cleared.
  `scripts/data/nhl-seasons-sources.json` pins every download by SHA-256. To
  rebuild:

  ```bash
  npm run sync:nhl-seasons    # the snapshots in scripts/data/nhl-seasons/ (--fetch downloads a missing source; --check)
  npm run build:nhl-seasons   # the season files, src/data/hockeySeasons.js and the audit (--check compares byte for byte)
  npm run build:nhl-map       # today's map and the era maps
  ```
- **The classic games' overall:** NHL '94 computes one from its 0–6 attributes
  by the game's own rule (as wboy reverse-engineered it); NHLPA '93 shows none,
  so NHL '94's weights are applied to the values it displays. These overalls run
  far wider than NHL 27's (1–99, median about 54), which made the 1990s seasons
  absurdly one-sided (the best club winning 71 of 82, a top scorer of 180
  goals), so NHLPA '93, NHL '94 and NHL 95 play **rescaled onto NHL 27's
  ratings**: each overall takes the NHL 27 rating at its rank, so every player
  keeps his place in the order (Gretzky's 87 in NHL '94 plays as 94, the median
  as 82). The games' own overalls stay in the snapshots and the audit, and each
  season's source states the rule
  ([design notes](docs/design/hockey.md#earlier-seasons)).
- **Missing:** EA's own ratings of the other seasons: no complete copy could be
  checked (NHL 24 and NHL 26 were tried and left out), so those seasons are
  converted or computed.

## Tennis seasons

Tennis can be played on 66 earlier seasons as well as the built-in 2026: the end
of every year from 1960 to 2025, the ATP's men by Elo (before 1968 the amateurs),
the Davis Cup's nations only. Pick one under **Season** in setup. Each season is a
file in `public/tennis/` (13–56 KB) that loads only when chosen.

- **2016 to 2025** are Tennis Abstract's own year-end Elo reports, as the Wayback
  Machine kept them. 2016 and 2017 are on its older, higher scale.
- **1973 to 2015** are Elo computed from Jeff Sackmann's complete ATP match results
  by Tennis Abstract's published method (its season label says "Elo from match
  results"; 1973 to 1979 are marked rough while the ratings settle). Run on 2016
  and 2017 with the method of that time, the same engine reproduces Tennis
  Abstract's lists (r 0.999 and 0.997); on 2019–2025 it runs about 30 Elo higher
  throughout, which moves no match's odds.
- **1960 to 1972** are a second run of the same method, warmed up on Sackmann's
  file of the amateur era (the majors and the Davis Cup, 1877–1967), with its
  duplicate player ids merged: 1960 to 1967 are the amateurs alone ("Amateur Elo"),
  the professionals back from 1968, all marked rough. The amateur file holds only the
  majors and the Davis Cup, whose zones pair a region's nations with each other, so a
  newcomer of 1946–1967 starts at his region's and nation's level, fitted on how those
  sides fared against the rest (Asia's men had stood 119 Elo above their results; Iran
  1962 now plays at 46, not 56.5; [regions](docs/design/tennis.md#regions)). They share
  about seven of Lance Tingay's year-end ten each season, Laver is first in 1968–1970 as
  in Tennis Abstract's own Elo, and the run meets the shipped seasons from 1973 within a
  few points ([design notes](docs/design/tennis.md#before-1973)).
- **Ratings** are Elo / 25 + 4 as in the built-in season; a season whose best would
  pass 99 (Borg in 1980) is shifted down as a whole, which keeps every match's
  odds. The raw Elo stays with each player.
- **Nations of the day:** a player plays for the nation he played the Davis Cup for
  that year (Lendl for Czechoslovakia in 1985). Czechoslovakia holds Slovakia's land
  through 1992, the Soviet Union the republics' through 1991 (Russia shown), and
  Yugoslavia its six through 1991; West Germany plays as Germany. South Africa
  (1970–1972 and 1979–1992) and FR Yugoslavia (1993–1995), barred from the Davis
  Cup, field no team; the Soviet Union plays from 1962, its first cup.
- **The format of the day:** a season plays its year's Davis Cup ties. Through 2018
  a tie was five rubbers over three days, every rubber best of five sets: no
  tie-break before 1989 (a set runs on until a side is two games clear), a tie-break
  in all but the fifth set from 1989 and in every set from 2016. From 2019 the ties
  are today's, best of three sets. A best-of-five rubber's clock runs 1.6 times as
  long, and the live chart counts five sets
  ([design notes](docs/design/tennis.md#format-by-year)).
- **Licence:** Tennis Abstract's ratings and Jeff Sackmann's match data are
  CC BY-NC-SA 4.0 (attribution, non-commercial, share-alike), as for the built-in
  season: `public/tennis/ATTRIBUTION.txt` credits them. `scripts/data/tennis-seasons.json`
  pins the 108 archive files (the GitHub fork Kadantte/tennis_atp at 712be0c, the
  amateur file among them) and the 19 captures by SHA-256. To rebuild:

  ```bash
  npm run sync:tennis-seasons    # the year-end lists in scripts/data/tennis-seasons/, from the pinned archive (--check)
  npm run build:tennis-seasons   # the season files, src/data/tennisSeasons.js and the audit (--check compares byte for byte)
  ```

## Women's tennis seasons

Women's tennis can be played on 63 earlier seasons as well as the built-in 2026: the
end of every year from 1963, the Federation Cup's first, to 2025, the WTA's women by
Elo (before 1968 the amateurs), the Fed Cup's nations only. Pick one under **Season** in
setup. Each season is a file in `public/womens-tennis/` (10–60 KB) that loads only when
chosen. They are built as the men's are, by the same scripts with `--tour=wta`
([design notes](docs/design/womens-tennis.md#earlier-seasons)).

- **2016 to 2025** are Tennis Abstract's own year-end WTA Elo reports, as the Wayback
  Machine kept them. No capture holds the last 2020 update, so that list stops a week
  before the season's end, and says so.
- **1973 to 2015** are Elo computed from Jeff Sackmann's WTA match results by Tennis
  Abstract's published method, counting what its report counts: tour-level matches with
  the Fed Cup, tour-level qualifying, WTA 125s and ITF events of $50K or more (none
  before 1994, when the files start naming an event's prize). A newcomer's start at
  tour level is fitted on the career peaks of Tennis Abstract's Tennis 128 (1330, the
  men's 1450). On 2022–2025 the computed lists agree with Tennis Abstract's to within
  five points; to 1979 they are marked rough.
- **1963 to 1972** come from a second run of the same method, warmed up on the results
  English Wikipedia records for the four majors' women's singles of 1960–1967 and the
  Federation Cup of 1963–1967 (37 article pages, read once under `/wiki/` and pinned;
  [1963–1967](docs/design/womens-tennis.md#19631967)). 1963–1967 are those results
  alone, labelled "Amateur Elo" and rough; each lists the women with three matches in
  the season or a singles rubber in that year's cup, so every cup nation fields the
  women who played it. A newcomer of those pages starts at her region's and nation's
  level, fitted on the matches between regions: Western Europe's local entrants to the
  Wimbledon and Paris draws had held its level 41 Elo too high
  ([regions](docs/design/womens-tennis.md#regions)). From 1973 the second run agrees with
  the first within a point and a half, and those seasons are unchanged. Margaret Court leads 1963–1966 and is
  away in 1967; Maria Bueno, Brazil's only rated woman most years, plays only in 1965,
  when Brazil had two. 1963–1972 share seven to eight of Lance Tingay's year-end ten.
- **Ratings** are Elo / 25 + 4; a season whose best would pass 99 (Navratilova in 1985,
  Graf in 1989) is shifted down as a whole. The raw Elo stays with each player.
- **Nations of the day:** a player plays for the nation she played the Fed Cup for
  that year (Mandlikova for Czechoslovakia in 1985), with the men's federations and
  their land. South Africa (1978–1991) and FR Yugoslavia (1993–1994), barred from the
  Fed Cup, field no team. Navratilova plays for the United States from 1976, after her
  defection, and Mandlikova for Australia from 1988. Monica Seles, Yugoslav until 1994,
  leads Yugoslavia to 1992.
- **The cup's nations:** from 1968 a season also lists every woman who played a singles
  rubber of that year's cup, so 2,436 sides play over the 63 seasons (1,779 before): the
  Soviet Union of 1978–1980, China's first sides of the 1980s, Seles's Yugoslavia of
  1991–1992. A nation fields a team with two women of ten counted matches (that season,
  or outside the cup over her career), or with one and a team as strong as 2026's
  weakest; a side of the cup's women alone, rated on the cup's zones, never plays.
  2016–2025 add the women Tennis Abstract's lists lack from the computed run, on the
  list's scale
  ([design notes](docs/design/womens-tennis.md#the-cups-nations)).
- **The format of the day:** a season plays its year's cup ties, every rubber best of
  three sets. Until 1994, in 2000–2001 and in 2025 a tie is three rubbers, the No. 2s'
  singles, the No. 1s', then the doubles, first to two; otherwise five, the doubles
  last. Sets have no tie-break until 1975 and in 1977–1979, and the third set none until
  2017 ([design notes](docs/design/womens-tennis.md#format-by-year)).
- **Licence:** as the men's: `public/womens-tennis/ATTRIBUTION.txt` credits Jeff
  Sackmann / Tennis Abstract (CC BY-NC-SA 4.0), and Wikipedia's contributors for the
  results of 1960–1967 (the pages' text CC BY-SA 4.0; none of it is in the files).
  `scripts/data/womens-tennis-seasons.json` pins the 117 archive files
  (Aneeshers/tennis-sackmann-archive at 8373358), the 20 captures and the 165 Wikipedia
  pages by SHA-256 (with each page's revision), and Wikidata's answer that joins the
  pages' women to Sackmann's players. To rebuild:

  ```bash
  npm run sync:womens-tennis-seasons    # the year-end lists in scripts/data/womens-tennis-seasons/ (--check)
  npm run build:womens-tennis-seasons   # the season files, src/data/womensTennisSeasons.js and the audit (--check)
  ```

## Women's football seasons

Women's football can be played on forty-three earlier seasons as well as the built-in
2026/27: every season from 2015/16 to 2025/26, each from that season's EA game
(FIFA 16 to EA FC 26), the first of which was the first to rate women, and every season
from 1983/84 to 2014/15 [computed](#the-squad-seasons-198384-to-201415-computed) before them. Pick one
under **Season** in setup. Each season is a file in `public/womens-football/`
(15–150 KB) that loads only when chosen.

- **What a season holds:** every nation with a rated player, each with its best
  XI (one with at least six rated players plays, short-handed below eleven; one with
  fewer fields no team and its land stays neutral), and from 2022/23 every club EA rates, the European ones
  on that season's [maps of Europe](#womens-football-on-the-europe-maps), the NWSL's on
  [its own](#the-nwsl-map). Ratings are EA's
  overalls, unchanged. A club keeps its id, crest and colour from season to
  season under the name EA gave it that year (Olympique Lyonnais in 2024/25).
- **National teams only before 2022/23:** EA rated 12 to 17 women's national
  teams a year from FIFA 16 to FIFA 22 and no club, so those campaigns are
  small, and Clubs takes the nearest season with clubs.
- **Sources:** FIFA 16 to EA FC 24 from the women's table of the same Kaggle
  export as the men's seasons (each edition's launch roster); EA FC 25 from an
  export of EA's ratings website at release (Kaggle `nyagami`); EA FC 26 from
  EA's ratings API, which serves the previous edition to a request without the
  ratings site's referrer, with every club named as a copy taken during the season
  names it (Kaggle `flynn28`). FIFA 19 and FIFA 16 take the first roster after
  release (update 3): FIFA 19's launch roster in the export still carried FIFA 18's ratings. `scripts/data/ea-women-seasons.json`
  pins each download by SHA-256; the reduced snapshots are committed. To rebuild:

  ```bash
  npm run sync:womens-seasons   # the snapshots, from the pinned downloads in data-src/ and EA's API
  npm run build:womens-seasons  # the season files, src/data/womensFootballSeasons.js and the audit (--check compares byte for byte)
  ```

### The World Cups and Olympic tournaments, 1991 to 2015 (computed)

No game rated women before FIFA 16, so ten more seasons are **computed**, as the
men's [World Cups of 1962 to 1994](#the-world-cups-1962-to-1994-computed) are: each
women's World Cup or Olympic tournament before 2015/16 whose line-ups an allowed
source gives, its finalists only. Each finalist's strength comes from its Elo the day
after the final, by the men's seasons' line; its eleven are the players of its squad
who played the most, ordered by their World Cup awards, goals a minute and minutes.
The Season list now shows the [squad season](#the-squad-seasons-198384-to-201415-computed) of
each of their years instead; saves and challenge links that name one still play it.

| Season | Tournament | Finalists | Strongest |
| --- | --- | --- | --- |
| 1991/92 | 1991 World Cup, China | 12 | United States, Sweden, China |
| 1994/95 | 1995 World Cup, Sweden | 12 | Norway, United States, Germany |
| 1996/97 | 1996 Olympic tournament, Atlanta | 8 | United States, Norway, China |
| 2003/04 | 2003 World Cup, United States | 16 | Germany, United States, Sweden |
| 2004/05 | 2004 Olympic tournament, Athens | 10 | Germany, United States, Brazil |
| 2007/08 | 2007 World Cup, China | 16 | Germany, United States, Brazil |
| 2008/09 | 2008 Olympic tournament, Beijing | 12 | United States, Germany, Brazil |
| 2010/11 | 2011 World Cup, Germany | 16 | United States, Brazil, Germany |
| 2012/13 | 2012 Olympic tournament, London | 12 | United States, Japan, Brazil |
| 2014/15 | 2015 World Cup, Canada | 24 | United States, Germany, France |

- **Sources:** the World Cups' squads, minutes, goals and awards from the Fjelstul World
  Cup Database (the men's seasons' pinned copy, CC BY-SA 4.0); the Olympic tournaments'
  squads and goals from Wikipedia's pages, their line-ups from RSSSF's match details
  (1996, 2004, 2008; 1996's give no minutes, so its eleven are those who started most)
  and Wikipedia's (2012); the Elo from martj42's women's results (public domain). Those
  results lack most friendlies, so the Elo is checked against FIFA's women's ranking
  at each of its 52 releases from 2003 to 2015: rank correlation 0.88 over FIFA's top 48
  and 0.96 over its top 20 on average.
- **Rules and names of their day:** a level game goes to the golden goal in 1996/97 and
  2003/04, as those tournaments played it. The 2012 Olympic tournament's Great Britain
  plays on the United Kingdom's land, the home nations' too, under its own name and the
  Union Jack, rated from England's Elo (its side was England's but for two Scots).
- **Not covered:** the 1999 World Cup and the 2000 Olympic tournament, whose line-ups no
  allowed source gives (the one site that has 1999's forbids automated reading), and
  the years between tournaments, for which Wikidata records too few women's caps.

```bash
npm run sync:womens-tournament-seasons   # the facts, from the pinned sources in data-src/ (--fetch downloads what is missing)
npm run build:womens-tournament-seasons  # the season files, the listing and the audit (offline; --check compares byte for byte)
```

The credits CC BY-SA asks for are in `public/womens-football/ATTRIBUTION-computed.txt`,
and [the design notes](docs/design/womens-football.md#computed-seasons) describe the method.

### The squad seasons, 1983/84 to 2014/15 (computed)

Every season from 1983/84, the first women's Euro, to 2014/15 is computed too, from the
squads English Wikipedia lists for 88 women's tournaments: the World Cups, Olympic
tournaments, Euros, the Asian, African, CONCACAF, South American and Oceanian
championships, and the Algarve, Cyprus and SheBelieves cups. A season takes the squads
of the tournaments within two seasons of it, each counting half as much for each season
away.

- **Nations:** each nation's strength comes from its Elo on the season's day, by the
  tournament seasons' line, and its eleven are its squads' players who played the most.
  A nation fields a team if it rates 65 or more, about 720 Elo below the best, or played
  that season's World Cup or Olympic tournament. So the sides that lose to World Cup
  qualifiers by ten goals stay out: 4 to 6 nations a season to 1988/89, 11 to 19 from
  1989/90, 18 to 36 from 2000/01. Great Britain's 2012 Olympic players count for their home
  nations.
- **Clubs from 2010/11:** a European club fields where eleven or more of the season's
  internationals played for it, with those players, on that season's
  [map of Europe](#womens-football-on-the-europe-maps). A season has clubs only where
  six or more do: 6 in 2010/11 and 2011/12, then 10, 13 and 12 (1. FFC Frankfurt,
  Turbine Potsdam, Lyon, Wolfsburg, Arsenal Ladies…). Each keeps the game's id, under
  the name and crest of its day.
- **In the Season list** a squad season stands in for the World Cup or Olympic season of
  its years. Those ten stay built in, for saves and challenge links that name them.

```bash
npm run sync:womens-squad-seasons   # the squads and each season's Elo, from the pinned pages in data-src/ (--fetch, --check)
npm run build:womens-squad-seasons  # the season files, the listing and the audit (offline; --check compares byte for byte)
```

The credits are in `public/womens-football/ATTRIBUTION-squads.txt`, and
[the design notes](docs/design/womens-football.md#squad-seasons) describe the method.

## Rugby union seasons

Rugby's nations, rugby union, can be played on a hundred and eight earlier seasons, every season from 1905/06 to
2024/25 but those of the two world wars (1914/15 to 1918/19 and 1939/40 to 1945/46), as well as the built-in 2025/26.
No game has rated the sport, and RugbyPass's team sheets begin in 2021/22, so every one is computed from World Rugby's
own record of each Test: both team lists and every scorer
([design notes](docs/design/rugby-union-history.md)). Pick one under **Season** in setup, Nations chosen; it fields
the nations of real standing in their day (at most sixteen, the World Cup's size of 1987 to 1995: within
reach of the eight best by their Tests of the season and the two before, active, and having met one of them or the
Lions; before 1960/61, when Tests were few, a nation's own Tests of up to three seasons more count where its window's
leave it unlinked). Thirty-one nations field in one season or more, five to nine a season before the Second World War;
South Africa sits out the seasons it played no Test, its isolation among them.

- **The ratings:** a player's selection for his nation's Tests (a start, a replacement's listing at about a third, a
  Lions Test as one more) and his tries a game, blended by how well each held from season to season, ranked within his
  position onto the built-in season's ratings; each nation then moved toward its Tests' level, the eight best at the
  built-in season's eight best's.
- **The rules of their day:** a try three points to 1970/71, four to 1991/92, then five; a drop goal four points to
  1947/48; no replacements before 1968/69, injury replacements only until 1995/96. Each season scores as its Tests did
  (its tries, conversions, penalty goals and drop goals, `src/data/unionScoring.js`), and the live chart plays the same.
- **The map of their day:** the Soviet Union and Czechoslovakia under their names, on their members' land, Germany
  whole before 1945, West Germany and Western Samoa, East Germany where it fields; the championship of the day is the
  European theatre: the Home Nations to 1908/09 and in the 1930s, the Five Nations, the Six Nations from 1999/2000.
- **Source:** World Rugby's match service, read politely (no robots.txt; world.rugby's allows every agent), its replies
  cached in `data-src/` and one snapshot a season committed in `scripts/data/rugby-union-tests/`. To rebuild:

  ```bash
  npm run sync:rugby-union-tests -- --fetch   # every Test's listing, sides and summary into data-src/, then the snapshots
  npm run build:rugby-union-seasons           # the season files, their listing, the scoring table and the audit (--check)
  ```

Rugby's European clubs can be played on four earlier seasons, 2024/25 back to 2021/22, the first season RugbyPass holds
team sheets for: pick one under **Season** with Clubs chosen. Each fields the Premiership's, the Top 14's and the URC's
European clubs of its day (39 in 2021/22, 37 in 2022/23, 36 after), the clubs gone since among them: Wasps and
Worcester Warriors in 2021/22, London Irish to 2022/23, Biarritz, Brive, Oyonnax and Vannes in their Top 14 seasons,
Newcastle as the Falcons. Each is rated as the built-in season's clubs are, from RugbyPass's team sheets and match stats
of the season and the two before it held (2021/22's alone), each club moved by its results, and plays at its three
leagues' own scoring (`src/data/unionClubScoring.js`), on a map of Europe of its own with each club at its ground of the
day ([the rugby Europe map](#the-rugby-europe-map)), under its crest of the day (the gone clubs', the Falcons', thirteen
in all: `scripts/data/crest-eras.json`). Every game of those seasons is in `scripts/data/rugby-union-2021-25.json`
(`npm run sync:rugby-union -- --earlier --fetch`), and the clubs are built into the same season files as the nations.

## Rugby league seasons

Rugby's NRL, rugby league, can be played on 118 earlier seasons, every premiership
season from the first, 1908, as well as the built-in 2025: 2008, from Rugby League 2: World
Cup Edition's own database (Sidhe, 2008), extracted by Wouldubeinta and kept by
the Wayback Machine's copy of rugbyleaguemods.net; 1998 to 2007 and 2009 to 2024,
which no game rated, computed from NRL.com's match centre (below); and before
1998, the NSWRFL's premierships from 1908, the NSWRL's from 1984 and the ARL's
from 1995, with Super League's beside the ARL's in 1997, computed from the Rugby
League Project's record of who started, where and how often (below). Pick one
under **Season** in setup, the NRL chosen; it plays the clubs of that season, clubs only, on the
map of their day: the NSWRFL's nine of 1908 (Newcastle and Cumberland among them), eight to
ten from 1909 to 1959 with the clubs gone since (Glebe to 1929, Annandale 1910–1920, Sydney
University 1920–1937) and those that came (St. George 1921, Canterbury-Bankstown 1935,
Parramatta and Manly 1947), Sydney's ten of the 1960s, twelve from 1967 (Cronulla-Sutherland,
Penrith), Canberra and Illawarra from 1982, Brisbane, the Gold Coast and Newcastle
from 1988, the ARL's twenty of 1995 and 1996, the ARL's twelve and Super League's
ten of 1997, the twenty of 1998 (St. George and Illawarra apart, the Adelaide Rams,
the Gold Coast Chargers, the North Sydney Bears, Balmain and Western Suburbs), the
seventeen of 1999, the fourteen of 2000 and 2001 (the Wests Tigers and the Northern
Eagles, no South Sydney), the fifteen of 2002 to 2006, the sixteen of 2007 to 2022
(no Dolphins) and the seventeen of 2023 and 2024, each under its name of that
season (the North Sydney Shoremen, the Glebe Dirty Reds, the Newtown Bluebags, the Canterbury-Bankstown Berries, the Eastern Suburbs
Roosters, the Sydney Tigers, the Gold Coast Seagulls, the Canterbury Bulldogs, the
Bulldogs, the Sydney City Roosters, the Auckland Warriors, the Sharks). Each season
is a file in `public/rugby-league/` (8–18 KB) that loads only when chosen.

- **2008's players:** every one is checked against the Rugby League Project's 2008
  records, so 414 of the database's 462 NRL players are kept and the game's
  padding is left out, each with its reason in the audit.
- **2008's overall is ours**, in two documented steps, because the game rates
  twelve attributes from 1 to 10 and no player: a position-weighted score of
  the attributes (defaults left out, kicking only for the halves) is read off
  Rugby League 26's ratings at that position by percentile; then every player
  of a club moves by one whole number so the club lands where the game's own
  team rating (the mean of its five parts) puts it among the built-in 2025
  clubs' strengths. Real 2008 results only check the outcome: the clubs' order
  follows 2008's only loosely (rank correlation 0.33 in simulated seasons), as
  the game rated some sides well above their year (the Cowboys and Bulldogs
  won 5 games each).
- **1998 to 2007 and 2009 to 2024 are computed** (labelled "Computed from NRL.com
  match stats"): NRL.com's match centre keeps every game's team lists and player
  stats from 1998. A player's value is NRL Fantasy's points for eleven of those
  stats (tries, try assists, line breaks, tackles, metres and the rest; goals
  count nowhere) per club game, the season before at half weight. NRL.com kept
  fewer before 2003 (six in 1998, eight from 1999 to 2002): a season counts only
  the stats it recorded, and the season before only when it recorded the same
  ones. His overall is that value's
  percentile at the position he started at most, read off Rugby League 26's
  ratings there, as 2008's score is. Then every player of a club moves by a
  whole number, its best few by one more, so the club plays where its Simple
  Rating System, fitted to the season's real margins and adjusted for its
  opponents, puts it: each point of margin turned into the match model's
  strength at the season's scoring, less the share of the clubs' spread that was
  their games' luck. So a season's strongest clubs are its best by margin, and
  its clubs play as far apart as they did: the 1960s' St. George stands out, the
  level seasons of the 1980s and 2000s sit close
  ([the spread](docs/design/rugby-league.md#the-spread)). A player NRL.com
  never shows starting takes his position from the seasons either side, else
  from the Rugby League Project. Run on 2025, the
  method agrees with Rugby League 26 at a rank correlation of 0.76 within
  position.
- **1908 to 1997 are computed from selection** (labelled "NSWRFL (computed)",
  "NSWRL (computed)", "ARL (computed)" or "Super League (computed)"): NRL.com keeps
  nothing before 1998, and the Rugby League Project keeps every game's team lists
  but no tackles or metres. A player's value is his selections, the games he
  started for his club and his representative games (Tests, State of Origin or
  the interstate series, NSW City v Country), with two for each try at today's
  rate of four tries a team game, scaled to his season's, per club game, the
  season before at half weight; then the overall and the club shift as above. Run
  on 2025, it agrees with Rugby League 26 at 0.73 within position, against the
  stats method's 0.76. Five clubs of the founding seasons used only 15 or 16
  players all season: they play with their bench shirts unfilled, as the game counts any
  unfilled shirt. The setup and the campaign name each season's
  premiership: "10 NSWRFL clubs" and "NSWRFL · Australia and New Zealand" in
  1962, the NSWRL from 1984, the ARL from 1995 and Super League for its 1997;
  from 1998 the NRL.
- **Rules by era:** each season plays the points of its day, a try three until
  1983 and a field goal two until 1971, and scores as its league did: its tries,
  field goals and points a team a game, from the Rugby League Project's lists
  before 1998 and NRL.com's stats from 1998. So the founding seasons score 10 to 19
  points a team and the 1960s 12 to 16 points a
  team, and the four-tackle seasons of 1967 to 1970 kick a field goal and a half
  a game. Golden point came in 2003; before it a game level at full time was a
  draw, so a campaign plays the finals' twenty minutes of extra time, in full,
  and again if still level (the finals replayed such a game), a field goal
  deciding one still level after the third. The built-in 2025 plays today's
  rules, unchanged.
- **Maps:** each club grows from its ground, or from its training base where it
  shares one, and three rules keep the maps few: a ground being rebuilt stays its
  club's (R1), COVID-19 relocations are ignored (R2), and a rename on the same
  site does not split a map (R3). Before 1998, 55 maps (`nrl1908` to
  `nrl1997`, and Super League's `sl1997`): Sydney's clubs alone until 1982 but for
  Newcastle in 1908 and 1909, and the games the league staged at the SCG and the
  Sydney Sports Ground before 1988 count for no club's ground but Eastern Suburbs'. A
  founding-era club playing on another club's ground grows from its own, and the
  clubs that had none (Annandale, Cumberland, University) from their districts. From 1998 to 2007 the clubs changed
  nearly every season: 1998, 1999, 2000, 2001, 2002, 2006 and 2007 each have a map
  of their own (`nrl1998` …), 2003 to 2005 share `nrl2003`, and the clubs since
  gone (the Newtown Jets, the Adelaide Rams, the North Sydney Bears, the Western
  Reds, the Northern Eagles …) hold their own territory there. 2008 and 2009 play
  on `nrl2008`, 2010 and 2011 on `nrl2010`, 2012 to 2019 on `nrl2012`, 2020 to
  2022 on `nrl2020`, and 2023 and 2024, with the Dolphins, on today's `nrl`.
- **No nations:** 2008's World Cup squads mix Super League players rated on a
  more generous scale, and the computed seasons rate club games only, so a
  nations game plays the built-in season's.
- **Source:** the database, the Rugby League Project's pages and NRL.com's draws
  and games are pinned by SHA-256 (a page or a reply by the part read) in
  `scripts/data/rugby-league-seasons-sources.json`. To rebuild:

  ```bash
  npm run sync:rugby-league-seasons -- --fetch   # missing inputs into data-src/ (the database, RLP pages, NRL.com's games), then scripts/data/rugby-league-seasons/nrl-<year>.json (--check)
  npm run build:rugby-league-seasons             # the season files, their listing and the audit (--check; --realism plays them, each by its own rules)
  npm run build:nrl-league                       # each season's tries, field goals and points, and the scoring that plays them (--check)
  npm run build:nrl-map                          # today's map and the era maps nrl1908 … nrl1997, sl1997, nrl1998 … nrl2007, nrl2008, nrl2010, nrl2012 and nrl2020
  ```

The [design notes](docs/design/rugby-league.md#earlier-seasons) give the
weights and their reasons, the club shift, the computed seasons
([2009–2024](docs/design/rugby-league.md#computed-seasons-20092024),
[1998–2007](docs/design/rugby-league.md#computed-seasons-19982007),
[1960–1997](docs/design/rugby-league.md#computed-seasons-19601997),
[1908–1959](docs/design/rugby-league.md#computed-seasons-19081959)) and the
known limits.

## Rocket League seasons

Rocket League can be played on ten earlier seasons as well as the built-in 2026: the end of every
year from 2016 to 2025, its nations and, from 2017, its clubs. Pick one under **Season** in setup. Each season is a file in
`public/rocket-league/` (12–84 KB) that loads only when chosen.

- **Ratings** are the same Elo as the built-in season's, run over Liquipedia's results up to 31
  December of that year: who was rated then (20 games behind him, one within the year), on the
  same scale (Elo / 25 − 2), each nation's five best with its three best playing. The record begins
  in September 2015, so 2016 is the first season, and 2016 and 2017 are marked rough.
- **Nations** grow with the game: 9 at the end of 2016 (the United States, Great Britain and the
  Netherlands lead), 18 in 2019, 29 in 2021 (Saudi Arabia first) and 50 in 2025. A player plays for
  the nation the whole record gives him, whichever year it is, for the team he played for that
  December.
- **Clubs** are the year's strongest organisations of the RLCS with a recorded base, up to 32, on a world map of
  their own (`rl2017` to `rl2025`), each fielding the players who settled there that year: 17 in 2017 (G2, Reason
  Gaming, Cloud9 lead), 24 in 2018 (Cloud9, Dignitas), 29 in 2021 and 15 in 2025 (NRG, Karmine Corp). 2016's four
  orgs with a base are too few for a map, so it stays nations only. A team of players no organisation signed is no
  club.
- **Scoring by year:** each season plays its own year's goal rate, solved so that the year's real
  games between seasoned players, each at its own Elo odds, score as they did: 3.9 goals a game in
  2019 and 2020, 4.2–4.3 from 2022. Who wins is Elo's at any rate; only the goals differ.
- **Licence:** Liquipedia's content is CC BY-SA 3.0, as for the built-in season:
  `public/rocket-league/ATTRIBUTION.txt` credits it and the files are shared under the same licence.
  To rebuild:

  ```bash
  npm run sync:rocket-league            # the year-end snapshots in scripts/data/rocket-league-seasons/, from the exports in data-src/liquipedia/
  npm run build:rocket-league-seasons   # the season files, their listing, the scoring table and the audit (--check compares byte for byte)
  ```

The [design notes](docs/design/rocket-league.md#earlier-seasons) give each season's nations and
scoring.

## Counter-Strike seasons

Counter-Strike can be played on twenty-five earlier seasons as well as the built-in 2026: the end of
every year from 2001 to 2025, its nations and, from 2003, its clubs ([below](#counter-strike-clubs)). Pick one under
**Season** in setup. Each season is a file
in `public/counter-strike/` (19–89 KB) that loads only when chosen.

- **Ratings** are the same Elo as the built-in season's, run over Liquipedia's results up to 31
  December of that year: who was rated then (20 maps behind him, five of them within the year), on
  the same scale (Elo / 25 − 2), each newcomer at his region's level fitted on the maps to that
  December, each nation's seven best with its five best playing. From 2013 they are Global
  Offensive's and Counter-Strike 2's; 2013's newcomers start from what they were worth in 1.6 or
  Source, which foresaw Global Offensive's first maps far better, and 2013 is marked rough.
- **1.6 and Source:** to 2012 a season is Counter-Strike 1.6's (Condition Zero's World Cyber Games
  of 2004 with it) and, from 2006, Source's: an Elo of each, from December 2000. Their record is
  thinner, so a player needs ten maps there (five within the year), and a series whose maps the wiki
  does not record counts as one map, its winner's. A player of both is rated in the one he played
  more of that year. Their scenes never met, but Global Offensive's first years put them on one
  scale: its sides of Source players did as Elo expected against those of 1.6 players (+16 ± 17 Elo
  over 531 maps). 2001 to 2004 are marked rough.
- **Nations** follow the record: 9 at the end of 2001 (Sweden's SK and NiP lead), 15 in 2003, 27 in
  2010 (Na'Vi's Ukraine second), 15 in 2013, about 40 since 2017; Sweden leads every year to 2014,
  Denmark Astralis's two, Russia every year since 2021. A player plays for the nation his record
  gives him, whichever year it is, for the team he played for that December.
- **Rounds by year:** each season plays the format most of its year's maps were played in, first to
  16 rounds (MR15) from 2005 to 2023 and first to 13 before and since, and the momentum fitted to
  them: a round won pulled harder on the next in CS:GO's mid-2010s (0.95 in 2015) than since the
  economy of 2019 (0.57 from 2022, as today). Who wins a map is Elo's whatever the rounds.
- **Licence:** Liquipedia's content is CC BY-SA 3.0, as for the built-in season:
  `public/counter-strike/ATTRIBUTION.txt` credits it and the files are shared under the same licence.
  To rebuild:

  ```bash
  npm run sync:counter-strike           # the year-end snapshots in scripts/data/counter-strike-seasons/, from the exports in data-src/liquipedia-counterstrike/
  npm run build:counter-strike-seasons  # the season files, their listing, the rounds table and the audit (--check compares byte for byte)
  ```

The [design notes](docs/design/counter-strike.md#earlier-seasons) give each season's nations and
rounds.

## Counter-Strike clubs

Counter-Strike's clubs are its organisations: the built-in season's 32 (Vitality, MOUZ, Spirit, FURIA, NAVI…) and each
earlier season's from 2003, 12 to 32 a year (SK and mousesports in 2003, Na'Vi in 2010, VeryGames in 2013, TSM in 2015,
Astralis in 2018, Spirit in 2025), each on a world map of its own season. Choose **Clubs** under **Teams**.

- **Who:** the orgs whose rosters played ten maps of the year's S- and A-Tier events, the strongest 32 by the five they
  field. Academies and rosters without an org are no club; one org under its renames is one club (mousesports and MOUZ,
  Team EnVyUs and Envy). 2001 and 2002 have too few and stay nations only.
- **Players:** each rated player of the year plays for the club he settled at by its end (most of his last 90 days of club
  maps), seven named, the best five playing, rated as for his nation.
- **Where:** a club stands on land in its org's home country, at its headquarters as its Wikipedia article gives them (in
  English, or Russian, Chinese, German, Portuguese or Polish), else at the capital of the country most of its players'
  maps were of; an org that moved stands where it was that year (Heroic in Denmark to 2020, Virtus.pro in Russia to
  2021). Every org's line is in `scripts/data/esports-org-homes.json`, which the esports share. A country with several
  clubs is split along its regional borders (geoBoundaries); a country with none stays grey.
- **Maps:** `public/domestic/cs.json` and `cs2003.json` to `cs2025.json`, built by `scripts/build-esports-maps.mjs`
  (attribution in `public/domestic/ATTRIBUTION-esports.txt`). See the [design notes](docs/design/counter-strike.md#clubs).

## Valorant seasons

Valorant can be played on three earlier seasons as well as the built-in 2026: the end of every
year from 2023 to 2025, nations only. Pick one under **Season** in setup. Each season is a file in
`public/valorant/` (85–108 KB) that loads only when chosen.

- **Ratings** are the same Elo as the built-in season's, run over vlr.gg's results up to 31
  December of that year: who was rated then (20 maps behind him, one within the year), on the
  same scale (Elo / 25 − 2), each newcomer at his circuit's level fitted on the maps before that
  December, each nation's seven best with its five best playing. The cache begins in September
  2022, so 2023 is the first season.
- **Nations:** 48 at the end of 2023 (the United States, Canada and Turkey lead), 60 in 2024 (the
  United States first; Indonesia, Japan and the Philippines, third, fifth and eighth before the
  circuits were levelled, now fifth, seventh and thirteenth) and 61 in 2025 (Turkey). A player plays for the nation the whole record gives him,
  whichever year it is, for the team he played for that December.
- **Maps by year:** each season plays its series on its December's map pool, the seven maps played
  most in the year's last thousand (2023's has Breeze and Lotus, 2024's Abyss and Pearl, 2025's
  Corrode). Its rounds are today's model, as each year's real rounds went as today's do.
- **Credit:** `public/valorant/ATTRIBUTION.txt` credits vlr.gg, whose match results the ratings
  are computed from. To rebuild:

  ```bash
  npm run sync:valorant                 # the year-end snapshots in scripts/data/valorant-seasons/, from the cache in data-src/vlr/
  npm run build:valorant-seasons        # the season files, their listing, the map pools and the audit (--check compares byte for byte)
  ```

The [design notes](docs/design/valorant.md#earlier-seasons) give each season's nations and maps.

## League of Legends seasons

League of Legends can be played on ten earlier seasons as well as the built-in 2026: the end of
every year from 2016 to 2025, nations and clubs. Pick one under **Season** in setup. Each season is a
file in `public/league-of-legends/` that loads only when chosen.

- **Ratings** are the same Elo as the built-in season's, run over gol.gg's results of the year and
  the year before up to 31 December: who was rated then (20 games behind him, one within the year),
  each newcomer at his league's level, each nation's best player in each role and its best others,
  seven in all. A season reads its Elo from its own base, so that its 25 strongest players average
  what the built-in season's do: the best of each year are the best of their day (no higher than
  98). 2016 has no year before it in gol.gg's lists, so it is marked rough.
- **Line-ups:** gol.gg stopped answering a fetch of one page a series, so the earlier seasons are
  read from two pages a tournament, its match list and its players list, ten seconds apart. Which
  team each player played for is worked out from the two: a team's players share its record, and
  each player's gold, damage, vision and kills over his shares of them read his team's own. On
  2026's tournaments, whose series pages give the real line-ups, it puts 98.9% of the players'
  games beside the right team-mates; on six series sampled from each earlier season, 97.9% of the
  players in the side they played for. Roles come from the players' figures, each team's five at
  one role each.
- **Countries** gol.gg lacks (a tenth to a quarter of the players of 2016–2019) come from
  esportsearnings.com's and Wikidata's lists, where the player's tag and leagues agree; a player
  they do not settle plays for no nation.
- **Clubs:** each year's strongest 32 teams of the first-tier leagues, on that year's world map,
  each named as it was then and kept as one club through its renamings and sales (Samsung Galaxy,
  KSV and Gen.G; ROX Tigers and Hanwha Life Esports). Each year's world champion leads its year
  from 2016 to 2020; the LCK and the LPL hold more than half of every year's 32. Academy teams,
  second divisions and Europe's national leagues are left out.
- **Each year's games:** a season's games are as long as its year's and as bloody: from 37.4
  minutes and 24 kills a game in 2016 to 32.7 minutes and 31 kills in 2025 (the built-in season's
  32.1 and 32).
- **Credit:** `public/league-of-legends/ATTRIBUTION.txt` credits gol.gg, whose results the ratings
  are computed from, and esportsearnings.com and Wikidata for the countries. To rebuild:

  ```bash
  npm run sync:league-of-legends-countries  # the countries gol.gg lacks, into scripts/data/league-of-legends-countries.json
  npm run sync:league-of-legends-seasons    # the year-end snapshots in scripts/data/league-of-legends-seasons/, from the cache in data-src/golgg/
  npm run build:league-of-legends-seasons   # the season files, their listing, the games table and the audit (--check compares byte for byte)
  ```

The [design notes](docs/design/league-of-legends.md#earlier-seasons) give each season's nations.

## Squad economics

Beating a team claims one player. Strength (`EFF`) is the best-lineup rating, so
it only ever climbs; a claimed player who does not make the lineup adds depth
but no strength. The squad screen and the masthead show it against its
kick-off value. The Ledger standings
always rank teams by live overall strength (EFF), highest first, and show strength
gain since the campaign began. Equal strengths are ordered alphabetically;
territory count is informational and never changes the rank order.
Positive campaign gains appear as a green `+N` beside Strength (one decimal);
an unchanged strength reads a muted `±0.0`.
The latest match result also shows the winner's before/after strength and the
gain from that conquest alone. A transfer that does not improve the rating says
`No change`; territory itself adds no artificial strength bonus. Cumulative
gains remain available after resuming a saved campaign.

## Flags

In **Flags** mode, territory is filled with its **owner's** flag, so an empire
reads as one banner spreading across the map — conquered land switches to the
conqueror's colours the moment it is annexed. Political mode, the default,
communicates the same ownership with flat pastel fills. Flags also identify
national teams in the masthead, match results, standings, squads and the
victory screen.

Each **geographic region of an empire** shares one banner. Neighboring
conquered countries and nearby islands sample the same flag continuously:
Corsica, Sardinia and Sicily do not each restart a miniature Swiss cross when
Switzerland owns France and Italy. Regions connect through coast-to-coast gaps
of at most 180 projected kilometers, using the map's fixed distance scale.
Only land with the same owner can join; the flag remains clipped to land.
Distant possessions such as Greenland or French Guiana receive separate flags,
so they cannot stretch European stripes or emblems out of sight. This is a
visual grouping only, not a change to conquest adjacency. Multipart countries
are drawn as flag parts beneath a single clickable outline, preserving holes and
country selection: a country's small islands that lie close together within one
region share one part, outlined together so that it covers exactly the land they
cover, while a large landmass and islands far apart keep parts of their own. Bounds update after conquest, not on zoom or pan. Only land
reveals the flag; seas and neutral countries stay untouched. A solid rectangle
in the nation's colour is the fallback. Non-participants remain unflagged in
continental campaigns. A club's land keeps its club colour with its crest (or,
without one, its monogram) placed on it, below.

A region's flag goes on its **body**: its land in pieces at least a quarter the
size of its largest, so mainland Greece but not Crete, Luzon and Mindanao but
not the Visayas. How far a flag may leave its proportions depends on its
artwork, read from each flag's own pixels by `npm run build:flag-fits`:
horizontal stripes (Germany, Russia) span the body's height and stretch
sideways at will, vertical stripes (France, Italy) the body's width; straight-
edged blocks such as a Nordic cross or Greece's canton stretch at most 25%; a
flag with an emblem, a star or a diagonal keeps its proportions, centred on the
body, and grows towards covering it only as far as its sides are plain stripe,
so Argentina's bands span the country with its sun round and whole while the
United States keeps every star of its canton. When the middle of the body's box
is not the body (Norway's lies in Sweden, Croatia's in Bosnia, Chile's in
Argentina), the flag takes the largest box around the body that is mostly the
body: Norway's south, Croatia's north. Beyond the flag, strips in the colours
along its edges carry it over the rest of the region, so the islands and coasts
past it continue its stripes, cross or field. The layout is fixed by geography,
built with the region's other banner work, and never moves with the camera.

Each banner is drawn once and shown through the outline of each flag part (about
700 on a World War board, where a part per island took about 1,300), and
its SVG artwork comes from a bitmap: the first time Flags mode shows a flag, its
SVG is rasterised in the background at 1024 px on the longer side. Wherever a
banner is drawn larger than that, it keeps the SVG, so flags stay sharp at any
zoom. Drawn as SVG `<pattern>` fills, every flag's shapes were re-rendered on
each repaint, and panning, zooming, hovering and the draw compass lagged in
Flags mode.

Drawing an SVG holds the page's own thread, so the rasteriser keeps out of the
way. It draws only flags a banner on the map still shows, the largest first,
and stops when you leave Flags mode; unfinished flags resume when Flags is
shown again. No flag is parsed or drawn within 200 ms of a click, key press,
wheel turn or drag, and only at background priority. Finished bitmaps reach the
map in batches, one re-render for many flags. Bitmaps are lossless WebP in
Chrome and Firefox (Chrome encodes WebP on a worker thread, but PNG on the
page's own thread) and PNG in Safari, which has no WebP encoder: the same pixels
either way. The first banner to ask opens the encoder's connection to the GPU
process with one pixel, while the click is still being handled: opened at the
first flag's draw, it waited for the GPU to finish rastering the whole map.

Switching to Flags is quick because what its first view needs is made
beforehand: the regions, each region's emblem placement and outlines are built
while the map shows another mode, in steps of a few milliseconds when the page
is idle and nobody has pressed, scrolled or dragged for 200 ms, and they follow
the board as it changes, at most every two seconds. The click then only draws
the map; switching before that work is done finishes it rather than starting
over.

Run `npm run test:flag-regions` for coastal grouping and island-display
regressions, and `npm run test:territories` for the underlying exact landmass,
overseas, winding, date-line and geometry-cache regressions.

`src/data/flags.js` maps ISO-3166 numeric ids to flag basenames, derived from the
Natural Earth attribute table with football-specific overrides: the home nations
England (`gb-eng`, on the United Kingdom's id), Scotland (`gb-sct`), Wales
(`gb-wls`) and Northern Ireland (`gb-nir`), and Kosovo (`xk`), which has no ISO
numeric code. Great Britain, the United Kingdom's team in the sports that play it
as one, flies the Union Jack (`gb`) under a flag id of its own, `GBR`. The SVGs are vendored into `public/flags/` from the MIT-licensed
[`flag-icons`](https://github.com/lipis/flag-icons) package, so the built app has
no runtime dependency on it. Football's federations of the day fly flags flag-icons
does not have, under flag ids of their own (`URS`, `CIS`, `YUG`, `FRY`, `ZAI`):
public-domain Wikimedia Commons SVGs, pinned in `scripts/data/historic-flags.json`
and redrawn on the same 4:3 canvas by `npm run build:historic-flags`.

### Flags and crests of the day

A season of another day shows each nation under the flag it flew on the season's
cutoff (30 June of the season's year) and each club under the crest it wore that
season ([period-marks.md](docs/design/period-marks.md)). Canada flies the Red Ensign
before 1965, the United States 49 stars in 1960, Spain the eagle of 1945 or 1977
before 1982, South Africa its 1928 flag before 1994, Iran the lion and sun, and so
on (`src/data/flagsOfTheDay.js`); a state of another name plays under it
(`src/data/namesOfTheDay.js`: the Soviet Union, Czechoslovakia, Yugoslavia, West
Germany, Rhodesia, Zaire, FR Yugoslavia). Today's flags are flag-icons', except
Honduras's: navy blue again since 27 January 2026 (its turquoise flag flies only in
the seasons of 2022 to 2025). The flags of the day are Wikimedia Commons drawings,
most in the public domain, six (Spain's and Bulgaria's arms, Rhodesia's flag of 1964)
CC BY-SA and credited in
`public/flags/SOURCES-historic.tsv`; a drawing bigger than 40 KB ships as a 640×480
WebP inside its SVG.

A club's crests by season are in `scripts/data/crest-eras.json`: each period crest's
club, years, source and licence, and each club's eras. `npm run sync:crest-eras`
draws them (from the originals cached in the ignored `data-src/crest-eras/`) into
`public/club-logos/<club id>.<first year>.webp`, lists them in
`public/club-logos/SOURCES-eras.tsv` and writes `src/data/clubCrestEras.js`. Where
the game knows a club wore another crest but has no picture of it, the club shows its
nearest picture in those seasons (the crest it wore next, else today's), not a monogram,
since 21 November 2026; the retired caricatures of Native Americans keep the monogram by
the user's choice. Seasons no source dates keep today's crest. Period crests come
only from sources whose robots.txt allows it: Wikipedia articles and file pages in
any language, Wikimedia Commons, and the Wayback Machine's copies of them.

A third round (15 November 2026, the user: "for clubs and countries, all of them, in
all sports, you have to be accurate with the logo or flag for that year") researched
every club-season the earlier rounds had left: the clubs of all Europe's leagues the
EA and Championship Manager seasons gained, 1996/97, and every crest dated but never
pictured, mostly from archived infoboxes. 974 period crests now cover 870 clubs; of
the 12,340 club-seasons in the season files, 52% wear a period crest, 43% today's
crest of the same design, under 1% today's crest for want of a dated source, and 4% a
monogram (over a quarter of those are the retired Native American caricatures of Washington,
Cleveland, the Milwaukee and Atlanta Braves and the Philadelphia Warriors, which stay
monograms by the user's choice). A crest that differs at about 64 px is another crest
(the earlier "same at chip size" rulings for Calgary, Pittsburgh and Buffalo are gone).
A picture saved on a white box has the box cleared (`background` in
`crest-eras.json`, [Cutouts](#crest-cutouts)). Eight more flags of the day came of the same round (Egypt's
Federation of Arab Republics flag, DR Congo's of 1966, Puerto Rico's dark blue,
Zambia's darker green, Russia's of 1991, Ethiopia's of 1996, the Philippines' navy,
Poland's vermilion); Chinese Taipei flies the Chinese Taipei Olympic flag, today too
(its football teams their association's flag before 2006), and Russia plays tennis's
2021 as RTF.

### Club crests

A club with a crest shows it wherever a nation shows its flag: the masthead,
popups, standings, fronts, the turn strip, match and squad screens, setup and the
victory screen. In **Flags** mode its land keeps the club colour and carries the
crest, placed like a flag's emblem: one undistorted crest per region, fitted on
owned land at up to about 30% of it. Land too small for one stays plain. The
crest stands in for the club's code there: a club whose crest is on the map has
no code printed over its land, while a club whose crest fits nowhere keeps its
code. A club without a crest shows its monogram chip instead, on the map too:
the same 4:3 chip with its code, centred where the crest would sit and drawn in
either theme as the chip is, so no club's land is bare in **Flags** mode. Like a
crest, a monogram on the map stands in for the club's code, and land too small
for one stays plain.

The crests come from Wikipedia. `npm run sync:club-logos` finds each club's
Wikidata item (by SPARQL from QLever's Wikidata endpoint, since the Wikidata Query
Service's robots.txt disallows its `/sparql`), takes the lead image of its English
Wikipedia article (the infobox crest, else the item's logo image on Wikimedia
Commons), and saves it as a WebP fitting 128×128 in
`public/club-logos/<club id>.webp`. Domestic clubs reuse the
item their home town came from. An all-leagues club shares its domestic twin's
file: the club of its country whose FM26 squad shares at least four players with
its EA lineup, the most of any. The all-leagues clubs are the built-in ones and
those of the earlier seasons no older than the FM26 squads (EA FC 26), so a club
relegated since 2025/26 keeps its crest there. NBA and NFL franchises are matched
by name. Overrides go in `scripts/data/club-logos.json`: `items` maps a club id
to a Wikidata item, `files` maps it to a file name, or to `null` for no crest,
`pages` to a file read from its file page (below), and `twins` names a domestic
twin the lineups miss (Venezia, promoted for 2026/27, shares only three players
with its 2025/26 squad). Responses and
images are cached in the ignored `data-src/club-logos/`, so reruns are offline;
`--refresh` asks Wikidata again. The lead images and the files' licences are
answers of English Wikipedia's API (`en.wikipedia.org/w/api.php`), which its
robots.txt disallows for every agent, and no allowed source gives the same facts in
bulk. So the sync never asks it again: it reads those answers only from its cache, and
only those pinned by SHA-256 in `scripts/data/club-logos-wikipedia.json`; a run that
needs one the cache lacks (a new club, or an article that Wikidata names after
`--refresh`) or one not pinned stops before writing anything, leaving the committed
crests as they are. None is pinned yet: a run from the newest cache on hand
(2026-11-10) would change 89 crest files and the sources, so the committed crests
stay until someone pins a cache on purpose (`--pin` records the answers the run
reads, and the run rewrites the crests from them). The thumbnails come from
`upload.wikimedia.org`, which allows them.

A crest that changes comes from its file page instead. `pages` maps a club id to
an English Wikipedia file and the SHA-256 of its original, and
`npm run sync:club-logos -- --pages` reads the file page (under `/wiki/`, which
robots.txt allows) for the original's address on `upload.wikimedia.org` and the
licence its template states, checks the original against its hash, and draws it
as the period crests are drawn; every other crest, its `SOURCES.tsv` row and
`src/data/clubLogos.js` stay as committed. It asks Wikidata nothing and reads no
API answer, so it runs while the full sync cannot. ASVEL's LDLC ASVEL logo, worn
since 2018/19, replaced its 2011–2018 logo this way (15 November 2026). That took
its file out of one of the API requests the full sync makes (fifty files each), so
a full run would now need an answer no cache holds: crests change only this way.
Nineteen more followed the same day, found by comparing every crest of today with its
club's English Wikipedia infobox as it stands (period-marks.md, "Round 3"): the
Braves' primary logo (the script and tomahawk, not the cap's A), Rosenborg's of 2024,
OB's of 2025, and sixteen clubs of the country maps that have added a star or
redrawn their crest since the crests were first drawn. Round 4 (16 November 2026)
renewed seven more: Benfica's, Sassuolo's of 2025, Braga's and Athletic's, and the
women's sides of FC Zürich, Fleury 91 and Montpellier under their own logos. Round 5 (5 December
2026) renewed five: Fortuna Köln's crest of 2013-2019, worn again since July 2026; PFC Kuban's
of 2023 (`wiki: ru`); Dobrudzha's without its centenary ring; SFC Etar's, not that of PFC Etar
1924, dissolved in 2013; and FC Košice's, which had shown FC VSS Košice's. Where
only another language's Wikipedia has a club's crest of today, the record names it
(`wiki`: `it` for Sassuolo's and Athletic's, `fr` for Braga's and Fleury's) and the
sync reads that Wikipedia's file page and its own upload; `SOURCES.tsv` then links
that page. A record may also pin a standard thumbnail (`thumb`: 120, 250, 330 or 500 px)
instead of the original, as college football's 138 school crests do, since
`upload.wikimedia.org` answers a run of originals with HTTP 429, and say what of its
picture is the paper it was saved on, which the drawing clears (`background`, `tolerance`,
`inset`, `clear`, `keep`: [Cutouts](#crest-cutouts) below). A women's side may
have a `pages` record of its own, and `--pages` gives a club named in `twins` its twin's
crest, new or committed. A crest the full sync drew is cut out by a `cuts` record instead,
which pins the thumbnail it drew (`image` on `upload.wikimedia.org`, its SHA-256) beside the
same fields; its file, licence and `SOURCES.tsv` row stay as committed, and `--pages` redraws
it too.

The clubs of today's country maps that had no crest got one wherever Wikipedia has it
(17 November 2026). Of the 4,184 clubs on the 128 FM 26 maps, 1,208 had none, over a
third of the land (4,499 of 12,800 sections), which showed only a club colour in
**Crests** mode until the monograms came the same day. Each was matched to its
Wikidata item: the one its home town came from, else
by its names (FM's full and short name, transliterations folded) against every
football club of its country, or of the world for clubs whose items name no country
(New Caledonia's are filed under France). The item's article gave the infobox crest,
English Wikipedia's first, else that of the club's own language. Every match and every
picture was checked by hand, and 748 clubs now wear a crest through `pages`: 662 from
English Wikipedia's file pages (Commons' files among them), 86 from another language's
(Turkish 31, Arabic 27, Hebrew 11, Russian and Persian 5 each, Uzbek 3, Greek 2,
Finnish and Portuguese 1), 287 of them as 330 px thumbnails. That is 89% of the clubs
and 85% of the land, and 36 maps are complete instead of 6 (Spain's, Germany's,
Italy's, France's, Portugal's, the Netherlands' and Brazil's among them, with England's).
The other 460 still have none: no article, an article without a crest, a crest that
may be a namesake's or a predecessor's, a club renamed since the FM 26 data (Malut
United's article now shows Java United's crest), or a file whose page states no licence
template (files uploaded to Croatian, Serbian, Azerbaijani, Fiji Hindi and, some,
Ukrainian Wikipedia). `--pages` now also gives an all-leagues or women's club
its twin's new crest, as the full sync would (Union Berlin's, Brann's and US
Saint-Malo's women's sides, and Union Berlin's all-leagues club). Since an earlier
season's club wears its twin's crest (`src/data/crests.js`), 394 more club-seasons on
the earlier seasons' maps show one too.

On 21 November 2026 the user asked that no mode show a club without its logo. Every club
the game can show was counted in every sport, season and map: 3,756 football clubs had no
crest in some season, a fifth of the football clubs on maps, and a few dozen elsewhere.
Each was matched to its Wikidata item and its article's infobox crest as above, every match
read against its article by reviewers and every picture checked by eye, and 2,393 passed
(docs/design/period-marks.md, "No club without a crest"). A second pass the same day read
every Wikipedia that has a club's article (its infobox, then the crests pictured in its body),
fetched the articles reviewers named for the clubs still missing, and matched the free logos
Commons files by country: 401 more passed. In all, 135 more of today's map clubs wear a crest
through `pages`, 1,905 crests of today stand for the earlier seasons' clubs in
`crest-eras.json` (where today's map club of the same item has none to share), and the
seasons that showed a monogram for want of a picture show the nearest one. Football's
crest-less share fell to 3.2% of its club appearances; every other sport shows a crest everywhere
but the retired caricatures and the Saint Petersburg Lions. A third pass that evening found
121 more: the clubs' current articles, read again by each picture's own address, gave 41 the
first passes had missed (30 on Lithuanian Wikipedia, whose "Vaizdas:" file links they did
not know), the Wayback Machine's copies of the clubs' articles gave the crests whose files
were lost since (53), and a second look, with more of the article, at the matches left
undecided settled 27. That left 2.5% (765 clubs). A fourth pass on 23 November took the
Wayback search through every club still without a crest, and 46 more passed; a fifth found 14
clubs the same as another id that wears a crest, or at the home of a club item never read. 2.3%
are left (710 clubs by country and id, mostly lower divisions whose articles show no crest or another
club's). `scripts/club-crests.test.mjs` checks it all. On 5 December 2026 the user asked for every club's logo
to be checked for accuracy and coverage, historical ones included (period-marks.md, "Round 5"). Four
clubs of today's maps wore another club's file (CSA Steaua, FCV Farul, Kedah FA, and Deportiva
Venados, which now shows its monogram). 865 links of the earlier seasons' clubs to today's clubs
were read and 231 cut or moved to the right club, and the researchers cut 7 more; their maps were
rebuilt, and those clubs with no picture of their own show their monogram (2.4% of football's club
appearances, 734 clubs, are now without a crest). 389 period crests
were drawn for football clubs that had worn a crest from after their time or another club's, and 98
logos for college football's seasons of 2004-2025, which now show each school's logo of its day.
Clubs that play some seasons under another spelling of their name now wear, in those seasons, the
crest their other id's research dated (112 club-seasons). About 4,600 clubs of the earlier seasons' maps still
wear today's crest in seasons no research has read (Brentford's before 2017 among them). The worker's
image cache now holds 10,000 files, for the 8,200 flags and crests.

A club's land on the political map takes its crest's colour, so a crest added, redrawn
or removed also needs `npm run build:club-colours`, as does a change to the colour
corrections in `scripts/data/club-colours.json`. `src/data/clubColours.js` records a
digest of every crest and correction it was read from, and `scripts/club-colours.test.mjs`
fails until it matches (`-- --check` tells the same without reading a pixel). The 748
crests above kept hash pastels until the colours were read again the next day.

Crests are the clubs' trademarks, and most are non-free files that Wikipedia
hosts under its non-free content policy. `public/club-logos/SOURCES.tsv` records
each club's file, its licence as Wikipedia records it, and its file page. A file is
non-free when its licence template marks it so, or when its licence's name does
(`scripts/lib/wiki-file-page.mjs`): several Wikipedias' fair-use templates carry no
marker (Lithuanian, Hebrew, Ukrainian, Greek, Portuguese...), nor do the logo
templates of Italian ("Marchio") and French ("marque déposée") Wikipedia, so 118 rows
said "no" for non-free files until 23 November 2026. A period crest from such a file
says "(non-free, as the file page states)" in `SOURCES-eras.tsv`, as the others do, and
every period crest names the licence its file page states (68 of the first rounds' said
only "see the file page": 41 Italian and French logos kept as non-free, Rayo Vallecano's
archived fair-use crest, and 26 free files of German Wikipedia and Commons).
`src/data/clubLogos.js` lists which clubs have a crest, so the game never
requests a missing file.

### Crest cutouts

Many crests come from pictures that were never cut out: an old GIF or a JPEG on white
paper, or a PNG whose paper was cleared round the crest but not inside its letters. On a
club's land the paper showed as white, a box round about 490 crests and white counters in
others (the user saw the Houston Colt .45s' O and 4 white on the Texas map, 25 November
2026). A crest's record (`crest-eras.json`, or `pages` and `cuts` in `club-logos.json`) says
what of its picture is paper, and `scripts/lib/crest-cutout.mjs` clears it before the crest
is trimmed: `background`, the box's colour, cleared from the picture's edges inwards across
every pixel within `tolerance` of it (40 per channel; more for a JPEG's noise or a drop
shadow, less for a pale crest), so white shut inside the crest's outline stays; `inset`, a
frame line at the picture's edge; and `clear`, the areas inside the crest that are paper too,
`'enclosed'` for all those the box leaves (with `keep` for the crest's own white) or a point
in each. The cut's edge is un-mixed, so no light fringe is left, and specks of paper go too.

Every crest was looked at on 25 November 2026: those without transparency before and after
with each enclosed area numbered, the rest by seven reviewers, every one they listed by eye.
1,243 are cut (769 period crests, 234 `pages` crests, 240 crests the full sync drew); white
that is the crest's own stays, as do a few flat fields of another colour that are the logo's
own (the White Sox' squares of 1969-1975). Three pictures no cut could mend were not crests
at all: a stadium photograph for Limane Yacouba Sylla FC (its English article's lead image),
SK Kladno's crest photographed on a wall for 2008-2010 (Czech Wikipedia's infobox) and El
Shams SC's badge set on a patterned photograph. On 26 November 2026 each gave way to its
club's crest, from the articles of the same Wikidata item: Lithuanian Wikipedia's shield for
Limane Yacouba Sylla; the shield Egyptian Arabic Wikipedia shows as El Shams's logo (on
Commons since May 2026, beside the sun badge it calls the old one), cut from its white box;
and for Kladno the roundel its website showed in its First League seasons, as Romanian
Wikipedia uploaded it on 24 September 2009 (Russian Wikipedia's copy of 2007 and German
Wikipedia's vector of 2008 show the same).

The opposite fault, white of the crest's own that its uploader cleared with the paper (the
Tampa Bay Lightning's bolt of 1993-2007, half the panels of a ball, the band behind a name),
has fields of its own, painted white after the cut: `fill`, `'enclosed'` for every
see-through area the crest's outline shuts in (with `hollow` for those that are its by
design) or a point in each; and `fence`, lines that shut an area whose outline is open. What
is filled shows as on white paper. The 132 crests the reviewers listed as half white, half
see-through were looked at again on 26 November 2026, and 41 are filled.

A crest's address names the drawing it asks for (`?v=4`, `CREST_DRAWING` in
`src/data/crests.js`), so returning players see the redrawn crests at once rather than
after their browser's month-old copy expires. `scripts/crest-cutout.test.mjs` checks the
cut, the fill and every record.

## Capitals

Rule targeting starts at each nation's **capital city**. Candidate routes are
ranked capital-to-capital, but the arrow stops just inside the first target
territory it reaches. It cannot cross a third country's land to reach that
capital. Expanded empires can attack from another holding when their nearest
capital pair is blocked. If every direct route is blocked, the fallback rules
below apply. Display labels use a separate
ownership-aware interior-fit algorithm; their positions never affect targeting.

## Empire names

Names span the current empire rather than staying attached to one original
country. The label engine combines owned land across internal borders, separates
disconnected landmasses, and searches for a safe interior text area. It tests
horizontal and shape-aligned angles, measures the real text (Archivo Narrow,
uppercase, .14em tracking), and gives the name a gentle upward arch rising 5% of
its width. The padded footprint includes the curve and halo.
Cramped inland names can use a softer arch before being omitted.
Coastlines, foreign enclaves, holes and sea gaps are checked against the rendered
vector geometry.

Names grow with usable territory up to 30px at 1600px wide and above, 22px from
1200px, 20px from 700px and 18px on phones. They are hidden below 9px, except
your own empire's name, which can shrink to 6.5px.
On-land fits are preferred. When necessary, a name may extend a little over water:
at most 10 screen pixels from owned land, with no more than 22% of its padded
envelope at sea. Its anchor stays on owned land, and foreign or neutral countries
remain forbidden. Names that still cannot fit wait for more zoom.
Geographic candidates and recent placements are
cached to avoid jitter or repeated geometry work during match playback. Separate
colonies cannot pull a mainland label into the ocean. Flags and map interactions
are unchanged.

See `docs/design/empire-labels.md` for the algorithm and its tradeoffs. Run
`npm run test:labels` for independent geometry regressions and `npm run smoke`
for real-app integration coverage.

## Capital data and dependencies

`src/data/capitals.js` holds lon/lat for all 176. Coastline generalisation at
110m in the rule geometry leaves some real capitals fractionally offshore, so a
capital that misses its own outline is walked toward the country's centre until
it lands; 171 of 176
anchor on the city itself and the rest fall back to the centroid rather than
stranding a marker at sea (Apia, just off Upolu's generalised coast, is one).

Overseas territory is declared in `DEPENDENCIES` in `src/data/teams.js`. It
fields no team of its own, flies its parent's flag, and is annexed and lost with
its parent — Greenland goes with Denmark.

## Targeting rule

A nation may only attack a land neighbour, or strike across the sea at the
**nearest** enemy in the spun direction — it can never leapfrog a closer one.
Land borders come from the TopoJSON itself: two countries that share a topology
arc share a border, so adjacency stays correct as empires absorb territory.
In one-by-one draws, every candidate route is also tested against the visible
country shapes. Intervening rival or neutral land blocks the route, even when
its capital falls outside the search cone. The selector tries another route or
opponent, widening the cone only among unobstructed candidates. If the selected
attacker has no legal straight-line route, a checked coastal sea polyline tries
to connect its holdings to an enemy. If neutral enclosure prevents that route,
an explicitly labelled **neutral transit treaty** permits crossing neutral land
without annexing it (the match's winner [claims](#claimed-land) it, which changes
no rule). The displayed polyline follows the checked route. A draw
retries an unreachable attacker without consuming extra random samples. These
exceptions keep disconnected final opponents playable. Blitz and chaos use the
batch pairing rules described above.

## Map geometry

The map uses a flat equirectangular projection with a 30° standard parallel:
longitude and latitude form a straight rectangular grid, with no polar taper
or raised coastline shadow. Flags, curved names, capitals and attack routes
share this coordinate plane. The scale label is an approximate equatorial
reference, not a uniform real-world distance at every latitude.

The display uses `public/countries-50m.json` from `world-atlas` 2.0.2 for more
detailed coastlines. Its ISC licence is included in
`public/WORLD_ATLAS_LICENSE.txt`. The original `public/world-110m.v1.json` still
drives rule geography, adjacency, capital anchors, and candidate distances.
The detailed display shapes also validate duel routes, so an arrow cannot pass
through a visible country merely because its capital lies elsewhere.

Football nations are not political ones: England, Scotland, Wales and Northern
Ireland each have their own association and team. Both atlases draw one United
Kingdom (826), so `npm run build:home-nations` (`scripts/build-home-nations.mjs`)
cuts it along Natural Earth 1:10m's borders between them (public domain): 826 is
England, and `SCO`, `WAL` and `NIR` are the others. Past the shore each border
follows an estuary's middle (Solway Firth, Dee, Severn) to wherever the coarser
coast leaves the island. Every other shape and arc stays world-atlas's, pinned by
SHA-256; `--check` rebuilds offline and compares. Saves from before the cut (v1–v4)
give the new shapes to whoever held 826, CM 01/02 data sets built before it let
England hold them, and basketball, baseball, ice hockey and both tennis games, where Great
Britain is one team, play the United Kingdom as one. There its team keeps the id 826 and
plays as Great Britain (GBR) under the Union Jack (`playsAs` in each sport,
`GREAT_BRITAIN` in `src/data/teams.js`), while the land keeps its names: the
shape 826 is still England in a tooltip or a list of conquered land. A campaign
saved before this keeps the England it was saved with.

The 110m atlas also leaves out Tonga (776), Samoa (882) and the Cook Islands (184),
which field national teams; the 50m atlas draws all three. The same build copies
each of their rings from the 50m atlas onto the 110m grid, as arcs of their own
after every other shape, so the rules map holds the outline the map draws: Tonga's
Tongatapu, ʻEua and Vavaʻu, Samoa's Upolu and Savaiʻi, and Rarotonga, the only one
of the Cook Islands at 1:50m and the smallest shape on the map (58 km²). They border
nobody, so they are reached by sea. A campaign saved before them has no owner for
them: they load as neutral land, as nations outside a theatre are, and nothing is
migrated. See [Pacific islands](docs/design/pacific-islands.md) for which sports
field them and what that changes.

### Earlier maps

A season of another day plays the map as it stood then. Both atlases keep today's
shapes as they are and add the shapes of earlier years in a collection of their own
(`historic`), which the app swaps in for a season whose end year they cover
(`src/engine/historicMap.js`); today's season, and any season after them, decodes
exactly as before. Up to 1990 Germany is cut along the inner German border, read off
Natural Earth's states (the six eastern ones, Berlin among them, share it with the
western ones): **East Germany** (278, ISO 3166's code for it) borders West Germany,
Poland and Czechoslovakia and is anchored on East Berlin, and West Germany on Bonn.
It flies its own flag (Wikimedia Commons, public domain) and takes gold on the
political map. It fields a team only where a season rates its players: the 1974
World Cup's sixteen finalists include it, and in the 1989/90 database the players of
the East German clubs play for it. Elsewhere its land is neutral, as in tennis, whose
Davis Cup and Fed Cup it never played. Up to 1975 Vietnam is cut the same way at the 17th
parallel: **South Vietnam** fields its Davis Cup team of 1964 and 1965. Up to 2014 **Crimea** is
Ukraine's, as it was until Russia annexed it in March 2014; the drawn map follows Natural Earth's line of control
(Russia's) only from 2014/15. The club maps of seasons to 2013/14 (Ukraine's own, Europe's and the EuroLeague's)
give it to Ukraine's clubs, never Russia's, and the Crimean clubs founded after the annexation stay off Ukraine's
map of 2014/15, whose leagues they never played in. Each sport's seasons also play their nations
under their names of the day (`src/data/namesOfTheDay.js`): Czechoslovakia, the
Soviet Union, the CIS, Yugoslavia, FR Yugoslavia, Serbia and Montenegro and West
Germany in tennis, Swaziland and Macedonia everywhere before their renaming. See
[Earlier maps](docs/design/historic-maps.md).

Closed coastline rings are clipped at ±180° longitude before projection, so
date-line crossings cannot create diagonal closure wedges through Russia or
Pacific islands. New seam edges follow the projected meridian, and the same
rounded rings drive the visible outline, flag clipping and label containment.
Source-ring targeting/anchor metadata is retained separately from repaired
display rings, and is reprojected with the map. Geographic capital anchors and
saved ownership, squads and results are unchanged. Projected-distance ordering
(including new club allocations and future draws) can differ from the former
projection; the first-visible-foreign-land targeting rule remains enforced.
Run `npm run test:geography` for straight-grid/inverse-projection, source-atlas
coastline and date-line regressions.

## Advertising

The game can show AdSense banner ads, and shows none until a build names a
publisher (placeholders can be previewed sooner, below). `src/ads.js` loads
Google's script and reads the switches below;
`src/components/AdSlot.jsx` is the only ad unit. There are no full-screen ad
breaks.

Banners sit only in space the game leaves empty, each under a muted
"Advertisements" kicker (AdSense allows only that label or "Sponsored Links"):

- **Setup:** a 200×200 square at the foot of the step rail, at least 40px below
  the last step and far from the footer's buttons. It shows only where the rail
  is wide enough for it (1600px wide and up) and the window is at least 740px
  tall.
- **Ledger:** a unit in the side column, after Share of the map. Below 1200px
  wide, where the column's sections take turns as panels, it shows in the Map
  share panel only.
- **Chronicle:** a unit in the side column, after Turning points and above the
  activity feed (the Story panel below 1200px wide). None on phones (under
  700px wide), where the feed is the Story panel and the 320×100 left it 2 of
  its 7 rows at 412×800.

The two side-column units are 300×250 on windows at least 700px wide and 900px
tall, as a maximised browser on a 1080p screen is, and 320×100 everywhere else.
On laptops and tablets a 300×250 left the activity feed a few rows, or one, and
on a phone it ran under the bottom bar. Each unit picks its size as its screen
opens (`SIDE_AD_SIZES` in `src/ads.js`). A filled unit keeps its size, so after
a resize the other size waits for the next visit to the screen.

Neither size fits on a phone with its browser bars showing (up to 760px tall,
such as 390×664) or on any window under 640px tall, such as a phone on its side.
There the 320×100 ran under the bottom bar or made the column scroll, so those
windows show no banner (`ad-slot.css`). A phone shows the Ledger's only, and
only when its window is taller, such as 412×800 in Chrome or the game added to
the home screen.

The game shows at most one banner at a time. Each unit holds its size from the
first paint, so nothing moves when the ad arrives, and asks for an ad only once
it is on screen. It disappears when Google has no ad for it, when the script is
blocked, on the short windows above, and on phones narrower than 348px, where
the 320×100 doesn't fit between the gutters. The map, match,
conquest and squad screens never show a banner. Google asks for at least 150px
between an ad and a game, and on those screens the game is the whole screen.
The Squad side column is also full.

The switches are read at build time, from the environment or a Vite env file
such as `.env.production.local` (ignored by git):

```bash
VITE_ADSENSE_CLIENT=ca-pub-1234567890123456 # your publisher id: turns ads on
VITE_ADSENSE_SLOT=1234567890                # a display ad unit, created as Responsive
VITE_ADSENSE_TEST=on                        # mark requests as tests (also loads ads on a dev server)
```

All three banners share the one ad unit. Create it as a display ad with
**Responsive** size; the game sets each banner's exact size inline on the unit,
as Google's exact-size example does, without its `data-ad-format` line.
`npm run build` checks both ids and writes `dist/ads.txt`. AdSense reads that
file only at the root of the domain, so a game served from a subfolder needs a
copy there. The test bundles have no Vite env, so the tests never load ads.

To see where the banners go before there are any ads, add `?ads=preview` to the
game's address, for example `https://imperialism-game.vercel.app/?ads=preview`.
Every build supports it, with or without a publisher: each banner shows as a
dashed "Ad space" box of its exact size, and nothing is asked of Google.
Players who open the plain address see no banners. `npm run dev` shows the
same placeholders whenever a publisher and a slot are set, unless
`VITE_ADSENSE_TEST=on`. An ad blocker may hide the placeholders too.

In the AdSense account, keep Auto ads off for the site: they would add an anchor
banner over the phone tab bar and drop units into the campaign column. Publish a
European regulations message under Privacy & messaging for visitors in the EEA,
the UK and Switzerland. It runs through the AdSense script the game already
loads, and it needs the URL of a privacy policy that mentions the saves kept in
the browser and the ad cookies. Ads make the game commercial, and much of its
data is licensed for personal or non-commercial use only: see
[Rights and terms](docs/design/football-year-sources.md#rights-and-terms).
Hosting is affected too: Vercel's free Hobby plan allows only non-commercial use
and counts AdSense as commercial, so ads need a paid plan or another host.

## Layout

```
src/
  App.jsx              campaign state, flow, view router, primary action, render;
                       one-line delegates to src/app/
  app/                 App method bodies by area, called as fn.apply(this, args)
    mapMethods.jsx     map fills, flags, labels, tooltip, reach and conquest framing
    columnMethods.jsx  campaign column, map caption and key, ticker
    matchMethods.jsx   live match presentation, minute clock, match card
    squadMethods.jsx   squad view
    conquestMethods.jsx  result, signing gate, conquest screen, elimination
    turnMethods.jsx    turn order, target choice, turn strip, spectator panel
    ledgerMethods.jsx  standings, Ledger, Chronicle, victory, match preview
    shared.js          constants shared by App and the method modules
  viewModels/          pure build*(state, ctx) functions: masthead, campaign,
                       map, match, squad, conquest, turns, ledger, odds, format
  screens/             presentational v4 screens, one folder per area
    campaign/          Next fixture, Your fronts, Latest results, ticker, map overlays
    match/             score header, win-probability chart, XI tables, match feed
    squad/             squad table, pitch/court, strength profile, acquisitions
    conquest/          conquest article and map callout
    turns/             turn strip, Choose a target panel and card, spectator panel
    ledger/            Ledger and Chronicle screens, standings, history
    setup/             setup wizard model (steps, rules of war, summaries)
  styles/
    tokens.css         v4 colour, type and layout tokens (incl. --map-veil)
    primitives.css     shared buttons, kickers, tables, panels
    shell.css          app shell per view and breakpoint, phone chrome
  config.js            simulation tunables (drama, upset threshold, labels), save version
  ads.js               AdSense script and banner settings (off by default)
  theme.js             design tokens for JS (v4 colours, map values, rating tiers)
  sports/              per-sport lineup, match model and vocabulary
    football.js        4-4-2, 90 minutes, extra time, then the knockout rules of each season's day
    basketball.js      starting five, 40 minutes (FIBA: nations, EuroLeague clubs) or 48 (NBA clubs), overtime
    americanFootball.js  23 starters, 60 minutes of possessions, playoff overtime; each earlier season by its day's rules
    baseball.js        nine batters, a starter and three relievers, nine innings, walk-offs, extra innings; each season's runs and extra innings
    index.js           the registry, and each sport's clock and tie-break copy (clockLabel, overtimeText)
  data/teams.js        176 nations: identity, squad building
  data/rosters.js      GENERATED football squads (npm run build-rosters)
  data/rosters.basketball.js  GENERATED FIBA fives (npm run build-basketball)
  data/clubs.football.js      GENERATED club XIs (npm run build-clubs)
  data/clubs.basketball.js    GENERATED NBA fives (npm run build-clubs)
  data/clubs.euroleague.js    GENERATED EuroLeague fives, every rating an estimate (npm run build:euroleague)
  data/clubs.american-football.js  GENERATED NFL lineups and backups (npm run build-nfl)
  data/nflLeagueAverages.js   GENERATED NFL and AFL scoring by season, each season's average matchup (npm run build:nfl-scoring)
  data/clubs.baseball.js      GENERATED MLB lineups and active rosters (npm run build-mlb)
  data/baseballSeasons.js     GENERATED listing of the earlier baseball seasons (npm run build:mlb-seasons)
  data/baseballSeasonPremiums.js  GENERATED each earlier baseball season's pitching premium (npm run build:mlb-seasons)
  data/mlbLeagueAverages.js   MLB's games, runs, outs and shutouts of each season since 1901, which its seasons play to
  data/rosters.baseball.js    GENERATED baseball nations by birthplace (npm run build-mlb)
  data/sourceTable.js  compact player rows of the generated football files: one
                       JSON line per nation or club, metadata keys and shared
                       values written once (scripts/lib/data-module.mjs writes them)
  data/scopes.js       theatre choices: the nation theatres a sport offers (only where it
                       is played) and the club ones (per league, all, elite)
  data/domestic.js     GENERATED index of shipped country maps (npm run build:domestic)
  data/clubMaps.js     GENERATED index of a sport's own club maps: the NBA's, today's and its eras', and the NFL's (npm run build:club-maps)
  data/domesticScope.js  labels for 'domestic:<id>' theatres, and a sport's own map
  data/domesticTiers.js  each nation's club cap and the setup lists' priority order
  data/cm0102.js       CM 01/02 database reader (pure; Node and browser)
  data/cmPlayers.js    CM player tuples, positions and rating conversion
  data/eaPlayers.js    EA player tuples of the built-in earlier seasons
  data/footballSeasons.js  GENERATED listing of the earlier seasons (npm run build:ea-seasons)
  data/basketballSeasons.js  GENERATED listing of the earlier basketball seasons (npm run build:nba-seasons)
  data/footballSetBuild.js  CM 01/02 data set builder (pure; Node and browser)
  data/cm0102Releases.js, cm0102Nations.js, footballFederations.js  its manifests:
                       known releases, CM nation names, federations by year
  data/footballSquad.js  eleven-player squad pick shared by the football builders
  data/sha256.js       synchronous SHA-256 for the data set builder
  data/flags.js        nation id -> flag asset
  data/capitals.js     capital city coordinates
  hooks/               map zoom and pan viewport; useFit (lists that page, team walls that fit)
  engine/
    geo.js             TopoJSON decode, land adjacency, projection, SVG paths
    random.js          sampling shared by every sport
    campaign.js        territory ownership, targeting, round draws
    duelDraw.js        one-by-one draw: attacker, compass bearing, route
    turns.js           round-robin queue, "in reach" targets, launch rules
    winProbability.js  live win-probability model (each sport's)
    liveMinute.js      live match minute store (outside saved state)
    domestic.js        loads and validates a country map: sections and club rows
    footballSets.js    lists, loads and validates earlier seasons of both sports; season-bound sport
    storage.js         autosave, save slots and versions
  components/          masthead (CommandBar), playback, phone chrome, map, setup
                       wizard, match card, dialogs and overlays, crash screen
                       (ErrorBoundary), the ad slot, the pager
public/
  world-110m.v1.json   Natural Earth 110m topology for campaign rules
  countries-50m.json   world-atlas 2.0.2 topology for display
  WORLD_ATLAS_LICENSE.txt  ISC licence for world-atlas
  domestic/            one sectioned map per country, the NBA's (nba.json, nba2000.json …), the NFL's (nfl.json) and the EuroLeague's (euroleague.json), fetched on demand
  football/            the built-in earlier football seasons (ea-*.json, cm*.json, swos-9697.json, swos-9596.json, swos-9495.json, wc-*.json, nt-*.json), fetched when chosen
  womens-football/     the built-in earlier women's football seasons (eaw-*, wwc-*, wol-*, wsq-*.json), fetched when chosen
  basketball/          the built-in earlier basketball seasons (nba-2k*.json, nba-eras-*.json, nba-live-99.json, nba-stats-*.json), fetched when chosen
  american-football/   the built-in earlier NFL and AFL seasons (madden-*.json, tecmo-*.json, pfa-*.json, pfa-afl-*.json), fetched when chosen
  baseball/            the built-in earlier baseball seasons (mlb-the-show-*.json, mlb-war-*.json), fetched when chosen
  hockey/              the built-in earlier ice hockey seasons (nhl-*.json), fetched when chosen
  tennis/              the built-in earlier tennis seasons (tennis-*.json), fetched when chosen
  womens-tennis/       the built-in earlier women's tennis seasons (wta-*.json), fetched when chosen
  rugby-league/        the built-in earlier rugby league seasons (nrl-2008.json to nrl-2024.json), fetched when chosen
  rocket-league/       the built-in earlier Rocket League seasons (rl-2016.json to rl-2025.json), fetched when chosen
  counter-strike/      the built-in earlier Counter-Strike seasons (cs-2001.json to cs-2025.json), fetched when chosen
  valorant/            the built-in earlier Valorant seasons (val-2023.json to val-2025.json), fetched when chosen
  league-of-legends/   the built-in earlier League of Legends seasons (lol-2016.json to lol-2025.json), fetched when chosen
  fonts/               self-hosted Archivo and Archivo Narrow (Alegreya unused)
  textures/            former cartographic paper texture (unused since v4)
  flags/               176 vendored flag SVGs
  club-logos/          club crests from Wikipedia, with SOURCES.tsv
  favicon.svg          site icon (npm run build:icons renders favicon.ico and apple-touch-icon.png)
  og-image.png         1200×630 link-preview card
  robots.txt           allows every crawler
scripts/
  test.mjs             runs every scripts/*.test.mjs (npm test)
  lib/app-harness.mjs  shared App/component harness for the jsdom tests
  lib/data-module.mjs  writes the compact generated football data modules
  data/seed-replay.golden.json  determinism golden for seeded campaigns
  smoke.mjs            headless campaign test (jsdom)
  sync-flags.mjs       vendors flag SVGs from flag-icons
  build-historic-flags.mjs  redraws the federations of the day's public-domain flags
  sync-world-cup-seasons.mjs, build-world-cup-seasons.mjs  the computed World Cup seasons: sources → facts → seasons
  sync-national-team-seasons.mjs, build-national-team-seasons.mjs  the computed seasons between them: Wikidata → facts → seasons
  build-rosters.mjs    builds football squads from an EA FC export
  build-basketball.mjs builds FIBA fives from NBA 2K + fiba-squads.json
  build-clubs.mjs      builds the club layer for both sports
  sync-domestic-clubs.mjs  snapshots each country's clubs, squads and home towns
  build-domestic.mjs   builds the country maps, index and ATTRIBUTION.txt
  build-club-maps.mjs  builds the NBA's maps of the USA and Canada (today's and each era's), the NFL's of the USA and MLB's of the USA and Canada
  sync-madden.mjs      snapshots Madden NFL ratings from EA's ratings site
  build-nfl.mjs        builds the NFL clubs from that snapshot
  build-nfl-scoring.mjs  the NFL's and AFL's scoring by season, from Pro Football Archives (checked against nflverse)
  sync-mlb-the-show.mjs  snapshots MLB The Show's Live cards from its public API
  build-mlb.mjs        builds the MLB clubs and the baseball nations from that snapshot
  build-mlb-seasons.mjs  builds the earlier baseball seasons from their snapshots (lib/mlb.mjs holds the shared rules)
  sync-mlb-league-runs.mjs  snapshots each MLB club's games, runs, shutouts and outs from MLB's Stats API
  build-nba-seasons.mjs  builds the earlier basketball seasons from the pinned 2K Archive page
  sync-euroleague.mjs  snapshots the EuroLeague's rosters and box scores from its public API
  build-euroleague.mjs builds the EuroLeague's clubs, estimating every rating (scripts/lib/euroleague.mjs)
  sync-club-logos.mjs  vendors club crests from Wikipedia
  build-ea-seasons.mjs  builds the earlier football seasons from the pinned EA export
  build-football-set.mjs  builds a local football season from a CM 01/02 database
  build-icons.mjs      renders the site icons from public/favicon.svg
  build-fonts.mjs      cuts the Latin Extended + Vietnamese webfonts from the pinned Archivo sources
.github/workflows/ci.yml  tests, build and smoke on every push; Vercel waits for it before going live
vercel.json            cache headers for the deployed site
```

### Tuning

`src/config.js`:

- `matchDrama` (0–12) — default match-day variance in rating points. Campaign
  uncertainty presets use 0, 6 and 12; higher values widen performance variation.
  Scoring and tie-break randomness remains at zero variance.
- `upsetThreshold` (2–15) — rating gap at which a win is flagged as an upset.
- `showLabels` — draw empire names (club codes for clubs) over their largest held
  shape; labels are spaced to remain readable at the current zoom. In Flags mode a
  club whose crest is on the map shows the crest instead of its code.

## Verification

`npm run smoke` boots the real component tree under jsdom and plays **thirty-two full
campaigns** across all three pacings, both resolution modes, all fifteen sports, and
national, club and domestic teams; two of them are England's top 100 clubs on
their own map, one is Fiji's 16 clubs, each starting on a group of its 100
sections, one the NFL's 32 franchises on theirs, with the live ticker, one MLB's 30
clubs on theirs, also live, one baseball's nations of North and Central America, one the NHL's 32 clubs on
their map, live, one hockey's nations of Europe, one the women's nations of Europe, live, one the NWSL's clubs, one
tennis's Davis Cup nations of Europe, live, one women's tennis's Billie Jean King Cup nations of the world, one the NRL's 17
clubs on their map, live, one rugby league's nations of
Asia and Oceania, one Rocket League's nations of Europe, live, one Counter-Strike's nations of the world, one college
football's 138 FBS schools on their map, live, one Valorant's nations of Europe, live, one League of Legends' nations of
the world, one rugby's Six Nations and one its 36 European clubs on their map of Europe. A **manager campaign** (Italy, Europe, round robin × *You
choose*, live ticker) is driven only through the primary action. It covers
target choices, tactical gates, Finish match, signings on the conquest screen,
the automatic switch to Match and back, and Continue as spectator after
elimination. It also checks that every one-by-one turn draws exactly three
campaign samples and that no clock timer runs while a decision is pending.
**Eight interrupt-and-resume scenarios** cover a world-scale national campaign
plus basketball nations, football clubs, NBA clubs, NFL clubs, MLB clubs and England and Fiji
domestic campaigns, which are played on to their champions after the reload.
They verify that settings, ownership, squads, acquired players, and the remaining
match queue survive a reload and that the campaign remains playable. The app's
files are served from `public/` by path, with a 404 for anything missing. The
domestic runs also check the setup's loading, error and Retry states, and that
the neighbouring-land backdrop stays inert. The domestic resume also refuses a
save naming missing sections and a map that cannot load, resumes from a cold
map cache, and restores a one-section-per-club save onto the 100-section map,
each starting group whole with its holder. `npm run test:domestic` kicks off
every shipped country with legal duel draws. A **challenge link** check opens the
app at a link and finds setup filled in but not launched. Copy challenge link
writes the same link back, and Launch plays its settings and seed. A country map's
link keeps its club once the map loads, and a stale link falls back to the
defaults and says so.

The suite asserts that each match eliminates exactly one team, that no territory
is lost or duplicated, and that one player changes shirts per match. It checks
that setup and kickoff open on the Political map, national flag ownership after
switching to Flags, club colours and crests, structured result rewards, the Chronicle,
Ledger and Squad screens opened through the masthead, victory, and absence of
React warnings.

Focused runs skip every other section:

```bash
npm run smoke -- --campaign-only=0   # one of the eleven campaigns (index 0–10; 7 and 8 are England, 9 is Fiji, 10 the NFL)
npm run smoke -- --resume-only=0     # one resume scenario (index 0–6; 4 is England, 5 is Fiji, 6 the NFL)
npm run smoke -- --manager-only      # the manager campaign
npm run smoke -- --scenarios=england # scenarios whose names match; narrows the picks above
```

`npm test` runs every `scripts/*.test.mjs` file. Besides the engine, model and
UI suites listed under [Running it](#running-it), the v4 redesign added:

| Test file | Covers |
| --- | --- |
| `seed-replay` | Seeded campaigns replay the golden outcomes, final random state and decisions (`scripts/data/seed-replay.golden.json`) |
| `contracts` | Static contracts between App, the `src/app/` method modules and the frozen pure modules |
| `view-router` | Derived views, navigation locks, the primary-action table, Space, auto-switch to Match and back |
| `masthead` | Masthead markup and model, playback variants and the phone chrome |
| `turn-order` | Round-robin queue, "in reach" tiers, fixed-attacker and chosen-target draws |
| `turn-panels`, `turn-wiring` | Turn strip, Choose a target, spectator panel, and the turn flow in the real App |
| `win-probability` | The live win-probability model against the football and basketball match models |
| `american-football` | NFL clubs from the Madden snapshot, the match model, its live win probability, the NFL map, setup, squad and the App |
| `american-football-eras` | each earlier NFL and AFL season's rules of its day: scoring against its league's, tries, overtime, the live chart |
| `euroleague` | The EuroLeague's clubs rebuilt from the snapshot, its estimates, positions and names, its rules, its map, setup, launch, saves and links; the EuroBasket theatre and its fives |
| `save-size` | Save size and storage-quota behaviour for 173-nation campaigns |
| `pacific-islands` | Tonga, Samoa and the Cook Islands: the rules map's rings from the 50m map, their nations, which sports field them, and world wars with them playing or neutral |
| `football-rosters`, `reep-bridge` | The built-in football squads: every shirt's evidence, one record per real player in one nation (Reep person keys, overrides, the age-checked name match), and the Reep bridge's links |
| `football-validate`, `football-engine-scale` | The football squad gate: Elo snapshots and replays, the cross-section against Elo, the forecast track, the engine-scale tolerances, and the committed reports against the shipped squads |
| `error-boundary` | The crash screen: a render error shows it with focus on its heading, Export campaign downloads the stored checkpoint unchanged, and the report link carries the error |
| `font-audit` | Only Archivo and Archivo Narrow, no serif, monospace or italics in shipped source |
| `build-fonts` | Each family's two font files, their Unicode ranges against Google's, and the Latin Extended + Vietnamese files rebuilt from the pinned sources |
| `chunks` | The build's chunks: React and football's players in a stable chunk, the seven smaller sports' players in one, neither importing the chunk every release changes |
| `setup-wizard` | Setup steps, rules of war, launch normalisation and Space |
| `campaign-column`, `match-screen`, `squad-screen`, `conquest-screen`, `ledger-chronicle`, `map-v4`, `map-v4-engine` | Each v4 screen's view-models and components |
| `column-wiring`, `match-wiring`, `squad-wiring`, `conquest-wiring`, `ledger-wiring`, `map-wiring` | Each screen wired to the running App |
| `challenge-link` | Challenge links written and read back, and the fallback for unknown and stale values |
| `share-ui` | The share card, App's wiring of links and the share image, and the setup and results controls |

Domestic campaigns add `domestic-data`, `domestic-geometry`, `domestic-campaign`
and `domestic-routing`, which `npm run test:domestic` also runs on their own.

It also checks each sport's match model over 400 simulated games (American
football's over 3,000 in its own test file): that every match
has a winner, that a level score always triggers a tie-break, that the event feed
adds up to the final score, and that scoring lands in the right range for the
sport.

The [improvement checklist](docs/design/improvements.md) records the implemented
design changes. The [playtest protocol](docs/design/playtest.md) covers first-run
understanding, pacing, manager agency and save confidence. `npm run balance`
compares seeded single-match and series finales, champion concentration, leader
turnover and useful signing rates. Model probes and developer interaction checks
do not replace observing new players.

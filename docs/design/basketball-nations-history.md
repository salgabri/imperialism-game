# Basketball's national teams of the earlier seasons

Status: built 2026-12-11, asked for as "complete the history of basketball clubs and national
teams as much as possible, while not adding pointless small teams". Until then only the built-in
2026/27 had nations; every earlier basketball season (`nba-*`) was clubs only.

- **A season of national teams for every year FIBA's championships cover**, `fiba-<end year>`:
  1946/47 to 2025/26, 79 seasons, each its own choice under Season when Teams is Nations. A
  season is the summer that ends it and the one before: fiba-1993 (1992/93) is the Barcelona
  Olympics of 1992 and the championships of 1993.
- **No minnows.** Each season fields at most the forty strongest nations by their results, and
  only nations FIBA's pages give five players for; a season with fewer than eight is left out.
- **Every rating is either a game's or marked as an estimate.** A player of an NBA season keeps
  his NBA 2K rating of it, a EuroLeague player his EuroLeague estimate, and anyone else is
  estimated from his minutes and efficiency at the championships, placed in his five around his
  nation's level from its Elo.

## Source: FIBA's history pages

`npm run sync:fiba-history` (`scripts/sync-fiba-history.mjs`, `scripts/lib/fiba-history.mjs`)
reads FIBA's own history pages, `https://www.fiba.basketball/en/history/<competition>/<edition>/`,
into committed facts, `scripts/data/fiba-history/<key>.json`. robots.txt (read 2026-12-11)
disallows only sign-in routes, for ClaudeBot too; the pages go through
`scripts/lib/polite-fetch.mjs` one at a time, 2 s apart, and are cached gzipped in the ignored
`data-src/fiba-history/`. The facts name every page read with its SHA-256, and `--check` rebuilds
them byte for byte from the cache. The results and box scores are facts.

The competitions (`scripts/data/fiba-history-sources.json`): the Olympic tournament, the World
Cup (World Championship to 2010), EuroBasket, the AmeriCup, AfroBasket, the Asia Cup, the Oceania
Championship, the South American Championship, Centrobasket and the Olympic qualifying
tournaments, men's senior teams only; and FIBA's European club competition (below).

Each edition's pages give its teams (with FIBA's code of the day: URS, YUG, TCH, FRG…), each
team's players with their date of birth and position where FIBA has one, their box-score totals
(games, minutes, points, rebounds, assists, steals, blocks, efficiency, shooting), and every
game's date and score. What the totals hold depends on the year:

- minutes from 1968 at the Olympics and from 1976 on everywhere FIBA kept box scores; rebounds
  from 1972, assists from 1976; positions mostly from 2000;
- the newest editions (the 2024 Olympics on) moved to FIBA's events pages, whose data hold no
  roster, only the tournament's leader tables (the top fifty in points, rebounds, assists,
  efficiency, blocks and steals): a player is read from those, and one below every table's cut is
  given half the cut (`partial` in the facts);
- some championships, AfroBasket's and the Asia Cup's early editions most of all, have games but
  no players: they count for the nations' Elo, not their fives.

FIBA's spellings stay ("Arvydas-Romas Sabonis"), cleaned of doubled spaces and a leading full
stop, a nickname in brackets put before the surname ("William (Bill) Warren Bradley" is Bill
Bradley). A row FIBA lists twice, one team, one name and the same figures under a second id
(Modestas Paulauskas at every championship from 1967 to 1974), is read once.

## The nations of a season

`scripts/build-fiba-seasons.mjs` (`npm run build:fiba-seasons`; the rules in
`scripts/lib/fiba-seasons.mjs`) writes `public/basketball/fiba-<year>.json`, its listing
`src/data/fibaSeasons.js`, each season's scoring `src/data/fibaLeagueAverages.js` and the audit
`docs/design/fiba-seasons-audit.json`.

**The year of an edition** is the season it was played in by its middle game: its own year for
January to September, the next for October to December. The Tokyo Olympics of 1964 (October) are
1964/65's; the AfroBasket of 1972, played from 25 December 1971, is 1971/72's; the Tokyo Olympics
FIBA files under 2020 were played in 2021.

**Codes to nations.** A FIBA code plays for the game's nation of the day (`FIBA_CODES`,
`CODE_YEARS`): URS for the Soviet Union to 1991, the Unified Team in 1992, Russia from 1993; YUG
for Yugoslavia, then FR Yugoslavia, Serbia and Montenegro and Serbia; TCH for Czechoslovakia to
1992; FRG and GDR to 1990. The game's federations of the day (`src/data/namesOfTheDay.js`, now
basketball's as hockey's) name them and draw their flags, and their land holds the republics of
the day: Yugoslavia holds Croatia in 1976/77. Great Britain (GBR, and England before it) plays as
the United Kingdom, the home nations merged into it as in the built-in season. A code the map has
no shape for (Hong Kong, Malta, the Virgin Islands…) is left out. FR Yugoslavia fields no team in
1991/92–1993/94, barred under the United Nations' sanctions (`BARRED`).

**Strength: an Elo of every game.** Every played game of every championship (forfeits left out)
feeds one Elo (`eloHistory`): two passes, each nation starting the second at its zone's mean
after the first; a margin-of-victory multiplier (FiveThirtyEight's, as in its NBA Elo); the host
an edge at home. K and the home edge are chosen by the least log loss of the result before each
game over a grid (k 30–100, home 30–180): k 60, home 150, log loss 0.4808 over 9,391 games. A
nation's level in a season is its Elo at the end of that year, less the mean of the sixteen
strongest nations that played within the three years before (`seasonElo`), so a season's
spread, not the drift of the scale, sets it.

**Fielded: the forty strongest.** A nation is a candidate if one of the season's two summers'
championships gives it five players; the forty strongest by Elo field a team, the rest are
grey, unclaimed land on the map. 52 of the 79 seasons field all their candidates (the fewest,
1966/67, thirteen); the most crowded (2011/12, 84 candidates) drop the weakest 44. A season with
fewer than eight candidates is left out: only 1949/50, whose summers gave EuroBasket 1949 alone
(seven nations). In all, 2,522 fives: 786 players at an NBA rating, 1,226 at a EuroLeague
estimate, 10,598 estimated.

## The five

**Who plays.** A nation's players are those who played for it at the season's championships,
the summer that ends the season counted twice and the one before once (`editionWeight`). A
player's playing time is his share of a starter's minutes, or where FIBA kept no minutes his
efficiency (else points) a game against his team's, capped at a starter's (`seasonPlayers`). Of
the eight who played most (`CANDIDATES`), the five that fill point guard to centre best are
chosen (`chooseFive`): playing time, less 0.3 for each slot a player stands off his position.
A player of two nations in one season's championships plays for the one he played for last (Tal
Brody, the United States' at the World Championship of 1970, is Israel's in 1970/71 after
EuroBasket 1971).

**Positions.** A player's slots come from the rating he plays at (an NBA or EuroLeague position),
else the position FIBA gives him most often, else Basketball-Reference's for a player with an NBA
career. A player with none is placed by his box score: by assists less rebounds a minute (a
guard's, then a forward's, then a centre's) where FIBA kept both, else the top scorer takes the
biggest open slot.

**Ratings.**

- **An NBA player** of the season (1989/90 on, when FIBA's championships opened to the NBA's
  players) keeps the rating his franchise plays him at that season (`npm run build:nba-seasons`'s
  sources: NBA 2K's, or a computed season's after its move). He is matched by his date of birth
  (also with FIBA's day and month swapped, as it has them for some) to Basketball-Reference's
  careers, then by name, then by surname, initial and birth year; in the season's game by
  Basketball-Reference's name or FIBA's, else by surname and initial (Patty Mills is Patrick Mills
  in NBA 2K). A player the season's game leaves out (Charles Barkley in 1991/92's, Dennis
  Schröder in NBA 2K23's) is estimated.
- **A EuroLeague player** of the season (1991/92 on: FIBA's European League to 1999/2000,
  docs/design/euroleague.md) keeps his EuroLeague estimate, moved as his club is. He is matched by
  his FIBA id where the season is FIBA's, else by name, else by first name and surname (Emanuel
  David Ginobili, the EuroLeague's Emanuel Ginobili of Italy's passport; Sergio Llull Melia, its
  Sergio Llull), else by surname, initial and nationality.
- **Everyone else** is an estimate (`International basketball` in `src/data/estimates.js`): the
  nation's level is read off a line in its relative Elo, fitted on the built-in season's curated
  fives against the nations' relative Elo of 2025 (77.82 + 0.0151 × relative Elo, r 0.79 over 47
  nations); the five's players are spread around it as the built-in fives are, their best player
  6.32 above their mean and their fifth 4.11 below, ranked by contribution (efficiency, else
  points, a game). Where a five mixes rated and estimated players, the estimates move together
  so the five's mean meets the level, by no more than three points, so one estimated player
  never takes up the whole gap. Ratings are kept to 40–97.
- **No estimate above the EuroLeague's tenth best.** From 1991/92, when both leagues' players are
  rated, a player of neither is rated no higher than the season's tenth-best EuroLeague player
  (84–89). A nation's Elo is its strongest squads' results, so the United States' squads of CBA
  and G League players (1992/93, 1996/97, 1997/98, 2016/17, 2017/18, 2021/22, 2024/25, 2025/26)
  had taken its NBA players' level: Jameel Warney of 2016/17 was 96, now 85.

A season's strength is its five's mean. Each player's title in the squad names his source: his
NBA 2K edition, the EuroLeague's estimate, or "Estimated" with the reason above.

## The match

An earlier season's nations play FIBA's forty minutes, at its championships' scoring
(`fibaBasketballIn` in `src/sports/basketball.js`): the points a team scored a game there, the
summer that ends it counted twice, from about 43 in the late 1940s to 75–85 since the eighties.
The fives are rated on today's level, so each season's `scoring` is the rate that brings its own
fives to those points under FIBA's rules (`src/data/fibaLeagueAverages.js`, checked by
`scripts/fiba-seasons.test.mjs`); pace stays FIBA's, as the old box scores count no possessions.
The built-in season's nations play FIBA's rules as they are.

## What is missing

- **Before 1946/47, and 1949/50**: the South American Championships from 1932, the EuroBaskets
  of 1935–1939 and the Olympic tournament of 1936 feed the Elo but make no season (the seasons
  start after the war); 1949/50's two summers had EuroBasket 1949 alone, seven nations.
- **The championships FIBA's pages hold no players for**: those nations' fives come from their
  other championships of the two summers, or they field no team.
- **Women's national teams**: not asked for; FIBA's pages have them.
- **Positions before 2000** are mostly read from box scores, so a big guard may be placed at
  forward.

## Checks

- `scripts/fiba-seasons.test.mjs`: the page parsers, the codes and bars, the Elo, the five's
  choice and ratings, every listed season decoding as the game reads it, the Soviet Union of 1977
  holding Ukraine and Yugoslavia Croatia, the scoring of every season, and the builder rebuilding
  every file byte for byte (skipped without `data-src/`).
- `npm run build:fiba-seasons -- --check` and `npm run sync:fiba-history -- --check`.
- The roster audit (`npm run audit:rosters`) reads every fiba season as the game plays it.

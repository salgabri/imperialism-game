# Rugby union's earlier seasons, 1905/06 to 2024/25

Rugby union's built-in season is 2025/26 ([rugby-union.md](rugby-union.md)): RugbyPass's team sheets and match stats rate
the European clubs and, through them and Super Rugby's and League One's players, the nations. RugbyPass holds nothing
before 2021/22 and no game has ever rated the sport, so every earlier season is computed from the one record that runs
back to the 1870s: World Rugby's own of every Test, both team lists and every scorer. The seasons hold their **nations**,
those of real standing in their day, from 1905/06, the first season that joined another nation to the four home ones
(New Zealand's first tour of the British Isles and France, and France's first Test, on 1 January 1906), to 2024/25, but
the seasons of the two world wars; and from 2021/22, the first season RugbyPass holds team sheets for, to 2024/25 their
**European clubs** too, rated from RugbyPass's sheets as the built-in season's are ([The clubs](#the-clubs-202122-to-202425)).

Built 2026-12-11 on the user's request to "complete the history of rugby clubs and national teams as much as possible,
while not adding pointless small teams": first the 65 seasons from 1960/61, then, the same day, the 43 before it
([Before 1960/61](#before-196061)). 108 seasons, 5 to 16 nations each (12.3 on average; 8.3 before 1960/61), thirty-one
nations in all; the snapshots hold 9,995 Tests from 1900/01, 6,158 with both team lists; the season files are 5–15 KB
each, about 1.2 MB together, and load only when chosen.

| What | Where |
|---|---|
| Sync (World Rugby's match service, politely) | `node scripts/sync-rugby-union-tests.mjs [--fetch] [--refresh-years=2025,2026]` |
| Its cache (not committed) | `data-src/rugby-union-tests/` (`years/`, `teams/`, `games/`, `FETCH-LOG.tsv`) |
| Snapshots (committed), one a season | `scripts/data/rugby-union-tests/<yyyy-yy>.json`, 1900/01 to 2024/25, the wars' seasons among them |
| Build | `node scripts/build-rugby-union-seasons.mjs [--check] [--only=1975,1990]` |
| Method | `scripts/lib/rugby-union-history.mjs` (the record, who plays), `scripts/lib/rugby-union-seasons.mjs` (the ratings) |
| Seasons | `public/rugby-union/ru-<yyyy>.json`, listed in `src/data/rugbyUnionSeasons.js` |
| Each season's scoring | `src/data/unionScoring.js` (UNION_SCORING) |
| Audit | `docs/design/rugby-union-seasons-audit.json` (a season with clubs: its `clubs` too) |
| Tests | `scripts/rugby-union-seasons.test.mjs`, the clubs' `scripts/rugby-union-club-seasons.test.mjs` |
| The clubs' snapshot (committed), 2021/22 to 2024/25 | `scripts/data/rugby-union-2021-25.json`, `node scripts/sync-rugby-union.mjs --earlier [--fetch]` |
| The clubs' method | `scripts/lib/rugby-union-club-seasons.mjs` (`scripts/lib/rugby-union.mjs` seasonOf, `clubsOnly`) |
| The clubs' scoring | `src/data/unionClubScoring.js` (UNION_CLUB_SCORING) |
| The clubs' maps | `public/domestic/rugbyeurope<yyyy>.json`, `node scripts/build-europe-maps.mjs --only=rugbyeurope2022,…` |

## The source

World Rugby's results pages (world.rugby) read a public match service, `api.wr-rims-prod.pulselive.com/rugby/v3`. It has
no robots.txt (404), and world.rugby's own allows every agent everything; the sync goes through
`scripts/lib/polite-fetch.mjs` all the same, two requests at a time with a pause, and logs every one.

- `/match?startDate&endDate&sport=mru&pageSize=100&page=N`: every men's fifteens match of a year (20,477 for 1871–2026).
- `/team/<id>`: a side's type (a country's side, a club, an invitational one) and country. A game naming team 0 answers
  404, kept as a side of no type.
- `/match/<id>/summary`: both team lists (number, position, whether a replacement) and every score by kind and scorer.

The record is kept as the service gives it; the snapshots interpret it (`listOf`, `scoresOf`), and an unknown position or
kind of score stops the build rather than guess:

- A starter's position is World Rugby's (`SR` a lock, `WI` a wing); where it names none, his number's (1–15). The old
  lists, every list of the home unions and New Zealand's into the 1920s, name only "Forward" (`Fwd`), "Half Back"
  (`1/2`), "Five-eighth" (`5/8`), "Threequarter" (`3/4`), "Back" (`Bck`) or "Unknown" (`?`). The named starters
  hold their places first; then each vague one takes, in the list's order, the first of its own places by number that is
  left (a forward 1 to 8, a half back 9 and 10, a five-eighth 10, 12 and 13, a three-quarter 11 to 14, a back 15,
  unknown any), and a back none of whose own is left takes any free back's (`placesOf`): the lists keep the old order,
  forwards first, the halves, the three-quarters wing to wing, the back. So England's eight forwards of January 1909 are
  PR, HK, PR, LK, LK, FL, FL, N8 and its seven backs listed as three-quarters, halves and back the two wings, the centres,
  the scrum-half, the fly-half and the full-back. A start with no place left (a ninth forward) counts at no known
  position, and the player's position comes from his other starts. The few such lists after 1960 are placed the same way
  (before, they all counted at no known position), so the seasons from 1960/61 changed a little when this came in.
- The coach, managers and tour officials are listed with neither number nor position, or by their role: left out.
- A score is a try (a penalty try among them), a conversion, a penalty goal, a drop goal or a goal from a mark. Its points
  are the day's (below), not the service's: it calls a try of 1975 "T5". A penalty try from 1 July 2017 brings its
  conversion (below).
- A name's whitespace is made single spaces ("M\r\nM Barki" is "M M Barki") and a jersey number it is told apart by is
  spelled out (`cleanName`).

## Which games are Tests

A match is a Test when both sides are countries' sides (type "Country") or the British and Irish Lions, it was played to
a result, and neither side is Rhodesia's (a country's side by type, but no nation on the game's map after 1979 and never
of the standing this needs). Each side is the game's nation by World Rugby's name (`nationOfName`): the USSR and Russia
are one nation (643), Czechoslovakia and the Czech Republic one (203), West Germany and Germany one (276), Western Samoa
Samoa (882), Yugoslavia Serbia (688); Hong Kong, Chinese Taipei and the Arabian Gulf are on no shape of the map and are
rated but never fielded. The Lions are rated with the Tests and never fielded: a Lions Test counts for each of its
players (below).

A season runs from August to July, so 1974/75 holds the autumn's tours and the spring's Five Nations. A Test of 1 January
is listed on both years' pages of the match service; it is read once (`testsOf`, by its id). It was read twice before the
seasons were extended: 99 of the Tests from 1958/59, the Five Nations' New Year Tests and tours' among them, so the
seasons from 1960/61 changed a little then too (the same nations, 31 strengths by a point).

## Who plays

`fieldOf` decides each season's nations from the Tests alone, before any team list is read:

1. **Ratings.** The Simple Rating System of the season's window, the season and the two before at 3, 2 and 1 (WINDOW):
   every Test's margin is one side's rating less the other's, plus a home edge where one side is at home (the venue's
   country), by weighted least squares over the Tests connected to England's. The margins' spread about the fit is
   `sigma`, each rating's error its variance in the fit.
2. **Shrinking.** A side's rating is shrunk toward the mean of every rated side by `exposure ÷ (exposure + 3)`, its
   window's Tests weighed as the window weighs them, so one result against the best does not make a side.
3. **The eight best** by their shrunk ratings set the level (their mean).
4. A nation passes when it is on the map, played a Test in the season or the one before, met one of the eight best or the
   Lions (four of the best nations' best) in the window (or is one of the eight), and stands within **2.5 sigma** of their level, measured from the lower of its rating and its
   shrunk one: shrinking lifts a side below the mean of all, and it must never lift a weak side in (East Germany's of
   1960/61, Bulgaria's of 1963/64 were in by it alone).
5. At most **16** pass, the strongest: the World Cup's size of 1987 to 1995.

Before 1960/61 Tests were few: a touring side met each home nation once every few years, and France was out of the
championship from 1931/32 to 1938/39 (Six Nations Championship, Wikipedia, revision 1387930825). So a season before
1960/61 reaches back (`REACH_BACK`, `windowGames`): a nation active in it whose Tests of the window do not link it to
England's is rated with its own Tests of up to three seasons more (six in all), at the oldest season's weight, until
they do, each further season read only while it links a nation more. Only those nations' own Tests are read: a chain of
other sides' old Tests (Romania's of 1951/52, through Czechoslovakia's win over Italy of 1948/49) would rank a side off a
result or two. A reach stops at a war's season (`WAR_SEASONS`, below), so the seasons after a war read nothing from
before it. France and Germany field in 1933/34 to 1935/36 by it, against each other; South Africa in the seasons after
its tours; New Zealand and Australia in the late 1930s and the 1950s.

A nation fields its side only with a starting fifteen of players placed at a position (step 2 below); one short of it
gives its place to the next that passes. The game generates the rest of its matchday 23 at its Test level (step 7): the
record lacks many old team lists, and before 1968/69 nobody could be replaced. Czechoslovakia and Poland in 1961/62 pass,
but World Rugby lists none of their players that season.

## The method

Every rating is computed ([computed-ratings.md](computed-ratings.md)), as the built-in season's are: a value from the
record, its rank within the position read off the built-in season's shape, and each nation moved toward its results.
`unionSeasonOf` builds season S from the snapshots of S, S−1 and S−2.

1. **A player's nation** is the fielded nation he played his latest Test for in the window (of two that season, the one he
   played more for). Players of a nation that does not field are left out.
2. **His position** is where he started most in the latest season of the window with a start at a known position, his
   Lions starts counted; another position he started at least twice in the window is his too (`PR/HK`). A player who only
   sat on the bench has no position and is left out.
3. **Selection**, per season: his starts, a replacement's listing at 0.35 (about the third of a game today's replacements
   play), a Lions Test as one more selection (the four nations' best, picked again), over his nation's Tests whose team
   lists are read, from his first Test of the window. Pooled over the window at 3, 2, 1.
4. **Tries**, per season: his tries (the Lions' too) a game he played, as a share of the season's tries a team a game
   between the candidate nations, so a try of the 1960s counts as much as one of the 2010s. Shrunk toward replacement
   level (the quarter with the least exposure) by the prior its season-to-season reliability gives.
5. **The value** blends the two within each position, each weighed by how well it held from one season to the next among
   the position's regulars (three appearances in each of the last two seasons; a half where fewer than eight are).
6. **The rating** is the value's rank within its position among every fielded nation's players, read off the built-in
   season's shape (`referenceFor`): the matchday places of all the fielded nations on its curve, 73 at the 5th percentile
   to 90 at the 95th, the rest on a line down from 71.5 to 60. Selection alone cannot tell New Zealand's first choice from
   Italy's, so every nation starts near the same level: the next step sets them apart.
7. **Each nation moved by its Tests.** Its target is the built-in season's eight best's mean strength (90.6, the game's
   strength of their matchday 23s) for the season's eight best, and below them its rating gap to them in points, ÷ the
   points of margin a point of strength is worth in the season's own match model (`perPointOf`). Each rating's gap from
   the field's mean counts at √ of its own reliability (the √r rule of [computed ratings](computed-ratings.md), nation by
   nation): the fielded ratings' true variance over it and the nation's own error. A nation of the usual error keeps the
   field's reliability; one of few or loosely linked Tests (Japan's or Argentina's of the early 1970s, three or so in the
   window, mostly against one touring side) is pulled toward the field rather than ranked by a close result or two. Before
   1960/61 a season's five to fifteen nations measure the true variance too loosely on their own: it is their spread less
   their errors averaged over the built seasons within three of it, none across a war (`fieldTruthOf`, `spreadSeasonsOf`).
   Measured season by season, 1921/22, 1928/29 to 1931/32, 1936/37 and 1938/39 had none (a few close results and tourists
   linked by one or two old Tests), and every nation of theirs played alike; pooled, Wales and England lead 1921/22 and
   Ireland trails, Wales leads 1930/31, South Africa 1938/39. Every player of the nation then
   moves by one whole number and its best by one more (`clubMoveOf`), until the side as the game fields it (generated
   players included where its own cannot fill a place) plays at its target. A place its own players cannot fill (a second
   hooker before replacements, a prop short) counts at that target in the stored strength the game generates them from,
   as the built-in season counts a side its Tests move, at most 99 (South Africa's of 1948/49, fifteen players placed
   and a target above 99, off one win over New Zealand).
8. **A player's goals** are the conversions and penalty goals he kicked in the window, his nation's and the Lions': the
   match model's kicker is the starter with the most.

## Rules by era

`rulesOf(year)` (src/sports/rugbyUnion.js) gives each season its day's points and replacements; `rulesIn` adds its scoring
(below). The built-in season plays today's rules exactly. The points' dates are all from History of rugby union,
Wikipedia, revision 1382132010, "Method of scoring and points".

| Seasons | Try | Drop goal | Goal from a mark | Replacements |
|---|---|---|---|---|
| 1893/94 to 1904/05 | 3 | 4 | 4 | none |
| 1905/06 to 1947/48 | 3 | 4 | 3 | none |
| 1948/49 to 1967/68 | 3 | 3 | 3 | none: the bench counts nothing |
| 1968/69 to 1970/71 | 3 | 3 | 3 | injuries only: a replacement plays a tenth of today's share |
| 1971/72 to 1991/92 | 4 | 3 | 3, abolished in 1977 | injuries only |
| 1992/93 to 1995/96 | 5 | 3 | — | injuries only |
| from 1996/97 | 5 | 3 | — | tactical, as today |

A conversion is two points and a penalty goal three throughout. A goal from a mark is counted at its day's points in a
season's real figures (`markPointsOf`) and played by the match model as a penalty goal: none of the Tests from 1900/01
holds more than a few. `rulesOf` refuses a season before 1893/94: a try was worth one point to 1890/91 and two in 1891/92
and 1892/93, less than a conversion, a game the model does not play, and no season or Test the seasons read is so old.
The field goal (a goal kicked from the ground in open play) was banned in 1905, before the first season. A Test level at full time was a draw, but the game decides every match, so a level earlier season
plays today's sudden-death extra time.

## Each season's scoring

The match model is tuned to today's game. Each earlier season's Tests between the nations it fields, whose team lists and
scorers World Rugby records (the seasons before joining a season with fewer than twelve), give its real figures a team a
game: tries, conversions a try, penalty goals (a goal from a mark among them), drop goals and points. `scoringOf` solves the
model's level on the season's own nations, every pairing at a neutral venue, until it scores as they did: the try rates'
scale, the penalty goals, the late drop goals' share of today's chances and, beyond them, open play's, and the conversion
rate set to the season's own. The nations' moves are made again at each solved level, twice, as the per-point worth of
strength depends on it. The table is `src/data/unionScoring.js`; the audit shows each season's real figures beside the
model's.

The season's real points agree with its scorers at the day's values in 99.3% of the 3,062 Tests the figures read (`agree`
in the audit; 87.7% in the season of least); a few records leave a score out. A penalty try has been seven points since
1 July 2017, its conversion awarded without a kick, and World Rugby records one as a try of no scorer at five: from that
day such a try counts as a try and its conversion (`PENALTY_TRY_SEVEN`, `scoresOf`). Every season's model scores within
1.7% of its real points.

## The map, the names and the theatres

- Northern Ireland plays in Ireland, as in the built-in season.
- A federation of the day holds its members' land when it fields (`territoryOf`, from men's football's list): the Soviet
  Union's to 1990/91, the CIS's in 1991/92, Czechoslovakia's to 1991/92, Yugoslavia's to 1990/91.
- The names of the day (src/data/namesOfTheDay.js) name them, West Germany to 1989/90, and Western Samoa to 1995/96 (Samoa
  from 4 July 1997, before the end of 1996/97), as in every sport.
- East Germany fields in the seasons it passes, on its shape of the day (to 1989/90).
- Germany before its division holds East Germany's land in the seasons to 1944/45 it fields (`territoryOf`, as tennis's
  1920s and 1930s do: [historic-maps.md](historic-maps.md#the-cups-states-of-19231959)), and plays as Germany; West
  Germany is named from 1949.
- The championship of the day is the European theatre (src/data/teams.js SCOPES, `years`): the **Home Nations**
  (England, Ireland, Scotland and Wales) to 1908/09 and from 1931/32 to 1938/39, the **Five Nations** (France with them)
  from 1909/10 to 1930/31 and from 1946/47 to 1998/99, the **Six Nations** from 1999/2000, when Italy joined (Six
  Nations Championship, Wikipedia, revision 1387930825). A setup that chose one plays the one of the season's day
  (`twins`, src/data/scopes.js).

## Before 1960/61

Added the same day, on the same request. World Rugby's record runs back to Scotland v England of March 1871, but until
1905/06 no Test joined a fifth nation to the four home ones: South Africa, New Zealand and Australia had met only the
Lions (rated, never fielded) and one another, so a season would field the four alone, and before 1893/94 a try was
worth less than a conversion ([Rules by era](#rules-by-era)). 1905/06 brought New Zealand's first tour of the British
Isles and France's first Test (1 January 1906, against it). The snapshots begin five seasons earlier, at 1900/01, for
the reach of its first seasons (`SNAPSHOT_FROM`). Every Test summary of a candidate nation from 1900/01 was read: 887
more of World Rugby's, through polite-fetch.

- **The wars.** The seasons of the two world wars are not built: 1914/15 to 1918/19 and 1939/40 to 1945/46, the years
  the championship was not held (`WAR_SEASONS`; Six Nations Championship, Wikipedia, revision 1387930825). Their few
  Tests stay in the snapshots: 1914/15's two (Australia v New Zealand, August 1914), 1939/40's two (Italy's against
  Romania and Germany, spring 1940) and 1945/46's seven Victory Internationals. World Rugby lists those last as Tests
  (France capped its, the home unions did not: 1945–46 Victory Internationals, Wikipedia, revision 1324434236), and they
  count in 1946/47's window as any season's Tests do; New Zealand's side in them was its army's. A reach never crosses a
  war, and neither does the pool of the field's true spread.
- **Who fields.** The rule is the one of every season (at most 16, within 2.5 sigma of the eight best, active, having met
  one of them or the Lions, a starting fifteen placed), with the reach back of [Who plays](#who-plays):

  | Seasons | Nations a season | Who |
  |---|---|---|
  | 1905/06 to 1913/14 | 6 to 9 | the home four; France from 1909/10, when it joined the championship (8–38 down to New Zealand in its first Test and 8–35 to England in its second, it is not within reach before); New Zealand, South Africa and Australia in their tours' seasons and the few after; the United States in 1912/13 and 1913/14, after Australia's and New Zealand's visits |
  | 1919/20 to 1923/24 | 5 or 6 | the Five Nations, and the United States of the 1920 and 1924 Olympic finals (1920/21, 1921/22, 1923/24). The southern nations, met by no side of the north since the war, sit out: the war ends a reach |
  | 1924/25 to 1938/39 | 7 to 9 | the Five Nations (France, out of the championship from 1931/32, reached by its own last Tests against the home four, those of 1930/31, until 1935/36), the southern nations, Germany in 1926/27, 1927/28 and 1933/34 to 1935/36, against France. In 1936/37 to 1938/39 France's last Tests against the home four are more than six seasons old: France and Germany, who met only each other, Italy and Romania, sit out |
  | 1946/47 to 1959/60 | 7 to 15 | the Five Nations and the southern three; Argentina from 1949/50, Fiji from 1951/52, Italy, Western Samoa in 1954/55 and 1955/56, Chile in 1952/53 (it met Ireland, and beat Brazil 68–0), Romania, Czechoslovakia, and in 1959/60 Spain, Poland and both Germanys |

  Sri Lanka (Ceylon), one loss to the Lions in 1950, passes the rule in 1950/51 but World Rugby lists none of its
  players: it does not field.
- **The team lists** are World Rugby's, and the old ones name places, not positions ([The source](#the-source)); they are
  placed by their order. 788 of the 874 Tests of 1900/01 to 1959/60 have both lists, 586 of the 589 between the eight
  founding nations.
- **The field's true spread** is pooled over the built seasons within three ([The method](#the-method), step 7).
- **The names, the land and the flags of the day.** Germany is Germany and holds East Germany's land to 1944/45; the
  championship of the day is the European theatre ([below](#the-map-the-names-and-the-theatres)). The flags are those
  of the day where src/data/flagsOfTheDay.js has them (the 48-star flag of the United States from 4 July 1912, South
  Africa's Red Ensigns, Italy's royal flag to 1946, Spain's of the day, Romania's of 1948), carried over from the men's
  tennis seasons of 1923–1959; the others fly today's: Ireland its tricolour throughout (the IRFU's side is the whole
  island's), Fiji its flag of 1970, and Germany today's, as tennis does, the game showing no flag of the Nazi state.

## The clubs, 2021/22 to 2024/25

RugbyPass's match centre, the built-in season's source ([rugby-union.md](rugby-union.md#the-source)), holds team sheets
and match stats from 2021/22: its Premiership pages of 2020/21 and 2017/18 carry the score alone (no player, empty stats),
and its Top 14's and URC's season lists begin in 2021/22. So the four seasons from 2021/22 to 2024/25 field their clubs
beside their nations, in the same file (`ru-2022` to `ru-2025`); every earlier one has nations only.

- **The download.** `node scripts/sync-rugby-union.mjs --earlier --fetch`, on 2026-12-11, its robots.txt read again that
  day (ClaudeBot and anthropic-ai `Allow: /`; no Cloudflare challenge met, which would have stopped the run): every game of
  the same competitions as the built-in season's, 2021/22 to 2024/25, 3,339 games, 1,607 of them not already cached for the
  built-in season (1,636 requests that day with the probes, every one answered 200). The snapshot, `scripts/data/rugby-union-2021-25.json` (1.1 MB, committed), has the built-in's shape,
  its players those who took the field for a club of the three leagues in any of the four seasons (3,099).
- **A season's clubs** are those of its three leagues that played at least half its league's median of games
  (`leagueClubsOf`): Wasps and Worcester, who went into administration in September and October 2022, are 2021/22's and not 2022/23's,
  whose few games of theirs still count among the results. 2021/22 has 39 European clubs (the Premiership's thirteen),
  2022/23 37 (London Irish's last), 2023/24 and 2024/25 36. The Top 14's of the day: Biarritz in 2021/22, Bayonne from
  2022/23, Brive to 2022/23, Oyonnax in 2023/24, Vannes in 2024/25. The URC's four South African sides play their
  league's games, but on no map, as in the built-in season.
- **Their names and grounds of the day.** The clubs gone since 2025/26 have specs of their own
  (`scripts/data/rugby-union-clubs.json` `earlier.clubs`: Wasps, Worcester Warriors, London Irish, Biarritz Olympique, CA
  Brive, Oyonnax Rugby, RC Vannes, their grounds placed from Wikipedia), and a club renamed since its earlier name
  (`earlier.names`: Newcastle Falcons to 2024/25, the Red Bulls' id kept). A club's ground is the one it played most of its
  league's home games at that season by RugbyPass's fixtures, a sponsor's name for it the same place; where that is not
  its ground of 2025/26 it is placed by hand (`earlier.grounds`): the Ospreys at the Swansea.com Stadium to 2024/25 (Brewery
  Field, Bridgend, from 2025/26), Leinster at the RDS Arena to 2023/24 (RugbyPass's "Laya Arena"; the Aviva Stadium in
  2024/25, as in 2025/26).
- **The ratings** are the built-in season's method on the season's own window (`clubSeasonOf`): the season and the two
  before that the snapshot holds, at 3, 2 and 1, so 2022/23's has two seasons and 2021/22's itself alone. Each player's
  share of his club's minutes, his Test minutes and his production a game, blended by how well each held from one season
  to the next (2021/22, whose window holds no season before it, at 2022/23's reliabilities, read between the two), ranked
  within his position among the three leagues' players onto the built-in season's shape, and each club moved toward its
  season's results (its league's and the European cups' games, a Simple Rating System) at the season's points of margin a
  point of strength. A player who played most for a Super Rugby or League One club that season is left out: those leagues
  field no clubs here, and the seasons' nations stay World Rugby's ([The method](#the-method)), so a player can rate a
  point or two differently for his club and his country, as in the built-in season.
- **Each season's scoring.** The clubs play at their own three leagues' figures, not their Tests': a team a game, the
  Premiership's, the Top 14's and the URC's tries, conversions a try, penalty goals and drop goals (`realFigures`), solved
  on the season's clubs paired within their leagues as `scoringOf` solves the nations', the clubs moved again at the solved
  scoring, twice. The table is `src/data/unionClubScoring.js`; `rulesIn(id, year, { clubs: true })` reads it, and
  `rugbyUnionIn` picks it for a season's clubs (`layer` 'clubs'). Each season's model scores within 1.3% of its
  leagues' points: 23.9 a team a game in 2021/22, 24.9, 24.4, then 25.6 in 2024/25 (2.84 tries to 3.29).
- **The maps.** Each season's clubs play on a map of Europe of their own, `rugbyeurope2022` to `rugbyeurope2025` (the
  season's end year; `seasons: ['ru-2022']`), drawn as the built-in season's is, each club at its ground of the day
  (`build-europe-maps.mjs` `rugbyUnionSeasonFields`). The setup offers it, with the NRL's map of the built-in season beside
  it on Rugby's card, once Clubs and the season are chosen.
- **Their crests of the day** (`scripts/data/crest-eras.json`, docs/design/period-marks.md "Rugby union's clubs"):
  thirteen period crests, from English and French Wikipedia's file pages and dated galleries. The seven gone clubs wear
  theirs; Newcastle Falcons the Falcons' crest to 2024/25; the Dragons their crest of 2017 in 2021/22, Northampton theirs
  of the 1950s to 2023/24, Zebre their logos of 2020 and 2022 in 2021/22 and 2022/23, and Bordeaux-Bègles their starred
  crest in 2024/25. The crest census (`scripts/lib/crest-census.mjs`) reads union's season files and years, so
  `scripts/club-crests.test.mjs` holds every club of these seasons to a crest.

## Known limits

- Selection measures a player within his nation: it cannot tell a great side's regular from a weak side's, and so every
  nation is set apart by its results alone (step 7). Two players of a season's best side rate alike however they compare.
- Tries are the only production the record holds; a prop's or a lock's value is his selection.
- Old team lists are missing for many Tests outside the eight founding nations (Romania's, Argentina's and the Pacific's in
  the 1960s and 1970s), so a nation's players there are those of the Tests that were recorded. A nation short of a starting
  fifteen does not field; one short of a matchday 23 fields generated players in the places left, at its Test level.
- South Africa fields in no season without a Test of its own in it or the one before: 1978/79, and 1985/86 to 1991/92,
  its isolation. In 1979/80 its only Tests in the window were the 1980 Lions' (it won three of four), so it fields at what so
  few results can say (its rating's reliability 0.2), near the field's middle.
- Who plays is a rule, not a history: the World Cup's invited sides of 1987 are not the list, and in the mid-1980s FIRA's
  Tunisia and Morocco, as close to the best as Fiji or Japan then, can take places those would have had.
- A player's name is World Rugby's spelling, its whitespace single spaces, and a jersey number World Rugby tells two of one
  name apart by spelled out ("Justinski (number eight)", beside "Justinski (lock)"); a second of one name in one squad is
  told apart by his position ("John Bevan (fly-half)", Wales's two of 1974/75), as the game keeps a squad's names apart.
- Old records name some players by surname alone (Poland's, Morocco's, Spain's of the 1970s and 1980s).
- Before 1960/61 a nation's place rests on few Tests: a touring side met each home nation once every few years, and a
  season of close Five Nations results and tourists linked by an old Test or two (1928/29 to 1931/32, 1936/37 to 1938/39)
  plays its nations within five to eight points of one another. France sits out 1936/37 to 1938/39, its Tests of them
  all against Germany, Italy and Romania, linked to no other side. The southern nations sit out 1919/20 to 1923/24, met by no side of the north since
  the war. South Africa flies the Red Ensign of 1912 in its seasons before it (1906/07, 1907/08 and 1910/11), the first two before the
  Union; the shapes are the map of
  1990 and before (no colonies, Alsace-Lorraine French throughout).
- Before 1960/61 the bench counts nothing (no replacements), and a nation short of a full matchday 23 fields generated
  players at its Test level, as in the 1960s.
- Clubs go back to 2021/22 only, where RugbyPass's team sheets begin; 2021/22's ratings hold one season of evidence, at
  2022/23's reliabilities.
- A crest is dated by the file pages and galleries that show it; a logo first seen after 30 June does not reach back, so a
  club whose new crest came that summer wears its old one in the season before (the Dragons', Northampton's, Zebre's).
- Super Rugby's and League One's clubs of these seasons are not played, as in the built-in season.

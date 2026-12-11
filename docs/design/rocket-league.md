# Rocket League

Status: implemented 2026-11-14; its earlier seasons, every year from 2016 to 2025, on 2026-11-15; each region's newcomers
at that region's level, fitted at once with every player (below, "Regions"), 2026-11-21; its clubs, 2026-12-11 ("Clubs").
The first esport and the tenth sport: Rocket League, as the RLCS plays its playoffs. Two nations'
teams of three meet in a series, best of seven; each game is five minutes, and a game level at the
end goes to sudden-death overtime. Nations on the world map, and clubs on a world map of their own
("Clubs"). Everything outside the
match (territory, the draw, targeting, conquest, signings, saves) is the game's own, unchanged.

The player chose (2026-11-13): ratings built from Liquipedia's results; the export made by hand
in a browser (Liquipedia shuts the project's fetcher out, below); nations first, the orgs later;
a tile of its own beside the nine sports; best of seven. Then (2026-11-15): the rosters of every
year since the game began ("Earlier seasons", below), a fourth export and a fifth for the players
those years rate with no country, and each year at its own scoring.

## The Liquipedia export

Liquipedia's robots.txt shuts Anthropic's crawlers out of the whole site (`User-agent: ClaudeBot`,
`User-agent: Claude-Web`: `Disallow: /`) and every crawler out of `/rocketleague/api.php` and
`/rocketleague/index.php`; `api.liquipedia.net` (LiquipediaDB) answers `Disallow: /` to every
crawler. The project's fetcher obeys both (`scripts/lib/polite-fetch.mjs`, README "Network
requests"), so no script fetches anything from Liquipedia, and nothing here works around that:
the pages are saved by a person, in a browser, with the wiki's own export.

1. Open <https://liquipedia.net/rocketleague/Special:Export>.
2. Under "Add pages from category", add the tier categories every event page lists at its foot:
   `S-Tier Tournaments`, then `A-Tier Tournaments`.
3. Keep "Include only the current revision, not the full history" and "Save as file" ticked;
   leave "Include templates" unticked. Export.
4. Save the `.xml` into `data-src/liquipedia/` (ignored by git), under any name ending `.xml`.
5. `npm run sync:rocket-league`. It reads every `.xml` there and fetches nothing, and writes
   `data-src/liquipedia/next-export.txt`: the stage pages the exports' events link to but lack (a
   major's Swiss groups, the national cups' group stages), the newest first, then the pages of
   the players rated today or at an earlier season's end whom it has no nation for (a team card
   often leaves the flag out, and the wiki then reads the player's own page, `Infobox player`'s
   `country`), the best first, each under every spelling of him; a title an export already holds
   is left out. Paste the list into the same page's "Add pages manually" box for another file,
   save it beside the others, and run the sync again.
6. `npm run build-rocket-league` writes the nations from the snapshot, and
   `npm run build:rocket-league-seasons` the earlier seasons from theirs.

The first export, of 2026-11-14, held 1,135 pages: 935 3v3 events of S- and A-Tier (125 school
leagues left out) with 18,365 series and 74,770 games from 2015-09-10 to 2026-11-13. The second,
the same day, held 428 pages of its list's 438 titles (325 stage pages, then the players'), the
third, that night, 65 of its 76 (14 stage pages and all 51 players' titles), the fourth, the next
morning, 327 of its 348 (135 of 149 stage pages, back to 2016, and 192 of the 199 titles of the
players the earlier seasons rated with no country), and the fifth 35 of its 56 (players' pages,
six of them redirects: Laxxiin is New Zealand's Laxin): the five make 1,009 events, 22,854 series
and 90,966 games. The players' own pages leave none of today's rated players with no country,
where the first export alone left 102 and the first two 32, and at most 4 of an earlier season's,
where the first three left up to 95. The list the fifth leaves holds 22 titles: the 14 stage
pages and 6 players' pages the wiki does not have, and the 2 pages its redirects point to.

What the reader expects was checked against Liquipedia's own modules, which are open source
(github.com/Liquipedia/Lua-Modules, read through GitHub's API and raw.githubusercontent.com,
neither of which has a robots.txt), and then against the export itself: Rocket League's Match2
input (`score1`, `score2`, `ot`, `otlength` a game; `walkover`, `winner` a series; W, FF, L and DQ
for forfeits; no `bestof`, which the winner's games give), its legacy team card (`p1`–`p3` start,
`pNflag_o` before `pNflag`, `sub4`… flagged as `p4flag`…, `ex`… former players, `c`… coaches) and
TeamParticipants' `{{Opponent|team|players={{Persons|{{Person|name}}…}}}}`, which names no flags.

Liquipedia's content is CC BY-SA 3.0. The game credits it in the setup (the Season note) and
the README, the snapshot and the nations derived from it are shared under the same licence, and
each player's source links his Liquipedia page.

## Reading the export

`scripts/lib/liquipedia.mjs` reads the wikitext: each event's `Infobox league` (tier, mode, dates,
region, LAN or online, the host country), its teams and its series. `scripts/lib/rocket-league.mjs`
turns them into what the ratings play:

- **Events.** 3v3 events of S-, A- and B-Tier, a school's league (Collegiate Rocket League:
  `liquipediatiertype` School) left out, its players being a pool apart. An event with no region
  is international (majors, the world championship, the Esports World Cup, the national cups).
  The RLCS of 2021-22 split Asia-Pacific into North and South: both read as APAC (until
  2026-11-21 they read as no region, about 5,000 games).
- **Teams.** A series names its teams by the wiki's team templates ("nip", "kc", "flcn",
  "Genesis (South American Team)"), its event's rosters by name ("Ninjas in Pyjamas"): the
  templates are not in the export, so a template meets its event's roster by its name without a
  disambiguation or region tag, else as the one roster it abbreviates best (initials, the start of
  the name, its letters in order). Failing both, the same team's roster at an event within four
  months stands in; else the series is left out (104 of the last two years', 94 of them in the
  RLCS opens, whose pages list no roster for many of their teams).
- **Players.** A player is his page (`pNlink`) or his name. One player is spelt many ways across
  ten years of rosters ("Atow." on his clubs' cards, "Atow" on Belgium's; "AcroniK", "AcroniK.",
  "Acronic"), so spellings that differ only in case and punctuation fold into the one the rosters
  use most, unless their nations clash; a page the wiki disambiguates ("Dead (Israeli Player)")
  never meets a namesake, and a redirect page in an export is followed (Scrzbbles, who renamed
himself zach, is one player). 828 spellings folded.
  Two of a nation's five who still go by one name are each shown by his page ("Abdullah" and
  "Abdullahrll" for Oman, not two Abdullahs).
- **Nations.** A player plays for the nation he last played for in a national-team event (the
  FIFAe World Cup and the Esports Nations Cup, and their regionals: 611 players), as rugby
  league takes a Test side before a birthplace; else the country flag his cards file him under
  most often; else his page's country. Liquipedia's own flag codes count (England "uken",
  Scotland "uksc", Wales "ukwa"; Réunion and Guadeloupe for France, Curaçao for the Netherlands),
  its region flags ("usca", "north america", "eu", "mena") name no nation, and a country off the
  map (Singapore, Malta, Hong Kong) fields none. Great Britain plays as one, as in tennis.

## Ratings

Every series in date order, game by game, as an Elo of players: a team plays at the mean of its
three starters' Elo, the winner of a game takes K × (1 − E) from the loser, and each player moves
by his team's amount. A player's K shrinks with his games: 320 / (games + 5)^0.4, never below 8.
The regions meet only at the majors and the world championship, too rarely for Elo alone to bring
a whole region's players to its level, so a newcomer starts at his region's level (below,
"Regions").

K was chosen by scoring the exports' last 180 days (2,462 games), each game before it was
played (`npm run sync:rocket-league -- --tune`). Re-run on 2026-11-21 with the regions' levels
(fitted on the games before those days): log loss 0.5924 at K 110, 0.5815 at 180, 0.5774 at
240, 0.5759 at 320, 0.5771 at 400, 0.5809 at 500; without the levels 0.5828 at 320 (0.6151
between two regions' sides, 0.5846 with them). At 320 the predictions are calibrated: games it
gave 75% went 78%, 84% went 85%, 94.9% went 92.7%.

A player is rated once he has 20 games behind him and has played within a year of the export's
last game: 817 of 4,903. On the game's scale a rating is Elo / 25 − 2: a rating point is 25 Elo
points, as in tennis, so the match model plays Elo's own odds; a European newcomer, at 1,500, is
58, and the best players, dralii (Morocco, 2,333) and zach (United States), are 91. Each nation
names its five best; it needs three for a team, so a nation with fewer fields none and its land
stays neutral. 57 nations field a team, from the United States (87.7: zach, Firstkiller, Chronic),
France (85) and Saudi Arabia (85) down to Ghana (34).
Rocket League offers every nation theatre, the Elite 32 included.

## Regions

Changed 2026-11-21, at the user's request: "just because one team is a national or a country a
continental champion they might still be quite weak in comparison to other areas".

**Measured.** Each game between two regions' sides (a side is a region's when two of its three
call it home), scored before it was played, each region's offset fitted by maximum likelihood
against Europe's (± one standard error; 25 Elo is a rating point), each year with the starts
fitted on the games before it. Before: the code as it was (the old reading and the old starts,
below); after: the regions' levels.

| Region | Five years to 2026-11-14: games | before | after | Last three years: games | before | after |
| --- | --- | --- | --- | --- | --- | --- |
| North America | 2,504 | −8 ± 8 | −5 ± 8 | 1,332 | +4 ± 11 | +3 ± 11 |
| MENA | 1,521 | +14 ± 11 | +25 ± 11 | 1,179 | +11 ± 12 | +22 ± 12 |
| South America | 1,388 | −6 ± 11 | +16 ± 11 | 616 | −8 ± 16 | +5 ± 16 |
| Asia-Pacific | 645 | −161 ± 18 | −34 ± 18 | 543 | −99 ± 19 | +9 ± 20 |
| Oceania | 598 | −60 ± 18 | −4 ± 18 | 368 | −22 ± 23 | +13 ± 23 |
| Sub-Saharan Africa | 589 | −87 ± 19 | −51 ± 19 | 458 | −38 ± 21 | −16 ± 21 |

A negative offset is a region its ratings overrate: Asia-Pacific's sides lost 6.4 points' worth
more than their ratings said. Log loss over the five years (61,492 games, 5,381 between two
regions): 0.6236 → 0.6202 (all), 0.6236 → 0.6218 (within a region), 0.6240 → 0.6031 (between
two); over the last three (28,869, 3,499): 0.6038 → 0.6011, 0.6069 → 0.6052, 0.5815 → 0.5712.

**Why the old starts missed.** Each region's start was moved by its sides' mean surprise at the
international events (won − expected), eight times, by 0.6 of it. Two things kept it from the
truth. Most of those games were between two sides of one region: the RLCS 2021-22's Asia-Pacific
North and South read as no region, and so did the national leagues (the Saudi eLeague, Gfinity's
UK and Australian series, RL Oceania): of Asia-Pacific's 9,157 sides at "international" games
only 576 met another region's, so its surprise read +0.002 where its games against the others
said −0.175, and its start stayed at 1,507. And eight damped passes stopped short: Europe's and
North America's starts were still rising 8 to 10 a pass, Sub-Saharan Africa's falling 20 to 30.

**What changed.** A newcomer starts at his region's level. His region is the RLCS region whose
events he has played most games in, else his nation's (`regionOfNation` in
scripts/lib/rocket-league.mjs: its confederation's, Australia with Oceania, the Arab states and
Iran with MENA). Each region's level is fitted at once with every player's own strength, as
League of Legends' circuits are (`regionLevels` in scripts/lib/liquipedia-elo.mjs, after
`circuitLevels`): a player plays at his region's level plus his own offset (a normal prior of
spread 250 Elo), a region's level has a prior of 150 Elo about the players' mean, and every game
counts for what it says, wherever the two regions met. The levels are then moved together so that
Europe's is 1,500, as every newcomer's once was, so the rating formula is unchanged. On every
game of the record: Europe 1,500, North America 1,487, MENA 1,405, South America 1,298, Oceania
1,240, Asia-Pacific 1,012, Sub-Saharan Africa 984 (a newcomer of no known region: the players'
mean, 1,279).

The level prior is for a region a handful of games place. Without it, the levels fitted before
November 2021 put MENA at 541 and Sub-Saharan Africa at 488, from a few lopsided games, and
MENA's sides then beat their ratings by 285 ± 33 Elo in the year after; with it, by 64 ± 30. The
two spreads were chosen on the five years above. Between two regions: no level prior 0.6134;
levels' spread 100, 150 and 250 (offsets' 250) 0.6038, 0.6031 and 0.6042; offsets' spread 150 and
400 (levels' 150) 0.6041 and 0.6027, the latter 0.0002 worse within a region.

**The nations.** Against the best, the United States, before → after: Japan −14.4 → −24.7
(79.3 → 63), Pakistan −20.4 → −31.4, India −25.7 → −36.0, Malaysia −23.7 → −30.4, South Africa
−24.4 → −27.7 (69.3 → 60), Ghana −45.0 → −53.7, New Zealand −23.0 → −26.0, Australia −13.0 →
−14.7 (80.7 → 73), Brazil −7.4 → −8.4, Saudi Arabia −3.0 → −2.7, France −2.4 → −2.7. Finland
and Ireland fall with Asia-Pacific (−7.7 and −3.7): their best play in its teams (Jungle Juicers,
KINOTROPE gaming). Every rating fell, the best player's 98 → 91: Europe's newcomers start at
1,500 as before, and Europe's and North America's best no longer gain from beating sides their
ratings overrated.

**Still there.** Sub-Saharan Africa's sides lost more than their ratings said in the last year
(−213 ± 57 over 125 games), after doing as they said the two years before (−2 and +36). MENA's
are about a point underrated over the five years (+25 ± 11).

**A correction on top, tested and not adopted (2026-11-21).** Each player's rating plus his
region's offset, fitted only on the games between two regions before each held-out year (maximum
likelihood, a normal prior of 25, 50 or 100 Elo, or the prior empirical Bayes gives; on every
earlier game, or on the year before only), held fixed through the year. The rule, set before the
run: adopt it if the games between regions do better, those within a region no worse than the
bootstrap error of the difference (series as clusters), and no region's offset ends beyond two
errors the other way. Over the five years every version did worse between two regions (0.6031
without it): every earlier game +0.0006 ± 0.0003, +0.0012 ± 0.0005 and +0.0025 ± 0.0008 at 25,
50 and 100; the year before +0.0002, +0.0007 and +0.0022. Empirical Bayes found the offsets'
spread inside their noise and fitted none. The earlier seasons, each frozen with offsets fitted on
the games to its own last day, did better over the next six months (−0.0005 ± 0.0004 to −0.0009
± 0.0006), all of it 2021's season on 2022's first half (the other seasons together +0.00005 to
+0.0001), and worse
over the next twelve (+0.0011 ± 0.0004 to +0.0014 ± 0.0007), so the seasons keep the levels alone
too. What the levels leave changes from year to year: Sub-Saharan Africa −222, −185, −2, +36 and
−213 over the five years; MENA +64, +18, +28, +34, −9. Fitted on the whole record it would have
moved Sub-Saharan Africa by −2.6 points, Asia-Pacific −1.1 and MENA −0.5, the wrong way for
MENA.

## The match

`src/sports/rocketLeague.js`. A team plays at its three best players' mean, tactics and upsets
included, and wins each game with Elo's own odds for the gap (`gameOdds`). One match-day form
draw for the series moves every game's gap.

A game is played in ten thirty-second slices. Its goals are Poisson draws at rates split
between the two sides (`gameRates`) so that the game, played slice by slice with its late game
and overtime, is the favourite's with exactly Elo's chance: the goals follow the ratings and
the winner is Elo's. In the last minute a side a goal down pushes up and the leader sits back;
level, both sides go for the winner. Level after five minutes, the first goal of overtime wins
it. Any of the three can score, the better player more often.

On the clock each game has twelve units: its ten slices and two for its overtime. The shortest
series (4–0) fills 48 units, and each further game extends it as overtime periods do in other
sports. The events are each goal (`pts` 0, the score counts games) and each game's end (`pts`
1), named for the goal that won it; an overtime goal shows its time ("+1:12"). The live chart
(`kind: 'series'` in `src/engine/winProbability.js`) is exact: the game in play from its slice and
margin, then the games left, over the form nodes weighed by the games already won.

## Calibration

Fitted to the exports' games of the three years to 2026-11-13 whose six players had each played
20 games before, as every rated player has: 21,156 with their goals (scoring has been steady
since 2022: 4.16–4.32 goals a game, 17.9–20.9% to overtime). A newcomer's games are left out, as
his Elo has not yet found his level and they are more lopsided than their odds say: the window's
other 7,712 scored 4.93 goals a game, 12.5% to overtime. Each game is played through the model at
its own pre-game Elo odds, so the real mix of matchups is the model's:

| | Model | Real |
| --- | --- | --- |
| Goals a game | 4.23 | 4.26 |
| Games to overtime | 19.8% | 19.6% |
| Won by one / two / three or more | 51.7% / 22.1% / 26.2% | 52.1% / 21.7% / 26.2% |

That takes 3.8 goals in five minutes between equals and the last minute's play: the side a goal
down scores at 1.4 times its rate, the leader at 0.9, both at 1.1 when level. Without it the same
goals give 18.1% overtime and 50.3% won by one. Overtime's goal came after 95 seconds on average
(median 64, sudden death's exponential wait), slower than regulation's pace (79 seconds): the
model times it at 0.83 of that pace.

Series are less predictable than their games. In the same years' 1,118 best-of-sevens with a
favourite, its odds 0.685 a game before the first, the favourite won 79.0%, where independent
games at those odds would win 81.3%; it swept 27.5% (25.5%), the underdog 3.1% (1.7%). The
scorelines of all 1,205 are likeliest with match-day form of 4.5 rating points (112 Elo) at
Balanced, which gives 76.6%, 27.6% and 3.4% (the favourite's share alone would ask for 3); the
best-of-fives ask for more (6: the favourite won 74.7% of 3,431). Form grows with the square of
the drama, as in every sport, so Wild swings Rocket League hardest of all.

The harness (`npm run simulation:realism`) plays the sixteen strongest nations twice a season
(re-run 2026-11-21, the regions' levels on): 4.22 goals a game, 19.7% to overtime, best of seven
won 4–0 / 4–1 / 4–2 / 4–3 30.7% / 29.4% / 22.4% / 17.5% (real 30.4% / 26.7% / 22.9% / 20.0%), the
favourite 78.0% (74.5% before: the levels spread the sixteen wider).

**No home advantage.** At the exports' LANs, 1,933 games had one side of the host nation (two of
its three players); those sides did as Elo expected, within the error (+2.9 ± 7.5 Elo; +11.8 ±
7.6 before the regions' levels, and the first export alone gave +6.1 ± 8.3). So Rocket League offers no
Home advantage rule: the setup leaves it out, as tennis leaves out Computer signings, and a home
venue changes nothing. Computer signings is left out too, as in tennis: any player plays any place,
so the best-rated player is always the one who most improves a lineup (checked over every pair of
the 57 nations).

## Earlier seasons

Every year from 2016 to 2025 is a season of its own (`rl-2016` to `rl-2025`, chosen under Season
in setup): its players as the Elo of Liquipedia's results stood on its last day. The sync runs the
same Elo over the games up to 31 December only (`playersAsOf`), each newcomer at his region's
level as those games alone measure it (since 2026-11-21: the season's own levels, its snapshot's
`starts` and its file's `source.conversion`; no later year's result), and keeps who was rated then by
today's rules, 20 games behind him and one within the year; each nation names its five best and
plays its three best, as today. A player plays for the nation the whole record gives him (his
national-team events, his flags, his page), whichever year it is: a country is a person's, and the
record's national-team events are recent. His team is the one he played for that December.

The record begins on 2015-09-10, with 35 games that year: nobody has twenty games by its end, so
2016 is the first season. 2016 and 2017 say they are rough, a rating then resting on a year or two
of games.

| Season | Rated | Nations | Strongest | Real games | Goals a game | Rate | Overtime, model (real) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2016 (rough) | 71 | 9 | United States 67.7, Great Britain 67, Netherlands 66.3 | 516 | 4.34 | 3.97 | 20.5% (18.0%) |
| 2017 (rough) | 142 | 11 | Netherlands 73, France 70.7, United States 70 | 886 | 3.96 | 3.60 | 22.0% (14.4%) |
| 2018 | 185 | 13 | United States 73, Netherlands 72, France 70.3 | 1,631 | 4.07 | 3.69 | 21.4% (19.7%) |
| 2019 | 375 | 18 | United States 78.7, France 74.7, Great Britain 74 | 3,168 | 3.86 | 3.50 | 22.4% (20.1%) |
| 2020 | 575 | 24 | United States 77.7, France 76.3, Spain 76 | 5,413 | 3.90 | 3.52 | 21.8% (21.0%) |
| 2021 | 758 | 29 | Great Britain 78, United States 77, Saudi Arabia 76 | 8,607 | 4.00 | 3.62 | 21.4% (20.9%) |
| 2022 | 1,061 | 30 | United States 81, Great Britain 80.3, France 77.3 | 14,619 | 4.21 | 3.81 | 20.7% (19.0%) |
| 2023 | 863 | 33 | France 85, Great Britain 81.3, Brazil 80.7 | 9,147 | 4.22 | 3.82 | 20.5% (17.9%) |
| 2024 | 619 | 27 | France 85, Saudi Arabia 82.3, United States 82 | 5,962 | 4.28 | 3.85 | 19.6% (20.0%) |
| 2025 | 851 | 50 | United States 88.7, France 87, Saudi Arabia 85.3 | 9,044 | 4.32 | 3.87 | 19.3% (18.5%) |

The early years are thin, as the S-, A- and B-Tier events of their time were: North America,
Europe and Oceania, nine nations in 2016 and thirteen by 2018. The fourth export's stage pages
filled 2020 most: 5,413 games between seasoned players where the first three exports held 2,031,
and 575 rated where they rated 425. 2021's rise to 29 is the RLCS's new regions (Saudi Arabia
third), and 2025's to 50 the national-team events, which brought many smaller nations' players
into the record.

**Each season's regions, held out** (2026-11-21). Each season's ratings frozen as its file keeps
them, scored on the next six months' games between two regions' sides whose six players it rates
(2,201 games over the ten seasons): log loss 0.6989 with the old starts (fitted on the whole
record), 0.6727 with each season's own levels; against Europe, Asia-Pacific −326 ± 40 → −26 ± 38,
Sub-Saharan Africa −160 ± 78 → −20 ± 77, Oceania −46 ± 31 → +8 ± 31, MENA −16 ± 19 → −1 ± 19,
South America +3 ± 19 → +20 ± 19, North America +14 ± 12 → +24 ± 12. Over the next twelve months
(4,319 games) every season does better (0.7043 → 0.6786), but the end of 2021 still overrates the
regions that first met the world in 2022 (Asia-Pacific −466 ± 132 and Sub-Saharan Africa −689 ±
128 on 2022's games, the old starts −799 and −704): nothing to the end of 2021 showed it. Saudi
Arabia led 2021 before (89.3) on the old starts, fitted on the whole record, MENA's later years
among them; MENA's level to the end of 2021 is 1,146 and climbs every year after, to 1,392 by 2025.

**Each year's scoring.** A season plays its own year's goal rate: the rate between equals that
brings the year's real games between seasoned players (all six with 20 games behind them), each
played through the model at its own pre-game Elo odds, to the goals they scored. The build solves
it (`gameMeans`) into `src/data/rocketLeagueScoring.js`, and `rocketLeagueIn` plays it; the late game
and overtime's pace are today's. 2019 and 2020 scored least, 3.86 and 3.90 goals a game, at rates
of 3.50 and 3.52; 2022 to 2025 are within 0.1 of today's 3.8. Who wins a game is Elo's at any rate,
so the same draws give the same games in any season and only their goals differ, and the live chart
plays the game in play at the season's rate. The model sends one or two points more of most years'
games to overtime than went; 2017's 14.4% stands out beside every other year's 18–21%, perhaps
overtimes the older pages leave unmarked.

`npm run build:rocket-league-seasons` writes each season's file (`public/rocket-league/rl-<year>.json`,
format 1, kind `rl`), `public/rocket-league/ATTRIBUTION.txt` (Liquipedia, CC BY-SA 3.0), the listing
`src/data/rocketLeagueSeasons.js`, the scoring table and `docs/design/rocket-league-seasons-audit.json`
(each season's nations, who is left out, its real games and the model's), from the sync's
`scripts/data/rocket-league-seasons/<year>.json`; `--check` compares them byte for byte.

## Clubs

Added 2026-12-11, on the user's "complete the history of rocket league clubs and national teams as much
as possible, while not adding pointless small teams". Rocket League's clubs are its organisations
(docs/design/esports-clubs.md, the rules every esport shares): Falcons, Karmine Corp, Spacestation,
Vitality… in the built-in season; G2, Cloud9, Dignitas, Renault Vitality, NRG, BDS, Furia… back through
the years, each on the world map of its own season (`rl` for the built-in season, `rl2017` to
`rl2025`), on land in its org's home country.

**Who is a club.** A season's clubs are the organisations whose rosters played ten games or more of its
S- and A-Tier events (the RLCS, its majors and Worlds; since 2021 its regional events are A-Tier), at
events the wiki calls no qualifier, showmatch or weekly cup (`clubsFor`, scripts/lib/rocket-league.mjs,
on scripts/lib/liquipedia-clubs.mjs). Of those, the strongest 32 whose org has a home are the clubs; the
sync keeps the strongest 64 (`scripts/data/rocket-league-clubs/<year>.json`), so a home added later
lets a club in without a new export. A season with fewer than eight has none: 2016, whose four orgs with
a home are too few, stays nations only. The built-in season's clubs are those of the year to the
export's last day.

**Not the small teams.** A team of players no org signed (Kaydop Corp, Mate y Tapa, Take 3, The
Ultimates…) is no club, however well it played: it has no org and no home, and its players play for
nobody that season. Nor is an org with no recorded base anywhere (Gale Force, Mock-It, Geekay, Wildcard,
NOVO…): the build lists those it passed over. Academies and second divisions are the org's one club, the
division that played most at the top tier.

**Who plays for one.** Each rated player plays for the club he settled at: the one he played most games
for in his last ninety days of club games of the year. A club names the five rated players who played
most for it, the best first, and plays its three best, as a nation does; its strength is their mean.
Renames and sponsors are one org (`CLUB_ALIASES`): Renault Vitality and Team Vitality, Gentle Mates
Alpine and Gentle Mates, Gen.G Mobil1 Racing and Gen.G, Orlando Pirates Exdee and Orlando Pirates. The
Legacy eSports of Oceania (2017–18) is not Brazil's Legacy. A club's code is its scoreboard tag where
it has one (`seasonCodes`). A club plays in the region it played most of its regional games in.

**Where it stands.** At its org's home (scripts/data/esports-org-homes.json, shared by the esports):
its city where a Wikipedia article (in any language) names one (FUT in Istanbul from the Turkish, Giants
in Málaga from the Spanish), else its country's capital, and its line says so; a football or rugby
league club's team stands at the club (Manchester City, PSG, FC Barcelona, Canterbury-Bankstown
Bulldogs). An org with no recorded base anywhere whose Rocket League players were of one country stands
at that country's capital by its own players' games (`bySport`): Method and Reason in the Netherlands,
Red Reserve in England, Ghost Gaming in the United States, and Team Secret in England to 2018 and in
Brazil since its South American team (its Valorant team's line is Manila).

| Season | Clubs | Strongest |
| --- | --- | --- |
| 2016 | none (4 with a home) | |
| 2017 | 17 | G2 Esports, Reason Gaming, Cloud9 |
| 2018 | 24 | Cloud9, Dignitas, NRG Esports |
| 2019 | 19 | NRG Esports, Dignitas, Spacestation Gaming |
| 2020 | 18 | Team Queso, Team Vitality, Spacestation Gaming |
| 2021 | 29 | NRG, Dignitas, G2 Esports |
| 2022 | 28 | Gen.G Mobil1 Racing, Karmine Corp, Team Liquid |
| 2023 | 23 | Team BDS, Team Vitality, Moist Esports |
| 2024 | 25 | Team BDS, Team Falcons, Karmine Corp |
| 2025 | 15 | NRG, Karmine Corp, Twisted Minds |
| 2026 (built-in) | 18 | Team Falcons, Karmine Corp, Spacestation Gaming |

## Known limits

- Clubs need an org with a recorded base: some strong real orgs have none anywhere the project may read
  (Gale Force, Mock-It, Geekay, R8, Wildcard, NOVO, ROC, ZNTRX…), so 2025 fields 15 clubs and 2016 none.
  Wikidata (by QLever) was out of budget for the whole session; a Liquipedia team-page export, made by
  hand, would give each one's country.
- A season counts only the S-, A- and B-Tier events the exports hold, and a player only if his
  country is known: the earlier years' players with none play for nobody (at most 4 in a season,
  2018's, of 185 rated, whose pages the wiki does not have).
- Every rated player of today has a country; 14 stage pages are missing (none of them has a page
  on the wiki yet), and 104 recent series name a team with no roster.
- A player who changed his name (not only its punctuation) is two players to the reader, unless
  an export holds his old name's redirect (Scrzbbles to zach). Côte d'Ivoire's "Aidenrll" and
  "Luchibald" (the FIFAe Nations League, to 2026-07-15) and "Aiden" and "Luchi" (its later events,
  from 2026-07-18) never play in the same series and look like two such, so its team of three may
  be two players and one of them again.

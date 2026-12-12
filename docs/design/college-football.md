# College football

Status: implemented 2026-11-15 (simulation version 1); its luck recalibrated 2026-11-18 (version 2,
[Luck and form](#luck-and-form)). The twelfth sport: the 138 schools of the 2026 Football Bowl
Subdivision, rated by EA SPORTS College Football 27, fight over the USA, each from its own stadium, so a campaign can be a
"138 team CFB 27 imperialism". It plays American football's drive model ([american-football.md](american-football.md))
under college rules, with its schools only (`clubsOnly`), on its own map. Everything outside the match (territory, the
draw, targeting, conquest, signings, saves) is the game's own, unchanged.

## Data

**Source.** EA SPORTS' College Football ratings site (`https://www.ea.com/games/ea-sports-college-football/ratings`) is
the one Madden NFL's ratings come from: it lists every player of the current edition, 100 to a page, with his school,
conference, position and overall, embedded in each page as JSON (`__NEXT_DATA__`). `npm run sync:college-football`
(`scripts/sync-college-football.mjs`) reads that JSON as data through `scripts/lib/polite-fetch.mjs` (EA's robots.txt
allows the pages), 1.5 s apart, and never runs the page's scripts. Re-checked on 2026-11-15 before syncing: the site
served College Football 27 (`college-football-27`) with eleven updates, Launch Ratings to Week 10 Ratings.

The snapshot `scripts/data/college-football-27.json` (590 KB, committed) holds one update: **Week 10 Ratings**
(`cfb-ratings-week-10`, retrieved 2026-11-15), 10,935 players of 138 schools (60 to 85 each), each `[EA id, name, team
id, position, overall, jersey, school year]`, and each conference's schools as the site's filter groups them: ACC 17, Big
12 16, Big Ten 18, Conference USA 10, Independent 2 (Notre Dame, Connecticut), MAC 13, Mountain West 10, Pac-12 8, SEC
16, Sun Belt 14 and The American 14. The pages are cached in the ignored `data-src/college-football/<update>/`. EA's own
rights are not cleared, as for the built-in Madden NFL 27 and EA FC 27 data.

**Schools.** `scripts/data/cfb-teams.json` names each school (EA's own label: "Cal", "Miami (Ohio)", "UL Monroe"), gives
its scoreboard code (three capitals, chosen here, as EA's site gives none: ALA, OSU, MOH …), its conference, the place
its territory is named after, its stadium and the point the map grows it from. Stadiums come from English Wikipedia's
"List of NCAA Division I FBS football stadiums" (retrieved 2026-11-15, CC BY-SA 4.0; all 138 rows match EA's 138
schools, Sacramento State and North Dakota State, new in 2026, included), each point from its stadium's article. A
territory is named after the college town (Tuscaloosa, Ann Arbor, State College for Penn State's University Park, South
Bend for Notre Dame, Starkville, Oxford); four towns that two schools share add the state's postal code (Athens, GA and
OH; Oxford, MS and OH; Columbia, MO and SC; Bowling Green, OH and KY), and the two cities with two schools name the side
each holds (North and South Atlanta for Georgia Tech and Georgia State, East and West Houston for Houston and Rice).

**The schools' squads.** `npm run build-college-football` (`scripts/build-college-football.mjs`) writes
`src/data/clubs.college-football.js` by the NFL's squad rules (`scripts/lib/nfl.mjs`): EA's positions grouped into the
game's ten (LT, LG, C, RG and RT are OL; LE, RE and DT are DL; LOLB, MLB and ROLB are LB; FS and SS are S; the fullback
RB), punters left out, the lineup the game picks from the whole roster (QB, RB, three WR, TE, five OL; four DL, two LB,
three CB, two S; the kicker), then the best backups: 34 players, 23 of them starters. Ratings are EA's overalls,
unchanged; a school's `league` is its conference. EA lists Air Force with no kicker in the week 10 update: it kicks with
its punter, Will Duncan (73). Western Michigan's roster has three cornerbacks, so its squad has 33. The schools rate from
Indiana's 87.4 to UTEP's 74.0. `--check` rebuilds the file byte for byte. Out of position costs 25 points, as in the
NFL (`outOfPositionPenalty`).

## The match model

`src/sports/collegeFootball.js` plays `src/sports/americanFootball.js`'s possessions, form, late-game play-calling and
tries under its own rulebook (`COLLEGE_RULES`); the NFL's rules and seasons are unchanged (every field the rulebook adds
is optional, and the NFL's results are the same draw for draw).

**Sources.** cfbstats.com's national team tables (its robots.txt allows them; ncaa.com's refuses Anthropic's agents),
games between FBS schools only, 2024 and 2025 together (3,212 team-games): 26.5 points a team a game, 3.27 touchdowns,
1.59 field-goal tries made 76.1% of the time, extra points 98.3% (the college kick is from the 3), two-point tries after
about 8.3% of touchdowns (touchdowns less extra-point tries), made 46.1%, 0.030 safeties. Drives that ended in a
touchdown, a field-goal try, a punt or a giveaway were 10.35 a team a game; with about two more ended on downs or by a
half's end, the model plays **12.3 possessions** a side (± 1.1, 9 to 16), against the NFL's 11.

**Fitted** (2026-11-18, version 2; `npm run simulation:realism`, "College football"). Conference seasons on neutral
ground: each conference's schools play a shuffled round robin cut to eight games a school in seven seasons of ten and
nine in the rest, 8.3 a school as the FBS's conference schedules of 2024 and 2025 had (the independents sit out):

- `scale` 1.8: each rating point of edge moves a drive's touchdown, field-goal and two-point odds 1.8 times as far as in
  the NFL. EA rates the schools about as close together as Madden rates the NFL's franchises (offence SD 3.8, defence
  3.6), though FBS schools differ far more than NFL franchises do; with it the conference seasons spread the schools'
  average conference margins with an SD of 10.53 points, as the FBS's did (10.3 in 2024 and 10.7 in 2025 by
  cfbstats.com's tables; 10.34 and 10.74 counted the same way from the seasons' snapshots, `scripts/data/cfb-seasons/`);
- `form`, match-day form: half the NFL's in log odds, which the scale no longer stretches ([Luck and form](#luck-and-form));
- `td` 0.2599 and `fgTry` 0.1716, a drive's touchdown and field-goal try at the 138 schools' average matchup (their mean
  offence less mean defence, `edge` 0.51) and average kicker (`kicker` 76), so the seasons score 3.27 touchdowns and 1.21
  field goals made a team a game, overtime's included, as the FBS did, and 26.5 points;
- `early` 0.076, the share of early touchdowns that go for two, with the NFL's late-game chart: 8.6% of touchdowns go for
  two (cfbstats' 8.3%; ESPN's box scores 8.7% in 2024, 8.4% in 2025).

A conference game's margin then spreads with an SD of about 19 points, 5.1% of conference games go to overtime (the FBS's
4.3% in 2024 and 6.1% in 2025, ESPN's drives), and the best school (Indiana, 87.4) beats the weakest (UTEP, 74.0) all but
once in ten thousand. Version 1 (2026-11-15) had `scale` 1.57, `td` 0.2616 and `fgTry` 0.1748 and the NFL's form
stretched by its scale. Its 10.5 was 8.0 of true spread and the luck of 8.5 games, that luck taken from a game's whole
margin SD (20 points), which already holds the schools' own spread: played out on schedules, its conference seasons
spread 9.9.

**Home advantage** (off by default) gives the home side 0.62 rating points of edge each way: equal sides' home side wins
by about 2.5 points, 57% of the time, the home edge usually quoted for college football and about the FBS's own (each
season's SRS over its games between FBS schools has the home side 2.5 points better on average from 2009 to 2025, 3.0
and 3.1 in 2024 and 2025). Not fitted: cfbstats' home splits mix in FCS visitors, and version 1's 0.7 gave the same 2.5
points under its smaller scale.

## Luck and form

Status: 2026-11-18, simulation version 2 (the built-in season) and 3 (the earlier seasons, moved again by it).

**The question.** Replayed on their own schedules, the computed FBS seasons ([Earlier seasons](#earlier-seasons)) were
reported to spread their standings about a fifth too little (win% SD 0.18–0.20 against the real 0.21–0.25). That figure
averaged each school's twenty replays before taking the spread, which takes a season's luck out of the simulated
standings and leaves it in the real ones: replay by replay, as a real season is one, version 1 spread its standings
0.220 against the real 0.232, 0.012 too even on average (every season too even; within 0.01 in six of seventeen).

**What was too random.** Judged as a real season is, by the margins' spread about the season's own Simple Rating System
(`srsOf`'s sigma, which allows for the ratings it fits), version 1's games had 17.1 points of luck against the real
seasons' 14.3 (13.3 to 15.5), and its favourites lost too often, the more so the bigger the mismatch: a 21–28-point
favourite by the season's own SRS won 94.9% of the time against the real 98.1%. Two things made it:

- **Form.** Match-day form moves both sides' edges in rating points (0.35 a point of drama, 2.1 at Balanced), and
  `driveOdds` multiplies the edge by the college `scale`, so college form was 1.57 times the NFL's in log odds: about 8
  points of margin SD at Balanced, against the NFL's 4. The scale corrects EA's ratings, which sit closer together than
  the schools play; it has nothing to say about a day's form.
- **The drive model's own luck.** Without any form (Predictable) the model's games had 15.0 points of luck by the same
  measure, a little above the real 14.3: twelve and more independent possessions a side carry most of college football's
  luck themselves. The NFL's late-game play-calling, which college football shares, adds to it in mismatches: a heavy
  favourite only two scores up plays safe while its opponent chases, and the margin's spread grows from 13.8 points
  between equals to 15.7 at a 30-point gap, where without the late calls it falls from 15.1 to 14.6 (Predictable,
  neutral ground). Who wins hardly moves (a version whose leader plays on two scores up moved the standings by 0.001), so
  the calls stay the NFL's.

The expected margins were right: the real margins against the replays' mean margins have a slope of 0.98, and the
replays' SRS spreads the schools as the real one does (14.6 against 14.0, the replays' luck included).

**The fix.** College football's rulebook carries its own form (`form`, rating points a point of drama, which
`sampleResult` plays and the live chart's `formSd` follows; the NFL's rulebooks carry none, so its games are the same
draw for draw): half the NFL's in log odds, `0.5 × FORM_PER_DRAMA ÷ scale`. Measured over all seventeen seasons on their
own schedules, forty replays each (Balanced, the home side defending at home, version 1's season files):

| College form | Win% SD against the real (0.232) | Seasons within 0.01 | Luck (SRS sigma; real 14.3) |
| --- | --- | --- | --- |
| The NFL's, stretched by the scale (version 1) | −0.012 | 6 of 17 | 17.1 |
| The NFL's | −0.007 | 12 | 16.0 |
| Seven tenths of the NFL's | −0.005 | 14 | 15.4 |
| Half the NFL's (version 2) | −0.004 | 14 | 15.2 |
| None | −0.003 | 14 | 15.0 |

Less form is closer to the real seasons by every measure, down to none, where the drive model's own luck is left; half
the NFL's costs 0.001 in the standings against none and keeps the Upsets setting a setting (Predictable plays no form,
Wild twice Balanced's). With less luck the conference seasons spread less, so the scale was fitted again to the FBS's 10.5
(1.57 → 1.8), and the drive odds to its scoring (`td` 0.2616 → 0.2599, `fgTry` 0.1748 → 0.1716) and the home edge to its
2.5 points (0.7 → 0.62) under it ([The match model](#the-match-model)). A bigger scale gives more margin a rating point,
so the computed seasons were moved toward their results again (`npm run sync:cfb-seasons`, then `npm run
build:cfb-seasons` and `npm run build:college-scoring`): m, the margin a point of played strength gives, went from
3.6–4.1 to 4.1–4.6, and each season's schools spread less in rating points for the same margins.

**After** (`npm run simulation:realism`, forty replays a season, neutral venues as campaigns play by default; with Home
advantage on, the home side at home: −0.003 on average, fourteen within 0.01):

| Season | Win% SD (real) | Luck, SRS sigma (real) | Points a team (real) | Overtime (real) |
| --- | --- | --- | --- | --- |
| 2009 | 0.223 (0.232) | 15.1 (13.3) | 27.1 (26.0) | 4.5% (3.6%) |
| 2010 | 0.236 (0.230) | 15.2 (14.3) | 27.8 (27.1) | 4.7% (3.9%) |
| 2011 | 0.231 (0.231) | 15.5 (14.0) | 28.4 (27.3) | 4.7% (4.3%) |
| 2012 | 0.229 (0.245) | 15.5 (13.9) | 29.1 (28.4) | 4.5% (6.1%) |
| 2013 | 0.240 (0.251) | 15.5 (14.0) | 29.3 (28.4) | 4.3% (4.5%) |
| 2014 | 0.220 (0.221) | 15.6 (14.5) | 29.6 (28.4) | 4.6% (3.9%) |
| 2015 | 0.229 (0.242) | 15.5 (14.7) | 29.7 (28.4) | 4.4% (4.2%) |
| 2016 | 0.227 (0.221) | 15.9 (15.5) | 30.1 (29.0) | 4.4% (5.0%) |
| 2017 | 0.230 (0.227) | 15.7 (14.3) | 28.9 (28.0) | 4.5% (3.6%) |
| 2018 | 0.230 (0.230) | 15.4 (14.7) | 29.4 (28.3) | 4.7% (3.9%) |
| 2019 | 0.230 (0.232) | 15.0 (14.0) | 28.8 (27.9) | 4.4% (3.0%) |
| 2020 | 0.255 (0.253) | 15.1 (14.2) | 30.2 (28.8) | 4.8% (4.0%) |
| 2021 | 0.232 (0.233) | 15.1 (14.5) | 28.6 (27.5) | 4.5% (4.0%) |
| 2022 | 0.220 (0.213) | 15.0 (14.4) | 28.3 (27.2) | 5.1% (5.9%) |
| 2023 | 0.223 (0.225) | 14.7 (14.5) | 27.6 (26.7) | 4.8% (5.5%) |
| 2024 | 0.224 (0.220) | 14.8 (14.0) | 27.6 (26.8) | 4.9% (4.9%) |
| 2025 | 0.223 (0.230) | 14.9 (13.7) | 26.7 (26.2) | 4.8% (5.5%) |
| All | −0.002 from the real 0.232 | 15.3 (14.3) | 1.0 above | 4.7% (4.5%) |

One replay's spread is itself a draw (about 0.007 either way), and so is the real season's: fourteen seasons sit within
0.01 of theirs; 2012, 2013 and 2015 spread 0.012–0.016 more in life than the model gives them with any form or none.
The real overtime shares are each season's games between FBS schools that ESPN's drives carry into a fifth period
(`REAL.collegeOvertime` in `scripts/simulation-realism.mjs`: 558 of 12,487 games, 4.5%).

## College overtime

The NCAA's rules since 2021 (`overtime` 'college'), after a level regulation:

- A coin toss; its loser has the ball first in the first period (the winner defends, as nearly every team chooses), and
  the first possession alternates from period to period.
- **First and second periods:** a possession each from the opponent's 25. The first side plays it out: after a touchdown
  it kicks in the first period and must go for two in the second. The second side plays to that score: level, it plays
  for the field goal that wins (late-game play-calling, level); a field goal down, it plays the possession out (a touchdown
  wins, a field goal draws level); a touchdown down, it goes for it on fourth down and never settles for a field goal; its
  touchdown that levels a 7 is kicked (first period) or goes for two (second), and one that wins has no try.
- **From the third period:** two-point plays, one each; a period in which one side scores and the other does not decides
  the game. Each made play is 2 points and an event of its own (`kind` 'two'), credited to a back, receiver, tight end or
  the quarterback: "2PT — Jeremiah Smith (OSU)", "TWO-POINT CONVERSION" in the toast, "3OT" in the feed.
- No safeties and no defensive scores in overtime. After `maxOvertimes` (8) level periods, a last two-point play goes to
  either side with `logistic(0.08 · scale · (edgeA − edgeD))`, so a match always has a winner (about one conference
  overtime in 600 reaches the eighth period; the record under these rules is nine, Illinois–Penn State in 2021).

A possession from the 25 ends in a touchdown half the time between equals (`otTd` 0.5), else in a field-goal try three
times in four (`otFgTry`), made seven times in ten from about 42 yards (`otMake`): **estimates, not fitted** (no source of
college overtime possessions was at hand). The edge moves them as it moves the drives'. Overtime has no clock: each period
is four minutes on the match clock (`ot`), only to space its plays and the chart.

Between two average schools 57% of overtimes end in the first period, 31% in the second, and 12% (about one in eight)
reach the two-point plays.

An earlier season plays the overtime of its day ([Rules by era](#rules-by-era)): to 2018 a possession each in every
period, touchdowns going for two from the third; in 2019 and 2020 two-point plays from the fifth.

## Live win probability

`src/engine/winProbability.js`, kind `drives`, as American football's, under the college rules (`overtime` 'college'):
regulation's normal approximation over the possessions left, at the college rules' odds and tries; level at full time,
the overtime chain (`collegeChain`), exact for the model before form: each period's chances from either side first, the
first possession alternating (so from level at full time each side has the ball first half the time, as the toss gives
it), possessions from the 25 in the first two periods with the second side's answers, two-point rounds from the third,
the decisive play after the eighth. In overtime a lead is charted as the trailing side's answer in that period, level
leaving the next period's chain: a touchdown (going for it, `tdLate`) wins against up to 5 and, kicked in the first period
or with two points in the second, against 6; kicked it levels 7, with two points 8; a field goal wins against 1 or 2 and
levels 3; from the third period a two-point play levels 2. At kickoff the chart is within about a point of the simulated
odds under every Upsets setting (`scripts/college-football.test.mjs`). An earlier season's chart plays its own rules and
the overtime of its day, its chain exact too ([Rules by era](#rules-by-era)).

## The FBS map

`public/domestic/cfb.json` (165 KB), `npm run build:cfb-map` (`scripts/build-club-maps.mjs --league=cfb`), built as the
NFL's: each school holds the state its stadium stands in and nothing else, and a state with several schools is divided
between them along county lines (Texas thirteen, Ohio and California eight, Florida and North Carolina seven, Alabama
six …). Six counties hold two stadiums, and half a kilometre cuts each between them: Fulton (Georgia Tech north, Georgia
State south), Harris (Houston east, Rice west), Miami-Dade (Miami's Hard Rock Stadium north, FIU south), Los Angeles
(UCLA's Rose Bowl north, USC south), Santa Clara (Stanford, San Jose State) and Washtenaw (Michigan, Eastern Michigan).
**Hawaii stays on the map**: the Rainbow Warriors play in Honolulu, so their state is theirs at its true place, which
widens the map's opening view to the Pacific (`focus` −161.6° to −68.1°). Canada and Mexico lie beneath it as inert land,
so Hawaii could not be moved nearer as an inset without landing on Mexico. Montana, South Dakota, Maine, New Hampshire,
Vermont, Rhode Island and DC hold no FBS school and stay empty; Alaska lies off the map. Hawaii's routes cross the
Pacific like any sea route (the Seahawks' and Broncos' kind on the NFL's map).

## Crests

Each school's crest is its athletics logo, the first image of its athletics article's infobox on English Wikipedia
(`scripts/data/cfb-teams.json` `crest`; Western Michigan's 2021 logo where the article leads with an older one; Pitt and
UNLV brand with wordmarks, so theirs are). They come through the crest sync's `pages` route
(`scripts/data/club-logos.json` "pages", `npm run sync:club-logos -- --pages`), which reads no Wikipedia API answer: each
file page gives the file's original and licence. upload.wikimedia.org answered a run of originals with HTTP 429 and asked
for its standard thumbnail sizes instead, so a "pages" record may now name a standard width (`thumb`: 250, 330 or 500) and
pins that thumbnail's bytes; the schools' crests are 330px thumbnails (an original only for a raster narrower than that).
Club colours follow from the crests (`npm run build:club-colours`).

## Earlier seasons

Status: built 2026-11-18, on the user's request that day ("add seasons as far back as you can go in the past of college
football"), and taken back from 2009 to 2004 on 2026-11-20 ("continue this"). Twenty-two seasons ship beside the
built-in 2026: the FBS seasons 2004 to 2025 (data sets `cfb-<season>`, kind `cfb`, labelled "FBS (computed)"; the
Season list says "2013", by its year alone since 2026-12-04). No game rates them for this game: EA's ratings site keeps only its current edition,
and the one full copy of College Football 26 found (a fan site's) forbids automated copying. So each is computed from
what its players did, by the method of [computed-ratings.md](computed-ratings.md), with College Football 27's ratings as
the scale; 2004 to 2008, which no roster lists in full, on rosters rebuilt from their box scores and recruiting classes
([Rebuilt rosters](#rebuilt-rosters)). They play their own day's scoring and overtime ([Rules by era](#rules-by-era)) on
maps of their own ([domestic-campaigns.md](domestic-campaigns.md), "The FBS map": era maps 2004–2025).

Thirty-seven seasons before them, 1966 and 1968 to 2003, were added on 2026-12-11 on the user's request that day
("complete the history of college football clubs and national teams as much as possible, while not adding pointless
small teams"; college football has no national teams). Each fields only the major schools whose real players its
sources name in full, 11 to 43 a season ([Seasons before 2004](#seasons-before-2004)).

**Why 2004.** A season needs every school's players with their positions. CollegeFootballData.com's rosters hold them
(about 100 a school, positions for 91–99%) from 2009. Its 2004–2008 rosters list only the players with a box-score line
(26–28 a school: no linemen, few defenders), so those five seasons are rebuilt from the box scores and the recruiting
classes ([Rebuilt rosters](#rebuilt-rosters)). Before 2004 nothing names a school's players season by season: ESPN's box
scores begin with 2004, College Football Reference is off limits, and stats.ncaa.org, ESPN's site and footballdb refuse
Anthropic's agents. A season before 2004 needs another kind of source — each school's team-season article, its
All-America and all-conference players and its NFL draft picks — and fields only the schools those name enough players
for ([Seasons before 2004](#seasons-before-2004)).

- **Sources.** sportsdataverse (https://github.com/sportsdataverse), each repository pinned at one commit in
  `scripts/data/cfb-seasons-sources.json` (cfbfastR-data at 3fac3565, cfbfastR-cfb-data at 83ff6d04, read
  2026-11-18; the 2002 and 2003 recruiting classes and the 2004–2006 schedules pinned at the same commits 2026-11-20),
  every file by SHA-256, fetched from raw.githubusercontent.com (no robots.txt) into the ignored
  `data-src/cfb-history/` by `npm run sync:cfb-seasons -- --fetch` (`--pin` first asks GitHub's API for each repository's
  current commit and pins every file again):
  - cfbfastR-data's season rosters (`rosters/csv/cfb_rosters_<year>.csv`, CollegeFootballData.com's; CC BY 4.0): every
    rostered player with his ESPN athlete id, position, weight and, from about 2017, class;
  - cfbfastR-cfb-data's Parquet tables (ESPN-derived): every game's schedule row (`cfb_schedules`, from 2004), every
    player's box score (`player_box`, from 2004: passing, rushing, receiving, interceptions, kicking and returns; the
    defence's own rows exist only from 2023 and are not read, so every season is measured alike), each play's
    participants from 2014 (`play_participants`: the tackler and the assisting one, the sacker, the pass defender, the
    fumble forcer), and every recruiting class's 247Sports composite grade (`cfb_recruits`, from 2002, the first class
    it lists; a row it files under no team, as it does Hawaii's in every class and UAB's, UConn's, Old Dominion's, South
    Alabama's, Georgia State's, Kennesaw State's and Charlotte's in a class or two, takes the team its other classes give
    the team's name, Hawaii's the game's: `repairedClasses`). They are read by
    `scripts/lib/parquet.mjs`, a small reader of flat Parquet files (Thrift metadata, dictionary and data pages of both
    versions, zstd and gzip through node:zlib), written for these files rather than adding a dependency and tested on
    files a minimal writer makes (`scripts/parquet.test.mjs`).
- **The season's schools.** The FBS schools that played at least one completed game against another FBS school that
  season (`scheduleOf`, `schools`), those of them that field a squad playing it: 112 in 2004 (of 119, Florida A&M among
  them, which ESPN's 2004 schedule lists as an FBS independent, its one such season), 116 in 2005, 118 in 2006 and 2007,
  119 in 2008–2011, 123 in 2012, 124 in 2013, 127 in 2014–2016, 129 in 2017, 130 in 2018–2019, 127 in 2020 (New Mexico
  State's only games of 2020 were against non-FBS sides; UConn and Old Dominion did not play), 130, 131, 133, 134 and 136
  in 2025. A school whose roster leaves more than two lineup places short does not play (`MAX_GAPS`): Idaho, FBS to 2017,
  plays 2004–2008 on rosters rebuilt from its signings but none of 2009–2017, its rosters listing 19–44 rated players and
  no offensive linemen; and in the rebuilt seasons the schools whose recruits the classes barely list: Air Force, Army,
  Navy, FAU, Florida A&M, Iowa (whose 2002 and 2004 classes the source all but lacks) and UTEP in 2004, Air Force, FAU and
  FIU in 2005, FAU in 2006 and 2007, Western Kentucky, new to the FBS, in 2008. Each school's league is its conference of
  that season as the schedule names it (the Pac-10 to 2010, the Big East and the WAC to 2012, The American from 2013). A
  game ESPN lists twice under two ids (one of 2004's, two of 2008's, seven of 2012's and two of 2013's bowls: the same
  two schools with the same points on the same day) counts once, and its twin's box-score rows not at all (2012's
  Temple–Army had both); the 2012–2014 seasons counted them twice until 2026-11-20.
- **The players.** Every rostered player of a season's school, once: one a school lists twice under two ids
  (CollegeFootballData.com gives some two) is kept where he has an ESPN id, then a position. His position is the
  roster's, grouped into the game's ten as the built-in season groups EA's (DE, DT, NT and EDGE are DL; OT, G and C are
  OL; FB is RB; PK is K); a generic "DB" is a corner or a safety by another season's roster, else his recruiting position,
  else his weight (195 lb and up a safety; in 2025 the recruiting position agrees with EA's corner or safety 82% of the
  time, weight 68%); a player the roster does not place takes his nearest other season's position, his recruiting's, or
  his box score's (a passer, a kicker). Punters, long snappers and returners have no place in the lineup and are left
  out. Names lose the comma before a generational suffix ("Dante Fowler Jr.") and a backtick or opening quote standing
  for an apostrophe or ʻokina.
- **The value.** A weighted sum of standardised signals of his position (`SIGNALS`, `VALUE_WEIGHTS`), each pooled over
  the season and the two before it 3:2:1 by his school's games (`pooledWindow`):
  - quarterbacks: passing yards a game, adjusted yards a try (yards, 20 a touchdown, less 45 an interception; shrunk
    toward replacement by 150 tries), rushing yards a game; backs: rushing yards a game, yards a carry (shrunk by 60
    carries), receiving yards; receivers and tight ends: their share of the school's catches, receiving yards a game
    and touchdowns;
  - from 2014, defenders: the tackles (the tackler's and an assisting tackler's), sacks and passes defended the plays
    name, a game, their interceptions, and the share of the school's games they took part in; plays before 2014 name no
    tacklers, so defenders there are read from interceptions, their box-score games, recruiting and years (`early`);
  - kickers: field goals made a game, the share made (shrunk by 12 kicks), extra points tried a game;
  - every position: his 247Sports composite grade and his years in college (from his recruiting class, else from the
    first season a box score or roster names him), and for linemen and tight ends their weight. His recruiting record is
    his school's, a transfer's from a school he played for before, else the one recruit of his name and position who
    could still be in college (`recruitOf`). A player no class lists takes the graded players' tenth percentile (walk-ons,
    on the evidence, rate below recruits); a recruit the source lists without a grade (13–26% of the classes from 2016,
    many of them later transfers) their first quartile.
  A replacement level is the pooled rate of the quarter of a position's players with the least exposure.
- **The weights.** Fitted once by least squares (`fitWeights`; a signal that would weigh negatively is dropped) to College
  Football 27's launch ratings (EA SPORTS' ratings site, iteration 1-base, retrieved 2026-11-18, cached in
  `data-src/college-football/1-base/`) of the players of 2025 who returned in 2026, 7,469 matched by name at their school
  or uniquely by name (a transfer), then frozen (`npm run sync:cfb-seasons -- --tune --write` refits them into
  `scripts/data/cfb-seasons/calibration.json`, which a test holds `VALUE_WEIGHTS` to). Refitted since the recruiting
  classes' team ids were repaired (2026-11-20), only the corners' weights move, by 0.001; the frozen weights stand. How
  they order the launch ratings, Spearman within position, each half of the schools valued by weights fitted on the
  other:

  | | QB | RB | WR | TE | OL | DL | LB | CB | S | K |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | 2014–2025 (plays named) | 0.84 | 0.86 | 0.82 | 0.73 | 0.65 | 0.77 | 0.80 | 0.79 | 0.80 | 0.68 |
  | 2009–2013 | 0.84 | 0.86 | 0.82 | 0.73 | 0.64 | 0.65 | 0.64 | 0.74 | 0.73 | 0.68 |

  The offensive line has no statistic of its own, so it is ranked by recruiting, years in college and weight alone. EA
  rates returning players partly on the same recruiting and class, so these figures measure agreement with EA's
  judgement, not truth; years in college and recruiting carry about 45% of a quarterback's value, so a young star reads
  below his season's acclaim (Caleb Williams, 2022's Heisman winner, a second-year transfer whose recruiting grade the
  source lacks, is USC's 88, the thirtieth quarterback). The method was checked for leaks: an early season's signal is
  measured on 2025 as an early season would have it (box-score categories every season has, no named plays).
- **The rating.** Each school's best at each position by value, as many as College Football 27 carries a school (`DEPTH`:
  4 quarterbacks, 5 backs, 10 receivers, 6 tight ends, 13 linemen, 14 on the defensive line, 8 linebackers, 8 corners, 8
  safeties, 2 kickers), are ranked across the season's schools and read off College Football 27's ratings at that
  position (Week 10 Ratings, each school's best as many: `referenceOf`, `ratingsOf`). Each school then fields the lineup
  the game picks and its best backups (34), by the built-in season's rules.
- **The move toward results.** As the NFL's computed seasons: each school's Simple Rating System over the season's games
  between FBS schools (regular season and postseason, a bowl or playoff game at a neutral site), one system for the whole
  FBS, so the conferences stand on one scale through their games against each other ([One scale for the
  conferences](#one-scale-for-the-conferences)); its reliability r (0.88–0.92; 0.856 in 2020, whose conferences barely met
  and are held toward the seasons either side, 0.67 before 2026-11-21), m the margin the match model gives a point of played
  strength under the season's rules without its data set (4.1–4.6 points from 2009 and 3.9–4.5 in 2004–2008, 2006's
  3.9 its clock rules' fewer possessions, over 160,000 games; 3.6–4.1 before the luck recalibration of 2026-11-18, [Luck
  and form](#luck-and-form), whose bigger scale gives more margin a point), and the target T = μ + √r × S ÷ m; every
  player of the school moves by a whole number and its best few one more, never reordered, and the school keeps the
  squad it then fields. A game against a school that does not play the season still
  counts toward its opponent's rating.
- **Results.** Schools spread a little narrower than the built-in season's (lineup strength SD 2.4–3.2 about 79.2–80.0,
  against College Football 27's 3.34 about 79.5; squad players p5/p25/p50/p75/p95 68–70/73–75/77–78/81–82/88–89, against
  70/74/77/81/88): College Football 27's 2026 schools, under the scale fitted to the FBS's conference seasons of 2024 and
  2025, play as far apart as those seasons did, and 2024's and 2025's computed schools spread 3.06 and 3.22. Every
  national champion is among its season's five strongest schools (a test holds it) and leads fifteen of the twenty-two:
  USC in 2004 (a title since vacated), Texas in 2005, Florida in 2008, Alabama in 2009, 2011, 2012, 2015, 2017 and 2020,
  Florida State in 2013, Georgia in 2021 and 2022, Michigan in 2023, Ohio State in 2024 and Indiana in 2025 (15–0 against
  FBS schools). 2018's Clemson and 2019's LSU are second (behind Alabama and Ohio State), 2007's LSU fourth (behind West
  Virginia, Oklahoma and Missouri), 2014's Ohio State fourth (behind TCU, Alabama and Oregon) and 2016's Clemson fourth
  (behind Alabama, Ohio State and Michigan); 2006's Florida is fifth, behind USC, Ohio State, LSU and Louisville, and
  2010's Auburn fifth, behind Oregon, Stanford, Boise State and Alabama, whose margins were wider. Replayed on its own
  schedule under its rules (`npm run simulation:realism`, forty times), a season spreads its standings as the real one did
  (win% SD within 0.01 in twenty seasons of twenty-two, 2004–2008 among them, 0.001 too even on average), scores 0.3–1.6
  points a team above it and has a point more luck about its own SRS (15.2 against 14.2): [Luck and form](#luck-and-form). The audit (`docs/design/college-football-seasons-audit.json`) lists every school with
  its conference, record, points, SRS and move, every documented lineup gap (an option offence's tight end: Army, Navy,
  Georgia Tech) and the schools left out.
- **Checks.** `npm run audit:rosters -- --sport=college-football`: the 22 seasons and the built-in one (with the 37 before
  2004 since 2026-12-11), 0 errors, 0 warnings (names lose the sources' bracketed tags and underscores: "Joe (player) Cox", "John_ Mackey"). Spot checks: Tim Tebow 2009 95, Ndamukong Suh 2009 96, Mark Ingram 2009 94, Marcus Mariota 2014 98, Derrick
  Henry 2015 97, Joe Burrow 2019 97, Jeremiah Smith 2025 99; Aaron Donald 2013 79 shows the early seasons' weak defensive
  evidence.
- **Size.** The season files are 107–138 KB each (2.7 MB), loaded only when chosen and cached for offline play
  (`src/pwa.js`); the snapshots 270–340 KB each (6.7 MB, `scripts/data/cfb-seasons/`).

### Rebuilt rosters

The seasons 2004 to 2008 have no roster that lists every player (CollegeFootballData.com's name only those with a
box-score line), so each school's is rebuilt from the box scores of every season from 2004, the rosters from 2009 and
the recruiting classes from 2002 (`rebuiltRoster`, scripts/lib/cfb-history.mjs):

- **Its box-score players:** everyone with a line for the school that season (the school he played most of its games
  for), by his ESPN athlete id.
- **Its recruits a later season confirms:** a recruit it signed in the season's class or the four before it whom a later
  season places at the school again (a box-score line, a roster), his id the one those records carry.
- **Its newest signings:** a recruit of the season's class or the one before whom no record places elsewhere by the
  season (another school's box score or roster, another school's later class) and who has no earlier record at the school
  (a player with a line there before and none since has left), his id his recruiting id negated.
- **Its gaps filled:** while the school is still short of a starting place, its other recruits of those classes at the
  place's position that nothing places elsewhere, the latest class first, then the best graded.

A player's position, weight, years and grade then come as in a roster's season (positions from a later roster where he has
one, else his recruiting or his box score's; weight from his nearest roster). In 2004 and 2005, whose seniors signed in
2000 and 2001, classes the source lacks, a player no class lists is read as a recruit without a grade and, first seen in
2004's box scores, with years in college unknown (the position's median). And a rebuilt roster lacks most walk-ons and
backups: in 2004 it fills about half of the line's and the secondary's places College Football 27 carries a school
(`DEPTH`), against 75–99% from a 2009 roster, so its players would rate as far below their peers of other seasons as their
depth is thinner. Each position is read as if every school carried that depth, those the rebuild cannot name ranking
below all it can (`rateSeason`'s `schools`; `ratingsOf`'s `population`): the seasons' schools average 79.9–80.1, as the
later seasons' 79.2–80.0.

**Validated** (`npm run sync:cfb-seasons -- --validate`, recorded in `scripts/data/cfb-seasons/rebuild-check.json`): 2010
and 2012, whose real rosters are known, rebuilt as each early season would have to be (box scores and classes only from
as far back as that season has them, rosters only from as far ahead as 2009 is; a later class cut to the early classes'
size, its lowest grades first), fielded as a season is and compared with the season fielded from its real roster:

| Rebuilt as | Schools fielded (real) | Squad players on the real roster | Its linemen | Real squads' players held | Schools' strength order (Spearman) |
| --- | --- | --- | --- | --- | --- |
| 2004 | 114 (119), 116 (123) | 87% | 79–81% | 38–43% | 0.79–0.83 |
| 2005 | 116, 119 | 88% | 79–81% | 44–50% | 0.87–0.89 |
| 2006 | 118, 121 | 88–89% | 80–81% | 48–53% | 0.94 |
| 2007 | 118, 121 | 90% | 83% | 54–60% | 0.94–0.95 |
| 2008 | 118, 121 | 92–93% | 87–88% | 66–73% | 0.95–0.96 |

So about one rebuilt squad player in eight (one lineman in five) was not on his school's roster that season, mostly a
signing who never enrolled or had left, and the further back the season, the fewer of its real squads' players it holds:
2004 and 2005 keep their box-score players (passers, runners, receivers, kickers) but few of their senior linemen. The
schools' strength order before the move agrees with the real rosters' at 0.79–0.96, and the move toward results sets their
strength after it in any case. The seasons' squads hold:

| Season | Box-score players | Confirmed recruits | Newest signings | Gaps filled |
| --- | --- | --- | --- | --- |
| 2004 | 1,408 | 455 | 1,695 | 44 |
| 2005 | 1,652 | 676 | 1,410 | 47 |
| 2006 | 1,788 | 1,033 | 1,004 | 38 |
| 2007 | 1,904 | 1,362 | 636 | 32 |
| 2008 | 1,944 | 1,655 | 367 | 24 |

They play their day's stadiums: Minnesota the Metrodome to 2008, Miami the Orange Bowl to 2007 (FIU there too in 2007),
UCF the Florida Citrus Bowl to 2006, Akron the Rubber Bowl to 2008, and Tulane the Superdome, kept there for 2005, when
Hurricane Katrina sent its six home games to six grounds; ESPN's schedule places Temple's 2004 home games at Franklin
Field, its season's article at Lincoln Financial Field, where the map has them ([domestic-campaigns.md](domestic-campaigns.md),
"The FBS map").

### One scale for the conferences

Status: audited 2026-11-21, on the user's request that ratings be "normalized": a conference's champion must not rate like
the best of a stronger conference because its results were read inside its own. The move's SRS is one system over every
game between FBS schools of the season, conference, non-conference and postseason, so each conference's level is what
its games against the others say: 19 to 65 games a conference a season, its level within 1.6 to 3.4 points (the SRS's own
standard error) against a spread of conference levels of about 9 (the SEC +5 to +16, the MAC −7.5 to −15.1). Measured
from the snapshots (`scripts/data/cfb-seasons/`), margins in points, ± one standard error:

- **After the move, non-conference games.** The schools' played strength × m against their real margins (less the
  season's home edge), by conference over 2004–2025: within ±1.1 points of nought (SEC +0.3 ± 0.4, Big Ten +0.6 ± 0.5,
  Big 12 +1.1 ± 0.6; Conference USA −0.8 ± 0.5, Sun Belt −0.6 ± 0.5, MAC −0.3 ± 0.5, Mountain West −0.5 ± 0.5), and the
  Group of Five side against the Power Five −0.8 ± 0.3 (n 2,031): the √r shrink, which moves a 15-point gap by 0.8.
- **Held out: the bowls.** Each season's SRS of its regular season alone, predicting its bowls: the Group of Five side
  against the Power Five +0.0 ± 1.4 (n 140; +0.6 ± 2.0 to 2013, −0.4 ± 2.0 since); the Power Five's schools −0.0 ± 0.6
  (n 937), the Group of Five's −0.3 ± 0.8 (n 567). By conference the largest are the SEC's +2.6 ± 1.2 (n 208), the
  MAC's −3.0 ± 1.7 (n 112), the Pac-12's −2.8 ± 1.5 (n 97) and the Big 12's −2.3 ± 1.4 (n 161), what fifteen conferences'
  noise gives.
- **In play.** The non-conference games and bowls replayed by the engine with the season files (twenty times each, the
  home side at home): the Group of Five side against the Power Five −17.3 points a game against the real −17.9 (n 2,173).
  It wins 21.1% of them against the real 18.0%: the drive model's extra luck ([Luck and form](#luck-and-form): 15.2 points
  about the SRS against 14.2), which upsets any mismatch alike, not the conferences' scale.

**2020, the exception.** The SEC, the Big Ten and the MAC played their own conferences only until the bowls; the Pac-12
met another conference three times, the Mountain West eight. Read from those few games, the MAC's level was +3.1 ± 10.7,
above the FBS's mean, from two bowls it won (Buffalo 17–10 over Marshall, Ball State 34–13 over San José State): Buffalo
(6–1) rated the FBS's tenth school, Ball State (7–1) thirteenth, Eastern Michigan (2–4) above the FBS's mean. The SEC
read +7.5 ± 5.3, the Big Ten +7.2 ± 7.4, the Pac-12 +1.8 ± 9.4 and the Mountain West −5.8 ± 5.6, and the season's r fell
to 0.67.

So a conference the season's games leave loose, one whose schools met other conferences fewer times than it has schools
(`looseConferences`; 2020's five alone, every other conference-season meets the others at least 2.3 times a school), has
its level held toward the mean of its levels in the seasons either side, counted as one more observation of it
(`srsHoldingLooseConferences`, `srsWithPriors` in `scripts/lib/cfb-history.mjs`): of variance δ² + (SE₋² + SE₊²)/4,
weighed against the season's margins' variance, as precise as 36 to 48 games. δ² = 2.5 (`CONFERENCE_DRIFT`) is how far a
conference's level strays from the mean of its two neighbours, measured over the 173 conference-seasons of 2005–2024 that
have both (2019–2021 left out): 9.75 points² observed, 7.25 of them the levels' own errors. Every school's place inside its
conference still comes from the games, and so does every other conference's level; without a loose conference the SRS is
srsOf's to the last bit, so the other 21 seasons rebuild byte for byte.

- **Validated** on every conference-season of 2005–2024 with both neighbours (173), its regular-season games against other
  conferences cut as 2020 cut them: its level read from what is left (its bowls) missed its level over its full schedule
  by 6.3 points (root mean square; 9.9 at the 90th percentile), held toward its neighbours by 3.2 (5.0), the neighbours
  alone by 3.4 (5.6); any δ² from 1 to 10 gives 3.13 to 3.20. In 2020 itself each of the 22 games between a loose
  conference and another, left out in turn and predicted from the rest: 19.7 points off by the SRS of the rest, 15.9 by
  the rule (the season's luck is 14.2); Buffalo over Marshall, Buffalo by 37.4 against 5.5 (it won by 7).
- **2020 now.** The MAC's level −12.0 ± 2.1 (its neighbours' −12.6), the SEC's +10.8, the Big Ten's +9.2, the Pac-12's
  +5.6 and the Mountain West's −4.2; r 0.856. The MAC's schools play 3.0 points lower (Buffalo 83.4 → 81.1, Ball State
  83.3 → 80.9, Eastern Michigan 81.3 → 78.2; the conference's mean 80.7 → 77.7 against the FBS's 80.1); Alabama (13–0)
  87.3 → 88.8 leads, then Oklahoma, Ohio State, Clemson and Georgia. Replayed on its own schedule the season spreads its
  standings 0.255 against the real 0.253 (0.248 before; the Luck and form table's 2020 row is this one). Only `cfb-2020`
  changes: its snapshot, season file and version, the audit, and its average matchup's spread in
  `src/data/collegeLeagueAverages.js` (18.7 → 24.4).
- **Not pooled elsewhere.** A conference's level in a normal season sits about ±2 points from the truth, and only δ ≈ 1.6
  from the mean of the seasons either side, so pooling every season's levels with its neighbours' would roughly halve that
  noise; it would also read each season partly from other seasons' results, which the move does not do where a season's
  own games place its conferences. Decided 2026-11-21 (the coordinating session, for the user): no pooling beyond the
  rule for a loose conference.

### Seasons before 2004

Status: built 2026-12-11, on the user's request that day ("complete the history of college football clubs and national
teams as much as possible, while not adding pointless small teams"). College football has no national teams: the sport
is its schools only. Thirty-seven seasons before 2004 now ship (`cfb-<year>`, the same kind, label and Season list as
the later ones), 1966 and 1968 to 2003. Nothing names every player of these seasons, so each fields only the major
schools whose **real players the sources name**, enough of them to fill the lineup of the day: 11 schools in 1966, then
15 (1969) to 43 (1980 and 1989) a season, 1,008 school-seasons in all, of the 104 to 144 major schools a season James
Howell counts. None is invented, and no school below the major colleges plays: the schools without a place in College
Football 27 (the Ivy League, Richmond, Furman …) are left out, as the game leaves them out today.

- **Sources** (all in the ignored `data-src/cfb-early/`, each group pinned by the SHA-256 of its files' list in
  `scripts/data/cfb-early-sources.json`; `npm run sync:cfb-early -- --fetch` downloads what is missing through
  `scripts/lib/polite-fetch.mjs`, robots.txt obeyed; Sports-Reference's sites are not read):
  - James Howell's scores (https://jhowell.net/cf/scores/): which schools were major each season (his list), each
    one's conference and every game between two of them, from both schools' pages (a game on one page only counts
    once; the few scores the two pages disagree on are listed by the sync and the home page's kept);
  - English Wikipedia: each major school's team-season article (4,894 articles from each season's category: the
    roster template, the depth chart, or a listed roster, a table of letter winners or a list of players with their
    positions; the schedule's home stadium), the yearly All-America and all-conference team pages (each honoured
    player's position and school), and each home stadium's article (its place and name);
  - Pro Football Archives (https://www.profootballarchives.com/): every NFL and AFL team-season page's draft list
    (each pick's college, position and overall number) and roster (each pro player's college, the undrafted too);
  - the NCAA's FBS records book (its "Major-College Statistics Trends": points, touchdowns and kicks a team-game
    each year), for the scoring of the day (`scripts/data/cfb-early/ncaa-trends.json`, `--trends`).
- **Who played for whom.** A draft pick of year D played for his college in the three seasons before it to 1971
  (freshmen could not play varsity football), the four from 1972; a pro roster's undrafted player likewise before his
  first pro season. A school's people are merged across the sources by name (one spelling's initial, a nickname a letter
  or two apart: "Lee Roy" and "Leroy" Selmon are one player; initials however spaced: "O. J." and "O.J." Simpson; a
  jersey number before a name, a nickname or note in quotes or brackets and a mark after it dropped: Ohio State's "28
  Maurice Hall", Tennessee's "Kevin Mays (C)", Iowa State's "Sage Rosenfels *** C"), each taking his position from the
  best source (roster, depth chart, honours, draft, pro roster in that order). An article roster of 50 or more lists the
  squad in full and keeps only those it names; picks it does not name were not on the squad. Positions of the
  one-platoon years (a tackle, an end, a halfback) are two-way, and each such player takes the place his school most
  needs.
- **Who fields.** A school whose named players fill the lineup of the day (a quarterback, two backs, two receivers, a
  tight end and five offensive linemen; four defensive linemen, three linebackers, two corners and two safeties; a
  kicker) short of at most two places, with 23 players or more (the game's lineup, which a season's loader asks of every
  squad), and which has a place in College Football 27. A season that fields fewer than eight schools is not offered
  (`MIN_SCHOOLS`): 1962, 1963, 1964, 1965 and 1967, whose articles seldom list a roster, field three to six schools each
  and are left out (1966 fields eleven).
- **The value.** A player's value is his class (freshman to graduate), his best draft pick (by the overall pick: to 64,
  to 160, later) or else a pro career, and his best honour of the season (All-America, all-conference): a table fitted
  by least squares on the computed seasons 2004 to 2008, whose players' drafts and pro rosters of the four years after
  the sources hold (Pro Football Archives to 2012) (`EARLY_VALUES`, `--tune` refits it). A school's best at each
  position are then ranked across the season as the best of every major school's full depth, as the later seasons are,
  and read off College Football 27's ratings there.
- **The move.** Each school moves toward its results as the later seasons' do: its Simple Rating System over every game
  between two major schools of the season (Howell's), 3.1 (1966) to 4.4 (2001) points of margin a point of played
  strength under the season's lower-scoring rules, the whole major-college field held at the computed seasons' 2004–2008
  mean (79.99). A loose conference all of whose schools the game lacks (the Ivy League in 1969, 1973 and 1979, when it
  met no other major school; the SWAC in 1977) is left out of the fit, as no game links it to the rest.
- **Venues.** Each fielded school plays, on its season's era map, at the stadium its season's article has most of its
  home games at (its schedule's sites; the infobox's first stadium where the schedule names none, or the nearest
  season's within three years), placed from that stadium's own article at the revision pinned in the manifest. A stadium
  other than today's must name the schedule's town in its article's Location (or lie within 25 km of it) and lie within
  400 km of today's stadium; a few links to the wrong article are mended in `STADIUM_LINKS`. So Alabama plays at Legion
  Field in Birmingham in the seasons it played most of its home games there (1966, 1970, 1972, 1974–1976, 1978, 1983),
  Arkansas at War Memorial Stadium in Little Rock, Ole Miss and Mississippi State in Jackson, Washington State at Joe
  Albi Stadium in Spokane, and Syracuse in 1979, while the Carrier Dome rose on Archbold Stadium's site, at Giants
  Stadium (300 km away, the furthest); Miami at the Orange Bowl, UCLA at the Coliseum, SMU at the Cotton Bowl and Texas
  Stadium, Minnesota at the Metrodome, Pittsburgh at Pitt Stadium and Kentucky at McLean Stadium keep their own towns. A
  stadium further than 25 km from today's names its own town on the map; were that town another fielded school's that
  season, the section would carry the school's name too, as the NFL's shared towns do (no season needs it). Each season
  has its own era map (`cfb1966` … `cfb2003`), since the schools that field change from one season to the next.
- **Scoring and overtime.** The scoring of the day is 2004's ESPN row moved by the NCAA's trends against 2004
  ([Rules by era](#rules-by-era)); a season before 1996 had no overtime, a level game standing as a tie, and a
  conquest needs a winner, so it plays 1996's first overtime (a possession each from the 25, no touchdown made to go
  for two).

Each season (major schools: those of Howell's majors that season; the SRS's reliability and the margin a point of
played strength as the move takes them; the strongest three after the move; the built file):

| Season | Major schools | Fielded | Players | SRS reliability | Margin a point | Strongest three | File |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1966 | 118 | 11 | 341 | 0.865 | 3.123 | Notre Dame, Alabama, Michigan State | 12 KB |
| 1968 | 118 | 26 | 799 | 0.887 | 3.701 | Texas, Georgia, Kansas | 25 KB |
| 1969 | 121 | 15 | 459 | 0.887 | 3.748 | Ohio State, Texas, Michigan | 15 KB |
| 1970 | 122 | 33 | 1031 | 0.892 | 3.706 | Texas, Notre Dame, Nebraska | 31 KB |
| 1971 | 127 | 25 | 776 | 0.867 | 3.557 | Nebraska, Oklahoma, Alabama | 24 KB |
| 1972 | 126 | 25 | 790 | 0.883 | 3.572 | Nebraska, Oklahoma, USC | 24 KB |
| 1973 | 128 | 36 | 1139 | 0.914 | 3.632 | Oklahoma, Ohio State, Alabama | 34 KB |
| 1974 | 128 | 25 | 772 | 0.867 | 3.513 | Oklahoma, Ohio State, Michigan | 24 KB |
| 1975 | 136 | 21 | 639 | 0.867 | 3.419 | Alabama, Oklahoma, Nebraska | 20 KB |
| 1976 | 136 | 24 | 753 | 0.853 | 3.442 | Michigan, USC, Nebraska | 23 KB |
| 1977 | 144 | 27 | 849 | 0.844 | 3.533 | Notre Dame, Pittsburgh, Alabama | 26 KB |
| 1978 | 137 | 25 | 760 | 0.868 | 3.552 | Oklahoma, Nebraska, Alabama | 23 KB |
| 1979 | 139 | 41 | 1278 | 0.862 | 3.429 | Alabama, USC, Ohio State | 38 KB |
| 1980 | 137 | 43 | 1349 | 0.881 | 3.505 | Nebraska, Florida State, Pittsburgh | 40 KB |
| 1981 | 136 | 27 | 800 | 0.884 | 3.469 | Penn State, Nebraska, Georgia | 25 KB |
| 1982 | 113 | 25 | 762 | 0.895 | 3.647 | Nebraska, Penn State, USC | 24 KB |
| 1983 | 112 | 26 | 800 | 0.859 | 3.667 | Nebraska, Auburn, Florida | 25 KB |
| 1984 | 110 | 29 | 891 | 0.843 | 3.613 | Nebraska, Florida, Florida State | 27 KB |
| 1985 | 110 | 32 | 972 | 0.871 | 3.711 | Michigan, Oklahoma, Iowa | 30 KB |
| 1986 | 105 | 34 | 1068 | 0.891 | 3.748 | Oklahoma, Miami, Nebraska | 33 KB |
| 1987 | 104 | 30 | 924 | 0.9 | 3.788 | Florida State, Oklahoma, Miami | 29 KB |
| 1988 | 105 | 32 | 982 | 0.905 | 3.861 | Miami, Notre Dame, USC | 30 KB |
| 1989 | 106 | 43 | 1351 | 0.919 | 3.941 | Florida State, Colorado, Notre Dame | 41 KB |
| 1990 | 107 | 24 | 744 | 0.881 | 3.989 | Miami, Washington, Florida State | 23 KB |
| 1991 | 107 | 21 | 649 | 0.89 | 3.885 | Washington, Miami, Penn State | 21 KB |
| 1992 | 107 | 32 | 962 | 0.865 | 3.779 | Florida State, Nebraska, Notre Dame | 30 KB |
| 1993 | 106 | 28 | 832 | 0.887 | 4.049 | Florida State, Tennessee, Florida | 26 KB |
| 1994 | 107 | 17 | 538 | 0.895 | 4.031 | Penn State, Florida State, Nebraska | 17 KB |
| 1995 | 108 | 25 | 765 | 0.902 | 4.155 | Nebraska, Florida State, Florida | 24 KB |
| 1996 | 111 | 32 | 958 | 0.901 | 4.176 | Nebraska, Florida, Ohio State | 30 KB |
| 1997 | 112 | 19 | 592 | 0.899 | 4.157 | Florida State, Nebraska, Florida | 19 KB |
| 1998 | 112 | 19 | 593 | 0.9 | 4.113 | Kansas State, Ohio State, Florida State | 19 KB |
| 1999 | 114 | 27 | 849 | 0.852 | 4.13 | Florida State, Virginia Tech, Nebraska | 27 KB |
| 2000 | 116 | 23 | 733 | 0.901 | 4.247 | Florida State, Miami, Nebraska | 23 KB |
| 2001 | 117 | 26 | 835 | 0.889 | 4.372 | Miami, Florida, Nebraska | 26 KB |
| 2002 | 117 | 32 | 975 | 0.899 | 4.369 | Kansas State, USC, Oklahoma | 30 KB |
| 2003 | 117 | 28 | 883 | 0.878 | 4.304 | Oklahoma, USC, Florida State | 28 KB |

1,008 school-seasons of 84 schools, 31,193 players.

**Limits.** Most of each season's major schools do not field: their articles list no roster or too short a one
(of 104–144 a season, 11 to 43 field). 1962–1965 and 1967 are not offered. A squad is its named players alone, thinner
than the real roster, and up to two places of the lineup are filled by players of other positions. A player's value
rests on his class, draft and honours only: a senior never drafted nor honoured rates as any such senior. Schools
without a place in College Football 27 (the Ivy League, Richmond, Furman, The Citadel …) never field, though their
games count toward the others' results. The scoring is the NCAA's division-wide trend applied to 2004's row, not each
season's own box scores. The schools show today's logos.

## Interface

- **Setup.** The fifth sport tile, "College football", a helmet, after American football: "138 FBS schools". Choosing it
  switches Teams to clubs and disables Nations ("College football is played by FBS schools only": a sport may name its
  division and its word for its clubs, `clubLeague` and `clubNoun`); the one theatre is **FBS · USA**, the Season list
  holds the built-in 2026 and the [earlier seasons](#earlier-seasons) 2025 back to 1966 ("2013"; 1967 is not offered), each on its
  era's map. Twelve sports (Counter-Strike came in the same day) still sit in three rows of four; measured in Chromium, setup's steps fit without
  scrolling at 360×640, 390×664, 390×844, 768×1024, 1024×768 and 1440×900.
- **Squad, match, ledger.** American football's field, units, profile (Offence, Defence, Kicking) and feed, through
  `isGridironSport` (src/data/teams.js), which both sports share; scorer lines count overtime's two-point plays apart from
  safeties ("Smith 1 TD, 1 2PT"), live and from an archived final's feed copy ("2PT — …").

## Data size

The schools' players are 143 KB (47 KB gzipped), as big as women's football's clubs: a lazy chunk of their own
(`vite.config.js` chunkOf), loaded the first time college football is played, so the other sports' shared chunk does not
grow by them.

## Rules by era

Status: built 2026-11-18 (simulation version 2, the earlier seasons only; version 3 since the luck recalibration of the
same day, [Luck and form](#luck-and-form), which made the built-in season's version 2). Every earlier FBS season (data set
`cfb-<year>`, 2004 to 2025; 2004–2008 since 2026-11-20; 1966 and 1968–2003 since 2026-12-11) plays its own day's scoring and the NCAA overtime of its day. `matchSport` asks the sport for
a campaign's rules (`rulesFor`), and `collegeFootballIn(settings)` gives one sport object per season, under
`collegeSeasonRules(year, dataSet)`. The built-in season (no data set) gets `collegeFootball` itself: today's rules, its
draws unchanged by the seasons' rules coming in. The NFL's results are unchanged too, by either.

**Source.** sportsdataverse's cfbfastR-cfb-data tables (ESPN-derived Parquet,
`https://github.com/sportsdataverse/cfbfastR-cfb-data`, `cfb/<table>/parquet/`), saved in the ignored
`data-src/cfb-history/cfbfastR-cfb-data/` on 2026-11-18 (2004–2008's on 2026-11-20) and read by `scripts/lib/parquet.mjs`: each season's schedule
(`cfb_schedules`: the schools, their divisions, the final score), drives (`drives`: each possession's team, quarter,
offensive plays and ending) and box scores (`player_box`: each kicker's field goals and extra points, "made/tried").
`npm run build:college-scoring` (`scripts/build-college-scoring.mjs`) writes `scripts/data/college-scoring.json` (each
season's counts, the games left out and why, every file's SHA-256) and `src/data/collegeLeagueAverages.js`; `--check`
rebuilds both byte for byte where `data-src/` has the tables, else the module from the committed table, and checks each
season's average matchup against its schools either way; `--report` prints each season's figures a team-game.

**What is counted.** A season's games between two FBS schools, regular season and bowls. A game counts when its drives
cover all four quarters and both schools' points add up from their box scores: 95% to 100% of each season's do from 2009
(2021 and 2022 have no drives for 29 games each; 2025 leaves out two of 808), fewer before, whose drives ESPN lists for
fewer games: 65% of 2004's, 80% of 2005's, 86% of 2006's and 2007's, 95% of 2008's.

- Touchdowns: from each school's points less its extra points and field goals made and its safeties. What is left is six
  a touchdown beyond those whose extra point was tried and two a two-point try made, and the fewest tries that add up
  give its touchdowns: every one, the defence's, returners' and overtime's included. Overtime's are its drives' (from
  the fifth period) that ended in one.
- Possessions: regulation's drives of a play or more. ESPN lists kick and turnover returns as drives of no play (a
  kick-off return touchdown; before 2014 an interception or punt return beside the drive it ended) and, before 2014, a
  half that ended before the receiving side's first snap. None is a possession of the model's, and leaving out every
  drive of no play counts every season alike. 2004's lists also log each kickoff as a drive of one play ('KICKOFF', with
  no description: about eight a game), which is no possession either; every later 'KICKOFF' drive describes its plays
  and stands.
- Field goals and extra points tried and made: the kickers' rows, overtime's included; overtime's field-goal tries are
  its drives'.
- Safeties: the drives that ended in one, and those the points need that the drives do not name (two points no try
  explains: a fifth of 2012's).

**Against cfbstats.com** (2024 and 2025, the figures the match model was fitted on; theirs in brackets): 26.48 points a
team-game (26.5), 3.27 touchdowns (3.27), 1.59 field-goal tries (1.59) made 76.1% (76.1%), 0.032 safeties (0.030).
ESPN's box scores name fewer missed extra points: 98.6% made (98.3%). The touchdowns less the extra points tried leave
two-point tries after 8.6% of touchdowns, made 42.6% (8.3%, 46.1%): a walk-off touchdown, which has no try, counts as a
failed one. ESPN's drives give 11.73 possessions a team-game in regulation where the model plays 12.3 (cfbstats' 10.35
ending in a touchdown, a field-goal try, a punt or a giveaway, and about two more): by the drives 10.01 ended so and 1.65
on downs or at a half's end, the rest of the 10.35 being the defence's, returners' and overtime's touchdowns, which end
no possession of their own. Only each season's move from 2024 and 2025's is taken, so the difference does not matter.

**Gaps.** 2011's box scores name no missed extra point (every kicker's row reads n of n, a miss counting as no try): its
extra points are 2010's and 2012's between them, its touchdowns still add up (a miss reads as a failed two-point try).
2020 is the short COVID-19 season: 534 games between FBS schools, as the tables have them (526 counted). The few games
that reached the two-point shoot-out (2019 on, one to three a season) are left out: its plays add twos the box scores
cannot tell from tries.

Each season a team-game (games counted of the season's FBS games; possessions in regulation; touchdowns a possession in
regulation; two-point tries as the scoring leaves them, a check only), the possessions a side it plays, and its overtime:

| Season | Games | Points | Touchdowns | Possessions | TD a possession | FG tries | FG made | XP made | Safeties | Two-point tries | Possessions a side | Overtime |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2004 | 428 of 663 | 25.38 | 3.19 | 13.30 | 0.239 | 1.57 | 66.5% | 95.8% | 0.041 | 5.8% | 13.95 | 1997 |
| 2005 | 534 of 664 | 26.04 | 3.26 | 13.20 | 0.245 | 1.57 | 69.4% | 96.0% | 0.050 | 6.7% | 13.84 | 1997 |
| 2006 | 614 of 714 | 23.63 | 2.95 | 11.99 | 0.245 | 1.44 | 70.6% | 95.7% | 0.042 | 6.6% | 12.57 | 1997 |
| 2007 | 609 of 712 | 27.37 | 3.40 | 13.32 | 0.253 | 1.70 | 72.4% | 96.4% | 0.036 | 6.0% | 13.97 | 1997 |
| 2008 | 678 of 717 | 26.19 | 3.29 | 12.46 | 0.263 | 1.55 | 70.3% | 96.4% | 0.044 | 4.2% | 13.06 | 1997 |
| 2009 | 691 of 714 | 26.15 | 3.24 | 12.44 | 0.260 | 1.61 | 73.5% | 96.0% | 0.036 | 5.9% | 13.04 | 1997 |
| 2010 | 691 of 718 | 27.14 | 3.42 | 12.53 | 0.271 | 1.49 | 74.1% | 96.5% | 0.031 | 4.5% | 13.13 | 1997 |
| 2011 | 698 of 715 | 27.32 | 3.45 | 12.70 | 0.270 | 1.50 | 71.9% | none named | 0.034 | 8.4% | 13.31 | 1997 |
| 2012 | 714 of 732 | 28.32 | 3.58 | 12.85 | 0.276 | 1.54 | 73.5% | 96.5% | 0.028 | 5.4% | 13.47 | 1997 |
| 2013 | 733 of 737 | 28.42 | 3.59 | 13.02 | 0.274 | 1.47 | 75.4% | 97.0% | 0.031 | 4.6% | 13.65 | 1997 |
| 2014 | 741 of 760 | 28.42 | 3.58 | 13.10 | 0.271 | 1.59 | 72.5% | 96.8% | 0.028 | 4.2% | 13.74 | 1997 |
| 2015 | 756 of 765 | 28.50 | 3.57 | 13.10 | 0.270 | 1.61 | 73.7% | 97.1% | 0.039 | 4.4% | 13.74 | 1997 |
| 2016 | 743 of 760 | 28.97 | 3.66 | 12.99 | 0.279 | 1.51 | 75.5% | 96.8% | 0.043 | 4.8% | 13.61 | 1997 |
| 2017 | 767 of 776 | 27.91 | 3.52 | 12.80 | 0.272 | 1.54 | 73.1% | 96.9% | 0.029 | 4.8% | 13.42 | 1997 |
| 2018 | 759 of 772 | 28.32 | 3.58 | 12.71 | 0.280 | 1.48 | 74.1% | 97.0% | 0.042 | 5.7% | 13.33 | 1997 |
| 2019 | 769 of 774 | 27.85 | 3.50 | 12.50 | 0.278 | 1.54 | 74.8% | 97.8% | 0.019 | 6.0% | 13.10 | 2019 |
| 2020 | 526 of 534 | 28.77 | 3.64 | 12.41 | 0.290 | 1.54 | 73.7% | 97.5% | 0.029 | 7.5% | 13.01 | 2019 |
| 2021 | 735 of 770 | 27.54 | 3.43 | 12.13 | 0.281 | 1.58 | 75.0% | 98.0% | 0.044 | 6.1% | 12.72 | 2021 |
| 2022 | 742 of 776 | 27.15 | 3.37 | 12.19 | 0.276 | 1.55 | 77.0% | 98.5% | 0.036 | 8.1% | 12.78 | 2021 |
| 2023 | 782 of 792 | 26.59 | 3.30 | 11.98 | 0.273 | 1.58 | 75.2% | 98.6% | 0.024 | 8.2% | 12.56 | 2021 |
| 2024 | 777 of 798 | 26.82 | 3.32 | 11.82 | 0.279 | 1.59 | 75.8% | 98.3% | 0.035 | 8.7% | 12.39 | 2021 |
| 2025 | 806 of 808 | 26.16 | 3.22 | 11.65 | 0.273 | 1.59 | 76.5% | 98.8% | 0.030 | 8.4% | 12.21 | 2021 |
| 2024–25 | 1,583 of 1,606 | 26.48 | 3.27 | 11.73 | 0.276 | 1.59 | 76.1% | 98.6% | 0.032 | 8.6% | 12.30 | |

The fast game of the 2010s shows in the possessions (13.1 a team-game in 2014 and 2015, 11.65 in 2025, the clock running
on after a first down since 2023), more than in the touchdowns a possession. So does the rulebook of the 2000s: 13.2–13.3
possessions a team-game in 2004, 2005 and 2007, but 12.0 in 2006, whose clock started when a kickoff was kicked and, on a
change of possession, when the ball was marked ready (2007 went back), and 12.5 from 2008, when a 40-second play clock came
in and the clock restarted, outside each half's last two minutes, once a runner out of bounds was spotted. Field goals
were made less often (66.5% in 2004 to 72.4% in 2007, 73–77% since), touchdowns a possession rarer (0.24–0.26).

**Before 2004** (since 2026-12-11, [Seasons before 2004](#seasons-before-2004)). ESPN's tables begin with 2004, so a
season before it is 2004's row moved by the NCAA's national trends (its FBS records book's "Major-College Statistics
Trends", every game of a major school; `scripts/data/cfb-early/ncaa-trends.json`, `earlyFigures` in
`scripts/build-college-scoring.mjs`): its touchdowns, points and field goals made a team-game sit from 2004's as the
NCAA's do, its field goals tried at the NCAA's share made (tries from 1965; 1965–1967's share before), its extra points
at 2004's share of the touchdowns made at the NCAA's kick rate. No source counts possessions or safeties, which stay
2004's, and there is no overtime before 1996. A team-game: 15.6 points in 1962 and 14.4 in 1964 (the last season of
limited substitution, the lowest), 20.3 in 1970, 19.6 in 1980, 23.3 in 1990, 25.7 in 2003 (2004: 25.4); field goals tried
0.46 in 1962, made 45%, 1.68 in 1985 at 64%, 1.53 in 2003 at 68%. Seasons from 1962 carry a row (`FIRST_COLLEGE_SEASON`),
those without a file of their own (1962–1965, 1967) none played. Such a season sits further from today's rates than the
spread allowance's second-order reading holds, so its touchdown and field-goal shifts at the average matchup are widened
by κ = √(1 + π s²V/8) (s the edge's slope, V today's spread of pairings): a league's mean rate moves in log odds 1/κ as
far as the rate at the average matchup does across a normal spread of pairings. The seasons from 2004 are not widened.

**How a season's figures become its rules** (`collegeSeasonRules`). The possession model is today's (late-game
play-calling, the college scale, the home edge); only its rates move, each by as far as the season's sits from 2024 and
2025's, measured the same way from the same tables:

- **Possessions a side:** today's 12.3 times the season's possessions a team-game over 2024 and 2025's (12.2 in 2025 to
  14.0 in 2004 and 2007), `driveRange` as wide about them as today's 9 to 16.
- **Touchdowns and field-goal tries:** at its own average matchup (`COLLEGE_SEASON_MATCHUPS`: its schools' mean offence
  less mean defence, `public/college-football/cfb-<year>.json`; the built-in schools' for a season without its file), a
  drive's touchdown odds, and its field-goal-try odds when it ends in none, sit from today's at the built-in schools'
  average matchup as far, in log odds, as the season's touchdowns a regulation possession (and its field-goal tries on
  one that ended in none) sit from 2024 and 2025's; less the allowance for its schools' spread beyond today's
  (`spreadAllowance`, as the NFL's, at the college edge's slopes, 0.075 and 0.025 times the scale 1.57). The computed
  seasons' schools average an edge of about 0.2 (2018) to 1.3 (2012) and spread about 19 to 27, against the built-in
  schools' 0.51 and 27.6.
- **Field goals and extra points made:** by the season's average kicker (about 77 in every season's file, 76 for the
  built-in schools), today's 76.1% and
  98.3% moved as far in log odds as the season's sit from 2024 and 2025's (field goals 66.5% in 2004 to 77.0% in 2022;
  extra points 94.8% in 2006 to 98.6% in 2025), within today's ranges about them; a kicker's rating point moves extra
  points by as much more than today's 0.3 in a hundred as the season missed more (`xpSlope`).
- **Safeties:** today's rate a possession, times the season's over 2024 and 2025's.
- **Two-point tries:** today's, made 46.1% and gone for after about 8% of touchdowns: no source names them. The scoring's
  check above gives 4–6% of touchdowns from 2009 to 2018 and 8% from 2022 (8.6% in 2024 and 2025 by the same count), so
  the earlier seasons likely went for two about half as often; but walk-off touchdowns and unnamed missed kicks are in
  that count, so it is not played.
- **Overtime:** its day's (below). Its possessions from the 25 (today's estimates: a touchdown half the time between
  equals, else a field-goal try three times in four, made seven in ten) move as the season's drives and kicks do.

**Overtime by era.** The NCAA's overtime of each season's day, as optional fields of the rulebook (`collegeOvertimeRule`):
the first period whose touchdowns must go for two (`otTwoFrom`) and the first period of two-point plays (`otPlaysFrom`,
null for none). A rulebook without them plays today's (`collegeOvertimeOf`), so the built-in season's games are what
they were, draw for draw.

| Seasons | A possession each from the 25 | Touchdowns go for two | Two-point plays, one each from the 3 |
| --- | --- | --- | --- |
| To 1996 (1996's rules; before 1996 a level game stood as a tie) | every period | never | none |
| 1997–2018 (the 1997 rules) | every period | from the third period | none |
| 2019 and 2020 | the first four periods | in the third and fourth | from the fifth period |
| 2021 on, and the built-in season | the first two periods | in the second | from the third period |

The first period's touchdowns are kicked in every era (the rules left the try to the team, and the model kicks), and
under the 1997 rules the second's too. A season before 1996 had no overtime: its level games stood as ties, which a
conquest cannot settle, so it plays the first overtime, 1996's, in which every touchdown's try is kicked (the
[seasons before 2004](#seasons-before-2004)). The 1997 rules have no shoot-out: periods of possessions go on until one decides
the game, here at most `maxOvertimes` (8) and then the decisive two-point play, as today. Between two of 2013's average
schools 61% of overtimes end in the first period, 24% in the second, 11% in the third and 4% go on; under today's rules
the forced two-point try of the second period ends 31% there and only 12% reach the third.

The live chart (`collegeChain`, `collegeLeadAt` in `src/engine/winProbability.js`) plays each era's overtime: a season
whose overtime is not today's carries its periods on the live model (`twoFrom`, `playsFrom`), and its chain is exact for
the simulation before form, as today's is. In a period of possessions a lead is the trailing side's one answer (with the
two-point try where the rules require it: a touchdown and two level 8 in a 1997 third period); in a period of plays a
two-point play levels 2.

**Sources** (read 2026-11-18):

- Overtime in every Division I-A game from 1996, the 1995 bowl games' system: Wikipedia, "1996 NCAA Division I-A
  football season", `https://en.wikipedia.org/w/index.php?oldid=1358960662`.
- From the third overtime period a touchdown must go for two (from 1997): Wikipedia, "1997 NCAA Division I-A football
  season", `https://en.wikipedia.org/w/index.php?oldid=1372100265`.
- From the fifth period each team lines up at the 3 for a two-point try instead of snapping from the 25 (from 2019):
  Wikipedia, "2019 NCAA Division I FBS football season", `https://en.wikipedia.org/w/index.php?oldid=1384258209`.
- From 2021 a touchdown must go for two from the second period (before, the third), alternating two-point tries from the
  third (before, the fifth), the first period's try still the team's choice: Wikipedia, "2021 NCAA Division I FBS
  football season", `https://en.wikipedia.org/w/index.php?oldid=1381333026`.
- Possessions from the opponent's 25; the first four each in 2019 and 2020 and the first two since 2021, then two-point
  tries from the 3; the 2018 LSU–Texas A&M game (74–72) behind the 2019 change; Illinois–Penn State's nine periods (2021),
  the longest FBS game: Wikipedia, "Overtime (sports)", `https://en.wikipedia.org/w/index.php?oldid=1383118578`.
- The game clock no longer stopped for a first down but in each half's last two minutes, from 2023: Wikipedia, "2023 NCAA
  Division I FBS football season", `https://en.wikipedia.org/w/index.php?oldid=1377196806`.
- 2006's clock, started when a kickoff is kicked and, on a change of possession, when the ball is marked ready: Wikipedia,
  "2006 NCAA Division I FBS football season", `https://en.wikipedia.org/w/index.php?oldid=1380681562`; both undone for
  2007, which also moved the kickoff from the 35 to the 30: "2007 NCAA Division I FBS football season",
  `https://en.wikipedia.org/w/index.php?oldid=1383652807`; 2008's play clock (25 seconds kept only for administrative
  stoppages and penalties) and the clock restarting when a runner out of bounds is spotted, outside each half's last two
  minutes: "2008 NCAA Division I FBS football season", `https://en.wikipedia.org/w/index.php?oldid=1360588758` (read
  2026-11-20).

**Measured** (2026-11-18, the season files as the luck recalibration moved them, `scripts/college-football-eras.test.mjs`):
each season's own schools, every school against every fourth other four times (about 19,000 games), score as far from
today's as their league did from 2024 and 2025's, within +0.09 to +0.47 points a team-game, their touchdowns within 2%
(−0.16 to +0.35 points before the recalibration); 2004–2008, whose rates sit furthest from today's, within +0.41 to
+0.61 and 2.6% (the test allows 0.7 points and 3%). Over conference pairings only, as
today's rules were fitted, the seasons score up to 1.2 points above (+0.40 to +1.17): their computed schools differ more
within a conference than College Football 27's (the spread of a conference pairing's edge 13.3 to 20.5, against 11.4),
and the allowance is for all pairings, as the NFL's is. On their own schedules, mostly conference games, they score 1.0
point a team above their real seasons ([Luck and form](#luck-and-form)). The seasons before 2004 (2026-12-11, each with its file,
measured the same way, as many draws a pairing as make about 19,000 games): within −0.10 to +0.58 points a team-game and
−0.5% to +2.4% touchdowns, except 1966, whose 11 schools' defences outweigh their offences more than any other season's
(a mean edge of 0.8 points against 1.0 to 1.8): −0.57 points and −3.3% touchdowns, which the test allows a field of
fewer than 12 schools (4%). 1962 and 1964, on the built-in schools, +0.12 and +0.19. They are not replayed on their own
schedules: their fielded schools played too few games against each other.

**Estimated, not measured:** the overtime possessions' odds (as today's, moved with the season); two-point tries
(today's); 2011's extra points (its neighbours'). ESPN's drives do name overtime's possessions from the 25: from 2014 to
2025, 948 of the first two periods' that name their end finished in a touchdown 56% of the time, in a field-goal try on
72% of the rest, made 73.5%, near today's estimates (50%, 75%, 70%); the second side's answers are played to the score,
so they are not fitted, and today's estimates stand so the built-in season's draws do not change.

## Not done

- No game-rated season but College Football 27's. EA's site keeps only the current edition, and the one full copy of
  College Football 26 found forbids automated copying; 2004–2025 are computed ([Earlier seasons](#earlier-seasons)).
- Before 2004 a season fields only the major schools whose players its sources name ([Seasons before
  2004](#seasons-before-2004)): of each season's 104–144 major schools 11 to 43 field, 1,008 school-seasons
  in all, and 1962–1965 and 1967 (three to six schools each) are not offered. Generated players could field the rest, and are not used: nothing is
  invented. Their schools show today's logos (no period logo is researched for them yet).
- 2004–2008 play rebuilt rosters ([Rebuilt rosters](#rebuilt-rosters)): about one squad player in eight was not on his
  school's roster that season (a signing who never enrolled or had left), 2004's and 2005's squads hold under half the
  players their real rosters would give (few of their senior linemen, whose classes of 2000 and 2001 the source lacks),
  and seven schools of 2004, three of 2005, one each of 2006–2008 cannot field, their recruits too thinly listed.
- 2009–2013's defenders are ranked without tackles or sacks (plays before 2014 name no tacklers): by interceptions,
  recruiting and years, which order EA's ratings at 0.64–0.74 against 0.77–0.80 from 2014.
- College games end too close: the NFL's late-game play-calling, which college football plays, closes them more than the
  FBS's coaches do (46% of conference games within a score against 39%, 14% by exactly 3 against 9–12%, 27% by 21 or
  more against 30%), and in a mismatch it lets a two-score lead slip a little more often than the real game does. Who
  wins hardly moves; a college chart of its own, fitted to these margins, would also move the overtime share.
- The drive model's own luck is a little above the real game's (15.0 points about a season's SRS with no form at all,
  against 14.3), so Balanced keeps only half the NFL's form ([Luck and form](#luck-and-form)), and 2012, 2013 and 2015
  spread their standings 0.012–0.016 more in life than the model gives them.
- The computed seasons score about a point a team above their real seasons on their own schedules: the allowance for
  their spread is for all pairings, and their conference pairings sit further apart than College Football 27's.
- Overtime's possession odds are estimates; the edge scale and the rates are fitted to conference seasons, not to
  non-conference games, whose mismatches are wider.

## Tests

`scripts/college-football.test.mjs`: the schools rebuild byte for byte; every school fields 23 natural starters; the
college rules, their form half the NFL's in log odds; 3,000 games with a winner, a feed that adds up and FBS-like
scores; college overtime's periods, tries and two-point plays; favourites, upsets and the home edge; the feed copy and
scorer lines, live and archived; the live chart against simulated odds and its overtime chain against simulated
overtimes; the map (one territory per school around its stadium, the shared counties' cuts, Hawaii, the empty states)
and a seeded campaign to a champion; setup; the squad screen; and the running App launching on the FBS map, saving and
resuming. `scripts/club-maps.test.mjs` holds the map to the state rule (Hawaii is the FBS map's own); `npm run smoke`
adds an FBS duel with the live ticker and an FBS resume.

`scripts/college-football-eras.test.mjs` ([Rules by era](#rules-by-era)): the built-in season keeps today's rules, its
draws pinned by digests (version 2's), and the NFL its own (digests taken before the seasons' rules came in, unchanged by
the luck recalibration); the overtime by year; every season's rules, one sport object each; the scoring readers on a
made-up season; the scoring table rebuilt (`--check`, byte for byte where `data-src/` has the tables), every point adding
up and 2024–25 against cfbstats.com; every season scoring like its league; each era's overtime periods and tries in
simulated games; the clock, ticker and setup; and the live chart's chain against simulated overtimes in each era, its
kickoff against the odds and its leads by era.

`scripts/simulation-realism.test.mjs` ([Luck and form](#luck-and-form)): the built-in season's conference seasons score
(points, touchdowns, field goals made), spread (the schools' average conference margins), go to overtime and try for two
as the FBS's of 2024 and 2025 did; every computed season replayed on its own schedule spreads its standings within 0.02
of the real season's, the twenty-two within 0.006 on average, its luck, overtime and points within reach of the real
season's.

`scripts/cfb-seasons.test.mjs` ([Earlier seasons](#earlier-seasons)): the readers on invented rows (positions, generic
backs, names' tags, recruiting by name and school, box-score categories, the schedule's schools and its twin games, the
recruiting classes' repaired team ids, a rebuilt roster's four kinds of player and the 2004–2005 reading of a player no
class lists, the 3:2:1 window, shrinkage, the standardised signals, the least-squares weights, the rating by rank and at
full depth); the frozen weights against the calibration; the rebuilt seasons' placements and the rebuild's validation
(`rebuild-check.json`); every snapshot's squads, gaps and left-out schools, its SRS, targets and moves recomputed from its
own games (2020's with its loose conferences held toward 2019 and 2021); the SRS with priors equal to srsOf's without
them, and holding a loosely linked group on invented games; the loose conferences (2020's five, no other season's), δ²
measured again from the snapshots (173 conference-seasons, 2.5) and the MAC of 2020 back among the weakest; every national
champion among its season's five strongest; the snapshots rebuilt byte for byte from the
pinned sources where `data-src/` has them (2006, 2011 and 2025; `npm run sync:cfb-seasons -- --check` does all, and
`-- --validate --check` the validation); every season, its listing and audit rebuilt; each season on its era's map with
the conferences of its day, Idaho playing 2004–2008 and none after, Hawaii every season, New Mexico State's 2020 left
out; the loader's refusals; the sport bound to a season; and the running App listing the seasons ("2013"),
launching 2010's and 2021's schools on their era's maps, saving and resuming. `scripts/parquet.test.mjs` holds the Parquet reader
to files a minimal writer makes; `scripts/club-maps.test.mjs` holds the era maps.

`scripts/cfb-early.test.mjs` ([Seasons before 2004](#seasons-before-2004)): the readers on invented pages (Howell's index
and a school's page, a season's games from both schools' pages and a score they disagree on, Pro Football Archives' draft
list and roster, an honours line and a heading's position, an article's roster template, depth chart and four kinds of
listed roster, a schedule's home stadium in both template forms, the infobox's stadium and a stadium's page); one player
however his sources spell or place him, a full roster closed to the rest, each two-way player where his school most
needs him, a value; every early snapshot's squads (23 named players or more, the lineup of the day short of at most two
places, the game's gaps documented, the move never reordering a position), its left-out schools, its SRS and moves
recomputed from its own games with a conference of absent schools left apart; each fielded national champion among its
season's eight strongest by the SRS, most among the five (1968's Ohio State sixth, 1980's Georgia and 2002's Ohio State
eighth, who won close games); and, where `data-src/cfb-early/` holds the pinned sources, the value table refitted to the
same figures (`--tune`), three snapshots and the manifest rebuilt byte for byte (`npm run sync:cfb-early -- --check`
does every season).

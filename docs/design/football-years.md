# Football years: data sets beyond the built-in season

Status: implemented for local CM 01/02 data sets, 2026-10-24; the built-in
earlier seasons from EA's FIFA 15 – EA FC 24 launch rosters and an
always-visible Season choice, 2026-10-30; FIFA 07 – FIFA 14 from two scrapes of
EA's rosters, and the earlier basketball seasons from 2K Archive's NBA 2K
ratings, on maps of their eras, 2026-10-30; FIFA 05 and FIFA 06, nations only,
2026-11-07; five seasons before them, 2002/03 to 1996/97, from SI's CM 01/02, CM3
and CM 97/98 databases and SWOS 96/97's national squads, 2026-11-08; the federations
of every season from 1961/62, with those of their day (the Soviet Union, the CIS,
Yugoslavia, FR Yugoslavia, Czechoslovakia, West Germany and Zaire) under their own
names and flags, 2026-11-09 ([Federations of the day](#federations-of-the-day-196061-to-199596));
2000/01 and 1999/00 from SI's own CM 00/01 and CM 99/00 databases, read from their
retail CDs, SWOS 94/95 and 95/96 with their clubs, read from the game's own team
files, and the two fan-made CM databases of 1993/94 and 1989/90, 2026-11-09; the basketball
seasons no game rated, 1960/61 to 1997/98, computed from Basketball-Reference's
statistics, 2026-11-09; the nine World Cups from 1961/62 to 1993/94 as computed
seasons, 2026-11-10 ([Computed World Cup seasons](#computed-world-cup-seasons)); 2003/04 from Alex Sawczuk's fan-made
October 2003 update of SI's CM 01/02, built 2026-11-09 and shipped by the user's choice of 2026-11-10; the 24 seasons
between the World Cups, 1962/63 to 1992/93, computed from Wikidata's national-team records, 2026-11-13
([Computed national-team seasons](#computed-national-team-seasons)), so that every year has a season; 1960/61,
computed alike, with the federations of its day (the United Arab Republic among them), and 1996/97's clubs, read from
SWOS 96/97's own team files, 2026-11-14 ([Sensible World of Soccer 96/97](#sensible-world-of-soccer-9697-199697)); the EA
seasons' national XIs that EA leaves short, filled with players capped for their nation that season and rated from its
Elo, 2026-11-18 ([Computed fills](#computed-fills)); every season on one scale, each fielding every nation of its day that
played, generated players in the places no source names, and the Season choice by years alone, 2026-12-04
([Every nation, one scale](#every-nation-one-scale)). The CM 01/02
path now runs on real databases (SI's own and the CM3 port); the community's
still need a forum login. Sources and terms are in
[football-year-sources.md](football-year-sources.md); the permission requests in
[football-year-permissions.md](football-year-permissions.md).

## Goal

A football campaign can be played on a **data set** other than the built-in one.
A data set is one dated database turned into nations and clubs. There are two
kinds:

- **The built-in earlier seasons** (2004/05 to 2025/26): one EA FIFA / FC
  roster each, committed under `public/football/ea-*.json` and offered in every
  setup. See [Built-in earlier seasons](#built-in-earlier-seasons). Before them,
  twelve more from 2003/04 back to 1989/90: Alex Sawczuk's fan update of SI's CM
  01/02, SI's own CM 01/02, CM 00/01 and CM 99/00 databases, its CM3 and CM 97/98
  data, three editions of Sensible World of Soccer, and two fan-made CM databases.
  See [Seasons before FIFA 05](#seasons-before-fifa-05). Before those, the World Cups of
  1962 to 1994, nations only, their ratings computed from the nations' Elo and the
  players' records. See [Computed World Cup seasons](#computed-world-cup-seasons). And
  before and between the World Cups, 1960/61 and every other season from 1962/63 to
  1992/93, computed alike from Wikidata's national-team records. See
  [Computed national-team seasons](#computed-national-team-seasons).
- **Local CM 01/02 seasons**: a Championship Manager 01/02 database the user has
  downloaded, built on their computer. Until the database authors allow
  redistribution these stay local: the user puts the database in the ignored
  `data-src/cm0102/`, and the command-line builder writes the data set to
  `public/football/cm0102-*.json`, which git ignores (all but the six built-in
  ones, which the builder neither writes nor lists). When permission arrives,
  those files can be committed by removing one `.gitignore` line, and its scope
  should be recorded in the permissions note first.

The built-in data is the current season and the default: 2026/27, EA FC 27 + FM 26
for football and NBA 2K27 for basketball (until 1 November 2026 it was 2025/26,
EA FC 26 + FM 26, and 2024/25, NBA 2K25; both now play as earlier seasons, below).

## Terms

- **Data set id**: `cm0102-<yyyy>-<mm>`, from the database's release month, e.g.
  `cm0102-2026-05` (May 2026 update, season 2025/26). Two releases in one month
  take their variant as a suffix (`cm0102-2012-03-odb`, `cm0102-2012-03-sim`).
  An EA season is `ea-fifa-<nn>` or `ea-fc-<nn>` after its edition
  (`ea-fifa-18`, `ea-fc-24`). The built-in data has no id (`null`).
- **Year**: the season-end year, as in the sources note. `cm0102-2026-05` is year
  2026 and season "2025/26", like the EA FC 26 season, so a season can have several
  data sets (EA's, CM's December and May updates).
- **Version**: `<id>-<8 hex>`, the first 8 hex of the SHA-256 of the data set
  file's content without its `version` field. A save names the version it was
  built from.

## Pipeline

```
data-src/cm0102/<folder>/Data/*.dat        user's own download (ignored)
        │  npm run build:football-set -- --cm0102=data-src/cm0102/<folder>
        ▼
src/data/cm0102.js        parse the binary files (pure; Node and browser)
src/data/footballSetBuild.js  build the data set (pure; Node and browser), from:
src/data/cm0102Releases.js   known databases: label, season, release date, topic URL, DOB shift, file signature
src/data/cm0102Nations.js    CM nation name → game nation id, plus names deliberately without a team
src/data/footballFederations.js  per year: shapes held by another federation, shapes with no federation
        ▼
public/football/cm0102-<id>.json  one data set (ignored)
public/football/index.json  every local data set present (ignored), rebuilt each run
        ▼
src/engine/footballSets.js  list (with the built-in earlier seasons), load, validate, decode; year-bound sport
```

The builder fails rather than guess:

- It stops on a file that does not match the documented layout.
- It stops on a nation name that is neither mapped nor listed as having no team.
- It stops on a database it cannot identify unless `--label`, `--released`,
  `--url` and `--dob-shift` are given.

It never invents a player or a rating. A nation with fewer than eleven natural
players keeps exactly the players it has, as with the built-in data.
`--allow-unmapped` turns the unmapped-nation stop into a report, and those
players are then left out, not guessed.

The format is in [cm0102-format.md](cm0102-format.md). A database is identified
by the sizes of its `club.dat` and `staff.dat`, a pair that is unique across the
48 releases in `cm0102Releases.js`. The manifest gives each release's season,
release month, forum topic, author and per-field date shifts, and SI's own 3.9.x
databases are recognised the same way, as are SI's CM 99/00 and CM 00/01 files
([below](#sis-cm-0001-and-cm-9900-read-from-their-cds-200001-and-199900)). The builder also estimates the birth-year
shift from famous players' known birthdays, counting each person once. For an
unknown folder, a conclusive estimate that disagrees with `--dob-shift` stops
the build. For a known release, it raises a loud warning and the manifest's shift
is kept.

**Seasons ending before 1961 are refused** (`FIRST_YEAR`). 1960/61, the first
computed national-team season the game covers, is the first one accepted, and the federations
table covers every year from then on, with the federations of the day a season
of 1960/61 to 1995/96 plays under their own names and flags
([below](#federations-of-the-day-196061-to-199596)). Until 2026-11-09 the first
year was 1997, and until 2026-11-14 1962.

### Federations by year

A game nation takes part in year Y if its association was a FIFA member by
30 June Y, the end of season Y. Before then its shape is held by another
federation (`heldBy`), until `heldUntil` where that federation lost it earlier
(by the same cutoff), or neutral. From 1997 that affects these shapes
(`src/data/footballFederations.js`, each date from FIFA's page for the
association, read 2026-11-08):

| Shape | Until | Before then |
| --- | --- | --- |
| Bosnia and Herzegovina (070) | 1996 | neutral. FIFA member 3 Jul 1996, so it plays in every season shipped |
| Eritrea (232) | 1997 | neutral. FIFA member 1998 (FIFA gives 1 January, the year only) |
| Palestine (275) | 1997 | neutral. FIFA member 1998 (as Eritrea) |
| Mongolia (496) | 1998 | neutral. FIFA member 29 Jul 1998, after 1997/98's cutoff |
| Bhutan (064) | 2000 | neutral. FIFA member 1 Aug 2000 |
| Montenegro (499) | 2006 | held by Serbia (688): FR Yugoslavia, then Serbia and Montenegro. FIFA member 31 May 2007 |
| New Caledonia (540) | 2003 | held by France (250), as a French territory. FIFA member 2004 |
| Timor-Leste (626) | 2005 | neutral (Indonesia's occupation until 1999 was never recognised by the United Nations). FIFA member 12 Sep 2005 |
| South Sudan (728) | 2011 | held by Sudan (729) to independence. FIFA member 25 May 2012 |
| Kosovo (KOS) | 2015 | held by Serbia (688), FR Yugoslavia, until the United Nations took over its administration on 10 June 1999 (Security Council resolution 1244), so in 1996/97 and 1997/98; neutral from 1998/99, whose cutoff falls after that day. FIFA member 13 May 2016 |

Every other game nation's association was a FIFA member before 1996: the Soviet,
Yugoslav and Czechoslovak successor states by 1994. In the seasons from 1996/97,
built before identities, Serbia keeps its modern name and flag in its FR
Yugoslavia and Serbia and Montenegro years. The seasons before 1996/97 are below.

### Federations of the day (1960/61 to 1995/96)

Decided 2026-11-09, for the seasons before 1996/97 that the computed World Cup
seasons, SWOS 94/95 and 95/96 and the fan-made CM databases add (SWOS's and the
fan-made ones ship: [Seasons before FIFA 05](#seasons-before-fifa-05); so do the
computed World Cup seasons, [below](#computed-world-cup-seasons)).
`FIRST_YEAR` is 1961 (1962 until 2026-11-14, when 1960/61 was added), and
`src/data/footballFederations.js` gives every season from 1960/61 its federations, as the state on its cutoff (30 June of the
season-end year), in three parts. Every year from 1996/97 keeps exactly the
territory it had, and has no identity, so every season the game ships rebuilds
byte for byte.

**Admissions** (`shapes`). Every game nation whose association joined FIFA after
30 June 1961 has its date, 83 shapes from Cameroon, Guinea, Jamaica and Somalia
(1962, so out of 1960/61 alone), Australia (1963) and Algeria (1964) to
Kosovo (2016), each from FIFA's page for the association ("FIFA member since",
read 2026-11-09; `scripts/data/fifa-member-associations.json` keeps all 176 game
nations', and a test checks the table against it). FIFA gives 1 January where
it knows only the year, and that day is used, so such a nation counts from the
season ending in that year. Slovenia alone has a day from elsewhere: FIFA gives
1992, its association's article (Wikipedia, revision 1372391120) 3 July 1992,
the day Croatia and Ukraine were admitted. Before its admission a shape is
neutral, colonies included (the map has no colonial empires), unless it was part
of another game nation, which holds it, as Sudan holds South Sudan: Eritrea is
Ethiopia's until it became independent in fact on 24 May 1991, Bangladesh
Pakistan's until the surrender of 16 December 1971.

**Federations of the day** (`federations`). Each plays on its holder's shape
under its own name, FIFA code of the day (List of FIFA country codes, Wikipedia,
revision 1383938499) and flag, and holds its members' shapes, whatever their own
dates:

| Federation | Code | Flag | Holder | Holds | Seasons |
| --- | --- | --- | --- | --- | --- |
| Soviet Union | URS | `su` (new) | Russia (643) | the other 14 republics | to 1990/91 |
| CIS | CIS | `cis-1992` (new) | Russia (643) | Ukraine, Belarus, Georgia, Armenia, Azerbaijan, Kazakhstan, Uzbekistan, Turkmenistan, Tajikistan, Kyrgyzstan, Moldova | 1991/92 |
| Yugoslavia | YUG | `yu` (new) | Serbia (688) | Croatia, Slovenia, Bosnia, North Macedonia, Montenegro, Kosovo | to 1990/91 |
| FR Yugoslavia | YUG | `yu-1992` (new) | Serbia (688) | Montenegro, Kosovo (their own entries) | 1991/92 to 1995/96; barred to 1993/94 |
| Czechoslovakia | TCH | Czech (`cz`) | Czechia (203) | Slovakia | to 1992/93 |
| West Germany | FRG | German (`de`) | Germany (276) | nothing | to 1989/90 |
| Zaire | ZAI | `zr` (new) | DR Congo (180) | nothing | 1971/72 to 1995/96 |
| United Arab Republic | UAR | `uar` | Egypt (818) | Syria in 1960/61; nothing after | to 1970/71 |

- **The Soviet Union and the CIS** (Soviet Union and CIS national football team,
  Wikipedia, revisions 1384615907 and 1384484443). The Soviet team's last match
  was on 13 November 1991, and the Soviet Union ceased to exist on 26 December
  1991. The team played on as the CIS, approved by FIFA on 13 January 1992, until
  Euro 1992 (18 June 1992): twelve former republics, the eleven CIS members and
  Georgia, then outside the CIS, but not the Baltic states. Their associations
  take part from 1991/92 under FIFA's dates (1923); Estonia's first FIFA match
  after the Soviet years was on 3 June 1992. Ukraine joined FIFA on 3 July 1992,
  Belarus, Georgia and Armenia in 1992, the other seven in 1994, so 1992/93 has
  those seven neutral.
- **Yugoslavia** (revision 1378612036). The dates the work was asked to check
  decide 1991/92: by its cutoff FR Yugoslavia had adopted its constitution (27
  April 1992; Serbia and Montenegro, Wikipedia, revision 1384622516) and its
  association had been barred under the United Nations sanctions (31 May 1992),
  and Croatia and Slovenia joined FIFA only on 3 July 1992. So SFR Yugoslavia's
  last season is 1990/91 (its last match was on 25 March 1992), and in 1991/92 no
  shape of the old Yugoslavia fields a team. Croatia and Slovenia play from
  1992/93, North Macedonia from 1993/94 (16 June 1994), Bosnia from 1996/97.
- **FR Yugoslavia** (revision 1366001746) is barred to 1993/94 and plays from
  1994/95, its first match after the sanctions on 23 December 1994, under its
  name and its blue, white and red flag. Its identity stops with 1995/96: the
  seasons from 1996/97 were built before identities and play it as Serbia.
- **Czechoslovakia** (revision 1375198257) ended on 31 December 1992, but its team
  played the rest of the 1994 World Cup qualifiers as the Representation of Czechs
  and Slovaks until 17 November 1993, after 1992/93's cutoff. The Czech Republic
  and Slovakia played from February 1994, and FIFA dates Slovakia's association
  from 1994 (the Czech one from 1907), so 1993/94 has them apart. It flies the
  Czech flag.
- **West Germany** (Germany FR, FRG, revision 1384613198) until reunification on 3
  October 1990 (German reunification, revision 1383934904), after 1989/90's
  cutoff: its name and code only, under Germany's flag. **East Germany** had no
  shape on the map until 2026-11-10 (decided 2026-11-09: no new shape), so 1973/74
  had one World Cup finalist fewer. Since then the map of every season to 1989/90
  has it, cut from Germany along the inner German border, at the user's request
  ([Earlier maps](historic-maps.md)): it fields its 1974 finalists and the 1989/90
  database's East German clubs' players.
- **Zaire** (revision 1383080856): the DR Congo was renamed on 27 October 1971 and
  renamed back in May 1997, before 1996/97's cutoff.
- **The United Arab Republic** (added 2026-11-14 with 1960/61; United Arab Republic, revision 1381605934; Syria national
  football team, revision 1385534949). Egypt and Syria were one state from 22 February 1958 until Syria left on 28
  September 1961, after 1960/61's cutoff, and the Syrian team combined with Egypt's as the UAR's (FIFA files its
  records under Egypt); Syria played no match of its own from May 1957 to March 1963 (martj42's results). Egypt kept
  the name and flag until it became the Arab Republic of Egypt on 11 September 1971, and martj42's results name its
  team so to then, so 1961/62 to 1970/71 play Egypt alone under it (`UAR-EGY`), as tennis's seasons already did
  ([Earlier maps](historic-maps.md#names-of-the-day)). No season of those years fields Egypt (the computed seasons
  find eleven Egyptian players only from 1974/75), so no file changed; where Egypt fields no team, Syria's land is
  neutral in 1960/61.

A nation in a database named after a federation of its year plays for the
holder (`dayNationResolver`): SI's 'Soviet Union', 'Czechoslovakia', 'West
Germany', 'Zaire' and 'Commonwealth of Soviet States' (the CIS's `aliases`),
which `cm0102Nations.js` lists as having no team, as they have in any other year.

**Suspensions** (`suspensions`). A suspended association's shapes are neutral, and
so is every shape it holds:

| Association | From | To | No team |
| --- | --- | --- | --- |
| South Africa | 26 Sep 1961, suspended | January 1963, lifted | 1961/62 |
| South Africa | October 1964, suspended; expelled in 1976 | 3 Jul 1992, readmitted | 1964/65 to 1991/92 |
| FR Yugoslavia | 31 May 1992, the United Nations sanctions | December 1994 | 1991/92 to 1993/94, Montenegro and Kosovo too |
| China PR | 8 Jul 1958, left over Taiwan | 7 Jul 1980, readmitted by the 42nd Congress | to 1979/80 |

South Africa's dates come from its national team's article (revision 1384091000),
its expulsion at the Montreal Congress on 16 July 1976 from the South African
Football Association's (revision 1370236747), and its readmission from South
African History Online (`sahistory.org.za`, whose robots.txt allows ClaudeBot);
FIFA gives only the year of the new association, 1992. China's are from the
Chinese Football Association's article (revision 1375920796); the national team's
gives only the year 1979 for its return. A date known only to the month is kept
so ('1963-01'); none falls in a cutoff's June, so no day would change a season.
Suspensions from 1996/97 on are not listed: they would change the seasons already
shipped.

**Territory** (`territoryFor(table, year, { fields })`): a suspended shape is
neutral; a federation's member is merged into its holder in its years; any other
shape is held or neutral until its admission, as before; and a merged shape
whose holder is neutral, held itself, or, given `fields` (a nation id → whether
the season fields its team), fields no side, is neutral. A builder whose source
has no team for a holder passes `fields`: SWOS 94/95 has no FR Yugoslavia squad,
so Serbia, Montenegro and Kosovo are all neutral there.

**Identities** (`identitiesFor(table, year, { fields })`): `{ shape: { name,
code, flagId } }` for each federation of the year whose holder takes part and,
given `fields`, fields a side:

| Seasons | Identities |
| --- | --- |
| 1960/61 to 1970/71 | Soviet Union, Yugoslavia, Czechoslovakia, West Germany, United Arab Republic |
| 1971/72 to 1989/90 | Soviet Union, Yugoslavia, Czechoslovakia, West Germany, Zaire |
| 1990/91 | Soviet Union, Yugoslavia, Czechoslovakia, Zaire |
| 1991/92 | CIS, Czechoslovakia, Zaire |
| 1992/93 | Czechoslovakia, Zaire |
| 1993/94 | Zaire |
| 1994/95, 1995/96 | FR Yugoslavia, Zaire |
| from 1996/97 | none |

A season file carries them as `identities` (below). The loader checks them for
every men's football kind (`validateIdentities`): each names a nation the season
fields (listed with players, neither merged nor inactive), a name and a code of
three capitals that no other nation of the season plays under, and a flag in
`src/data/flags.js`; another sport's season may not have them. `decodeFootballSet`
keeps a frozen copy as `meta.identities`, and `seasonSport` plays it as
`playsAs`, as Great Britain plays on England's shape (`src/data/teams.js`
`nationIdentity`). So `buildTeam` names and flags the
holder's team, and the setup wall, the campaign, its map labels, Flags mode, the
chronicle and the saves show the Soviet Union with its flag; the land keeps its
name ("Ukraine, held by Soviet Union"). A saved team keeps its name, code and
flag, so a campaign resumes without the season file.

The CM 01/02 builder writes a season's identities (its holders with players),
fields a federation's members' players for it (`federationTeamOf`: a Ukrainian of
a 1989/90 database plays for the Soviet Union, a Slovak for Czechoslovakia), and
records both in its audit (`federations: { identities, pooled }`). A shape merged
into a nation without an identity (New Caledonia into France) keeps its players
apart, as before.

**Flags.** flag-icons has none of these, so five public-domain SVGs from
Wikimedia Commons are pinned in `scripts/data/historic-flags.json` (file page
revision, the original's SHA-256, licence) and committed under
`scripts/data/historic-flags/`. `npm run build:historic-flags` redraws each on
flag-icons' 640 × 480 canvas into `public/flags/`, keeping every original path:
the flag is scaled by its height to 480 and cut to 640 wide, at the fly for the
Soviet flag (its emblem is in the canton), evenly for the others; a plain field
becomes rectangles. `--check` rebuilds them byte for byte, and `npm run
test:flag-symbols` runs it.

| Flag id | File | Commons file | Licence (as the file page states) | Emblem kept upright on the map |
| --- | --- | --- | --- | --- |
| URS | `su` | Flag of the Soviet Union.svg | PD-RU-exempt | hammer, sickle and star |
| CIS | `cis-1992` | Flag of the CIS (UEFA Euro 1992).svg | PD-textlogo | the letters C.I.S. |
| YUG | `yu` | Flag of Yugoslavia (1946-1992).svg | PD-ineligible, PD-shape, PD-Yugoslavia | the star, its gold edge included |
| FRY | `yu-1992` | Flag of Serbia and Montenegro (1992–2006).svg | PD-SCGGov, PD-ineligible, PD-shape | none: three bands |
| ZAI | `zr` | Flag of Zaire (1971–1997).svg | PD-Democratic Republic of the Congo, PD-ineligible | the disc with arm and torch |

The four emblems have symbol profiles (`src/data/flagSymbols.js`; split by
`scripts/build-flag-symbols.mjs`, whose files for them name their public-domain
source). Their bounds are measured by `build-historic-flags.mjs` (the drawn
extent, the Yugoslav star's mitred gold tips included, rounded outward with a
one-unit margin), which checks the profiles against them. `npm run sync-flags`
leaves the five alone. `docs/design/flag-symbols-review.html` shows them on the
Soviet Union's, the CIS's, Yugoslavia's and Zaire's land.

**Checks.** `scripts/football-federations.test.mjs` (in `npm run
test:football-sets`): the table against FIFA's dates; territory and identities
of 1969/70 (the Soviet Union holding Ukraine and the Baltic states), 1973/74
(Zaire, and East Germany beside West Germany), 1981/82 (Yugoslavia holding Croatia), 1989/90
(Czechoslovakia holding Slovakia), 1991/92 and 1992/93 to 1995/96, and 1960/61 (the United Arab Republic
holding Syria, the four associations of 1962 out); the
suspensions; every year 1960/61 to 1995/96 consistent and none from 1996/97 with
an identity; the CM 01/02 builder's pooling and names; the loader's refusals; and
a 1969/70 campaign launched, drawn, flagged, saved and resumed as the Soviet
Union. `scripts/flag-symbol-layout.test.mjs` fits each historic emblem on its
federation's real land.

Spot check against history (2026-11-09): every one of the 176 men's World Cup
finalists of 1962 to 1994 (the Fjelstul World Cup Database's qualified teams)
takes part in its season, none neutral or held; East Germany in 1974 on its own
land since 2026-11-10 (before, it had no shape). They play as the Soviet Union in 1962, 1966, 1970, 1982, 1986 and
1990, Yugoslavia in 1962, 1974, 1982 and 1990, Czechoslovakia in 1962, 1970,
1982 and 1990, West Germany in every one from 1962 to 1990, and Zaire in 1974;
the 1994 finalists, Russia and Germany among them, all under their own names.

## Data set file (format 1)

```json
{
  "format": 1,
  "id": "cm0102-2026-05",
  "version": "cm0102-2026-05-1a2b3c4d",
  "year": 2026,
  "season": "2025/26",
  "label": "CM 01/02 · May 2026",
  "local": true,
  "source": {
    "provider": "CM 01/02 Update Team",
    "edition": "CM 01/02",
    "version": "May 2026",
    "snapshotDate": "2026-05",
    "url": "https://www.champman0102.co.uk/viewtopic.php?t=10604",
    "rawScale": 200,
    "conversion": "round(ca * 99 / 200)",
    "dobShift": 24
  },
  "nations": { "<nation id>": [strength, poolSize, [tuple, ...]] },
  "clubs": [ { "id", "name", "code", "league", "country", "col", "str", "squad": [tuple, ...] } ],
  "territory": { "merged": { "<shape id>": "<holder nation id>" }, "inactive": ["<shape id>"] },
  "identities": { "<holder nation id>": { "name": "Soviet Union", "code": "URS", "flagId": "URS" } },
  "coverage": { "players": 0, "nations": 0, "completeXIs": 0, "clubs": 0, "leagues": 0 }
}
```

- `nations` has an entry for **every** one of the 176 nations, even an empty
  one, so the hand-tuned built-in `fallbackStrength` never applies to another
  season (a computed World Cup season lists its finalists only, each with its
  eleven: [below](#computed-world-cup-seasons)). A set built before the map had the home nations lists none of
  `SCO`, `WAL` and `NIR`: it still loads, and England holds their land. An empty entry is `[40, 0, []]`, which is what `build-rosters` writes
  for an empty pool. Tonga, Samoa and the Cook Islands (`776`, `882`, `184`) are
  all listed or none: a builder lists them only when its source rates one of their
  players, and a set that lists none of them (every EA season, and any set built
  before they were on the map) fields no team of theirs, so their land stays
  neutral, as it would on the map the set was built for
  ([Pacific islands](pacific-islands.md)).
- A **player tuple** is `[cmId, name, fullName, ca, positionKeys, nationality,
  club, dateOfBirth]`:
  - `fullName` is `0` when it equals `name`.
  - `positionKeys` is a comma list of CM-derived keys (`gk`, `sw`, `lb`, `cb`,
    `rb`, `lwb`, `rwb`, `dm`, `lm`, `cm`, `rm`, `am`, `lw`, `rw`, `st`).
  - `club` is `''` without a club, and `dateOfBirth` is the real date (un-shifted)
    or `''`.

  `expandCmTuple` in `src/data/cmPlayers.js` rebuilds the game's
  `[name, pos, rating, sourceInfo]` from it, and the builder writes only tuples
  that rebuild exactly.
- **League ids** are the built-in ones (`Premier League`, `La Liga`, `Serie A`,
  `Bundesliga`, `Ligue 1`, `Eredivisie`, `Liga Portugal`), so a club theatre id
  means the same thing in every data set and saved theatre names resolve.
- `territory.merged` gives a shape to another nation's empire at kick-off.
  Montenegro is with Serbia until 2006, the same as Greenland with Denmark.
  `territory.inactive` shapes have no federation that year (Kosovo before 2016,
  Timor-Leste before 2006). They stay neutral land, as non-participants do in a
  continental theatre. Both come from `footballFederations.js`, keyed by
  year.
- `identities` (optional, men's football seasons of 1960/61 to 1995/96 only) names
  the federations of the day the season plays: its holder's team takes that name,
  code and flag ([Federations of the day](#federations-of-the-day-196061-to-199596)).
  A season without it plays every nation under its own.

### Ratings and positions

`rating = round(ca * 99 / 200)`, at least 1, from CM's current ability (1–200).
The raw value and scale stay in `sourceInfo`, as for FM. CM ratings are the
Update Team's own assessments, calibrated to the 2001 engine. They are not FM or
EA values, and the conversion does not claim they are equivalent.

A CM player is natural in a role when the position rating is at the natural
threshold and the side rating is too. Those keys map to the game's roles exactly
as FM's do: wingers count as forwards, wing-backs as defenders.

### Source evidence

```json
{ "id": "cm:<staff id>", "fullName": "...", "positions": ["DF", "MF"], "source": "cm0102",
  "edition": "CM 01/02", "version": "May 2026", "snapshotDate": "2026-05",
  "url": "<database topic>", "rawRating": 152, "rawScale": 200,
  "conversion": "round(ca * 99 / 200)", "nationality": "Bulgaria", "club": "PAOK",
  "dateOfBirth": "1996-11-11", "naturalPositions": ["rw", "rm"],
  "provider": "CM 01/02 Update Team" }
```

`expandCmTuple` builds the record. The loader's `expandSetPlayer` then adds the
database's `provider`, because five known releases come from other authors:
Sports Interactive's 3.9.x, Sawczuk's October 2003 and Helvete's September 2005.
The Source column reads "CM 01/02" and links to the database topic. The tooltip
names the provider and reads "Game rating converted from CM current ability".

## Built-in earlier seasons

**Clubs by results, since 21 November 2026.** Every earlier season's 124 clubs are Europe's strongest by
results ([the Europe maps](domestic-campaigns.md#the-europe-maps), `scripts/lib/europe-field.mjs`): its clubs ranked
on one scale across every country from the league and European cup results of the season, each matched to its squad
in the season's source, or in an EA season to the CM 01/02 Update Team's database of the same season where EA lacks the
club (`fill`, its ratings on EA's scale by `clubFill.scale`). Where the sections below speak of a season keeping
"Europe's strongest 124" of its sources' first divisions by their XIs, that is the rule of before; the clubs each
source offers, and their squads, are as they describe.

Twenty-two seasons ship with the game, every season from 2004/05 to 2025/26
(and twelve before them, [below](#seasons-before-fifa-05)).
[EA FC 25](#ea-fc-25) and [FIFA 07 to FIFA 14](#fifa-07-to-fifa-14) are described
below, and so are [FIFA 05 and FIFA 06](#fifa-05-and-fifa-06),
which have nations only. Ten, 2014/15 to 2023/24, are the launch roster
(update 2) of each EA edition from FIFA 15 to EA FC 24, from one Kaggle export
(`stefanoleone992/ea-sports-fc-24-complete-player-dataset`, `male_players.csv`,
180,021 rows, labelled CC0 by its compiler; EA's own rights are not cleared, as
for the built-in EA FC 27 data). `scripts/data/ea-seasons.json` names the export,
its download link and SHA-256, and the editions. 2025/26 is EA FC 26 update 4
(19 September 2025), the committed snapshot `scripts/data/ea-fc26.csv` the
built-in season came from until 2026/27 (manifest `snapshots`, pinned by
SHA-256). Like the other EA seasons it has EA's players only, so 80 nations
field a full XI where the built-in 2025/26 filled all 173 with FM. Its 316
generated players (EA's unlicensed Brazilian clubs, Mohammedan SC and Western
United, all born on 29 February) stay out, as they did from the built-in data.

`npm run build:ea-seasons` (`scripts/build-ea-seasons.mjs`, logic in
`scripts/lib/ea-seasons.mjs`) stops on any other file, so every season rebuilds
byte for byte. It writes:

- `public/football/<id>.json`, one data set per edition (about 310 KB), with
  `kind: 'ea'` (below);
- `src/data/footballSeasons.js`, the listing the setup shows before anything is
  fetched;
- `docs/design/football-seasons-audit.json`, per season: rows, coverage, the
  players of nations without a team, clubs per league and the clubs short of an
  XI.

How a season is made:

- **One roster.** An edition's rows must share one roster id (from each
  player's SoFIFA link, `/player/<id>/<slug>/<roster>`, absolute in older rows
  and relative in newer ones) and one roster date, or the build stops.
- **Nations by EA nationality.** The built-in rosters' aliases plus EA's older
  spellings (`Czech Republic`, `Guinea Bissau`, `Korea DPR`, `Swaziland`,
  `Brunei Darussalam`) and its website's `Holland` map nationalities to game nations. `EA_NO_TEAM` lists the
  nationalities without a shape on the map (Malta, the Faroe Islands and other
  small states); their players still play for their clubs. Scotland, Wales and
  Northern Ireland have shapes and teams. Any other unmapped name stops the build. Each nation fields
  its best natural XI with the squad pick the built-in rosters use. EA rates
  only part of the world, so 73–82 nations a season have a full XI of EA's own and the rest
  keep the players they have (an empty nation plays at 40). Since 2026-11-18 a nation that
  fields a side but is short of a natural XI has the places EA leaves empty taken by players
  capped for it that season, rated from its Elo and marked as estimates, as far as Wikidata
  names them ([Computed fills](#computed-fills)).
- **Clubs by competition id.** The export names each club's league as it is in a
  later edition (FIFA 15's Burnley is in "Championship"), but its `league_id` is
  the edition's own, so clubs are taken by id from every European first division the
  edition rates (`EA_LEAGUES`: the built-in club layer's 26 and Russia's, 67). A club needs
  eleven rated players, as build-clubs requires, and a season keeps Europe's strongest
  `TOP_CLUBS` (124) by results (since 21 November 2026; until then by the XIs' ratings, as the
  built-in season does, and until 14 November 2026 the seven big leagues' 132–134 clubs), filled
  from the Update Team's database where EA lacks a club: they and their strongest 32 play on the season's own
  [Europe maps](domestic-campaigns.md#the-europe-maps). The seven big leagues must each have
  a club; the audit lists every league's clubs, those kept and those short. Ids, codes and
  colours come from the same `presentClubs` as the CM builder.
- **Rest of World.** An edition files the clubs of a league it has no licence for under
  Rest of World (league 76): FIFA 20's Greek, Russian and Ukrainian clubs, Dinamo Zagreb
  and HJK. Such a club plays in the first division its `club_team_id` is in in the export's
  nearest other edition, the later of two as near (`restOfWorldLeague`: FIFA 20's Olympiacos
  is FIFA 21's Greek Super League club), and the audit names each (`restOfWorld`).
- **Territory** is `territoryFor(FOOTBALL_FEDERATIONS, year)`, as for CM sets:
  Kosovo has no team before 2015/16, and Sudan holds South Sudan in the older seasons.
- **Ratings** are EA's overall, 1–99, unchanged.

An EA set's `source` is `{ provider: 'EA Sports', edition: 'FIFA 18', update: 2,
roster: '180002', snapshotDate: '2017-09-18', url: <the export's page>, rawScale:
99 }`, with no `conversion`. A player tuple is `[eaId, name, fullName | 0,
overall, 'ST,LW', nationality, club, dateOfBirth, slug]`. `expandEaTuple` in
`src/data/eaPlayers.js` rebuilds the game's `[name, pos, rating, sourceInfo]`,
with `source: 'ea-fc'`, the edition, update, snapshot date and the player's
SoFIFA page for that roster, and `eaTupleOf` folds it back. The Source column
reads "FIFA 18" and links to that page.

### EA FC 25

No export of SoFIFA's kind has EA FC 25, the edition between the FIFA 15 – EA FC 24
export and the EA FC 26 snapshot, so 2024/25 joins two Kaggle files by EA's player
id (`scripts/lib/ea-site-seasons.mjs`, manifest `site`, run by the same
`npm run build:ea-seasons` through the same `assembleEaSeason`):

- **Ratings, nationality and club** from an export of EA's own ratings website
  (`nyagami/ea-sports-fc-25-database-ratings-and-stats`, `male_players.csv`,
  16,161 players, Apache-2.0 as set by its compiler), dated 26 September 2024, a
  week after the release. It has EA's overall, positions, name, nationality,
  league and club, and EA's age, but no date of birth.
- **Date of birth, full name and the clubs' usual names** from a SoFIFA scrape of
  3 June 2025 (`aniss7/fifa-player-data-from-sofifa-2025-06-03`, MIT as set by its
  compiler, no nationality). 85 of its rows are two fields short (a description
  spills over) and are skipped; 39 ids are listed twice, identically.

How they are joined:

- **The same person.** A player takes the June file's date of birth and full
  name only where EA's age agrees with it on 26 September 2024: the same age, or a
  year less, since EA's website counts from an earlier day of the year (427
  players). 13,451 of the 16,161 join; 2 are set aside because the ages differ by
  more, and the other 2,708 are not in the June file. Those keep EA's name as full
  name and have no date of birth (147 of the 2,306 players the season fields).
- **Full names** in the June file often end in the same name in another script
  ("Hakim Ziyechحكيم زياش"). The Latin part stands (1,359 names); a name with
  no Latin part of its own is not used.
- **Club names.** EA's website names some clubs its own way, among them the clubs
  it had no licence for: Inter is "Lombardia FC", Atalanta "Bergamo Calcio", Lazio
  "Latium", Paris Saint-Germain "Paris SG". Each club of Europe's first divisions takes the
  June name most of its launch players carry, more than half of them (Rennes is
  closest, at 15 of 25), so the club ids match the other seasons' and a winter
  transfer moves nobody. 44 clubs are renamed (`clubNames` in the audit). The build
  stops on a club the June file cannot name, and on two clubs that would share one
  name. A player of a club outside them keeps EA's club name. The website files a league's
  few licensed clubs under a name of its own ("Hellas Liga": Olympiacos, Panathinaikos,
  AEK Athens, PAOK), which `SITE_LEAGUES` reads as that league.
- **Spellings.** EA's website writes `Holland`, `Curaçao`, `St. Kitts and Nevis`
  and `St. Lucia`; the first is the Netherlands, the others have no team.
- **Roster.** Players link to SoFIFA's release roster of the edition, 250002
  (20 September 2024; SoFIFA's version menu, as archived on 24 September and 15
  October 2024, lists 250001 of 7 August, then 250002, 250003 of 26 September and
  so on), like FIFA 15 – EA FC 24's update 2. The season's date is the export's.
  EA's own website only ever shows the current edition, so its links would not.

Result: 75 nations field a full XI, 139 have players, and Europe's strongest 124 clubs
are there (25 of them from beyond the seven big leagues), all of them and the strongest 32
on the season's two Europe maps.
Four of its Top 124 clubs had no ground in `scripts/data/europe-clubs.json` under
these names (UD Las Palmas, CD Leganés, Montpellier HSC, Holstein Kiel); each takes
the row its country map gives, as the same clubs' rows under other names already do.

### FIFA 07 to FIFA 14

No single export covers the editions before FIFA 15, so these eight seasons
join two scrapes of EA's rosters by EA's player id
(`scripts/lib/ea-legacy-seasons.mjs`, run by the same `npm run build:ea-seasons`
through the same `assembleEaSeason`):

- **Ratings** from a FIFA Index mirror on Kaggle
  (`daguizer/fifa-2021-to-2005-complete-player-attributes`, licence "other" as
  set by its compiler; FIFA Index's terms forbid scraping): EA's overall,
  positions, full name and date of birth, but no nationality or club.
- **Nationality and club** from a SoFIFA scrape on GitHub (`Big-Data-FC/datasets`
  at commit `c6da23f`, no licence stated): nationality, club, league, short name
  and the player's SoFIFA page. Its own rating (`bov`) is SoFIFA's best overall
  at any position, not EA's, and is never read.
- **Roster dates** from a list of SoFIFA's dates per roster (`dates.json`,
  pinned by SHA-256; it has no source link).

`scripts/data/ea-seasons.json` (`legacy`) pins every file by SHA-256 and names,
per edition, the roster each file holds and the evidence for it. A player
missing from either file is left out, and nothing is borrowed from another
edition. Clubs come from each edition's SoFIFA league names of Europe's first divisions
(`leagues` per edition: the seven big leagues every year, such as `Portuguese Liga ZON
SAGRES`, and the 11–13 others its clubs file holds), and the season keeps Europe's
strongest 124 of them. The scrape names a club's league as it was later, so FIFA 07–14's
Rest of World clubs (Olympiacos, Galatasaray in FIFA 12–14) sit in their own leagues.
`Turks and Caicos Islands` joins `EA_NO_TEAM`.

- **Two rosters for FIFA 07 to FIFA 11.** The ratings file holds the August
  launch roster (`070001` …) and the clubs file the February winter update
  (`070002` …): the clubs file has players EA added in winter, and the six
  FIFA 08 players whose attributes changed in February keep their August values
  in the ratings file. These seasons carry `ratingsDate` (August) beside
  `snapshotDate` (February). Ratings barely moved in between: attributes agree
  for all but one of 10,149 FIFA 07 players and ten of 12,004 FIFA 08 players.
- **One roster for FIFA 12 to FIFA 14**: `120002` (February 2012), and each
  edition's last roster for FIFA 13 and 14, `130034` and `140052`. SoFIFA dates
  those September 2013 and 2014, but their squads are the season's: Bale is at
  Tottenham in 2012/13 and Vidić at Manchester United in 2013/14.
- **Positions.** FIFA Index's older codes map onto EA's current ones
  (`LEGACY_POSITIONS`: `SW` to `CB`, `LWM` / `RWM` to `LM` / `RM`, `LF` / `RF` to
  `CF`, and the side variants of central roles to the central role).
- **Invented names left out.** EA gave some players stand-in names (Mutu
  appears as "Teodor Petrovici" and "Andrei Murgu"). The manifest lists 33 such
  records of 10 people with the evidence for each: the same EA id under the real
  name in another edition, a second database naming the stand-in, or, for four
  FIFA 08–11 names, the same club, nationality and birth year as a proven FIFA 07
  stand-in. The build stops if a listed id or name is missing from its edition.
- **Damaged text stops the build**, except FIFA 12 player 168649, whose short name
  the scrape garbled: the build uses the ratings file's full name ("Aleksejs
  Višŋakovs", as spelt there) and records it in the audit.

A legacy season's `source` adds `clubsUrl` (the SoFIFA scrape) to `url` (the
ratings mirror), and `ratingsDate` where the two rosters differ. Full XIs run
from 49 (FIFA 09) to 69 (FIFA 12) of 173 nations.

### FIFA 05 and FIFA 06

SoFIFA starts with FIFA 07, so the scrape above has nothing for 2004/05 and
2005/06. The FIFA Index mirror does: EA's overall, positions, name and date of
birth. These two seasons are built from it
(`scripts/lib/ea-early-seasons.mjs`, run by the same `npm run build:ea-seasons`
through the same `assembleEaSeason`), and they differ from every other season in
two ways: they have no clubs, and a player's nationality comes from elsewhere.

- **Nations only.** Nothing here says which club anyone played for that season, so
  `clubs` is empty. `setHasClubs` knows these seasons by their ids, so the setup
  needs no file to tell. Only Nations list them. Choosing Clubs with one takes
  the nearest season with clubs (FIFA 05's 2003/04, FIFA 06's 2006/07), as
  choosing Nations with an NBA season takes the built-in season.
- **Nationality from the nearest later edition.** This is the one place a season
  takes a field from another edition, and FIFA 07 to FIFA 14 still take nothing.
  The same EA id in FIFA 07 or later gives the nationality. Nationality rarely
  changes: tried on FIFA 07, where the real one is known, it is wrong for 82 of
  8,872 players (0.92%), and for 2 of the 1,262 rated 75 or more.
- **The id must still name that person.** EA reused ids: FIFA 06's Anis Boussaidi,
  a Tunisian, has the id of FIFA 07's Ibrahim Said, an Egyptian. So the two records
  must have the same birth date, or names that agree word by word, an initial or a
  shortening counting as agreement ("C. Ronaldo", "Josh" for "Joshua"). A shared
  surname is not enough (`D. Brivio` and `Pierluigi Brivio`). 8 FIFA 06 and
  27 FIFA 05 rows fail this and are treated as having no later edition.
- **Wikidata for the rest.** Players who had retired by FIFA 07, among them Zidane,
  Bergkamp and Shearer, have no later edition. `npm run sync:early-nationalities`
  asks Wikidata (CC0), and `scripts/data/ea-early-nationalities.json` commits the
  answers (2,520 players), pinned by SHA-256 like every other input, so the seasons
  build offline. A player is matched to a footballer born the same day whose name
  agrees. 1 January is left out of that: it is usually a placeholder in the files,
  and it is where Wikidata keeps a date known only to the year. A player rated 70
  or more who is still unmatched, and whose name has at least two words, is looked
  up by name, and needs exactly one footballer of that name aged 17 to 42 that
  season. Where the facts come from: the SPARQL queries go to QLever's Wikidata
  endpoint (`qlever.dev/api/wikidata`, no robots.txt), because the Wikidata Query
  Service's robots.txt disallows `/sparql` for every agent (read 2026-11-10); QLever
  gave the cached Query Service answers back unchanged when tried (327 of 327
  statements, 91 of 91 names). The lookup by name used Wikidata's own search
  (`wbsearchentities` under `www.wikidata.org/w/api.php`), which its robots.txt
  disallows too, and no allowed source gives the same answers, so its answers of
  2026-11-07 for the 94 names searched are pinned in
  `scripts/data/ea-early-search.json`, the sync reads them there and never asks
  again, and a name not there is not searched. From its cache the sync writes the
  committed file again byte for byte but the retrieval date. The nationality is
  the senior national team (P54), else the country for
  sport (P1532) where citizenship backs it, else a youth or B national team, else
  citizenship (P27). Country for sport comes after the team because it can be
  wrong: Wikidata has Demis Nikolaidis, a Greece international, and Robson Ponte, a
  Brazilian, as Germany's. The answer must settle on one nation, so a citizen of the
  United Kingdom with no team stays unmatched, and so does anyone with two countries
  and nothing to choose between them. An entry names the spelling it was matched to,
  so it never reaches another person under the same id in the other edition. Tried
  on 447 FIFA 06 players whose FIFA 07 nationality is known, this agrees for 427
  (95.5%). Most of the others are young players who chose another federation after
  2006 (Assou-Ekotto, Folly, Ndjeng), which a player retired by then cannot do.
- **Checked by hand.** Seven real players these rules cannot settle (`early.checked`
  in the manifest, each with its reason), such as Pochettino, whose birth date is a
  day off under a one-word name, and Naybet, whose name the files misspell. The sync
  writes them as `evidence: "checked"`. A real player can still be left out when
  nothing settles them: Arie van Lent has two citizenships and no national team.
- **Left out.** A player with neither is left out, 745 of FIFA 06's 10,151 and
  1,290 of FIFA 05's 10,970. EA's stand-ins are among them: FIFA 06 renames
  Mutu "Petrovici Teodor" and Materazzi "Valerio Bernado" (see the FIFA 07
  exclusions in the manifest), and those names match nothing. Their real players are
  in FIFA 05 under their own names.
- **Birth dates.** Both files have many wrong ones, for the English leagues
  especially (Teddy Sheringham, born in 1966, is born in 1984). Where a later
  edition or a name-only Wikidata match has another date for the same person, that
  one stands (`datesCorrected` in the audit: 242 and 385).
- **Federations of that year.** A nationality from a later edition can be one that
  had no federation yet. Montenegro's players count for Serbia, which held its
  shape until 2006, and so for any nation `territoryFor` merges. Where no nation
  held the shape (Kosovo) they have no team, and with no club are left out.
- **One roster each.** FIFA Index lists one roster per edition, and SoFIFA has
  none so old. The roster id follows SoFIFA's pattern (`060001`), so saves and the
  loader treat these seasons like any other, and `snapshotDate` is the game's
  release in Europe (2005-09-30, 2004-10-08).
- **Links.** A player links to their page for that edition on FIFA Index
  (`https://fifaindex.com/players/1397-zinedine-zidane/fifa06`), where a later
  edition's player links to SoFIFA. FIFA Index's terms forbid scraping, and nothing
  here reads the site.
- **Names** are the mirror's full name, the only one it has, so a season can read
  "Manuel Cesar Rui Costa" beside "Ronaldinho".

The file's rows hold one field more than its header names, after every column
read (`readRatingsRows`' `extraFields`). A season's `source` adds `nationalities`, a
line naming where they come from. The audit counts each source of nationality,
lists the reused ids and names the best players left out. Full XIs: 54 in each of
FIFA 06 and FIFA 05 of 173, against 49–52 for FIFA 07–09; 119 and 116 nations have
at least one player. FIFA 06 takes 8,131 nationalities from later editions and
1,275 from Wikidata, FIFA 05 7,569 and 2,111. Each file is about 75 KB.

### Computed fills

Built 2026-11-18 under [computed-ratings.md](computed-ratings.md), which the user adopted on 2026-11-17: its "Where it
applies now" lists the EA seasons' short national XIs as a gap ("fill from capped players by step 1 and Elo, labelled
computed"). EA rates only part of the world, so a nation can field a side (its EA players hold at least half the
lineup) and still be short of eleven: it played its empty places at 40 and an outfielder in goal at −12. Those XIs agreed
with World Football Elo at only 0.74–0.82 in FIFA 05–09, against 0.82–0.90 over the full XIs, so the gap was coverage,
not EA's ratings. Now each place EA leaves empty in such a nation's natural XI goes to a real player capped for it
that season, rated so the XI meets the strength its Elo gives, and marked as an estimate wherever he is shown. Every EA
player keeps EA's rating; nothing is generated. The coordinating session set the method (Wikidata caps through QLever,
caps in the window, positions from Wikidata, the computed seasons' 3.2 points per 100 Elo, the marking); Claude chose the
line's level, the natural 4-4-2, the first-year rule and the hold below, and the user has not yet confirmed them.

| Season | Short nations | Filled | Players added | EA players out of position who lost their place | Fielded XIs under eleven, before → after | Spearman against Elo, before → after |
| --- | --- | --- | --- | --- | --- | --- |
| 2004/05 FIFA 05 | 24 | 23 | 67 | 26 | 13 → 0 | 0.802 → 0.879 |
| 2005/06 FIFA 06 | 22 | 22 | 73 | 36 | 12 → 0 | 0.817 → 0.900 |
| 2006/07 FIFA 07 | 28 | 28 | 109 | 48 | 18 → 0 | 0.762 → 0.889 |
| 2007/08 FIFA 08 | 34 | 34 | 103 | 54 | 14 → 0 | 0.744 → 0.888 |
| 2008/09 FIFA 09 | 37 | 37 | 102 | 56 | 14 → 0 | 0.760 → 0.900 |
| 2009/10 FIFA 10 | 25 | 23 | 59 | 39 | 8 → 1 | 0.790 → 0.834 |
| 2010/11 FIFA 11 | 20 | 19 | 39 | 19 | 10 → 0 | 0.779 → 0.804 |
| 2011/12 FIFA 12 | 20 | 19 | 47 | 19 | 8 → 0 | 0.835 → 0.834 |
| 2012/13 FIFA 13 | 27 | 25 | 78 | 27 | 14 → 0 | 0.794 → 0.863 |
| 2013/14 FIFA 14 | 30 | 25 | 59 | 20 | 14 → 0 | 0.819 → 0.852 |
| 2014/15 FIFA 15 | 24 | 18 | 58 | 17 | 12 → 1 | 0.831 → 0.852 |
| 2015/16 FIFA 16 | 25 | 18 | 43 | 18 | 11 → 4 | 0.845 → 0.884 |
| 2016/17 FIFA 17 | 25 | 16 | 32 | 16 | 15 → 9 | 0.876 → 0.898 |
| 2017/18 FIFA 18 | 27 | 16 | 40 | 7 | 15 → 7 | 0.856 → 0.869 |
| 2018/19 FIFA 19 | 23 | 8 | 22 | 2 | 12 → 9 | 0.877 → 0.878 |
| 2019/20 FIFA 20 | 26 | 12 | 22 | 6 | 14 → 12 | 0.876 → 0.881 |
| 2020/21 FIFA 21 | 29 | 14 | 27 | 5 | 16 → 13 | 0.889 → 0.898 |
| 2021/22 FIFA 22 | 29 | 11 | 22 | 1 | 18 → 13 | 0.882 → 0.887 |
| 2022/23 FIFA 23 | 27 | 9 | 14 | 3 | 15 → 9 | 0.871 → 0.874 |
| 2023/24 EA FC 24 | 31 | 10 | 17 | 3 | 12 → 10 | 0.863 → 0.868 |
| 2024/25 EA FC 25 | 30 | 9 | 16 | 4 | 14 → 11 | 0.800 → 0.812 |
| 2025/26 EA FC 26 | 32 | 4 | 8 | 1 | 17 → 16 | 0.832 → 0.845 |

"Short" is a fielded nation without a natural XI of EA's own (595 nation-seasons); 400 are filled with 1,057 players.
The Spearman is every fielded nation's XI strength against eloratings.net's Elo on 1 July of the season's first year,
as the roster audit's `npm run validate:football-elo` scores it (on the unmerged branch
`claude/roster-validation-quality-0702ce`; measured here with its code and its cached tables, outside the build). The fill
reaches far fewer nations after 2015: Wikidata's dated national-team records thin out there (a cliff after 2015/16 in
the stints that have a start), and the goalkeeper is the place it most often cannot fill.

**Every nation's places (2026-12-05).** Once the one scale fielded every nation of its day ([Every nation, one
scale](#every-nation-one-scale)), the places EA's players leave went to generated players wherever the fill did not
reach: every nation EA rates too thinly to field a side, and every place Wikidata names nobody for. The coordinating
session asked for real players wherever a source names them, so the fill now takes every nation of the day with an Elo,
and a second source: from 2007/08, the CM 01/02 Update Team's database of the season, the one its country maps and the
clubs EA lacks already come from (its use for national players is by the user's choice of 2026-12-05:
[football-year-permissions.md](football-year-permissions.md)). Nothing an EA season held before changed: no player lost
or re-rated, Wikidata's players of the first fill all kept.

| Season | Nations filled (of them EA fields none) | Wikidata's players | The database's players | Nations with eleven named, before → after | Generated starters, before → after |
| --- | --- | --- | --- | --- | --- |
| 2025/26 EA FC 26 | 81 (63) | 35 | 638 | 96 → 175 | 671 → 0 |
| 2024/25 EA FC 25 | 88 (70) | 75 | 644 | 94 → 175 | 710 → 0 |
| 2023/24 EA FC 24 | 82 (67) | 74 | 613 | 96 → 173 | 677 → 0 |
| 2022/23 FIFA 23 | 85 (67) | 81 | 626 | 100 → 176 | 699 → 0 |
| 2021/22 FIFA 22 | 87 (68) | 93 | 619 | 94 → 175 | 695 → 0 |
| 2020/21 FIFA 21 | 90 (69) | 98 | 620 | 93 → 175 | 700 → 0 |
| 2019/20 FIFA 20 | 91 (71) | 104 | 638 | 92 → 175 | 727 → 0 |
| 2018/19 FIFA 19 | 89 (75) | 136 | 618 | 92 → 175 | 746 → 1 |
| 2017/18 FIFA 18 | 92 (72) | 127 | 622 | 97 → 174 | 722 → 11 |
| 2016/17 FIFA 17 | 96 (74) | 188 | 578 | 93 → 174 | 748 → 12 |
| 2015/16 FIFA 16 | 95 (75) | 432 | 347 | 97 → 174 | 746 → 11 |
| 2014/15 FIFA 15 | 97 (78) | 551 | 259 | 96 → 172 | 770 → 21 |
| 2013/14 FIFA 14 | 106 (81) | 578 | 262 | 94 → 172 | 798 → 21 |
| 2012/13 FIFA 13 | 106 (81) | 696 | 174 | 94 → 173 | 796 → 9 |
| 2011/12 FIFA 12 | 104 (85) | 785 | 95 | 89 → 172 | 840 → 9 |
| 2010/11 FIFA 11 | 108 (89) | 820 | 76 | 84 → 166 | 882 → 30 |
| 2009/10 FIFA 10 | 112 (88) | 786 | 98 | 84 → 161 | 881 → 63 |
| 2008/09 FIFA 09 | 124 (87) | 870 | 82 | 86 → 165 | 887 → 41 |
| 2007/08 FIFA 08 | 123 (89) | 921 | 50 | 84 → 163 | 911 → 51 |
| 2006/07 FIFA 07 | 120 (92) | 941 | — | 80 → 148 | 948 → 133 |
| 2005/06 FIFA 06 | 117 (95) | 856 | — | 76 → 138 | 967 → 208 |
| 2004/05 FIFA 05 | 114 (91) | 828 | — | 78 → 136 | 945 → 205 |

2,207 nation-seasons are filled (1,727 of nations EA fields no side of) with 17,734 players: 10,075 of Wikidata's (1,057
of them the first fill's) and 7,659 of the databases'. Generated starters fall from 17,466 to 826 over the 22 seasons;
the generated starters and full XIs are `docs/design/football-norms-audit.json`'s, before (main at `a5090145`) and
after. The databases name enough for every nation that played from 2018/19 on; before 2007/08 Wikidata is the only
source, and its records thin out in the small nations. The one scale's fit now rests on all but a few nations of a
season, whose order agrees with Elo at 0.94–0.97 (0.82–0.91 before), as the fill rates its players from Elo.

How a season is filled (`scripts/lib/football-fills.mjs`, called by `assembleEaSeason` with the season's facts and,
from 2007/08, the Update Team's database of the season):

- **Who is short.** A nation of the day (taking part that year) with an Elo whose EA players do not make a natural XI,
  whether or not they field a side (`fieldsRealSide`'s rule); until 2026-12-05 only a nation they field, as the fill
  completed sides and made none. A nation EA fields no side of keeps every EA player, and one a capped player of his
  position displaces is listed beyond the XI (19 over the 22 seasons). Tonga, Samoa and the Cook Islands, whom no
  edition rates, are listed in every filled season so the fill can name their players (below).
- **Candidates.** The players of the nation's teams with a Wikidata stint (P54) covering the season's end year or the
  year before, each with his caps a year, halved when the stint covers only one of the two (the computed national-team
  seasons' figure, `seasonPools`). A stint Wikidata has not closed ends as its caps would run out at 8 a year; one with
  neither end nor caps, which national-team seasons leave out, covers its first year, its start being the debut
  (`wikidataTables`' `openFirstYear`: 8,971 of the 22,702 stints kept have no caps). A typed year such as 112020 is no
  day, so its stint has no start. A stint with 0 caps is no cap, and a player under 14 or over 45 when the season starts
  is in no pool (the national-team seasons' ages: his stint and his birth cannot both be right). A player Wikidata records
  as a woman (sex or gender, P21) is no candidate: her membership of a men's team is Wikidata's error (17 in the
  answers, among them three of Haiti's women's internationals filed under its men's team, who would have played for
  it in 2014/15 to 2021/22). Nobody EA rates in that edition is a candidate: one
  born the same day with a name word in common, or whose name agrees (`namesAgree`) and who plays for the same nation
  or was born the same year, is EA's player already. Serbia and Montenegro, a team of its own on Wikidata, plays as
  Serbia's shape (688). A label the roster audit calls damaged (`nameDamaged`: three of the 22,222, such as "Siёvush
  Asrori", a Cyrillic letter inside a Latin name) gives way to the title of the player's English Wikipedia article, less
  its disambiguation ("Siyovush Asrorov"); with no article he would be left out.
- **The XI.** A natural 4-4-2. EA's natural part stays (the squad pick's own: the most players in natural positions,
  then the highest ratings); each role it leaves short takes the candidates of that position, the most caps a year
  first (then caps for the nation by the season's end, then the lower Wikidata id). A place still empty keeps EA's own
  player out of position, as the unfilled squad had him, and only then takes a candidate out of position. So an EA
  player who played out of position gives his place to a capped player of that position: 427 over the 22 seasons, the
  formation's surplus (a third forward, a fifth midfielder, a second goalkeeper), among them Paolo Guerrero for Peru
  and Amr Zaki for Egypt in 2008/09. A squad stays at most eleven, as every EA season's does, but for a nation EA
  fields no side of, whose displaced players stay on the bench.
- **The Update Team's players** (from 2007/08). The places still empty go to the players the CM 01/02 Update Team's
  database of the season records for the nation (`scripts/lib/update-team-fill.mjs` `updateTeamNations`): the most caps
  there first, then the database's rating, then the lower staff id; each role still short takes players of its
  position (GK, then DF, MF and FW), and a place left after that the next player out of position (`placeCandidates`).
  Nobody EA rates in the edition is a candidate, nor anyone Wikidata adds to any nation of the season (the person rule
  above, on his name and his full name): Wikidata's players are chosen for every nation first. Nor is one under 14 or
  over 45 when the season starts (2023/24's database has a Djibouti player born in 1973), one whose name the roster
  audit calls damaged (`nameDamaged`, as for Wikidata's labels), or a second record of one person (born the same day under
  agreeing names, or under agreeing full names in the same year: Gathouch Panom at two Ethiopian clubs); Bhutan's two
  Dorjis, born ten months apart, stay two. A nation's list keeps its 120 strongest claims, and the build stops if a
  nation would read past them. The database's rating only orders players with equal caps: the ratings are the Elo's,
  as Wikidata's are.
- **Target.** T = L − 3.2 × (E′_best − E′) / 100: E′ the nation's World Football Elo on the season's ratings date (EA's
  roster date, `ratingsDate` where the season has one: the date the gate reads, D_Y), computed by
  `scripts/lib/football-elo.mjs` from martj42's results at the computed seasons' pinned commit, plus its
  confederation's level on that day ([Confederation levels](#confederation-levels), since 2026-11-21); E′_best the best
  E′ of the teams active in the four years before; 3.2 the computed seasons' points per 100 Elo, which gives the match
  engine Elo's expected score. L is the line's level at E′_best on the season's own scale: the median, over its full EA
  XIs, of their mean + 3.2 × (E′_best − E′) / 100. The computed seasons anchor at 87, the built-in's strongest nation, but EA's
  XIs sit at L = 87.0–91.3 (EA's scale narrows in the later editions), and an anchor of 87 would put every filled
  nation up to 4.3 points below EA's nations of the same Elo.
- **Ratings.** The m added players' ratings sum to what brings the XI to round(11 × T), ordered by the same claim as the
  candidates, each R + d_j: d the computed seasons' XI profile D (+5.3 … −3.9) read at m evenly spaced places of the
  eleven, by straight lines, less their mean; rounded so they sum exactly (largest remainders) and never invert. Their
  mean R, and each rating, are held within T + min D and T + max D (T − 3.9 to T + 5.3), where a member of an XI at T
  can be: one place beside ten EA players far below the line would otherwise ask 99 of its player (Ivan Ivanov for
  Bulgaria in 2008/09), and far above it 36 (Algeria's keeper). The hold binds in 292 of the 400 filled nations, 221 of
  them because EA's own players sit below the line; filled XIs end a median 1.5 points below T (quartiles −3.6 and
  −0.1), from 7.9 before (297, 222, and −4.0 to 0.0 before the confederation levels). Each source's players are rated
  in turn by this rule: Wikidata's against EA's, then the database's against both, so the side so far sums to
  round(n × T), n its players.
- **Marking.** A computed player is `[name, position, rating, source]` beside EA's tuples: his source names him
  (`wd:Q…`, linked to his English Wikipedia article, else his Wikidata item), `source: 'estimate'`, `league:
  'International football'` (src/data/estimates.js gives the words: "Estimated rating: EA rated too few of this nation's
  players for an XI, so this one comes from his caps for it that season and its World Football Elo, levelled across
  confederations"), the edition
  ("2008/09 national team, computed"), his team, its Elo and the day, and his stint (`from`, `to`, `caps`, `goals`,
  `toEstimated` where the end is the rule's). The season gains `fill`, beside EA's `source` (which its country maps
  credit unchanged): `method: 'computed'`, `rawScale: 'Elo'`, the day, the rule with its constants and L
  (`conversion`), and the pinned answers and results. `coverage.computed` counts the players. A player the Update
  Team's database names is `cm:<staff id>`, linked to the database's page, with his nation as the database names it
  (`team`), its Elo and day, his caps there and, where the database gives them, his full name, club and date of birth;
  the season's `fill.database` credits the database as its country maps do, and his tooltip says his rating "comes from
  his caps in the CM 01/02 Update Team's database of that season and its World Football Elo, levelled across
  confederations". The loader (`validateFootballSet`) takes a computed player only in a men's EA season's nation, with
  `fill` present, and only with every field above (a `cm:` player only with `fill.database` and its url). Saves pack
  them beside EA's tuples under `playerPack.estimates` (`[name, positions, rating, the rest of the source]`, their
  source, edition, league and day shared): with them whole, a FIFA 08 world campaign (971 of them) passed the 700k
  checkpoint budget by mid-campaign (701k); packed, it peaks at 679k (FIFA 07 669k, EA FC 26 652k, FIFA 05 634k).

Tonga, Samoa and the Cook Islands, the other gap computed-ratings.md lists, stayed out until 2026-12-05: no edition
rates a player of theirs, and Wikidata holds 150 memberships of their three national teams in all, none starting after
2015 (asked of QLever on 2026-11-17, dated or not). The one scale fields them in every season they played in the four
years before, so every filled season lists them now: Wikidata names 2 to 9 of each in 2004/05 to 2006/07, and from
2007/08 Wikidata and the Update Team's databases (5 to 75 players of each a season, Tonga's of 2007/08 to 2010/11 all
midfielders) name an XI of each in every season it plays. Each sits out the seasons with no match in the four years
before, as any nation does: the Cook Islands 2019/20 to 2021/22, Tonga and Samoa 2023/24.

Sources:

| Source | Pinned | Use | Licence |
| --- | --- | --- | --- |
| Wikidata, through QLever (`https://qlever.dev/api/wikidata`) | five answers by SHA-256, saved 2026-11-17 (22:36–22:40 UTC, a minute apart, and the players' sex or gender at 23:44) | The men's national teams (instances of Q135408445); every membership (P54) that began in 1970 or later and ended in 2003 or later or has no end, with start, end, caps and goals; the players' names, births, English Wikipedia articles, positions (P413) and sex or gender (P21) | CC0 1.0 |
| [martj42/international_results](https://github.com/martj42/international_results), `results.csv` | the computed seasons' commit `b0948cb` | Every men's full international to 2026-10-06, for the Elo | CC0-1.0 |
| eloratings.net's yearly tables | not pinned; the cached copies the roster audit and the gate read | The before and after check above only, never an input | none stated |
| The CM 01/02 Update Team's databases, 2007/08 to 2025/26 (`scripts/data/cm0102-updates.json`, `data-src/cm0102/<release>/`) | each table by size and SHA-256, the country maps' pins | The players each records for a nation: name, full name, positions, caps, club and date of birth (its rating only orders equal caps) | none stated; credited to the Update Team by the user's choice ([football-year-permissions.md](football-year-permissions.md)) |

Wikidata and the results are CC0, so the season files need no attribution for them beyond their own credits; the
databases' players are credited to the Update Team in each season's `fill.database`, as its country maps credit them.

```bash
npm run sync:football-fills -- --fetch   # download what data-src/wikidata-football-fills/ lacks (QLever a minute apart), then sync
npm run sync:football-fills -- --pin     # record the SHA-256 of each answer after a deliberate new download
npm run sync:football-fills              # data-src/ → scripts/data/football-fills/{wikidata,elo}.json (--check compares)
npm run build:ea-seasons                 # reads the facts, fills each season, writes it (--check)
npm run build:football-norms             # then the seasons' one-scale lines, which a rebuilt season needs
```

`build:ea-seasons` reads the Update Team's databases from `data-src/cm0102/` (or `--cm-data=<a data-src>`), as the
seasons' country maps do; without them it cannot rebuild the seasons of 2007/08 on.

- `scripts/data/football-fills.json`: the manifest (the queries and pins, the constants, equal by test to the computed
  national-team seasons' where they share them, the four position items they lack, the rule, and every season with its
  ratings date: the EA seasons and the built-in's, kept for the islands).
- `scripts/data/football-fills/wikidata.json`: the teams, players and stints of 2004–2027 (CC0); `elo.json` each
  season's Elo of every team active then, with its confederation, and the season's confederation levels. Beside the
  databases, the build reads only these and the manifest.
- `scripts/lib/update-team-fill.mjs`: the database's players by nation (`updateTeamNations`, `sameRecord`), read with
  every player (`buildFootballSet`'s `everyPlayer`, which keeps each one's caps).
- `docs/design/football-seasons-audit.json`: per season `fill` with L, the full XIs it rests on, the database and how
  many players it gave (`named`), and per short nation its Elo, T, strength before and after, the players added
  (Wikidata's: rating, caps, stint, figure; the database's, `named`: rating, caps, its own rating), the EA players who
  lost their place or were benched, each hold, the places still out of position or empty, those the database's players
  left out and why (`namedLeftOut`: age, EA's, Wikidata's), `fielded: false` for a nation EA fields no side of, and why
  a nation could not be filled.
- `scripts/football-fills.test.mjs`: the rule on invented players, the constants and dates, every computed player
  against the facts (Wikidata's capped that season for that nation; the database's in its database, of age, no one
  Wikidata adds; each listed once, no EA player of the season, within his hold), the database's order, records and
  places on invented players, every filled nation fielding on the one scale with every real player kept, the loader's
  refusals, the tooltip's words, a 2008/09 campaign that shows Egypt's computed players as estimates and saves, packs
  and resumes them, the facts rebuilt byte for byte where data-src/ has the answers.

The roster audit (`npm run audit:rosters`, [roster-audit.md](roster-audit.md)) finds no error in the filled seasons;
its lineup gaps fall from 709 to 444, and five computed players are among its unusual ages (under 16 or over 40 when
the season starts: Roman Berezovsky, Armenia's keeper at 41 in 2016/17, and Vincent Thill, Luxembourg's at 15 in
2015/16, as they played). `npm run validate:football-elo` rescored football-elo-agreement.json from the same cached
tables: the 35 seasons' median rises from 0.852 to 0.869, and FIFA 11 (0.805) is now the lowest. The confederation
levels of 2026-11-21 moved the filled seasons' figures by −0.004 to +0.001 (the table shows them; the median 0.8686 →
0.8688, FIFA 11 0.804). The 2026-12-05 fill keeps it at no error: on its way it caught a Djibouti player of a
database born in 1973 and Gathouch Panom stored twice, whom the database stage now leaves out or keeps once, and
Wikidata's "Siёvush Asrori", now named by his article; its new warnings are islanders' ages (Tonga's debutants of 14
and 15, a few players of 41) and short sides.

The gate (`npm run validate:football`) scores the 2025/26 file, EA FC 26: its four filled nations take it from 0.8457
to 0.8577 against Elo (still below the 0.90 bar it failed before) and its forecast log loss from 0.9169 to 0.9077
(0.9079 since the confederation levels, rescored 2026-11-21 from the gate's own Elo tables of 2026-11-10). The
built-in season is unchanged (0.9291, pass). With every nation's places named (2026-12-05), EA FC 26 fields 175
nations of its own players in the gate's build check (112 before) and passes both gates: Spearman 0.9355 [0.9033,
0.9567] on 174 gate nations against Elo, and a forecast log loss of 0.8705 against Elo's 0.8653 (the margin 0.0239),
rescored offline from the same Elo tables (`node scripts/football-validate.mjs --offline --elo-dir=<a copy>`).

## Seasons before FIFA 05

Twelve more seasons ship with the game, from 2003/04 back to 1989/90, one source
each. `npm run build:retro-seasons` (`scripts/build-retro-seasons.mjs`, manifest
`scripts/data/retro-seasons.json`, audit `docs/design/football-retro-seasons-audit.json`)
reads every source from the gitignored `data-src/`, pinned by SHA-256 and by the
commit it was downloaded from (SWOS's files, from a server without commits, by
SHA-256 alone; the three read from CDs, by the CD image they were read from), and
`--check` rebuilds the twelve files, the listing
`src/data/footballSeasons.js` (which `npm run build:ea-seasons` writes alike) and
the audit byte for byte. None of these sources grants redistribution. The user
chose to ship 2002/03, 2001/02, 1998/99, 1997/98 and 1996/97 on 2026-11-08, and
the two fan-made databases on 2026-11-09, and Alex Sawczuk's 2003/04 update on
2026-11-10 ("Yes, ship 2003/04"); Claude added 2000/01, 1999/00, 1995/96
and 1994/95 on 2026-11-09, under the user's request to cover every missing
season, and the user approved shipping them on 2026-11-10 ("Ship without 2003/04"),
after being told CM 00/01's and CM 99/00's data come from games never made free. All twelve are credited
to their makers: each season's source block names
its maker (`provider`), who compiled or ported it (`compiler`), where it comes from
(`url`) and when it was read (`retrieved`; a season read later than the others
names its own day in the manifest). The manifest's `reader` names the builder
where a kind is read from two kinds of source (CM: a zip, or a CD's tables) or
from a source of its own (SWOS: the game's team files, for all three editions
since 2026-11-14, when 1996/97 left its database for them and gained its clubs).

| Season | Id | Source | Nations with players (full XIs) | Clubs (beyond the seven big leagues) |
| --- | --- | --- | --- | --- |
| 2003/04 | `cm0102-2003-10` | Alex Sawczuk's October 2003 update of SI's CM 01/02, from a magazine cover CD (fan-made) | 162 (109) | 124 (31) |
| 2002/03 | `cm0102-2002-11` | SI's CM 01/02 3.9.68 | 162 (108) | 124 (27) |
| 2001/02 | `cm0102-2001-09` | SI's CM 01/02 3.9.60 | 143 (96) | 124 (31) |
| 2000/01 | `cm-0001` | SI's CM 00/01 3.81, from its UK retail CD | 134 (82) | 124 (28) |
| 1999/00 | `cm-9900` | SI's CM 99/00 3.70, from its UK retail CD | 123 (74) | 124 (21) |
| 1998/99 | `cm0102-2020-11-cm3` | SI's CM3 data, ported to CM 01/02 | 113 (64) | 124 (24) |
| 1997/98 | `cm-9798` | SI's CM 97/98, extracted to JSON | 102 (52) | 124 (13) |
| 1996/97 | `swos-9697` | Sensible World of Soccer 96/97's team files | 133 (133) | 134 (none) |
| 1995/96 | `swos-9596` | Sensible World of Soccer 95/96's team files | 132 (132) | 134 (none) |
| 1994/95 | `swos-9495` | Sensible World of Soccer's team files (the original, v1.0) | 131 (131) | 134 (none) |
| 1993/94 | `cm0102-2020-11-cm93` | Cam F's fan-made 93/94 for CM 01/02 | 124 (77) | 124 (26) |
| 1989/90 | `cm0102-2017-04-cm89` | Simon Treanor's fan-made 89/90 for CM 01/02 | 137 (88) | nations only |

The ten seasons with clubs play on their own Europe maps (`eu124s2004`,
`eu32s2004` … `eu124s1994`, `eu32s1994`), built by `npm run build:europe-maps`
like the EA seasons'. Of 1995/96's, 1994/95's and 1993/94's (built 2026-11-09),
21 club names needed a ground row: 11 take a country map's row (Albacete, Foggia,
Padova, Reggiana, Dynamo Dresden under two names, Uerdingen under two, Tirsense,
Felgueiras, and 1993/94's VfB Leipzig at its successor Lokomotive's
Bruno-Plache-Stadion), 5 repeat the row of another name of the club (Caen,
Farense, Gil Vicente, Cambuur, VVV), and 5 are placed by hand from their grounds'
Wikidata coordinates (P625): Martigues (Stade Francis-Turcan, Q118955), Gueugnon
(Stade Jean-Laville, Q1569474), Wattenscheid (Lohrheidestadion, Q880075), and
Logroñés at Las Gaunas (Q1369314, the stadium of 2002, built beside the old one)
under both its names. The
earlier seasons' clubs' grounds are 119 new rows of
`scripts/data/europe-clubs.json`: a club the table already placed under another
name takes that row (`Real Madrid C.F.`, `F.C. Barcelona`; for 2000/01 and
1999/00 `C.D. Numancia`, `As.Troyes Aube Champagne`, `Sporting Clube Farense`
and `Futebol Clube Paços de Ferreira`, for 2003/04 `Clube Desportivo Nacional`),
19 take a country map's row (2000/01 and 1999/00 add Bradford City at Valley
Parade, SpVgg Unterhaching and SSV Ulm 1846, 2003/04 Ancona and Albacete), and 13
are placed by hand from their grounds' Wikidata or Wikipedia
coordinates (Varzim, Salgueiros, Leça, Mérida, Extremadura, Compostela,
Salamanca, RBC Roosendaal, and Wimbledon at Selhurst Park, which it shared with
Crystal Palace from 1991 to 2003; for 2003/04 Real Murcia at La Condomina and Le
Mans at the Stade Léon-Bollée, the grounds of the day, where the country maps
have the later Nueva Condomina and MMArena: English Wikipedia's coordinates,
revisions 1372149629 and 1381750282). `--boundaries=<dir>` reads another
worktree's boundary cache.

### SI's CM 01/02 databases: 2002/03 and 2001/02

- **Source**: SI's own 3.9.68 and 3.9.60 database files, as nckstwrt's CM0102
  Starter Kit ships them (`data/patched_data.zip` and `data/original_data.zip`,
  commit `e658af1`, 9 June 2021). Their `club.dat` and `staff.dat` are byte for
  byte SI's untouched files, whose sizes and SHA-256 `cm0102Releases.js` lists.
- **Built** by the CM 01/02 builder as known releases, exactly as a local
  database is (above): `round(ca * 99 / 200)`, natural positions, Europe's strongest
  124 clubs of every first division the database holds with eleven rated players. They are `local: false`, and
  the builder adds `compiler` and `retrieved` to their source. `.gitignore`
  keeps every other `public/football/cm0102-*` local, and
  `npm run build:football-set` neither writes nor lists a built-in id.
- Both rate players of the Pacific: 3.9.68 two of Tonga, five of Samoa and nine
  of the Cook Islands, 3.9.60 one of the Cook Islands, so those three nations are
  listed and field what the database rates.
- **Rights**: Eidos made CM 01/02 free to download in December 2008, for
  personal, non-commercial use; the data's rights are reserved.

### SI's CM 00/01 and CM 99/00, read from their CDs: 2000/01 and 1999/00

- **Source**: SI's own databases of Championship Manager: Season 00/01
  (original release 3.81; the UK CD was mastered on 6 October 2000 and the game
  released on 27 October) and Season 99/00 (original release 3.70; CD mastered on
  16 November 1999, released on 3 December 1999), from users' uploads of the
  retail CDs to archive.org: [cm-0001-rel](https://archive.org/details/cm-0001-rel)
  (`CM0001_rel.iso`, 702,269,440 bytes, 2048-byte sectors) and
  [championship-manager-season-9900](https://archive.org/details/championship-manager-season-9900)
  (`CM9900_REL.bin`, 806,512,560 bytes, raw MODE1/2352 sectors). Neither game was
  made free, unlike CM 01/02. On 2026-11-09 Claude decided to ship both, under
  the user's request to cover every missing season, credited to SI with the
  archive.org item as the source link, as for the CM3 port and CM 97/98. The user
  approved shipping them with the release of 2026-11-10, after being told the CDs' games were never
  made free.
- **The same tables**: both CDs' untouched Data files are CM 01/02's tables, with
  SI's format-1 staff (157-byte people) as in 3.9.60 and 3.9.68, so the CM 01/02
  reader and builder read them unchanged, as known releases of
  `cm0102Releases.js`: ids `cm-0001` and `cm-9900`, editions `CM 00/01` and
  `CM 99/00`, labels `3.81` and `3.70`. A `cm-<season>` id is kind `cm`, as CM
  97/98's is, and the builder writes `kind: 'cm'` into such a set (the retro
  build passes the manifest's kind, which must agree).
- **Read from the CDs, data only**: `npm run sync:retro-cds`
  (`scripts/sync-retro-cds.mjs`) fetches each season's eleven tables into
  `data-src/cm0001-cd/` and `data-src/cm9900-cd/`. A CD installs its data from an
  InstallShield 5 cabinet (`DATA1.CAB` and its header `DATA1.HDR`). The sync reads,
  by HTTP range requests at least a second apart, only the volume descriptors and
  the root directory (`scripts/lib/cd-image.mjs`), the header whole, and the
  compressed bytes of the eleven tables (`scripts/lib/installshield5.mjs`): 15
  requests and 4.9 MB for CM 00/01, 3.8 MB for CM 99/00. It checks the image's
  size (the `Content-Range` total), its sector layout, volume name and creation
  time, where the header and cabinet start, the header's SHA-256, each inflated
  table's MD5 against the header, and each table's size and SHA-256 against the
  manifest before writing it. No executable and no whole image is downloaded, and
  nothing is run. `--image=<file>` reads a local copy of the same CD instead.
  archive.org's robots.txt (read 2026-11-09) disallows only `/control/` and
  `/report/`.
- **Second copies**: the Dutch CM 99/00 CD (archive.org `cm-9900-nl`) has a
  byte-identical cabinet header, so the same MD5 for every data file. CM 00/01
  exists in two SI pressings: the UK one of 6 October 2000, read here, and a later
  European one (archive.org `cm-0001`), which agrees on 96.3% of current abilities
  (39,382 players matched by name and date of birth) and rates 1,866 more players,
  with a few later transfers (Weah at Marseille rather than Manchester City).
  Claude chose the UK release-day database, as the EA seasons take the launch roster.
- **One scale** with the seasons around them, so the conversion is CM 01/02's,
  `round(ca * 99 / 200)`, with no offset (unlike CM 97/98's). For players matched
  by name and real date of birth:

  | From | To | Matched | Same CA | Mean change | Correlation |
  | --- | --- | --- | --- | --- | --- |
  | CM3 port (1998/99) | CM 99/00 | 15,637 | 70.5% | +2.0 | 0.947 |
  | CM 99/00 | CM 00/01 | 22,544 | 61.8% | +2.6 | 0.931 |
  | CM 00/01 | SI 3.9.60 (2001/02) | 35,810 | 50.3% | +0.7 | 0.924 |

- **Dates of birth** are stored as real: the famous-player check finds 7 of 7
  agreeing on a shift of 0 in both. CM 99/00 has 46,460 players, 28,020 rated;
  CM 00/01 71,641, 48,617 rated, and four with a current ability below 0, unrated
  and left out.
- **Its own names**: CM 99/00 names the Eredivisie after its sponsor of the season,
  `Dutch KPN-Telecompetition` (one more stored name in the builder's `LEAGUES`),
  and spells Burkina Faso `Burkino Faso` (an alias in `cm0102Nations.js`). Its
  `Zaire` placeholder (two players) fields no team, as in SI's later databases.
- **Clubs**: Europe's strongest 124 of every first division with eleven rated players
  (until 14 November 2026 the seven leagues whole, 130 clubs in each season). CM 00/01 rates one player of the Cook Islands,
  so Tonga, Samoa and the Cook Islands are listed (176 nations); CM 99/00 rates
  none of theirs (173).
- **Checked against history**: 1999/00's strongest clubs are Juventus (86), Lazio
  and Parma (85), Internazionale (84), Barcelona and Bayern (83); Monaco lead
  Ligue 1; Vieri is at Inter, Anelka at Real Madrid, Shevchenko at Milan;
  Sunderland, Bradford City and Watford are up in the Premier League, Bielefeld,
  Unterhaching and Ulm in the Bundesliga, Saint-Étienne, Troyes and Sedan in
  Ligue 1. Its strongest nations are Italy (89), France (88), Brazil (87) and
  Argentina (85). 2000/01's strongest clubs are Lazio (87), Roma and Juventus
  (86), Internazionale (85), Milan and Manchester United (84); Figo is at Real
  Madrid, Crespo at Lazio, Batistuta at Roma and Anelka back at Paris
  Saint-Germain; Charlton, Manchester City and Ipswich are up, so are Köln,
  Bochum and Cottbus, and Lille, Guingamp and Toulouse.
- **Territory**: in 1999/00 Kosovo is under the United Nations and Bhutan not yet
  a FIFA member (both neutral), and FR Yugoslavia holds Montenegro. Bhutan is a
  member from 2000/01, but CM 00/01 rates none of its players, so it fields no
  team and its land stays neutral then too.
- **Rights**: both games are SI's and Eidos's (now SEGA's and Square Enix's). The
  archive.org items are users' uploads of the retail CDs (the 99/00 item's Public
  Domain Mark and the 00/01 item's "open source software" collection do not apply
  to the games), and the data's rights are reserved.

### Sawczuk's October 2003 update: 2003/04

Built 2026-11-09 in a commit of its own. It is fan-made, and the user chose to
ship it on 2026-11-10 ("Yes, ship 2003/04"), after the other seasons had shipped
without it ([football-year-permissions.md](football-year-permissions.md)).

- **Source**: Alex Sawczuk's "Sawczuk Update" for CM 01/02, its 7th version
  (transfers to 26 October 2003, with German, Croatian, US and other data he
  credits to contributors), as the Official Championship Manager Magazine's
  issue 5 cover CD (Future Publishing, November 2003) carries it:
  `Software/CM4 Extras/Sawczuk Update 01-02/Data/Sawczuk Update/` on
  [cmmag-05](https://archive.org/details/cmmag-05) (`CMMag05.iso`, 707,598,336
  bytes, a user's upload of the disc). The update itself names no licence; the
  official magazine distributed it.
- **Read from the CD** by the same `npm run sync:retro-cds`, here from a folder
  of the CD by its Joliet long names rather than from a cabinet: 22 range
  requests, the eleven tables' 54.7 MB. Its `club.dat` and `staff.dat` are byte
  for byte the files `cm0102Releases.js` already pins for `cm0102-2003-10`
  (October 2003, provider Sawczuk, from the CM 01/02 community's signature
  list), so it is built as that known release: `CM 01/02 · October 2003`, the
  source link its forum topic, its compiler naming the archive.org item. Dates
  of birth are real (9 of 9 famous players agree).
- **Ratings**: a season-old SI database, partly re-rated by hand. For players kept
  under the same staff id and name, 98.6% of current abilities are still SI's
  3.9.68 values (103,459 rated in both; 3.9.68 is of November 2002). The rest were
  changed by hand, above all in the Premier League: 57% of its players re-rated,
  8.2 points higher on average on the 1–200 scale (74% of those rated 130 or more,
  +9.0), against 10–14% and +1.6 to +1.9 in Serie A, La Liga and the Bundesliga,
  2.1–3.3% in the other three leagues and 0.9% outside the seven. Duff goes from 129
  to 179, Friedel from 130 to 185. So English clubs take 15 places of the Elite
  32, where 3.9.68 gives them 7 (Blackburn 70 → 81, Manchester City 70 → 80,
  Birmingham 64 → 77). 375 rated players are new. The conversion is CM 01/02's;
  nothing corrects the lift.
- **Squads** are of October 2003: Beckham at Real Madrid, Ronaldinho at
  Barcelona, Cristiano Ronaldo at Manchester United, Duff, Crespo, Makelele and
  Verón at Chelsea. The strongest clubs are Milan and Real Madrid (89), Arsenal
  and Internazionale (88), Juventus and Manchester United (87); the strongest
  nations France and Italy (90), England and Brazil (88).
- **Its own quirks**: its Eredivisie lists Excelsior, with eight rated players,
  instead of FC Volendam, so it fields 17 clubs. Its La Liga lists Real Oviedo,
  relegated in 2001, and puts Málaga in the second division. Its Ligue 1 keeps
  CM 01/02's 18 clubs, so Ajaccio and Montpellier, two of 2003/04's twenty, play
  in its second division. The clubs are read as stored, as in every CM season.
  Players who retired before the season keep their records with a current
  ability of 1 (Schmeichel, Bierhoff, Blanc); none of them is among the players
  written. Its `club.dat` has one record's bytes after its indexed records, which
  the reader leaves unread.
- **Coverage**: 109 of 176 full XIs, 162 nations with players, 129 clubs, 2,614
  players; Tonga, Samoa and the Cook Islands are listed, and the Cook Islands
  field a team, as in 3.9.68. **Territory**: New Caledonia, a FIFA member from
  2004, is no longer France's, but with four rated players it fields no team, so
  its land stays neutral.
- **The alternatives** are not built: SI's own CM 03/04 database (archive.org
  `cm-0304`) is in CM 4's undocumented format inside an LZX cabinet, and EA's
  FIFA Football 2004 database (`FIFA.DB`) is undecoded; either would need reverse
  engineering. Restoring SI's 3.9.68 ratings to Sawczuk's squads was another
  option the user may choose instead.

### SI's CM3 data, ported: 1998/99

- **Source**: Championship Manager 3's data (SI; the game was released on 26
  March 1999), in the CM 01/02 format: Cam F's "Season 98/99 for 0102 (CM3)"
  ([forum topic](https://www.champman0102.co.uk/viewtopic.php?t=1547), 28 November
  2020; Gio made the conversion about 2011), as the CM0102 Starter Kit ships it
  (`data/cm3_data.zip`). Not Cam F's later rework of it to September 1998. A
  release entry in `cm0102Releases.js` identifies it by its signature:
  `cm0102-2020-11-cm3`, after the forum release's month with the variant `cm3`,
  edition `CM3`, snapshot `1999-03`.
- **Birth years** are stored three years late, so that the game starts in 2001:
  the release's `shifts.birth` is −3, and the famous-player check agrees (6 of 6).
  Its joined and contract shifts were not measured; the builder does not read them.
- **Trailing bytes**: its `staff.dat` carries 230 bytes after its last table (22
  bytes of 0xFF, then four repeated preferences records), which stop the strict
  reader. The signature records them (`staffTrailing: 230`), and the builder cuts
  exactly those bytes, only from the file whose SHA-256 the release names, before
  reading.
- 10,535 players have no current ability (0 or below): unrated, they are left
  out, as in every CM database.
- **Cross-check** (not shipped): Winning Eleven 4 / ISS Pro Evolution rates 53
  national squads of 22 in spring 1999 (two transcriptions agree). Of CM3's 547
  national XI players of those nations, 293 (54%) are in them by surname: England
  and Ireland 10 of 11, Netherlands, France, Croatia, Wales, Norway and Northern
  Ireland 9; lower where WE4 shortens or invents names (Hungary and South Korea 1).
- **Rights**: CM3 is SI's and Eidos's; the port names no licence.

### SI's CM 97/98: 1997/98

- **Source**: Championship Manager 97/98 (SI; released 31 October 1997) as
  baskeyx extracted its database to JSON: [baskeyx/cm9798](https://github.com/baskeyx/cm9798),
  commit `06bdd2b` (5 October 2026), `src/players.json` (19,359 players) and
  `src/teams.json` (2,085 teams). The package's code is MIT; the data is not, and
  its rights stay with SI and Eidos.
- **Provenance limits**, also in the source block's `provenance`: the extraction
  names neither the tool that read the game's files nor the game's version (2.81
  or 2.93); it holds Scandinavian, Japanese, Turkish and MLS divisions the UK
  release did not play, so it may come from another release or an edited
  database; and no second copy of its values exists. Known transfers date it:
  the summer's and September 1997's are in (Overmars at Arsenal, Ravanelli at
  Marseille, Yeboah at Hamburg), Karembeu's to Real Madrid (September) is not,
  and none after (Klinsmann is still at Sampdoria, Davids at Milan, Asprilla at
  Newcastle, Gascoigne at Rangers). No sign of a later edit or an invented name
  was found.
- **Kind `cm`** (`cm-<season>`): an SI database before CM 01/02, its players CM
  01/02's tuples and source block (`KINDS.cm`, `SET_PACKS.cm`).
- **Ids**: 627 of the extraction's ids are shared by unrelated players, so a
  player's id is his place in `players.json` (1 for its first record; the file is
  ordered by ability), stable while the file is the pinned one.
- **Ratings**: ability is current ability on 1–200, converted as a CM 01/02
  database's is, `round(ca * 99 / 200)`. 5,170 players with ability 0 are unrated
  and left out. Potential and the attributes are not read, so the 635 null
  potentials and the 10 records with a null attribute change nothing (the audit
  counts them).
- **A higher scale**: for the same players, CM 97/98's abilities run about 9
  points above the next season's (110.9 against 101.4 in the CM3 port for 7,435
  players matched by name and nation, correlation 0.69, 27% identical; 9.5 above
  SI's 3.9.60), so 1997/98's ratings sit about 4.7 higher across the board. The
  rule stays CM 01/02's: a uniform offset changes no gap within the season, and
  the match model plays rating gaps (attack against defence), so 1997/98 plays
  like the other CM seasons (below). The source block's `provenance` says so.
- **Positions**: 0 (no), 1 (can play there) or 2 (natural) for goalkeeper,
  sweeper, defence, anchor, midfield, support and attack, and for the right, left
  and central sides. They become CM 01/02 ratings (2 → 20, 1 → 10) that
  `cmNaturalPositions` reads: natural where position and side are both 2; a 1 is
  below CM 01/02's accomplished 15. CM 97/98 has no wing-back. Five values
  outside 0–2 (Des Hamilton's central 3, Anthony Barness's right 11 and three
  more) are read as 0 and listed in the audit.
- **Names** are the first and second name as stored. Spanish and Brazilian
  players known by one name have it as the second ("González Blanco Raúl").
- **No dates of birth**: the extraction has none, as FIFA 05 and 06.
- **Nationalities**: CM 01/02's names plus CM 97/98's own spellings
  (`CM9798_NATIONS`). Its "Republic of Congo" is the former Zaire, DR Congo today
  (Roger Lukaku, Nzelo Lembi and Jean-Claude Mukanya are its players); its
  "Congo" and "The Congo" are Congo-Brazzaville.
- **Clubs**: Europe's first divisions the database holds (the seven big leagues' EPR,
  SP1, ISA, GD1, FD1, HD1 and PD1, and TR1, BD1, SPR, DD1, ND1 and WD1, its Allsvenskan),
  each club needing eleven rated players, Europe's strongest 124 kept: 13 of them from
  beyond the seven (until 14 November 2026 the seven leagues' 124, exactly the Top 124). A player whose club text is neither of a
  team's two names in the extraction resolves through three aliases
  (`Newcastle U`, `Sheff W`, `Schalke`), the game's other names for those
  teams, which the extraction dropped; any other keeps the text as his club.
  Retired players play for nobody; free agents and the "Minor Team", "Non League"
  and "Schoolboy" records for no club.

### Sensible World of Soccer 96/97: 1996/97

Shipped 2026-11-08 with nations only, from a database of the game; read from the
game's own team files, with its clubs, since 2026-11-14, when the user answered
"Yes, both" to filling 1996/97's clubs and 1960/61.

- **Source**: Sensible Software's SWOS 96/97 (1996; published by Renegade and GT
  Interactive, now Codemasters'), its own team files as the SWOS United server
  keeps them (`cern.swos.eu/data/amiga/9697/`, the server's only 96/97 edition):
  the six national team files and the seven league files, read as 1994/95's and
  1995/96's are ([below](#sensible-world-of-soccer-9495-and-9596-nations-and-clubs)),
  fetched one at a time through `scripts/lib/polite-fetch.mjs` on 2026-11-13 (UTC,
  the season's `retrieved`), pinned by bytes and SHA-256, and equal to the
  research pass's copies of 2026-11-09. A SWOS United thread (2021) says some
  minor nations' squads and nationalities in the game predate 1996.
- **Until 2026-11-14** it was read from Whiteulver's database of the game, in
  xflea's spreadsheet v1.1 (December 2018), as keyser1884's
  [SWOS-MCP](https://github.com/keyser1884/SWOS-MCP) holds it
  (`swos_database.db`, commit `ac15d74`, 9 July 2025; MIT code, the game's data
  not), nations only, as FIFA 05 and 06: at club level that database names 688
  full names at two clubs across all its divisions (Bierhoff at both Ascoli and
  Udinese), so its clubs were not one moment's. The game's seven league files
  name 20 at two top-division clubs, mostly namesakes (Emerson at Middlesbrough,
  St. Pauli and Belenenses), and Thomas Wolter twice at Werder Bremen, as 1994/95's
  and 1995/96's do; each club keeps its own sixteen.
- **The nations as before**: read from the files, every nation keeps the database
  build's strength and squad size, and 127 of the 133 with players the same
  eleven. Two names keep the apostrophe the database dropped (Jacinto D'Silva of
  India, Bassem Shar'aa of Jordan), and four ties between players of one price
  step fall to the files' order, a winger for a central midfielder (Brazil fields
  Leonardo, not Dunga; Bolivia, Estonia and Iceland likewise). Steps 0 and 49 are
  read as the database stored them (0 as 1, 49 as 48): 51 players, Shearer and
  Maldini at 49, listed in the audit (`clamped`).
- **Clubs**: since 17 November 2026 Europe's strongest 124 of the top divisions of every
  European league file whose league is one of Europe's first divisions (`SWOS_EUROPE_LEAGUES`,
  31 files; 28 of the 124 from beyond the seven big leagues: Rangers, Celtic, Anderlecht,
  Club Brugge, Spartak Moscow, Fenerbahçe, Galatasaray, Ferencváros, Grasshoppers and more),
  cut by their sixteen's unrounded mean price step, on two Europe maps of their own
  (`eu124e1997`, `eu32e1997`). Until then the seven leagues' 134 top-division clubs
  (Premier League 20, La Liga 22, Serie A 18, Bundesliga 18, Ligue 1 20, Eredivisie 18,
  Liga Portugal 18), each its own sixteen and best natural XI, on `eu124s1997` and
  `eu32s1997`, which stay for the campaigns saved on them. Fourteen SWOS names are new to `SWOS_CLUBS`: thirteen
  take the name other seasons give their club, so each keeps its id, colour and
  crest (Derby County, Sunderland, Extremadura C.F., Hércules CF, Bologna, Perugia,
  Hellas Verona FC, DSC Arminia Bielefeld, Olympique de Marseille, AS
  Nancy-Lorraine, AZ Alkmaar, Rio Ave FC, and RCD Espanyol, which 96/97 spells
  ESPANYOL and the earlier editions ESPANOL); SC Espinho, which no season had,
  takes a new one, and needs no ground row (it is not among the strongest 124).
  The squads are of the summer of 1996: Shearer at Newcastle, Zidane at Juventus,
  Ronaldo at Barcelona, Ravanelli at Middlesbrough, Vialli at Chelsea, Zola still
  at Parma. Milan (89), Barcelona (86), Juventus and Manchester United (85) are
  the strongest.
- **Kind `swos`** (`swos-<season>`). A tuple is
  `[swosId, name, 0, value, position, nationality, '', '', skills]`
  (`src/data/swosPlayers.js`): a CM tuple's layout, whose full name, club and
  date of birth SWOS's records do not have, plus the seven skill digits.
  `swosId` is the player's file id (`swosFileId`, below; the database's row id
  until 2026-11-14); `nationality` his national team's name, or a club player's
  SWOS code.
- **Rating**: SWOS rates no player overall. Each has a price, one of 50 value
  steps (1 = 25K … 48 = 15M; 49 = 16M is unused). An outfield player's step is
  the sum of his seven skills, 0–7 each (passing, velocity, heading, tackling,
  control, speed, finishing), from 1 to 48; a goalkeeper has no skills, and his
  price is his only rating (the spreadsheet's GK figure is his step, 0 for the
  cheapest). So the step is SWOS's one rating for everyone, and the game lays the
  50 steps evenly from 40, the strength it gives an empty shirt, to 99:
  `round(40 + value * 59 / 49)` (25K → 41, 700K → 57, 2.25M → 83, 9M → 94,
  15M → 98). Each skill point counts the same, as in SWOS's own prices, and no
  rated player is weaker than a shirt nobody rates. The step, price and skills
  stay in each player's source record.
- **Positions**: SWOS gives one, mapped G → GK; RB, LB, D → DF; RW, LW, M → MF;
  A → FW. SWOS's 4-4-2 has its wingers in midfield (a CM or EA winger is a
  forward). Every one of the 133 national teams on the map fields a natural
  4-4-2.
- **Names** are in capitals in SWOS. They are set in the case of the player's
  country: each word capitalised, also after a hyphen or full stop
  ("Omam-Biyik", "S.M. Aslam"); "Mc" names as McManaman; surname particles in
  lower case in Dutch ("van der Sar"), Spanish ("del Solar") and Portuguese
  names, and German "von", but capitalised in Italy ("Di Matteo"), in Belgium
  ("De Bilde", the first of several: "Van der Elst") and elsewhere. Only the case
  changes, so the name in capitals is SWOS's own; the audit lists the eight names
  the particle rule sets.
- Ten SWOS teams have no shape on the map (Malta, San Marino, the Faroe Islands,
  Liechtenstein, Bahrain, Bermuda, Hong Kong, Mauritius, Singapore, St. Vincent)
  and field no team; the 43 game nations SWOS has no team for (Bosnia,
  Kazakhstan, DR Congo and others) play with an empty squad, at 40.

### Sensible World of Soccer 94/95 and 95/96: nations and clubs

Decided 2026-11-09 by Claude, under the user's request to cover every missing
season, and approved by the user with the release of 2026-11-10: both seasons ship, with their nations
and their clubs on four Europe maps; 1995/96 is SWOS 95/96's launch edition, not
its European Championship Edition; SWOS 96/97 stayed as it was, nations only, until
2026-11-14, when it was read the same way, with its clubs
([above](#sensible-world-of-soccer-9697-199697)).

- **Source**: Sensible Software's Sensible World of Soccer, the original game
  (`swos-9495`, v1.0, whose READ.ME is Sensible Software's note of Christmas 1994;
  labelled SWOS 94/95 after its season) and SWOS 95/96 (`swos-9596`, the launch
  edition; its European Championship Edition of spring 1996 differs in 585 of
  2,272 national players). Each is the game's own team files, as the SWOS United
  community server keeps them for its tools (`cern.swos.eu/data/amiga/v1.0/` and
  `/9596/`; no robots.txt, no licence or terms stated): the six national team
  files (TEAM.080 to 085) and the seven league files (TEAM.008 England, 013
  France, 014 Germany, 020 Italy, 025 Holland, 029 Portugal, 035 Spain), 26 files
  fetched one at a time late on 2026-11-09 (UTC; the season's `retrieved`), pinned
  by bytes and SHA-256, and equal to the research pass's copies of the same day.
  The v1.1 update of early 1995 has
  v1.0's national teams and later club squads. **Rights**: Sensible Software's,
  now Codemasters'; the data's rights are reserved.
- **Reader** (`scripts/lib/swos-files.mjs`, the layout codemeyer's SwosPlayerFinder,
  MIT, reads): two header bytes (0, then the number of teams), then 684 bytes a
  team: 76 header bytes (the file's number, the team's place in it, its name in
  bytes 5–23, its division in byte 25, 0 for the top one) and sixteen players of
  38 bytes (nationality, shirt number, name, the position in the top three bits
  of byte 26, the seven skills three bits each in bytes 28–31, the price step in
  byte 32). It stops on any byte the layout does not explain. A player's id is
  the file's number, the team's place and his slot (`swosFileId`: 80,001 is the
  first player of TEAM.008's first team).
- **Read as 96/97 is**: SWOS 96/97's own files, read the same way, agree with the
  96/97 database (1996/97's source until 2026-11-14) for 1,441 of its 1,463 national players; the other 22 are
  that database's price step 0 stored as 25K, Maldini's and Shearer's step 49
  stored as 15M, and namesakes. So steps are read as that database stores them, 0
  as 1 and 49 as 48: 63 players in 1994/95 (Roberto Baggio and Romário at 49,
  national and club records alike) and 51 in 1995/96, each listed in the audit
  (`clamped`). The rating, positions and names are 96/97's (above), the names now
  also set after an apostrophe that follows a word's first letter or an Italian
  "Dall'" or "Dell'" ("N'Doram", "L'Ami", "Dall'Oglio"; "Preud'homme" keeps his
  small h).
- **Nations**: 141 national teams in 1994/95 and 142 in 1995/96 (Yugoslavia's
  returns), the same ten with no shape on the map leaving 131 and 132, every one a
  natural 4-4-2. The federations of the day as far as SWOS fields them
  (`territoryFor` and `identitiesFor` with `fields`, the nations SWOS has a squad
  for): 1994/95 has no Yugoslavia squad (FR Yugoslavia was barred until December
  1994), so Serbia, Montenegro and Kosovo are all neutral; in 1995/96 FR
  Yugoslavia plays under its own name and flag, holding Montenegro and Kosovo.
  SWOS has no Zaire squad, and Bosnia joined FIFA on 3 July 1996: both neutral.
- **Clubs**: since 17 November 2026 Europe's strongest 124 of every European league
  file's top division (as 1996/97 above; 29 from beyond the seven big leagues a season, on
  `eu124e1995`/`eu32e1995` and `eu124e1996`/`eu32e1996`). Until then each of the seven
  league files' top division (division 0), 134 clubs a season,
  the leagues' real top divisions: 1994/95 Premier League 22, La Liga 20, Serie A
  18, Bundesliga 18, Ligue 1 20, Eredivisie 18, Liga Portugal 18; 1995/96 20, 22,
  18, 18, 20, 18, 18. Each plays its own sixteen, its best natural XI by SWOS's
  positions, its strength their mean. SWOS files 18 names (1994/95) and 20
  (1995/96) at two top-division clubs, mostly namesakes (João Pinto at Benfica and
  Porto) and a few a record left at an old club (Martin Kree at Leverkusen and
  Dortmund in 1994/95); 1995/96 lists Jean-Luc Dogon twice at Bordeaux, with
  different skills. Each club keeps its own sixteen, so both play; the audit lists
  them (`collisions`). A club player's nationality is SWOS's three-letter code for
  his nationality byte (`SWOS_NATIONALITIES`: the code SWOS 96/97's database
  records for the 7,650 players of 96/97's own team files matched by team and
  name, two of them disagreeing; Chad and Iran, which no 96/97 player carries,
  as SwosPlayerFinder names them, and so the four only the other leagues' files
  carry: 52 El Salvador, every player of its league file, 48 Turkmenistan, 145
  Uzbekistan; 144, which that table calls Thailand, only two Tajik internationals,
  Mandreko at Rapid Vienna and Shirinbekov at Vasas, so it reads as Tajikistan); a
  national squad's is its team's name, as in 96/97.
- **Club names and ids** (`SWOS_CLUBS`): SWOS writes 17 capitals (`MANCHESTER UTD`,
  `BOR. DORTMUND`, `DEP. LA CORUNA`). Each club takes the name of a club the
  ground table already places, its id that name's slug (`presentClubs`), so it
  keeps its id, colour and crest from season to season: where several rows are one
  club, the one whose crest the game shows, unless that row has a name the club
  took later (RC Strasbourg Alsace, Estrela da Amadora's refounded club); else CM
  97/98's name for it, else the CM3 port's, else CM 01/02's or EA's. Thirteen
  clubs no season had take new names: Albacete Balompié, CD Logroñés, Foggia,
  Padova, Reggiana, Dynamo Dresden, Bayer 05 Uerdingen and, renamed in 1995, KFC
  Uerdingen 05, FC Martigues, FC Gueugnon, FC Tirsense, FC Felgueiras and Sporting
  Clube Campomaiorense (which needs no ground row: it is never among a season's
  strongest 124).
- **Kind `swos`**: no SWOS season has nations only since 2026-11-14 (`nationsOnly`
  named `swos-9697` until then), and the manifest's `reader: 'swos-files'` builds
  all three (`scripts/build-retro-seasons.mjs`; its database reader is gone).
- **Every other league, for the country maps** (2026-11-16): each edition's other
  league files, 55 of them (`leagueFiles` in the manifest: TEAM.000 Albania to 079
  Ghana, fetched through `scripts/lib/polite-fetch.mjs` one at a time, 1.5 s apart,
  pinned by bytes and SHA-256), are read only with `everyClub`, for the seasons'
  own country maps (`docs/design/domestic-campaigns.md`, "Earlier seasons"): the
  season files read the same thirteen files as before and rebuild byte for byte.
  `SWOS_LEAGUE_FILES` gives every league file's country, its clubs' and nearly all
  their players' and the one SwosPlayerFinder's table of team countries names for
  its number (033 Scotland, 036 Sweden, 038 Turkey, 041 Serbia and Montenegro, read
  as the game's Serbia); left out are 011, 024 and 032 (the Faroe Islands, Malta and
  San Marino, with no shape on the map) and 072, SWOS's own invented teams (Amiga
  Power, Sensible Elect). `SWOS_DIVISIONS` names every file's divisions as they were
  in the mid-1990s (Scotland's Premier to Third Division; South Africa's league is
  the Premier Soccer League from 1996/97, the United States' the APSL, the A-League,
  then MLS; Australia's lower three are SWOS's picks of three states' leagues), and
  the teams SWOS keeps outside a file's divisions (division byte 4: England's
  Halifax Town, then in the Conference) are "Non-league". A club's name is
  `SWOS_LEAGUE_CLUBS`' where SWOS cuts or abbreviates it ("QUEEN OF SOUTH",
  "RED STAR B'GRADE", "UNIV. CRAIOVA", Algeria's initials), else SWOS's own, each
  word capitalised but for the letters clubs write in capitals or a case of their
  own (FC, AIK, PAOK, VfB, AaB, KuPS) and the particles inside a name (Vasco da
  Gama, Ried im Innkreis); `SWOS_CLUBS` names the seven big leagues' clubs only, so
  Ecuador's Barcelona stays Barcelona. SWOS gives its Japanese clubs scrambled names
  (KOSHEMA ONTLORS, Kashima Antlers): they stay as SWOS wrote them, and their homes
  say which club each is. One team is listed twice in one file (SWOS 95/96's South
  Africa has Manning Rangers in its league and outside it): the one in the higher
  division plays.
- **Spot check against history** (2026-11-09): 1994/95 has Klinsmann at Tottenham,
  Cantona at Manchester United, Romário at Barcelona, Baggio at Juventus, Weah at
  Paris Saint-Germain and Gullit at Sampdoria; 1995/96 Klinsmann at Bayern, Baggio
  at Milan, Gullit at Chelsea and Bergkamp at Arsenal. The strongest clubs are
  Milan (87), Barcelona (87), Parma, Juventus, Lazio, Manchester United and Real
  Madrid (83) in 1994/95, and Milan (86), Barcelona, Liverpool (85) and Real Madrid
  in 1995/96; that season's champions rank lower, SWOS pricing their players
  below Italy's and Spain's stars: Blackburn 78 (fifteenth) and Ajax 77
  (seventeenth) in 1994/95. Italy (87) and Brazil (87, then 86) are the strongest
  nations, Germany and the Netherlands next.

### The fan-made databases: 1993/94 and 1989/90

Decided 2026-11-09 by the user ("Yes, ship both"): the CM0102 Starter Kit's two
fan-made retro databases ship, credited to their makers, their labels saying they
are fan-made and their source blocks (`provenance`) that the ratings are the
makers', fans', not Sports Interactive's. Both are CM 01/02-format databases,
nckstwrt's Starter Kit's `data/cm93_data.zip` and `data/cm89_data.zip` (commit
`e658af1`, pinned by SHA-256), each read by the CM 01/02 builder as a known
release (`cm0102Releases.js`, by its files' sizes and SHA-256): CM 01/02's
conversion, `round(ca * 99 / 200)`, natural positions, edition `CM 01/02`, the
maker as `provider`. Their birth years are stored as they were (the Starter Kit's
loader starts the game in 1993 or 1989): shift 0. **Rights**: fan-made databases
for Eidos's freeware CM 01/02 (free since December 2008 for personal,
non-commercial use) that name no licence; the data's rights are reserved.

- **1993/94** (`cm0102-2020-11-cm93`, "CM 01/02 · 93/94 by Cam F, fan-made"): Cam
  F's "Season 93/94 For 0102" ([forum topic](https://www.champman0102.co.uk/viewtopic.php?t=1546),
  28 November 2020). Its abilities are Cam F's: against SI's own CM 93/94 data
  for 1,452 English-league players matched by name (ben-clarke's
  championship-manager-93-tools export) they correlate 0.72, 74 are equal, and
  Cam F's run 19 lower on average. One rating is wild: Olympiakos's defender
  Vassilis Ioannidis has the database's highest ability, 200 (rated 99, above
  Roberto Baggio's 198), so he leads Greece's XI; it ships as Cam F set it. 121
  nations with players (75 full XIs) and Europe's 124 strongest clubs, 26 of them from
  beyond the seven big leagues (Rangers and Spartak Moscow in its elite), on `eu124e1994`
  and `eu32e1994` (until 14 November 2026 the seven leagues' 130, on `eu124s1994` and
  `eu32s1994`, which stay for the campaigns saved on them). It keeps CM 01/02's league sizes, not 1993/94's,
  and the builder takes a database's own top divisions: its Premier Division has
  20 clubs (Oldham Athletic and Swindon Town, of the real 22, are in its First
  Division) and its French First Division 18 (Angers and Martigues are in its
  Second; 1993–94 FA Premier League and French Division 1 on Wikipedia, revisions
  1371793527 and 1366136574). The famous-player
  check agrees at +0 (5 of 6). Federations: Zaire alone plays under a name of its
  day; FR Yugoslavia is barred (Montenegro and Kosovo neutral with it), the Czech
  Republic and Slovakia play apart, and North Macedonia (16 June 1994) and the
  seven joiners of 1994 play.
- **1989/90** (`cm0102-2017-04-cm89`, "CM 01/02 · 89/90 by Simon Treanor,
  fan-made"): Simon Treanor's "Championship Manager 1989/90 update for CM 01/02",
  Beta 5 of 8 April 2017 (its readme; [cm8990.wordpress.com](https://cm8990.wordpress.com/)).
  Its readme calls it a beta in which many teams keep squads of the early 2000s,
  and names the English, Scottish, German and Italian leagues complete. Its birth
  years are 1989/90's: ten players of the day (Maradona, Baresi, Lineker,
  Matthäus, Gullit, van Basten, Klinsmann, Romário, Roberto Baggio, Maldini; the
  manifest's `birthdays`) agree at +0, where the builder's own famous players find
  only Ryan Giggs.
  - **Nationalities are today's** (Ukraine, Croatia, Slovakia; East Germans as
    'Germany'), so the season plays 1989/90's federations (`territoryFor` and
    `identitiesFor` of 1990, the builder's `federationTeamOf`): the Soviet Union
    fields 1,737 players of the other fourteen republics, Yugoslavia 1,078 (Croats,
    Slovenes, Macedonians and Bosnians), Czechoslovakia 168 Slovaks, and West
    Germany and Zaire play under their own names (1,806, 1,182 and 191 before the
    3,555 players younger than 16 in 1989 left the season, 2026-11-14).
  - **East Germans**: a 'Germany' player at an East German club is East German, of
    a federation with no shape on the map, and plays for no nation (the manifest's
    `noNationAt`; `buildFootballSet` keeps him for his club): 1,400 players. A
    club is East German when its stadium's city, by the database's own stadium and
    city records, is one GeoNames' `cities1000` (CC BY 4.0; a copy of 18 October
    2026 pinned by SHA-256) places only in the five eastern states, or
    `scripts/lib/east-german-clubs.mjs` lists it by hand: East Berlin's Dynamo,
    Union, KWO, Rotation and Bergmann-Borsig, and Halle, Mühlhausen, Neustadt
    (Dosse) and Markkleeberg, which the gazetteer names twice or not at all. That
    is 67 clubs, committed in the manifest; a test rebuilds the list from its
    sources when they are in `data-src/`. A club neither places in the east counts
    as West German. So Sammer (Dynamo Dresden), Thom (Dynamo Berlin) and Kirsten
    play for no nation, and West Germany's XI is Matthäus, Klinsmann, Brehme and
    the rest of the Bundesliga's and Serie A's West Germans.
  - **Nations only** (`SET_KINDS.cm0102.nationsOnly`; the builder's `clubs:
    false`, its leagues kept in the audit). The rule set on 2026-11-09: clubs only
    if every one of the seven leagues' top divisions could be 1989/90's from the
    database's own players and clubs. Spain's and Portugal's cannot: their first
    divisions in it are 1989/90's (1989–90 La Liga and Primeira Divisão on
    Wikipedia, revisions 1337764526 and 1374234667), but Logroñés (7 rated
    players), Castellón and Tenerife (10 each) and eight of Portugal's eighteen
    (Chaves, Feirense, Marítimo, Nacional, Penafiel, Portimonense, Tirsense, União
    da Madeira) cannot field eleven. (Its German First Division also holds Dynamo
    Berlin, Chemnitz, Dynamo Dresden and Hansa Rostock where 1989–90's Bundesliga
    had St. Pauli, Bochum, Waldhof Mannheim and Homburg, revision 1363459514; those
    four it rates fully.) 137 nations have players, 88 full XIs.
  - **Spot check** (2026-11-09): Italy (86) and West Germany (85) are the
    strongest nations, then the Netherlands, Brazil and England; Yugoslavia is Red
    Star's Stojković, Pančev, Savićević and Prosinečki, the Soviet Union Belanov,
    Dasayev and Zavarov, Czechoslovakia Kubík, Chovanec and Skuhravý. One rating
    is wild: Helsingborg's 36-year-old goalkeeper Jan Möller has the database's
    highest ability, 198 against a potential of 140 (rated 98, above Maradona's
    193), so he keeps Sweden's goal ahead of Thomas Ravelli (160, rated 79); it
    ships as Simon Treanor set it.
- **Too young to play** (since 2026-11-14, every CM-format database: `MIN_PLAYING_AGE` in
  `src/data/footballSetBuild.js`): a player younger than 16 on 1 July of the season's
  first year plays for neither a nation nor a club. Both fan-made databases keep later
  players as children, and the roster audit (`npm run audit:rosters`,
  docs/design/roster-audit.md) found 55 of them in 1993/94's XIs: Ibrahim Sunday, 12, in
  Nigeria's XI and Wisła Kraków's, Kabba Samura, 11, in Sierra Leone's, six 14- and
  15-year-olds rated 20 to 25 in Niger's. Without them 1993/94 has 121 nations with
  players (Niger, left with two, no longer takes the field), and Helsingborgs IF, two of
  whose XI were 14, drops out of Europe's 124 for RFC Seraing (its ground from Belgium's
  map, `d056-216`); 1989/90 loses 18 such players from 13 XIs, and Gambia its side. SI's
  own databases have no one that young in any XI: they lose only children from their
  nations' pools.

### How they play

Each season's clubs, league by league, played as double round-robins (twenty
seasons, neutral venue, Balanced; measured 2026-11-08 beside the realism
harness's real range of 2.50–3.28 goals a game and 20.3–29.5% draws):

| Season | Goals a game | Draws | Goalless |
| --- | --- | --- | --- |
| 2003/04 (October 2003) | 3.46 | 18.7% | 5.6% |
| 2002/03 (3.9.68) | 3.40 | 19.5% | 5.6% |
| 2001/02 (3.9.60) | 3.41 | 19.8% | 5.7% |
| 2000/01 (CM 00/01) | 3.52 | 19.2% | 5.2% |
| 1999/00 (CM 99/00) | 3.56 | 18.5% | 5.1% |
| 1998/99 (CM3) | 3.56 | 18.8% | 5.2% |
| 1997/98 (CM 97/98) | 3.36 | 19.6% | 5.9% |
| 1995/96 (SWOS 95/96) | 3.90 | 17.3% | 3.8% |
| 1994/95 (SWOS 94/95) | 3.95 | 17.7% | 3.7% |
| 1993/94 (Cam F's, fan-made) | 3.55 | 18.9% | 5.3% |
| 2006/07, 2011/12, 2017/18, 2023/24 (EA) | 2.82–3.13 | 22.8–24.6% | 6.6–8.6% |

(2003/04, 2000/01 and 1999/00 measured 2026-11-09 the same way, 44,800 to 45,800
games each; the same run gives 3.9.60 3.41 goals, 19.7% draws and 5.7% goalless.)

1997/98 plays like the other CM seasons, its higher scale notwithstanding. All
seven score more and draw less than EA's seasons and than real leagues, because
CM's current ability spreads a league's clubs wider: their strengths' standard
deviation within a league is 5.4–5.9 rating points on average (6.2 in 1999/00,
6.4 in 2003/04), against 3.4–3.8 in EA's seasons. That is the CM conversion's, as in any local
CM 01/02 set, and nothing corrects it. SWOS 96/97's 133 nations, all against all, score 4.15 a game with
11.9% draws, as CM 01/02's 107 to 119 nations do (4.17–4.23, 12.3–12.7%): the
world's minnows meet its giants.

The seasons of 2026-11-09, measured the same way the same day (the same harness
gives CM 97/98 3.35 and 19.8%, and SWOS 96/97's nations 4.13 and 12.3%): SWOS's
clubs score most and draw least of all, nearly four goals a game, its price
steps spreading a league's clubs as wide as CM's ability does and wider at the
top (Milan and Barcelona at 86–87 against a league's last at 54–58). Cam F's
1993/94 plays like the SI databases. Their nations, all against all: SWOS 95/96's
132 score 4.10 a game with 12.6% draws and 94/95's 131 4.03 and 13.0%; Cam F's
91 that take part 4.44 and 11.3%, and Simon Treanor's 104 of 1989/90 4.38 and
10.3%.

## Computed World Cup seasons

Decided 2026-11-09, shipped 2026-11-10. No game rates the players of most nations
before 1994 in a form the game can read, so the nine World Cups from 1962 to 1994
are **computed**: each finalist's strength from its Elo the day after the final,
its eleven the players of its World Cup squad with the most minutes, ordered by
their records. The user approved computed football ratings for the 1960s to
1980s on 2026-11-09: national-team Elo adjusted per player, labelled as
computed. Claude chose the rest under that request, and the user has not
confirmed it: World Cup squads only (no Wikidata pools), the strength from Elo by
the line below (not by rank), the Elo of the day after the final, and the
federations of the day under their own names and flags. Each season is a data
set of `kind: 'wc'`, nations only, labelled "Computed · 1970 World Cup", and the
setup's Season note says those seasons are computed.

| Season | Id | Finalists fielded | Identities | Theatres | Strongest (T) | Team share |
| --- | --- | --- | --- | --- | --- | --- |
| 1961/62 | `wc-1962` | 16 | Soviet Union, Yugoslavia, Czechoslovakia, West Germany | World, Europe, South America | Brazil 87, Soviet Union 81.6, Czechoslovakia 80.9 | 77% |
| 1965/66 | `wc-1966` | 16 | Soviet Union, West Germany | World, Europe, South America | England 87, West Germany 85.4, Soviet Union 84.8 | 74% |
| 1969/70 | `wc-1970` | 16 | Soviet Union, Czechoslovakia, West Germany | World, Europe | Brazil 87, West Germany 84.0, England 83.2 | 83% |
| 1973/74 | `wc-1974` | 16 | Yugoslavia, West Germany, Zaire | World, Europe, South America | West Germany 87, Netherlands 84.6, Poland 84.1 | 79% |
| 1977/78 | `wc-1978` | 16 | West Germany | World, Europe | Brazil 87, Netherlands 84.5, Argentina 83.7 | 72% |
| 1981/82 | `wc-1982` | 24 | Soviet Union, Yugoslavia, Czechoslovakia, West Germany | World, Europe, South America | Brazil 87, Italy 85.1, West Germany 84.1 | 76% |
| 1985/86 | `wc-1986` | 24 | Soviet Union, West Germany | World, Europe, South America | Argentina 87, Brazil 86.2, France 85.8 | 72% |
| 1989/90 | `wc-1990` | 24 | Soviet Union, Yugoslavia, Czechoslovakia, West Germany | World, Europe, South America | West Germany 87, Italy 85.7, Brazil 84.9 | 77% |
| 1993/94 | `wc-1994` | 24 | none | World, Europe, South America | Brazil 87, Italy 86.0, Germany 84.5 | 72% |

"Team share" is the nation's part of the variance of the season's XI ratings:
the ratings are mostly about the team. The strengths and shares are those of the
[confederation levels](#confederation-levels) of 2026-11-21, which set the
finalists of CONCACAF, the AFC, the OFC and CAF 1.2 to 3.8 points lower against
Europe's and South America's (the shares were 66–78% before).

### Sources

| Source | Pinned | Use | Licence |
| --- | --- | --- | --- |
| The Fjelstul World Cup Database ([jfjelstul/worldcup](https://github.com/jfjelstul/worldcup)), `data-csv/` | commit `35a8667` (2026-06-11); nine files by SHA-256 | Squads (position GK/DF/MF/FW, shirt number), appearances, substitutions and sendings-off from 1970, goals, awards, players' dates of birth and Wikipedia links | CC BY-SA 4.0: credit "Joshua C. Fjelstul, Ph.D.", "© 2023 Joshua C. Fjelstul, Ph.D.", links to the licence and the repository, changes indicated |
| [martj42/international_results](https://github.com/martj42/international_results), `results.csv` | commit `b0948cb` (2026-10-31), SHA-256 | Every men's full international to 1994, for the Elo | CC0-1.0 |
| English Wikipedia, "<year> Ballon d'Or" | 18 revisions, 1961–1994 (the two years of each season) | The voting tables: points per player | CC BY-SA 4.0 (the votes are France Football's) |
| English Wikipedia, "1962 / 1966 FIFA World Cup Group 1–4" and "… knockout stage" | 10 revisions | The starting line-ups, before the database's appearances begin | CC BY-SA 4.0 |
| eloratings.net year-end tables 1962–1994 | 9 tables and `en.teams.tsv` by SHA-256 | A cross-check of the computed Elo only, never an input; no rating of theirs is kept | none stated |

The Wikipedia pages were saved from their article paths (`/wiki/<title>`), one
every 2 seconds on 2026-11-09: robots.txt disallows `/w/` and `/api/` to every
user agent, the parse API included, and has no rule for ClaudeBot. A page saved
again shows its pinned revision but not always the same bytes, so `--check`
needs the saved copies. The research pass's copies of eloratings.net's tables
(fetched 3 s apart; the site has no robots.txt) and of the two repositories are
reused, each checked against its SHA-256. `scripts/data/world-cup-seasons.json`
pins all of it, and `public/football/ATTRIBUTION-world-cup.txt` gives the credits
CC BY-SA asks for and licenses the season files under it.

### How a season is made

- **Elo** (`scripts/lib/football-elo.mjs`), by the formula eloratings.net
  publishes: R' = R + K × G × (W − We), We = 1 / (1 + 10^(−dr / 400)), dr the
  rating gap plus 100 for a home side (none at a neutral venue). K is 60 at the
  World Cup finals; 50 at the Euro, the Copa América, the African Cup of Nations,
  the Asian Cup, the Gold Cup, the CONCACAF Championship, the Oceania Nations
  Cup, the Confederations Cup and the Finalissima; 40 in any qualification and
  the Nations Leagues; 20 in friendlies; 30 elsewhere. G is 1 for a margin of 0
  or 1, 1.5 for 2, 1.75 for 3 and 1.75 + (N − 3) / 8 from 4. A match level after
  extra time is a draw, whatever its shoot-out. A team starts at 1500, or 1300
  when its first match is in a year after 1930. The Soviet Union and the CIS are
  `Russia` in the results, West Germany `Germany`, Zaire `DR Congo`.
- **Strength.** The Elo is read the day after the final (every match up to the
  final's day). T = 87 − 3.2 × (E′_best − E′) / 100: E′ is the nation's Elo plus
  its confederation's level on that day ([Confederation levels](#confederation-levels),
  since 2026-11-21; before, E itself), E′_best the best E′ of the teams that played
  in the four years before (each season's best is a finalist), and 87 today's
  strongest built-in nation.
- **The XI.** From the squad of 22: one GK, four DF, four MF and two FW by the
  database's positions, of the players who played (minutes, or a start), the
  most minutes first, then the most starts, then the lower shirt number. A role
  short of them takes the most-used players left, whatever their position:
  everyone who played comes before anyone who did not, and every finalist used
  twelve players or more, so no XI holds a player who never played. 29 places in
  21 XIs are filled so: 1962's Czechoslovakia lists two midfielders, and Chile
  and 1982's Hungary three, one of whom never played; the other eighteen list
  enough for the role but not enough who played (Brazil's 1962 midfielders
  Zequinha and Mengálvio never played, and its forwards Zagallo and Amarildo
  take their places). From 1970, minutes come from the appearances,
  substitutions, sendings-off and extra time. For 1962 and 1966 every starter of
  Wikipedia's line-ups plays the whole match (no substitutes were allowed), 120
  minutes with extra time: the line-up is matched to the squad by team and
  shirt number, and the eleven names spelt otherwise on the page (Li Chan-myung
  for Chang-myung Lee) are checked and listed in the manifest.
- **Order.** By Ballon d'Or points of the season's two calendar years (1969 and
  1970 for 1969/70), then World Cup awards (Golden Ball 3, Silver 2, Bronze 1,
  Golden Boot 2, Silver and Bronze Boot 1, Golden Glove 1, Best Young Player 1),
  then goals a minute, then minutes. A vote is the player's by his article, else
  by name and nation, else by one of seven names the manifest pins after a check
  by hand (Wikipedia's "Igor Belanov" is the database's "Ihor Belanov").
- **Ratings.** The k-th player of the order is T + D_k, D = +5.3, +3.3, +2.1,
  +1.0, 0.0, −0.4, −1.0, −1.7, −2.1, −2.7, −3.9: the mean sorted deviation from
  the XI's mean of the 32 strongest built-in XIs of 2026/27, to one decimal. The
  eleven are rounded together so they sum to round(11 × T) (each rounded down,
  the largest fractions up), so the XI's mean is T within 1/22 and rounds as T
  does. The nation's strength in the file is its lineup's, as for every football
  set: T, less 12 a place for a player out of position.
- **Nations and federations.** A finalist plays as the game nation its name
  resolves to in its year (`dayNationResolver`: the Soviet Union 643, West
  Germany 276, Yugoslavia 688, Czechoslovakia 203, Zaire 180, the Republic of
  Ireland 372 by the manifest's alias); the build stops on a finalist whose shape
  the year merges or leaves out, and none does. East Germany (1974) plays on its
  own land of the day (it had none, and fielded no team, until 2026-11-10). Territory and identities are `territoryFor` and
  `identitiesFor` of the season-end year with only the finalists fielding
  (`fields`): a federation of the day holds its members' land only where it is a
  finalist (the Soviet Union in 1969/70 holds Ukraine and the Baltic states;
  Yugoslavia, not a finalist, holds nothing, and its republics are neutral), and
  plays under its name and flag. A nation that is not a finalist fields no team,
  unless Wikidata names its players (next point; the territory is drawn with them
  fielding too).
- **Other nations** (since 2026-12-05, `otherNationsOf`). Every nation of the day
  that played in the four years before and is no finalist is listed with the
  players Wikidata's caps name for it that season, by the computed national-team
  seasons' pool, XI, order and ratings: an XI where they name eleven or more with a
  goalkeeper, else every one of them, its strength from its Elo on the finalists'
  day (`scripts/data/football-norms/elo.json`). A finalist's squad player is none
  of theirs. From 57 nations in 1961/62 to 111 in 1993/94 (369 to 917 players), 23
  to 67 of them with an XI; generated starters, as the one scale plays a season,
  fall from 10,373 to 5,290 over the nine World Cups (1993/94: 1,452 to 550). The
  finalists' XIs are unchanged; `public/football/ATTRIBUTION-world-cup.txt` credits
  Wikidata.
- **Theatres** follow the existing rule: the world, and a continent with four
  finalists of its own (South America in all but 1969/70 and 1977/78, which have
  three). Never the Elite 32.
- Since 2026-12-04 the game plays these seasons with every nation of the day that
  played, the places no squad names held by generated players, and redraws the
  territory with them fielding ([Every nation, one scale](#every-nation-one-scale)),
  so as played every continent and the Elite 32 are theatres; the season files and
  the two points above are unchanged.

All constants are the manifest's, not read from the built-in data, so a later
rollover of the built-in season changes nothing.

### Calibration and checks

- **3.2 points per 100 Elo** gives the game's football model (rate
  1.28·e^(1.5·tanh(0.075Δ / 1.5)), Poisson goals) Elo's expected score within
  0.0015 for gaps of 50 to 300 Elo; the research pass found the same slope, 3.20,
  regressing today's 173 built-in strengths on their 2026 Elo from the same
  results (r 0.895).
- **Against eloratings.net** (year-end tables, cross-check only,
  `scripts/data/world-cup-seasons/elo-crosscheck.json`): Pearson 0.872–0.917 and
  top-48 Spearman 0.858–0.957, 0.898 and 0.915 on average over the nine years,
  the same leader every year. The computed scale is narrower than theirs (slope
  0.58), and the 3.2 is measured on it.
- **Against SWOS 94/95** (the original SWOS, December 1994, its national squads,
  cross-check only, measured once on 2026-11-10 outside the build: no script or
  audit file keeps these figures): for 1993/94's 24 finalists, Pearson 0.76 and
  Spearman 0.77 between the nations' strengths, and 0.63 for the 178 XI players
  found in SWOS's squads by surname (a re-check that kept only surnames one SWOS
  player of the nation has found 147, at 0.65). The computed strengths run 5.5
  points higher on average: SWOS rates Mexico, Saudi Arabia and South Korea at
  60–65 where their results make them 77–81. Re-measured on 2026-11-21 from the
  season files (each finalist's T against SWOS's stored nation strength), the
  [confederation levels](#confederation-levels) take the nations' Pearson from
  0.76 to 0.83 and Spearman from 0.73 to 0.81; the strengths run 5.0 points
  higher, and Mexico, Saudi Arabia and South Korea fall to 79.2, 75.1 and 74.6.
- **Across confederations** ([Confederation levels](#confederation-levels),
  2026-11-21): the Elo set CONCACAF's, the AFC's and the OFC's sides, and CAF's
  before 1995, 50 to 180 Elo (1.6 to 5.8 points) above what their matches against
  the other confederations' sides showed; each season's Elo now carries the
  levels that undo it.
- **How they play.** Each season's finalists, all against all (a hundred
  rounds, neutral venue, Balanced, measured 2026-11-10): 2.93–3.16 goals a
  game, 20.6–23.2% draws and 6.2–7.7% goalless, within the realism harness's
  real range and as EA's seasons play; the stronger side wins 72–77% of decided
  games.
- **Saves.** A computed player is a plain record (no `playerPack` kind), its
  source inline: 24 squads take about 105,000 characters, and a whole 1989/90
  world campaign stays within the checkpoint budget (`scripts/save-size.test.mjs`).

### Files and commands

```bash
npm run sync:world-cup-seasons            # data-src/ → scripts/data/world-cup-seasons/<id>.json (--check compares)
npm run build:world-cup-seasons           # facts → public/football/wc-<year>.json, the listing, the audit (--check)
```

- `scripts/data/world-cup-seasons.json`: the manifest (sources, constants, the
  reviewed spellings and Ballon d'Or names, the seasons).
- `scripts/data/world-cup-seasons/wc-<year>.json`: the committed facts of each
  World Cup (the finalists' Elo, rank and confederation, the season's confederation
  levels, every squad player's minutes, starts, goals, awards, Ballon d'Or points,
  date of birth and article, and the votes for players in no squad), CC BY-SA 4.0.
  The sync needs `data-src/`; the build reads only these and the manifest, so it
  rebuilds offline.
- `public/football/wc-<year>.json`: `nations` lists the finalists only, each
  `[strength, squad size, eleven]`, a player `[name, 'GK' | 'DF' | 'MF' | 'FW',
  rating, source]` strongest first; `clubs` is empty; `territory` and
  `identities` as above. A player's source is `{ id: 'wc:P-38906', source:
  'world-cup', edition: '1970 World Cup, computed', snapshotDate, url, team,
  shirt, teamElo, xiRank, minutes, starts, goals, awards?, ballonDor?,
  dateOfBirth? }`: the Source column reads "1970 World Cup" (the edition without the
  words on how its ratings were made, `plainSourceOf`, since 2026-12-04) and links
  to his Wikipedia article, and its tooltip names the Elo the rating comes from
  ("Team Elo 1995.3 on 1970-06-22"), not a database snapshot. The season's
  source block says `method: 'computed'`, `computed: true`, `rawScale: 'Elo'`,
  the Elo's day, the rule (`conversion`), the licence and the commits and
  revisions read.
- `docs/design/football-world-cup-seasons-audit.json`: per season each nation's
  Elo, rank, T, strength, XI and fill-ins, the team share, and the votes matched
  to no squad player.
- The loader (`KINDS.wc` in `src/engine/footballSets.js`) refuses a season whose
  source does not say it is computed, a nation without eleven players or out of
  order, a player whose source does not name him, his team's Elo, his place and
  his record, any club, and a holder that fields no team.

### Spot checks (2026-11-10)

The strongest nation by Elo the day after each final is the winner, but in
1977/78 and 1981/82 Brazil (unbeaten and third in 1978). Each XI's first is its
star of the day: Garrincha for Brazil and Masopust (1962's Ballon d'Or) for
Czechoslovakia in 1961/62, Eusébio in 1965/66, Jairzinho (93) and Pelé (90) for
Brazil and Gerd Müller for West Germany in 1969/70, Cruyff in 1973/74, Kempes in
1977/78, Paolo Rossi in 1981/82, Maradona in 1985/86, Matthäus (93) in 1989/90
and Roberto Baggio in 1993/94.

Women's football's computed World Cups and Olympic tournaments, 1991/92 to 2014/15,
follow this method on the same code (`worldCupFacts` takes a match's length, and the XI
rule appearances where line-ups give no minutes): see
[womens-football.md](womens-football.md#computed-seasons).

## Computed national-team seasons

Built 2026-11-13. The World Cup seasons left three years in four empty between
1961/62 and 1993/94, so the user asked to cover the gaps ("there are many year gaps
in the various sports can you cover them"). The 24 seasons between the World Cups,
1962/63 to 1992/93, are **computed** the same way, under the user's approval of
2026-11-09 for computed football ratings of the 1960s to 1980s: each nation's
strength from its Elo by the World Cup seasons' line, its XI ordered by the
players' records. Claude chose the rest: the players come from **Wikidata's
national-team records** (each player's stints for his national team, with their
start and end years, caps and goals), which the World Cup seasons left out; the
Elo is read on 1 July of the season's end year; the XI is the players with the
most caps a year. Each season is a data set of `kind: 'nt'`, nations only,
labelled "Computed · national teams", which the Season list shows as "1971/72 ·
computed". With them, men's football has a season ending in every year from 1961
to 2027.

1960/61 (`nt-1961`), the season before the first computed World Cup, was added on
2026-11-14, when the user answered "Yes, both" to filling it and 1996/97's clubs.
It is computed the same way: the Wikidata answers already held its stints (the
queries have no lower date bound), its Elo is that of 1 July 1961, and its XIs are
ordered by the Ballon d'Or votes of 1960 and 1961 (1960's page saved 2026-11-14;
Gert Dörfel's vote of 1961 links a redirect, so it is pinned to his Wikidata item
as three others are). `FIRST_YEAR` became 1961, and the federations table reaches
its cutoff ([Federations of the day](#federations-of-the-day-196061-to-199596)):
Cameroon, Guinea, Jamaica and Somalia, FIFA members from 1962, sit it out, and
Syria is the United Arab Republic's (Egypt fields no team, so its land is
neutral). Its squads are the players of the day: Pelé, Garrincha, Didi and Nílton
Santos for Brazil, Di Stéfano and Gento for Spain, Sívori (the Ballon d'Or of
1961) for Italy, Yashin for the Soviet Union, Haynes, Charlton and Greaves for
England, Masopust for Czechoslovakia.

| Season | Id | Nations fielded | Identities | Theatres | Strongest (T) | Team share |
| --- | --- | --- | --- | --- | --- | --- |
| 1992/93 | `nt-1993` | 81 | Czechoslovakia | World, Europe, South America, Africa, Asia, North America, Elite 32 | Germany 87, Argentina 86.1, Italy 85.9 | 81% |
| 1991/92 | `nt-1992` | 72 | Zaire, Czechoslovakia, CIS | the same | Netherlands 87, Argentina 86.8, Germany 86.4 | 83% |
| 1990/91 | `nt-1991` | 68 | Czechoslovakia, Soviet Union, Yugoslavia | the same | Germany 87, England 85.5, Italy 85.2 | 83% |
| 1988/89 | `nt-1989` | 68 | Czechoslovakia, West Germany, Soviet Union, Yugoslavia | the same | Netherlands 87, West Germany 85.1, Soviet Union 85 | 82% |
| 1987/88 | `nt-1988` | 66 | the same | the same | Netherlands 87, Soviet Union 85.5, Brazil 84.6 | 80% |
| 1986/87 | `nt-1987` | 64 | the same | the same | Brazil 87, Argentina 85.5, England 85.3 | 81% |
| 1984/85 | `nt-1985` | 63 | the same | the same | France 87, Soviet Union 86.4, West Germany 86.2 | 79% |
| 1983/84 | `nt-1984` | 63 | the same | the same | Soviet Union 87, France 86.9, West Germany 85.2 | 81% |
| 1982/83 | `nt-1983` | 62 | the same | the same | Brazil 87, Soviet Union 83.8, West Germany 83.5 | 82% |
| 1980/81 | `nt-1981` | 62 | the same | the same | Brazil 87, West Germany 86.2, Argentina 84.5 | 82% |
| 1979/80 | `nt-1980` | 61 | the same | the same | West Germany 87, Brazil 85.1, England 84.2 | 82% |
| 1978/79 | `nt-1979` | 57 | the same | the same | Brazil 87, Argentina 83.9, West Germany 83.4 | 82% |
| 1976/77 | `nt-1977` | 55 | Zaire and the four above | the same | West Germany 87, Netherlands 85.4, Brazil 85.1 | 79% |
| 1975/76 | `nt-1976` | 54 | the same | the same | West Germany 87, Brazil 86.1, Netherlands 85 | 81% |
| 1974/75 | `nt-1975` | 53 | the same | the same | West Germany 87, Netherlands 86.8, Brazil 85.1 | 81% |
| 1972/73 | `nt-1973` | 51 | the same | the same | Brazil 87, West Germany 86.4, Italy 82.5 | 82% |
| 1971/72 | `nt-1972` | 49 | the same | the same | West Germany 87, Brazil 86.1, England 82.7 | 80% |
| 1970/71 | `nt-1971` | 48 | Czechoslovakia, West Germany, Soviet Union, Yugoslavia | World, Europe, South America, Africa, Asia, Elite 32 | Brazil 87, England 83.1, West Germany 83 | 81% |
| 1968/69 | `nt-1969` | 45 | the same | World, Europe, South America, Asia, Elite 32 | England 87, West Germany 84.5, Brazil 83.7 | 78% |
| 1967/68 | `nt-1968` | 43 | the same | the same | England 87, West Germany 84.9, Hungary 84 | 77% |
| 1966/67 | `nt-1967` | 39 | the same | the same | England 87, West Germany 85.3, Soviet Union 85.1 | 78% |
| 1964/65 | `nt-1965` | 38 | the same | World, Europe, South America, Elite 32 | Soviet Union 87, Hungary 86.4, Brazil 85.8 | 77% |
| 1963/64 | `nt-1964` | 37 | the same | the same | Soviet Union 87, Hungary 85.5, Argentina 85.4 | 79% |
| 1962/63 | `nt-1963` | 38 | the same | the same | Soviet Union 87, Hungary 86.2, Brazil 84.9 | 80% |
| 1960/61 | `nt-1961` | 39 | the same | the same | Brazil 87, Hungary 84.7, Soviet Union 83.8 | 82% |

They field far more nations than the World Cups (37 to 81 against 15 to 24), so
they offer the Elite 32 and, from 1966/67, more continents. East Germany fields its
side in every one up to 1988/89, on its own land of the day. The table gives the seasons
as stored until 2026-12-05: as the game plays them since 2026-12-04, every nation of the day that played
fields a side (81 in 1960/61, 146 in 1992/93) and every continent is a theatre ([Every
nation, one scale](#every-nation-one-scale)). Since 2026-12-05 a season also lists the
nations Wikidata names one to ten players of, or eleven with no goalkeeper, with those
players (below): 69 nations in 1960/61 to 126 in 1992/93, 30 to 46 of them short of an
XI, so generated starters fall from 18,469 to 14,650 over the 25 seasons (1992/93: 715
to 543).

### Sources

| Source | Pinned | Use | Licence |
| --- | --- | --- | --- |
| Wikidata, through QLever (`https://qlever.dev/api/wikidata`) | four answers by SHA-256, saved 2026-11-13 | The men's national teams (instances of Q135408445); their players' memberships (P54) with start (P580), end (P582), matches played (P1350) and goals (P1351); the players' names, dates of birth, English Wikipedia articles and positions (P413) | CC0 1.0 |
| [martj42/international_results](https://github.com/martj42/international_results), `results.csv` | the World Cup seasons' commit `b0948cb` | Every men's full international to 1993, for the Elo | CC0-1.0 |
| English Wikipedia, "<year> Ballon d'Or" | 35 revisions, 1960–1994 (the World Cup seasons' 18, 16 saved 2026-11-13 and 1960's saved 2026-11-14; 1994's, for the World Cup's other nations of 1993/94) | The voting tables: points per player | CC BY-SA 4.0 (the votes are France Football's) |

The Wikidata Query Service and Wikidata's API are disallowed for every agent by
their robots.txt, so the queries go to QLever (no robots.txt), one at a time a
minute apart: its nginx answers a client that asks again too soon with HTTP 429.
The Wikipedia pages were saved from their article paths, 2 seconds apart, as the
World Cup seasons' were. `scripts/data/national-team-seasons.json` pins all of it
and holds the four queries; `public/football/ATTRIBUTION-national-teams.txt` gives
the credits and licenses the season files under CC BY-SA 4.0.

### How a season is made

- **Wikidata's records** (`scripts/lib/national-team-facts.mjs`). A team's country
  is its English label less "men's national (association) football/soccer team",
  with three spellings mapped (Canadian, Cuban, Emirates). Six items classed as men's
  national teams are not a FIFA member's full side and are left out: the pre-1950
  IFA Ireland, Italy's under-21s, Hungary's "Golden Team", Great Britain's Olympic
  team, the FLN team and the Basque Country's. A stint is kept with its start; a
  deprecated one is left out; one with two values of a qualifier counts the
  earliest start, the latest end and the most caps and goals. A stint Wikidata has
  not closed (no end) ends as its caps would run out at 8 a year, start +
  ⌈caps / 8⌉ − 1, and the player's source says so (`toEstimated`): six touch these
  seasons, and two reach an XI, Paolo Maldini's for Italy from 1988 (126 caps, so
  to 2003; he played to 2002) and Gastón Taborga's for Bolivia from 1980 (17 caps,
  to 1982). One with neither end nor caps (71 in the answers, none of note) is left
  out. A goalkeeper's goals conceded,
  which Wikidata writes as negative goals, are not kept. Positions map to GK, DF,
  MF or FW (`positions` in the manifest: wing half is MF, inside forward and winger
  FW, centre-half and libero DF); other sports' positions are left out.
- **Who plays for whom.** A team plays as the game nation its country resolves to
  that year, by the World Cup seasons' resolver (`dayNationResolver`: the Soviet
  Union, West Germany, Yugoslavia, Czechoslovakia and Zaire as their holders),
  with the manifest's `byYear` where Wikidata keeps one team across two
  federations or dates a team before its first match: Yugoslavia's players of
  1991/92 and 1992/93 play for FR Yugoslavia, which was suspended (so for no one);
  the Soviet Union's players of autumn 1991 and the CIS's of 1992 are one side in
  1991/92, the CIS; Russia's own team plays from 1992/93 and the Czech Republic's
  from 1993/94, an earlier stint of theirs being the predecessor's. A shape merged
  into a federation of the day, or inactive that year (suspended, or not yet a FIFA
  member), fields no team, nor do the countries with no shape: Malta, San Marino,
  the Faroe Islands, Liechtenstein and Singapore (`noTeam`). East Germany plays on
  its own shape, which the map draws to 1990 (`HISTORIC_NATIONS`), so its players
  field a team up to 1988/89; a stint of theirs that reaches 1990/91 counts for no
  one, its land being Germany's then.
- **The pool.** A nation's pool for the season ending in Y is every named player
  with a position whose stint for one of its teams covers Y − 1 or Y. His figure is
  the stint's caps a year, caps / (end − start + 1), halved when the stint covers
  one of the two years only. A player in two nations' pools plays for the one where
  his figure is higher. A player younger than 14 or older than 45 on 1 July of Y − 1,
  when the season starts, is in no pool (the manifest's `selection.ages`, since
  2026-11-14): his stint and his date of birth cannot both be right. The roster audit
  (`npm run audit:rosters`) found three: Óscar Ulloa (born 1986 on Wikidata) for El
  Salvador from 1988, in its XI from 1988/89 to 1992/93 (Raúl Díaz Arce takes his
  place); Rusdi Suparman (born 1973) for Malaysia from 1986, in its 1986/87 XI; and
  Antoine Tassy (born 1924), Haiti's coach, as its player from 1965 to 1976, in its
  1970/71 XI. Without him Haiti names 10 players for 1970/71: it fielded no team until 2026-12-05, and now fields
  those ten (below).
- **Who fields a team.** A nation whose pool holds a player, that played a full
  international in the four years before (so it has an Elo), and whose shape takes
  part that year: its XI where the pool holds 11 players or more, one a goalkeeper;
  else every player of the pool, each in his first position, or where eleven or more
  have no goalkeeper the outfield of an XI (`nationalSide`), so the game's generated
  players take only the places no record names. Until 2026-12-05 only an XI fielded
  (the manifest's `selection.least` was 11), and the rest were listed as dropped:
  from 1966/67 on, Ghana, Indonesia, Guatemala and Panama among those with players
  but no goalkeeper on Wikidata. The audit (`dropped`) still lists why a team fields
  no side.
- **Strength.** The World Cup seasons' line: T = 87 − 3.2 × (E′_best − E′) / 100, E′
  the nation's Elo on 1 July of the season's end year (every match up to 30 June,
  the federations' cutoff) plus its confederation's level on that day
  ([Confederation levels](#confederation-levels), since 2026-11-21), and E′_best the
  best E′ of the teams that played in the four years before. The Elo is the same
  engine on the same pinned results, and its levels the same fit.
- **The XI.** For each role (1 GK, 4 DF, 4 MF, 2 FW) the pool's players of that
  position, the highest figure first, then the most caps for the nation by the
  season's end, then the lower Wikidata id; a player with two positions counts for
  the first role that takes him. A role short of players takes the highest figures
  left, out of position: 261 of the 14,707 XI places, mostly in small nations.
- **Order and ratings.** By Ballon d'Or points of the season's two calendar years,
  then the player's caps for the nation by the season's end (each stint's caps
  spread evenly over its years, so a newcomer of that season ranks below the
  regulars who would outlast him), then the figure. The k-th player is T + D_k with
  the World Cup seasons' profile and rounding; a side of m short of an XI is T + D
  read at m evenly spaced places, rounded so it sums to round(m × T)
  (`partialRatings`, as the computed fills rate their players). A vote is a player's by its article
  (his English Wikipedia sitelink), else by one of three pinned redirects (Jef
  Jurion, Fedor Cherenkov, Harald Schumacher), else by his name within the
  nation's players of that year: of 32 years' votes, two stay unmatched (Joaquín
  Peiró in 1962, whose last stint ended in 1959, and Johnny Bjerregaard in 1967,
  who has none).
- **Players' records.** A player is `[name, position, rating, source]`, his
  position the role he fills then his other positions ('MF/FW'). His source
  names him (`wd:Q…`), his team, its Elo, his place in the XI and the stint that
  covers the season (`from`, `to`, `caps`, `goals` where Wikidata gives them),
  with his Ballon d'Or points and date of birth where known; its link is his
  English Wikipedia article, else his Wikidata item. The Source column reads
  "1971/72 national team" (the edition, "1971/72 national team, computed", without
  its last word since 2026-12-04: `plainSourceOf`), and its tooltip names the team's Elo and its
  day, never a database snapshot. Two players of one XI who share a name carry
  their birth year.
- **Nations and federations.** Territory and identities are `territoryFor` and
  `identitiesFor` of the season-end year with only the nations that field a team.

### Calibration and checks

- The constants are the World Cup seasons' (`elo`, `strength`, `levels`, `xi`,
  `profile`, equal by test), so the computed seasons sit on one scale: 1969/70's
  World Cup and 1970/71's national teams both rate Brazil 87.
- The rule picks the sides of the day: England 1971/72 is Banks, Moore, Hughes,
  McFarland, Storey, Peters, Ball, Bell, Mullery, Chivers, Hurst; West Germany's
  Maier, Beckenbauer, Vogts, Höttges, Schwarzenbeck, Overath, Müller; Denmark
  1991/92 is Schmeichel, Sivebæk, Olsen, Rieper, Høgh, John Jensen, the Laudrups,
  Vilfort and Povlsen; Japan 1967/68 the Olympic bronze side of Kamamoto and
  Yokoyama.
- **Thin records.** 647 of the XI places (4.4%) are players whose stint has no
  caps on Wikidata: they come after every player with caps, so they fill only the
  places their nation's players with caps cannot (mostly in Africa, Asia and
  Central America, as for Zaire and El Salvador in 1971/72).
- **Saves.** A computed player is a plain record, as the World Cup seasons' are:
  a whole world campaign of 1992/93, the largest season (81 nations), stays within
  the checkpoint budget (`scripts/save-size.test.mjs`).

### Files and commands

```bash
npm run sync:national-team-seasons -- --fetch   # download what data-src/ lacks (QLever a minute apart, Wikipedia 2 s), then sync
npm run sync:national-team-seasons -- --pin     # record the SHA-256 of every source after a deliberate new download
npm run sync:national-team-seasons              # data-src/ → scripts/data/national-team-seasons/ (--check compares)
npm run build:national-team-seasons             # facts → public/football/nt-<year>.json, the listing, the audit (--check)
```

- `scripts/data/national-team-seasons.json`: the manifest (the queries, every pin,
  the constants, the selection rule, the position map, the names).
- `scripts/data/national-team-seasons/`: the committed facts. `wikidata.json` holds
  the teams, players and stints that touch 1962–1993 (CC0); `elo.json` each
  season's Elo of every team active then, with its confederation, and the season's
  confederation levels; `ballon-dor.json` each year's points by
  Wikidata player and the votes matched to none. The sync needs `data-src/`; the
  build reads only these and the manifest, so it rebuilds offline.
- `public/football/nt-<year>.json`: `nations` lists the nations that field a team,
  each `[strength, pool size, eleven]`; `clubs` is empty; `territory` and
  `identities` as above. Its source says `method: 'computed'`, `computed: true`,
  `rawScale: 'Elo'`, the Elo's day, the rule (`conversion`), the licence and the
  pins it was built from.
- `docs/design/football-national-team-seasons-audit.json`: per season each nation's
  Elo, rank, T, strength, pool, XI and out-of-position places, the teams that field
  no side and why, and the Ballon d'Or votes matched to no player.
- The loader (`KINDS.nt`, `validateNationalTeamSeason` in
  `src/engine/footballSets.js`) refuses a season whose source does not say it is
  computed, a nation with no player or more than eleven, or out of order, a player whose source
  does not name him, his team, its Elo, his place and a stint covering the season,
  any club, and a holder that fields no team.
- `src/data/footballSeasons.js` is written alike by the four football builders
  (`scripts/lib/football-seasons-listing.mjs`), each reading the others' committed
  seasons.

## Confederation levels

Added 2026-11-21, when the user asked that the computed ratings be "correct and normalized, just because one team is a
national or a country a continental champion they might still be quite weak in comparison to other areas". The computed
World Cup seasons, the computed national-team seasons and the EA seasons' computed fills read a nation's strength off its
World Football Elo. That Elo is zero-sum inside every match, so a confederation whose sides mostly play one another keeps
the level its sides started from, and drifts with the sides that join it (each starts at 1300, and the weak ones feed
the region's strongest as they sink); only its sides' matches against other confederations' sides tie it to the rest.
Scored one step ahead, each with the Elo from before it, those matches show the ties were too loose: CONCACAF's, the
AFC's and the OFC's sides lost far more of them than their Elo expected in every decade, and CAF's until the 1990s. A
continental champion fattened on its region's results played like a weaker side against the world.

So each season's Elo now carries a level per confederation, and a nation's strength reads its Elo plus its
confederation's level:

T = L − 3.2 × (E′_best − E′) / 100, E′ = E + the level of the nation's confederation on the Elo's day, E′_best the best
E′ of the teams active in the four years before (L is 87 in the computed seasons, the season's own line in the fills).

- **The level.** The Elo that, added to each of a confederation's sides, best predicts its sides' matches against the
  other confederations' sides in the eight years either side of the Elo's day: p = We(dr + level_home − level_away), dr
  the Elo's own gap from before the match with its home edge, fitted by maximum likelihood (a draw half a win) under a
  normal prior of mean 0 and standard deviation 100 Elo, UEFA's level held at 0
  (`scripts/lib/confederation-levels.mjs`). A level moves a whole confederation, so it changes no forecast and no order
  inside one. The Elo itself is untouched: the facts keep World Football Elo by eloratings.net's formula, with each
  team's confederation and the season's levels beside it (`[confederation, level, standard error, matches]`).
- **Who belongs where.** `scripts/data/football-confederations.json` lists every FIFA member and every confederation's own
  member by its results name, and the region's sides that play only its members (Réunion, Mayotte, Wallis and Futuna,
  Kiribati, Tuvalu, Niue). Dated rows: Australia the OFC's to 2005 and the AFC's from 2006; Israel the AFC's to 1974 and,
  its matches being against European sides once the AFC had expelled it, UEFA's from 1975 (it joined UEFA in 1994);
  Chinese Taipei the OFC's from 1975 to 1988; Kazakhstan the AFC's from 1992 and UEFA's from 25 April 2002. Regional and
  CONIFA sides, the island games' teams and the Soviet republics' matches before 1992 count for no confederation. Of
  martj42's 49,940 men's matches to 2026-10-06, 6,849 are between two confederations' sides, 2,214 of them from 1960 to
  1994.
- **The window and the prior** were chosen on held-out matches: each year's matches forecast with the levels fitted on
  the rest of its window. Log loss over 1955–1995's 2,409 matches, 0.6030 without levels: 0.5983 with two years either
  side, 0.5948 with four, 0.5914 with eight, 0.5894 with twelve; over 1996–2026's 4,210, 0.6010: 0.5876 with eight. Eight
  years take most of the gain without blurring a confederation that changed (CAF's sides stopped losing to their Elo around
  2000). A prior of 60 or 150 Elo does as well (0.5923, 0.5911); 100 is about the spread of the decades' levels by
  the method of moments (97).

Measured 2026-11-21, every year's matches scored with the levels fitted without them. Each cell is the Elo a
confederation's sides played above (+) or below (−) their Elo against UEFA's, by the joint fit with UEFA at 0, ± its
standard error, before → after; 100 Elo is 3.2 rating points.

| Decade | Matches | CONMEBOL | CONCACAF | CAF | AFC | OFC | Log loss |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1955–1964 | 278 | −5 ± 34 → +10 | −136 ± 50 → −7 | −64 ± 49 → +2 | −181 ± 46 → −68 | 6 matches, all lost | 0.5602 → 0.5411 |
| 1965–1974 | 551 | −58 ± 25 → −36 | −125 ± 34 → −24 | −114 ± 34 → −55 | −162 ± 31 → −47 | −160 ± 45 → −74 | 0.5840 → 0.5690 |
| 1975–1984 | 596 | +15 ± 27 → +14 | −58 ± 33 → +6 | −58 ± 34 → −9 | −106 ± 29 → 0 | −106 ± 42 → −21 | 0.6189 → 0.6125 |
| 1985–1994 | 878 | +11 ± 21 → +6 | −74 ± 21 → −8 | −67 ± 24 → −15 | −92 ± 23 → −22 | −68 ± 38 → +18 | 0.6097 → 0.5999 |
| 1995–2004 | 1,322 | −14 ± 20 → −12 | −74 ± 20 → −5 | −41 ± 21 → −9 | −64 ± 17 → −4 | −152 ± 35 → −28 | 0.6312 → 0.6222 |
| 2005–2014 | 1,528 | +18 ± 18 → +13 | −68 ± 19 → −4 | −8 ± 18 → −3 | −61 ± 16 → −6 | −200 ± 40 → −11 | 0.5954 → 0.5834 |
| 2015–2026 | 1,466 | −46 ± 19 → −26 | −93 ± 19 → −16 | +31 ± 20 → −13 | −49 ± 18 → −10 | −280 ± 42 → −64 | 0.5845 → 0.5654 |

Before, 22 of the 34 offsets are beyond two standard errors (every AFC one, every CONCACAF one but 1975–1984's, every
OFC one but 1985–1994's), and they matter in play: the significant ones run 46 to 181 Elo, 1.5 to 5.8 points, and the
OFC's to 280 Elo, 9 points. After, none is beyond two standard errors, and the held-out log loss falls in every decade,
competitive matches alone included (−0.0065 a match in 1955–1995, −0.0104 in 1996–2026). Inside a confederation nothing
changes. The offsets keep their sign and about their size with a home edge fitted for each host confederation and with
errors clustered by year or by side, and they are no one side's: in the AFC of the 1970s Iran (−227), Syria, South Korea,
China and Iraq all lost more than their Elo said, and in the 1990s New Zealand (−194) and Australia (−116) both. CAF's
rest mostly on friendlies: in competitive matches alone its sides played to their Elo but in the 1990s (−90 ± 35), where
CONCACAF's, the AFC's and the OFC's fell short in every decade. Weighting the fit by the Elo's K, which counts a friendly
a third of a World Cup match, did no better on held-out matches.

Checked against three yardsticks that never saw these levels:

- **eloratings.net's own forecasts.** Its results files (1989, and 1993 to 2026, the roster audit's cached copies) give each
  match's ratings before it. On the 4,523 inter-confederation matches both hold, its forecasts leave CONCACAF −19 ± 11,
  the AFC −5 ± 10, the OFC −78 ± 22 and CAF +44 ± 11; ours left −77 ± 11, −59 ± 9, −196 ± 21 and −2 ± 11, and, levelled,
  leave −7 ± 11, −8 ± 9, −34 ± 22 and −4 ± 11. Log loss: eloratings.net 0.5901, ours 0.6016, ours levelled 0.5886. Its
  fuller record had tied the confederations better than martj42's results alone do; its year-end tables mostly put
  CONCACAF 40 to 100 Elo, and from the 1970s the OFC 100 to 280, lower against UEFA than our Elo did.
- **EA's ratings**, which see no result. In each of the 22 EA seasons, EA's full national XIs (all eleven rated by EA)
  agree better with the levelled Elo: Spearman 0.726–0.879 before, 0.793–0.909 after (FIFA 11 0.726 → 0.799, EA FC 26
  0.762 → 0.841). Pooled over the seasons, CONCACAF's XIs sat 3.3 points below the fills' line, the AFC's 2.1 and the
  OFC's 5.8 below and CAF's 1.5 above; levelled, 1.2 and 0.9 below, 0.6 and 0.7 above. CONMEBOL's sit 2.5 to 2.6 points
  below the line either way: EA rates South America's sides lower than their results against Europe's, which the matches do
  not support.
- **SWOS 94/95**: 1993/94's finalists against SWOS's nation strengths, Pearson 0.76 → 0.83, Spearman 0.73 → 0.81.

What it changes, the confederations' champions against the world's best (T, and in the national-team seasons the
nation's place among those fielded):

| Season | Before | After |
| --- | --- | --- |
| 1965/66 World Cup | North Korea 76.3, Mexico 81.1 | North Korea 72.5, Mexico 77.8 |
| 1973/74 World Cup | Zaire 73.1, Australia 73.8, Haiti 71.1 (best 87) | Zaire 71.3, Australia 70.0, Haiti 68.3 |
| 1981/82 World Cup | Kuwait 73.7, New Zealand 72.5, El Salvador 71.9, Algeria 75.1 | Kuwait 70.1, New Zealand 69.7, El Salvador 69.7, Algeria 73.4 |
| 1985/86 World Cup | Mexico 82.4, Iraq 74.6, Canada 74.8, South Korea 76.0 | Mexico 80.2, Iraq 71.5, Canada 72.6, South Korea 72.9 |
| 1989/90 World Cup | Cameroon 76.5, United Arab Emirates 69.9 | Cameroon 74.4, United Arab Emirates 67.7 |
| 1993/94 World Cup | Mexico 81.2 (9th of 24), Nigeria 79.3, Saudi Arabia 77.0 | Mexico 79.2 (15th), Nigeria 78.1, Saudi Arabia 75.1 |
| 1964/65 national teams | Mexico 86.1, 5th of 38 | 83.1, 10th |
| 1972/73 national teams | Mexico 79.2, 7th of 51 | 77.1, 20th |
| 1976/77 national teams | Iran 77.5, 16th of 55 | 74.0, 28th |
| 1978/79 national teams | South Korea 79.8, 10th of 57 | 76.4, 19th |
| 1982/83 national teams | Iraq 78.1, 16th of 62 | 74.4, 27th |
| 1992/93 national teams | Australia 81.1, 18th of 81 | 78.1, 27th |

The best of CONCACAF, the AFC and the OFC lose 1.5 to 4.0 points against the best in every computed season, CAF's 1.2 to
2.2; CONMEBOL's, whose level runs from −38 to +18, move by −1.2 to +0.6, and where Brazil was the best by its Elo the
European sides gain as much against it (West Germany 1969/70 83.0 → 84.0).

In the fills the same levels, at each EA season's ratings date, run CONCACAF −58 to −88, the AFC −38 to −61, the OFC
−150 to −252, CONMEBOL −43 to +17 and CAF −17 to +43 (CAF's sides have played above their Elo since 2015). The 400
filled nations and their 1,057 players are the same; their ratings follow T: Panama 2016/17 77.2 → 75.1, Iran 2008/09
78.1 → 76.4, New Zealand 2006/07 73.7 → 68.8, Tunisia 2021/22 75.5 → 77.0, Zambia 2021/22 68.4 → 70.0.

Women's football's computed seasons were measured alike, their window and prior chosen on women's matches, and left as
they were: no setting lowered their held-out log loss without making a period worse
([womens-football.md](womens-football.md#calibration-and-checks)).

Files: `scripts/lib/confederation-levels.mjs` (the fit, the resolver, the levelled best),
`scripts/data/football-confederations.json` (who belongs where), each manifest's `levels` (equal by test in the three
men's ones), `scripts/football-confederation-levels.test.mjs` (the table's rules, the fit on invented matches whose truth
is known, the committed facts). The syncs write the levels (`npm run sync:world-cup-seasons`,
`sync:national-team-seasons`, `sync:football-fills`, each with `--check`); the builders read them.

## Every nation, one scale

Added 2026-12-04, when the user, looking at the Season choice's "1979/80 · computed" down to "1960/61 · computed",
asked: "focus on football, I want the coutnries listed equally, and the ratings normalized through the years. Consider
the baseline for rating the consistency of distribution in modern fifa or fm. Also I need years to be valid and stop
showing "computed" or anything like". Asked how a nation no source names should play, the user chose generated players:
every nation of the day fields a team; real players stay wherever any source names them; the empty places get
generated players, marked as such, rated so the XI meets the nation's strength from its Elo that season.

Three things changed, for men's football's built-in earlier seasons only (the built-in 2026/27 season is the baseline
and plays as before; women's football is untouched):

- **Every nation of its day.** A season fields every nation on its map that year (`territoryFor`, the federations of
  the day: [Federations by year](#federations-by-year)) that played a match in the four years before its Elo's date,
  as 2026/27 fields its 173: 81 in 1960/61, 126 in 1979/80, 146 in 1992/93, 172–176 from 2004/05. A nation of the
  day with no match in those years (`idle` in the audit: Bhutan before 2000, say) fields no team, its land neutral,
  as before. The territory and identities are drawn again with these nations fielding (`territoryFor`,
  `identitiesFor`), so Yugoslavia in 1969/70, no finalist, holds its republics again.
- **One scale.** The nations are put in order by their World Football Elo of the season, levelled across
  confederations ([Confederation levels](#confederation-levels)), and each is given a strength: the XI of the built-in
  season's nation at the same place in its field (`targetAt`: the middle of its share of the field, read off the
  baseline by straight lines between neighbours, so a field of 81 spans the same spread as one of 176). The baseline,
  pinned in `scripts/data/football-norms.json` (`reference`), is the built-in season's 173 XIs as the game picks them
  (EA FC 27's ratings, FM 26's where EA rates no one): 87.2 at the top, 79.7 at the tenth of the way down, 76.1 at the
  quarter, 68.8 in the middle, 64.1 at three quarters, 55.5 at nine tenths and 38 at the bottom. Then one rising line
  per season takes every rating of its source, the nations' players and the clubs' alike (a club's strength too), to
  where the XIs its source rates in full (eleven players or more) land on the strengths of their places: the weakest
  of those XIs on the lowest of their strengths, and so on up, so the source keeps its own order of nations and the
  season takes the baseline's spread. The line runs through up to six knots (one more for each ten full XIs, two at
  least) at evenly spaced shares of the XIs' spread, three source points apart at least, each stretch's slope held
  between half a point and two (`MAP_SLOPES`), and a point for a point past either end; it is fitted by least squares,
  the XIs read through it as the game reads them (whole numbers, the lineup picked anew three times), with a weight on
  each change of slope from one stretch to the next. A first fit that nudged each knot by its share's miss made flat
  stretches and cliffs (1985/86 sent every rating from 80 to 83.4 to 79.6 and 84.4 to 91.1) and is gone.
- **Generated players.** A nation whose source names fewer than eleven players keeps every one of them, mapped, and
  gets generated players in the places its lineup leaves empty or fills out of position, two beyond an XI at most
  (`generatedSquad`): each named in the nation's naming style by a draw of its own (`<season id> <nation>`), never a
  real team-mate's name, and rated so the XI meets the nation's strength: what the real starters leave of the XI's
  total, shared by the generated starters by the computed seasons' profile, each held from 20 below the strength to 8
  above it, the bench a little below them. Picked anew with those ratings, a real player can take a place back (an
  outfielder in goal ahead of a generated keeper rated low): the total is shared again among those still starting until
  the lineup holds. A generated player is `{ generated: true }` in the season (`gen: true` in a squad) and starred on
  the squad screen and the setup card. A nation whose source names eleven or more is its source's own: no generated
  player. 33 of the 3,176 squads filled across the seasons miss their strength by more than 1.5, each because its real
  players alone sit beyond what the generated ones' range can make up.

**Real players first** (2026-12-05). Generated players hold only the places no source names. The national-team
seasons keep every nation Wikidata names one to ten players of ([Computed national-team
seasons](#computed-national-team-seasons)); the World Cup seasons name the players of the nations that did not reach
the finals from Wikidata's caps ([Computed World Cup seasons](#computed-world-cup-seasons)); an EA season fills every
nation EA rates short, or not at all, from Wikidata first and then, from 2007/08, from the CM 01/02 Update Team's
database of the season ([Computed fills](#computed-fills)). Each such player is rated from his nation's Elo, as the
computed seasons' players are; EA's are marked as estimates.
Generated starters across the 68 seasons fell from 53,210 to 27,668:

| Seasons | Before | After |
|---|---|---|
| EA's 22, 2004/05–2025/26 | 17,466 | 826 (none from 2019/20; FIFA 05–07 keep 133–208, no database before 2007/08) |
| the World Cups' 9 | 10,373 | 5,290 |
| the national-team seasons' 25 | 18,469 | 14,650 |
| CM's, SWOS's and the fan-made 12 | 6,902 | 6,902 |

No nation lost a real player: every player the 56 rebuilt season files named before is in them still, his record
unchanged (19 of EA's now listed beyond the XI, displaced by a capped player of their position in a nation EA fields no
side of).

The squad screen and the match's player rows name a player's source the same way, without the words on how its
ratings were made (`plainSourceOf` in `src/viewModels/format.js`: "1971/72 national team", "1970 World Cup", "2012
Women's Olympic tournament", in every sport); the season files keep their editions as they are.

And the Season choice lists one entry per season, named by its years alone ("1979/80"), never by how its ratings were
made: where two built-in sets share a season the database's goes before the computed one (`onePerSeason`: 1993/94 is CM
93/94's, 1989/90 Simon Treanor's, so `wc-1994` and `wc-1990` are no longer offered; a save or challenge on them still
loads). Other sports keep a source beside the season only where two leagues share it ("1960 · AFL").

### How it plays

| Season | Source | Nations | Full XIs | Generated starters | Top XI | Middle | Line (source → rating) |
|---|---|---|---|---|---|---|---|
| 2025/26 | EA FC 26, Wikidata, the Update Team | 175 | 175 | 0 | 86.7 | 69.3 | 45.3→45, 63.1→62.6, 66.7→66.4, 71.5→71.5, 77.3→77.5, 86.7→86.9 |
| 2009/10 | FIFA 10, Wikidata, the Update Team | 173 | 161 | 63 | 88.4 | 69.6 | 44.7→44.4, 61.2→63.1, 66.3→68.3, 70.5→72.5, 75.2→77.2, 86.4→87.9 |
| 2003/04 | Sawczuk's CM 01/02 | 172 | 119 | 414 | 87.8 | 69.5 | 16.2→49.8, 50.6→67, 61→72.2, 69.1→76.2, 74.9→79.1, 90.4→86.9 |
| 1996/97 | SWOS 96/97 | 161 | 133 | 308 | 87.2 | 69 | 42.2→50.5, 49→62.5, 55.8→69.1, 62.6→73.3, 71.2→77.6, 88.1→86 |
| 1992/93 | Wikidata's caps | 146 | 81 | 543 | 86.8 | 68.8 | 59.9→57.3, 69.6→68.8, 73.8→73.4, 81.5→80.9, 87→86.6 |
| 1979/80 | Wikidata's caps | 126 | 61 | 597 | 87.4 | 69.2 | 58.2→55.7, 68.5→69.8, 73→75, 80.5→81.6, 87→87.3 |
| 1969/70 | the World Cup's squads, Wikidata's caps | 116 | 46 | 588 | 89 | 68.8 | 59→61.5, 68.1→71.7, 73.6→77.5, 76.7→80.4, 87→88.7 |
| 1960/61 | Wikidata's caps | 81 | 39 | 354 | 86.5 | 68.8 | 60.9→58.2, 73.6→73.1, 79.1→78.5, 87→86.5 |

EA's seasons come out close to a point for a point, as they should: EA's scale is the baseline's. CM's and SWOS's
weakest ratings are pulled up hard (CM rates a minor nation's players from 12 to 30), held there by the slope's floor,
so the weakest of their full XIs stand above their places (SWOS's weakest XI is 46.7, the baseline's 38). A nation's
place in the source's order is the source's: Fiji, 75th of 170 by levelled Elo in 2000/01, fields CM 00/01's XI rated
47.5. With the fills, an EA season's line rests on nearly every nation it fields (all 175 in 2025/26, 96 before),
reaching down to the weakest. The middle of every season's XIs lies within 1.4 of 68.8, the top within 2.2 of 87.2
(`docs/design/football-norms-audit.json` lists every season's counts, line, fit and order).

### Runtime and saves

`loadFootballSet` loads `src/engine/footballNorms.js` and `src/data/footballNorms.js` (a chunk of their own, with the
federations table) beside the first football season, and puts the season on its scale as it decodes it, only when
the season's version is the one its line was fitted on (a season rebuilt and not refitted plays as its source rates
it, every nation with a real side, as before). The season's `fielded` list then decides who fields a team
(`fieldedNations`); a season country map's clubs go through the same line (`src/engine/domestic.js`). A saved player
whose rating is not its source's rides with its tuple as a `rating` extra, and a computed season's players ('wc',
'nt') are packed too now, `[name, positions, rating, the rest of the source, extras?]` under `playerPack: { kind,
source }`: a full 1992/93 campaign of 146 nations peaks at 591k code units, under the 700k budget (554k before
Wikidata's short lists were kept). An EA season's estimates (its filled players, `sourceInfo.source` 'estimate') are
packed the same way beside its own players, under `playerPack.estimates: { source }`, an estimate's tuple led by his
name where an EA player's is led by its id: a full FIFA 08 campaign, the season with the most of them (971), peaks at
679k (701k with them whole, over the budget). Generated players are saved whole (`{ name, pos, rating, gen: true }`).

### Files and commands

- `scripts/data/football-norms.json`: the decision, the results' pin (the fills' copy), the Elo method and levels (equal
  by test to the fills' and the national-team seasons'), the 21 seasons whose Elo no other manifest holds, and the
  pinned baseline.
- `npm run sync:football-norms` (`--check`): those 21 seasons' Elo from the pinned results
  (`data-src/martj42-results/results.csv`, the fills' cache) into `scripts/data/football-norms/elo.json`.
- `npm run build:football-norms` (`--check`; `--reference` pins the baseline again first): every season's order and
  line into `src/data/footballNorms.js`, and the audit. A season rebuilt, or a new one, needs it run again; a test
  fails until it is.
- `scripts/lib/football-norms.mjs` (the order, the fit), `src/engine/footballNorms.js` (targets, the line, generated
  players, a season on its scale), `scripts/football-norms.test.mjs`.

### Limits

- The fit sees only full XIs: in a World Cup season the line rests on the finalists' 16 or 24 and the nations
  Wikidata names eleven of (39 to 91 full XIs in all), and every other nation's empty places are generated at its
  strength.
- Generated players have no history: the same name can turn up in another season. Clubs are never generated.
- A nation's strength comes from its Elo, levelled by confederation; the source's order of the XIs it rates in full
  is kept, so where the two disagree (Spearman's rho 0.79–0.90 in CM's and SWOS's seasons, 0.94–0.97 in EA's with
  the fills) a nation plays as its source rates it, not as its Elo says.
- A database's list for a minor nation can be all one position (Tonga's of 2007/08 to 2010/11 are all midfielders),
  so some of its players start out of position.

## Earlier basketball seasons

Basketball has 89 earlier seasons: the NBA's every one from the BAA's first,
1946/47, to 2025/26, and the ABA's nine, 1967/68 to 1975/76. The 36 NBA seasons
that no game rated from 1960/61 to 1997/98, all but 1983/84 and 1991/92, are computed
from Basketball-Reference's statistics
([below](#computed-seasons-196061-to-199798)), and so are the 14 before them
and the ABA's ([below](#the-baa-the-1950s-and-the-aba-194647-to-195960-and-196768-to-197576)); 1983/84, 1991/92 and 1998/99
come from NBA 2K27's MyNBA Eras and NBA Live 99
([below](#before-nba-2k-198384-199192-and-199899)); then every one from 1999/00
to 2025/26: the NBA
clubs of each NBA 2K edition from NBA 2K to NBA 2K26, as compiled by
[2K Archive](https://2karchive.com/) (NBA 2K12 by The Real 2K Insider, below). The built-in basketball clubs are NBA
2K27's (2026/27), from the same page (`builtIn` in the manifest, built by
`npm run build-clubs`), and its NBA ratings rate the built-in national fives
(`npm run build-basketball`). The compilation names no licence, and 2K's own
rights are not cleared. Its page holds every edition's
ratings as one table (`const YEARS = {...}`: name, overall, position and team
code per player). `scripts/data/nba-seasons.json` pins one saved copy of the
page by SHA-256 and maps each edition's team codes to franchises by season.
`npm run build:nba-seasons` (`scripts/build-nba-seasons.mjs`, logic in
`scripts/lib/nba-seasons.mjs`) reads the table as data, cutting the object
literal out by matching braces and parsing it as JSON, so nothing on the page
runs. It stops on any other copy of the page and writes:

- `public/basketball/nba-2k<nn>.json`, one data set per edition (about 12 KB),
  with `kind: 'nba2k'` (below), `nba-eras-1984.json`, `nba-eras-1992.json`
  and `nba-live-99.json`, and `nba-stats-<season end year>.json` for the
  computed seasons (3 to 9 KB);
- `src/data/basketballSeasons.js`, the listing, each entry naming its map;
- `docs/design/basketball-seasons-audit.json`, per season: rows, the positions
  filled from another edition, the players left out and any five's player
  out of position. `--check` rebuilds all three byte for byte and writes nothing.

How a season is made:

- **Franchises of the season.** Each team code maps to a franchise for a span of
  seasons. A franchise that kept its id keeps the game's code and colour
  (`b-boston-celtics`). One that has since moved gets its own id, name and
  arena: the Vancouver Grizzlies until 2000/01, the Seattle SuperSonics until
  2007/08, the New Jersey Nets until 2011/12, the Charlotte Bobcats from 2004/05
  to 2013/14, and the Hornets in New Orleans, then Oklahoma City for 2005/06 and
  2006/07. Its code comes from `makeCode` and its colour from `colourFor`, both
  in `footballSetBuild.js`. Every code in an edition must be a franchise of that
  season and every franchise must have players, or the build stops. Free agents
  play for nobody.
- **The best five.** Each franchise fields the strongest lineup its players'
  positions allow (`selectLineup`, as build-clubs picks the built-in fives). A
  listed second position that is not the first's neighbour is dropped, as the
  game allows. A blank position takes the player's own from the nearest edition
  that lists him, earlier first. A player with no position in any edition is
  left out, never guessed.
- **Ratings** are 2K's overall, 1–99, unchanged (NBA Live 99's go on 2K's scale
  by one line, below). A club's `str` is its five's mean.
- **NBA 2K12 (2011/12) comes from another compiler.** 2K Archive lists one
  Philadelphia and two San Antonio players for it (its source page shows another
  team's ratings for both), so no five could be fielded. The Real 2K Insider
  transcribed 2K's launch ratings video team by team on 27 September 2011: 425
  rated players on all 30 teams (12 to 15 each, every position on every team)
  and 27 free agents, on the lockout's launch rosters (the 2010/11 teams), as
  2K Archive's are. The manifest's `extra` pins the Wayback Machine's capture of that page
  of 14 October 2011 by SHA-256 (`data-src/bball-2k12/`; the live page's markup changes
  from one fetch to the next, its list does not), and `parseInsiderRatings` reads its list as data:
  team nickname, position heading, "overall – name (2K11 ratings)". The season
  comes from that list whole; the audit counts how many of 2K Archive's 2K12
  players it rates the same (387 of the 391 both list, on the same teams; Ryan
  Anderson is 63 there, 73 in 2K Archive). Its source block names its compiler.
  2011/12 had the franchises and arenas of 2010/11, so it plays on `nba2009`.

A basketball set has clubs only: no national team is rated, so `nations` and
`territory` are absent and a basketball season is played with clubs alone. Its
`source` is `{ provider: '2K Sports', edition: 'NBA 2K8', compiler: '2K Archive',
url, rawScale: 99 }`, and each club holds `[name, 'PG/SG', rating]` players, the
built-in clubs' shape. Saves hold them as plain records, as for the built-in
clubs, so no `playerPack` is needed.

### Before NBA 2K: 1983/84, 1991/92 and 1998/99

Three seasons come from other games, each a season of the manifest's `extra`
with a `format`, its files pinned by SHA-256 in `data-src/` (ignored). Every
player is checked against Basketball-Reference's regular seasons: the
manifest's `check`, Sumitro Datta's CC0 copy (`Player Totals.csv`, version 57),
read only for who played for which club and for how long.
`readSeasonSources` reads them; `build-clubs` and `build-basketball` never do.

- **1983/84 and 1991/92: NBA 2K27's MyNBA Eras** ('Magic vs Bird Era', 'Jordan
  Era'), as 2kratings.com lists them: `nba-eras-1984` and `nba-eras-1992`,
  labelled 'NBA 2K27 (Magic vs Bird era)' and 'NBA 2K27 (Jordan era)'.
  `parseErasPage` reads each team card's players with 2K's own overall and
  position (298 and 364 rows, 23 and 27 clubs) as data. These are 2K's
  opening-night rosters, filled up with made-up bench players (an initial and a
  surname), and 2K lists no player it has no licence for. A player stays if
  Basketball-Reference has him playing for his club that season (`rule:
  'club'`), under his own name or a spelling in `aliases` (Micheal Ray
  Richardson). 2K also lists a few real 1991/92 players by an initial; the
  manifest's `roster` gives each his name and evidence (Wikipedia's season
  articles, by revision): Magic Johnson ('M. Johnson', 89: on opening night, he
  retired on 7 November 1991), Bernard King (82), John Williams, Mark Alarie,
  Roy Hinson, Richard Dumas and Trent Tucker, on their clubs' rosters without
  playing, and Chris Jackson (Basketball-Reference's Mahmoud Abdul-Rauf). An
  entry stands only if Basketball-Reference has him in the NBA the season
  before or after. Everyone else is left out, 60 of 1983/84's rows and 46 of
  1991/92's, and none of them would have started; the audit lists each, with
  the club a real player of that initial and surname played for (George
  Johnson, Clay Johnson, Trent Tucker...). Kept: 238 and 318.
  - Where 2K has no licence, a five is weaker than the real club's: the 1983/84
    76ers without Andrew Toney, the Bulls without Orlando Woolridge, the
    Bullets without Greg Ballard; the 1991/92 76ers without Charles Barkley and
    the Pacers without Reggie Miller (George McCloud, 74, starts). Nothing
    fills them. The audit's `notListed` names every real player of 1,000
    minutes or more for his club whom 2K does not list: 23 in 1983/84, 12 in
    1991/92.
  - Indiana's 1983/84 roster has no power forward: by the game's own rule
    (`selectLineup`), George Johnson (SF, 77) plays there.
- **1998/99: NBA Live 99** (`nba-live-99`, label 'NBA Live 99'): EA's own
  roster files from the PC CD-ROM, the NLSC's 'NBA Live 99 Original 1998
  Rosters'. Because of the lockout the game shipped with the final 1997/98
  rosters plus the trades of May and June 1998, and no 1998 draft pick. The
  season is the edition's, 1998/99, as NBA 2K12 carries 2011/12 on the
  lockout's 2010/11 rosters. `readDbf` reads PLAYERS.DBF and TEAMS.DBF (dBase
  III) as data, and nothing from the archive runs. `parseLive99` takes each
  player's name, position (POSITION and POSITION2) and club: 396 players of 29
  clubs, free agents and All-Stars left out. A player stays if
  Basketball-Reference has him playing in the NBA (`rule: 'league'`; ten of
  EA's formal names are aliased, Tyrone to Muggsy Bogues...). That leaves out
  the made-up 'Roster Player' and Serge Zwikker, a draft pick who never played.
  Clubs are EA's.
  - **Its scale.** NBA Live 99's overall (OVERALLRTG) is the rounded mean of 17
    of its ratings: it runs 28–71 and undervalues specialists (Shaquille
    O'Neal's 61 is below Kevin Garnett's, Tim Duncan's and Jason Kidd's 64).
    One straight line puts it on NBA 2K's scale: the least-squares line of NBA
    2K's overall (2K Archive's NBA 2K, 1999/00) on NBA Live 99's, through the
    296 players both rate, so rating = round(20.22 + 1.089 × raw), and no
    player passes another (Scottie Pippen 70 → 96, Kidd 64 → 90, O'Neal 61 →
    87). On those players it is 3.95 points out on average (root mean square
    4.84, bias −0.03; correlation 0.819). Fitted on either half of them, it does
    as well on the other (3.99 and 4.07). The raw overall plus 30 would be 6.02
    out and 5.35 too high, and over 99 at the top. The manifest fixes the line;
    the build fits it again and stops if it has changed. The audit holds every
    raw overall's rating and each five's raw overalls. The file's `source`
    names the line in `conversion`, which the loader requires of an NBA Live
    season and refuses for NBA 2K's.
- Their sources name the game and who listed it: `{ provider: '2K Sports',
  edition: 'NBA 2K27', compiler: '2kratings.com', url, rawScale: 99 }` and
  `{ provider: 'EA Sports', edition: 'NBA Live 99', compiler: 'The NLSC', url,
  rawScale: 99, conversion: 'round(20.22 + 1.089 * raw): …' }`. Each plays at its own league averages
  (`src/data/nbaLeagueAverages.js`: 101.4 possessions and 110.1 points a game in
  1983/84, 96.6 and 105.3 in 1991/92, 88.9 and 91.6 in 1998/99), and its clubs
  score within half a point of them.

### Computed seasons: 1960/61 to 1997/98

No game rates the NBA's seasons before 1983/84 or those between the three
above: NBA Live 95 to 97 kept their ratings inside the game executables and the
NLSC offers only fan rosters and patches for them (it answered this client with
a 403 on 2026-11-09); MyNBA Eras starts in 1983/84; NBA 2K27's classic teams
give one to four teams a season. So, by the user's decision of 2026-11-09
(computed NBA seasons back to 1960, not further: the floor is 1960/61), the 36
seasons 1960/61 to 1982/83, 1984/85 to 1990/91 and 1992/93 to 1997/98 are
computed from Basketball-Reference's player seasons, `nba-stats-<season end
year>`, labelled 'Basketball-Reference (computed)'. 1983/84, 1991/92 and 1998/99
keep their games' ratings (Claude's decision). No BAA, no ABA, no 1959/60 then:
the user's request of 2026-12-11 to complete basketball's history took the
floor back to 1946/47 and added the ABA (next section). Claude's decisions here and below were taken that day under the user's request
to cover every missing season; the user approved them with the release of 2026-11-10.
On 2026-11-17 the 36 seasons were re-rated by the method the user adopted that
day ([computed-ratings.md](computed-ratings.md)): each player's value pooled
over the season and the one before (the user's choice of 2026-11-18 over the
method's three seasons, **Which window** below), shrunk by priors the data
measure and given his share of his club's minutes (steps 3 and 4 below), then
each club moved toward its real results (step 5, **Toward results** below).

- **Source.** Sumitro Datta's 'NBA Stats (1947-present)' on Kaggle, version 57
  (updated 1 November 2026): a CC0 copy of Basketball-Reference's regular
  seasons, downloaded anonymously from Kaggle's API on 2026-11-09. The
  manifest's `computed.files` pins seven of its tables by SHA-256 in
  `data-src/research-gaps/basketball/kaggle-sumitrodatta-v57/` (ignored):
  Advanced (position, games, minutes, PER, DWS), Player Totals (points,
  rebounds, assists; the file `check` pins too), All-Star Selections, End of
  Season Teams (All-NBA), Player Career Info (career position), Team Summaries
  (team names, records and SRS, the league's pace and offensive rating) and
  Team Stats Per Game (the league's points a game). Nothing was fetched from
  basketball-reference.com. PER, DWS and SRS are Basketball-Reference's own
  calculations, and Sports-Reference's data-use terms forbid scraping that harms
  its sites, building a competing database and AI training with its data, and
  say facts are not copyrightable; Claude chose on 2026-11-09 to use them,
  computed and labelled, with the CC0 copy and Basketball-Reference credited.
  The CC0 label is the copy's compiler's, not Sports-Reference's; the user
  accepted shipping these seasons under that caveat with the release of 2026-11-10.
  Each season's `source` is `{ provider: 'Basketball-Reference', edition:
  '1975/76 NBA regular season', compiler: 'Sumitro Datta, NBA Stats
  (1947-present), Kaggle, CC0, version 57', url, rawScale: 99, method:
  'computed', conversion }`, `conversion` stating the whole rule; the loader
  requires `conversion` of an `nba-stats` season.
- **The score.** One formula for every season, by step 3 of the method
  ([computed-ratings.md](computed-ratings.md#3-each-players-value)), on inputs
  that exist from 1951/52: score = −2.23989 + 0.0737916 × PER + 0.0793501 ×
  PPG + 0.0641312 × APG + 16.1826 × DWS/G + 0.396823 × minutes share +
  0.19311 × All-Star + 0.0159819 × All-NBA.
  - **Production.** PER (a rate a minute), points, assists and defensive win
    shares a game, each pooled over the season and the one before it, weighted
    3:1 (`score.window`; the method's is 3:2:1, see **Which window** below): Σ
    weight × events ÷ Σ weight × exposure, a season he did not play adding
    nothing, so four games count for little beside a full season.
  - **Shrinkage.** Each pooled rate is shrunk toward the season's replacement
    level, the pooled rate of the quarter of its players with the least
    exposure (`replacementRate`: a PER of 9 to 12, 4 to 8 points a game), by a
    prior the data measure: k = n̄(1 − rel) ÷ rel (`priorFromReliability`), rel
    the rate's rank correlation between the season and the one before among the
    players with a quarter of each season's games, n̄ their mean exposure. k is
    one season's evidence, so it counts at the season's weight (× 3): a player
    with nothing but the season is shrunk exactly as one season's record. In
    1997/98 it is 2,157 minutes for PER (rel 0.70), 43 games for points (0.82),
    24 for assists (0.89) and 87 for defensive win shares (0.70); in 1960/61,
    735 minutes and 39, 33 and 35 games. Nothing is set by hand any more (the
    one-season score shrank PER and WS/48 toward 11 and 0.050 by 400 minutes and
    its rates a game not at all).
  - **Selection.** His share of his club's minutes, minutes ÷ (48 × the club's
    games), pooled over the same window, not shrunk.
  - **Honours.** All-Star is 1 if picked, All-NBA 3, 2 or 1 for the first,
    second or third team: the season's own.
  - Every coefficient is positive. The one-season score's WS/48, rebounds and
    minutes a game are gone: beside PER and defensive win shares their weights
    turned negative, and dropping them cost nothing left out.
- **Its fit.** The coefficients are the least-squares fit of NBA 2K's overall,
  as a z-score within each edition, on those inputs as of each player's season
  before (the window ending there: 2K rates a season's players from the seasons
  before): 2K Archive's NBA 2K (1999/00) to NBA 2K26 (2025/26), its own NBA
  2K12 included, players matched by name and, where two share one, by club:
  9,970 pairs. In sample the score correlates 0.914 with the z-scores (Spearman
  0.891). The manifest fixes the coefficients, the window, the training editions
  (2000 to 2026), the spread's edition (2027) and its 390 ratings
  (`spread.counts`); the build fits the score again and stops if a coefficient
  differs at six significant figures or the spread has moved, so a later copy of
  2K Archive's page cannot move a season unseen.
  - **Left out one edition at a time** (the build measures it, and the audit
    keeps it as `fit.leaveOneEditionOut`): Spearman 0.896, Pearson 0.917,
    weakest on 2001/02, 2004/05 and 2025/26 (0.84). The one-season score this
    replaced reached 0.882 and 0.906 (weakest 2004/05, 0.81), as the research
    pass of 2026-11-09 measured it. Each change was adopted because it did not
    lower that figure: the window alone took it to 0.891, shrinkage by measured
    priors to 0.896; the minutes share kept it there.
  - **Earlier pass.** The research pass of 2026-11-09 found that a score against
    the same season's launch ratings does worse (0.78, 3.38 points; launch ratings
    come before the season they rate), that a score on BPM gained nothing and
    cannot go before 1973/74, that age terms gained nothing and learn 2K's
    ageing, and that box-score facts alone (no PER, WS or DWS) reached 0.871 but
    ordered clubs worse (0.53 to 0.66 against SRS). Its scratch scripts are in
    `data-src/research-gaps/basketball/_scratch/`.
- **The ratings.** Each season, each club's 13 players with the most minutes
  are rated. A player traded during the season counts once, for the club he
  played the most minutes for (then the most games, then the earlier club):
  Claude's decision of 2026-11-09. The league is ranked by score, lowest first
  (scores in millionths, ties by Basketball-Reference's player id), and the
  player at rank quantile (rank − 0.5) / N takes NBA 2K27's rating at that
  quantile of its ratings of each club's 13 best (2K Archive's 2026/27 table: 390
  ratings from 69 to 97; 72 at 5%, 74 at 25%, 78 at the median, 81 at 75%, 90 at
  95%), as the 1990s hockey seasons take NHL 27's. Then each club moves toward
  its results (next).
- **Toward results.** By the user's decision of 2026-11-17 (the full results
  shift, [computed-ratings.md](computed-ratings.md#decisions)), which replaces
  Claude's rule of 2026-11-09 that no input be a team's result, every computed
  season, each a completed one, moves its clubs toward their real results by
  step 5 of the method (`resultsMove`):
  - **Results strength.** S is Basketball-Reference's SRS (Team Summaries). The
    copy keeps no game results, so `srsOf` cannot be fitted on games, and the
    reliability is an approximation: r = 1 − (σ² ÷ games) ÷ Var(SRS), as if each
    club's SRS were the mean of its games' margins about the fit, each with
    spread σ. σ = 10.9 points, one figure fitted to the records of all 36
    seasons (`marginSigmaOf`: each club's wins against Φ((SRS_i − SRS_j) ÷ σ)
    averaged over the rest of its league, by binomial likelihood; a balanced
    schedule is assumed and the home edge folds into σ). Fitted season by season
    it jumps between 9 and 14 points from one season to the next, more than the
    game changes, so a season's own fit is mostly noise. r runs from 0.70 in
    1975/76, whose clubs' SRS spread least, to 0.96 in 1971/72.
  - **Engine units.** m is the match engine's margin a lineup point under the
    season's own rules (pace and offensive rating), measured by playing two
    fives of 80s, one 2 or 4 points better or worse on every slot, 20,000 times
    at each gap on a generator seeded by the season (`enginePerPoint`, with
    `perPointOf`): from 2.05 points in 1966/67 to 1.65 in 1997/98.
  - **Target.** T = μ + √r × S ÷ m (`resultsTargets`), μ the season's mean
    strength before the move, so the league's level stays NBA 2K27's.
  - **The strength moved** is the one the engine plays: the five `selectLineup`
    picks from the club's 13, at its net efficiency (its offence lifts its own
    points a possession, its defence lowers the other side's) against a five of
    74s, in lineup points (`engineStrengthOf`). It differs from the five's mean
    where its ratings differ by position: a point at a guard counts 0.21, at
    small forward 0.20, at centre 0.20, at power forward 0.18.
  - **Move.** Every player of the club by one whole number, and its best few
    (by rating, then by score) one more, whichever brings that strength nearest
    T (`clubMoveOf`); no player passes a teammate he was rated or scored below.
    Every club ends within 0.18 of its target. Of the 703 clubs, 231 do not
    move, 300 move one point either way and 135 two; 25 fall 3, 4 fall 4 and
    one 5; 6 rise 3 and one 4. The largest falls: the 1980/81 Lakers −5 (Magic
    Johnson played 37 games and is rated on 1979/80 too; 54–28), then −4 the
    1964/65 Warriors (Wilt Chamberlain's half season, 17–63), the 1968/69
    Lakers, the 1982/83 Jazz and the 1990/91 Nuggets (20–62). The largest rise:
    the 1971/72 Bucks +4 (63–19, SRS 10.70), then +3 the Bulls of 1995/96
    (72–10) and 1996/97, the 1993/94 Spurs, the SuperSonics of 1990/91 and
    1992/93 and the 1975/76 Cavaliers.
  - A starter's rating now runs from 73 to 99 (NBA 2K27's 69 to 97, moved, and
    held to 99): Kareem Abdul-Jabbar is 99 in 1971/72, Wilt Chamberlain 93 for
    the 1964/65 Warriors (97 before their −4).
- **Positions and fives.** A player's first position is the season's
  (Basketball-Reference lists PG, SG, SF, PF or C), else the first his career
  position implies (G is PG/SG, F SF/PF, C C, G-F SG/SF, F-G SF/SG, F-C PF/C,
  C-F C/PF). His second is the neighbouring position he was listed at in his
  other seasons, the one with the most minutes there (then the latest), else the
  neighbour his career position implies. A player with no position would be left
  out; none is. Of two teammates with one name the one with fewer minutes is
  left out, since a five names its players by name alone: 1988/89's Bullets had
  two Charles Joneses, and the one with 516 minutes is out. Each club fields the
  strongest five its players' positions allow (`selectLineup`); no five plays
  anyone out of position.
- **Checks.** Each season's teams must be Basketball-Reference's, by name, and
  its league averages (pace, offensive rating and points a game) those of
  `src/data/nbaLeagueAverages.js`; the build stops otherwise. The audit gives
  how many players each season rates (its clubs' 13s by minutes, 8,884 player
  seasons in all), every traded player and his club, the priors its rates were
  shrunk by, its move (σ, r, m, μ, and each club's SRS, target and strength
  before and after), each five with each player's score, the season's league
  averages, and how its clubs' strengths follow its SRS and spread, before the
  move and after. Run end to end on the two seasons NBA 2K27's MyNBA Eras rate
  (before any move), the rule rates them as 2K does: 1983/84's 233 players whom
  both rate at Spearman 0.95, 1.94 points mean error and 1.41 points too high on
  average; 1991/92's 297 at 0.94, 2.08 and 1.82 (the one-season score: 0.95 and
  0.94, 1.94 and 2.10). On 378 players of 2K27's 34 classic teams from 1964/65
  to 1999/2000 it reaches 0.92 (0.93 before 1980; the one-season score 0.91 and
  0.93). The bias is mostly bench players: 2K27's spread starts at 69, and the
  eras' benches reach the low 70s.
- **Which window.** The method's window is 3:2:1 (the season, the one before,
  the one before that). For the NBA, with its score fitted the same way, it
  measured worse than 3:1 on every check of 2026-11-17: left out 0.895 against
  0.896, the eras 0.94 and 0.93 against 0.95 and 0.94, classic teams 0.91
  against 0.92 (before 1980 0.92 against 0.93), clubs against SRS before the
  move 0.79 against 0.82, larger moves (one each of −6 and −5 and eight of −4,
  against one −5, four −4 and one +4) and 84 starters who played under 40% of
  their season's games against 60. The third season mostly carried injured
  stars and the champions of two years before into a season they did not play
  (David Robinson 90 in 1996/97, Larry Bird 91 in 1988/89, the 1976/77 Celtics
  −5). On 2026-11-18 the user chose 3:1 for the NBA ("Switch to 3:1").
- **Clubs.** Before the move a club's strength follows its season's SRS at 0.82
  on average (Pearson's r), from 0.57 in 1975/76 and 0.58 in 1976/77 to 0.95 in
  1972/73, where the one-season score's did at 0.79 (from 0.51 to 0.93); after
  it, at 0.99 (0.97 to 1.00). Strengths spread by a standard deviation of 1.24
  to 3.32 a season (1.44 to 2.46 before the move, the one-season score's 1.37 to
  2.37), against the games' 1.80 to 3.70: each season now spreads as its
  results did, so 1975/76 to 1978/79, whose records were close, stay narrow
  (1.24 to 1.59), and 1971/72 and 1997/98 are the widest. Spot checks: the club
  with the season's best SRS plays strongest (in 1984/85 the Bucks within 0.01
  of the next): the 1961/62 Celtics (87: Bill Russell 94, Bob Cousy 88), the
  1967/68 76ers (87: Wilt Chamberlain 98, Hal Greer 90), the 1971/72 Lakers
  (89: Jerry West 97, Chamberlain 94, Gail Goodrich 91), the 1972/73 Lakers
  (88, SRS 8.16: the 68–14 Celtics' was 7.35), the 1982/83 76ers (87: Moses
  Malone 96, Julius Erving 94), and the 72–10 Bulls of 1995/96 (90: Michael
  Jordan and Scottie Pippen 99); Oscar Robertson is 90 as a rookie in 1960/61.
- They play at their own league averages (127.7 possessions and 118.1 points a
  game in 1960/61, 115.1 and 112.4 in 1970/71, 90.3 and 95.6 in 1997/98), from
  the same CC0 copy (Team Summaries' League Average pace and ORtg, Team Stats Per
  Game's points), which the build checks against `src/data/nbaLeagueAverages.js`.
  Played every pairing four times, their clubs score from 0.1 points a game
  under the league (1964/65) to 1.9 over (1970/71), 1.0 over on average; the
  games' seasons run from 2.1 under to 1.9 over. The match engine is unchanged
  (Claude's decision): see [Known limits](#known-limits).

### The BAA, the 1950s and the ABA: 1946/47 to 1959/60 and 1967/68 to 1975/76

On 2026-12-11 the user asked to "complete the history of basketball clubs and
national teams as much as possible, while not adding pointless small teams".
For the clubs that is the 14 NBA seasons before 1960/61, the BAA's three
(1946/47 to 1948/49) among them, and the ABA's nine: every league season of
the NBA's history and of the league it merged with, and no other league
(Claude's decision; the NBL, the Eastern League and the barnstormers stay out).
A season's clubs are its league's own, small towns too (1949/50's 17 include
Sheboygan, Waterloo, Anderson and the Tri-Cities: they were the NBA), but a club
that folded during the season is left out, its players counted for the club
they played the most for (`computed.early.folded`, `aba.folded`,
`reassignFolded`): the Washington Capitols in January 1951, the Baltimore
Bullets in November 1954, and the San Diego Sails and the Utah Stars early in
1975/76. Every one is computed from the same CC0 copy by the rule above, the
score's window, its priors and its move toward results, with these changes;
the 36 seasons from 1960/61 rebuild byte for byte.

- **BAA and early NBA (`nba-stats-1947` to `nba-stats-1960`).** No minutes
  were kept before 1951/52, so neither PER nor the minutes share exists. For
  1946/47 to 1950/51 an early score (`computed.early.score`) takes the other
  inputs, fitted again the same way on the same 9,971 pairs of NBA 2K's
  editions: score = −1.64167 + 0.119088 × PPG + 0.070992 × APG + 23.871 ×
  DWS/G + 0.215532 × All-Star + 0.058411 × All-NBA, in sample 0.905 (Spearman
  0.881), left out one edition at a time Spearman 0.888 (the main score's
  0.896). Each club's 13 with the most points are rated (most minutes from
  1951/52), and the BAA's honours are the All-BAA teams. 1951/52 to 1959/60
  take the main score. A rate the season before cannot measure (1946/47's, and
  PER in 1951/52, the first season with minutes) is measured against the
  season after; the audit's `priors` say `against`. The 14 seasons' own
  game-margin spread is σ = 11.14 points (the 36 later seasons keep their
  10.9). Basketball-Reference gives no pace before 1950/51: 1946/47 to
  1949/50 play at 0.9958 × (FGA + 0.44 × FTA) a game, the ratio fitted on
  1950/51 to 1953/54, when both exist (0.991 to 1.001 a season), which the
  build checks to four figures (`computed.early.pace`, `leagueAveragesOf`):
  103.4 possessions and 67.8 points a game in 1946/47, 126.1 and 115.3 in
  1959/60. Each season's source names the BAA or the NBA, and its
  `conversion` states its own rule.
  - **Figures.** 135 clubs and 1,613 rated players over the 14 seasons (8 to
    17 clubs a season). The club with the season's best SRS plays strongest:
    the 1946/47 Washington Capitols (90), the 1947/48 Baltimore Bullets, the
    Minneapolis Lakers of 1948/49 to 1952/53 (89 in 1949/50: George Mikan
    99), the 1953/54 Nationals, the 1954/55 Pistons, the 1955/56 Warriors and
    the Celtics from 1956/57 (Bill Russell 85 as a rookie, 1959/60's 87);
    Bob Pettit is 98 in 1958/59. Before the move clubs follow SRS at 0.51 to
    0.93, after it at 0.95 to 1.00 but for 1954/55 (0.78) and 1955/56
    (0.91), whose records were so close (SRS's reliability 0.12 and 0.45)
    that the move keeps their clubs within a point of one another, as their
    results say they were. One five plays a player out of position: the
    1948/49 Fort Wayne Pistons start John Mahnken, a centre, at point guard
    (the audit's `outOfPosition`); no other five of these 23 seasons plays
    anyone out of position.
- **ABA (`nba-aba-1968` to `nba-aba-1976`).** Each season is a set of its own,
  labelled 'ABA (computed)', its clubs in league 'ABA' on a map of its own, as
  the AFL's 1960s are beside the NFL's (Claude's decision: one season of both
  leagues would put two leagues' clubs on one map of one country, which the
  game has no rule for). The manifest's `aba` holds its teams, maps and link
  (`abaManifest` gives the builder an NBA-shaped view of it). Its players are
  scored by the NBA's main score, the All-ABA teams as honours, and their
  scores are put on the NBA's scale through the players who moved between the
  leagues (`abaLink`): over 1965/66 to 1977/78, a line from each NBA season to
  the next fitted on the players who stayed (500 minutes in both), and each
  mover's residual from it (to the ABA, his ABA score over the line; back, his
  NBA score under it, weighted by the line's slope) fitted as the ABA's
  inflation g = 0.316855 − 0.0647696 × (season end − 1972): 87 movers, 0.58
  score points in 1967/68 falling to 0.06 in 1975/76, whose 56 who went to the
  NBA after the merger weigh most. One who played in both leagues that season
  is no mover. Each ABA score less g takes the rating it would hold among that
  season's NBA players (`rateAgainstNba`), so an ABA season's level is the
  NBA's scale. The build fits the link again and stops if it differs at six
  figures. ABA seasons move toward their results by their own σ = 11.43 over
  the nine seasons and play the NBA's rules at the ABA's pace and offensive
  rating (`abaBasketballIn`, from `src/data/abaLeagueAverages.js`, chosen by
  the map: `isAbaScope`). The match engine itself is unchanged (Claude's
  decision): the seasons before the shot clock (1954/55) and the ABA with its
  three-point line differ from the later NBA's only by their pace and scoring
  rate.
  - **Figures.** 92 clubs and 1,147 rated players (7 to 11 clubs a season).
    Its level, the mean strength, runs from 78.5 in 1967/68 (the NBA's 83.5)
    to 84.6 in 1975/76 (83.7): the ABA's first seasons well below the NBA,
    its last level with it. Before the move clubs follow SRS at 0.31 (1970/71)
    to 0.90, after it at 0.98 to 1.00. The strongest: the 1967/68 New Orleans
    Buccaneers (81; Connie Hawkins 92 for the Pittsburgh Pipers), the Kentucky
    Colonels of 1971/72 and 1972/73, the Denver Nuggets of 1974/75 and
    1975/76 (87), with Julius Erving 99 and Artis Gilmore 97.
- **Teams and arenas.** The manifest gives every new franchise and era its
  arena from Basketball-Reference's team summaries, with the point and the
  article's revision from English Wikipedia (the State Fair Coliseum of
  1949/50 and 1950/51 from its revision 1362308915; San Diego's Golden Hall is
  placed at the Civic Theatre of the same Community Concourse). A franchise
  that has since moved, or folded, has its own id
  (`b-baltimore-bullets-1948`, `b-denver-nuggets-1950`,
  `b-washington-capitols-1970` for the ABA's) so it never takes today's crest.
  A franchise with a picture in the game wears the nearest, its own earliest
  dated crest (the Celtics' of 1960/61, the Pacers their NBA crest of 1976/77); the
  nine under an earlier name (the Minneapolis Lakers, the Denver Rockets, the
  Chaparrals and the rest) wear their own of the day, the Tri-Cities Blackhawks
  their monogram. Of the 36 that folded with none, 25 wear their own logo from
  Wikipedia and 11 their monogram
  ([period-marks.md](period-marks.md#no-club-without-a-crest)).

### Era maps

A season plays on the map of its own era: the franchises of that season, each
holding the state or province of the arena it played in, by the
[NBA map](domestic-campaigns.md#the-nba-map)'s rule. A season's `map` names
it. `npm run build:nba-map` builds today's map and one map per era of the
manifest's `maps`. Before 1999/00 an arena moved almost every season, so most
seasons have a map of their own: `nba1961` to `nba1981`, but `nba1965`
(1964/65, 1965/66) and `nba1969` (1968/69, 1969/70); `nba1984` (1981/82 to
1983/84, the same franchises in the same arenas); `nba1985`, `nba1986` (1985/86
to 1987/88), `nba1989`, `nba1990`, `nba1991`, `nba1992` and `nba1993` to
`nba1999`; then `nba2000` (1999/00 and 2000/01), `nba2002`, `nba2003` (2002/03,
2003/04), `nba2005`, `nba2006` (2005/06, 2006/07), `nba2008`, `nba2009`
(2008/09 to 2010/11), `nba2013` and `nba2014`: 42 era maps, 30 of them new on
2026-11-09 (158 to 162 KB each, 4.8 MB in all). Every season of an era must have the same
franchises in the same cities and arenas, or the build stops (Claude kept
this rule on 2026-11-09 rather than share a map when a club alone in its state
moves within its city, which would save three maps). From 2014/15 the
franchises are today's, so those seasons play on today's map (`nba`), whose file
is unchanged. `nba1984`'s file gained 1981/82 and 1982/83 and so a new version;
its land is the same, and a 1983/84 campaign saved on the old version resumes on
the new one club by club (`fitDomesticCampaign`).

Before 1999/00 the manifest's `teams` give every franchise, from 1960/61, the
arena it played in that season: before 1980/81 the arena Basketball-Reference's
team summaries name (in the CC0 copy), its point from the manifest or from
English Wikipedia's coordinates (each such era's `source` names the article and
the revision read, 20 arenas: the Cincinnati Gardens, the Detroit Olympia, Cobo
Arena, the 1925 Madison Square Garden, Philadelphia's Convention Hall, the Kiel
Auditorium, the Onondaga War Memorial, the International Amphitheatre, the
Chicago Coliseum, the Cow Palace, the San Francisco Civic Auditorium, the
Baltimore Civic Center, the Alexander Memorial Coliseum, the Buffalo Memorial
Auditorium, the Cleveland Arena, Hofheinz Pavilion, the Municipal Auditoriums of
Kansas City and New Orleans, the Superdome and the Nassau Coliseum); from
1980/81 Basketball-Reference's league pages and Wikipedia's arena articles, as
before. So 1960/61 has the Warriors in Philadelphia, the Nationals in Syracuse,
the Royals in Cincinnati and the Hawks in St. Louis; the Warriors play at the
Cow Palace (Daly City) in 1962/63, 1963/64 and 1967/68, in San Francisco between,
and in Oakland from 1968/69; the Bullets in Chicago (Packers, Zephyrs), Baltimore
and Landover; the Kansas City-Omaha Kings hold Missouri alone (one arena a
season: Basketball-Reference's main one, as for Buffalo's games in Toronto and
Cincinnati's in Omaha); the New York Nets of 1976/77 play at Uniondale, and the
New Jersey Nets at Rutgers from 1977/78. Seattle's arena is missing from
Basketball-Reference for 1978/79 to 1984/85 and is the Kingdome, as the manifest
had it. The Milwaukee Arena and MECCA are one building, named MECCA Arena
throughout; the Forum, Oakland's arena and the Richfield Coliseum keep the
manifest's names. In 1983/84 the Kansas City Kings, the San Diego Clippers, the
Washington Bullets at Landover (Maryland, so the Bullets hold Maryland), the
Pistons at Pontiac and the Cavaliers at Richfield; in 1998/99 the Lakers at the
Great Western Forum, the Hawks at the Georgia Dome and the Raptors at the Air
Canada Centre. From 1999/00 a franchise that kept its name and city takes
today's arena, as before. An era map ranks its teams as their franchises rank
today: the Kings, Clippers and Bullets as Sacramento, Los Angeles and Washington,
and the 1960s' and 1970s' by Basketball-Reference's codes (`LINEAGE` in
`scripts/build-club-maps.mjs`): the Philadelphia and San Francisco Warriors as
Golden State, the Syracuse Nationals as Philadelphia, the Cincinnati Royals and
Kansas City-Omaha Kings as Sacramento, the St. Louis Hawks as Atlanta, the
Packers, Zephyrs, Baltimore and Capital Bullets as Washington, the San Diego
Rockets as Houston, the Buffalo Braves as the Clippers, the New Orleans Jazz as
Utah and the New York Nets as Brooklyn.

Since 2026-12-11 the era maps reach back to 1946/47: `nba1947` to `nba1955`,
one a season, `nba1956` (1955/56, 1956/57), `nba1958` (1957/58, 1958/59) and
`nba1960`, 12 more (54 era maps). `LINEAGE` ranks the Minneapolis Lakers as Los
Angeles, the Rochester Royals as Sacramento, the Fort Wayne Pistons as Detroit,
and the Tri-Cities Blackhawks and Milwaukee Hawks as Atlanta; the franchises
that folded (`DEFUNCT`: the Stags, Rebels, Falcons, Ironmen, Steamrollers,
Bombers, Huskies, Capitols, the Bullets of 1947/48 to 1954/55, the Jets and
Olympians, the Packers, the Nuggets of 1949/50, the Red Skins and the Hawks of
Waterloo) rank after all of today's. The ABA's seasons have maps of their own,
`aba1968` to `aba1976` (league 'ABA'; `npm run build:club-maps --
--league=aba` builds them, as a plain `build:club-maps` does with every league), ranked by `ABA_LINEAGE` (the Pacers, the Rockets and Nuggets as
Denver, the Nets as Brooklyn, the Chaparrals and Spurs as San Antonio) and the
ABA's folded clubs after. A map of a league other than the built-in ones names
its league, and the loader requires its clubs to be that league's
(`validateBasketballClubs`, as the AFL's maps do for American football).

An era map's file and index entry have `seasons` (the set ids it serves). Its
club rows name their franchise and carry no code, strength or squad: those come
from the season at kick-off, when each row takes its season club's name, code,
strength and five and keeps the map's land and colour. The loader accepts such a
map only with a sport. The index entry has no `top`: the setup names the chosen
season's own three strongest clubs once it has loaded.

## Earlier baseball seasons

Baseball has eight earlier seasons from MLB The Show, 2018 to 2025, one per edition (18
to 25): 2021 to 2025 read from each edition's own public API, 2018 to 2020 from the
fan site ShowZone's copies of Sony's cards (docs/design/baseball.md); the built-in
2026 is MLB The Show 26's. Each plays on its era's map (`mlb2018`, `mlb2019`,
`mlb2020`, `mlb2021`, `mlb2022`, `mlb2025`). They are data sets of `kind: 'show'` (`mlb-the-show-<nn>`), and unlike
an NBA season they field **nations** as well as clubs: `nations` holds each nation
with MLB players born there (`[strength, players, squad]`, the built-in shape), a
nation it does not list fielding no team (a minnow before 2026-11-09), and `clubs` the MLB of that year,
each `[name, 'SS/2B', rating]`, on its era's map (`mlb2021`, `mlb2022` for 2022–24,
`mlb2025`). A season's `season` is its calendar year ('2024'), not football's
'2023/24'. The built files, era maps, the Oakland Athletics and the edition whose
birthplaces are wrong are described in [baseball.md](baseball.md#earlier-seasons).

Before them come 58 seasons, 1960 to 2017 (`mlb-war-<year>`, the same `kind: 'show'`,
since 2026-11-09), which no game rated: each player's rating is computed from his WAR
and put on MLB The Show 18 to 24's scale rank for rank within his role. Their source
block says so (`computed: true`, `method`, `conversion`, `rawScale: 'WAR'`, which the
loader requires of an `mlb-war-` id), they are listed "Computed from WAR, end of
<year>", and they play on 37 era maps of their own (`mlb1960` to `mlb2017`). See
[baseball.md](baseball.md#seasons-before-2018-computed-from-war).

## Runtime

- `src/engine/footballSets.js`:
  - `loadFootballSetIndex()` lists the built-in earlier seasons of both sports
    (`BUILT_IN_SETS`, from `src/data/footballSeasons.js` and
    `src/data/basketballSeasons.js`; `setSportOf(id)` tells them apart) and the
    CM 01/02 sets built on this computer (`football/index.json`, read once;
    missing means none). A production build made without that file never asks
    for it (`localSeasonIndex` in `vite.config.js`), so the deployed site makes
    no request that can only fail. A local file never stands in for a built-in
    season, and never adds a basketball one.
  - `loadFootballSet(id)` and `getLoadedFootballSet(id)` follow
    `src/engine/domestic.js`: one shared promise per id, failed loads not cached,
    a small LRU, and strict validation of format, id, version and tuples. A set
    is fetched from its sport's folder (`football/` or `basketball/`). A
    basketball set must name a basketball club map that serves it (an era map
    listing it, or today's) and have exactly that map's number of clubs.
  - `seasonSport(set)` returns `{ ...football, rosters, clubs, dataSet, dataVersion, dataYear, dataSeason, territory }`,
    or for a basketball season `{ ...basketball, clubs, clubMap, dataSet, … }`.
    It is memoised per decoded set, not per version, so an evicted set does not
    stay in memory. A men's football season with `identities` also gets
    `playsAs` from them (the Soviet Union on Russia's shape).
  - `sportOf(settingsOrSetup)` returns that sport, or the built-in sport for no
    set. A set plays only in its own sport, and a basketball one only with
    clubs.
- **Setup**:
  - Step 1 always has a **Season** dropdown for football (`#setup-season`, a
    native select): the built-in season, then each data set newest first,
    listed before any fetch. Options name the season alone ("2017/18"), never
    how its ratings were made, and each season once (`onePerSeason`: of two
    built-in sets of a season, the one chosen, then a database's before a
    computed one's); a set that still shares its season with another (a CM 01/02
    database built on this computer) adds its source without such words
    (`plainSourceOf`). A note says how the earlier seasons are rated and that
    every nation of the day fields a team ([Every nation, one
    scale](#every-nation-one-scale)).
  - Picking a set loads it, with the same loading, error and Retry block as a
    country map, and Launch waits for it.
  - The dropdown lists only the seasons that field the teams chosen
    (`setHasLayer`), so choosing a season never changes Teams: Clubs leave out
    the seasons with nations only (2005/06, 2004/05, 1989/90 and the computed
    seasons). Choosing Clubs with one of them takes the nearest season with
    clubs, the same season's other set first (1993/94's World Cup gives way to
    CM 93/94), the later of two as near (`seasonForLayer`). Choosing Nations
    straight back, with no season chosen in between, gives back the season it
    replaced. With no Europe maps a season with nations only keeps the plain
    theatre (`all` or `elite`), so Clubs open on that theatre's map of the
    season they take. A challenge link that asks for clubs with such a season
    has its `teams` ignored.
  - Country maps are built from the built-in FM data, so the "One country" group
    is not offered for another set.
  - Basketball has its own Season dropdown: the built-in 2026/27, then its
    earlier seasons ("2007/08"), with a note that they use 2K Archive's NBA 2K
    ratings, that those no game rated, back to 1960/61, are computed from
    Basketball-Reference's statistics, fitted to NBA 2K and put on NBA 2K27's
    scale, and that they have NBA clubs only. Only Clubs list them; picking one
    moves the theatre to its map (`domestic:nba2008`), and choosing Nations
    takes the built-in season, the only one with nations. The map and the set
    load side by side, and Launch waits for both.
  - Changing sport resets a set of the other sport.
  - Setup caches key on the set version.
- **Launch**: `opening()` builds teams from `sportOf(setup)` and applies
  `territory`. Settings record `dataSet`, `dataVersion`, `dataYear` and
  `dataSeason`. The campaign name, map caption and saved-campaign rows carry
  the season (for example "Football 2007/08 · Europe"), only for set campaigns.
  While a chosen set loads, step 1 shows no built-in counts, and Launch waits for
  it.
- **Saves are self-contained.** A campaign never re-reads roster data after
  kick-off. The one exception is the v4 source index, which is built from the
  built-in rosters: a CM player never matches it, and an EA season's player
  shares at most an id with an FC 27 record, never its edition. (The index also
  lists its editions in each checkpoint, `sourceEditions`: a reference rebuilds
  only from a record of an edition its checkpoint named, so a checkpoint saved
  on the EA FC 26 built-in data never takes an FC 27 record's evidence.) So a set's
  players are packed the way country campaigns pack FM players: the set's own
  tuples under one `playerPack` header with `kind: 'cm0102'` or `kind: 'ea'`
  (whose source names the edition, update, snapshot date and roster), rebuilt
  exactly on load. Resuming
  or importing a set campaign needs no fetch, and works on a machine without
  that data set.
- **Same draw** and **New draw** (the elimination dialog's Try again, once
  Retry this setup) do need the set. They load the set first, show the
  loading state and any error in the elimination dialog, and proceed only if
  that dialog is still open. It plays the version of the set loaded now, which
  can differ from the saved `dataVersion`, as country maps can.
- `parseCampaign` accepts `dataSet` (`^cm0102-\d{4}-\d{2}(-[a-z0-9]+)?$`,
  `^cm-\d{4}$`, `^swos-\d{4}$`, `^wc-\d{4}$`, `^nt-\d{4}$`, `^ea-(fifa|fc)-\d{2}$` or `^nba-2k\d{2}$`, among
  the other sports' kinds),
  `dataVersion` (`<dataSet>-<8 hex>`), `dataYear` (an integer from 1872 to 2100)
  and `dataSeason` (the season of `dataYear`), all four or none. It also rejects
  a set of another sport, a football set on a country map, a season with nations
  only played with clubs, a basketball set with nations or on any map but its
  own, and an era map without its season.

## Known limits

- The flag map behind the setup wizard shows every shape with its own flag.
  Step 1's theatre map card and the launched board apply the set's territory:
  merged federations are held by their holder, and inactive shapes are
  unclaimed.
- Serbia keeps its modern name and flag in its FR Yugoslavia and Serbia and
  Montenegro years from 1996/97, which were built before identities; 1995/96
  shows FR Yugoslavia, and 1994/95, whose SWOS has no Yugoslavia squad, leaves
  Serbia neutral.
- Seasons ending before 1962 are refused.
- East Germany is on the map of every season to 1989/90 ([Earlier maps](historic-maps.md)),
  but no database of 1993/94 or later lists East Germans: where one lists them as
  Germany's they play for Germany. In Simon Treanor's 1989/90 a 'Germany' player
  at an East German club plays for East Germany (until 2026-11-10, when it had no
  shape, for no nation). That rule places a club by its stadium's city: an East
  German playing in the West (Andreas Thom joined Leverkusen in December 1989; the
  database still has him at Dynamo Berlin) would count as West German, and
  Berlin's clubs are placed by hand (the database gives Hertha's reserves the
  Jahn-Sportpark, in the east; they count as West German).
- The seven federations of the day play under names of their own, and from
  2026-11-10 so do Swaziland and Macedonia before their renaming, and FR
  Yugoslavia and Serbia and Montenegro in the seasons from 1996/97
  (src/data/namesOfTheDay.js, [Earlier maps](historic-maps.md)). Other nations play
  under today's names (Burma as Myanmar, Upper Volta as Burkina Faso, none of them
  fielded in a season whose file carries no names), and so does the DR Congo
  before Zaire. Macedonia flies today's flag in 1993/94 and 1994/95.
- FIFA dates many admissions by the year alone (1 January). A nation admitted
  after 30 June of that year counts one season early.
- Colonies stay neutral until their association joined FIFA; the map draws no
  colonial empires. Rhodesia's standing with FIFA from 1970 to 1980 has no dated
  source here and is not encoded: Zimbabwe counts from 1964/65, FIFA's date.
- Suspensions from 1996/97 on are not encoded: they would change the seasons
  already shipped.
- The CIS's flag is the one Wikipedia shows for its team at Euro 1992 (Commons:
  Flag of the CIS (UEFA Euro 1992).svg), drawn by the Commons user B1mbo.
- League detection uses stored competition names and CM0102Patcher's renames. A
  top division renamed some other way is reported missing, not guessed.
- EA seasons cover the nations EA rates: 91–124 of the 173 field fewer than
  eleven natural players each season, more in the older editions (EA never rated
  a Tongan, Samoan or Cook Islands player, so those three field no team). Seasons before
  2004/05 have no EA source here (the FIFA Index mirror starts with FIFA 05);
  2002/03 to 1994/95 come from SI's and Sensible Software's databases instead,
  1993/94 and 1989/90 from fans', and 2003/04 from Alex Sawczuk's fan update of
  SI's CM 01/02 (SI's CM 03/04 database is in a format no one has documented).
- 2003/04's ratings are mostly SI's of November 2002, a season old, and its
  Premier League was re-rated by hand about 8 points (of 200) higher, so English
  clubs fill 15 of its Elite 32; its Eredivisie has 17 clubs, its La Liga Real
  Oviedo instead of Málaga, and its Ligue 1 18 clubs rather than 20.
- CM 00/01 and CM 99/00 are read from users' uploads of the retail CDs to
  archive.org, which can go dark; the pinned SHA-256 and MD5 digests let any copy
  of the same CD feed the build (`--image`). CM 00/01 is the UK release-day
  database, a few transfers short of SI's later European pressing.
- 2005/06, 2004/05 and 1989/90 have no clubs (1996/97 has had them since
  2026-11-14), and a local CM 01/02 database is the only way to clubs in 2005/06
  and 2004/05.
- The period crests (`src/data/clubCrestEras.js`, [period-marks.md](period-marks.md))
  were researched before 1996/97 had clubs. 75 of its 134 clubs have an era
  covering it; the clubs no neighbouring season has (Bologna, Sunderland, Hércules,
  Hellas Verona, AZ, SC Espinho) have none, and Marseille, Derby County and Arminia
  Bielefeld have eras only from 1997/98: in 1996/97 all of them show today's crest,
  as an unresearched club-season does, until the crest research covers it.
- 1993/94 and 1989/90 rate as their makers rated, fans, not as any game's maker
  did, and 1993/94 keeps CM 01/02's league sizes (a 20-club Premier League, an
  18-club French First Division). Simon Treanor's 1989/90 is a beta whose readme
  says many teams keep squads of the early 2000s. Each has one wild rating at its
  top, shipped as its maker set it: 1993/94's Vassilis Ioannidis (99, Greece) and
  1989/90's Jan Möller (98, Sweden's goalkeeper).
- SWOS 94/95 and 95/96 keep each club's own sixteen, so a player SWOS files at two
  top-division clubs plays for both (18 and 20 names, mostly namesakes), and
  1995/96's Bordeaux fields Jean-Luc Dogon's two records. Their clubs score nearly
  four goals a game ([How they play](#how-they-play)).
- The CM seasons' clubs score more and draw less than EA's and than real
  leagues (3.4–3.6 goals a game and 18–20% draws), CM's current ability spreading
  a league wider ([How they play](#how-they-play)); CM 97/98's scale also runs
  about 4.7 rating points above CM3's for the same players.
- SWOS 96/97 rates by price alone: its keepers have no other rating, and every
  player's rating follows the sum of his skills, not how a position uses them.
  Some minor nations' squads in it predate 1996.
- CM 97/98 comes from an extraction of unknown tool and game version, with no
  second copy to check its values against; its names are stored first name
  first ("González Blanco Raúl"), and it has no dates of birth.
- A nationality from a later edition can differ from the one EA gave that year,
  as it does for 0.92% of FIFA 07's players. A player who changed federation later
  plays for the later one.
- An EA season's XI is the best by EA nationality, like the built-in data, not
  the squad a national coach picked.
- In FIFA 07 to FIFA 10 wingers play as midfielders: FIFA Index has no `LW` /
  `RW` in those editions, and its `LWM` / `RWM`, its label for EA's wingers
  (C. Ronaldo, Robben, Joaquín), map to `LM` / `RM`.
- The Source column shows a season's `snapshotDate`: for FIFA 07 to FIFA 11 the
  February roster's date, though the ratings are August's (`ratingsDate`).
- FIFA Index's FIFA 07 and FIFA 08 overalls are one point lower than a second
  database's (the European Soccer Database on Kaggle) for about 35–40% of
  players; the build uses FIFA Index's.
- Basketball seasons have no national teams, and none before 1960/61 (the
  user's floor; no BAA or ABA). 36 of them are computed, not a game's ratings
  ([Computed seasons](#computed-seasons-196061-to-199798)), and their limits are
  the score's and the move's:
  - Specialists rate low and scorers on weak clubs high, as PER and win shares
    see them: in 1995/96 Dennis Rodman is not in the Bulls' five (Toni Kukoč
    starts). Since 2026-11-17 each club's move toward its results sets its
    level, so the 72–10 Bulls are the strongest club anyway (90; 86 and fourth
    under the one-season score), but inside a club the order is still the
    score's.
  - Clubs follow SRS, not wins: the 60–22 Lakers of 1972/73 (SRS 8.16) play
    stronger than the 68–14 Celtics (7.35), and the 63–19 champion Pistons of
    1988/89 (6.24) level with the Lakers, behind Cleveland and Phoenix.
  - A player traded during a season counts only for the club he played the most
    minutes for, 5.6% of all starters: Wilt Chamberlain plays 1964/65 for the
    San Francisco Warriors, not the 76ers he finished it with; Clyde Drexler
    1994/95 for Portland, not the champion Rockets; Bob McAdoo 1976/77 for the
    Knicks. The move pulls such a club toward its record with him in it: the
    17–63 Warriors fall 4 points, Chamberlain to 93.
  - A club's 13 by minutes can hold a player who missed most of the season, and
    the window rates him on the season before too, as NBA 2K rates an injured
    player on his talent, so he starts all season: 60 of the 3,515 starters
    played under 40% of the season's games (56 under the one-season score, 84
    under the method's three-season window), among them Bob Rule (4 games in
    1970/71, rated 81), Larry Bird (6 in 1988/89, 87) and David Robinson (6 in
    1996/97, 86). The club's move then takes his teammates down with the club:
    the 1996/97 Spurs' whole roster by 3 points.
  - Positions are Basketball-Reference's modern labels given retroactively, and
    the second position is derived. Names are Basketball-Reference's too, each
    player's latest: Kareem Abdul-Jabbar in 1969/70 and 1970/71, when he played
    as Lew Alcindor, and Hakeem Olajuwon before 1991, when he was Akeem. Ratings
    use NBA 2K27's spread, so a 1960s league plays with today's distribution of
    talent.
  - Neighbouring seasons mix sources: 1983/84 and 1991/92 (MyNBA Eras) lack the
    players 2K has no licence for (Andrew Toney; Charles Barkley and Reggie
    Miller), while the computed 1982/83, 1984/85, 1990/91 and 1992/93 have them.
  - The match engine is today's NBA one at each season's pace and scoring rate:
    a fourth overtime's deciding basket can be a three before the NBA had the
    three-point line (1979/80), the bench takes the modern 32% of a side's points
    though 1960s starters played more, and 1960s games run near 127 possessions,
    inside the engine's range but far from the seasons it was tuned on.
  - One arena per franchise and season: a split home schedule (the Kansas
    City-Omaha Kings, the Braves' games in Toronto, the Royals' in Omaha) plays
    at Basketball-Reference's main arena, so a franchise holds one state.
- Era maps follow franchises that changed city, not moves within one area:
  seasons from 2014/15 use today's arenas, so the Warriors' territory is named
  San Francisco though they played in Oakland until 2019, and the Clippers'
  Inglewood though they played in Los Angeles until 2024. The New Jersey Nets
  are placed at East Rutherford for their Newark season (2010/11), and the
  Pistons at Detroit for their Auburn Hills years (until 2016/17).
- A franchise's code and colour are the game's when it kept its id; a moved one
  gets a code and colour of its own, not its historic ones.
- The computed World Cup seasons (1961/62 to 1993/94) rate the team more than the
  player: the nation's Elo explains 72–83% of a season's rating variance, and the
  gaps inside an XI are today's average shape (D), not a measurement of the day.
  Before 1995 the Ballon d'Or voted on Europeans only, so a non-European XI is
  ordered by World Cup awards, goals a minute and minutes (Pelé, 90, follows
  Jairzinho, 93, in 1969/70), and goals a minute lifts a substitute who scored.
- Their XI is a 4-4-2 by the database's positions. A 4-2-4 or 4-3-3 side loses
  its third forward (Tostão in 1969/70), and a role short of players who played
  (a WM side's midfield, or one whose listed players sat out) takes the
  most-used players left, out of position, 12 points below their rating in the
  lineup: 29 of the 1,925 XI places, 21 of them in 1961/62 and 1965/66. Each
  such place costs the nation about 1.1 of its strength: Brazil's 1962 XI, with
  Zagallo and Amarildo for Zequinha and Mengálvio, who never played, is 85
  strong for a T of 87, and Pelé (180 minutes) sits out. A tie goes to the lower
  shirt number, so Mexico's 1966 midfield takes Antonio Carbajal, a goalkeeper
  who played one match, before four outfielders who also played one.
- As stored they field only the World Cup's 15–24 finalists, so no Elite 32, and
  Africa, Asia and North America never reach four sides (as played, every nation of
  the day fields a side: [Every nation, one scale](#every-nation-one-scale)). The Elo is computed from results
  alone: Asian and North American sides rate higher than SWOS's ratings of autumn
  1994 put them (2 points less so since the confederation levels of 2026-11-21),
  and the scale is narrower than eloratings.net's.
- The Elo's own forecasts are surer than the results (measured 2026-11-21): fitted
  one step ahead, the gap that best predicts a match is 0.83–0.90 of the Elo's gap
  inside a confederation since 1960, and 0.65–0.88 of it between confederations
  once levelled. The game plays the whole gap at 3.2 points per 100 Elo, so a
  computed season's favourites win somewhat more often than the day's did. The 3.2
  is fitted to the engine and to the built-in season's strengths, not to results;
  shrinking it would be a decision of its own.
- East Germany fields its 1974 finalists on its land of the day (until 2026-11-10 it had no shape, and 1973/74 had 15).
- The computed national-team seasons (1960/61, and 1962/63 to 1992/93) know a player's years
  for his national team and his caps in all, not the matches of the season: his
  figure is his career's caps a year, so a player who was capped once in a
  season inside a long career counts as a regular, and the XI is the regulars of
  those years, not the side of one match. Caps are spread evenly over a stint for
  the order, so a young star who went on to a long career (Maradona in 1978/79)
  ranks below the veterans of that season, and Ballon d'Or votes, Europeans only
  before 1995, lift only Europe's stars.
- Wikidata's coverage decides who fields a team: a nation needs eleven players
  with a position, one a goalkeeper, so Ghana, Indonesia, Guatemala and Panama,
  among others, sit out seasons where their records lack a keeper, and 4.4% of
  the XI places are players Wikidata gives no caps for (ranked after every player
  with caps). Its years are calendar years, so a stint of 1972 covers the whole of
  1971/72 and 1972/73.

## Invariants kept

- Data sets leave the built-in data path alone: building or loading one never
  regenerates `src/data/rosters.js` or `clubs.football.js`, and the seed-replay
  golden, save-size budgets and roster tests pass unchanged. (Moving the
  built-in season to 2026/27 regenerated those files, and the golden with them.)
- No CM 01/02 data set file, database file or derived player list is committed,
  but for the six built-in ones the user chose to ship (SI's 3.9.68 and 3.9.60,
  the CM3 port, Cam F's and Simon Treanor's fan-made databases, and Alex Sawczuk's
  October 2003 update), with CM 00/01's, CM 99/00's, CM 97/98's and the three SWOS
  editions': the seasons, not the database files. The EA seasons are committed on the same terms as the built-in EA FC 27
  data.
- The domestic pack format is unchanged. A pack without `kind` is FM.

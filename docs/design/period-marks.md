# Flags and crests of the day

Status: implemented 2026-11-10 to 2026-11-13, when the user asked: "as we go back in
time make sure the logos and flag match those years versions!"; rugby league's
computed seasons of 1998-2007 and of 1960-1997 added 2026-11-14; the EuroLeague's clubs of
2000/01 to 2025/26 added 2026-11-15; round 3, every club and nation of every season, the
same day, when the user asked: "for clubs and countries, all of them, in all sports, you
have to be accurate with the logo or flag for that year" (below, "Round 3").

A season of another day shows every nation under the flag it flew then, and every
club under the crest it wore then. Before this, every season flew today's flags and
crests: Rhodesia played the 1970s Davis Cup as Zimbabwe, Spain flew today's arms in
1966, the 1996 Toronto Raptors wore their 2021 logo, and a club under a former name
(the St. Louis Hawks, the Hartford Whalers) had only its monogram.

## Nations

A season's flags are those flown on its **cutoff, 30 June of its year** (a split
season's year is the one it ends in), the day the football federations' tables
already count by. A season of today (the built-in one, no data set) flies today's.

- **Names of the day** (`src/data/namesOfTheDay.js`, shared with the historic maps
  work on branch claude/historical-maps-game-rules-659c0f, whose table this is, kept
  identical): the Davis Cup's and the Fed Cup's federations (Czechoslovakia, the
  Soviet Union, the CIS, Yugoslavia, West Germany, the United Arab Republic), FR
  Yugoslavia and Serbia and Montenegro in football from 1996/97, Swaziland,
  Macedonia; added here: Zaire (1972-1996, for the seasons whose files do not name
  it), Rhodesia (to 1978) and Zimbabwe Rhodesia (1979). South Vietnam's Davis Cup
  side of 1964 and 1965 is left to the historic maps work, which gives it a shape of
  its own (RVN); here it still plays on Vietnam's shape under today's name and flag.
  `seasonSport` (`src/engine/footballSets.js`) plays them as `playsAs`; a men's
  football season's own `identities` win.
- **Flags of the day** (`src/data/flagsOfTheDay.js`): the flags a shape flew before
  today's, each until its last day. `nationIdentity` (`src/data/teams.js`) gives a
  team under its own shape's flag (`flagId` the shape's id, as Rhodesia's and West
  Germany's names of the day have) the flag of the season's year; a federation's
  flag (the Soviet Union's) and Great Britain's stay as they are. 38 flags, for the
  nations that field a side in years their flag differed: Albania, Brazil (22 and 23
  stars), Bulgaria (three arms), Burma, Belarus (white-red-white), Canada (the Red
  Ensign), the Congo and Benin (people's republics), DR Congo (1997-2006),
  Ethiopia, Georgia, Greece (the land flag with the crown to 1969, the plain cross
  1975-1978), Haiti (black and red), Honduras (turquoise 2022-2025), Iran (the lion
  and sun), Iraq (three flags), Lesotho, Libya, Mexico (the arms of 1934), Romania
  (two arms), Russia as itself (the Russian SFSR's flag, hockey's 1990/91 birthplace
  team), South Africa (1928-1994), Rhodesia (the Federation's, 1964's, 1968's,
  Zimbabwe Rhodesia's), Spain (the eagles of 1945 and 1977), Syria (the United Arab
  Republic's flag, 1980-2025), Macedonia (the Vergina sun), the United States (49
  stars in 1960) and Venezuela (seven stars). Round 3 checked every fielded
  nation-year again and added eight, each a change a viewer sees at about 64 px
  (design, emblem, or a clearly different colour): Egypt (the Federation of Arab
  Republics' hawk, 1972-1984), DR Congo (royal blue, 1966-1971), Puerto Rico (the dark
  blue triangle, to 1995), Zambia (the darker green, to 1995), Russia (white, azure and
  scarlet, 1991-1993: hockey's, football's and tennis's 1992/93), Ethiopia (the 1996
  emblem, to 2009), the Philippines (the navy of 1936, to 1998) and Poland (vermilion,
  to 1980). Left out as proportion changes or shades too close to tell at that size
  (36 in all, listed in the research): Lithuania, Japan, Oman, North Korea, South Korea
  1949-2011, Serbia 2004-2010, Italy 2003-2006 and others; flag-icons draws Costa Rica
  and Peru without the arms whose changes would show. Argentina flies its state flag
  with the sun throughout, though private bodies flew the plain civil flag before 1985,
  as Iran and Greece fly their state flags. The men's tennis seasons of 1923-1959
  (2026-12-11, [tennis.md](tennis.md#19231959)) added nine for the nations that field
  a side then: the United States (48 stars, 1912-1959), Italy (the Kingdom's arms of
  Savoy, to 1946), Egypt (the Kingdom's green, to 1958), Spain (the monarchy's, to
  1931, and the Second Republic's tricolour, 1931-1939; the eagle of 1945 stands in for
  the Nationalists' of 1938), South Africa (the Red Ensign, to May 1928), India (the
  Red Ensign with the Star of India, to 1947), China (the Republic of China's, to
  1949), Hungary (the People's Republic's arms, 1949-1956); with Greece's plain cross of
  1924-1935, Romania's people's republic arms from 1948 and the Kingdom of Yugoslavia's
  flag without the star (FR Yugoslavia's drawing, a name of the day to 1945) from
  flags already in the game. Germany of 1933-1945 flies today's flag, by choice.
- **Teams under a flag other than their state's** (names of the day): Chinese Taipei's
  teams have flown the Chinese Taipei Olympic flag since 1981, so it flies that in every
  season, today's too (flag-icons' Republic of China flag is no longer the game's), and
  its football teams of 1990-2005 the Chinese Taipei Football Association's flag (its
  Commons page has carried a deletion nomination since March 2026, "Fails TOO Taiwan":
  the licence recorded is the page's, with that note). Russia played the 2021 Davis Cup
  Finals and the 2020-21 Billie Jean King Cup as RTF under the Russian Tennis
  Federation's flag (an English Wikipedia file, public domain as text and shapes).
  Russia's and Belarus's suspensions from 2022 (the Davis Cup, the Billie Jean King Cup,
  FIFA) are rosters, not flags: their seasons still field them.
- **Today's flags** are flag-icons', except Honduras's: navy blue again since 27
  January 2026 (`hn-1949`); flag-icons draws the turquoise flag of 2022-2026, which
  flies in the seasons of 2022 to 2025. Syria's (flag-icons') is already the flag
  adopted on 13 March 2025.

A team is built with its name, code and flag of the day, so the setup wall, the
campaign, the map's Flags mode, the chronicle and a saved campaign all show them;
land keeps its geographic name ("Ukraine, held by Soviet Union").

### Flag files

`scripts/data/historic-flags.json` pins each flag: its Commons file page and
revision, the original's SHA-256, its licence as the page states, its dates; the
original is committed under `scripts/data/historic-flags/`. `npm run
build:historic-flags` draws each on flag-icons' 640 x 480 canvas into
`public/flags/`: the eight federation and state flags of the maps work by their own
recipes, every flag of the day whole inside a viewport that fits the original's
aspect to 4:3 (`fit`: `slice` cuts evenly from both sides, for bands with a
centred emblem; `slice-hoist` cuts at the fly, for an emblem in the canton;
`stretch` scales each axis on its own, for vertical bands and ensigns, where
cutting would lose part of the design). The nested viewport carries the original's root
paint (a `fill` on the root that unpainted shapes inherit: Puerto Rico's white stripes
and star, the Philippines' gold sun, which drew black before round 3 kept it). RTF's
flag is an English Wikipedia file, pinned the same way (`commons` names its page there).
A drawing bigger than 40 KB once nested (a
coat of arms in hundreds of paths: Bulgaria's 677 KB, Spain's 539 KB, Rhodesia's
569 KB) ships as that drawing's 640 x 480 WebP inside the same SVG, a few kilobytes,
which a chip and the map's bitmaps (`src/engine/flagRaster.js`) draw far sooner.
`--check` rebuilds every vector flag byte for byte and compares a bitmap flag by its
pixels (another system's libvips may draw a shade apart). The builder also writes
`public/flags/SOURCES-historic.tsv`: every historic flag's source, licence and page.

Licences: most are public domain (the countries' official-symbol exemptions, or
simple geometry). Commons has no public-domain drawing of Spain's 1945 and 1977
arms, of Bulgaria's three people's-republic arms or of Rhodesia's flag of 1964:
those six are CC BY-SA (Spain's and Bulgaria's also GFDL, at the reuser's choice) by
SanchoPanzaXXI, Miguillen, Scroch and Greentubing, credited in
`SOURCES-historic.tsv`, and their 4:3 versions keep that licence.

Wikimedia's image server refuses bulk downloads of original files (HTTP 429, "use
thumbnail images in sizes listed", Retry-After 600). The flags pinned after it did
(those whose `source` ends `.1280px.png`, 25 of them: South Africa's Red Ensign was
refused twice on 2026-12-11) come from its standard 1280px
thumbnail of the same Commons file and ship as bitmaps; the rest from the original
SVG.

## Clubs

`src/data/crests.js`. A club wears, in a season, the crest it wore that season where
that was not today's, else today's (`src/data/clubLogos.js`). `CREST_ERAS`
(`src/data/clubCrestEras.js`, generated) lists, by club id, the seasons whose crest
was another: `[first year, last year, file]` in the season years the game uses. The
file is a period crest (`public/club-logos/<club id>.<first year>.webp`), another
id's crest of today (a club spelled two ways by two data sources), or **null**:
the club wore a crest the game has no picture of, so it shows its monogram rather
than a crest it did not have yet. A club is its country and its id: where the seasons
give one id to clubs of two countries, each era names its country (below, "A club is
its country and id").

Only a crest known to have been another is null. Since round 3 a crest is another
when someone comparing the two at about 64 px would see it: another design, emblem,
lettering, star count or colour scheme, including a changed trim (Calgary's flaming C
with its black trim of 1995-2020, Pittsburgh's penguin in Vegas gold of 2003-2016 and
Buffalo's crest in navy of 2011-2020, which rounds 1 and 2 had shown as today's "at
chip size", now show their own pictures). Only a redraw no one could tell apart at that
size (a tidied outline, a nearby shade) is the same crest. Seasons no source dates (a
researcher's "none" for want of any source) keep today's crest, as before, unless a
pictured crest follows them directly: that picture, the club's earliest dated one,
stands for them (the reach-back rule), since today's crest may have come later. Retired
caricatures of Native Americans are left out, as the game already leaves out
Washington's retired name: Washington's logo to 2019, Cleveland's Chief Wahoo to 2018,
the Philadelphia Warriors' to 1962 and, by the same rule since round 3, the Milwaukee
Braves' laughing brave of 1960-1965 (round 2 had shown the cap's M, not the logo) and the
Atlanta Braves' of 1966 show the monogram. The user confirmed this when round 3 asked
("Keep monograms", 15 November 2026). Cleveland's block C stays the 2019-2021 crest only:
sources disagree on whether it was the primary logo from 2014, and the club's own
article says it was secondary until 2019.

Since round 4 a crest known to differ from a pictured one only as a variant of it (a star
more or fewer, another colouring or trim, small lettering, a one-season anniversary or
jubilee logo) shows that nearest picture, the variant's own design, rather than a monogram
that would hide the club altogether: Panathinaikos's ball with two and three stars shows
its four-star picture, Chelsea's lion in red its yellow colouring of 1996-1999, the Mets'
first skyline roundel today's. A crest of another design with no picture keeps the
monogram.

A period picture saved on a solid white box (an archived thumbnail, a PNG of a scan)
names the box in `crest-eras.json` (`"background": "#ffffff"`), and the drawing clears
it, with the paper inside the crest where the record names it ("Cutouts" below).

The season on screen reaches every mark through `SeasonYear`
(`src/components/seasonYear.js`): App provides the campaign's `dataYear`, or the
season chosen in setup; `TeamMark` and `SquadFlag` read it. The map's Flags mode
(and its warm-up), the setup card, the share image and the installed app's offline
copy (`teamMarkUrls`) take the year from the campaign or setup directly.

### Sources

Period crests come only from sources whose robots.txt allows automated access:

- Wikipedia articles and file pages in any language (`/wiki/` pages; never the API
  under `/w/` or `/api/`, never `Special:` pages), Wikimedia Commons file and
  category pages, and original files on upload.wikimedia.org (never Commons'
  `/archive/` of old file versions, which its robots.txt disallows; older versions
  of German and Russian Wikipedia's own files, which it allows, were read to date a
  few crests, and none ships).
- The Wayback Machine's captures of Wikipedia articles and files, where a team's
  article of 2004-2016 showed the logo it wore then: the thumbnail the archived page
  showed, fetched with the `id_` or `im_` flag (both serve the archived bytes as they
  were), its capture named in `crest-eras.json`.

SportsLogos.net disallows ClaudeBot and Logopedia (logos.fandom.com) refuses bots,
so neither is used; a few Wikipedia files name one of them as where their uploader
found the logo, and those are fetched from Wikipedia only. English Wikipedia keeps
few historical logos (its non-free content policy removed most); French, German and
Italian Wikipedia and Commons hold many old football badges, and German Wikipedia's
own files many Dutch and Portuguese ones. Where no picture of a crest known to differ
exists, the club shows its monogram in those seasons.

The research (data-src/crest-eras/: the briefs, the club lists, each league's
findings and the cached originals) is ignored by git. `npm run sync:crest-eras`
reads `scripts/data/crest-eras.json` (each period crest's club, years, source file,
licence and SHA-256; each club's eras, by its id or, for a namesake, `<id>@<country>`)
and the originals cached under
`data-src/crest-eras/files/`, and writes the WebPs (trimmed, fitting 128 x 128, as
`npm run sync:club-logos` draws today's), `public/club-logos/SOURCES-eras.tsv` and
`src/data/clubCrestEras.js`. `--check` rebuilds them byte for byte where the cache
is present. `sync:club-logos` leaves period crests alone.

### Coverage

As of round 4 (16 November 2026): 1,062 period crests for 908 club ids, every club id of
every season file researched, and every one rechecked under the 64 px rule. Of the 12,340
club-seasons in the season files (each club id in each season year it plays, all before
today's season; college football and the esports play today's season only):

| Sport | Period crest | Today's crest, researched | Today's crest, undated | Monogram |
|---|---|---|---|---|
| Football (men's) | 59% | 39% | 1% | 1% |
| American football | 54% | 42% | 0% | 4% |
| Basketball (NBA) | 76% | 24% | 0% | 0% |
| Basketball (EuroLeague) | 65% | 28% | 1% | 7% |
| Baseball | 54% | 40% | 0% | 6% |
| Ice hockey | 48% | 52% | 0% | 0% |
| Rugby league | 70% | 18% | 0% | 12% |
| Women's football | 30% | 70% | 0% | 1% |

Round 3 had left 52% of the club-seasons under a period crest and 451 under a monogram;
round 4 leaves 59% and 387. The monograms are of three kinds. 128 are the retired
caricatures of Native Americans above (Washington 1960-2019, Cleveland 1960-2018, the
Milwaukee Braves, the Atlanta Braves of 1966, the Philadelphia Warriors). Some clubs had no
emblem of their own: Eastern Suburbs before 1967, Balmain before 1964, the Bills before
1962. The rest are crests of another design that a source describes but no allowed source
pictures: the NFL's of 1960-1967 (Denver, the Colts' 1960, Chicago's and San Francisco's
1960-1961, Green Bay's 1960); MLB's Atlanta Braves of 1967-1986 (no source names a
primary logo before today's of 1987), Baltimore's of 1960-1965 and 1989-1997 and Texas's
1983; rugby league's Sydney logos of 1960-1977 (Balmain, Norths, St. George, Wests,
Parramatta to 1979, Penrith), the Sydney Tigers' of 1996 and the Perth Reds' of 1997;
football's Valladolid 1993/94-1997/98, Sporting Gijón 1993/94-1996/97, Groningen
1993/94-1995/96, NEC 1994/95-1996/97, CSKA Moscow 2001/02-2003/04, two seasons each of
Málaga, NAC and Wisła and eleven single seasons; the EuroLeague's codes of 2000/01-2006/07
(below); Badalona's women of 2023/24-2024/25. The undated seasons (30) keep today's crest:
no source says which crest the club wore (mostly Dutch, Portuguese and Spanish clubs
before 2005). Twelve football ids of the Championship Manager seasons are undated too
but have no crest of today under that id and no picture right after (Osasuna, Las Palmas,
Numancia, Extremadura, Norwich City of 1993/94-1994/95, Servette, Gaziantepspor and five
Portuguese clubs since fallen away): their 21 club-seasons show the monogram rather than
a guess.

A second round (13-14 November 2026) researched the 71 English, Dutch and Portuguese
clubs the first had left, the Spanish, Italian, German, MLB and NFL seasons it had
left undated, the 2003/04 football season and the NHL's 1960/61 to 1965/66, and
corrected two of its findings (Venezia's crests since 2022, Reggina's gallery
captions).

Rugby league's computed seasons of 1998-2007 came next (14 November 2026), with the
clubs they bring: the era names (the Auckland Warriors, the Sydney City Roosters, the
Canterbury Bulldogs, the Sharks, the St. George Dragons of 1998) and the seven clubs
since gone. English Wikipedia's club articles date most of their logos by gallery;
those they no longer show come from the Wayback Machine, above all the National Rugby
League article as captured on 25 June 2006, whose tables showed every club's logo of
the day and the gone clubs' too. Nineteen period crests came of it, and eight of the
first round's now begin earlier, so their files carry the new first year (the
Panthers' of 2000-2012 is `nrl-penrith-panthers.2000`). Two first-round findings were
corrected: Parramatta wore a yellow eel from 2004 to 2010, not today's crest from 2008,
and the Bulldogs' cartoon head of 1998-2009 has a picture (2008 and 2009 showed the
monogram). Where a club's article and its gallery, or an older version of it, disagree
by a year (Parramatta's eels of 2000 and 2004, the Cowboys' star of 2003), the article
as it stands is used. Four clubs since gone wear their crest (the Adelaide Rams, the
Gold Coast Chargers, the Illawarra Steelers, the Northern Eagles); the Balmain Tigers,
the North Sydney Bears and the Western Suburbs Magpies, whose logos of 1998-1999 no
source dates, keep their monogram.

Rugby league's computed seasons of 1960-1997 came last (14 November 2026), with their
names of the day (the Canterbury-Bankstown Berries, the Eastern Suburbs Roosters, the
Newtown Bluebags and Jets, the Sydney Tigers and Bulldogs, the Gold Coast-Tweed Giants
and Seagulls, the Perth Reds) and the clubs gone since. Today's club articles date many
logos of those years in their galleries and captions: Cronulla's four from its first
season (Captain Cook's Endeavour in 1967, a shark in an oval in 1968-1969, a black shark
in a ring to 1977, the blue shark of 1978-1997), the Roosters' "Easts to Win" rooster
of 1967 and its Eastern Suburbs shield of 1978-1994 (the club had no logo before 1967,
and shows its monogram), Canterbury-Bankstown's CB shield to 1977, Penrith's panther of
1978-1990, Manly's circle of 1980-1997, the first logos of Canberra (1982), Brisbane,
Newcastle and the Gold Coast Seagulls, North Queensland's steer head of 1995-1997, and
the clubs of 1995-1997 that had one name and one logo (the South Queensland Crushers, the
Western Reds, the Hunter Mariners). The Wayback Machine's copies of the clubs' articles
of 2006-2016 show the rest, in files Wikipedia has deleted since: Canterbury's snarling
bulldog of 1978-1997 (the 1995 Sydney Bulldogs' and 1996-1997 Canterbury Bulldogs' too),
Souths' green oval of 1959 ("throughout the 1960s and 1970s"), Manly's sea eagle over an
MW football of 1960-1979 (a gallery of 2016), the Gold Coast-Tweed Giants' giant of
1988-1989, Illawarra's logo of its years to 1997, and Wests' magpie shield of 1978,
shown in its article's section on the 1980s. Seven crests of the 1998 research begin
earlier and carry their new first year (`nrl-brisbane-broncos.1988`).

Where an article's text and its gallery or file description disagree, the text is used:
the "Easts to Win" logo is captioned 1967 and described as 1967-1975, but the text keeps
the mantra until the shield of 1978 (and the article of 2009-2013 called it "The original
Eastern Suburbs logo"). Where today's article is silent, an older version is used:
Illawarra's last logo began in 1998 by its gallery of 2012-2016, though its file page of
2006 said 1997. A year in a file's name dates nothing on its own; Souths' red and green
oval, worn to 2007, is named 1988 but no source dates it, so Souths' seasons of 1980-1997
keep today's crest. Parramatta's crests after Parramatta City's, before its eel of 1980
(today's crest), Penrith's mark before 1978 (today's crest is its 60th-anniversary logo
of 2026) and Wests' magpie on a branch of 1960 (a 43 px thumbnail) are known but shown by
no usable picture: those seasons show the monogram. Balmain (the Sydney Tigers of 1995
and 1996 too), Norths, St. George before 1998, Wests after 1989, Newtown and the Perth
Reds have logos of the time that no source dates, so they keep their monogram: most of
these clubs still play under those names, and their articles show today's logos.

Rugby league's founding seasons of 1908-1959 came on 11 December 2026, with the clubs
gone before 1960 (`nrl-glebe-dirty-reds.1908`, `nrl-newcastle-rebels.1908`,
`nrl-cumberland-fruitpickers.1908`, `nrl-annandale-dales.1910`). Their articles' infoboxes
show a lettered shield each: Commons drawings of 2023 (own work, CC BY-SA 4.0) for Glebe,
a white G on red, and Annandale, a gold A on maroon, and English Wikipedia files for
Newcastle, an N on red its file page dates to 1908, and Cumberland, a gold C on navy,
uploaded in 2024. Undated but Newcastle's, they stand for all their clubs' seasons by the
undated rule. Sydney University's article shows only the university's sport wordmark of
today, no club crest: it keeps its monogram (`NO_PICTURE`). The clubs of 1960 reach back
with the era of their first crest: Newtown's N shield, whose file is named for 1908, from
1908; Canterbury-Bankstown's CB shield from 1935, its gallery's first year (under the
club's own id, `nrl-canterbury-bankstown`, until the Berries of 1945); Souths' rabbit from
1959, when it first appeared on the jersey; Manly's sea eagle from 1957, its gallery's
first logo of 1957-1960 being the same at chip size. Before those, and for Balmain, Wests,
St. George, Norths (the Shoremen to 1958), Eastern Suburbs and Parramatta throughout, the
crest worn next shows, as in their seasons of the 1960s.

The EuroLeague's seasons of 2000/01 to 2025/26 came next (15 November 2026): the 69
clubs not in today's EuroLeague, which until then showed their code, and today's 20
where their crest of those seasons was another. Each club's articles in its own
language and English, their galleries and the Wayback Machine's captures of them gave
92 period crests; 91 ship, as ASVEL's LDLC ASVEL logo of 2018/19 on became its crest of
today the same day (read from its file page, README "Club crests"). Real Madrid wore the club's plain crest (the football club's of
today) to 2008/09, Galatasaray and Zenit their sports club's emblem (Galatasaray's plain GS since
round 3: the stars over the club's crest of today are its football team's); Valencia's 40th-year
crest and Virtus Bologna's centenary crest are 2026/27's, so 2025/26 shows the badges
they replaced, and Efes's 50th-year logo is 2025/26's. Where a club's primary logo was a
sponsor's team logo and no crest of its own was in use (Baskonia's TAU Cerámica, Siena's
Montepaschi, the Brose Baskets, ASVEL's Adecco and LDLC), that logo is its crest; where
the club's own emblem stood beside the sponsor's (Joventut's beside DKV's, Fortitudo's
beside Climamio's), the emblem is. A crest first seen by 30 June of a season the club
played (the cutoff flags use) covers that season and the club's earlier seasons of that
run where no source shows another: Unicaja's and Ülkerspor's, first seen in 2005/06, from
2001/02. A logo first seen only in a summer after a club's seasons does not reach back,
as a new logo may have come that summer. So 37 of the 568 club-seasons keep the club's
code: CSKA Moscow 2001/02 to 2005/06 (a logo first seen in August 2006) and Olimpija
2000/01 to 2004/05 (round 3 found its dragon roundel in a Slovenian file citing a
2005/06 source), Dynamo Moscow 2006/07 (July 2007), AEK's 1997 emblem
(2000/01 to 2003/04, no picture), and fourteen clubs of the first seasons whose logo no
source shows or dates (Zadar, PAOK, Pesaro, the London Towers…). Round 4 pictured
Siena's Montepaschi logo from 2002/03 (French Wikipedia's copy of the club's file of
2008), and the Opel Skyliners, whose logo changed only its lettering, show the
Skyliners' logo of 2000/01.

Barcelona's basketball section wore the club's crest, and its F.C.B. crest of
1975-2002 is one the football research had found no picture of. Football's Barcelona
(FC Barcelona, and F.C. Barcelona in most Championship Manager seasons) now wears it
from 1993/94 to 2001/02 instead of its monogram: eight club-seasons of the table and
1996/97, too few to move its rounded figures.

The table is as of round 4. Seasons added since then are not in it: football's earlier
seasons on the country maps, and college football's of 2004-2025, whose logos round 5
dated (below).

### Rugby union's clubs

Rugby union's club seasons of 2021/22 to 2024/25 (12 December 2026,
docs/design/rugby-union-history.md) brought 148 club-seasons of 43 clubs, seven of them
gone since 2025/26. Each club's crest of today was checked against its English file
page's history and French Wikipedia's dated galleries, under the 30 June rule above (a
logo first seen after a season's 30 June does not reach back to it). Thirteen period
crests, 20 club-seasons, differ from today's: the gone clubs' (Wasps' logo of 2021,
Worcester Warriors', London Irish's of 2019, Biarritz's, Brive's, Oyonnax's of 2018,
Vannes' of 2022), Newcastle Falcons' to 2024/25, the Dragons' of 2017 in 2021/22 (the
fleurs-de-lis first seen in July 2022), Northampton's of the 1950s to 2023/24 (the
2024 logo first seen in July 2024), Zebre's of July 2020 and August 2022 in 2021/22
and 2022/23 (the 2023 logo first seen in July 2023), and Bordeaux-Bègles' with the
champions' star of 24 May 2025 in 2024/25. The other 128 wear today's crest, the same
drawing in those seasons: Pau's logo of 2021, Exeter's of June 2022, Saracens' of 2021,
Clermont's of 2019, La Rochelle's of 2016, Toulon's three stars of 2020, and the rest
older.

### Round 3

On 15 November 2026 the user asked: "for clubs and countries, all of them, in all
sports, you have to be accurate with the logo or flag for that year". A census of every
club id in every season file found about 3,000 club-seasons wrong or missing: 133
football ids never researched (the clubs of all Europe's leagues the EA and Championship
Manager seasons had gained, and 1996/97's), crests dated in earlier rounds but never
pictured (the NBA's monograms above all), the chip-size rulings, rugby league's
1960-1997 crests (researched on 14 November but not yet on main) and the women's sides.
Twelve researchers took a league or a region each (`data-src/crest-eras/ROUND3.md`),
and a thirteenth the flags (`FLAGS-ROUND3.md`). Their findings replaced each club's
research whole (`tools/merge-round3.mjs`), and `tools/curate.mjs` built
`crest-eras.json` from them; a key era naming a crest no image era draws any more
(Oakland's 1983 logo, the Padres' of 1990) keeps the crest as shipped.

Round 3's researchers worked from archived Wikipedia infoboxes (a crest current between
2004 and today is very likely in one: `data-src/crest-eras/tools/wb-infobox.mjs`),
archived season articles and logo galleries of 2005-2012, and other languages' galleries
and file pages (French, Italian, Hebrew, Finnish and Russian above all). Where nothing
dates a club's crest of the 1990s, its earliest dated picture stands for the seasons
before it, as for the EuroLeague (below), and each such era says so in its evidence.
Several pictures are archived thumbnails of 50-250 px (Wikipedia deleted the originals
under its non-free content policy); their licence is recorded as the archived file page
stated, or as a non-free English Wikipedia upload where no archive holds the page.

Every crest of today was also compared with its club's English Wikipedia infobox as it
stands (3,158 files): 109 differ, mostly the same crest in another file, and 19 were
crests a club had replaced, added a star to or redrawn; they now come from their file
pages (README, "Club crests"). Where a club's earlier seasons wore the crest being
replaced (Rosenborg's two stars of 2007-2010), those seasons picture it as a period
crest first. Tottenham's 2024 cockerel without the wordmark (French Wikipedia only) and
a Turkish file of Ankaraspor's 1978 crest are left: the English articles still show the
crests the game has.

Crests are the clubs' trademarks; as with today's crests (the user's choice of
Wikipedia crests, 2026-10-25), many are non-free files that Wikipedia hosts under
its non-free content policy, and `SOURCES-eras.tsv` records each one's licence as
its file page states. Five rugby league logos (Souths' oval, Parramatta's two eels,
Manly's sea eagle of 1960-1979, Wests' shield of 1978) were deleted from Wikipedia with
file pages no archive holds: they are recorded as non-free English Wikipedia uploads,
and for two of them an earlier upload of the same logo states fair use. Three survive
only as the articles' thumbnails (Souths' oval at 150 px, Illawarra's logo to 1997 and
Wests' shield at 125 px).

### Round 4

After round 3 the user asked to go through all the clubs in the game again and search
for their historical logos (15 November 2026). Round 4 rechecked the 664 club ids round
3 had not touched: those of rounds 1 and 2 and of the EuroLeague's research, whose 373
eras of today's crest (about 3,800 club-seasons) had been judged at chip size, now under
the 64 px rule; and it searched again for the crests round 3 knew of but could not
picture. Eleven researchers took a league or region each (`data-src/crest-eras/ROUND4.md`);
`tools/merge-round3.mjs --round 4` replaced the research of each club they changed, and
round 3's curator patches were applied again (`work/round3/curator-patches.txt`).

It drew 103 period crests and retired 15 (pictures re-dated under a new first year, or
crests found to be today's or a variant of another picture), so 1,062 ship: 48 more in
football (Arsenal's crests of 1994/95-2001/02 and its 125th-anniversary crest of 2011/12,
Juventus's J from 2017/18, Paris Saint-Germain's of 2013/14, Lens's,
Sassuolo's, Braga's, Benfica's emblem of 1999), 17 in MLB (the Tigers', the Pirates', the
Angels'), 10 each in the NFL (the Cowboys' star of 1960, the Rams' of 2020) and NHL (the
Bruins', the Islanders', the North Stars'), 9 in the EuroLeague (Panathinaikos's stars,
Siena's, Crvena zvezda's of 2014-2018), 4 in the NBA (the Hawks' of 1970 and 2016), 3 in
rugby league and 2 for women's sides. Fenerbahçe's basketball side wore the sports
club's emblem (the football club's crest of today) to 2016/17 and one star from 2017/18;
its second star (2025) is on its crest of today.

The variant rule (above) gave 22 eras their nearest picture instead of the monogram:
Panathinaikos's two and three stars, Chelsea's red lion, Sheffield United's crest in
white on black, the jubilee logos of Utrecht and Volendam, Valencia's centenary
colouring, the Mets' first roundel, the Angels' gold halo, the White Sox's Gothic SOX in
black and navy, the Reds' first C's, the Royals' crowned shield, the Chargers' helmet of
1974-1987, the Golden Seals' script in green and gold, the Auckland Warriors' mask, the
anniversary logos of North Queensland, Penrith, Souths and Wests, the Opel Skyliners and
IFK Göteborg's crest of the Reebok years. The reach-back rule (above) gave seven undated
eras the picture worn right after them: PSV's 1993/94-1995/96 (today's crest has the
stars of 2020), St. Pauli's of the 1990s (today's brown is of 2018), Racing Santander's
before 2004 and Valencia's before 2005 under both their ids, and De Graafschap's early
2000s. The Atlanta Braves' seasons of 1967-1986, whose research keeps the monogram but
whose wording ("No source read names a primary logo") had read as undated, had shown
today's logo of 1987 since round 3; they show the monogram.

Seven crests of today were brought up to date from their file pages (README, "Club
crests"): Benfica's badge of 31 October 2026, Sassuolo's of 2025 and Athletic's (from
Italian Wikipedia, the only one that has those two), Braga's and Fleury 91's of November
2023 (French Wikipedia), FC Zürich Frauen's two stars and Montpellier's own logo of
today. Where a club's earlier
seasons wore the crest being replaced, those seasons picture it first (Braga's of
1997/98-2017/18, Benfica's women's side under the emblem of 1999). Left as they are:
Tottenham's cockerel of 2024 and Ankaraspor's crest of 1978 (French and Turkish
Wikipedia only), and the stars of Gotham, the North Carolina Courage and Orlando, which
no source dates.

### No club without a crest

On 21 November 2026 the user showed Italy's map of 1999/2000 in Crests mode, a dozen of its
clubs under monograms (Treviso, Savoia, Rimini, Varese, Castel di Sangro, Viterbese,
Fermana), and asked: "make sure that in none of the modes there are missing logos". A census
of every club the game can show (each sport's clubs of today, every map in
`public/domestic/` and every season that plays on one, each club-season resolved as
`src/data/crests.js` resolves it) found 3,756 football clubs without a crest in some
season: 460 of the 4,184 clubs of today's country maps and the rest on the earlier seasons'
country maps (Championship Manager 01/02's Update Team fills above all) and Europe maps, 11,260
of the 55,214 football club appearances (a club on a map in a season), a fifth. Outside
football: 14 EuroLeague clubs of 2000/01-2006/07, three of today's women's sides (Glasgow City,
Badalona Women, Costa Adeje Tenerife), Idaho's college football of 2004-2008, the Perth Reds of
1997 and Western Suburbs before 1974, and the 50 monogram eras.

Three rules changed. A monogram era (a crest known to differ, or no emblem at all, with no
picture of it) now shows the club's nearest picture: the crest worn right after it, else
today's when today's covers the seasons after it, else the next pictured crest or the one
before. So do the seasons no era covers where the club has no crest of today (the
EuroLeague's strict codes of 2000/01-2006/07: CSKA's red-star shield of 2006/07 now stands for
its seasons before). And a club of the earlier seasons with no crest of its own now wears
its crest of today in every season that has none, by the undated rule, read from its
Wikipedia article. The retired caricatures of Native Americans above keep the monogram, as
the user chose; and a club no source pictures at all keeps it too (`NO_PICTURE` in
`scripts/club-crests.test.mjs`).

How the crests were found (the tools stay in the ignored `data-src/crest-missing/`): each
club was matched to its Wikidata item, the one its home on the map came from when its names
fit, else the best-named football club of its country among every football club item
(labels and aliases in thirteen languages, the multi-sport clubs that play football too);
the stalled earlier-seasons crest session's hand mapping came first. The item's article gave
the infobox crest, English Wikipedia's first, then the club's own languages', then any; the
file page gave the original, its licence template and its size; the picture is Wikimedia's
standard thumbnail (330, 250 or 120 px, never wider than the original) or the original when
smaller. Clubs with no match had their article's title guessed (the name, "F.C.", "FC")
on English Wikipedia and their country's. A wrong crest is worse than none, so every match
was checked. Those the stalled session had mapped by hand, and those whose names agreed
closely with the item the club's home came from, were taken (1,929), except 456 whose article
or item carried a word the club's names lack (a town, a "-2"): those, every other match (784)
and the 30 guessed titles were read against their article's lead by reviewers, and 296 turned
out to be another club (a reserve, youth or women's side, a namesake in another town, a merged
or refounded successor, a different club of the same city) or could not be told; 15 of them,
matched to their reserve or women's side, got their first team's crest instead. Every picture
was then looked at on contact sheets, and 86 more went: photographs (grounds, gates, team
pictures), city arms, flags, Italian Wikipedia's colour fields and stripes, league and federation
logos, icons, and crests that plainly name another club (East Stirling's showing Stirling
Albion's, Dinamo-93 Minsk's Dinamo Minsk's). Of 2,760 pictures, 2,393 passed.

Where the crests went: a club of today's country maps through `pages` in
`scripts/data/club-logos.json` (46 clubs: 21 from English Wikipedia's file pages, 25 from
another language's, among them German, Russian, Ukrainian and Turkish); a club of the earlier
seasons through
`scripts/data/crest-eras.json`, wearing the file of today's map club of the same Wikidata
item where it has one, else a crest of today drawn under its own id
(`<club id>.<first year>.webp`, 1,633 of them, `league: "missing"`, 1,306 from English
Wikipedia's file pages, 192 from Commons, 135 from 18 other Wikipedias); Glasgow City's
and Badalona Women's women's sides under their own logos of today (the files their period
crests came from), Costa Adeje Tenerife under CD Tenerife's (`twins`); 12 EuroLeague clubs,
Idaho (gone from the FBS since 2018), the Perth Reds of 1997 and Farnborough Town of
1994-2000 under the picture nearest their seasons, picked by hand from the earlier research
(PAOK's wordmark of 2006, London Towers' LT of 2006, Ural Great's UG of 2008, Farnborough
F.C.'s crest, whose article covers Farnborough Town since 2007). The UK clubs' period crests of
that stalled session (8e88144f, 109 crests read from archived infoboxes) came in first.

That left 1,295 football clubs (2,622 club appearances, 4.7%), and the user asked to do
whatever could be done to find them ("do whatever you can to find those club logos"). A second
pass the same day searched three more ways. Every Wikipedia that has the club's article, not
only the first five, was read for its infobox crest or a crest pictured in the article's body
(a gallery of badges), site, project and sponsor logos set aside (62 infobox and 114 body
pictures passed; Lithuanian Wikipedia alone gave 87, Savoia's own crest came from German
Wikipedia). Reviewers proposed, from what they knew, the article of each club the search had
missed or matched to another club (the 1878 Airdrieonians, East Stirlingshire, Racing de
Santander, Deportes Concepción for CD Concepción and Universidad de Concepción for itself), and
each proposal was fetched and kept only when its lead was about football (217 passed). And the
free logos Commons files by country ("Association football logos of …") were matched by name
(8). Every match was read against its article again and every picture checked on contact
sheets: 401 crests passed, 89 of them for today's map clubs (`pages`) and 272 drawn for the
earlier seasons' clubs. Clubs moved to another city under a new identity keep the monogram
(Persijatim, not Sriwijaya; Putra Samarinda, not Bali United; Sangju Sangmu, not Gimcheon).

The user asked for fewer still ("we need to reduce even more"), and a third pass that evening
found 121 more, 44 for today's map clubs and 77 for the earlier seasons' clubs. The first passes
had read an infobox's crest from its link to the file's page, telling that link by the File
namespace's name in each language; Lithuanian Wikipedia's "Vaizdas:" was not among them, so its
stubs about clubs the world over (Ethiopian, Ivorian, Mozambican, Rwandan, Senegalese and Togolese
sides among them) read as having none. Read again by the picture's own address, the clubs'
current articles gave 41 crests, 30 of them Lithuanian Wikipedia's. The Wayback Machine's copies
of the clubs' articles gave 53: the crest an article showed before its file was deleted or taken
out of it (each exact address's capture index, never a wildcard query; the middle, newest and
oldest capture read). A file still on Wikipedia comes from there (16); a deleted one from its
archived copy (31), its licence as its archived file page stated (7) or "not recorded", as the
earlier seasons' archived crests have it. Files their Wikipedia keeps without a licence template,
which the second pass left out, now come the same way where an archived article showed them,
licence "not recorded" (6: Difai's, FK Romanija's, NK Omiš's, Veternik's...). And the 111 matches the first passes had left undecided were
read again with two paragraphs of their article, its infobox's full name, founded, ground and
league rows and the earlier reviewers' doubts: 27 turned out to be the club ("Brisbane C.S.C." is
the Brisbane Knights, nicknamed Brisbane Croatia, whose ground is the Croatian Sports Centre).
Every match was read by a reviewer and every picture checked on contact sheets. A third of the
archived pictures went: icons, photographs of teams, grounds and players, cups, league logos, a
sportswear maker's logo; so did crests of a parent club on its farm side (Shakhtyor Soligorsk's
on Shakhter Petrikov), of a merged successor (FC Mecklenburg Schwerin's on Eintracht Schwerin) and
of a namesake (the Albanian KF Prishtina's on the Serbian league's FK Priština of 1995-96). A
club moved to another city under a new identity still keeps the monogram (FC Café Opera, not
AFC Eskilstuna).

On 23 November the user asked to go on ("Yes, keep going"), and a fourth pass took the Wayback
search through every club still under a monogram: the clubs whose match had been another club
or undecided, the titles guessed for clubs never matched (only an English article whose infobox
is a football club's, with a ground, stadium, league or manager, counted), and, past their first
picture, the 30 clubs whose archived infobox had opened with an icon or a photograph (a landscape
JPEG is now taken for a photograph). 173 more archived pictures were read by reviewers and
checked on contact sheets, and most went: the same names abroad (York United of Jamaica, not
Canada's), merged and refounded successors, feeder sides, the clubs that moved under a new
identity (Persijatim, Perseru Serui, Meadowbank, those that became Beijing Renhe: monograms
all, as the rule above has it; Sangju Sangmu found its own crest in the fifth pass), civil-defence symbols, federations', towns' and
companies' emblems, kit makers' logos, photographs. 46 passed, 10 for today's map clubs and 36
for the earlier seasons' (26 files still on Wikipedia, 20 archived pictures); one more, São José
of Macapá's crest, went because the game places its São José in São José dos Campos.

The user asked for fewer still the same day, and a fifth pass looked inside the game's own data.
A club under a monogram may be a club that wears a crest under another id: another game's
database spells it otherwise (Vedrich Rechitsa and Vedrich-97 Rechitsa, SV Nationaal and SV
Nationaal Leger), or an earlier season's id names it. Candidates were the clubs of the same
country with a close name, never on one map in one season with the club (two ids on one map are
two clubs) and, where both have a home, near it; a reviewer read 43 pairs and passed 9 (Racing
of 1994/95-1995/96 is Racing Club's, placed at its ground in Avellaneda, the 1995 map having a
Racing de Córdoba of its own), and two in part (Central Córdoba's 2025 season is Santiago del
Estero's club, its 1990s ones may be Rosario's and keep the monogram; PFK Prykarpattya of 2021-23
is today's club). They wear the crest the other id wears; no new picture. And the maps record
where each club's home came from: for 21 clubs, a football club's Wikidata item other than the
one matched before. Its articles, current or archived, gave 15 crests and 4 passed: Murang'a
SEAL's, Rēzekne FA's, and both Sangju Sangmu ids' own logo (상주 상무 축구단 로고, on the
Korean article of the Gimcheon Sangmu item), so Sangju Sangmu now wears its own crest rather
than none, never Gimcheon's. League season articles' tables were read too, for crests beside
club names: modern Wikipedias keep logos out of those tables (Costa Rica's show province flags,
Turkey's a map), and the Commons categories of the clubs' items held no logo not seen before.

What is left. Outside football, only the caricatures and the Saint Petersburg Lions of
2000/01, whose logo no source shows. In football, 710 clubs (by country and id), 1,378 of the
60,387 club appearances (2.3%; 1,412 after the fourth pass, 1,501 after the third, 1,755 before
it; Mexico's twin fix the same day added 7; on 24 November season spellings' and wrong twins'
fixes left 1,374): 269 clubs of today's country maps (China's, Uzbekistan's, Laos's and South Africa's lower
divisions and the like; 58 of the 128 maps are complete, from 36) and 441 of the earlier
seasons' maps (Italy's of 1999/2000 keeps two of its eleven), mostly lower-division and gone
clubs whose article has no crest (Brescello), whose article is now another club's (Alzano
Virescit's is its merged successor's, Germinal Ekeren's Beerschot's), or which have no article
or free logo at all. They keep the monogram; `scripts/club-crests.test.mjs` holds their number
as a ceiling. Round 5 (below) raised it to 1,420 of 60,385 (734 clubs), round 6 to 1,472 (751
clubs). The clubs they cut from a
twin that was another club, and that have no picture of their own, now show their monogram
rather than another club's crest. Every one of them has now been through the Wayback search, its current articles
read again, its matches reviewed and its other ids compared: another pass needs another
source. The crests of today
standing for earlier seasons are undated: a club renamed or moved since shows its later
identity's crest (the MetroStars the Red Bulls', Delhi Dynamos Odisha's), as the undated rule
has it everywhere else, until a pass reads their articles' archived infoboxes season by season
as the UK clubs' were read.

Basketball's seasons added on 11 December 2026 (the BAA's and the NBA's of 1946/47 to
1959/60, the ABA's of 1967/68 to 1975/76; football-years.md) came with no crest research.
Their franchises with a picture take the nearest one by the reach-back rule, the club's
earliest dated crest: the Celtics, Knicks, Pistons, Nationals, Hawks and Royals their crests
of 1960/61, the Pacers, Nuggets, Spurs and Nets their NBA crests of 1976/77. A franchise
under the id it had before it moved or was renamed wore its successor's at first, lettered
with the later city or name, so the nine were researched the same day and wear their own,
dated by he.wikipedia's galleries (from sportslogos.net) where English has none: the
Minneapolis Lakers' MPLS. ball of 1947-60, the Rochester Royals' shield (Commons, public
domain), the Fort Wayne Pistons' piston man (sr.wikipedia, undated, the only picture of
one), the Milwaukee Hawks' of 1951-55, the Denver Rockets' two (1967-71 and 1971-74), the
Chaparrals' two (the roadrunner of 1967-70, the Texas outline of 1970-73, worn by the Texas
Chaparrals of 1970/71 too) and the New Jersey Americans' shield of 1967/68. The Tri-Cities
Blackhawks' logo of 1949-51 is a head in a feathered headdress, so they keep their monogram
with the caricatures; so do the Philadelphia Warriors, whose caricature reaches back to
1946/47. The 36 franchises that folded with no picture in the game (the BAA's Stags, Capitols,
Huskies, the first Bullets and the like; the ABA's Colonels, Squires, Stars, Spirits and the
rest) were researched the same day, each article's infobox and file page in English (and
Spanish and Italian where English had none) and its Commons category:

- **25 wear their logo**, 24 files: 22 from English Wikipedia (non-free, but for one public
  domain in the US by the file page), the Indianapolis Olympians' and the Waterloo Hawks'
  from Commons. None is dated to a season, so each covers all its franchise's seasons. The
  Anaheim Amigos and the Los Angeles Stars share one file, the Amigos' logo over the Stars';
  each is cut from it by an `inset` that paints the other's rows as paper. The Kentucky
  Colonels wear the cartoon colonel of their article's body, from nba.com's vintage logos,
  not the infobox's "KC", a redraw of 2010.
- **The Anderson Packers keep their monogram**: their one picture, from their 1947-48 media
  guide, is a chief in a war bonnet, so it joins the caricatures above. No page pictures the
  Philadelphia Warriors' logo of 1946-62, so theirs stays a monogram too.
- **10 have no picture anywhere** and are in `NO_PICTURE`: the BAA's Detroit Falcons,
  Pittsburgh Ironmen and Indianapolis Jets (kit drawings only), the Cleveland Rebels (only a
  fan's drawing of 2021), the Sheboygan Red Skins, and the ABA's Pittsburgh and Minnesota
  Pipers, The Floridians of 1970-72, the Memphis Pros and the Memphis Tams (their articles
  picture only the Condors', the Miami Floridians' and the Sounds' logos).

### A club is its country and id

The same day a bug hunt found five clubs of the earlier seasons wearing a namesake's crest in
every mode. A season's `f-<name>` id names one club in that season, but other seasons give the
same id to a club of another country: `f-valencia` is Venezuela's Valencia FC in 1995/96 and
1996/97 and Spain's Valencia CF in 2014/15 to 2023/24; `f-rangers-2` is New Zealand's Rangers in SWOS
94/95 and 96/97 and Chile's Rangers de Talca in 95/96. The census above grouped club-seasons by
id across countries, matched each id to one club, and gave its crest to the other country's
club too. Each now wears its own crest, or its monogram where no allowed source pictures one:

| Club-seasons | Wore | Now |
|---|---|---|
| Peru's León, 1994/95 to 1996/97 | Club León's (Mexico) | León de Huánuco's crest of today, its twin on Peru's map of today (`d604-5290586`) |
| New Zealand's Rangers, 1994/95 and 1996/97 | Rangers de Talca's (Chile) | Rangers A.F.C.'s of Christchurch (`f-rangers-3.1996`), which its 1995/96 id, `f-rangers-3`, already wore |
| The USA's San Francisco, 1996/97 | Atlético San Francisco's (Mexico) | its monogram: SWOS 96/97's non-league San Francisco, placed as the San Francisco Bay Blackhawks (1989 to 1993; `season-club-homes.json`), whose articles in six languages and the English one's captures of 2008 to 2016 show no logo |
| Venezuela's Valencia, 1995/96 and 1996/97 | Valencia CF's (Spain) | Carabobo FC's crest of today (`d862-5300226`): Valencia Fútbol Club (1964) changed its name and image to Carabobo Fútbol Club in February 1997 (Spanish Wikipedia's "Carabobo Fútbol Club" and "Primera División de Venezuela 1996-97"), and no source pictures its crest before |
| South Africa's Vasco da Gama, 2010/11 and 2012/13 to 2014/15 | CR Vasco da Gama's (Brazil) | its own logo (`f-vasco-da-gama.2011`, English Wikipedia's "Vasco da Gama F.C.", the Cape Town club), the Brazilian club's design redrawn |

San Francisco adds one club appearance to those under a monogram: 1,501 of football's after
the third pass.

A club is now its country and its id. `scripts/lib/crest-census.mjs` lists every club-season
the game can show as (country, id, year) with the crest it wears, resolved as
`src/data/crests.js` resolves it; `node scripts/crest-census.mjs` lists the clubs without one
by country and id, where a crest pass starts. An id the seasons give to clubs of two countries
keys every era by country in `crest-eras.json` (`f-valencia@862`, `f-valencia@724`), and
`sync-crest-eras` refuses an id with keyed and unkeyed eras, or two countries' eras that meet.
The generated `CREST_ERAS` stays keyed by id, a namesake's eras carrying their country fourth,
because a season year gives an id to one country's club only; for the same reason the twins
are remembered by season year (`rememberTwins(clubs, year)`: kept by id alone, a namesake's
twin was whichever map decoded last). Eleven ids are keyed: four of the five (Peru's and
Mexico's León need no eras: each wears its twin's crest), Portugal's and Uruguay's Nacional,
Portugal's and Venezuela's Marítimo, Australia's Preston Lions and England's Preston North
End, and four Montenegrin clubs. Serbia's season maps hold Montenegro's clubs, FR Yugoslavia's
and Serbia and Montenegro's to 2005/06 and the CM 01/02 Update Team's, whose game has no
Montenegro, to 2010/11; they are the same clubs as Montenegro's of today and wear those crests
(`d499-…`), the one exception to the checks below.

### Cutouts

Many crests come from pictures that were never cut out: an archived GIF or a JPEG on white
paper, a PNG whose uploader cleared the paper round the crest but not inside its letters. On a
club's land that paper showed as white: a whole box round about 490 crests, and white in the
counters of free-standing lettering, under crowns and between laurels and shields, as in the
Houston Colt .45s' crest of 1962-1964, whose O and 4 the user saw white on the Texas map
(25 November 2026).

A crest's record says what of its picture is paper (`scripts/lib/crest-cutout.mjs`), and
`crestWebp` (`scripts/lib/crest-image.mjs`) clears it before it trims the crest:

- `background`: the box's colour, cleared from the picture's edges inwards (through what is
  transparent already) across every pixel within `tolerance` of it, 40 per channel by default.
  A JPEG's noisy box or a grey drop shadow takes up to 140, a pale crest whose outline is faint
  down to 6. The crest's own areas of that colour, shut inside its outline, stay.
- `inset`: a frame line along the picture's edge, in pixels ('top right bottom left').
- `clear`: the areas inside the crest that are paper too: 'enclosed' for every one the box
  leaves, or points ('x,y x,y', pixels of the original, an SVG's as drawn), each clearing the
  area of its own colour round it, so a box's other colour (a black corner) clears as well.
  With 'enclosed', `keep` names the areas that are the crest's own white.

The edge of what is cleared is un-mixed: a pixel that blended the paper with the crest takes
the crest's colour, as transparent as it was pale, so no light fringe shows on dark land, while
a pixel beside the crest's own white stays as it is. Specks of the paper beside the cut and
faint islands left in it go too.

On 25 November 2026 every crest was looked at. The 793 drawn from pictures without
transparency went on contact sheets with the box cleared and with every enclosed area cleared,
and the doubtful ones area by area, each area numbered. The 5,613 others with any white
were looked at by seven reviewers sheet by sheet, and each one they listed (about 900) by eye
before and after, with the strongest tolerance that clears only along the outline picked by
measure. 1,243 crests are cut: 769 period crests (`crest-eras.json`), 234 crests of today with a
`pages` record and 240 the full sync drew, which `club-logos.json` names under `cuts` with the
thumbnail it drew (its SOURCES.tsv row stays). The 207 period crests that cleared a box before
are drawn the new way too, ASVEL's Adecco logo of 2002 and Newtown's N shield of 1960 among
them, whose box earlier cuts had to leave.

Left as they were: white that is the crest's own (a roundel's field, a white ball, animal or
lettering on a dark field, an even keyline round an American logo); a flat field of another
colour that is the logo's own (the White Sox' blue and red squares of 1969-1975, Precision
Football's black disc). Three pictures no cut mends, a stadium photograph for Limane Yacouba
Sylla FC (`d384-12076506`), SK Kladno's photographed crest of 2008-2010 (`f-sk-kladno.2008`) and
El Shams SC's patterned square (`d818-13153579`), gave way to the clubs' crests on 26 November
2026: Lithuanian Wikipedia's for Limane Yacouba Sylla, the shield on Commons that Egyptian Arabic
Wikipedia shows as El Shams's logo (`background` clears its white box), and the roundel SK
Kladno's website showed in 2009, as Romanian Wikipedia uploaded it on 24 September 2009 (the
same as Russian Wikipedia's copy of June 2007 and German Wikipedia's vector of October 2008, so
dated to the club's First League seasons).

Some crests show the opposite fault: white of the crest's own that the uploader cleared with
the paper, so their file leaves it see-through. On a club's land it showed as land: the Tampa
Bay Lightning's bolt of 1993-2007, the panels on one side of FC Bulle's and UD Logroñés' balls,
the bands of BKMA Yerevan's shield (which the same crest of 2020 shows white), FK BASK's
roundel round its white letters. The same record names that white, and after the cut the
drawing paints it back:

- `fill`: 'enclosed' for every see-through area the crest's outline shuts in, or points
  ('x,y x,y'), each filling the area round it. 'enclosed' passes over an area where the cut
  cleared paper (by its points, its 'enclosed' areas or as a pocket), and a point's area must
  not reach the picture's edge.
- `hollow`: with 'enclosed', the see-through areas that are the crest's by design (a ring's
  inside, a free-standing letter's counter).
- `fence`: lines that shut an area whose outline is open: the Lightning's bolt runs out between
  the words Tampa and Bay, and Maccabi Kiryat Ata's ball runs on under its star, so an arc of
  the ball's circle shuts it there. Points joined in turn, one line from the next apart with
  '; '; the white runs up to the line.

What is filled shows as on white paper: a pixel at its edge that is part transparent takes
white behind it, so the outline round the white keeps its smooth edge.

On 26 November 2026 the 132 crests the reviewers had listed as half white, half see-through
were looked at again, each see-through area numbered and each fill drawn before and after on
coloured land. 41 are filled: 17 period crests, 9 with a `pages` record and 15 under `cuts`
(12 of them new, each pinning the thumbnail the full sync drew). Five had had their last white
cleared the day before to match the rest (the Lightning's bolt tip, Şamkir's ball, Boston
United's ring, Al-Ramtha's bar, Kirivong Sok Sen Chey's field), and those `clear`s are gone.
Left see-through: what may be the design (the seams of the Kings' and SuperSonics' balls, a
thin ring between two rings, Anderlecht's middle column), balls whose panels run on into the
crest round them with no outline to fence (Bnei Reineh's, Hapoel Ashkelon's), specks too
small to show, and the few whose missing part is not white (Talant FC's shadow, FC Gossau's
light blue F and C).

A crest redrawn under its old name would show its old look for up to a month to a returning
player (README "Caching"), so a crest's address names the drawing it asks for
(`CREST_DRAWING` in `src/data/crests.js`: `?v=2` since the cut, `?v=3` since the fill, `?v=4` since round 5,
`?v=5` since round 6), and the worker caches either.

### Round 5

On 5 December 2026 the user asked to "run through all the clubs logos and check for accuracy
and coverage (no missing logos including historical ones)". The census above had every club
under a crest the game ships, except the caricatures and 1,374 football club appearances. This
round looked for crests that are there but wrong: another club's, or one from after the club's
seasons.

**Crests of today worn by two clubs.** Each crest of today names the file it was drawn from
(`public/club-logos/SOURCES.tsv`). Four files were each worn by two clubs of one country. In
each case the second club's Wikidata match had given it the first club's crest:

- CSA Steaua București wore FCSB's logo.
- FCV Farul Constanța wore Viitorul's badge of 2017.
- Kedah's state side (Kedah FA) wore Kedah Darul Aman FC's crest.
- Deportiva Venados wore the crest of Venados FC, another club of Mérida, whose item its home
  came from.

The first three now wear their own crests (`pages` in `scripts/data/club-logos.json`).
Deportiva Venados has no crest of its own on any Wikipedia. `files` names `null` for it, so
`--pages` takes away the crest it had drawn, and the club shows its monogram. FM 26 lists Delhi
FC twice: its I-League side and a lower-division side that may be its own second team. Both wear
Delhi FC's logo.

Viitorul's seasons wear Viitorul's own crests: its badge of 2014 in 2013/14-2016/17, from an
archived copy of English Wikipedia's deleted file, and its badge of 2018 in 2019/20-2020/21.
Atlético Yucatán of 1994/95-1996/97 had worn Deportiva Venados' crest through its twin. It now
wears its own.

**Season clubs linked to another club.** A club of the earlier seasons that has no crest of its
own wears its twin's crest and stands at its twin's home. Its twin is the club of today's map
that its name was matched to. The matching was by name, and for some clubs a place word alone
made the match, so they were linked to another club of their town:

- Sony Sendai to Vegalta Sendai;
- Central Córdoba de Rosario to Rosario Central;
- Grêmio Esportivo Brasil to Grêmio;
- the Xiamen works sides to Xiamen 1026.

Three reviewers read 865 season clubs against today's map of their country
(`data-src/crest-eras/work/round5/twins/`): the clubs that shared a twin with another club on
one map, and those whose names had words their twin's names lack. They found:

- 631 the same club as their twin.
- 228 another club. 32 of these are a club of today's map, which is now their twin: AA
  Portuguesa of 2025 and 2026 is Rio's, not São Paulo's.
- 3 their twin, playing in another town then: Rukh Vynnyky, PK-35 Vantaa and BK Maxline
  Rogachev.
- 2 their twin's reserve side: Sevilla Atlético and Spartak-2.
- 1 id that stands for two clubs: Universitatea Craiova is FC U Craiova to 2011, and today's CS
  U Craiova from 2020.

231 overrides in `scripts/data/season-club-locations.json` cut those links or moved them to the
right club (`as`). A club cut from its twin stands at its own town (GeoNames, or its ground where
it has its own article). 420 season maps were rebuilt.

A club that moved to another city under a new identity is not linked to its successor (above).
Jakarta Football Club is Championship Manager's name for Persijatim, which became Sriwijaya. It
is not Sriwijaya's twin, and the 2011 map has Sriwijaya too.

On the rebuilt maps, twins shared by two clubs went from 341 to 8:

- a reserve side beside its first team (Spartak-2, Rodina-2);
- one club listed twice: NTT Kumamoto beside Roasso Kumamoto, 2009-2011.

The maps' scorecard moved both ways over the 420 maps (`docs/design/domestic-campaigns.md`, "Map
scorecard"):

- Better: hooked land 114 to 71, wrapped land 1,584 to 1,486.
- Worse: spread 1.051 to 1.105, grounds out 89 to 118.

Clubs now at their own grounds crowd some cities:

- Radnički Obrenovac now stands in Obrenovac, and Radnički Beograd in New Belgrade; before, both
  stood at Radnički Niš's ground. Partizan holds 23 to 31 km² of Serbia in six of the seven
  seasons of 2001/02-2010/11 that have a map, where before it held 348 to 1,320 km².
- Zagreb's HASK and Vrapče hold 2 km² each in 2012/13, where before they held 380.
- Seven Xiamen works sides share Xiamen's point, so some of their grounds lie 1 to 2 km outside
  their land.

The researchers below cut seven more links:

- Anyang LG Cheetahs moved to Seoul in 2004 as FC Seoul, a new identity; today's FC Anyang is a
  club of 2013. No allowed source pictures the Cheetahs' crest, so their seasons show the monogram.
- Agrokomplekt Ryazan is FC Ryazan of 1995-2010, not today's FC Ryazan (the former Zvezda).
- "Politehnica" of 1994/95 and 1995/96 is Politehnica Timișoara, whose players it fields, not
  Politehnica Iași.
- Ho Chi Minh City FC of 2016-2025 is today's Công An TP.HCM (`as`), not the new Ho Chi Minh City
  FC of 2025.
- FK Mariupol (Illichivets until 2017) is not FSC Mariupol, the former Yarud.
- Wimbledon FC is not AFC Wimbledon, the club its supporters founded in 2002.
- 1. FC Košice of 1994/95-1996/97 is not FC Košice of 2018, just as its other spelling's seasons
  already were not.

Their 29 maps were rebuilt. Most moved little or not at all: Romania's maps of 1994/95 and
1995/96 are slightly less even, and Slovakia's of 1994/95-1996/97 slightly more.

**Crests of today out of date.** Five crests of today were an older crest or another club's
(`pages`):

- SC Fortuna Köln has worn its crest of 2013-2019 again since July 2026.
- PFC Kuban (the former Urozhay) has its own crest of 2023 (Russian Wikipedia), not Urozhay's of
  2018-2020.
- Dobrudzha Dobrich's emblem no longer has the ring of its centenary (1919-2019).
- Etar Veliko Tarnovo wears SFC Etar's crest, not that of PFC Etar 1924, dissolved in 2013.
- FC Košice (founded 2018) wears its own crest, not that of FC VSS Košice, dissolved in 2017.

`CREST_DRAWING` went to 4.

**Crests from after a club's seasons.** No earlier round had dated the seasons added since
round 4. Three researchers (`data-src/crest-eras/ROUND5-FOOTBALL.md`) took 310 ids:

- those whose crest of today is named with a later year (Sparta Prague's 1995-1997 sides under
  `AC-Sparta-LOGO2021.svg`, Levski Sofia's under `Levski Sofia crest (2026).svg`);
- those wearing a crest in a season before the year its file or research says it was first worn.

A year in a file's name dates nothing on its own: a redraw of an older crest is the same crest at
64 px. So each researcher wrote out the club's crest history. Two more lists (`ROUND5-GAPS.md`)
took 47 ids whose research had covered only the seasons the game had then (Stoke City, Sheffield
Wednesday, Marseille, Napoli, Modena, Kuban, Košice, Dobrudzha, Etar). They read only the added
seasons, and the shipped eras of the other seasons stayed. Levski Sofia's seasons now show four
crests before today's (from 1994, 1998, 2007 and 2015), Dinamo Bucharest's two, Wolfsburg's three.

The two gap lists also found shipped eras of other seasons that were wrong. These were set by hand:

- OB's seasons to 2007/08 show its crest in outlined letters. The solid-letter roundel starts in
  2008/09; before, it had been taken back to 1994/95 for want of another picture.
- Each of these seasons had shown the crest of the season after. FC Zürich's 2009/10 now shows
  its lions disc of 2007, Palermo's 2018/19 its crest of 2000-2019, Alemannia Aachen's 2009/10
  its crest of 2007, and Bournemouth's 2012/13 its crest of 2009.
- Sparta Prague's seasons to 2020/21 show its crest of 1993-2021, not the logo of June 2021.
- Osasuna's to 2018/19 show its letters in gold. White letters were first seen in December 2019.
- Stoke City's 2025/26 shows its crest of 2009. Its new crest is from 2026/27.

Seven new pictures were saved on white paper, and their records clear it (`background`). Croatia
Zagreb's logo of 1993-1996 keeps its white panel. It is a JPG whose lettering and checkerboard reach
the white, so a cut eats into both. `WHITE_CORNERS` in `scripts/crest-cutout.test.mjs` lists it.

**The same club under another name.** Some clubs play under a second id in some seasons, from another
spelling of their name (CA Osasuna beside Osasuna, Nurnberg beside 1. FC Nürnberg). Both ids have the
same twin, and they never share a map. In 112 club-seasons of 32 such clubs, one id's research dated
the crest of a year the other id played, while the other id wore today's crest. Each of those
seasons now wears the dated crest (`work/round5/tools/sibling-fill.mjs`, run after the merge):

- CA Osasuna's of 2006/07-2013/14 show Osasuna's gold letters.
- Spartak Moscow's of 2018/19-2021/22 show its crest of 2014.
- Olympiacos's of 2011/12-2021/22 show its crests of 2004 and 2014.

The contact sheets of every new picture, on dark and on light land, found one more fault.
Estudiantes de La Plata's commemorative crest of 1988-1994 had only a photograph of a badge on
cloth, which showed as a square on the map. Its 1993/94 now shows the pennant, which came back in
1994. Two seasons were dated by hand:

- MK Dons' 2024/25 shows the crest of 2007-2025. Today's crest came on 3 July 2025.
- UAB's 2024 shows the dragon. The green and gold letters were first seen in July 2025; only their
  file's name says 2024.

**In all.** Round 5 added 487 period crests: 389 football crests and 98 college football logos. It
dropped 7 that no season wears any longer, giving 3,653. 4,310 clubs now have eras, from 3,850.

Football club appearances without a crest went from 1,373 to 1,420. 55 club-seasons had worn
another club's crest and now show their monogram: Jakarta FC, Mladost Univerzal Lux, Dublin City
University, Profesor Miyazaki, the Anyang LG Cheetahs, Deportiva Venados and others. 8 of Xiamen
Hongshi's seasons gained the Blue Lions crest by the nearest-picture rule.

**Clubs cut from their twin.** The 217 clubs the twin review cut or moved had no crest of their
own (`ROUND5-OWN.md`, two researchers). Each one's article was read in its own language first,
then Commons and archived infoboxes.

**College football.** Every school had shown its logo of today in each of its seasons since 2004.
Two researchers read the logo histories of the 139 FBS schools (`ROUND5-CFB.md`). Some kept one
logo throughout: Clemson's Tiger Paw of 1970, West Virginia's Flying WV. The rest wore others in
some seasons: Florida State's Seminole head to 2013, Arizona State's Sparky to 2010, Texas A&M's
block ATM to 2020, Notre Dame's navy ND to 2014.

**Pictures replaced.** 36 period crests got a new picture under their key. The old one had been
another club's (Northern Fury's on North Queensland Fury, Police Tero's on BEC Tero Sasana, ASA
2013's on FCM Târgu Mureș) or a later crest of the same club (Caroline Springs George Cross's on
Sunshine George Cross, CF Benidorm's on Benidorm CF, Sologne's on SO Romorantin). Three pictures
moved to a new key because a club wears them in later seasons:

- Tambov's wolf head of 2020/21 is `f-pfk-tambov.2021`.
- Dundee's white DFC shield of about 2008-2016 is `f-dundee.2013`.
- CSKA Pamir's crest of 2026 is `f-zska-dushanbe.2026`.

**Left as they are.** Five crests of today were left as they are:

- São Paulo's crest of today has no stars. The badge it has worn since 2006, with five stars,
  is what its seasons of 2005/06-2025/26 show.
- Dinamo Zagreb's has three stars. The club's own file (Croatian Wikipedia, 2025) has none, and
  its seasons since 2012/13 show that one.
- Tala'ea El Gaish's Arabic article shows a round badge. English, Lithuanian and Persian Wikipedia
  show the shield the game has.
- Energetik-BGU has been SKA-1938 since 2026, under a new logo. Today's map still names it
  Energetik-BGU.
- Fidelis Andria's logo of 2025 looks the same as its 2018 logo at 64 px.

The first two make a club's crest change between 2025/26 and 2026/27.

**Not yet researched.** About 4,600 football club ids of the earlier seasons' country maps (23,000
club-seasons) still wear their crest of today, or a monogram, in seasons no research has read
(`data-src/crest-eras/work/round5/never-scan.mjs`). They are shown by the undated rule. 309 of
them were researched for other seasons: Brentford's seasons of 1993/94-2015/16 show its crest of
2017, Portsmouth's of the 1990s today's. Round 6 (below) read most of them.

### Round 6

Round 5's never-scan found 4,545 football club ids of the earlier seasons' country maps
(22,869 club-seasons) wearing their crest of today, or a monogram, in seasons no research had
read. Round 6 put every one that wears a crest in 39 lists, grouped by real club (its country
and the crest of today it wears; `data-src/crest-eras/work/round6/lists6.mjs`), and read 26 of
them between 6 and 11 December 2026:

- England, Japan, Russia, Poland, Croatia, Argentina, Brazil, Chile, Uruguay and Mexico, a
  list each;
- western Europe, central Europe, the Nordic countries and the Balkans with Greece, Cyprus and
  Turkey, in two to four lists each;
- five lists of the clubs earlier rounds had read for other seasons only (`gap-1` to `gap-5`:
  England, Italy, Germany, Spain, France, Portugal and others);
- 20 clubs whose shipped eras another list had found wrong (`fix-1`).

That is 1,506 clubs under 1,730 ids. As in round 5, each club's articles were read in its own
language first, then Commons and archived copies of the articles (the Wayback Machine), and
each change of crest was dated by when its picture was first seen.

**How a season gets its crest.** The research gives each season of an id a crest: a picture,
today's, another id's, or none found. `assemble6.mjs` merges it into `crest-eras.json` by the
rules above, with four changes:

- The reach-back works club by club. A crest first seen by 30 June of a season covers the
  club's earlier undated seasons, under all its ids and on every season map, but only within
  one run: the next season must come within five years, the longest gap of the seasons the
  game covers. A longer gap is a spell out of the covered leagues. It reaches only a picture
  some research dated, never a crest known to differ that has no picture, and never a link
  that no research made.
- Seasons shipped with today's crest by such a link take the club's next dated picture by the
  same rule (90 seasons: Standard 1994/95-1996/97, Liberec 1994/95-2003/04, Grasshopper
  2006/07-2013/14, Ludogorets 2013/14 and others).
- A season between two of the club's seasons that wear one older crest wears it too (20
  seasons: Talleres, Nagoya, Verdy, Gamba Osaka, Farense, Chaves).
- An era of an id that two countries' clubs share skips the other club's seasons. Uruguay's
  River Plate is `f-river-plate-2` in 1994/95 and 1996/97, and Paraguay's River Plate is in
  1995/96, between them: Uruguay's research era had covered that season too.

Pictures that name the club as it was called only later, or show another club's crest, do not
reach back: Parmalat, Videoton FC Fehérvár, Marila Příbram, Svit Zlín, SK České Budějovice,
Büyükşehir Belediye Ankaraspor, Minerva Punjab, the J.League clubs' company sides (Tokyo Gas,
NEC Yamagata, Fujitsu, Toshiba, NTT Kantō), the old Cape Town Spurs, Hutnik Kraków's crest
naming the club an S.S.A. (a legal form of 1996 on), and sponsors' emblems
(Antalyaspor's Medical Park emblem of 2010-2014, Grazer AK's Liebherr logo of 1997-2007).
Their undated seasons keep today's crest.

**Crests of today brought up to date.** 34 crests of today were an older crest of the club,
one without its newer stars, or another club's. Each now comes from the file the club's
article shows (`pages` in `scripts/data/club-logos.json`), and the club's earlier seasons keep
the old picture as a period crest where they wore it:

- Newer crests: Ascoli's round crest of 30 June 2026, Virtus Entella's devil and Latina's crest
  of 2026, Rosario Central's of December 2025, Nizhny Novgorod's, Nestos's and Drita's of 2026,
  AO Aigaleo's of 2026/27, Kaluga's of 2025, Nazillispor's of 2024, Shinnik's and Mladost
  Ždralovi's of 2022, Zulte Waregem's and Chertanovo's of 2021, Rentistas' of 2020, Marsonia's
  gold heron of 2018, İnegölspor's, Huracán Buceo's, Sønderjyske's FODBOLD logo, SC Cham's red
  shield and Unión San Felipe's roundel.
- Stars added: OFI (two, for 2026/27), Huachipato (three, from 2024), Defensa y Justicia,
  Nueva Chicago, Atlanta and ABC.
- Another club's crest: Club Comunicaciones of Buenos Aires had worn the logo of Mercedes's
  club, FK Sloga Doboj HNK Sloga Uskoplje's, and Atlético La Paz La Paz F.C.'s. HNK Vukovar
  1991, NŠ Mura, NK Nafta 1903 and Amasyaspor FK had worn the crest of the club they followed,
  which those clubs' own seasons now wear.

Mladost Ždralovi's crest of 2022 is a one-colour maroon drawing whose white, the lettering and
the field inside its broken frame, its uploader left see-through. On dark land it all but
vanished, so the frame's gaps are fenced and the field filled white, as the crest shows on
paper.

Nine crests of today were left as they are: TSV 1860 (the 1920s ellipse on de.wikipedia is
the company's since 2026; the club keeps the lion), Recreativo, Las Palmas and Union Titus
Pétange (redraws or colour variants), SV Ried (no file of the 2025 plinth), Cittadella (an
anniversary lettering of the same crest), Fiorenzuola (its 2021 logo may be a variant only),
Boca Juniors (whether the 2026 logo is the shirt crest is uncertain) and Újpest (fr.wikipedia
has a cream roundel "since 2022", but its article shows no crest, and the English and
Hungarian articles show the purple roundel the club restored on 4 July 2022).

**Season clubs linked to another club.** 24 more season clubs had a twin that is another club
and still wore its crest in some season after the merge. They are cut from it
(`data-src/crest-eras/work/round6/cuts6.json`, 29 names in
`scripts/data/season-club-locations.json`) and stand at their own town; 61 season maps were
rebuilt. Ten wear a crest of their own from their own article, by the undated rule:
Politehnica Timișoara (the original club, dissolved in 2012), FK Kumanovo (its 1924 roundel),
Erzurumspor (1968), Malatyaspor (1966), Sarpsborg FK, Kristiansund FK, Herfølge, Guarany de
Sobral, CS Pétange and Operário of Campo Grande. SV Salzburg wears the Casino Salzburg crest in
1994/95-1996/97 and its monogram in 2001/02-2003/04, not Red Bull Salzburg's crest of 2005 on.
Thirteen have no picture and show their monogram: ND Mura 05, Deportivo Cancún, Atlético
Celaya (its only picture is the refounded club's logo of July 2026), A.D. Ceuta, CD Badajoz,
Talavera CF, SW Bregenz, PJM Futures, NTT Kumamoto, K. Boom, Union Luxembourg, Helsingør IF and
Roskilde B 1906.

**Contact sheets.** Every new picture was looked at on dark and on light land, 100 to a sheet,
and the doubtful ones again on their club's own map colour, which Crests mode paints behind
them. Tuzla City's and Reggina's shields were cut from the white pages they were saved on;
A.S. Saint-Priest's letters stand on a white ground of their own, which stays. Two crests had
white their file leaves see-through and are filled as on paper: Slavia Prague's roundel of
1978, halved red and white, read red and land; Amiens' crest of its 120 years is a one-colour
drawing on a see-through shield, as Mladost Ždralovi's of today (the counters of 120 ANS above
the shield stay clear). One-colour marks with no ground of their own are left as they are:
St. Gallen's green letters of 1979-2008 read faintly on its green land, Monterrey's navy M and
Oxford United's ox head clearly.

**Judgement calls.**

- Toluca's 1994/95-1996/97 and 2001/02-2003/04 show the crest of 2007-2014 by the reach-back,
  with ten title stars where the club then had three to seven: no picture of the earlier crests
  is known, and stars are a variant of one crest.
- Rentistas' 2020 season, played on into 2021, shows the logo of July 2020.
- Unión San Felipe's undated 2024 season shows today's roundel.
- Marsonia's gold heron, first seen on 17 August 2018, does not reach back to 2017/18.
- Kispest-Honvéd's 2003/04 shows the striped BUDAPEST HONVÉD shield: the club took that name
  in 2003.
- Politehnica Iași's 2010/11 shows today's two-horse crest by the nearest picture, though the
  new club had no right to it until 2018. No picture of its own crest of that season exists.
- FK Kumanovo shows its 1924 roundel, not GFK Kumanovo's tower shield of 2023: the shield's
  lettering names the club as it was called only later.

**Known limits.**

- The merge cannot see when a picture was first seen. A crest first seen only in the summer
  before its first season (the reach-back rule above) still reaches back to the undated seasons
  before it, unless the research or the merge's tables say otherwise. The alternative, with
  every club shown a crest, is today's crest, which is later still.
- The never-scan counts any period crest as dated and any shipped era as covering its year.
  It skipped 893 shipped eras that link a season straight to a crest of today (683 ids, 2,927
  club-seasons; the map commits' twin links) and 1,949 period crests that are a crest of today
  saved under the undated rule. The merge's second rule above reached 90 of those seasons.
- Shipped and not changed: Gloria Buzău's period crest of 2009 is FC Buzău's logo of 2021, a
  later club's. Maribor's 1994/95 shows today's crest (undated). Bylis' 2002/03-2007/08 show
  today's (an owl pennant, no picture). Sporting Gijón's 2012/13-2014/15 show today's crest
  between seasons that show the crest of 1997. Leganés' 2024/25 shows the S.A.D. lettering of
  2017-2020 between seasons that show today's.

**In all.** Round 6 added 694 period crests (466 from Wikipedia, 144 from Commons, 84 from
archived copies; 506 non-free logos under their wiki's terms, 118 in the public domain, 36
under Creative Commons, 34 below the threshold of originality or under trademark only). It
dropped 5 that no season wears any longer, giving 4,342. 5,763 clubs now have eras, from
4,310. With the basketball, rugby league, baseball and women's football crests other sessions
added on 11 December, the registry held 4,466 crests for 5,846 clubs when round 6 was merged.
One picture
changed under its key: Shakhtar's emblem of 1989-1997 replaced today's crest as
`f-shakhtyor.1995`.

Football club appearances without a crest went from 1,420 to 1,472 (751 clubs): the 49 seasons of
the cut clubs with no picture of their own, which had worn another club's crest, and SV Wüstenrot
Salzburg's 2001/02-2003/04, which had worn Red Bull Salzburg's crest of today. No source pictures
the crest of the Wüstenrot years.

**Not yet researched.** The never-scan now finds 1,862 ids (7,177 club-seasons). 1,434 of them
(6,136) are on the 13 lists not yet read: Colombia, Ecuador, Bolivia, Peru, Paraguay and
Venezuela; Central America, the Caribbean, Canada and the United States; Iran, Algeria, Israel
and the rest of the Middle East and North Africa; Australia, China and the rest of Asia;
Belarus, Estonia, Georgia and the rest of eastern Europe; Nigeria, South Africa, Ghana and the
rest of Africa. The other 428 (1,041) show their monogram, as no crest of today pictures them.

### The WHA's clubs

The WHA's seven seasons, 1972/73 to 1978/79, came in on 11 December 2026 (hockey.md, "The WHA"),
with 23 club ids. The Nordiques' igloo was in the registry already. One researcher read the other
22 clubs' articles and logo files in English, German, French and Finnish Wikipedia
(`data-src/crest-eras/research/wha.json`). 21 period crests came of it, one for each club (the
Oilers' two ids share theirs):

- The Jets wore the World Hockey Association badge in 1972/73 (Finnish Wikipedia, "1972–1973"),
  then the roundel from 1973/74 to 1989/90. Sources differ on the roundel's first season.
  Finnish Wikipedia's copy cites the 1973/74 primary logo; English Wikipedia's "Starting in 1974"
  and German and French "1974–1990" could be either season. No source puts the badge on 1973/74,
  so the roundel's era, 1974/75 before, starts there.
- The Oilers' roundel of the WHA years is the design of today's in royal blue, where today's is
  navy. The 64 px rule would take them for one crest; the user chose the period one (12 December
  2026), so the Alberta Oilers of 1972/73 and the Edmonton Oilers of 1973/74 to 1978/79 wear it
  (`nhl-alberta-oilers.1973`, Finnish Wikipedia's "1972–1973" and "1973–1979"). Finnish
  Wikipedia's roundel of 1979-1986 is navy, as today's, so the NHL's Oilers keep today's crest to
  1995/96.
- The New England Whalers keep their green roundel for all seven seasons, as German and French
  Wikipedia date it (1972–1979). English Wikipedia says jerseys carried the harpoon W from 1974/75;
  French Wikipedia calls it an alternate logo.
- The Fighting Saints' "S" of October to December 1972 is pictured nowhere; their little saint was
  the logo from 1 January 1973, and stands for 1972/73.
- The Jersey Knights' 20 games as the Golden Blades, under a skate logo, are not apart in the
  seasons: the Knights' logo stands for 1973/74.

Five pictures were saved on white paper and are cut (`background`): the Ottawa Nationals', the
Philadelphia Blazers', the Phoenix Roadrunners', the Fighting Saints' and the Chicago Cougars'.

### Baseball before 1960

The MLB seasons of 1901-59 (2026-12-11, [baseball.md](baseball.md#seasons-before-1960)) brought
37 club ids, most without a crest of their own. Two research passes, one per league, read them by
the round-3 rules, and the registry gained 68 period crests: 492 of the 944 club-seasons wear the
crest of their day, 37 today's, 324 the nearest picture and 91 a monogram. The Boston Braves'
Native American heads of 1912-52, the Milwaukee Braves' of 1953-59 and Cleveland's warbonnet patch
and Chief Wahoo of 1928-59 keep their monogram, as "Keep monograms" (15 November 2026) has it, so
`CARICATURES` in `scripts/club-crests.test.mjs` now runs from 1912, 1953 and 1928 for those
clubs. The Boston Beaneaters, Doves, Rustlers and Bees have no pictured emblem and their
franchise's nearest pictures are those heads, so they are `NO_PICTURE`. Cleveland's clubs of
1901-27, which wore only a C or the city's name, wear the block C of 2019. Thirteen of the pictures
were saved on white paper and are cut out of it ([Cutouts](#cutouts)): the plain letters (the Orioles'
O of 1901, the Pirates' Ps of 1915, 1923 and 1933, the Cardinals' StL of 1901) with their counters
(`clear` `enclosed`), the Pirates' PBC of 1908 and blackletter P of 1922 keeping the white drawn
inside their letters. Seven pictures found
only in the Wayback Machine (the Pirates', Red Sox', Cardinals', Phillies' and Blue Jays') wait
for a fetch.

## Checks

`scripts/club-crests.test.mjs`, on the census (`scripts/lib/crest-census.mjs`): every club
of every map, season and sport resolves to a crest the game ships, but the caricatures and
`NO_PICTURE` outside football and at most 1,420 football club appearances; no monogram era
outside the caricatures and `NO_PICTURE`; no club-season wears the crest of another country's
club of today (`d<country>-…`) or a crest that clubs of two countries wear, but Serbia's
Montenegrin clubs; no two clubs of a country's map of today drawn from one file, but FM 26's two
Delhi FCs (round 5); an id names one country's club in a season year, and a namesake's eras
each name a country and cover none of another country's seasons; the five clubs above by name;
twins remembered by season (Uruguay's and Portugal's Nacional).

`scripts/period-marks.test.mjs`: the tables (every flag period in order and
vendored, every name of the day's flag vendored, every crest era's file shipped, a
source row for each period crest); the cutoff rule; a team under its own flag
flying the flag of the day while a federation keeps its own; tennis 1975
(Czechoslovakia, the Soviet Union, Yugoslavia, West Germany), 1992 (the CIS) and
1993 (Russia, Czechia); football 1996/97 to 2005/06 (FR Yugoslavia, then Serbia and
Montenegro); rugby league's 1998 to 2007 (every club of each season under a crest
the game ships, era names and gone clubs too; the logos of the day and the first
round's two corrections by name); rugby league's 1960
to 1997, the ARL's and Super League's 1997 both (every club under a crest the game
ships but the seasons listed to show the monogram; the logos of the day by name); the
EuroLeague's 2000/01 to 2025/26 (every club of each season under a crest the game ships,
except the 43 club-seasons named with their code; Ülkerspor, Real Madrid's plain crest,
Valencia's and Efes's last seasons, football Barcelona's F.C.B. crest of 1993/94 to
2001/02 and others by name); round 3's flags (each new flag of the day in the seasons
that field the nation, Egypt's, Puerto Rico's and Russia's in real seasons' teams) and
teams under another flag (Chinese Taipei's Olympic flag today and its football flag of
1996/97, RTF in tennis's 2021); round 3's crests in every sport by name, the retired
caricatures as monograms and the crests of today read from file pages; and TeamMark and
SquadFlag drawing the crest of the season on screen. `scripts/historic-maps.test.mjs`
checks every name of the day sourced, Chinese Taipei's and RTF's among them.
`npm run test:flag-symbols` runs `build-historic-flags --check`.

`scripts/crest-cutout.test.mjs`: the cut on drawn pictures (the box cleared from the edges
and the crest's own white kept; a point's area, 'enclosed' and `keep`; a transparent
surround cut by points alone; an un-mixed edge and the white beside it; a frame, a box of
another colour and a corner of a third; specks and faint islands; the areas listed for
points); every record's cut sound, and a `cuts` record only for a club's own crest file of
today that no `pages` record names.

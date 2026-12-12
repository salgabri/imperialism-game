# Earlier maps

Added 2026-11-10, when the user asked that "over time the maps are historically correct (example west vs east
germany)". A season of another day plays the world map as it stood then, and its nations under the names they played
under.

## East Germany

East Germany (the German Democratic Republic, 7 October 1949 to 3 October 1990) had no shape on the map: a season before
reunification played West Germany on the whole of Germany, and East Germany fielded no team (decided 2026-11-09, before
this request). Now every season ending in 1990 or before has it.

**The border.** `scripts/lib/historic-shapes.mjs` reads the inner German border off Natural Earth 1:10m admin-1
(v5.1.2, public domain, the file `scripts/build-home-nations.mjs` already pins for the home nations): the line the six
eastern states (Mecklenburg-Vorpommern, Brandenburg, Berlin, Saxony-Anhalt, Thuringia, Saxony) share with the western
ones, one line of 1,384 edges from the Baltic at Priwall (10.906°E, 53.961°N) to the tripoint with Czechoslovakia near
Prex (12.101°E, 50.314°N). The build walks it out from its middle to each atlas's coarser outline: where Natural
Earth's end lies inside that outline, the border goes on to the nearest point of the arc that end belongs on (the
Baltic coast, the border with Czechia). It is simplified to the outline's own detail (a quarter of the mean segment),
put on the atlas's grid, and checked to touch the outline only at its ends. On the 110m rules map East Germany is one
polygon (16 border points); on the 50m display map its mainland, Rügen and its share of Usedom, while Fehmarn, Sylt and
Föhr stay West German.

- Berlin is a point at the map's scale, so East Germany holds it whole. West Berlin, West German in practice, is not
  drawn.
- Amt Neuhaus, east of the Elbe, was East Germany's and joined Lower Saxony in 1993. Natural Earth follows today's
  border there, a few kilometres from the river; at the map's scale the difference does not survive simplification.

**Today's map untouched.** Both atlases keep today's shapes in `countries` as they were. The historic shapes go into a
GeometryCollection of their own, `historic`: West Germany (276), East Germany (278) and Czechoslovakia (203), each with
`properties.through` 1990. Their new arcs (the border, and the Baltic coast and the Czech border each read in two
pieces at the border's ends) are appended after every arc of today's map, so today's decode reads exactly the arcs it
always did (`scripts/historic-maps.test.mjs` checks every other shape decodes point for point). Czechoslovakia's copy
is today's Czechia read with its border arc in two pieces, so it still shares that border, and so its adjacency, with
both Germanys. The atlases grew by 0.8 KB (110m) and 2.6 KB (50m). `npm run build:home-nations -- --check` rebuilds both
byte for byte.

**The map of a year.** `src/engine/historicMap.js`: `atlasOfYear(atlas, year)` is the atlas itself when no historic shape
stands in that year (today's season has no year), else one copy per era whose `countries` read each standing historic
shape in place of today's of its id, and a new id after it. `capitalsOfYear` anchors West Germany on Bonn while East
Germany stands (East Berlin is East Germany's, `CAPITALS['278']`). The app keeps the rules atlas from boot and decodes an
era's world geometry the first time a setup or campaign of that year needs it (`App.worldGeometry`), and `useGeometry`
takes the year: the setup map, the opening, a launch and a restore all play the map of `mapYearOf(settings)`
(`src/app/shared.js`: the season's end year, or null for today's).

| Map | Seasons | Germany |
| --- | --- | --- |
| Up to 1990 | every season ending in 1990 or before: football to 1989/90, tennis to 1990, ice hockey to 1989/90, baseball to 1990 | West Germany (276, anchored on Bonn) and East Germany (278, East Berlin) |
| Today's | every later season and the built-in ones | Germany (276, Berlin) |

**The nation.** `NATIONS['278']` is East Germany (GDR, UEFA), a nation of the map's earlier years (`HISTORIC_NATIONS`,
last year `HISTORIC_THROUGH['278'] = 1990`). Its flag is Wikimedia Commons' "Flag of East Germany.svg" (revision
1291263799; public domain: an official work, section 5 of the German Copyright Act, as the file page states), redrawn
on the game's 4:3 canvas by `scripts/build-historic-flags.mjs` (whose recipe now draws out the file's `<use>`
references and measures arcs and rectangles), with its hammer and compass kept upright on the map
(`src/data/flagSymbols.js`). On the political map it takes its flag's gold, chosen against its neighbours on the map of
1990 (`scripts/build-nation-colours.mjs`), nobody else's colour changing. Its team colour is the blue of its first
colours (East Germany national football team, Wikipedia, revision 1377070853).

**Who fields it.** A season lists East Germany only when its source rates its players, and the loader refuses one after
1990; `fieldedNations` fields it only in a season of its years. So:

| Season | East Germany |
| --- | --- |
| Football 1973/74 (computed World Cup) | its 1974 finalists: Croy; Bransch, Weise, Kische, Kurbjuweit; Sparwasser, Irmscher, Pommerenke, Lauck; Streich, Hoffmann (strength 80) |
| Football 1989/90 (Simon Treanor's database) | the 1,431 rated 'Germany' players of the 67 East German clubs (`noNationAt.playsFor`): Bräutigam; Rohde, Reich, Böger; Sammer, Doll, Ernst, Scholz, Steinmann; Thom, Kirsten (69) |
| Football 1962/63 to 1988/89 between the World Cups (computed national teams, added 2026-11-13) | its Wikidata players of each season ([football-years.md](football-years.md#computed-national-team-seasons)): in 1975/76 Croy; Weise, Bransch, Kische, Dörner; Lauck, Sparwasser, Weber; Riediger, Hoffmann, Streich (80) |
| The other computed World Cups to 1989/90 | no team: not a finalist; its land neutral |
| Tennis and women's tennis to 1990 | no team: it never played the Davis Cup or the Fed Cup; its land neutral, or to 1945 Germany's where Germany fields a team (tennis 1927–1939: [The cup's states of 1923–1959](#the-cups-states-of-19231959)) |
| Ice hockey and baseball to 1990 | no team: no NHL or MLB player was born there before; its land neutral |
| Rugby union 1905/06 to 1989/90 (computed from World Rugby's Tests, [rugby-union-history.md](rugby-union-history.md)) | its side in the seasons its Tests pass the field rule (1959/60, 1961/62 to 1963/64); else its land neutral, or to 1944/45 Germany's where Germany fields (1926/27, 1927/28, 1933/34 to 1935/36) |
| Everything later | not on the map |

The 1989/90 database files East Germans as 'Germany', so the club rule decides (`scripts/lib/east-german-clubs.mjs`):
an East German playing in the West counts as West German (Andreas Thom joined Leverkusen in December 1989; the
database still has him at Dynamo Berlin, so he plays for East Germany).

**Saves and seeds.** Nothing of today's map changed, so every campaign of today's season, and every seed, replays as
before. A campaign of a season to 1990 saved before this change has no owner for East Germany: it loads with its land
neutral, as the Pacific islands did, and West Germany keeps what it held of the west. The 1974 and 1989/90 season files
changed (new versions), so their earlier challenge links and saves play the new files' teams from the save's own
packed players, as any season update does.

## South Vietnam

South Vietnam (the Republic of Vietnam, to the fall of Saigon on 30 April 1975; South Vietnam, Wikipedia, revision
1384578494) played the Davis Cup as Vietnam, and the tennis seasons of 1964 and 1965 field its team (Hoang Duc Luu, Van
Bay). It held the whole of Vietnam's shape, under today's name and flag. Now every season ending in 1975 or before cuts
Vietnam the same way as Germany, along the line Natural Earth's provinces of Quảng Trị and southwards share with Quảng
Bình, from the South China Sea (107.007°E, 17.162°N) to the tripoint with Laos (106.534°E, 16.951°N). The 1954
demarcation line followed the Bến Hải river a few kilometres south of it (Vĩnh Linh, between the two, was North
Vietnam's); at the map's scale they are one line. Vietnam (704) keeps its id for the north, today's state's predecessor,
anchored on Hanoi; South Vietnam (RVN) is a nation of the map's earlier years (`HISTORIC_THROUGH.RVN = 1975`), anchored on
Saigon, under its Commons flag (public domain, PD-ineligible), yellow on the political map. Its IOC code of the day is
VNM. Laos's copy reads its border arc with Vietnam in two pieces, so it borders both.

The tennis builder plays a 'VIE' cup player of 1975 or before for South Vietnam (`nations.dayNations` in
`scripts/data/tennis-seasons.json`; the Democratic Republic of Vietnam played neither cup): only `tennis-1964` and
`tennis-1965` change, Vietnam's land in them neutral. No other season fields either Vietnam.

| Map | Seasons | Vietnam |
| --- | --- | --- |
| Up to 1975 | every season ending in 1975 or before | Vietnam (704: the north, Hanoi) and South Vietnam (RVN: Saigon) |
| From 1976 | every later season | Vietnam (704) |

## The cup's states of 1923–1959

The men's tennis seasons reach back to 1923 since 2026-12-11 ([tennis.md](tennis.md#19231959)) and play the states of
their day on the map of 1990 and before, by the tennis builder's rules (`nations.territory` and `nations.barred` in
`scripts/data/tennis-seasons.json`, each with the Wikipedia revision it rests on), no new shapes drawn:

| Years | Holder | Holds | Why |
| --- | --- | --- | --- |
| to 1945 | Germany (276) | East Germany's land (278) | Germany before its division |
| 1938–1945 | Germany | Austria (040), barred in those years | the Anschluss |
| to 1946 | India (356) | Pakistan (586), Bangladesh (050) | British India before the Partition |
| to 1936 | India | Burma (104) | Burma a province of British India |
| 1947–1970 | Pakistan | Bangladesh | East Pakistan |

A holder takes its land only in a season it fields a team, as with the federations: Germany 1927–1939, India in the
seasons it fields; Pakistan fields no side before 1971, so Bangladesh's land stays neutral then. Czechoslovakia is
barred 1939–1945 (the German occupation), and Germany plays as itself, West Germany only from 1949, under today's
flag: the game shows no flag of the Nazi state. The Soviet Union holds the other republics only from 1940, so the
Estonians of 1934 are Estonia's.

Rugby union's seasons from 1905/06 ([rugby-union-history.md](rugby-union-history.md#before-196061)) use the first row
alone (`UNDIVIDED` in `scripts/lib/rugby-union-seasons.mjs`): Germany, the only one of these holders to field a side
before 1946, holds East Germany's land in the seasons it fields, under the same names and flags.

## Crimea

Added 2026-12-04, when the user found Torpedo Moscow's land reaching over Crimea on an earlier season's Europe map:
"you are giving crimea to russia pre war acquisition". The drawn map (`public/countries-50m.json`, world-atlas 2.0.2)
follows Natural Earth's line of control, which puts Crimea in Russia's shape (643) in every year, so every club map
built from it gave Crimea to Russia's clubs, and Ukraine's season maps cut it out as Russia's (Tavria Simferopol
started in Mykolaiv). The rules map (`public/world-110m.v1.json`) already drew Crimea as Ukraine's.

Crimea was the Ukrainian SSR's from 1954, before the game's first season, and Ukraine's until Russia annexed it in
March 2014. Now every season ending in 2014 or before plays it as Ukraine's: football to 2013/14, which Crimea's clubs
(Tavria Simferopol, FC Sevastopol) finished in the Ukrainian Premier League, basketball to 2013/14, and every
calendar season to 2014, begun before the annexation. Today's map and every season from 2014/15 keep Natural Earth's
line.

**The shapes.** No border is drawn: `HISTORIC_TRANSFERS` in `scripts/lib/historic-shapes.mjs` names the land, its
holder (Russia, 643), its receiver (Ukraine, 804), the last year (2014) and three places on it (Simferopol, Sevastopol,
Kerch). `addHistoricTransfer` moves every polygon of the holder holding one of the places into the receiver, joined
along the arcs the two shapes share (the Isthmus of Perekop): the 50m map moves one polygon. Both copies go into
`historic` with `properties.through` 2014 and read only arcs the atlas already has (the 50m map grew by 1.1 KB). The
110m map already holds Crimea in Ukraine, so it gets unchanged copies of both (0.4 KB): its era still changes in
2014, with the drawn map's, as the app decodes a new world geometry when the rules map's era changes. No nation, capital,
name or colour changes. The eras: up to 1975 every historic shape, 1976 to 1990 the Germanys, Czechoslovakia and the
2014 pair, 1991 to 2014 the pair only, and from 2015 today's map.

| Map | Seasons | Crimea |
| --- | --- | --- |
| Up to 2014 | every season ending in 2014 or before: football and basketball to 2013/14, the calendar years to 2014 | Ukraine's (804) |
| Today's | every later season and the built-in ones | Russia's (643), as Natural Earth draws it |

**Club maps.** A map built on the world map takes the shapes of its season's year:

- The Europe maps (`scripts/build-europe-maps.mjs`): football's Top 124 and Elite 32 of the seasons to 2013/14 and
  the EuroLeague's to 2013/14, 52 maps, were rebuilt on the map of their year (50 changed; 2006/07's two have no
  Russian or Ukrainian club). Russia's clubs hold European Russia without Crimea; a Ukrainian club holds it (Dynamo
  Kyiv in 1993/94, where Torpedo Moscow held it, Dnipro in 2003/04), or, where no Ukrainian club plays, it lies
  beneath the map as Ukraine's. A map serves seasons of one era only (the build refuses one whose seasons straddle
  2014).
- The season country maps (`scripts/build-season-countries.mjs`): land the world map gives to another country is cut
  by the world map of the season's year (`createBoundarySource().unitsFor(nation, n, year)`), so Ukraine's 13 maps of
  1994/95 to 2013/14 hold Crimea again. Tavria Simferopol starts at its ground in Simferopol and FC Sevastopol (2012/13
  and 2013/14) in Sevastopol; 2001/02 and 2010/11 field no Crimean club, so the nearest club (Kryvbas) holds it.
  Russia's maps were already without Crimea (no Russian boundary layer holds it) and rebuild byte for byte, as do
  their neighbours'.
- In the app a country or Europe map draws the land around it from the map of its year (`domesticMapYear` in
  `src/app/shared.js`), so Crimea beneath an earlier map is Ukraine's land, not Russia's.

The frozen Europe maps (`replacedBy`: the seven leagues' and the ratings' fields of before the earlier seasons came
from all of Europe) are never rebuilt, for the campaigns saved on them, and keep Crimea in Russia's land. A campaign
saved on a rebuilt map resumes on its new build, moved club by club as after any rebuild (`fitDomesticCampaign`).

**Crimea's clubs after the annexation.** Ukraine's map of 2014/15 (`804y2015`) takes its clubs from the CM 01/02
update's database of that season, which still files two clubs founded in Crimea in 2014 under Ukraine: SKChF
Sevastopol and TSK Simferopol. They played in Russia's third tier and then in Crimea's own league, never in Ukraine's,
and stood on a Ukraine without Crimea (SKChF's ground outside its land, TSK starting at Kryvyi Rih). At the user's
word ("drop the Crimean clubs from Ukraine's 2014/15 map", the same day) they leave it: `NOT_IN_LEAGUE` in
`scripts/lib/season-country-clubs.mjs` keeps the clubs it names off their country's maps from the season it names, and
the map holds Ukraine's other 13 clubs, each with the id it had. A campaign saved on that map with the two no longer
resumes (`fitDomesticCampaign`: two of its clubs are not on the updated map); the save is kept.

## Names of the day

A season plays a nation under the name, code and flag of its day (`src/data/namesOfTheDay.js`), as football's seasons of
1961/62 to 1995/96 already did from their own files (`identities`, which win). The holder keeps its land's own name
("Ukraine, held by Soviet Union").

| Name of the day | Shape | Years | Sports |
| --- | --- | --- | --- |
| Czechoslovakia (TCH) | Czechia | to 1992 | tennis, women's tennis, ice hockey |
| Soviet Union (URS) | Russia | to 1991 | tennis, women's tennis, ice hockey |
| CIS | Russia | 1992 | tennis, women's tennis, ice hockey |
| Yugoslavia (YUG) | Serbia | 1946–1991 | tennis, women's tennis, ice hockey |
| West Germany (FRG) | Germany | 1949–1990 | tennis, women's tennis, ice hockey |
| United Arab Republic (UAR) | Egypt | 1958–1971 | tennis, women's tennis |
| Yugoslavia (YUG), the Kingdom's flag without the star | Serbia | to 1945 | tennis |
| FR Yugoslavia (YUG) | Serbia | 1992–2002 | tennis, women's tennis, ice hockey, football |
| Serbia and Montenegro (SCG) | Serbia | 2003–2006 | tennis, women's tennis, ice hockey, football |
| Swaziland | Eswatini | to 2017 | every sport |
| Macedonia | North Macedonia | to 2018 | every sport |

Tennis's seasons already fielded these federations' players as one team and gave them their members' land (its nations
of the day, [tennis.md](tennis.md#nations-of-the-day)); only the names and flags were today's. Ice hockey's earlier
seasons do the same since 2026-11-13 (`FEDERATIONS` in `scripts/lib/nhl-seasons.mjs`, held to tennis's table): an NHL
player born in Slovakia plays for Czechoslovakia to 1991/92, one born in another Soviet republic for the Soviet Union to
1990/91 and the CIS in 1991/92, and the federation holds its members' land where it fields a real side, so the 1980s'
seasons field Czechoslovakia and 1989/90 and 1990/91 the Soviet Union ([hockey.md](hockey.md), "Federations of the day"). Football's seasons from
1996/97 hold Montenegro in Serbia's empire, as FR Yugoslavia did. Football's to 1995/96 carry their federations of the day
in their own files, the United Arab Republic among them since 2026-11-14 (Egypt holding Syria in 1960/61, alone to 1970/71:
[football-years.md](football-years.md#federations-of-the-day-196061-to-199596)), so the table lists it for tennis only.
The South Vietnam and United Arab Republic flags are
new (Commons, public domain: PD-ineligible and PD-Egypt), redrawn as the others.

## Known gaps

- **Yemen** was divided until May 1990 (North and South Yemen). No season fields either, so its land is neutral either
  way, and the map keeps one Yemen. Vietnam (704) keeps its name for the north up to 1975: a land keeps its name.
- **Rhodesia** (to 1979) plays as Zimbabwe in the tennis seasons that field it (1963, 1964, 1975, 1978, 1979; women's
  1971, 1972): the Commons drawing of its 1968 flag is 580 KB, too large to ship.
- **Macedonia's flag** of 1992 to 1995 (the Vergina sun): its Commons page offers it under a mix of licences, so
  1993/94 and 1994/95 fly today's.
- Colonies stay neutral, as before: the map has no colonial empires (British India's land in the tennis seasons to 1946
  is India's team's, above).
- **Germany's capital** in the tennis seasons before 1946 is Bonn, the anchor of the map of 1990 and before; East
  Berlin's shape is Germany's land in those seasons.
- **Crimea from 2014/15** keeps Natural Earth's line of control on the drawn map (Russia's), while the 110m rules map
  holds it in Ukraine, as both atlases always did.

## Checks

`scripts/historic-maps.test.mjs`: today's map is the atlas itself, the historic arcs come after today's, the map of 1990
(adjacency, every other shape point for point, Czechoslovakia's outline, the capitals), East Germany's nation, flag,
colour and seasons, the loader's refusal after 1990, `mapYearOf`, Crimea's holder by year on both atlases (every other
shape of 2014 point for point), and the names of the day by sport and year. `scripts/domestic-seasons.test.mjs` checks
that no Europe or season country map of a season to 2013/14 gives Crimea to a Russian club and that Ukraine's hold it,
with Tavria Simferopol and FC Sevastopol starting at their grounds, and that no map from the season `NOT_IN_LEAGUE`
names holds the clubs it names.
`scripts/campaign-reachability.test.mjs` plays the map of 1974 with every nation and probes East and West Germany alone
against the world; `scripts/geography.test.mjs` checks every capital, Bonn and East Berlin included, lies in its own land
on both maps. `npm run build:home-nations -- --check`, `build:historic-flags -- --check`, `build:flag-symbols -- --check`,
`build:world-cup-seasons -- --check` and `build:retro-seasons -- --check` rebuild everything byte for byte.
`scripts/hockey-computed.test.mjs` holds ice hockey's federations of the day to tennis's and checks who plays for them.

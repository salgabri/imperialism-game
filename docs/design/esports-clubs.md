# Esports clubs

Status: the shared part (maps, homes, season files, setup) implemented 2026-12-11 with Counter-Strike's clubs; Rocket
League's, Valorant's and League of Legends' clubs follow from their own builds on the same rules.

The four esports (Rocket League, Counter-Strike, Valorant, League of Legends) fielded nations only. The player asked
(2026-12-11) for their history of clubs and national teams "as much as possible, while not adding pointless small teams".
Their clubs are the orgs (Natus Vincere, Fnatic, T1), each season's strongest that played its top tier.

## The rules every esport shares

- **A club is its org.** One id across its renames, `<prefix>-<org slug>` (`cs-natus-vincere`, `lol-t1`; prefixes in
  src/data/esportsClubMaps.js), with the name of its day in each season. Each sport's build folds its sources' team names
  into orgs.
- **Its home is its org's base**, its headquarters, not its players' passports, which already make the nations: FaZe
  stands in Los Angeles with a European five, Falcons in Riyadh. A rule by the roster's passports would move a
  multinational club from country to country year by year. Where a source places one game's team elsewhere (an org whose
  Valorant team plays in another league), its line in the homes file says so for that sport (`bySport`), by years where
  the team moved.
- **Homes** are one file for all four, scripts/data/esports-org-homes.json, one line per org, keys in order, each naming
  its source: `{ name, country, city, home: [lon, lat], source, bySport? }`. `country` is the game's nation id, or one of
  the world shapes no nation plays on but a club may stand on (Singapore, Hong Kong, Macao: scripts/lib/esports-homes.mjs
  `CLUB_ONLY_SHAPES`). `homeOf(homes, org, sport, year)` reads it. Each sport writes the lines of its own orgs; two
  branches that both add lines may conflict where their keys sit side by side: the merge takes both sides' lines, main's
  line for an org both name, and the sports' maps are rebuilt.
- **Its colour is its org's**, the same in every esport: the brand colour its line names (`col`, `'oklch(L C H)'`), else
  one from its slug, spread around the hue wheel as every other sport's crestless clubs are (`colourOf(homes, org)`).
- **Its code** is three capitals, unique in its season: the strongest club keeps the scoreboard's short name (a 3-letter
  template), the others take their name's letters (scripts/lib/liquipedia-clubs.mjs `seasonCodes`).
- **A season's clubs** are the strongest that played its top tier that year, about 32, each sport choosing its own count
  and floor, so a thin early year holds fewer. Each club fields the five who played most for it, then up to two more.
  Clubs play exactly as the sport's nations do (the same rulebook and the same season's rules).
- **Where they are listed:** the built-in season's clubs in src/data/clubs.`<sport>`.js (strongest first), an earlier
  season's in its file's `clubs`, beside its nations. A season has clubs exactly when its listing names their map (`map`,
  `esportsMapId(sport, year)`): `setHasClubs` reads the listing (`clubsListed` in src/engine/footballSets.js), so a sport
  can add clubs to some seasons and not others.

## The maps

scripts/build-esports-maps.mjs draws one world map per season with clubs, and one for the built-in season:
`cs` and `cs2019`, `rl`, `val`, `lol`… It is the Europe maps' builder (scripts/build-europe-maps.mjs `buildMap`) on the
whole world: every club holds land only in its home country; a country's only club holds all of it; several split it
along its administrative borders (scripts/lib/admin-levels.mjs, which names each country's levels: Europe's, and beyond it
each country two clubs of one season have shared so far, the United States to Australia; a new one stops the build with
"Clubs share <id>, which has no levels in COUNTRIES" until it is added, with its test's list); a country with no
club is not on the map and stays grey beneath it. A map whose land runs from the Americas to Asia or Australia is centred
on the narrowest arc that holds it (build-europe-maps.mjs `centreOf`), so no club's land crosses the far meridian.
Two orgs standing at one point (two of a city, or a city and a capital stand-in) start 0.35 km apart about it
(`apartGrounds`, `spreadGrounds`), so the partition fans them as two clubs of one city: split as one team, its land
half a country cut about the ground on a coarse grid, one of them could lose its ground to the 1:50m coast (Stockholm's
islands, NiP and GODSENT, 2021); the pair is turned so the line between their sectors splits the country's land
evenly (`groundTurn`: Istanbul's two had been split along its meridian, one keeping Thrace). An org on its own
within 30 km of two or more at one point joins them for the split (`joinCrowds`), then takes the share holding its own
ground (`ownGrounds`): fanned out from them, it took a sector of the country and left them thin wedges (Cloud9 at Santa
Monica beside Los Angeles' clubs). Three or more at one point are split both ways, as one team evenly on the grid about
it and fanned on a circle, and the build keeps the better: every ground held, then the most land for the country's
smallest club (`crowdScore`). Neither wins everywhere: on the grid NiP's few km² by Stockholm's ground (2015) were an
island the map drops, and two of Washington's three orgs with no recorded base (2009) got 45 and 83 km²; on a circle
Washington's four of 2011 left Ultimax 44 km². A country's split that still leaves a club under a tenth of the
country's land per club is tried again each way with land across up to 3.5 km of water a neighbour's (`rescueSplit`,
the partition's `waterKm`), and kept only where its smallest club holds more, every ground held: the partition links
a city's straits only between landmasses, and Çanakkale's province, on both shores of the Dardanelles, makes Thrace and
Anatolia one, so Istanbul's clubs were not linked across the Bosphorus and the one that went round by Gallipoli took
Anatolia, the other keeping Thrace (FUT, 24,000 km² of Turkey's 780,000 on Counter-Strike's built-in map). Across its
straits the pair hold 514,000 and 265,000 km². Shanghai's LPL crowd it barely helps (League of Legends' Known limits):
China's units are its prefectures, Shanghai one of them, and with Suzhou's team 85 km off one of the crowd takes the way
inland whichever way it is split, the rest keeping a few hundred to a few thousand km² of the city (2020, all four
ways: smallest 69 to 163 km²); only 2021's split changes, its seven holding 125,000 km² rather than 41,000. A ground the
1:50m outline passes as sea (Stockholm's centre, 0.8 km out; Copenhagen's) starts 0.4 km inside its nearest coast
(`onshore`), so the clubs about it share land the outline keeps; the ground check still reads the real point, a shared
ground within 2 km. Russia's clubs hold European Russia, as on the Europe maps. The maps are indexed in
src/data/esportsMaps.js, which the game reads beside src/data/clubMaps.js: a sport's built-in map is its `clubMapOf`, an
earlier season's its listing's `map`.

Run `node scripts/build-esports-maps.mjs --only=<sport>` after a sport's clubs change; `--check` rebuilds offline and
compares byte for byte (it needs the boundary cache, data-src/boundaries).

// The names, codes and flags nations played under in a season of another day (docs/design/historic-maps.md, "Names of
// the day"), for the seasons whose files name none of their own. A season's file may carry its own (`identities`: men's
// football from 1961/62 to 1995/96, written by its builders from src/data/footballFederations.js), and those win.
//
// Each entry plays a holder shape under its name, code and flag from season-end year `from` to `through` (either open)
// in the sports it lists (every sport where it lists none). A sport lists a federation of the day only where its
// seasons already field the federation's players as one team and give it its members' land (tennis's nations of the
// day, docs/design/tennis.md; ice hockey's earlier seasons, scripts/lib/nhl-seasons.mjs FEDERATIONS; basketball's national
// teams of the earlier seasons, scripts/lib/fiba-seasons.mjs; rugby union's, scripts/lib/rugby-union-seasons.mjs
// FEDERATIONS; women's football's squad seasons, scripts/lib/womens-squad-seasons.mjs; football's from 1996/97, whose
// seasons hold Montenegro in Serbia's empire): the name is all that was missing. A plain renaming holds in every sport.
// The holder keeps its land's own name ("Ukraine, held by Soviet Union"); the team, its map label, its flag and the
// chronicle play under the name of the day.

const TENNIS = Object.freeze(['tennis', 'womens-tennis']);
// The sports whose seasons play the federations of the day: tennis's, ice hockey's, basketball's, rugby union's and women's
// football's (its squad seasons from 1983/84, whose territory is footballFederations.js's).
const FEDERATIONS = Object.freeze([...TENNIS, 'hockey', 'basketball', 'rugby-union', 'womens-football']);

export const NAMES_OF_THE_DAY = Object.freeze([
  // The federations of the day (docs/design/tennis.md "Nations of the day", the table of tennis's seasons' builder,
  // scripts/lib/tennis-seasons.mjs, which ice hockey's follows): the Davis Cup's and the Fed Cup's teams of their years,
  // and the NHL's players by the state they were born in then.
  { shape: '203', name: 'Czechoslovakia', code: 'TCH', flagId: '203', through: 1992, sports: FEDERATIONS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1383702424' },
  { shape: '643', name: 'Soviet Union', code: 'URS', flagId: 'URS', through: 1991, sports: FEDERATIONS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384615907' },
  { shape: '643', name: 'CIS', code: 'CIS', flagId: 'CIS', from: 1992, through: 1992, sports: FEDERATIONS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384484443' },
  // The Kingdom of Yugoslavia (the men's Davis Cup from 1927) flew the plain blue, white and red, FR Yugoslavia's later
  // (Flag of Yugoslavia, revision 1389423313: the star was added by the Partisans in the war); the star from 1946.
  { shape: '688', name: 'Yugoslavia', code: 'YUG', flagId: 'FRY', through: 1945, sports: TENNIS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1389423313' },
  { shape: '688', name: 'Yugoslavia', code: 'YUG', flagId: 'YUG', from: 1946, through: 1991, sports: FEDERATIONS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1383935133' },
  // West Germany from its founding in 1949 (the men's Davis Cup from 1951); Germany before it plays as itself.
  { shape: '276', name: 'West Germany', code: 'FRG', flagId: '276', from: 1949, through: 1990, sports: FEDERATIONS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384613198' },
  // Egypt played as the United Arab Republic from the union with Syria of 1 February 1958, kept its name and flag after
  // Syria left it in 1961, until it became the Arab Republic of Egypt on 11 September 1971 (United Arab Republic,
  // Wikipedia, revision 1381605934).
  { shape: '818', name: 'United Arab Republic', code: 'UAR', flagId: 'UAR', from: 1958, through: 1971, sports: TENNIS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1381605934' },
  // FR Yugoslavia (Serbia and Montenegro) from 1992, renamed Serbia and Montenegro on 4 February 2003, until Montenegro's
  // independence in June 2006 (Serbia and Montenegro, Wikipedia, revision 1384922977). Football's seasons to 1995/96
  // carry it themselves (footballFederations.js FRY); those from 1996/97 were built before identities.
  { shape: '688', name: 'FR Yugoslavia', code: 'YUG', flagId: 'FRY', from: 1992, through: 2002, sports: [...FEDERATIONS, 'football'],
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384922977' },
  { shape: '688', name: 'Serbia and Montenegro', code: 'SCG', flagId: 'FRY', from: 2003, through: 2006, sports: [...FEDERATIONS, 'football'],
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384922977' },
  // Renamings, in every sport: Swaziland became Eswatini on 19 April 2018 (Eswatini, Wikipedia, revision 1380745431),
  // before the end of the 2017/18 season, and Macedonia (FIFA's "FYR Macedonia") North Macedonia on 12 February 2019
  // (North Macedonia, Wikipedia, revision 1380023340). Their flags did not change then. Macedonia's flag of 1992 to 1995
  // (the Vergina sun) is not the game's: 1993/94 and 1994/95 fly today's.
  // Western Samoa became Samoa on 4 July 1997 (Samoa, Wikipedia, revision 1390203361), before the end of the 1996/97
  // season; its flag did not change.
  { shape: '882', name: 'Western Samoa', code: 'SAM', flagId: '882', through: 1996,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1390203361' },
  { shape: '748', name: 'Swaziland', code: 'SWZ', flagId: '748', through: 2017,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1380745431' },
  { shape: '807', name: 'Macedonia', code: 'MKD', flagId: '807', through: 2018,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1380023340' },
  // States of another name, in every sport, under their flags of the day (src/data/flagsOfTheDay.js, which a flag id of
  // the shape's own reads): Zaire from 27 October 1971 to 17 May 1997, for the seasons whose files do not name it
  // (football's from SWOS 94/95; football's to 1995/96 name it themselves); Rhodesia, then Zimbabwe Rhodesia from
  // 1 June 1979, until Zimbabwe on 18 April 1980 (the Davis Cup's and the Fed Cup's teams of those years).
  { shape: '180', name: 'Zaire', code: 'ZAI', flagId: 'ZAI', from: 1972, through: 1996,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1383080856' },
  { shape: '716', name: 'Rhodesia', code: 'RHO', flagId: '716', through: 1978,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1384455084' },
  { shape: '716', name: 'Zimbabwe Rhodesia', code: 'RHO', flagId: '716', from: 1979, through: 1979,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1381427191' },
  // Teams under a flag other than their state's (docs/design/period-marks.md, "Nations"). Chinese Taipei's teams have
  // flown the Chinese Taipei Olympic flag since 1981 (its flag in src/data/flags.js, every season); its football teams
  // flew the Chinese Taipei Football Association's flag, a ball-dotted taijitu, before 2006 (Chinese Taipei Olympic
  // flag, Wikipedia, revision 1367166095), its women's teams of the same association too.
  { shape: '158', name: 'Chinese Taipei', code: 'TPE', flagId: 'TPE-CTFA', through: 2005, sports: ['football', 'womens-football'],
    source: 'https://en.wikipedia.org/w/index.php?oldid=1367166095' },
  // Russia played the 2021 Davis Cup Finals and the 2020-21 Billie Jean King Cup Finals as RTF, the Russian Tennis
  // Federation, under its flag: the Court of Arbitration for Sport barred Russia's name and flag from December 2020
  // (2021 Davis Cup Finals, Wikipedia, revision 1382744310).
  { shape: '643', name: 'RTF', code: 'RTF', flagId: 'RTF', from: 2021, through: 2021, sports: TENNIS,
    source: 'https://en.wikipedia.org/w/index.php?oldid=1382744310' },
].map(entry => Object.freeze(entry)));

const inYears = (entry, year) => (entry.from ?? -Infinity) <= year && year <= (entry.through ?? Infinity);

/**
 * The names of the day of sport `sportId`'s season ending in `year` → `{ shape: { name, code, flagId } }` (empty for the
 * built-in season, which has no year).
 */
export function namesOfTheDay(sportId, year) {
  if (!Number.isInteger(year)) return {};
  return Object.fromEntries(NAMES_OF_THE_DAY.filter(entry => (!entry.sports || entry.sports.includes(sportId)) && inYears(entry, year))
    .map(({ shape, name, code, flagId }) => [shape, Object.freeze({ name, code, flagId })]));
}

// The American Basketball Association's league averages per regular season, 1967/68 to 1975/76, as
// src/data/nbaLeagueAverages.js gives the NBA's: `pace` is possessions per 48 minutes, `rating` points per 100
// possessions (ORtg) and `points` points a game, from Sumitro Datta's CC0 copy of Basketball-Reference, version 57 (Team
// Summaries.csv's ABA League Average pace and ORtg, Team Stats Per Game.csv's points), pinned in
// scripts/data/nba-seasons.json; npm run build:nba-seasons checks them. The ABA's clubs play each season at its pace and
// scoring rate (src/sports/basketball.js abaBasketballIn), its three-point line, which the NBA had not yet adopted,
// counted in its points per 100 possessions.
export const ABA_LEAGUE_AVERAGES = Object.freeze({
  '1967/68': Object.freeze({ pace: 107.0, rating: 101.3, points: 109.0 }),
  '1968/69': Object.freeze({ pace: 109.4, rating: 104.0, points: 114.8 }),
  '1969/70': Object.freeze({ pace: 109.2, rating: 102.7, points: 113.0 }),
  '1970/71': Object.freeze({ pace: 111.1, rating: 105.0, points: 117.5 }),
  '1971/72': Object.freeze({ pace: 111.9, rating: 100.6, points: 113.5 }),
  '1972/73': Object.freeze({ pace: 109.3, rating: 101.8, points: 111.6 }),
  '1973/74': Object.freeze({ pace: 102.6, rating: 103.0, points: 106.4 }),
  '1974/75': Object.freeze({ pace: 103.1, rating: 104.7, points: 108.8 }),
  '1975/76': Object.freeze({ pace: 106.9, rating: 104.1, points: 112.5 }),
});

// Football Imperialism — nation identity and squad building.
// Keyed by ISO-3166 numeric id (matches world-110m TopoJSON geometry ids). 'KOS' = Kosovo (-99 shape); 'SCO', 'WAL'
// and 'NIR' = the home nations (HOME_NATIONS below); '278' = East Germany (ISO 3166's code for it until 1990), a shape
// of the map's earlier years only (HISTORIC_NATIONS below).
//
// Squads come from the sport registry (src/sports), which supplies the roster
// data, lineup shape and match model. This file holds nation identity only.
import { flagOfTheDay } from './flagsOfTheDay.js';


// Map shapes that field no team of their own but belong to a nation that does.
// They are annexed and lost along with their parent, and fly the parent's flag,
// but do not get a capital marker or affect which region a theatre zooms to.
export const DEPENDENCIES = {
  '304': { of: '208', name: 'Greenland' }, // Kingdom of Denmark
};

// Football's home nations: England, Scotland, Wales and Northern Ireland each field a team, so the map cuts the
// United Kingdom (826, which is England) into four shapes (scripts/build-home-nations.mjs). These are the three cut
// from it. Saves and data sets from before the cut give their land to whoever holds England, and basketball, baseball,
// ice hockey and tennis, where Great Britain is one team, still play the United Kingdom as one (GREAT_BRITAIN below).
export const HOME_NATIONS = Object.freeze(['SCO', 'WAL', 'NIR']);

/**
 * The United Kingdom's team where its home nations play as one (FIBA, the World Baseball Classic, the IIHF, the Davis
 * Cup): Great Britain, under the Union Jack (flag id 'GBR' in src/data/flags.js). A sport plays it so through
 * `playsAs` (`{ '826': GREAT_BRITAIN }`), and its team keeps the id 826, so saves and the map are unchanged. Football's
 * 826 is England, a campaign saved before keeps the name it was saved with, and the land itself keeps its own names.
 */
export const GREAT_BRITAIN = Object.freeze({ name: 'Great Britain', code: 'GBR', flagId: 'GBR' });

/**
 * A nation's name, code and flag id in `sport` (a sport object; none for the nation's own): what the sport plays it
 * as (`sport.playsAs`: Great Britain, a season's names of the day), else its NATIONS entry → { name, code, flagId }, or
 * null for no nation. A team under its own shape's flag flies the one that shape flew in the season's year
 * (`sport.dataYear`, src/data/flagsOfTheDay.js: Spain under its eagle of 1977); a federation of the day (the Soviet
 * Union) and Great Britain keep their own.
 */
export function nationIdentity(id, sport) {
  const rec = NATIONS[id];
  if (!rec) return null;
  const as = sport?.playsAs?.[id];
  const flagId = (as?.flagId ?? id) === id ? flagOfTheDay(id, sport?.dataYear) ?? id : as.flagId;
  return { name: as?.name ?? rec[0], code: as?.code ?? rec[1], flagId };
}

// Tonga, Samoa and the Cook Islands: the 110m map has none of them, so scripts/build-home-nations.mjs adds the 50m
// map's outlines. Saves from before have no owner for them (neutral land), and football seasons built before list
// none of them: those seasons field no team of theirs.
export const PACIFIC_ISLANDS = Object.freeze(['776', '882', '184']);

// Nations the map has only in earlier years (src/engine/historicMap.js): East Germany (278), up to 1990, and South
// Vietnam (RVN), up to 1975. A season lists one only when its source rates players of its own (East Germany's 1974
// World Cup finalists and 1989/90 database players, South Vietnam's Davis Cup players of 1964 and 1965), and fields it
// only on the map of its years; every other season, built for today's map, lists none of them and fields no team of theirs.
export const HISTORIC_NATIONS = Object.freeze(['278', 'RVN']);
/**
 * The last season-end year each nation of HISTORIC_NATIONS is on the map: East Germany's is 1990 (reunification, 3
 * October 1990), South Vietnam's 1975 (the fall of Saigon, 30 April 1975).
 */
export const HISTORIC_THROUGH = Object.freeze({ '278': 1990, RVN: 1975 });

// Shapes drawn on the map that never belong to anyone (club seeding never deals them).
// Antarctica, Fr.S.Lands, Falklands, W.Sahara, N.Cyprus, Somaliland.
export const EXCLUDED_SHAPES = new Set(['010', '260', '238', '732', 'XCYN', 'XSOL']);

export const CONF_META = {
  UEFA:      { name: 'Europe (UEFA)',            baseStr: 63 },
  CONMEBOL:  { name: 'South America (CONMEBOL)', baseStr: 67 },
  CAF:       { name: 'Africa (CAF)',             baseStr: 59 },
  AFC:       { name: 'Asia (AFC)',               baseStr: 55 },
  CONCACAF:  { name: 'N. & C. America (CONCACAF)', baseStr: 57 },
  OFC:       { name: 'Oceania (OFC)',            baseStr: 48 },
};

// ---- Name pools by football culture ----
export const NAME_POOLS = {
  lat: { f: ['Santiago','Mateo','Nicolás','Diego','Juan','Emiliano','Thiago','Lucas','Gabriel','Franco','Iker','Álvaro'], l: ['García','Rodríguez','Fernández','López','Martínez','González','Romero','Herrera','Vargas','Castillo','Acosta','Molina'] },
  bra: { f: ['João','Pedro','Gustavo','Matheus','Rafael','Caio','Luiz','Felipe','Igor','Vitor','Éder','Renan'], l: ['Silva','Santos','Oliveira','Souza','Costa','Pereira','Almeida','Ribeiro','Carvalho','Moraes','Barbosa','Teixeira'] },
  fra: { f: ['Antoine','Lucas','Théo','Hugo','Enzo','Mathis','Léo','Nolan','Rayan','Maxime','Jules','Élie'], l: ['Dubois','Moreau','Lefèvre','Fontaine','Girard','Lambert','Mercier','Renard','Chevalier','Perrin','Roussel','Marchand'] },
  eng: { f: ['Harry','Jack','Oliver','George','Charlie','Callum','Mason','Reece','Jordan','Lewis','Tyler','Finley'], l: ['Walker','Turner','Robinson','Clarke','Wright','Bennett','Foster','Palmer','Shaw','Barnes','Hughes','Dawson'] },
  ger: { f: ['Lukas','Jonas','Felix','Maximilian','Leon','Niklas','Florian','Tim','Paul','Moritz','Jannik','Till'], l: ['Müller','Schmidt','Weber','Wagner','Becker','Hoffmann','Schulz','Keller','Braun','Vogel','Krüger','Lorenz'] },
  nor: { f: ['Emil','Oskar','Viktor','Anders','Mikkel','Elias','Axel','Henrik','Kasper','Jonas','Sverre','Nils'], l: ['Hansen','Johansson','Lindberg','Berg','Nielsen','Eriksen','Dahl','Holm','Nyström','Sørensen','Bakke','Lund'] },
  sla: { f: ['Aleksandar','Nikola','Marko','Luka','Andrej','Milan','Petar','Ivan','Dmytro','Pavlo','Matej','Bogdan'], l: ['Petrović','Kovačević','Jovanović','Novák','Horváth','Zieliński','Kowalski','Shevchuk','Bondar','Marić','Dvořák','Sokolov'] },
  ara: { f: ['Youssef','Omar','Karim','Ahmed','Mehdi','Sofiane','Bilal','Hamza','Rachid','Amine','Walid','Nassim'], l: ['Benali','El Amrani','Haddad','Mansour','Belhadj','Cherif','Bouzid','Saidi','Zerhouni','Khelifi','Attia','Farouk'] },
  per: { f: ['Reza','Sardar','Alireza','Mehdi','Saman','Milad','Kaveh','Omid','Payam','Arman'], l: ['Karimi','Ahmadi','Ghorbani','Moradi','Ebrahimi','Rashidi','Sadeghi','Norouzi','Hosseini','Rezaei'] },
  tur: { f: ['Emre','Cenk','Burak','Hakan','Arda','Kaan','Mert','Ozan','Yusuf','Berat'], l: ['Yılmaz','Kaya','Demir','Şahin','Çelik','Aydın','Öztürk','Arslan','Koç','Polat'] },
  cas: { f: ['Timur','Bakhtiyor','Ruslan','Nurlan','Aziz','Sanjar','Davron','Islom','Erlan','Otabek'], l: ['Alimov','Nazarov','Yusupov','Rakhimov','Karimov','Saidov','Turaev','Bekov','Ismailov','Umarov'] },
  jpn: { f: ['Takumi','Kaoru','Ritsu','Daichi','Wataru','Kenta','Sho','Haruki','Yuto','Sota'], l: ['Tanaka','Sato','Ito','Yamamoto','Nakamura','Kobayashi','Watanabe','Fujita','Mori','Hasegawa'] },
  kor: { f: ['Min-jae','Kang-in','Woo-young','Hee-chan','Seung-ho','Dong-hyun','Tae-yang','Ji-ho','Hyun-woo','Jun-seo'], l: ['Kim','Lee','Park','Choi','Jung','Kang','Cho','Yoon','Lim','Han'] },
  chn: { f: ['Wei','Lei','Jian','Hao','Ming','Chen','Tao','Feng','Bin','Kai'], l: ['Wang','Li','Zhang','Liu','Chen','Yang','Huang','Zhao','Wu','Zhou'] },
  sea: { f: ['Arif','Bagas','Chanathip','Minh','Rizky','Theerathon','Safawi','Dimas','Phon','Aung'], l: ['Pratama','Saputra','Bunmathan','Nguyen','Hidayat','Sukamto','Phommachanh','Ramos','Tran','Win'] },
  sas: { f: ['Sunil','Arjun','Rahul','Anirudh','Sandesh','Gurpreet','Ishan','Farhan','Kiran','Tenzin'], l: ['Sharma','Singh','Thapa','Fernandes','Jhingan','Kumar','Das','Rai','Hossain','Perera'] },
  afw: { f: ['Kwame','Kofi','Emeka','Chinedu','Sadio','Ousmane','Ibrahima','Sekou','Moussa','Abdoulaye','Yaya','Idrissa'], l: ['Mensah','Boateng','Okafor','Diallo','Traoré','Keita','Cissé','Ndiaye','Camara','Touré','Sow','Koné'] },
  afe: { f: ['Thabo','Sipho','Brian','Victor','Emmanuel','David','Joseph','Eliud','Given','Tendai'], l: ['Mwangi','Odhiambo','Banda','Phiri','Dlamini','Mokoena','Tshabalala','Okello','Chirwa','Moyo'] },
  pac: { f: ['Roy','Tuka','Manu','Sione','Waisake','Petero','Iosefo','Malakai','Teiko','Baraniko'], l: ['Krishna','Totori','Wichman','Kaltak','Naivalu','Tuivuna','Saumatua','Bakale','Teariki','Fifita'] },
  car: { f: ['Leon','Shamar','Andre','Dwayne','Kemar','Javon','Ricardo','Tyrese','Omari','Nathaniel'], l: ['Bailey','Grant','Campbell','Lewis','Findlay','Charles','Baptiste','Joseph','Providence','Straker'] },
  gre: { f: ['Giorgos','Kostas','Dimitris','Nikos','Vangelis','Petros','Stavros','Ilias'], l: ['Papadopoulos','Nikolaou','Georgiou','Ioannidis','Vlachos','Economou','Katsaros','Manolas'] },
  heb: { f: ['Eran','Manor','Oscar','Dor','Tai','Liel','Yonatan','Gadi'], l: ['Peretz','Cohen','Levi','Mizrahi','Biton','Avraham','Shapira','Golan'] },
  alb: { f: ['Ardit','Endrit','Blerim','Fisnik','Valon','Kreshnik','Altin','Drilon'], l: ['Hoxha','Krasniqi','Berisha','Gashi','Shala','Rexhepi','Dushku','Malaj'] },
};

// ---- Nation registry ----
// [name, code, conf, culture, strength|0=auto, color|0=auto, stars[[name,pos,rating],...]]
export const NATIONS = {
  // ======= CONMEBOL =======
  '032': ['Argentina', 'ARG', 'CONMEBOL', 'lat', 92, '#7EC8F2', [['L. Messi','FW',87],['J. Álvarez','FW',89],['L. Martínez','FW',87],['E. Fernández','MF',86],['E. Martínez','GK',85]]],
  '076': ['Brazil', 'BRA', 'CONMEBOL', 'bra', 89, '#FFD84D', [['Vinícius Jr','FW',91],['Raphinha','FW',88],['Rodrygo','FW',86],['Alisson','GK',87],['Endrick','FW',84]]],
  '858': ['Uruguay', 'URU', 'CONMEBOL', 'lat', 83, '#66B8E8', [['F. Valverde','MF',89],['R. Araújo','DF',86],['D. Núñez','FW',84],['M. Ugarte','MF',83]]],
  '170': ['Colombia', 'COL', 'CONMEBOL', 'lat', 83, '#FFCF3F', [['L. Díaz','FW',88],['J. Rodríguez','MF',82],['J. Durán','FW',83],['D. Sánchez','DF',81]]],
  '218': ['Ecuador', 'ECU', 'CONMEBOL', 'lat', 78, '#FFD23F', [['M. Caicedo','MF',87],['P. Estupiñán','DF',82],['K. Páez','MF',81]]],
  '604': ['Peru', 'PER', 'CONMEBOL', 'lat', 71, '#F25C5C', [['G. Lapadula','FW',75],['P. Quispe','MF',73]]],
  '152': ['Chile', 'CHI', 'CONMEBOL', 'lat', 72, '#E84855', [['A. Sánchez','FW',76],['B. Brereton Díaz','FW',76],['D. Osorio','MF',75]]],
  '600': ['Paraguay', 'PAR', 'CONMEBOL', 'lat', 74, '#E05263', [['M. Almirón','MF',79],['J. Enciso','FW',78]]],
  '862': ['Venezuela', 'VEN', 'CONMEBOL', 'lat', 71, '#8E3B46', [['S. Rondón','FW',77],['Y. Soteldo','FW',76],['J. Savarino','MF',76]]],
  '068': ['Bolivia', 'BOL', 'CONMEBOL', 'lat', 65, '#5BAA5F', [['M. Terceros','MF',74]]],
  // ======= UEFA =======
  '250': ['France', 'FRA', 'UEFA', 'fra', 91, '#4A7DF0', [['K. Mbappé','FW',92],['A. Tchouaméni','MF',86],['W. Saliba','DF',87],['E. Camavinga','MF',85],['A. Griezmann','FW',84]]],
  '724': ['Spain', 'ESP', 'UEFA', 'lat', 91, '#F0483E', [['L. Yamal','FW',93],['Rodri','MF',90],['Pedri','MF',89],['N. Williams','FW',86],['U. Simón','GK',84]]],
  '826': ['England', 'ENG', 'UEFA', 'eng', 90, '#F0F0F5', [['J. Bellingham','MF',91],['B. Saka','FW',89],['H. Kane','FW',88],['D. Rice','MF',87],['P. Foden','MF',87]]],
  'SCO': ['Scotland', 'SCO', 'UEFA', 'eng', 74, '#2B4FA8', [['S. McTominay','MF',86],['A. Robertson','DF',84],['J. McGinn','MF',81],['K. Tierney','DF',79]]],
  'WAL': ['Wales', 'WAL', 'UEFA', 'eng', 72, '#D8303F', [['B. Johnson','FW',81],['H. Wilson','FW',80],['E. Ampadu','MF',78]]],
  'NIR': ['Northern Ireland', 'NIR', 'UEFA', 'eng', 66, '#1F8F6A', [['C. Bradley','DF',79]]],
  '620': ['Portugal', 'POR', 'UEFA', 'bra', 88, '#E5334D', [['R. Dias','DF',88],['B. Fernandes','MF',87],['Vitinha','MF',87],['R. Leão','FW',86],['C. Ronaldo','FW',84]]],
  '528': ['Netherlands', 'NED', 'UEFA', 'ger', 87, '#FF7A26', [['V. van Dijk','DF',87],['F. de Jong','MF',86],['C. Gakpo','FW',85],['X. Simons','MF',84]]],
  '276': ['Germany', 'GER', 'UEFA', 'ger', 86, '#E8E8EC', [['F. Wirtz','MF',90],['J. Musiala','MF',89],['J. Kimmich','MF',86],['K. Havertz','FW',85]]],
  // East Germany is on the map only in the seasons up to 1990 (src/engine/historicMap.js) and fields a team only where a
  // season rates its players (the 1974 World Cup's). Blue, as its first colours (Wikipedia's East Germany national
  // football team, revision 1377070853).
  '278': ['East Germany', 'GDR', 'UEFA', 'ger', 0, '#2A3F9E', 0],
  '056': ['Belgium', 'BEL', 'UEFA', 'fra', 85, '#F2C230', [['T. Courtois','GK',88],['K. De Bruyne','MF',85],['J. Doku','FW',85],['L. Openda','FW',83]]],
  '380': ['Italy', 'ITA', 'UEFA', 'lat', 84, '#52A7E0', [['G. Donnarumma','GK',88],['N. Barella','MF',86],['A. Bastoni','DF',86],['F. Chiesa','FW',82]]],
  '191': ['Croatia', 'CRO', 'UEFA', 'sla', 84, '#E4553F', [['J. Gvardiol','DF',87],['L. Modrić','MF',82],['M. Kovačić','MF',84]]],
  '578': ['Norway', 'NOR', 'UEFA', 'nor', 79, '#D94856', [['E. Haaland','FW',92],['M. Ødegaard','MF',88],['A. Sørloth','FW',82]]],
  '752': ['Sweden', 'SWE', 'UEFA', 'nor', 76, '#FFCE30', [['A. Isak','FW',89],['V. Gyökeres','FW',88],['D. Kulusevski','MF',84]]],
  '208': ['Denmark', 'DEN', 'UEFA', 'nor', 80, '#E03A45', [['R. Højlund','FW',82],['C. Eriksen','MF',81],['P. Dorgu','DF',79]]],
  '756': ['Switzerland', 'SUI', 'UEFA', 'ger', 80, '#E8404C', [['G. Xhaka','MF',84],['Y. Sommer','GK',85],['D. Ndoye','FW',79]]],
  '040': ['Austria', 'AUT', 'UEFA', 'ger', 79, '#DE4552', [['D. Alaba','DF',82],['C. Baumgartner','MF',81],['M. Sabitzer','MF',81]]],
  '804': ['Ukraine', 'UKR', 'UEFA', 'sla', 77, '#4FA8E8', [['A. Dovbyk','FW',83],['O. Zinchenko','DF',81],['A. Lunin','GK',83],['M. Mudryk','FW',80]]],
  '792': ['Turkey', 'TUR', 'UEFA', 'tur', 78, '#E23545', [['A. Güler','MF',87],['H. Çalhanoğlu','MF',86],['K. Yıldız','FW',85]]],
  '616': ['Poland', 'POL', 'UEFA', 'sla', 76, '#EAEAF0', [['R. Lewandowski','FW',85],['P. Zieliński','MF',82],['W. Szczęsny','GK',84]]],
  '688': ['Serbia', 'SRB', 'UEFA', 'sla', 76, '#C43B4B', [['D. Vlahović','FW',84],['S. Milinković-Savić','MF',82],['S. Pavlović','DF',82]]],
  '203': ['Czechia', 'CZE', 'UEFA', 'sla', 74, '#3E6ED0', [['P. Schick','FW',81],['T. Souček','MF',79]]],
  '300': ['Greece', 'GRE', 'UEFA', 'gre', 74, '#57A8E0', [['F. Ioannidis','FW',80],['K. Mavropanos','DF',79],['C. Tzolis','FW',79]]],
  '348': ['Hungary', 'HUN', 'UEFA', 'sla', 73, '#4C9E5C', [['D. Szoboszlai','MF',86],['R. Sallai','FW',79]]],
  '643': ['Russia', 'RUS', 'UEFA', 'sla', 73, '#D0455A', [['A. Golovin','MF',80],['M. Safonov','GK',80]]],
  '642': ['Romania', 'ROU', 'UEFA', 'sla', 72, '#F2C736', [['R. Drăgușin','DF',79],['D. Man','MF',77]]],
  '705': ['Slovenia', 'SVN', 'UEFA', 'sla', 74, '#54B87E', [['J. Oblak','GK',87],['B. Šeško','FW',87]]],
  '703': ['Slovakia', 'SVK', 'UEFA', 'sla', 72, '#4B7FD6', [['S. Lobotka','MF',83],['M. Škriniar','DF',82],['D. Hancko','DF',81]]],
  '372': ['Ireland', 'IRL', 'UEFA', 'eng', 70, '#4EA860', [['E. Ferguson','FW',78],['N. Collins','DF',77]]],
  '352': ['Iceland', 'ISL', 'UEFA', 'nor', 68, '#4B6FD8', [['A. Guðmundsson','FW',78],['I. Jóhannesson','MF',75]]],
  '246': ['Finland', 'FIN', 'UEFA', 'nor', 67, '#E4E8F0', [['J. Pohjanpalo','FW',75],['T. Pukki','FW',73]]],
  '070': ['Bosnia & Herz.', 'BIH', 'UEFA', 'sla', 71, '#3E63C4', [['E. Džeko','FW',76],['E. Demirović','FW',78]]],
  '008': ['Albania', 'ALB', 'UEFA', 'alb', 70, '#D63A45', [['K. Asllani','MF',76],['A. Broja','FW',75]]],
  'KOS': ['Kosovo', 'KVX', 'UEFA', 'alb', 68, '#4B8DE0', [['V. Muriqi','FW',76],['M. Rashica','FW',75]]],
  '499': ['Montenegro', 'MNE', 'UEFA', 'sla', 66, '#D0433E', [['S. Savić','DF',77]]],
  '807': ['N. Macedonia', 'MKD', 'UEFA', 'sla', 66, '#E0433A', [['E. Elmas','MF',78]]],
  '100': ['Bulgaria', 'BUL', 'UEFA', 'sla', 65, '#4E9E60', [['K. Despodov','FW',74]]],
  '268': ['Georgia', 'GEO', 'UEFA', 'sla', 74, '#E04350', [['K. Kvaratskhelia','FW',89],['G. Mikautadze','FW',81],['G. Mamardashvili','GK',84]]],
  '051': ['Armenia', 'ARM', 'UEFA', 'per', 63, '#E06A3C', [['E. Spertsyan','MF',77]]],
  '031': ['Azerbaijan', 'AZE', 'UEFA', 'cas', 61, '#42AEC8', 0],
  '376': ['Israel', 'ISR', 'UEFA', 'heb', 68, '#4B8BE8', [['O. Gloukh','MF',79],['M. Solomon','FW',77]]],
  '196': ['Cyprus', 'CYP', 'UEFA', 'gre', 62, '#E8A03C', 0],
  '398': ['Kazakhstan', 'KAZ', 'UEFA', 'cas', 62, '#40BBD4', 0],
  '112': ['Belarus', 'BLR', 'UEFA', 'sla', 62, '#4E9E58', 0],
  '498': ['Moldova', 'MDA', 'UEFA', 'sla', 60, '#4B72D0', 0],
  '440': ['Lithuania', 'LTU', 'UEFA', 'sla', 60, '#E8C33C', 0],
  '428': ['Latvia', 'LVA', 'UEFA', 'sla', 59, '#B03A46', 0],
  '233': ['Estonia', 'EST', 'UEFA', 'nor', 59, '#4B9ED8', 0],
  '442': ['Luxembourg', 'LUX', 'UEFA', 'fra', 62, '#58AEDE', [['L. Barreiro','MF',73]]],
  // ======= CAF =======
  '504': ['Morocco', 'MAR', 'CAF', 'ara', 84, '#DE3D48', [['A. Hakimi','DF',88],['B. Díaz','MF',84],['Y. Bounou','GK',85],['Y. En-Nesyri','FW',82]]],
  '686': ['Senegal', 'SEN', 'CAF', 'afw', 79, '#4CB86A', [['S. Mané','FW',83],['N. Jackson','FW',82],['K. Koulibaly','DF',81],['P. Matar Sarr','MF',80]]],
  '818': ['Egypt', 'EGY', 'CAF', 'ara', 76, '#D8404A', [['M. Salah','FW',89],['O. Marmoush','FW',85]]],
  '566': ['Nigeria', 'NGA', 'CAF', 'afw', 76, '#48B26A', [['V. Osimhen','FW',88],['A. Lookman','FW',85],['V. Boniface','FW',80]]],
  '384': ["Côte d'Ivoire", 'CIV', 'CAF', 'afw', 76, '#F0862E', [['S. Fofana','MF',81],['F. Kessié','MF',80],['O. Diomandé','DF',78]]],
  '012': ['Algeria', 'ALG', 'CAF', 'ara', 75, '#4CAE7E', [['R. Mahrez','FW',82],['M. Amoura','FW',80],['I. Bennacer','MF',80]]],
  '120': ['Cameroon', 'CMR', 'CAF', 'afw', 74, '#489E52', [['A. Onana','GK',83],['B. Mbeumo','FW',82]]],
  '288': ['Ghana', 'GHA', 'CAF', 'afw', 73, '#E8B93C', [['M. Kudus','MF',84],['T. Partey','MF',81],['A. Semenyo','FW',80]]],
  '788': ['Tunisia', 'TUN', 'CAF', 'ara', 73, '#DE4048', [['H. Mejbri','MF',76],['A. Laidouni','MF',75]]],
  '466': ['Mali', 'MLI', 'CAF', 'afw', 72, '#F2CC3A', [['Y. Bissouma','MF',80],['A. Haïdara','MF',78],['L. Camara','MF',78]]],
  '710': ['South Africa', 'RSA', 'CAF', 'afe', 71, '#4CA85E', [['R. Williams','GK',77],['P. Tau','FW',75],['T. Mokoena','MF',74]]],
  '180': ['DR Congo', 'COD', 'CAF', 'afw', 71, '#4B8BE0', [['Y. Wissa','FW',79],['C. Mbemba','DF',77],['C. Bakambu','FW',75]]],
  '854': ['Burkina Faso', 'BFA', 'CAF', 'afw', 70, '#4C9E5A', [['E. Tapsoba','DF',80],['B. Traoré','MF',76]]],
  '324': ['Guinea', 'GUI', 'CAF', 'afw', 70, '#D84444', [['S. Guirassy','FW',84]]],
  '894': ['Zambia', 'ZAM', 'CAF', 'afe', 68, '#4CA86A', [['P. Daka','FW',76]]],
  '266': ['Gabon', 'GAB', 'CAF', 'afw', 67, '#42A8B8', [['P-E. Aubameyang','FW',79]]],
  '404': ['Kenya', 'KEN', 'CAF', 'afe', 63, '#C44048', [['M. Olunga','FW',75]]],
  '716': ['Zimbabwe', 'ZIM', 'CAF', 'afe', 62, '#E8C238', [['M. Nakamba','MF',73]]],
  '231': ['Ethiopia', 'ETH', 'CAF', 'afe', 58, '#4C9E5C', 0],
  '834': ['Tanzania', 'TAN', 'CAF', 'afe', 60, '#42AECE', [['M. Samatta','FW',72]]],
  '800': ['Uganda', 'UGA', 'CAF', 'afe', 60, '#E8B93C', 0],
  '024': ['Angola', 'ANG', 'CAF', 'bra', 64, '#C43E48', 0],
  '508': ['Mozambique', 'MOZ', 'CAF', 'bra', 61, '#E0433E', 0],
  '204': ['Benin', 'BEN', 'CAF', 'afw', 63, '#4C9E58', [['S. Mounié','FW',74]]],
  '768': ['Togo', 'TOG', 'CAF', 'afw', 60, '#E8C93C', 0],
  '694': ['Sierra Leone', 'SLE', 'CAF', 'afw', 58, '#48B8D0', 0],
  '430': ['Liberia', 'LBR', 'CAF', 'afw', 56, '#C4404E', 0],
  '270': ['Gambia', 'GAM', 'CAF', 'afw', 61, '#D0433E', [['Y. Minteh','FW',78]]],
  '624': ['Guinea-Bissau', 'GNB', 'CAF', 'bra', 58, '#D8B93C', 0],
  '478': ['Mauritania', 'MTN', 'CAF', 'ara', 59, '#4CA85E', 0],
  '562': ['Niger', 'NIG', 'CAF', 'afw', 56, '#E88A2E', 0],
  '148': ['Chad', 'CHA', 'CAF', 'afw', 52, '#4B72D0', 0],
  '140': ['Central African Rep.', 'CTA', 'CAF', 'afw', 52, '#58AEDE', 0],
  '178': ['Congo', 'CGO', 'CAF', 'afw', 62, '#D84444', 0],
  '226': ['Eq. Guinea', 'EQG', 'CAF', 'lat', 60, '#4C9E5A', [['E. Nsue','FW',72]]],
  '434': ['Libya', 'LBY', 'CAF', 'ara', 60, '#4CA86A', 0],
  '729': ['Sudan', 'SDN', 'CAF', 'ara', 58, '#D0433E', 0],
  '728': ['South Sudan', 'SSD', 'CAF', 'afe', 50, '#42A8B8', 0],
  '232': ['Eritrea', 'ERI', 'CAF', 'afe', 48, '#E0433A', 0],
  '262': ['Djibouti', 'DJI', 'CAF', 'ara', 46, '#48B8D0', 0],
  '706': ['Somalia', 'SOM', 'CAF', 'ara', 46, '#4B8DE0', 0],
  '646': ['Rwanda', 'RWA', 'CAF', 'afe', 58, '#42AEC8', 0],
  '108': ['Burundi', 'BDI', 'CAF', 'afe', 54, '#C4404E', 0],
  '450': ['Madagascar', 'MAD', 'CAF', 'afe', 58, '#4C9E60', 0],
  '454': ['Malawi', 'MWI', 'CAF', 'afe', 56, '#D0433E', 0],
  '516': ['Namibia', 'NAM', 'CAF', 'afe', 58, '#4B72D0', 0],
  '072': ['Botswana', 'BOT', 'CAF', 'afe', 56, '#58AEDE', 0],
  '426': ['Lesotho', 'LES', 'CAF', 'afe', 52, '#4B8BE0', 0],
  '748': ['Eswatini', 'SWZ', 'CAF', 'afe', 50, '#4B72D0', 0],
  // ======= CONCACAF =======
  '840': ['United States', 'USA', 'CONCACAF', 'eng', 80, '#4B72D0', [['C. Pulisic','FW',85],['W. McKennie','MF',81],['A. Robinson','DF',81],['F. Balogun','FW',79],['M. Turner','GK',78]]],
  '484': ['Mexico', 'MEX', 'CONCACAF', 'lat', 80, '#4C9E58', [['S. Giménez','FW',83],['E. Álvarez','MF',81],['H. Lozano','FW',79],['L. Malagón','GK',78]]],
  '124': ['Canada', 'CAN', 'CONCACAF', 'eng', 76, '#DE3D48', [['A. Davies','DF',86],['J. David','FW',84],['S. Eustáquio','MF',77]]],
  '591': ['Panama', 'PAN', 'CONCACAF', 'lat', 72, '#D8404A', [['A. Carrasquilla','MF',76],['J. Fajardo','FW',73]]],
  '188': ['Costa Rica', 'CRC', 'CONCACAF', 'lat', 70, '#D0455A', [['K. Navas','GK',79],['M. Ugalde','FW',76]]],
  '388': ['Jamaica', 'JAM', 'CONCACAF', 'car', 68, '#E8B93C', [['L. Bailey','FW',78],['M. Antonio','FW',76],['D. Gray','FW',75]]],
  '340': ['Honduras', 'HON', 'CONCACAF', 'lat', 66, '#4B8DE0', [['A. Lozano','FW',73]]],
  '222': ['El Salvador', 'SLV', 'CONCACAF', 'lat', 62, '#4B72D0', 0],
  '320': ['Guatemala', 'GUA', 'CONCACAF', 'lat', 62, '#58AEDE', 0],
  '558': ['Nicaragua', 'NCA', 'CONCACAF', 'lat', 58, '#4B8BE0', 0],
  '084': ['Belize', 'BLZ', 'CONCACAF', 'car', 50, '#C43E48', 0],
  '192': ['Cuba', 'CUB', 'CONCACAF', 'lat', 60, '#D0433E', 0],
  '332': ['Haiti', 'HAI', 'CONCACAF', 'fra', 62, '#4B72D8', [['D. Nazon','FW',72]]],
  '214': ['Dominican Rep.', 'DOM', 'CONCACAF', 'lat', 58, '#4B8DE0', 0],
  '780': ['Trinidad & Tobago', 'TRI', 'CONCACAF', 'car', 62, '#D84450', [['L. García','FW',74]]],
  '044': ['Bahamas', 'BAH', 'CONCACAF', 'car', 44, '#42AEC8', 0],
  '630': ['Puerto Rico', 'PUR', 'CONCACAF', 'lat', 52, '#D0455A', 0],
  '328': ['Guyana', 'GUY', 'CONCACAF', 'car', 52, '#4C9E5C', 0],
  '740': ['Suriname', 'SUR', 'CONCACAF', 'car', 60, '#4CA86A', [['T. Kerk','FW',73]]],
  // ======= AFC =======
  '392': ['Japan', 'JPN', 'AFC', 'jpn', 82, '#4B6FD8', [['T. Kubo','MF',85],['K. Mitoma','FW',85],['W. Endo','MF',82],['T. Tomiyasu','DF',82],['K. Ueda','FW',80]]],
  '410': ['South Korea', 'KOR', 'AFC', 'kor', 78, '#DE3D48', [['H-M. Son','FW',85],['M-J. Kim','DF',85],['K-I. Lee','MF',84]]],
  '364': ['Iran', 'IRN', 'AFC', 'per', 77, '#4C9E60', [['M. Taremi','FW',80],['S. Azmoun','FW',78],['A. Beiranvand','GK',77]]],
  '036': ['Australia', 'AUS', 'AFC', 'eng', 75, '#E8B93C', [['M. Ryan','GK',76],['H. Souttar','DF',75],['J. Irvine','MF',74]]],
  '682': ['Saudi Arabia', 'KSA', 'AFC', 'ara', 72, '#4C9E58', [['S. Al-Dawsari','FW',78],['M. Kanno','MF',75]]],
  '634': ['Qatar', 'QAT', 'AFC', 'ara', 70, '#8E3B46', [['A. Afif','FW',79],['A. Ali','FW',76]]],
  '368': ['Iraq', 'IRQ', 'AFC', 'ara', 68, '#C43E48', [['A. Hussein','FW',74]]],
  '784': ['United Arab Emirates', 'UAE', 'AFC', 'ara', 68, '#C4404E', 0],
  '860': ['Uzbekistan', 'UZB', 'AFC', 'cas', 72, '#42AEC8', [['A. Khusanov','DF',83],['E. Shomurodov','FW',76],['A. Fayzullaev','MF',77]]],
  '400': ['Jordan', 'JOR', 'AFC', 'ara', 68, '#C44048', [['M. Al-Naimat','FW',74],['Y. Al-Tamari','MF',76]]],
  '156': ['China', 'CHN', 'AFC', 'chn', 64, '#D8404A', [['Wu Lei','FW',73]]],
  '764': ['Thailand', 'THA', 'AFC', 'sea', 62, '#4B72D0', [['C. Songkrasin','MF',74]]],
  '704': ['Vietnam', 'VIE', 'AFC', 'sea', 61, '#D84444', 0],
  // South Vietnam (the Republic of Vietnam) is on the map only in the seasons up to 1975 (src/engine/historicMap.js),
  // cut from Vietnam, which is North Vietnam's land then; it fields a team where a season rates its players (the Davis
  // Cup's of 1964 and 1965). Its code is the IOC's of its day; yellow, as its flag (no source gives its kit).
  RVN: ['South Vietnam', 'VNM', 'AFC', 'sea', 0, '#E8B820', 0],
  '360': ['Indonesia', 'IDN', 'AFC', 'sea', 64, '#D0433E', 0],
  '458': ['Malaysia', 'MAS', 'AFC', 'sea', 58, '#E8B93C', 0],
  '608': ['Philippines', 'PHI', 'AFC', 'sea', 56, '#4B72D8', 0],
  '104': ['Myanmar', 'MYA', 'AFC', 'sea', 52, '#E8C33C', 0],
  '116': ['Cambodia', 'CAM', 'AFC', 'sea', 50, '#4B8DE0', 0],
  '418': ['Laos', 'LAO', 'AFC', 'sea', 48, '#C43E48', 0],
  '626': ['Timor-Leste', 'TLS', 'AFC', 'sea', 44, '#D0455A', 0],
  '096': ['Brunei', 'BRU', 'AFC', 'sea', 44, '#E8B93C', 0],
  '356': ['India', 'IND', 'AFC', 'sas', 58, '#4B8BE0', [['S. Chhetri','FW',68]]],
  '586': ['Pakistan', 'PAK', 'AFC', 'sas', 46, '#4C9E5A', 0],
  '050': ['Bangladesh', 'BAN', 'AFC', 'sas', 46, '#4CA85E', 0],
  '144': ['Sri Lanka', 'SRI', 'AFC', 'sas', 44, '#E8A03C', 0],
  '524': ['Nepal', 'NEP', 'AFC', 'sas', 46, '#D0455A', 0],
  '064': ['Bhutan', 'BHU', 'AFC', 'sas', 40, '#E8912E', 0],
  '004': ['Afghanistan', 'AFG', 'AFC', 'per', 46, '#C44048', 0],
  '762': ['Tajikistan', 'TJK', 'AFC', 'cas', 56, '#D0433E', 0],
  '417': ['Kyrgyzstan', 'KGZ', 'AFC', 'cas', 56, '#D84444', 0],
  '795': ['Turkmenistan', 'TKM', 'AFC', 'cas', 52, '#4C9E60', 0],
  '496': ['Mongolia', 'MGL', 'AFC', 'cas', 44, '#C4404E', 0],
  '408': ['North Korea', 'PRK', 'AFC', 'kor', 60, '#B03A46', 0],
  '158': ['Chinese Taipei', 'TPE', 'AFC', 'chn', 50, '#4B72D0', 0],
  '422': ['Lebanon', 'LIB', 'AFC', 'ara', 58, '#C43E48', 0],
  '760': ['Syria', 'SYR', 'AFC', 'ara', 60, '#C4404E', [['O. Al Somah','FW',73]]],
  '887': ['Yemen', 'YEM', 'AFC', 'ara', 48, '#C44048', 0],
  '512': ['Oman', 'OMA', 'AFC', 'ara', 62, '#D0433E', 0],
  '414': ['Kuwait', 'KUW', 'AFC', 'ara', 58, '#4B8DE0', 0],
  '275': ['Palestine', 'PLE', 'AFC', 'ara', 60, '#4C9E58', 0],
  // ======= OFC =======
  '554': ['New Zealand', 'NZL', 'OFC', 'eng', 68, '#E4E8F0', [['C. Wood','FW',79],['L. Cacace','DF',73]]],
  '242': ['Fiji', 'FIJ', 'OFC', 'pac', 48, '#48B8D0', [['R. Krishna','FW',70]]],
  '598': ['Papua New Guinea', 'PNG', 'OFC', 'pac', 42, '#D84450', 0],
  '090': ['Solomon Islands', 'SOL', 'OFC', 'pac', 44, '#4C9E5C', 0],
  '548': ['Vanuatu', 'VAN', 'OFC', 'pac', 42, '#E8B93C', 0],
  '540': ['New Caledonia', 'NCL', 'OFC', 'pac', 44, '#D0455A', 0],
  // The 110m map gains these three from the 50m map (scripts/build-home-nations.mjs, PACIFIC_ISLANDS below). No
  // football source rates their players, so their strength is the confederation's: football fields no team of theirs.
  '776': ['Tonga', 'TGA', 'OFC', 'pac', 0, '#D9363E', 0],
  '882': ['Samoa', 'SAM', 'OFC', 'pac', 0, '#3460C8', 0],
  '184': ['Cook Islands', 'COK', 'OFC', 'pac', 0, '#3FA05A', 0],
};


// ---- RNG (mulberry32) ----
export function makeRng(seed) {
  let a = seed >>> 0;
  const rng = function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.getState = () => a >>> 0;
  rng.setState = state => {
    if (!Number.isInteger(state) || state < 0 || state > 0xffffffff) {
      throw new RangeError('RNG state must be an unsigned 32-bit integer.');
    }
    a = state >>> 0;
    return rng;
  };
  return rng;
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Squad shape now comes from the sport, not from here.

function genPlayer(rng, culture, pos, baseStr) {
  const pool = NAME_POOLS[culture] || NAME_POOLS.eng;
  const f = pool.f[Math.floor(rng() * pool.f.length)];
  const l = pool.l[Math.floor(rng() * pool.l.length)];
  const jitter = Math.floor(rng() * 9) - 4;
  const rating = Math.max(42, Math.min(88, Math.round(baseStr - 3 + jitter)));
  return { name: f[0] + '. ' + l, pos, rating, gen: true };
}

/**
 * Preserve the database identity and rating evidence carried by each export.
 * Basketball tuples list every natural position, primary first ('PG/SG').
 */
export function rosterPlayer([name, listed, rating, metadata]) {
  const [pos, ...others] = listed.split('/');
  // A place no source names, held on one scale by a generated player (src/engine/footballNorms.js): no record of its own.
  if (metadata?.generated) return { name, pos, rating, gen: true };
  const player = { name, pos, rating, gen: false };
  if (others.length) player.positions = [pos, ...others];
  if (metadata) {
    player.sourceInfo = { ...metadata };
    if (metadata.id) player.id = metadata.id;
    if (Array.isArray(metadata.positions) && metadata.positions.length) {
      player.positions = [...new Set([pos, ...metadata.positions])];
      player.sourceInfo.positions = metadata.positions.slice();
    }
  }
  return player;
}

/**
 * Build a nation's squad for a campaign in the given sport.
 *
 * Football, women's and men's, only fields players in its source data; an incomplete export remains
 * visibly incomplete. Other sports fill a lineup's gaps with generated players. Only a nation with a real side
 * (fieldsRealSide) fields a team at all.
 * `real` reports how much of the squad came from actual data.
 */
export function buildTeam(id, rng, sport) {
  const rec = NATIONS[id];
  if (!rec) return null;
  const [, , conf, culture, , colRaw] = rec;
  // The name, code and flag the sport plays the nation under: the United Kingdom is Great Britain outside football.
  const { name, code, flagId } = nationIdentity(id, sport);
  const col = colRaw || `oklch(0.72 0.14 ${Math.floor(hashStr(id) % 360)})`;
  const roster = sport.rosters[id];
  const { squadSize, formation, positionPlan } = sport;

  const squad = [];
  let str;
  if (roster) {
    const [rosterStr, , players] = roster;
    str = rosterStr;
    squad.push(...players.map(rosterPlayer));
  } else {
    // No roster in this sport: fall back to whatever that sport considers a
    // baseline nation, never to another sport's strength.
    str = sport.fallbackStrength(rec, CONF_META);
  }
  const real = squad.length;

  if (sport.id === 'baseball') {
    // A nation's birthplace roster can be deep and still lack a catcher or a bullpen: every lineup slot its own
    // players cannot fill naturally gets a generated player, however many real ones it has.
    for (const slot of selectLineup({ sport: sport.id, squad }).slots) {
      if (!slot.player || slot.outOfPosition) squad.push(genPlayer(rng, culture, slot.position, str));
    }
  } else if (sport.id === 'hockey' || sport.id === 'rugby-league' || sport.id === 'rugby-union') {
    // As in baseball, except that a move within a group is no gap (a forward on another forward's line; in rugby league
    // a back to another outside place, a forward round the pack, a centre to the second row; in rugby union a flanker at
    // number eight, a lock in the back row, a fly-half at centre): only a place left empty, or held by a player out of
    // his own group, gets a generated player.
    const gap = sport.id === 'hockey' ? outOfPositionPenalty(sport.id) : RUGBY_NEAR_PENALTY;
    // Rugby union looks again once the fill is in: picked anew, the lineup can move a real player out of his group to make
    // room (a prop to lock, once the backs it lacked arrive), so it fills until none is, a few rounds at most. Hockey and
    // rugby league fill once, as they always have.
    for (let round = 0; round < (sport.id === 'rugby-union' ? 4 : 1); round++) {
      const gaps = selectLineup({ sport: sport.id, squad }).slots.filter(slot => !slot.player || slot.penalty > gap);
      if (!gaps.length) break;
      for (const slot of gaps) squad.push(genPlayer(rng, culture, slot.position, str));
    }
  } else if (!REAL_PLAYERS_ONLY.has(sport.id)) {
    const have = p => squad.filter(x => x.pos === p).length;
    for (const [pos, count] of Object.entries(formation)) {
      while (have(pos) < count && squad.length < squadSize) squad.push(genPlayer(rng, culture, pos, str));
    }
    let i = 0;
    while (squad.length < squadSize) {
      squad.push(genPlayer(rng, culture, positionPlan[i % squadSize], str));
      i++;
    }
  }
  return {
    id, name, code, conf, culture, str, col, squad, real,
    kind: 'nation',
    /** The map shape this combatant is seeded from — its homeland. */
    home: id,
    /** Nations fly a flag (their own id, or the sport's: Great Britain's 'GBR'); clubs do not. */
    flagId,
    sport: sport.id,
    origin: id,
  };
}

/**
 * Wrap a club as a combatant. Clubs field a fixed real lineup, so unlike nations
 * there is nothing to generate — the dataset either has the club or it does not.
 */
export function buildClub(club, sport) {
  return {
    id: club.id,
    name: club.name,
    code: club.code,
    conf: club.league,
    culture: null,
    str: club.str,
    col: club.col,
    squad: club.squad.map(rosterPlayer),
    real: club.squad.length,
    kind: 'club',
    // A domestic club's home is its home section; it starts on all of its startSections.
    home: club.homeSection ?? club.country,
    flagId: null,
    sport: sport.id,
    origin: club.id,
  };
}

/** Mean rating across the whole squad, including everyone taken in conquest. */
export function squadAverage(team) {
  if (!team.squad.length) return 0;
  return Math.round((team.squad.reduce((s, p) => s + p.rating, 0) / team.squad.length) * 10) / 10;
}

export const OUT_OF_POSITION_PENALTY = 12;
// American football's positions are far more specialised: a tight end on the offensive line, or a receiver at
// cornerback, is an emergency, not a rotation. So are baseball's: MLB The Show lists every position a player can
// field, and a starter in the bullpen (or a reliever starting) is out of his role. A hockey forward moves between the
// lines' three places with little trouble: the NHL lists one position for players who play all three. So does a rugby
// league back between the outside places, or a forward round the pack (RUGBY_UNIT below). A League of Legends player out of
// his role (a mid laner at support) plays a champion pool and a lane he does not know: a professional is not a club player
// there, but he is far from his best.
const PENALTY_OF = { 'american-football': 25, 'college-football': 25, baseball: 20, hockey: 4, 'rugby-league': 4, 'rugby-union': 4,
  'league-of-legends': 15 };
/** Rating points a starter loses outside his natural positions, in a sport ('football', 'basketball', …). */
export const outOfPositionPenalty = sportId => PENALTY_OF[sportId] ?? OUT_OF_POSITION_PENALTY;
// A baseball hitter on the mound, or a pitcher in the field or at the plate, is no rotation at all. Nor is a hockey
// skater in goal, or a goalie skating.
export const CROSSOVER_PENALTY = 40;
// A hockey forward on the blue line, or a defender up front.
export const SKATER_CROSSOVER_PENALTY = 15;
const PITCHING = new Set(['SP', 'RP']);
const canPitch = player => PITCHING.has(player.pos) || !!player.positions?.some(position => PITCHING.has(position));
const canHit = player => !PITCHING.has(player.pos) || !!player.positions?.some(position => !PITCHING.has(position));
const FORWARDS = new Set(['C', 'LW', 'RW']);
// Rugby league's units: the outside backs, the halves, the hooker and the pack. A move within a unit costs the sport's 4
// points; these moves between units are common and cost 8 (a centre to the second row, a half to fullback or hooker, a
// hooker to the halves or into the pack, a forward to hooker); any other, a winger in the front row, say, is an
// emergency.
const RUGBY_UNIT = { FB: 'out', WG: 'out', CE: 'out', FE: 'half', HB: 'half', HK: 'hooker', PR: 'pack', SR: 'pack', LK: 'pack' };
const RUGBY_NEAR = new Set(['CE>SR', 'SR>CE', 'FE>FB', 'HB>FB', 'FB>FE', 'FE>HK', 'HB>HK', 'HK>HB', 'HK>FE', 'HK>PR', 'HK>SR',
  'HK>LK', 'PR>HK', 'SR>HK', 'LK>HK']);
export const RUGBY_NEAR_PENALTY = 8;
export const RUGBY_CROSSING_PENALTY = 15;
// Rugby union's units: the props, the hooker, the locks, the back row, each half, the centres and the back three. A move
// within a unit costs the sport's 4 points (a flanker at number eight, a wing at fullback); these moves between units are
// common and cost 8 (a lock in the back row, a prop and a hooker covering each other, a fly-half at centre or fullback, a
// centre on the wing, the halves swapping); any other, a wing in the front row, say, is an emergency.
const UNION_UNIT = { PR: 'prop', HK: 'hooker', LK: 'lock', FL: 'backrow', N8: 'backrow', SH: 'scrumhalf', FH: 'flyhalf', CE: 'centre',
  WG: 'back3', FB: 'back3' };
const UNION_NEAR = new Set(['LK>FL', 'FL>LK', 'LK>N8', 'N8>LK', 'HK>PR', 'PR>HK', 'FH>CE', 'CE>FH', 'FH>FB', 'FB>FH', 'CE>WG', 'WG>CE',
  'CE>FB', 'FB>CE', 'SH>FH', 'FH>SH']);
// Union's places are more specialised than league's: a move beyond a player's unit and the near moves above (a prop at
// lock, a wing at fly-half, a prop at centre) costs 25, so the lineup takes a generated player of the nation's level
// before it.
export const UNION_CROSSING_PENALTY = 25;
// Codes only rugby union uses: a squad holding one is union's, whatever it shares with rugby league (PR, HK, LK, CE, WG, FB).
const UNION_ONLY = new Set(['FL', 'N8', 'SH', 'FH']);
/** The sports played by tennis's rules: the men's Davis Cup and the women's Billie Jean King Cup (src/sports/tennis.js). */
export const TENNIS_SPORTS = Object.freeze(['tennis', 'womens-tennis']);
/** Whether a sport id plays tennis's lineup, squad and match views: the men's game or the women's. */
export const isTennisSport = sportId => TENNIS_SPORTS.includes(sportId);
/** The sports played by American football's rules and lineup: the NFL's, and college football's (src/sports/collegeFootball.js). */
export const GRIDIRON_SPORTS = Object.freeze(['american-football', 'college-football']);
/** Whether a sport id plays American football's lineup, squad and match views: the NFL's game or the college game. */
export const isGridironSport = sportId => GRIDIRON_SPORTS.includes(sportId);
// Football's rule, in both of its games, tennis's, in both of its, and the esports' (Rocket League, Counter-Strike, Valorant,
// League of Legends): a team fields only the players its source rates.
const REAL_PLAYERS_ONLY = new Set(['football', 'womens-football', ...TENNIS_SPORTS, 'rocket-league', 'counter-strike', 'valorant',
  'league-of-legends']);
const FOOTBALL_PLAN = ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW'];
const TENNIS_PLAN = ['SGL', 'SGL', 'DBL', 'DBL'];
// Eleven on offence (three receivers), eleven on defence (the nickel) and the kicker: the NFL's and college football's.
const GRIDIRON_PLAN = ['QB', 'RB', 'WR', 'WR', 'WR', 'TE', 'OL', 'OL', 'OL', 'OL', 'OL',
  'DL', 'DL', 'DL', 'DL', 'LB', 'LB', 'CB', 'CB', 'CB', 'S', 'S', 'K'];
const LINEUP_PLANS = {
  football: FOOTBALL_PLAN,
  'womens-football': FOOTBALL_PLAN,
  // Four forward lines, three defence pairs and the goalie.
  hockey: ['C', 'C', 'C', 'C', 'LW', 'LW', 'LW', 'LW', 'RW', 'RW', 'RW', 'RW', 'D', 'D', 'D', 'D', 'D', 'D', 'G'],
  basketball: ['PG', 'SG', 'SF', 'PF', 'C'],
  'american-football': GRIDIRON_PLAN,
  'college-football': GRIDIRON_PLAN,
  // The batting order's nine (a designated hitter, no pitcher at the plate), the day's starter and three relievers.
  baseball: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH', 'SP', 'RP', 'RP', 'RP'],
  // A Davis Cup team (a Billie Jean King Cup team in the women's game): its No. 1 and No. 2 in the singles, and a doubles
  // pair.
  tennis: TENNIS_PLAN,
  'womens-tennis': TENNIS_PLAN,
  // The matchday 17: the thirteen (fullback, wings, centres, halves, the front row, the back row) and an interchange bench
  // of a utility hooker, two props and a lock.
  'rugby-league': ['FB', 'WG', 'WG', 'CE', 'CE', 'FE', 'HB', 'PR', 'HK', 'PR', 'SR', 'SR', 'LK', 'HK', 'PR', 'PR', 'LK'],
  // Rugby union's matchday 23: the fifteen by their numbers (the front row, the locks, the back row, the halves, a wing,
  // the centres, the other wing and the fullback) and eight replacements: a hooker, two props, a lock, a back-rower, a
  // scrum-half, a fly-half and a centre.
  'rugby-union': ['PR', 'HK', 'PR', 'LK', 'LK', 'FL', 'FL', 'N8', 'SH', 'FH', 'WG', 'CE', 'CE', 'WG', 'FB', 'HK', 'PR', 'PR', 'LK', 'FL',
    'SH', 'FH', 'CE'],
  // Rocket League's three, who rotate through every place on the field: no positions, so nobody is ever out of one.
  'rocket-league': ['PLR', 'PLR', 'PLR'],
  // Counter-Strike's five, each of whom plays every role a round asks of him: no positions either.
  'counter-strike': ['PLR', 'PLR', 'PLR', 'PLR', 'PLR'],
  // Valorant's five, whose agents vary with the map and the plan: no fixed positions either.
  valorant: ['PLR', 'PLR', 'PLR', 'PLR', 'PLR'],
  // League of Legends' five roles: top, jungle, mid, bot and support.
  'league-of-legends': ['TOP', 'JGL', 'MID', 'BOT', 'SUP'],
};
const TENNIS_POSITIONS = new Set(TENNIS_PLAN);
// What each lineup place weighs in a tennis team's strength: the No. 1 and the No. 2 each play two of the five rubbers,
// the pair one between them.
const TENNIS_WEIGHTS = [2, 2, 0.5, 0.5];
const BASKETBALL_POSITIONS = new Set(LINEUP_PLANS.basketball);
const RUGBY_POSITIONS = new Set(Object.keys(RUGBY_UNIT));
const GRIDIRON_POSITIONS = new Set(LINEUP_PLANS['american-football']);
const LOL_POSITIONS = new Set(LINEUP_PLANS['league-of-legends']);
// Baseball's catcher shares basketball's 'C'; every other baseball position is its own.
const BASEBALL_POSITIONS = new Set(LINEUP_PLANS.baseball.filter(position => position !== 'C'));
// Baseball's designated hitter is any batter.
const canPlay = (player, position) => player.pos === position || !!player.positions?.includes(position)
  || (position === 'DH' && canHit(player));
/** Rating points `player` loses at `position` outside his natural positions, in a sport. */
function slotPenalty(sportId, player, position) {
  if (sportId === 'baseball' && (PITCHING.has(position) ? !canPitch(player) : !canHit(player))) return CROSSOVER_PENALTY;
  if (sportId === 'hockey') {
    if (position === 'G' || player.pos === 'G') return CROSSOVER_PENALTY;
    if (FORWARDS.has(position) !== FORWARDS.has(player.pos)) return SKATER_CROSSOVER_PENALTY;
  }
  if (sportId === 'rugby-league') {
    // The kindest of the player's own positions decides.
    const own = [player.pos, ...(player.positions || [])].filter(code => RUGBY_UNIT[code]);
    const cost = code => (RUGBY_UNIT[code] === RUGBY_UNIT[position] ? outOfPositionPenalty(sportId)
      : RUGBY_NEAR.has(`${code}>${position}`) ? RUGBY_NEAR_PENALTY : RUGBY_CROSSING_PENALTY);
    return own.length ? Math.min(...own.map(cost)) : RUGBY_CROSSING_PENALTY;
  }
  if (sportId === 'rugby-union') {
    const own = [player.pos, ...(player.positions || [])].filter(code => UNION_UNIT[code]);
    const cost = code => (UNION_UNIT[code] === UNION_UNIT[position] ? outOfPositionPenalty(sportId)
      : UNION_NEAR.has(`${code}>${position}`) ? RUGBY_NEAR_PENALTY : UNION_CROSSING_PENALTY);
    return own.length ? Math.min(...own.map(cost)) : UNION_CROSSING_PENALTY;
  }
  return outOfPositionPenalty(sportId);
}

/** Legacy saves can predate the sport field; their positions identify the plan (tennis's: the men's game, the older). */
export function teamSportId(team) {
  if (LINEUP_PLANS[team?.sport]) return team.sport;
  if (team?.squad?.some(player => TENNIS_POSITIONS.has(player.pos))) return 'tennis';
  // A Valorant team always carries its sport: no save predates it, so a squad of 'PLR' alone is Rocket League's.
  if (team?.squad?.some(player => player.pos === 'PLR')) return 'rocket-league';
  if (team?.squad?.some(player => LOL_POSITIONS.has(player.pos))) return 'league-of-legends';
  if (team?.squad?.some(player => BASEBALL_POSITIONS.has(player.pos))) return 'baseball';
  // Rugby union always carries its sport (no save predates it); a squad with one of its own codes is union's.
  if (team?.squad?.some(player => UNION_ONLY.has(player.pos))) return 'rugby-union';
  // Rugby league's codes are its own.
  if (team?.squad?.some(player => RUGBY_POSITIONS.has(player.pos))) return 'rugby-league';
  // Basketball's centre and the offensive line never share a code: 'C' is basketball's, 'OL' American football's.
  if (team?.squad?.some(player => GRIDIRON_POSITIONS.has(player.pos) && !BASKETBALL_POSITIONS.has(player.pos))) return 'american-football';
  return team?.squad?.some(player => BASKETBALL_POSITIONS.has(player.pos)) ? 'basketball' : 'football';
}

/**
 * Select the strongest assignment to the sport's actual playing positions.
 * A player may cover another position, but the assignment and penalty (12 points, 25 in American football, 20 in
 * baseball and 40 for a baseball hitter pitching or a pitcher hitting; in hockey 4 between the forward places, 15
 * between forwards and defence and 40 in or out of goal) are explicit. Optimising the whole assignment
 * means an acquisition cannot reduce strength by evicting a better emergency starter.
 */
export function selectLineup(team) {
  const sportId = teamSportId(team);
  const plan = LINEUP_PLANS[sportId];
  const squad = Array.isArray(team?.squad) ? team.squad : [];
  if (isTennisSport(sportId)) return tennisLineup(squad);
  const rowCount = plan.length;
  const columnCount = Math.max(rowCount, squad.length);
  const effective = (row, column) => {
    const player = squad[column];
    if (!player) return 40; // Unfilled shirts affect strength without inventing a player.
    const rating = Number.isFinite(player.rating) ? player.rating : 40;
    return Math.max(1, rating - (canPlay(player, plan[row]) ? 0 : slotPenalty(sportId, player, plan[row])));
  };

  // Rectangular Hungarian assignment: rows are shirts, columns are players.
  // Stable input order breaks equal-rating ties and preserves existing starters.
  const u = new Float64Array(rowCount + 1);
  const v = new Float64Array(columnCount + 1);
  const occupied = new Int32Array(columnCount + 1);
  const previous = new Int32Array(columnCount + 1);
  for (let row = 1; row <= rowCount; row++) {
    occupied[0] = row;
    const best = new Float64Array(columnCount + 1).fill(Infinity);
    const used = new Uint8Array(columnCount + 1);
    let column = 0;
    do {
      used[column] = 1;
      const activeRow = occupied[column];
      let delta = Infinity;
      let nextColumn = 0;
      for (let candidate = 1; candidate <= columnCount; candidate++) {
        if (used[candidate]) continue;
        const cost = 99 - effective(activeRow - 1, candidate - 1) - u[activeRow] - v[candidate];
        if (cost < best[candidate]) { best[candidate] = cost; previous[candidate] = column; }
        if (best[candidate] < delta) { delta = best[candidate]; nextColumn = candidate; }
      }
      for (let candidate = 0; candidate <= columnCount; candidate++) {
        if (used[candidate]) { u[occupied[candidate]] += delta; v[candidate] -= delta; }
        else best[candidate] -= delta;
      }
      column = nextColumn;
    } while (occupied[column] !== 0);
    do {
      const predecessor = previous[column];
      occupied[column] = occupied[predecessor];
      column = predecessor;
    } while (column !== 0);
  }
  const assignment = new Int32Array(rowCount).fill(-1);
  for (let column = 1; column <= columnCount; column++) {
    if (occupied[column]) assignment[occupied[column] - 1] = column - 1;
  }
  const selected = new Set();
  const slots = plan.map((position, row) => {
    const playerIndex = assignment[row];
    const source = squad[playerIndex];
    if (source) selected.add(playerIndex);
    const outOfPosition = !!source && !canPlay(source, position);
    const effectiveRating = effective(row, playerIndex);
    const player = source ? { ...source, originalIndex: playerIndex, assignedPos: position, effectiveRating, outOfPosition } : null;
    return { position, player, effectiveRating, outOfPosition, penalty: outOfPosition ? slotPenalty(sportId, source, position) : 0 };
  });
  return {
    starters: slots.filter(slot => slot.player).map(slot => slot.player),
    bench: squad.filter((player, index) => !selected.has(index)),
    slots,
    rating: Math.round(slots.reduce((total, slot) => total + slot.effectiveRating, 0) / rowCount * 10) / 10,
  };
}

/**
 * A Davis Cup (or Billie Jean King Cup) team from a tennis squad: the two best play the singles (the No. 1 first), the
 * next two the doubles. Any
 * player plays either, so nobody is out of position. A squad of two or three plays its singles players in the doubles
 * too, as a small nation does: such a slot holds a second copy of the player, marked `doubling`, and `starters` lists
 * each player once. The strength weighs each place by the rubbers it plays (TENNIS_WEIGHTS); an empty place counts 40.
 */
function tennisLineup(squad) {
  const ratingOf = player => (Number.isFinite(player?.rating) ? player.rating : 40);
  const order = squad.map((player, index) => ({ player, index })).filter(entry => entry.player)
    .sort((a, b) => ratingOf(b.player) - ratingOf(a.player) || a.index - b.index);
  const singles = order.slice(0, 2);
  const doubles = order.slice(2, 4);
  for (const entry of singles) if (doubles.length < 2) doubles.push({ ...entry, doubling: true });
  const place = (position, entry) => {
    if (!entry) return { position, player: null, effectiveRating: 40, outOfPosition: false, penalty: 0 };
    const effectiveRating = ratingOf(entry.player);
    return { position, effectiveRating, outOfPosition: false, penalty: 0,
      player: { ...entry.player, originalIndex: entry.index, assignedPos: position, effectiveRating, outOfPosition: false,
        ...(entry.doubling ? { doubling: true } : {}) } };
  };
  const slots = [place('SGL', singles[0]), place('SGL', singles[1]), place('DBL', doubles[0]), place('DBL', doubles[1])];
  const selected = new Set(slots.filter(slot => slot.player).map(slot => slot.player.originalIndex));
  const weight = TENNIS_WEIGHTS.reduce((sum, w) => sum + w, 0);
  return {
    starters: slots.filter(slot => slot.player && !slot.player.doubling).map(slot => slot.player),
    bench: squad.filter((player, index) => !selected.has(index)),
    slots,
    rating: Math.round(slots.reduce((sum, slot, i) => sum + TENNIS_WEIGHTS[i] * slot.effectiveRating, 0) / weight * 10) / 10,
  };
}

export function teamEff(team) {
  return selectLineup(team).rating;
}

/**
 * Whether a nation fields a real side in `sport` (a sport object, a season's included): its own rated players hold at
 * least half the places of the lineup it fields, as buildTeam builds it, with generated players wherever the sport fills
 * gaps with them (a pitcher would bat, a goalie skate). A tennis player doubling in the doubles counts once. Its own
 * draw (by the nation's id) builds the team, so the answer never depends on a campaign's. Only these nations field a
 * team (engine/footballSets.js `fieldedNations`).
 */
export function fieldsRealSide(id, sport) {
  const players = sport?.rosters?.[id]?.[2];
  const places = LINEUP_PLANS[sport?.id]?.length;
  if (!places || !players?.length || players.length * 2 < places) return false;
  const { slots } = selectLineup(buildTeam(id, makeRng(hashStr(`real side ${id}`)), sport));
  return slots.filter(slot => slot.player && !slot.player.gen && !slot.player.doubling).length * 2 >= places;
}

/**
 * FIBA EuroBasket 2025's 24 nations, the last European Championship played (hosted by Cyprus, Finland, Poland and
 * Latvia; Germany won): basketball's own European theatre, beside the UEFA members'. Great Britain is the United
 * Kingdom's shape (826), as basketball plays it.
 */
export const EUROBASKET_2025 = Object.freeze(['428', '688', '792', '203', '233', '620', '246', '440', '276', '499', '752', '826',
  '300', '724', '380', '070', '268', '196', '616', '250', '705', '376', '056', '352']);
const EUROBASKET = new Set(EUROBASKET_2025);

/**
 * The Six Nations Championship's sides, rugby union's own European theatre: England (826), France, Ireland (the whole
 * island, as rugby union plays it), Italy, Scotland and Wales.
 */
export const SIX_NATIONS = Object.freeze(['826', '250', '372', '380', 'SCO', 'WAL']);
const SIX_NATIONS_SET = new Set(SIX_NATIONS);
/**
 * The Five Nations Championship's sides, the Six Nations' before Italy joined in 2000: its theatre in the seasons of
 * 1909/10 to 1930/31 and 1946/47 to 1998/99.
 */
export const FIVE_NATIONS = Object.freeze(SIX_NATIONS.filter(id => id !== '380'));
const FIVE_NATIONS_SET = new Set(FIVE_NATIONS);
/**
 * The Home Nations Championship's sides, the Five Nations' without France, which joined in 1910 and was out of it from
 * 1932 to 1939 (Six Nations Championship, Wikipedia, revision 1387930825): its theatre in the seasons to 1908/09 and of
 * 1931/32 to 1938/39.
 */
export const HOME_CHAMPIONSHIP = Object.freeze(FIVE_NATIONS.filter(id => id !== '250'));
const HOME_CHAMPIONSHIP_SET = new Set(HOME_CHAMPIONSHIP);

/**
 * Nation theatres. One naming `sports` is offered in those sports only, the rest in every sport; each only where its sport
 * is played (data/scopes.js `nationTheatres`). One naming `from` or `through`, or `years` (each `[from, through]`), is
 * offered in the seasons ending in those years only (`through`: never in the built-in season), and each of its `twins`
 * stands in for it in the others: rugby union's championship of the day, the Home Nations to 1908/09 and from 1931/32 to
 * 1938/39, the Five Nations from 1909/10 to 1930/31 and from 1946/47 to 1998/99, the Six Nations from 1999/2000, when
 * Italy joined.
 */
export const SCOPES = [
  { id: 'world', name: 'World War', desc: 'Every nation on the map. Last empire standing.', filter: () => true },
  { id: 'UEFA', name: 'Europe', desc: 'UEFA members battle for the continent.', filter: t => t.conf === 'UEFA' },
  { id: 'eurobasket', name: 'EuroBasket', desc: 'The 24 nations of EuroBasket 2025, the European Championship.', filter: t => EUROBASKET.has(t.id),
    sports: Object.freeze(['basketball']) },
  { id: 'six-nations', name: 'Six Nations', desc: 'England, France, Ireland, Italy, Scotland and Wales: the Six Nations Championship.',
    filter: t => SIX_NATIONS_SET.has(t.id), sports: Object.freeze(['rugby-union']), from: 2000, twins: Object.freeze(['five-nations', 'home-nations']) },
  { id: 'five-nations', name: 'Five Nations', desc: 'England, France, Ireland, Scotland and Wales: the Five Nations Championship.',
    filter: t => FIVE_NATIONS_SET.has(t.id), sports: Object.freeze(['rugby-union']), years: Object.freeze([[1910, 1931], [1947, 1999]]),
    twins: Object.freeze(['six-nations', 'home-nations']) },
  { id: 'home-nations', name: 'Home Nations', desc: 'England, Ireland, Scotland and Wales: the Home Nations Championship.',
    filter: t => HOME_CHAMPIONSHIP_SET.has(t.id), sports: Object.freeze(['rugby-union']), years: Object.freeze([[null, 1909], [1932, 1939]]),
    twins: Object.freeze(['five-nations', 'six-nations']) },
  { id: 'CONMEBOL', name: 'South America', desc: 'CONMEBOL. Ten nations, one crown.', filter: t => t.conf === 'CONMEBOL' },
  { id: 'CAF', name: 'Africa', desc: 'CAF, the deepest map in the game.', filter: t => t.conf === 'CAF' },
  { id: 'AFC', name: 'Asia & Oceania*', desc: 'AFC plus OFC — the whole east.', filter: t => t.conf === 'AFC' || t.conf === 'OFC' },
  { id: 'CONCACAF', name: 'N. & C. America', desc: 'CONCACAF, coast to coast.', filter: t => t.conf === 'CONCACAF' },
  { id: 'elite', name: 'Elite 32', desc: 'The 32 strongest nations on Earth.', filter: null }, // handled specially
];

/** Whether a nation theatre is a European one, framed on the continent: the UEFA members, EuroBasket's or rugby union's championship's field. */
export const isEuropeanScope = scope => scope === 'UEFA' || scope === 'eurobasket' || scope === 'six-nations' || scope === 'five-nations'
  || scope === 'home-nations';

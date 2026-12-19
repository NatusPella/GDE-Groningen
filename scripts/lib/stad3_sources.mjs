// Hero-landmarks stad 3: de bronnen per gebouw (OSM-way, BAG-pand). Eén lijst voor het omtrekscript en de tests.
export const STAD3_SOURCES = [
  { id: 'gasdienst', entry: 'gasdienst', key: 'Gasuniegebouw', osm: 268619789, bag: '0014100010929941', tol: 0.15 },
  { id: 'studiedienst', entry: 'studiedienst', key: 'Rijkskantoor Kempkensberg', osm: 95670651, bag: '0014100022187068', tol: 0.12 },
  { id: 'zorgtoren', entry: 'zorgtoren', key: 'Menzistoren', osm: 47510470, bag: '0014100010925413', tol: 0.1 },
  { id: 'cascade', entry: 'cascade', key: 'Cascade', osm: 269669744, bag: '0014100010911011', tol: 0.2 },
  { id: 'telecomhuis', entry: 'telecomhuis', key: 'KPN Borg', osm: 47477427, bag: '0014100010925050', tol: 0.2 },
  { id: 'gasdienstbijgebouw', entry: 'gasdienstbijgebouw', key: 'Gasdienst Noord, bijgebouw', osm: 268620507, bag: '0014100010960580', tol: 0.12 },
  // De Oosterpoort (Trompsingel 27, BAG-adrespunt 234386,581495 RD; de multipolygon-relatie 3609654, 1972, 9.356 m2): de OSM-relatie heeft geen naam
  { id: 'oosterpoort', entry: 'oosterpoort', key: 'De Oosterpoort', osm: 3609654, bag: '0014100010925285', tol: 0.2 },
];

import { STEDEN_FOOTPRINTS } from './herosteden_footprints.js';
// Hero-landmarks: the footprints the models are placed on, as the map data gives them (the minimum-area rectangle of the building
// outline: landmarkkit.js outlineBox; x, y in map metres, angle in radians, len along the long axis). Taken from game/stad.json
// (the hand-placed landmarks) and the OSM building layer (Stadhuis, Prinsenhof) with scripts/landmarks_hero_footprints.mjs, which
// also checks them against the data when the province cache is there. The game itself uses the live outline (herolayer3d.js);
// this table is for the tests and the gallery, so they need no map. Heights: docs/LANDMARKS-HERO.md.
import { STAD3_FOOTPRINTS } from './stad3registry.js';

export const HERO_FOOTPRINTS = [
  { entry: 'martinitoren', key: 'Martinitoren', x: 213.78, y: 9.98, len: 16.9, wid: 16.5, angle: -1.924 },
  { entry: 'martinikerk', key: 'Martinikerk', x: 258.78, y: -7.45, len: 82.2, wid: 39.3, angle: 2.71 },
  { entry: 'goudkantoor', key: 'Goudkantoor', x: 86.43, y: 111.28, len: 10.5, wid: 9.9, angle: 2.629 },
  { entry: 'stadhuis', key: 'Stadhuis', x: 133.68, y: 106.89, len: 39.7, wid: 36.3, angle: 4.318 },
  { entry: 'hoofdstation', key: 'Hoofdstation Groningen', x: -46.94, y: 952.82, len: 121.6, wid: 21.7, angle: -0.068 },
  { entry: 'euroborg', key: 'Euroborg', x: 1803.06, y: 1386.05, len: 135.7, wid: 25.2, angle: -0.017, n: 1 },
  { entry: 'euroborg', key: 'Euroborg', x: 1858.08, y: 1456.5, len: 131.6, wid: 28.1, angle: 1.554, n: 2 },
  { entry: 'euroborg', key: 'Euroborg', x: 1805.45, y: 1528.75, len: 135.7, wid: 25.2, angle: 3.125, n: 3 },
  { entry: 'euroborg', key: 'Euroborg', x: 1750.43, y: 1458.3, len: 131.6, wid: 28.1, angle: -1.588, n: 4 },
  { entry: 'museum', key: 'Groninger Museum', x: 79.89, y: 802.2, len: 140, wid: 46.8, angle: -0.085 },
  { entry: 'forum', key: 'Forum Groningen', x: 356.5, y: 57.74, len: 81.4, wid: 37.8, angle: -0.203 },
  { entry: 'academiegebouw', key: 'Academiegebouw', x: -155.34, y: -34.73, len: 148.6, wid: 74.3, angle: 1.155 },
  { entry: 'deraakerk', key: 'Der Aa-kerk', x: -170.34, y: 340.09, len: 67.6, wid: 37, angle: -0.329 },
  { entry: 'prinsenhof', key: 'Prinsenhof', x: 257.2, y: -152.86, len: 77.7, wid: 33.6, angle: -2.595 },
  { entry: 'provinciehuis', key: 'Provinciehuis', x: 326.39, y: -45.63, len: 63.2, wid: 57.3, angle: 1.04 },
  { entry: 'provinciehuis-nieuwbouw', key: 'Provinciehuis', x: 365.44, y: -102.83, len: 159.4, wid: 57.9, angle: 1.006 },
  { entry: 'pakhuis', key: 'Pakhuis Overijssel', x: -932.08, y: 531.02, len: 23.9, wid: 9.7, angle: 1.139 },
  { entry: 'pakhuis-friesland', key: 'Pakhuis Friesland', x: -919.41, y: 530.2, len: 14.4, wid: 12.7, angle: 4.28 },
  { entry: 'korenbeurs', key: 'Korenbeurs', x: -105.49, y: 311.24, len: 61.5, wid: 25.1, angle: -0.442 },
  { entry: 'stadsschouwburg', key: 'Stadsschouwburg', x: 466.73, y: -157.19, len: 61.4, wid: 29.6, angle: -0.573 },
  { entry: 'peperbus', key: 'Sint-Jozefkathedraal', x: 532.56, y: 504.08, len: 55.6, wid: 32.7, angle: 0.977 },
  ...STEDEN_FOOTPRINTS, // hero-steden (herosteden_data.js)
  ...STAD3_FOOTPRINTS, // docs/LANDMARKS-STAD-3.md: the real outlines (ring) of the stad-3 models
];

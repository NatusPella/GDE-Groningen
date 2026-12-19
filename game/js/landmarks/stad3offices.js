import { HC, G_BRICK, G_PLAIN } from './herokit.js';
import { makeOffice } from './stad3generic.js';
import { STAD3_VOLUMES } from './stad3volumes.js';

// realH of a model with measured volumes: the roof of its highest volume (AHN) plus the mast
const vtop = (id, fallback, mast) => { const v = STAD3_VOLUMES.find((r) => r.id === id); return v ? v.levels[v.levels.length - 1].h + mast : fallback; };

// Hero-landmarks stad 3: the data-driven buildings (stad3generic.js). Outline, height and levels from OSM/BAG (stad3data.js, docs/LANDMARKS-STAD-3.md);
// ESTIMATED: the heights of the slices (3D BAG gives only the maximum and the median per building), colours not seen in street photos,
// entrance positions. Signs carry invented names (a plain board, no lettering, no logo).
// realH = the tallest roof + the mast (OSM height tag, else 3D BAG max).
// Hero-landmarks stad 3: the office buildings (stad3generic.js). Outline, height and levels from OSM/BAG and AHN (stad3data.js, stad3volumes.js, docs/LANDMARKS-STAD-3.md);
// the residential towers, the university and court buildings and the old trading house of the first batch were dropped: stad 2 or an existing model covers them (docs/LANDMARKS-STAD-3.md, "Wat is laten vallen").
// ESTIMATED: colours not seen in street photos, entrance positions. Signs carry invented names (a plain board, no lettering, no logo).
export const GASDIENST = { id: 'gasdienst', realH: vtop('gasdienst', 89, 6.5), label: 'Gasdienst Noord', sign: 'Gasdienst Noord' };
export const STUDIEDIENST = { id: 'studiedienst', realH: vtop('studiedienst', 92, 7), label: 'Studiedienst', sign: 'Studiedienst' };
export const GASDIENSTBIJGEBOUW = { id: 'gasdienstbijgebouw', realH: vtop('gasdienstbijgebouw', 12.6, 2), label: 'Gasdienst Noord, bijgebouw', sign: null };
export const OOSTERPOORT = { id: 'oosterpoort', realH: 24.8, label: 'De Oosterpoort' };
export const ZORGTOREN = { id: 'zorgtoren', realH: vtop('zorgtoren', 55, 5), label: 'Zorgtoren Noord' };
export const CASCADE = { id: 'cascade', realH: 36, label: 'Cascadehuis' };
export const TELECOMHUIS = { id: 'telecomhuis', realH: 47, label: 'Telecomhuis Noord' };

// a square tower with a glass skin and copper-orange horizontal bands (OSM building:colour #DC9662, glass; street photo): 12 floors, 50 m
export const zorgtoren = makeOffice({ id: 'zorgtoren', volumes: true, style: 'plates', cuts: [], heights: [50], fh: 50 / 12, mastH: 5, plateColor: 0xd8954f, glassColor: 0x3a6a78, entrance: 0, entranceW: 12, sign: 0x9a5f2a, plantSeed: 41 });
// an office block in orange-red brick with white panel strips and large windows (street photo), stepped down along the railway
export const cascade = makeOffice({ id: 'cascade', style: 'punched', cuts: [-35, 5, 35], heights: [32, 22, 26, 16], fh: 3.7, mastH: 4, wall: [0xc0583c, G_BRICK], roof: 0x5c6066, parapet: 0xd9d4c8, ground: 4.2, win: { w: 1.7, h: 2.0, pitch: 3.4, margin: 1.6, frame: 0xe4e4e0 }, strip: { minH: 20, color: 0xe4e4e0 }, entrance: 1, sign: 0x3c4044, plantSeed: 51 });
// a large red-brick office complex with glass ground floor and vertical window bays (street photo), stepped
export const telecomhuis = makeOffice({ id: 'telecomhuis', style: 'punched', cuts: [-35, 0, 33], heights: [42, 30, 24, 19], fh: 3.9, mastH: 5, wall: [0xa4513a, G_BRICK], roof: 0x5a5f64, parapet: 0xcfc7b8, ground: 4.4, win: { w: 1.1, h: 2.3, pitch: 2.5, margin: 1.5, frame: 0xcfc7b8 }, entrance: 1, sign: 0x3c4044, plantSeed: 61 });

// --- the required buildings (volumes from AHN heights; the look from street photos, docs/LANDMARKS-STAD-3.md) ---
export const gasdienst = makeOffice({ id: 'gasdienst', volumes: true, style: 'punched', cuts: [], heights: [1], fh: 3.8, mastH: 6.5, wall: [0xdc9a6e, G_PLAIN], roof: 0x7a6a5e, parapet: 0xb98e6c, ground: 4.3, win: { w: 1.2, h: 1.5, pitch: 2.5, margin: 1.4, frame: 0xe9e5dc }, strip: { minH: 40, color: 0x2a4fa0 }, sign: 0x3c4044, plantSeed: 11 });
export const studiedienst = makeOffice({ id: 'studiedienst', volumes: true, style: 'plates', cuts: [], heights: [1], fh: 3.6, mastH: 7, plateColor: 0xe9e8e3, glassColor: 0x1f2f45, sign: 0x2a4a7a, plantSeed: 21 });
// the annex of the grid operator (OSM 268620507, 380 m2, 12,6 m; 3D BAG max): same ochre as the main building, ESTIMATED details
export const gasdienstbijgebouw = makeOffice({ id: 'gasdienstbijgebouw', volumes: true, style: 'punched', cuts: [], heights: [1], fh: 3.4, mastH: 2, wall: [0xdc9a6e, G_PLAIN], roof: 0x7a6a5e, parapet: 0xb98e6c, ground: 3.6, win: { w: 1.2, h: 1.5, pitch: 2.5, margin: 1.2, frame: 0xe9e5dc }, entranceW: 4, sign: 0x3c4044, plantSeed: 17 });
// De Oosterpoort (Trompsingel 27; OSM multipolygon 3609654, BAG 0014100010925285, 9.356 m2, 1972; 3D BAG max 24,8 m, median 11,9 m): red-brown brick with glass bands and white
// sun blinds (street photos of the neighbourhood, 1970s block; the building itself is not certain on them). ESTIMATED: the heights per part (no AHN tile in the cache: a tall
// hall in the middle, lower wings and foyer), the entrance.
export const oosterpoort = makeOffice({ id: 'oosterpoort', style: 'punched', cuts: [-40, -12, 22, 45], heights: [10.5, 12, 20.8, 12, 9], fh: 3.9, mastH: 4, wall: [0x8c4a3a, G_BRICK], roof: 0x5c6066, parapet: 0xe4e0d6, ground: 4.4, win: { w: 2.4, h: 1.7, pitch: 3.6, margin: 2.0, frame: 0xe4e0d6 }, entrance: 2, entranceW: 12, sign: 0x3c4044, plantSeed: 5 });

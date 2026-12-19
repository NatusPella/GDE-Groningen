import { HC, G_BRICK, G_PLAIN } from './herokit.js';
import { makeOffice } from './stad3generic.js';

// Hero-landmarks stad 3: the data-driven buildings (stad3generic.js). Outline, height and levels from OSM/BAG (stad3data.js, docs/LANDMARKS-STAD-3.md);
// ESTIMATED: the heights of the slices (3D BAG gives only the maximum and the median per building), colours not seen in street photos,
// entrance positions. Signs carry invented names (a plain board, no lettering, no logo).
// realH = the tallest roof + the mast (OSM height tag, else 3D BAG max).
export const LEVENSWETENSCHAPPEN = { id: 'levenswetenschappen', realH: 39, label: 'Levenswetenschappenhal', sign: null };
export const ZORGTOREN = { id: 'zorgtoren', realH: 55, label: 'Zorgtoren Noord' };
export const CASCADE = { id: 'cascade', realH: 36, label: 'Cascadehuis' };
export const TELECOMHUIS = { id: 'telecomhuis', realH: 47, label: 'Telecomhuis Noord' };
export const HANDELSHUIS = { id: 'handelshuis', realH: 40, label: 'Het Groot Handelshuis' };

// a glass block on columns (cantilevered over the car park, seen in street photos), pale cladding bands and green-tinted glass (OSM building:colour green)
export const levenswetenschappen = makeOffice({ id: 'levenswetenschappen', style: 'plates', cuts: [-48, -5, 25], heights: [35, 14, 25, 35], fh: 3.9, mastH: 4, plateColor: 0xc7d0cc, glassColor: 0x35544f, entrance: 1, sign: 0x35544f, plantSeed: 31 });
// a square tower with a glass skin and copper-orange horizontal bands (OSM building:colour #DC9662, glass; street photo): 12 floors, 50 m
export const zorgtoren = makeOffice({ id: 'zorgtoren', style: 'plates', cuts: [], heights: [50], fh: 50 / 12, mastH: 5, plateColor: 0xd8954f, glassColor: 0x3a6a78, entrance: 0, entranceW: 12, sign: 0x9a5f2a, plantSeed: 41 });
// an office block in orange-red brick with white panel strips and large windows (street photo), stepped down along the railway
export const cascade = makeOffice({ id: 'cascade', style: 'punched', cuts: [-35, 5, 35], heights: [32, 22, 26, 16], fh: 3.7, mastH: 4, wall: [0xc0583c, G_BRICK], roof: 0x5c6066, parapet: 0xd9d4c8, ground: 4.2, win: { w: 1.7, h: 2.0, pitch: 3.4, margin: 1.6, frame: 0xe4e4e0 }, strip: { minH: 20, color: 0xe4e4e0 }, entrance: 1, sign: 0x3c4044, plantSeed: 51 });
// a large red-brick office complex with glass ground floor and vertical window bays (street photo), stepped
export const telecomhuis = makeOffice({ id: 'telecomhuis', style: 'punched', cuts: [-35, 0, 33], heights: [42, 30, 24, 19], fh: 3.9, mastH: 5, wall: [0xa4513a, G_BRICK], roof: 0x5a5f64, parapet: 0xcfc7b8, ground: 4.4, win: { w: 1.1, h: 2.3, pitch: 2.5, margin: 1.5, frame: 0xcfc7b8 }, entrance: 1, sign: 0x3c4044, plantSeed: 61 });
// a 1950s trading-house block in red-brown brick with stone window surrounds, a lower east wing (the glass-roofed atrium is not modelled)
export const handelshuis = makeOffice({ id: 'handelshuis', style: 'punched', cuts: [-5.8], heights: [36, 30], fh: 3.6, mastH: 4, wall: [0x8c5a48, G_BRICK], roof: 0x4d5561, parapet: HC.sandstone, ground: 4.6, win: { w: 1.3, h: 2.0, pitch: 2.7, margin: 1.5, frame: HC.sandstone }, entrance: 0, sign: 0x3c4044, plantSeed: 71 });
void G_PLAIN;

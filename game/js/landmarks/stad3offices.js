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

// --- batch 2: the Euroborg and Europapark high-rise and the university and court buildings (outline, height, levels and colour from OSM/BAG) ---
export const BRANDER = { id: 'brander', realH: 81, label: 'Brander' };
export const STOKER = { id: 'stoker', realH: 82, label: 'Stoker' };
export const HELIX = { id: 'helix', realH: 71, label: 'De Helix' };
export const HOUSEOFGRONINGEN = { id: 'houseofgroningen', realH: 71, label: 'House of Groningen' };
export const POLARIS = { id: 'polaris', realH: 66, label: 'Polaris' };
export const ORION = { id: 'orion', realH: 59, label: 'Orion' };
export const BLACKBOX = { id: 'blackbox', realH: 54, label: 'Black Box' };
export const REGENTES = { id: 'regentes', realH: 63, label: 'De Regentes' };
export const ROKADE = { id: 'rokade', realH: 65, label: 'De Rokade' };
export const CAMPERTOREN = { id: 'campertoren', realH: 55, label: 'Campertoren' };
export const GERECHTSGEBOUW = { id: 'gerechtsgebouw', realH: 29, label: 'Gerechtsgebouw' };
export const HARMONIEGEBOUW = { id: 'harmoniegebouw', realH: 28, label: 'Harmoniegebouw' };
export const ENERGYACADEMY = { id: 'energyacademy', realH: 28, label: 'Energieacademie' };
// slender residential towers: a solid panel wall with rows of punched windows, a flat roof with plant and a mast
const tower = (id, roof, wall, extra = {}) => makeOffice({ id, style: 'punched', cuts: [], heights: [roof], fh: roof / Math.round(roof / 3.4), mastH: 5, wall, roof: 0x7d8186, parapet: 0xd0ccc4, ground: 4.2, win: { w: 1.5, h: 1.9, pitch: 3.0, margin: 1.4, frame: 0xe4e4e0 }, entrance: 0, entranceW: 7, sign: 0x3c4044, plantSeed: roof, ...extra });
export const brander = tower('brander', 76, [0xb4b4b4, G_PLAIN], { mastH: 5 });
export const stoker = tower('stoker', 77, [0xb4b4b4, G_PLAIN], { mastH: 5 });
export const helix = tower('helix', 67, [0x7fa27c, G_PLAIN], { mastH: 4, roof: 0xe8e8e4 });
export const houseofgroningen = tower('houseofgroningen', 67, [0xd8d4cc, G_PLAIN], { mastH: 4, win: { w: 1.8, h: 2.0, pitch: 3.4, margin: 1.5, frame: 0x6a6e73 } });
export const polaris = tower('polaris', 62, [0xb9a98e, G_BRICK], { mastH: 4, strip: { minH: 0, color: 0x3a3d42 }, win: { w: 1.4, h: 1.9, pitch: 3.2, margin: 1.4, frame: 0x3a3d42 } });
export const orion = tower('orion', 55, [0x7a3a3a, G_BRICK], { mastH: 4, win: { w: 1.3, h: 1.8, pitch: 2.9, margin: 1.4, frame: 0xcfc7b8 } });
export const blackbox = tower('blackbox', 50, [0x2e2f33, G_PLAIN], { mastH: 4, win: { w: 1.5, h: 1.8, pitch: 3.2, margin: 1.4, frame: 0x8b9196 } });
export const campertoren = tower('campertoren', 51, [0x9a8a78, G_BRICK], { mastH: 4 });
export const rokade = tower('rokade', 61, [0xc9c2b4, G_PLAIN], { mastH: 4, win: { w: 1.5, h: 1.8, pitch: 3.0, margin: 1.4, frame: 0xe4e4e0 } });
// a long residential comb: a 20 m slab with three tall wings (positions of the wings from the outline; the heights are estimated)
export const regentes = makeOffice({ id: 'regentes', style: 'punched', cuts: [-72, -55, -27, -11, 19, 36], heights: [20, 59, 20, 50, 20, 59, 20], fh: 3.3, mastH: 4, wall: [0xa47964, G_BRICK], roof: 0x6c7176, parapet: 0xcfc7b8, ground: 4.0, win: { w: 1.3, h: 1.8, pitch: 2.8, margin: 1.4, frame: 0xcfc7b8 }, entrance: 2, sign: 0x3c4044, plantSeed: 81 });
// the 1998 court: red-brown brick wings of different heights round the outline
export const gerechtsgebouw = makeOffice({ id: 'gerechtsgebouw', style: 'punched', cuts: [-15, 15], heights: [22, 26, 18], fh: 3.6, mastH: 3, wall: [0x965546, G_BRICK], roof: 0x5a5f64, parapet: 0xd9d0c0, ground: 4.4, win: { w: 1.4, h: 2.1, pitch: 3.0, margin: 1.6, frame: 0xd9d0c0 }, entrance: 1, entranceW: 10, sign: 0x3c4044, plantSeed: 91 });
// the old (1850) university building: brown brick wings round courtyards, slate roofs
export const harmoniegebouw = makeOffice({ id: 'harmoniegebouw', style: 'punched', cuts: [-40, 0, 40], heights: [18, 24, 20, 17], fh: 3.8, mastH: 4, wall: [0x70604c, G_BRICK], roof: 0x4d5561, parapet: 0xcdb58a, ground: 4.0, win: { w: 1.3, h: 2.3, pitch: 3.1, margin: 1.6, frame: 0xcdb58a }, entrance: 1, sign: 0x3c4044, plantSeed: 95 });
// dark wood cladding, white roofs (OSM: wood, brown, white skillion roofs)
export const energyacademy = makeOffice({ id: 'energyacademy', style: 'punched', cuts: [-15, 12, 28], heights: [18, 24, 20, 14], fh: 4.0, mastH: 4, wall: [0x784b37, G_PLAIN], roof: 0xe8e8e8, parapet: 0xe8e8e8, ground: 4.2, win: { w: 2.0, h: 2.4, pitch: 3.6, margin: 1.6, frame: 0xe8e8e8 }, entrance: 1, sign: 0x3c4044, plantSeed: 99 });

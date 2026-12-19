import { HC, G_PLAIN, G_BRICK } from './herokit.js';

// Hero-landmarks stad 2, groep onderwijs: de universiteit en hogescholen van de stad (centrum en Zernike).
// Per gebouw: osm (de OSM-way, de bron van de voetafdruk), id, key (de naam zoals de kaart hem draagt), en de stijl
// (herostad2_kit.js). Het uiterlijk is een schatting uit de kennis van de gebouwen en, waar beschikbaar, uit Mapillary-
// waarnemingen (zie docs/LANDMARKS-HERO-STAD2.md); er staan nergens opschriften of logo's op de gevels.
export const ONDERWIJS = [
  { osm: 898083900, id: 'harmonie', key: 'Harmoniegebouw', style: { wall: 0xb5a58c, wallGroup: G_PLAIN, trim: 0xd8d2c4, mode: 'ribbon', floorH: 3.9, win: { w: 1.6, h: 2.1, pitch: 2.4 }, base: { h: 4.6, mode: 'glass' } } },
  { osm: 268450359, id: 'linnaeusborg', key: 'Linnaeusborg', style: { wall: 0x8fa0a8, wallGroup: G_PLAIN, mode: 'curtain', glass: 0x3b5360, trim: 0xb9c0c4, floorH: 3.9, win: { pitch: 1.8 }, entrance: { w: 4 } } },
  { osm: 268450344, id: 'aletta', key: 'Aletta Jacobshal', style: { wall: HC.brick, mode: 'ribbon', floorH: 4.2, win: { h: 2.4, pitch: 2.6 } } },
];

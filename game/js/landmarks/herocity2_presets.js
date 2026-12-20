import { HC, G_PLAIN, G_BRICK, G_METAL } from './herokit.js';

// Hero-landmarks stad 2: stijlvoorbeelden per bouwtype en tijdperk (herocity2_kit.js, STYLE_DEFAULTS). Een gebouwspec noemt een
// preset en overschrijft alleen wat afwijkt (kleuren, ritme, plint, balkons). Kleuren zijn hexwaarden die de wereldkleurpas
// naar het ontwerpsysteem trekt. Geen opschriften en geen logo's: gevels zijn kaal.
export const PRESETS = {
  // 19e eeuw en begin 20e eeuw: donkerrode baksteen, witte kozijnen, hoge ramen, bakstenen kroonlijst
  historisch: { wall: 0x8a4a38, wallGroup: G_BRICK, trim: 0xe8e2d2, mode: 'punched', floorH: 3.6, win: { w: 1.15, h: 2.0, pitch: 2.1, sill: 0.8 }, roof: { kind: 'auto', color: HC.slateDark, parapet: 0.6 } },
  // jaren 50 tot 70: baksteen met doorlopende raamstroken
  baksteen_naoorlogs: { wall: 0xa05a40, wallGroup: G_BRICK, trim: 0xcdc6b6, mode: 'ribbon', floorH: 3.5, win: { h: 1.5, pitch: 2.4 } },
  // jaren 60 en 70: beton met raamstroken en grijze borstweringen
  beton: { wall: 0xb4afa4, wallGroup: G_PLAIN, trim: 0x98948b, mode: 'ribbon', floorH: 3.6, win: { h: 1.7, pitch: 3.0 } },
  // gevel van glas (kantoor- en onderwijsgebouwen vanaf de jaren 90)
  glas: { wall: 0x8fa0a8, wallGroup: G_PLAIN, mode: 'curtain', glass: 0x3b5360, trim: 0xaab3b8, floorH: 3.9, win: { pitch: 1.8 }, base: { h: 4.6, mode: 'glass' } },
  blauwglas: { wall: 0x3a4d7a, wallGroup: G_PLAIN, mode: 'curtain', glass: 0x24365f, trim: 0x9aa5ab, floorH: 3.9, win: { pitch: 1.8 }, base: { h: 4.6, mode: 'glass' } },
  // woontoren en flat: baksteen met balkons
  flat_baksteen: { wall: 0x98503a, wallGroup: G_BRICK, trim: 0xd6d0c2, mode: 'punched', floorH: 2.9, win: { w: 1.5, h: 1.5, pitch: 3.0, sill: 0.9 }, balcony: { depth: 1.6, w: 2.4, step: 1, skip: 0.25 } },
  flat_wit: { wall: 0xe3dfd5, wallGroup: G_PLAIN, trim: 0xc7c1b3, mode: 'punched', floorH: 2.9, win: { w: 1.5, h: 1.5, pitch: 3.0, sill: 0.9 }, balcony: { depth: 1.6, w: 2.4, step: 1, skip: 0.25 } },
  flat_beton: { wall: 0xb8b3a8, wallGroup: G_PLAIN, trim: 0x8f8b82, mode: 'ribbon', floorH: 2.8, win: { h: 1.3, pitch: 2.8 }, balcony: { depth: 1.5, w: 3.0, step: 1, skip: 0.1 } },
  // zorg en grote kantoorachtige gebouwen: lichte gevel, raamstroken, glazen plint
  ziekenhuis: { wall: 0xb9b2a4, wallGroup: G_PLAIN, trim: 0xd8d2c4, mode: 'ribbon', floorH: 3.9, win: { h: 1.9, pitch: 2.6 }, base: { h: 4.6, mode: 'glass' } },
  school_baksteen: { wall: 0xa5523a, wallGroup: G_BRICK, trim: 0xd2cbbb, mode: 'punched', floorH: 3.8, win: { w: 1.4, h: 2.1, pitch: 2.6, sill: 0.9 } },
  // hallen: gesloten gevel met ribben en een raamstrook bovenin
  hal: { wall: 0xc9ccce, wallGroup: G_METAL, trim: 0x8d9296, mode: 'blind', floorH: 4.0, win: { pitch: 3 }, roof: { kind: 'auto', color: HC.charcoal, parapet: 0.5 } },
  hal_baksteen: { wall: 0xa5523a, wallGroup: G_BRICK, trim: 0xbdb7a8, mode: 'blind', floorH: 4.0, win: { pitch: 3 } },
  winkel: { wall: 0xcfc9bb, wallGroup: G_PLAIN, trim: 0x9a968d, mode: 'ribbon', floorH: 4.4, win: { h: 1.6, pitch: 3.2 }, base: { h: 5.0, mode: 'glass' } },
  toren: { wall: 0xb5ada0, wallGroup: G_PLAIN, trim: 0x8f8b82, mode: 'ribbon', floorH: 3.2, win: { h: 1.6, pitch: 2.6 } },
};

import { HC } from './herokit.js';

// Hero-steden: what the buildings LOOK like, as data (docs/LANDMARKS-HERO-STEDEN.md). Per slug an override of BASE_LOOK (herosteden_core.js)
// and the group's own keys. Source: what the street view (Mapillary, CC BY-SA 4.0; images not kept, only this data) and the building
// data show; `bron` says which. Names and signs are invented: no brand, company or person is written on any building.
// Colours are hex; wall groups: 0 plain, 1 brick (brick texture).
export const LOOKS = {
  maarshorst: { bron: 'bag+osm', floors: 17, ground: 3.6, wall: 0xb9b4a6, group: 0, plinthColor: 0x8a8a86, win: { w: 1.5, h: 1.5, pitch: 3.2, margin: 1.4 }, balcony: { faces: 4, every: 2, from: 0 }, bandEvery: 1, band: HC.whiteStone, copingColor: HC.whiteStone },
  hoogepoort: { bron: 'bag+osm', floors: 13, ground: 3.6, wall: 0xc8c0b0, group: 0, win: { w: 1.5, h: 1.5, pitch: 3.4 }, balcony: { faces: 2, every: 2 }, bandEvery: 1, band: HC.whiteStone },
  prinsflat: { bron: 'bag+osm', floors: 9, ground: 3.4, wall: 0xb89a7c, group: 1, win: { w: 1.3, h: 1.5, pitch: 3.0 }, balcony: { faces: 2, every: 2 }, bandEvery: 1 },
  kroonflat: { bron: 'bag+osm', floors: 8, ground: 3.4, wall: 0xcfc9bc, group: 0, win: { w: 1.4, h: 1.6, pitch: 3.2 }, balcony: { faces: 2, every: 1 }, bandEvery: 1, band: HC.whiteStone },
  delfzijlflat: { bron: 'bag+osm', maxWin: 380, floors: 12, ground: 3.4, wall: 0xb3ab9a, group: 0, win: { w: 1.4, h: 1.5, pitch: 3.6 }, balcony: { faces: 2, every: 2 }, bandEvery: 1, band: HC.whiteStone },
  zuidhornflat: { bron: 'bag+osm', floors: 7, ground: 3.4, wall: 0xa95b44, group: 1, win: { w: 1.3, h: 1.5, pitch: 3.2 }, balcony: { faces: 2, every: 2 }, bandEvery: 2 },
  julsingha: { bron: 'bag+osm', floors: 3, ground: 3.4, wall: 0xb06a4a, group: 1, win: { w: 1.4, h: 1.5, pitch: 3.2 }, balcony: { faces: 2, every: 2 }, bandEvery: 0 },
  veenschouwburg: { bron: 'osm', floors: 2, ground: 4.6, mainH: 9.5, wall: 0x9a8f80, group: 0, win: { w: 1.6, h: 1.6, pitch: 4.2 }, flyW: 0.4, flyD: 0.5 },
  klinkerhuis: { bron: 'bag+osm', floors: 3, ground: 4.2, wall: 0xa9553d, group: 1, win: { w: 1.5, h: 1.7, pitch: 3.6 }, mainH: 11, flyW: 0.35, flyD: 0.5 },
  raadhuisharen: { bron: 'bag+osm', floors: 4, ground: 3.6, wall: 0xb8b0a0, group: 0, win: { w: 2.2, h: 1.6, pitch: 3.2 }, bandEvery: 1, band: HC.whiteStone },
  gemeentehuishoogezand: { bron: 'bag+osm', floors: 3, ground: 3.6, wall: 0x9e5a42, group: 1, win: { w: 1.8, h: 1.6, pitch: 3.6 }, bandEvery: 0 },
  burcht: { bron: 'bag+osm', floors: 6, ground: 3.6, wall: 0xa24f3a, group: 1, win: { w: 1.4, h: 1.6, pitch: 3.2 }, bandEvery: 1 },
  eemsmondgebouw: { bron: 'bag+osm', floors: 8, ground: 3.6, wall: 0xaaa597, group: 0, win: { w: 1.8, h: 1.6, pitch: 3.2 }, bandEvery: 1, band: HC.whiteStone },
  ziekenhuisstadskanaal: { bron: 'bag+osm', maxWin: 230, minWin: 5, l1MinWin: 9, tri1: [600, 8500], floors: 4, ground: 4.0, wall: 0xb6866a, group: 1, win: { w: 2.2, h: 1.5, pitch: 3.4 }, bandEvery: 1 },
  medischcentrumhoogezand: { bron: 'bag+osm', floors: 2, ground: 3.4, wall: 0xb08060, group: 1, win: { w: 1.8, h: 1.5, pitch: 3.6 } },
  campuswinschoten: { bron: 'bag+osm', floors: 3, ground: 3.8, wall: 0xa85a40, group: 1, win: { w: 2.0, h: 1.7, pitch: 3.4 } },
  collegewinschoten: { bron: 'bag+osm', floors: 3, ground: 3.8, wall: 0xb9a888, group: 0, win: { w: 2.0, h: 1.7, pitch: 3.2 } },
  landbouwschoolwinsum: { bron: 'bag+osm', floors: 1, ground: 0, parapet: 0.7, wall: 0xa85a40, group: 1, win: { w: 2.0, h: 1.6, pitch: 4.0, sillH: 0.9 } },
  brinken: { bron: 'bag+osm', floors: 3, ground: 4.5, wall: 0xb9a888, group: 0, gwin: { w: 3.4, h: 3.0, sillH: 0.4, pitch: 4.2 }, win: { w: 1.6, h: 1.4, pitch: 3.6 } },
  liekeblom: { bron: 'bag+osm', floors: 1, ground: 0, parapet: 0.8, wall: 0xb5a58e, group: 0, win: { w: 3.4, h: 2.8, sillH: 0.4, pitch: 4.4 } },
  veeno: { bron: 'bag+osm', roofAt: 'hmax', floors: 1, ground: 0, parapet: 0.8, wall: 0xa9553d, group: 1, win: { w: 3.4, h: 2.4, sillH: 0.4, pitch: 4.4 } },
  magazijnhoogezand: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 1.0, wall: 0xaab0b0, group: 0, clerestory: 2.4, win: { pitch: 8 }, silos: [], maxWin: 400 },
  oudefabriekhoogezand: { bron: 'bag+osm', floors: 5, ground: 4.0, wall: 0x9a4a36, group: 1, win: { w: 1.8, h: 2.2, pitch: 4.0 }, bandEvery: 1 },
  steenfabriekpekela: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 0.9, wall: 0xb0b0a8, group: 0, clerestory: 2.0, win: { pitch: 10 } },
  steenfabriekdelfzijl: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 0.8, wall: 0xa85a40, group: 1, clerestory: 1.8, win: { pitch: 8 } },
  hoteldelfzijl: { bron: 'bag+osm', floors: 3, ground: 3.2, wall: 0xcfc9bc, group: 0, win: { w: 1.4, h: 1.5, pitch: 3.2 } },
  zwembadhoogezand: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 0.8, wall: 0xb4b8b8, group: 0, clerestory: 2.4, win: { pitch: 6 } },
  beemden: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 0.8, wall: 0xa85a40, group: 1, clerestory: 1.6, win: { pitch: 6 } },
  mencke: { bron: 'bag+osm', cladding: 1.4, tri0: [3500, 60000], floors: 1, ground: 0, parapet: 0.8, wall: 0xb4b8b8, group: 0, clerestory: 2.2, win: { pitch: 6 } },
};

import { HC } from './herokit.js';
import { PALET } from './herosteden_palet.js';

// Hero-steden: what the buildings LOOK like, as data (docs/LANDMARKS-HERO-STEDEN.md). Per slug an override of BASE_LOOK (herosteden_core.js)
// and the group's own keys. Source: what the street view (Mapillary, CC BY-SA 4.0; images not kept, only this data) and the building
// data show; `bron` says which. Names and signs are invented: no brand, company or person is written on any building.
// Colours are hex; wall groups: 0 plain, 1 brick (brick texture).
export const LOOKS = {
  maarshorst: { bron: 'mapillary: oranje-bruine baksteen, ramen in een regelmatig ritme, balkons met donkere hekken stapelen zich op de hoeken; platte kap', floors: 17, ground: 3.6, wall: 0xc4875a, group: 1, plinthColor: 0x8a8a86, win: { w: 1.3, h: 1.5, pitch: 3.1, margin: 1.4 }, balcony: { faces: 2, every: 3, offset: 1, rail: 0x3c4044, color: 0x8d8a84 }, bandEvery: 0 },
  hoogepoort: { bron: 'mapillary: donkerbruine baksteen, balkons met glazen hekken, de gevel springt terug', floors: 13, ground: 3.6, wall: 0x7a4a3a, group: 1, win: { w: 1.5, h: 1.5, pitch: 3.4 }, balcony: { faces: 2, every: 2, rail: HC.glassLight, color: 0x9a948a }, bandEvery: 0 },
  prinsflat: { bron: 'mapillary (deels): grijsbeige beton, balkons met glazen hekken boven een bakstenen winkelpassage', floors: 9, ground: 3.6, wall: 0xa8a290, group: 0, plinthColor: 0x7a3d2c, win: { w: 1.3, h: 1.5, pitch: 3.0 }, balcony: { faces: 2, every: 2, rail: HC.glassLight, color: 0xb0aaa0 }, bandEvery: 1, band: 0x9a9488 },
  kroonflat: { bron: 'bag+osm', floors: 8, ground: 3.4, wall: 0xcfc9bc, group: 0, win: { w: 1.4, h: 1.6, pitch: 3.2 }, balcony: { faces: 2, every: 1 }, bandEvery: 1, band: HC.whiteStone },
  delfzijlflat: { bron: 'bag+osm', maxWin: 380, floors: 12, ground: 3.4, wall: 0xb3ab9a, group: 0, win: { w: 1.4, h: 1.5, pitch: 3.6 }, balcony: { faces: 2, every: 2 }, bandEvery: 1, band: HC.whiteStone },
  zuidhornflat: { bron: 'bag+osm', floors: 7, ground: 3.4, wall: 0xa95b44, group: 1, win: { w: 1.3, h: 1.5, pitch: 3.2 }, balcony: { faces: 2, every: 2 }, bandEvery: 2 },
  julsingha: { bron: 'bag+osm', floors: 3, ground: 3.4, wall: 0xb06a4a, group: 1, win: { w: 1.4, h: 1.5, pitch: 3.2 }, balcony: { faces: 2, every: 2 }, bandEvery: 0 },
  veenschouwburg: { bron: 'mapillary: donkerrood bakstenen bovenvolume met smalle ramen, wit bandgeheel met ronde witte zuilen en een gebogen glazen gevel eronder, vlaggenmasten', floors: 2, ground: 4.6, mainH: 9.5, wall: 0x7b3f2e, group: 1, gwin: { w: 5.0, h: 3.9, sillH: 0.3, pitch: 6.0, color: 0xe6e2d8 }, win: { w: 1.0, h: 0.9, sillH: 1.4, pitch: 2.4 }, colonnade: { spacing: 6, r: 0.42, out: 2.2 }, flyW: 0.4, flyD: 0.5, copingColor: 0xe6e2d8 },
  klinkerhuis: { bron: 'mapillary: gebogen bovenvolume met verticale houten delen in warm oranjebruin boven een glazen gevel met bakstenen penanten', floors: 3, ground: 4.4, mainH: 11, wall: 0x9b5a3c, group: 1, gwin: { w: 3.4, h: 3.4, sillH: 0.3, pitch: 4.2, color: 0x9b5a3c }, upperPlain: { color: 0xc08a5a, ribs: 0.4 }, flyW: 0.35, flyD: 0.5, copingColor: 0xb87c50 },
  raadhuisharen: { bron: 'bag+osm', floors: 4, ground: 3.6, wall: 0xb8b0a0, group: 0, win: { w: 2.2, h: 1.6, pitch: 3.2 }, bandEvery: 1, band: HC.whiteStone },
  gemeentehuishoogezand: { bron: 'bag+osm', floors: 3, ground: 3.6, wall: 0x9e5a42, group: 1, win: { w: 1.8, h: 1.6, pitch: 3.6 }, bandEvery: 0 },
  burcht: { bron: 'mapillary: rode baksteen, witte kozijnen, rood-oranje zonneschermen boven de begane grond', floors: 6, ground: 3.6, wall: 0xa0462f, group: 1, win: { w: 1.4, h: 1.6, pitch: 3.2 }, bandEvery: 0, awnings: { pitch: 4, w: 3.2, d: 1.2, color: 0xc65a2a } },
  eemsmondgebouw: { bron: 'mapillary (2 beelden, 2 zijden): lichte betonpanelen met doorlopende vensterbanden, een donker beglaasde kopgevel, glazen onderbouw', floors: 8, ground: 3.8, wall: 0xd2cfc6, group: 0, gwin: { w: 2.8, h: 3.0, sillH: 0.3, pitch: 3.2, color: 0x6f7c80 }, win: { w: 2.4, h: 1.3, pitch: 3.2 }, bandEvery: 1, band: 0xb8b4aa },
  ziekenhuisstadskanaal: { bron: 'mapillary: witte en lichtgrijze metalen gevelplaten met lange vensterbanden, blauwe hekwerken, witte spantent boven de ingang, torentje met een groot letterbord', maxWin: 230, minWin: 5, l1MinWin: 9, tri1: [600, 8500], floors: 4, ground: 4.0, wall: 0xe2e2de, group: 0, win: { w: 2.6, h: 1.3, pitch: 3.4 }, bandEvery: 1, band: 0xcfd2d4, tents: 3, portalW: 12 },
  medischcentrumhoogezand: { bron: 'bag+osm', floors: 2, ground: 3.4, wall: 0xb08060, group: 1, win: { w: 1.8, h: 1.5, pitch: 3.6 } },
  campuswinschoten: { bron: 'bag+osm', floors: 3, ground: 3.8, wall: 0xa85a40, group: 1, win: { w: 2.0, h: 1.7, pitch: 3.4 } },
  collegewinschoten: { bron: 'mapillary (1 beeld): donkerblauwe gevelpanelen met vensterbanden boven een grijze plint', floors: 3, ground: 3.8, wall: 0x31507f, group: 0, plinthColor: 0x8a8a86, win: { w: 2.4, h: 1.4, pitch: 3.2 } },
  landbouwschoolwinsum: { bron: 'bag+osm', floors: 1, ground: 0, parapet: 0.7, wall: 0xa85a40, group: 1, win: { w: 2.0, h: 1.6, pitch: 4.0, sillH: 0.9 } },
  brinken: { bron: 'mapillary (winkelstraat): rode baksteen met donkergrijze winkelpuien op de begane grond, balkons erboven', floors: 3, ground: 4.5, wall: 0x9a5a44, group: 1, gwin: { w: 3.4, h: 3.0, sillH: 0.4, pitch: 4.2, color: 0x3c4044 }, win: { w: 1.6, h: 1.4, pitch: 3.6 }, balcony: { faces: 1, every: 3, rail: HC.glassLight, color: 0xb0aaa0 } },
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

// Tweede Mapillary-ronde (contactbladen van 3 beelden per gebouw; alleen wat er te zien was, als data; zie docs/LANDMARKS-HERO-STEDEN.md)
Object.assign(LOOKS, {
  flatstadskanaal2: { bron: 'mapillary (2 beelden): donkerrode baksteen, balkonreeksen langs de hoek, een glazen winkelplint', wall: 0x6e3a30, group: 1, ground: 3.8, balcony: { faces: 2, every: 2, rail: 0x3c4044, color: 0x8d8a84 } },
  flathoogezand3: { bron: 'mapillary (2 beelden): licht beton met gele baksteen en doorlopende balkons', maxWin: 300, wall: 0xd8cfb4, group: 0, balcony: { faces: 2, every: 2, rail: HC.glassLight, color: 0xe6e0d4 } },
  flatmusselkanaal: { bron: 'mapillary (2 beelden): rood-bruine baksteen, grijze balkons, zeven lagen', wall: 0x8a3b32, group: 1, balcony: { faces: 2, every: 2, rail: 0x6a7076, color: 0xa8a8a2 } },
  winkelhoogezand: { bron: 'mapillary (2 beelden): donkerblauwe stalen gevelplaten met een lichte band, laag volume langs de weg', wall: 0x2c4a63, group: 0, cladding: 1.2 },
  flatstadskanaal4: { bron: 'mapillary (3 beelden): bleek beton met witte balkonplaten en vensterbanden uit de jaren zestig, een bruine bakstenen kop', wall: 0xd2cdbf, group: 0, bandEvery: 1, band: 0xf0ece2, balcony: { faces: 2, every: 1, rail: 0xcfd2d4, color: 0xf0ece2 } },
  kantoorstadskanaal: { bron: 'mapillary (3 beelden): donkerrood-bruine baksteen met brede vensterbanden', wall: 0x7c4638, group: 1 },
  kantoorveendam: { bron: 'mapillary (2 beelden): rood-bruine baksteen met glazen trappenhuis', wall: 0x8e4a3c, group: 1 },
  raethuys: { bron: 'mapillary (3 beelden): hoge toren in donker paarsbruine baksteen met balkons', wall: 0x6a4a46, group: 1, balcony: { faces: 2, every: 2, rail: 0x3c4044, color: 0x8d8a84 } },
});

// Appingedam, de huizen aan het Damsterdiep met hangende keukens (Mapillary, 2 beelden: bakstenen huizen, een crèmewit huis met rode luiken en een leien dak, een verweerde gevel met klimop)
Object.assign(LOOKS, {
  gemeentehuiszoutkamp: { bron: 'geschat: klein gemeentehuis, baksteen', floors: 2, ground: 3.2, wall: 0xa95b44, group: 1, win: { w: 1.2, h: 1.6, pitch: 2.8, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
  appingedamkeukens1: { bron: 'mapillary (1 beeld): crèmewit gepleisterd huis met rode luiken en een leien dak aan het water', floors: 3, ground: 3.0, plinth: 0.5, parapet: 0.3, wall: 0xe9e4d4, group: 0, roofTile: 0x4d5561, kitchen: 0xe9e4d4, win: { w: 1.0, h: 1.5, pitch: 2.8, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
  appingedamkeukens2: { bron: 'geschat: baksteen, steil pannendak', floors: 3, ground: 3.0, plinth: 0.5, parapet: 0.3, wall: 0xa4553f, group: 1, kitchen: 0x8a4a38, win: { w: 1.0, h: 1.5, pitch: 2.8, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
  appingedamkeukens3: { bron: 'mapillary (1 beeld): verweerde bakstenen gevel met klimop en smalle hoge ramen', floors: 3, ground: 3.0, plinth: 0.5, parapet: 0.3, wall: 0x9a8a72, group: 1, kitchen: 0x9a8a72, win: { w: 0.9, h: 1.7, pitch: 2.6, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
  appingedamkeukens4: { bron: 'geschat: baksteen, steil pannendak', floors: 3, ground: 3.0, plinth: 0.5, parapet: 0.3, wall: 0xa95b44, group: 1, kitchen: 0x8a4a38, win: { w: 1.0, h: 1.5, pitch: 2.8, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
  appingedamkeukens5: { bron: 'geschat: baksteen, steil pannendak', floors: 2, ground: 3.0, plinth: 0.5, parapet: 0.3, wall: 0xb06a4a, group: 1, kitchen: 0x8a4a38, win: { w: 1.0, h: 1.5, pitch: 2.8, margin: 0.9 }, tri0: [1500, 60000], tri1: [300, 6500] },
});

// Buildings nobody looked at in the street view: a palette and a rhythm from the year, the height and the kind (deterministic per slug).
// These are ESTIMATES (the look file says `bron: 'geschat'`); the footprint, height and position are real.
const hashN = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const BRICKS = [0xa95b44, 0x9a5a44, 0xb06a4a, 0xa0462f, 0x8e4f3a, 0xb3714f], LIGHT = [0xcfc9bc, 0xc8c0b0, 0xb9b4a6, 0xd4c9b0], GREY = [0xaab0b0, 0xb4b8b8, 0xa8aeb4];
export function autoLook(d) {
  const y = parseInt(d.year, 10) || 1985, hn = hashN(d.slug), brick = y < 1975 || hn % 3 !== 0;
  const wall = brick ? BRICKS[hn % BRICKS.length] : LIGHT[hn % LIGHT.length];
  const L = { bron: 'geschat', wall, group: brick ? 1 : 0 };
  const h = d.h;
  switch (d.arch) {
    case 'toren': case 'strook':
      Object.assign(L, { floors: Math.max(2, Math.round((h - 0.9 - 3.4) / 3.0) + 1), ground: 3.4, win: { w: 1.3, h: 1.5, pitch: 3.1 }, balcony: y >= 1985 ? { faces: 2, every: 2, rail: HC.glassLight, color: 0xb0aaa0 } : { faces: 2, every: 3 }, bandEvery: brick ? 0 : 1, band: HC.whiteStone, maxWin: 340 });
      break;
    case 'kantoor': Object.assign(L, { floors: Math.max(2, Math.round(h / 3.6)), ground: 3.8, win: { w: 2.0, h: 1.6, pitch: 3.4 }, bandEvery: 1, wall: brick ? wall : GREY[hn % 3], group: brick ? 1 : 0 }); break;
    case 'ziekenhuis': Object.assign(L, { floors: Math.max(2, Math.round(h / 3.8)), ground: 4.0, win: { w: 2.2, h: 1.5, pitch: 3.4 }, bandEvery: 1, maxWin: 260, minWin: 4, l1MinWin: 8, tri1: [600, 8500] }); break;
    case 'school': Object.assign(L, { floors: Math.max(1, Math.round(h / 3.8)), ground: h > 6 ? 3.8 : 0, parapet: 0.8, win: { w: 2.0, h: 1.7, pitch: 3.4 }, maxWin: 300, minWin: 3.4 }); break;
    case 'winkelcentrum': Object.assign(L, h > 9 ? { floors: Math.max(2, Math.round((h - 0.9) / 4)), ground: 4.5, gwin: { w: 3.4, h: 3.0, sillH: 0.4, pitch: 4.2, color: 0x3c4044 }, win: { w: 1.6, h: 1.4, pitch: 3.6 } } : { floors: 1, ground: 0, parapet: 0.8, win: { w: 3.4, h: Math.max(1.4, h - 2.2), sillH: 0.4, pitch: 4.4 } }, { maxWin: 300 }); break;
    case 'fabriek': Object.assign(L, { floors: 1, ground: 0, parapet: 0.9, wall: GREY[hn % 3], group: 0, clerestory: Math.min(2.4, h * 0.3), cladding: 1.4, tri0: [3500, 60000], win: { pitch: 8 } }); break;
    case 'hotel': Object.assign(L, { floors: Math.max(2, Math.round(h / 3.2)), ground: 3.2, win: { w: 1.4, h: 1.5, pitch: 3.2 } }); break;
    case 'sporthal': Object.assign(L, { floors: 1, ground: 0, parapet: 0.8, clerestory: Math.min(2.2, h * 0.3), cladding: 1.4, tri0: [3500, 60000], win: { pitch: 6 } }); break;
    case 'keuken': Object.assign(L, { floors: 3, ground: 3.0, parapet: 0.3, win: { w: 1.0, h: 1.5, pitch: 2.8 } }); break;
    default: break;
  }
  return L;
}
export const lookOf = (d) => { const a = { ...autoLook(d), ...(PALET[d.slug] || {}) }, o = LOOKS[d.slug] || {}; return { ...a, ...o, win: { ...(a.win || {}), ...(o.win || {}) } }; };

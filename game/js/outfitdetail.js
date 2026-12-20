// Kleding met meer detail (#1151): wat een stuk extra heeft (patronen uit de atlas, reflecterende banden, kragen, zakken, riemen, helmranden),
// als pure data, en de pure rekenlaag eromheen: de lijst per outfit, de driehoekenbegroting, de "patroonkaart" (een platte afbeelding van wat je ziet)
// en de kleurhistogrammen waarmee de test controleert dat een supportershirt groen-wit gestreept is en een agent donkerblauw met een lichte band.
// Zonder three of DOM (scripts/kleding_detail_test.mjs draait alles in gewone node); models3d_outfitdetail.js zet de vlakken om in meshes.
//
// Hoe het in het spel zit (prestatie-eisen, stabiel 30 fps op middelmatige hardware):
//   - geen extra materiaal per outfit: alle vlakken delen het ene kledingmateriaal met vertexkleuren (models3d_clothing.js ACC_MAT);
//   - hoogstens vier extra meshes per figuur (borst, hoofd, twee armen), samen onder DETAIL_BUDGET driehoeken; een gedeelde geometrie per
//     combinatie van stukken en lichaamsvorm (de cache van models3d_outfitdetail.js);
//   - LOD: niveau 0 (menigte, op 30 tot 50 m) bewaart alleen de grote kleurblokken (strepen, reflecterende banden, helmkam, hoed met rand); niveau 1
//     (dichtbij) krijgt ook kragen, zakken, riem, embleem, tekst en de kleine onderdelen.
// Samen spelen: niets over het net. De outfit-code (clothing.js) draagt de stukken; elke client leidt het detail zelf uit dezelfde stukken af
// (DETAIL_VERSION in de galerij: een oudere client toont een nieuw stuk zonder detail en zonder fout).
import { ITEM_BY_ID, PALETTE, parsePiece, SLOT_IDS, LOOKS, LOOK_BY_ID, colorHex } from './clothingdata.js';
import { CAT_META } from './kledingcatalogus.js';
import { sampleCell, sampleCellHi, CHANNELS, hasCell } from './outfitatlas.js';
import { torsoRings, loftPolygon, polygonRadius } from './torsoshape.js';

export const DETAIL_VERSION = 2;   // 2 = met volume (kledingvolume.js); een oudere client (1) toont het stuk met de platte details
export const CHEST_Y = 1.07;      // de borstbot (PERSON_RIG.CHEST_Y)
export const NECK_Y = 1.49, HEAD_Y = 1.655;
const HEAD_LOCAL = HEAD_Y - NECK_Y;
export const DETAIL_BUDGET = Object.freeze({ trisNear: 900, trisFar: 420, meshes: 4, partsNear: 40 });
export const REFLECT = 0xdde4a6; // lichtgele reflecterende tint: één kleur voor alle reflectie, ook op afstand te zien

const NAMED = {
  wit: 0xe8e6e0, zwart: 0x1c1c1e, goud: 0xc9a24a, zilver: 0xc8ccd0, geel: 0xe6c84a, felrood: 0xc13a2e, marine: 0x1f2a4a, groen: 0x1e9e56, donkergroen: 0x1e6e44,
  lens: 0x8a8f98, antraciet: 0x26262a, bordeaux: 0x7a1f1f, reflect: REFLECT, groenwit: 0x1f8a4c,
  leder: 0x16181c, koper: 0xb8a060, hout: 0x5a4632, bandgrijs: 0x3a3a3e, hemd: 0xd8d4cc,
};
export function shadeHex(hex, f) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
}
export const lumaOf = (hex) => (0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255)) / 255;
// Een kleurverwijzing uit de data: een getal, een naam, of iets wat van het stuk afhangt (base = de kleur van het stuk, niet getekend).
export function resolveColor(tok, base) {
  if (typeof tok === 'number') return tok;
  if (tok === 'base' || tok === 'base!') return base;
  if (tok === 'shade') return shadeHex(base, 0.72);
  if (tok === 'light') return shadeHex(base, 1.3);
  if (tok === 'soft') return shadeHex(base, 0.9);   // stofstructuur: een tint naast de stofkleur, geen vlek
  if (tok === 'lit') return shadeHex(base, base > 0x808080 ? 1.04 : 1.18);
  if (tok === 'contrast') return lumaOf(base) > 0.5 ? NAMED.donkergroen : NAMED.wit;
  return NAMED[tok] != null ? NAMED[tok] : base;
}

export const DETAIL_NAMES = Object.freeze(Object.keys(NAMED));
const PI = Math.PI;
// ------------------------------------------------------------------------------------------------ de onderdelen (pure data)
// decal: een patroonvak uit de atlas op het oppervlak van de romp; y0 tot y1 (hoogte, zoals de ringen in torsoshape.js), a0 tot a1 (hoek, 0 is voor,
//        pi is achter); ch = de kleuren van de kanalen a tot d; cols x rows is de bemonstering.
// box:   een kleine doos op de romp (zak, radio, epaulet), size = [diepte, hoogte, breedte].
// hbox, hring: kleine onderdelen aan het hoofd (kam, nekflap, rand); armring: een ring om elke onderarm (reflectie, boord).
const D = (cell, ch, y0, y1, a0, a1, o = {}) => ({ k: 'decal', cell, ch, y0, y1, a0, a1, cols: o.cols ?? 16, rows: o.rows ?? 8, lift: o.lift ?? 0.004, lod: o.lod ?? 0, hi: !!o.hi, u0: o.u0 ?? 0, u1: o.u1 ?? 1 });
const BX = (ang, y, size, color, o = {}) => ({ k: 'box', ang, y, size, color, lift: o.lift ?? 0.002, lod: o.lod ?? 1 });
const HB = (pos, size, color, o = {}) => ({ k: 'hbox', pos, size, color, lod: o.lod ?? 0 });
const HR = (dy, rx, rz, h, n, color, o = {}) => ({ k: 'hring', dy, rx, rz, h, n, color, lod: o.lod ?? 0, t: o.t ?? 0.012 });
const AR = (y, r, h, n, color, o = {}) => ({ k: 'armring', y, r, h, n, color, lod: o.lod ?? 1 });
// een zak, een kraag en knopen komen vaak voor
const ZAK = (c, y0, y1, w = 0.8, lod = 1) => D('zak', ['base', 'shade'], y0, y1, c - w / 2, c + w / 2, { cols: 16, rows: 8, lod, lift: 0.005 });
const KRAAG = (y0 = 1.35, y1 = 1.47, lod = 1) => D('kraag', ['base', 'shade'], y0, y1, -1.7, 1.7, { cols: 16, rows: 8, lod });
const ZAKKEN = (y0, y1, c = 0.62) => [ZAK(c, y0, y1), ZAK(-c, y0, y1)];

const BAND_ROND = D('reflect_band', ['base'], 1.1, 1.3, -PI, PI, { cols: 16, rows: 16 });
const HIVIS = (lod2 = 1) => [
  D('reflect_band', ['base'], 0.88, 1.08, -PI, PI, { cols: 16, rows: 16 }),
  D('reflect_band', ['base'], 1.2, 1.4, -PI, PI, { cols: 16, rows: 16 }),
  D('bretels', ['base'], 1.1, 1.42, -1.15, 1.15, { cols: 32, rows: 4, lift: 0.006 }),
  D('bretels', ['base'], 1.1, 1.42, PI - 1.15, PI + 1.15, { cols: 32, rows: 4, lift: 0.006 }),
  ...(lod2 ? [KRAAG(1.38, 1.47)] : []),
];

export const DETAIL_DEFS = {
  // ---- politie: algemeen Nederlands uiterlijk, geen embleem of lettertype van het korps
  dienstoverhemd: { parts: [
    ZAK(0.5, 1.2, 1.28, 0.8), D('naad', ['base', 'shade'], 1.34, 1.46, 1.0, 1.5, { cols: 4, rows: 4, lod: 1 }), D('naad', ['base', 'shade'], 1.34, 1.46, -1.5, -1.0, { cols: 4, rows: 4, lod: 1 }),
    BX(1.15, 1.4, [0.012, 0.012, 0.07], 'shade', { lod: 1 }), BX(-1.15, 1.4, [0.012, 0.012, 0.07], 'shade', { lod: 1 }), KRAAG(1.38, 1.47),
  ] },
  dienstvest: { parts: [
    D('reflect_band', ['base'], 1.1, 1.3, -PI, PI, { cols: 16, rows: 16 }),                               // de brede reflecterende borstband
    D('tekst_politie', ['base', 'wit'], 1.12, 1.28, PI - 1.3, PI + 1.3, { cols: 32, rows: 16, lift: 0.005, lod: 1 }),   // het algemene woord, op de rug
    D('embleem_ster', ['zilver', 0, 'marine'], 1.2, 1.3, -0.2, 1.2, { cols: 32, rows: 16, lift: 0.006, lod: 1 }),
    ZAK(0.62, 0.98, 1.06), ZAK(-0.62, 0.98, 1.06),
    D('riem', ['leder', 0, 'koper'], 0.86, 1.02, -PI, PI, { cols: 16, rows: 16, lift: 0.006, lod: 1 }),
    BX(1.5, 0.97, [0.04, 0.1, 0.05], 'leder'), BX(-1.35, 0.94, [0.045, 0.14, 0.06], 'leder'), BX(0.7, 1.3, [0.025, 0.07, 0.035], 'leder'),
  ] },
  // ---- supporter van de verzonnen club De Stadjers
  supportershirt: { parts: [
    D('streep_v', ['base', 'wit'], 0.84, 1.47, -PI, PI, { cols: 32, rows: 1, lift: 0.0035 }),
    D('wapen_stad', ['donkergroen', 'wit', 'zwart'], 1.2, 1.34, 0.12, 0.98, { cols: 16, rows: 16, lift: 0.007, lod: 1 }),   // links op de borst (positieve hoek = links), niet uitgerekt over de hele voorkant
    D('naad', ['base', 'wit'], 1.4, 1.47, -1.0, 1.0, { cols: 4, rows: 2, lod: 1 }),
  ] },
  supportersmuts: { parts: [HB([-0.005, 0.15, 0], [0.05, 0.05, 0.05], 'wit', { lod: 1 }), HR(0.04, 0.117, 0.105, 0.022, 10, 'wit')] },
  clubvlag: { parts: [
    BX(PI, 1.5, [0.016, 1.0, 0.016], 'hout', { lift: 0.03, lod: 0 }),
    BX(PI, 1.88, [0.012, 0.28, 0.14], 'groen', { lift: 0.032, lod: 0 }),
  ] },
  // ---- hulpdiensten
  brandweerjas: { parts: [
    D('reflect_dubbel', ['base'], 0.98, 1.3, -PI, PI, { cols: 16, rows: 16 }), KRAAG(1.36, 1.47), ...ZAKKEN(0.98, 1.06), AR(-0.12, 0.052, 0.035, 6, 'reflect'),
  ] },
  brandweerhelm: { parts: [
    HB([0, 0.14, 0], [0.2, 0.026, 0.028], 'shade'), HB([-0.108, -0.01, 0], [0.034, 0.1, 0.17], 'base'), HB([0.108, 0.09, 0], [0.012, 0.05, 0.062], 'zilver', { lod: 1 }),
  ] },
  ambulancejas: { parts: [
    D('reflect_dubbel', ['base'], 0.98, 1.3, -PI, PI, { cols: 16, rows: 16 }),
    D('kruis', ['contrast'], 1.1, 1.3, PI - 1.15, PI + 1.15, { cols: 32, rows: 16, lift: 0.006, lod: 1 }),
    D('kruis', ['contrast'], 1.22, 1.3, -0.5, 1.7, { cols: 32, rows: 16, lift: 0.006, lod: 1 }),
    KRAAG(1.36, 1.47), AR(-0.12, 0.052, 0.035, 6, 'reflect'),
  ] },
  hivisvest: { parts: HIVIS(true) },
  veiligheidsjas: { parts: HIVIS(true) },
  // ---- beroepen
  uniformjas: { parts: [
    ...ZAKKEN(0.98, 1.06), D('print_ring', ['geel', 'geel'], 1.2, 1.28, -0.35, 1.45, { cols: 32, rows: 16, lift: 0.006, lod: 1 }),
    BX(1.15, 1.4, [0.012, 0.012, 0.07], 'zilver'), BX(-1.15, 1.4, [0.012, 0.012, 0.07], 'zilver'), AR(-0.16, 0.052, 0.02, 6, 'geel'),
  ] },
  operatorpet: { parts: [HR(0.04, 0.116, 0.104, 0.02, 10, 'geel', { lod: 1 }), HB([0.11, 0.09, 0], [0.01, 0.028, 0.03], 'zilver', { lod: 1 })] },
  overall: { parts: [
    D('bretel_plat', ['base', 'shade'], 1.12, 1.44, -1.15, 1.15, { cols: 32, rows: 4, lift: 0.006 }), D('bretel_plat', ['base', 'shade'], 1.12, 1.44, PI - 1.15, PI + 1.15, { cols: 32, rows: 4, lift: 0.006 }),
    ZAK(0, 1.1, 1.22, 0.9), BX(0.55, 1.3, [0.01, 0.016, 0.016], 'goud'), BX(-0.55, 1.3, [0.01, 0.016, 0.016], 'goud'),
  ] },
  schipperjas: { parts: [D('knopen', ['base', 'shade'], 0.85, 1.4, -1.1, 1.1, { cols: 32, rows: 16, lod: 1 }), KRAAG(1.34, 1.48), ...ZAKKEN(0.95, 1.05)] },
  zuidwester: { parts: [HB([-0.1, -0.03, 0], [0.04, 0.13, 0.2], 'base'), HR(0.03, 0.116, 0.104, 0.02, 10, 'shade', { lod: 1 })] },
  horecaschort: { parts: [
    D('riem', ['base', 0, 'wit'], 0.86, 1.02, -PI, PI, { cols: 16, rows: 16, lift: 0.006, lod: 1 }), ZAK(0.45, 0.9, 0.98, 0.8), D('schort', ['base', 'shade'], 0.83, 1.3, -1.1, 1.1, { cols: 32, rows: 16, lift: 0.005, lod: 1 }),
  ] },
  koksjas: { parts: [D('dubbelrij', ['base', 'shade'], 0.85, 1.4, -1.1, 1.1, { cols: 32, rows: 16, lod: 1 }), KRAAG(1.34, 1.48), ZAK(0.62, 1.0, 1.08)] },
  schort: { parts: [ZAK(0, 0.9, 1.0, 0.9)] },
  bouwhelm: { parts: [HB([0, 0.135, 0], [0.18, 0.026, 0.03], 'shade'), HB([0.1, 0.03, 0], [0.04, 0.012, 0.19], 'shade', { lod: 1 })] },
  zonnehoed: { parts: [HR(0.062, 0.17, 0.165, 0.01, 10, 'base', { t: 0.07 }), HR(0.07, 0.112, 0.1, 0.02, 10, 'shade', { lod: 1, t: 0.012 })] },
  cameratas: { parts: [D('diag', ['base', 'bandgrijs'], 0.92, 1.4, -1.3, 1.3, { cols: 32, rows: 16, lod: 1 }), BX(0.35, 0.98, [0.07, 0.07, 0.11], 'zwart'), BX(0.35, 0.98, [0.12, 0.045, 0.045], 'lens')] },
  // ---- sport en feest
  wielershirt: { parts: [
    D('kleurblok', ['base', 'wit'], 1.2, 1.4, -PI, PI, { cols: 16, rows: 4 }), D('rits', ['base', 'zwart', 'zilver'], 1.2, 1.44, -0.8, 0.8, { cols: 32, rows: 16, lod: 1 }),
    ZAK(PI - 0.5, 0.92, 1.0, 0.8), ZAK(PI, 0.92, 1.0, 0.8), ZAK(PI + 0.5, 0.92, 1.0, 0.8),
  ] },
  fietshelm: { parts: [HB([0, 0.135, -0.04], [0.19, 0.016, 0.02], 'shade'), HB([0, 0.135, 0], [0.19, 0.016, 0.02], 'shade'), HB([0, 0.135, 0.04], [0.19, 0.016, 0.02], 'shade')] },
  clubshirt: { parts: [D('streep_zij', ['base', 'wit'], 0.92, 1.42, PI / 2 - 0.6, PI / 2 + 0.6, { cols: 32, rows: 4 }), D('streep_zij', ['base', 'wit'], 0.92, 1.42, -PI / 2 - 0.6, -PI / 2 + 0.6, { cols: 32, rows: 4 })] },
  'bandshirt.zwart': { parts: [D('print_blik', ['wit'], 1.15, 1.31, -0.65, 0.65, { cols: 32, rows: 16, lod: 1 })] },
  'bandshirt.antraciet': { parts: [D('print_golf', ['geel'], 1.15, 1.31, -0.65, 0.65, { cols: 32, rows: 16, lod: 1 })] },
  'bandshirt.bordeaux': { parts: [D('print_berg', ['wit'], 1.15, 1.31, -0.65, 0.65, { cols: 32, rows: 16, lod: 1 })] },
  'bandshirt.marine': { parts: [D('print_ring', ['geel', 'wit'], 1.15, 1.31, -0.65, 0.65, { cols: 32, rows: 16, lod: 1 })] },
  hoodie: { parts: [D('zak', ['base', 'shade'], 0.84, 1.0, -0.9, 0.9, { cols: 32, rows: 8, lod: 1, lift: 0.006 }), BX(0.22, 1.3, [0.006, 0.1, 0.008], 'wit'), BX(-0.22, 1.3, [0.006, 0.1, 0.008], 'wit')] },
  rugzak: { parts: [D('bretel_plat', ['base', 'shade'], 1.05, 1.42, -1.1, 1.1, { cols: 32, rows: 4, lod: 1, lift: 0.006 })] },
  colbert: { parts: [D('revers', ['base', 'shade'], 1.18, 1.42, -1.0, 1.0, { cols: 32, rows: 16, lod: 1 }), D('knopen', ['base', 'shade'], 0.9, 1.2, -0.5, 0.5, { cols: 32, rows: 16, lod: 1 }), ...ZAKKEN(0.96, 1.04), BX(0.62, 1.2, [0.008, 0.02, 0.05], 'wit')] },
  overhemd: { needsBare: true, parts: [D('das', ['bordeaux', 'hemd'], 1.12, 1.44, -0.9, 0.9, { cols: 32, rows: 16, lod: 1, lift: 0.005 }), KRAAG(1.38, 1.47), ZAK(0.5, 1.2, 1.28, 0.8)] },
  polo: { parts: [KRAAG(1.38, 1.47), D('knopen', ['base', 'shade'], 1.24, 1.4, -0.3, 0.3, { cols: 32, rows: 16, lod: 1 })] },
};
// blok B (kledingcatalogus.js): stofstructuur en parodielogo's als data uit de meta van het stuk: een patroonvak over de romp, een logo op de borst (leesbaar op L0, weg op L2+ door het lod)
for (const [id, m] of Object.entries(CAT_META)) {
  const it = ITEM_BY_ID[id];
  if (!it || DETAIL_DEFS[id] || !(m.stof || m.logo)) continue;
  const parts = [];
  if (m.stof && (it.slot === 'top' || it.slot === 'outer')) parts.push(D(m.stof, ['base', 'soft', 'lit'], 0.84, 1.47, -PI, PI, { cols: 32, rows: 8, lod: 1, lift: 0.003 }));
  // een klein embleem op de linkerborst (7 tot 8 cm breed, vierkante texels) met het woord eronder, niet over de hele borst uitgerekt (16 breed in een vak van 32 x 16)
  if (m.logo && m.plek === 'borst') parts.push(D('logo_' + m.logo, ['contrast', 'light'], 1.243, 1.357, 0.24, 0.62, { cols: 48, rows: 48, lod: 0, lift: 0.007, hi: true, u0: 0.25, u1: 0.75 }), D('tekst_' + m.logo, ['contrast', 'contrast'], 1.205, 1.283, 0.12, 0.74, { cols: 64, rows: 32, lod: 1, lift: 0.006, hi: true }));
  if (m.logo && m.plek === 'heup') parts.push(D('logo_' + m.logo, ['contrast', 'light'], 0.84, 0.95, 0.4, 0.9, { cols: 36, rows: 36, lod: 1, lift: 0.006, hi: true, u0: 0.25, u1: 0.75 }));
  if (m.logo && m.plek === 'pet') parts.push(HB([0.11, 0.075, 0], [0.012, 0.03, 0.045], 'contrast', { lod: 0 }));
  if (it.slot === 'hat' && it.kind === 'band') parts.push(HR(0.07, 0.118, 0.106, 0.03, 10, 'base'));
  if (parts.length) DETAIL_DEFS[id] = { parts };
}
for (const id of ['haarband', 'hoofdband', 'bandana']) DETAIL_DEFS[id] = { parts: [HR(id === 'bandana' ? 0.075 : 0.07, 0.118, 0.106, id === 'hoofdband' ? 0.045 : 0.03, 10, 'base'), ...(id === 'bandana' ? [HB([-0.1, 0.07, 0], [0.04, 0.04, 0.04], 'base', { lod: 1 })] : [])] };
DETAIL_DEFS.haarclip = { parts: [HB([0.0, 0.1, 0.1], [0.025, 0.012, 0.05], 'goud', { lod: 1 })] };
export const DETAIL_KEYS = Object.freeze(Object.keys(DETAIL_DEFS));
for (const [key, def] of Object.entries(DETAIL_DEFS)) {
  const id = key.split('.')[0];
  if (!ITEM_BY_ID[id]) throw new Error(`DETAIL_DEFS: onbekend stuk ${key}`);
  for (const p of def.parts) if (p.k === 'decal' && !hasCell(p.cell)) throw new Error(`DETAIL_DEFS ${key}: onbekend vak ${p.cell}`);
}

// ------------------------------------------------------------------------------------------------ de lijst bij een outfit
// worn: slot -> stuk. Geeft [{ key, hex, slot, def }] voor elk stuk met detail, in de volgorde van de lagen (onder naar boven).
const LAYER_ORDER = ['top', 'bottom', 'outer', 'shoes', 'hat', 'neck', 'back', 'hands', 'wrist', 'glasses', 'jewel', 'face', 'legs', 'guard'];
export function detailFor(worn) {
  const out = [];
  if (!worn) return out;
  for (const slot of LAYER_ORDER) {
    const x = worn[slot] ? parsePiece(worn[slot]) : null;
    if (!x) continue;
    const key = DETAIL_DEFS[`${x.item.id}.${x.color}`] ? `${x.item.id}.${x.color}` : x.item.id;
    const def = DETAIL_DEFS[key];
    if (!def || (def.needsBare && worn.outer)) continue;
    out.push({ key, hex: x.hex, slot, def });
  }
  return out;
}
// de compacte vorm voor look.detail (clothing.js outfitToLook): [[sleutel, kleur], ...] of null
export function detailLook(worn) {
  const list = detailFor(worn);
  return list.length ? list.map((e) => [e.key, e.hex]) : null;
}
export const entriesOfLook = (look) => (look || []).filter((e) => Array.isArray(e) && DETAIL_DEFS[e[0]]).map((e) => ({ key: e[0], hex: e[1] | 0, def: DETAIL_DEFS[e[0]] }));

// ------------------------------------------------------------------------------------------------ de vlakken (voor de meshes en de driehoekentelling)
// surface(y, ang) is de straal van de romp op die hoogte en in die richting (zie surfaceOf); level 0 = menigte (alleen de grote blokken), 1 = dichtbij.
export function surfaceOf(L) {
  const rings = torsoRings(L);
  return (y, ang) => polygonRadius(loftPolygon(rings, Math.max(0.84, Math.min(1.48, y))), ang);
}
export const DEFAULT_BODY = Object.freeze({ female: false, build: 'normal', age: 'adult' });
const MAX_SPAN = 0.4, MAX_H = 0.07;

function colorOfTok(ch, c, base) {
  const tok = c === 'r' ? 'reflect' : ch[CHANNELS[c]];
  if (tok == null || tok === 0 || tok === 'base') return null;
  return resolveColor(tok, base);
}

function decalQuads(p, base, surface, out) {
  const cols = p.cols, rows = p.rows;
  const sm = p.hi ? sampleCellHi : sampleCell, colorAt = (i, j) => { const c = sm(p.cell, p.u0 + (p.u1 - p.u0) * ((i + 0.5) / cols), (j + 0.5) / rows); return c === '.' ? null : colorOfTok(p.ch, c, base); };
  const aAt = (i) => p.a0 + ((p.a1 - p.a0) * i) / cols;
  const yAt = (j) => p.y1 - ((p.y1 - p.y0) * j) / rows;
  const dy = (p.y1 - p.y0) / rows;
  let open = new Map(); // `${i0}|${i1}|${kleur}` -> { i0, i1, j0, j1, c }
  const emit = (r) => {
    const A = (a, y) => { const rad = surface(y, a) + p.lift; return [rad * Math.cos(a), y - CHEST_Y, rad * Math.sin(a)]; };
    const a0 = aAt(r.i0), a1 = aAt(r.i1), yt = yAt(r.j0), yb = yAt(r.j1 + 1), am = (a0 + a1) / 2;
    out.push({ q: [A(a0, yt), A(a1, yt), A(a1, yb), A(a0, yb)], out: [Math.cos(am), 0, Math.sin(am)], c: r.c, lod: p.lod });
  };
  for (let j = 0; j < rows; j++) {
    const next = new Map();
    let i = 0;
    while (i < cols) {
      const c = colorAt(i, j);
      if (c == null) { i++; continue; }
      let e = i + 1;
      while (e < cols && colorAt(e, j) === c && (aAt(e + 1) - aAt(i)) * Math.sign(p.a1 - p.a0) <= MAX_SPAN) e++;
      const key = `${i}|${e}|${c}`;
      const prev = open.get(key);
      if (prev && (j - prev.j0 + 1) * dy <= MAX_H) { prev.j1 = j; next.set(key, prev); open.delete(key); } else next.set(key, { i0: i, i1: e, j0: j, j1: j, c });
      i = e;
    }
    for (const r of open.values()) emit(r);
    open = next;
  }
  for (const r of open.values()) emit(r);
}

// een gedraaide doos (zes vlakken): middelpunt, richtingen r (straal), u (omhoog), t (zij) en halve maten
function boxQuads(center, rv, uv, tv, size, color, lod, out) {
  const [dr, dh, dt] = size.map((s) => s / 2);
  const P = (a, b, c) => [center[0] + rv[0] * a + uv[0] * b + tv[0] * c, center[1] + rv[1] * a + uv[1] * b + tv[1] * c, center[2] + rv[2] * a + uv[2] * b + tv[2] * c];
  const faces = [
    [[dr, -dh, -dt], [dr, -dh, dt], [dr, dh, dt], [dr, dh, -dt], rv], [[-dr, -dh, dt], [-dr, -dh, -dt], [-dr, dh, -dt], [-dr, dh, dt], rv.map((v) => -v)],
    [[-dr, dh, -dt], [dr, dh, -dt], [dr, dh, dt], [-dr, dh, dt], uv], [[-dr, -dh, dt], [dr, -dh, dt], [dr, -dh, -dt], [-dr, -dh, -dt], uv.map((v) => -v)],
    [[-dr, -dh, dt], [dr, -dh, dt], [dr, dh, dt], [-dr, dh, dt], tv], [[dr, -dh, -dt], [-dr, -dh, -dt], [-dr, dh, -dt], [dr, dh, -dt], tv.map((v) => -v)],
  ];
  for (const f of faces) out.push({ q: [P(...f[0]), P(...f[1]), P(...f[2]), P(...f[3])], out: f[4], c: color, lod });
}

// Alle vlakken van een lijst stukken, per ouder: { chest, head, arm } met vlakken { q: [4 punten], out, c, lod }. lod 1 = alleen de grote blokken.
export function buildQuads(entries, surface, level = 1) {
  const g = { chest: [], head: [], arm: [] };
  for (const e of entries) {
    for (const p of e.def.parts) {
      if (p.lod > level) continue;
      if (p.k === 'decal') decalQuads({ ...p, ch: p.ch }, e.hex, surface, g.chest, p);
      else if (p.k === 'box') {
        const col = resolveColor(p.color, e.hex), r = surface(p.y, p.ang) + p.lift + p.size[0] / 2;
        const c = [r * Math.cos(p.ang), p.y - CHEST_Y, r * Math.sin(p.ang)];
        boxQuads(c, [Math.cos(p.ang), 0, Math.sin(p.ang)], [0, 1, 0], [-Math.sin(p.ang), 0, Math.cos(p.ang)], p.size, col, p.lod, g.chest);
      } else if (p.k === 'hbox') {
        boxQuads([p.pos[0], HEAD_LOCAL + p.pos[1], p.pos[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1], p.size, resolveColor(p.color, e.hex), p.lod, g.head);
      } else if (p.k === 'hring') {
        const col = resolveColor(p.color, e.hex);
        for (let k = 0; k < p.n; k++) {
          const a = (k / p.n) * PI * 2, cs = Math.cos(a), sn = Math.sin(a), seg = ((PI * 2) / p.n) * ((p.rx + p.rz) / 2) * 1.05;
          boxQuads([cs * p.rx, HEAD_LOCAL + p.dy, sn * p.rz], [cs, 0, sn], [0, 1, 0], [-sn, 0, cs], [p.t, p.h, seg], col, p.lod, g.head);
        }
      } else if (p.k === 'armring') {
        const col = resolveColor(p.color, e.hex);
        for (let k = 0; k < p.n; k++) {
          const a = (k / p.n) * PI * 2, cs = Math.cos(a), sn = Math.sin(a), seg = ((PI * 2) / p.n) * p.r * 1.1;
          boxQuads([cs * p.r, p.y, sn * p.r], [cs, 0, sn], [0, 1, 0], [-sn, 0, cs], [0.008, p.h, seg], col, p.lod, g.arm);
        }
      }
    }
  }
  return g;
}
// driehoeken en meshes (de arm telt twee keer: links en rechts delen één geometrie maar tekenen twee keer)
export function detailBudget(entries, surface, level = 1) {
  const g = buildQuads(entries, surface, level);
  const tris = (g.chest.length + g.head.length + g.arm.length * 2) * 2;
  const meshes = (g.chest.length ? 1 : 0) + (g.head.length ? 1 : 0) + (g.arm.length ? 2 : 0);
  return { tris, meshes, quads: g.chest.length + g.head.length + g.arm.length, chest: g.chest.length, head: g.head.length, arm: g.arm.length };
}

// ------------------------------------------------------------------------------------------------ de patroonkaart: een platte afbeelding van wat je ziet
// Een raster van kleuren (hex) per cel, voorkant of rug van een figuur, in vaste verhoudingen (hoofd, romp met mouwen, benen, schoenen). Gebruikt
// voor de herkenbaarheidstest en voor docs/kleding-galerij.html: de kaart is wat je op 30 tot 50 m ziet, niet wat de nabije mesh toont.
export const CARD = Object.freeze({ w: 48, h: 96, headEnd: 0.12, torsoEnd: 0.52, legsEnd: 0.92, sleeve: 0.15 });
const SKIN = 0xc79a76, HAIR_COLOR = 0x4a3a2a;
const SLEEVELESS = new Set(['bib', 'dress']);
const LONG_SLEEVE = new Set(['longsleeve', 'rolled', 'sweater', 'hoodie', 'jacket', 'coat', 'coatshort', 'blazer', 'raincoat', 'trackjack', 'kitlong']);
const LONG_LEGS = new Set(['jeans', 'trousers', 'trackpants']);

function decalColorAt(p, base, a, y) {
  if (y < p.y0 || y > p.y1) return null;
  let da = a;
  while (da < p.a0) da += PI * 2;
  while (da > p.a0 + PI * 2) da -= PI * 2;
  if (da > p.a1) return null;
  const c = sampleCell(p.cell, (da - p.a0) / (p.a1 - p.a0), (p.y1 - y) / (p.y1 - p.y0));
  return c === '.' ? null : colorOfTok(p.ch, c, base);
}

// worn: slot -> stuk; side: 'voor' of 'rug'; level: 0 (afstand) of 1 (dichtbij)
export function outfitCard(worn, { side = 'voor', level = 1 } = {}) {
  const { w, h } = CARD;
  const px = (slot) => (worn[slot] ? parsePiece(worn[slot]) : null);
  const top = px('top'), outer = px('outer'), bottom = px('bottom'), shoes = px('shoes'), hat = px('hat');
  const cover = outer && outer.item.kind !== 'bib' ? outer : null;
  const torsoBase = (outer ? outer.hex : top ? top.hex : 0xe3ddd0);
  const sleeveSrc = cover || top;
  const sleeveKind = sleeveSrc ? sleeveSrc.item.kind : 'tee';
  const sleeveHex = sleeveSrc ? sleeveSrc.hex : 0xe3ddd0;
  const longSleeve = LONG_SLEEVE.has(sleeveKind);
  const bare = !sleeveSrc || SLEEVELESS.has(sleeveKind);
  const bottomHex = bottom ? bottom.hex : (top && top.item.kind === 'dress' ? top.hex : 0x3a4d6e);
  const longLegs = !bottom || LONG_LEGS.has(bottom.item.kind);
  const entries = detailFor(worn).filter((e) => e.def.parts.some((p) => p.lod <= level));
  const rows = [];
  const ty0 = CARD.headEnd * h, ty1 = CARD.torsoEnd * h;
  for (let j = 0; j < h; j++) {
    const row = [];
    const v = j / h;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      let c;
      if (v < CARD.headEnd) {
        const inHead = u > 0.3 && u < 0.7;
        c = !inHead ? null : hat && v < CARD.headEnd * 0.45 ? hat.hex : v < CARD.headEnd * 0.35 ? HAIR_COLOR : SKIN;
        if (inHead && hat && v < CARD.headEnd * 0.62 && (hat.item.kind === 'flatcap' && (u < 0.34 || u > 0.66 || v < CARD.headEnd * 0.5))) c = hat.hex;
      } else if (v < CARD.torsoEnd) {
        const tv = (j - ty0) / (ty1 - ty0);
        const y = 1.485 - tv * (1.485 - 0.83);
        if (u < CARD.sleeve || u > 1 - CARD.sleeve) {
          // de mouw: lang tot de pols, kort tot het midden van de bovenarm; daaronder de huid
          const reach = bare ? 0.18 : longSleeve ? 0.95 : 0.4;
          c = tv <= reach ? (bare ? SKIN : sleeveHex) : SKIN;
          if (tv > 0.9) c = SKIN;
        } else {
          c = torsoBase;
          // de hoek van de romp: de middelste 70% van de breedte is de voorkant (hoek -pi/2 tot pi/2 over de rompbreedte)
          const t = (u - CARD.sleeve) / (1 - 2 * CARD.sleeve);
          const ang = (side === 'rug' ? PI : 0) + (t - 0.5) * PI * (side === 'rug' ? -1 : 1);
          for (const e of entries) for (const p of e.def.parts) {
            if (p.lod > level || p.k !== 'decal') continue;
            const d = decalColorAt(p, e.hex, ang, y);
            if (d != null) c = d;
          }
        }
      } else if (v < CARD.legsEnd) {
        const lv = (j - ty1) / (CARD.legsEnd * h - ty1);
        const inLeg = (u > 0.22 && u < 0.48) || (u > 0.52 && u < 0.78);
        c = !inLeg ? null : !longLegs && lv > 0.45 ? SKIN : bottomHex;
      } else {
        const inLeg = (u > 0.2 && u < 0.48) || (u > 0.52 && u < 0.8);
        c = inLeg ? (shoes ? shoes.hex : 0xe8e6e0) : null;
      }
      row.push(c);
    }
    rows.push(row);
  }
  return { w, h, rows, side, level };
}

// ------------------------------------------------------------------------------------------------ kleurklassen en histogrammen
export function kleurKlasse(hex) {
  if (hex == null) return 'leeg';
  if (hex === REFLECT) return 'reflect';
  if (hex === SKIN) return 'huid';
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d) hue = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  if (l < 0.13) return 'zwart';
  if (s < 0.16) return l > 0.8 ? 'wit' : l < 0.22 ? 'zwart' : 'grijs';
  if (hue < 15 || hue >= 340) return l < 0.32 ? 'bordeaux' : 'rood';
  if (hue < 40) return l < 0.35 ? 'bruin' : 'oranje';
  if (hue < 70) return l < 0.35 ? 'bruin' : 'geel';
  if (hue < 170) return 'groen';
  if (hue < 265) return l < 0.3 ? 'donkerblauw' : l > 0.62 ? 'lichtblauw' : 'blauw';
  return hue < 330 ? 'paars' : 'roze';
}
// region: 'romp' (het midden van de romp zonder mouwen), 'benen', 'schoenen', 'hoofd', 'alles'
export function cardRegion(card, region) {
  const { w, h, rows } = card;
  const j0 = { romp: CARD.headEnd, benen: CARD.torsoEnd, schoenen: CARD.legsEnd, hoofd: 0, alles: 0 }[region];
  const j1 = { romp: CARD.torsoEnd, benen: CARD.legsEnd, schoenen: 1, hoofd: CARD.headEnd, alles: 1 }[region];
  const i0 = region === 'romp' ? CARD.sleeve : 0, i1 = region === 'romp' ? 1 - CARD.sleeve : 1;
  const out = [];
  for (let j = Math.floor(j0 * h); j < Math.floor(j1 * h); j++) { const r = []; for (let i = Math.ceil(i0 * w); i < Math.floor(i1 * w); i++) r.push(rows[j][i]); out.push(r); }
  return out;
}
export function histogram(grid) {
  const n = {}; let total = 0;
  for (const row of grid) for (const c of row) { if (c == null) continue; const k = kleurKlasse(c); n[k] = (n[k] || 0) + 1; total++; }
  const out = {};
  for (const k of Object.keys(n)) out[k] = n[k] / (total || 1);
  return out;
}
// Verticale banen: per kolom de meerderheidsklasse, hoe zuiver die kolom is (1 = elke rij gelijk, dus echte verticale strepen) en hoe vaak de klasse wisselt.
export function streepMetriek(grid) {
  const cols = grid[0] ? grid[0].length : 0;
  const dom = [];
  let same = 0, total = 0;
  for (let i = 0; i < cols; i++) {
    const n = {};
    for (const row of grid) { const k = kleurKlasse(row[i]); n[k] = (n[k] || 0) + 1; }
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    dom.push(best[0]); same += best[1]; total += grid.length;
  }
  let wissels = 0;
  for (let i = 1; i < cols; i++) if (dom[i] !== dom[i - 1]) wissels++;
  return { zuiverheid: same / (total || 1), wissels, klassen: [...new Set(dom)] };
}
// Horizontale zuiverheid (voor de controle dat een patroon NIET horizontaal loopt): per rij de meerderheid.
export function rijZuiverheid(grid) {
  let same = 0, total = 0;
  for (const row of grid) { const n = {}; for (const c of row) { const k = kleurKlasse(c); n[k] = (n[k] || 0) + 1; } same += Math.max(...Object.values(n)); total += row.length; }
  return same / (total || 1);
}

// ------------------------------------------------------------------------------------------------ de outfits en wat ze moeten zijn
// herken: per gebied de klassen met een [min, max] aandeel (op de patroonkaart, afstandsniveau 0) en eventueel strepen (verticale banen).
const L = (id) => LOOK_BY_ID[id].pieces;
const wornOf = (pieces) => {
  const w = {};
  for (const p of pieces) { const x = parsePiece(p); if (x) w[x.item.slot] = p; }
  return w;
};
export const OUTFIT_DEFS = [
  { id: 'supporter', label: 'Supporter van De Stadjers', rol: 'supporter', look: 'supporter', herken: { romp: { groen: [0.35, 0.65], wit: [0.35, 0.65] }, strepen: { klassen: ['groen', 'wit'], zuiverheid: 0.9, wissels: 6 } } },
  { id: 'politie', label: 'Agent (algemeen uiterlijk)', rol: 'politie', look: 'agent', herken: { romp: { donkerblauw: [0.6, 1], reflect: [0.03, 0.4] }, benen: { zwart: [0.7, 1] } } },
  { id: 'politie_fiets', label: 'Agent op de fiets', rol: 'politie', worn: ['dienstoverhemd.lichtblauw', 'dienstvest.marine', 'wielerbroek.zwart', 'fietshelm.zwart', 'fietshandschoen.zwart', 'hardloopschoen.schoenzwart'], herken: { romp: { donkerblauw: [0.6, 1], reflect: [0.03, 0.4] }, benen: { zwart: [0.4, 1] } } },
  { id: 'ambulance', label: 'Ambulance', rol: 'ambulancedienst', look: 'ambulance', herken: { romp: { geel: [0.55, 1], reflect: [0.03, 0.4] }, benen: { donkerblauw: [0.6, 1] } } },
  { id: 'brandweer', label: 'Brandweer', rol: 'brandweer', look: 'brandweer', herken: { romp: { rood: [0.55, 1], reflect: [0.03, 0.4] }, benen: { zwart: [0.7, 1] } } },
  { id: 'buschauffeur', label: 'Buschauffeur', rol: 'buschauffeur', worn: ['overhemd.wit', 'uniformjas.marine', 'pantalon.zwart', 'nette_schoenen.schoenzwart', 'operatorpet.marine'], herken: { romp: { donkerblauw: [0.6, 1] }, benen: { zwart: [0.7, 1] } } },
  { id: 'gemeente', label: 'Gemeentewerk (vuilophaal)', rol: 'gemeentewerker', look: 'gemeente', herken: { romp: { oranje: [0.55, 1], reflect: [0.03, 0.4] }, benen: { donkerblauw: [0.6, 1] } } },
  { id: 'loonwerker', label: 'Loonwerker', rol: 'loonwerker', look: 'loonwerker', herken: { romp: { blauw: [0.5, 1] } } },
  { id: 'schipper', label: 'Schipper', rol: 'schipper', look: 'schipper', herken: { romp: { geel: [0.55, 1] }, benen: { donkerblauw: [0.6, 1] } } },
  { id: 'student', label: 'Student', rol: 'student', look: 'student', herken: { romp: { bordeaux: [0.5, 1] } } },
  { id: 'horeca', label: 'Horeca', rol: 'horecamedewerker', look: 'horeca', herken: { romp: { zwart: [0.5, 1] }, benen: { zwart: [0.7, 1] } } },
  { id: 'marktkoopman', label: 'Marktkoopman', rol: 'marktkoopman', worn: ['schort.wit', 'koksjas.wit', 'werkbroek.grijs', 'veiligheidsschoen.schoenzwart', 'pet.wit'], herken: { romp: { wit: [0.6, 1] } } },
  { id: 'bouwvakker', label: 'Bouwvakker', rol: 'bouwvakker', look: 'bouwvakker', herken: { romp: { geel: [0.5, 1], reflect: [0.03, 0.4] } } },
  { id: 'toerist', label: 'Toerist', rol: 'toerist', look: 'toerist', herken: { hoofd: { geel: [0.0, 1] } } },
  { id: 'kantoor', label: 'Kantoor', rol: 'zakenman', look: 'kantoordag', herken: { romp: { donkerblauw: [0.6, 1] } } },
  { id: 'wielrenner', label: 'Wielrenner', rol: 'wielrenner', look: 'wielrenner', herken: { romp: { geel: [0.3, 1], wit: [0.1, 0.7] }, benen: { zwart: [0.4, 1] } } },
  { id: 'hardloper', label: 'Hardloper', rol: 'sporter', worn: ['clubshirt.oranje', 'korte_broek.marine', 'hardloopschoen.oranje', 'pet.wit'], herken: { romp: { oranje: [0.5, 1], wit: [0.04, 0.5] } } },
  { id: 'festival', label: 'Festivalganger (bandshirt)', rol: 'festivalganger', look: 'festivalband', level: 1, herken: { romp: { zwart: [0.7, 1], wit: [0.005, 0.4] } } },
  { id: 'zomer', label: 'Zomerkleding', rol: 'voetganger', look: 'zomerdag', herken: { romp: { geel: [0.6, 1] } } },
];
for (const d of OUTFIT_DEFS) d.worn = wornOf(d.look ? L(d.look) : d.worn);
export const OUTFIT_BY_ID = Object.fromEntries(OUTFIT_DEFS.map((d) => [d.id, d]));

// Controleer een outfit tegen wat hij moet zijn; geeft de lijst met afwijkingen (leeg = herkenbaar).
export function checkHerkenning(def, level = def.level ?? 0) {
  const fails = [];
  const card = outfitCard(def.worn, { side: 'voor', level });
  for (const [gebied, eis] of Object.entries(def.herken || {})) {
    if (gebied === 'strepen') continue;
    const hist = histogram(cardRegion(card, gebied));
    for (const [k, [lo, hi]] of Object.entries(eis)) {
      const a = hist[k] || 0;
      if (a < lo || a > hi) fails.push(`${def.id}: ${gebied} ${k} ${(a * 100).toFixed(1)}% buiten ${lo * 100}-${hi * 100}%`);
    }
  }
  if (def.herken && def.herken.strepen) {
    const e = def.herken.strepen, m = streepMetriek(cardRegion(card, 'romp'));
    if (m.zuiverheid < e.zuiverheid) fails.push(`${def.id}: strepen niet verticaal genoeg (${m.zuiverheid.toFixed(2)})`);
    if (m.wissels < e.wissels) fails.push(`${def.id}: te weinig strepen (${m.wissels} wissels)`);
    for (const k of e.klassen) if (!m.klassen.includes(k)) fails.push(`${def.id}: klasse ${k} ontbreekt in de banen`);
  }
  return fails;
}

// Alle stukken met detail in de uitrusting van een outfit, voor de onderdelenlijst in de galerij.
export function onderdelenLijst(worn) {
  const out = [];
  for (const e of detailFor(worn)) for (const p of e.def.parts) out.push({ stuk: worn[e.slot], slot: e.slot, soort: p.k, vak: p.cell || null, lod: p.lod });
  return out;
}
export { LOOKS, SLOT_IDS, PALETTE, colorHex };

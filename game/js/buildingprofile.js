// Het gebouwprofiel (#1504, docs/GEBOUWEN-REALISME.md): per pand wat de generator moet tekenen, afgeleid uit de rijvelden die de
// wereldbouw uit openbare bronnen in de tegel zet (BAG: ug, vo, year; 3D BAG: rk, hm, rd, pt; RCE: mon; OSM: colour, rcolour, mat;
// luchtfoto: dk). Puur: geen DOM, geen three.js, geen opslag, geen Math.random. Wat ontbreekt wordt deterministisch afgeleid uit
// het jaar, het gebruik, de streek en een hash van de plek, dus elke speler (Samen spelen) ziet hetzelfde pand zonder dat er iets
// gestuurd wordt.
//
// Het profiel staat NIET in de tegel: het wordt bij het opbouwen van het mesh uitgerekend (geen extra tegelbytes, geen migratie van
// de tegels). Alleen de kleine bronvelden rd, pt en dk zijn nieuw in de rij. De sleutel van een pand is zijn positieId (positieid.js,
// soort 'building'): dezelfde plek geeft hetzelfde profiel, ook na een nieuwe wereldbouw met een andere volgorde.
//
// Kleuren zijn alleen hexwaarden die de gevelgenerator al gebruikt (PALETTE_FAMILIES, HISTORIC_FACADE, INDUSTRIAL_WALLS en de
// dakkleuren in models3d_buildings.js): geen nieuwe materialen, geen extra draw calls. Kozijnen en deuren zijn vertexkleur en mogen vrij.
import { eraOf, USE } from './buildingtype.js';
import { positieId } from './positieid.js';
import { landmarkColour, districtPrior } from './facadecolour.js';
import { streetViewWall, applyStreetViewWall } from './streetviewfacade.js';

// De gemiddelde gevelkleur uit straatbeeld (Mapillary, CC BY-SA 4.0; streetviewfacade.js): voorrang na de landmarks, voor OSM en de schatting.
let streetIndex = null;
export const setStreetViewIndex = (idx) => { streetIndex = idx || null; };

// --- hash: deterministisch per plek ----------------------------------------------------------------------------------------
function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
}
// 0..1 uit een sleutel en een kanaalnummer
export const unit = (key, k = 0) => (hashStr(key + '#' + k) % 100000) / 100000;
// een gewogen keuze { naam: gewicht } met een getal 0..1
export function pickWeighted(weights, u) {
  const e = Object.entries(weights).filter(([, w]) => w > 0);
  const tot = e.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [k, w] of e) { acc += w / tot; if (u < acc) return k; }
  return e.length ? e[e.length - 1][0] : null;
}

// --- paletten ----------------------------------------------------------------------------------------------------------------
// Gevel: klasse -> tinten (alleen bestaande hexwaarden van de generator). Zomerlicht, DS3-band: gedempte, niet verzadigde tinten.
export const WALL_TONES = {
  'baksteen-rood': [0x8f4634, 0xa5523a, 0x8a4a34],
  'baksteen-oranje': [0xa9623f, 0xb0603f],
  'baksteen-bruin': [0x7d4b37, 0x84503c, 0x9a5a44],
  'baksteen-donker': [0x6e3a2c, 0x7a4030],
  'baksteen-geel': [0xb08a5e],
  'pleister-wit': [0xe3ddd0],
  'pleister-creme': [0xd6cab0, 0xc9b99a],
  beton: [0x8c8a82, 0x7b7e82],
  hout: [0x6e5a48, 0x5f6468],
  metaal: [0x7b7e82, 0x5f6468, 0x8c8a82],
  glas: [0x5f6468, 0x7b7e82],
};
export const WALL_CLASSES = Object.keys(WALL_TONES);
const BRICK_CLASSES = new Set(['baksteen-rood', 'baksteen-oranje', 'baksteen-bruin', 'baksteen-donker', 'baksteen-geel']);

// Dakkleur: de index is wat de luchtfoto-extractie (scripts/world/fetch_dakkleur.mjs) als `dk` (1 byte) in de rij zet.
// hex: de bestaande dakkleur van de generator die er het dichtst bij ligt (pannen); flat: de toon van een plat dak (FLAT_ROOF_TONES).
export const ROOF_COLOURS = [
  { k: 'onbekend', rgb: null, hex: null },
  { k: 'pannen-rood', rgb: [150, 75, 55], hex: 0x8a4a33 },
  { k: 'pannen-oranje', rgb: [175, 100, 65], hex: 0x8a3a28 },
  { k: 'pannen-bruin', rgb: [105, 70, 55], hex: 0x6b3a2a },
  { k: 'pannen-antraciet', rgb: [55, 57, 60], hex: 0x3e4449 },
  { k: 'grijs', rgb: [120, 122, 125], hex: 0x464b52 },
  { k: 'groen', rgb: [85, 105, 80], hex: 0x464b52 },
  { k: 'blauw-geglazuurd', rgb: [60, 70, 90], hex: 0x3e4449 },
  { k: 'plat-donker', rgb: [70, 70, 72], hex: 0x5a5d60, flat: 0x5e5f63 },
  { k: 'plat-grijs', rgb: [140, 140, 138], hex: 0x5a5d60, flat: 0x7e7a73 },
  { k: 'grind', rgb: [165, 155, 135], hex: 0x5a5d60, flat: 0x7e7a73 },
  { k: 'zonnepanelen', rgb: [35, 40, 55], hex: 0x3e4449, flat: 0x5e5f63 },
  { k: 'riet', rgb: [120, 105, 80], hex: 0x6b3a2a },
];
export const ROOF_KEYS = ROOF_COLOURS.map((c) => c.k);
export const roofColourIndex = (k) => Math.max(0, ROOF_KEYS.indexOf(k));

// kozijnen en deuren per periode (vertexkleur): Gronings groen en rood, wit, en later bruin en antraciet
const FRAMES = {
  0: { 0xece8de: 1 },
  1: { 0xece8de: 0.45, 0x2f4a3a: 0.3, 0x6b2a24: 0.15, 0xd6cab0: 0.1 },
  2: { 0xece8de: 0.5, 0x2f4a3a: 0.25, 0x6b2a24: 0.15, 0x1f2a3a: 0.1 },
  3: { 0xece8de: 0.65, 0x2f4a3a: 0.2, 0x1f2a3a: 0.15 },
  4: { 0x4a3322: 0.55, 0xece8de: 0.3, 0x232323: 0.15 },
  5: { 0x3a3c3e: 0.45, 0xece8de: 0.4, 0x232323: 0.15 },
};
const DOORS = {
  1: { 0x2f4a3a: 0.35, 0x6b2a24: 0.25, 0x1f2a3a: 0.2, 0x232323: 0.2 },
  2: { 0x2f4a3a: 0.3, 0x6b2a24: 0.25, 0x1f2a3a: 0.25, 0x4a3322: 0.2 },
  3: { 0x2f4a3a: 0.25, 0x1f2a3a: 0.25, 0x6b2a24: 0.2, 0x3a5a6a: 0.3 },
  4: { 0x4a3322: 0.55, 0x6b2a24: 0.2, 0x2f4a3a: 0.25 },
  5: { 0x3a3c3e: 0.45, 0x232323: 0.25, 0x1f2a3a: 0.15, 0x3a5a6a: 0.15 },
};

// --- streek ------------------------------------------------------------------------------------------------------------------
// De wereld heeft de oorsprong bij de binnenstad van Groningen (rdnew.js; x oost, y zuid, meter). Grove grenzen, alleen voor tinten.
export function regionOf(x, y) {
  const d = Math.hypot(x - 100, y - 76);
  if (d < 900) return 'binnenstad';
  if (d < 6000) return 'stad';
  if (x > 15000) return 'oost'; // Oldambt, Veenkolonien, Westerwolde
  if (x < -8000) return 'west'; // Westerkwartier
  if (y < -9000) return 'noord'; // Hogeland, Eemsdelta
  return 'midden';
}

// --- soort en stijl ----------------------------------------------------------------------------------------------------------
const HOUSES = new Set(['house', 'detached', 'terrace', 'semidetached_house', 'bungalow', 'residential']);
export function kindOf(b) {
  const t = b.type || 'yes', ug = b.ug || 0;
  if (t === 'windmill') return 'molen';
  if (t === 'church' || t === 'cathedral' || t === 'chapel') return 'kerk';
  if (t === 'farm' || t === 'farmhouse') return 'boerderij';
  if (t === 'barn' || t === 'farm_auxiliary' || t === 'cowshed' || t === 'stable' || t === 'shed') return 'schuur';
  if (t === 'garage' || t === 'garages' || t === 'carport') return 'garage';
  if (t === 'houseboat') return 'woonboot';
  if (t === 'greenhouse') return 'kas';
  if (t === 'terrace') return 'rijtjeshuis';
  if (t === 'semidetached_house') return 'twee-onder-een-kap';
  if (t === 'detached' || t === 'bungalow') return 'vrijstaand';
  if (HOUSES.has(t)) return 'woning';
  if (t === 'apartments' || t === 'dormitory') return b.bk === 'tower' || (b.h || 0) >= 9 ? 'hoogbouw' : b.bk === 'gallery' ? 'galerijflat' : 'portiekflat';
  if (t === 'retail' || t === 'commercial' || t === 'supermarket') return ug & USE.woon ? 'winkelpand' : 'winkel';
  if (t === 'office') return (b.h || 0) >= 7 ? 'kantoortoren' : 'kantoor';
  if (t === 'industrial' || t === 'warehouse' || t === 'service' || t === 'storage_tank') return 'loods';
  if (t === 'school' || t === 'university' || t === 'kindergarten') return 'school';
  if (t === 'hospital') return 'zorg';
  if (t === 'hotel' || t === 'civic' || t === 'public' || t === 'sports_centre' || t === 'train_station') return 'publiek';
  if (t === 'construction') return 'bouwplaats';
  return 'overig';
}
export const KINDS = ['rijtjeshuis', 'twee-onder-een-kap', 'vrijstaand', 'woning', 'portiekflat', 'galerijflat', 'hoogbouw', 'winkelpand', 'winkel', 'kantoor', 'kantoortoren', 'loods',
  'school', 'zorg', 'publiek', 'kerk', 'boerderij', 'schuur', 'garage', 'molen', 'woonboot', 'kas', 'bouwplaats', 'overig'];
const HOME_KINDS = new Set(['rijtjeshuis', 'twee-onder-een-kap', 'vrijstaand', 'woning']);
const FLAT_KINDS = new Set(['portiekflat', 'galerijflat', 'hoogbouw']);
// het gebruik zoals de audit het telt: woon, winkel, kantoor, industrie, maatschappelijk, agrarisch, bijgebouw, overig
export function useClassOfKind(kind) {
  if (HOME_KINDS.has(kind) || FLAT_KINDS.has(kind) || kind === 'woonboot') return 'woon';
  if (kind === 'winkelpand' || kind === 'winkel') return 'winkel';
  if (kind === 'kantoor' || kind === 'kantoortoren') return 'kantoor';
  if (kind === 'loods') return 'industrie';
  if (kind === 'school' || kind === 'zorg' || kind === 'publiek' || kind === 'kerk') return 'maatschappelijk';
  if (kind === 'boerderij' || kind === 'schuur' || kind === 'kas') return 'agrarisch';
  if (kind === 'garage') return 'bijgebouw';
  return 'overig';
}
// hetzelfde uit het BAG-gebruiksdoel (bitmasker) of null zonder BAG
export function useClassOfBag(ug, vo) {
  if (ug === undefined || ug === null) return null;
  if (!ug) return vo ? 'overig' : 'bijgebouw';
  if (ug & USE.woon) return ug & (USE.winkel | USE.kantoor) && !(vo >= 9) ? 'winkel' : 'woon';
  if (ug & USE.winkel) return 'winkel';
  if (ug & USE.kantoor) return 'kantoor';
  if (ug & USE.industrie) return 'industrie';
  if (ug & (USE.onderwijs | USE.zorg | USE.bijeenkomst | USE.cel | USE.sport | USE.logies)) return 'maatschappelijk';
  return 'overig';
}

export const STYLES = ['onbekend', 'historisch', 'vooroorlogs', 'wederopbouw', 'jaren70', 'nieuwbouw'];
// de stijl: de bouwperiode, met systeembouw voor flats en hoogbouw uit 1960-1985
export function styleOf(b, kind = kindOf(b)) {
  if (b.mon || (b.her && (Number(b.year) || 0) < 1945)) return 'historisch';
  const y = Number(b.year) || 0, era = eraOf(y);
  if (FLAT_KINDS.has(kind) && y >= 1960 && y < 1986) return 'systeembouw';
  return STYLES[era];
}

// --- gevel, raam en dak per stijl ------------------------------------------------------------------------------------------
// bay: breedte van een gevelvak (m); w: halve raambreedte; hRatio: raamhoogte / verdiepingshoogte (zelfde betekenis als ERA_STYLE)
const RHYTHM = {
  historisch: { w: 0.95, bay: 2.2, hRatio: 0.6 },
  vooroorlogs: { w: 1.1, bay: 2.4, hRatio: 0.55 },
  wederopbouw: { w: 1.5, bay: 3.0, hRatio: 0.5 },
  systeembouw: { w: 1.6, bay: 3.6, hRatio: 0.45 },
  jaren70: { w: 1.2, bay: 2.4, hRatio: 0.42 },
  nieuwbouw: { w: 1.4, bay: 2.8, hRatio: 0.56 },
};
// kans op een schoorsteen, een dakkapel (per dakvlak) en een trapgevel per stijl
const ROOF_DETAIL = {
  historisch: { chimney: 0.9, dormer: 0.35, stepped: 0.15 },
  vooroorlogs: { chimney: 0.85, dormer: 0.45, stepped: 0.03 },
  wederopbouw: { chimney: 0.6, dormer: 0.5, stepped: 0 },
  systeembouw: { chimney: 0.05, dormer: 0.05, stepped: 0 },
  jaren70: { chimney: 0.2, dormer: 0.35, stepped: 0 },
  nieuwbouw: { chimney: 0.05, dormer: 0.15, stepped: 0 },
};

// de dakvorm als de data hem niet kent (3D BAG rk en OSM roof:shape gaan altijd voor)
function roofGuess(kind, style, u) {
  if (kind === 'boerderij' || kind === 'schuur') return u < 0.7 ? 'hip' : 'gable';
  if (kind === 'loods') return u < 0.4 ? 'shed' : 'flat';
  if (kind === 'kantoor' || kind === 'kantoortoren' || kind === 'hoogbouw' || kind === 'winkel' || kind === 'zorg' || kind === 'bouwplaats') return 'flat';
  if (kind === 'galerijflat' || style === 'systeembouw') return 'flat';
  if (kind === 'portiekflat') return style === 'wederopbouw' ? (u < 0.6 ? 'gable' : 'flat') : 'flat';
  if (kind === 'garage') return u < 0.75 ? 'flat' : 'gable';
  if (HOME_KINDS.has(kind) || kind === 'winkelpand') {
    if (style === 'jaren70') return u < 0.7 ? 'gable' : 'flat';
    if (style === 'nieuwbouw') return u < 0.6 ? 'gable' : u < 0.7 ? 'hip' : 'flat';
    return 'gable';
  }
  return null;
}

// de gevelklasse van een landmark-materiaal (natuursteen heeft geen eigen klasse: de tint komt uit de meting, de klasse is het dichtstbijzijnde pleister)
const WALL_OF_MAT = { natuursteen: 'pleister-creme' };
// gevelklasse: OSM eerst (building:material, building:colour), anders gewogen per stijl, gebruik en streek
const MAT_CLASS = { brick: 'baksteen-rood', bricks: 'baksteen-rood', plaster: 'pleister-wit', render: 'pleister-wit', stucco: 'pleister-wit', concrete: 'beton', cement_block: 'beton',
  wood: 'hout', timber_framing: 'hout', metal: 'metaal', steel: 'metaal', metal_plates: 'metaal', glass: 'glas', stone: 'pleister-creme', sandstone: 'pleister-creme', limestone: 'pleister-creme' };
const NAMED_COLOUR = { red: [150, 70, 52], darkred: [120, 55, 45], brown: [120, 75, 55], orange: [170, 100, 63], yellow: [176, 138, 94], beige: [214, 202, 176], white: [227, 221, 208],
  cream: [214, 202, 176], grey: [140, 138, 130], gray: [140, 138, 130], black: [60, 60, 62], darkgrey: [95, 100, 104] };
export function parseColour(s) {
  if (s === undefined || s === null || s === '') return null;
  if (typeof s === 'number') return [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const t = String(s).trim().toLowerCase();
  const m = /^#?([0-9a-f]{6})$/.exec(t) || /^#?([0-9a-f]{3})$/.exec(t);
  if (m) {
    const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  return NAMED_COLOUR[t] || null;
}
const rgbOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const dist2 = (a, b) => (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11;
// de gevelklasse en tint die het dichtst bij een kleur liggen
export function nearestWall(rgb) {
  let best = null;
  for (const [k, tones] of Object.entries(WALL_TONES)) for (const hex of tones) {
    const d = dist2(rgb, rgbOf(hex));
    if (!best || d < best.d) best = { k, hex, d };
  }
  return best;
}

function wallWeights(kind, style, region) {
  let w;
  if (kind === 'loods') return { metaal: 0.6, beton: 0.2, 'baksteen-bruin': 0.1, 'baksteen-rood': 0.1 };
  if (kind === 'kas') return { glas: 1 };
  if (kind === 'schuur') return { hout: 0.45, 'baksteen-rood': 0.3, 'baksteen-donker': 0.15, metaal: 0.1 };
  if (kind === 'kantoortoren') return { glas: 0.45, beton: 0.35, 'baksteen-donker': 0.2 };
  if (kind === 'kantoor' && (style === 'jaren70' || style === 'nieuwbouw' || style === 'systeembouw')) return { beton: 0.35, glas: 0.25, 'baksteen-donker': 0.2, 'baksteen-rood': 0.2 };
  if (kind === 'garage') return { 'baksteen-rood': 0.35, 'baksteen-bruin': 0.3, hout: 0.2, beton: 0.15 };
  switch (style) {
    case 'historisch': w = { 'baksteen-rood': 0.35, 'baksteen-bruin': 0.2, 'pleister-wit': 0.15, 'pleister-creme': 0.1, 'baksteen-donker': 0.1, 'baksteen-oranje': 0.1 }; break;
    case 'vooroorlogs': w = { 'baksteen-rood': 0.35, 'baksteen-bruin': 0.3, 'baksteen-donker': 0.2, 'baksteen-oranje': 0.15 }; break;
    case 'wederopbouw': w = { 'baksteen-rood': 0.3, 'baksteen-bruin': 0.25, 'baksteen-geel': 0.2, 'pleister-creme': 0.15, beton: 0.1 }; break;
    case 'systeembouw': w = { beton: 0.5, 'baksteen-bruin': 0.25, 'baksteen-geel': 0.15, 'pleister-creme': 0.1 }; break;
    case 'jaren70': w = { 'baksteen-bruin': 0.45, 'baksteen-donker': 0.3, 'baksteen-geel': 0.1, beton: 0.15 }; break;
    case 'nieuwbouw': w = { 'baksteen-rood': 0.25, 'pleister-wit': 0.25, 'baksteen-donker': 0.15, 'baksteen-geel': 0.15, 'pleister-creme': 0.1, beton: 0.1 }; break;
    default: return null; // geen jaar: de oude familiekeuze van de generator
  }
  // de streek: het Hogeland en het Westerkwartier roder, het oosten (Veenkolonien, Oldambt) meer oranje en geel; de binnenstad gevarieerder
  if (region === 'noord' || region === 'west') w['baksteen-rood'] = (w['baksteen-rood'] || 0) + 0.15;
  if (region === 'oost') { w['baksteen-oranje'] = (w['baksteen-oranje'] || 0) + 0.1; w['baksteen-geel'] = (w['baksteen-geel'] || 0) + 0.08; }
  if (region === 'binnenstad') { w['pleister-wit'] = (w['pleister-wit'] || 0) + 0.08; w['pleister-creme'] = (w['pleister-creme'] || 0) + 0.06; }
  if (kind === 'boerderij') { w['baksteen-rood'] = (w['baksteen-rood'] || 0) + 0.25; w['pleister-wit'] = (w['pleister-wit'] || 0) + 0.1; }
  return w;
}
// De verdeling per stijl is gemeten op de luchtfoto (fetch_dakkleur.mjs, 19-12: 9.400 schuine daken in de 14 wijken van
// gebouwtype_plekken.json, afgerond): Groningen heeft veel donkere, gesmoorde pannen, ook voor 1945. Agrarisch heeft te weinig metingen
// (12) en is een schatting. Alleen de terugval: met de luchtfoto in de tegel (dk) geldt de gemeten kleur van het pand zelf.
function roofWeights(kind, style) {
  if (kind === 'boerderij' || (kind === 'schuur' && (style === 'historisch' || style === 'vooroorlogs'))) return { 'pannen-rood': 0.3, 'pannen-antraciet': 0.25, grijs: 0.2, groen: 0.1, 'blauw-geglazuurd': 0.1, riet: 0.05 };
  switch (style) {
    case 'historisch': return { 'pannen-antraciet': 0.48, grijs: 0.17, 'pannen-bruin': 0.12, 'pannen-rood': 0.1, 'pannen-oranje': 0.08, zonnepanelen: 0.03, riet: 0.02 };
    case 'vooroorlogs': return { 'pannen-antraciet': 0.49, grijs: 0.2, 'pannen-rood': 0.11, 'pannen-oranje': 0.1, 'pannen-bruin': 0.06, zonnepanelen: 0.02, riet: 0.02 };
    case 'wederopbouw': return { 'pannen-antraciet': 0.5, grijs: 0.34, 'pannen-rood': 0.06, 'pannen-oranje': 0.03, 'pannen-bruin': 0.02, zonnepanelen: 0.03, riet: 0.02 };
    case 'systeembouw': return { grijs: 0.6, 'pannen-antraciet': 0.32, 'pannen-bruin': 0.04, zonnepanelen: 0.02, 'pannen-oranje': 0.02 };
    case 'jaren70': return { 'pannen-antraciet': 0.54, grijs: 0.28, zonnepanelen: 0.06, 'pannen-rood': 0.05, 'pannen-bruin': 0.03, 'pannen-oranje': 0.02, riet: 0.02 };
    case 'nieuwbouw': return { 'pannen-antraciet': 0.45, grijs: 0.28, zonnepanelen: 0.09, 'pannen-rood': 0.07, 'pannen-bruin': 0.04, 'pannen-oranje': 0.04, riet: 0.02, groen: 0.01 };
    default: return null;
  }
}

// --- het profiel -------------------------------------------------------------------------------------------------------------
// b: de gebouwrij; cx, cy: het midden van de voetafdruk (wereld, m). -> profiel (zie docs/GEBOUWEN-REALISME.md, "Interface")
export function buildingProfile(b, cx, cy) {
  const kind = kindOf(b);
  const style = styleOf(b, kind);
  const era = b.mon ? 1 : eraOf(b.year);
  const region = regionOf(cx, cy);
  const key = positieId('building', cx, cy) || `${Math.round(cx)},${Math.round(cy)}`;
  // samenhang: een rij of blok uit hetzelfde jaar (40 m-cel) heeft dezelfde baksteen en dezelfde pannen; kozijn en deur per pand
  const blockKey = HOME_KINDS.has(kind) || FLAT_KINDS.has(kind) ? `${b.year || 0}:${Math.floor(cx / 40)}:${Math.floor(cy / 40)}` : key;
  const known = style !== 'onbekend';
  // gevel
  let wall = null, wallSrc = 'stijl';
  const osmRgb = parseColour(b.colour);
  // een herkenbaar gebouw met gemeten gevelkleur (foto, tekst of OSM; facadecolour.js) gaat voor elke schatting: de echte tint, niet de dichtstbijzijnde generatortint
  const lm = landmarkColour(cx, cy);
  if (lm) { wall = { k: WALL_OF_MAT[lm.mat] || 'pleister-creme', hex: lm.hex }; wallSrc = 'landmark'; }
  else if (osmRgb) { const n = nearestWall(osmRgb); wall = { k: n.k, hex: n.hex }; wallSrc = 'osm-kleur'; }
  else if (b.mat && MAT_CLASS[b.mat]) {
    const k = MAT_CLASS[b.mat], tones = WALL_TONES[k];
    wall = { k, hex: tones[Math.floor(unit(blockKey, 1) * tones.length)] }; wallSrc = 'osm-materiaal';
  } else {
    const w = wallWeights(kind, style, region);
    // de buurt: waar gemeten landmarkgevels in dezelfde cel van 400 m een materiaal laten zien, krijgt dat materiaal extra kans (alleen oude gevels)
    const bp = w && (style === 'historisch' || style === 'vooroorlogs') && (HOME_KINDS.has(kind) || kind === 'winkelpand') ? districtPrior(cx, cy) : null;
    if (bp) { const bk = WALL_OF_MAT[bp.mat] || bp.mat; if (WALL_TONES[bk]) w[bk] = (w[bk] || 0) + 0.3; }
    if (w) { const k = pickWeighted(w, unit(blockKey, 1)), tones = WALL_TONES[k]; wall = { k, hex: tones[Math.floor(unit(blockKey, 2) * tones.length)] }; }
    else wallSrc = 'generator';
  }
  // dak: de luchtfoto (dk) eerst, dan OSM roof:colour, dan per stijl
  let roofColour = null, roofSrc = 'stijl';
  if (b.dk > 0 && ROOF_COLOURS[b.dk]) { roofColour = ROOF_COLOURS[b.dk].k; roofSrc = 'luchtfoto'; }
  else if (parseColour(b.rcolour)) {
    const rgb = parseColour(b.rcolour);
    let best = null;
    for (const c of ROOF_COLOURS) if (c.rgb) { const d = dist2(rgb, c.rgb); if (!best || d < best.d) best = { k: c.k, d }; }
    roofColour = best.k; roofSrc = 'osm-kleur';
  } else {
    const w = roofWeights(kind, style);
    if (w) roofColour = pickWeighted(w, unit(blockKey, 3)); else roofSrc = 'generator';
  }
  const rc = roofColour ? ROOF_COLOURS[roofColourIndex(roofColour)] : null;
  // gevelritme en dakdetails
  const rhythm = RHYTHM[style] || null;
  const det = ROOF_DETAIL[style] || null;
  let chimney = det ? det.chimney : null, dormer = det ? det.dormer : null, stepped = det ? det.stepped : null;
  if (det && FLAT_KINDS.has(kind)) { chimney = Math.min(chimney, 0.1); dormer = Math.min(dormer, 0.1); }
  if (det && kind === 'boerderij') chimney = Math.max(chimney, 0.7);
  if (det && region === 'binnenstad' && (style === 'historisch')) stepped = 0.45;
  if (det && (kind === 'loods' || kind === 'garage' || kind === 'schuur' || kind === 'kas')) { chimney = 0; dormer = 0; stepped = 0; }
  // de etalage: alleen waar BAG een winkel (of horeca: bijeenkomst) ziet; een pand met alleen woningen krijgt er nooit een
  const ug = b.ug;
  const shopfront = ug === undefined || ug === null ? null : !!(ug & (FLAT_KINDS.has(kind) ? USE.winkel : USE.winkel | USE.bijeenkomst));
  // verdiepingsbanden: galerij en hoogbouw altijd, systeembouw meestal
  const bands = b.bk === 'gallery' || b.bk === 'tower' ? 1 : style === 'systeembouw' ? 0.8 : FLAT_KINDS.has(kind) && known ? 0.45 : null;
  const roof = b.rk || roofGuess(kind, style, unit(key, 4));
  const frame = Number(pickWeighted(FRAMES[era] || FRAMES[0], unit(key, 5)));
  const door = DOORS[era] ? Number(pickWeighted(DOORS[era], unit(key, 6))) : null;
  const profile = {
    key, kind, use: useClassOfKind(kind), style, era, region, levels: b.h || 1,
    roof, roofSrc: b.rk ? '3dbag' : roof ? 'stijl' : null, ridgeDir: Number.isFinite(b.rd) ? b.rd : null, pitch: Number.isFinite(b.pt) ? b.pt : null,
    wall: wall ? wall.k : null, wallHex: wall ? wall.hex : null, wallSrc, wallHex2: lm ? lm.hex2 : null, wallConf: lm ? lm.conf : null, landmarkId: lm ? lm.id : null, brick: wall ? BRICK_CLASSES.has(wall.k) : null,
    roofColour, roofHex: rc ? rc.hex : null, flatRoofHex: rc && rc.flat ? rc.flat : null, roofColourSrc: roofSrc,
    frame: known ? frame : null, door,
    rhythm, chimney, dormer, stepped, shopfront, bands,
    monument: !!b.mon,
  };
  const sv = streetIndex && !lm ? streetViewWall(streetIndex, cx, cy) : null;
  return sv ? applyStreetViewWall(profile, sv, nearestWall) : profile;
}

// Compact (1 getal, 32 bit) voor de audit en voor andere squads die het profiel willen loggen of vergelijken: soort (5 bit),
// stijl (3), dakvorm (3), gevelklasse (4), dakkleur (4), etalage (1), monument (1).
const ROOF_SHAPES = [null, 'flat', 'gable', 'hip', 'mansard', 'shed', 'sawtooth'];
const STYLE_CODES = [...STYLES, 'systeembouw'];
export function packProfile(p) {
  const k = Math.max(0, KINDS.indexOf(p.kind));
  const s = Math.max(0, STYLE_CODES.indexOf(p.style));
  const r = Math.max(0, ROOF_SHAPES.indexOf(p.roof || null));
  const w = p.wall ? WALL_CLASSES.indexOf(p.wall) + 1 : 0;
  const c = p.roofColour ? roofColourIndex(p.roofColour) : 0;
  return (k | (s << 5) | (r << 8) | (w << 11) | (c << 15) | ((p.shopfront ? 1 : 0) << 19) | ((p.monument ? 1 : 0) << 20)) >>> 0;
}
export function unpackProfile(n) {
  return {
    kind: KINDS[n & 31], style: STYLE_CODES[(n >> 5) & 7], roof: ROOF_SHAPES[(n >> 8) & 7], wall: ((n >> 11) & 15) ? WALL_CLASSES[((n >> 11) & 15) - 1] : null,
    roofColour: ((n >> 15) & 15) ? ROOF_KEYS[(n >> 15) & 15] : null, shopfront: !!((n >> 19) & 1), monument: !!((n >> 20) & 1),
  };
}

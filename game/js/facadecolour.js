// Echte gevelkleur van herkenbare gebouwen (game/data/gevelkleuren_landmarks.json, gebouwd door scripts/world/gevel_bouw.mjs uit
// foto's van Wikimedia Commons, Wikipedia-tekst en OSM-tags; bronnen en licenties: docs/GEVELKLEUR-BRONNEN.md). Puur: geen DOM, geen
// three.js, geen opslag. De kleur wordt bij het bouwen van het pand opgezocht op de plek (binnen 15 m van het midden van de voetafdruk),
// dus elke speler (Samen spelen) ziet dezelfde gevel zonder dat er iets gestuurd wordt. Zonder bestand doet de module niets.
//
// Formaat (compact): { v: 1, mat: [materiaalcodes], bron: [bronvlaggen], g: [[osmId, x, y, rgbHex, rgb2Hex, matIdx, conf, bronIdx], ...] }
// met x en y in wereldmeters (rdnew.js rdToWorld). De fitToBand-stap (DS3-band) brengt een gemeten kleur binnen de verzadiging en
// helderheid die de wereldkleur (docs/WERELDKLEUR-21-11.md) aankan: geen kleur boven 0,55 verzadiging, niet zwarter dan 0,22 of
// witter dan 0,90.

export const MATERIALS = ['baksteen-rood', 'baksteen-oranje', 'baksteen-bruin', 'baksteen-donker', 'baksteen-geel', 'pleister-wit', 'pleister-creme',
  'natuursteen', 'beton', 'hout', 'metaal', 'glas'];
export const SOURCES = ['foto', 'foto-plaats', 'tekst', 'osm', 'prior', 'mapillary'];
export const DS3 = { satMax: 0.55, valMin: 0.22, valMax: 0.90 };
export const MATCH_RADIUS = 15; // m, van het midden van de voetafdruk

export const hexToRgb = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const rgbToHex = (c) => (c[0] << 16) | (c[1] << 8) | c[2];

// fitToBand-stap: kleur (0..255) binnen de DS3-band
export function fitToBand(rgb) {
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; if (h < 0) h += 6; }
  const s = Math.min(DS3.satMax, mx ? d / mx : 0);
  const v = Math.min(DS3.valMax, Math.max(DS3.valMin, mx));
  // terug naar rgb
  const c = v * s, x = c * (1 - Math.abs((h % 2) - 1)), m = v - c;
  const t = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return t.map((u) => Math.round((u + m) * 255));
}

let INDEX = null;
const CELL = 32;
const key = (i, j) => i + ',' + j;
// bouwt de zoekstructuur uit de data (een rooster van 32 m); null of een foute versie leegt hem
export function setFacadeColours(data) {
  if (!data || data.v !== 1 || !Array.isArray(data.g)) { INDEX = null; return 0; }
  const grid = new Map();
  for (const e of data.g) {
    const k = key(Math.floor(e[1] / CELL), Math.floor(e[2] / CELL));
    (grid.get(k) || grid.set(k, []).get(k)).push(e);
  }
  INDEX = { data, grid };
  return data.g.length;
}

// de landmarkkleur op (x, y) of null: de dichtstbijzijnde binnen MATCH_RADIUS
export function landmarkColour(x, y, radius = MATCH_RADIUS) {
  if (!INDEX || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
  let best = null, bd = radius * radius + 1e-9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    for (const e of INDEX.grid.get(key(ci + i, cj + j)) || []) {
      const d = (e[1] - x) ** 2 + (e[2] - y) ** 2;
      if (d <= bd) { bd = d; best = e; }
    }
  }
  if (!best) return null;
  const rgb = fitToBand(hexToRgb(best[3])), rgb2 = fitToBand(hexToRgb(best[4]));
  return { id: best[0], rgb, hex: rgbToHex(rgb), rgb2, hex2: rgbToHex(rgb2), mat: INDEX.data.mat[best[5]], conf: best[6], source: INDEX.data.bron[best[7]], distance: Math.sqrt(bd) };
}

// laadt het bestand (browser en Electron: dezelfde fetch als sportplekken.js); een fout laat de wereld bij de schatting
const appBase = (b) => b || location.href.replace(/\/js\/(?:[^/]+\/)*[^/]+\.m?js(?:[?#].*)?$/, '/');

export async function loadFacadeColours(base) {
  if (typeof fetch !== 'function' || (typeof location === 'undefined' && !base)) return 0; // node: de tests zetten de data zelf (setFacadeColours)
  try {
    const res = await fetch(new URL('data/gevelkleuren_landmarks.json', appBase(base)).href);
    if (!res.ok) return 0;
    return setFacadeColours(await res.json());
  } catch (e) { return 0; }
}

// --- buurtprior (optioneel): de mediane gemeten gevel van een cel van 400 m (>= 3 gemeten gebouwen), als betere regionale kans dan de bandbreedtes ---
let BUURT = null;
export function setFacadeDistricts(data) {
  if (!data || data.v !== 1 || !Array.isArray(data.b)) { BUURT = null; return 0; }
  const m = new Map();
  for (const e of data.b) m.set(e[0] + ',' + e[1], { hex: e[2], mat: data.mat[e[3]], n: e[4] });
  BUURT = { cel: data.cel || 400, m };
  return data.b.length;
}
// { rgb, mat, n } van de cel op (x, y) of null
export function districtPrior(x, y) {
  if (!BUURT || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const e = BUURT.m.get(Math.floor(x / BUURT.cel) + ',' + Math.floor(y / BUURT.cel));
  return e ? { rgb: hexToRgb(e.hex), mat: e.mat, n: e.n } : null;
}
export async function loadFacadeDistricts(base) {
  if (typeof fetch !== 'function' || (typeof location === 'undefined' && !base)) return 0;
  try {
    const res = await fetch(new URL('data/gevelkleuren_buurten.json', appBase(base)).href);
    if (!res.ok) return 0;
    return setFacadeDistricts(await res.json());
  } catch (e) { return 0; }
}

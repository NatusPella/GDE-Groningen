// Grondkleur per tegel uit de echte luchtfoto (#1168): per cel van 8 m de gemiddelde kleur van de grond (zonder gebouwen, wegen,
// water, schaduw en wolken) en een landbedekkingsklasse, in de wereldbouw afgeleid (scripts/world/groundcolor_bake.mjs) en als BLOB
// 'gk1' in de tegel gezet. Geen foto in de tegel: alleen een palet van gemiddelden en een index per cel. Het spel legt de kleur in het
// bestaande venster van het gebakken licht (bakedao.js: dezelfde texture, kanalen g, b, a) over de grond (terrain3d.js): geen extra
// texture, geen extra draw call. Puur (geen three.js, geen DOM): de wereldbouw, de tegelstroom en de tests delen deze code.
// Samen spelen: de kleur zit in de tegel en is voor elke speler gelijk (deterministisch uit dezelfde bron); rendering is lokaal.
import { AO_N } from './bakedao.js';

export const GC_NAME = 'gk1';          // de naam van de BLOB in de tegel
export const GC_VERSION = 1;
export const GC_NONE = 255;            // cel zonder kleur (geen foto, een gebouw): het spel tekent daar zijn eigen grond
export const GC_MAX_PALETTE = 32;      // kleuren per tegel (32 met de egalisatie: ~6 kB per tegel na de compressie, gemeten)
// bovengrens van een BLOB (ruw, vóór de compressie van het pakket): versie, palet en één byte per cel; de test bewaakt hem
export const GC_MAX_BYTES = 2 + GC_MAX_PALETTE * 4 + AO_N * AO_N;

// Landbedekkingsklassen (de vierde byte van een paletkleur). Nummers liggen vast: ze staan in de tegels. De Nederlandse naam is
// wat audits en docs tonen.
export const GC_CLASS = Object.freeze({
  unknown: 0, arable: 1, grassland: 2, sand: 3, peat: 4, clay: 5, saltmarsh: 6, mudflat: 7, forest: 8, built: 9, water: 10, paved: 11,
});
export const GC_CLASS_LABEL = Object.freeze({
  0: 'onbekend', 1: 'akker', 2: 'grasland', 3: 'zand', 4: 'veen', 5: 'klei', 6: 'kwelder', 7: 'wad', 8: 'bos', 9: 'bebouwd', 10: 'water', 11: 'verhard',
});

// palette: [[r, g, b, klasse], ...] (0..255), cells: Uint8Array(AO_N * AO_N) met een paletindex of GC_NONE. Rij b, kolom a: de cel op
// wereld x = tileOriginX(i) + (a + 0,5) 8, y = tileOriginY(j) + (b + 0,5) 8 (dezelfde volgorde als het gebakken licht).
export function encodeGroundColor(palette, cells) {
  if (palette.length > GC_MAX_PALETTE) throw new Error(`grondkleur: ${palette.length} kleuren, maximaal ${GC_MAX_PALETTE}`);
  if (cells.length !== AO_N * AO_N) throw new Error('grondkleur: verkeerd aantal cellen');
  const out = new Uint8Array(2 + palette.length * 4 + cells.length);
  out[0] = GC_VERSION; out[1] = palette.length;
  palette.forEach((p, k) => { for (let c = 0; c < 4; c++) out[2 + k * 4 + c] = Math.max(0, Math.min(255, Math.round(p[c]))); });
  const base = 2 + palette.length * 4;
  for (let k = 0; k < cells.length; k++) {
    const v = cells[k];
    if (v !== GC_NONE && v >= palette.length) throw new Error('grondkleur: index buiten het palet');
    out[base + k] = v;
  }
  return out;
}

// -> { palette, cells } of null bij een onbekende versie of een verkeerde lengte (een oude speler slaat een nieuwe BLOB over)
export function decodeGroundColor(bytes) {
  if (!bytes || bytes.length < 2 || bytes[0] !== GC_VERSION) return null;
  const n = bytes[1];
  if (n > GC_MAX_PALETTE || bytes.length !== 2 + n * 4 + AO_N * AO_N) return null;
  const palette = [];
  for (let k = 0; k < n; k++) palette.push([bytes[2 + k * 4], bytes[3 + k * 4], bytes[4 + k * 4], bytes[5 + k * 4]]);
  return { palette, cells: bytes.subarray(2 + n * 4) };
}

const FILL_STEPS = 4; // cellen (32 m) waarover een kleur een lege cel in groeit

// De kleur per cel voor het venster: Uint8Array(AO_N * AO_N * 3), (0, 0, 0) = geen kleur. Een echte kleur is nooit helemaal zwart
// (minstens 4 per kanaal): de shader leest zwart als 'geen'. Een lege cel ligt onder een gebouw, een weg of water, waar het spel de
// grond niet laat zien; de kleur van de buren groeit er FILL_STEPS cellen in, zodat de lineaire filter van de grafische kaart aan
// de rand van een veld niet naar zwart trekt. Alleen aan de rand van de dekking (geen foto) blijft zwart over.
export function groundColorRgb(bytes) {
  const d = decodeGroundColor(bytes);
  if (!d) return null;
  const N = AO_N, out = new Uint8Array(N * N * 3);
  for (let k = 0; k < d.cells.length; k++) {
    const v = d.cells[k];
    if (v === GC_NONE) continue;
    const p = d.palette[v];
    if (p[3] === GC_CLASS.water) continue;
    out[k * 3] = Math.max(4, p[0]); out[k * 3 + 1] = Math.max(4, p[1]); out[k * 3 + 2] = Math.max(4, p[2]);
  }
  for (let step = 0; step < FILL_STEPS; step++) {
    const prev = out.slice();
    let grew = false;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const k = b * N + a;
      if (prev[k * 3]) continue;
      let r = 0, g = 0, bl = 0, c = 0;
      for (const [x, y] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]]) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const q = (y * N + x) * 3;
        if (!prev[q]) continue;
        r += prev[q]; g += prev[q + 1]; bl += prev[q + 2]; c++;
      }
      if (!c) continue;
      out[k * 3] = Math.round(r / c); out[k * 3 + 1] = Math.round(g / c); out[k * 3 + 2] = Math.round(bl / c);
      grew = true;
    }
    if (!grew) break;
  }
  return out;
}

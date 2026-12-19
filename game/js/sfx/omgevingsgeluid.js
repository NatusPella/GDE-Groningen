// Ambient sound that follows the real world (Echte data, omgevingsgeluid): the real Lden noise maps (road, rail, industry, air)
// are baked into game/data/geluid_lden.bin (scripts/data/geluid_lden_bouw.mjs, docs/GELUID-LDEN.md), 250 m cells, 1 byte per cell.
// Pure: no Web Audio. ambience.js asks for target levels per layer and mixes them into the beds it already has.
// Local per player and deterministic: nothing goes over the network, no randomness.
import { worldToRd } from '../rdnew.js';

export const BRONNEN = ['weg', 'spoor', 'industrie', 'lucht'];
export const FLOOR_DB = 30;   // what a class 0 cell (below 35 dB or no data) and the world outside the grid count as when interpolating

let DATA = null;

// Decodes the file (a Buffer, Uint8Array or ArrayBuffer): header, then per source a run-length stream of (value, run) pairs.
export function parseGeluid(buf) {
  const b = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.byteLength < 22 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'GLDN') throw new Error('geluid_lden.bin: onbekende kop');
  if (b[4] !== 1) throw new Error(`geluid_lden.bin: versie ${b[4]} niet ondersteund`);
  const n = b[5], cols = dv.getUint16(6, true), rows = dv.getUint16(8, true), cell = dv.getUint16(10, true);
  const x0 = dv.getUint32(12, true), y1 = dv.getUint32(16, true), dbBase = b[20], dbStep = b[21] / 10;
  const bronnen = {};
  let at = 22 + n * 14;
  for (let i = 0; i < n; i++) {
    let id = '';
    for (let k = 0; k < 10 && b[22 + i * 14 + k]; k++) id += String.fromCharCode(b[22 + i * 14 + k]);
    const len = dv.getUint32(22 + i * 14 + 10, true), cls = new Uint8Array(cols * rows);
    let o = 0;
    for (let p = at; p < at + len; p += 2) { cls.fill(b[p], o, o + b[p + 1]); o += b[p + 1]; }
    if (o !== cols * rows) throw new Error(`geluid_lden.bin: bron ${id} heeft ${o} cellen, verwacht ${cols * rows}`);
    bronnen[id] = cls;
    at += len;
  }
  return { cols, rows, cell, x0, y1, dbBase, dbStep, bronnen };
}

export function setGeluidData(d) { DATA = d; }
export function geluidData() { return DATA; }

// In the browser/Electron: relative to the page like the other data files (sportplekken.js). A failure leaves DATA empty: the
// old ambience just stays as it was.
export async function laadGeluid(base) {
  const res = await fetch(new URL('data/geluid_lden.bin', base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
  if (!res.ok) throw new Error('geluid_lden.bin niet te laden');
  DATA = parseGeluid(await res.arrayBuffer());
  return DATA;
}

export const klasseNaarDb = (k, d) => (k > 0 ? d.dbBase + k * d.dbStep : FLOOR_DB);

// Lden (dB) of one source at a game position (x, y), bilinear between the four nearest cell centres; FLOOR_DB where nothing is known.
export function lden(bron, x, y, d = DATA) {
  const cls = d && d.bronnen[bron];
  if (!cls) return FLOOR_DB;
  const [rx, ry] = worldToRd(x, y);
  const gx = (rx - d.x0) / d.cell - 0.5, gy = (d.y1 - ry) / d.cell - 0.5;
  const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
  const at = (cx, cy) => (cx < 0 || cy < 0 || cx >= d.cols || cy >= d.rows ? FLOOR_DB : klasseNaarDb(cls[cy * d.cols + cx], d));
  const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx, bot = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bot * fy;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
// monotone in dB: lo (and below) is silent, hi (and above) is full
export const dbNaarNiveau = (db, lo, hi) => smooth((db - lo) / (hi - lo));

// the daily rhythm of a layer (Lden is a day/evening/night average): 1 by day, lower at night
const NACHT = 0.55;
const dagritme = (uur) => {
  const h = ((uur % 24) + 24) % 24;
  if (h >= 6.5 && h < 22) return 1;
  if (h >= 5 && h < 6.5) return NACHT + (1 - NACHT) * (h - 5) / 1.5;
  if (h >= 22 && h < 23.5) return 1 - (1 - NACHT) * (h - 22) / 1.5;
  return NACHT;
};

// Layers (levels 0..1; ambience.js multiplies by the peak of the bed, the weather, the cabin and the pause):
//   weg       road noise; never silent close to a motorway (A7/A28: at 58 dB and more at least WEG_NABIJ_MIN)
//   spoor     rail hum
//   industrie industry hum
//   lucht     aircraft, only by day
//   bed       the quiet of the countryside: high where the loudest source is low (a wierde, the Hogeland)
//   vogels    the part of the bed with birdsong (dawn to dusk), wind is the bed itself
export const WEG_NABIJ_DB = 58, WEG_NABIJ_MIN = 0.3;
export function omgevingsNiveaus(x, y, uur, opties = null, out = {}) {
  const d = (opties && opties.data) || DATA;
  const w = lden('weg', x, y, d), s = lden('spoor', x, y, d), i = lden('industrie', x, y, d), l = lden('lucht', x, y, d);
  const r = dagritme(uur);
  let weg = dbNaarNiveau(w, 42, 72) * (0.6 + 0.4 * r);
  if (w >= WEG_NABIJ_DB) weg = Math.max(weg, WEG_NABIJ_MIN);
  out.weg = weg;
  out.spoor = dbNaarNiveau(s, 45, 72) * (0.5 + 0.5 * r);
  out.industrie = dbNaarNiveau(i, 42, 68) * (0.8 + 0.2 * r);
  out.lucht = dbNaarNiveau(l, 40, 65) * (0.2 + 0.8 * (r - NACHT) / (1 - NACHT));
  const luid = Math.max(w, s, i, l);
  out.bed = d ? 1 - dbNaarNiveau(luid, 35, 62) : 0;
  out.vogels = out.bed * (uur >= 4.5 && uur < 21.5 ? 1 : 0.1);
  return out;
}

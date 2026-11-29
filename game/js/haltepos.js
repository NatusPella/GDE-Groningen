// Waar een haltepaal, abri en wachtgroep staan: naast de rijbaan, op de stoep of de berm, rechts van de rijrichting
// (melding eigenaar 29-11: "sommige bushaltes staan op de weg"). Puur: geen THREE, geen DOM. De wereld komt als
// kaart (roadsNear) en een optionele blokkeer-vraag (gebouw, water). Tests: scripts/haltepos_test.mjs; audit:
// scripts/audit_bus_stops.mjs.
//
// De lijndata (OSM-route) ligt op of vlak bij het hart van de weg; de paal stond er vast 4,2 m rechts van. Op een
// brede weg (twee rijstroken, busbaan, verdeler) viel dat op de rijbaan. Nu: zoek de weg waar de bus rijdt (de
// dichtstbijzijnde autoweg langs de lijn), neem zijn halve breedte (de bus stopt tegen de rand, vehicle.js lanePoint
// 'halte') en zet de paal HALTE_MARGE daarbuiten, zonder op een andere rijbaan, in een gebouw of in het water te komen.

import { pointAt } from './busroutes.js';
import { closestPointOnSegment } from './util.js';

export const HALTE_KERB_OUD = 4.2;                 // m: de vaste afstand van vroeger (alleen terugval en vergelijking)
export const HALTE_MARGE = [0.8, 1.0, 0.6, 1.3, 1.8, 2.5]; // m buiten de rijbaanrand: de eerste die vrij is
export const HALTE_LANGS = [0, 2.5, -2.5, 5, -5]; // m langs de weg: opschuiven als recht ertegenover geen vrije plek is
export const HALTE_WACHT_DIEPTE = 1.2;             // m: achter de paal staan de wachtenden (boarding3d: tot 1,0)
export const HALTE_ABRI = [0.9, 1.4];              // m: het midden van de abri (zijwaarts, langs), zie bushalte.js
const WEG_ZOEK = 14;                               // m: zoekstraal naar de weg van de lijn
const AUTO_CATS = new Set(['major', 'normal', 'minor']);

// De weg waar de lijnbus rijdt bij punt (x, y) met rijrichting hd: de dichtstbijzijnde autoweg die ongeveer evenwijdig
// loopt (een eenrichtingsweg alleen met dezelfde richting). Geeft { road, cx, cy, tx, ty } (hart en richting langs de
// rijrichting van de bus) of null.
export function lijnWeg(map, x, y, hd, zoek = WEG_ZOEK) {
  const hx = Math.cos(hd), hy = Math.sin(hd);
  let best = null, bd = Infinity;
  for (const r of map.roadsNear(x, y, zoek)) {
    if (!AUTO_CATS.has(r.cat) || r.rail || r.tunnel) continue;
    const pts = r.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      let tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L;
      let dot = tx * hx + ty * hy;
      if (Math.abs(dot) < 0.6) continue;
      if (r.oneway && dot < 0) continue;
      if (dot < 0) { tx = -tx; ty = -ty; }
      const cp = closestPointOnSegment(x, y, a[0], a[1], b[0], b[1]);
      const d = Math.sqrt(cp.dist2);
      // een weg die nauwelijks naast de lijn ligt telt als de weg van de lijn
      const score = d + (1 - Math.abs(dot)) * 4;
      if (score < bd) { bd = score; best = { road: r, cx: cp.x, cy: cp.y, tx, ty }; }
    }
  }
  return best;
}

// Het kleinste speling-getal van een punt tot een autorijbaan: afstand tot het hart min de halve breedte (negatief =
// op de rijbaan). Sneller en strenger dan isOnRoad: elke autoweg telt, ook een eenrichtingsstraat ernaast.
export function rijbaanSpeling(map, x, y, zoek = 12) {
  let min = Infinity, welke = null;
  for (const r of map.roadsNear(x, y, zoek)) {
    if (!AUTO_CATS.has(r.cat) || r.rail) continue;
    const half = (r.width || 5) / 2, pts = r.pts;
    const bb = r.bounds;
    if (bb && (x < bb[0] - half - 1 || x > bb[2] + half + 1 || y < bb[1] - half - 1 || y > bb[3] + half + 1)) continue;
    for (let i = 0; i < pts.length - 1; i++) {
      const cp = closestPointOnSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      const s = Math.sqrt(cp.dist2) - half;
      if (s < min) { min = s; welke = r; }
    }
  }
  return { speling: min, weg: welke };
}

// Is dit punt voor een paal, abri of wachtende onbruikbaar? (gebouw, water: door de aanroeper gegeven)
const geblokkeerd = (opts, x, y) => !!(opts && opts.blocked && opts.blocked(x, y));

// De plek van de haltepaal bij boogafstand s van de lijn. Geeft { x, y, ang, ux, uy, nx, ny, half, marge, bron }:
// ang = rijrichting, (nx, ny) wijst van de weg af (de stoep op), bron 'weg' (naast de weg van de lijn gezet),
// 'oud' (geen weg gevonden: de oude vaste afstand) of 'nood' (geen vrije plek: de beste van de slechte).
export function haltePlek(map, line, s, opts = {}) {
  const pa = pointAt(line, s), hd = pa.heading;
  const ux = Math.cos(hd), uy = Math.sin(hd), nx = -Math.sin(hd), ny = Math.cos(hd);
  const oud = { x: pa.x + nx * HALTE_KERB_OUD, y: pa.y + ny * HALTE_KERB_OUD, ang: hd, ux, uy, nx, ny, half: null, marge: null, bron: 'oud', abri: true };
  if (!map || !map.roadsNear) return oud;
  const w = lijnWeg(map, pa.x, pa.y, hd);
  if (!w) return oud;
  const half = (w.road.width || 5) / 2;
  // de zijde van de bus: links-normaal van de wegrichting langs de rijrichting (zoals vehicle.js lanePoint)
  const wnx = -w.ty, wny = w.tx, wang = Math.atan2(w.ty, w.tx);
  const wux = w.tx, wuy = w.ty;
  // kandidaten: eerst recht tegenover de lijn op elke marge, dan een stukje langs de weg opgeschoven (een zijstraat of
  // een uitrit naast de halte); de bus is lang genoeg om er nog steeds langs te staan
  let beste = null;
  for (const langs of HALTE_LANGS) {
    for (const m of HALTE_MARGE) {
      const x = w.cx + wux * langs + wnx * (half + m), y = w.cy + wuy * langs + wny * (half + m);
      const slecht = plekFouten(map, opts, x, y, wnx, wny, wux, wuy);
      const plek = { x, y, ang: wang, ux: wux, uy: wuy, nx: wnx, ny: wny, half, marge: m, langs, weg: w.road, bron: slecht === 0 ? 'weg' : 'nood', fouten: slecht };
      if (slecht === 0) { plek.abri = abriPast(map, opts, plek); return plek; }
      if (!beste || slecht < beste.fouten) beste = plek;
    }
  }
  if (beste) { beste.abri = abriPast(map, opts, beste); return beste; }
  return oud;
}

// Aantal onbruikbare punten bij een kandidaat: de paal zelf (telt zwaar), de wachtenden (voor de paal, achter en op
// 2,2 m langs), het midden en het glas van de abri: elk op een rijbaan (speling < 0,1 m), in een gebouw of in water.
function plekFouten(map, opts, x, y, nx, ny, ux, uy) {
  const punt = (px, py) => (rijbaanSpeling(map, px, py).speling < 0.1 || geblokkeerd(opts, px, py) ? 1 : 0);
  let f = punt(x, y) * 10;
  f += punt(x + nx * 0.2, y + ny * 0.2) + punt(x + nx * HALTE_WACHT_DIEPTE, y + ny * HALTE_WACHT_DIEPTE);
  for (const l of [-2.2, 2.2]) f += punt(x + ux * l + nx * 0.6, y + uy * l + ny * 0.6);
  return f;
}

// Past de abri (het dak 2,4 x 1,2 m en het glas) naast de paal? Zo niet, dan krijgt de halte alleen de paal.
export function abriPast(map, opts, p) {
  const o = [[HALTE_ABRI[0], HALTE_ABRI[1]], [1.45, HALTE_ABRI[1]], [HALTE_ABRI[0], HALTE_ABRI[1] - 1.2], [HALTE_ABRI[0], HALTE_ABRI[1] + 1.2]];
  return o.every(([d, l]) => {
    const x = p.x + p.nx * d + p.ux * l, y = p.y + p.ny * d + p.uy * l;
    return rijbaanSpeling(map, x, y).speling >= 0.1 && !geblokkeerd(opts, x, y);
  });
}

// Waar het midden van de bus stopt (voor tests en de audit): langs de lijn op s + vooruit, tegen de rijbaanrand
// (vehicle.js lanePoint: lane = half - halveBusbreedte - 0,05), op dezelfde weg als de paal (plek.weg) of anders de
// weg van de lijn bij dat punt.
export function busStopPlek(map, line, s, vooruit = 3, halveBreedte = 1.3, weg = null) {
  const pa = pointAt(line, s + vooruit), hd = pa.heading;
  let w = null;
  if (weg) {
    const pts = weg.pts, hx = Math.cos(hd), hy = Math.sin(hd);
    let bd = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const cp = closestPointOnSegment(pa.x, pa.y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (cp.dist2 >= bd) continue;
      bd = cp.dist2;
      let tx = pts[i + 1][0] - pts[i][0], ty = pts[i + 1][1] - pts[i][1];
      const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      if (tx * hx + ty * hy < 0) { tx = -tx; ty = -ty; }
      w = { road: weg, cx: cp.x, cy: cp.y, tx, ty };
    }
  } else w = lijnWeg(map, pa.x, pa.y, hd);
  if (!w) return null;
  const half = (w.road.width || 5) / 2;
  const lane = Math.max(0, half - halveBreedte - 0.05);
  return { x: w.cx - w.ty * lane, y: w.cy + w.tx * lane, ang: Math.atan2(w.ty, w.tx), half, rand: half - 0.05 };
}

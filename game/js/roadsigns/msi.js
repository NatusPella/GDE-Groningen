// De matrixsignaalgevers (MSI) boven de snelweg en de Ring (docs/SNELWEGBEBORDING.md): de portalen op de echte plekken
// (game/data/msi_groningen.json, uit de open data van NDW, scripts/world/extract_msi.mjs) en wat ze tonen. Puur op loadMsi na.
//
//   setMsiPortals(list) / loadMsi(base)            de portalen
//   msiShow(portal, cond) -> { lanes: [img], kmh, flash, why }   per strook een beeld uit catalog.js (MSI-80, MSI-kruis ...)
//   flasherPhase(t, calm) -> { top, bottom }      de vier gele lampen: boven 0,6 s, onder 0,6 s, 0,8 s uit (0,5 Hz per lamp)
//   msiLimitAt(road, x, y) -> km/h of 0          de limiet die het laatste portaal achter je toont (speedlimit.js setDynamicLimit)
//   setMsiConditions(fn) / msiTick(t)            de toestand per portaal (signs3d.js rekent die uit het verkeer en het weer)
//
// Regels (een bron van waarheid voor bord, AI en boete): 1. een ongeluk (een wrak op de rijbaan) binnen 500 m stroomafwaarts: kruis
// boven de strook, pijl ernaast, 50 op de rest, met flitsers; binnen 1500 m 70 met flitsers. 2. file (drie of meer auto's onder
// 30 km/h): binnen 700 m 50, binnen 2 km 70, met flitsers. 3. het vaste regime (de Ring: altijd een snelheid, zonder flitsers).
// 4. regen: 80 als spelregel, zonder flitsers. 5. anders leeg. Systeem uit (geen portaaldata): de borden langs de weg gelden.
// Samen spelen: elke speler rekent dezelfde portalen; de toestand komt uit het verkeer en het weer dat hij zelf ziet.

// Het vaste regime per wegdeel (wegnummer + km-bereik): de Ring Zuid (N7) en het Julianaplein (A28) sinds 1-9-2024 80 km/h, altijd
// aan; de N370 en N46 binnen de stad 70. Bron: NDW-momentopname van de matrixbeelden (docs/SNELWEGBEBORDING.md).
export const REGIME = [
  { weg: 'N7', km0: 195.2, km1: 201.0, kmh: 80, altijd: true },
  { weg: 'A28', km0: 199.0, km1: 200.5, kmh: 80, altijd: true, banen: 'LR' },
  { weg: 'A28', km0: 199.0, km1: 200.6, kmh: 50, altijd: true, banen: 'btdehj' }, // de verbindingswegen
  { weg: 'N370', km0: 3.5, km1: 4.0, kmh: 70, altijd: true },
  { weg: 'N46', km0: 3.8, km1: 4.0, kmh: 70, altijd: true },
];
export function regimeFor(p) {
  for (const r of REGIME) if (r.weg === p.weg && p.km >= r.km0 && p.km <= r.km1 && (!r.banen || r.banen.includes(p.baan))) return r;
  return null;
}
export const RAIN_KMH = 80;
export const FLASH = { top: 0.6, bottom: 0.6, off: 0.8 }; // s
// De flitsers: twee lampen boven, dan twee onder, dan uit; elke lamp 0,5 Hz (nooit boven 3 Hz). calm (Flitsen beperken of minder
// beweging in Instellingen): alle vier constant aan.
export function flasherPhase(t, calm = false) {
  if (calm) return { top: true, bottom: true };
  const T = FLASH.top + FLASH.bottom + FLASH.off, u = ((t % T) + T) % T;
  return { top: u < FLASH.top, bottom: u >= FLASH.top && u < FLASH.top + FLASH.bottom };
}

// cond: { wet (0..1), incident: { d (m stroomafwaarts), lane } | null, jam: d (m) | null, off: true als het systeem uit staat }
export function msiShow(p, cond = {}) {
  const n = p.stroken.length;
  const all = (img) => p.stroken.map(() => img);
  if (cond.off) return { lanes: all('MSI-leeg'), kmh: 0, flash: false, why: 'uit' };
  if (cond.incident && cond.incident.d <= 500) {
    const k = Math.max(0, Math.min(n - 1, p.stroken.indexOf(cond.incident.lane)));
    // de dichte strook een kruis, de strook ernaast een pijl weg van de dichte strook, de rest 50
    const lanes = p.stroken.map((_, i) => (i === k ? 'MSI-kruis' : Math.abs(i - k) === 1 ? (i < k ? 'MSI-pijl-links' : 'MSI-pijl-rechts') : 'MSI-50'));
    if (n === 1) lanes[0] = 'MSI-kruis';
    return { lanes, kmh: lanes.includes('MSI-50') ? 50 : 0, flash: true, why: 'ongeluk' };
  }
  if (cond.incident && cond.incident.d <= 1500) return { lanes: all('MSI-70'), kmh: 70, flash: true, why: 'ongeluk' };
  if (cond.jam != null && cond.jam <= 700) return { lanes: all('MSI-50'), kmh: 50, flash: true, why: 'file' };
  if (cond.jam != null && cond.jam <= 2000) return { lanes: all('MSI-70'), kmh: 70, flash: true, why: 'file' };
  const r = regimeFor(p);
  const rain = (cond.wet || 0) > 0.5 ? RAIN_KMH : 0;
  const kmh = r && rain ? Math.min(r.kmh, rain) : r ? r.kmh : rain;
  if (kmh) return { lanes: all('MSI-' + kmh), kmh, flash: false, why: r ? 'regime' : 'regen' };
  return { lanes: all('MSI-leeg'), kmh: 0, flash: false, why: 'leeg' };
}

// ---- de portalen in de wereld ----
let PORTALS = [];
const GRID = new Map(), GC = 1000;
export function setMsiPortals(list) {
  PORTALS = (list || []).map((p) => ({ ...p, ux: Math.sin(p.hdg * Math.PI / 180), uy: -Math.cos(p.hdg * Math.PI / 180), show: null }));
  GRID.clear();
  PORTALS.forEach((p, i) => { const k = Math.floor(p.x / GC) * 100003 + Math.floor(p.y / GC); (GRID.get(k) || GRID.set(k, []).get(k)).push(i); });
  limitCache.clear();
}
export const msiPortals = () => PORTALS;
export function msiPortalsNear(x, y, r) {
  const out = [];
  for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++) for (let j = Math.floor((y - r) / GC); j <= Math.floor((y + r) / GC); j++) {
    for (const pi of GRID.get(i * 100003 + j) || []) { const p = PORTALS[pi]; if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) out.push(p); }
  }
  return out;
}
export async function loadMsi(base) {
  try {
    const res = await fetch(new URL('data/msi_groningen.json', base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
    if (!res.ok) return null;
    const j = await res.json();
    return j.portalen ? { portalen: j.portalen, drips: j.drips || [] } : null;
  } catch (e) {
    return null; // zonder portaaldata staat het systeem uit: de borden langs de weg gelden
  }
}

// de toestand: per portaal cond (zie msiShow), opnieuw bij elke msiTick; condFn(p) levert hem (signs3d.js)
let condFn = () => ({});
export function setMsiConditions(fn) { condFn = typeof fn === 'function' ? fn : () => ({}); }
let ver = 0;
export function msiTick() {
  for (const p of PORTALS) p.show = msiShow(p, condFn(p));
  ver++;
  limitCache.clear();
}
export const msiVersion = () => ver;

// De limiet die geldt op (x, y) van een snelweg of autoweg: het beeld van het laatste portaal dat je passeerde (in je rijrichting,
// hooguit 900 m terug; daarna geldt het weer het bord langs de weg). Een matrixbord is altijd bindend (RVV art. 63a, A3).
const FAST = new Set(['motorway', 'trunk', 'motorway_link', 'trunk_link', 'primary']);
const limitCache = new Map();
export function msiLimitAt(road, x, y) {
  if (!PORTALS.length || !road || !FAST.has(road.type) || !Number.isFinite(x)) return 0;
  // de rijrichting: de richting van de weg op het dichtste stuk (een rijbaan van een snelweg is eenrichting)
  let ux = 0, uy = 0, bd = Infinity;
  const P = road.pts || [];
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < bd) { bd = d; const l = Math.sqrt(l2); ux = dx / l; uy = dy / l; }
  }
  // per cel van 25 m en per richting (twee rijbanen in dezelfde cel rijden tegengesteld)
  const key = (Math.floor(x / 25) * 100003 + Math.floor(y / 25)) * 16 + ((Math.round(Math.atan2(uy, ux) / (Math.PI / 4)) + 8) % 8) * 2 + (road.oneway ? 1 : 0);
  const hit = limitCache.get(key);
  if (hit !== undefined) return hit;
  let best = null, bs = Infinity;
  for (const p of msiPortalsNear(x, y, 950)) {
    if (!p.show) continue;
    const al = p.ux * ux + p.uy * uy;
    if (Math.abs(al) < 0.7 || (!road.oneway && al < 0)) continue;
    const fx = road.oneway ? ux : p.ux, fy = road.oneway ? uy : p.uy;
    if (road.oneway && al < 0) continue;
    const s = (x - p.x) * fx + (y - p.y) * fy, lat = Math.abs((x - p.x) * -fy + (y - p.y) * fx);
    if (s < -2 || s > 900 || lat > 30) continue;
    if (s < bs) { bs = s; best = p; }
  }
  const v = best && best.show ? best.show.kmh : 0;
  if (limitCache.size > 20000) limitCache.clear();
  limitCache.set(key, v);
  return v;
}

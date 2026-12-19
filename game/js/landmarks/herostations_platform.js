// Stations-hero: where the platform sets stand on the platform rows of the map (docs/STATIONS-HERO.md). Pure: no three.js, no DOM.
// A row is { id, st, p: [[x, y, halfWidth, topZ], ...] } (perrons.js): the set (a canopy with a clock, benches, lamp, timetable and signs,
// herostations_canopies.js makePerronset) stands ON the strip at its own top height (topZ, 6.6 m at Groningen Noord, 1.0 m at a halt),
// along its direction, with a roof no wider than the platform minus 0.5 m a side, so it never reaches the track clearance. It keeps out of
// the platform ends (the ramps and stairs), out of the shelter the game puts at a country halt, and out of the OSM canopies and
// station buildings that already carry a model (the footprint table).
import { STATION_FOOTPRINTS } from './herostationfootprints.js';

export const SET_H = 4.4;
export const SET_MARGIN = 0.55;       // m between the roof edge and the platform edge
export const END_KEEP = 8;            // m kept free at each end of a strip
const STEP = 32;                      // m between sets on a long platform
const OVER = ['perrondak', 'streekstation', 'stationsgebouw'];

const lerp = (a, b, t) => a + (b - a) * t;
const inBox = (x, y, f, margin) => {
  const c = Math.cos(f.angle), s = Math.sin(f.angle), dx = x - f.x, dy = y - f.y;
  return Math.abs(c * dx + s * dy) <= f.len / 2 + margin && Math.abs(-s * dx + c * dy) <= f.wid / 2 + margin;
};

// the point at distance s along a strip: { x, y, hs, z, angle }
export function stripAt(p, s) {
  let acc = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, ay, ha, za] = p[i], [bx, by, hb, zb] = p[i + 1];
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 1e-6) continue;
    if (s <= acc + l || i === p.length - 2) {
      const t = Math.max(0, Math.min(1, (s - acc) / l));
      return { x: lerp(ax, bx, t), y: lerp(ay, by, t), hs: lerp(ha, hb, t), z: lerp(za, zb, t), angle: Math.atan2(by - ay, bx - ax) };
    }
    acc += l;
  }
  return null;
}
export const stripLength = (p) => { let L = 0; for (let i = 0; i < p.length - 1; i++) L += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return L; };

// -> [{ row, x, y, y0, angle, len, wid, h }]
export function platformSets(rows) {
  const out = [];
  const fixed = STATION_FOOTPRINTS.filter((f) => OVER.includes(f.type));
  for (const row of rows || []) {
    const p = row.p || [];
    const L = stripLength(p);
    if (p.length < 2 || L < 24) continue;
    const halt = String(row.id || '').startsWith('halte-');
    const len = halt ? 10 : 12;
    const at = [];
    if (halt) at.push(L * 0.2, L * 0.8);
    else { const usable = L - 2 * END_KEEP; const n = Math.max(1, Math.min(8, Math.round(usable / STEP))); for (let i = 0; i < n; i++) at.push(END_KEEP + ((i + 0.5) * usable) / n); }
    for (const s of at) {
      const c = stripAt(p, s);
      if (!c) continue;
      // the narrowest half width under the set
      let hs = c.hs;
      for (const d of [-len / 2, 0, len / 2]) { const q = stripAt(p, Math.max(0, Math.min(L, s + d))); if (q) hs = Math.min(hs, q.hs); }
      const wid = Math.floor((hs - SET_MARGIN) * 2 * 2) / 2;
      if (wid < 1.5) continue;
      if (fixed.some((f) => inBox(c.x, c.y, f, len / 2 + 1))) continue;
      out.push({ row: row.id, st: row.st, x: +c.x.toFixed(2), y: +c.y.toFixed(2), y0: +c.z.toFixed(3), angle: +c.angle.toFixed(4), len, wid: Math.min(4.5, wid), h: SET_H });
    }
  }
  return out;
}

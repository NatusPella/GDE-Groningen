// Een kaartje uit de gebouwde wereld (tegels) voor de akkeraudits: waterNear, roadsNear, buildingsNear en groundHeightAt (vlak) rond opgegeven punten.
// Alleen lezen; gebruikt de tegels van beide lagen (stad en provincie), ontdubbeld op laag en gid.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../node3d.mjs';
const G = await import('../../game/js/gdt.js');
const CELL = 100;
const bbox = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
class Grid {
  constructor() { this.m = new Map(); this.n = 0; }
  add(o) { o.bounds = bbox(o.pts); this.n++; for (let i = Math.floor(o.bounds[0] / CELL); i <= Math.floor(o.bounds[2] / CELL); i++) for (let j = Math.floor(o.bounds[1] / CELL); j <= Math.floor(o.bounds[3] / CELL); j++) { const k = i + ',' + j; (this.m.get(k) || this.m.set(k, []).get(k)).push(o); } }
  query(x0, y0, x1, y1) {
    const out = new Set();
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) for (const o of this.m.get(i + ',' + j) || []) if (o.bounds[2] >= x0 && o.bounds[0] <= x1 && o.bounds[3] >= y0 && o.bounds[1] <= y1) out.add(o);
    return [...out];
  }
}
// -> { map, counts }. points: [{x, y}], radius in meters around each point.
export function loadFieldMap(dir, points, radius = 1500) {
  const water = new Grid(), roads = new Grid(), buildings = new Grid(), rails = new Grid();
  const seen = new Set();
  const near = (t) => { const x0 = G.GRID_X0 + t.i * 1000, y0 = G.GRID_Y0 + t.j * 1000; return points.some((p) => p.x + radius >= x0 && p.x - radius <= x0 + 1000 && p.y + radius >= y0 && p.y - radius <= y0 + 1000); };
  let tiles = 0;
  for (const name of ['index.json', 'index-provincie.json']) {
    const f = path.join(dir, name);
    if (!fs.existsSync(f)) continue;
    const index = JSON.parse(fs.readFileSync(f, 'utf8'));
    const fds = new Map();
    for (const t of Object.values(index.tiles)) {
      if (!t.len || !near(t)) continue;
      const file = index.packs[t.pack].file;
      if (!fds.has(file)) fds.set(file, fs.openSync(path.join(dir, file), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(fds.get(file), buf, 0, t.len, t.off);
      const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
      tiles++;
      for (const s of blob.sections) {
        const grid = s.type === G.SECTION.WATER ? water : s.type === G.SECTION.ROADS ? roads : s.type === G.SECTION.BUILDINGS ? buildings : s.type === G.SECTION.RAILS ? rails : null;
        if (!grid) continue;
        for (const r of s.rows) {
          if (!r.pts || r.pts.length < 2) continue;
          const k = name + s.type + ':' + r.gid;
          if (r.gid !== undefined && seen.has(k)) continue;
          seen.add(k);
          grid.add(r);
        }
      }
    }
    for (const fd of fds.values()) fs.closeSync(fd);
  }
  const map = {
    waterNear: (x, y, r) => water.query(x - r, y - r, x + r, y + r),
    // de weg zelf binnen r meter van het punt (de echte kaart geeft ook wegen waarvan alleen het kader dichtbij is: dat zou hier alles afkeuren)
    roadsNear: (x, y, r) => roads.query(x - r, y - r, x + r, y + r).filter((w) => w.pts.some((p, i) => i && segD(x, y, w.pts[i - 1], p) <= r + (w.width || 4) / 2)),
    buildingsNear: (x, y, r) => buildings.query(x - r, y - r, x + r, y + r),
    railsNear: (x, y, r) => rails.query(x - r, y - r, x + r, y + r),
    groundHeightAt: () => 0,
  };
  return { map, counts: { tiles, water: water.n, roads: roads.n, buildings: buildings.n, rails: rails.n } };
}

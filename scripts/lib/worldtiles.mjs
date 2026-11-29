// Leest de gebouwde wereld (.gdp-tegels) in node: gebouwen, wegen en groen, ontdubbeld op gid en met een ruimtelijk raster.
// Voor de audits en generators van velden en horeca (29-11); niets wordt geschreven.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../node3d.mjs';
const G = await import('../../game/js/gdt.js');

const bbox = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
const CELL = 100;

export class Grid {
  constructor() { this.m = new Map(); }
  add(o) {
    const [a, b, c, d] = o.bounds;
    for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) {
      const k = i + ',' + j; (this.m.get(k) || this.m.set(k, []).get(k)).push(o);
    }
  }
  // objecten waarvan het kader het venster raakt (ontdubbeld)
  near(x0, y0, x1, y1) {
    const out = new Set();
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) for (const o of this.m.get(i + ',' + j) || []) if (o.bounds[2] >= x0 && o.bounds[0] <= x1 && o.bounds[3] >= y0 && o.bounds[1] <= y1) out.add(o);
    return [...out];
  }
}

// -> { buildings: Grid, roads: Grid, greens: [..], pois: { horeca: [rows] }, counts }
export function loadWorld(dir, { layers = ['index.json', 'index-provincie.json'], sections = ['BUILDINGS', 'ROADS', 'GREEN'] } = {}) {
  const buildings = new Grid(), roads = new Grid(), greens = [], seen = { b: new Set(), r: new Set(), g: new Set() }, pois = {};
  const want = (n) => sections.includes(n);
  for (const name of layers) {
    const f = path.join(dir, name);
    if (!fs.existsSync(f)) continue;
    const index = JSON.parse(fs.readFileSync(f, 'utf8'));
    const fds = new Map();
    for (const [, t] of Object.entries(index.tiles)) {
      if (!t.len) continue;
      const file = index.packs[t.pack].file;
      if (!fds.has(file)) fds.set(file, fs.openSync(path.join(dir, file), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(fds.get(file), buf, 0, t.len, t.off);
      const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
      for (const s of blob.sections) {
        if (s.type === G.SECTION.BUILDINGS && want('BUILDINGS')) for (const r of s.rows) { if (!r.pts || r.pts.length < 3) continue; const k = name + r.gid; if (r.gid !== undefined && seen.b.has(k)) continue; seen.b.add(k); buildings.add({ ...r, bounds: bbox(r.pts) }); }
        else if (s.type === G.SECTION.ROADS && want('ROADS')) for (const r of s.rows) { if (!r.pts || r.pts.length < 2) continue; const k = name + r.gid; if (r.gid !== undefined && seen.r.has(k)) continue; seen.r.add(k); const w = (r.width || 4) / 2; const b = bbox(r.pts); roads.add({ ...r, hw: w, bounds: [b[0] - w, b[1] - w, b[2] + w, b[3] + w] }); }
        else if (s.type === G.SECTION.GREEN && want('GREEN')) for (const r of s.rows) { if (!r.pts || r.pts.length < 3) continue; const k = name + r.gid; if (r.gid !== undefined && seen.g.has(k)) continue; seen.g.add(k); greens.push({ ...r, bounds: bbox(r.pts) }); }
        else if (s.type === G.SECTION.POIS && want('POIS')) for (const r of s.rows) { (pois[r._l] || (pois[r._l] = [])).push(r); }
      }
    }
    for (const fd of fds.values()) fs.closeSync(fd);
  }
  return { buildings, roads, greens, pois };
}

// geometrie
export const pointInPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
export function distToPoly(x, y, P) { let d = Infinity; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])); return d; }
// afstand van een punt tot de rand van een gebouw (0 als erin)
export const distToBuilding = (x, y, b) => (pointInPoly(x, y, b.pts) ? 0 : distToPoly(x, y, b.pts));
export function distToRoad(x, y, r) { let d = Infinity; for (let i = 0; i < r.pts.length - 1; i++) d = Math.min(d, segDist(x, y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1])); return d - r.hw; }

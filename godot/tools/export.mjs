// Takes a piece of the city from the built world (.gdp) and writes it as JSON for Godot.
// Run from the repo root: node godot/tools/export.mjs [radius in m]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../../scripts/node3d.mjs';
const G = await import('../../game/js/gdt.js');

const dir = 'desktop/build/game/world';
const CX = 100.6, CY = 76.6; // Grote Markt (map point 'landmarks')
const R = Number(process.argv[2]) || 650;
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const inR = (pts) => pts.some(([x, y]) => Math.abs(x - CX) < R && Math.abs(y - CY) < R);
const rel = (pts) => pts.map(([x, y]) => [+(x - CX).toFixed(2), +(y - CY).toFixed(2)]);
const out = { buildings: [], roads: [], water: [], green: [], trees: [], places: [] };
const seen = new Set();
const once = (k) => !seen.has(k) && !!seen.add(k);

for (const t of Object.values(index.tiles)) {
  if (!t.len) continue;
  const fd = fs.openSync(path.join(dir, index.packs[t.pack].file), 'r');
  const buf = Buffer.alloc(t.len);
  fs.readSync(fd, buf, 0, t.len, t.off);
  fs.closeSync(fd);
  for (const s of G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf))).sections) {
    const T = G.SECTION;
    if (s.type === T.BUILDINGS) for (const r of s.rows) {
      if (r.pts?.length >= 3 && inR(r.pts) && once('b' + r.gid)) out.buildings.push({ pts: rel(r.pts), h: r.hm > 2 ? r.hm : r.h * 4 || 6, type: r.type || '' });
    } else if (s.type === T.ROADS) for (const r of s.rows) {
      if (r.pts?.length >= 2 && inR(r.pts) && once('r' + r.gid)) out.roads.push({ pts: rel(r.pts), w: r.width || 4, cat: r.cat || '' });
    } else if (s.type === T.WATER) for (const r of s.rows) {
      if (r.pts?.length >= 2 && inR(r.pts) && once('w' + (r.gid ?? JSON.stringify(r.pts[0])))) out.water.push({ pts: rel(r.pts), w: r.width || 0 });
    } else if (s.type === T.GREEN) for (const r of s.rows) {
      if (r.pts?.length >= 3 && inR(r.pts) && once('g' + r.gid)) out.green.push({ pts: rel(r.pts) });
    } else if (s.type === T.POIS) for (const r of s.rows) {
      // named landmarks only: the labels on the big map
      if (r._l === 'landmarks' && r.name && inR([[r.x, r.y]])) out.places.push({ name: r.name, at: rel([[r.x, r.y]])[0] });
    } else if (s.type === T.TREES) for (const r of s.rows) {
      for (const p of r.p || []) if (inR([p])) out.trees.push(rel([p])[0]);
    }
  }
}
const uit = 'godot/data/city.json';
fs.mkdirSync(path.dirname(uit), { recursive: true });
fs.writeFileSync(uit, JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])), (fs.statSync(uit).size / 1e6).toFixed(2) + ' MB');

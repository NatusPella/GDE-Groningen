// Erfgoed-hero's: de plek van de hoogste toren of dakruiter in het lokale vlak van elk gebouw, zodat de toren aan de goede kant staat. Bronnen: de OSM-tegels
// (man_made=tower, tower:type, building:part; src 'osm') en anders de hoogste cel van het AHN-hoogtemodel (data/world/ahn_chm, cellen van 2 m) binnen de omtrek
// (src 'ahn'; op 11 van de 11 kerken met een OSM-toren valt de AHN-piek aan dezelfde kant). Schrijft game/js/landmarks/heroerfgoed_towers.js.
//   node scripts/hero_erfgoed_towers.mjs [--write]   (GDE_CHM_DIR wijst de map met de hoogtetegels aan)
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { ERFGOED_DATA } = await import('../game/js/landmarks/heroerfgoed_data.js');
const chmDir = (process.env.GDE_CHM_DIR || path.join(ROOT, 'data/world/ahn_chm')).replace(/[\\/]*$/, '/');
const dir = process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data/cache/province');
if (!fs.existsSync(dir)) { console.log('SKIP hero_erfgoed_towers: geen ' + dir); process.exit(0); }
const towers = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz'))) {
  const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of (t.elements || [])) {
    const g = e.tags; if (!g) continue;
    if (!(g.man_made === 'tower' || g['tower:type'] || g['building:part'] || g.building === 'tower')) continue;
    if (e.type === 'way' && e.g && e.g.length >= 4) { const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo)); towers.push({ pts, h: parseFloat(g.height) || null, t: g.man_made || g['tower:type'] || g['building:part'] || g.building }); }
    else if (e.type === 'node') { const p = wgsToWorld(e.lat, e.lon); towers.push({ pts: [p], h: parseFloat(g.height) || null, t: g.man_made || g['tower:type'] }); }
  }
}
const out = {};
const chmCache = new Map();
const chmTile = (a, b) => { const k = a + '_' + b; if (!chmCache.has(k)) { const f = chmDir + k + '.bin'; chmCache.set(k, fs.existsSync(f) ? fs.readFileSync(f) : null); } return chmCache.get(k); };
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
for (const r of ERFGOED_DATA) {
  if (r.kind === 'boerderij') continue; // een boerderij heeft geen toren
  const ca = Math.cos(r.angle), sa = Math.sin(r.angle);
  for (const t of towers) {
    let cx = 0, cy = 0; for (const p of t.pts) { cx += p[0]; cy += p[1]; } cx /= t.pts.length; cy /= t.pts.length;
    const dx = cx - r.x, dy = cy - r.y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
    if (Math.abs(u) > r.len / 2 + 3 || Math.abs(v) > r.wid / 2 + 3) continue;
    let w = 0;
    if (t.pts.length > 2) { const xs = t.pts.map((p) => (p[0] - r.x) * ca + (p[1] - r.y) * sa), zs = t.pts.map((p) => -(p[0] - r.x) * sa + (p[1] - r.y) * ca); w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)); }
    (out[r.id] = out[r.id] || []).push({ x: +u.toFixed(1), z: +v.toFixed(1), w: +w.toFixed(1), h: t.h, t: t.t, src: 'osm' });
  }
  if (!out[r.id]) { // de hoogste cel van het AHN-hoogtemodel binnen de omtrek
    let best = null;
    for (let dx = -r.len / 2; dx <= r.len / 2; dx += 0.75) for (let dy = -r.wid / 2; dy <= r.wid / 2; dy += 0.75) {
      if (!inPoly(r.poly, dx, dy)) continue;
      const wx = r.x + dx * ca - dy * sa, wy = r.y + dx * sa + dy * ca, rx = wx + 233670, ry = 582075 - wy;
      const tl = chmTile(Math.floor(rx / 1000), Math.floor(ry / 1000)); if (!tl) continue;
      const v = tl[(499 - Math.floor((ry % 1000) / 2)) * 500 + Math.floor((rx % 1000) / 2)];
      if (!best || v > best.v) best = { v, x: dx, z: dy };
    }
    if (best) out[r.id] = [{ x: +best.x.toFixed(1), z: +best.z.toFixed(1), w: 0, h: null, t: 'chm', src: 'ahn' }];
  }
}
console.log(towers.length, 'torens in de tegels;', Object.keys(out).length, 'gebouwen met een toren erin');
for (const [id, l] of Object.entries(out)) console.log(id, JSON.stringify(l));
if (process.argv.includes('--write')) fs.writeFileSync(path.join(ROOT, 'game/js/landmarks/heroerfgoed_towers.js'), '// Gegenereerd door scripts/hero_erfgoed_towers.mjs: torens (OSM man_made=tower of building:part) binnen de omtrek, in het lokale vlak van het gebouw.\nexport const ERFGOED_TOWERS = ' + JSON.stringify(out) + ';\n');

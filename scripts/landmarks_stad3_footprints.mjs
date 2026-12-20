// Hero-landmarks stad 3: de echte omtrekken van de nieuwe modellen uit de OSM-gebouwlaag van de provincie-extracten (data/cache/province,
// of GDE_PROVINCE_SRC) naar game/js/landmarks/stad3data.js. Dev-script: het spel en de tests lezen alleen de tabel.
//   node scripts/landmarks_stad3_footprints.mjs            schrijft game/js/landmarks/stad3data.js
//   node scripts/landmarks_stad3_footprints.mjs --check    vergelijkt de tabel met de kaartdata (zonder extract: SKIP)
// De omtrek staat in het lokale kader van het model (x langs de lange as van de minimale omhullende rechthoek, z dwars, meters, oorsprong
// in het midden): de draaiing van herolayer3d.js (rotation.y = -hoek) zet hem op de kaart. Hoogtes: OSM-tag height, anders 3D BAG (hmax).
import '../scripts/node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.GDE_PROVINCE_SRC ? path.resolve(process.env.GDE_PROVINCE_SRC) : path.join(ROOT, 'data', 'cache', 'province');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { STAD3_SOURCES } = await import('./lib/stad3_sources.mjs');

if (!fs.existsSync(path.join(SRC, 'province.json.gz'))) { console.log(`SKIP landmarks_stad3_footprints: geen provincie-extract in ${SRC}`); process.exit(0); }
const want = new Map(STAD3_SOURCES.map((s) => [s.osm, s]));
const found = new Map();
for (const f of fs.readdirSync(SRC)) {
  if (!/^c.*\.json\.gz$/.test(f)) continue;
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SRC, f))));
  for (const e of j.elements) {
    if (e.type === 'way' && want.has(e.id) && e.g) found.set(e.id, e);
    // een multipolygon-relatie (het pand heeft een gat of is in stukken): de grootste buitenring
    if (e.type === 'relation' && want.has(e.id)) {
      const outers = (e.members || []).filter((q) => q.role === 'outer' && (q.g || q.geometry));
      if (outers.length) found.set(e.id, { ...e, g: outers.sort((a, b) => (b.g || b.geometry).length - (a.g || a.geometry).length)[0].g });
    }
  }
}
// Douglas-Peucker on a closed ring (tolerance in metres)
function simplify(pts, tol) {
  const dp = (a, b, P) => {
    let dmax = 0, im = -1;
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    for (let i = 1; i < P.length - 1; i++) { const d = Math.abs((P[i][0] - a[0]) * dz - (P[i][1] - a[1]) * dx) / L; if (d > dmax) { dmax = d; im = i; } }
    if (dmax <= tol) return [a];
    return [...dp(a, P[im], P.slice(0, im + 1)), ...dp(P[im], b, P.slice(im))];
  };
  const half = Math.floor(pts.length / 2);
  const A = pts.slice(0, half + 1), Bp = [...pts.slice(half), pts[0]];
  return [...dp(A[0], A[A.length - 1], A), ...dp(Bp[0], Bp[Bp.length - 1], Bp)];
}
const rows = [];
for (const s of STAD3_SOURCES) {
  const e = found.get(s.osm);
  if (!e) { console.log(`niet gevonden: ${s.id} (OSM way ${s.osm})`); continue; }
  const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo)); pts.pop();
  const o = []; for (const p of pts) o.push(p[0], p[1]);
  const bx = outlineBox(o), ca = Math.cos(bx.angle), sa = Math.sin(bx.angle);
  const loc = pts.map((p) => { const dx = p[0] - bx.x, dy = p[1] - bx.y; return [dx * ca + dy * sa, -dx * sa + dy * ca]; });
  const ring = [];
  for (const p of simplify(loc, s.tol ?? 0.12).map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10])) { const l = ring[ring.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) >= 0.4) ring.push(p); }
  if (ring.length > 2 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.4) ring.pop();
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  rows.push({ ...s, x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3), area: Math.round(Math.abs(area) / 2), ring, tags: e.tags });
}
if (process.argv.includes('--check')) {
  const cur = (await import('../game/js/landmarks/stad3data.js')).STAD3;
  let bad = 0;
  for (const r of rows) { const c = cur.find((q) => q.id === r.id); if (!c || Math.abs(c.x - r.x) > 0.5 || Math.abs(c.y - r.y) > 0.5 || Math.abs(c.len - r.len) > 0.5) { bad++; console.log(`AFWIJKING ${r.id}`); } }
  console.log(`${rows.length} omtrekken gecontroleerd, ${bad} afwijkingen`); process.exit(bad ? 1 : 0);
}
const body = rows.map((r) => `  { id: '${r.id}', entry: '${r.entry}', key: '${r.key}', osm: ${r.osm}, bag: '${r.bag}', x: ${r.x}, y: ${r.y}, len: ${r.len}, wid: ${r.wid}, angle: ${r.angle}, area: ${r.area},\n    ring: ${JSON.stringify(r.ring)} },`).join('\n');
fs.writeFileSync(path.join(ROOT, 'game/js/landmarks/stad3data.js'), `// Hero-landmarks stad 3: de echte omtrekken (OSM/BAG) van de nieuwe modellen, in het lokale kader van het model. GEGENEREERD door
// scripts/landmarks_stad3_footprints.mjs (niet met de hand bewerken). Bron: OpenStreetMap (ODbL) en BAG (CC0); docs/LANDMARKS-STAD-3.md.
export const STAD3 = [\n${body}\n];\n`);
console.log(`${rows.length} omtrekken geschreven`);

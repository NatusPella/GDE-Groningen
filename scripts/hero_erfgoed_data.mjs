// Erfgoed-hero's: haalt voor elk gekozen gebouw de echte omtrek (OSM, afgeleid van de BAG) en de hoogte (3D BAG, hmax) uit de
// kaartdata en schrijft game/js/landmarks/heroerfgoed_data.js (omtrek in het lokale vlak, rechthoekopdeling, hoogte, BAG-oppervlak).
//   node scripts/hero_erfgoed_data.mjs [--write]      (zonder --write alleen een overzicht)
// De lijst van gebouwen staat in game/js/landmarks/heroerfgoed_list.js (de keuze van de eigenaar-opdracht); zonder de cache: SKIP.
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const { ERFGOED_LIST } = await import('../game/js/landmarks/heroerfgoed_list.js');
const { ERFGOED_LIST_UNNAMED } = await import('../game/js/landmarks/heroerfgoed_list_unnamed.js');
const UNNAMED = new Map(ERFGOED_LIST_UNNAMED.map((u) => [u.osm, u]));
const dir = process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data/cache/province');
const worldDir = process.env.GDE_WORLD_DATA || path.join(ROOT, 'data/world');
if (!fs.existsSync(dir)) { console.log('SKIP hero_erfgoed_data: geen ' + dir); process.exit(0); }

const ways = [], places = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz'))) {
  const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of (t.elements || [])) if (e.type === 'node' && e.tags && e.tags.place && e.tags.name && /^(city|town|village|hamlet|suburb|neighbourhood)$/.test(e.tags.place)) { const p = wgsToWorld(e.lat, e.lon); places.push({ n: e.tags.name, x: p[0], y: p[1] }); } else if (e.type === 'way' && e.g && e.g.length >= 4 && e.tags && e.tags.building && (e.tags.name || UNNAMED.has(e.id))) {
    const o = []; for (const [la, lo] of e.g) { const p = wgsToWorld(la, lo); o.push(p); }
    const ring = o.slice(0, -1); // zonder het sluitpunt: het gemiddelde van de hoekpunten (heroregistry.js centreOf telt het sluitpunt ook niet mee)
    let cx = 0, cy = 0; for (const p of ring) { cx += p[0]; cy += p[1]; } cx /= ring.length; cy /= ring.length;
    ways.push({ id: e.id, name: e.tags.name || '', start: e.tags.start_date || '', bag: e.tags['ref:bag'] || '', pts: o.slice(0, -1), cx, cy });
  }
}
let bag3d = null;
try { bag3d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(worldDir, '3dbag_province.json.gz')))).rows; } catch { bag3d = null; }

const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function rdp(P, eps) { // Ramer-Douglas-Peucker on a closed ring (cut at the two farthest points)
  const line = (pts) => {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1]; let dm = 0, im = 0;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L; if (d > dm) { dm = d; im = i; } }
    if (dm <= eps) return [a, b];
    return [...line(pts.slice(0, im + 1)).slice(0, -1), ...line(pts.slice(im))];
  };
  let i0 = 0, i1 = 0, best = 0;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d > best) { best = d; i0 = i; i1 = j; } }
  const A = [...P.slice(i0, i1 + 1)], Bq = [...P.slice(i1), ...P.slice(0, i0 + 1)];
  return [...line(A).slice(0, -1), ...line(Bq).slice(0, -1)];
}
// greedy rectangle cover of the polygon on a 0.5 m grid: the largest empty rectangle, then the next, up to max rectangles
function rectCover(poly, len, wid, { cell = 0.25, max = 60, minArea = 0.12 } = {}) {
  const nx = Math.ceil(len / cell), nz = Math.ceil(wid / cell);
  const g = [];
  for (let j = 0; j < nz; j++) { const r = []; for (let i = 0; i < nx; i++) r.push(inPoly(poly, -len / 2 + (i + 0.5) * cell, -wid / 2 + (j + 0.5) * cell) ? 1 : 0); g.push(r); }
  const out = [];
  for (let k = 0; k < max; k++) {
    let best = null;
    const h = new Array(nx).fill(0);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) h[i] = g[j][i] ? h[i] + 1 : 0;
      for (let i = 0; i < nx; i++) { let mn = Infinity; for (let w = i; w < nx && h[w]; w++) { mn = Math.min(mn, h[w]); const a = (w - i + 1) * mn; if (!best || a > best.a) best = { a, i0: i, i1: w, j0: j - mn + 1, j1: j }; } }
    }
    if (!best || best.a * cell * cell < minArea) break;
    out.push([+(-len / 2 + best.i0 * cell).toFixed(2), +(-len / 2 + (best.i1 + 1) * cell).toFixed(2), +(-wid / 2 + best.j0 * cell).toFixed(2), +(-wid / 2 + (best.j1 + 1) * cell).toFixed(2)]);
    for (let j = best.j0; j <= best.j1; j++) for (let i = best.i0; i <= best.i1; i++) g[j][i] = 0;
  }
  return out;
}

const rows = [];
for (const L of [...ERFGOED_LIST, ...ERFGOED_LIST_UNNAMED.map((u) => ({ id: u.id, name: '', osm: u.osm, x: u.x, y: u.y, kind: u.kind }))]) {
  let best = null;
  for (const w of ways) {
    if (L.osm ? w.id !== L.osm : w.name !== L.name) continue;
    const d = Math.hypot(w.cx - L.x, w.cy - L.y);
    if (d < 40 && (!best || d < best.d)) best = { d, w };
  }
  if (!best) { console.log('NIET GEVONDEN', L.id, L.name); continue; }
  const w = best.w;
  const o = []; for (const p of w.pts) o.push(p[0], p[1]);
  const bx = outlineBox(o);
  const ca = Math.cos(bx.angle), sa = Math.sin(bx.angle);
  const local = w.pts.map((p) => { const dx = p[0] - bx.x, dy = p[1] - bx.y; return [dx * ca + dy * sa, -dx * sa + dy * ca]; });
  let area = 0; for (let i = 0; i < local.length; i++) { const a = local[i], b = local[(i + 1) % local.length]; area += a[0] * b[1] - b[0] * a[1]; } area = Math.abs(area) / 2;
  const poly = rdp(local, 0.25).map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]);
  const rects = rectCover(local, bx.len, bx.wid);
  const covered = rects.reduce((sum, r) => sum + (r[1] - r[0]) * (r[3] - r[2]), 0);
  let h = null, a3 = 0, h50 = 0;
  if (bag3d) { let bb = null; for (const r of bag3d) { const d = Math.hypot(r[1] - w.cx, r[2] - w.cy); if (d < 14 && Math.abs(r[3] - area) / area < 0.35 && (!bb || d < bb.d)) bb = { d, r }; } if (bb) { h = +(bb.r[4] - bb.r[6]).toFixed(1); h50 = +(bb.r[5] - bb.r[6]).toFixed(1); a3 = bb.r[3]; } }
  let pl = null; for (const q of places) { const d = Math.hypot(q.x - w.cx, q.y - w.cy); if (!pl || d < pl.d) pl = { d, n: q.n }; }
  rows.push({ id: L.id, key: L.name, kind: L.kind, place: pl ? pl.n : '', cx: +w.cx.toFixed(1), cy: +w.cy.toFixed(1), osm: w.id, bag: w.bag, start: w.start, x: +bx.x.toFixed(2), y: +bx.y.toFixed(2), len: +bx.len.toFixed(1), wid: +bx.wid.toFixed(1), angle: +bx.angle.toFixed(3), area: +area.toFixed(0), hBag: h, h50, poly, rects });
  console.log(`${L.id.padEnd(16)} ${L.name.slice(0, 30).padEnd(30)} ${bx.len.toFixed(1)}x${bx.wid.toFixed(1)} A${area.toFixed(0)} h3d ${h} (mediaan ${h50}) rects ${rects.length} (${((covered / area) * 100).toFixed(0)}% van de omtrek) poly ${poly.length}`);
}
if (process.argv.includes('--write')) {
  const out = '// Gegenereerd door scripts/hero_erfgoed_data.mjs (niet met de hand wijzigen): omtrek (lokaal vlak: x langs de lange as, z dwars), rechthoekopdeling,\n// hoogte (3D BAG hmax) en het BAG-oppervlak van de erfgoed-hero\'s. Bronnen: OpenStreetMap (ODbL, gebouwomtrek uit de BAG), 3D BAG (CC BY 4.0).\nexport const ERFGOED_DATA = [\n' + rows.map((r) => '  ' + JSON.stringify(r)).join(',\n') + ',\n];\n';
  fs.writeFileSync(path.join(ROOT, 'game/js/landmarks/heroerfgoed_data.js'), out);
  console.log('geschreven:', rows.length, 'rijen,', (out.length / 1024).toFixed(0), 'kB');
}

// Maakt game/js/landmarks/herosteden_data.js: per gekozen gebouw (scripts/hero_steden/selectie.json) de echte omtrek (OSM, uit BAG),
// de omhullende rechthoek (outlineBox: dezelfde als het spel gebruikt), de hoogte en de rechthoekige omtrek in het eigen vlak van het model.
//   node scripts/hero_steden/maak_data.mjs        (leest de OSM-tegels van data/cache/province of GDE_PROVINCE_SRC; alleen lezen)
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const { outlineBox } = await import('../../game/js/landmarkkit.js');
const { placesXY, nearestPlace } = await import('./plaatsen.mjs');
const PLACES = placesXY(wgsToWorld);
const { planRoof } = await import('../../game/js/landmarks/herosteden_roof.js');
const { orthoBest, simplifyRing, cleanRing, jaccard, ringArea } = await import('../../game/js/landmarks/herosteden_ortho.js');

const SRC = process.env.GDE_PROVINCE_SRC || fileURLToPath(new URL('../../data/cache/province', import.meta.url));
const WORLD = process.env.GDE_WORLD_DATA || fileURLToPath(new URL('../../data/world', import.meta.url));
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const sel = JSON.parse(fs.readFileSync(new URL('./selectie.json', import.meta.url), 'utf8'));
const want = new Map(sel.map((s) => [s.id, s]));
const bag3 = new Map(); for (const r of gz(path.join(WORLD, '3dbag_province.json.gz')).rows) bag3.set(String(r[0]).padStart(16, '0'), { hmax: r[4], h50: r[5] });
// 3D BAG LoD 2.2 dakvlakken per pand, samengevat (fetch_3dbag_dak.py): vorm, goot, nok, richting van de nok, helling, aantal noken, vlak-aandeel
const DAK = process.env.GDE_3DBAG_DAK || fileURLToPath(new URL('../../data/world/3dbag_dak.json.gz', import.meta.url));
const dak = new Map(); let dakShapes = [];
if (fs.existsSync(DAK)) { const j = gz(DAK); dakShapes = j.shapes; for (const r of j.rows) dak.set(String(r[0]).padStart(16, '0'), r); } else console.log('GEEN dakdata (GDE_3DBAG_DAK):', DAK);
const bagA = new Map(); for (const r of gz(path.join(WORLD, 'bag_pand.json.gz')).rows) bagA.set(String(r[0]).padStart(16, '0'), r[3]);
const FRONT = fs.existsSync(new URL('./voorkant.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('./voorkant.json', import.meta.url), 'utf8')) : {};
const found = new Map();
const bAll = []; // [id, cx, cy] of every OSM building way (to find the ones standing inside a hero footprint)
const entNodes = []; // OSM entrance nodes: [x, y, entrance value] (kaartmeters)
for (const f of fs.readdirSync(SRC).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f))) {
  const j = gz(path.join(SRC, f));
  for (const e of j.elements) {
    if (e.type === 'way' && e.tags && e.tags.building && e.g && e.g.length >= 4) { const [x, y] = wgsToWorld(e.g[0][0], e.g[0][1]); bAll.push([e.id, x, y]); }
    if (e.type === 'way' && want.has(e.id) && e.g && !found.has(e.id)) found.set(e.id, e);
    else if (e.type === 'node' && e.tags && e.tags.entrance) { const [x, y] = wgsToWorld(e.lat, e.lon); entNodes.push([x, y, e.tags.entrance, e.tags.access || '']); }
  }
}
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const out = [];
for (const s of sel) {
  const e = found.get(s.id);
  if (!e) { console.log('NIET GEVONDEN', s.id, s.slug); continue; }
  const t = e.tags || {};
  let pts = e.g.slice(0, -1).map(([la, lo]) => wgsToWorld(la, lo));
  const flat = []; for (const p of pts) flat.push(p[0], p[1]);
  const bx = outlineBox(flat);
  const cx = (Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2, cy = (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2; // the middle of the bounds: robust against a closing point and vertex density
  const c = Math.cos(bx.angle), si = Math.sin(bx.angle);
  const loc = pts.map((p) => { const dx = p[0] - bx.x, dy = p[1] - bx.y; return [dx * c + dy * si, -dx * si + dy * c]; });
  let ortho = orthoBest(loc), shape = 'ortho';
  const jo = jaccard(loc, ortho);
  { // the outline as it is (simplified to 0,8 m) when that is simpler or fits better than the rectilinear one: rotated wings, curves
    const poly = simplifyRing(loc, 0.8, 1.4), jp = jaccard(loc, poly);
    if (jp - 0.0007 * poly.length > jo - 0.0007 * ortho.length) { ortho = poly; shape = 'poly'; }
  }
  ortho = cleanRing(ortho);
  const bagId = String(t['ref:bag'] || '').padStart(16, '0');
  const b3 = bag3.get(bagId);
  const dr = dak.get(bagId);
  const roof = dr ? { shape: dakShapes[dr[1]], eave: dr[2] / 10, ridge: dr[3] / 10, rd: dr[4], slope: dr[5], nok: dr[6], flat: dr[7] } : null;
  const hTag = parseFloat(t.height) || 0;
  const h = hTag || (b3 && b3.h50) || 0;
  if (h < 3) { console.log('LAAT VALLEN (geen hoogte in OSM of 3D BAG)', s.slug); continue; }
  const bagArea = bagA.get(bagId) || 0, areaOf = Math.round(ringArea(loc));
  if (bagArea && Math.abs(areaOf - bagArea) / bagArea > 0.25) { console.log('LAAT VALLEN (omtrek is een deel van een groter BAG-pand)', s.slug, areaOf, bagArea); continue; }
  // the entrances of this building: OSM entrance nodes within 3 m of the outline, in the model's local frame (main entrances first)
  const ents = [];
  for (const [ex, ey, kind, access] of entNodes) {
    const dx = ex - bx.x, dy = ey - bx.y;
    if (Math.abs(dx) > bx.len / 2 + 6 || Math.abs(dy) > bx.len / 2 + 6) continue;
    let best = 1e9;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1e-9, t = Math.max(0, Math.min(1, ((ex - a[0]) * vx + (ey - a[1]) * vy) / L2)); best = Math.min(best, Math.hypot(ex - a[0] - t * vx, ey - a[1] - t * vy)); }
    if (best <= 3 && access !== 'private') ents.push({ l: [+(dx * c + dy * si).toFixed(1), +(-dx * si + dy * c).toFixed(1)], k: kind, d: +best.toFixed(1) });
  }
  ents.sort((a, b) => (a.k === 'main' ? 0 : a.k === 'yes' ? 1 : 2) - (b.k === 'main' ? 0 : b.k === 'yes' ? 1 : 2));
  // other OSM buildings standing inside this footprint (a garage, a duplicate, a part): the tile builds them too, and they would fight with the hero model
  const inR = (x, y) => { let q = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) q = !q; } return q; };
  const covers = bAll.filter(([id, x, y]) => id !== s.id && Math.hypot(x - bx.x, y - bx.y) < bx.len && inR(x, y)).map((r) => r[0]);
  const rec = { h, x: bx.x, y: bx.y, angle: bx.angle, ring: pts, local: ortho };
  const roofPlan = planRoof(rec, roof);
  out.push({ slug: s.slug, naam: s.naam, plaats: s.plaats || nearestPlace(PLACES, bx.x, bx.y), cat: s.cat, arch: s.arch, kind: s.kind, osm: s.id, bag: t['ref:bag'] || '', x: r2(bx.x), y: r2(bx.y), len: r1(bx.len), wid: r1(bx.wid), angle: +bx.angle.toFixed(3),
    shape, roof, roofPlan, entrances: ents.slice(0, 4), front: FRONT[s.slug] || null, covers, cx: r2(cx), cy: r2(cy), h: r1(h), hSrc: hTag ? 'osm' : '3dbag', hmax: b3 ? r1(b3.hmax) : 0, bagArea: bagA.get(bagId) || 0, area: Math.round(ringArea(loc)), year: t.start_date || '',
    ring: pts.map((p) => [r2(p[0]), r2(p[1])]), local: ortho.map((p) => [r1(p[0]), r1(p[1])]) });
}
const body = out.map((o) => '  ' + JSON.stringify(o)).join(',\n');
fs.writeFileSync(new URL('../../game/js/landmarks/herosteden_data.js', import.meta.url), `// Hero-steden (docs/LANDMARKS-HERO-STEDEN.md): de gekozen gebouwen buiten de stad Groningen met hun echte omtrek.
// GEGENEREERD door scripts/hero_steden/maak_data.mjs uit de OSM-omtrekken (die uit de BAG komen) en 3D BAG-hoogtes; niet met de hand bewerken.
// ring: de echte omtrek in kaartmeters; local: dezelfde omtrek rechthoekig gemaakt in het vlak van de omhullende rechthoek (x langs de lange as,
// z dwars, oorsprong in het midden van de rechthoek, zoals het model draait: herolayer3d.js); x, y, len, wid, angle: die rechthoek (outlineBox);
// cx, cy: het midden van de grenzen van de omtrek (waarmee het spel het gebouw herkent, met het oppervlak); h: echte hoogte (OSM height of 3D BAG h50), hmax: hoogste punt.
export const STEDEN = [
${body},
];
`);
console.log(out.length, 'gebouwen geschreven');
for (const o of out) console.log(o.slug.padEnd(24), o.len + 'x' + o.wid, 'h' + o.h + o.hSrc, 'pts', o.ring.length, '->', o.local.length, o.shape, 'area', o.area, 'bag', o.bagArea);

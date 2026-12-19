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
const { orthoBest, simplifyRing, cleanRing, jaccard, ringArea } = await import('../../game/js/landmarks/herosteden_ortho.js');

const SRC = process.env.GDE_PROVINCE_SRC || fileURLToPath(new URL('../../data/cache/province', import.meta.url));
const WORLD = process.env.GDE_WORLD_DATA || fileURLToPath(new URL('../../data/world', import.meta.url));
const gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const sel = JSON.parse(fs.readFileSync(new URL('./selectie.json', import.meta.url), 'utf8'));
const want = new Map(sel.map((s) => [s.id, s]));
const bag3 = new Map(); for (const r of gz(path.join(WORLD, '3dbag_province.json.gz')).rows) bag3.set(String(r[0]).padStart(16, '0'), { hmax: r[4], h50: r[5] });
const bagA = new Map(); for (const r of gz(path.join(WORLD, 'bag_pand.json.gz')).rows) bagA.set(String(r[0]).padStart(16, '0'), r[3]);
const found = new Map();
for (const f of fs.readdirSync(SRC).filter((f) => /^c-?\d+_-?\d+\.json\.gz$/.test(f))) {
  const j = gz(path.join(SRC, f));
  for (const e of j.elements) if (e.type === 'way' && want.has(e.id) && e.g && !found.has(e.id)) found.set(e.id, e);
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
  const hTag = parseFloat(t.height) || 0;
  const h = hTag || (b3 && b3.h50) || 0;
  if (h < 3) { console.log('LAAT VALLEN (geen hoogte in OSM of 3D BAG)', s.slug); continue; }
  const bagArea = bagA.get(bagId) || 0, areaOf = Math.round(ringArea(loc));
  if (bagArea && Math.abs(areaOf - bagArea) / bagArea > 0.25) { console.log('LAAT VALLEN (omtrek is een deel van een groter BAG-pand)', s.slug, areaOf, bagArea); continue; }
  out.push({ slug: s.slug, naam: s.naam, plaats: s.plaats || nearestPlace(PLACES, bx.x, bx.y), cat: s.cat, arch: s.arch, kind: s.kind, osm: s.id, bag: t['ref:bag'] || '', x: r2(bx.x), y: r2(bx.y), len: r1(bx.len), wid: r1(bx.wid), angle: +bx.angle.toFixed(3),
    shape, cx: r2(cx), cy: r2(cy), h: r1(h), hSrc: hTag ? 'osm' : '3dbag', hmax: b3 ? r1(b3.hmax) : 0, bagArea: bagA.get(bagId) || 0, area: Math.round(ringArea(loc)), year: t.start_date || '',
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

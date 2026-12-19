// Hero-landmarks stad 2: bouwt game/js/landmarks/herocity2_data.js uit de OSM-gebouwen (scan van scripts/data/hero_stad2_scan.mjs)
// en de specs in game/js/landmarks/herocity2_*.js. Per gebouw: de echte omtrek (vereenvoudigd, in het lokale frame van de
// omhullende rechthoek), hoogte (BAG hmax), plaats en hoek, en het detailniveau D waarbij het heroniveau onder 58.000 driehoeken blijft.
//   node scripts/data/hero_stad2_sites.mjs <city.json van de scan>
import '../node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';

const { outlineBox } = await import('../../game/js/landmarkkit.js');
const G = await import('../../game/js/landmarks/herocity2_geom.js');
const K = await import('../../game/js/landmarks/herokit.js');
const KIT = await import('../../game/js/landmarks/herocity2_kit.js');
const { ALL_SPECS } = await import('../../game/js/landmarks/herocity2_specs.js');

const src = process.argv[2];
// ingangen en wegen (alleen lezen): de OSM-ingangsknopen (scripts/data/osm_pbf_nodes.mjs, via NODES=<json>) en de wegen van de scan (<city>.ent.json)
// de dakvormen per pand (3D BAG-dakvlakken, data/world/3dbag_dak.json.gz van branch v077-g-realisme; DAK=<pad>): [id, vorm, goot dm, nok dm, nokrichting, helling, nokken, plat %]
const dakFile = process.env.DAK;
const DAK = new Map();
if (dakFile && fs.existsSync(dakFile)) for (const r of JSON.parse(zlib.gunzipSync(fs.readFileSync(dakFile))).rows) DAK.set(String(r[0]), r);
const nodesFile = process.env.NODES, entFile = src.replace(/\.json$/, '') + '.ent.json';
const ENT = nodesFile && fs.existsSync(nodesFile) ? JSON.parse(fs.readFileSync(nodesFile, 'utf8')).filter((n) => n.tags.entrance) : [];
const ROADS = fs.existsSync(entFile) ? JSON.parse(fs.readFileSync(entFile, 'utf8')).roads : [];
const segPt = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; const q = [a[0] + dx * t, a[1] + dy * t]; return { q, d: Math.hypot(p[0] - q[0], p[1] - q[1]), t }; };
const distRing = (p, ring) => { let best = { d: 1e9 }; for (let i = 0; i < ring.length; i++) { const r = segPt(p, ring[i], ring[(i + 1) % ring.length]); if (r.d < best.d) best = { ...r, i }; } return best; };

const seen = new Set();
const ways = new Map();
for (const w of JSON.parse(fs.readFileSync(src, 'utf8'))) { if (!seen.has(w.id)) { seen.add(w.id); ways.set(w.id, w); } }

const r2 = (v) => Math.round(v * 100) / 100;
const cenOf = (pts) => { let cx = 0, cy = 0, a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } return [r2(cx / (3 * a)), r2(cy / (3 * a))]; };
const sites = {};
let bad = 0;
for (const sp of ALL_SPECS) {
  const w = ways.get(sp.osm);
  if (!w) { console.log('GEEN OSM-way', sp.osm, sp.id); bad++; continue; }
  const o = []; for (const p of w.pts) o.push(p[0], p[1]);
  const bx = outlineBox(o);
  const ca = Math.cos(bx.angle), sa = Math.sin(bx.angle);
  const full = G.clockwise(w.pts.slice(0, w.pts[0][0] === w.pts[w.pts.length - 1][0] && w.pts[0][1] === w.pts[w.pts.length - 1][1] ? -1 : undefined)
    .map(([x, y]) => [(x - bx.x) * ca + (y - bx.y) * sa, -(x - bx.x) * sa + (y - bx.y) * ca]));
  let poly = null, j = 0;
  for (const tol of [0.4, 0.6, 0.9, 1.3, 0.3, 0.2, 0.12, 0.05]) {
    const p = G.simplifyRing(full, tol, 0.9);
    if (G.isSimple(p) && p.length <= (tol >= 0.6 ? 60 : 100)) { const jj = G.jaccard(p, full, 0.5); if (jj >= 0.96) { poly = p; j = jj; break; } }
  }
  if (!poly) { console.log('omtrek niet te vereenvoudigen', sp.id); bad++; continue; }
  poly = poly.map((q) => [r2(q[0]), r2(q[1])]);
  // de entree: een OSM-ingang op de omtrek (liefst entrance=main), anders de gevel die het dichtst bij de weg ligt (het punt op die gevel dat het dichtst bij de weg ligt)
  let ent = null;
  {
    const near = ENT.map((n) => ({ n, ...distRing([n.x, n.y], w.pts) })).filter((r) => r.d < 3).sort((a, b) => (b.n.tags.entrance === 'main') - (a.n.tags.entrance === 'main') || a.d - b.d);
    if (near.length) ent = { w: near[0].q, src: 'osm:' + near[0].n.tags.entrance };
    else {
      let best = null;
      for (const rd of ROADS) {
        if (Math.abs(rd.pts[0][0] - bx.x) > 150 && Math.abs(rd.pts[rd.pts.length - 1][0] - bx.x) > 150) continue;
        for (let i = 0; i + 1 < rd.pts.length; i++) for (let k = 0; k < w.pts.length; k++) {
          const a = w.pts[k], b2 = w.pts[(k + 1) % w.pts.length];
          if (Math.hypot(b2[0] - a[0], b2[1] - a[1]) < 6) continue; // an edge too short for a door
          const m = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2], r = segPt(m, rd.pts[i], rd.pts[i + 1]);
          const pen = (rd.cls === 'service' ? 12 : 0) + (rd.cls === 'pedestrian' || rd.cls === 'living_street' ? -3 : 0); // a street door beats a service yard
          if (r.d < 80 && (!best || r.d + pen < best.d)) best = { d: r.d + pen, k, road: [rd.pts[i], rd.pts[i + 1]] };
        }
      }
      if (best) { const a = w.pts[best.k], b2 = w.pts[(best.k + 1) % w.pts.length], mid = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2]; const rp = segPt(mid, best.road[0], best.road[1]); ent = { w: segPt(rp.q, a, b2).q, src: 'weg' }; }
    }
  }
  const h = sp.h ?? w.h ?? (w.tags.height ? +w.tags.height : (w.tags['building:levels'] ? +w.tags['building:levels'] * 3.2 : null));
  if (!h) { console.log('geen hoogte', sp.id); bad++; continue; }
  const site = { id: sp.id, osm: sp.osm, cen: cenOf(w.pts), c: [r2(bx.x), r2(bx.y)], angle: +bx.angle.toFixed(4), len: r2(bx.len), wid: r2(bx.wid), h: r2(h), h50: w.h50 != null ? r2(w.h50) : null, area: w.area, year: w.year || null, rc: w.roof || null, jac: +j.toFixed(3), poly, D: 4, pm: 1 };
  site.tri = K.triangulate2(poly).tris;
  { // het dak uit de 3D BAG: vorm, goot, nok en de nokrichting in het lokale frame (graden, 0 tot 180)
    const r = w.bagid ? DAK.get(String(w.bagid).replace(/^0+/, '')) : null;
    if (r) { const local = Number.isFinite(r[4]) ? (((r[4] - bx.angle * 180 / Math.PI) % 180) + 180) % 180 : null; site.rd = [r[1], r2(r[2] / 10), r2(r[3] / 10), local === null ? null : r2(local), r[5] || 0, r[7]]; }
  }
  { const rp = KIT.roofPlanOf(site); site.rp = rp ? { ux: +rp.ux.toFixed(5), uy: +rp.uy.toFixed(5), cover: +rp.cover.toFixed(3), mainShort: +rp.mainShort.toFixed(2), area: +rp.area.toFixed(1), wings: rp.wings.map((w) => ({ ...w, a0: r2(w.a0), a1: r2(w.a1), c0: r2(w.c0), c1: r2(w.c1) })) } : null; }
  if (ent) { // in het lokale frame, dan op de dichtstbijzijnde gevel van de vereenvoudigde omtrek (a = meters vanaf het begin van die gevel)
    const lx = (ent.w[0] - bx.x) * ca + (ent.w[1] - bx.y) * sa, lz = -(ent.w[0] - bx.x) * sa + (ent.w[1] - bx.y) * ca;
    const r = distRing([lx, lz], poly);
    const a = poly[r.i], b2 = poly[(r.i + 1) % poly.length];
    site.ent = { e: r.i, a: r2(r.t * Math.hypot(b2[0] - a[0], b2[1] - a[1])), src: ent.src };
  }
  // detail: the richest setting (D 4 to 1, then wider bay pitch) with at most 58 000 triangles at the hero level
  for (const [D, pm] of [[4, 1], [3, 1], [2, 1], [2, 1.4], [1, 1.4], [1, 2], [1, 3], [1, 4.5]]) {
    const B = new K.HeroBuilder(0);
    site.D = D; site.pm = pm;
    for (const _ of KIT.buildSite(B, site, KIT.resolveStyle(sp))) void _; // eslint-disable-line no-unused-vars
    site.tris = B.triangleCount;
    if (B.triangleCount <= 58000) break;
  }
  sites[sp.id] = site;
  console.log(sp.id.padEnd(22), 'h', String(site.h).padEnd(5), 'pts', String(poly.length).padEnd(3), 'jac', site.jac, 'D', site.D, 'tris', site.tris);
}
const out = `// Gegenereerd door scripts/data/hero_stad2_sites.mjs uit de OSM-gebouwlaag en de BAG-hoogte (hmax, h50): niet met de hand bewerken.
// Per gebouw: c = middelpunt van de omhullende rechthoek (kaartmeters), angle/len/wid de rechthoek, poly = de omtrek in het lokale frame
// (met de klok mee in x,z), h = BAG-hoogte, h50 = mediane dakhoogte, D = detailniveau (1 tot 4), pm = baaibreedtefactor onder 58.000 driehoeken.
export const STAD2_SITES = ${JSON.stringify(sites)};
`;
fs.writeFileSync(new URL('../../game/js/landmarks/herocity2_data.js', import.meta.url), out);
console.log(Object.keys(sites).length, 'gebouwen,', bad, 'problemen');

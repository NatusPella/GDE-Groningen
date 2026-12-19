// Hero-landmarks stad 2: bouwt game/js/landmarks/herostad2_data.js uit de OSM-gebouwen (scan van scripts/data/hero_stad2_scan.mjs)
// en de specs in game/js/landmarks/herostad2_*.js. Per gebouw: de echte omtrek (vereenvoudigd, in het lokale frame van de
// omhullende rechthoek), hoogte (BAG hmax), plaats en hoek, en het detailniveau D waarbij het heroniveau onder 58.000 driehoeken blijft.
//   node scripts/data/hero_stad2_sites.mjs <city.json van de scan>
import '../node3d.mjs';
import fs from 'node:fs';

const { outlineBox } = await import('../../game/js/landmarkkit.js');
const G = await import('../../game/js/landmarks/herostad2_geom.js');
const K = await import('../../game/js/landmarks/herokit.js');
const KIT = await import('../../game/js/landmarks/herostad2_kit.js');
const { ALL_SPECS } = await import('../../game/js/landmarks/herostad2_specs.js');

const src = process.argv[2];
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
  const h = sp.h ?? w.h ?? (w.tags.height ? +w.tags.height : (w.tags['building:levels'] ? +w.tags['building:levels'] * 3.2 : null));
  if (!h) { console.log('geen hoogte', sp.id); bad++; continue; }
  const site = { id: sp.id, osm: sp.osm, cen: cenOf(w.pts), c: [r2(bx.x), r2(bx.y)], angle: +bx.angle.toFixed(4), len: r2(bx.len), wid: r2(bx.wid), h: r2(h), h50: w.h50 != null ? r2(w.h50) : null, area: w.area, year: w.year || null, jac: +j.toFixed(3), poly, D: 4, pm: 1 };
  site.tri = K.triangulate2(poly).tris;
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
fs.writeFileSync(new URL('../../game/js/landmarks/herostad2_data.js', import.meta.url), out);
console.log(Object.keys(sites).length, 'gebouwen,', bad, 'problemen');

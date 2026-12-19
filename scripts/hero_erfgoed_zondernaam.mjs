// Erfgoed-hero's: de monumentale gebouwen ZONDER naam in de OSM-tegels (historic=farm, kerken en kapellen, kloosters, stadhuizen, torens) gebouwd voor 1926 met
// minstens 200 m2 grondvlak, en de grote boerderijen (minstens 900 m2 en langgerekt) waar een rijksmonument (RCE via PDOK, data/world/rijksmonumenten.json.gz) binnen de omtrek ligt; schrijft game/js/landmarks/heroerfgoed_list_unnamed.js: de lijst die hero_erfgoed_data.mjs aanvult (zoeken op OSM-id, geen naam).
// Deze gebouwen vinden het spel en de registratie op plek en grootte (heroregistry.js, heroEntryFor).
//   node scripts/hero_erfgoed_zondernaam.mjs [--write]
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { outlineBox } = await import('../game/js/landmarkkit.js');
const dir = process.env.GDE_PROVINCE_SRC || path.join(ROOT, 'data/cache/province');
if (!fs.existsSync(dir)) { console.log('SKIP hero_erfgoed_zondernaam: geen ' + dir); process.exit(0); }
const UITGESLOTEN = new Set([268584139]); // een omtrek die de rechthoekopdeling niet binnen Jaccard 0,9 dekt
const RMF = process.env.GDE_RIJKSMONUMENTEN || path.join(process.env.GDE_WORLD_DATA || path.join(ROOT, 'data/world'), 'rijksmonumenten.json.gz');
const RM = fs.existsSync(RMF) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(RMF))).rows : [];
const grid = new Map(); for (const m of RM) { const k = Math.floor(m[0] / 100) + ',' + Math.floor(m[1] / 100); (grid.get(k) || grid.set(k, []).get(k)).push(m); }
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const out = [], seen = new Set();
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz'))) {
  const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  for (const e of (t.elements || [])) {
    const g = e.tags; if (!g || e.type !== 'way' || !g.building || g.name || !e.g || seen.has(e.id) || UITGESLOTEN.has(e.id)) continue;
    const church = /^(church|chapel|cathedral|monastery)$/.test(g.building) || g.amenity === 'place_of_worship' || g.historic === 'church' || g.historic === 'chapel' || g.historic === 'monastery';
    const farm = g.historic === 'farm' || g.historic === 'manor' || g.historic === 'castle';
    const other = g.historic === 'townhall' || g.historic === 'tower' || g.historic === 'wheat_silo';
    const o = [], pts = []; for (const [la, lo] of e.g) { const p = wgsToWorld(la, lo); o.push(p[0], p[1]); pts.push(p); }
    pts.pop();
    const bx = outlineBox(o); if (!bx) continue;
    const sd = +(g.start_date || 0), area = bx.len * bx.wid;
    let mon = false;
    if (!(church || farm || other)) { // a big farm with a national monument inside its outline
      if (!/^(house|yes|detached|farm|barn)$/.test(g.building) || area < 900 || bx.len / bx.wid < 1.2 || bx.len > 90 || (sd && sd > 1930) || !RM.length) continue;
      let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length;
      for (let i = -1; i <= 1 && !mon; i++) for (let j = -1; j <= 1 && !mon; j++) for (const m of grid.get((Math.floor(cx / 100) + i) + ',' + (Math.floor(cy / 100) + j)) || []) if (inPoly(pts, m[0], m[1])) { mon = true; break; }
      if (!mon) continue;
    } else if (area < 200 || !sd || sd > 1925 || bx.len > 80) continue;
    if (church && /^(1[89]\d\d)$/.test(String(sd)) && sd > 1900) continue;
    seen.add(e.id);
    out.push({ id: (church ? 'kerk' : farm || mon ? 'hoeve' : 'bouw') + e.id, osm: e.id, kind: church ? 'kerk' : farm || mon ? 'boerderij' : 'borg', x: +bx.x.toFixed(1), y: +bx.y.toFixed(1), start: sd });
  }
}
out.sort((a, b) => a.id.localeCompare(b.id));
const n = {}; for (const r of out) n[r.kind] = (n[r.kind] || 0) + 1;
console.log(out.length, 'gebouwen zonder naam', JSON.stringify(n));
if (process.argv.includes('--write')) fs.writeFileSync(path.join(ROOT, 'game/js/landmarks/heroerfgoed_list_unnamed.js'), "// Gegenereerd door scripts/hero_erfgoed_zondernaam.mjs (niet met de hand wijzigen): monumentale gebouwen zonder naam (OSM-id, soort, plek, bouwjaar).\nexport const ERFGOED_LIST_UNNAMED = [\n" + out.map((r) => '  ' + JSON.stringify(r)).join(',\n') + ',\n];\n');

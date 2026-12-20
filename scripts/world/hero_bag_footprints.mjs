// Hero-landmarks: de echte BAG-omtrekken van de 17 heromodellen vastleggen (voor modelgaten_audit, forum_vorm_test en de
// vorm-audit van docs/MODELGATEN-19-12.md). Bron: de OSM-gebouwlaag in data/cache/province (de Nederlandse OSM-gebouwen zijn de
// BAG-import: elke omtrek draagt `ref:bag`, het pand-id van de BAG). Alleen lezen; schrijft scripts/lib/hero_bag_footprints.json
// (omtrek in kaartmeters, pand-id, OSM-id), zodat de tests zonder cache draaien.
//   node scripts/world/hero_bag_footprints.mjs [--src <map met c*_*.json.gz>]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { HERO_FOOTPRINTS } from '../../game/js/landmarks/herofootprints.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const argSrc = process.argv.indexOf('--src');
const src = argSrc > 0 ? process.argv[argSrc + 1] : (process.env.GDE_PROVINCE_SRC || path.join(here, '../../data/cache/province'));
if (!fs.existsSync(src)) { console.log(`SKIP hero_bag_footprints: geen ${src}`); process.exit(0); }

const r2 = (v) => Math.round(v * 100) / 100;
const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const centre = (P) => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);

// alleen de cellen rond de stad (de heroes liggen binnen 2 km van de Grote Markt)
const cands = [];
for (const f of fs.readdirSync(src)) {
  const m = /^c(-?\d+)_(-?\d+)\.json\.gz$/.exec(f);
  if (!m || Math.abs(+m[1]) > 2 || Math.abs(+m[2]) > 2) continue;
  const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src, f))));
  for (const e of j.elements || []) {
    if (e.type !== 'way' || !e.tags || !e.tags.building || !e.g || e.g.length < 4) continue;
    if (e.tags.layer && +e.tags.layer < 0) continue; // de parkeergarage onder het Forum heeft dezelfde omtrek, maar ligt onder de grond
    const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo).map(r2));
    if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
    cands.push({ osm: e.id, ref: e.tags['ref:bag'] || null, name: e.tags.name || null, pts, a: Math.abs(area(pts)) });
  }
}

// de handlaag (game/stad.json) als tweede bron: de Euroborg-tribunes en het museum staan daar per deel (zonder pand-id)
const stad = JSON.parse(fs.readFileSync(path.join(here, '../../game/stad.json'), 'utf8')).buildings;
for (const b of stad) if (b.landmark && b.pts && b.pts.length >= 3) cands.push({ osm: null, ref: null, name: b.landmark, hand: true, pts: b.pts.map((p) => p.map(r2)), a: Math.abs(area(b.pts)) });

const out = [];
for (const fp of HERO_FOOTPRINTS) {
  // het pand onder het midden van de voetafdruk; bij meerdere (een binnenplaats, een aanbouw) die met de naam, dan het grootste
  const hits = cands.filter((c) => inside(c.pts, fp.x, fp.y) || (c.name === fp.key && Math.hypot(centre(c.pts)[0] - fp.x, centre(c.pts)[1] - fp.y) < 25));
  hits.sort((a, b) => (!!a.hand - !!b.hand) || (b.name === fp.key) - (a.name === fp.key) || b.a - a.a);
  const h = hits[0];
  if (!h) { console.log(`niet gevonden: ${fp.entry} ${fp.key}${fp.n ? ' ' + fp.n : ''}`); continue; }
  out.push({ entry: fp.entry, key: fp.key, n: fp.n || 0, src: h.hand ? 'stad.json' : 'osm-bag', ref_bag: h.ref, osm_way: h.osm, area: r2(h.a), pts: h.pts });
  console.log(`${fp.entry.padEnd(16)} ${(fp.key + (fp.n ? ' ' + fp.n : '')).padEnd(24)} pand ${h.ref} way ${h.osm} ${h.a.toFixed(0)} m2 ${h.pts.length} punten (${h.name || 'zonder naam'})`);
}
const file = path.join(here, '../lib/hero_bag_footprints.json');
const body = out.map((r) => JSON.stringify(r)).join(',\n');
fs.writeFileSync(file, `{"source":"OpenStreetMap (ODbL), BAG-import (ref:bag, Kadaster CC0); Geofabrik-extract via data/cache/province","note":"omtrek in kaartmeters (x oost, y zuid), zie scripts/world/hero_bag_footprints.mjs","footprints":[\n${body}\n]}\n`);
console.log(`${out.length} van ${HERO_FOOTPRINTS.length} omtrekken naar ${path.relative(process.cwd(), file)}`);

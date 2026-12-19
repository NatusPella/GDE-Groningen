// Hero-landmarks: het complex achter elk heromodel vastleggen (docs/MODELGATEN-19-12.md, vorm-audit). Een herogebouw is in de BAG
// vaak meer dan een pand (een vleugel, een aanbouw, een toren met een eigen pand-id). Het complex is het heropand plus elk OSM-gebouw
// (de BAG-import) met dezelfde naam of hetzelfde wikidata-kenmerk dat binnen 1 m aan het complex grenst, en een pand zonder naam
// van hetzelfde bouwjaar dat grotendeels (80%) binnen de voetafdruk van de hero ligt en eraan grenst (een hal, een aanbouw); panden die zelf een eigen heromodel hebben (het oude Provinciehuis en de nieuwbouw van 1995) blijven apart. Per complex de
// omtrekken en de 3D BAG-hoogte (top = hmax - maaiveld, het dak = mediaan - maaiveld) per pand. Alleen lezen; schrijft
// scripts/lib/hero_complex_footprints.json zodat scripts/hero_vorm_test.mjs zonder cache draait.
//   node scripts/world/hero_complex.mjs [--src <map met c*_*.json.gz>] [--bag3d <3dbag.json.gz>]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { HERO_FOOTPRINTS } from '../../game/js/landmarks/herofootprints.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const src = arg('--src', process.env.GDE_PROVINCE_SRC || path.join(here, '../../data/cache/province'));
const bag3dPath = arg('--bag3d', path.join(here, '../../data/world/3dbag.json.gz'));
if (!fs.existsSync(src) || !fs.existsSync(bag3dPath)) { console.log(`SKIP hero_complex: geen ${src} of ${bag3dPath}`); process.exit(0); }

const r2 = (v) => Math.round(v * 100) / 100;
const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const centre = (P) => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const ringGap = (A, B) => { let d = Infinity; for (const p of A) for (let i = 0; i < B.length; i++) d = Math.min(d, segDist(p, B[i], B[(i + 1) % B.length])); return d; };
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const cands = [];
for (const f of fs.readdirSync(src)) {
  const m = /^c(-?\d+)_(-?\d+)\.json\.gz$/.exec(f);
  if (!m || Math.abs(+m[1]) > 2 || Math.abs(+m[2]) > 2) continue;
  for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src, f)))).elements || []) {
    if (e.type !== 'way' || !e.tags || !e.tags.building || !e.g || e.g.length < 4) continue;
    if (e.tags.layer && +e.tags.layer < 0) continue;
    const pts = e.g.map(([la, lo]) => wgsToWorld(la, lo).map(r2));
    if (pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
    cands.push({ osm: e.id, ref: e.tags['ref:bag'] || null, b: e.tags.building, name: e.tags.name || null, wd: e.tags.wikidata || null, pts, c: centre(pts), a: Math.abs(area(pts)) });
  }
}
const bag3d = new Map(JSON.parse(zlib.gunzipSync(fs.readFileSync(bag3dPath))).map((b) => [b.id, b]));
const heights = (ref) => { const b = ref && bag3d.get(ref); return b ? { top: r2(b.hmax - b.hg), roof: b.h50 != null ? r2(b.h50 - b.hg) : null, year: b.year || null } : null; };

const heroes = JSON.parse(fs.readFileSync(path.join(here, '../lib/hero_bag_footprints.json'), 'utf8')).footprints;
const heroRefs = new Set(heroes.map((h) => h.ref_bag).filter(Boolean));
const out = [];
for (const h of heroes) {
  const seed = h.osm_way ? cands.find((k) => k.osm === h.osm_way) : null;
  const members = [];
  if (!seed) {
    // handlaag (Euroborg-tribunes, museum): het deel uit hero_bag_footprints is het complex
    members.push({ ref_bag: null, osm_way: null, name: h.key, area: h.area, pts: h.pts, h3d: null });
  } else {
    const same = (k) => k === seed || (seed.wd && k.wd === seed.wd) || (seed.name && norm(k.name) === norm(seed.name));
    const sc = seed.c;
    const pool = cands.filter((k) => Math.hypot(k.c[0] - sc[0], k.c[1] - sc[1]) < 150 && same(k) && (k === seed || !heroRefs.has(k.ref)));
    // een pand met dezelfde naam hoort er pas bij als het binnen 1 m aan het complex grenst (een tweede gebouw van dezelfde naam verderop niet)
    const take = [seed];
    for (let grew = true; grew;) {
      grew = false;
      for (const k of pool) if (!take.includes(k) && take.some((t) => ringGap(k.pts, t.pts) <= 1 || ringGap(t.pts, k.pts) <= 1)) { take.push(k); grew = true; }
    }
    // a pand without a name that lies for the most part inside the footprint of the hero and touches it (a hall or a yard
    // building inside the station block) belongs to the complex as well
    const fp = HERO_FOOTPRINTS.filter((f) => f.entry === h.entry)[h.n ? h.n - 1 : 0] || HERO_FOOTPRINTS.find((f) => f.entry === h.entry);
    if (fp) {
      const c = Math.cos(fp.angle), s = Math.sin(fp.angle);
      const inBox = ([x, y]) => { const dx = x - fp.x, dy = y - fp.y, u = dx * c + dy * s, v = -dx * s + dy * c; return Math.abs(u) <= fp.len / 2 + 0.5 && Math.abs(v) <= fp.wid / 2 + 0.5; };
      for (const k of cands) {
        if (take.includes(k) || k.name || heroRefs.has(k.ref) || Math.hypot(k.c[0] - sc[0], k.c[1] - sc[1]) > 200) continue;
        if (!k.ref || /^(roof|house|apartments|residential|garage|shed)$/.test(k.b)) continue; // a canopy or a house next door is no part
        const y0 = bag3d.get(seed.ref), y1 = bag3d.get(k.ref);
        if (!y0 || !y1 || y0.year !== y1.year) continue; // built in the same year as the hero pand
        if (k.pts.filter(inBox).length < k.pts.length * 0.8) continue;
        if (!take.some((t) => ringGap(k.pts, t.pts) <= 1 || ringGap(t.pts, k.pts) <= 1)) continue;
        take.push(k);
      }
    }
    for (const k of take) members.push({ ref_bag: k.ref, osm_way: k.osm, name: k.name, area: r2(k.a), pts: k.pts, h3d: heights(k.ref) });
  }
  const tops = members.map((m) => m.h3d && m.h3d.top).filter((v) => v != null);
  out.push({ entry: h.entry, n: h.n || 0, key: h.key, panden: members.length, area: r2(members.reduce((s, m) => s + m.area, 0)), top3d: tops.length ? Math.max(...tops) : null, members });
  console.log(`${h.entry}${h.n ? '#' + h.n : ''}: ${members.length} pand(en), ${members.reduce((s, m) => s + m.area, 0).toFixed(0)} m2, top ${tops.length ? Math.max(...tops) : '-'} m ${members.map((m) => m.ref_bag || 'hand').join(' ')}`);
}
const file = path.join(here, '../lib/hero_complex_footprints.json');
const body = out.map((o) => JSON.stringify(o)).join(',\n');
fs.writeFileSync(file, `{"source":"OpenStreetMap (ODbL), BAG-import (ref:bag, Kadaster CC0), 3D BAG (CC-BY 4.0, hmax/mediaan min maaiveld); zie scripts/world/hero_complex.mjs","complexes":[\n${body}\n]}\n`);
console.log(`${file} geschreven: ${out.length} complexen`);

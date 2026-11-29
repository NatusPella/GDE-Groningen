// Bouwt game/voetbalvelden.json: elk voetbalveld van de provincie (OSM leisure=pitch met sport=soccer of football) als een rechthoek
// (middelpunt, lengte, breedte, lengteas) in het RD-New-spelframe, zodat het spel er lijnen, doelen en maaistrepen op kan tekenen
// (game/js/voetbalveld3d.js; wens van de eigenaar 29-11). Een dun aanvullingsbestand naast de tegels: de wereld wordt niet opnieuw gebouwd.
//
//   node scripts/world/build_voetbalvelden.mjs [--packs=data/cache/province] [--world=<wereldmap>] [--uit=game/voetbalvelden.json] [--check]
//
// Alleen geometrie (geen clubnamen). De rechthoek is de kleinste omhullende rechthoek van de polygoon, ingekort (tot 60%) als de
// lijnen anders over een gebouw of een weg zouden lopen (de tegels van --world; zonder wereld geen inkorting).
// Deterministisch: dezelfde packs en tegels geven dezelfde bytes.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { findWorld } from '../lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const PACKS = path.resolve(arg('packs', path.join(ROOT, 'data/cache/province')));
const UIT = path.resolve(arg('uit', path.join(ROOT, 'game/voetbalvelden.json')));
const MIN_L = 18, MIN_B = 10, MAX_L = 125, MAX_B = 85;
const lees = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const isVoetbal = (t) => /(^|;)(soccer|football)(;|$)/.test(t.sport || '');
const r1 = (v) => Math.round(v * 10) / 10;

// De kleinste omhullende rechthoek (draaiende schuifmaat over de randen): { x, y, L, B, a } met L >= B en a de lengteas (0 tot pi).
export function minRect(pts) {
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy);
    if (l < 0.5) continue;
    const c = dx / l, s = dy / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of pts) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area - 1e-9) best = { area, c, s, u0, u1, v0, v1 };
  }
  if (!best) return null;
  const { c, s, u0, u1, v0, v1 } = best, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  let L = u1 - u0, B = v1 - v0, a = Math.atan2(s, c);
  if (B > L) { [L, B] = [B, L]; a += Math.PI / 2; }
  a = ((a % Math.PI) + Math.PI) % Math.PI;
  return { x: cu * c - cv * s, y: cu * s + cv * c, L, B, a, area: L * B };
}

const naarW = (v, u, w) => { const c = Math.cos(v.a), s = Math.sin(v.a); return [v.x + u * c - w * s, v.y + u * s + w * c]; };
// Punten waar de lijnen en doelen komen: rand en een raster.
function monsterpunten(v, f) {
  const out = [], hl = (v.L * f) / 2, hb = (v.B * f) / 2;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) out.push(naarW(v, -hl + (2 * hl * i) / 8, -hb + (2 * hb * j) / 6));
  return out;
}

export function conflicten(v, f, world) {
  if (!world) return 0;
  const { distToBuilding, distToRoad } = world.lib;
  const pts = monsterpunten(v, f);
  const r = Math.hypot(v.L, v.B) / 2 + 12;
  const bs = world.buildings.near(v.x - r, v.y - r, v.x + r, v.y + r), rs = world.roads.near(v.x - r, v.y - r, v.x + r, v.y + r);
  let n = 0;
  for (const [x, y] of pts) {
    if (bs.some((b) => distToBuilding(x, y, b) < 0.5)) n++;
    else if (rs.some((q) => !q.bridge && q.cat !== 'rail' && distToRoad(x, y, q) < 0.3)) n++;
  }
  return n;
}

async function main() {
  if (!fs.existsSync(PACKS)) { console.error(`Geen packs in ${PACKS}`); process.exit(2); }
  const gezien = new Map();
  for (const f of fs.readdirSync(PACKS).filter((x) => /^c-?\d+_-?\d+\.json\.gz$/.test(x)).sort()) {
    for (const e of lees(path.join(PACKS, f)).elements || []) {
      const t = e.tags || {};
      if (t.leisure !== 'pitch' || !isVoetbal(t) || !Array.isArray(e.g) || e.g.length < 4 || gezien.has(`${e.type}${e.id}`)) continue;
      gezien.set(`${e.type}${e.id}`, { id: `${e.type[0]}${e.id}`, pts: e.g.map(([la, lo]) => wgsToWorld(la, lo)), kunst: /artificial|astroturf|rubber|plastic/.test(t.surface || ''), lit: t.lit === 'yes' });
    }
  }
  let world = null;
  const dir = arg('world', findWorld(ROOT));
  if (dir && fs.existsSync(dir)) {
    const WT = await import('../lib/worldtiles.mjs');
    world = { ...WT.loadWorld(dir, { sections: ['BUILDINGS', 'ROADS'] }), lib: WT };
  }
  const velden = [], stat = { bron: gezien.size, tekort: 0, tegroot: 0, dubbel: 0, ingekort: 0, conflict: 0, geenWereld: world ? 0 : 1 };
  for (const g of [...gezien.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const r = minRect(g.pts);
    if (!r || r.L < MIN_L || r.B < MIN_B) { stat.tekort++; continue; }
    if (r.L > MAX_L || r.B > MAX_B) { stat.tegroot++; continue; }
    if (velden.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < Math.min(o.B, r.B) * 0.35)) { stat.dubbel++; continue; }
    // kleine marge naar binnen: de lijnen liggen binnen de rand van het OSM-veld
    let f = 0.96, n = conflicten({ ...r }, f, world);
    while (n > 0 && f > 0.6) { f -= 0.06; n = conflicten({ ...r }, f, world); }
    if (f < 0.96) stat.ingekort++;
    if (n > 0) stat.conflict++;
    velden.push({ id: g.id, x: r1(r.x), y: r1(r.y), L: r1(r.L * f), B: r1(r.B * f), a: Math.round(r.a * 1000) / 1000, k: g.kunst ? 1 : 0, l: g.lit ? 1 : 0, ...(n > 0 ? { c: n } : {}) });
  }
  const json = JSON.stringify({ v: 1, src: 'OpenStreetMap contributors (ODbL): alleen geometrie', frame: 'rd-new', velden });
  if (process.argv.includes('--check')) { const h = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : ''; console.log(h === json ? 'voetbalvelden.json is actueel' : 'voetbalvelden.json wijkt af'); process.exit(h === json ? 0 : 1); }
  fs.writeFileSync(UIT, json);
  console.log(JSON.stringify({ velden: velden.length, ...stat }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

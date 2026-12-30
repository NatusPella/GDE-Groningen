// Bouwt game/horecazaken.json: elke echte plek met horeca in de provincie als een zaak met een pand, een voordeur, een gevelrichting en een
// verzonnen naam uit het register (game/js/horecanamen.js). Een dun aanvullingsbestand naast de tegels (de wereld wordt niet opnieuw gebouwd);
// game/js/eatery3d.js tekent er uithangbord, luifel, menubord en terras bij. Wens van de eigenaar, 29-11.
//
//   node scripts/world/build_horecazaken.mjs [--world=<wereldmap>] [--uit=game/horecazaken.json] [--check]
//
// Bronnen (OSM, alleen type en plek): godot/data-src/places/facilities.json (horeca, fastfood, snack), godot/data-src/places/shopplaces.json (kroeg, cafe, restaurant, snackbar, kiosk)
// en de horeca-POI's van de stadstegels. Plekken binnen 18 m van elkaar zijn één zaak. Namen uit de bron worden niet gelezen of bewaard.
// Rij: [x, y, a, w, soort, naam, pand]: x,y de voordeur op de gevel, a de hoek van de uitwaartse normaal (rad, y wijst naar het zuiden), w de gevelbreedte (m),
// soort 0 cafe, 1 restaurant, 2 snack, 3 ijs; naam de index in het register; pand 1 als er een gebouw bij hoort, 0 voor een vrijstaand paviljoen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { findWorld } from '../lib/worldlocator.mjs';
import { SOORTEN, soortUitBron, kiesNaam } from '../../game/js/horecanamen.js';
import { isStreet } from '../../game/js/facadefront.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const UIT = path.resolve(arg('uit', path.join(ROOT, 'game/horecazaken.json')));
const MERGE_M = 18, PAND_M = 25, STRAAT_M = 40;
const r1 = (v) => Math.round(v * 10) / 10;
const readJ = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// De bronnen: [{ x, y, bron }] in de volgorde facilities, shopplaces, POI (de eerste wint bij een dubbele plek).
export function bronPlekken(poiHoreca = []) {
  const out = [];
  const fac = readJ('godot/data-src/places/facilities.json'), kinds = fac.kinds;
  for (const r of fac.f) {
    const k = kinds[r[0]];
    if (k === 'horeca' || k === 'fastfood' || k === 'snack' || k === 'kiosk') { const [x, y] = wgsToWorld(r[1], r[2]); out.push({ x, y, bron: k === 'kiosk' ? 'snack' : k }); }
  }
  const sp = readJ('godot/data-src/places/shopplaces.json'), eet = new Set(['kroeg', 'cafe', 'restaurant', 'snackbar', 'kiosk']);
  for (const rows of Object.values(sp.tiles)) {
    for (const r of rows) { const t = sp.types[r[2]]; if (eet.has(t)) { const [x, y] = wgsToWorld(r[0], r[1]); out.push({ x, y, bron: t === 'snackbar' || t === 'kiosk' ? 'snack' : t }); } }
  }
  for (const p of poiHoreca) out.push({ x: p.x, y: p.y, bron: 'horeca' });
  return out;
}
export function ontdubbel(list) {
  const kept = [], grid = new Map();
  for (const p of list) {
    const gx = Math.floor(p.x / MERGE_M), gy = Math.floor(p.y / MERGE_M);
    let dup = false;
    for (let i = -1; i <= 1 && !dup; i++) for (let j = -1; j <= 1 && !dup; j++) for (const q of grid.get((gx + i) + ',' + (gy + j)) || []) if (Math.hypot(q.x - p.x, q.y - p.y) < MERGE_M) { dup = true; break; }
    if (dup) continue;
    kept.push(p); (grid.get(gx + ',' + gy) || grid.set(gx + ',' + gy, []).get(gx + ',' + gy)).push(p);
  }
  return kept;
}

// De gevel van een pand die naar de straat kijkt, het dichtst bij de plek: { x, y, a, w, straat, pand } of null.
export function gevelVoor(plek, world, lib) {
  const { distToBuilding, segDist } = lib;
  const bs = world.buildings.near(plek.x - PAND_M, plek.y - PAND_M, plek.x + PAND_M, plek.y + PAND_M).filter((b) => b.type !== 'roof' && b.pts.length >= 4);
  let pand = null, bd = PAND_M;
  for (const b of bs) { const d = distToBuilding(plek.x, plek.y, b); if (d < bd) { bd = d; pand = b; } }
  if (!pand) return null;
  const P = pand.pts, n = P.length - 1;
  let area = 0; for (let i = 0; i < n; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
  const sgn = area > 0 ? 1 : -1;
  const straten = world.roads.near(plek.x - STRAAT_M - 10, plek.y - STRAAT_M - 10, plek.x + STRAAT_M + 10, plek.y + STRAAT_M + 10).filter(isStreet);
  let best = null;
  for (let i = 0; i < n; i++) {
    const ax = P[i][0], ay = P[i][1], bx = P[i + 1][0], by = P[i + 1][1], l = Math.hypot(bx - ax, by - ay);
    if (l < 3) continue;
    const nx = sgn * (by - ay) / l, ny = -sgn * (bx - ax) / l;      // uitwaartse normaal
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    // de straat voor deze gevel: het dichtstbijzijnde stuk weg dat voor de gevel ligt
    let sd = Infinity;
    for (const r of straten) {
      for (let k = 0; k < r.pts.length - 1; k++) {
        const d = segDist(mx, my, r.pts[k][0], r.pts[k][1], r.pts[k + 1][0], r.pts[k + 1][1]) - r.hw;
        if (d < sd) { const cx = (r.pts[k][0] + r.pts[k + 1][0]) / 2 - mx, cy = (r.pts[k][1] + r.pts[k + 1][1]) / 2 - my, cl = Math.hypot(cx, cy) || 1; if ((cx * nx + cy * ny) / cl > 0.2 || d < 6) sd = d; }
      }
    }
    const t = Math.max(0, Math.min(1, ((plek.x - ax) * (bx - ax) + (plek.y - ay) * (by - ay)) / (l * l)));
    const px = ax + (bx - ax) * t, py = ay + (by - ay) * t, dp = Math.hypot(plek.x - px, plek.y - py);
    const score = dp + (dp > 20 ? dp * 2 : 0) + (sd < STRAAT_M ? sd * 0.6 : 60) + (l < 5 ? 8 : 0);
    if (!best || score < best.score) best = { score, ax, ay, bx, by, l, nx, ny, t, sd };
  }
  if (!best) return null;
  const tt = Math.max(0.2, Math.min(0.8, best.t)), x = best.ax + (best.bx - best.ax) * tt, y = best.ay + (best.by - best.ay) * tt;
  return { x, y, a: Math.atan2(best.ny, best.nx), w: Math.min(best.l, 14), straat: best.sd < STRAAT_M, pand: pand.gid };
}

// Een vrijstaand paviljoen kijkt naar de dichtstbijzijnde straat.
function richtingNaarStraat(p, world, lib) {
  let a = 0, bd = 1e9;
  for (const r of world.roads.near(p.x - 40, p.y - 40, p.x + 40, p.y + 40).filter(isStreet)) {
    for (let k = 0; k < r.pts.length - 1; k++) {
      const d = lib.segDist(p.x, p.y, r.pts[k][0], r.pts[k][1], r.pts[k + 1][0], r.pts[k + 1][1]);
      if (d < bd) { bd = d; a = Math.atan2((r.pts[k][1] + r.pts[k + 1][1]) / 2 - p.y, (r.pts[k][0] + r.pts[k + 1][0]) / 2 - p.x); }
    }
  }
  return a;
}

async function main() {
  const dir = arg('world', findWorld(ROOT));
  if (!dir) { console.error('Geen wereld gevonden (GDE_PREBUILT_WORLD of --world=)'); process.exit(2); }
  const WT = await import('../lib/worldtiles.mjs');
  const world = WT.loadWorld(dir, { sections: ['BUILDINGS', 'ROADS', 'POIS'] });
  const plekken = ontdubbel(bronPlekken(world.pois.horeca || []));
  const zaken = [], stat = { bron: plekken.length, metPand: 0, vrijstaand: 0, aanStraat: 0 }, bezet = new Map();
  for (const p of plekken.sort((a, b) => a.x - b.x || a.y - b.y)) {
    const soort = soortUitBron(p.bron, p.x, p.y), si = SOORTEN.indexOf(soort);
    // dezelfde naam komt niet twee keer voor binnen ca. 150 m
    const key = Math.floor(p.x / 150) + ',' + Math.floor(p.y / 150), buurt = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const nm of bezet.get((Math.floor(p.x / 150) + i) + ',' + (Math.floor(p.y / 150) + j)) || []) buurt.add(nm);
    const naam = kiesNaam(soort, p.x, p.y, buurt);
    (bezet.get(key) || bezet.set(key, []).get(key)).push(naam);
    let g = gevelVoor(p, world, WT);
    if (g && Math.hypot(g.x - p.x, g.y - p.y) > 28) g = null;   // een deur te ver van de plek: dan een paviljoen op de plek zelf
    if (g) { stat.metPand++; if (g.straat) stat.aanStraat++; zaken.push([r1(g.x), r1(g.y), Math.round(g.a * 100) / 100, r1(g.w), si, naam, 1]); }
    else { stat.vrijstaand++; zaken.push([r1(p.x), r1(p.y), Math.round(richtingNaarStraat(p, world, WT) * 100) / 100, 6, si, naam, 0]); }
  }
  const json = JSON.stringify({ v: 1, src: 'OpenStreetMap contributors (ODbL): alleen type en plek; namen verzonnen', frame: 'rd-new', soorten: SOORTEN, zaken });
  if (process.argv.includes('--check')) { const h = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : ''; console.log(h === json ? 'horecazaken.json is actueel' : 'horecazaken.json wijkt af'); process.exit(h === json ? 0 : 1); }
  fs.writeFileSync(UIT, json);
  console.log(JSON.stringify({ zaken: zaken.length, ...stat, bytes: json.length }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

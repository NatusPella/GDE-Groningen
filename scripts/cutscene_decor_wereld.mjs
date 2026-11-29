// Staat het gestagede decor van de verhaalscènes goed op de ECHTE kaart?  node scripts/cutscene_decor_wereld.mjs [id,id,...] [--na]
// Per scène met een vaste plek (`place`) en decor (winkelpui, marktkraam, standplaatsbord, boerenhuisje, terrastafel, balie, prikbord): staat het
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// stuk in een gebouw, in water, op de rijbaan van een autoweg (halve baan 2,8 m), en hoe ver is de dichtstbijzijnde gevel? Met --na staat de gevelprop
// al tegen de gevel (facadesnap.js, zoals het spel hem zet). Leest de OSM-tegels (data/cache/province, alleen lezen); zonder tegels SKIP.
import { provinceDir, loadAround } from './plek_probe.mjs';
import { wgsToWorld } from '../game/js/rdnew.js';
import { pointInPolygon } from '../game/js/polygon.js';
import { SPECS, MORE_SPECS } from '../game/js/cutscenes_akte1.js';
import '../game/js/cutscenes_h1h3.js';
import { facadeSnapDef, roadDistance, nearestFacade } from '../game/js/facadesnap.js';

if (!provinceDir()) { console.log('SKIP cutscene_decor_wereld: geen data/cache/province'); process.exit(0); }
export const DECOR = new Set(['winkelpui', 'marktkraam', 'standplaatsbord', 'boerenhuisje', 'terrastafel', 'balie', 'prikbord']);
const CAR = new Set(['residential', 'service', 'tertiary', 'secondary', 'primary', 'unclassified', 'living_street', 'road', 'trunk']);

// de OSM-tegels als een kaart met buildingsNear/roadsNear in wereldcoördinaten
export function osmMap(lat, lon, straal = 80) {
  const raw = loadAround(lat, lon, straal);
  const conv = (g) => g.map(([la, lo]) => wgsToWorld(la, lo));
  const buildings = raw.buildings.map((b) => ({ pts: conv(b.g), name: b.name }));
  const roads = raw.roads.map((r) => ({ pts: conv(r.g), cat: CAR.has(r.kind) ? 'car' : 'foot', name: r.name }));
  const water = raw.water.map((w) => conv(w.g));
  const bb = (pts) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; };
  for (const o of [...buildings, ...roads]) o.bb = bb(o.pts);
  const hit = (list) => (x, y, r) => list.filter((o) => o.bb[0] <= x + r && o.bb[2] >= x - r && o.bb[1] <= y + r && o.bb[3] >= y - r);
  return { buildingsNear: hit(buildings), roadsNear: hit(roads), inWater: (x, y) => water.some((w) => pointInPolygon(x, y, w)) };
}

export function audit(id, spec, { na = false } = {}) {
  const [lat, lon] = spec.place.at;
  const map = osmMap(lat, lon);
  const [ax, ay] = wgsToWorld(lat, lon);
  const at = { x: ax, y: ay, facing: (spec.place.facing || 0) * Math.PI / 180 };
  const def = na ? (facadeSnapDef(spec, at, map) || spec) : spec;
  const c = Math.cos(at.facing), s = Math.sin(at.facing);
  const rows = [];
  for (const [pid, p] of Object.entries(def.props || {})) {
    if (!DECOR.has(p.kind)) continue;
    const x = at.x + p.at[0] * c - p.at[1] * s, y = at.y + p.at[0] * s + p.at[1] * c;
    const inB = map.buildingsNear(x, y, 0.5).some((b) => pointInPolygon(x, y, b.pts));
    const water = map.inWater(x, y);
    const road = roadDistance(map, x, y, 14);
    const g = nearestFacade(map, x, y, { radius: 30 });
    rows.push({ id, prop: pid, kind: p.kind, inB, water, road, wall: g ? g.d : Infinity, anchorRoad: roadDistance(map, at.x, at.y, 14) });
  }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const only = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '').split(',').filter(Boolean);
  const na = process.argv.includes('--na');
  const all = { ...SPECS, ...MORE_SPECS };
  for (const [id, spec] of Object.entries(all)) {
    if (!spec.place || !spec.place.at || (only.length && !only.includes(id))) continue;
    for (const r of audit(id, spec, { na })) console.log(`${id.padEnd(14)} ${r.prop.padEnd(8)} ${r.kind.padEnd(16)} inGebouw ${r.inB}  water ${r.water}  rijbaan ${r.road.toFixed(1)} m  gevel ${r.wall.toFixed(1)} m`);
  }
}

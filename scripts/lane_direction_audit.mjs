// Rijrichting per baan: op elke weg met >= 4 stroken ligt links van de middenlijn één richting en rechts de andere
// (rechts rijden: de voorwaartse stroken rechts), en van een gescheiden rijbaan (twee eenrichtingswegen) ligt de
// tegenrichting links van de rijrichting. Draait op de echte wereld (loadCityWorld, als lanes_test).
//   node scripts/lane_direction_audit.mjs [--list]
// Exporteert auditRoads(roads) voor de test op de data.
import { laneLayout } from '../game/js/lanes.js';

const CAR = new Set(['major', 'normal', 'minor']);

// links/rechts van de middenlijn: per baan { off, dir } uit laneLayout; off is rechts van de rijrichting langs pts
export function layoutProblems(r) {
  const lay = laneLayout(r);
  const out = [];
  if (r.oneway) { if (lay.lanes.some((q) => q.dir !== 1)) out.push('eenrichting met baan tegen pts in'); return out; }
  if (lay.lanes.length < 2) return out;
  const fw = lay.lanes.filter((q) => q.dir === 1), bw = lay.lanes.filter((q) => q.dir === -1);
  const d = lay.divider ?? 0;
  if (!fw.length || !bw.length) out.push('tweerichting zonder beide richtingen');
  if (fw.some((q) => !(q.off > d))) out.push('voorwaartse baan niet rechts van de middenlijn');
  if (bw.some((q) => !(q.off < d))) out.push('achterwaartse baan niet links van de middenlijn');
  // monotoon: gesorteerd op off verandert de richting precies één keer
  const s = [...lay.lanes].sort((a, b) => a.off - b.off);
  let flips = 0; for (let i = 1; i < s.length; i++) if (s[i].dir !== s[i - 1].dir) flips++;
  if (flips > 1) out.push(`rijrichting wisselt ${flips}x over de breedte`);
  return out;
}

const segDir = (r, i) => Math.atan2(r.pts[i + 1][1] - r.pts[i][1], r.pts[i + 1][0] - r.pts[i][0]);
const len = (P) => P.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - P[i][0], q[1] - P[i][1]), 0);

// gescheiden rijbanen: voor elke eenrichtingsweg van een hoofdklasse (trunk, primary, secondary, motorway) de naastliggende
// eenrichtingsweg met dezelfde naam of ref (de projectie van het midden valt binnen het segment: echt naast elkaar, geen
// voortzetting). Rechts rijden: de tegenrichting ligt LINKS van de rijrichting. Een buur met dezelfde richting binnen 4 tot 40 m
// zonder tegenligger is verdacht (twee rijbanen dezelfde kant op).
const MAIN = /^(motorway|trunk|primary|secondary)$/;
export function dualProblems(roads, { maxGap = 40, minGap = 4 } = {}) {
  const one = roads.filter((r) => r.oneway && !r.roundabout && CAR.has(r.cat) && MAIN.test(r.type) && (r.name || r.ref) && r.pts.length > 1 && len(r.pts) >= 15);
  const cell = 60, grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const r of one) for (const p of r.pts) { const k = key(p[0], p[1]); const l = grid.get(k) || grid.set(k, []).get(k); if (l[l.length - 1] !== r) l.push(r); }
  const res = { pairs: 0, same: [], wrongSide: [] };
  const id = (x) => x.name || x.ref;
  for (const r of one) {
    const i = Math.min(Math.floor(r.pts.length / 2), r.pts.length - 2), mid = r.pts[i], a = segDir(r, i);
    const fx = Math.cos(a), fy = Math.sin(a), rx = -Math.sin(a), ry = Math.cos(a); // vooruit en rechts (vehicle.js lanePoint)
    const cands = new Set();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const c of grid.get(key(mid[0] + dx * cell, mid[1] + dy * cell)) || []) cands.add(c);
    let anti = null, same = null;
    for (const c of cands) {
      if (c === r || id(c) !== id(r)) continue;
      for (let j = 0; j < c.pts.length - 1; j++) {
        const p = c.pts[j], q = c.pts[j + 1], sx = q[0] - p[0], sy = q[1] - p[1], L2 = sx * sx + sy * sy;
        if (L2 < 1) continue;
        const t = ((mid[0] - p[0]) * sx + (mid[1] - p[1]) * sy) / L2;
        if (t < 0 || t > 1) continue;
        const px = p[0] + sx * t - mid[0], py = p[1] + sy * t - mid[1], d = Math.hypot(px, py);
        if (d < minGap || d > maxGap) continue;
        const dot = (sx * fx + sy * fy) / Math.sqrt(L2);
        if (Math.abs(dot) < 0.85) continue;
        const right = px * rx + py * ry; // > 0: de ander ligt rechts van mij
        const cand = { d, right, c };
        if (dot < 0) { if (!anti || d < anti.d) anti = cand; } else if (!same || d < same.d) same = cand;
      }
    }
    const label = `${id(r)} ${r.type} @${Math.round(mid[0])},${Math.round(mid[1])}`;
    if (anti) {
      res.pairs++;
      if (anti.right > 0) res.wrongSide.push(`${label} (${Math.round(anti.d)} m)`);
    } else if (same) res.same.push(`${label} (${Math.round(same.d)} m)`);
  }
  return res;
}

export function auditRoads(roads) {
  const car = roads.filter((r) => CAR.has(r.cat) && r.lanesFwd != null);
  const wide = car.filter((r) => laneLayout(r).n >= 4);
  const bad = [];
  for (const r of wide) { const p = layoutProblems(r); if (p.length) bad.push({ r, p }); }
  // brede eenrichtingswegen (>= 4 stroken dezelfde kant op): verdacht als de naam ook tegenover bestaat (gescheiden rijbaan met 2x2 getagd als 4)
  const wideOne = wide.filter((r) => r.oneway && r.lanesFwd >= 4);
  const dual = dualProblems(roads);
  return { cars: car.length, wide: wide.length, bad, wideOne, dual };
}

if (process.argv[1] && process.argv[1].endsWith('lane_direction_audit.mjs')) {
  const { loadCityWorld } = await import('./lib/loadworld.mjs');
  const map = (await loadCityWorld()).map;
  const a = auditRoads(map.roads);
  console.log(`auto-wegen met stroken: ${a.cars}; >= 4 stroken: ${a.wide}; indelingsfouten: ${a.bad.length}`);
  for (const b of a.bad.slice(0, 15)) console.log('  ', b.r.name || b.r.ref || b.r.type, b.p.join('; '));
  console.log(`eenrichtingswegen met >= 4 stroken: ${a.wideOne.length}`);
  if (process.argv.includes('--list')) for (const r of a.wideOne.slice(0, 60)) console.log('  ', r.name || r.ref, r.type, r.lanesFwd, Math.round(r.pts[0][0]), Math.round(r.pts[0][1]));
  console.log(`gescheiden rijbaanparen: ${a.dual.pairs}; zelfde richting: ${a.dual.same.length}; rijbaan aan de verkeerde kant: ${a.dual.wrongSide.length}`);
  for (const s of a.dual.same.slice(0, 15)) console.log('  zelfde richting:', s);
  for (const s of a.dual.wrongSide.slice(0, 15)) console.log('  verkeerde kant:', s);
}

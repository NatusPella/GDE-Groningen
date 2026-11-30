// Audit of the vertical profile of every bridge deck of a built world (Wiebelwerk bridge, 29-11):
//   steep     a bridge way (car class) whose deck grade exceeds the class limit (roadprofile.js gradeLimit + GRADE_TOL)
//   rider     a foot or cycle deck without a profile beside a raised car deck (it lies at street level while the car deck is up)
// With the corrections of game/bridge_fixes.json applied (bridgefixes.js) what is repaired disappears; what stays is the list
// of what a long approach would be needed for. A short fork stub (a dual deck, <= STUB_MAX m) is reported apart.
//   node scripts/world/bridge_grade_audit.mjs [--world=<dir>] [--raw] [--json]     --raw: without the corrections
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeLimit, GRADE_TOL, CAR } from '../../game/js/roadprofile.js';
import { applyBridgeFix, setBridgeFixes } from '../../game/js/bridgefixes.js';
import { loadBridgeRoads } from './bridge_world_lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STUB_MAX = 6;        // m: a deck piece this short may be steeper
export const RAISED = 0.3;        // m: a deck this far above street level is "raised" (elevation.js)
export const PARALLEL_REACH = 16; // m between a rider and the car deck it runs beside

const lenOf = (r) => r.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0);
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const distToLine = (x, y, pts) => { let d = Infinity; for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; };

// roads: rows with pts, z (optional), bridge, cat, type, gid -> { steep, stubs, riders }
export function bridgeGradeFindings(roads) {
  const steep = [], stubs = [], riders = [];
  const decks = roads.filter((r) => r.bridge && !r.tunnel && r.pts && r.pts.length >= 2);
  for (const r of decks) {
    if (!r.z || !CAR.has(r.cat)) continue;
    const lim = gradeLimit(r) + GRADE_TOL;
    let worst = 0, at = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const L = Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
      if (L < 2) continue;
      const g = Math.abs(r.z[i + 1] - r.z[i]) / L;
      if (g > worst) { worst = g; at = i; }
    }
    if (worst > lim) (lenOf(r) <= STUB_MAX * 2 ? stubs : steep).push({ gid: r.gid, name: r.name || '', type: r.type, len: Math.round(lenOf(r)), grade: Math.round(worst * 1000) / 1000, lim: Math.round(lim * 1000) / 1000, at: r.pts[at].map((v) => Math.round(v)), movable: r.movable || null });
  }
  const raised = decks.filter((r) => r.z && CAR.has(r.cat) && Math.max(...r.z) > RAISED);
  for (const r of decks) {
    if (r.z || (r.cat !== 'cycle' && r.cat !== 'foot')) continue;
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    const o = raised.find((q) => distToLine(mid[0], mid[1], q.pts) <= PARALLEL_REACH);
    if (o) riders.push({ gid: r.gid, name: r.name || '', cat: r.cat, other: o.gid, otherMaxZ: Math.max(...o.z), at: mid.map((v) => Math.round(v)), movable: r.movable || null });
  }
  return { steep, stubs, riders };
}

export async function auditWorld(world, { fixes = true } = {}) {
  const { roads } = await loadBridgeRoads(world, { all: true });
  let applied = 0;
  if (fixes) for (const r of roads) if (applyBridgeFix(r)) applied++;
  return { bridges: roads.filter((r) => r.bridge && !r.tunnel).length, applied, ...bridgeGradeFindings(roads) };
}

async function main() {
  const args = process.argv.slice(2);
  const w = args.find((a) => a.startsWith('--world='));
  const world = path.resolve(w ? w.slice(8) : path.join(ROOT, 'game', 'world'));
  if (!fs.existsSync(path.join(world, 'index.json'))) { console.log('SKIP bridge_grade_audit: geen game/world (--world=<map met index.json>)'); return; }
  const raw = args.includes('--raw');
  if (!raw) setBridgeFixes(JSON.parse(fs.readFileSync(path.join(ROOT, 'game', 'bridge_fixes.json'), 'utf8')));
  const res = await auditWorld(world, { fixes: !raw });
  if (args.includes('--json')) { console.log(JSON.stringify(res, null, 1)); return; }
  console.log(`${res.bridges} bruggen, ${res.applied} correcties toegepast`);
  console.log(`te steil: ${res.steep.length}, korte splitsstukken te steil: ${res.stubs.length}, fiets-/voetdek zonder profiel naast een verhoogd autodek: ${res.riders.length}`);
  for (const [k, v] of [['steil', res.steep], ['splits', res.stubs], ['rijder', res.riders]]) for (const f of v) console.log(k, JSON.stringify(f));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

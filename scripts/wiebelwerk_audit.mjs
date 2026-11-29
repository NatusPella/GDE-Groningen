// Audit of the Wiebelwerk place (owner reports 29-11): the invented web agency sits in a real building (interiorkinds.js STORY_BUILDINGS),
// with a facade of its own (storyfacades.js), an office inside (realsets.js) and a bridge close by. This checks, on the real tiles:
//   place   the building exists, is the office of the story, has a front on a street, and no road ribbon runs through it
//   floor   no green area (lawn, park, forest) lies under the footprint: the lawn surface is not clipped by buildings, so a lawn polygon
//           under the hall would show grass on the floor; the kit floors lie above the ground (KIT_FLOOR_LIFT) and are not green
//   bridge  every bridge within BRIDGE_REACH m of the footprint: no overlap with the building, ends joined to the road network (or to another
//           bridge deck: the fork of a dual deck), the deck heights agree at every joint, the grade is within the class limit (a short fork
//           stub excepted), and a foot or cycle deck without a profile beside a raised car deck is reported (it lies at street level)
//   node scripts/wiebelwerk_audit.mjs [--world=<map met index.json>] [--json]
// The pure checks (placeFindings, floorFindings, bridgeFindings) are tested by scripts/wiebelwerk_test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WIEBELWERK_GID, STORY_FACADES } from '../game/js/storyfacades.js';
import { STORY_BUILDINGS } from '../game/js/interiorkinds.js';
import { gradeLimit, GRADE_TOL, nodeKey } from '../game/js/roadprofile.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BRIDGE_REACH = 60;   // m from the footprint
export const STEP_MAX = 0.15;     // m deck height jump at a joint
export const STUB_MAX = 6;        // m: a deck piece this short may be steeper (the fork of a dual deck)
export const STREET_REACH = 30;   // m from the front to a street
export const RAISED = 0.3;        // m: a deck this far above street level is "raised" (elevation.js RAISED)

export const pip = (x, y, pts) => {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
};
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
export const distToPolyline = (x, y, pts) => { let d = Infinity; for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; };
export const distToFootprint = (x, y, pts) => (pip(x, y, pts) ? 0 : distToPolyline(x, y, pts));
const zOf = (r, i) => (r.z ? r.z[i] || 0 : 0);
const lenOf = (r) => r.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0);
const samplesIn = (b, step = 1) => {
  const bb = b.pts.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  const out = [];
  for (let x = bb[0]; x <= bb[2]; x += step) for (let y = bb[1]; y <= bb[3]; y += step) if (pip(x, y, b.pts)) out.push([x, y]);
  return out;
};

// place: { building, roads } -> findings [{ kind, ... }]
export function placeFindings({ building, roads = [], facades = STORY_FACADES, stories = STORY_BUILDINGS }) {
  const F = [];
  if (!building) return [{ kind: 'missing', why: 'the building of the story place is not in the tiles' }];
  if (!stories[building.gid] || stories[building.gid].place !== 'wiebelwerk') F.push({ kind: 'not-story', why: 'interiorkinds.js STORY_BUILDINGS does not name this building' });
  if (!facades[building.gid] || facades[building.gid].name !== 'Wiebelwerk') F.push({ kind: 'no-facade', why: 'storyfacades.js gives this building no Wiebelwerk facade' });
  const S = samplesIn(building, 2);
  // a road ribbon (not a bridge, not a tunnel) through the building
  for (const r of roads) {
    if (r.bridge || r.tunnel || !r.pts) continue;
    const hw = (r.width || 4) / 2;
    const hit = S.filter(([x, y]) => distToPolyline(x, y, r.pts) < hw).length;
    if (hit) F.push({ kind: 'road-through', gid: r.gid, name: r.name || '', samples: hit });
  }
  // a street near the front
  const car = roads.filter((r) => !r.bridge && !r.tunnel && r.pts && r.cat !== 'foot');
  let best = Infinity;
  for (const p of building.pts) for (const r of car) best = Math.min(best, distToPolyline(p[0], p[1], r.pts));
  if (!(best <= STREET_REACH)) F.push({ kind: 'no-street', d: best });
  return F;
}

// floor: { building, greens } -> findings; greens: [{ kind, pts }]
export function floorFindings({ building, greens = [], kitLift, kitColors = [] }) {
  const F = [];
  const S = samplesIn(building, 1);
  const hits = {};
  for (const [x, y] of S) for (const g of greens) if (g.pts && pip(x, y, g.pts)) hits[`${g.kind}:${g.gid}`] = (hits[`${g.kind}:${g.gid}`] || 0) + 1;
  for (const [k, n] of Object.entries(hits)) F.push({ kind: 'green-under-building', green: k, samples: n });
  if (!(kitLift >= 0.02)) F.push({ kind: 'kit-floor-coplanar', kitLift });
  for (const c of kitColors) {
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    if (g > r * 1.25 && g > b * 1.25 && g > 70) F.push({ kind: 'kit-floor-green', color: c.toString(16) });
  }
  return F;
}

// bridge: { building, roads (with z merged), reach } -> { findings, bridges }
export function bridgeFindings({ building, roads = [], reach = BRIDGE_REACH }) {
  const F = [];
  const isBridge = (r) => r.bridge && !r.tunnel && r.pts && r.pts.length >= 2;
  const near = roads.filter((r) => isBridge(r) && r.pts.some((p) => distToFootprint(p[0], p[1], building.pts) <= reach));
  const nodes = new Map();
  for (const r of roads) if (r.pts) r.pts.forEach((p, i) => { const k = nodeKey(p); (nodes.get(k) || nodes.set(k, []).get(k)).push([r, i]); });
  for (const r of near) {
    const tag = { gid: r.gid, name: r.name || '' };
    // no overlap with the building
    const over = [];
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s <= L; s += 2) { const t = L ? s / L : 0; if (distToFootprint(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, building.pts) < (r.width || 4) / 2) over.push(s); }
    }
    if (over.length) F.push({ kind: 'bridge-overlaps-building', ...tag });
    // both ends joined (land road or another bridge), heights agree at every joint
    const isCar = r.cat === 'major' || r.cat === 'normal' || r.cat === 'minor';
    for (const k of [0, r.pts.length - 1]) {
      const others = (nodes.get(nodeKey(r.pts[k])) || []).filter(([o]) => o !== r);
      if (!others.length) {
        // foot and cycle decks of this city have no joints with the land paths in the data (they end beside them): only a car deck must join
        if (isCar) F.push({ kind: 'end-not-joined', ...tag, at: r.pts[k] });
        continue;
      }
      for (const [o, j] of others) {
        const dz = Math.abs(zOf(r, k) - zOf(o, j));
        if (dz > STEP_MAX) F.push({ kind: 'deck-step', ...tag, other: o.gid, at: r.pts[k], dz: Math.round(dz * 100) / 100 });
      }
    }
    // grade
    if (r.z) {
      const lim = gradeLimit(r) + GRADE_TOL;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const L = Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
        if (L < 2) continue;
        const g = Math.abs(r.z[i + 1] - r.z[i]) / L;
        if (g > lim) F.push({ kind: lenOf(r) <= STUB_MAX * 2 ? 'grade-fork-stub' : 'grade-steep', ...tag, seg: i, g: Math.round(g * 1000) / 1000, lim: Math.round(lim * 1000) / 1000 });
      }
    }
  }
  // a foot or cycle deck without a profile beside a raised car deck lies at street level
  for (const r of near) {
    if (r.z || (r.cat !== 'cycle' && r.cat !== 'foot')) continue;
    for (const o of near) {
      if (o === r || !o.z || !(Math.max(...o.z) > RAISED)) continue;
      const mid = r.pts[Math.floor(r.pts.length / 2)];
      if (distToPolyline(mid[0], mid[1], o.pts) <= 16) { F.push({ kind: 'deck-below-parallel', gid: r.gid, name: r.name || '', other: o.gid, otherMaxZ: Math.max(...o.z) }); break; }
    }
  }
  return { findings: F, bridges: near.map((r) => ({ gid: r.gid, name: r.name || '', cat: r.cat, len: Math.round(lenOf(r)), z: r.z || null, movable: r.movable || null })) };
}

// --- on the real tiles ---------------------------------------------------------------------------------------------------------
export async function loadWorld(world, gid = WIEBELWERK_GID) {
  await import('./node3d.mjs');
  const G = await import('../game/js/gdt.js');
  const { loadTiles } = await import('./world/prop_conflict_audit.mjs');
  const index = JSON.parse(fs.readFileSync(path.join(world, 'index.json'), 'utf8'));
  // the building is searched in the tiles round the story anchor (realsets.js REAL_SETS.kantoor.fixed)
  const { REAL_SETS } = await import('../game/js/realsets.js');
  const fixed = REAL_SETS.kantoor.fixed.find((f) => f.gid === gid) || REAL_SETS.kantoor.fixed[0];
  const [cx, cy] = fixed.at;
  const R = 130;
  const keys = new Set();
  for (const dx of [-R, 0, R]) for (const dy of [-R, 0, R]) { const [i, j] = G.tileIndexOf(cx + dx, cy + dy); if (index.tiles[G.tileKey(i, j)]) keys.add(G.tileKey(i, j)); }
  const tiles = loadTiles(world, index, [...keys]);
  const building = [...tiles.values()].flatMap((t) => t.buildings).find((b) => b.gid === gid) || null;
  const seen = new Set(), roads = [];
  for (const r of [...tiles.values()].flatMap((t) => t.roads)) if (!seen.has(r.gid)) { seen.add(r.gid); roads.push({ ...r }); }
  // heights and greens come from the raw sections
  const heights = new Map(), greens = [];
  for (const k of keys) {
    const t = index.tiles[k];
    const fd = fs.openSync(path.join(world, index.packs[t.pack].file), 'r');
    const buf = Buffer.alloc(t.len); fs.readSync(fd, buf, 0, t.len, t.off); fs.closeSync(fd);
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
    for (const h of (blob.sections.find((s) => s.type === G.SECTION.HEIGHTS) || { rows: [] }).rows) heights.set(h.gid, h.z);
    for (const g of (blob.sections.find((s) => s.type === G.SECTION.GREEN) || { rows: [] }).rows) if (g.pts) greens.push(g);
  }
  for (const r of roads) r.z = heights.get(r.gid);
  return { building, roads, greens, anchor: fixed.at };
}

export async function runWorld(world) {
  const { building, roads, greens } = await loadWorld(world);
  const { KIT_FLOOR_LIFT } = await import('../game/js/storyfacades.js');
  const place = placeFindings({ building, roads });
  const floor = building ? floorFindings({ building, greens, kitLift: KIT_FLOOR_LIFT, kitColors: [0x4b5561, 0x4a5057] }) : [];
  const bridge = building ? bridgeFindings({ building, roads }) : { findings: [], bridges: [] };
  return { place, floor, bridge };
}

async function main() {
  const args = process.argv.slice(2);
  const w = args.find((a) => a.startsWith('--world='));
  const world = path.resolve(w ? w.slice(8) : path.join(ROOT, 'game', 'world'));
  if (!fs.existsSync(path.join(world, 'index.json'))) { console.log('SKIP wiebelwerk_audit: geen game/world (--world=<map met index.json>)'); return; }
  const res = await runWorld(world);
  if (args.includes('--json')) { console.log(JSON.stringify(res, null, 1)); return; }
  console.log('bruggen binnen', BRIDGE_REACH, 'm:', res.bridge.bridges.map((b) => `${b.gid} ${b.cat} ${b.len}m${b.movable ? ' ' + b.movable : ''}`).join(', '));
  for (const [k, v] of [['plek', res.place], ['vloer', res.floor], ['brug', res.bridge.findings]]) { console.log(k + ':', v.length ? '' : 'geen bevindingen'); for (const f of v) console.log('  ', JSON.stringify(f)); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

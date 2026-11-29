// Audit (29-11): do the movable bridges of the province open for the boats that come at them?
// Per bridge: (a) the mechanism (kind), (b) the trigger (boatTriggers) for each boat kind approaching at its top speed along the
// vaarnet edge, (c) the clearance of the closed deck against each boat's air draft (the real deck and water level, not only the
// street-level assumption), (d) whether the vaarnet runs under the span at all. Lists the bridges that never open for a boat that
// needs it, and the ones that open too late.
//   node scripts/world/movable_bridge_boat_audit.mjs [--json]
import '../node3d.mjs';
import fs from 'node:fs';
import { worldDirUrl } from '../lib/worldlocator.mjs';

globalThis.requestAnimationFrame = (f) => setImmediate(f);
const root = worldDirUrl();
if (!fs.existsSync(new URL('index-provincie.json', root))) { console.log('SKIP geen wereld (game/world ontbreekt)'); process.exit(0); }
await import('../../game/js/mapdata.js');
const S = await import('../../game/js/tilestore.js');
const TW = await import('../../game/js/tileworld.js');
const RS = await import('../../game/js/roadsurface.js');
const MB = await import('../../game/js/movablebridges.js');
const L = await import('../../game/js/waterlevels.js');
const V = await import('../../game/js/vaarnet.js');
const G = await import('../../game/js/gdt.js');
const { BOAT_KINDS } = await import('../../game/js/boattypes.js');

export const KINDS = ['roeiboot', 'rubberboot', 'sloep', 'rondvaart', 'skutsje', 'spits', 'zeeVracht'];

export async function loadBridges() {
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  if (!T) return null;
  const map = T.world;
  const keys = Object.keys(T.index.tiles).filter((k) => !T.index.tiles[k].ov);
  const roads = new Set();
  for (const k of keys) { await T.store.request(k, { priority: -1 }); map.tileQueue.run(1e9); }
  for (const k of keys) {
    const t = T.index.tiles[k], o = G.tileOrigin(t.i, t.j);
    for (const r of map.roadsNear(o[0] + 500, o[1] + 500, 720)) if (r.movable && r.bridge) roads.add(r);
  }
  RS.setRoadNetwork(map);
  return { map, bridges: MB.buildMovableBridges({}, [...roads]) };
}

export const boatOf = (k, x, y, angle, speed) => ({ isBoat: true, model: { ...BOAT_KINDS[k] }, x, y, angle, speed });
// the closed deck's clearance at the bridge's middle, as the water under it gives it (what the boat meets)
export function realClearance(map, b) {
  let best = Infinity;
  for (const off of [-b.len / 4, 0, b.len / 4]) {
    const x = b.x + b.ux * off, y = b.y + b.uy * off;
    const w = L.waterAt(map, x, y);
    if (!w) continue;
    best = Math.min(best, L.clearanceOver(map, x, y, w.level));
  }
  return best;
}
const net = V.createVaarNet(JSON.parse(fs.readFileSync(new URL('../../game/vaarnet.json', import.meta.url))));
// the vaarnet edge point nearest the bridge's middle, and the direction of the edge there (the way a boat sails through)
export function netThrough(b, reach = 60) {
  let best = null;
  for (const e of net.edges) {
    if (!e.pts) continue;
    for (let i = 0; i < e.pts.length - 1; i++) {
      const ax = e.pts[i][0], ay = e.pts[i][1], dx = e.pts[i + 1][0] - ax, dy = e.pts[i + 1][1] - ay;
      if (Math.abs(ax - b.x) > reach + 200 || Math.abs(ay - b.y) > reach + 200) continue;
      const L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / L2));
      const d = Math.hypot(ax + dx * t - b.x, ay + dy * t - b.y);
      if (d < reach && (!best || d < best.d)) best = { d, e, dir: Math.atan2(dy, dx), x: ax + dx * t, y: ay + dy * t };
    }
  }
  return best;
}

// A boat of this kind at its top speed, 300 m out along the edge direction through the deck's middle, sails at the bridge.
// Result: whether the deck is gone when the bow reaches it, the state then, and the distance it was asked at.
export function approach(b, k, dir, speed = null) {
  MB.resetMovableBridges();
  const sp = speed ?? BOAT_KINDS[k].maxSpeed;
  const half = (BOAT_KINDS[k].len || 4) / 2;
  const v = boatOf(k, b.x - Math.cos(dir) * 300, b.y - Math.sin(dir) * 300, dir, sp);
  const world = { vehicles: [v], pedestrians: [], player: { x: 1e7, y: 1e7 }, time: 0 };
  let askedAt = null;
  for (let t = 0; t < 400; t += 0.1) {
    v.x += Math.cos(dir) * sp * 0.1; v.y += Math.sin(dir) * sp * 0.1;
    MB.updateMovableBridges(0.1, world);
    if (askedAt === null && b.state !== 'closed') askedAt = Math.round(Math.hypot(v.x - b.x, v.y - b.y));
    const along = Math.abs((v.x - b.x) * Math.cos(dir) + (v.y - b.y) * Math.sin(dir));
    if (along - half <= 2) return { deckGone: !!b.r._open, state: b.state, askedAt, t: Math.round(t) };
  }
  return { deckGone: false, state: b.state, askedAt, t: 400 };
}

if (process.argv[1] && process.argv[1].endsWith('movable_bridge_boat_audit.mjs')) {
  const L0 = await loadBridges();
  if (!L0) { console.log('SKIP geen tegelindex'); process.exit(0); }
  const { map, bridges } = L0;
  const rows = [];
  for (const b of bridges) {
    MB.resetMovableBridges();
    const clear = realClearance(map, b);
    b.clear = MB.measureClearance(b, map) ?? null;
    const through = netThrough(b);
    const row = { name: b.name || '(naamloos)', kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), len: Math.round(b.len), clear: Number.isFinite(clear) ? +clear.toFixed(2) : null, net: through ? Math.round(through.d) : null, kinds: {} };
    const dir = through ? through.dir : Math.atan2(b.ux, -b.uy);
    for (const k of KINDS) {
      const air = L.AIR_DRAFT[BOAT_KINDS[k].kind] ?? 1.3;
      const needsReal = Number.isFinite(clear) ? !L.passesUnder(air, clear) : false;
      const needsGame = MB.boatNeedsOpening(boatOf(k, 0, 0, 0, 0), b);
      row.kinds[k] = { needsReal, needsGame, ...approach(b, k, dir) };
    }
    rows.push(row);
  }
  const bad = (r, f) => KINDS.filter((k) => f(r.kinds[k]));
  const blind = rows.filter((r) => bad(r, (c) => c.needsReal && !c.needsGame).length);
  const never = rows.filter((r) => bad(r, (c) => c.needsGame && !c.deckGone).length);
  const noWater = rows.filter((r) => r.clear === null);
  const noNet = rows.filter((r) => r.net === null);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  console.log(`${rows.length} beweegbare bruggen; geen water onder het dek: ${noWater.length}; geen vaarnet-route binnen 60 m: ${noNet.length}`);
  console.log(`bruggen waar een boot die er niet onderdoor past de brug niet laat openen: ${blind.length}`);
  for (const r of blind.slice(0, 40)) console.log(`  ${r.name} @${r.x},${r.y} vrij ${r.clear} m: ${bad(r, (c) => c.needsReal && !c.needsGame).join(', ')}`);
  console.log(`bruggen die niet op tijd open zijn voor een boot die het nodig heeft: ${never.length}`);
  for (const r of never.slice(0, 40)) console.log(`  ${r.name} @${r.x},${r.y}: ${bad(r, (c) => c.needsGame && !c.deckGone).map((k) => `${k}(${r.kinds[k].state}, gevraagd op ${r.kinds[k].askedAt} m)`).join(', ')}`);
  const hist = {};
  for (const r of rows) { const h = r.clear === null ? 'geen' : r.clear.toFixed(1); hist[h] = (hist[h] || 0) + 1; }
  console.log('verdeling echte doorvaarthoogte (dicht):', JSON.stringify(hist));
}

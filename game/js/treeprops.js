import { makeProp, addProp, removeProp } from './breakables.js';
import { treeDims } from './greenery.js';
import { hash2 as treeHash } from './rng.js';
import { streamPointsOf, withinAnyPlayer } from './playerreach.js';

// Roadside trees as breakable props. Trees stay pure map data; a knocked
// tree sets raw._broken (the [x, y, species, height] row treesNear returns), which
// scene3d.js's syncTrees skips. The mesh builder is handed over by scene3d
// so the tumbling copy looks exactly like the standing tree.

const STREAM_RADIUS = 70;
const DROP_RADIUS = 80;

// var, no initializer: scene3d.js calls setTreeMeshBuilder while it loads, which can be before this module's body ran (import cycle)
var buildTree;
const live = new Map();

export function setTreeMeshBuilder(fn) {
  buildTree = fn;
}


// Een volwassen boom (boven 8 m) houdt stand (klasse Z van impactclasses.js): geen voertuig knakt een stam van een eeuw. Lagere
// bomen breken nog, jonge het eerst. `s` is de hash (0 tot 1) van de plek.
export const TREE_SOLID_H = 8;
export function treeBreakSpeed(h, s) {
  if (h > TREE_SOLID_H) return Infinity;
  const big = Math.min(1, h / 20);
  return (7 + s * 9) * (0.55 + 0.45 * big);
}

function makeTreeProp(raw) {
  const [x, y] = raw;
  const s = treeHash(x, y);
  // the trunk of its species and height (greenery.js): a young cherry gives
  // way sooner than a full-grown lime or plane
  const d = treeDims(raw);
  const big = Math.min(1, d.h / 20);
  return makeProp('tree', x, y, {
    r: Math.max(0.16, d.tr),
    mass: (350 + s * 900) * (0.4 + 0.6 * big),
    breakSpeed: treeBreakSpeed(d.h, s),
    breakCost: 3 + s * 4,
    h: d.h,
    onBreak: () => { raw._broken = true; },
    onRestore: () => { raw._broken = false; },
    makeMesh: d.h > TREE_SOLID_H ? null : () => {
      if (!buildTree) return null;
      const m = buildTree(raw);
      m.position.set(0, 0, 0);
      return m;
    },
  });
}

export function streamTreeProps(world, px, py, points) {
  const pts = streamPointsOf(points, px, py);
  for (const q of pts) for (const raw of world.map.treesNear(q.x, q.y, STREAM_RADIUS)) {
    if (live.has(raw) || raw._broken) continue;
    const p = makeTreeProp(raw);
    if (addProp(p)) live.set(raw, p);
  }
  for (const [raw, p] of live) {
    if (!p.cell || !withinAnyPlayer(pts, raw[0], raw[1], DROP_RADIUS)) {
      removeProp(p);
      live.delete(raw);
    }
  }
}

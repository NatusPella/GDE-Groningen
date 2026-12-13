// The drive route of a truck run (#1574): from where the truck is to the destination over the roads of the province (roadgraph.js, the graph the GPS
// and the police use), as the list of points that vrachtnav.js follows. Without a road net (the city map alone, a test) there is no route and the
// navigation falls back to a straight line, which `follow` also handles. No DOM, no THREE. scripts/vrachtnav_test.mjs.
//
// Samen spelen: the route is computed on the machine of the driver; the line is not sent over the net.
import { roadNetReady, snapRoad, roadPath } from './roadgraph.js';
import { makeRoute } from './vrachtnav.js';

export const SNAP_M = 500;   // m: further from a road than this and the point has no route

// The route from (ax, ay) to (bx, by): a route object (vrachtnav makeRoute) or a straight two-point route when there is no net or no way.
// `real` says whether it follows roads.
export function routeBetween(ax, ay, bx, by, { free = false } = {}) {
  const straight = () => ({ route: makeRoute([{ x: ax, y: ay }, { x: bx, y: by }]), real: false });
  try {
    if (!roadNetReady()) return straight();
    const a = snapRoad(ax, ay, SNAP_M), b = snapRoad(bx, by, SNAP_M);
    if (!a || !b) return straight();
    const pts = roadPath(a, b, free);
    if (!pts || pts.length < 2) return straight();
    return { route: makeRoute([{ x: ax, y: ay }, ...pts.map((p) => ({ x: p[0], y: p[1] })), { x: bx, y: by }]), real: true };
  } catch (e) {
    return straight();
  }
}

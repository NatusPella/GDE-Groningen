// Where does the follow camera's ray hit a tree trunk or a solid street prop? Split off scene3d.js so that file stays
// under its line budget (#1460, after #1459). Pure apart from the map and the breakables grid.
import { rayCylinder } from './cammath.js';
import { propsNearInto } from './breakables.js';
import { treeDims } from './greenery.js';
import { countryRayHit } from './countrycam.js';

// Solid street props the follow camera pulls in for (breakables grid; tree
// trunks come from the map). Thin poles are left out: a pull-in for every
// lamp post would make the camera pump along a street.
export const CAM_PROP_KINDS = new Set(['abri', 'kiosk', 'zuil', 'stall', 'flitspaal', 'elecbox']);
export const CAM_PROP_PAD = 0.6;
const _camProps = [];


export function propRayHit(map, ox, oy, oz, dx, dy, dz, len) {
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const mx = ox + dx * 0.5, mz = oz + dz * 0.5, reach = len * 0.5 + 2;
  let best = Infinity;
  for (const t of map.treesNear(mx, mz, reach)) {
    if (t._broken) continue;
    const d = treeDims(t);
    best = Math.min(best, rayCylinder(ox, oy, oz, ux, uy, uz, len, t[0], t[1], d.tr + CAM_PROP_PAD, 0, d.trunkH));
  }
  for (const p of propsNearInto(mx, mz, reach, _camProps)) {
    if (!CAM_PROP_KINDS.has(p.kind)) continue;
    const r = p.r + CAM_PROP_PAD, yb = p.z || 0, yt = yb + p.h;
    best = Math.min(best, rayCylinder(ox, oy, oz, ux, uy, uz, len, p.x, p.y, r, yb, yt));
    if (p.hx || p.hy) {
      best = Math.min(best, rayCylinder(ox, oy, oz, ux, uy, uz, len, p.x + p.hx, p.y + p.hy, r, yb, yt));
      best = Math.min(best, rayCylinder(ox, oy, oz, ux, uy, uz, len, p.x - p.hx, p.y - p.hy, r, yb, yt));
    }
  }
  best = Math.min(best, countryRayHit(ox, oy, oz, ux, uy, uz, len));
  return best === Infinity ? null : best;
}

// How high must a cinematic camera at (x, y) be to stay clear of the roof it hangs over? Used by the
// cutscene camera guard in scene3d.js (guardCinematicCamera); split off so scene3d.js stays under its
// line budget (#1460). Pure: the map, the hidden buildings and the storey height come in.
import { inPassage } from './passages.js';
import { pointInPolygon } from './util.js';

const GUARD_SAMPLES = [[0, 0]]; // only the camera point: walls beside it are handled by the push rays
export function roofTopNear(map, x, y, hidden, levelHeight) {
  let top = 0;
  for (const [dx, dy] of GUARD_SAMPLES) {
    for (const b of map.buildingsNear(x + dx, y + dy, 1)) {
      if (hidden && hidden.has(b)) continue;
      const [x0, y0, x1, y1] = b.bounds;
      const px = x + dx, py = y + dy;
      if (px < x0 || px > x1 || py < y0 || py > y1 || !pointInPolygon(px, py, b.pts)) continue;
      // a passage or a room (the museum) is open inside
      if (inPassage(map, b, px, py)) continue;
      // pitched roofs rise up to ~7 m over the wall top: keep a safe margin
      top = Math.max(top, (b.h || 3) * levelHeight + (b.lift || 0) + (b.h <= 4 ? 7.5 : 2.5));
    }
  }
  return top;
}

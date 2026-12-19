// Portal culling for interiors (#1460, v077-p-render; docs/RENDER-STREAMING.md laag 2, docs/INTERIEUR-PERFORMANCE.md eis 4). Pure:
// no three.js, no DOM, so scripts/portalcull_test.mjs compares it with a brute-force ray test.
//
// While the camera is inside a building (an interior cell), the outside world is only seen through its portals: the open door and
// the windows. Each portal is a quad (4 world points); its projection, clipped to the screen, is a screen rectangle. Something
// outside is visible only if its projected box overlaps one of those rectangles. Conservative everywhere: a portal crossing the near
// plane opens the whole screen, a box crossing the near plane is visible, and the rectangle of a portal is its projected bounds
// (a little larger than the quad itself). Nested cells (a room behind a room) narrow the rectangles with intersectRect.
//
// Samen spelen: local per player (each player's own camera); another player's figure is not culled by this (coopfigures3d.js).

// project (x, y, z) with the column-major view-projection m; -> [ndcX, ndcY, w] or null behind the near plane
function proj(m, x, y, z, near) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (!(w > near)) return null;
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w];
}

// The screen rectangles (NDC, [x0, y0, x1, y1]) of the portals; a portal through the near plane gives the full screen.
export function portalRects(m, portals, near = 0.1, out = []) {
  out.length = 0;
  for (const q of portals) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, full = false, behind = 0;
    for (const p of q) {
      const s = proj(m, p[0], p[1], p[2], near);
      if (!s) { behind++; full = true; continue; }
      if (s[0] < x0) x0 = s[0]; if (s[0] > x1) x1 = s[0]; if (s[1] < y0) y0 = s[1]; if (s[1] > y1) y1 = s[1];
    }
    if (behind === q.length) continue; // wholly behind the camera: it shows nothing
    if (full) { out.push([-1, -1, 1, 1]); continue; }
    const r = [Math.max(-1, x0), Math.max(-1, y0), Math.min(1, x1), Math.min(1, y1)];
    if (r[0] < r[2] && r[1] < r[3]) out.push(r);
  }
  return out;
}

export const intersectRect = (a, b) => {
  const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[0] < r[2] && r[1] < r[3] ? r : null;
};

// Is the box seen through one of the rectangles? A box crossing the near plane counts as seen.
export function boxThroughPortals(m, rects, x0, y0, z0, x1, y1, z1, near = 0.1) {
  if (!rects.length) return false;
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < 8; i++) {
    const s = proj(m, i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0, near);
    if (!s) return true;
    if (s[0] < a) a = s[0]; if (s[0] > c) c = s[0]; if (s[1] < b) b = s[1]; if (s[1] > d) d = s[1];
  }
  for (const r of rects) if (a <= r[2] && c >= r[0] && b <= r[3] && d >= r[1]) return true;
  return false;
}

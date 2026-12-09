// Where the map opens (UI-scorekaart 0.70 punt 4, S7 #1479): with the player AND the goal in view, outside the bands the map UI
// covers (the header with the search, the zoom buttons, the footer with the keys). Before, the map centred on the player at zoom 2
// and the goal lay under the footer or off screen. Pure: mapview.js measures the bands and applies { cx, cy, zoom }.
// scripts/mapopenview_test.mjs.

// me, goal: { x, y } in world metres (goal may be null). cw, ch: canvas in px. baseScale: px per metre at zoom 1.
// insets: { top, right, bottom, left } in px that the UI covers. zoom: the current zoom; prefZoom: the zoom the map likes to open at.
// pad: px of air around the two points. Returns { cx, cy, zoom } (the world point at the canvas centre, and the zoom).
export function openView({ me, goal = null, cw, ch, baseScale, insets = {}, zoom = 1, prefZoom = 2, minZoom = 0.5, maxZoom = 12, pad = 56 }) {
  const L = Math.max(0, insets.left || 0), R = Math.max(0, insets.right || 0), T = Math.max(0, insets.top || 0), B = Math.max(0, insets.bottom || 0);
  const visW = Math.max(80, cw - L - R), visH = Math.max(80, ch - T - B);
  const clampZ = (z) => Math.max(minZoom, Math.min(maxZoom, z));
  let z = clampZ(Math.max(zoom, prefZoom));
  let mx = me.x, my = me.y;
  const hasGoal = goal && Number.isFinite(goal.x) && Number.isFinite(goal.y) && Math.hypot(goal.x - me.x, goal.y - me.y) > 1;
  if (hasGoal && baseScale > 0) {
    const dx = Math.abs(goal.x - me.x), dy = Math.abs(goal.y - me.y);
    const fitW = (visW - 2 * pad) > 0 ? (visW - 2 * pad) / Math.max(dx, 1) : Infinity;
    const fitH = (visH - 2 * pad) > 0 ? (visH - 2 * pad) / Math.max(dy, 1) : Infinity;
    const fit = Math.min(fitW, fitH) / baseScale;
    z = clampZ(Math.min(z, fit));
    mx = (me.x + goal.x) / 2; my = (me.y + goal.y) / 2;
  }
  // the middle of the free area sits (L - R) / 2 and (T - B) / 2 px off the canvas centre
  const s = baseScale * z;
  return { cx: mx - (L - R) / 2 / s, cy: my - (T - B) / 2 / s, zoom: z };
}

// How far the UI bands reach into the canvas, from their client rects: a tall, narrow element on the right half (the zoom buttons)
// counts for the right; anything else above the middle for the top, below it for the bottom. canvas, els: { left, top, right, bottom }.
export function coveredInsets(canvas, els) {
  const out = { top: 0, right: 0, bottom: 0, left: 0 };
  if (!canvas) return out;
  const midY = (canvas.top + canvas.bottom) / 2, w = canvas.right - canvas.left;
  for (const r of els || []) {
    if (!r || !(r.right > r.left) || !(r.bottom > r.top)) continue;
    if (r.right <= canvas.left || r.left >= canvas.right || r.bottom <= canvas.top || r.top >= canvas.bottom) continue;
    const upright = r.bottom - r.top > r.right - r.left;
    if (upright && r.left > canvas.left + w / 2) out.right = Math.max(out.right, canvas.right - r.left);
    else if (r.bottom <= midY) out.top = Math.max(out.top, r.bottom - canvas.top);
    else if (r.top >= midY) out.bottom = Math.max(out.bottom, canvas.bottom - r.top);
  }
  return out;
}

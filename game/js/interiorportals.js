// The portals of a live interior (#1460, ADR 0081; docs/RENDER-STREAMING.md laag 2, docs/INTERIEUR-PERFORMANCE.md eis 4). Pure: a plan
// (interiors.js) and its ground height in, world geometry out, in three's frame (x = map x, y = height, z = map y).
//
// The hall of an interior is closed: side and back walls, the ceiling and the floor face inward and have no openings; the front wall
// has the door gap and the windows of the facade (interiorbuild3d.js `opens`). So while the camera is inside the hall, the world outside
// is only seen through those openings: they are the portals of portalcull.js. Anything whose box touches the hall (the interior itself,
// its people, the building round it) is never culled by this, only what lies wholly outside.
// The openings below follow the rules of interiorbuild3d.js (door gap; a window clipped to the hall, at least 0.25 x 0.3 m, not inside
// the door gap); a portal larger than the real opening only keeps more, so the facade plane (v = 0) is used for the whole reveal.
//
// Samen spelen: local per player (his own camera, his own live interior); nothing over the net.
import { toWorld, toLocal } from './interiorframe.js';

const wallTop = (plan) => (plan.layout && plan.layout.upper ? plan.topY : plan.height);

// the openings of the front wall in the door frame: [{ u0, u1, y0, y1 }]
export function frontOpenings(plan) {
  const { hall, door } = plan;
  const Hw = wallTop(plan);
  const out = [];
  if (door && door.w > 0) out.push({ u0: -door.w / 2, u1: door.w / 2, y0: 0, y1: door.h, door: true });
  for (const w of plan.windows || []) {
    const u = w.c - (plan.doorC || 0), a = u - w.w / 2, b = u + w.w / 2;
    if (b < hall.u0 + 0.2 || a > hall.u1 - 0.2) continue;
    const o = { u0: Math.max(hall.u0 + 0.05, a), u1: Math.min(hall.u1 - 0.05, b), y0: Math.max(0.05, w.y0), y1: Math.min(Hw - 0.1, w.y1) };
    if (o.u1 - o.u0 < 0.25 || o.y1 - o.y0 < 0.3) continue;
    if (out.length && out[0].door && o.u0 >= out[0].u0 - 1e-6 && o.u1 <= out[0].u1 + 1e-6 && o.y1 <= out[0].y1 + 1e-6) continue;
    out.push(o);
  }
  return out;
}

// the portals as quads of world points [[x, y, z] x 4], each opening grown by `pad` m on every side (conservative)
export function interiorPortals(plan, ground, pad = 0.05) {
  const f = plan.frame, quads = [];
  for (const o of frontOpenings(plan)) {
    const [ax, az] = toWorld(f, o.u0 - pad, 0), [bx, bz] = toWorld(f, o.u1 + pad, 0);
    const y0 = ground + o.y0 - pad, y1 = ground + o.y1 + pad;
    quads.push([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]]);
  }
  return quads;
}

// the world box round the hall and its front wall, grown by pad: [x0, y0, z0, x1, y1, z1]
export function hallBox(plan, ground, pad = 0.5) {
  const f = plan.frame, h = plan.hall;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [u, v] of [[h.u0, 0], [h.u1, 0], [h.u0, h.v1], [h.u1, h.v1]]) {
    const [x, z] = toWorld(f, u, v);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return [x0 - pad, ground - pad, z0 - pad, x1 + pad, ground + wallTop(plan) + pad, z1 + pad];
}

// is the eye (world, three's frame) inside the closed hall, at least `margin` m from its walls, floor and ceiling?
export function eyeInHall(plan, ground, ex, ey, ez, margin = 0.05) {
  const h = plan.hall;
  const [u, v] = toLocal(plan.frame, ex, ez);
  return u > h.u0 + margin && u < h.u1 - margin && v > h.v0 + margin && v < h.v1 - margin && ey > ground + margin && ey < ground + wallTop(plan) - margin;
}

// Shared geometry of the interior layout: faces, footprints, facade windows and the two role sets. Split off interiorlayout.js so that
// interioraudit.js (which interiorlayout.js calls to clear the zones) does not import it back (no import cycle).
export const FACE = { DOOR: 0, E: 1, BACK: 2, W: 3 }; // the way the front of an item looks: toward the door wall, +u, the back wall, -u
// sizes of the footprint on the floor: face 0/2 look along v (width along u), 1/3 look along u
export const footprint = (it) => (it.face & 1 ? { su: it.d, sv: it.w } : { su: it.w, sv: it.d });
export const rectOf = (it) => { const { su, sv } = footprint(it); return { u0: it.u - su / 2, u1: it.u + su / 2, v0: it.v - sv / 2, v1: it.v + sv / 2 }; };
// unit vector (du, dv) a face looks along
export const faceDir = (face) => [[0, -1], [1, 0], [0, 1], [-1, 0]][face & 3];
// The windows of the facade in the frame of the hall: [{ u0, u1, sill, top, shop }] (plan.windows lie along the facade, doorC is the door on
// it; a window inside the door gap belongs to the door). A shop window starts low and is tall.
export function facadeWindows(hall, door, windows, doorC = 0) {
  const out = [];
  for (const w of windows || []) {
    const u = w.c - doorC, a = Math.max(hall.u0, u - w.w / 2), b = Math.min(hall.u1, u + w.w / 2);
    if (b - a < 0.25) continue;
    if (door && door.w > 0 && a >= -door.w / 2 - 1e-6 && b <= door.w / 2 + 1e-6) continue;
    const sill = Math.max(0, w.y0 || 0);
    out.push({ u0: a, u1: b, sill, top: w.y1, shop: sill < 0.6 && w.y1 - w.y0 > 1.6, v0: hall.v0 });
  }
  return out;
}
// the top of an item above the floor
export const topOf = (it) => (it.y0 !== undefined && !it.solid ? it.y0 + (it.h || 0) : (it.h || 1));
export const STAFF = new Set(['winkelier', 'barman', 'receptionist', 'loketmedewerker', 'baliemedewerker', 'bibliothecaris', 'monteur', 'kapper', 'bakker', 'knipklant', 'agent', 'apotheker']);
export const ESSENTIAL = new Set(['counter', 'bar', 'altar', 'carlift']);

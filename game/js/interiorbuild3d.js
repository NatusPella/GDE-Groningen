// Draws one interior (epic Interieurs, #1150): the shell of the hall (floor, ceiling, walls with the
// doorway and the windows of the facade, lamps) and every item of the layout as a few boxes, merged
// into ONE geometry with three material groups: 0 solid (vertex colours), 1 lamps (emissive, unlit),
// 2 glass (transparent). The door leaf is a second small mesh that swings. Pure of the world: a plan
// and the floor height in, a geometry out, in coordinates relative to the door so nothing loses
// precision far from the origin (the group sits at the door).
//
// Budget (interior_budget_test.mjs): <= 9000 triangles and 3 groups per interior; the geometry is
// built when the player comes near and disposed when he leaves (interiors.js).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, vcMaterial } from './pixelart3d.js';
import { toWorld } from './interiorframe.js';
import { ITEM_TYPES, footprint, FACE, facadeWindows } from './interiorlayout.js';
import { dressLayout } from './interiordressing.js';
import { hash2 } from './rng.js';

export const G_SOLID = 0, G_LAMP = 1, G_GLASS = 2;
export const MAX_TRIANGLES = 12000;

export const solidMaterial = vcMaterial({ side: THREE.DoubleSide, emissive: 0x3a352c, emissiveIntensity: 1 });
export const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
export const glassMaterial = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
for (const m of [solidMaterial, lampMaterial, glassMaterial]) m.userData.shared = true;
// warm-up (scene3d.js queueWarmupObject, INTERIEUR-PERFORMANCE eis 3): the programs of every interior compile at load, so walking into the
// first building links no new shader. The door leaf uses solidMaterial too (one program less).
export function buildInteriorWarmup() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.1, 0.1);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count * 3).fill(1), 3));
  for (const m of [solidMaterial, lampMaterial, glassMaterial]) g.add(new THREE.Mesh(geo, m));
  return g;
}

const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f)), g = Math.min(255, Math.round(((hex >> 8) & 255) * f)), b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};
const WOOD = 0x8a6440, WOOD_D = 0x5a3d26, WOOD_L = 0xb8956a, STEEL = 0x8e949a, DARK = 0x2c2f33, WHITE = 0xece8de, GLASSC = 0xcfe6f2;
const PRODUCTS = [0xd8423a, 0xf2c24a, 0x4f9a52, 0xf2efe6, 0x3a6ad8, 0xd88a3a, 0x8a4fb0];

// ---------------------------------------------------------------------------------------------------------

// Baked warm light (#1554, 'flets en lelijk'): the hall has no real lights, so the lamps are baked into the vertex colours of the solid group:
// a warm tint overall, and a pool of brighter, warmer light around every lamp (a smooth falloff), so a room has light and shade and not one flat
// colour. Costs nothing at run time (the colours are in the geometry already). strength 0 switches it off (the contact sheet compares).
export const WARM = [1.06, 0.99, 0.87], AMBIENT = 0.88, POOL_GAIN = 0.34, POOL_R = 5.2;
export function bakeWarmLight(group, lamps, strength = 1, from = 0, to = Infinity) {
  if (!group || !group.p || !strength) return;
  const p = group.p, c = group.c, n = Math.min(to, p.length / 3);
  for (let i = from; i < n; i++) {
    let pool = 0;
    for (const L of lamps) {
      const dx = p[i * 3] - L[0], dy = p[i * 3 + 1] - L[1], dz = p[i * 3 + 2] - L[2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= POOL_R * POOL_R) continue;
      const d = Math.sqrt(d2);
      { const t = 1 - d / POOL_R; pool += t * t; }
    }
    const k = AMBIENT + POOL_GAIN * Math.min(1, pool);
    for (let a = 0; a < 3; a++) {
      const w = 1 + (WARM[a] - 1) * strength * (0.6 + 0.4 * Math.min(1, pool));
      c[i * 3 + a] = Math.min(1, c[i * 3 + a] * (1 + (k - 1) * strength) * w);
    }
  }
}

// The whole interior in one call (tests, a scene that needs the room now): the steps below without a pause.
export function buildInteriorGeometry(plan, baseY, origin, opts = {}) {
  const it = buildInteriorGeometrySteps(plan, baseY, origin, { ...opts, sliceMs: Infinity });
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

// INTERIEUR-PERFORMANCE (docs/INTERIEUR-PERFORMANCE.md, eis 2): the same build as a generator that pauses (yield) whenever it has worked
// opts.sliceMs since the last pause, so the frame slicer (workers/mainslices.js) spreads one interior over frames instead of one spike.
// A unit is never cut: the longest unit is sliceMs plus one wall, one item or one block of the light bake (BAKE_CHUNK vertices).
export const BAKE_CHUNK = 3000;
export function* buildInteriorGeometrySteps(plan, baseY, origin, opts = {}) {
  const sliceMs = Number.isFinite(opts.sliceMs) ? opts.sliceMs : Infinity;
  const clock = opts.now || (() => performance.now());
  let lastPause = sliceMs < Infinity ? clock() : 0;
  const due = () => sliceMs < Infinity && clock() - lastPause >= sliceMs;
  const paused = () => { lastPause = sliceMs < Infinity ? clock() : 0; };
  const { frame, hall, layout, door } = plan;
  const H = plan.height;
  const up = layout.upper || null, st = plan.stairs || null;
  const Hw = up ? plan.topY : H; // the walls go up to the ceiling of the highest floor
  let yOff = 0;
  const lampPts = []; // where the lamps hang, for the baked warm light below
  let dressed = 0; // boxes of set dressing
  const dressQueue = []; // the floors to dress, after all the furniture and the stair (so the dressing gets what is left of MAX_TRIANGLES)
  const B = new GeoBuilder(3);
  const pal = layout.palette;
  const P = (u, v, y) => { const [x, z] = toWorld(frame, u, v); return [x - origin.x, baseY + yOff + y, z - origin.y]; };
  const du = [frame.tx, 0, frame.ty], dv = [-frame.nx, 0, -frame.ny];
  const neg = (a) => [-a[0], -a[1], -a[2]];
  const UP = [0, 1, 0], DOWN = [0, -1, 0];
  const q = (a, b, c, d, out, color, grp = G_SOLID) => B.quadOut(a, b, c, d, out, color, grp);

  // axis-aligned box in the door frame; faces: top, +u, -u, +v, -v (no bottom)
  const box = (u0, u1, v0, v1, y0, y1, color, grp = G_SOLID, lite = false) => {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4 || y1 - y0 < 1e-4) return;
    q(P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), UP, color, grp);
    q(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), neg(dv), color, grp);
    if (lite) return;
    q(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), dv, shade(color, 0.92), grp);
    q(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), du, shade(color, 0.85), grp);
    q(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), neg(du), shade(color, 0.85), grp);
  };
  // a wall quad at fixed v (runs along u), facing +v (side = 1) or -v (side = -1)
  const wallAtV = (v, ua, ub, y0, y1, side, color, grp = G_SOLID) => { if (ub - ua > 1e-4 && y1 - y0 > 1e-4) q(P(ua, v, y0), P(ub, v, y0), P(ub, v, y1), P(ua, v, y1), side > 0 ? dv : neg(dv), color, grp); };
  const wallAtU = (u, va, vb, y0, y1, side, color, grp = G_SOLID) => { if (vb - va > 1e-4 && y1 - y0 > 1e-4) q(P(u, va, y0), P(u, vb, y0), P(u, vb, y1), P(u, va, y1), side > 0 ? du : neg(du), color, grp); };

  // --- floor, ceiling --------------------------------------------------------------------------------------
  const floorY = 0.02;
  const tile = pal.floorPattern === 1 ? 1.0 : pal.floorPattern === 2 ? 1.25 : 0;
  const fl = pal.floor;
  if (tile) {
    let ti = 0;
    for (let u = hall.u0; u < hall.u1 - 1e-6; u += tile, ti++) {
      let tk = 0;
      for (let v = hall.v0; v < hall.v1 - 1e-6; v += tile, tk++) {
        const u1 = Math.min(hall.u1, u + tile), v1 = Math.min(hall.v1, v + tile);
        q(P(u, v, floorY), P(u1, v, floorY), P(u1, v1, floorY), P(u, v1, floorY), UP, (ti + tk) % 2 ? shade(fl, 0.82) : fl);
      }
    }
  } else if (plan.kind === 'woning' || plan.kind === 'horeca' || plan.kind === 'bibliotheek') {
    // boards: wide strips in two shades along u
    let i = 0;
    for (let v = hall.v0; v < hall.v1 - 1e-6; v += 0.8, i++) q(P(hall.u0, v, floorY), P(hall.u1, v, floorY), P(hall.u1, Math.min(hall.v1, v + 0.8), floorY), P(hall.u0, Math.min(hall.v1, v + 0.8), floorY), UP, shade(fl, i % 2 ? 0.93 : 1.0));
  } else {
    q(P(hall.u0, hall.v0, floorY), P(hall.u1, hall.v0, floorY), P(hall.u1, hall.v1, floorY), P(hall.u0, hall.v1, floorY), UP, fl);
  }
  // the doorway: floor through the facade, a threshold strip (a floor of a flat has no door in the facade: door.w 0, interiorflat.js)
  if (door.w > 0) {
    q(P(-door.w / 2, 0, floorY), P(door.w / 2, 0, floorY), P(door.w / 2, hall.v0, floorY), P(-door.w / 2, hall.v0, floorY), UP, shade(fl, 0.9));
    box(-door.w / 2, door.w / 2, 0.08, 0.2, 0, 0.045, 0x9a9a98);
  }
  const flatQuad = (u0, u1, v0, v1, y, out, c) => { if (u1 - u0 > 1e-4 && v1 - v0 > 1e-4) q(P(u0, v0, y), P(u1, v0, y), P(u1, v1, y), P(u0, v1, y), out, c); };
  if (st) {
    // the first-floor ceiling is the slab under the second floor, with the stairwell cut out of it
    const hole = { u0: st.u0, u1: st.u1, v0: st.vBot, v1: st.vRamp };
    for (const [y, out, c] of [[H, DOWN, pal.ceil], [plan.floorH, UP, shade(pal.floor, 0.9)]]) {
      flatQuad(hall.u0, hall.u1, hall.v0, hole.v0, y, out, c);
      flatQuad(hall.u0, hall.u1, hole.v1, hall.v1, y, out, c);
      flatQuad(hall.u0, hole.u0, hole.v0, hole.v1, y, out, c);
      flatQuad(hole.u1, hall.u1, hole.v0, hole.v1, y, out, c);
    }
    // the edge of the hole, from the slab down to the ceiling
    wallAtV(hole.v0, hole.u0, hole.u1, H, plan.floorH, 1, shade(wallC0(), 0.8));
    wallAtV(hole.v1, hole.u0, hole.u1, H, plan.floorH, -1, shade(wallC0(), 0.8));
    wallAtU(st.inner, hole.v0, hole.v1, H, plan.floorH, st.side === 'left' ? 1 : -1, shade(wallC0(), 0.8));
  } else flatQuad(hall.u0, hall.u1, hall.v0, hall.v1, H, DOWN, pal.ceil);
  function wallC0() { return pal.wall; }

  // --- walls -----------------------------------------------------------------------------------------------
  const wallC = pal.wall, skirt = shade(pal.wall, 0.62), wain = plan.kind === 'woning' || plan.kind === 'horeca' ? shade(pal.wall, 0.8) : null;
  const wainH = 1.0;
  // side and back walls, inward faces; a skirting board
  const solidWallV = (u, side) => {
    wallAtU(u, hall.v0, hall.v1, 0, 0.12, side, skirt);
    if (wain) { wallAtU(u, hall.v0, hall.v1, 0.12, wainH, side, wain); wallAtU(u, hall.v0, hall.v1, wainH, Hw, side, wallC); } else wallAtU(u, hall.v0, hall.v1, 0.12, Hw, side, wallC);
  };
  solidWallV(hall.u0, 1); solidWallV(hall.u1, -1);
  const backWall = () => {
    wallAtV(hall.v1, hall.u0, hall.u1, 0, 0.12, -1, skirt);
    if (wain) { wallAtV(hall.v1, hall.u0, hall.u1, 0.12, wainH, -1, wain); wallAtV(hall.v1, hall.u0, hall.u1, wainH, Hw, -1, wallC); } else wallAtV(hall.v1, hall.u0, hall.u1, 0.12, Hw, -1, wallC);
  };
  backWall();
  // a ceiling cornice round the hall (a strip a little lighter than the wall: the room gets an edge instead of meeting its ceiling in one flat line)
  if (!st && plan.kind !== 'garage') {
    const cc = shade(pal.ceil, 0.97), ch = 0.09, cd = 0.07;
    box(hall.u0, hall.u0 + cd, hall.v0, hall.v1, H - ch, H, cc); box(hall.u1 - cd, hall.u1, hall.v0, hall.v1, H - ch, H, cc);
    box(hall.u0 + cd, hall.u1 - cd, hall.v1 - cd, hall.v1, H - ch, H, cc); box(hall.u0 + cd, hall.u1 - cd, hall.v0, hall.v0 + cd, H - ch, H, cc);
  }

  // the front wall with its openings (door gap, the windows of the facade)
  const opens = door.w > 0 ? [{ u0: -door.w / 2, u1: door.w / 2, y0: 0, y1: door.h, door: true }] : [];
  for (const w of plan.windows || []) {
    const u = w.c - plan.doorC, a = u - w.w / 2, b = u + w.w / 2;
    if (b < hall.u0 + 0.2 || a > hall.u1 - 0.2) continue;
    const o = { u0: Math.max(hall.u0 + 0.05, a), u1: Math.min(hall.u1 - 0.05, b), y0: Math.max(0.05, w.y0), y1: Math.min(Hw - 0.1, w.y1) };
    if (o.u1 - o.u0 < 0.25 || o.y1 - o.y0 < 0.3) continue;
    if (opens.length && opens[0].door && o.u0 >= opens[0].u0 - 1e-6 && o.u1 <= opens[0].u1 + 1e-6 && o.y1 <= opens[0].y1 + 1e-6) continue; // inside the door gap
    opens.push(o);
  }
  const cuts = [...new Set([hall.u0, hall.u1, ...opens.flatMap((o) => [o.u0, o.u1])])].filter((u) => u >= hall.u0 - 1e-9 && u <= hall.u1 + 1e-9).sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const ua = cuts[i], ub = cuts[i + 1];
    if (ub - ua < 1e-4) continue;
    const mid = (ua + ub) / 2;
    const here = opens.filter((o) => mid > o.u0 && mid < o.u1).map((o) => [o.y0, o.y1]).sort((a, b) => a[0] - b[0]);
    let y = 0;
    for (const [a, b] of here) { if (a > y) addFront(ua, ub, y, a); y = Math.max(y, b); }
    if (y < Hw) addFront(ua, ub, y, Hw);
  }
  function addFront(ua, ub, y0, y1) {
    // skirting at the foot, the wall colour above
    const sk = Math.min(y1, 0.12);
    if (y0 < sk) wallAtV(hall.v0, ua, ub, y0, sk, 1, skirt);
    const base = Math.max(y0, 0.12);
    if (y1 > base) wallAtV(hall.v0, ua, ub, base, y1, 1, wallC);
  }
  // reveals: the wall is 0.3 m thick between the facade and the hall
  for (const o of opens) {
    const c = o.door ? shade(wallC, 0.9) : shade(wallC, 0.95);
    wallAtU(o.u0, 0, hall.v0, o.y0, o.y1, 1, c);
    wallAtU(o.u1, 0, hall.v0, o.y0, o.y1, -1, c);
    q(P(o.u0, 0, o.y1), P(o.u1, 0, o.y1), P(o.u1, hall.v0, o.y1), P(o.u0, hall.v0, o.y1), DOWN, shade(wallC, 0.85));
    if (!o.door) {
      q(P(o.u0, 0, o.y0), P(o.u1, 0, o.y0), P(o.u1, hall.v0, o.y0), P(o.u0, hall.v0, o.y0), UP, shade(wallC, 1.0)); // the sill
      // the window seen from inside: a white sill board and trim, and in a home or a cafe curtains in the accent colour, so a window is a window
      const dep = 0.03;
      box(o.u0 - 0.05, o.u1 + 0.05, hall.v0, hall.v0 + 0.08, o.y0 - 0.035, o.y0, WHITE);
      box(o.u0 - 0.04, o.u0, hall.v0, hall.v0 + dep, o.y0, o.y1 + 0.04, WHITE);
      box(o.u1, o.u1 + 0.04, hall.v0, hall.v0 + dep, o.y0, o.y1 + 0.04, WHITE);
      box(o.u0 - 0.04, o.u1 + 0.04, hall.v0, hall.v0 + dep, o.y1, o.y1 + 0.04, WHITE);
      if ((plan.kind === 'woning' || plan.sub === 'cafe') && o.u1 - o.u0 > 0.7) {
        const cw = Math.min(0.32, (o.u1 - o.u0) * 0.2), cy0 = Math.max(0.5, o.y0 - 0.45), cy1 = Math.min(Hw - 0.1, o.y1 + 0.2), cc = shade(pal.accent, 1.0);
        box(o.u0 - 0.04, o.u0 - 0.04 + cw, hall.v0 + 0.03, hall.v0 + 0.07, cy0, cy1, cc);
        box(o.u1 + 0.04 - cw, o.u1 + 0.04, hall.v0 + 0.03, hall.v0 + 0.07, cy0, cy1, cc);
        box(o.u0 - 0.06, o.u1 + 0.06, hall.v0 + 0.03, hall.v0 + 0.06, cy1, cy1 + 0.03, DARK); // the rail
      }
    } else {
      // the architrave (kozijn) of the door seen from inside: two jambs and a lintel board, proud of the wall; the leaf swings in front of the opening
      const tc = plan.shop ? (plan.frameColor ?? DARK) : WHITE, w2 = 0.08, dep = 0.03;
      box(o.u0 - w2, o.u0, hall.v0, hall.v0 + dep, 0, o.y1 + w2, tc);
      box(o.u1, o.u1 + w2, hall.v0, hall.v0 + dep, 0, o.y1 + w2, tc);
      box(o.u0, o.u1, hall.v0, hall.v0 + dep, o.y1, o.y1 + w2, tc);
    }
  }

  if (due()) { yield 'schil'; paused(); }
  // --- partitions, lamps, items and rails, per floor -------------------------------------------------------
  const drawLevel = function* (lay, off, hh) {
    yOff = off;
    for (const w of lay.walls) box(w.u0, w.u1, w.v0, w.v1, 0, w.h, shade(wallC, 0.97));
    for (const o of lay.openings) {
      // a lintel over the doorway of a partition
      if (o.axis === 'u') box(o.u - o.w / 2, o.u + o.w / 2, o.v - 0.06, o.v + 0.06, o.h, hh, shade(wallC, 0.97));
      else box(o.u - 0.06, o.u + 0.06, o.v - o.w / 2, o.v + o.w / 2, o.h, hh, shade(wallC, 0.97));
    }
    const lm = pal.lamp || { color: 0xfff1d6, pendant: false };
    for (const [u, v] of lay.lamps) {
      lampPts.push(P(u, v, hh - 0.35));
      if (lm.pendant) {
        // a hanging lamp: a cord and a shade that glows
        box(u - 0.01, u + 0.01, v - 0.01, v + 0.01, hh - 0.55, hh - 0.01, 0x2c2f33, G_SOLID, true);
        box(u - 0.25, u + 0.25, v - 0.25, v + 0.25, hh - 0.7, hh - 0.52, shade(lm.color, 0.9), G_LAMP, true);
      } else box(u - 0.45, u + 0.45, v - 0.2, v + 0.2, hh - 0.05, hh - 0.01, lm.color, G_LAMP, true);
    }
    for (let k = 0; k < lay.items.length; k++) {
      drawItem(lay.items[k], k);
      if (due()) { yield 'meubels'; paused(); }
    }
    dressQueue.push({ lay, off });
    if (lay === up) for (const r of lay.rails || []) box(r.u0, r.u1, r.v0, r.v1, 0, r.h, WOOD_D);
    yOff = 0;
  };
  yield* drawLevel(layout, 0, H);
  if (up) {
    flatQuad(hall.u0, hall.u1, hall.v0, hall.v1, plan.topY, DOWN, pal.ceil);
    yield* drawLevel(up, plan.floorH, plan.height2);
    // the stair: steps from the ground floor to the landing, and a handrail on the inner side
    const rampL = st.vRamp - st.vBot;
    for (let i = 0; i < st.n; i++) box(st.u0, st.u1, st.vBot + i * rampL / st.n, st.vBot + (i + 1) * rampL / st.n, 0, (i + 1) * st.rise / st.n, i % 2 ? WOOD : WOOD_L);
    const rx = st.inner;
    q(P(rx - 0.025, st.vBot, 0.9), P(rx + 0.025, st.vBot, 0.9), P(rx + 0.025, st.vRamp, st.rise + 0.9), P(rx - 0.025, st.vRamp, st.rise + 0.9), UP, WOOD_D);
    for (let i = 0; i <= 4; i++) { const v = st.vBot + 0.1 + i * (rampL - 0.2) / 4; box(rx - 0.03, rx + 0.03, v - 0.03, v + 0.03, st.rise * (v - st.vBot) / rampL, st.rise * (v - st.vBot) / rampL + 0.9, WOOD_D, G_SOLID, true); }
  }

  // 19-12: the set dressing (interiordressing.js), in the same geometry: plates, cushions, pans, a till, pots on the sills. Last, within
  // MAX_TRIANGLES (a box is 10 triangles): the furniture, the shell and the stair always go first, the floors share what is left.
  for (let i = 0; i < dressQueue.length; i++) {
    const { lay, off } = dressQueue[i];
    yOff = off;
    const room = Math.max(0, Math.floor((MAX_TRIANGLES * 0.98 - B.triangleCount) / 10 / (dressQueue.length - i)));
    const dress = dressLayout(lay, { kind: plan.kind, sub: plan.sub, seed: (plan.seed ^ (lay === up ? 0x2f1 : 0)) >>> 0, era: plan.era || 0, detail: opts.detail, wins: lay === up ? null : facadeWindows(hall, door, plan.windows, plan.doorC), max: room });
    for (const d of dress) box(d.u0, d.u1, d.v0, d.v1, d.y0, d.y1, d.color, d.grp, d.grp === G_LAMP);
    dressed += dress.length;
    yOff = 0;
    if (due()) { yield 'aankleding'; paused(); }
  }

  function drawItem(it, k) {
    const fn = DRAW[it.type];
    if (!fn) return;
    const fp = footprint(it);
    // item-local (a across the front, c toward the front, y up) -> hall frame by the face
    const f = it.face & 3;
    const map = (a, c) => (f === FACE.DOOR ? [it.u + a, it.v - c] : f === FACE.E ? [it.u + c, it.v + a] : f === FACE.BACK ? [it.u - a, it.v + c] : [it.u - c, it.v - a]);
    const bx = (a0, a1, c0, c1, y0, y1, color, grp = G_SOLID, lite = false) => {
      const [pu0, pv0] = map(a0, c0), [pu1, pv1] = map(a1, c1);
      // "front" is +c: lite boxes draw the face toward the front; map keeps it a face of the aligned box
      const u0 = Math.min(pu0, pu1), u1 = Math.max(pu0, pu1), v0 = Math.min(pv0, pv1), v1 = Math.max(pv0, pv1);
      if (lite) liteBox(u0, u1, v0, v1, y0, y1, color, grp, f);
      else box(u0, u1, v0, v1, y0, y1, color, grp);
    };
    const r = (n) => hash2(it.u * 7.3 + n + k * 1.7, it.v * 3.1 + n * 2.9);
    fn({ bx, it, w: it.w, d: it.d, h: it.h, r, shade, fp, color: it.color ?? pal.accent, pal });
  }
  // a lite box shows only its top and the face that looks toward the item front (f = face of the item)
  function liteBox(u0, u1, v0, v1, y0, y1, color, grp, f) {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4 || y1 - y0 < 1e-4) return;
    q(P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), UP, color, grp);
    if (f === FACE.DOOR) q(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), neg(dv), shade(color, 0.9), grp);
    else if (f === FACE.BACK) q(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), dv, shade(color, 0.9), grp);
    else if (f === FACE.E) q(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), du, shade(color, 0.9), grp);
    else q(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), neg(du), shade(color, 0.9), grp);
  }

  const solid = B.groups[G_SOLID], nv = solid.p.length / 3;
  for (let from = 0; from < nv; from += BAKE_CHUNK) {
    if (due()) { yield 'licht'; paused(); }
    bakeWarmLight(solid, lampPts, opts.warm ?? 1, from, from + BAKE_CHUNK);
  }
  if (due()) { yield 'licht'; paused(); }
  const geometry = B.build();
  return { geometry, triangles: B.triangleCount, plan, dressed };
}

// ---------------------------------------------------------------------------------------------------------
// The items. Each draws in item-local axes: a across the front (-w/2..w/2), c toward the front
// (-d/2 back .. +d/2 front), y up. `lite` boxes only show their top and front (goods on shelves).

const goods = (x, n, a0, a1, c0, c1, y0, y1, colors) => {
  const w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) x.bx(a0 + i * w + 0.02, a0 + (i + 1) * w - 0.02, c0, c1, y0, y0 + (y1 - y0) * (0.7 + 0.3 * x.r(i + y0 * 5)), colors[Math.floor(x.r(i * 3 + y0) * colors.length)], G_SOLID, true);
};

const DRAW = {
  shelf(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, -c + 0.04, 0, h, WOOD_D);
    x.bx(-a, -a + 0.04, -c, c, 0, h, WOOD_D); x.bx(a - 0.04, a, -c, c, 0, h, WOOD_D);
    const levels = Math.max(2, Math.min(5, Math.round(h / 0.4)));
    const pal = [x.color, x.shade(x.color, 1.25), ...PRODUCTS];
    for (let i = 0; i < levels; i++) {
      const y = 0.15 + i * ((h - 0.2) / levels);
      x.bx(-a, a, -c, c, y, y + 0.03, WOOD_L);
      goods(x, 4, -a + 0.05, a - 0.05, -c + 0.05, c - 0.04, y + 0.03, y + 0.03 + Math.min(0.3, (h - 0.2) / levels - 0.06), pal);
    }
  },
  gondola(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0, h * 0.55, x.shade(x.color, 0.4));
    x.bx(-a, a, -c, c, h * 0.55, h * 0.6, WHITE);
    goods(x, Math.max(3, Math.round(w / 0.3)), -a + 0.04, a - 0.04, -c + 0.05, c - 0.05, h * 0.6, h * 0.6 + 0.25, [x.color, ...PRODUCTS]);
  },
  counter(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0, h - 0.05, x.color);
    x.bx(-a - 0.03, a + 0.03, -c - 0.03, c + 0.06, h - 0.05, h, WHITE);
    if (x.it.glass) x.bx(-a + 0.05, a - 0.05, 0, c - 0.02, h, h + 0.35, GLASSC, G_GLASS);
    x.bx(-0.25, 0.25, -c + 0.05, -c + 0.35, h, h + 0.22, DARK); // the till
    x.bx(-0.2, 0.2, -c + 0.07, -c + 0.09, h + 0.05, h + 0.2, 0x4aa8d8, G_LAMP);
  },
  bar(x) { DRAW.counter({ ...x, it: { ...x.it, glass: false } }); x.bx(-x.w / 2, x.w / 2, x.d / 2 + 0.02, x.d / 2 + 0.07, 0.2, 0.26, STEEL); },
  fridge(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c - 0.05, 0, h, x.color);
    x.bx(-a + 0.04, a - 0.04, c - 0.05, c - 0.03, 0.1, h - 0.1, GLASSC, G_GLASS);
    const n = Math.max(2, Math.round(h / 0.45));
    for (let i = 0; i < n; i++) goods(x, 4, -a + 0.06, a - 0.06, -c + 0.05, c - 0.08, 0.15 + i * (h - 0.3) / n, 0.15 + i * (h - 0.3) / n + 0.25, PRODUCTS);
    x.bx(-a, a, c - 0.06, c - 0.02, h - 0.05, h, 0xe8f4ff, G_LAMP);
  },
  rack(x) {
    const { w, h } = x, a = w / 2;
    x.bx(-a, -a + 0.04, -0.03, 0.03, 0, h, STEEL); x.bx(a - 0.04, a, -0.03, 0.03, 0, h, STEEL);
    x.bx(-a, a, -0.025, 0.025, h - 0.1, h - 0.06, STEEL);
    const n = Math.max(3, Math.round(w / 0.16));
    for (let i = 0; i < n; i++) x.bx(-a + 0.06 + i * ((w - 0.12) / n), -a + 0.06 + (i + 0.75) * ((w - 0.12) / n), -0.12, 0.12, h - 0.7, h - 0.12, PRODUCTS[Math.floor(x.r(i) * PRODUCTS.length)], G_SOLID, true);
  },
  cabin(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, -c + 0.05, 0, h, WOOD_L); x.bx(-a, -a + 0.05, -c, c, 0, h, WOOD_L); x.bx(a - 0.05, a, -c, c, 0, h, WOOD_L);
    x.bx(-a + 0.05, a - 0.05, c - 0.06, c - 0.02, 0.1, h - 0.1, x.color); // the curtain
    x.bx(-a, a, -c, c, h - 0.03, h, WOOD_L);
  },
  mirror(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, x.it.y0 ?? 0.2, (x.it.y0 ?? 0.2) + x.h, 0xcfe0e8, G_GLASS); x.bx(-x.w / 2 - 0.03, x.w / 2 + 0.03, -x.d / 2, -x.d / 2 + 0.02, (x.it.y0 ?? 0.2) - 0.03, (x.it.y0 ?? 0.2) + x.h + 0.03, DARK); },
  barber_chair(x) {
    x.bx(-0.3, 0.3, -0.3, 0.3, 0, 0.08, STEEL); x.bx(-0.06, 0.06, -0.06, 0.06, 0.08, 0.45, STEEL);
    x.bx(-0.3, 0.3, -0.3, 0.3, 0.45, 0.58, 0x2a2a2e); x.bx(-0.3, 0.3, -0.34, -0.22, 0.58, 1.05, 0x2a2a2e);
    x.bx(-0.25, 0.25, 0.28, 0.4, 0.1, 0.18, STEEL);
  },
  sink(x) { x.bx(-0.3, 0.3, -0.25, 0.25, 0, 0.85, WHITE); x.bx(-0.22, 0.22, -0.18, 0.18, 0.85, 0.9, 0xb8c4cc); x.bx(-0.02, 0.02, -0.22, -0.18, 0.9, 1.1, STEEL); },
  bench(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, h - 0.06, h, WOOD); x.bx(-a + 0.06, -a + 0.14, -c + 0.04, c - 0.04, 0, h - 0.06, WOOD_D); x.bx(a - 0.14, a - 0.06, -c + 0.04, c - 0.04, 0, h - 0.06, WOOD_D);
  },
  bike(x) {
    const { w } = x, a = w / 2;
    x.bx(-a, -a + 0.05, -0.04, 0.04, 0.05, 0.75, DARK); x.bx(a - 0.05, a, -0.04, 0.04, 0.05, 0.75, DARK);
    x.bx(-a + 0.35, a - 0.35, -0.03, 0.03, 0.4, 0.46, x.color); x.bx(-a + 0.35, -a + 0.4, -0.03, 0.03, 0.4, 0.95, x.color);
    x.bx(a - 0.5, a - 0.2, -0.05, 0.05, 0.9, 0.95, DARK);
  },
  workbench(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, h - 0.05, h, WOOD_L); x.bx(-a + 0.05, -a + 0.12, -c + 0.05, c - 0.05, 0, h - 0.05, STEEL); x.bx(a - 0.12, a - 0.05, -c + 0.05, c - 0.05, 0, h - 0.05, STEEL);
    x.bx(-a + 0.12, a - 0.12, -c + 0.05, c - 0.05, 0.25, 0.3, WOOD_D);
    x.bx(-0.3, 0.1, -0.1, 0.1, h, h + 0.12, 0xc2423a, G_SOLID, true);
  },
  bucket(x) {
    x.bx(-0.2, 0.2, -0.2, 0.2, 0, 0.4, 0x6f7a80);
    for (let i = 0; i < 5; i++) x.bx(-0.18 + i * 0.07, -0.18 + i * 0.07 + 0.1, -0.12 + (i % 2) * 0.14, -0.02 + (i % 2) * 0.14, 0.4, 0.4 + 0.25 + (i % 3) * 0.08, x.color, G_SOLID, true);
  },
  tvwall(x) {
    const n = Math.max(1, Math.round(x.w / 0.7));
    for (let i = 0; i < n; i++) { const a0 = -x.w / 2 + i * (x.w / n); x.bx(a0 + 0.04, a0 + x.w / n - 0.04, -x.d / 2, -x.d / 2 + 0.06, x.it.y0 ?? 1.5, (x.it.y0 ?? 1.5) + 0.55, DARK); x.bx(a0 + 0.08, a0 + x.w / n - 0.08, -x.d / 2 + 0.06, -x.d / 2 + 0.065, (x.it.y0 ?? 1.5) + 0.04, (x.it.y0 ?? 1.5) + 0.51, [0x3a6ad8, 0x35d0f0, 0xf0f4ff, 0xf08a3a][i % 4], G_LAMP); }
  },
  showcase(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0, 0.7, x.color); x.bx(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0.7, h, GLASSC, G_GLASS);
    goods(x, 4, -a + 0.06, a - 0.06, -c + 0.08, c - 0.08, 0.7, 0.9, PRODUCTS);
  },
  cabinet(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, x.color === 0x2e9a5a ? x.color : WOOD); x.bx(-0.01, 0.01, x.d / 2, x.d / 2 + 0.01, 0.05, x.h - 0.05, WOOD_D); },
  table(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, h - 0.05, h, WOOD_L);
    x.bx(-a + 0.05, -a + 0.1, -c + 0.05, -c + 0.1, 0, h - 0.05, WOOD_D); x.bx(a - 0.1, a - 0.05, c - 0.1, c - 0.05, 0, h - 0.05, WOOD_D);
    x.bx(a - 0.1, a - 0.05, -c + 0.05, -c + 0.1, 0, h - 0.05, WOOD_D); x.bx(-a + 0.05, -a + 0.1, c - 0.1, c - 0.05, 0, h - 0.05, WOOD_D);
  },
  chair(x) {
    const { w, d } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0.42, 0.47, WOOD); x.bx(-a, a, -c, -c + 0.05, 0.47, 0.9, WOOD); x.bx(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0, 0.42, WOOD_D);
  },
  stool(x) { x.bx(-0.18, 0.18, -0.18, 0.18, 0.6, 0.66, 0x8a2a2a); x.bx(-0.04, 0.04, -0.04, 0.04, 0, 0.6, STEEL); },
  plant(x) { x.bx(-0.25, 0.25, -0.25, 0.25, 0, 0.4, 0xa8693a); x.bx(-0.3, 0.3, -0.3, 0.3, 0.4, 0.9, 0x4f8f4a); x.bx(-0.2, 0.2, -0.2, 0.2, 0.9, 1.2, 0x5fa05a); },
  crate(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, 0.3, WOOD); x.bx(-x.w / 2 + 0.03, x.w / 2 - 0.03, -x.d / 2 + 0.03, x.d / 2 - 0.03, 0.3, 0.42, x.color, G_SOLID, true); },
  poster(x) { const y0 = x.it.y0 ?? 1.5; x.bx(-x.w / 2, x.w / 2, -x.d / 2, -x.d / 2 + 0.03, y0, y0 + x.h, x.color); x.bx(-x.w / 2 + 0.08, x.w / 2 - 0.08, -x.d / 2 + 0.03, -x.d / 2 + 0.035, y0 + 0.08, y0 + x.h - 0.08, x.shade(x.color, 0.7)); },
  desk(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, h - 0.04, h, WOOD_L); x.bx(-a, -a + 0.04, -c, c, 0, h - 0.04, STEEL); x.bx(a - 0.04, a, -c, c, 0, h - 0.04, STEEL);
    x.bx(-0.2, 0.2, -c + 0.1, -c + 0.14, h, h + 0.3, DARK); x.bx(-0.17, 0.17, -c + 0.14, -c + 0.145, h + 0.03, h + 0.27, 0x7ab8f0, G_LAMP);
    x.bx(-0.18, 0.18, 0, 0.18, h, h + 0.02, 0x3a3c3e);
  },
  sofa(x) {
    const { w, d } = x, a = w / 2, c = d / 2, col = x.color;
    x.bx(-a, a, -c, c, 0.05, 0.4, col); x.bx(-a, a, -c, -c + 0.22, 0.4, 0.85, x.shade(col, 0.9));
    x.bx(-a, -a + 0.15, -c, c, 0.4, 0.62, x.shade(col, 0.8)); x.bx(a - 0.15, a, -c, c, 0.4, 0.62, x.shade(col, 0.8));
  },
  tv(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, 0.42, WOOD_D); x.bx(-0.45, 0.45, -0.05, 0.03, 0.45, 0.95, DARK); x.bx(-0.4, 0.4, 0.03, 0.035, 0.5, 0.9, 0x2a3a5a, G_LAMP); },
  bed(x) {
    const { w, d } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0, 0.3, WOOD_D); x.bx(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0.3, 0.5, x.color);
    x.bx(-a, a, -c, -c + 0.08, 0.3, 0.95, WOOD_D); x.bx(-a + 0.1, a - 0.1, -c + 0.12, -c + 0.4, 0.5, 0.62, WHITE);
  },
  wardrobe(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, WOOD); x.bx(-0.01, 0.01, x.d / 2, x.d / 2 + 0.01, 0.05, x.h - 0.05, WOOD_D); },
  kitchen(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c, 0, h - 0.04, x.color); x.bx(-a - 0.01, a + 0.01, -c, c + 0.03, h - 0.04, h, 0x5a5e62);
    if (x.r(1) < 0.4) for (const [p, s] of [[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.12], [0.18, 0.12]]) x.bx(p - 0.07, p + 0.07, s - 0.05, s + 0.05, h, h + 0.01, DARK);
  },
  rug(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0.02, 0.035, x.color); },
  floorlamp(x) { x.bx(-0.02, 0.02, -0.02, 0.02, 0, 1.5, DARK); x.bx(-0.15, 0.15, -0.15, 0.15, 1.5, 1.8, 0xffe6b0, G_LAMP); },
  pew(x) {
    const { w, d } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c + 0.1, c, 0.4, 0.46, WOOD_D); x.bx(-a, a, -c, -c + 0.07, 0.46, 0.95, WOOD_D);
    x.bx(-a, -a + 0.06, -c, c, 0, 0.95, WOOD_D); x.bx(a - 0.06, a, -c, c, 0, 0.95, WOOD_D);
  },
  altar(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, 1.0, 0xe6dfcf); x.bx(-x.w / 2 - 0.05, x.w / 2 + 0.05, -x.d / 2 - 0.05, x.d / 2 + 0.05, 1.0, 1.06, 0xf4efe2); x.bx(-0.04, 0.04, -0.05, 0.05, 1.06, 1.7, 0xc9a04a); x.bx(-0.22, 0.22, -0.05, 0.05, 1.45, 1.51, 0xc9a04a); },
  pulpit(x) { x.bx(-0.3, 0.3, -0.3, 0.3, 0, 1.6, WOOD_D); x.bx(-0.5, 0.5, -0.5, 0.5, 1.6, 1.72, WOOD); x.bx(-0.5, 0.5, -0.5, -0.4, 1.72, 2.3, WOOD_D); },
  candle(x) { x.bx(-0.04, 0.04, -0.04, 0.04, 0, 1.2, 0xc9a04a); x.bx(-0.07, 0.07, -0.07, 0.07, 1.2, 1.3, 0xf4efe2); x.bx(-0.03, 0.03, -0.03, 0.03, 1.3, 1.42, 0xffd36a, G_LAMP); },
  organ(x) {
    const { w } = x, a = w / 2;
    x.bx(-a, a, -x.d / 2, x.d / 2, 0, 2.2, 0x4a3320);
    const n = 9;
    for (let i = 0; i < n; i++) { const hh = 4.2 + 2.2 * Math.sin((i / (n - 1)) * Math.PI); x.bx(-a + 0.15 + i * ((w - 0.3) / n), -a + 0.15 + (i + 0.6) * ((w - 0.3) / n), -x.d / 2 + 0.1, -x.d / 2 + 0.35, 2.2, Math.min(hh, 6.2), 0xc8c2b0); }
  },
  board(x) {
    const y0 = x.it.y0 ?? 2.4;
    x.bx(-x.w / 2, x.w / 2, -x.d / 2, -x.d / 2 + 0.08, y0, y0 + x.h, 0x16151c);
    for (let i = 0; i < 4; i++) x.bx(-x.w / 2 + 0.2, x.w / 2 - 0.2, -x.d / 2 + 0.08, -x.d / 2 + 0.085, y0 + 0.12 + i * 0.2, y0 + 0.22 + i * 0.2, 0xffc24a, G_LAMP);
  },
  pillar(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, 0xe2dac6); x.bx(-x.w / 2 - 0.06, x.w / 2 + 0.06, -x.d / 2 - 0.06, x.d / 2 + 0.06, 0, 0.3, 0xcfc8b8); },
  machine(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, x.color); x.bx(-0.25, 0.25, x.d / 2, x.d / 2 + 0.02, 1.1, 1.5, 0x7ab8f0, G_LAMP); },
  bookcase(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, c - 0.06, 0, h, WOOD);
    const n = Math.max(3, Math.round(h / 0.38));
    const cols = [0x8a2a2a, 0x2a3a66, 0x4a6a3a, 0xcbb894, 0xc8943c, 0x6a4a2e];
    for (let i = 0; i < n; i++) {
      const y = 0.12 + i * ((h - 0.2) / n);
      goods(x, Math.max(4, Math.round(w / 0.18)), -a + 0.03, a - 0.03, c - 0.06, c - 0.005, y, y + 0.3, cols);
      if (x.it.double) x.bx(-a + 0.03, a - 0.03, -c - 0.05, -c, y, y + 0.3, cols[i % cols.length]);
    }
  },
  carlift(x) {
    const { w, d } = x, a = w / 2, c = d / 2;
    x.bx(-a, -a + 0.12, -c + 0.4, -c + 0.55, 0, 2.2, 0xc98a16); x.bx(a - 0.12, a, -c + 0.4, -c + 0.55, 0, 2.2, 0xc98a16);
    x.bx(-a, a, -c + 0.2, c - 0.2, 0.5, 0.58, STEEL);
    x.bx(-a + 0.1, a - 0.1, -c + 0.1, c - 0.1, 0.7, 1.15, x.color); x.bx(-a + 0.2, a - 0.2, -c + 0.9, c - 0.9, 1.15, 1.55, x.shade(x.color, 0.9)); x.bx(-a + 0.28, a - 0.28, -c + 0.95, c - 0.95, 1.2, 1.5, 0xaed0e2, G_GLASS);
    for (const [p, s] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) x.bx(p * (a - 0.02) - 0.09, p * (a - 0.02) + 0.09, s * (c - 0.7) - 0.3, s * (c - 0.7) + 0.3, 0.45, 0.95, DARK);
  },
  tyres(x) { for (let i = 0; i < 4; i++) x.bx(-0.35, 0.35, -0.35, 0.35, i * 0.25, i * 0.25 + 0.24, 0x2a2a2c); },
  barrel(x) { x.bx(-0.28, 0.28, -0.28, 0.28, 0, 0.9, x.color); x.bx(-0.29, 0.29, -0.29, 0.29, 0.3, 0.34, 0x2a2a2c); x.bx(-0.29, 0.29, -0.29, 0.29, 0.6, 0.64, 0x2a2a2c); },
  toolwall(x) {
    const y0 = x.it.y0 ?? 0.9;
    x.bx(-x.w / 2, x.w / 2, -x.d / 2, -x.d / 2 + 0.05, y0, y0 + x.h, 0xb8a37a);
    for (let i = 0; i < Math.round(x.w / 0.3); i++) x.bx(-x.w / 2 + 0.1 + i * 0.3, -x.w / 2 + 0.16 + i * 0.3, -x.d / 2 + 0.05, -x.d / 2 + 0.09, y0 + 0.2 + (i % 3) * 0.3, y0 + 0.65 + (i % 3) * 0.3, [STEEL, 0xc2423a, 0x2f6fb8][i % 3]);
  },
  taps(x) {
    const { w } = x, a = w / 2;
    x.bx(-a, a, -0.2, 0.2, 0, 1.0, WOOD_D); x.bx(-a, a, -0.2, 0.2, 1.0, 1.06, STEEL);
    for (let i = 0; i < 5; i++) x.bx(-a + 0.1 + i * (w / 5), -a + 0.2 + i * (w / 5), 0.0, 0.1, 1.06, 1.4 + (i % 3) * 0.1, [0x2f6a3a, 0x8a4a20, 0xcfd8de, 0x2a3a66, 0xc2423a][i], G_SOLID, true);
    x.bx(-a, a, -0.2, -0.17, 1.5, 1.52, STEEL);
  },
  coatrack(x) { x.bx(-0.03, 0.03, -0.03, 0.03, 0, 1.7, DARK); for (let i = 0; i < 3; i++) x.bx(-0.15 + i * 0.12, -0.05 + i * 0.12, -0.1, 0.1, 0.9, 1.6, [0x2a3a66, 0x8a2a2a, 0x4a6a3a][i], G_SOLID, true); },
  cubicle(x) {
    const { w, d, h } = x, a = w / 2, c = d / 2;
    x.bx(-a, a, -c, -c + 0.06, 0, h, 0xdad6cc); x.bx(-a, -a + 0.06, -c, c, 0, h, 0xdad6cc); x.bx(a - 0.06, a, -c, c, 0, h, 0xdad6cc);
    x.bx(-a + 0.06, a - 0.06, c - 0.05, c, 0, h - 0.1, 0x9a8a6a); x.bx(-0.18, 0.18, -c + 0.1, -c + 0.45, 0, 0.4, WHITE);
  },
  copier(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, 0xd8d8d4); x.bx(-x.w / 2 + 0.05, x.w / 2 - 0.05, -x.d / 2 + 0.05, x.d / 2 - 0.05, x.h, x.h + 0.06, 0x3a3c3e); },
  locker(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, x.h, 0x4a6a8a); x.bx(-0.01, 0.01, x.d / 2, x.d / 2 + 0.01, 0.1, x.h - 0.1, DARK); },
  flag(x) { x.bx(-0.02, 0.02, -0.02, 0.02, 0, x.h, STEEL); x.bx(0.02, 0.5, -0.01, 0.01, x.h - 0.6, x.h - 0.1, 0x2f4f8a); },
  trolley(x) { x.bx(-0.22, 0.22, -0.4, 0.4, 0.2, 0.9, 0xb8bcc0, G_SOLID, true); x.bx(-0.22, 0.22, -0.4, -0.35, 0.9, 1.0, DARK); x.bx(-0.2, 0.2, -0.38, 0.38, 0.05, 0.2, DARK); },
  clock(x) { const y0 = x.it.y0 ?? 2.0; x.bx(-0.18, 0.18, -x.d / 2, -x.d / 2 + 0.05, y0, y0 + 0.36, 0xece8de); x.bx(-0.02, 0.02, -x.d / 2 + 0.05, -x.d / 2 + 0.06, y0 + 0.18, y0 + 0.32, 0x2c2f33); x.bx(-0.01, 0.1, -x.d / 2 + 0.05, -x.d / 2 + 0.06, y0 + 0.17, y0 + 0.19, 0x2c2f33); },
  painting(x) { const y0 = x.it.y0 ?? 1.5; x.bx(-x.w / 2, x.w / 2, -x.d / 2, -x.d / 2 + 0.04, y0, y0 + x.h, 0x5a3d26); x.bx(-x.w / 2 + 0.05, x.w / 2 - 0.05, -x.d / 2 + 0.04, -x.d / 2 + 0.045, y0 + 0.05, y0 + x.h - 0.05, x.color); x.bx(-x.w / 2 + 0.05, x.w / 2 - 0.05, -x.d / 2 + 0.045, -x.d / 2 + 0.05, y0 + 0.05, y0 + x.h * 0.45, x.shade(x.color, 0.6)); },
  noticeboard(x) { const y0 = x.it.y0 ?? 1.2; x.bx(-x.w / 2, x.w / 2, -x.d / 2, -x.d / 2 + 0.04, y0, y0 + x.h, 0xb88a52); for (let i = 0; i < 5; i++) x.bx(-x.w / 2 + 0.1 + i * (x.w - 0.2) / 5, -x.w / 2 + 0.1 + (i + 0.7) * (x.w - 0.2) / 5, -x.d / 2 + 0.04, -x.d / 2 + 0.045, y0 + 0.15 + (i % 2) * 0.3, y0 + 0.5 + (i % 2) * 0.3, [0xf2efe6, 0xe8c24a, 0xd8423a, 0x3a6ad8, 0xe8e0cc][i]); },
  coffee(x) { x.bx(-x.w / 2, x.w / 2, -x.d / 2, x.d / 2, 0, 0.9, 0x6a6f73); x.bx(-x.w / 2 + 0.05, x.w / 2 - 0.05, -x.d / 2, x.d / 2, 0.9, x.h, 0x2c2f33); x.bx(-0.1, 0.1, x.d / 2, x.d / 2 + 0.02, 1.0, 1.15, 0xd8423a, G_LAMP); },
  newsrack(x) { const { w, h } = x, a = w / 2; x.bx(-a, a, -0.15, 0.15, 0, h, 0x4a4d50); for (let i = 0; i < 4; i++) x.bx(-a + 0.03, a - 0.03, 0.15, 0.2, 0.4 + i * 0.3, 0.65 + i * 0.3, [0xf2efe6, 0xe8c24a, 0xc23f78, 0x3a6ad8][i], G_SOLID, true); },
  stove(x) {
    const a = x.w / 2, c = x.d / 2;
    x.bx(-a, a, -c, c, 0, 0.9, 0x2a2b2e); x.bx(-a - 0.02, a + 0.02, -c - 0.02, c + 0.02, 0.9, 0.95, 0x3a3a3e);
    x.bx(-0.05, 0.05, -0.05, 0.05, 0.95, 1.9, 0x3a3a3e); x.bx(-0.14, 0.14, c, c + 0.02, 0.3, 0.55, 0xff9a3a, G_LAMP);
  },
  piano(x) {
    const a = x.w / 2, c = x.d / 2;
    x.bx(-a, a, -c, c - 0.12, 0.15, 1.2, 0x1f1f24); x.bx(-a + 0.04, a - 0.04, c - 0.12, c, 0.7, 0.76, WHITE); x.bx(-a + 0.04, a - 0.04, c - 0.06, c, 0.76, 0.8, 0x1f1f24);
    for (const [p, s] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) x.bx(p * (a - 0.06) - 0.04, p * (a - 0.06) + 0.04, s * (c - 0.06) - 0.04, s * (c - 0.06) + 0.04, 0, 0.15, DARK);
  },
  bootrack(x) {
    const a = x.w / 2, c = x.d / 2;
    x.bx(-a, a, -c, c, 0, 0.05, WOOD_D);
    const n = Math.max(2, Math.round(x.w / 0.25));
    for (let i = 0; i < n; i++) x.bx(-a + 0.04 + i * ((x.w - 0.08) / n), -a + 0.04 + (i + 0.7) * ((x.w - 0.08) / n), -c + 0.03, c - 0.03, 0.05, 0.3 + (i % 2) * 0.1, [0x2a3a2a, 0x6a4a2e, 0x1f1f24][i % 3], G_SOLID, true);
  },
  dartboard(x) { const y0 = x.it.y0 ?? 1.6; x.bx(-0.25, 0.25, -x.d / 2, -x.d / 2 + 0.03, y0, y0 + 0.5, 0x16151c); x.bx(-0.16, 0.16, -x.d / 2 + 0.03, -x.d / 2 + 0.04, y0 + 0.09, y0 + 0.41, 0xc2423a); x.bx(-0.06, 0.06, -x.d / 2 + 0.04, -x.d / 2 + 0.05, y0 + 0.19, y0 + 0.31, 0x2f6a3a); },
};

export const DRAWN_TYPES = Object.keys(DRAW);

// ---------------------------------------------------------------------------------------------------------
// The door leaf: a small geometry around its hinge (hinge at the left side of the door seen from outside),
// closed along the facade. interiors.js rotates the mesh about the hinge.
// The door leaf (hinged: interiordoor.js turns it on its pivot). A wooden door has a stile-and-rail frame with two raised panels, a small
// glazed light, hinges and a lever handle with a rose on both faces; a shop door is a glass door in an aluminium frame with a push bar and a
// kick plate. Every part is a box in the door frame, so a hinge, a handle or a panel is real thickness and catches the light.
export function buildLeafGeometry(plan, baseY, color, shop, frameColor = 0x2a2b2d) {
  const { frame, door } = plan;
  const B = new GeoBuilder(3);
  const hinge = toWorld(frame, -door.w / 2, 0.1);
  const P = (a, v, y) => { const [x, z] = toWorld(frame, -door.w / 2 + a, 0.1 + v); return [x - hinge[0], baseY + y, z - hinge[1]]; };
  const du = [frame.tx, 0, frame.ty], dv = [-frame.nx, 0, -frame.ny], ndu = [-du[0], 0, -du[2]], ndv = [-dv[0], 0, -dv[2]];
  const t = 0.05, W = door.w - 0.04, Hh = door.h - 0.02;
  // a box between a0..a1 along the leaf, v0..v1 through its thickness (centred on 0), y0..y1 in height
  const box = (a0, a1, v0, v1, y0, y1, c, g = G_SOLID) => {
    if (a1 - a0 < 1e-4 || v1 - v0 < 1e-4 || y1 - y0 < 1e-4) return;
    B.quadOut(P(a0, v0, y1), P(a1, v0, y1), P(a1, v1, y1), P(a0, v1, y1), [0, 1, 0], c, g);
    B.quadOut(P(a0, v1, y0), P(a1, v1, y0), P(a1, v1, y1), P(a0, v1, y1), dv, c, g);
    B.quadOut(P(a0, v0, y0), P(a1, v0, y0), P(a1, v0, y1), P(a0, v0, y1), ndv, c, g);
    B.quadOut(P(a1, v0, y0), P(a1, v1, y0), P(a1, v1, y1), P(a1, v0, y1), du, c, g);
    B.quadOut(P(a0, v0, y0), P(a0, v1, y0), P(a0, v1, y1), P(a0, v0, y1), ndu, c, g);
  };
  const METAL = 0xb9bbb4, METAL_D = 0x6c6e6a;
  if (shop) {
    // a glass door in a frame: stiles, a top rail, a deep bottom rail, glass on both faces, a push bar and a kick plate
    const f = 0.07;
    box(0, f, -t / 2, t / 2, 0.02, Hh, frameColor); box(W - f, W, -t / 2, t / 2, 0.02, Hh, frameColor);
    box(f, W - f, -t / 2, t / 2, 0.02, 0.22, frameColor); box(f, W - f, -t / 2, t / 2, Hh - f, Hh, frameColor);
    for (const s of [1, -1]) B.quadOut(P(f, s * t * 0.3, 0.22), P(W - f, s * t * 0.3, 0.22), P(W - f, s * t * 0.3, Hh - f), P(f, s * t * 0.3, Hh - f), s > 0 ? dv : ndv, 0xcfe6f2, G_GLASS);
    // the push bar at hand height, on both faces, on the free side; a kick plate in the bottom rail
    for (const s of [1, -1]) {
      const v0 = s > 0 ? t / 2 : -t / 2 - 0.04, v1 = s > 0 ? t / 2 + 0.04 : -t / 2;
      box(W - 0.62, W - f, v0, v1, 1.02, 1.06, METAL);
      box(W - 0.62, W - 0.58, v0, v1, 0.98, 1.1, METAL_D); box(W - f - 0.04, W - f, v0, v1, 0.98, 1.1, METAL_D);
      box(f + 0.02, W - f - 0.02, s > 0 ? t / 2 : -t / 2 - 0.004, s > 0 ? t / 2 + 0.004 : -t / 2, 0.04, 0.2, METAL_D);
    }
  } else {
    const wood = color, dark = shade(color, 0.8), light = shade(color, 1.12);
    // the slab and, raised on both faces, the rails and stiles (lighter) around two panels (darker); a glazed light in the upper panel
    box(0, W, -t / 2, t / 2, 0.02, Hh, dark);
    const sf = 0.1, mid = Hh * 0.46;
    for (const s of [1, -1]) {
      const v0 = s > 0 ? t / 2 : -t / 2 - 0.012, v1 = s > 0 ? t / 2 + 0.012 : -t / 2;
      box(0.0, sf, v0, v1, 0.02, Hh, light); box(W - sf, W, v0, v1, 0.02, Hh, light);          // stiles
      box(sf, W - sf, v0, v1, 0.02, 0.2, light); box(sf, W - sf, v0, v1, mid - 0.05, mid + 0.05, light); box(sf, W - sf, v0, v1, Hh - sf, Hh, light); // rails
      for (const [y0, y1] of [[0.2, mid - 0.05], [mid + 0.05, Hh - sf]]) box(sf + 0.02, W - sf - 0.02, v0, v1, y0 + 0.02, y1 - 0.02, wood);
    }
    // the glazed light: a pane through the upper panel, in a thin dark frame
    const gx0 = sf + 0.12, gx1 = W - sf - 0.12, gy0 = mid + 0.2, gy1 = Hh - sf - 0.14;
    if (gx1 - gx0 > 0.2 && gy1 - gy0 > 0.3) {
      for (const s of [1, -1]) {
        const v = s * (t / 2 + 0.013);
        box(gx0 - 0.03, gx1 + 0.03, s > 0 ? t / 2 : -t / 2 - 0.016, s > 0 ? t / 2 + 0.016 : -t / 2, gy0 - 0.03, gy0, DARK);
        box(gx0 - 0.03, gx1 + 0.03, s > 0 ? t / 2 : -t / 2 - 0.016, s > 0 ? t / 2 + 0.016 : -t / 2, gy1, gy1 + 0.03, DARK);
        box(gx0 - 0.03, gx0, s > 0 ? t / 2 : -t / 2 - 0.016, s > 0 ? t / 2 + 0.016 : -t / 2, gy0, gy1, DARK);
        box(gx1, gx1 + 0.03, s > 0 ? t / 2 : -t / 2 - 0.016, s > 0 ? t / 2 + 0.016 : -t / 2, gy0, gy1, DARK);
        B.quadOut(P(gx0, v, gy0), P(gx1, v, gy0), P(gx1, v, gy1), P(gx0, v, gy1), s > 0 ? dv : ndv, 0xcfe6f2, G_GLASS);
      }
    }
    // three hinges on the hinge edge, a lever handle with a rose on both faces on the free edge
    for (const y of [0.25, Hh * 0.5, Hh - 0.25]) box(-0.012, 0.03, -t / 2 - 0.012, t / 2 + 0.012, y - 0.07, y + 0.07, METAL_D);
    for (const s of [1, -1]) {
      const p0 = s > 0 ? t / 2 + 0.012 : -t / 2 - 0.012 - 0.02, p1 = s > 0 ? t / 2 + 0.012 + 0.02 : -t / 2 - 0.012;
      box(W - 0.09, W - 0.05, p0, p1, 0.96, 1.08, METAL);          // the rose
      box(W - 0.2, W - 0.05, s > 0 ? p1 : p0 - 0.02, s > 0 ? p1 + 0.02 : p0, 1.0, 1.04, METAL); // the lever, pointing to the hinge
    }
  }
  return { geometry: B.build(), hinge };
}

const B_shade = (hex) => shade(hex, 0.8);

// the item types the drawer knows must be the ones the generator places (interior_budget_test.mjs)
export { ITEM_TYPES };

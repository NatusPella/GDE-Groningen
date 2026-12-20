// De WASM-kant van de sim-kern (kern d, ADR 0076, docs/SIM-KERN-API.md): dezelfde stap als sim/kernel.js stepSim, maar in Rust.
// De invoer wordt per stap naar het WASM-geheugen gekopieerd (typed arrays van de kern blijven gewone JS-arrays, dus geen views die losraken
// als het geheugen groeit) en de uitvoer terug. Gebouwen en het hoogteveld staan blijvend in het geheugen en worden alleen opnieuw geplaatst
// als hun arrays veranderen. Elke fout of afbreking laat de aanroeper op de JS-stap terugvallen.
import { wasmEx, scratch, slotPut, slotPtr, wasmAbort, inScratch } from './loader.js';
import { stepSim as stepSimJs } from '../sim/kernel.js';
import { sampleHeights as sampleHeightsJs } from '../sim/height.js';
import { writeInstanceMatrices as writeMatricesJs } from '../sim/meshwrite.js';
import { resolveCircles as resolveCirclesJs } from '../sim/collide.js';

const u32 = (...p) => Uint32Array.from(p);

// ------------------------------------------------------------------ blijvende invoer: gebouwen en hoogteveld

// PolyStore -> geheugen; de kop (en de stempels) blijven staan zolang de arrays van de store dezelfde zijn.
const polyCache = new WeakMap();
function polyHandle(store) {
  const ex = wasmEx();
  const c = polyCache.get(store);
  if (c && c.ex === ex && c.px === store.px && c.polyStart === store.polyStart && c.cellItems === store.cellItems && c.np === store.np) return c.h;
  if (inScratch()) throw new Error('polyHandle binnen scratch');
  const p = {
    ps: slotPut('poly.start', store.polyStart), px: slotPut('poly.px', store.px), py: slotPut('poly.py', store.py), bb: slotPut('poly.bbox', store.bbox),
    cs: slotPut('poly.cs', store.cellStart), ci: slotPut('poly.ci', store.cellItems.length ? store.cellItems : new Int32Array(1)),
    st: slotPut('poly.stamp', new Int32Array(Math.max(1, store.np))),
  };
  const h = ex.gde_poly_new(store.np, store.nx, store.ny, store.cell, store.ox, store.oy, p.ps, p.px, p.py, p.bb, p.cs, p.ci, p.st);
  if (!h) throw new RangeError('wasm: geen geheugen');
  polyCache.set(store, { ex, h, px: store.px, polyStart: store.polyStart, cellItems: store.cellItems, np: store.np });
  return h;
}

const heightCache = new WeakMap();
function heightHandle(F) {
  const ex = wasmEx();
  const c = heightCache.get(F);
  if (c && c.ex === ex && c.z === F.z && c.used === F.used && c.nr === F.nr && c.rev === F.rev && c.nothers === F.order.length) return c.h;
  if (inScratch()) throw new Error('heightHandle binnen scratch');
  const nr = Math.max(1, F.nr);
  const p = {
    tg: slotPut('h.tg', F.tileGrid || new Int32Array(1)), z: slotPut('h.z', F.used ? F.z.subarray(0, F.used) : new Float32Array(1)),
    rw: slotPut('h.rw', F.rw.subarray(0, nr)), rh: slotPut('h.rh', F.rh.subarray(0, nr)), rc: slotPut('h.rc', F.rcell.subarray(0, nr)),
    rx: slotPut('h.rx', F.rx0.subarray(0, nr)), ry: slotPut('h.ry', F.ry0.subarray(0, nr)), ro: slotPut('h.ro', F.roff.subarray(0, nr)),
    ot: slotPut('h.ot', F.order.length ? Int32Array.from(F.order) : new Int32Array(1)), // de zoekvolgorde: alle rasters (de Rust-kant slaat de tegel zelf over)
  };
  const h = ex.gde_height_new(F.tileGrid ? F.tw : 0, F.tileGrid ? F.th : 0, F.nr, F.order.length, p.tg, p.z, p.rw, p.rh, p.rc, p.rx, p.ry, p.ro, p.ot);
  if (!h) throw new RangeError('wasm: geen geheugen');
  heightCache.set(F, { ex, h, z: F.z, used: F.used, nr: F.nr, rev: F.rev, nothers: F.order.length });
  return h;
}

// ------------------------------------------------------------------ de stap

const CAR_IN = ['x', 'y', 'z', 'angle', 'speed', 'halfLen', 'halfWid', 'driftX', 'driftY', 'room', 'decel'];

/**
 * Dezelfde stap als stepSim (sim/kernel.js): auto's (volgafstand), dieren, lopers. Geeft true als de WASM-stap draaide, anders false (de aanroeper
 * draait dan stepSimJs; stepSimAuto doet dat zelf). De dieren draaien alleen hier zonder openGround-terugroep (stepSim geeft die ook niet).
 */
export function stepSimWasm(K, dt) {
  if (!wasmEx()) return false;
  try {
    const poly = K.nWalkers && K.buildings && K.buildings.np ? polyHandle(K.buildings) : 0;
    scratch((a) => {
      const ex = a.ex, C = K.cars, n = K.nCars;
      const fx = K.focus.x === K.focus.x ? K.focus.x : null, fy = K.focus.y === K.focus.y ? K.focus.y : null;
      let cx = 0, cy = 0, cxp = null; // de pointers van de autoarrays, voor de lopers
      if (n) {
        const P = {};
        for (const k of CAR_IN) P[k] = a.put(C[k].subarray(0, n));
        P.id = a.put(C.id.subarray(0, n)); P.ignoreId = a.put(C.ignoreId.subarray(0, n)); P.passId = a.put(C.passId.subarray(0, n));
        P.flags = a.put(C.flags.subarray(0, n)); P.pathOff = a.put(C.pathOff.subarray(0, n + 1));
        const pn = C.pathOff[n];
        P.pathX = a.put(C.pathX.subarray(0, pn)); P.pathY = a.put(C.pathY.subarray(0, pn));
        P.pathS = a.alloc(8 * Math.max(1, pn));
        P.vmax = a.alloc(8 * n); P.leader = a.alloc(4 * n); P.leaderS = a.alloc(8 * n); P.gap = a.alloc(8 * n);
        const g = K.carGrid;
        g.centerOn(fx !== null ? fx : C.x[0], fy !== null ? fy : C.y[0]);
        const io = a.put(u32(P.x, P.y, P.z, P.angle, P.speed, P.halfLen, P.halfWid, P.driftX, P.driftY, P.room, P.decel, P.id, P.ignoreId, P.passId, P.flags, P.pathOff, P.pathX, P.pathY, P.pathS, P.vmax, P.leader, P.leaderS, P.gap));
        const r = ex.gde_sim_follow(io, n, g.cell, g.nx, g.ny, g.ox, g.oy, K.near.length);
        if (r < 0) throw new RangeError('wasm: sim_follow ' + r);
        K.carOut.vmax.set(a.f64(P.vmax, n)); K.carOut.leader.set(a.i32(P.leader, n)); K.carOut.leaderS.set(a.f64(P.leaderS, n)); K.carOut.gap.set(a.f64(P.gap, n));
        C.pathS.set(a.f64(P.pathS, pn));
        cxp = P;
      }
      if (K.nAnimals) {
        const A = K.animals, na = K.nAnimals, M = K.movers, T = K.speciesTable;
        const w = {};
        for (const k of ['x', 'y', 'angle', 'speed', 'homeX', 'homeY', 'homeR', 'tx', 'ty', 'waypointT', 'fleeT', 'pace']) w[k] = a.put(A[k].subarray(0, na));
        w.species = a.put(A.species.subarray(0, na)); w.rng = a.put(A.rng.subarray(0, na)); w.state = a.put(A.state.subarray(0, na)); w.startled = a.put(A.startled.subarray(0, na));
        const mn = M.n;
        w.mx = a.put(M.mx.subarray(0, mn)); w.my = a.put(M.my.subarray(0, mn)); w.mspeed = a.put(M.mspeed.subarray(0, mn)); w.mkind = a.put(M.mkind.subarray(0, mn));
        w.flee = a.put(T.flee); w.fspeed = a.put(T.fspeed); w.fleeDur = a.put(T.fleeDur);
        const io = a.put(u32(w.x, w.y, w.angle, w.speed, w.homeX, w.homeY, w.homeR, w.tx, w.ty, w.waypointT, w.fleeT, w.pace, w.species, w.rng, w.state, w.startled, w.mx, w.my, w.mspeed, w.mkind, w.flee, w.fspeed, w.fleeDur));
        ex.gde_sim_animals(io, na, dt, mn);
        for (const k of ['x', 'y', 'angle', 'speed', 'homeX', 'homeY', 'tx', 'ty', 'waypointT', 'fleeT']) A[k].set(a.f64(w[k], na));
        A.rng.set(a.u32(w.rng, na)); A.state.set(a.u8(w.state, na)); A.startled.set(a.u8(w.startled, na));
      }
      if (K.nWalkers) {
        const W = K.walkers, nw = K.nWalkers;
        const w = {};
        for (const k of ['x', 'y', 'angle', 'dist']) w[k] = a.put(W[k].subarray(0, nw));
        for (const k of ['speed', 'radius', 'tx', 'ty', 'arrive', 'turn']) w[k] = a.put(W[k].subarray(0, nw));
        w.state = a.put(W.state.subarray(0, nw)); w.arrived = a.alloc(nw); w.hit = a.alloc(nw); w.dodged = a.alloc(nw);
        const g = K.walkerGrid;
        g.centerOn(fx !== null ? fx : W.x[0], fy !== null ? fy : W.y[0]);
        const io = a.put(u32(w.x, w.y, w.angle, w.speed, w.radius, w.tx, w.ty, w.arrive, w.turn, w.state, w.dist, w.arrived, w.hit, w.dodged));
        let veh = 0;
        if (n) {
          // de voertuigen voor het opzij stappen: de autoarrays zelf (al in het geheugen)
          veh = a.put(u32(cxp.x, cxp.y, cxp.angle, cxp.speed, cxp.halfLen, cxp.halfWid));
        }
        const r = ex.gde_sim_walkers(io, nw, dt, g.cell, g.nx, g.ny, g.ox, g.oy, K.near.length, veh, n, poly, K.cand.length);
        if (r < 0) throw new RangeError('wasm: sim_walkers ' + r);
        for (const k of ['x', 'y', 'angle', 'dist']) W[k].set(a.f64(w[k], nw));
        W.arrived.set(a.u8(w.arrived, nw)); W.hit.set(a.u8(w.hit, nw)); W.dodged.set(a.u8(w.dodged, nw));
      }
    });
    return true;
  } catch (e) {
    wasmAbort(String((e && e.message) || e));
    return false;
  }
}

/** De stap: WASM als die geladen is, anders (of na een fout) de JS-stap; dezelfde kernel K, dezelfde uitkomst. */
export function stepSimAuto(K, dt) {
  if (stepSimWasm(K, dt)) return K;
  return stepSimJs(K, dt);
}

// ------------------------------------------------------------------ bulkvragen

/** Hoogte in n punten (sim/height.js sampleHeights). */
export function sampleHeightsAuto(F, xs, ys, n, out) {
  if (wasmEx()) {
    try {
      const h = heightHandle(F);
      scratch((a) => {
        const po = a.alloc(8 * Math.max(1, n));
        a.ex.gde_height_at_many(h, a.put(xs.subarray(0, n)), a.put(ys.subarray(0, n)), n, po);
        out.set(a.f64(po, n));
      });
      return out;
    } catch (e) { wasmAbort(String((e && e.message) || e)); }
  }
  return sampleHeightsJs(F, xs, ys, n, out);
}

/** Instantiematrices (sim/meshwrite.js); out is een Float32Array (instanceMatrix.array). */
export function writeInstanceMatricesAuto(out, xs, ys, zs, angles, n, first = 0, scale = 1, hide = null) {
  if (wasmEx() && n > 0) {
    try {
      scratch((a) => {
        const po = a.alloc(64 * n);
        const k = typeof scale === 'number';
        a.ex.gde_write_matrices(po, a.put(xs.subarray(0, n)), a.put(ys.subarray(0, n)), zs ? a.put(zs.subarray(0, n)) : 0, a.put(angles.subarray(0, n)), n, 0,
          k ? 0 : a.put(scale.subarray(0, n)), k ? scale : 1, hide ? a.put(hide.subarray(0, n)) : 0);
        out.set(new Float32Array(a.ex.memory.buffer, po, 16 * n), first * 16);
      });
      return n;
    } catch (e) { wasmAbort(String((e && e.message) || e)); }
  }
  return writeMatricesJs(out, xs, ys, zs, angles, n, first, scale, hide);
}

/** n cirkels uit de gebouwen duwen (sim/collide.js resolveCircles). */
export function resolveCirclesAuto(store, xs, ys, radii, n, moved, scratchCand) {
  if (wasmEx() && store.np && n > 0) {
    try {
      const h = polyHandle(store);
      return scratch((a) => {
        const px = a.put(xs.subarray(0, n)), py = a.put(ys.subarray(0, n)), pm = moved ? a.alloc(n) : 0;
        const hits = a.ex.gde_resolve_circles(h, px, py, a.put(radii.subarray(0, n)), n, pm, scratchCand.length);
        if (hits < 0) throw new RangeError('wasm: resolve_circles');
        xs.set(a.f64(px, n)); ys.set(a.f64(py, n));
        if (moved) moved.set(a.u8(pm, n));
        return hits;
      });
    } catch (e) { wasmAbort(String((e && e.message) || e)); }
  }
  return resolveCirclesJs(store, xs, ys, radii, n, moved, scratchCand);
}

export { slotPtr };

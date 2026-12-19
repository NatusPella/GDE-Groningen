// Sim-kern (#1460, v077-b): de brug tussen de wereld (objecten per entiteit) en de sim-kern (game/js/sim/*, typed arrays). Dun: pakt de velden
// in de SoA-sets, laat de kern stappen en schrijft de uitkomst terug. De kern zelf kent geen THREE, window of wereld.
// A/B: ?perfoff=simkern zet de hele kern uit (simKernelOn() is dan false en de oude paden draaien).
// Samen spelen: elke speler rekent zijn eigen wereldkopie; er gaat niets over het net en het protocol is niet gewijzigd. Remote spelers en
// -voertuigen zijn gewone entiteiten in de lijst die de beller doorgeeft; wat hier uitkomt is lokale beeld- en snelheidsstand.
import { perfOff } from './devflags.js';
import { F_OBSTACLE_SKIP, F_SLOW_VEHICLE, F_CHASE, F_CHASE_DODGE, F_CREEPING, F_PLAYER, F_BESIDE, F_TRAILER, F_WRECKED, F_PASSING } from './sim/follow.js';
import { TypedHeap } from './sim/heap.js';

export const simKernelOn = () => !perfOff('simkern');

// Een gedeelde heap voor routing.js astar() (niet herbetredend: astar roept zichzelf niet aan).
const _heap = new TypedHeap(2048);
export function routingHeap() { _heap.clear(); return _heap; }

/** Pakt voertuigobjecten in de auto-SoA van kernel K. Een voertuig zonder pad (v._path met >= 2 punten) krijgt een leeg pad. @returns {number} n */
export function packCars(K, vehicles, time) {
  const C = K.cars, cap = C.x.length;
  let n = 0, p = 0;
  for (let i = 0; i < vehicles.length && n < cap; i++) {
    const v = vehicles[i];
    if (!v) continue;
    C.x[n] = v.x; C.y[n] = v.y; C.z[n] = v.z || 0; C.angle[n] = v.angle; C.speed[n] = v.speed || 0;
    C.halfLen[n] = v.halfLen; C.halfWid[n] = v.halfWid; C.driftX[n] = v.driftX || 0; C.driftY[n] = v.driftY || 0;
    C.room[n] = v.hazardRoom || 1; C.decel[n] = v.decel || 6; C.id[n] = v.id | 0;
    C.ignoreId[n] = time < (v.ignoreUntil || 0) ? (v.ignoreId | 0) : -1;
    C.passId[n] = v.passId == null ? -1 : v.passId | 0;
    let f = 0;
    if (v.isBoat || v.sinking) f |= F_OBSTACLE_SKIP;
    if (v.isBike || v.isScooter) f |= F_SLOW_VEHICLE;
    if (v.chasing) f |= F_CHASE;
    if (v.chaseDodge) f |= F_CHASE_DODGE;
    if (time < (v.creepUntil || 0)) f |= F_CREEPING;
    if (v.driver === 'player') f |= F_PLAYER;
    if (v.parked || !v.road) f |= F_BESIDE;
    if (v.isTrailerBody) f |= F_TRAILER;
    if (v.wrecked) f |= F_WRECKED;
    if (v.laneMode === 'pass') f |= F_PASSING;
    C.flags[n] = f;
    C.pathOff[n] = p;
    const path = v._path;
    const len = path && path.length >= 2 ? path.length : 0;
    if (p + len > C.pathX.length) { C.pathOff[n + 1] = p; n++; continue; } // pool vol: dit voertuig zonder pad
    for (let k = 0; k < len; k++) { C.pathX[p + k] = path[k].x; C.pathY[p + k] = path[k].y; }
    p += len;
    C.pathOff[n + 1] = p;
    n++;
  }
  K.nCars = n;
  return n;
}

/** Schrijft de uitkomst terug op de voertuigobjecten (zelfde `vehicles`-volgorde als packCars, zonder lege plekken). */
export function unpackFollow(K, vehicles, out) {
  const o = K.carOut;
  let n = 0;
  for (let i = 0; i < vehicles.length && n < K.nCars; i++) {
    const v = vehicles[i];
    if (!v) continue;
    out[n] = { vmax: o.vmax[n], leader: o.leader[n] >= 0 ? o.leader[n] : -1, gap: o.gap[n] };
    n++;
  }
  return n;
}

/** Pakt voetgangers (objecten met x, y, angle, speed, radius, goal {x,y}) in de loper-SoA. */
export function packWalkers(K, peds) {
  const W = K.walkers, cap = W.x.length;
  let n = 0;
  for (let i = 0; i < peds.length && n < cap; i++) {
    const p = peds[i];
    if (!p) continue;
    W.x[n] = p.x; W.y[n] = p.y; W.angle[n] = p.angle || 0; W.speed[n] = p.speed || 1.3; W.radius[n] = p.radius || 0.3;
    const g = p.goal || p.target;
    W.tx[n] = g ? g.x : p.x; W.ty[n] = g ? g.y : p.y; W.arrive[n] = p.arrive || 0.6; W.turn[n] = p.turn || 4;
    W.state[n] = p.dead || p.hidden ? 255 : g ? 1 : 0;
    n++;
  }
  K.nWalkers = n;
  return n;
}

/** Schrijft de loperuitkomst terug (x, y, angle) en geeft het aantal verplaatste lopers. */
export function unpackWalkers(K, peds) {
  const W = K.walkers;
  let n = 0, moved = 0;
  for (let i = 0; i < peds.length && n < K.nWalkers; i++) {
    const p = peds[i];
    if (!p) continue;
    if (W.state[n] !== 255 && (p.x !== W.x[n] || p.y !== W.y[n])) { p.x = W.x[n]; p.y = W.y[n]; p.angle = W.angle[n]; moved++; }
    n++;
  }
  return moved;
}

// De stap en de bulkvragen van de sim-kern in Rust (ADR 0076, docs/WASM-KERNEN.md): dezelfde uitkomst als de JS-kern (bitgelijk, getest), met de JS-kern als
// terugval bij een laad- of runtimefout en met ?perfoff=wasm (de loader) als uitzetter. De brug roept stepKernel aan in plaats van stepSim.
export { stepSimAuto as stepKernel, sampleHeightsAuto, writeInstanceMatricesAuto, resolveCirclesAuto } from './wasm/simwasm.js';
export { wasmStatus as kernelBackend } from './wasm/loader.js';

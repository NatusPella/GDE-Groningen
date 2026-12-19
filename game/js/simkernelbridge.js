// Sim-kern (#1460, v077-b): de brug tussen de wereld (objecten per entiteit) en de sim-kern (game/js/sim/*, typed arrays). Dun: pakt de velden
// in de SoA-sets, laat de kern stappen en schrijft de uitkomst terug. De kern zelf kent geen THREE, window of wereld.
// A/B: ?perfoff=simkern zet de hele kern uit (simKernelOn() is dan false en de oude paden draaien).
// Samen spelen: elke speler rekent zijn eigen wereldkopie; er gaat niets over het net en het protocol is niet gewijzigd. Remote spelers en
// -voertuigen zijn gewone entiteiten in de lijst die de beller doorgeeft; wat hier uitkomt is lokale beeld- en snelheidsstand.
import { perfOff } from './devflags.js';
import { hazardRoom } from './signalcheck.js';
import { F_OBSTACLE_SKIP, F_SLOW_VEHICLE, F_CHASE, F_CHASE_DODGE, F_CREEPING, F_PLAYER, F_BESIDE, F_TRAILER, F_WRECKED, F_PASSING, makeFollowState, makeFollowOut, followOne } from './sim/follow.js';
import { TypedHeap } from './sim/heap.js';
import { flatRing, ringNearest, ringContains } from './sim/collide.js';
import { dodgeHeading } from './sim/walkers.js';
import { fleeCalc } from './sim/animals.js';
import { writeInstanceMatrix } from './sim/meshwrite.js';

// Veilige terugval: een fout in een kernpad zet de hele kern uit voor de rest van de sessie (het oude JS-pad neemt het over, ook bij die aanroep).
let _failed = false, _forcedOff = false;
export const simKernelOn = () => !_failed && !_forcedOff && !perfOff('simkern');
/** Meldt een fout in een kernpad: eenmalig loggen en de kern uit. De beller valt terug op het oude pad. */
export function simKernelFail(where, e) {
  if (!_failed) { _failed = true; if (typeof console !== 'undefined') console.warn('[sim-kern] uit na fout in ' + where + ': ' + (e && e.message)); }
  return false;
}
export const simKernelFailed = () => _failed;
/** Voor tests en de A/B-meting: zet de kern aan of uit, en herstelt een eerdere fout. */
export function setSimKernelEnabled(on) { _forcedOff = !on; if (on) _failed = false; }

// Een gedeelde heap voor routing.js astar() (niet herbetredend: astar roept zichzelf niet aan).
const _heap = new TypedHeap(2048);
export function routingHeap() { _heap.clear(); return _heap; }

// --- verkeer: volgafstand voor een auto en zijn buren (vehicle/traffic.js followSpeedLimit) ---------------------------------------------
const FCAP = 192;
let _FS = null, _FO = null;
const _cand = new Int32Array(FCAP);
const _candObj = new Array(FCAP);
function packVehicle(S, k, o, pseudoZero = false) {
  S.x[k] = o.x; S.y[k] = o.y; S.z[k] = o.z || 0; S.angle[k] = o.angle; S.speed[k] = o.speed;
  S.halfLen[k] = o.halfLen; S.halfWid[k] = o.halfWid; S.driftX[k] = o.driftX; S.driftY[k] = o.driftY; // ruw, zoals het oude pad (undefined geeft NaN)
  S.id[k] = o.id;
}
/**
 * De kern van followSpeedLimit: pakt de auto `v` (index 0) en zijn buren in, rekent en schrijft vmax, leader (het object of null), leaderS en gap in `out`.
 * near[0..nNear) zijn de buren uit de index, opl[0..nOpl) de opleggerlichamen (dezelfde vorm als een voertuig).
 * @returns {boolean} true als `out` gevuld is; false = de beller gebruikt het oude pad (te veel buren, een te lang pad of een fout)
 */
export function kernelFollow(v, path, world, decel, chase, near, nNear, opl, nOpl, out) {
  try {
    const m = nNear + nOpl;
    if (m + 1 > FCAP || path.length > 400) return false;
    if (!_FS) { _FS = makeFollowState(FCAP, 512); _FO = makeFollowOut(FCAP); }
    const S = _FS, now = world.time;
    // de auto zelf op index 0
    S.x[0] = v.x; S.y[0] = v.y; S.z[0] = v.z || 0; S.angle[0] = v.angle; S.speed[0] = v.speed; S.halfLen[0] = v.halfLen; S.halfWid[0] = v.halfWid;
    S.decel[0] = decel; S.id[0] = v.id;
    S.ignoreId[0] = now < (v.ignoreUntil || 0) && v.ignoreId != null ? v.ignoreId : -1;
    S.passId[0] = v.passId == null ? -1 : v.passId;
    S.flags[0] = (chase ? F_CHASE : 0) | (v.chaseDodge ? F_CHASE_DODGE : 0) | (now < (v.creepUntil || 0) ? F_CREEPING : 0) | (v.laneMode === 'pass' ? F_PASSING : 0) | ((v.isBike || v.isScooter) ? F_SLOW_VEHICLE : 0);
    const pl = path.length;
    for (let i = 0; i < pl; i++) { const p = path[i]; S.pathX[i] = p.x; S.pathY[i] = p.y; S.pathS[i] = p.s; }
    S.pathOff[0] = 0; S.pathOff[1] = pl;
    let k = 0;
    for (let ni = 0; ni < m; ni++) {
      const o = ni < nNear ? near[ni] : opl[ni - nNear];
      if (o === v) continue;
      const q = ++k;
      packVehicle(S, q, o);
      S.room[q] = chase ? 1 : hazardRoom(o);
      S.flags[q] = ((o.isBoat || o.sinking) ? F_OBSTACLE_SKIP : 0) | (o.driver === 'player' ? F_PLAYER : 0) | ((o.parked || !o.road) ? F_BESIDE : 0) | (o.isTrailerBody ? F_TRAILER : 0) | (o.wrecked ? F_WRECKED : 0);
      S.pathOff[q + 1] = pl; // geen pad nodig voor een buur; de bereiken moeten wel oplopen
      _cand[q - 1] = q; _candObj[q] = o;
    }
    followOne(S, 0, _cand, k, _FO);
    const li = _FO.leader[0];
    out.vmax = _FO.vmax[0]; out.leader = li > 0 ? _candObj[li] : null; out.leaderS = _FO.leaderS[0]; out.gap = _FO.gap[0];
    for (let q = 1; q <= k; q++) _candObj[q] = null;
    return true;
  } catch (e) { return simKernelFail('kernelFollow', e); }
}

// --- botsing: de dichtstbijzijnde rand en 'binnen' van een gebouwring (collision.js resolveBuildingCollisions) -----------------------------
const _rings = new WeakMap(); // pts-lijst -> platte ring
const _nr = { d2: 0, x: 0, y: 0, i: 0, inside: false };
/** @returns {object|null} gedeeld { d2, x, y, i, inside } of null (het oude pad doet het dan) */
export function kernelRingQuery(pts, x, y) {
  try {
    let r = _rings.get(pts);
    if (!r || r.n !== pts.length || r.px[0] !== pts[0][0] || r.py[r.n - 1] !== pts[r.n - 1][1]) { r = flatRing(pts); _rings.set(pts, r); }
    ringNearest(r, x, y, _nr);
    _nr.inside = ringContains(r, x, y);
    return _nr;
  } catch (e) { simKernelFail('kernelRingQuery', e); return null; }
}

// --- voetgangers: opzij voor een voertuig (pedestrians.js dodgePlayerVehicle) ---------------------------------------------------------
/** @returns {number|null} de koers, null = niet in de weg; undefined = de kern is uit (de beller rekent zelf) */
export function kernelDodge(ped, v) {
  if (!simKernelOn()) return undefined;
  try {
    const a = dodgeHeading(ped.x, ped.y, v.x, v.y, v.angle, v.speed, v.halfLen, v.halfWid);
    return a === a ? a : null;
  } catch (e) { simKernelFail('kernelDodge', e); return undefined; }
}

// --- dieren: schrikken (dierenplan.js fleeFrom) -------------------------------------------------------------------------------------------
const _fl = { ux: 0, uy: 0, speed: 0 };
/** @returns {object|null|undefined} gedeeld { ux, uy, speed } of null (blijft staan); undefined = de kern is uit */
export function kernelFlee(reach, speed, ax, ay, mover) {
  if (!simKernelOn()) return undefined;
  try { return fleeCalc(_fl, reach, speed, ax, ay, mover.x, mover.y, mover.speed, mover.kind === 'voertuig') ? _fl : null; } catch (e) { simKernelFail('kernelFlee', e); return undefined; }
}

// --- beeld: een instantiematrix (farcrowd3d.js) ---------------------------------------------------------------------------------------------
/** @returns {boolean} true als geschreven; false = de beller doet het zelf met THREE */
export function kernelMatrix(array, index, x, z, y, angle, scale) {
  if (!simKernelOn()) return false;
  try { writeInstanceMatrix(array, index, x, z, y, angle, scale); return true; } catch (e) { return simKernelFail('kernelMatrix', e); }
}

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

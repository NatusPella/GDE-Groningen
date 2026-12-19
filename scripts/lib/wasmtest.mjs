// Gedeelde hulp voor de WASM-tests en de benchmark (ADR 0076): de gebouwde .wasm laden en een seed-gebaseerde rng.
import fs from 'node:fs';
import { WASM_FILE } from './wasmsrc.mjs';
import { initWasm, wasmStatus } from '../../game/js/wasm/loader.js';
import { createSimKernel } from '../../game/js/sim/kernel.js';
import { F_TRAILER, F_CREEPING, F_CHASE, F_SLOW_VEHICLE, F_WRECKED, F_BESIDE, F_PASSING } from '../../game/js/sim/follow.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// true als de .wasm geladen is; false als hij niet gebouwd is (de tests doen dan alleen de JS-controles en zeggen dat).
export async function loadKernels() {
  if (!fs.existsSync(WASM_FILE)) { console.log('wasm: geen gebouwde .wasm (node scripts/wasm_build.mjs); alleen de JS-controles lopen'); return false; }
  await initWasm({ bytes: fs.readFileSync(WASM_FILE), force: true });
  const s = wasmStatus();
  if (s.status !== 'wasm') throw new Error('wasm laadt niet: ' + s.reden);
  return true;
}

export const sameBits = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;

// Een seed-gebaseerd sim-scenario: auto's op wegen, lopers tussen gebouwen, dieren met bedreigers (voor de tests en de benchmark).
export function simScenario(seed, big = 1) {
  const r = rng(seed), q = (a, b) => a + (b - a) * r();
  const K = createSimKernel({ cars: 160 * big, walkers: 220 * big, animals: 70 * big, pathPoints: 160 * big * 16 });
  // wegen: lange polylijnen; auto's staan er op, het pad is de rest van de weg
  const nRoads = 6, roads = [];
  for (let k = 0; k < nRoads; k++) {
    const ox = q(-300, 300), oy = q(-300, 300), a0 = q(0, 6.28), pts = [];
    let x = ox, y = oy, a = a0;
    for (let i = 0; i < 14; i++) { pts.push([x, y]); a += q(-0.25, 0.25); x += Math.cos(a) * q(12, 24); y += Math.sin(a) * q(12, 24); }
    roads.push(pts);
  }
  const n = big > 1 ? 150 * big : 40 + Math.floor(r() * 120);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const rd = roads[Math.floor(r() * nRoads)], seg = Math.floor(r() * 9), t = r();
    const [ax, ay] = rd[seg], [bx, by] = rd[seg + 1], C = K.cars;
    C.x[i] = ax + (bx - ax) * t + q(-0.4, 0.4); C.y[i] = ay + (by - ay) * t + q(-0.4, 0.4); C.z[i] = r() < 0.05 ? 5 : 0;
    C.angle[i] = Math.atan2(by - ay, bx - ax) + (r() < 0.1 ? Math.PI : q(-0.05, 0.05)); C.speed[i] = q(-1, 14);
    C.halfLen[i] = q(1.5, 6); C.halfWid[i] = q(0.6, 1.3); C.driftX[i] = q(-0.5, 0.5); C.driftY[i] = q(-0.5, 0.5);
    C.room[i] = r() < 0.2 ? q(1, 2.5) : 1; C.decel[i] = q(3, 9); C.id[i] = i + 100;
    C.ignoreId[i] = r() < 0.05 ? 100 + Math.floor(r() * n) : -1; C.passId[i] = r() < 0.05 ? 100 + Math.floor(r() * n) : -1;
    let f = 0;
    for (const [bit, pr] of [[F_TRAILER, 0.06], [F_CREEPING, 0.08], [F_CHASE, 0.05], [F_SLOW_VEHICLE, 0.1], [F_WRECKED, 0.03], [F_BESIDE, 0.06], [F_PASSING, 0.05], [1, 0.03], [8, 0.02], [32, 0.04]]) if (r() < pr) f |= bit;
    C.flags[i] = f;
    C.pathOff[i] = p;
    if (r() < 0.95) { C.pathX[p] = C.x[i]; C.pathY[p++] = C.y[i]; C.pathX[p - 1] = C.x[i]; C.pathY[p - 1] = C.y[i]; for (let k = seg + 1; k < Math.min(14, seg + 8); k++) { C.pathX[p] = rd[k][0]; C.pathY[p++] = rd[k][1]; } }
    C.pathOff[i + 1] = p;
  }
  K.nCars = n;
  // gebouwen: vierkante ringen verspreid; lopers ertussen
  const rings = [];
  for (let b = 0; b < 60; b++) { const x = q(-320, 320), y = q(-320, 320), w = q(4, 20), h = q(4, 20); rings.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]); }
  K.buildings.build(rings);
  const nw = big > 1 ? 200 * big : 30 + Math.floor(r() * 180);
  for (let i = 0; i < nw; i++) {
    const W = K.walkers, b = rings[Math.floor(r() * rings.length)];
    W.x[i] = b[0][0] + q(-3, 22); W.y[i] = b[0][1] + q(-3, 22); W.angle[i] = q(-3, 3); W.speed[i] = q(0.5, 4); W.radius[i] = q(0.2, 0.5);
    W.tx[i] = W.x[i] + q(-30, 30); W.ty[i] = W.y[i] + q(-30, 30); W.arrive[i] = q(0.3, 1.5); W.turn[i] = q(2, 6);
    W.state[i] = r() < 0.05 ? 255 : [0, 1, 1, 2][Math.floor(r() * 4)];
  }
  K.nWalkers = nw;
  const na = big > 1 ? 60 * big : 10 + Math.floor(r() * 60), A = K.animals;
  for (let i = 0; i < na; i++) {
    A.x[i] = q(-200, 200); A.y[i] = q(-200, 200); A.angle[i] = q(-3, 3); A.homeX[i] = A.x[i]; A.homeY[i] = A.y[i]; A.homeR[i] = q(2, 30);
    A.tx[i] = A.x[i] + q(-5, 5); A.ty[i] = A.y[i] + q(-5, 5); A.waypointT[i] = q(-1, 8); A.pace[i] = r() < 0.2 ? 0 : q(0.3, 2); A.species[i] = Math.floor(r() * 3);
    A.rng[i] = 1 + Math.floor(r() * 4294967294); A.state[i] = r() < 0.05 ? 255 : r() < 0.15 ? 1 : 0; A.fleeT[i] = q(0, 3); A.speed[i] = q(0, 3);
  }
  K.nAnimals = na;
  const M = K.movers; M.n = 4;
  for (let k = 0; k < 4; k++) { M.mx[k] = q(-200, 200); M.my[k] = q(-200, 200); M.mspeed[k] = q(0, 9); M.mkind[k] = k % 2; }
  for (let s = 0; s < 3; s++) { K.speciesTable.flee[s] = q(4, 18); K.speciesTable.fspeed[s] = q(2, 8); K.speciesTable.fleeDur[s] = q(1, 5); }
  K.focus.x = r() < 0.5 ? NaN : q(-100, 100); K.focus.y = K.focus.x === K.focus.x ? q(-100, 100) : NaN;
  return K;
}

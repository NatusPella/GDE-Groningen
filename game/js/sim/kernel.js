// Sim-kern (#1460, v077-b, voorbereiding op de Rust/WASM-kern van v077-a): de enige ingang. Eén frame-arena met alle SoA-sets en
// rasters, en één stap-functie met vaste volgorde. Geen THREE, geen window, geen allocatie per stap na de opwarming.
// De functionele API staat in docs/SIM-KERN-API.md; een WASM-kern vervangt dit bestand 1-op-1 (zelfde veldnamen, zelfde stap).
import { PointGrid } from './grid.js';
import { makeFollowState, makeFollowOut, fillPathS, stepFollow } from './follow.js';
import { makeWalkerState, stepWalkers } from './walkers.js';
import { makeAnimalState, stepAnimals } from './animals.js';
import { PolyStore } from './collide.js';
import { HeightField } from './height.js';

export const SIM_API_VERSION = 1;

/** @param {{cars?:number, walkers?:number, animals?:number, pathPoints?:number}} cap capaciteiten (vast; groeien kan niet zonder nieuwe arena) */
export function createSimKernel(cap = {}) {
  const cars = cap.cars || 256, walkers = cap.walkers || 512, animals = cap.animals || 128, pathPoints = cap.pathPoints || cars * 24;
  return {
    version: SIM_API_VERSION,
    nCars: 0, nWalkers: 0, nAnimals: 0,
    cars: makeFollowState(cars, pathPoints), carOut: makeFollowOut(cars),
    walkers: makeWalkerState(walkers),
    animals: makeAnimalState(animals),
    movers: { n: 0, mx: new Float64Array(32), my: new Float64Array(32), mspeed: new Float64Array(32), mkind: new Uint8Array(32) },
    speciesTable: { flee: new Float64Array(32), fspeed: new Float64Array(32), fleeDur: new Float64Array(32).fill(3) },
    carGrid: new PointGrid(16, 256, 256, cars), walkerGrid: new PointGrid(8, 256, 256, walkers),
    buildings: new PolyStore(32), heights: new HeightField(),
    focus: { x: NaN, y: NaN }, // het midden van de rasters (de speler); NaN = het eerste voertuig of de eerste loper
    near: new Int32Array(512), cand: new Int32Array(256),
    // Een voertuigenlijst voor de lopers: kijkt naar cars (n en velden gedeeld, geen kopie)
    vehicleView: { n: 0, x: null, y: null, angle: null, speed: null, halfLen: null, halfWid: null },
  };
}

/**
 * Eén simulatiestap. Volgorde: autogrid, volgafstand, dierstap, lopersgrid, loperstap. De beller zet de tellers (nCars...) en de
 * invoervelden; de uitvoer staat in carOut (vmax, leader, leaderS, gap), walkers (x, y, angle, arrived, hit, dodged), animals.
 * @returns {object} dezelfde kernel (voor ketenen)
 */
export function stepSim(K, dt) {
  const C = K.cars;
  if (K.nCars) {
    fillPathS(C, K.nCars);
    K.carGrid.centerOn(K.focus.x === K.focus.x ? K.focus.x : C.x[0], K.focus.y === K.focus.y ? K.focus.y : C.y[0]);
    K.carGrid.build(C.x, C.y, K.nCars);
    stepFollow(C, K.nCars, K.carGrid, K.near, K.carOut);
  }
  if (K.nAnimals) stepAnimals(K.animals, K.nAnimals, dt, K.movers, K.speciesTable, null);
  if (K.nWalkers) {
    const W = K.walkers;
    K.walkerGrid.centerOn(K.focus.x === K.focus.x ? K.focus.x : W.x[0], K.focus.y === K.focus.y ? K.focus.y : W.y[0]);
    K.walkerGrid.build(W.x, W.y, K.nWalkers);
    const V = K.vehicleView;
    V.n = K.nCars; V.x = C.x; V.y = C.y; V.angle = C.angle; V.speed = C.speed; V.halfLen = C.halfLen; V.halfWid = C.halfWid;
    stepWalkers(W, K.nWalkers, dt, K.walkerGrid, K.near, K.nCars ? V : null, K.buildings, K.cand);
  }
  return K;
}

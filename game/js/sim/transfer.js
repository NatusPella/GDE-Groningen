// Sim-kern (#1460, v077-b): berichtenlaag voor een worker (of later WASM-module): invoer in, uitvoer uit, als losse typed arrays die
// als transferables kunnen reizen (geen structured-clone van objecten). Pure functies zonder Worker, zodat Node ze test.
// Protocol (versie SIM_API_VERSION):
//   verzoek  { v, dt, n: { cars, walkers, animals, movers }, cars: {veldnaam: TypedArray}, walkers: {...}, animals: {...}, movers: {...} }
//   antwoord { v, cars: { vmax, leader, leaderS, gap }, walkers: { x, y, angle, arrived, hit, dodged }, animals: { x, y, angle, speed, state, startled } }
// De invoerarrays worden in de kernel GEKOPIEERD (set), zodat de beller zijn buffers terugkrijgt als hij ze niet transfereert.
import { stepSim, SIM_API_VERSION } from './kernel.js';

export const CAR_IN = ['x', 'y', 'z', 'angle', 'speed', 'halfLen', 'halfWid', 'driftX', 'driftY', 'room', 'decel', 'id', 'ignoreId', 'passId', 'flags', 'pathX', 'pathY'];
export const WALKER_IN = ['x', 'y', 'angle', 'speed', 'radius', 'tx', 'ty', 'arrive', 'turn', 'state'];
export const ANIMAL_IN = ['x', 'y', 'angle', 'speed', 'homeX', 'homeY', 'homeR', 'tx', 'ty', 'waypointT', 'fleeT', 'pace', 'species', 'rng', 'state'];
export const MOVER_IN = ['mx', 'my', 'mspeed', 'mkind'];
const WALKER_OUT = ['x', 'y', 'angle', 'arrived', 'hit', 'dodged', 'dist'];
const ANIMAL_OUT = ['x', 'y', 'angle', 'speed', 'state', 'startled', 'fleeT', 'tx', 'ty', 'waypointT', 'rng', 'homeX', 'homeY'];

const copyIn = (dst, src, names, n) => { for (const k of names) if (src && src[k] && dst[k]) dst[k].set(n != null && src[k].length > n ? src[k].subarray(0, n) : src[k]); };

/** Verwerkt een verzoek op kernel K en geeft { antwoord, transferables }. */
export function handleSimMessage(K, msg) {
  if (msg.v !== SIM_API_VERSION) throw new Error('sim-kern: versie ' + msg.v + ' != ' + SIM_API_VERSION);
  K.nCars = msg.n.cars | 0; K.nWalkers = msg.n.walkers | 0; K.nAnimals = msg.n.animals | 0; K.movers.n = msg.n.movers | 0;
  copyIn(K.cars, msg.cars, CAR_IN);
  if (msg.cars && msg.cars.pathOff) K.cars.pathOff.set(msg.cars.pathOff);
  copyIn(K.walkers, msg.walkers, WALKER_IN);
  copyIn(K.animals, msg.animals, ANIMAL_IN);
  copyIn(K.movers, msg.movers, MOVER_IN);
  stepSim(K, msg.dt);
  const nc = K.nCars, nw = K.nWalkers, na = K.nAnimals;
  const out = { v: SIM_API_VERSION, cars: { vmax: K.carOut.vmax.slice(0, nc), leader: K.carOut.leader.slice(0, nc), leaderS: K.carOut.leaderS.slice(0, nc), gap: K.carOut.gap.slice(0, nc) }, walkers: {}, animals: {} };
  for (const k of WALKER_OUT) out.walkers[k] = K.walkers[k].slice(0, nw);
  for (const k of ANIMAL_OUT) out.animals[k] = K.animals[k].slice(0, na);
  const transferables = [];
  for (const g of [out.cars, out.walkers, out.animals]) for (const k of Object.keys(g)) transferables.push(g[k].buffer);
  return { antwoord: out, transferables };
}

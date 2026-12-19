// Sim-kern (#1460): de worker (game/js/sim/worker.js) en zijn hoofdthreadkant (game/js/sim/workerhost.js) zonder echte Worker.
// Een nep-'self' vangt de berichten van de worker op; een nep-Worker koppelt SimWorkerHost daaraan. Getoetst: init -> ready,
// een stap via het bericht geeft hetzelfde als handleSimMessage direct, hoogstens één stap tegelijk (step geeft null), terminate.
import assert from 'node:assert/strict';
import { createSimKernel, SIM_API_VERSION } from '../game/js/sim/kernel.js';
import { handleSimMessage } from '../game/js/sim/transfer.js';
import { SimWorkerHost } from '../game/js/sim/workerhost.js';

// nep-self voor de module-worker: postMessage gaat terug naar wie de worker 'draait'
const uitWorker = [];
globalThis.self = { postMessage: (m) => uitWorker.push(m) };
await import('../game/js/sim/worker.js');
const workerOnMessage = globalThis.self.onmessage;
assert.equal(typeof workerOnMessage, 'function', 'de worker zet self.onmessage');

const req = () => ({ v: SIM_API_VERSION, dt: 0.05, n: { cars: 2, walkers: 2, animals: 1, movers: 1 },
  cars: { x: Float64Array.of(0, 8), y: Float64Array.of(0, 0), z: new Float64Array(2), angle: new Float64Array(2), speed: Float64Array.of(10, 5), halfLen: Float64Array.of(2, 2), halfWid: Float64Array.of(1, 1), driftX: new Float64Array(2), driftY: new Float64Array(2), room: Float64Array.of(1, 1), decel: Float64Array.of(6, 6), id: Int32Array.of(1, 2), ignoreId: Int32Array.of(-1, -1), passId: Int32Array.of(-1, -1), flags: new Uint16Array(2), pathX: Float64Array.of(0, 20, 8, 28), pathY: new Float64Array(4), pathOff: Int32Array.of(0, 2, 4) },
  walkers: { x: Float64Array.of(2, 3), y: Float64Array.of(20, 20), angle: new Float64Array(2), speed: Float64Array.of(1.3, 1.3), radius: Float64Array.of(0.3, 0.3), tx: Float64Array.of(10, 10), ty: Float64Array.of(20, 20), arrive: Float64Array.of(1, 1), turn: Float64Array.of(4, 4), state: Uint8Array.of(1, 1) },
  animals: { x: Float64Array.of(1), y: Float64Array.of(0), pace: Float64Array.of(0.6), homeR: Float64Array.of(3), rng: Uint32Array.of(5) },
  movers: { mx: Float64Array.of(100), my: Float64Array.of(100), mspeed: Float64Array.of(0), mkind: Uint8Array.of(0) } });

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. de worker zelf: geen antwoord op een stap voor init, ready na init, een stap = handleSimMessage direct
workerOnMessage({ data: { type: 'step', id: 1, req: req() } });
ok(uitWorker.length === 0, 'een stap voor init geeft geen antwoord');
workerOnMessage({ data: { type: 'init', cap: { cars: 8, walkers: 8, animals: 4 } } });
ok(uitWorker.length === 1 && uitWorker[0].type === 'ready', 'init geeft ready');
workerOnMessage({ data: { type: 'step', id: 7, req: req() } });
const res = uitWorker[1];
ok(res && res.type === 'result' && res.id === 7, 'een stap geeft een result met hetzelfde id');
const direct = handleSimMessage(createSimKernel({ cars: 8, walkers: 8, animals: 4 }), req()).antwoord;
assert.deepEqual(res.res.cars.leader, direct.cars.leader); assert.deepEqual(res.res.walkers.x, direct.walkers.x); n++;
ok(res.res.cars.leader[0] === 1, 'auto 0 rijdt achter auto 1');

// 2. de hoofdthreadkant tegen een nep-Worker die de berichten met een tik vertraging naar de worker doorgeeft
const fake = { posted: [], terminated: false, onmessage: null,
  postMessage(m) { this.posted.push(m); setTimeout(() => { const voor = uitWorker.length; workerOnMessage({ data: m }); for (const a of uitWorker.slice(voor)) this.onmessage({ data: a }); }, 0); },
  terminate() { this.terminated = true; } };
const host = new SimWorkerHost(fake, { cars: 8, walkers: 8, animals: 4 });
ok(fake.posted[0].type === 'init', 'de host stuurt init bij het maken');
await host.ready; n++;
const p = host.step(req());
ok(p instanceof Promise && host.busy, 'een stap loopt');
ok(host.step(req()) === null, 'een tweede stap terwijl er een loopt geeft null');
const a = await p;
ok(!host.busy, 'na het antwoord is de host vrij');
assert.deepEqual(a.cars.vmax, direct.cars.vmax); n++;
host.terminate();
ok(fake.terminated, 'terminate stopt de worker');

delete globalThis.self;
console.log(`sim_worker_test: ${n} controles ok`);

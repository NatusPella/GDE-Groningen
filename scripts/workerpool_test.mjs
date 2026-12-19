// Test van game/js/workers/pool.js: taak-ID's, prioriteit, annuleren, backpressure, fouten, time-out, terugval.
// node:worker_threads is de stand-in voor Worker (zelfde protocol: postMessage/onmessage/onerror).
import { Worker as NodeWorker } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { createPool } from '../game/js/workers/pool.js';

const SRC = `
const { parentPort } = require('node:worker_threads');
parentPort.on('message', (m) => {
  const { id, kind, data } = m;
  if (m.flatPing !== undefined) { parentPort.postMessage({ id, head: true }); parentPort.postMessage({ id, tile: 'T' + m.flatPing, ms: 1 }); return; }
  if (m.pull !== undefined) { parentPort.postMessage({ id, pulled: m.pull }); return; }
  if (kind === 'echo') parentPort.postMessage({ id, result: data, ms: 0.1 });
  else if (kind === 'sum') { const a = new Float64Array(data.buf); let s = 0; for (const v of a) s += v; parentPort.postMessage({ id, result: s, ms: 0.2 }, []); }
  else if (kind === 'slow') setTimeout(() => parentPort.postMessage({ id, result: 'slow', ms: 0 }), data.ms);
  else if (kind === 'throw') parentPort.postMessage({ id, error: 'kapot' });
  else if (kind === 'crash') process.exit(3);
  else if (kind === 'hang') { /* geen antwoord */ }
});`;
// adapter: het Web-Worker-oppervlak bovenop worker_threads
function adapter() {
  const w = new NodeWorker(SRC, { eval: true });
  const api = {
    onmessage: null, onerror: null, onmessageerror: null,
    postMessage: (m, t) => w.postMessage(m, t),
    terminate: () => w.terminate(),
  };
  w.on('message', (data) => api.onmessage && api.onmessage({ data }));
  w.on('error', (e) => api.onerror && api.onerror({ message: e.message, preventDefault() {} }));
  w.on('exit', (c) => { if (c !== 0 && api.onerror) api.onerror({ message: 'exit ' + c, preventDefault() {} }); });
  return api;
}
const fallback = (kind, data) => (kind === 'echo' ? data : kind === 'sum' ? [...new Float64Array(data.buf)].reduce((a, b) => a + b, 0) : kind === 'slow' ? 'main-slow' : Promise.reject(new Error('geen kernel ' + kind)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const ok = (name) => { n++; console.log('ok', name); };

// 1. rondreis en transferable
{
  const pool = createPool({ factory: adapter, fallback, size: 2 });
  assert.equal(await pool.run('echo', { a: 1 }).then((r) => r.a), 1);
  const buf = new Float64Array([1, 2, 3, 4]).buffer;
  const p = pool.run('sum', { buf }, { transfer: [buf] });
  assert.equal(typeof p.id, 'number');
  assert.equal(await p, 10);
  assert.equal(buf.byteLength, 0, 'de buffer is overgedragen');
  assert.equal(pool.stats.byKind.echo.n, 1);
  assert.equal(pool.workerCount, 2);
  pool.terminate();
  ok('rondreis, transferable, tellers');
}
// 2. prioriteit: size 1, openPerWorker 1: wat urgenter is gaat eerst
{
  const pool = createPool({ factory: adapter, fallback, size: 1, openPerWorker: 1 });
  const order = [];
  const first = pool.run('slow', { ms: 40 });
  const lo = pool.run('echo', 'laag', { priority: 50 }).then(() => order.push('laag'));
  const hi = pool.run('echo', 'hoog', { priority: 1 }).then(() => order.push('hoog'));
  const mid = pool.run('echo', 'mid', { priority: 10 }).then(() => order.push('mid'));
  await Promise.all([first, lo, hi, mid]);
  assert.deepEqual(order, ['hoog', 'mid', 'laag']);
  // reprioritize
  const p1 = pool.run('slow', { ms: 30 });
  const a = pool.run('echo', 'a', { priority: 5 }); const b = pool.run('echo', 'b', { priority: 6 });
  const o2 = []; a.then(() => o2.push('a')); b.then(() => o2.push('b'));
  assert.ok(pool.reprioritize(b.id, 1));
  await Promise.all([p1, a, b]);
  assert.deepEqual(o2, ['b', 'a']);
  pool.terminate();
  ok('prioriteit en herprioriteren');
}
// 3. annuleren: wachtend, onderweg, en met signal
{
  const pool = createPool({ factory: adapter, fallback, size: 1, openPerWorker: 1 });
  const run1 = pool.run('slow', { ms: 40 });
  const w = pool.run('echo', 'x');
  assert.equal(pool.queued, 1);
  assert.ok(w.cancel());
  await assert.rejects(w, (e) => e.code === 'CANCELLED');
  assert.equal(pool.queued, 0);
  const inflight = pool.run('slow', { ms: 20 });
  const ac = new AbortController();
  const sig = pool.run('echo', 'y', { signal: ac.signal });
  ac.abort();
  await assert.rejects(sig, (e) => e.code === 'CANCELLED');
  assert.equal(await run1, 'slow');
  inflight.cancel();
  await assert.rejects(inflight, (e) => e.code === 'CANCELLED');
  await sleep(40);
  assert.equal(await pool.run('echo', 'daarna'), 'daarna', 'de pool werkt door na annuleren');
  assert.equal(pool.stats.cancelled, 3);
  const pre = new AbortController(); pre.abort();
  await assert.rejects(pool.run('echo', 1, { signal: pre.signal }), (e) => e.code === 'CANCELLED');
  pool.terminate();
  ok('annuleren');
}
// 4. backpressure
{
  const pool = createPool({ factory: adapter, fallback, size: 1, openPerWorker: 1, maxQueue: 3 });
  const busy = pool.run('slow', { ms: 40 });
  const ps = [5, 6, 7].map((p) => pool.run('echo', p, { priority: p }));
  assert.equal(pool.pressure, 1);
  // een slechter werk dan alles wat wacht wordt zelf geweigerd
  await assert.rejects(pool.run('echo', 99, { priority: 99 }), (e) => e.code === 'BACKPRESSURE');
  // een urgenter werk verdringt het slechtste (7)
  const urgent = pool.run('echo', 1, { priority: 1 });
  await assert.rejects(ps[2], (e) => e.code === 'BACKPRESSURE');
  const rest = await Promise.all([busy, ps[0], ps[1], urgent]);
  assert.equal(rest[3], 1);
  assert.equal(pool.stats.refused, 2);
  pool.terminate();
  ok('backpressure');
}
// 5. fouten: een kernelfout verwerpt, een crash geeft terugval + nieuwe worker
{
  const pool = createPool({ factory: adapter, fallback, size: 1, openPerWorker: 1 });
  await assert.rejects(pool.run('throw', 1), (e) => e.code === 'KERNEL' && /kapot/.test(e.message));
  assert.equal(await pool.run('echo', 'nog goed'), 'nog goed');
  // 'crash' sterft in de worker; de taak valt terug op de hoofdthread (daar bestaat geen kernel 'crash': verworpen), pool herstelt
  await assert.rejects(pool.run('crash', 1));
  assert.ok(pool.stats.deaths >= 1 && pool.stats.restarts >= 1);
  assert.equal(await pool.run('echo', 'herstel'), 'herstel');
  pool.terminate();
  ok('kernelfout, crash en herstart');
}
// 6. time-out: een stille worker gaat dood, de taak loopt via de terugval
{
  const pool = createPool({ factory: adapter, fallback, size: 1, openPerWorker: 1, timeoutMs: 60 });
  const r = await pool.run('slow', { ms: 5000 });
  assert.equal(r, 'main-slow');
  assert.equal(pool.stats.timeouts, 1);
  assert.equal(pool.stats.fallbackRuns, 1);
  pool.terminate();
  ok('time-out met terugval');
}
// 7. zonder Worker: alles via de hoofdthread, één per macrotaak; zonder terugval een nette fout
{
  const pool = createPool({ factory: null, fallback, size: 2 });
  assert.equal(pool.workerCount, 0);
  const rs = await Promise.all([1, 2, 3].map((i) => pool.run('echo', i, { priority: 3 - i })));
  assert.deepEqual(rs, [1, 2, 3]);
  assert.equal(pool.stats.fallbackRuns, 3);
  const kaal = createPool({ factory: () => { throw new Error('geen Worker'); } });
  await assert.rejects(kaal.run('echo', 1), (e) => e.code === 'NO_WORKER');
  pool.terminate();
  ok('zonder Worker');
}
// 8. onStat en terminate
{
  const seen = [];
  const pool = createPool({ factory: adapter, fallback, size: 1, onStat: (k, rec) => seen.push([k, rec.where]) });
  await pool.run('echo', 1);
  assert.deepEqual(seen, [['echo', 'worker']]);
  const wait = pool.run('slow', { ms: 5000 });
  pool.terminate();
  await assert.rejects(wait, (e) => e.code === 'STOPPED');
  await assert.rejects(pool.run('echo', 1), (e) => e.code === 'STOPPED');
  ok('onStat en terminate');
}
// 9. lanes, lazy en de toelage per frame (zoals geojobs.js ze gebruikt)
{
  const made = [];
  const pool = createPool({ factory: (i) => { made.push(i); return adapter(); }, fallback, size: 2, lazy: true, openPerWorker: 3, perFrame: 2 });
  assert.equal(made.length, 0, 'lazy: nog geen worker');
  assert.ok(pool.ensure(0)); assert.deepEqual(made, [0]);
  const ps = [];
  for (let i = 0; i < 5; i++) ps.push(pool.run('slow', { ms: 30 }, { lane: 0 }));
  assert.equal(pool.inFlightOn(0), 2, 'twee per frame');
  assert.equal(pool.queuedOn(0), 3);
  pool.newFrame();
  assert.equal(pool.inFlightOn(0), 3, 'een nieuw frame geeft er twee, het plafond van drie houdt');
  const second = pool.run('echo', 'lane1', { lane: 1 });
  assert.deepEqual(made, [0, 1], 'lane 1 wordt pas bij zijn eerste taak gemaakt');
  assert.equal(await second, 'lane1');
  // immediate negeert de toelage maar niet het plafond
  const quick = pool.run('echo', 'nu', { lane: 1, immediate: true });
  assert.equal(await quick, 'nu');
  await Promise.all(ps.map((p) => p.then(() => {}, () => {})));
  pool.terminate();
  ok('lanes, lazy, toelage per frame');
}
// 10. fatal: de eerste fout stopt alle workers, alles gaat naar de terugval, onFail meldt het één keer
{
  const told = [];
  const pool = createPool({ factory: () => adapter(), fallback, size: 2, fatal: true, openPerWorker: 1, onFail: (r, c) => told.push([r, c]) });
  const a = pool.run('slow', { ms: 5000 }, { lane: 0 });
  const b = pool.run('echo', 'wacht', { lane: 0 });
  const c = pool.run('echo', 'andere lane', { lane: 1 });
  assert.equal(await c, 'andere lane');
  // een kernelfout is fataal: ook die taak gaat naar de terugval (die hier geen kernel 'throw' heeft)
  await assert.rejects(pool.run('throw', 1, { lane: 1 }), /geen kernel throw/);
  assert.ok(pool.failed);
  assert.equal(await a, 'main-slow', 'de open taak liep op de hoofdthread verder');
  assert.equal(await b, 'wacht');
  assert.equal(told.length, 1);
  assert.equal(await pool.run('echo', 'daarna'), 'daarna', 'na de fout alles via de terugval');
  pool.terminate();
  ok('fatal');
}
// 11. protocol flat, intercept en post (de tegeldecoder)
{
  const pool = createPool({ factory: () => adapter(), fallback: (k, d) => 'fb' + d.flatPing, size: 1, protocol: 'flat' });
  const seen = [];
  const r = await new Promise((resolve, reject) => {
    const h = pool.submit('decode', { flatPing: 7 }, {
      orig: { flatPing: 7 },
      intercept: (msg, ctl) => { seen.push(Object.keys(msg).join()); if (msg.head) { assert.ok(pool.post(h.id, { pull: 3 })); return true; } if (msg.pulled !== undefined) { seen.push('pulled' + msg.pulled); return true; } if (msg.tile) { ctl.settle(true, msg.tile); return true; } return false; },
    }, (err, res) => (err ? reject(err) : resolve(res)));
  });
  assert.equal(r, 'T7');
  assert.ok(seen.some((s) => s === 'pulled3') || seen.length >= 2);
  assert.equal(pool.post(9999, {}), false);
  pool.terminate();
  ok('flat protocol, intercept en post');
}
// 12. onEmpty als de laatste worker valt en niet terugkomt
{
  let empty = 0;
  const pool = createPool({ factory: adapter, fallback, size: 1, maxRestarts: 1, onEmpty: () => empty++ });
  await assert.rejects(pool.run('crash', 1));
  assert.ok(pool.stats.restarts >= 1);
  await assert.rejects(pool.run('crash', 1));
  await sleep(50);
  assert.equal(empty, 1);
  assert.equal(await pool.run('echo', 'fb'), 'fb');
  pool.terminate();
  ok('onEmpty');
}
console.log(`workerpool_test: ${n} groepen ok`);
process.exit(0);

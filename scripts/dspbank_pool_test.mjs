// sfx/dsp.js createBank op de workerpool: het antwoord van de worker wordt een buffer, een gestorven worker laat de aanvraag op de
// hoofdthread renderen, en zonder worker gaat het meteen synchroon.
//   node scripts/dspbank_pool_test.mjs
import assert from 'node:assert/strict';
const { bufferNames, renderData } = await import('../game/js/sfx/dsp.js');
await import('../game/js/sfx/fxbank.js');
const name = bufferNames().find((n) => { const r = renderData(n, 8000); return r && r.chs && r.chs[0].length < 40000; });
assert.ok(name, 'een korte sample om mee te testen');
const ctx = { sampleRate: 8000, createBuffer: (c, n, sr) => ({ ch: Array.from({ length: c }, () => new Float32Array(n)), getChannelData(i) { return this.ch[i]; }, sr }) };
const workers = [];
class NepWorker {
  constructor() { this.dead = false; workers.push(this); }
  postMessage(m) {
    if (this.stil) return;
    if (this.sterf) { queueMicrotask(() => this.onerror && this.onerror({ message: 'dood', preventDefault() {} })); return; }
    const r = renderData(m.data.name, m.data.rate);
    queueMicrotask(() => this.onmessage({ data: { id: m.id, result: { name: m.data.name, sr: r.sr, chs: r.chs }, ms: 1 } }));
  }
  terminate() { this.dead = true; }
}
globalThis.Worker = NepWorker;
const { createBank } = await import('../game/js/sfx/dsp.js');
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
let n = 0; const ok = (m) => { n++; console.log('ok', m); };
{
  const b = createBank(ctx);
  assert.equal(b.get(name), null, 'eerst nog niets');
  assert.equal(b.pending(), 1);
  await tick();
  assert.ok(b.get(name) && b.has(name), 'het antwoord van de worker is een buffer');
  assert.equal(b.pending(), 0);
  b.close();
  ok('worker levert de buffer');
}
{
  workers.length = 0;
  const b = createBank(ctx);
  workers[0].sterf = true;
  b.get(name);
  await tick(60);
  assert.ok(b.has(name), 'de dode worker: de hoofdthread rendert wat gevraagd was');
  assert.equal(b.pending(), 0);
  b.close();
  ok('gestorven worker: terugval');
}
{
  const b = createBank(ctx, { sync: true });
  assert.ok(b.get(name), 'sync: meteen een buffer');
  ok('sync');
}
console.log(`dspbank_pool_test: ${n} groepen ok`);
process.exit(0);

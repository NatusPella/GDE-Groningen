// Een nieuwe 'rand'-tag (wanted) die een lopende vervangt: de vervangen tag rondt zijn belofte (done) toch af (AI-review 28-11).
// Met een minimale nep-DOM en nep-timers, zonder Electron.   node scripts/bigmoment_rand_test.mjs
import assert from 'node:assert/strict';

const timers = []; let nowMs = 0;
globalThis.setTimeout = (f, ms) => { timers.push({ f, at: nowMs + ms, id: timers.length + 1, live: true }); return timers.length; };
globalThis.clearTimeout = (id) => { const t = timers[id - 1]; if (t) t.live = false; };
const advance = (ms) => { nowMs += ms; for (let more = true; more;) { more = false; for (const t of timers) if (t.live && t.at <= nowMs) { t.live = false; t.f(); more = true; } } };
const el = () => { const e = { style: {}, children: [], dataset: {}, offsetHeight: 20, setAttribute() {}, remove() { e.gone = true; }, appendChild(c) { e.children.push(c); }, querySelector: () => null, getBoundingClientRect: () => ({ bottom: 0 }), classList: { add() {}, remove() {}, contains: () => false } }; return e; };
globalThis.document = { createElement: el, head: el(), body: Object.assign(el(), { classList: { add() {}, remove() {} } }), querySelector: () => null, addEventListener() {}, removeEventListener() {} };
globalThis.window = { innerHeight: 720, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) };
globalThis.requestAnimationFrame = (f) => f();
globalThis.performance = globalThis.performance || { now: () => nowMs };

const { showBigMoment } = await import('../game/js/bigmoment.js');
let n = 0;
const t = (name, f) => { n++; return Promise.resolve().then(f).catch((e) => { console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; }); };

await t('een nieuwe rand vervangt een lopende: beide done-beloften lossen op', async () => {
  const a = showBigMoment({ soort: 'wanted' });
  assert.ok(a && a.done, 'de eerste tag is getoond');
  let aKlaar = false; a.done.then(() => { aKlaar = true; });
  advance(100);
  const b = showBigMoment({ soort: 'wanted' });
  assert.ok(b && b.done, 'de tweede tag is getoond');
  await Promise.resolve(); await Promise.resolve();
  assert.equal(aKlaar, true, 'de vervangen tag rondt zijn belofte af');
  let bKlaar = false; b.done.then(() => { bKlaar = true; });
  advance(3000); advance(1000);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(bKlaar, true, 'de laatste tag rondt na zijn eigen timeout af');
});
if (!process.exitCode) console.log(`bigmoment_rand_test: ${n}/${n} ok`);

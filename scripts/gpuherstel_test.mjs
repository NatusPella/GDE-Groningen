// Zacht herstel na een verloren WebGL-context: toestand, tellers, sluier en
// kijkafstandsramp (game/js/gpuherstel.js) en de proces-regels van de desktopschil.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const G = await import('../game/js/gpuherstel.js');
const require = createRequire(import.meta.url);
const E = require('../desktop/gpuevents.cjs');

// beginstand
const s = G.createGpuState();
assert.equal(s.phase, 'ok');
assert.equal(G.rampAt(s, 0), 1);
assert.equal(G.veilAt(s, 0), 0);

// verlies: teller, reden, sluier dicht, ramp op de beginwaarde
G.noteLost(s, 1000, 'GPU reset');
assert.equal(s.lost, 1);
assert.equal(s.phase, 'lost');
assert.equal(s.lastReason, 'GPU reset');
assert.equal(G.veilAt(s, 1500), 1);
assert.equal(G.rampAt(s, 1500), G.RAMP_START);
assert.match(G.veilText(s, 1500), /even weg/);
assert.match(G.veilText(s, 1000 + G.STUCK_MS + 1), /sluit het spel/);

// een tweede verlies zonder reden krijgt een nette tekst
G.noteLost(s, 1200, '');
assert.equal(s.lost, 2);
assert.match(s.lastReason, /onbekend/);

// herstel: teller, herbouwtijd, sluier houdt vast en vervaagt, ramp groeit monotoon naar 1
G.noteRestored(s, 2000);
assert.equal(s.restored, 1);
assert.equal(s.phase, 'recovering');
assert.equal(s.lastRebuildAt, 2000);
// de wereld staat snel weer (drie keer op rij klaar binnen HOLD_MS): dan de oude timing
for (const t of [100, 200, 300]) G.noteWorldCheck(s, 2000 + t, true);
assert.equal(s.readyAt, 2300);
assert.equal(G.veilAt(s, 2000 + G.HOLD_MS), 1);
assert.ok(G.veilAt(s, 2000 + G.HOLD_MS + G.FADE_OUT_MS / 2) > 0 && G.veilAt(s, 2000 + G.HOLD_MS + G.FADE_OUT_MS / 2) < 1);
assert.equal(G.veilAt(s, 2000 + G.HOLD_MS + G.FADE_OUT_MS), 0);
let prev = 0;
for (let t = 0; t <= G.RECOVER_MS; t += 250) {
  const r = G.rampAt(s, 2000 + t);
  assert.ok(r >= prev - 1e-9 && r >= G.RAMP_START - 1e-9 && r <= 1 + 1e-9, `ramp ${r}`);
  prev = r;
}
assert.equal(G.rampAt(s, 2000 + G.RECOVER_MS), 1);
assert.match(G.veilText(s, 2100), /hersteld/);

// een dubbel herstelbericht telt niet
G.noteRestored(s, 2100);
assert.equal(s.restored, 1);
assert.equal(s.lastRebuildAt, 2000);

// na de ramp is de stand weer normaal
assert.equal(G.stepPhase(s, 2000 + G.RECOVER_MS - 1), 'recovering');
assert.equal(G.stepPhase(s, 2000 + G.RECOVER_MS), 'ok');
assert.equal(G.veilAt(s, 2000 + G.RECOVER_MS + 5), 0);

// #1032 (S9): de sluier blijft dekkend tot de wereld weer staat, niet een vaste HOLD_MS
{
  const w = G.createGpuState();
  G.noteLost(w, 0, 'x');
  G.noteRestored(w, 1000);
  assert.equal(G.veilAt(w, 1000 + G.HOLD_MS + G.FADE_OUT_MS), 1, 'zonder klaar-melding blijft de sluier dicht (eerst: al weg, met een lege wereld eronder)');
  G.noteWorldCheck(w, 2000, true); G.noteWorldCheck(w, 2250, true); G.noteWorldCheck(w, 2500, false);
  assert.equal(w.readyAt, 0, 'een nee zet de reeks terug');
  for (const t of [2750, 3000, 3250]) G.noteWorldCheck(w, t, true);
  assert.equal(w.readyAt, 3250);
  assert.equal(G.veilAt(w, 3250), 1);
  assert.ok(G.veilAt(w, 3250 + G.FADE_OUT_MS / 2) > 0 && G.veilAt(w, 3250 + G.FADE_OUT_MS / 2) < 1, 'vervaagt pas daarna');
  assert.equal(G.veilAt(w, 3250 + G.FADE_OUT_MS), 0);
  assert.match(G.veilText(w, 3000), /bouwt zich weer op/);
  G.noteWorldCheck(w, 9000, false);
  assert.equal(w.readyAt, 3250, 'na klaar verandert een latere meting niets');
  // de wereld komt nooit: na WORLD_WAIT_MS toch weg, en de fase wordt pas ok als de sluier weg is
  const n = G.createGpuState();
  G.noteLost(n, 0, 'x');
  G.noteRestored(n, 1000);
  assert.equal(G.veilAt(n, 1000 + G.WORLD_WAIT_MS), 1);
  assert.ok(G.veilAt(n, 1000 + G.WORLD_WAIT_MS + 10) < 1);
  assert.equal(G.veilAt(n, 1000 + G.WORLD_WAIT_MS + G.FADE_OUT_MS), 0);
  assert.equal(G.stepPhase(n, 1000 + G.RECOVER_MS), 'recovering', 'de sluier is nog dicht: nog geen ok');
  assert.equal(G.stepPhase(n, 1000 + G.WORLD_WAIT_MS + G.FADE_OUT_MS), 'ok');
  // een nieuw herstel begint opnieuw te wachten
  G.noteLost(w, 20000, 'y');
  G.noteRestored(w, 21000);
  assert.equal(w.readyAt, 0);
  assert.equal(G.veilAt(w, 21000 + G.HOLD_MS + G.FADE_OUT_MS), 1);
  // de bedrading: scene3d geeft een ready-haak mee die op frames, shaders en de buurt kijkt
  const src = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
  assert.ok(/ready: \(\) => \{[^\n]*readyCounts\(lastUpdateWorld\)[^\n]*rc\.gpu === 0/.test(src), 'scene3d: hooks.ready');
}

// tweede verlies na herstel telt door; een nieuw verlies midden in het herstel ook
G.noteLost(s, 20000, 'nogmaals');
G.noteRestored(s, 20500);
G.noteLost(s, 21000, 'tijdens herstel');
assert.equal(s.lost, 4);
assert.equal(s.phase, 'lost');
assert.equal(G.rampAt(s, 21000), G.RAMP_START);

// bewuste kwaliteitswissel: korte sluier zonder fase te veranderen
const q = G.createGpuState();
G.noteVeil(q, 100, 700, 'Beeld wordt aangepast.');
assert.equal(G.veilAt(q, 500), 1);
assert.equal(G.veilAt(q, 801), 0);
assert.equal(q.phase, 'ok');
assert.equal(G.rampAt(q, 500), 1);

// technische info: Nederlands, met tellers, tijd sinds herbouw en reden
const lines = G.describeGpu(s, 25000);
assert.match(lines[0], /verloren: 4x, hersteld: 2x/);
assert.match(lines[1], /5 s geleden/);
assert.match(lines[2], /tijdens herstel/);
assert.equal(G.describeGpu(G.createGpuState(), 0)[1], 'Laatste herbouw van de wereld: nog niet');
G.noteExternal(s, 'GPU-proces weggevallen (crashed)');
assert.match(G.describeGpu(s, 25000)[4], /: 1, laatste: GPU-proces/);
assert.equal(G.sinceText(200000), '3 min geleden');

// desktopschil: welke meldingen tellen, en de herlaadgrens
assert.equal(E.describeGone('child', { type: 'GPU', reason: 'crashed', exitCode: 3 }), 'GPU-proces weggevallen (crashed, code 3)');
assert.equal(E.describeGone('child', { type: 'Utility', reason: 'crashed' }), null);
assert.equal(E.describeGone('child', { type: 'GPU', reason: 'clean-exit' }), null);
assert.match(E.describeGone('render', { reason: 'oom' }), /^Renderproces weggevallen \(oom\)/);
let h = [];
let r1 = E.reloadAllowed(h, 1000); assert.ok(r1.ok); h = [1000];
let r2 = E.reloadAllowed(h, 2000); assert.ok(r2.ok); h = [1000, 2000];
assert.ok(!E.reloadAllowed(h, 3000).ok);
assert.ok(E.reloadAllowed(h, 62000).ok);

// Gedrag van de luisteraars (#1032): een verloren context herbouwt niets; pas het herstel zet de omgevings- en schaduwkaart opnieuw
// (een keer per herstel), en een tweede verlies telt mee. De wereld zelf (scene, tegels) wordt nergens aangeraakt.
{
  const fn = {};
  const canvas = { addEventListener: (t, f) => { fn[t] = f; } };
  const log = [];
  globalThis.document = { body: { appendChild() {}, classList: { contains: () => false, add() {}, remove() {} } }, createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {}, setAttribute() {} }), getElementById: () => null };
  G.watchGpuRecovery(canvas, 'test', { reset: () => log.push('reset'), ramp: () => log.push('ramp'), note: (t) => log.push(t) });
  const v0 = G.gpuState.lost;
  let prevented = false;
  fn.webglcontextlost({ preventDefault: () => { prevented = true; }, statusMessage: 'test' });
  assert.ok(!log.includes('reset'), 'bij verlies niets herbouwen');
  assert.equal(G.gpuState.lost, v0 + 1);
  fn.webglcontextrestored();
  assert.equal(log.filter((x) => x === 'reset').length, 1, 'een herstel zet de GPU-kaarten een keer opnieuw');
  assert.ok(log.some((x) => /context terug/.test(x)));
  fn.webglcontextlost({ statusMessage: 'nog een keer' });
  fn.webglcontextrestored();
  assert.equal(log.filter((x) => x === 'reset').length, 2, 'tweede verlies: weer precies een reset');
  assert.equal(G.gpuState.lost, v0 + 2);
}

console.log('gpuherstel_test: ok');
process.exit(0); // de kijkafstandsramp tikt nog even door

// Test van de spelbot-borging (scripts/bot/borging_keur.mjs en het paginascript van scripts/bot/borging.mjs, #1460): een geslaagde
// run is JA met de juiste getallen, elke grens die overschreden wordt geeft NEE met een reden, het fps-histogram telt goed op, en
// het paginascript is een geldig functielichaam dat bot.page.js omhult.
// Draaien: node scripts/bot_borging_test.mjs
import assert from 'node:assert/strict';
import { keurBorging, fpsUitHistogram, regel, GRENZEN } from './bot/borging_keur.mjs';
import { paginaScript } from './bot/borging.mjs';

let n = 0;
const t = (naam, f) => { f(); n++; };
const stap = (id, event, outcome) => ({ type: 'step', event, id, ...(outcome ? { outcome } : {}) });
const goed = () => [
  { type: 'meta', seed: 7 },
  stap('M01', 'begin'), stap('M01', 'end', 'klaar'), stap('M02', 'begin'), stap('M02', 'end', 'klaar'), stap('M03', 'begin'), stap('M03', 'end', 'klaar'), stap('M04', 'begin'),
  { type: 'fps-hist', h: [[16, 900], [17, 80], [33, 20]], n: 1000 },
  { type: 'fps-hist', h: [[16, 950], [120, 2]], n: 952 },
  { type: 'einde', result: 'KLAAR', gameS: 1500 },
  { type: 'bijbaan-ronde', id: 'verhuizing', gestart: true, geldWinst: 22, herstart: true },
];
const res = { result: 'KLAAR', reason: 'tot stap M04', gameSeconds: 1500, wallSeconds: 1300 };

t('fps uit het histogram: p5 en p50, haperingen boven 100 ms', () => {
  const f = fpsUitHistogram(goed());
  assert.equal(f.n, 1952);
  assert.equal(f.fpsP50, 62.5);
  assert.equal(f.fpsP5, 58.8, '95e percentiel van de frametijd is 17 ms');
  assert.equal(f.haperingen, 2);
  assert.deepEqual(fpsUitHistogram([]), { n: 0, fpsP5: null, fpsP50: null, haperingen: 0 });
});

t('een geslaagde run: JA met de getallen', () => {
  const k = keurBorging({ events: goed(), result: res, runLog: '' });
  assert.equal(k.ok, true, k.redenen.join('; '));
  assert.deepEqual(k.getallen, { missies: 3, gameS: 1500, wallS: 1300, fpsP5: 58.8, fpsP50: 62.5, haperingen: 2, nan: 0, consoleFouten: 0, vast: 0, bijbaan: 1 });
  assert.match(regel(k), /^spelbot-borging: JA; missies 3/);
});

t('elke grens geeft NEE met een reden', () => {
  const zonder = (pred) => goed().filter((e) => !pred(e));
  const reden = (events, r = res, log = '') => keurBorging({ events, result: r, runLog: log }).redenen.join(' | ');
  assert.match(reden(goed().map((e) => (e.id === 'M02' && e.event === 'end' ? { ...e, outcome: 'tijd op' } : e))), /M02 niet gehaald \(tijd op\)/);
  assert.match(reden(zonder((e) => e.id === 'M04')), /stap M04 niet bereikt/);
  assert.match(reden(goed(), { ...res, wallSeconds: GRENZEN.maxWallS + 1 }), /wandtijd/);
  assert.match(reden(goed().map((e) => (e.type === 'einde' ? { ...e, gameS: GRENZEN.maxGameS + 5 } : e))), /speltijd/);
  assert.match(reden(zonder((e) => e.type === 'fps-hist')), /geen frametijden/);
  assert.match(reden([...zonder((e) => e.type === 'fps-hist'), { type: 'fps-hist', h: [[200, 50]], n: 50 }]), /fps p5 5 < 12/);
  assert.match(reden(goed(), res, 'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN.'), /1 NaN-waarschuwing/);
  assert.match(reden([...goed(), { type: 'console', level: 'error', msg: 'TypeError: x is undefined' }]), /1 consolefout/);
  assert.match(reden(goed(), res, "ReferenceError: Cannot access 'w' before initialization"), /tdz/);
  assert.match(reden(zonder((e) => e.type === 'bijbaan-ronde')), /bijbaan verhuizing: niet gespeeld/);
  assert.match(reden(goed().map((e) => (e.type === 'bijbaan-ronde' ? { ...e, herstart: false } : e))), /herstart false/);
  assert.equal(keurBorging({ events: [...goed(), { type: 'stuck' }, { type: 'timeout' }], result: res }).getallen.vast, 2, 'vastlopers tellen als getal');
});

t('paginascript: meter, bot.page.js als functielichaam en de bijbaanronde', () => {
  const p = paginaScript();
  assert.match(p, /fps-hist/);
  assert.match(p, /const __borgingBot = await \(async \(\) => \{/);
  assert.match(p, /bijbaan-ronde/);
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  assert.doesNotThrow(() => new AsyncFunction(p), 'het paginascript moet als async functielichaam compileren (zoals --perf-script het draait)');
});

console.log(`bot_borging_test: ${n} groepen OK`);

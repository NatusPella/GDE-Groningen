// Test van de spelbot-borging (scripts/bot/borging_keur.mjs en het paginascript van scripts/bot/borging.mjs, #1460): een geslaagde
// run is JA met de juiste getallen, elke grens die overschreden wordt geeft NEE met een reden, het fps-histogram telt goed op, een
// tweede Electron maakt de fps 'niet gemeten' (geen NEE), en het paginascript is een geldig functielichaam dat bot.page.js omhult.
// Draaien: node scripts/bot_borging_test.mjs
import assert from 'node:assert/strict';
import { keurBorging, fpsUitHistogram, regel, GRENZEN } from './bot/borging_keur.mjs';
import { paginaScript, telSlots } from './bot/borging.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let n = 0;
const t = (naam, f) => { f(); n++; };
const stap = (id, event, outcome) => ({ type: 'step', event, id, ...(outcome ? { outcome } : {}) });
const goed = () => [
  { type: 'meta', seed: 7 },
  stap('M00', 'begin'), stap('M00', 'end', 'klaar'), stap('M01', 'begin'), stap('M01', 'end', 'klaar'), stap(GRENZEN.tot, 'begin'),
  { type: 'fps-hist', h: [[16, 900], [17, 80], [33, 20]], n: 1000 },
  { type: 'fps-hist', h: [[16, 950], [120, 2]], n: 952 },
  { type: 'einde', result: 'KLAAR', gameS: 900 },
  { type: 'bijbaan-ronde', id: 'verhuizing', gestart: true, geldWinst: 22, herstart: true },
  { type: 'vrij-rijden', s: 120.2, afstand: 980, vast: 0, routes: 1 },
];
const res = { result: 'KLAAR', reason: `tot stap ${GRENZEN.tot}`, gameSeconds: 900, wallSeconds: 1100 };

t('de vaste set is kort: M01, de stap erna, een bijbaan en vrij rijden', () => {
  assert.deepEqual(GRENZEN.missies, ['M01']);
  assert.equal(GRENZEN.tot, 'N1');
  assert.equal(GRENZEN.bijbaan, 'verhuizing');
  assert.equal(GRENZEN.vrijRijdenS, 120);
});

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
  assert.deepEqual(k.getallen, { missies: 1, gameS: 900, wallS: 1100, fpsP5: 58.8, fpsP50: 62.5, haperingen: 2, nan: 0, consoleFouten: 0, vast: 0, bijbaan: 1, vrijRijdenM: 980 });
  assert.match(regel(k), /^spelbot-borging: JA; missies 1/);
  assert.match(regel(k), /vrij rijden 980 m/);
});

t('elke grens geeft NEE met een reden', () => {
  const zonder = (pred) => goed().filter((e) => !pred(e));
  const reden = (events, r = res, log = '') => keurBorging({ events, result: r, runLog: log }).redenen.join(' | ');
  assert.match(reden(goed().map((e) => (e.id === 'M01' && e.event === 'end' ? { ...e, outcome: 'tijd op' } : e))), /M01 niet gehaald \(tijd op\)/);
  assert.match(reden(zonder((e) => e.id === GRENZEN.tot), { ...res, result: 'TIMEOUT', reason: 'echte tijd op' }), /stap N1 niet bereikt \(run stopte met TIMEOUT/);
  assert.match(reden(goed(), { ...res, wallSeconds: GRENZEN.maxWallS + 1 }), /wandtijd/);
  assert.match(reden(goed().map((e) => (e.type === 'einde' ? { ...e, gameS: GRENZEN.maxGameS + 5 } : e))), /speltijd/);
  assert.match(reden(zonder((e) => e.type === 'fps-hist')), /geen frametijden/);
  assert.match(reden([...zonder((e) => e.type === 'fps-hist'), { type: 'fps-hist', h: [[200, 50]], n: 50 }]), /fps p5 5 < 12/);
  assert.match(reden(goed(), res, 'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN.'), /1 NaN-waarschuwing/);
  assert.match(reden([...goed(), { type: 'console', level: 'error', msg: 'TypeError: x is undefined' }]), /1 consolefout/);
  assert.match(reden(goed(), res, "ReferenceError: Cannot access 'w' before initialization"), /tdz/);
  assert.match(reden(zonder((e) => e.type === 'bijbaan-ronde')), /bijbaan verhuizing: niet gespeeld/);
  assert.match(reden(goed().map((e) => (e.type === 'bijbaan-ronde' ? { ...e, herstart: false } : e))), /herstart false/);
  assert.match(reden(zonder((e) => e.type === 'vrij-rijden')), /vrij rijden: niet gereden/);
  assert.match(reden(goed().map((e) => (e.type === 'vrij-rijden' ? { ...e, afstand: 120 } : e))), /vrij rijden: 120 m in 120 s < 400 m/);
  assert.match(reden(goed().map((e) => (e.type === 'vrij-rijden' ? { ...e, s: 40 } : e))), /vrij rijden: maar 40 s van 120 s/);
  assert.match(reden(goed().map((e) => (e.type === 'vrij-rijden' ? { ...e, fout: 'geen route' } : e))), /vrij rijden: geen route/);
  assert.equal(keurBorging({ events: [...goed(), { type: 'stuck' }, { type: 'timeout' }], result: res }).getallen.vast, 2, 'vastlopers tellen als getal');
});

t('een tweede Electron: fps niet gemeten, geen NEE en geen getal', () => {
  const traag = [...goed().filter((e) => e.type !== 'fps-hist'), { type: 'fps-hist', h: [[200, 50]], n: 50 }];
  const k = keurBorging({ events: traag, result: res, exclusief: false });
  assert.equal(k.ok, true, k.redenen.join('; '));
  assert.equal(k.getallen.fpsP5, null);
  assert.equal(k.getallen.fpsP50, null);
  assert.match(k.meldingen.join(' '), /fps niet gemeten: er draaide een tweede Electron/);
  assert.match(regel(k), /fps niet gemeten \(tweede Electron\)/);
  // zonder meting (een oude run) telt de fps zoals vroeger
  assert.match(keurBorging({ events: traag, result: res }).redenen.join(' '), /fps p5 5 < 12/);
});

t('slots tellen: alleen de mappen electron-1..3', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-slots-'));
  try {
    assert.equal(telSlots(d), 0);
    fs.mkdirSync(path.join(d, 'electron-1')); fs.mkdirSync(path.join(d, 'electron-3')); fs.mkdirSync(path.join(d, 'stage'));
    assert.equal(telSlots(d), 2);
    assert.equal(telSlots(path.join(d, 'bestaat-niet')), 0);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

t('paginascript: meter, bot.page.js als functielichaam, de bijbaanronde en vrij rijden', () => {
  const p = paginaScript();
  assert.match(p, /fps-hist/);
  assert.match(p, /const __borgingBot = await \(async \(\) => \{/);
  assert.match(p, /bijbaan-ronde/);
  assert.match(p, /vrij-rijden/);
  assert.match(p, /B\.time\(\) - g0 < 120 /);
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  assert.doesNotThrow(() => new AsyncFunction(p), 'het paginascript moet als async functielichaam compileren (zoals --perf-script het draait)');
});

t('de run stopt op "tot stap N1" vóór het begin-event van N1: dat telt als bereikt (run 10-12)', () => {
  const ev = goed().filter((e) => e.id !== GRENZEN.tot).map((e) => (e.type === 'einde' ? { ...e, reason: 'tot stap ' + GRENZEN.tot } : e));
  assert.ok(!keurBorging({ events: ev, result: res }).redenen.some((r) => /niet bereikt/.test(r)));
  assert.ok(!keurBorging({ events: ev, result: {} }).redenen.some((r) => /niet bereikt/.test(r)), 'ook alleen uit het einde-event');
  // de run stopt in M01 op "tot stap N1" (het verhaal ging door): M01 is gehaald, zonder cheat en zonder mislukte poging
  const inM01 = goed().filter((e) => e.id !== GRENZEN.tot).map((e) => (e.id === 'M01' && e.event === 'end' ? { ...e, outcome: 'laatste' } : e.type === 'einde' ? { ...e, reason: 'tot stap ' + GRENZEN.tot, step: 'M01' } : e));
  assert.equal(keurBorging({ events: inM01, result: res }).getallen.missies, 1, 'M01 af op tot stap N1');
  assert.equal(keurBorging({ events: [...inM01, { type: 'cheat', rung: 'win', step: 'M01:m' }], result: res }).getallen.missies, 0, 'met een cheat niet');
  assert.equal(keurBorging({ events: [...inM01, { type: 'mission', event: 'fail', id: 'M01' }], result: res }).getallen.missies, 0, 'na een mislukte poging niet');
  // M01 die de regie na een mislukte poging doorzette (outcome 'laatste') is niet gehaald
  const doorgezet = goed().map((e) => (e.id === 'M01' && e.event === 'end' ? { ...e, outcome: 'laatste' } : e));
  assert.match(keurBorging({ events: doorgezet, result: res }).redenen.join(' | '), /M01 niet gehaald \(laatste\)/);
});

console.log(`bot_borging_test: ${n} groepen OK`);

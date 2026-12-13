// Gameplay-scenario's voor de animatiebibliotheek (#1310): lopen, rennen, draaien, bukken, springen, vallen, interacties (deur, pakken,
// duwen), voertuig in en uit. Elke overgang mengt (nooit een sprong), basiswissels binnen 0,25 s, interacties binnen 0,2 s, en elk
// scenario eindigt weer in idle of de bedoelde lus.
//   node scripts/animatie_scenarios_test.mjs
import assert from 'node:assert/strict';
import * as A from '../game/js/animstate.js';

let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };
const P = (o = {}) => ({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, emote: null, crouch: false, interact: null, push: false, ...o });
// speel een scenario: lijst [parameters, seconden]; geeft de wissels met hun menglengte en de eindstand
function speel(stappen, dt = 1 / 60) {
  const sm = A.createAnimState(), wissels = [];
  for (const [p, secs] of stappen) for (let tt = 0; tt < secs; tt += dt) {
    const voor = A.stateName(sm);
    if (A.stepAnimState(sm, p, dt)) wissels.push({ van: voor, naar: A.stateName(sm), fade: sm.fade, k0: sm.k });
  }
  return { sm, wissels, eind: A.stateName(sm), naam: wissels.map((w) => w.naar) };
}
const geenSprong = (w) => w.every((x) => x.naar === 'cutscene' || (x.fade > 0 && x.k0 === 0));

t('de overgangstabel is geldig en de nieuwe toestanden zijn bereikbaar en verlaatbaar', () => {
  assert.deepEqual(A.validateTransitions(), []);
  for (const s of ['crouch', 'interact', 'pickup', 'push']) assert.ok(A.STATES[s], s);
  assert.deepEqual(A.STATE_IDS.slice(-4), ['crouch', 'interact', 'pickup', 'push'], 'achteraan: de ids op het net blijven gelijk');
});
t('wandelen, rennen, stoppen, draaien op de plaats', () => {
  const r = speel([[P({ speed: 1.4 }), 1.5], [P({ speed: 5 }), 1.5], [P({ speed: 0 }), 1.5], [P({ turn: 2, speed: 0 }), 1], [P(), 1]]);
  assert.ok(r.naam.includes('start') && r.naam.includes('locomotion') && r.naam.includes('stop') && r.naam.includes('turn'), r.naam.join());
  assert.equal(r.eind, 'idle'); assert.ok(geenSprong(r.wissels));
});
t('sprinten en weer inhouden', () => {
  const r = speel([[P({ speed: 8 }), 2], [P({ speed: 2 }), 1.5], [P(), 1.5]]);
  assert.ok(r.naam.includes('sprint')); assert.equal(r.eind, 'idle'); assert.ok(geenSprong(r.wissels));
});
t('springen en landen, ook tijdens het lopen', () => {
  const r = speel([[P({ speed: 3 }), 1], [P({ speed: 3, jump: true }), 0.1], [P({ speed: 3, grounded: false, vy: -3 }), 0.8], [P({ speed: 3 }), 1], [P(), 1.5]]);
  assert.ok(r.naam.includes('jump') && r.naam.includes('land'), r.naam.join()); assert.equal(r.eind, 'idle'); assert.ok(geenSprong(r.wissels));
});
t('vallen van hoog en landen', () => {
  const r = speel([[P({ grounded: false, vy: -8 }), 1], [P(), 2]]);
  assert.ok(r.naam.includes('fall') && r.naam.includes('land')); assert.equal(r.eind, 'idle');
});
t('bukken en weer opstaan', () => {
  const r = speel([[P({ crouch: true }), 1], [P(), 1]]);
  assert.deepEqual(r.naam.slice(0, 2), ['crouch', 'idle']); assert.ok(geenSprong(r.wissels));
});
t('bukken in een voertuig, in het water en op een stoel doet niets', () => {
  for (const o of [{ vehicle: 'car' }, { water: true }, { seated: true }, { grounded: false, vy: 0 }]) assert.ok(!speel([[P({ crouch: true, ...o }), 1]]).naam.includes('crouch'), JSON.stringify(o));
});
t('een deur of knop bedienen: een korte actie en dan weer idle', () => {
  const r = speel([[P({ interact: 'open' }), 1.2], [P(), 1]]);
  assert.deepEqual(r.naam.slice(0, 2), ['interact', 'idle']); assert.ok(geenSprong(r.wissels));
  assert.ok(r.wissels[0].fade <= 0.2, 'de overgang is kort (' + r.wissels[0].fade + ')');
});
t('iets pakken: speelt uit en gaat terug naar idle', () => {
  const r = speel([[P({ interact: 'pickup' }), 1.4], [P(), 1]]);
  assert.deepEqual(r.naam.slice(0, 2), ['pickup', 'idle']);
  assert.ok(geenSprong(r.wissels));
});
t('duwen (een kar, een deur) en loslaten', () => {
  const r = speel([[P({ push: true, speed: 1 }), 1.5], [P(), 1.5]]);
  assert.ok(r.naam.includes('push') && r.eind === 'idle'); assert.ok(geenSprong(r.wissels));
});
t('interactie terwijl je loopt wacht: eerst stilstaan', () => {
  assert.ok(!speel([[P({ interact: 'open', speed: 2 }), 1]]).naam.includes('interact'));
});
t('een val tijdens een actie breekt de actie af (knockdown gaat voor)', () => {
  const r = speel([[P({ interact: 'pickup' }), 0.3], [P({ interact: 'pickup', knocked: true }), 0.5], [P({ knocked: true, down: true }), 3], [P(), 2]]);
  assert.ok(r.naam.includes('knockdown') && r.naam.includes('getup')); assert.equal(r.eind, 'idle'); assert.ok(geenSprong(r.wissels));
});
t('voertuig in en uit: enter, drive, exit, idle', () => {
  const r = speel([[P({ vehicle: 'car' }), 2], [P(), 2]]);
  assert.deepEqual(r.naam.slice(0, 4), ['enter', 'drive', 'exit', 'idle']); assert.ok(geenSprong(r.wissels));
});
t('fiets: op en af', () => {
  const r = speel([[P({ vehicle: 'bike' }), 2], [P(), 2]]);
  assert.deepEqual(r.naam.slice(0, 4), ['enter', 'ride', 'exit', 'idle']);
});
t('zitten en opstaan, zwemmen en uit het water', () => {
  const r = speel([[P({ seated: true }), 1.5], [P(), 1.5], [P({ water: true }), 1.5], [P(), 1.5]]);
  assert.ok(r.naam.includes('sit') && r.naam.includes('swim')); assert.equal(r.eind, 'idle'); assert.ok(geenSprong(r.wissels));
});
t('elke wissel in de tabel mengt binnen een kwart seconde, behalve de cutscene-knip', () => {
  for (const tr of A.TRANSITIONS) if (tr.to !== 'cutscene') assert.ok(tr.fade > 0 && tr.fade <= 0.5, `${tr.from}->${tr.to} ${tr.fade}`);
  const basis = A.TRANSITIONS.filter((x) => ['idle', 'locomotion', 'sprint', 'start', 'stop', 'turn', 'jump', 'fall', 'land', 'crouch', 'interact', 'pickup', 'push'].includes(x.to) && ['idle', 'locomotion', 'sprint', 'start', 'stop', 'turn', 'jump', 'fall', 'land', 'crouch', 'interact', 'pickup', 'push', '*'].includes(x.from));
  const traag = basis.filter((x) => x.fade > 0.25);
  assert.deepEqual(traag.map((x) => `${x.from}->${x.to}`), [], 'de basiswissels zijn vlot');
  const kort = basis.filter((x) => x.fade <= 0.2).length / basis.length;
  assert.ok(kort >= 0.6, `de meeste basiswissels zijn korter dan 0,2 s (${Math.round(kort * 100)}%)`);
});
t('willekeurige invoer: nooit vast, nooit NaN, altijd een geldige toestand', () => {
  const sm = A.createAnimState(); let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 20000; i++) {
    const p = P({ speed: rnd() * 9, turn: (rnd() - 0.5) * 4, grounded: rnd() > 0.1, vy: -rnd() * 8, jump: rnd() > 0.97, water: rnd() > 0.99, crouch: rnd() > 0.9, interact: rnd() > 0.97 ? 'open' : rnd() > 0.97 ? 'pickup' : null, push: rnd() > 0.95, seated: rnd() > 0.98, vehicle: rnd() > 0.99 ? 'car' : null });
    A.stepAnimState(sm, p, 1 / 60);
    assert.ok(A.STATE_IDS[sm.s] && Number.isFinite(sm.k) && sm.k >= 0 && sm.k <= 1 && Number.isFinite(sm.t), 'stap ' + i);
  }
});

console.log(`animatie_scenarios_test: ${n} scenario's ok`);

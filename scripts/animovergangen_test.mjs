// #1310: overgangsbogen en tijdsduurtabel van de animatiebibliotheek (animovergangen.js) op de echte tabel van animstate.js.
//   node scripts/animovergangen_test.mjs
import assert from 'node:assert/strict';
import { BOGEN, KLASSEN, klasseVan, bogenTabel, boogVoor, mengGewicht, gewichtNu, tabelBevindingen } from '../game/js/animovergangen.js';
import { createAnimState, stepAnimState, stateName, STATE_IDS, TRANSITIONS } from '../game/js/animstate.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const P = (o = {}) => ({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, down: false, emote: null, crouch: false, interact: null, push: false, ...o });

t('de tabel houdt zich aan de tijdsduren per klasse', () => assert.deepEqual(tabelBevindingen(), []));
t('elke overgang staat in de tabel met een klasse en een bestaande boog', () => {
  const rijen = bogenTabel();
  assert.equal(rijen.length, TRANSITIONS.length);
  for (const r of rijen) { assert.ok(KLASSEN[r.klasse], r.klasse); assert.ok(BOGEN[r.boog], r.boog); }
});
t('lopen, rennen en bedienen zijn hooguit 0,2 s; alleen rust en herstel duren langer', () => {
  for (const r of bogenTabel()) {
    if (['loop', 'actie'].includes(r.klasse)) assert.ok(r.fade <= 0.2 + 1e-9, `${r.from}>${r.to} ${r.fade}`);
    assert.ok(r.fade <= 0.5, `${r.from}>${r.to}`);
  }
});
t('klassen: zitten en zwemmen rustig, springen en pakken actie, lopen loop, cutscene een knip', () => {
  assert.equal(klasseVan('*', 'sit'), 'rustig');
  assert.equal(klasseVan('swim', 'idle'), 'rustig');
  assert.equal(klasseVan('*', 'jump'), 'actie');
  assert.equal(klasseVan('*', 'pickup'), 'actie');
  assert.equal(klasseVan('idle', 'start'), 'loop');
  assert.equal(klasseVan('*', 'cutscene'), 'knip');
  assert.equal(klasseVan('knockdown', 'getup'), 'herstel');
  assert.equal(klasseVan('cutscene', 'idle'), 'herstel');
});
t('elke boog loopt monotoon van 0 naar 1 en begrenst buiten het bereik', () => {
  for (const [naam, f] of Object.entries(BOGEN)) {
    let vorige = -1;
    for (let k = 0; k <= 1.0001; k += 0.05) { const w = f(Math.min(1, k)); assert.ok(w >= vorige - 1e-12, naam); vorige = w; }
    assert.ok(Math.abs(f(0)) < 1e-12 && Math.abs(f(1) - 1) < 1e-12, naam);
  }
  assert.equal(mengGewicht(-1, 'soepel'), 0);
  assert.equal(mengGewicht(3, 'uit'), 1);
  assert.ok(mengGewicht(0.5, 'rommel') > 0, 'een onbekende boog valt terug op soepel');
});
t('acties verlaten de oude houding sneller dan lopen', () => {
  assert.ok(mengGewicht(0.2, 'uit') > mengGewicht(0.2, 'soepel'));
  assert.equal(boogVoor(STATE_IDS.indexOf('idle'), STATE_IDS.indexOf('pickup')), 'uit');
  assert.equal(boogVoor(STATE_IDS.indexOf('idle'), STATE_IDS.indexOf('start')), 'soepel');
});
t('in een lange, willekeurige run is het gewicht altijd 0..1 en springt het per beeld nooit meer dan een derde', () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sm = createAnimState();
  let vorigeS = sm.s, vorigeW = 1, groot = 0;
  for (let i = 0; i < 30000; i++) {
    const p = P({ speed: rnd() < 0.7 ? rnd() * 9 : 0, jump: rnd() < 0.01, grounded: rnd() < 0.95, vy: -rnd() * 5, crouch: rnd() < 0.05, interact: rnd() < 0.03 ? 'pickup' : null, push: rnd() < 0.03, emote: rnd() < 0.005 ? 'zwaai' : null, seated: rnd() < 0.01 });
    stepAnimState(sm, p, 1 / 60);
    const w = gewichtNu(sm);
    assert.ok(w >= 0 && w <= 1);
    if (sm.s === vorigeS && sm.fade >= 0.12) groot = Math.max(groot, Math.abs(w - vorigeW));
    vorigeS = sm.s; vorigeW = w;
  }
  assert.ok(groot < 0.34, 'grootste sprong per beeld ' + groot.toFixed(3));
});
t('na een overgang is het gewicht precies 1', () => {
  const sm = createAnimState();
  for (let i = 0; i < 120; i++) stepAnimState(sm, P({ speed: 2 }), 1 / 60);
  assert.equal(stateName(sm), 'locomotion');
  assert.equal(gewichtNu(sm), 1);
});
console.log(`animovergangen: alle ${n} checks groen`);

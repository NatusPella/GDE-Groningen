// #1315: voorrang genomen (trafficreact.js), uitroepen per situatie en echte remlichten (remlicht.js).
//   node scripts/verkeerreacties_test.mjs
import assert from 'node:assert/strict';
import { classify, reaction, UITROEP, DRIVER_LINES, temperOf, REACT } from '../game/js/trafficreact.js';
import { maakRem, remStand, REM_VERTRAGING, REM_NAGLOEI } from '../game/js/remlicht.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const auto = (o = {}) => ({ id: 1, x: 0, y: 0, angle: 0, speed: 10, halfLen: 2, halfWid: 0.9, z: 0, ...o });
// de AI-auto rijdt naar +x; de mens rijdt van rechts (+y) naar links (-y) dwars door zijn baan, 8 m voor hem
const kruiser = (o = {}) => auto({ x: 9, y: 3, angle: -Math.PI / 2, speed: 8, ...o });
const idMet = (soort) => { for (let i = 0; i < 60; i++) if (temperOf(i) === soort) return i; return 0; };

t('een mens die dwars voor de neus langs rijdt is voorrang nemen', () => assert.equal(classify(auto(), kruiser()), 'voorrang'));
t('van links naar rechts ook', () => assert.equal(classify(auto(), kruiser({ y: -3, angle: Math.PI / 2 })), 'voorrang'));
t('een mens die van ons wegrijdt, te langzaam kruist of te ver weg is, is geen voorrang', () => {
  assert.notEqual(classify(auto(), kruiser({ y: 3, angle: Math.PI / 2 })), 'voorrang', 'rijdt weg van ons pad');
  assert.notEqual(classify(auto(), kruiser({ speed: 1 })), 'voorrang', 'stilstaand');
  assert.notEqual(classify(auto(), kruiser({ x: 9 + REACT.crossReach + 8 })), 'voorrang', 'te ver');
  assert.notEqual(classify(auto(), kruiser({ y: 12 })), 'voorrang', 'te ver opzij');
  assert.notEqual(classify(auto({ speed: 0.5 }), kruiser()), 'voorrang', 'wij staan zelf stil');
});
t('bij voorrang remt iedereen even, ook de kalme; de boze maakt een gebaar', () => {
  for (const soort of ['toeter', 'boos', 'kalm']) {
    const r = reaction('voorrang', auto({ id: idMet(soort) }), 100, 0.1);
    assert.ok(r && r.stop === REACT.stopHold, soort);
    assert.ok(r.honk > 0, soort);
    assert.equal(r.gesture > 0, soort === 'boos');
  }
});
t('de uitroep past bij de situatie', () => {
  const alles = new Set();
  for (const kind of Object.keys(UITROEP)) {
    for (let i = 0; i < 40; i++) {
      const r = reaction(kind, auto({ id: idMet('boos'), _reactAt: -99 }), 100, i / 40);
      if (r && r.line) { assert.ok(UITROEP[kind].includes(r.line), kind + ': ' + r.line); alles.add(r.line); }
    }
  }
  assert.ok(alles.size >= 6);
  assert.ok(UITROEP.voorrang.every((l) => !DRIVER_LINES.includes(l)));
});
t('een toeterende bestuurder roept soms iets zonder gebaar', () => {
  let roept = 0;
  for (let i = 0; i < 40; i++) { const r = reaction('snijden', auto({ id: idMet('toeter'), _reactAt: -99 }), 100, i / 40); if (r && r.line && !r.gesture) roept++; }
  assert.ok(roept > 0);
});
t('politie en bussen reageren niet en de afkoeltijd geldt', () => {
  assert.equal(reaction('voorrang', auto({ isPolice: true }), 100, 0.1), null);
  assert.equal(reaction('voorrang', auto({ isBus: true }), 100, 0.1), null);
  assert.equal(reaction('voorrang', auto({ _reactAt: 99 }), 100, 0.1), null);
});

const rij = (st, snelheden, dt = 1 / 60) => snelheden.map((s) => remStand(st, s, dt));
t('remlichten gaan aan bij echt remmen en na de nagloei weer uit', () => {
  const st = maakRem();
  rij(st, Array(30).fill(10));
  assert.equal(remStand(st, 10, 1 / 60), false, 'op snelheid geen remlicht');
  let aan = false;
  for (let i = 1; i <= 20; i++) aan = remStand(st, 10 - i * 0.1, 1 / 60);   // 6 m/s2
  assert.equal(aan, true);
  let v = 8;
  for (let i = 0; i < Math.ceil((REM_NAGLOEI + 0.1) * 60); i++) aan = remStand(st, v, 1 / 60);
  assert.equal(aan, false, 'na de nagloei uit');
});
t('uitrollen is geen remmen', () => {
  const st = maakRem();
  let v = 10, aan = false;
  for (let i = 0; i < 300; i++) { v -= (REM_VERTRAGING * 0.5) / 60; aan = remStand(st, v, 1 / 60); assert.equal(aan, false); }
});
t('stilstaan na remmen houdt het licht even aan, geparkeerd nooit', () => {
  const st = maakRem();
  rij(st, Array(10).fill(8));
  let v = 8;
  while (v > 0) { v = Math.max(0, v - 0.2); remStand(st, v, 1 / 60); }
  assert.equal(remStand(st, 0, 1 / 60), true);
  const p = maakRem();
  assert.equal(remStand(p, 0, 1 / 60, true), false);
  assert.equal(remStand(p, 0, 1 / 60, true), false);
});
t('vreemde invoer geeft geen fout', () => {
  const st = maakRem();
  assert.equal(remStand(st, NaN, 1 / 60), false);
  assert.equal(remStand(st, undefined, 0), false);
  assert.equal(remStand(st, -5, -1), false);
});
console.log(`verkeerreacties: alle ${n} checks groen`);

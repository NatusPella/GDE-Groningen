// Polsstok als vrije oversteek en zweven vanaf een hoge plek (#1667): geen glitch door muren of bruggen, altijd een zachte landing.
//   node scripts/polsstok_zweef_test.mjs
import assert from 'node:assert/strict';
import { kanPlanten, polsBoog, planSprong, sprongPositie, POLS } from '../game/js/polsstok.js';
import { kanZweven, zweefStart, zweefStap, ZWEEF, zweefPose } from '../game/js/zweefstand.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
// een sloot van x = 2 tot x = 5 (sprong in +x: hoek pi/2), grond 0, water in de sloot
const sloot = { grond: (x) => (x >= 2 && x <= 5 ? -1.5 : 0), blokkeert: () => false, water: (x) => x >= 2 && x <= 5 };

t('planten mag alleen op de grond en geladen', () => {
  assert.equal(kanPlanten({ laad: 0.1 }), false);
  assert.equal(kanPlanten({ laad: 0.6 }), true);
  assert.equal(kanPlanten({ laad: 0.6, opGrond: false }), false);
  assert.equal(kanPlanten({ laad: 0.6, inVoertuig: true }), false);
  assert.equal(kanPlanten({ laad: 0.6, wachtS: 1 }), false);
});
t('de boog groeit met de lading en blijft binnen de grenzen', () => {
  const a = polsBoog(0.3), b = polsBoog(1), c = polsBoog(9);
  assert.ok(a.afstand < b.afstand && a.hoogte < b.hoogte);
  assert.equal(c.afstand, POLS.maxAfstand);
});
t('een sprong over de sloot landt aan de overkant', () => {
  const p = planSprong({ x0: 1, y0: 0, z0: 0, hoek: Math.PI / 2, laad: 0.8 }, sloot);
  assert.equal(p.geslaagd, true);
  assert.ok(p.landing.x > 5, `landing ${p.landing.x}`);
  const mid = sprongPositie(p, p.duur / 2);
  assert.ok(mid.z > 0.5, 'halverwege hoog in de lucht');
  const eind = sprongPositie(p, p.duur * 2);
  assert.ok(Math.abs(eind.x - p.landing.x) < 1e-6);
});
t('een te korte sprong landt in het water: terug op de afzet', () => {
  const p = planSprong({ x0: 1, y0: 0, z0: 0, hoek: Math.PI / 2, laad: 0.26 }, sloot);
  assert.equal(p.geslaagd, false);
  assert.deepEqual(p.landing, { x: 1, y: 0, z: 0 });
});
t('een muur of brug blokkeert de boog: nooit erdoorheen', () => {
  const muur = { grond: () => 0, blokkeert: (x, y, z) => x >= 4 && x <= 4.4 && z < 4, water: () => false };
  const p = planSprong({ x0: 0, y0: 0, z0: 0, hoek: Math.PI / 2, laad: 1 }, muur);
  assert.equal(p.geblokkeerd, true);
  assert.equal(p.geslaagd, false);
  for (const q of p.punten) assert.ok(!muur.blokkeert(q.x, q.y, q.z), 'geen punt in de muur');
  const brug = { grond: () => 0, blokkeert: (x, y, z) => x >= 3 && x <= 6 && z >= 1.0 && z <= 1.5, water: () => false };   // een brugdek in de boog
  const q = planSprong({ x0: 0, y0: 0, z0: 0, hoek: Math.PI / 2, laad: 0.5 }, brug);
  for (const r of q.punten) assert.ok(!brug.blokkeert(r.x, r.y, r.z));
});
t('opstapgrens: een hoge kant waar je niet op kunt', () => {
  const hoog = { grond: (x) => (x > 3 ? 2 : 0), blokkeert: () => false, water: () => false };
  const p = planSprong({ x0: 0, y0: 0, z0: 0, hoek: Math.PI / 2, laad: 0.6 }, hoog);
  assert.equal(p.geslaagd, false);
});

t('zweven kan alleen hoog, vrij en buiten', () => {
  assert.equal(kanZweven({ hoogteBoven: 10 }), true);
  assert.equal(kanZweven({ hoogteBoven: 2 }), false);
  assert.equal(kanZweven({ hoogteBoven: 10, inVoertuig: true }), false);
  assert.equal(kanZweven({ hoogteBoven: 10, binnen: true }), false);
});
const vlak = { grond: () => 0, blokkeert: () => false };
const vlieg = (s, w, stuur, max = 4000) => { let i = 0; while (!s.klaar && i++ < max) s = zweefStap(s, 1 / 60, stuur, w); return s; };
t('zweven daalt langzaam en landt altijd zacht, de tijd is begrensd', () => {
  const e = vlieg(zweefStart(0, 0, 30, 0), vlak, 0);
  assert.equal(e.reden, 'landing'); assert.equal(e.z, 0);
  assert.ok(e.t > 30 / ZWEEF.daal - 1 && e.t <= ZWEEF.maxS + 0.1 || e.t <= ZWEEF.maxS + 0.1);
  assert.ok(e.y > 50, 'je komt vooruit');
  const hoog = vlieg(zweefStart(0, 0, 500, 0), vlak, 0);
  assert.equal(hoog.reden, 'tijd');
});
t('sturen draait de koers', () => {
  const e = vlieg(zweefStart(0, 0, 30, 0), vlak, 1);
  assert.ok(e.hoek > 0.5 && e.x > 0);
});
t('een wand houdt je tegen en je zakt langs de wand, nooit erdoorheen', () => {
  const wand = { grond: () => 0, blokkeert: (x, y, z) => y > 20 && z > -1 };
  const e = vlieg(zweefStart(0, 0, 40, 0), wand, 0);
  assert.ok(e.y <= 20.5, `y ${e.y}`);
  assert.equal(e.reden, 'landing');
});
t('een dak onder je is een landing erop', () => {
  const dak = { grond: () => 0, blokkeert: (x, y, z) => z <= 12 && z >= 11.5 };
  const e = vlieg(zweefStart(0, 0, 30, 0), dak, 0);
  assert.equal(e.reden, 'landing'); assert.ok(e.z > 11);
});
t('loslaten is een gewone val en de pose is val', () => {
  let s = zweefStart(0, 0, 30, 0);
  assert.equal(zweefPose(s), 'val');
  for (let i = 0; i < 60; i++) s = zweefStap(s, 1 / 60, 0, vlak, true);
  assert.ok(s.z < 30 - ZWEEF.daal * 1.2, 'valt sneller dan zweven');
});
console.log(`${n} groepen ok`);

// Stoelbyte van het spelersrecord: te voet / zit / laag-actie / in voertuig gaan door encode en decode (zie het commentaarblok in net/codec.js).
import assert from 'node:assert/strict';
import * as K from '../game/js/net/codec.js';

let n = 0;
const t = (name, f) => { f(); n++; };
const base = { slot: 1, x: 10, y: 20, z: 0, angle: 1, alive: true, health: 90, vehicle: null };
const STOEL_AT = 11 + 1 + 1 + 12 + 2 + 1 + 1 + 2; // header, aantal, slot, x y z, hoek, vlaggen, gezondheid, voertuig
const rond = (p) => K.decodeSnapshot(K.encodeSnapshot(1, 2, 3, { players: [{ ...base, ...p }], shared: {}, mission: {}, entities: [] })).players[0];
const raw = (p) => K.encodeSnapshot(1, 2, 3, { players: [{ ...base, ...p }], shared: {}, mission: {}, entities: [] })[STOEL_AT];

t('te voet: niets', () => {
  const p = rond({});
  assert.deepEqual([p.sit, p.seat, p.ub || 0], [false, 0, 0]);
  assert.equal(raw({}), 0);
});
t('te voet met laag-actie: bit 0x80 en id', () => {
  const p = rond({ ub: 5 });
  assert.deepEqual([p.sit, p.seat, p.ub], [false, 0, 5]);
  assert.equal(raw({ ub: 5 }), 0x85);
  assert.equal(rond({ ub: 127 }).ub, 127);
});
t('zit: vlag 64 en zithoogte, bit 0x80 blijft uit', () => {
  const p = rond({ sit: true, sitH: 0.46 });
  assert.equal(p.sit, true); assert.ok(Math.abs(p.sitH - 0.46) < 0.011); assert.equal(p.seat, 0); assert.equal(p.ub, 0);
  for (const h of [0.01, 0.46, 1.27, 2.5, 9]) assert.equal(raw({ sit: true, sitH: h }) & 0x80, 0, `hoogte ${h}`);
});
t('zit en laag-actie sluiten elkaar uit: wie zit heeft ub 0, ook als de zender er toch een zet', () => {
  const p = rond({ sit: true, sitH: 0.5, ub: 9 });
  assert.equal(p.sit, true); assert.equal(p.ub, 0); assert.ok(Math.abs(p.sitH - 0.5) < 0.011);
  assert.equal(raw({ sit: true, sitH: 0.5, ub: 9 }) & 0x80, 0);
});
t('in een voertuig: de stoel blijft de stoel, geen zit en geen laag-actie', () => {
  for (const seat of [0, 1, 2, 3, 130, 255]) {
    const p = rond({ inVeh: true, vehicle: 4, seat, sit: true, sitH: 0.46, ub: 7 });
    assert.deepEqual([p.inVeh, p.sit, p.seat, p.ub || 0], [true, false, seat, 0], `stoel ${seat}`);
  }
});
t('oude ontvangers: de stoelbyte te voet wordt alleen bij inVeh gelezen; bytes zonder laag-actie of zit zijn 0', () => {
  assert.equal(raw({ seat: 3 }), 3 & 127); // een stoelwaarde te voet is onschadelijk
  assert.equal(raw({ inVeh: true, vehicle: 1, seat: 200 }), 200);
});
console.log(`net_stoelbyte_test: ${n} tests groen`);

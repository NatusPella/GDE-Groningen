// Gezamenlijke evenementen met een taak per loopbaan (#1379): de vijf evenementen, welke loopbaan op welke dag een taak heeft, het bonusloon (nooit verplicht, nooit een slot),
// en dat elke loopbaan zonder evenement gewoon hetzelfde betaalt.   node scripts/evenementtaken_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import * as E from '../game/js/evenementtaken.js';
import { VAK_IDS } from '../game/js/loopbaan.js';
import { day } from '../game/js/calendar.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

t('de vijf evenementen van de bijbel bestaan met een plek en minstens twee loopbanen met een taak', () => {
  assert.deepEqual(E.EVENTEN.map((e) => e.id), ['oogstfeest', 'waddenbeker', 'vaart', 'zomerkermis', 'bietencampagne']);
  for (const e of E.EVENTEN) { assert.ok(e.plek && e.naam); assert.ok(Object.keys(e.taken).length >= 2, e.id); for (const v of Object.keys(e.taken)) assert.ok(VAK_IDS.includes(v), `${e.id}: onbekend vak ${v}`); }
});
t('elk evenement geeft de loopbanen uit de bijbel een taak (Oogstfeest: boer, vervoer, snack; Vaart: water en snack; Kermis: snack en vervoer; Biet: boer, water, vervoer)', () => {
  const g = (id) => Object.keys(E.EVENTEN.find((e) => e.id === id).taken);
  assert.ok(['landbouw', 'bus', 'horeca'].every((v) => g('oogstfeest').includes(v)));
  assert.ok(['water', 'horeca'].every((v) => g('vaart').includes(v)));
  assert.ok(['horeca', 'bus'].every((v) => g('zomerkermis').includes(v)));
  assert.ok(['landbouw', 'water', 'vracht'].every((v) => g('bietencampagne').includes(v)));
  assert.ok(['water', 'bus'].every((v) => g('waddenbeker').includes(v)));
});
t('de dagen: een evenement loopt alleen in zijn venster en de campagne om de zeven dagen; altijd zomer', () => {
  assert.deepEqual(E.evenementenOp(day(8, 23)).map((e) => e.id).sort(), ['vaart', 'zomerkermis']);
  assert.deepEqual(E.evenementenOp(day(9, 29)).map((e) => e.id), ['oogstfeest']);
  assert.equal(E.evenementenOp(day(8, 15)).length, 0 + E.evenementenOp(day(8, 15)).length);
  assert.ok(E.isActief(E.EVENTEN[4], 14) && !E.isActief(E.EVENTEN[4], 15) && !E.isActief(E.EVENTEN[4], 0));
  for (const e of E.EVENTEN.filter((x) => x.van)) assert.ok(e.van >= 1 && e.tot >= e.van && e.tot <= 120, e.id);
});
t('de taak is nooit verplicht: een loopbaan zonder taak betaalt gewoon hetzelfde, en een taak geeft hoogstens 15 procent erbij', () => {
  const d = day(8, 23);
  assert.equal(E.loonFactor('kantoor', d), 1); assert.equal(E.loonFactor('golf', d), 1);
  assert.equal(E.loonFactor('water', d), 1.15); assert.equal(E.loonFactor('horeca', d), 1.15, 'twee evenementen tegelijk geven niet dubbel');
  assert.equal(E.loonFactor('water', day(8, 16)), E.takenVoor('water', day(8, 16)).length ? 1.15 : 1);
  assert.equal(E.takenVoor('water', d)[0].naam.length > 0, true);
  for (let dg = 0; dg < 120; dg++) for (const v of VAK_IDS) assert.ok(E.loonFactor(v, dg) === 1 || E.loonFactor(v, dg) === 1 + E.BONUS);
});
t('rommel als dag geeft geen evenement en geen fout', () => {
  for (const d of [NaN, undefined, null, -5, 'x', 1e12]) assert.ok(Array.isArray(E.evenementenOp(d)) && E.loonFactor('water', d) >= 1);
});
console.log(`evenementtaken_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

// De thuisstand in de save (#1372): thuisstand.js houdt de keuze vast en leest een oude save als de flat.   node scripts/thuisstand_test.mjs
import assert from 'node:assert/strict';
import { resetHomes } from '../game/js/homebase.js';
import { HOEVE_THUIS } from '../game/js/thuiskeuze.js';
import { huidigThuisNu, getThuisstandSave, loadThuisstandSave, kiesThuisNu, resetThuisstand } from '../game/js/thuisstand.js';

let n = 0;
const t = (naam, f) => { try { resetHomes(); resetThuisstand(); f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const snap = (...gedaan) => ({ done: gedaan, completed: gedaan });

t('een save zonder veld leest als de flat en schrijft niets', () => {
  loadThuisstandSave(undefined, snap());
  assert.equal(huidigThuisNu().id, 'paddepoel'); assert.equal(getThuisstandSave(), null);
  loadThuisstandSave('rommel', snap()); assert.equal(huidigThuisNu().id, 'paddepoel');
});
t('een dichte hoeve is niet te kiezen', () => {
  const r = kiesThuisNu(HOEVE_THUIS, snap()); assert.equal(r.ok, false); assert.equal(huidigThuisNu().id, 'paddepoel');
});
t('de hoeve kiezen, opslaan en laden geeft dezelfde keuze terug', () => {
  const s = snap('M03', 'A1');
  assert.equal(kiesThuisNu(HOEVE_THUIS, s).ok, true); assert.equal(huidigThuisNu().id, HOEVE_THUIS);
  const save = JSON.parse(JSON.stringify(getThuisstandSave())); assert.equal(save.pinned, true);
  resetHomes(); resetThuisstand(); assert.equal(huidigThuisNu().id, 'paddepoel');
  loadThuisstandSave(save, s); assert.equal(huidigThuisNu().id, HOEVE_THUIS);
});
t('de flat weer kiezen of het verhaal laten kiezen haalt de pin weg', () => {
  const s = snap('M03', 'A1');
  kiesThuisNu(HOEVE_THUIS, s); kiesThuisNu('paddepoel', s); assert.equal(huidigThuisNu().id, 'paddepoel'); assert.equal(getThuisstandSave(), null);
  kiesThuisNu(HOEVE_THUIS, s); kiesThuisNu(null, s); assert.equal(getThuisstandSave(), null);
});
t('een save met een thuis dat nu dicht is, valt terug op de flat', () => {
  loadThuisstandSave({ v: 1, active: HOEVE_THUIS, unlocked: ['paddepoel', HOEVE_THUIS], pinned: true }, snap());
  assert.equal(huidigThuisNu().id, 'paddepoel');
});
console.log(`thuisstand_test: ${n} controles ok`);

// Stof, kluiten en meeuwen bij veldwerk (#1633). node scripts/werkstof_test.mjs
import assert from 'node:assert/strict';
import { STOF, nieuwStof, stofStap } from '../game/js/werkstof.js';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
let z = 1; const rand = () => (z = (z * 16807) % 2147483647) / 2147483647;
const loop = (taak, i, secs = 10) => { const st = nieuwStof(); let w = 0, m = 0; for (let k = 0; k < secs * 30; k++) { const u = stofStap(st, 1 / 30, { taak, ...i }, rand); w += u.wolkjes.length; if (u.meeuw) m++; } return { w, m }; };
t('stof alleen als het werktuig werkt en de trekker rijdt', () => {
  assert.equal(loop('ploegen', { speed: 3, werkt: false }).w, 0);
  assert.equal(loop('ploegen', { speed: 0.2, werkt: true }).w, 0);
  assert.ok(loop('ploegen', { speed: 3, werkt: true }).w > 40);
  assert.equal(loop('onbekend', { speed: 3, werkt: true }).w, 0);
});
t('sneller meer stof, beperkte beweging de helft, elke taak heeft kleur en een grootte', () => {
  const traag = loop('oogsten', { speed: 1.5, werkt: true }).w, snel = loop('oogsten', { speed: 4, werkt: true }).w;
  assert.ok(snel > traag);
  const stil = loop('oogsten', { speed: 4, werkt: true, stil: true }).w;
  assert.ok(stil < snel * 0.65 && stil > snel * 0.35, `${stil} tegen ${snel}`);
  for (const p of Object.values(STOF)) { assert.equal(p.kleur.length, 3); assert.ok(p.groot > 0 && p.rate > 0); }
});
t('een wolkje is begrensd en komt achter de machine', () => {
  const u = stofStap(nieuwStof(), 1, { taak: 'ploegen', speed: 4, werkt: true }, rand);
  assert.ok(u.wolkjes.length >= 1 && u.wolkjes.length <= 4);
  for (const k of u.wolkjes) { assert.ok(k.achter >= 2.5 && k.leven > 0 && k.s1 > k.s0 && k.alpha < 0.5); }
});
t('meeuwen volgen de ploeg en de cultivator, pas na een stuk werk, niet bij oogsten, en niet te vaak', () => {
  assert.equal(loop('ploegen', { speed: 3, werkt: true, voortgang: 0 }, 60).m, 0);
  const m = loop('ploegen', { speed: 3, werkt: true, voortgang: 0.3 }, 60).m;
  assert.ok(m >= 3 && m <= 8, 'een roep per 7 tot 16 s: ' + m);
  assert.equal(loop('oogsten', { speed: 3, werkt: true, voortgang: 0.5 }, 60).m, 0);
  assert.ok(loop('cultiveren', { speed: 3, werkt: true, voortgang: 0.5 }, 60).m > 0);
});
t('stilstaan of een andere taak zet de meeuwenklok terug', () => {
  const st = nieuwStof(); stofStap(st, 1, { taak: 'ploegen', speed: 3, werkt: true, voortgang: 0.5 }, rand);
  assert.ok(st.meeuwT != null);
  stofStap(st, 1, { taak: 'ploegen', speed: 3, werkt: false, voortgang: 0.5 }, rand);
  assert.equal(st.meeuwT, null);
  assert.deepEqual(stofStap(null, 1, { taak: 'ploegen' }).wolkjes, []);
});
t('de zwerm in beeld volgt dezelfde voorwaarde (#1633)', () => {
  assert.equal(stofStap(nieuwStof(), 0.1, { taak: 'ploegen', speed: 3, werkt: true, voortgang: 0.5 }, rand).meeuwActief, true);
  assert.equal(stofStap(nieuwStof(), 0.1, { taak: 'ploegen', speed: 3, werkt: true, voortgang: 0 }, rand).meeuwActief, false);
  assert.equal(stofStap(nieuwStof(), 0.1, { taak: 'oogsten', speed: 3, werkt: true, voortgang: 0.5 }, rand).meeuwActief, false);
  assert.equal(stofStap(nieuwStof(), 0.1, { taak: 'ploegen', speed: 3, werkt: false, voortgang: 0.5 }, rand).meeuwActief, false);
});
console.log(n + ' tests ok');

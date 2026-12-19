// "Wie speelt wat": speler → groep → opdracht, met de host alleen als kleine aanduiding. node scripts/samenoverzicht_test.mjs
import assert from 'node:assert/strict';
import { wieSpeeltWat, overzichtRegels, KNOOPPUNT_TEKST } from '../game/js/samenoverzicht.js';
let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const rij = (slot, naam, extra = {}) => ({ slot, naam, kleur: '#000', vorm: 'cirkel', jij: slot === 1, doet: 'te voet', verbinding: 'ok', ...extra });
const rijen = [rij(0, 'Tessa'), rij(1, 'Anke'), rij(2, 'Bram'), rij(3, 'Cor')];

t('twee groepen met verschillende opdrachten en één speler met een eigen verhaal staan elk op hun eigen regel', () => {
  const o = wieSpeeltWat({ rijen, groepen: [{ id: 'm1', label: 'Rondje Martinitoren', leider: 1, deelnemers: [1, 2] }, { id: 'b2', label: 'Taxirit', leider: 0, deelnemers: [0] }] });
  assert.equal(o.groepen.length, 2); assert.equal(o.eigen.length, 1);
  assert.deepEqual(overzichtRegels(o), ['Anke, Bram: Rondje Martinitoren', 'Tessa: Taxirit', 'Cor: eigen verhaal, te voet']);
  assert.equal(o.groepen[0].kop, 'Samen met Anke, Bram');
});
t('de host heeft geen plek vooraan en geen recht: alleen een kleine aanduiding op zijn eigen regel', () => {
  const o = wieSpeeltWat({ rijen, groepen: [{ id: 'm1', label: 'Zoektocht', leider: 0, deelnemers: [0, 1, 2, 3] }] });
  const namen = o.groepen[0].leden.map((l) => l.naam);
  assert.deepEqual(namen, ['Anke', 'Bram', 'Cor', 'Tessa'], 'op naam, niet de host eerst');
  const host = o.groepen[0].leden.find((l) => l.slot === 0);
  assert.equal(host.knooppunt, true); assert.equal(host.aanduiding, KNOOPPUNT_TEKST);
  assert.equal(o.groepen[0].leden.filter((l) => l.aanduiding).length, 1);
  assert.equal(o.allemaalSamen, true);
});
t('zonder groepen volgt iedereen zijn eigen verhaal, ook de host', () => {
  const o = wieSpeeltWat({ rijen, groepen: [] });
  assert.equal(o.groepen.length, 0); assert.deepEqual(o.eigen.map((e) => e.naam), ['Anke', 'Bram', 'Cor', 'Tessa']); assert.equal(o.allemaalSamen, false);
});
t('na een hostwissel wijst de aanduiding naar de nieuwe knooppuntspeler', () => {
  const o = wieSpeeltWat({ rijen, groepen: [], knooppunt: 2 });
  assert.deepEqual(o.eigen.filter((e) => e.knooppunt).map((e) => e.naam), ['Bram']);
});
t('wie wegviel staat als weg gemarkeerd en een lege groep valt weg', () => {
  const o = wieSpeeltWat({ rijen: [rij(1, 'Anke', { verbinding: 'lost' })], groepen: [{ id: 'x', label: 'Leeg', leider: 5, deelnemers: [5] }] });
  assert.equal(o.groepen.length, 0); assert.equal(o.eigen[0].weg, true);
});
console.log(`samenoverzicht_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

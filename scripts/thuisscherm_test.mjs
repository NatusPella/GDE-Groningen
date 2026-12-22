// Het thuiskeuzescherm (#1372, game/js/thuisscherm.js): vier standen, voorwaarden uit het verhaal, kiezen en de koppeling aan het menu.
//   node scripts/thuisscherm_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resetHomes } from '../game/js/homebase.js';
import { HOEVE_THUIS, MUSEUM_THUIS } from '../game/js/thuiskeuze.js';
import { resetThuisstand, huidigThuisNu } from '../game/js/thuisstand.js';
import { thuisSchermModel, thuisSchermHtml, thuisKlik } from '../game/js/thuisscherm.js';

let n = 0;
const t = (naam, f) => { try { resetHomes(); resetThuisstand(); f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const snap = (...gedaan) => ({ done: gedaan, completed: gedaan });
const nep = () => ({ innerHTML: '', querySelector: () => null });
const klik = (id) => ({ target: { closest: (s) => (s === '[data-thuis]' ? { dataset: { thuis: id } } : null) } });

t('aan het begin: vier rijen, alleen de flat is kiesbaar', () => {
  const m = thuisSchermModel(snap());
  assert.deepEqual(m.map((r) => r.id), ['paddepoel', 'opgeknapt', HOEVE_THUIS, MUSEUM_THUIS]);
  assert.deepEqual(m.map((r) => r.kiesbaar), [true, false, false, false]);
  assert.equal(m[0].actief, true);
});
t('het verhaal opent de standen: opgeknapt is een stand, de hoeve en het museum zijn te kiezen', () => {
  const na = thuisSchermModel(snap('M03'));
  assert.equal(na[1].open, true); assert.equal(na[1].kiesbaar, false); assert.equal(na[2].open, false);
  assert.equal(thuisSchermModel(snap('M03', 'A1'))[2].kiesbaar, true);
  assert.equal(thuisSchermModel(snap('F5'))[3].kiesbaar, true);
});
t('een knop op slot verandert niets en zegt dat', () => {
  const el = nep();
  assert.equal(thuisKlik(klik(HOEVE_THUIS), el, snap()), true);
  assert.equal(huidigThuisNu().id, 'paddepoel'); assert.match(el.innerHTML, /nog op slot/);
});
t('kiezen en terugkiezen', () => {
  const el = nep(), s = snap('M03', 'A1');
  thuisKlik(klik(HOEVE_THUIS), el, s); assert.equal(huidigThuisNu().id, HOEVE_THUIS); assert.match(el.innerHTML, /is nu je thuis/);
  thuisKlik(klik('paddepoel'), el, s); assert.equal(huidigThuisNu().id, 'paddepoel');
});
t('een klik ernaast is niet van dit scherm', () => {
  assert.equal(thuisKlik({ target: { closest: () => null } }, nep(), snap()), false);
});
t('alle keuzes zijn gewone knoppen (muis, toetsen en controller)', () => {
  const html = thuisSchermHtml(thuisSchermModel(snap()));
  assert.equal((html.match(/<button type="button"/g) || []).length, 3);
});
t('het pauzemenu heeft Spel > Thuis en home.js volgt de keuze', () => {
  const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const pm = lees('pausemenu.js');
  assert.match(pm, /\['thuis', 'Thuis'\]/); assert.match(pm, /renderThuisPanel\(/); assert.match(pm, /thuisKlik\(e,/);
  assert.match(lees('home.js'), /thuisPandPlek\(w\) \|\| home\.icon/);
  assert.match(lees('home.js'), /if \(pand\) return .*cheatActions\.teleport\(pand\.x, pand\.y, 'Thuis', \{ reis: true \}\)/); // Naar huis volgt de keuze
});
console.log(`thuisscherm_test: ${n} controles ok`);

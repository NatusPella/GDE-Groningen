// Records van medespelers en sprongrecord (#1672). node scripts/recordsbord_test.mjs
import assert from 'node:assert/strict';
import { rangTabel, spelnaam, sprongRecordUitslag, sprongRecordTekst, MAX_RIJEN } from '../game/js/recordsbord.js';

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const eigen = { slot: 2, naam: 'Sem', waarde: 61.5 };
const anderen = [{ slot: 0, naam: 'Iris', waarde: 58.2 }, { slot: 1, naam: 'Tijn', waarde: 70 }];

t('bij tijden wint de laagste, bij afstanden de hoogste; jij bent gemarkeerd', () => {
  const tijd = rangTabel('laag', eigen, anderen);
  assert.deepEqual(tijd.map((r) => r.naam), ['Iris', 'Sem', 'Tijn']);
  assert.equal(tijd.find((r) => r.jij).naam, 'Sem');
  const afstand = rangTabel('hoog', { slot: 2, naam: 'Sem', waarde: 12 }, [{ slot: 0, naam: 'Iris', waarde: 30 }]);
  assert.deepEqual(afstand.map((r) => r.naam), ['Iris', 'Sem']);
});
t('gelijke waarde geeft dezelfde plek en de volgende slaat een plek over', () => {
  const r = rangTabel('laag', { slot: 2, naam: 'Sem', waarde: 60 }, [{ slot: 0, naam: 'Iris', waarde: 60 }, { slot: 1, naam: 'Tijn', waarde: 70 }]);
  assert.deepEqual(r.map((x) => x.plek), [1, 1, 3]);
});
t('alleen de spelnaam: stuurtekens en opmaak gaan eruit, geen adres of ander veld komt mee', () => {
  assert.equal(spelnaam('<b>Sem</b>\u0007'), 'bSem/b');
  assert.equal(spelnaam(''), 'Een speler'); assert.equal(spelnaam(null), 'Een speler');
  assert.equal(spelnaam('x'.repeat(80)).length, 24);
  const r = rangTabel('laag', eigen, [{ slot: 1, naam: 'Tijn', waarde: 70, ip: '10.0.0.5', token: 'geheim' }]);
  for (const rij of r) assert.deepEqual(Object.keys(rij).sort(), ['jij', 'naam', 'plek', 'slot', 'waarde']);
});
t('rommel valt weg en een speler telt hooguit één keer', () => {
  const r = rangTabel('laag', eigen, [{ slot: 1, naam: 'A', waarde: -5 }, { slot: 3, naam: 'B', waarde: NaN }, { slot: 4, naam: 'C', waarde: '12' }, { slot: 4, naam: 'C2', waarde: 1 }, null]);
  assert.deepEqual(r.map((x) => x.naam), ['C', 'Sem']);
  assert.deepEqual(rangTabel('laag', null, []), []);
});
t('de top is begrensd, maar je eigen rij staat er altijd', () => {
  const veel = Array.from({ length: 20 }, (_, i) => ({ slot: i, naam: 'S' + i, waarde: 10 + i }));
  const r = rangTabel('laag', { slot: 25, naam: 'Jij', waarde: 500 }, veel);
  assert.equal(r.length, MAX_RIJEN + 1); assert.equal(r[r.length - 1].naam, 'Jij'); assert.equal(r[r.length - 1].plek, 21);
});
t('sprongrecord: eerste, beter, niet beter en rommel', () => {
  assert.deepEqual(sprongRecordUitslag(null, 12.34), { nieuw: true, meter: 12.3, eerste: true });
  assert.equal(sprongRecordUitslag(10, 12.34).nieuw, true);
  assert.equal(sprongRecordUitslag(20, 12).nieuw, false);
  for (const x of [0, -3, NaN, 5000, 'x']) assert.equal(sprongRecordUitslag(5, x).nieuw, false);
  assert.match(sprongRecordTekst(sprongRecordUitslag(10, 12.34), 10), /Nieuw sprongrecord: 12,3 meter \(was 10\)/);
  assert.equal(sprongRecordTekst(sprongRecordUitslag(20, 12), 20), '');
});
console.log(n + ' tests ok');

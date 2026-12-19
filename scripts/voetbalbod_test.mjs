// Het verhaalbod met keuze per rang (#1374): voetbalbod.js.   node scripts/voetbalbod_test.mjs
import assert from 'node:assert/strict';
import { bodScene, kiesBod, trouw, BOD_SCENES } from '../game/js/voetbalbod.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const loopbaan = (extra = {}) => ({ started: true, club: 'dorp', evDone: 0, seasonNr: 3, me: { club: 'dorp' }, mate: { club: 'dorp' }, world: { talent: ['dorp'], terp: ['stad'], kroon: [] },
  offer: { club: 'stad', seasons: 2, salaryBonus: 60 }, flags: {}, stats: { matches: 12, promotions: 1 }, roles: {}, ...extra });

t('geen bod, een bod midden in het seizoen of geen carrière: geen scène', () => {
  assert.equal(bodScene(null), null); assert.equal(bodScene({ started: false }), null);
  assert.equal(bodScene(loopbaan({ offer: null })), null); assert.equal(bodScene(loopbaan({ evDone: 3 })), null);
  assert.equal(bodScene(loopbaan({ world: { talent: [], terp: [], kroon: [] } })), null, 'een klasse die we niet kennen geeft geen scène');
});
t('een bod uit de Talentenklasse: scout, twee keuzes, de regels zijn Nederlands en kort genoeg', () => {
  const s = bodScene(loopbaan()); assert.equal(s.id, 'bod-terp'); assert.equal(s.club, 'stad'); assert.equal(s.seizoenen, 2); assert.equal(s.rang, 3);
  assert.deepEqual(s.keuzes.map((k) => k.id), ['ga', 'blijf']);
  for (const sc of Object.values(BOD_SCENES)) for (const [wie, tekst] of sc.regels) { assert.ok(wie && tekst); assert.ok(tekst.split(/\s+/).length <= 25, tekst); assert.ok(!/sneeuw|winter|vorst/i.test(tekst)); }
});
t('met de band om is er een extra regel en een eigen label; de Kroonklasse-variant hoort bij de Terpklasse', () => {
  const s = bodScene(loopbaan({ flags: { captain: true }, club: 'stad', world: { talent: [], terp: ['stad'], kroon: ['top'] }, me: { club: 'stad' } }));
  assert.equal(s.id, 'bod-kroon'); assert.match(s.regels[s.regels.length - 1][1], /band/); assert.match(s.keuzes[1].label, /Aanvoerder/);
});
t('blijven: het bod valt weg, trouw telt op, niets anders verandert', () => {
  const c = loopbaan(); const r = kiesBod(c, 'blijf');
  assert.equal(r.ok, true); assert.equal(r.career.offer, null); assert.equal(r.career.club, 'dorp'); assert.equal(trouw(r.career), 1);
  assert.equal(trouw(kiesBod(kiesBod(loopbaan({ offer: { club: 'stad', seasons: 1 } }), 'blijf').career, 'blijf').career), 1, 'zonder bod telt een tweede keer niet mee');
  assert.equal(c.offer.club, 'stad', 'de invoer is niet veranderd');
});
t('gaan: de overstap; onzin of geen bod geeft een nette fout', () => {
  const r = kiesBod(loopbaan(), 'ga'); assert.equal(r.ok, true); assert.equal(r.career.club, 'stad'); assert.equal(r.career.flags.moved, 1);
  assert.equal(kiesBod(loopbaan(), 'misschien').ok, false); assert.equal(kiesBod(loopbaan({ offer: null }), 'ga').ok, false); assert.equal(kiesBod(null, 'ga').ok, false);
});
console.log(`voetbalbod_test: ${n} ok`);

// De sportdag (#1374 V9): scripts/voetbal_sportdag_test.mjs. Puur plus de live-laag.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as V from '../game/js/voetbalcarrierelive.js';
import * as SD from '../game/js/voetbalsportdag.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const nieuw = () => C.createCareer({ char: 'anita', index });

t('vier onderdelen per seizoen, elk seizoen een andere combinatie, altijd bekende vaardigheden', () => {
  const sets = new Set();
  for (let s = 1; s <= 12; s++) { const e = SD.eventsOf(s); assert.equal(e.length, 4); sets.add(e.map((x) => x.id).join()); assert.ok(e.every((x) => ['pace', 'shot', 'pass', 'stamina', 'defend'].includes(x.attr))); }
  assert.ok(sets.size >= 2);
});
t('de uitslag is deterministisch, binnen 0 en 100 en geeft een medaille met een bescheiden beloning', () => {
  const c = nieuw();
  const a = SD.play(c, 0), b = SD.play(c, 0);
  assert.deepEqual(a, b);
  assert.ok(a.ok && a.results.length === 4 && a.results.every((r) => r.points >= 0 && r.points <= 100));
  assert.ok(['goud', 'zilver', 'brons', 'meegedaan'].includes(a.medal.id));
  assert.ok(a.earn[0].amount <= 120 && a.earn[0].amount > 0);
  const sterk = { ...c, me: { ...c.me, attrs: { ...c.me.attrs, pace: 95, shot: 95, pass: 95, stamina: 95, defend: 95 } } };
  const zwak = { ...c, me: { ...c.me, attrs: { ...c.me.attrs, pace: 5, shot: 5, pass: 5, stamina: 5, defend: 5 } } };
  assert.ok(SD.play(sterk, 0, { sprint: 1, penalty: 1, pass: 1, conditie: 1, dekken: 1 }).total > SD.play(zwak, 0, { sprint: 0, penalty: 0, pass: 0, conditie: 0, dekken: 0 }).total);
  assert.equal(SD.play(sterk, 0, { sprint: 1, penalty: 1, pass: 1, conditie: 1, dekken: 1 }).medal.id, 'goud');
});
t('een keer per seizoen, niet geblesseerd en niet op een wedstrijddag; volgend seizoen kan het weer', () => {
  const c = nieuw();
  const r = SD.play(c, 0);
  assert.equal(r.career.flags.sportdag, c.seasonNr);
  assert.equal(SD.play(r.career, 0).ok, false);
  assert.equal(SD.play({ ...c, injury: { days: 2, text: 'x' } }, 0).ok, false);
  assert.equal(SD.play({ ...c, matchDay: 3 }, 3).ok, false);
  assert.equal(SD.play({ ...r.career, seasonNr: c.seasonNr + 1 }, 0).ok, true);
  assert.equal(SD.play(null, 0).ok, false);
});
t('de opslag bewaart de vlag en verdient minder dan een competitiewedstrijd', () => {
  const r = SD.play(nieuw(), 0);
  assert.equal(C.normalize(C.serialize(r.career)).flags.sportdag, 1);
  assert.ok(SD.MEDALS[0].amount < C.PAY.talent.win, 'minder dan een gewonnen wedstrijd');
});
t('live: het geld gaat naar het saldo, een tweede keer kan niet', () => {
  const mem = new Map(); V.useStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) });
  V.useParkData(PARKDATA);
  V.replaceCareer(nieuw());
  const w = { money: 0, addMessage() {} };
  assert.ok(V.playSportdag(w).ok); assert.ok(w.money > 0);
  const na = w.money;
  assert.equal(V.playSportdag(w).ok, false); assert.equal(w.money, na);
  V.useStorage(null);
});
console.log(`voetbal_sportdag_test ok (${n} groepen)`);

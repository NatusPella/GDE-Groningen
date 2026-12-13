// Het seizoen uitrekenen (#1374 V4): scripts/voetbal_seizoensim_test.mjs. Puur.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as V from '../game/js/voetbalcarrierelive.js';
import { simulateRest } from '../game/js/voetbalseizoensim.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const getClub = C.clubResolver(index);
const nieuw = () => C.createCareer({ char: 'anita', index });

t('alle resterende wedstrijden worden uitgerekend en het seizoen sluit af met een nieuw seizoen', () => {
  const c = nieuw();
  const r = simulateRest(c, getClub);
  assert.ok(r.rounds >= 5, `rondes ${r.rounds}`);
  assert.equal(r.newSeason, true);
  assert.equal(r.career.seasonNr, c.seasonNr + 1);
  assert.ok(r.report && r.report.division, 'een seizoensrapport');
  assert.ok(r.earn.length > 0 && r.earn.every((e) => Number.isFinite(e.amount)));
});
t('deterministisch en gelijk aan een voor een uitrekenen', () => {
  const a = simulateRest(nieuw(), getClub), b = simulateRest(nieuw(), getClub);
  assert.deepEqual(a.career, b.career);
  let s = nieuw();
  const start = s.seasonNr, earn = [];
  for (let i = 0; i < 80 && s.evDone < s.cal.length; i++) { const r = C.simulateEvent(s, getClub); s = r.career; earn.push(...r.summary.earn); }
  for (let i = 0; i < 80 && s.seasonNr === start; i++) { const r = C.advanceDays(s, 1, getClub); s = r.career; earn.push(...r.earn); }
  assert.deepEqual(s, a.career);
  assert.equal(earn.reduce((x, e) => x + e.amount, 0), a.earn.reduce((x, e) => x + e.amount, 0));
});
t('zonder carrière of na een vol seizoen blijft het veilig; het uitrekenen levert minder dan echt spelen (geen bonus)', () => {
  assert.equal(simulateRest(null, getClub).rounds, 0);
  assert.equal(simulateRest(C.newCareer(), getClub).career.started, false);
  const r = simulateRest(nieuw(), getClub);
  assert.ok(r.summaries.filter((s) => s && s.kind).every((s) => s.played === false), 'niets telt als gespeeld');
  const twee = simulateRest(r.career, getClub);
  assert.equal(twee.career.seasonNr, r.career.seasonNr + 1, 'ook het volgende seizoen kan');
});
t('live: het geld gaat naar het saldo en het seizoen is rond; zonder carrière gebeurt er niets', () => {
  const mem = new Map(); V.useStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) });
  V.useParkData(PARKDATA);
  const w = { money: 0, addMessage() {} };
  V.reset();
  assert.equal(V.simulateSeason(w).ok, false);
  V.replaceCareer(nieuw());
  const r = V.simulateSeason(w);
  assert.ok(r.ok && r.newSeason); assert.ok(w.money > 0, 'het uitrekenen levert geld');
  assert.equal(V.getCareer().seasonNr, 2);
  V.useStorage(null);
});
console.log(`voetbal_seizoensim_test ok (${n} groepen)`);

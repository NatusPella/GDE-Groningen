// Audit 13-12, bevinding 3: bij een hostwissel is het gezocht-niveau per speler. De nieuwe host erft de sterren van de oude niet, en de hitte
// van de oude host gaat niet mee. node scripts/coop/hostwissel_wanted_test.mjs
import assert from 'node:assert/strict';
import { maakMomentopname } from '../../game/js/coophostwissel.js';
import { pasMomentopnameToe, erfGezocht } from '../../game/js/coophostwisselnet.js';

const speler = (slot, wanted) => ({ slot, naam: 'S' + slot, char: 'tammo', geld: 10, health: 100, x: slot, y: 0, z: 0, voertuig: null, wie: 'S' + slot, mee: '', wanted });
const m = maakMomentopname({
  ver: {}, zaad: 1, tijd: { dag: 3, uur: 12, tempo: 1 }, wanted: { niveau: 4, hitte: 7 },
  spelers: [speler(0, 4), speler(1, 1), speler(2, 5)], kapot: [], voertuigen: [],
});
assert.deepEqual(m.spelers.map((s) => s.wanted), [4, 1, 5], 'elke speler houdt zijn eigen niveau in de momentopname');

const wereld = () => ({ player: { x: 0, y: 0 }, wanted: 0, police: { heat: 3 }, calendar: { day: 1 }, clock: 1 });
let w = wereld();
pasMomentopnameToe(w, m, {}, { slot: 2, eigenPlek: true, eigenKlokWeer: true });
assert.equal(w.wanted, 5, 'gast op plek 2 wordt host: zijn eigen vijf sterren, niet de vier van de oude host');
assert.equal(w.police.heat, 0, 'de hitte van de oude host is niet de zijne');
w = wereld();
pasMomentopnameToe(w, m, {}, { slot: 1, eigenPlek: true, eigenKlokWeer: true });
assert.equal(w.wanted, 1, 'plek 1: één ster');
w = wereld();
pasMomentopnameToe(w, m, {}, { eigenKlokWeer: true });
assert.equal(w.wanted, 4, 'overname zonder eigen plek: het niveau van de host');
assert.equal(w.police.heat, 7);
// een oude momentopname zonder per-speler niveau: valt terug op 0 voor de eigen plek, niet op een gok
const oud = maakMomentopname({ ver: {}, tijd: {}, wanted: { niveau: 2, hitte: 0 }, spelers: [{ slot: 1, x: 0, y: 0 }], kapot: [], voertuigen: [] });
assert.equal(oud.spelers[0].wanted, 0);
// de ANDERE spelers: wie aansluit bij de nieuwe host krijgt zijn eigen niveau terug, op zijn nieuwe plek (ADR 0069)
{
  const w = { player: { x: 0, y: 0 }, wanted: 0, police: { heat: 0 }, calendar: { day: 1 }, clock: 1, coopWanted: {} };
  pasMomentopnameToe(w, m, {}, { slot: 2, eigenPlek: true, eigenKlokWeer: true });
  assert.equal(erfGezocht(w, 1, 'S0'), 4, 'de oude host sluit aan als plek 1: zijn vier sterren');
  assert.equal(w.coopWanted[1], 4);
  assert.equal(erfGezocht(w, 2, 'S1'), 1); assert.equal(w.coopWanted[2], 1, 'een andere gast, andere plek: zijn eigen niveau');
  assert.equal(erfGezocht(w, 3, 'S1'), 0, 'hetzelfde niveau wordt niet twee keer uitgedeeld');
  assert.equal(erfGezocht(w, 3, 'onbekend'), 0); assert.equal(erfGezocht(w, 0, 'S0'), 0, 'plek 0 is de host zelf');
  const dubbel = { coopOverdracht: { spelers: [{ wie: 'X', wanted: 3 }, { wie: 'X', wanted: 5 }] } };
  assert.equal(erfGezocht(dubbel, 1, 'X'), 0, 'twee spelers met dezelfde naam: niet gokken');
}
console.log('hostwissel_wanted_test: ok');

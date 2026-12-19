// Werkcruise (#1633): pure regel, per speler. node scripts/werkcruise_test.mjs
import assert from 'node:assert/strict';
import { BAND } from '../game/js/werkgang.js';
import { doelSnelheid, nieuw, wissel, stap, cruiseTik, CRUISE_TEKST, CRUISE_MIN_START } from '../game/js/werkcruise.js';

const band = BAND.ploegen;
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };

t('het doel is het midden van de band van de taak, voor elke taak binnen de band', () => {
  for (const [taak, b] of Object.entries(BAND)) { const d = doelSnelheid(b); assert.ok(d > b.vMin && d < b.vMax, taak); }
  assert.equal(doelSnelheid(null), null); assert.equal(doelSnelheid({ vMin: 5, vMax: 2 }), null);
});
t('aanzetten kan alleen op het veld en bij een rijdende trekker', () => {
  assert.equal(wissel(nieuw(), { band, speed: 3 }).aan, true);
  assert.equal(wissel(nieuw(), { band, speed: CRUISE_MIN_START - 0.1 }).aan, false);
  assert.equal(wissel(nieuw(), { band: null, speed: 3 }).aan, false);
  assert.equal(wissel(nieuw(), { band, speed: 3, opVeld: false }).aan, false);
  assert.equal(wissel({ aan: true, doel: 3 }, { band, speed: 3 }).aan, false, 'nog een keer drukken zet hem uit');
});
t('te langzaam geeft meer gas, op snelheid blijft er gas voor het onderhoud, en er wordt nooit door de cruise geremd', () => {
  const s = wissel(nieuw(), { band, speed: 2 });
  const laag = stap(s, { speed: 1.5, band, throttle: 0, brake: 0 });
  const goed = stap(s, { speed: doelSnelheid(band), band, throttle: 0, brake: 0 });
  assert.ok(laag.throttle > goed.throttle && goed.throttle > 0);
  const hard = stap(s, { speed: 9, band, throttle: 0, brake: 0 });
  assert.equal(hard.brake, 0); assert.ok(hard.throttle >= 0 && hard.throttle <= 1);
});
t('eigen gas erbij wint, rem zet hem uit, achteruit en het veld verlaten ook', () => {
  const s = wissel(nieuw(), { band, speed: 2 });
  assert.equal(stap(s, { speed: 3, band, throttle: 1, brake: 0 }).throttle, 1);
  for (const [i, reden] of [[{ brake: 0.8 }, 'rem'], [{ achteruit: true }, 'achteruit'], [{ opVeld: false }, 'veld verlaten'], [{ band: null }, 'veld verlaten']]) {
    const u = stap(s, { speed: 3, band, throttle: 0, brake: 0, ...i });
    assert.equal(u.s.aan, false, reden); assert.equal(u.reden, reden);
  }
});
t('een speler met cruise heeft geen invloed op een andere: de toestand staat in de aanroeper, de functies zijn puur', () => {
  const a = wissel(nieuw(), { band, speed: 3 }); const b = nieuw();
  stap(a, { speed: 3, band, brake: 1 });
  assert.equal(a.aan, true, 'de invoertoestand wordt niet aangepast'); assert.equal(b.aan, false);
  assert.equal(stap(b, { speed: 3, band, throttle: 0.4 }).throttle, 0.4, 'zonder cruise gaat de invoer ongewijzigd door');
});
t('cruiseTik: knop aan op het veld, houdt gas, rem zet uit; een los voertuig of zonder band blijft aan de gewone knop', () => {
  const v = { farm: 'm1', speed: 3 };
  assert.equal(cruiseTik({ speed: 3 }, { druk: true, band }).gebruikt, false, 'geen machine van het erf');
  assert.equal(cruiseTik(v, { druk: true, band: null }).gebruikt, false, 'zonder band valt de knop terug op snelheid vasthouden');
  const aan = cruiseTik(v, { druk: true, band });
  assert.equal(aan.gebruikt, true); assert.equal(aan.tekst, CRUISE_TEKST.aan); assert.ok(aan.throttle > 0);
  v.speed = 1.2; assert.ok(cruiseTik(v, { band }).throttle > aan.throttle - 0.01, 'te langzaam: meer gas');
  const rem = cruiseTik(v, { band, brake: 1 });
  assert.equal(rem.tekst, CRUISE_TEKST.rem); assert.equal(v._werkcruise.aan, false);
  assert.equal(cruiseTik(v, { druk: true, band, opVeld: false }).tekst, CRUISE_TEKST['geen veld']);
  v.speed = 0; assert.equal(cruiseTik(v, { druk: true, band }).tekst, CRUISE_TEKST['staat stil']);
});
console.log(n + ' tests ok');

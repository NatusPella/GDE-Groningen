// #1684: een ambulance rijdt naar een echte plek (meldingsdoel.js), met terugval op een weg als er niets in de buurt ligt.
//   node scripts/meldingsdoel_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kiesMeldingsdoel, MELDING_GEWICHT, MELDING_TEKST, MELDING_BEREIK } from '../game/js/meldingsdoel.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const vanaf = { x: 0, y: 0 };
const plek = (kind, x, y, name = '') => ({ kind, x, y, name });

t('niets op de afstand geeft null (dan kiest de aanroeper een weg)', () => {
  assert.equal(kiesMeldingsdoel([], vanaf), null);
  assert.equal(kiesMeldingsdoel([plek('fuel', 50, 0), plek('fuel', 2000, 0)], vanaf), null);
  assert.equal(kiesMeldingsdoel(null, vanaf), null);
  assert.equal(kiesMeldingsdoel([plek('fuel', 300, 0)], null), null);
});
t('alleen plekken op de juiste afstand en van een bekende soort tellen mee', () => {
  const r = kiesMeldingsdoel([plek('police', 300, 0), plek('fuel', 300, 100, 'Pomp & Poets'), plek('fuel', NaN, 5)], vanaf, 0.1);
  assert.equal(r.kind, 'fuel');
  assert.equal(r.naam, 'Pomp & Poets');
  assert.equal(r.tekst, MELDING_TEKST.fuel);
});
t('de kans volgt het gewicht: een busstation vaker dan een apotheek, en dezelfde roll geeft dezelfde plek', () => {
  const lijst = [plek('busstation', 400, 0), plek('pharmacy', 0, 400)];
  let bus = 0;
  for (let i = 0; i < 100; i++) if (kiesMeldingsdoel(lijst, vanaf, i / 100).kind === 'busstation') bus++;
  assert.equal(bus, 75);
  assert.deepEqual(kiesMeldingsdoel(lijst, vanaf, 0.42), kiesMeldingsdoel(lijst, vanaf, 0.42));
  assert.equal(kiesMeldingsdoel(lijst, vanaf, 5).kind, 'pharmacy');
  assert.equal(kiesMeldingsdoel(lijst, vanaf, NaN).kind, 'busstation');
});
t('elke soort heeft een Nederlandse regel zonder merknaam', () => {
  for (const k of Object.keys(MELDING_GEWICHT)) assert.ok(MELDING_TEKST[k] && /^[A-Z]/.test(MELDING_TEKST[k]), k);
  assert.ok(MELDING_BEREIK.min < MELDING_BEREIK.max);
});
t('bedrading: startEmergencyCall kiest voor een ambulance eerst een echte plek', () => {
  const src = readFileSync(new URL('../game/js/emergency.js', import.meta.url), 'utf8');
  assert.match(src, /kiesMeldingsdoel\(alle, v, Math\.random\(\)\)/);
  assert.match(src, /v\.isAmbulance && FAC\.ready/);
});
console.log(`meldingsdoel_test: ${n} ok`);

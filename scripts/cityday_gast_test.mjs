// Samen spelen (kwaliteitsronde 0.70, #1460; verhaal-kern): een gast krijgt de flashbacks en gewone dagen van zijn eigen verhaal,
// niet de stad van wie het spel opende en niet het verzoekje (een klusje in een wereld die niet van hem is).
//   node scripts/cityday_gast_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leesLijst } from './coop/gastlijst.mjs';

const { dagdeelVoor } = await import('../game/js/cityday.js');
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };

t('een gast krijgt ochtend, buurt en avond, geen verzoekje; wie het spel opende krijgt alles', () => {
  for (const d of ['ochtend', 'buurt', 'avond']) { assert.equal(dagdeelVoor(d, true), d); assert.equal(dagdeelVoor(d, false), d); }
  assert.equal(dagdeelVoor('verzoek', true), null);
  assert.equal(dagdeelVoor('verzoek', false), 'verzoek');
});

t('de gastlus draait de verhaallaag zonder de stadscheck; main.js roept hem op het gastpad aan', () => {
  const src = fs.readFileSync(new URL('../game/js/cityday.js', import.meta.url), 'utf8');
  assert.ok(/export function updateCityDayGast\(dt, w\) \{\s*if \(!isGast\(w\)\) return;\s*tikDag\(dt, w, true\);/.test(src), 'updateCityDayGast');
  assert.ok(/if \(!gast\) \{ const r = runStadCheck\(ctx\); kondigAan\(w, r\.aangekondigd\); \}/.test(src), 'een gast doet geen stadscheck (de dressing is van de host)');
  assert.ok(/export function updateCityDay\(dt, w\) \{\s*if \(isGast\(w\)\) return;/.test(src), 'het gewone pad slaat de gast over');
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  // #1652: de gastlus is het systeemregister; updateCityDayGast staat erin, na het eigen lichaam (de radio van de gast, F4j, mag ervoor staan)
  const gl = leesLijst().updateGameplay;
  assert.ok(gl[0] === 'updateGastLokaal' && gl.indexOf('updateCityDayGast') > 0, 'gastlijst: updateCityDayGast na updateGastLokaal');
  assert.ok(/bindSystem\('gameplay', 'updateCityDayGast', \(w, dt\) => updateCityDayGast\(dt, w\)\)/.test(main), 'main.js koppelt updateCityDayGast');
});

console.log(`cityday_gast_test: ${n}/${n} ok`);

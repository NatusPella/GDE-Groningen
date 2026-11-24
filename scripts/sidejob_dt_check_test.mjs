// Verifieer dat sidejob bestanden met "(prev.speed - speed) / dt" een "dt <= 0" bewaking hebben.
// Als dt 0 kan zijn zonder bewaking, geeft dit NaN/Infinity in het rijgevoelmodel.
//   node scripts/sidejob_dt_check_test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const bestanden = [
  'game/js/sidejob_bieten.js',
  'game/js/sidejob_bijbaan.js',
  'game/js/sidejob_boerderij.js',
  'game/js/sidejob_pack.js',
  'game/js/sidejob_stad.js',
];

let tests = 0;

for (const pad of bestanden) {
  const code = readFileSync(pad, 'utf8');

  // Check 1: Het bestand heeft (prev.speed - speed) / dt
  const heeftDeling = /\(prev\.speed\s*-\s*speed\)\s*\/\s*dt/.test(code);

  if (heeftDeling) {
    // Check 2: Zoek de update functie
    const updateMatch = code.match(/update\s*\(\s*dt\s*,\s*c\s*\)\s*\{([^]*?)\n  \}/);
    assert.ok(updateMatch, `${pad}: update functie niet gevonden`);

    const updateBody = updateMatch[1];

    // Check 3: De functie moet dt <= 0 checken EN returnen vóór de deling
    const heeftDtCheck = /dt\s*<=\s*0/.test(updateBody);
    assert.ok(heeftDtCheck, `${pad}: geen "dt <= 0" check gevonden in update()`);

    // Check 4: De return na dt <= 0 moet voor de deling komen
    const dtCheckPos = updateBody.search(/dt\s*<=\s*0/);
    const delingPos = updateBody.search(/\(prev\.speed\s*-\s*speed\)\s*\/\s*dt/);

    assert.ok(dtCheckPos < delingPos,
      `${pad}: "dt <= 0" check (pos ${dtCheckPos}) moet vóór de deling (pos ${delingPos}) komen`);

    // Check 5: Er moet een return zijn tussen de dt-check en de deling
    const tussenCode = updateBody.substring(dtCheckPos, delingPos);
    const heeftReturn = /\breturn\b/.test(tussenCode);
    assert.ok(heeftReturn,
      `${pad}: geen "return" gevonden tussen "dt <= 0" check en de deling`);

    tests++;
  }
}

assert.strictEqual(tests, 5, 'Alle 5 sidejob bestanden moeten de dt-deling bevatten en beveiligd zijn');

console.log(`ok: sidejob_dt_check_test (${tests} bestanden gecontroleerd, alle beveiligd tegen dt=0)`);

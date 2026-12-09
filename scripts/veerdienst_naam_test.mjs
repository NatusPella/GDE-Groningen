// Kwaliteitsronde 0.70, S11 (#1478): de veerdienst heette "Veerdienst Lauwers" (Lauwerszee, regio Wadden, kapitein Lauwers), maar de
// pont vaart op de Diepenring in de stad tussen Oosterhaven en Poelestraat (sidejob_veer.js). De naam past nu bij de plek, en het
// verhaal (h11y-zout) noemt dezelfde naam.
//   node scripts/veerdienst_naam_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lees = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
const regels = lees('bijbaanregels.js');
const veer = lees('sidejob_veer.js');
const verhaal = lees('storyarc_u40_h4h11h12.js');

const blok = regels.slice(regels.indexOf("id: 'veerdienst'"), regels.indexOf("id: 'veerdienst'") + 400);
assert.match(blok, /naam: 'Pont Diepenring'/);
assert.match(blok, /regio: 'stad'/);
assert.doesNotMatch(blok, /Lauwers|wadden/i, 'geen Wadden-naam meer voor een pont op de Diepenring');
assert.match(veer, /de steiger Oosterhaven/, 'de pont vaart nog steeds op de Diepenring');
assert.doesNotMatch(veer, /Lauwers/);
assert.match(verhaal, /Twee overtochten met de Pont Diepenring/, 'het verhaal noemt dezelfde naam');
assert.doesNotMatch(verhaal, /Veerdienst Lauwers/);
console.log('veerdienst_naam_test: 7 ok');

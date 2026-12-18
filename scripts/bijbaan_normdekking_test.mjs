// #1648 (audit2-economie 10): welke van de bijbanen in loopbaan.js BAAN_IDS bewaakt een normtest? Elke baan staat in DEKKING (met de test of
// het model dat zijn loon per uur tegen de norm van moneynorm.js houdt) of in ONGEMETEN. De test controleert dat de verwijzingen kloppen
// (bestand bestaat en noemt de baan of zijn model) en dat ONGEMETEN alleen kleiner wordt: een nieuwe baan zonder dekking maakt hem rood.
//   node scripts/bijbaan_normdekking_test.mjs [--lijst]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BAAN_IDS } from '../game/js/loopbaan.js';
import { KEUZE_IDS } from '../game/js/keuzewerk.js';

const LOONNORM = 'scripts/bijbaan_loonnorm_test.mjs', BRONNEN = 'scripts/lib/economiesim.mjs', LIJN = 'scripts/lijnloon_test.mjs', LAND = 'scripts/farmchores_test.mjs', FRY = 'scripts/snackfry_test.mjs';
// baan -> [bestand, woord dat het bestand moet noemen]
export const DEKKING = {
  taxi: [LOONNORM, 'taxi (stad)'], taxinacht: [LOONNORM, 'nachttaxi'], studentenfeest: [LOONNORM, 'studentenfeest'], vismarktkoerier: [LOONNORM, 'vismarktkoerier'],
  lijn: [LIJN, 'lijnBasis'], bus: [LIJN, 'lijnBasis'],
  hooien: [LAND, 'hooien'], melken: [LAND, 'melken'], fruitplukken: [LAND, 'fruit'],
  snackwagen: [FRY, 'bijbaanLoon'],
  brugdienst: ['scripts/bijbaan_dienstnorm_test.mjs', 'brugdienst'],
  boa: [BRONNEN, 'boa:'], cabaret: [BRONNEN, 'cabaret:'], snackoverlast: [BRONNEN, 'snackbar:'],
};
for (const id of KEUZE_IDS) DEKKING[id] = [BRONNEN, 'kantoor:']; // de keuzepaneelbanen delen het model 'kantoor' (de best betaalde ronde)
// Banen waar nog geen normtest op staat. Alleen schrappen (als er een test bij komt), nooit bijvoegen.
export const MAX_ONGEMETEN = 33;

const bron = new Map();
const lees = (f) => { if (!bron.has(f)) bron.set(f, fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')); return bron.get(f); };
const ongemeten = [];
for (const id of BAAN_IDS) {
  const d = DEKKING[id];
  if (!d) { ongemeten.push(id); continue; }
  assert.ok(lees(d[0]).includes(d[1]), `${id}: ${d[0]} noemt '${d[1]}' niet meer`);
}
for (const id of Object.keys(DEKKING)) assert.ok(BAAN_IDS.includes(id), `${id} staat in DEKKING maar is geen baan meer`);
if (process.argv.includes('--lijst')) console.log('ongemeten:', ongemeten.join(', '));
assert.ok(ongemeten.length <= MAX_ONGEMETEN, `${ongemeten.length} banen zonder normtest (max ${MAX_ONGEMETEN}): ${ongemeten.join(', ')}`);
console.log(`bijbaan_normdekking_test: ${BAAN_IDS.length - ongemeten.length} van ${BAAN_IDS.length} banen gedekt, ${ongemeten.length} ongemeten`);

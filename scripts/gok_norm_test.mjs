// Geldnorm van de kiosk (#1648): elke goktabel betaalt gemiddeld minder uit dan de inleg.   node scripts/gok_norm_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCRATCH, LOTTERY, SCRATCH_SMALL, GOK_INLEG, gokVerwachting } from '../game/js/gokdata.js';

const tabellen = { scratch: SCRATCH, lot: LOTTERY, duif: SCRATCH_SMALL };
let n = 0;
for (const [id, tabel] of Object.entries(tabellen)) {
  const ev = gokVerwachting(tabel, GOK_INLEG[id]);
  assert.ok(ev < 1, `${id}: verwachting ${ev.toFixed(2)} moet onder 1,0 blijven`);
  assert.ok(ev > 0.6, `${id}: verwachting ${ev.toFixed(2)} moet het spelen waard blijven`);
  assert.ok(tabel.reduce((s, [p]) => s + p, 0) <= 1, `${id}: de kansen tellen op tot hooguit 1`);
  n++;
}
// De winkel gebruikt precies deze tabellen en deze inleg (bronscan).
const shops = fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8');
assert.ok(/from '\.\/gokdata\.js'/.test(shops), 'shops.js haalt de tabellen uit gokdata.js');
for (const [id, inleg, naam] of [['scratch', 5, 'SCRATCH'], ['lot', 25, 'LOTTERY'], ['duif', 2, 'SCRATCH_SMALL']]) {
  assert.equal(GOK_INLEG[id], inleg);
  const regel = shops.split(String.fromCharCode(10)).find((r) => r.includes(`gamble('${id}'`)) || '';
  assert.ok(regel.includes(`, ${inleg}, ${naam},`), `${id} kost ${inleg} en trekt uit ${naam}`);
}
console.log(`gok_norm_test: ${n + 1}/${n + 1} ok`);

// #1664 B18: drie plekken zeggen wat een gast met een voertuig mag: het register (vehicleregister.js coopVoertuig),
// de status per soort (coopstatus.js) en de tabel in docs/COOP-GAST.md. Deze test houdt ze gelijk aan het register.
//   node scripts/coop_voertuigregel_koppen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { coopVoertuig } = await import('../game/js/vehicleregister.js');
const { weigerReden } = await import('../game/js/coopbestuur.js');
const doc = fs.readFileSync(path.join(ROOT, 'docs', 'COOP-GAST.md'), 'utf8');

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.message); } };

const rij = doc.split('\n').find((r) => r.startsWith('| Zelf een voertuig nemen en ermee rijden'));
t('de tabelrij over zelf rijden bestaat', () => assert.ok(rij));

// besluit 11 (13-12): politieauto, bus en ambulance bestuurt elke speler
for (const m of ['police', 'bus', 'midibus', 'ambulance']) {
  t(`${m}: register zegt dat een gast mag sturen`, () => assert.equal(coopVoertuig(m).bestuur, 'gast'));
  t(`${m}: een vrij exemplaar weigert een gast niet`, () => assert.equal(weigerReden({ model: { name: m } }, 1), null));
}
for (const m of ['train', 'escort', 'kart', 'horse']) {
  t(`${m}: register zegt dat een gast niet stuurt`, () => assert.equal(coopVoertuig(m).bestuur, 'nee'));
  t(`${m}: weigerReden volgt het register`, () => assert.equal(weigerReden({ model: { name: m } }, 1), 'niet'));
}
t('de tabel noemt politie, bus of trein niet meer als uitzondering zonder de regel van besluit 11', () => {
  assert.ok(!/eigen auto's, politie, bus, trein\)/.test(rij), 'oude zin staat er nog');
  assert.match(rij, /politieauto, bus of ambulance bestuurt elke speler/);
  assert.match(rij, /vehicleregister\.js/);
});
t('de tabel noemt elk model dat het register op nee zet', () => {
  assert.match(rij, /trein/); assert.match(rij, /escort/); assert.match(rij, /karts/); assert.match(rij, /paarden/);
});
console.log(`coop_voertuigregel_koppen_test: ${n - fout}/${n} ok`);
process.exit(fout ? 1 : 0);

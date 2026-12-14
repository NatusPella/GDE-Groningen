// Samen spelen, geen hostrecht (#1565): een gast slaat het filmpje van de host voor zichzelf over door Spatie vast te houden;
// de scène van de host en de andere gasten blijven ongemoeid. Puur, geen DOM.
//   node scripts/coop/gast_scene_overslaan_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SKIP_HOLD_MS } from '../../game/js/skiphold.js';
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: { appendChild() {} } };
const { sceneWegTik } = await import('../../game/js/coopscene.js');

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const film = { filmpje: true, regel: null, keuze: null };

t('een korte druk doet niets, vasthouden slaat het filmpje over voor deze gast', () => {
  const w = {};
  assert.equal(sceneWegTik(w, film, true, 1000), false);
  assert.equal(sceneWegTik(w, film, true, 1000 + SKIP_HOLD_MS - 50), false);
  assert.equal(sceneWegTik(w, film, false, 1000 + SKIP_HOLD_MS), false, 'losgelaten: opnieuw beginnen');
  assert.equal(sceneWegTik(w, film, true, 5000), false);
  assert.equal(sceneWegTik(w, film, true, 5000 + SKIP_HOLD_MS), true);
  assert.equal(sceneWegTik(w, film, false, 9000), true, 'de laag blijft weg zolang de scène van de host loopt');
});
t('een keuze of timing van de host blijft staan: de gast drukt daar mee', () => {
  const w = {};
  assert.equal(sceneWegTik(w, { keuze: { tekst: 'x', opties: ['a'] } }, true, 0), false);
  assert.equal(sceneWegTik(w, { keuze: { tekst: 'x', opties: ['a'] } }, true, 5000), false);
});
t('de stand is van de gast zelf en wordt gewist als de scène van de host weg is', () => {
  const w = { coopSceneWeg: true };
  assert.equal(sceneWegTik(w, null, false, 0), false);
  assert.equal(w.coopSceneWeg, false);
  assert.equal(sceneWegTik(w, film, false, 0), false, 'een volgend filmpje van de host wordt weer getoond');
});
t('updateHostScene gebruikt de regel', () => {
  const src = fs.readFileSync(new URL('../../game/js/coopscene.js', import.meta.url), 'utf8');
  assert.ok(/sceneWegTik\(world, sc, !!\(world && world\.input && world\.input\.isDown\(' '\)\)/.test(src));
});
console.log(`gast_scene_overslaan_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

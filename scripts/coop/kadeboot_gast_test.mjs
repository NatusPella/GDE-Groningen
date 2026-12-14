// Samen spelen (#1563, golf12): de dienstboot van de Kadedienst ligt klaar voor elke speler bij de haven, ook voor een gast.
//   node scripts/coop/kadeboot_gast_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dienstBootWeg, dienstBootNodig, DIENSTBOOT_WEG } from '../../game/js/kadebootplan.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`${n}. ok   ${naam}`); };
const haven = { x: 1000, y: 1000 };
const rond = (v) => !!v.rond;
const gast = { slot: 1, x: 1050, y: 1000 };
const host = { x: 9000, y: 9000 };

t('een gast bij de haven krijgt een boot, ook als de host ver weg staat', () => {
  assert.equal(dienstBootNodig(gast, haven, [], rond), true);
  assert.equal(dienstBootNodig(host, haven, [], rond), false);
});
t('een gast in een voertuig of te ver van de kade krijgt geen boot', () => {
  assert.equal(dienstBootNodig({ ...gast, inVeh: {} }, haven, [], rond), false);
  assert.equal(dienstBootNodig({ x: 1500, y: 1000 }, haven, [], rond), false);
});
t('een bestaande dienstboot of eigen boot bij de kade is genoeg; een wrak niet', () => {
  assert.equal(dienstBootNodig(gast, haven, [{ rond: 1, x: 1010, y: 1000, dienstBoot: true }], rond), false);
  assert.equal(dienstBootNodig(gast, haven, [{ rond: 1, x: 1010, y: 1000, playerOwned: true }], rond), false);
  assert.equal(dienstBootNodig(gast, haven, [{ rond: 1, x: 1010, y: 1000, dienstBoot: true, wrecked: true }], rond), true);
});
t('de dienstboot blijft liggen zolang een gast in de buurt is, ook als de host ver weg is', () => {
  const boot = { x: 1000, y: 1000, dienstBoot: true };
  assert.equal(dienstBootWeg([host], [boot], null), boot); // alleen de host, ver weg: weg
  assert.equal(dienstBootWeg([host, gast], [boot], null), null); // een gast bij de haven: blijft
  assert.equal(dienstBootWeg([host], [boot], haven), null); // de haven is in gebruik
  assert.equal(dienstBootWeg([host, { x: 1000 + DIENSTBOOT_WEG + 1, y: 1000 }], [boot], null), boot);
});
t('een boot met een bestuurder of passagier wordt nooit opgeruimd', () => {
  assert.equal(dienstBootWeg([host], [{ x: 0, y: 0, dienstBoot: true, driver: {} }], null), null);
});
t('de bron roept de gastenkant aan (kadeBoot loopt over alle lichamen)', () => {
  const src = readFileSync(new URL('../../game/js/activities.js', import.meta.url), 'utf8');
  assert.ok(/dienstBootNodig\(l, haven, lijst/.test(src) && /figures\(w\)/.test(src));
});
console.log(`kadeboot_gast_test: ${n}/6 ok`);

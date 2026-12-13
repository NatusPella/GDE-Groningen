// De camera van wie zit (#1400): een kerkbank of bank krijgt een korte arm en een camera boven de rug uit; staand verandert er niets;
// op de controller houdt LB de tijd sneller en Y is Opstaan.
//   node scripts/zitcam_test.mjs
import assert from 'node:assert/strict';
import { zitCamWaarden, zitCamera, ZIT_CAM } from '../game/js/zitcam.js';
import { PAD_MAPS } from '../game/js/controls.js';
import { SEAT_NAMES } from '../game/js/sitspots.js';

let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };
const ORBIT = 5.2;

t('staand (k = 0) verandert de camera niet, voor elke soort plek', () => {
  for (const kind of [...Object.keys(SEAT_NAMES), null, undefined, 'onbekend']) {
    const w = zitCamWaarden(kind, ORBIT, 0);
    assert.equal(w.radius, ORBIT, kind); assert.equal(w.lift, 0, kind);
  }
});
t('een kerkbank: korte arm en een camera boven de rug', () => {
  const w = zitCamWaarden('pew', ORBIT, 1);
  assert.ok(w.radius <= ZIT_CAM.pew.max + 1e-9 && w.radius < ORBIT, 'de camera staat dichterbij dan de rug van de bank achter hem');
  assert.ok(w.lift >= 0.5, 'en ruim boven de rug van een kerkbank');
});
t('de blend gaat zacht: halverwege is de arm tussen staand en zittend', () => {
  const a = zitCamWaarden('pew', ORBIT, 0.5), b = zitCamWaarden('pew', ORBIT, 1);
  assert.ok(a.radius < ORBIT && a.radius > b.radius && a.lift > 0 && a.lift < b.lift);
});
t('de arm wordt nooit langer dan gevraagd (een nauwe binnenruimte blijft kort)', () => {
  assert.equal(zitCamWaarden('pew', 0.9, 1).radius, 0.9);
  assert.equal(zitCamWaarden('bench', 2, 1).radius, 2);
});
t('een bankje buiten merkt bijna niets; een bank binnen een tussenstand', () => {
  assert.ok(zitCamera('bench').lift < zitCamera('sofa').lift && zitCamera('sofa').lift < zitCamera('pew').lift);
  assert.ok(zitCamera('bench').max > zitCamera('sofa').max && zitCamera('sofa').max > zitCamera('pew').max);
});
t('rommel in: veilige uitkomst', () => {
  const w = zitCamWaarden('pew', ORBIT, NaN);
  assert.equal(w.radius, ORBIT); assert.equal(w.lift, 0);
  const x = zitCamWaarden('pew', ORBIT, 7);
  assert.ok(x.radius <= ZIT_CAM.pew.max + 1e-9, 'k wordt begrensd op 1');
});
t('controller: wie zit houdt met LB de T vast, Y is E (opstaan), A staat op; geen wapenwiel', () => {
  const z = PAD_MAPS.zit;
  assert.ok(z, 'er is een zit-indeling');
  assert.equal(z.lb, 't'); assert.equal(z.y, 'e'); assert.equal(z.a, ' ');
  assert.notEqual(z.lb, '@wheel-'); assert.equal(z.rb, null);
  assert.equal(z.stick, 'move', 'de stick blijft de beweging (opstaan door te lopen)');
});

t('aanraakbediening en pad kiezen dezelfde zit-indeling (bron)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['gamepad.js', 'touchlogic.js']) assert.ok(/zit && !hoofdspeler\(w\)\.zit\.remote\) return 'zit'/.test(readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8')), f);
});

console.log(`zitcam_test: ${n} controles ok`);

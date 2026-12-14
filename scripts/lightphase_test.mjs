// Beginfase van verkeerslichten (#1605, bevinding 23).   node scripts/lightphase_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startFase, plekHash } from '../game/js/lightphase.js';

let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('dezelfde plek en tijd geven dezelfde fase (host en gast, laden en verdwijnen)', () => {
  assert.equal(startFase(120.5, -340, 60, 500), startFase(120.5, -340, 60, 500));
});
t('de fase ligt in de cyclus', () => {
  for (let i = 0; i < 500; i++) { const f = startFase(i * 37.3, i * -11.9, 72, i * 13); assert.ok(f >= 0 && f < 72, String(f)); }
});
t('de fase loopt mee met de speeltijd', () => {
  const a = startFase(10, 10, 60, 0), b = startFase(10, 10, 60, 15);
  assert.ok(Math.abs(((b - a + 60) % 60) - 15) < 1e-9);
});
t('verschillende kruisingen staan op verschillende fasen', () => {
  const set = new Set();
  for (let i = 0; i < 200; i++) set.add(Math.round(plekHash(i * 53, i * 17) * 20));
  assert.ok(set.size >= 15, `${set.size} van 21 emmers gevuld`);
});
t('kapotte invoer valt niet om', () => {
  assert.equal(startFase(1, 1, 0, 5), 0);
  assert.ok(startFase(1, 1, 60, NaN) >= 0);
});
t('trafficlights.js gebruikt startFase en geen Math.random (bronscan)', () => {
  const src = fs.readFileSync(new URL('../game/js/trafficlights.js', import.meta.url), 'utf8');
  assert.ok(src.includes('startFase(c.x, c.y, c.cycle'));
  assert.ok(!src.includes('c.t = Math.random()'));
});
console.log(`lightphase_test: ${n}/${n} ok`);

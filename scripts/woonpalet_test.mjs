import assert from 'node:assert/strict';
import { WOON_PALETTEN, woonPalet } from '../game/js/woonpalet.js';

const lum = (h) => (0.299 * ((h >> 16) & 255) + 0.587 * ((h >> 8) & 255) + 0.114 * (h & 255)) / 255;
assert.deepEqual(Object.keys(WOON_PALETTEN).sort(), ['hout', 'koel', 'licht', 'warm'], 'de vier sfeerids van startwoning.js');
for (const [id, p] of Object.entries(WOON_PALETTEN)) {
  for (const k of ['wall', 'floor', 'accent', 'fabric']) assert.ok(Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= 0xffffff, `${id}.${k} is een hexkleur`);
  assert.ok(lum(p.wall) > 0.75, `${id}: lichte, zomerse wand`);
  assert.ok(lum(p.floor) > 0.55, `${id}: geen donkere vloer`);
}
assert.deepEqual(woonPalet('onbekend'), WOON_PALETTEN.warm, 'onbekend id valt terug op warm');
assert.notEqual(woonPalet('warm'), WOON_PALETTEN.warm, 'een kopie, geen gedeeld object');
console.log('woonpalet_test ok');

// #1662: één bouwlaaghoogte (levelheight.js), geen losse kopieën meer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { LEVEL_HEIGHT } from '../game/js/levelheight.js';

assert.equal(LEVEL_HEIGHT, 3.1);
const dir = new URL('../game/js/', import.meta.url);
const eigen = [];
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js') || f === 'levelheight.js') continue;
  if (/^\s*(?:export\s+)?const LEVEL_HEIGHT\s*=/m.test(fs.readFileSync(new URL(f, dir), 'utf8'))) eigen.push(f);
}
assert.deepEqual(eigen, [], `eigen LEVEL_HEIGHT in: ${eigen.join(', ')}`);
for (const f of ['airprofile', 'heliflight', 'home', 'models3d_buildings', 'scene3d', 'skyprops']) {
  assert.match(fs.readFileSync(new URL(`${f}.js`, dir), 'utf8'), /from '\.\/levelheight\.js'/, `${f} importeert levelheight`);
}
console.log('levelheight_test OK');

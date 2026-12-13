// #1605 (23): een verkeerslicht begint op een vaste fase uit zijn plek, niet willekeurig.
//   node scripts/trafficlights_phase_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const TL = await import('../game/js/trafficlights.js');
const a = TL.trafficInitialPhase(12.3, -45.6, 30);
assert.equal(a, TL.trafficInitialPhase(12.3, -45.6, 30), 'zelfde plek, zelfde fase');
assert.ok(a >= 0 && a < 30);
const set = new Set();
for (let i = 0; i < 50; i++) set.add(TL.trafficInitialPhase(i * 37, i * 11, 30).toFixed(3));
assert.ok(set.size > 40, 'verschillende plekken beginnen verspreid');
const src = readFileSync(new URL('../game/js/trafficlights.js', import.meta.url), 'utf8');
assert.ok(!/c\.t = Math\.random/.test(src), 'geen willekeurige beginfase meer');
console.log('trafficlights_phase_test ok');
// #1605 (25): agenten te voet verdwijnen niet in beeld zodra de ster wegvalt
const pol = readFileSync(new URL('../game/js/police.js', import.meta.url), 'utf8');
assert.ok(/world\.wanted === 0 && !p\._unit && spawnSpotHidden\(world, p\.x, p\.y\)/.test(pol), 'agent te voet verdwijnt alleen buiten beeld');
console.log('police-voet ok');

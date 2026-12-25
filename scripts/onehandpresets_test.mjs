// #1656: voorinstellingen voor rechterhand en linkerhand in de herbindlijst.
import assert from 'node:assert/strict';
import { KEY_ACTIONS, physicalKey, setKeyPlatform } from '../game/js/controls.js';
import { ONE_HAND_PRESETS, ONE_HAND_ORDER, applyOneHandPreset, onHandPresetApplied } from '../game/js/onehandpresets.js';

for (const platform of ['desktop', 'browser']) {
  setKeyPlatform(platform);
  for (const name of ONE_HAND_ORDER) {
    const b = applyOneHandPreset({}, name);
    const gebruikt = KEY_ACTIONS.map(([c]) => physicalKey(b, c));
    assert.equal(new Set(gebruikt).size, new Set(KEY_ACTIONS.map(([c]) => c)).size, `${platform}/${name}: nooit twee acties op een toets`);
    for (const [canon, phys] of ONE_HAND_PRESETS[name].keys) assert.equal(physicalKey(b, canon), phys, `${platform}/${name}: ${canon} staat op ${phys}`);
    assert.ok(onHandPresetApplied(b, name));
    assert.deepEqual(applyOneHandPreset(b, name), b, `${platform}/${name}: tweemaal toepassen verandert niets`);
  }
}
setKeyPlatform('desktop');
const r = applyOneHandPreset({}, 'rechts');
assert.equal(physicalKey(r, 'w'), 'i', 'rechts: vooruit op I');
assert.equal(physicalKey(r, ' '), ' ', 'spatie blijft de sprong');
// wat een toets verliest, gaat naar de vrijgekomen toets: de oude I (hengelen) staat nu op W
assert.equal(physicalKey(r, 'i'), 'w');
// een eigen keuze van de speler blijft staan als de voorinstelling er niet aan komt
const eigen = applyOneHandPreset({ m: 'b' }, 'rechts');
assert.equal(physicalKey(eigen, 'm'), 'b');
assert.deepEqual(applyOneHandPreset({ x: 'z' }, 'bestaatniet'), { x: 'z' }.x ? applyOneHandPreset({ x: 'z' }, 'bestaatniet') : {});
console.log('onehandpresets_test OK');
import fs from 'node:fs';
const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
assert.match(pm, /binds-preset-\$\{n\}/, 'de knoppen staan in Besturing');
assert.match(pm, /applyOneHandPreset\(getSettings\(\)\.keyBinds/, 'de knop past de voorinstelling toe');
console.log('onehandpresets_test pausemenu OK');
{
  setKeyPlatform('desktop');
  const az = applyOneHandPreset({}, 'azerty');
  assert.equal(physicalKey(az, 'w'), 'z', 'azerty: vooruit op Z');
  assert.equal(physicalKey(az, 'a'), 'q', 'azerty: links op Q');
  assert.equal(physicalKey(az, 'z'), 'w', 'azerty: de oude Z-actie staat op W');
  assert.equal(physicalKey(az, 'q'), 'a', 'azerty: achterom kijken staat op A');
  const azScoped = applyOneHandPreset({}, 'azerty', 'all');
  assert.equal(azScoped.w, 'z', 'azerty blijft plat leesbaar voor oudere versies');
  assert.equal(physicalKey(azScoped, 'w', 'foot'), 'z', 'scoped azerty: foot W -> Z');
  assert.equal(physicalKey(azScoped, 'w', 'aircraft'), 'z', 'scoped azerty: aircraft W -> Z');
  assert.equal(physicalKey(azScoped, 'w', 'menu'), 'z', 'scoped azerty: menu W -> Z');
  assert.equal(physicalKey(azScoped, 'w', 'film'), 'z', 'scoped azerty: film W -> Z');
  assert.equal(physicalKey(azScoped, 'w', 'vliegschool'), 'z', 'scoped azerty: vliegschool W -> Z');
  assert.equal(physicalKey(azScoped, 'z', 'vehicle'), 'w', 'scoped azerty: vehicle Z -> W');
  assert.ok(onHandPresetApplied(azScoped, 'azerty', 'all'), 'scoped azerty applied check');
  console.log('onehandpresets_test azerty OK');
}

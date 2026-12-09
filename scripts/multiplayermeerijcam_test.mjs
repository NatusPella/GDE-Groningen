// Test van multiplayermeerijcam.js (F3b, #1474): een gast die meerijdt krijgt het voertuig van de host als camera-voertuig.
//   node scripts/multiplayermeerijcam_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { meerijCamVoertuig } from '../game/js/multiplayermeerijcam.js';
import { vehicleCamRig } from '../game/js/cammath.js';

const auto = { id: 7, soort: 'bakkie', x: 10, y: 20, angle: 1.2, len: 5.2, wid: 2.0, hoogte: 2.4, snelheid: 6, hoogteZ: 0 };
const gast = (extra = {}) => ({ coopRole: 'client', coopInVoertuig: true, coopZitId: 7, coopHost: { voertuigen: [{ id: 3, soort: 'auto', x: 0, y: 0, angle: 0 }, auto] }, ...extra });

const c = meerijCamVoertuig(gast());
assert.ok(c, 'een gast die meerijdt krijgt een camera-voertuig');
assert.equal(c.x, 10); assert.equal(c.y, 20); assert.equal(c.angle, 1.2); assert.equal(c.speed, 6); assert.equal(c.z, 0);
assert.equal(c.model.len, 5.2);
// de volgcamera staat op de afstand van een voertuig van die maat, niet op loopafstand (scale 1)
assert.ok(vehicleCamRig(c).scale > 1.5, 'de camerabaan groeit met de lengte van het voertuig: ' + JSON.stringify(vehicleCamRig(c)));
assert.equal(vehicleCamRig(null).scale, 1);

// geen camera-voertuig: de host zelf, een gast te voet, een onbekend voertuig, een kapotte positie
assert.equal(meerijCamVoertuig(gast({ coopRole: 'host' })), null, 'de host gebruikt zijn eigen voertuig');
assert.equal(meerijCamVoertuig(gast({ coopInVoertuig: false })), null, 'te voet');
assert.equal(meerijCamVoertuig(gast({ coopZitId: 99 })), null, 'een voertuig dat niet in het snapshot staat');
assert.equal(meerijCamVoertuig(gast({ coopHost: { voertuigen: [{ ...auto, x: NaN }] } })), null, 'geen NaN in de camera');
assert.equal(meerijCamVoertuig(null), null);

// een helikopter vliegt: de camera volgt op zijn hoogte; één object per wereld (geen afval per beeld)
const w = gast({ coopZitId: 9, coopHost: { voertuigen: [{ id: 9, soort: 'heli', x: 1, y: 2, angle: 0, len: 12, wid: 3, hoogte: 3.5, hoogteZ: 40 }] } });
const h1 = meerijCamVoertuig(w), h2 = meerijCamVoertuig(w);
assert.equal(h1.z, 40); assert.ok(h1.isHeli); assert.equal(h1, h2);

// scene3d.js gebruikt het als camVeh (anders draait de camera van de gast om zijn stoel)
const scene = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
assert.match(scene, /const camVeh = player\.inVehicle \|\| world\.trainCam \|\| meerijCamVoertuig\(world\)/);
// prompts.js: geen hoge vijf of kusje als een van beiden bij de host in een voertuig zit
const prompts = fs.readFileSync(new URL('../game/js/prompts.js', import.meta.url), 'utf8');
assert.match(prompts, /!c\.coopVoertuig && !world\.coopInVoertuig/);
console.log('multiplayermeerijcam_test: ok');

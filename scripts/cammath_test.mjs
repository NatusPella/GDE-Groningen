// #497: de pure camera-meetkunde die uit scene3d.js is getild (cammath.js). De ray- en ellipsoïdetoetsen
// zijn meetkunde; camClearOfVehicle houdt de volgcam buiten de wagen. Daarnaast bewaakt de test de split:
// scene3d.js houdt geen tweede kopie en is korter geworden.
//   node scripts/cammath_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../game/js/cammath.js';

const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', e.message.split('\n')[0]); } };

t('#497: rayCylinder raakt de cilinder op de juiste afstand en mist ernaast', () => {
  // van (0,1,5) recht naar -z, cilinder om (0,0) met straal 1: het raakvlak ligt op z = 1, dus t = 4
  assert.equal(C.rayCylinder(0, 1, 5, 0, 0, -1, 50, 0, 0, 1, 0, 3), 4);
  assert.equal(C.rayCylinder(0, 1, 5, 0, 0, -1, 2, 0, 0, 1, 0, 3), Infinity, 'verder dan de straal');
  assert.equal(C.rayCylinder(5, 1, 5, 0, 0, -1, 50, 0, 0, 1, 0, 3), Infinity, 'naast de cilinder');
  assert.equal(C.rayCylinder(0, 9, 5, 0, 0, -1, 50, 0, 0, 1, 0, 3), Infinity, 'boven de cilinder');
});

t('#497: segHitsEllipsoid ziet binnen, door en mis', () => {
  assert.equal(C.segHitsEllipsoid(0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1), true, 'start erin');
  assert.equal(C.segHitsEllipsoid(0, 0, -5, 0, 0, 10, 0, 0, 0, 1, 1), true, 'er dwars door');
  assert.equal(C.segHitsEllipsoid(0, 5, -5, 0, 0, 10, 0, 0, 0, 1, 1), false, 'erlangs');
  assert.equal(C.segHitsEllipsoid(0, 0, -5, 1, 0, 0, 0, 0, 0, 1, 1), false, 'weg van de ellipsoïde');
});

t('#497: camClearOfVehicle houdt de camera buiten de wagen, boven het dak', () => {
  const v = { x: 0, y: 0, z: 0, angle: 0, model: { name: 'sedan', len: 4, wid: 2 } };
  const hoog = C.camClearOfVehicle(0, 1.2, 0.6, v);
  assert.ok(hoog[1] > 1.2, 'de camera wijkt uit boven het dak: ' + hoog[1]);
  assert.deepEqual(C.camClearOfVehicle(20, 1.2, 20, v), [20, 1.2, 20], 'buiten de wagen blijft hij staan');
  assert.deepEqual(C.camClearOfVehicle(0, 1.2, 0.6, null), [0, 1.2, 0.6], 'zonder voertuig niets');
  assert.ok(C.camClearOfVehicle(0, 2.5, 0.6, v)[1] > 1.2, 'boven het dak blijft hij');
});

t('#497: scene3d.js gebruikt de eigen module en is korter dan voor de split', () => {
  const scene = bron('scene3d.js');
  assert.match(scene, /from '\.\/cammath\.js'/);
  assert.doesNotMatch(scene, /function camClearOfVehicle/);
  assert.doesNotMatch(scene, /function rayCylinder/);
  assert.doesNotMatch(scene, /function segHitsEllipsoid/);
  const regels = scene.split('\n').length;
  assert.ok(regels < 4700, 'scene3d.js is nu ' + regels + ' regels (was 4299)');
  const m = bron('cammath.js');
  assert.match(m, /export function camClearOfVehicle/);
  assert.match(m, /export function rayCylinder/);
  assert.match(m, /export function segHitsEllipsoid/);
});

t('29-11: de vliegtuigcamera volgt rustiger en blijft hooguit 0,45 rad achter, een auto houdt de oude 5 per seconde', () => {
  const dt = 1 / 60;
  assert.ok(Math.abs(C.followYawStep(1, dt, null) - Math.min(1, dt * 5)) < 1e-12, 'zonder voertuig of met een auto: de oude stap');
  assert.ok(Math.abs(C.followYawStep(1, dt, { isPlane: false }) - dt * 5) < 1e-12);
  const rustig = C.followYawStep(0.3, dt, { isPlane: true });
  assert.ok(rustig > 0 && rustig < 0.3 * dt * 5, 'trager dan een auto');
  // een snelle draai: het verschil blijft na de stap binnen de grens
  for (const d of [0.6, 1.5, 3, -2]) {
    const st = C.followYawStep(d, dt, { isPlane: true });
    assert.ok(Math.abs(d - st) <= C.PLANE_CAM_MAX_LAG + 1e-9, 'achterstand begrensd bij ' + d);
    assert.ok(Math.sign(st) === Math.sign(d), 'altijd dezelfde kant op');
  }
  assert.ok(bron('scene3d.js').includes('followYawStep(normalizeAngleDelta(-targetAngle - followYaw), dt, camVeh)'), 'scene3d.js gebruikt de stap');
});

t('S9: de lens in de metgezel verbergt haar, ernaast of erboven niet', () => {
  // metgezel op (10, 20) op de grond (voet 0): de lens op hoofdhoogte in haar
  assert.ok(C.camInsideFigure(10.2, 1.6, 20.1, 10, 0, 20), 'in het hoofd');
  assert.ok(!C.camInsideFigure(11, 1.6, 20, 10, 0, 20), 'een meter ernaast');
  assert.ok(!C.camInsideFigure(10, 2.4, 20, 10, 0, 20), 'erboven');
  assert.ok(C.camInsideFigure(10, 4.5, 20, 10, 3, 20), 'op een verhoging (voet 3)');
  assert.ok(!C.camInsideFigure(NaN, 1, 1, 10, 0, 20) && !C.camInsideFigure(10, 1, 20, 10, undefined, 20), 'kapotte getallen: niets verbergen');
  const s = bron('scene3d.js');
  assert.ok(/camInsideFigure\(cam\.position\.x, cam\.position\.y, cam\.position\.z, c\.x, \(c\.gz \|\| 0\) \+ \(c\.z \|\| 0\), c\.y\)\) companionMesh\.visible = false;/.test(s), 'scene3d.js verbergt de metgezel na de camera');
  assert.ok(s.indexOf('camInsideFigure(cam.position.x') > s.indexOf('updateCameraNear(dt, world, camVeh, firstPersonView);'), 'pas als de camera zijn plek heeft');
});

t('S9b: de volgcamera van een voertuig springt niet mee met de beeldtijd (motor en heli)', () => {
  assert.ok(C.anchorCarry(null, 1, 2, 3) === null, 'zonder vorig anker niets');
  assert.deepEqual(C.anchorCarry({ x: 0, y: 0, z: 0 }, 1, 0.5, -2), [1, 0.5, -2], 'de verplaatsing van het anker');
  assert.ok(C.anchorCarry({ x: 0, y: 0, z: 0 }, 100, 0, 0) === null, 'een teleport schuift niet mee');
  assert.ok(C.anchorCarry({ x: 0, y: 0, z: 0 }, NaN, 0, 0) === null, 'kapotte getallen: niets');
  // een motor op 36,7 m/s met wisselende beeldtijden (16 tot 120 ms): de camera t.o.v. het voertuig per beeld, zoals tester_voertuigen meet
  const rate = 6, v = 36.7, dts = [];
  for (let i = 0; i < 400; i++) dts.push(i % 37 === 0 ? 0.12 : i % 11 === 0 ? 0.05 : 1 / 60);
  const run = (carry) => {
    let x = 0, cam = -6, prevRel = null, prevAnchor = null, max = 0;
    for (const dt of dts) {
      x += v * dt;
      const desired = x - 6; // de volgplek 6 m achter het voertuig
      if (carry) { const c = C.anchorCarry(prevAnchor, x, 0, 0); if (c) cam += c[0]; prevAnchor = { x, y: 0, z: 0 }; }
      cam += (desired - cam) * Math.min(1, dt * rate);
      const rel = cam - x;
      if (prevRel !== null) max = Math.max(max, Math.abs(rel - prevRel));
      prevRel = rel;
    }
    return max;
  };
  const voor = run(false), na = run(true);
  assert.ok(voor > 2, 'zonder meeschuiven sprong de camera meters (' + voor.toFixed(2) + ' m)');
  assert.ok(na < 0.6, 'met meeschuiven blijft hij onder 0,6 m per beeld (' + na.toFixed(3) + ' m)');
  const s = bron('scene3d.js');
  assert.ok(/anchorCarry\(camAnchorPrev, eyeX, eyeY, eyeZ\)/.test(s), 'scene3d.js schuift de volgcamera mee met het oog');
  assert.ok(s.indexOf('anchorCarry(camAnchorPrev') < s.indexOf('camBase.x += (desiredX - camBase.x) * lerpT'), 'vóór de demping');
  // de boomwacht kijkt naar de getekende camera, na de interpolatie
  assert.ok(s.includes('updateCamTreeHiding(world.map, eyeX, eyeY, eyeZ, camBase.x, camBase.y, camBase.z);'), 'de kruinen tussen de getekende camera en het oog gaan weg');
  assert.ok(!s.includes('updateCamTreeHiding(world.map, eyeX, eyeY, eyeZ, desiredX, desiredY, desiredZ);'), 'niet meer die van de gewenste plek');
  assert.ok(s.indexOf('updateCamTreeHiding(world.map, eyeX, eyeY, eyeZ, camBase.x') > s.indexOf('camBase.x += (desiredX - camBase.x) * lerpT'), 'na de interpolatie');
});

console.log(`cammath_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

// Landingsgestel (planegear.js): de v.gear-vlag stuurt de poten en wielen, met een korte overgang.
import assert from 'node:assert';
import './node3d.mjs';
import { readFileSync } from 'node:fs';
import { GEAR_S, gearTarget, stepGear, gearPose, wheelSpinRate, autoGear, poseGearUnits, updatePlaneGear } from '../game/js/planegear.js';
import { gearEvent } from '../game/js/sfx/aircraftmap.js';
import { voertuigStaat } from '../game/js/coopworld.js';
import { FL_FLAT } from '../game/js/net/codec.js';

const unit = (kind, side, radius) => ({ rotation: { x: 0, z: 0 }, userData: { kind, side, inner: { visible: true }, spin: [{ obj: { rotation: { z: 0 } }, radius }] } });
const mk = () => ({ userData: { gearUnits: [unit('nose', 1, 0.35), unit('nose', -1, 0.35), unit('tail', 1, 0.22)] } });

// 1. de vlag stuurt het doel: gear true = uit (0), false = in (1)
assert.strictEqual(gearTarget({ gear: true }), 0);
assert.strictEqual(gearTarget({ gear: false }), 1);
assert.strictEqual(gearTarget({}), 0, 'zonder vlag staat het gestel uit');

// 2. overgangstijd tussen 0,6 en 1,2 s
assert.ok(GEAR_S >= 0.6 && GEAR_S <= 1.2);
let t = 0, n = 0;
while (t < 1 && n < 1000) { t = stepGear(t, 1, 1 / 60); n++; }
assert.ok(Math.abs(n / 60 - GEAR_S) < 0.05, 'intrekken duurt ' + n / 60 + ' s');
assert.strictEqual(stepGear(0.5, 1, 0), 0.5);

// 3. stand 0: wielen zichtbaar en recht; stand 1: ingetrokken en verborgen
const m = mk();
assert.strictEqual(updatePlaneGear(m, { gear: true, speed: 0, onGround: true }, 1 / 60), 0);
let p = m.userData.gearUnits;
assert.ok(p.every((u) => u.userData.inner.visible && u.rotation.x === 0 && u.rotation.z === 0), 'uit = zichtbaar en recht');
for (let i = 0; i < 70; i++) updatePlaneGear(m, { gear: false, speed: 60, onGround: false }, 1 / 60);
assert.strictEqual(m.userData.gearT, 1);
assert.ok(p.every((u) => !u.userData.inner.visible), 'in = verborgen');
assert.ok(p[0].rotation.x > 1 && p[1].rotation.x < -1, 'de hoofdpoten klappen naar de romp (links en rechts gespiegeld)');
assert.ok(p[2].rotation.z > 1, 'het staartwiel klapt naar voren');
// halverwege: zichtbaar en onderweg
const h = mk(); updatePlaneGear(h, { gear: true }, 1 / 60);
for (let i = 0; i < 27; i++) updatePlaneGear(h, { gear: false }, 1 / 60);
assert.ok(h.userData.gearT > 0.3 && h.userData.gearT < 0.7 && h.userData.gearUnits[0].userData.inner.visible && h.userData.gearUnits[0].rotation.x > 0.3, 'halverwege onderweg');
// weer uitklappen
for (let i = 0; i < 70; i++) updatePlaneGear(m, { gear: true, speed: 30, onGround: false }, 1 / 60);
assert.ok(p.every((u) => u.userData.inner.visible && u.rotation.x === 0 && u.rotation.z === 0), 'terug uit');
// een toestel dat ingetrokken laadt begint ingetrokken (geen animatie bij aansluiten)
const l = mk(); updatePlaneGear(l, { gear: false }, 1 / 60);
assert.strictEqual(l.userData.gearT, 1);
// schade-afbuiging telt op bij de stand
const d = mk(); d.userData.gearUnits[0].userData.dmgRot = -0.8; updatePlaneGear(d, { gear: true }, 1 / 60);
assert.strictEqual(d.userData.gearUnits[0].rotation.x, -0.8);

// 4. wielen: rollen op de grond, stil in de lucht en ingetrokken
assert.ok(wheelSpinRate(20, 0.35, true, 0) > 50);
assert.strictEqual(wheelSpinRate(40, 0.35, false, 0), 0);
assert.strictEqual(wheelSpinRate(20, 0.35, true, 1), 0);
const r = mk(); for (let i = 0; i < 60; i++) updatePlaneGear(r, { gear: true, speed: 10, onGround: true }, 1 / 60);
const z1 = r.userData.gearUnits[0].userData.spin[0].obj.rotation.z;
assert.ok(Math.abs(z1) > 5, 'wiel draait mee met de afgelegde weg (10 m / 0,35 m)');
for (let i = 0; i < 60; i++) updatePlaneGear(r, { gear: true, speed: 40, onGround: false }, 1 / 60);
assert.strictEqual(r.userData.gearUnits[0].userData.spin[0].obj.rotation.z, z1, 'in de lucht staat het wiel stil');

// 5. automatische stand: uit bij de grond en bij landen, in na opstijgen
const stall = 20;
assert.strictEqual(autoGear(true, { onGround: true, agl: 0, speed: 15, stall }), true);
assert.strictEqual(autoGear(true, { onGround: false, agl: 5, speed: 24, stall }), true, 'net los van de grond: nog uit');
assert.strictEqual(autoGear(true, { onGround: false, agl: 12, speed: 30, stall }), false, 'boven 10 m en snel: in');
assert.strictEqual(autoGear(true, { onGround: false, agl: 14, speed: 22, stall }), true, 'te langzaam voor in');
assert.strictEqual(autoGear(false, { onGround: false, agl: 30, speed: 24, stall }), true, 'landen: uit');
assert.strictEqual(autoGear(false, { onGround: false, agl: 200, speed: 40, stall }), false, 'hoog en snel blijft in');

// 6. synchroon met het geluid: dezelfde vlag en hetzelfde moment (in de lucht)
assert.ok(gearEvent(true, false, true), 'het geluid speelt bij de wisseling van v.gear');
assert.ok(!gearEvent(true, false, false), 'op de grond geen geluid');

// 7. de gast ziet hetzelfde: gestel in zit in de vlaggen van de voertuigstaat (bit FL_FLAT voor een vliegtuig)
const vp = { isPlane: true, gear: false, speed: 40, z: 100 };
assert.ok(voertuigStaat(vp).fl & FL_FLAT, 'gestel in: vlag aan');
assert.ok(!(voertuigStaat({ ...vp, gear: true }).fl & FL_FLAT), 'gestel uit: vlag uit');
assert.ok(!(voertuigStaat({ isPlane: false, speed: 1 }).fl & FL_FLAT), 'andere voertuigen onveranderd');
assert.ok(voertuigStaat({ flat: true, speed: 1 }).fl & FL_FLAT, 'lekke band blijft werken');

// 8. de mesh bouwt de eenheden en de scène en de gast sturen ze aan (bronnen)
const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
assert.ok(/gearUnits/.test(src('plane3d.js')) && /updatePlaneGear\(mesh, v, animDt\)/.test(src('scene3d.js')) && /updatePlaneGear\(m,/.test(src('coopentities3d.js')));
// 9. het echte model: 6 eenheden (3 heel, 3 gesplitst), ingetrokken is geen wiel zichtbaar, uit staan de wielen op de baan
{
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const { buildPlaneMesh } = await import('../game/js/plane3d.js');
  const kist = buildPlaneMesh({ model: { color: '#e9e4d3' } });
  assert.strictEqual(kist.userData.gearUnits.length, 6);
  const wheelVisible = () => { let n = 0; kist.updateMatrixWorld(true); kist.traverse((o) => { if (o.geometry && o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.radiusTop === o.geometry.parameters.radiusBottom) { let vis = true; for (let q = o; q; q = q.parent) if (q.visible === false) vis = false; if (vis) n++; } }); return n; };
  updatePlaneGear(kist, { gear: true, speed: 0, onGround: true }, 1 / 60);
  assert.strictEqual(wheelVisible(), 3, 'uit: drie wielen zichtbaar (heel toestel)');
  for (let i = 0; i < 70; i++) updatePlaneGear(kist, { gear: false, speed: 50, onGround: false }, 1 / 60);
  assert.strictEqual(wheelVisible(), 0, 'in: geen wiel zichtbaar');
  assert.ok(new THREE.Box3().setFromObject(kist.userData.parts.wholeGear[0]).min.y > 0.4, 'de ingetrokken poot hangt hoog in de romp');
  for (let i = 0; i < 70; i++) updatePlaneGear(kist, { gear: true, speed: 0, onGround: true }, 1 / 60);
  assert.strictEqual(wheelVisible(), 3);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(kist).min.y) < 1e-6, 'uitgeklapt: wielen op y = 0');
}
console.log('planegear_test ok');

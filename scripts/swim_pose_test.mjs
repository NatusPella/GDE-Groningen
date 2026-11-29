// Zwempose t.o.v. de waterspiegel (melding eigenaar 29-11: 'Zwemmen is onderwater'). Meting met de echte modulaire mensen en hun echte
// zwemclips: de zwemmer (z = waterlijn, swimcam.js swimDepth, mesh via swimMeshPose) heeft het hoofd en de schouders boven het water,
// het lijf in het water, en dat bij elk waterpeil (stadsboezem, Lauwersmeer op eigen peil, lager peil), in rust en onderweg, met golf
// (deinen), voor de speler, de metgezel en de figuren van medespelers (stepRemoteSwim). Ook het procedurele figuur (zonder rigs).
//   node scripts/swim_pose_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const S = await import('../game/js/swimcam.js');
const { WATER_Y } = await import('../game/js/util.js');
const { EYE_SWIM } = await import('../game/js/firstperson.js');
const { zwemStand } = await import('../game/js/bewegingrules.js');
const { applyPose, neutralPose } = await import('../game/js/actoranim.js');

let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const f2 = (v) => Math.round(v * 100) / 100;

// ---- 1. de pure regels
ok(S.swimDepth(-0.85, 0, 0, 0) === WATER_Y && S.swimDepth(-0.25, 0, 0, 0) === WATER_Y, 'z van een zwemmer is de waterlijn, niet de mesh-oorsprong van het procedurele figuur');
ok(S.swimDepth(-0.25, 0, 0, 1.3) === WATER_Y + 1.3, 'een eigen peil (lift) verschuift de waterlijn mee');
for (let t = 0; t < 20; t += 0.1) ok(Math.abs(S.swimDepth(-0.25, t, 1.3, 0) - WATER_Y) <= 0.0401, 'het deinen blijft binnen 4 cm', t);
ok(S.swimMoveBlend(-0.25) === 0 && S.swimMoveBlend(-0.85) === 1 && S.swimMoveBlend(0) === 0 && S.swimMoveBlend(-1.4) === 1, 'swimMoveBlend: rust 0, onderweg 1, begrensd');
const cp = S.swimMeshPose(-2.3, -0.85, true, 'swim');
ok(cp.tilt === 0 && cp.y > -2.3 && cp.y < -2.0, 'modulaire mens: niet gekanteld, 22 cm boven de waterlijn onderweg', cp);
ok(S.swimMeshPose(-2.3, -0.25, true, 'swim').y < -2.3 + 0.01, 'modulaire mens in rust: oorsprong op de waterlijn');
ok(S.swimMeshPose(-2.3, -0.85, false, 'swim').tilt === -0.85, 'procedureel figuur leunt voorover');
ok(S.swimMeshPose(-1.0, -0.5, true, 'climb').y === -1.0 && S.swimMeshPose(-1.0, -0.5, false, 'climb').y === -1.0, 'uit het water klimmen: de mesh staat op z (voeten), geen zwemdiepte');

// ---- 2. de echte figuren: hoofd, schouders en lijf ten opzichte van het water
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const v = new THREE.Vector3();
function extents(m) { // y-bereik van de hoofd- en alle hoekpunten (wereld)
  m.updateMatrixWorld(true);
  const head = m.userData.qBones ? m.userData.qBones[m.userData.qIdx.head] : m.userData.head;
  const hp = new THREE.Vector3(); head.getWorldPosition(hp);
  const all = [], hv = [];
  m.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(pos, i);
      v.applyMatrix4(o.matrixWorld);
      all.push(v.y);
      if (Math.hypot(v.x - hp.x, v.y - hp.y, v.z - hp.z) < 0.17) hv.push(v.y);
    }
  });
  return { headTop: Math.max(...hv), headBottom: Math.min(...hv), headY: hp.y, top: Math.max(...all), bottom: Math.min(...all) };
}

P.setModularPlayerLooks(true);
const lifts = [0, 1.3, -0.4]; // stadsboezem, Lauwersmeer (eigen peil), een lager peil
for (const ch of ['tammo', 'anita']) for (const moving of [false, true]) for (const lift of lifts) {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 5, role: 'speler', character: ch });
  ok(!!m.userData.qRig, 'modulaire speler ' + ch);
  const tilt = moving ? S.SWIM_TILT_MOVE : S.SWIM_TILT_REST;
  const worst = { headTop: 9, headY: 9, headBottom: 9, top: 9, bottom: -9 };
  for (let i = 0; i < 180; i++) { // 6 s zwemmen, het deinen van de waterlijn erbij
    const t = i / 30, z = S.swimDepth(tilt, t, 0, lift), water = WATER_Y + lift;
    m.userData.qParams = { water: true };
    P.animatePersonWalk(m, moving ? 1.8 : 0, 1 / 30);
    const sp = S.swimMeshPose(z, tilt, true, 'swim');
    m.rotation.set(0, 0, sp.tilt); m.position.set(0, sp.y, 0);
    if (i < 60) continue; // de overgang naar de zwemclip (0,35 s) is voorbij
    const e = extents(m), rel = (y) => y - water;
    worst.headTop = Math.min(worst.headTop, rel(e.headTop)); worst.headY = Math.min(worst.headY, rel(e.headY));
    worst.top = Math.min(worst.top, rel(e.top)); worst.bottom = Math.max(worst.bottom, rel(e.bottom)); worst.headBottom = Math.min(worst.headBottom, rel(e.headBottom));
  }
  const tag = `${ch} ${moving ? 'onderweg' : 'in rust'} peil ${lift}`;
  ok(worst.headY > 0, tag + ': het midden van het hoofd boven het water (oud: 1,2 tot 1,6 m eronder)', f2(worst.headY));
  ok(worst.headTop > 0.12, tag + ': de kruin steekt boven het water uit', f2(worst.headTop));
  ok(worst.headBottom > -0.15, tag + ': hoogstens de kin in het water', f2(worst.headBottom));
  ok(worst.top > 0.12 && worst.top < 0.8, tag + ': het hoogste punt van de zwemmer is geen 80 cm boven water', f2(worst.top));
  ok(worst.bottom < -0.15, tag + ': het lijf zit in het water (geen zwevende figuur)', f2(worst.bottom));
  const eye = S.swimDepth(tilt, 0, 0, lift) + EYE_SWIM;
  ok(eye > WATER_Y + lift + 0.3, tag + ': het oog in eerste persoon boven het water', f2(eye - WATER_Y - lift));
}

// ---- 3. het procedurele figuur (zonder rigs): rechtop en voorovergeleund, hoofd net boven het water
P.setModularPlayerLooks(false);
for (const moving of [false, true]) for (const lift of lifts) {
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 5, character: 'tammo' });
  ok(!m.userData.qRig, 'procedureel figuur');
  const tilt = moving ? S.SWIM_TILT_MOVE : S.SWIM_TILT_REST, st = neutralPose();
  let worstTop = 9, worstBottom = -9;
  for (let i = 0; i < 90; i++) {
    const t = i / 30, z = S.swimDepth(tilt, t, 0, lift), water = WATER_Y + lift;
    zwemStand(t * (moving ? 1 : 0.4), st); applyPose(m.userData, st);
    const sp = S.swimMeshPose(z, tilt, false, 'swim');
    m.rotation.set(0, 0, sp.tilt); m.position.set(0, sp.y, 0); m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    worstTop = Math.min(worstTop, box.max.y - water); worstBottom = Math.max(worstBottom, box.min.y - water);
  }
  ok(worstTop > 0.05, `procedureel ${moving ? 'onderweg' : 'in rust'} peil ${lift}: het hoofd steekt boven het water uit`, f2(worstTop));
  ok(worstBottom < -0.3, `procedureel ${moving ? 'onderweg' : 'in rust'} peil ${lift}: het lijf zit in het water`, f2(worstBottom));
}

// ---- 4. Samen spelen: een medespeler of de metgezel die zwemt (alleen z en plek komen binnen)
{
  const b = {};
  ok(S.stepRemoteSwim(b, { z: WATER_Y, inWater: true, speed: 0, dt: 1 / 30 }) === true && b.swimming === true && b.swimTilt < 0, 'een ander op de waterlijn in water zwemt');
  ok(S.stepRemoteSwim({}, { z: -0.32, inWater: true }) === false, 'wadend (z -0,32) is niet zwemmen');
  ok(S.stepRemoteSwim({}, { z: WATER_Y, inWater: false }) === false, 'op de waterlijn zonder water eronder (een brug) is niet zwemmen');
  ok(S.stepRemoteSwim({}, { z: 0.8, inWater: true }) === false, 'een sprong boven water is niet zwemmen');
  ok(S.stepRemoteSwim({}, { z: NaN, inWater: true }) === false, 'zonder z geen zwemmer');
  const r = {};
  for (let i = 0; i < 90; i++) S.stepRemoteSwim(r, { z: WATER_Y, inWater: true, speed: 1.8, dt: 1 / 30 });
  ok(Math.abs(r.swimTilt - S.SWIM_TILT_MOVE) < 0.02, 'onderweg loopt de kanteling naar de zwemstand', r.swimTilt);
  for (let i = 0; i < 90; i++) S.stepRemoteSwim(r, { z: WATER_Y, inWater: true, speed: 0, dt: 1 / 30 });
  ok(Math.abs(r.swimTilt - S.SWIM_TILT_REST) < 0.02, 'stilliggend loopt de kanteling terug naar rust', r.swimTilt);
  S.stepRemoteSwim(r, { z: 0, inWater: false, speed: 0, dt: 1 / 30 });
  ok(r.swimming === false && r.swimTilt === 0, 'op de kant: rechtop');
  // het figuur van de medespeler zoals coopfigures3d.js het neerzet: modulair, op de waterlijn
  P.setModularPlayerLooks(true);
  const m = P.buildPersonMesh(0x3f6ea8, 0xd9a47a, { seed: 9, speler: true, character: 'anita' });
  const f = { z: WATER_Y + 0.03 };
  S.stepRemoteSwim(f, { z: f.z, inWater: true, speed: 1.8, dt: 1 });
  for (let i = 0; i < 90; i++) { m.userData.qParams = { water: true }; P.animatePersonWalk(m, 1.8, 1 / 30); }
  const sp = S.swimMeshPose(f.z, f.swimTilt, !!m.userData.qRig, null);
  m.rotation.set(0, 0, sp.tilt); m.position.set(0, sp.y, 0);
  const e = extents(m);
  ok(e.headY - WATER_Y > 0 && e.top - WATER_Y > 0.1, 'de zwemmende medespeler: hoofd boven water', { head: f2(e.headY - WATER_Y), top: f2(e.top - WATER_Y) });
}

console.log(`${n - bad}/${n} gecontroleerd`);
if (bad) process.exit(1);

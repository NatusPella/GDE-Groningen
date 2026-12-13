// golf4-g1 (audit voertuigen B7): C in a vehicle walks through normal, far, close and first person.
//   node scripts/camerastand_test.mjs
import { nextCameraStand, cycleCameraStand, cameraStandFactor, resetCameraStand, CAMERA_STANDEN } from '../game/js/camerastand.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
let s = { stand: 0, firstPerson: false };
const seen = [];
for (let i = 0; i < 4; i++) { s = nextCameraStand(s); seen.push(s.firstPerson ? 'fp' : CAMERA_STANDEN[s.stand].id); }
ok(seen.join() === 'ver,dichtbij,fp,normaal', `the order is ver, dichtbij, eerste persoon, normaal (${seen})`);
ok(CAMERA_STANDEN[1].k > 1 && CAMERA_STANDEN[2].k < 1 && CAMERA_STANDEN[0].k === 1, 'far is further, close is closer');
resetCameraStand();
let fp = false; const set = (a) => { fp = a; };
const t1 = cycleCameraStand(fp, set), f1 = cameraStandFactor();
ok(t1 === 'Camera: ver weg' && f1 > 1 && !fp, 'first press: far');
cycleCameraStand(fp, set); const t3 = cycleCameraStand(fp, set);
ok(t3 === 'Eerste persoon aan' && fp && cameraStandFactor() === 1, 'third press: first person');
const t4 = cycleCameraStand(fp, set);
ok(t4 === 'Eerste persoon uit' && !fp, 'then back to the follow camera');
const sc = readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(sc.includes('cameraStandFactor()'), 'the follow camera multiplies the arm with the stand');
ok(sc.split('\n').length <= 4500, 'scene3d.js stays under 4500 lines');
console.log(`camerastand_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

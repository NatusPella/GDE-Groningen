// Geen T-pose in cutscenes (bug eigenaar 29-11): node scripts/cutscene_tpose_test.mjs
//  1. de audit over alle scènes: elke acteur staat op elk moment (ook het eerste beeld en rond elke snede) in de sample met geldige clips;
//  2. de veilige standaard: een onbekende of ontbrekende animatienaam speelt idle, nooit niets;
//  3. primeActorPose zet een net gebouwde mens (modulair of eigen model) meteen in een pose, vóór het eerste beeld;
//  4. de host primet elke acteur bij het bouwen en slaat een onbekende acteur over in plaats van de scène te laten vallen.
import { readFileSync } from 'node:fs';
import { auditScenes, loadCatalog } from './cutscene_tpose_audit.mjs';
import { resolveAnim, primeActorPose, animateActor, setModularActorHook, ANIMS } from '../game/js/actoranim.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };

// 1
const r = auditScenes(loadCatalog());
ok(r.scenes > 200, `te weinig scènes in de audit (${r.scenes})`);
for (const x of r.errors.slice(0, 10)) console.log(`  ${x.scene} t=${x.t} ${x.actor}: ${x.what}`);
ok(r.errors.length === 0, `${r.errors.length} acteurs zonder geldige animatie of sample`);

// 2
for (const a of ANIMS) ok(resolveAnim(a) === a, `${a} blijft zichzelf`);
for (const bad of [undefined, null, '', 'sit', 'Idle', 42, {}]) ok(resolveAnim(bad) === 'idle', `${JSON.stringify(bad)} valt terug op idle`);

// 3: modulaire mens (nephaak) en eigen model (nepbotten)
const calls = [];
setModularActorHook((mesh, anim, speed, gaze, dt, jaw, seated) => { calls.push({ anim, speed, dt, seated }); });
const q = { userData: { qRig: true } };
ok(primeActorPose(q) === true, 'modulaire mens wordt geprimed');
ok(calls.length === 1 && calls[0].anim === 'idle' && calls[0].dt === 0, 'prime = één idle-stap zonder tijd');
calls.length = 0;
animateActor(q, { anim: 'bestaatniet', dt: 0.02 });
ok(calls.length === 1 && calls[0].anim === 'idle', 'onbekende animatie speelt idle op een modulaire mens');
setModularActorHook(null);
ok(primeActorPose(q) === false, 'zonder haak meldt prime eerlijk false');
const bone = () => ({ rotation: { x: 9, y: 9, z: 9, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, position: { set() {} }, scale: { y: 1, z: 1 } });
const p = { userData: { pelvis: bone(), chest: bone(), head: bone(), armL: bone(), armR: bone(), elbowL: bone(), elbowR: bone(), legL: bone(), legR: bone(), kneeL: bone(), kneeR: bone() } };
ok(primeActorPose(p) === true, 'eigen model wordt geprimed');
ok(p.userData.armL.rotation.z < 0.5 && p.userData.armR.rotation.z < 0.5, 'armen hangen na prime langs het lijf (geen T-pose, z=9 was de testwaarde)');

// 4: de host (bronnen: three.js laadt niet in node)
const host = readFileSync(new URL('../game/js/cutscenehost.js', import.meta.url), 'utf8');
ok(/primeActorPose\(m\)/.test(host), 'makeActor primet elke acteur');
ok(/if \(!st\) \{ m\.visible = false; continue; \}/.test(host), 'frame slaat een acteur zonder sample over');

console.log(fails ? `cutscene_tpose_test: ${fails} gefaald` : `cutscene_tpose_test: ok (${r.scenes} scènes, ${r.samples} samples)`);
process.exit(fails ? 1 : 0);

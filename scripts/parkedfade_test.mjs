// Zachte intrede van geparkeerde auto's (#1423): de regels (parkedfade.js) en de bedrading in parked3d.js.
//   node scripts/parkedfade_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bornTime, fadeProgress, patchParkedFade, PARKED_ALWAYS, PARKED_FADE_S, PARKED_FADE_MIN_M, PARKED_FADE_WARM_S } from '../game/js/parkedfade.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
ok(bornTime(100, 50, 10) === 50, 'ver weg en na de eerste vulling: nu geboren (dooft in)');
ok(bornTime(PARKED_FADE_MIN_M - 1, 50, 10) === PARKED_ALWAYS, 'dichtbij: meteen (daar verschijnt alleen wat achter een scherm staat)');
ok(bornTime(100, 10 + PARKED_FADE_WARM_S - 0.1, 10) === PARKED_ALWAYS, 'eerste vulling: meteen');
ok(bornTime(NaN, 50, 10) === PARKED_ALWAYS, 'onbekende afstand: meteen');
ok(fadeProgress(5, PARKED_ALWAYS) === 1, 'wat er stond is volledig');
ok(fadeProgress(5, 5) === 0 && Math.abs(fadeProgress(5 + PARKED_FADE_S / 2, 5) - 0.5) < 1e-9 && fadeProgress(99, 5) === 1, 'loopt van 0 naar 1');
let prev = 0; for (let t = 0; t < 2; t += 0.05) { const p = fadeProgress(t, 0); ok(p >= prev, 'monotoon'); prev = p; }
// shaderpatch
const mat = { onBeforeCompile: null, userData: {} }; const u = { value: 0 };
patchParkedFade(mat, u);
const sh = { uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}', fragmentShader: '#include <common>\nvoid main() {\n}' };
mat.onBeforeCompile(sh, {});
ok(sh.uniforms.uParkedNow === u, 'uniform gekoppeld');
ok(/attribute float aBorn/.test(sh.vertexShader) && /vBorn = aBorn/.test(sh.vertexShader), 'vertexshader geeft aBorn door');
ok(/discard/.test(sh.fragmentShader) && /uParkedNow/.test(sh.fragmentShader), 'fragmentshader dithert');
ok(mat.customProgramCacheKey().includes('parkedfade'), 'eigen programmasleutel');
const src = fs.readFileSync(new URL('../game/js/parked3d.js', import.meta.url), 'utf8');
ok(/patchParkedFade\(c, fadeNow\)/.test(src), 'canonieke materialen zijn gepatchte kopieen');
ok(/setAttribute\('aBorn'/.test(src) && /aBorn\.array\.fill\(car\._born/.test(src), 'elk hoekpunt krijgt de geboortetijd van zijn auto');
// #1548: de intrede begint als het gebakken blok geplaatst wordt, ook als de bak langer duurt dan de intrede zelf
{
  await import('./node3d.mjs');
  const THREE = await import('three');
  await import('../game/js/player.js');
  const { syncParkedLayer, keepUntilBaked } = await import('../game/js/parked3d.js');
  const echt = performance.now.bind(performance);
  let klok = 100000, stap = 0;
  performance.now = () => (klok += stap);
  const model = { name: 'proef', len: 4, wid: 2, color: '#fff' };
  const actor = () => {
    const g = new THREE.BoxGeometry(4, 1, 2, 12, 4, 6).toNonIndexed();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.5), 3));
    const o = new THREE.Group(); o.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    return o;
  };
  const scene = new THREE.Group(), player = { x: 0, y: 0 }, sleeping = new Set();
  syncParkedLayer(scene, sleeping, actor, player, 200); // de eerste synchronisatie: de opwarmtijd begint
  klok += 10000;
  const auto = { x: 150, y: 0, angle: 0, model, id: 1 }; // ver weg: het kleine budget
  sleeping.add(auto);
  stap = 0.4; // elke klokvraag kost 0,4 ms: de bak loopt over veel beelden
  const laag = scene.children.find((c) => c.name === 'parked-cars');
  const eersteZien = klok / 1000;
  let beelden = 0;
  while (!laag.children.length && beelden < 400) { klok += 200; player.x = (beelden++ % 2) * 0.01; syncParkedLayer(scene, sleeping, actor, player, 200); }
  ok(laag.children.length > 0 && klok / 1000 - eersteZien > PARKED_FADE_S, 'de bak duurde langer dan de intrede');
  const born = laag.children[0].geometry.attributes.aBorn.array[0];
  ok(fadeProgress(klok / 1000, born) < 0.1, 'de auto begint pas in te zetten als hij in beeld komt');
  // #1548: een auto die weer gaat slapen houdt zijn live model tot het blok hem tekent
  const behouden = () => { const k = []; keepUntilBaked(sleeping, new Set([auto.id]), (id) => k.push(id)); return k.length === 1; };
  ok(!behouden(), 'staat hij in het blok, dan mag het live model weg');
  stap = 0; sleeping.delete(auto); syncParkedLayer(scene, sleeping, actor, player, 200); // gewekt
  stap = 0.4; sleeping.add(auto); syncParkedLayer(scene, sleeping, actor, player, 200); // slaapt weer
  ok(behouden(), 'de herbak duurt meer dan een beeld: het live model blijft');
  for (let i = 0; i < 400 && behouden(); i++) { klok += 200; player.x = (i % 2) * 0.01; syncParkedLayer(scene, sleeping, actor, player, 200); }
  ok(!behouden(), 'na de herbak neemt het blok het over');
  ok(/keepUntilBaked\(sleepingParkedCars\(world\), vehicleMeshes, keepMesh\)[^\n]*\n  for \(const \[id, mesh\] of vehicleMeshes\)/.test(fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8')), 'scene3d vraagt het vóór het slopen');
  // buiten de tekenafstand en terug: opnieuw intreden
  stap = 0; player.x = -500; for (let i = 0; i < 40; i++) syncParkedLayer(scene, sleeping, actor, player, 200);
  ok(auto._born === undefined, 'buiten de tekenafstand vervalt de geboortetijd');
  performance.now = echt;
}
console.log(`parkedfade_test: ${n} ok`);

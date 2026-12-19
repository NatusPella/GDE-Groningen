// Vaste groepen buiten de matrixwandeling (game/js/scene3d/statichold3d.js, v077 #1460): een stille groep wordt vastgehouden, een
// bewegende laat direct los, de matrices blijven goed. Deterministisch, zonder GPU.  node scripts/statichold_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const H = await import('../game/js/scene3d/statichold3d.js');
const { walkNodes, sceneCensus } = await import('./perf/nodecensus.mjs');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const box = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
function groep(x, name = '', kinderen = 3) {
  const g = new THREE.Group(); g.name = name; g.position.set(x, 0, 0);
  for (let i = 0; i < kinderen; i++) { const m = box(); m.position.set(i, 1, 0); g.add(m); }
  return g;
}
// zoals scene3d.js: de vlag volgt zichtbaarheid en vasthouden; dan de wandeling van three
function frame(scene) {
  H.updateStaticHold(scene.children);
  for (const c of scene.children) c.matrixWorldAutoUpdate = c.visible && !H.isStaticHeld(c);
  scene.updateMatrixWorld();
}
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false;
const groepen = [];
for (let i = 0; i < 100; i++) { const g = groep(i * 5); scene.add(g); groepen.push(g); }
const beweger = groepen[0], draaier = groepen[1];
const bevroren = groep(500, 'road'); bevroren.traverse((o) => { o.matrixAutoUpdate = false; }); scene.add(bevroren);
const skin = groep(600); skin.children[0] = Object.assign(skin.children[0], { isSkinnedMesh: true }); scene.add(skin);
const cb = groep(700); cb.children[0].onBeforeRender = () => {}; scene.add(cb);
const lamp = new THREE.PointLight(); scene.add(lamp);
const noHold = groep(800); noHold.userData.noHold = true; scene.add(noHold);

frame(scene);
const voor = walkNodes(scene);
for (let f = 0; f < 140; f++) { beweger.position.x += 0.25; draaier.children[1].position.y += 0.01; frame(scene); }
ok(H.isStaticHeld(bevroren), 'bevroren benoemde soort: na één meting vast (binnen 30 frames, drie metingen niet nodig)');
ok(!H.isStaticHeld(beweger) && !H.isStaticHeld(draaier), 'bewegende groep en groep met bewegend kind blijven los');
const stil = groepen.slice(2).filter((g) => H.isStaticHeld(g)).length;
ok(stil === 98, 'alle 98 stille groepen zijn vast', `${stil}`);
ok(!H.isStaticHeld(skin) && !H.isStaticHeld(cb) && !H.isStaticHeld(noHold) && !H.isStaticHeld(lamp), 'skinned, onBeforeRender, noHold en licht nooit vast');
const na = walkNodes(scene);
ok(na < voor, 'de wandeling wordt korter', `${voor} -> ${na}`);
// echte wandeling: tel de updateMatrixWorld-aanroepen
let calls = 0; const orig = THREE.Object3D.prototype.updateMatrixWorld;
THREE.Object3D.prototype.updateMatrixWorld = function (f) { calls++; return orig.call(this, f); };
frame(scene);
THREE.Object3D.prototype.updateMatrixWorld = orig;
const totaal = (() => { let t = 0; scene.traverse(() => t++); return t; })();
ok(calls <= totaal * 0.4, 'aanroepen van updateMatrixWorld: minstens 60% minder dan de hele scène', `${calls} van ${totaal}`);
console.log(`knopen in de wandeling: ${totaal} -> ${calls} (${groepen.length + 5} groepen, ${H.staticHoldStats().held} vast)`);

// een vastgehouden groep die gaat bewegen: zelfde frame los, matrix goed
const g = groepen[10]; ok(H.isStaticHeld(g), 'g was vast');
g.position.set(123, 4, 5); frame(scene);
ok(!H.isStaticHeld(g), 'verplaatst: direct los');
ok(Math.abs(g.children[2].matrixWorld.elements[12] - (123 + 2)) < 1e-6, 'wereldmatrix van het kind volgt in hetzelfde frame', `${g.children[2].matrixWorld.elements[12]}`);
// een kind dat later gaat bewegen: binnen RECHECK_EVERY frames los en goed
const h = groepen[20]; ok(H.isStaticHeld(h), 'h was vast');
h.children[0].position.x = 77;
for (let f = 0; f < 30; f++) frame(scene);
ok(!H.isStaticHeld(h) || false, 'kind verplaatst: de groep laat binnen 30 frames los');
ok(Math.abs(h.children[0].matrixWorld.elements[12] - (100 + 77)) < 1e-6, 'wereldmatrix van het verplaatste kind klopt', `${h.children[0].matrixWorld.elements[12]}`);
// kind erbij: direct los
const k = groepen[30]; k.add(box()); frame(scene); ok(!H.isStaticHeld(k), 'kind erbij: direct los');
// een groep die verborgen werd toegevoegd en nooit liep, krijgt bij het vasthouden toch een goede matrix
const verb = groep(900); verb.visible = false; scene.add(verb); for (let f = 0; f < 100; f++) frame(scene);
ok(!H.isStaticHeld(verb), 'een verborgen groep wordt niet gemeten');
verb.visible = true; for (let f = 0; f < 100; f++) frame(scene);
ok(H.isStaticHeld(verb) && Math.abs(verb.children[0].matrixWorld.elements[12] - 900) < 1e-6, 'zichtbaar geworden: vast met goede matrix');
// de scene-telling ziet het verschil
const cs = sceneCensus(scene);
ok(cs.held > 80 && cs.walk < cs.nodes * 0.5 && cs.kinds.road && cs.kinds.road.held === 1, 'scene-telling: vastgehouden groepen en kortere wandeling', JSON.stringify({ held: cs.held, walk: cs.walk, nodes: cs.nodes }));
// schakelaar
globalThis.window = globalThis.window || {};
window.__perfOffDyn = new Set(['standvast']);
frame(scene);
ok(!groepen.some((q) => H.isStaticHeld(q)), '?perfoff=standvast: alles los');
window.__perfOffDyn = undefined;
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);

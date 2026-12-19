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
  H.endStaticHoldWalk();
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

// Stille wortel (tweede ronde): een groep die zelf stilstaat maar bewegende of verborgen kinderen heeft, geeft geen force meer door
{
  H.resetStaticHold();
  // zoals scene3d.js skipHiddenMatrixWalk, met de laag eronder (verborgen kinderen uit de wandeling)
  const frame2 = (sc) => {
    H.updateStaticHold(sc.children);
    for (const c of sc.children) {
      c.matrixWorldAutoUpdate = c.visible && !H.isStaticHeld(c);
      if (!c.visible) continue;
      for (const k of c.children) { if (!k.visible) { if (k.matrixWorldAutoUpdate) { k.matrixWorldAutoUpdate = false; k._hidWalk = true; } } else if (k._hidWalk) { k.matrixWorldAutoUpdate = true; k._hidWalk = false; } }
    }
    sc.updateMatrixWorld();
    H.endStaticHoldWalk(); // na de render: de wortel is weer een gewone groep
  };
  const sc = new THREE.Scene(); sc.matrixAutoUpdate = false;
  // de eierballen: een vaste groep met 40 eieren (elk 3 knopen), 36 verborgen, 4 zichtbaar en deinend
  const eieren = new THREE.Group(); eieren.name = 'eierballen'; eieren.position.set(10, 0, 20);
  const ei = [];
  for (let i = 0; i < 40; i++) { const e = new THREE.Group(); e.position.set(i * 3, 0, 0); const b = box(); b.position.y = 0.75; e.add(b, box()); e.visible = i < 4; eieren.add(e); ei.push(e); }
  sc.add(eieren);
  const auto = groep(0); auto.userData.wheels = []; sc.add(auto);
  const actor = groep(50); actor.userData.cullKind = 'persoon'; sc.add(actor);
  const vast = groep(60); vast.children[1].matrixAutoUpdate = false; sc.add(vast);
  for (let f = 0; f < 200; f++) { ei[0].children[0].position.y = 0.75 + Math.sin(f) * 0.1; frame2(sc); }
  ok(H.isStillRoot(eieren) && eieren.matrixAutoUpdate, 'stilstaande groep met bewegende kinderen: stille wortel (buiten de render een gewone groep)');
  ok(!H.isStillRoot(auto) && !H.isStillRoot(actor), 'actoren (wielen, cullKind) nooit');
  ok(!H.isStillRoot(vast), 'een boom met een vaste knoop nooit (die klopte alleen dankzij force)');
  let calls = 0; const orig = THREE.Object3D.prototype.updateMatrixWorld;
  THREE.Object3D.prototype.updateMatrixWorld = function (f) { calls++; return orig.call(this, f); };
  frame2(sc);
  THREE.Object3D.prototype.updateMatrixWorld = orig;
  ok(calls <= 1 + 4 * 3 + 2 * 4 + 4, 'de verborgen eieren lopen niet meer mee', `${calls} aanroepen`);
  console.log(`stille wortel: eierballen ${1 + 40 * 3} knopen -> ${1 + 4 * 3} in de wandeling`);
  // het deinende ei volgt nog elk frame
  ei[0].children[0].position.y = 1.5; frame2(sc);
  ok(Math.abs(ei[0].children[0].matrixWorld.elements[13] - 1.5) < 1e-9, 'een bewegend kind van een stille wortel rekent zichzelf door');
  // een verborgen ei dat zichtbaar wordt: dezelfde frame goed
  ei[20].visible = true; frame2(sc);
  ok(Math.abs(ei[20].children[0].matrixWorld.elements[12] - (10 + 60)) < 1e-9, 'een zichtbaar geworden kind staat in dezelfde frame goed');
  // de wortel verplaatst: dezelfde frame los en alles goed
  eieren.position.x = 110; frame2(sc);
  ok(!H.isStillRoot(eieren) && eieren.matrixAutoUpdate, 'verplaatst: direct los');
  ok(Math.abs(ei[0].children[0].matrixWorld.elements[12] - 110) < 1e-9, 'de kinderen volgen in dezelfde frame');
  for (let f = 0; f < 200; f++) { ei[0].children[0].position.y = 0.75 + Math.sin(f) * 0.1; frame2(sc); }
  ok(H.isStillRoot(eieren), 'weer stil');
  // een kind erbij: direct los (een vast nieuw kind zou anders nooit gerekend worden)
  const nieuw = box(); nieuw.position.set(5, 0, 0); nieuw.updateMatrix(); nieuw.matrixAutoUpdate = false; eieren.add(nieuw); frame2(sc);
  ok(!H.isStillRoot(eieren) && Math.abs(nieuw.matrixWorld.elements[12] - 115) < 1e-9, 'kind erbij: direct los, het nieuwe kind staat goed');
  for (let f = 0; f < 200; f++) { ei[0].children[0].position.y = 0.75 + Math.sin(f) * 0.1; frame2(sc); }
  ok(!H.isStillRoot(eieren), 'met een vast kind erbij: geen stille wortel meer');
  eieren.remove(nieuw);
  for (let f = 0; f < 200; f++) { ei[0].children[0].position.y = 0.75 + Math.sin(f) * 0.1; frame2(sc); }
  ok(H.isStillRoot(eieren), 'zonder dat kind weer stil');
  window.__perfOffDyn = new Set(['stilwortel']);
  frame2(sc);
  ok(!H.isStillRoot(eieren) && eieren.matrixAutoUpdate, '?perfoff=stilwortel: los en matrixAutoUpdate weer aan');
  window.__perfOffDyn = undefined;
  // verhangen buiten de render: een stille wortel die uit de scène gaat en elders hangt, is gewoon een groep
  for (let f = 0; f < 200; f++) { ei[0].children[0].position.y = 0.75 + Math.sin(f) * 0.1; frame2(sc); }
  ok(H.isStillRoot(eieren), 'stil voor het verhangen');
  sc.remove(eieren);
  const drager = new THREE.Group(); drager.position.set(0, 7, 0); drager.add(eieren); eieren.position.x = 200; sc.add(drager);
  frame2(sc);
  ok(Math.abs(ei[0].children[0].matrixWorld.elements[12] - 200) < 1e-9 && Math.abs(ei[0].children[1].matrixWorld.elements[13] - 7) < 1e-9, 'verhangen en verplaatst: de matrices kloppen');
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);

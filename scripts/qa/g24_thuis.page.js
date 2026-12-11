// G24 (#1343): het flat in beweging met de echte volgcamera. Loopt met de echte toetsen door de woonkamer, de gang en naar het
// glas, en legt bij elke stop vast waar de speler op het scherm staat en of hij in beeld is. Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=thuis.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
const hold = async (k, code, ms) => { key(k, code, true); try { await sleep(ms); } finally { key(k, code, false); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const S3 = window.__scene3d; const THREE = S3.THREE;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const out = { stops: [] };
await sleep(7000);
window.__home.enter();
for (let i = 0; i < 24 && !(window.__home.state && window.__home.state().inside); i++) await sleep(500);
await sleep(2500);
const home = window.__home.home; const f = home.flat;
// staat de speler in beeld, en staat er iets tussen camera en speler? (een straal van de camera naar de borst van de speler)
const ray = new THREE.Raycaster();
const look = (name) => {
  const cam = S3.cam; const v = new THREE.Vector3(p.x, (p.gz || 0) + (p.z || 0) + 1.2, p.y);
  const dist = cam.position.distanceTo(v);
  ray.set(cam.position, v.clone().sub(cam.position).normalize()); ray.far = dist - 0.5; ray.camera = cam;
  const meshes = []; S3.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry && o.geometry.boundingSphere !== undefined) meshes.push(o); });
  let hits = [];
  try { hits = ray.intersectObjects(meshes, false); } catch (e) { hits = []; }
  hits = hits.filter((h) => h.object.visible && h.object.isMesh && !h.object.isSkinnedMesh && (!h.object.material || [].concat(h.object.material).some((m) => m.visible && m.opacity > 0.3 && !m.transparent)));
  const s = v.clone().project(cam);
  const rec = { name, speler: [+p.x.toFixed(1), +p.y.toFixed(1)], cam: [+cam.position.x.toFixed(1), +cam.position.y.toFixed(1), +cam.position.z.toFixed(1)], scherm: [+s.x.toFixed(2), +s.y.toFixed(2)], inKader: Math.abs(s.x) < 0.95 && Math.abs(s.y) < 0.95, ertussen: hits.slice(0, 3).map((h) => (h.object.name || h.object.type) + '@' + h.distance.toFixed(1)), vloerY: f.floorY };
  out.stops.push(rec);
  console.log('[capture] ' + name);
};
const stop = async (name) => { await sleep(900); look(name); await sleep(700); };
await stop('binnen-start');
await hold('w', 'KeyW', 1400); await stop('na-w');
await hold('a', 'KeyA', 1200); await stop('na-a');
await hold('s', 'KeyS', 1600); await stop('na-s');
await hold('d', 'KeyD', 2200); await stop('na-d');
await hold('w', 'KeyW', 2000); await stop('na-w2');
// de speler bij het glas (de kant van het balkon) en bij de voordeur van het flat
const fl = (x, z) => f.fl(x, z);
{ const [x, y] = fl(5.5, 0.9); p.x = x; p.y = y; p.vx = p.vy = 0; } await sleep(1200); await stop('bij-glas');
{ const [x, y] = fl(1.7, 8.3); p.x = x; p.y = y; p.vx = p.vy = 0; } await sleep(1200); await stop('bij-voordeur');
clearInterval(skipper);
return JSON.stringify(out);

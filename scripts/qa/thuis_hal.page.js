// Page half of scripts/qa/thuis_qa.mjs --page=hal (#1343): zit de speler in de hal van het flat (bij de liftdeur, flatframe 1,7 / 8,3) met de
// echte volgcamera achter een muur? Per stop: wacht tot de camera is bijgekomen, leg camera en speler in het flatframe vast, welke binnenmuren
// volgens wallBlocksView in de weg staan en wat de straal van camera naar borst raakt (snijmuur of iets anders). window.__tq = { settle }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics'); const FP = await imp('flatplan');
const S3 = window.__scene3d; const THREE = S3.THREE;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
const r2 = (v) => Math.round(v * 100) / 100;
const out = { stops: [] };
await sleep((window.__tq && window.__tq.settle) || 7000);
window.__home.enter();
for (let i = 0; i < 24 && !(window.__home.state && window.__home.state().inside); i++) await sleep(500);
await sleep(3000);
let flatMesh = null; S3.scene.traverse((o) => { if (!flatMesh && o.userData && Array.isArray(o.userData.wallList)) flatMesh = o; });
const walls = flatMesh ? flatMesh.userData.wallList : [];
const wallSet = new Set(walls.map((e) => e.m));
const ray = new THREE.Raycaster();
const look = (name) => {
  const cam = S3.cam; const v = new THREE.Vector3(p.x, (p.gz || 0) + (p.z || 0) + 1.2, p.y);
  const dist = cam.position.distanceTo(v);
  ray.set(cam.position, v.clone().sub(cam.position).normalize()); ray.far = dist - 0.3; ray.camera = cam;
  const meshes = []; S3.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry) meshes.push(o); });
  let hits = []; try { hits = ray.intersectObjects(meshes, false); } catch (e) { hits = []; }
  const camL = window.__home.toFlat(cam.position.x, cam.position.z), plL = window.__home.toFlat(p.x, p.y);
  const pad = (o) => { const n = []; for (let q = o; q && n.length < 5; q = q.parent) n.push(q.name || q.type); return n.join('<'); };
  out.stops.push({
    name, cam: [r2(camL.lx), r2(cam.position.y), r2(camL.lz)], speler: [r2(plL.lx), r2(plL.lz)],
    blokkeert: walls.filter((e) => FP.wallBlocksView(e.w, camL, plL)).map((e) => ({ w: e.w.map(r2), cur: r2(e.m.userData.cur) })),
    raak: hits.slice(0, 4).map((h) => ({ d: r2(h.distance), snijmuur: wallSet.has(h.object), wat: pad(h.object), hoogte: r2(h.point.y) })),
  });
  console.log('[capture] ' + name);
};
const fl = window.__home.home.flat.fl;
const stops = [['hal-liftdeur', 1.7, 8.3], ['hal-midden', 1.7, 7.0], ['hal-noord', 1.7, 6.0], ['hal-voordeur', 1.7, 9.0], ['gang', 3.0, 6.0], ['woonkamer', 5.9, 2.6]];
for (const [n, lx, lz] of stops) {
  const [x, y] = fl(lx, lz); p.x = x; p.y = y; p.vx = p.vy = 0;
  await sleep(3500); look(n); await sleep(1200);
}
out.muren = walls.map((e) => e.w.map(r2));
clearInterval(skipper);
return JSON.stringify(out);

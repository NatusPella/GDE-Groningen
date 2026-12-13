// Page half of scripts/qa/thuis_qa.mjs --page=deur (#1554, #1343): (1) de voordeur van drie panden met een winkel of café erin, van buiten gezien
// ('deur-<n>'), met de afstand tussen de deur en de plek van de zaak (de plek is waar kaarticoon en binnengaan-bordje staan); (2) de hal van het flat
// met de volgcamera achter de achtermuur ('hal-<naam>'): zit de speler niet meer achter de volle deur? window.__tq = { settle }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const SC = await imp('scene3d');
const SS = await imp('shopspots');
const FP = await imp('flatplan');
const S3 = window.__scene3d; const THREE = S3.THREE;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const r2 = (v) => Math.round(v * 100) / 100;
const out = { deuren: [], stops: [] };
try {
await sleep((window.__tq && window.__tq.settle) || 8000);
const waitStream = async () => { let n = 0; while (SC.streamPending().roads > 0 && n++ < 10) await sleep(500); for (let k = 0; k < 10 && document.getElementById('load-screen'); k++) await sleep(500); };
await waitStream();
if (p.inVehicle) p.exitVehicle(map, w);
let cur = null;
const origRender = S3.renderer.render.bind(S3.renderer);
S3.renderer.render = (sc, c) => {
  if (cur && c === S3.cam) { c.position.set(cur.p[0], cur.p[2], cur.p[1]); c.lookAt(cur.l[0], cur.l[2], cur.l[1]); c.updateMatrixWorld(true); }
  origRender(sc, c);
};
const grab = async (name) => { await sleep(1500); console.log('[capture] ' + name); await sleep(900); };
// 1. de deuren: panden met een zaak erin (plek in of vlak bij het pand) en een voordeur
const cands = [];
for (const b of map.buildingsNear(p.x, p.y, 600)) {
  const en = b.entrance;
  if (!en || !b.pts || b.pts.length < 4) continue;
  const spot = SS.placePointFor(b.pts);
  if (!spot) continue;
  const dx = en.ax + en.tx * en.c, dy = en.ay + en.ty * en.c;
  const lateral = Math.abs((spot.x - dx) * en.tx + (spot.y - dy) * en.ty);
  cands.push({ b, en, dx, dy, spot, lateral, d: Math.hypot(spot.x - dx, spot.y - dy) });
}
cands.sort((a, c) => Math.hypot(a.dx - p.x, a.dy - p.y) - Math.hypot(c.dx - p.x, c.dy - p.y));
out.kandidaten = cands.length;
let n = 0;
for (const c of cands.slice(0, 3)) {
  const { en } = c; n++;
  const x = c.dx + en.nx * 5.5, y = c.dy + en.ny * 5.5;
  p.x = x; p.y = y; p.vx = p.vy = 0;
  let gz = p.z || 0; try { const v = map.surfaceAt(c.dx, c.dy); if (Number.isFinite(v)) gz = v; } catch (er) { /* tegel er nog niet */ }
  cur = { p: [x, y, gz + 1.7], l: [c.dx, c.dy, gz + 1.4] };
  out.deuren.push({ nr: n, gid: c.b.gid, shop: !!en.shop, deurTotPlek: r2(c.d), langsGevel: r2(c.lateral), plek: [Math.round(c.spot.x), Math.round(c.spot.y)], deur: [Math.round(c.dx), Math.round(c.dy)] });
  await sleep(2500); await waitStream();
  await grab('deur-' + n);
}
cur = null;
// 2. de hal van het flat met de echte volgcamera
window.__home.enter();
for (let i = 0; i < 24 && !(window.__home.state && window.__home.state().inside); i++) await sleep(500);
await sleep(3000);
let flatMesh = null; S3.scene.traverse((o) => { if (!flatMesh && o.userData && Array.isArray(o.userData.wallList)) flatMesh = o; });
const walls = flatMesh ? flatMesh.userData.wallList : [];
const ray = new THREE.Raycaster();
const look = (name) => {
  const cam = S3.cam; const v = new THREE.Vector3(p.x, (p.gz || 0) + (p.z || 0) + 1.2, p.y);
  const dist = cam.position.distanceTo(v);
  ray.set(cam.position, v.clone().sub(cam.position).normalize()); ray.far = dist - 0.3; ray.camera = cam;
  const meshes = []; S3.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry) meshes.push(o); });
  let hits = []; try { hits = ray.intersectObjects(meshes, false); } catch (e) { hits = []; }
  const camL = window.__home.toFlat(cam.position.x, cam.position.z), plL = window.__home.toFlat(p.x, p.y);
  const pad = (o) => { const a = []; for (let q = o; q && a.length < 4; q = q.parent) a.push(q.name || q.type); return a.join('<'); };
  out.stops.push({
    name, cam: [r2(camL.lx), r2(cam.position.y), r2(camL.lz)], speler: [r2(plL.lx), r2(plL.lz)],
    blokkeert: walls.filter((e) => FP.wallBlocksView(e.w, camL, plL)).map((e) => ({ w: e.w.map(r2), cur: r2(e.m.userData.cur) })),
    raak: hits.slice(0, 3).map((h) => ({ d: r2(h.distance), wat: pad(h.object), hoogte: r2(h.point.y) })),
    deurSchaal: flatMesh && flatMesh.userData.doorCut ? r2(flatMesh.userData.doorCut.grp.scale.y) : null,
  });
  console.log('[capture] ' + name);
};
const fl = window.__home.home.flat.fl;
for (const [nm, lx, lz] of [['hal-liftdeur', 1.7, 8.3], ['hal-midden', 1.7, 7.0], ['hal-noord', 1.7, 6.0]]) {
  const [x, y] = fl(lx, lz); p.x = x; p.y = y; p.vx = p.vy = 0;
  await sleep(3500); look(nm); await sleep(1200);
}
clearInterval(skipper);
} catch (e) { out.fout = String((e && e.stack) || e).slice(0, 600); }
clearInterval(skipper);
return JSON.stringify(out);

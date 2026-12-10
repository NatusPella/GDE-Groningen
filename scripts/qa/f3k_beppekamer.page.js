// F3k: de kamer van Beppe en de duopassagier. Nieuw spel, verhaal na M01, E bij Beppe's deur: meet waar de camera echt staat (in
// de assen van het huis: binnen de wanden?), waar de metgezel staat en waar ze naar kijkt; dan de motor met de metgezel achterop,
// stilstaand, van opzij en van achter: de polsen van de passagier ten opzichte van haar heup en de bestuurder.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world; const map = w.map;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const R = await imp('beppe_visit_rules');
const H = await imp('players').catch(() => null);
const out = { errs, stappen: [] };
const t0 = performance.now();
const log = (s) => out.stappen.push(Math.round((performance.now() - t0) / 100) / 10 + ' ' + s);
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
if (DN.refreshDayNight) DN.refreshDayNight(w);
await sleep(3000);
out.jump = window.__story.jump('M02');
await sleep(3000);
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
let site = null;
for (let i = 0; i < 60 && !(site && !site.provisional); i++) { if (window.__beppe) { window.__beppe.place(); site = window.__beppe.site(); } if (site && site.provisional) { const p = me(); p.x = site.house.x + 20; p.y = site.house.y + 20; } await sleep(1000); }
if (!site) { clearInterval(skipper); return JSON.stringify({ ...out, fout: 'geen plek' }); }
const a = site.house.a, ca = Math.cos(a), sa = Math.sin(a);
const hp = (lx, lz) => ({ x: site.house.x + lx * ca - lz * sa, y: site.house.y + lx * sa + lz * ca });
const frame = (x, y) => { const dx = x - site.house.x, dy = y - site.house.y; return { lx: +(dx * ca + dy * sa).toFixed(2), lz: +(-dx * sa + dy * ca).toFixed(2) }; };
const door = hp(R.SPOTS.doorOutside.x, R.SPOTS.doorOutside.z);
const p = me();
if (p.inVehicle) p.exitVehicle(map, w);
p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
await sleep(6000);
p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
const c = w.companion;
out.metgezelVoor = c ? { ...frame(c.x, c.y), inVehicle: !!c.inVehicle } : null;
await sleep(800);
tapKey('e', 'KeyE');
log('E bij de deur');
for (let i = 0; i < 20 && !window.__beppe.visit().inside; i++) await sleep(250);
await sleep(2500);
const base = (map.groundHeightAt ? map.groundHeightAt(site.house.x, site.house.y, 60) : 0) || 0;
const camNu = () => { const q = sc.cam.position; return { ...frame(q.x, q.z), h: +(q.y - base).toFixed(2) }; };
out.camera = camNu();
out.cameraBedoeld = R.roomCamera().pos;
out.cameraBinnen = Math.abs(out.camera.lx) < R.ROOM.hw - 0.05 && Math.abs(out.camera.lz) < R.ROOM.hd - 0.05 && out.camera.h < R.ROOM.h;
out.override = w.cameraOverride ? { interior: !!w.cameraOverride.interior, bron: w.cameraOverride.bron } : null;
const ang = (x) => +(((x % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI).toFixed(2);
out.metgezel = c ? { ...frame(c.x, c.y), kijkt: ang(c.angle - a), naarBeppe: ang(Math.atan2(R.BEPPE_AT ? R.BEPPE_AT.z - frame(c.x, c.y).lz : -1.4 - frame(c.x, c.y).lz, (R.BEPPE_AT ? R.BEPPE_AT.x : 0.95) - frame(c.x, c.y).lx)), binnen: R.insideRoom(frame(c.x, c.y).lx, frame(c.x, c.y).lz, 0), hold: !!w.companionHold } : null;
out.speler = frame(me().x, me().y);
console.log('[capture] beppe-kamer');
await sleep(1200);
// een paar regels verder: staat ze er nog?
for (let k = 0; k < 3; k++) { tapKey('e', 'KeyE'); await sleep(1500); }
out.metgezelLater = c ? { ...frame(c.x, c.y), camera: camNu() } : null;
console.log('[capture] beppe-kamer-later');
await sleep(1200);
// het gesprek afmaken (keuzes met 1) en weer naar buiten via de deur
const G = await imp('beppe_gesprek');
for (let k = 0; k < 60 && G.gesprekActive(); k++) { tapKey('e', 'KeyE'); tapKey('1', 'Digit1'); await sleep(400); }
const din = hp(R.SPOTS.door.x, R.SPOTS.door.z); me().x = din.x; me().y = din.y;
await sleep(800);
tapKey('e', 'KeyE');
await sleep(2500);
out.naBuiten = { visit: window.__beppe.visit().inside, hold: !!w.companionHold, metgezel: c ? frame(c.x, c.y) : null, speler: frame(me().x, me().y) };

// --- de motor, de metgezel achterop ---
if (CFG.motor !== false) {
  const VEH = await imp('vehicle');
  const MM = await imp('motomodels');
  const pt = map.nearestRoadPoint(me().x, me().y, 600, true, true);
  const model = { ...MM.MOTORBIKE_MODELS.sport };
  const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt, true, model, null);
  v.isMotor = true; v.road = null; v.speed = 0; v.perfTemp = true;
  w.vehicles.push(v);
  me().x = v.x; me().y = v.y;
  if (c) { c.x = v.x - 1; c.y = v.y - 1; }
  me().enterVehicle(v, w);
  for (let k = 0; k < 30 && !(c && c.inVehicle === v); k++) await sleep(300);
  await sleep(1500);
  out.motor = { flags: { isScooter: !!v.isScooter, motorbike: !!(v.model && v.model.motorbike) }, achterop: !!(c && c.inVehicle === v) };
  let camMode = null;
  const tmp = new THREE.Vector3();
  const origRender = sc.renderer.render.bind(sc.renderer);
  sc.renderer.render = (s, cc) => {
    if (camMode && cc === sc.cam) {
      const mesh = sc.actors().vehicles.get(v.id);
      if (mesh) {
        mesh.getWorldPosition(tmp);
        const an = v.angle, back = camMode === 'side' ? -0.3 : 3.2, side = camMode === 'side' ? 3.2 : 0.9, up = camMode === 'side' ? 1.3 : 1.9;
        cc.position.set(tmp.x - Math.cos(an) * back - Math.sin(an) * side, tmp.y + up, tmp.z - Math.sin(an) * back + Math.cos(an) * side);
        cc.lookAt(tmp.x - Math.cos(an) * 0.3, tmp.y + 1.1, tmp.z - Math.sin(an) * 0.3);
        cc.updateMatrixWorld(true);
      }
    }
    origRender(s, cc);
  };
  // de polsen van de passagier in de assen van de motor (x voor, z opzij), en haar heup
  const mesh = sc.actors().vehicles.get(v.id);
  const people = [];
  scene.traverse((o) => { if (o.userData && o.userData.qRig && o.visible) { o.getWorldPosition(tmp); if (Math.hypot(tmp.x - v.x, tmp.z - v.y) < 2.5) people.push(o); } });
  const loc = (o, n) => { const b = o.userData.qBones[o.userData.qIdxBy[n]]; const q = new THREE.Vector3(); b.getWorldPosition(q); mesh.worldToLocal(q); return { x: +q.x.toFixed(2), y: +q.y.toFixed(2), z: +q.z.toFixed(2) }; };
  if (mesh && people.length) {
    const rows = people.map((o) => ({ o, hips: loc(o, 'Hips') })).sort((m1, m2) => m1.hips.x - m2.hips.x);
    const pas = rows[0], bes = rows[rows.length - 1];
    out.motor.passagier = { hips: pas.hips, polsL: loc(pas.o, 'WristL'), polsR: loc(pas.o, 'WristR'), elleboogL: loc(pas.o, 'LowerArmL'), voetL: loc(pas.o, 'FootL'), voetR: loc(pas.o, 'FootR') };
    if (rows.length > 1) out.motor.bestuurder = { hips: bes.hips };
    out.motor.mensen = rows.length;
  }
  camMode = 'side'; await sleep(900); console.log('[capture] motor-duo-zij'); await sleep(900);
  camMode = 'back'; await sleep(900); console.log('[capture] motor-duo-achter'); await sleep(900);
  camMode = null;
}
clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

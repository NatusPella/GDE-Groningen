// F3j: de motor op hoge snelheid. Rijdt echt (W ingedrukt, sturen met een hulp naar de weg), meet per beeld waar de
// blobschaduw en de zonneschaduwkaart staan ten opzichte van de motor, en maakt beelden met en zonder blob/zonneschaduw.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const keyDown = (k, code) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));
const keyUp = (k, code) => window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true }));
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const VEH = await imp('vehicle');
const MM = await imp('motomodels');
const WPL = await imp('worldplaces');
const SETm = await imp('settings');
const GFX = await imp('gfxprofile');
SETm.withTempSettings({ autoResolution: false, quality: 'hoog', drawDistance: 'normaal' });
GFX.resetDynamic();
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const fixWorld = () => {
  w.clock = CFG.clock || 16;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
fixWorld();
const clockHold = setInterval(() => { w.clock = CFG.clock || 16; w.wanted = 0; }, 250);
let sun = null; scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow && !sun) sun = o; });
const placeAt = (n) => { const q = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7).find((x) => x.name === n); return q ? [q.x, q.y] : null; };
const start = placeAt(CFG.place || 'Hoogezand') || [p.x, p.y];
p.x = start[0]; p.y = start[1];
await sleep(5000);
// de langste rechte weg (geen fietspad) binnen een paar km: daar kan de motor vol gas
const out0 = {};
let best = null;
const zoek = (R) => {
  for (const r of map.roadsNear(p.x, p.y, R)) {
    if (!(r.cat === 'normal' || r.cat === 'major' || r.cat === 'minor') || r.busOnly || (r.width || 0) < 4) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!best || L > best.L) best = { L, a, b, r };
    }
  }
};
if (CFG.at) {
  p.x = CFG.at[0]; p.y = CFG.at[1]; await sleep(9000);
  // de vrijste richting: geen gebouw, water of weg over 700 m
  let bestH = null;
  for (let k = 0; k < 24; k++) {
    const h = k / 24 * Math.PI * 2; let free = 0;
    for (let d = 10; d < 700; d += 10) { const x = p.x + Math.cos(h) * d, y = p.y + Math.sin(h) * d; if (map.buildingsNear(x, y, 12).length || (map.inWaterRaw && map.inWaterRaw(x, y))) break; free = d; }
    if (!bestH || free > bestH.free) bestH = { h, free };
  }
  CFG.heading = bestH.h; out0.vrij = bestH;
} else zoek(CFG.R || 6000);
if (best) { p.x = best.a[0]; p.y = best.a[1]; for (let k = 0; k < 16; k++) { await sleep(1000); const SC = await imp('scene3d'); if (SC.streamPending && SC.streamPending().roads === 0 && k > 4) break; } }
const pt = CFG.at ? { x: p.x, y: p.y, road: (map.nearestRoadPoint(p.x, p.y, 2000, true, true) || {}).road } : best ? { x: best.a[0] + (best.b[0] - best.a[0]) * 0.03, y: best.a[1] + (best.b[1] - best.a[1]) * 0.03, road: best.r } : map.nearestRoadPoint(p.x, p.y, 400, true, true);
const out = { ...out0, errs, start, road: pt && pt.road ? { cat: pt.road.cat, name: pt.road.name, w: pt.road.width, L: best && Math.round(best.L) } : null, runs: {} };
const model = { ...MM.MOTORBIKE_MODELS.sport };
const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt, true, model, best ? Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]) : null);
if (CFG.at) { v.x = p.x; v.y = p.y; v.angle = CFG.heading || 0; }
v.isMotor = true; v.road = null; v.speed = 0; v.perfTemp = true;
w.vehicles.push(v);
p.x = v.x; p.y = v.y;
p.enterVehicle(v, w);
await sleep(3000);
out.inVehicle = p.inVehicle === v;
out.flags = { isScooter: !!v.isScooter, isBike: !!v.isBike, isMotor: !!v.isMotor };

// camera: van opzij en boven, meebewegend (alleen voor de beelden)
let camMode = null;
const origRender = sc.renderer.render.bind(sc.renderer);
const stats = { n: 0, meshLag: [], blobOff: [], poolOff: [], sunOff: [], shadowLag: [], shadowRan: [], focusSpeed: [] };
let lastShadowPos = null, shadowRanThisFrame = 0;
const SM = sc.renderer.shadowMap; const smRun = SM.render.bind(SM);
SM.render = (lights, s2, c2) => {
  if (s2 === scene && SM.enabled && (SM.autoUpdate || SM.needsUpdate) && lights.length) { lastShadowPos = { x: v.x, y: v.y }; shadowRanThisFrame++; }
  return smRun(lights, s2, c2);
};
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
let measuring = false;
sc.renderer.render = (s, c) => {
  if (camMode && c === sc.cam) {
    const mesh = sc.actors().vehicles.get(v.id);
    if (mesh) {
      mesh.getWorldPosition(tmp);
      const a = v.angle;
      const back = camMode === 'side' ? 0.5 : 5, side = camMode === 'side' ? 5 : 1.4, up = camMode === 'side' ? 2.2 : 3.2;
      c.position.set(tmp.x - Math.cos(a) * back - Math.sin(a) * side, tmp.y + up, tmp.z - Math.sin(a) * back + Math.cos(a) * side);
      c.lookAt(tmp.x + Math.cos(a) * 0.3, tmp.y + 0.2, tmp.z + Math.sin(a) * 0.3);
      c.updateMatrixWorld(true);
    }
  }
  origRender(s, c);
  if (measuring && s === scene && c === sc.cam) {
    const mesh = sc.actors().vehicles.get(v.id);
    if (!mesh) return;
    mesh.getWorldPosition(tmp);
    const sp = Math.abs(v.speed || 0);
    const fwd = (dx, dz) => +(dx * Math.cos(v.angle) + dz * Math.sin(v.angle)).toFixed(2); // + = vooruit
    stats.n++;
    stats.meshLag.push([+sp.toFixed(1), fwd(tmp.x - v.x, tmp.z - v.y)]);
    const sh = mesh.userData.shadow;
    if (sh) { tmp2.setFromMatrixPosition(sh.matrixWorld); stats.blobOff.push(fwd(tmp2.x - tmp.x, tmp2.z - tmp.z)); }
    const pool = scene.getObjectByName('blob-instances');
    if (pool && pool.count) {
      const arr = pool.instanceMatrix.array; let best = 1e9, bx = 0, bz = 0;
      for (let i = 0; i < pool.count; i++) { const x = arr[i * 16 + 12], z = arr[i * 16 + 14]; const d = Math.hypot(x - tmp.x, z - tmp.z); if (d < best) { best = d; bx = x; bz = z; } }
      stats.poolOff.push(best < 10 ? fwd(bx - tmp.x, bz - tmp.z) : null);
    }
    stats.shadowLag.push(lastShadowPos ? fwd(lastShadowPos.x - v.x, lastShadowPos.y - v.y) : null);
    stats.shadowRan.push(shadowRanThisFrame); shadowRanThisFrame = 0;
    stats.focusSpeed.push(+(sc.dists().speed || 0).toFixed(1));
    if (sun) stats.sunOff.push(+Math.hypot(sun.target.position.x - tmp.x, sun.target.position.z - tmp.z).toFixed(1));
  }
};
const summ = (arr) => { const a = arr.filter((x) => x != null).map(Number); if (!a.length) return null; a.sort((x, y) => x - y); return { n: a.length, min: a[0], p50: a[a.length >> 1], max: a[a.length - 1] }; };
let steer = true;
const steerTik = setInterval(() => {
  if (!steer || p.inVehicle !== v) return;
  if (CFG.at) { v.angle = (CFG.heading || 0) + 0.12 * Math.sin(performance.now() / 1500); return; }
  const ax = v.x + Math.cos(v.angle) * 30, ay = v.y + Math.sin(v.angle) * 30;
  const q = map.nearestRoadPoint(ax, ay, 60, true, true);
  if (!q) return;
  const want = Math.atan2(q.y - v.y, q.x - v.x);
  let d = want - v.angle; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  v.angle += Math.max(-0.04, Math.min(0.04, d * 0.3));
}, 16);
const drive = async (label, ms, topSpeed) => {
  model.maxSpeed = topSpeed; v.model.maxSpeed = topSpeed;
  keyDown('w', 'KeyW');
  const t0 = performance.now();
  for (; performance.now() - t0 < ms;) { await sleep(250); if (!D.input.keys.has('w')) { out.wLost = (out.wLost || 0) + 1; keyDown('w', 'KeyW'); } if (!p.inVehicle) { v.wrecked = false; p.enterVehicle(v, w); } }
  out.runs[label + '_speed'] = +(Math.abs(v.speed) * 3.6).toFixed(0);
};
const reset = () => { for (const k of Object.keys(stats)) if (Array.isArray(stats[k])) stats[k].length = 0; };
const snap = () => ({ meshLag: summ(stats.meshLag.map((x) => x[1])), blob: summ(stats.blobOff), pool: summ(stats.poolOff), sun: summ(stats.sunOff), shadowLag: summ(stats.shadowLag), shadowRan: summ(stats.shadowRan), focusSpeed: summ(stats.focusSpeed), lagSeq: stats.shadowLag.slice(0, 20), speed: +(v.speed * 3.6).toFixed(0) });
await drive('warm', 5000, 8);
measuring = true; await sleep(1500); measuring = false;
out.runs.slow = snap();
console.log('[capture] motor-30kmu-spel'); await sleep(700);
reset();
await drive('hard', 8000, 62);
measuring = true; await sleep(1500); measuring = false;
out.runs.fast = snap();
const mesh = sc.actors().vehicles.get(v.id);
const blob = mesh && mesh.userData.shadow;
for (let k = 0; k < 4; k++) { console.log('[capture] motor-hard-spel' + k); await sleep(600); }
out.surface = v.surface; out.vz = v.z; 
if (blob) blob.visible = false;
console.log('[capture] motor-hard-spel-zonderblob'); await sleep(700);
if (blob) blob.visible = true;
camMode = 'side';
console.log('[capture] motor-hard-zij'); await sleep(700);
camMode = null;
out.runs.eind = +(Math.abs(v.speed) * 3.6).toFixed(0);
out.blobsNear = [];
{
  const m2 = sc.actors().vehicles.get(v.id);
  if (m2) {
    m2.getWorldPosition(tmp);
    scene.traverse((o) => { if (o.isMesh && o.parent && o.parent.userData && o.parent.userData.shadow === o) { o.getWorldPosition(tmp2); const d = Math.hypot(tmp2.x - tmp.x, tmp2.z - tmp.z); if (d < 4) out.blobsNear.push({ d: +d.toFixed(2), parent: o.parent.name || o.parent.type, vis: o.visible, pvis: o.parent.visible, sx: +o.scale.x.toFixed(2), sz: +o.scale.z.toFixed(2) }); } });
  }
}
keyUp('w', 'KeyW');
steer = false; clearInterval(steerTik); clearInterval(skipper); clearInterval(clockHold);
return JSON.stringify(out);

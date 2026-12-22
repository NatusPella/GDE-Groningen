// Page half van scripts/perf/drawcensus.mjs (desktop --perf-script body, met scripts/perf/hook.js als --bench-eval; #1613): waar komen
// de draw calls vandaan? Per scène (stad te voet, platteland en de A7 met de auto) eerst een stilstaand beeld (schermafbeelding), dan
// een vaste route met per beeld de tekenaanroepen per soort object (hoofd- en schaduwpas apart), driehoeken en de CPU-tijd in
// renderBufferDirect, plus de frametijden van hook.js. Raakt geen opslag (wegwerpprofiel van de runner).
const H = window.__perfHook;
const CFG = window.__dc || {};
const DUR = Number(CFG.dur) || 15000;
const ONLY = String(CFG.only || '').split(',').filter(Boolean);
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 12) errs.push(a.map(String).join(' ').slice(0, 240)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 12) errs.push(String(e.message)); });

for (let i = 0; i < 3000 && !document.body.classList.contains('game-started'); i++) await sleep(100);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const r = window.__scene3d.renderer;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const DN = await imp('daynight');
const PM = await imp('pausemenu');
const VEH = await imp('vehicle');
const SP = await imp('scene3d').catch(() => null);
const { PL = (l) => l } = await imp('worldframe').catch(() => ({}));
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
for (let i = 0; i < 60; i++) { if (cine.isCinematicActive()) cine.skipAllCinematics(); else if (i > 8) break; await sleep(500); }
setInterval(() => { try { if (cine.isCinematicActive()) cine.skipAllCinematics(); } catch (e) { /* geen film */ } }, 100);
for (let i = 0; i < 25 && w.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const startScreen = document.getElementById('start-screen'); if (startScreen) startScreen.style.display = 'none';

// --- de teller -----------------------------------------------------------------------------------------------------------------
let rec = null;
// --detail: gebouwmeshes uitgesplitst naar waarom ze los getekend worden
const why = (o, m) => {
  const pa = o.parent, ud = (x) => Object.keys((x && x.userData) || {}).join('/');
  let top = o; while (top.parent && top.parent.type !== 'Scene') top = top.parent;
  return [top.name, o === top ? 'root' : pa === top ? 'direct' : pa.isLOD ? 'lod' : pa.parent && pa.parent.isLOD ? 'lod-diep' : 'diep ' + pa.type, (m.type || '').replace('Material', ''), m.name || '', m.transparent ? 'transparant' : '', m.alphaTest ? 'alphatest' : '', m.map ? 'map' : '', ud(o), pa === top ? '' : ud(pa), top.userData.gebouwdetail ? '+lodpand' : '', Math.abs(top.position.y) > 0.005 ? 'y!=0' : ''].filter(Boolean).join(' ');
};
const label = (o, m) => {
  if (CFG.detail && !o.userData.pool) { let t = o; while (t.parent && t.parent.type !== 'Scene') t = t.parent; if (t.name === 'building' || t.name === 'landmark') return why(o, m); }
  if (o.userData && o.userData.pool) return 'pool ' + (m.type || '').replace('Material', '') + (m.map ? ' map' : '') + (m.vertexColors ? ' vc' : '');
  let n = o;
  while (n && !n.name && n.parent && n.parent.type !== 'Scene') n = n.parent;
  let s = (n && n.name) || '';
  s = s.replace(/[:#]?-?\d+([.,_]-?\d+)+/g, '').replace(/\d+$/, '');
  const kind = o.isSkinnedMesh ? 'skinned' : o.isBatchedMesh ? 'batched' : o.isInstancedMesh ? 'inst' : o.isSprite ? 'sprite' : o.isLine ? 'line' : o.isPoints ? 'points' : 'mesh';
  if (!s) {
    const g = o.geometry;
    s = '? ' + (g && g.type !== 'BufferGeometry' ? g.type.replace('Geometry', '') : '') + ' ' + (m.type || '').replace('Material', '') + (m.name ? ' ' + m.name : '') + (m.color ? ' #' + m.color.getHexString() : '') + (o.parent && o.parent.type === 'Scene' ? ' @scene' : '');
  }
  return s + ' (' + kind + ')';
};
const rbd = r.renderBufferDirect;
r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
  if (!rec) return rbd.call(this, camera, scene, geometry, material, object, group);
  const shadow = material.isMeshDepthMaterial || material.isMeshDistanceMaterial;
  const c0 = r.info.render.calls, t0 = r.info.render.triangles, a = performance.now();
  rbd.call(this, camera, scene, geometry, material, object, group);
  const ms = performance.now() - a;
  const k = label(object, material);
  const e = rec.get(k) || rec.set(k, { main: 0, sh: 0, tris: 0, ms: 0 }).get(k);
  if (r.info.render.calls === c0) return; // niets getekend (lege instantielijst)
  if (shadow) e.sh++; else e.main++;
  e.tris += r.info.render.triangles - t0; e.ms += ms;
};

// --- de scènes -----------------------------------------------------------------------------------------------------------------
let LOOK = 14;
const fixWorld = () => {
  w.clock = LOOK;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  try { DN.refreshDayNight(w); } catch (e) { /* oud */ }
};
const teleport = (x, y) => {
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } }
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const pathLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
const at = (pts, s) => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || i === pts.length - 1) { const k = Math.min(1, s / Math.max(l, 1e-6)); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
    s -= l;
  }
};
let mover = null, done = false, pitch = 0.4;
const tick = () => {
  if (PM.isPauseMenuOpen()) PM.closePauseMenu();
  D.input.mouse.y = innerHeight * pitch;
  if (mover) mover(performance.now());
  if (!done) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
const settle = async (maxMs = 60000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < maxMs) {
    const pend = SP && SP.streamPending ? SP.streamPending() : null;
    const tiles = map && map.tileQueue ? map.tileQueue.size : 0;
    const store = map && map.store ? map.store.queue.length + map.store.active : 0;
    if ((!pend || pend.buildings + pend.roads === 0) && tiles === 0 && store === 0 && !document.getElementById('load-screen')) break;
    await sleep(200);
  }
};
const scenes = {};
const SB = await imp('staticbatch3d');
// de stand van de gebouwbatcher: hoeveel gebouwen zijn samengevoegd, liggen buiten de grens of wachten nog
const batchInfo = () => { const o = {}; for (const [n, b] of [['gebouw', SB.buildingBatcher], ['gevel', SB.facadeBatcher]]) { const i = b.info(); o[n] = { cells: i.cells, merged: i.merged, builds: i.builds, dropped: i.dropped, slots: i.slots, why: i.why, job: i.job, reasons: { ...i.reasons } }; } o.pending = SP.streamPending(); return o; };
const shot = async (name) => { console.log('[capture] ' + name); await sleep(900); };
const scene = async (name, clock, setup, move, stills, teardown) => {
  if (ONLY.length && !ONLY.includes(name)) return;
  try {
    LOOK = clock; fixWorld();
    const ctx = await setup();
    // stilstaande beelden voor de vergelijking voor/na
    let i = 0;
    for (const t of stills) {
      mover = () => move(ctx, t);
      await sleep(1500); await settle(); await sleep(3500); fixWorld(); await sleep(600);
      await shot(`${name}-${++i}`);
      (ctx.info || (ctx.info = [])).push(batchInfo());
    }
    let t0 = Infinity;
    mover = (now) => move(ctx, Math.max(0, (now - t0) / 1000));
    await settle(); await sleep(1500); fixWorld();
    t0 = performance.now();
    // eerst de frametijden zonder teller, dan dezelfde weg met teller
    H.start(); await sleep(DUR); const f = H.stop();
    t0 = performance.now();
    await sleep(300);
    rec = new Map();
    let frames = 0, on = true;
    const count = () => { frames++; if (on) requestAnimationFrame(count); };
    requestAnimationFrame(count);
    await sleep(DUR);
    on = false;
    const rows = [...rec].map(([k, e]) => ({ k, main: +(e.main / frames).toFixed(1), sh: +(e.sh / frames).toFixed(1), ktris: Math.round(e.tris / frames / 1000), ms: +(e.ms / frames).toFixed(3) })).sort((a, b) => b.ms - a.ms);
    rec = null;
    const sum = (key) => +rows.reduce((s, x) => s + x[key], 0).toFixed(1);
    scenes[name] = { frames: f.frames, avg: f.avg, p50: f.p50, p95: f.p95, p99: f.p99, max: f.max, cpuAvg: f.cpuAvg, cpuP50: f.cpuP50, cpuP95: f.cpuP95,
      batch: [...(ctx.info || []), batchInfo()], total: { main: sum('main'), sh: sum('sh'), ktris: sum('ktris'), ms: sum('ms') }, rows: rows.slice(0, 70) };
    mover = null;
    if (teardown) await teardown(ctx);
  } catch (e) { mover = null; rec = null; scenes[name] = { error: String((e && e.stack) || e) }; }
};

const FOOT = PL([[167, 283], [121, 193], [105, 161], [100, 77], [124, 7], [134, 36]]);
const walk = (c, t) => { const q = at(FOOT, t * 6); p.x = q.x; p.y = q.y; p.angle = q.ang; w.camYaw = q.ang; };
const STILL = [2, 30];
await scene('stad', 14, async () => { teleport(FOOT[0][0], FOOT[0][1]); return {}; }, walk, STILL);
await scene('stad-nacht', 23, async () => { teleport(FOOT[0][0], FOOT[0][1]); return {}; }, walk, STILL);

const WPL = await imp('worldplaces');
const PLACES = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7);
const placeAt = (n) => { const q = PLACES.find((x) => x.name === n); if (!q) throw new Error('geen plaats ' + n); return [q.x, q.y]; };
const car = async (pts) => {
  teleport(pts[0][0], pts[0][1]);
  let pt = null;
  for (let k = 0; k < 10 && !pt; k++) { await sleep(1500); pt = map.nearestRoadPoint(p.x, p.y, 400, true, true); }
  if (!pt) throw new Error('geen weg');
  const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt);
  v.road = null; v.speed = 0; v.perfTemp = true;
  w.vehicles.push(v);
  p.enterVehicle(v, w);
  return { v, pts, len: pathLen(pts) };
};
const drive = (speed, from) => (c, t) => {
  const q = at(c.pts, (from + t * speed) % c.len), v = c.v;
  if (!p.inVehicle) { v.sinking = false; v.wrecked = false; p.enterVehicle(v, w); }
  const rp = map.nearestRoadPoint(q.x, q.y, 150, true, true);
  v.x = rp ? rp.x : q.x; v.y = rp ? rp.y : q.y; v.angle = q.ang; v.speed = speed; v.vx = Math.cos(q.ang) * speed; v.vy = Math.sin(q.ang) * speed;
  w.camYaw = q.ang;
};
const leave = async (c) => { if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } } const i = w.vehicles.indexOf(c.v); if (i >= 0) w.vehicles.splice(i, 1); };
await scene('platteland', 14, () => car(['Loppersum', 'Appingedam', 'Delfzijl'].map(placeAt)), drive(20, 0), [1, 40], leave);
await scene('a7', 14, () => car(['Groningen', 'Hoogezand', 'Zuidbroek', 'Scheemda', 'Winschoten', 'Bad Nieuweschans'].map(placeAt)), drive(33, 1500), [1, 60], leave);

done = true;
return JSON.stringify({ programs: r.info.programs.length, canvas: [r.domElement.width, r.domElement.height], scenes, errs });

// Page-helft van scripts/perf/geheugen.mjs (#1534, #1613): vaste routes en de geheugentelling. Zet window.__g; geheugen.mjs
// stuurt alles via het DevTools-protocol aan. Raakt geen opslag (wegwerpprofiel).
window.__gklaar = (async () => {
  const H = window.__perfHook;
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
  for (let i = 0; i < 3000 && !document.body.classList.contains('game-started'); i++) await sleep(100);
  const D = window.__debug; const w = D.world; const p = w.player; const map = w.map; const sc = window.__scene3d;
  const imp = (f) => import('/js/' + f + '.js');
  const cine = await imp('cinematics'); const DN = await imp('daynight'); const PM = await imp('pausemenu'); const VEH = await imp('vehicle');
  const SP = await imp('scene3d').catch(() => null);
  const THREE = await import('three');
  const { PL = (l) => l } = await imp('worldframe').catch(() => ({}));
  w.devInvuln = true; D.input.canLock = () => false;
  if (document.pointerLockElement) document.exitPointerLock();
  for (let i = 0; i < 60; i++) { if (cine.isCinematicActive()) cine.skipAllCinematics(); else if (i > 8) break; await sleep(500); }
  setInterval(() => { try { if (cine.isCinematicActive()) cine.skipAllCinematics(); } catch (e) { /* geen film */ } }, 100);
  for (let i = 0; i < 25 && w.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
  const startScreen = document.getElementById('start-screen'); if (startScreen) startScreen.style.display = 'none';

  let LOOK = 14, mover = null;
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
  const tick = () => { if (PM.isPauseMenuOpen()) PM.closePauseMenu(); D.input.mouse.y = innerHeight * 0.4; if (mover) mover(performance.now()); requestAnimationFrame(tick); };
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
  const WPL = await imp('worldplaces');
  const PLACES = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7);
  const placeAt = (n) => { const q = PLACES.find((x) => x.name === n); if (!q) throw new Error('geen plaats ' + n); return [q.x, q.y]; };
  const FOOT = PL([[167, 283], [121, 193], [105, 161], [100, 77], [124, 7], [134, 36]]);
  let car = null;
  const leave = () => { if (!car) return; if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } } const i = w.vehicles.indexOf(car); if (i >= 0) w.vehicles.splice(i, 1); car = null; };
  const ROUTES = {
    stad: async () => {
      leave(); teleport(FOOT[0][0], FOOT[0][1]);
      return (t) => { const q = at(FOOT, (t * 6) % pathLen(FOOT)); p.x = q.x; p.y = q.y; p.angle = q.ang; w.camYaw = q.ang; };
    },
    platteland: () => drive(['Loppersum', 'Appingedam', 'Delfzijl'], 20, 0),
    a7: () => drive(['Groningen', 'Hoogezand', 'Zuidbroek', 'Scheemda', 'Winschoten'], 33, 1500),
  };
  async function drive(names, speed, from) {
    leave();
    const pts = names.map(placeAt), len = pathLen(pts), q0 = at(pts, from);
    teleport(q0.x, q0.y);
    let pt = null;
    for (let k = 0; k < 10 && !pt; k++) { await sleep(1500); pt = map.nearestRoadPoint(p.x, p.y, 400, true, true); }
    if (!pt) throw new Error('geen weg');
    const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt);
    v.road = null; v.speed = 0; v.perfTemp = true; w.vehicles.push(v); p.enterVehicle(v, w); car = v;
    return (t) => {
      const q = at(pts, (from + t * speed) % len);
      if (!p.inVehicle) { v.sinking = false; v.wrecked = false; p.enterVehicle(v, w); }
      const rp = map.nearestRoadPoint(q.x, q.y, 150, true, true);
      v.x = rp ? rp.x : q.x; v.y = rp ? rp.y : q.y; v.angle = q.ang; v.speed = speed; v.vx = Math.cos(q.ang) * speed; v.vy = Math.sin(q.ang) * speed;
      w.camYaw = q.ang;
    };
  }

  // rijdt of loopt een route en geeft de frametijden; prep() loopt na het inladen, vlak voor de meting (bv. de profiler)
  const prep = async (name, clock) => {
    LOOK = clock || 14; fixWorld();
    const move = await ROUTES[name]();
    mover = () => move(0);
    await sleep(1500); await settle(); await sleep(1500); fixWorld();
    window.__g.move = move;
  };
  const run = async (ms) => {
    const move = window.__g.move, t0 = performance.now();
    mover = (now) => move((now - t0) / 1000);
    H.start(); await sleep(ms); const f = H.stop();
    mover = () => move(ms / 1000);
    return { frames: f.frames, avg: f.avg, p50: f.p50, p95: f.p95, p99: f.p99, max: f.max, over50: f.over50, over100: f.over100, cpuAvg: f.cpuAvg, cpuP50: f.cpuP50, cpuP95: f.cpuP95 };
  };
  const hub = (await imp('multidraw3d').catch(() => ({}))).drawHub;
  window.__g = { prep, run, THREE, sc, map, hub };
  return true;
})();

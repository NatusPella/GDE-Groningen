// Page-helft van scripts/perf/onderdoor_rit.mjs (#1713): rijdt met echte rij-invoer (W/A/D, botsingen en al) onder
// een brug door en houdt per beeld de duur bij. Zet window.__rit. Raakt geen opslag (wegwerpprofiel).
window.__ritKlaar = (async () => {
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  for (let i = 0; i < 3000 && !document.body.classList.contains('game-started'); i++) await sleep(100);
  const D = window.__debug, w = D.world, p = w.player, map = w.map;
  const imp = (f) => import('/js/' + f + '.js');
  const cine = await imp('cinematics'), DN = await imp('daynight'), PM = await imp('pausemenu'), VEH = await imp('vehicle'), RT = await imp('routing');
  w.devInvuln = true; D.input.canLock = () => false;
  setInterval(() => { try { if (cine.isCinematicActive()) cine.skipAllCinematics(); } catch (e) { /* geen film */ } if (PM.isPauseMenuOpen()) PM.closePauseMenu(); w.wanted = 0; }, 200);
  for (let i = 0; i < 25 && w.paused; i++) { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { key: ' ', code: 'Space', bubbles: true })); await sleep(700); }
  const start = document.getElementById('start-screen'); if (start) start.style.display = 'none';
  // GL-aanroepen die het beeld kunnen ophouden: duur en grootte per aanroep (alleen boven 8 ms)
  let gl = [];
  const proto = window.WebGL2RenderingContext.prototype;
  for (const f of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texStorage2D', 'generateMipmap', 'linkProgram', 'getProgramParameter', 'readPixels', 'getError', 'clientWaitSync', 'finish']) {
    const orig = proto[f];
    proto[f] = function (...a) {
      const t = performance.now(), r = orig.apply(this, a), ms = performance.now() - t;
      if (ms > 8) gl.push([f, Math.round(t), Math.round(ms), a.reduce((n, x) => Math.max(n, x && x.byteLength ? x.byteLength : 0), 0)]);
      return r;
    };
  }
  let car = null;
  const keys = () => D.input.keys;
  const release = () => { for (const k of ['w', 'a', 'd', 's']) keys().delete(k); };
  const leave = () => { if (!car) return; release(); if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } } const i = w.vehicles.indexOf(car); if (i >= 0) w.vehicles.splice(i, 1); car = null; };

  // u: { x, y, path } uit de lijst van het meetscript; o: { speed, clock, wacht }
  async function passage(u, o) {
    window.__ping = Date.now();
    leave();
    const path = u.path;
    w.clock = o.clock; try { DN.refreshDayNight(w); } catch (e) { /* oud */ }
    p.x = path[0][0]; p.y = path[0][1]; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.gz = map.groundHeightAt(p.x, p.y, 0) || 0;
    await sleep(o.wacht);
    let pt = null;
    for (let k = 0; k < 20 && !pt; k++) { pt = map.nearestRoadPoint(p.x, p.y, 40, true, true); if (!pt) await sleep(500); }
    if (!pt) return { fout: 'geen weg bij het begin' };
    const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt);
    v.road = null; v.speed = 0; v.perfTemp = true; v.x = path[0][0]; v.y = path[0][1];
    v.angle = Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]);
    w.vehicles.push(v); p.enterVehicle(v, w); car = v;
    const end = path[path.length - 1], prev = path[path.length - 2], ea = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
    try { RT.setUserWaypoint(end[0] + Math.cos(ea) * 600, end[1] + Math.sin(ea) * 600, 'doel'); } catch (e) { /* zonder route */ }
    await sleep(500);
    const frames = [];
    gl = [];
    let i = 0, stil = 0, hulp = 0, passed = false, last = performance.now();
    const t0 = last;
    await new Promise((done, mislukt) => {
      const tick = () => { try {
        const now = performance.now(), ms = now - last; last = now;
        // dichtstbijzijnde padpunt, alleen vooruit
        while (i < path.length - 1 && Math.hypot(path[i + 1][0] - v.x, path[i + 1][1] - v.y) <= Math.hypot(path[i][0] - v.x, path[i][1] - v.y)) i++;
        const q = path[Math.min(path.length - 1, i + 2)];
        let err = Math.atan2(q[1] - v.y, q[0] - v.x) - v.angle;
        err = Math.atan2(Math.sin(err), Math.cos(err));
        const k = keys();
        if (err > 0.07) k.add('d'); else k.delete('d');
        if (err < -0.07) k.add('a'); else k.delete('a');
        if (v.speed < o.speed) k.add('w'); else k.delete('w');
        w.camYaw = v.angle;
        const dist = Math.hypot(v.x - u.x, v.y - u.y);
        if (dist < 15) passed = true;
        frames.push([Math.round(now), Math.round(ms), Math.round(dist), Math.round(v.speed)]);
        // vast (muur, paal) of van de lijn: een stuk verder op het pad zetten; dat telt apart mee
        stil = Math.abs(v.speed) < 1.5 ? stil + ms : 0;
        if (stil > 2500 || Math.hypot(path[i][0] - v.x, path[i][1] - v.y) > 25) {
          i = Math.min(path.length - 2, i + 3); v.x = path[i][0]; v.y = path[i][1]; v.angle = Math.atan2(path[i + 1][1] - v.y, path[i + 1][0] - v.x); v.speed = 6; stil = 0; hulp++;
        }
        if (!p.inVehicle) { v.wrecked = false; p.enterVehicle(v, w); }
        if (i >= path.length - 2 || now - t0 > 60000) return done();
        requestAnimationFrame(tick);
      } catch (e) { release(); mislukt(e); } };
      requestAnimationFrame(tick);
    });
    release();
    const worst = frames.reduce((a, f) => (f[1] > a[1] ? f : a), frames[0]);
    return { t0: Math.round(t0), t1: Math.round(performance.now()), beelden: frames.length, ergste: worst[1], ergsteAt: worst[0], ergsteDist: worst[2], boven50: frames.filter((f) => f[1] > 50).length, boven250: frames.filter((f) => f[1] > 250).length, langzaam: frames.filter((f) => f[1] > 250), passed, hulp,
      gl: gl.sort((a, b) => b[2] - a[2]).slice(0, 8), programs: window.__scene3d.renderer.info.programs.length, hapering: (window.__hitchlog ? window.__hitchlog.entries() : []).slice(-3) };
  }
  window.__rit = { passage, leave };
  return true;
})();

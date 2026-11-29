// Page half of scripts/qa/onzichtbaar_route.mjs (desktop --perf-script body; melding 29-11: "onzichtbare gebouwen en happerende frames"
// op de eerste wandelroute, Zuiderkuipen -> Vismarkt). Loopt de echte looproute (routing.findWalkPath) met de speler op loopsnelheid en
// meet onderweg twee dingen:
//   1. botsingen: waar de wandelbotsing (collision.resolveWalker) de speler verzet, welk gebouw is dat, en staat dat gebouw dan getekend
//      (een detailmesh in de scène, zichtbaar) of valt het terug op de verre laag (een verre tegel met meshes)? Een botser zonder beide is "onzichtbaar".
//   2. frametijden: elke frame boven HITCH_MS, met wat er in die frame veranderde (tegels erbij/eraf, shaderprogramma's, meshes, GC-lange taken).
// window.__oz = { route: [[x, y], ...] | null, from: [x, y], to: [x, y], speed, radius, settle, opts }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
// Nieuw spel starten zoals de speler (GDE_MENU_TEST laat het startscherm staan; zonder start draait alleen de aantrekkelijke vlucht
// en volgt het streamen die camera, niet de speler)
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await sleep(500);
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120 && !document.body.classList.contains('game-started'); i++) {
  if (ss && ss.classList.contains('visible') && window.__menuStart) { window.__menuStart('nieuw'); await sleep(2500); } else await sleep(500);
}
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__oz || {};
const HITCH_MS = CFG.hitchMs || 50;
const cine = await imp('cinematics');
const DN = await imp('daynight');
const ROUTING = await imp('routing');
const COL = await imp('collision');
const UTIL = await imp('util');
const S3 = window.__scene3d;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
w.clock = 14;
w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
if (DN.refreshDayNight) DN.refreshDayNight(w);

// lange taken (GC, tegel-decode op de hoofdtraad) als oorzaak van een hapering
const longTasks = [];
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) longTasks.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* geen longtask */ }

let hold = null, done = false;
const planBy = () => { const by = window.__streamPlanner.stats().by, o = {}; for (const k in by) o[k] = by[k].totalMs; return o; };
const frames = []; // [t, dt, geoVer, programs, meshes]
let last = performance.now();
const progs = () => (S3.renderer.info.programs ? S3.renderer.info.programs.length : 0);
const tick = (now) => {
  w.clock = 14;
  if (hold) { if (p.inVehicle) p.exitVehicle(map, w); p.x = hold.x; p.y = hold.y; p.vx = p.vy = 0; p.vz = 0; }
  frames.push([now, now - last, map.geoVer, progs(), S3.renderer.info.memory ? S3.renderer.info.memory.geometries : 0, CFG.attr && window.__streamPlanner ? planBy() : null]);
  last = now;
  if (!done) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

const from = CFG.from, to = CFG.to;
p.x = from[0]; p.y = from[1]; p.vx = p.vy = 0;
hold = { x: from[0], y: from[1] };
await sleep(CFG.settle || 12000);

let route = CFG.route;
if (!route) {
  const r = ROUTING.findWalkPath(map, from[0], from[1], to[0], to[1]);
  route = r ? r.pts.map((q) => [q[0], q[1]]) : [from, to];
}
// dichte bemonstering van de route
const pts = [];
let len = 0;
for (let i = 0; i < route.length - 1; i++) {
  const a = route[i], b = route[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(d / 0.5));
  for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  len += d;
}
pts.push(route[route.length - 1]);

const R = CFG.radius || 0.45;
const bid = (b) => (b.gid != null ? b.gid : (b.bag || b.osm || '?'));
const info = (b) => ({ gid: bid(b), name: b.name || null, type: b.type || null, h: b.h, hm: b.hm, landmark: !!b.landmark, dropped: !!b.dropped, walk: !!b.walk, rooms: !!b.rooms, bounds: b.bounds.map((v) => Math.round(v)) });
// NB: gebouwen in een statische batch (staticbatch3d.js) zijn met een straal niet te raken; de detailmesh bestaat dan wel in de kaart. Een botser telt
// daarom pas als onzichtbaar zonder detailmesh EN zonder straalraak.
// pixelproef: een straal vanaf de speler (ooghoogte) naar het dichtstbijzijnde stuk wand; raakt hij iets zichtbaars (detailmesh, batch,
// verre laag) tot een meter voorbij de wand, dan staat er iets getekend op de plek waar de speler wordt tegengehouden
const THREE = S3.THREE;
const ray = new THREE.Raycaster();
const visibleChain = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const candidates = (x, y) => {
  const out = [];
  S3.scene.traverse((o) => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.geometry || !visibleChain(o)) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const r = bs.radius * Math.max(o.matrixWorld.getMaxScaleOnAxis(), 1);
    if (Math.hypot(c.x - x, c.z - y) - r > 80) return;
    out.push(o);
  });
  return out;
};
const rayShown = (b, q) => {
  // dichtstbijzijnde punt van het grondvlak
  let best = null;
  for (let i = 0; i < b.pts.length - 1; i++) {
    const c = UTIL.closestPointOnSegment(q[0], q[1], b.pts[i][0], b.pts[i][1], b.pts[i + 1][0], b.pts[i + 1][1]);
    if (!best || c.dist2 < best.dist2) best = c;
  }
  const d = Math.sqrt(best.dist2);
  if (d < 0.05) return { ray: null, why: 'in' };
  const eye = (p.z || 0) + 1.6;
  const o = new THREE.Vector3(q[0], eye, q[1]);
  const dir = new THREE.Vector3(best.x - q[0], 0, best.y - q[1]).normalize();
  ray.set(o, dir); ray.far = d + 2.5; ray.near = 0;
  S3.scene.updateMatrixWorld(true);
  const hit = ray.intersectObjects(candidates(q[0], q[1]), false).find((h) => h.distance > 0.05);
  return { ray: !!hit, d: Math.round(d * 100) / 100, hitDist: hit ? Math.round(hit.distance * 100) / 100 : null, hitName: hit ? (hit.object.name || hit.object.parent && hit.object.parent.name || hit.object.type) : null };
};
const shown = (b, q) => {
  const mesh = S3.buildingMesh ? S3.buildingMesh(b) : null;
  const hidden = S3.buildingHidden ? S3.buildingHidden(b) : false;
  const detail = !!(mesh && mesh.visible && !hidden);
  const far = S3.farLod && S3.farLod.covers ? S3.farLod.covers(b) : null;
  return { detail, far, hidden, mesh: !!mesh, ...rayShown(b, q) };
};
const hits = new Map(); // gid -> { info, n, firstAt, seen: {detail, far} }
const probes = []; // per bemonsterd punt waar de botsing verzette
let pushed = 0;
const t0 = performance.now();
const tStart = t0;
// loop het pad aan loopsnelheid (m/s): per frame de afstand voor die frame
let idx = 0, acc = 0, lastAudit = -99;
const cover = [];
const audited = new Map(); // gid -> { info, ok, none, sample }
const auditAt = (q) => {
  const near = map.buildingsNear(q[0], q[1], CFG.auditR || 40).filter((b) => !audited.has(String(bid(b))) && !b.dropped);
  if (!near.length) return;
  S3.scene.updateMatrixWorld(true);
  const cand = candidates(q[0], q[1]);
  for (const b of near) {
    let best = null;
    for (let i = 0; i < b.pts.length - 1; i++) { const c = UTIL.closestPointOnSegment(q[0], q[1], b.pts[i][0], b.pts[i][1], b.pts[i + 1][0], b.pts[i + 1][1]); if (!best || c.dist2 < best.dist2) best = c; }
    const d = Math.sqrt(best.dist2);
    if (d < 0.5 || d > (CFG.auditR || 40)) continue; // alleen wat aan de straat staat en buiten staat
    const dir = new THREE.Vector3(best.x - q[0], 0, best.y - q[1]).normalize();
    ray.set(new THREE.Vector3(q[0], (p.z || 0) + 1.6, q[1]), dir); ray.far = d + 2.5; ray.near = 0;
    const hit = ray.intersectObjects(cand, false).find((h) => h.distance > 0.05);
    const key = String(bid(b));
    const m = S3.buildingMesh ? S3.buildingMesh(b) : null;
    audited.set(key, { ...info(b), d: Math.round(d), at: [Math.round(q[0]), Math.round(q[1])], ok: !!hit, hasMesh: !!m, meshVisible: !!(m && m.visible), far: S3.farLod && S3.farLod.covers ? S3.farLod.covers(b) : null });
  }
};
const SPEED = CFG.speed || 5;
let prevT = performance.now();
const walkDone = new Promise((res) => {
  const step = (now) => {
    const dt = Math.min(0.1, (now - prevT) / 1000); prevT = now;
    acc += SPEED * dt;
    while (acc >= 0.5 && idx < pts.length - 1) { idx++; acc -= 0.5; }
    const q = pts[idx];
    hold = { x: q[0], y: q[1] };
    // de botsing zoals de speler ze krijgt: als resolveWalker het punt verzet, is er een wand
    const [rx, ry] = COL.resolveWalker(q[0], q[1], R, map, 0, 0, null, p.z || 0, 0);
    const moved = Math.hypot(rx - q[0], ry - q[1]);
    if (moved > 0.02) {
      pushed++;
      for (const b of map.buildingsNear(q[0], q[1], R + 2)) {
        const bb = b.bounds;
        if (q[0] < bb[0] - R - 0.1 || q[0] > bb[2] + R + 0.1 || q[1] < bb[1] - R - 0.1 || q[1] > bb[3] + R + 0.1) continue;
        let d = Infinity;
        for (let i = 0; i < b.pts.length - 1; i++) d = Math.min(d, UTIL.closestPointOnSegment(q[0], q[1], b.pts[i][0], b.pts[i][1], b.pts[i + 1][0], b.pts[i + 1][1]).dist2);
        d = Math.sqrt(d);
        if (!(d < R + 0.05 || UTIL.pointInPolygon(q[0], q[1], b.pts))) continue;
        const key = String(bid(b));
        let h = hits.get(key);
        if (!h) { h = { ...info(b), n: 0, at: [Math.round(q[0]), Math.round(q[1])], detail: 0, far: 0, none: 0, t: Math.round(now - tStart) }; hits.set(key, h); }
        h.n++;
        if (h.n === 1 || h.n % 30 === 0) { const s = shown(b, q); if (s.ray === false && !s.mesh) { h.none++; if (!h.sample) h.sample = { at: [Math.round(q[0]), Math.round(q[1])], ...s }; } else h.seenOk = (h.seenOk || 0) + 1; h.lastShown = s; }
      }
    }
    if (CFG.audit && idx - lastAudit >= 40) {
      lastAudit = idx; auditAt(q);
      const nb = map.buildingsNear(q[0], q[1], 40);
      cover.push({ i: idx, at: [Math.round(q[0]), Math.round(q[1])], near: nb.length, mesh: nb.filter((b) => S3.buildingHas(b)).length, detailR: Math.round(S3.dists().buildingDetailR), speed: +S3.dists().speed.toFixed(1) });
      if (CFG.shots && cover.length % 3 === 1) console.log('[capture] route-' + String(cover.length).padStart(2, '0'));
    }
    if (idx >= pts.length - 1) res(); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});
await walkDone;
const walkMs = performance.now() - tStart;
hold = null; done = true; clearInterval(skipper);

// hitches uit de framelijst
const hitches = [];
for (let i = 1; i < frames.length; i++) {
  const f = frames[i], prev = frames[i - 1];
  if (f[0] < tStart || f[1] < HITCH_MS) continue;
  const lt = longTasks.filter((l) => l[0] + l[1] >= prev[0] && l[0] <= f[0]).reduce((a, l) => a + l[1], 0);
  hitches.push({ t: Math.round(f[0] - tStart), dt: Math.round(f[1]), tiles: f[2] - prev[2], programs: f[3] - prev[3], geometries: f[4] - prev[4], longTaskMs: Math.round(lt), spend: f[5] && prev[5] ? Object.fromEntries(Object.keys(f[5]).map((k) => [k, +(f[5][k] - (prev[5][k] || 0)).toFixed(1)]).filter((e) => e[1] > 0.5)) : undefined });
}
const dts = frames.filter((f) => f[0] >= tStart).map((f) => f[1]).sort((a, b) => a - b);
const aud = [...audited.values()];
const pct = (q) => dts.length ? Math.round(dts[Math.min(dts.length - 1, Math.floor(dts.length * q))] * 10) / 10 : 0;
const list = [...hits.values()];
return JSON.stringify({
  routeM: Math.round(len), walkS: Math.round(walkMs / 100) / 10, pushedSamples: pushed, speed: SPEED,
  frames: dts.length, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: dts.length ? Math.round(dts[dts.length - 1]) : 0,
  hitchCount: hitches.length, hitches: hitches.slice(0, 80),
  blockers: list.length, invisible: list.filter((h) => h.none > 0).map((h) => ({ ...h })), hidden: list.filter((h) => h.lastShown && h.lastShown.hidden).length,
  allBlockers: list, cover, audited: aud.length, auditMiss: aud.filter((a) => !a.ok && !a.hasMesh), // geen detailmesh en geen raak: verdacht (een gebatcht gebouw heeft wel een mesh maar geen raakbare geometrie)
  noMeshSeen: aud.filter((a) => !a.hasMesh).length,
});

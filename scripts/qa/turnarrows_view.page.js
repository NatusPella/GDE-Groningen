// Page half van scripts/qa/turnarrows_view.mjs (desktop --perf-script body; G41). Per scenario: de speler op de route een eindje voor een
// afslag, de camera naar de pijl, een beeld met de pijlen aan en een met ze uit, en het aantal draw calls met en zonder pijlen.
// window.__taCfg = { scen: [{ naam, van: [x, y], naar: [x, y] }], settle } staat ervoor. Opslag: wegwerpprofiel (GDE_TEST_PROFILE).
const CFG = window.__taCfg;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 900 && !(window.__debug && window.__debug.world && window.__debug.world.map && window.__scene3d); i++) await sleep(100);
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) { if (i % 30 === 5) key('Enter', 'Enter'); await sleep(100); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
for (let i = 0; i < 25 && w.paused; i++) { key(' ', 'Space'); await sleep(200); }
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
const DN = await imp('daynight');
const RT = await imp('routing');
const ST = await imp('settings');
const TA = await imp('turnarrows');
const LW = await imp('loadwait');
// wait until the load screen of a jump is gone and the streaming has settled
const settled = async (min = 1500) => { await sleep(min); for (let i = 0; i < 600 && LW.loadScreenOpen(document); i++) await sleep(100); await sleep(1500); };
const errors = [];
window.addEventListener('error', (e) => { errors.push(String(e.message)); });
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
let hold = null, done = false;
const tick = () => {
  if (hold) { p.x = hold.x; p.y = hold.y; p.vx = p.vy = 0; p.angle = hold.a; w.camYaw = hold.a; if ('camPitch' in w) w.camPitch = hold.pitch ?? w.camPitch; }
  w.clock = 14;
  if (DN.refreshDayNight) DN.refreshDayNight(w);
  if (!done) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
const teleport = (x, y) => { if (p.inVehicle) p.exitVehicle(map, w); p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0; };
// a point `back` metres before distance `d` along the route points
function along(pts, d) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + l >= d) { const t = (d - acc) / (l || 1); return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t }; }
    acc += l;
  }
  return { x: pts[0][0], y: pts[0][1] };
}
// draw calls of the scene pass (renderer.info is reset per render; the post-fx pass is last): count what the scene would draw
const calls = async () => { const sc = window.__scene3d.scene; let n = 0; sc.traverseVisible((o) => { if (o.isMesh || o.isLine || o.isPoints) n++; }); return n; };
const results = { scen: [] };
RT.setRoutePrefs({ planMode: 'drive' });
for (const S of CFG.scen) {
  ST.setSetting('routeArrows', true);
  teleport(S.van[0], S.van[1]);
  hold = { x: S.van[0], y: S.van[1], a: 0 };
  await settled();
  RT.setUserWaypoint(S.naar[0], S.naar[1], S.naam);
  await sleep(CFG.settle);
  let ahead = RT.getRouteAhead(400);
  let turns = ahead ? TA.turnsAhead(ahead, 400, 1) : [];
  const res = { naam: S.naam, route: ahead ? ahead.length : 0, eerste: turns[0] || null };
  if (turns[0]) {
    // stand 28 m before the corner on the route, look at the arrow
    const at = along(ahead, Math.max(0, turns[0].dist - 28));
    teleport(at.x, at.y);
    const a = Math.atan2(turns[0].y - at.y, turns[0].x - at.x);
    hold = { x: at.x, y: at.y, a };
    await settled(2500);
    ahead = RT.getRouteAhead(400);
    turns = ahead ? TA.turnsAhead(ahead) : [];
    res.pijlen = turns.map((q) => ({ side: q.side, dist: Math.round(q.dist) }));
    if (PM.isPauseMenuOpen()) PM.closePauseMenu();
    res.callsAan = await calls();
    const mesh = window.__scene3d.scene.getObjectByName('routepijlen');
    res.mesh = mesh ? { visible: mesh.visible, count: mesh.count, tris: mesh.geometry.index ? mesh.geometry.index.count / 3 : mesh.geometry.attributes.position.count / 3 } : null;
    console.log('[capture] ta-' + S.naam + '-aan');
    await sleep(900);
    ST.setSetting('routeArrows', false);
    await sleep(800);
    res.callsUit = await calls();
    res.meshUit = mesh ? { visible: mesh.visible } : null;
    console.log('[capture] ta-' + S.naam + '-uit');
    await sleep(900);
    ST.setSetting('routeArrows', true);
  }
  results.scen.push(res);
  RT.clearUserWaypoint();
  await sleep(400);
}
done = true;
clearInterval(skipper);
results.errors = errors;
return JSON.stringify(results);

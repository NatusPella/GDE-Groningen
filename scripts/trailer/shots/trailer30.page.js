// Aanvullende clips voor de gameplaytrailer van 30-11 (nieuw verhaal, loopbanen, voertuigen, plekken, haltes).
// Draait los in de REPL (repl_shot.mjs); de hulpjes carRun/uiRun komen uit gameplay.page.js en worden daarom
// samen met dit bestand geladen: gebruik .scr/queue.sh met het gecombineerde bestand (zie scripts/trailer/shots/trailer30.sh).

const T30 = {};
T30.stand = (c, { x, y, a = 0, clock = 17, weather = 'helder' }) => { c.calmPolice(); c.leave(); c.releaseCam(); c.clock(clock); c.weather(weather); c.placePlayer(x, y, a); };

// een vrij zwevende camera rond een plek; build(P, o) geeft de camerafunctie, P(dx, dy, dz) = punt t.o.v. de plek op grondhoogte
async function scenic(c, { name, x, y, clock = 17.8, weather = 'helder', dur = 3.5, build, wait = 150, hud = false, clear = 0, before = null }) {
  await c.resetUi();
  T30.stand(c, { x, y, a: 0, clock, weather });
  c.hud(hud);
  if (clear) c.clearArea(x, y, clear);
  const P = (dx, dy, dz = 0) => ({ x: x + dx, y: y + dy, z: c.groundZ(x + dx, y + dy) + dz });
  c.camera(build(P, { x, y }));
  await c.settle({ label: name, frames: wait, max: 3600 });
  if (before) await before();
  await c.begin(name);
  await c.play(dur, null);
  return c.end();
}
const gz = (c, o) => c.groundZ(o.x, o.y);

// --- plekken --------------------------------------------------------------------------------------------------------
shot('n-museum', async (c) => scenic(c, { name: 'n-museum', x: 83, y: 803, clock: 18.6, dur: 3.6,
  build: (P, o) => c.rig.orbit(o, { r: 85, z: gz(c, o) + 20, a0: 3.9, sweep: -0.8, dur: 3.6, lookZ: gz(c, o) + 12, fov: 52 }) }));
shot('n-euroborg', async (c) => scenic(c, { name: 'n-euroborg', x: 1798, y: 1458, clock: 18.9, dur: 3.6, wait: 200,
  build: (P, o) => c.rig.orbit(o, { r: 150, z: gz(c, o) + 38, a0: 0.4, sweep: 0.9, dur: 3.6, lookZ: gz(c, o) + 8, fov: 50 }) }));
shot('n-forum', async (c) => scenic(c, { name: 'n-forum', x: 357, y: 58, clock: 17.4, dur: 3.2,
  build: (P) => c.rig.dolly(P(-70, 40, 4), P(-40, 70, 9), P(10, 0, 18), P(0, 0, 20), { dur: 3.2, fov: 54 }) }));
shot('n-markt-avond', async (c) => scenic(c, { name: 'n-markt-avond', x: 101, y: 77, clock: 20.9, dur: 3.4, wait: 200,
  build: (P, o) => c.rig.orbit(o, { r: 48, z: gz(c, o) + 7, a0: 0.2, sweep: 0.9, dur: 3.4, lookZ: gz(c, o) + 4, fov: 56 }) }));
shot('n-plantsoen', async (c) => scenic(c, { name: 'n-plantsoen', x: 121, y: -725, clock: 17.3, dur: 3.4, wait: 200,
  build: (P) => c.rig.dolly(P(-22, -8, 1.6), P(20, -2, 2.0), P(0, 4, 2.2), P(34, 6, 2.2), { dur: 3.4, fov: 58 }) }));
shot('n-zonsondergang', async (c) => scenic(c, { name: 'n-zonsondergang', x: 214, y: 10, clock: 19.9, dur: 5, wait: 200,
  build: (P, o) => c.rig.orbit(o, { r: 260, z: gz(c, o) + 120, a0: 3.3, sweep: -0.55, dur: 5, lookZ: gz(c, o) + 30, fov: 48 }) }));
shot('n-martinitoren-dag', async (c) => scenic(c, { name: 'n-martinitoren-dag', x: 214, y: 40, clock: 15.2, dur: 3, wait: 200,
  build: (P) => c.rig.dolly(P(-40, 50, 2.0), P(-20, 30, 2.4), P(0, -30, 50), P(0, -30, 62), { dur: 3, fov: 62 }) }));
shot('n-terras', async (c) => scenic(c, { name: 'n-terras', x: 18, y: 258, clock: 18.4, dur: 3.2, wait: 220,
  build: (P) => c.rig.dolly(P(-14, 14, 1.7), P(8, 12, 1.9), P(8, -4, 1.5), P(20, -2, 1.5), { dur: 3.2, fov: 56 }) }));

// --- haltes en perrons: instappende reizigers (boarding.js, boarding3d.js: wachtenden lopen naar de deur en verdwijnen erin) ----------
shot('n-perron', async (c) => {
  await c.resetUi();
  const R = await import('/js/railway.js');
  const bd = await import('/js/boarding3d.js');
  T30.stand(c, { x: -45, y: 940, a: 0, clock: 16.4 });
  c.hud(false);
  await c.settle({ label: 'n-perron-pre', frames: 200, max: 3600 });
  let tr = null, n = 0;
  for (; n < 36000; n++) {
    await c.advance({ capture: false });
    if (n % 20) continue;
    const cand = R.getTrains().filter((t) => t.state === 'dwell' && Math.hypot(t.x - -45, t.y - 956) < 140);
    if (cand.length && bd.instapStats().wissels > 0) { tr = cand[0]; break; }
  }
  if (!tr) return 'geen trein met instappers (' + n + ' beelden)';
  const at = () => { const q = R.routePoint(tr.route, tr.c); return { x: q[0], y: q[1], z: R.railZ(q[0], q[1]) || c.groundZ(q[0], q[1]) }; };
  const p0 = at();
  c.placePlayer(p0.x, p0.y, 0);
  const pose = () => { const p = at(); c.player.x = p.x; c.player.y = p.y; return { position: { x: p.x + 11, y: p.y + 7, z: p.z + 2.4 }, lookAt: { x: p.x, y: p.y, z: p.z + 1.6 }, fov: 52 }; };
  c.camera(pose);
  await c.settle({ label: 'n-perron', frames: 40, max: 1200 });
  await c.begin('n-perron');
  await c.play(3.2, null);
  const r = await c.end();
  return { ...r, wachten: n, route: tr.route && tr.route.name };
});

// --- voertuigen: fiets en scooter e.a. over een echte route (carRun uit gameplay.page.js) ----------------------------------------------
shot('n-fiets', async (c) => carRun(c, { name: 'n-fiets', model: 'stadsfiets', a: [101, 77], b: [300, 120], clock: 17.6, dur: 3.4, top: 6, lead: 3, grip: 4,
  rig: (v) => c.cutCam([[0, () => c.rig.chase(() => v, { dist: 5, height: 1.7, lag: 0.12, fov: 62 })], [1.8, () => c.rig.side(() => v, { dist: 4.2, height: 1.1, fov: 50, left: true, ahead: 1 })]]) }));
shot('n-scooter', async (c) => carRun(c, { name: 'n-scooter', model: 'snorscooter', a: [300, 120], b: [900, 300], clock: 18.1, dur: 3.2, top: 11, lead: 3,
  rig: (v) => c.cutCam([[0, () => c.rig.chase(() => v, { dist: 6, height: 1.9, lag: 0.12, fov: 64 })], [1.6, () => c.rig.side(() => v, { dist: 4.6, height: 1.2, fov: 50, ahead: 1.5 })]]) }));
shot('n-taxi', async (c) => carRun(c, { name: 'n-taxi', model: 'taxi', a: [17, 300], b: [360, 160], clock: 21.0, dur: 3, top: 14, lead: 4,
  rig: (v) => c.cutCam([[0, () => c.rig.chase(() => v, { dist: 8, height: 2.2, lag: 0.14, fov: 62 })], [1.5, () => c.rig.side(() => v, { dist: 6, height: 1.3, fov: 48, left: true, ahead: 2 })]]) }));
shot('n-ambulance', async (c) => carRun(c, { name: 'n-ambulance', model: 'ambulance', a: [300, 120], b: [900, 300], clock: 14.2, dur: 3, top: 15, lead: 4,
  rig: (v) => c.rig.chase(() => v, { dist: 9, height: 2.6, lag: 0.14, fov: 62 }) }));
shot('n-bezorgbus', async (c) => carRun(c, { name: 'n-bezorgbus', model: 'bezorgbus', a: [300, 120], b: [900, 300], clock: 10.4, dur: 3, top: 13, lead: 4,
  rig: (v) => c.rig.chase(() => v, { dist: 9, height: 2.6, lag: 0.14, fov: 62 }) }));
shot('n-tankwagen', async (c) => carRun(c, { name: 'n-tankwagen', model: 'tankwagen', a: [17, 300], b: [360, 160], clock: 16.8, dur: 3, top: 11, lead: 4,
  rig: (v) => c.rig.side(() => v, { dist: 11, height: 2.4, fov: 52, left: true, ahead: 2 }) }));
shot('n-trekkerlimo', async (c) => carRun(c, { name: 'n-trekkerlimo', model: 'trekkerlimo', a: [300, 120], b: [900, 300], clock: 17.0, dur: 3, top: 11, lead: 4,
  rig: (v) => c.rig.chase(() => v, { dist: 9, height: 2.8, lag: 0.14, fov: 60 }) }));

// --- schermen van het spel (menu): loopbanen, land en bedrijf, voetbal, activiteiten, veroverd ---------------------------------------
const MENU = (name, tab, dur = 2.6, extra = {}) => shot(name, async (c) => {
  T30.stand(c, { x: 130, y: 95, a: 0.5, clock: 17.6 });
  const pm = await import('/js/pausemenu.js');
  c.releaseCam(); c.hud(false);
  await c.settle({ label: name, frames: 20 });
  pm.openPauseMenu(tab, extra.opts || {});
  for (let i = 0; i < 50; i++) await c.advance({ capture: false });
  if (extra.pre) await extra.pre(c);
  await c.begin(name);
  const run = c.cueRunner(extra.cues || []);
  await c.play(dur, (t) => run(t));
  const r = await c.end();
  await c.resetUi();
  return r;
});
MENU('u10-loopbaan', 'loopbaan', 2.8);
MENU('u11-boerderij', 'boerderij', 2.4);
MENU('u12-voetbal', 'voetbal', 2.4);
MENU('u13-veroverd', 'veroverd', 2.4);
MENU('u14-activiteiten', 'todo', 2.4);
MENU('u15-opdrachten', 'verhaal', 2.4);

// --- titel en einde -----------------------------------------------------------------------------------------------------------------------
shot('n-titel', async (c) => {
  await c.resetUi();
  c.hud(false);
  await c.settle({ label: 'n-titel', frames: 5 });
  await c.begin('n-titel');
  const run = c.cueRunner([[0.0, () => c.endCard({ line: 'ZOMER VOL MISDAAD', sub: '', age: false })]]);
  await c.play(3.2, (t) => run(t));
  const r = await c.end();
  c.clearOverlay();
  return r;
});
shot('n-eind', async (c) => {
  await c.resetUi();
  c.hud(false);
  await c.settle({ label: 'n-eind', frames: 5 });
  await c.begin('n-eind');
  const run = c.cueRunner([[0.0, () => c.endCard({ line: 'GRATIS TE SPELEN IN JE BROWSER', sub: 'natuspella.github.io/GDE-Groningen', age: true })]]);
  await c.play(3.4, (t) => run(t));
  const r = await c.end();
  c.clearOverlay();
  return r;
});

// --- meer streken (korte vluchten laag boven het land; streekRun uit gameplay.page.js) ----------------------------------------------------
const STREKEN30 = {
  'k-winschoten': { lat: 53.1436, lon: 7.0347, hdg: 90, z: 26, ahead: 100 },
  'k-kollum': { lat: 53.2915, lon: 6.1523, hdg: 20, z: 22, ahead: 90 },
  'k-waddenzee': { lat: 53.4640, lon: 6.5400, hdg: 280, z: 30, ahead: 130 },
  'k-garnwerd': { lat: 53.3400, lon: 6.5300, hdg: 160, z: 20, ahead: 90 },
};
for (const [k, v] of Object.entries(STREKEN30)) shot(k, async (c) => streekRun(c, { name: k, ...v }));

// --- lucht: de ballon bij Eelde (E: instappen, spatie = brander) en het vliegtuig van de baan (W gas, spatie = neus omhoog) ---------------------
shot('n-ballon', async (c) => {
  await c.resetUi();
  const VB = await import('/js/vehicle_balloon.js');
  const BR = await import('/js/balloonride.js');
  const s = VB.EELDE_SITE;
  T30.stand(c, { x: s.x + 5, y: s.y, a: 0, clock: 18.2 });
  c.hud(false);
  await c.settle({ label: 'ballon-pre', frames: 240, max: 3600 });
  let cr = null;
  for (let i = 0; i < 600 && !cr; i++) { await c.advance({ capture: false }); cr = BR.nearestCraft(c.world, s.x, s.y, 60); }
  if (!cr) return 'geen mand bij Eelde';
  c.placePlayer(cr.x + 2.5, cr.y, 0);
  for (let i = 0; i < 30; i++) await c.advance({ capture: false });
  let ok = false;
  try { ok = BR.tryBalloonBoard(c.world); } catch (e) { return 'instappen mislukt: ' + e.message; }
  const inp = c.M.inp;
  inp.sendKey('keydown', ' ');
  for (let i = 0; i < 60 * 9; i++) await c.advance({ capture: false });
  const pose = (t) => { const a = 2.2 + t * 0.35; return { position: { x: cr.x + Math.cos(a) * 26, y: cr.y + Math.sin(a) * 26, z: cr.z + 4 }, lookAt: { x: cr.x, y: cr.y, z: cr.z + 7 }, fov: 56 }; };
  c.camera(pose);
  await c.settle({ label: 'n-ballon', frames: 20, max: 1200 });
  await c.begin('n-ballon');
  await c.play(3.6, null);
  const r = await c.end();
  inp.sendKey('keyup', ' ');
  return { ...r, boarded: ok, z: Math.round(cr.z) };
});
shot('n-vliegtuig', async (c) => {
  await c.resetUi();
  const R = await import('/js/rdnew.js');
  const ex = 1764.5, ey = 9959.9;
  T30.stand(c, { x: ex, y: ey, a: 0, clock: 17.6 });
  c.hud(false);
  await c.settle({ label: 'vliegtuig-pre', frames: 300, max: 3600 });
  let v = null;
  for (let i = 0; i < 600 && !v; i++) { await c.advance({ capture: false }); v = c.world.vehicles.find((q) => q.isPlane && q.playerOwned); }
  if (!v) return 'geen vliegtuig bij ' + Math.round(ex) + ',' + Math.round(ey);
  c.placePlayer(v.x + 3, v.y, 0);
  c.enter(v);
  const inp = c.M.inp, keys = new Set();
  const hold = (k, on) => { if (on && !keys.has(k)) { inp.sendKey('keydown', k); keys.add(k); } else if (!on && keys.has(k)) { inp.sendKey('keyup', k); keys.delete(k); } };
  const tick = () => { const agl = (v.z || 0) - c.groundZ(v.x, v.y); hold('w', true); hold(' ', (v.speed || 0) > 33 && agl < 70); };
  c.camera(c.cutCam([[0, () => c.rig.chase(() => v, { dist: 22, height: 6, lag: 0.25, fov: 58, lookZ: 1 })], [1.9, () => c.rig.side(() => v, { dist: 24, height: 3, fov: 46, ahead: 3, lookZ: 1, left: true })]]));
  await c.settle({ label: 'n-vliegtuig', frames: 20, max: 1200 });
  let air = 0;
  for (let i = 0; i < 60 * 70 && air < 60 * 2.5; i++) { tick(); await c.advance({ capture: false }); if ((v.z || 0) - c.groundZ(v.x, v.y) > 12) air++; }
  await c.begin('n-vliegtuig');
  await c.play(3.8, () => tick());
  const r = await c.end();
  for (const k of [...keys]) hold(k, false);
  return { ...r, agl: Math.round((v.z || 0) - c.groundZ(v.x, v.y)), speed: +(v.speed || 0).toFixed(1) };
});

// --- meer minigames (miniRun uit gameplay.page.js): penalty's bij het Euroborgstadion en padel ----------------------------------------------
const MINI30 = {
  'm-penalty': { id: 'penalty', plan: [[0.3, 0.7, ' ']], clock: 17 },
  'm-padel': { id: 'padel', plan: [[0.3, 0.6, ' '], [1.0, 1.4, 'd']], clock: 16.5 },
};
for (const [k, v] of Object.entries(MINI30)) shot(k, async (c) => miniRun(c, { name: k, ...v }));

// --- miniaturen voor YouTube (1920x1080 PNG met het logo van het spel en een grote Nederlandse regel; thumbs.mjs maakt er 1280x720 van) ----------
async function thumbShot(c, { name, x, y, clock, build, line, pos = 'links', wait = 200 }) {
  await c.resetUi();
  T30.stand(c, { x, y, a: 0, clock });
  c.hud(false);
  const P = (dx, dy, dz = 0) => ({ x: x + dx, y: y + dy, z: c.groundZ(x + dx, y + dy) + dz });
  c.camera(build(P, { x, y }));
  await c.settle({ label: name, frames: wait, max: 3600 });
  for (let i = 0; i < 30; i++) await c.advance({ capture: false });
  await c.thumbOverlay({ pos, line });
  for (let i = 0; i < 40; i++) await c.advance({ capture: false });
  await c.png(name);
  c.clearOverlay();
  return { thumb: name };
}
shot('t30-a', async (c) => thumbShot(c, { name: 't30-a', x: 214, y: 10, clock: 19.2, line: 'ONTDEK JEZELF IN GRUNN', pos: 'links',
  build: (P, o) => c.rig.orbit(o, { r: 240, z: c.groundZ(o.x, o.y) + 90, a0: 3.9, sweep: 0, dur: 1, lookZ: c.groundZ(o.x, o.y) + 45, fov: 50 }) }));
shot('t30-b', async (c) => thumbShot(c, { name: 't30-b', x: 83, y: 803, clock: 18.4, line: 'EEN ZOMER IN GRUNN. KON MINDER.', pos: 'rechts',
  build: (P, o) => c.rig.orbit(o, { r: 85, z: c.groundZ(o.x, o.y) + 14, a0: 3.4, sweep: 0, dur: 1, lookZ: c.groundZ(o.x, o.y) + 12, fov: 54 }) }));

// --- de frietwagen (stock-voertuig fjordfrituur) geparkeerd op de Vismarkt, met mensen eromheen --------------------------------------------
shot('n-snackwagen', async (c) => {
  await c.resetUi();
  const w = c.world;
  T30.stand(c, { x: 17, y: 262, a: 0.4, clock: 17.2 });
  c.hud(false);
  await c.settle({ label: 'n-snack-pre', frames: 60 });
  const row = c.findRow(17, 262, 12, 8, { R: 60 });
  const at = row ? { x: row.x, y: row.y, a: row.a } : { x: 17, y: 262, a: 0 };
  c.clearArea(at.x, at.y, 14);
  const v = c.spawn('fjordfrituur', at.x, at.y, at.a + Math.PI / 2, { onRoad: false });
  v.parked = true; v.driver = 'cine'; v.speed = 0;
  c.placePlayer(at.x + 6, at.y + 6, 0);
  const o = { x: at.x, y: at.y };
  c.camera(c.rig.orbit(o, { r: 10, z: c.groundZ(o.x, o.y) + 2.2, a0: 0.4, sweep: 0.8, dur: 3.2, lookZ: c.groundZ(o.x, o.y) + 1.6, fov: 54 }));
  await c.settle({ label: 'n-snackwagen', frames: 90 });
  await c.begin('n-snackwagen');
  await c.play(3.2, null);
  const r = await c.end();
  w.vehicles = w.vehicles.filter((q) => q !== v);
  return { ...r, row: !!row };
});

// --- boten op het Reitdiep (boatRun uit gameplay.page.js): sneller en lager dan de rondvaartboot ------------------------------------------
shot('n-speedboot', async (c) => boatRun(c, { name: 'n-speedboot', x: -5019, y: -9741, dur: 3.4, lead: 3, boat: 'speedboot', top: 14, clock: 18.6,
  rig: (v) => c.cutCam([[0, () => c.rig.chase(() => v, { dist: 11, height: 3.0, lag: 0.15, fov: 62, lookZ: 0.6 })], [1.7, () => c.rig.side(() => v, { dist: 9, height: 1.2, fov: 48, ahead: 3, lookZ: 0.8, left: true })]]) }));
shot('n-zeilboot', async (c) => boatRun(c, { name: 'n-zeilboot', x: -5019, y: -9741, dur: 3.4, lead: 3, boat: 'zeilboot', top: 6, clock: 19.3,
  rig: (v) => c.rig.side(() => v, { dist: 13, height: 2.4, fov: 50, ahead: 3, lookZ: 2.2, left: true }) }));

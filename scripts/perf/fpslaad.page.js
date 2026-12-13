// Page half van scripts/perf/fpslaad.mjs (desktop --perf-script body, met scripts/perf/hook.js als --bench-eval; #1460, F4l):
// laadtijd tot spel-gestart (window.__loadMarks.gameStart, met de echte opwarm via ?warm) en daarna een vaste route met vaste
// klok en weer, per fase de frametijden (hook.js: interval tussen beelden en hoofdthreadtijd per beeld):
//   stad-dag (te voet, 14:00), stad-nacht (dezelfde weg, 23:00), platteland (auto, Loppersum-Appingedam), water (boot bij Zoutkamp)
//   en binnen (de kamerset van M18.intro als tussenfilmpje: een kamer met eigen vloer, dus de binnensnede staat aan)
//   en voetbal-wedstrijd (11 tegen 11 in de Euroborg met publiek, #1115).
// De speler wordt elk beeld langs een vaste lijn gezet (zoals routes.js), zodat elke run dezelfde plekken ziet.
// window.__fl = { dur: <ms per fase>, only: 'stad-dag,...' }. Raakt geen opslag (wegwerpprofiel van de runner).
const H = window.__perfHook;
const CFG = window.__fl || {};
const DUR = Number(CFG.dur) || 15000;
const ONLY = String(CFG.only || '').split(',').filter(Boolean);
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 12) errs.push(a.map(String).join(' ').slice(0, 240)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 12) errs.push(String(e.message)); });

for (let i = 0; i < 3000 && !document.body.classList.contains('game-started'); i++) await sleep(100);
const marks = JSON.parse(JSON.stringify(window.__loadMarks || {}));
delete marks.stappen;
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sc = window.__scene3d; const r = sc.renderer;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const DN = await imp('daynight');
const PM = await imp('pausemenu');
const VEH = await imp('vehicle');
const SP = await imp('scene3d').catch(() => null);
const IC = await imp('interiorcut3d').catch(() => null);
const { PL = (l) => l } = await imp('worldframe').catch(() => ({}));
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();

// de opening van een nieuw spel overslaan (die meten F4b/F4c)
for (let i = 0; i < 60; i++) {
  if (cine.isCinematicActive()) cine.skipAllCinematics();
  else if (i > 8) break;
  await sleep(500);
}
let skipOn = true;
let opwarmMs = null, opwarmRij = null; // G21: de wachttijd op de opwarmrij in de binnenfase
const skipper = setInterval(() => { try { if (skipOn && cine.isCinematicActive()) cine.skipAllCinematics(); } catch (e) { /* geen film */ } }, 100);
for (let i = 0; i < 25 && w.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const startScreen = document.getElementById('start-screen'); if (startScreen) startScreen.style.display = 'none';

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
let mover = null;
let done = false;
const tick = () => {
  if (PM.isPauseMenuOpen()) PM.closePauseMenu();
  D.input.mouse.y = innerHeight * 0.4;
  if (mover) mover(performance.now());
  if (!done) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
// wacht zoals de speler achter het laadscherm: tot gebouwen, wegen en tegels rond de speler er zijn (met een bovengrens)
const settle = async (maxMs = 20000) => {
  const t0 = performance.now();
  while (performance.now() - t0 < maxMs) {
    const pend = SP && SP.streamPending ? SP.streamPending() : null;
    const tiles = map && map.tileQueue ? map.tileQueue.size : 0;
    const store = map && map.store ? map.store.queue.length + map.store.active : 0;
    if ((!pend || pend.buildings + pend.roads === 0) && tiles === 0 && store === 0) break;
    await sleep(200);
  }
  return Math.round(performance.now() - t0);
};
const measure = async (ms) => {
  const f0 = r.info.programs.length;
  H.start();
  await sleep(ms);
  const res = H.stop();
  return { frames: res.frames, avg: res.avg, p50: res.p50, p95: res.p95, p99: res.p99, max: res.max, over50: res.over50, over100: res.over100,
    cpuAvg: res.cpuAvg, cpuP50: res.cpuP50, cpuP95: res.cpuP95, cpuP99: res.cpuP99, longTasks: res.longTasks, longMax: res.longMax,
    programsAdded: r.info.programs.length - f0, calls: r.info.render.calls };
};
const phases = {};
const phase = async (name, clock, setup, move, teardown, opts = {}) => {
  if (ONLY.length && !ONLY.includes(name)) return;
  try {
    LOOK = clock; fixWorld();
    const ctx = await setup();
    let t0 = Infinity;
    mover = move ? (now) => move(ctx, Math.max(0, (now - t0) / 1000)) : null;
    const settleMs = await settle();
    await sleep(1200);
    fixWorld();
    t0 = performance.now();
    if (opts.before) await opts.before(ctx);
    const res = await measure(opts.dur || DUR);
    res.settleMs = settleMs;
    res.cutVolumes = IC ? IC.CUT_UNIFORMS.uIntN.value : null;
    res.at = [Math.round((p.inVehicle || p).x), Math.round((p.inVehicle || p).y)];
    if (opts.note) res.note = opts.note(ctx);
    mover = null;
    if (teardown) await teardown(ctx);
    phases[name] = res;
  } catch (e) {
    mover = null;
    phases[name] = { error: String((e && e.message) || e) };
  }
};

// stad te voet: de foot-route van routes.js (Grote Markt en omgeving), 6 m/s
const FOOT = PL([[167, 283], [121, 193], [105, 161], [100, 77], [124, 7], [134, 36]]);
const walk = (c, t) => { const q = at(FOOT, t * 6); p.x = q.x; p.y = q.y; p.angle = q.ang; w.camYaw = q.ang; };
await phase('stad-dag', 14, async () => { teleport(FOOT[0][0], FOOT[0][1]); return {}; }, walk);
await phase('stad-nacht', 23, async () => { teleport(FOOT[0][0], FOOT[0][1]); return {}; }, walk);

// platteland met de auto, 20 m/s op een vaste lijn (zoals de route platteland van routes.js)
const WPL = await imp('worldplaces');
const PLACES = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7);
const placeAt = (n) => { const q = PLACES.find((x) => x.name === n); if (!q) throw new Error('geen plaats ' + n); return [q.x, q.y]; };
const leave = (v) => { if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } } const i = w.vehicles.indexOf(v); if (i >= 0) w.vehicles.splice(i, 1); };
const keepIn = (v) => { if (!p.inVehicle) { v.sinking = false; v.wrecked = false; p.enterVehicle(v, w); } };
await phase('platteland', 14, async () => {
  const pts = ['Loppersum', 'Appingedam', 'Delfzijl'].map(placeAt);
  teleport(pts[0][0], pts[0][1]);
  let pt = null;
  for (let k = 0; k < 10 && !pt; k++) { await sleep(1500); pt = map.nearestRoadPoint(p.x, p.y, 400, true, true); }
  if (!pt) throw new Error('geen weg bij Loppersum');
  const v = VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt);
  v.road = null; v.speed = 0; v.perfTemp = true;
  w.vehicles.push(v);
  p.enterVehicle(v, w);
  return { v, pts, len: pathLen(pts) };
}, (c, t) => {
  const q = at(c.pts, (t * 20) % c.len), v = c.v;
  keepIn(v);
  const rp = map.nearestRoadPoint(q.x, q.y, 150, true, true);
  v.x = rp ? rp.x : q.x; v.y = rp ? rp.y : q.y; v.angle = q.ang; v.speed = 20; v.vx = Math.cos(q.ang) * 20; v.vy = Math.sin(q.ang) * 20;
  w.camYaw = q.ang;
}, async (c) => leave(c.v));

// water: een boot vanaf Zoutkamp, 7 m/s rechtdoor (zoals de route varen van routes.js)
await phase('water', 14, async () => {
  const SK = await imp('sidejobkit');
  const [zx, zy] = placeAt('Zoutkamp');
  teleport(zx, zy);
  await sleep(3000);
  const model = { name: 'boat', len: 6, wid: 2.2, maxSpeed: 14, accel: 3, brake: 6, turnRate: 1.2, color: '#d0d0d0' };
  let boat = null;
  for (const [dx, dy] of [[0, -1], [1, -1], [-1, -1], [0, 1], [1, 0], [-1, 0]]) {
    for (let d = 200; d <= 3000 && !boat; d += 200) boat = SK.spawnJobBoat(w, zx + dx * d, zy + dy * d, Math.atan2(dy, dx), model);
    if (boat) break;
  }
  if (!boat) throw new Error('geen water bij Zoutkamp');
  boat.perfTemp = true;
  w.vehicles.push(boat);
  p.enterVehicle(boat, w);
  return { v: boat, a: boat.angle, x0: boat.x, y0: boat.y };
}, (c, t) => {
  const v = c.v, s = t * 7;
  keepIn(v);
  v.x = c.x0 + Math.cos(c.a) * s; v.y = c.y0 + Math.sin(c.a) * s; v.angle = c.a; v.speed = 7; v.vx = Math.cos(c.a) * 7; v.vy = Math.sin(c.a) * 7;
  w.camYaw = c.a;
}, async (c) => leave(c.v));

// binnen: de kamer van M18.intro (een set met eigen vloer: de binnensnede en de straatsnede van F3p/F3s staan aan), voorbereid zoals
// het spel dat in de stap ervoor doet; gemeten terwijl het filmpje in de kamer speelt
await phase('binnen', 14, async () => {
  const CH = await imp('cutscenehost'); const PV = await imp('cutpreview');
  const script = await (await fetch('/storydata/script.json')).json();
  const msrc = await (await fetch('/js/missionstory.js')).text();
  const cat = PV.buildCatalog({ script, npcSource: msrc });
  const e = cat.find((q) => q.id === 'M18.intro');
  if (!e || !e.def) throw new Error('M18.intro ontbreekt');
  const spot = [121, 193];
  teleport(spot[0], spot[1]);
  const anchor = { x: spot[0], y: spot[1], facing: 0.3, z: p.gz || 0 };
  if (CH.prepareScript) CH.prepareScript(w, e.def, { lines: e.lines, duration: e.duration, anchor });
  return { CH, e, anchor };
}, null, async () => { if (cine.isCinematicActive()) cine.skipCinematic(); skipOn = true; await sleep(1500); }, {
  dur: Math.min(DUR, 7000),
  before: async (c) => {
    // de opwarm van de set laten aflopen, dan het filmpje starten en de overgang (zwart, kamer opbouwen) voorbij laten gaan
    const PW = await imp('scene3d/prewarm3d').catch(() => null);
    const t0 = performance.now(); while (PW && PW.prewarmQueued && PW.prewarmQueued() && performance.now() - t0 < 12000) await sleep(200);
    // G21 (#1460): hoe lang de binnenfase op de opwarmrij wachtte (12000 = de rij liep niet leeg) en wat er nog in stond
    opwarmMs = Math.round(performance.now() - t0); opwarmRij = PW && PW.prewarmStats ? PW.prewarmStats() : null;
    skipOn = false;
    c.CH.playScript(w, c.e.def, { lines: c.e.lines, duration: c.e.duration, anchor: c.anchor, cine: { id: 'fpslaad-binnen' } });
    for (let i = 0; i < 40 && !cine.isCinematicActive(); i++) await sleep(100);
    // de kamer en zijn buurt opgebouwd (de proefrun mat anders het bouwen van de set: 5 beelden in 4 s)
    await settle(12000);
    const t1 = performance.now(); let rc = null;
    while (performance.now() - t1 < 12000) { try { rc = sc.readyCounts(w); } catch (er) { rc = null; } if (!rc || (rc.data || 0) + (rc.gpu || 0) + (rc.lod || 0) + (rc.near || 0) === 0) break; await sleep(200); }
    await sleep(1500);
  },
  note: () => ({ cineActive: cine.isCinematicActive(), opwarmMs, opwarmRij }),
});

// voetbal-wedstrijd (#1115): een elf-tegen-elf-wedstrijd in de Euroborg op een thuiswedstrijddag (zaterdag, 18:36): 22 spelers, het scorebord en het publiek op de tribunes
// (arenacrowd3d.js). De computer speelt zelf, er is geen invoer; het budget van het publiek is 0,3 ms (docs/VOETBAL-CARRIERE-21-11.md, Performance).
await phase('voetbal-wedstrijd', 18.6, async () => {
  const V = await imp('voetbal');
  if (!window.__voetbal) throw new Error('window.__voetbal ontbreekt (VOETBAL.init draaide niet)');
  const g = window.__voetbal.spot();
  teleport(g.x, g.y);
  if (w.calendar) w.calendar.day = 2;   // zaterdag 15 augustus: thuis, dus het publiek zit er
  const started = window.__voetbal.start(true, { formaat: 'groot' });
  if (!started) throw new Error('de wedstrijd begon niet');
  return { V };
}, null, async (c) => { try { c.V.VOETBAL.quit(w); } catch (e) { /* de wedstrijd is al weg */ } await sleep(800); }, {
  dur: Math.min(DUR, 8000),
  note: () => ({ actief: !!(window.__voetbal && window.__voetbal.state && window.__voetbal.state()) }),
});

done = true; clearInterval(skipper);
return JSON.stringify({
  bootMs: marks.gameStart != null ? marks.gameStart : null, sinceNav: Math.round(performance.now()), marks,
  programs: r.info.programs.length, gl: (() => { try { const gl = r.getContext(); const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })(),
  canvas: [r.domElement.width, r.domElement.height], pr: r.getPixelRatio(), phases, errs,
});

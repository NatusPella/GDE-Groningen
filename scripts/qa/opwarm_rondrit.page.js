// Page half van scripts/qa/opwarm_rondrit.mjs (desktop --perf-script body; #1460, F4g): welke shaderprogramma's linken er NA het
// laadscherm pas bij het tekenen (een hapering bij het eerste beeld), en van welk voorwerp en materiaal?
// Een gewone start (laadscherm met de opwarm, ?warm), dan een vaste rondrit: stad overdag te voet en met de auto (slippen: remsporen),
// stad bij avond en nacht, het platteland (dag en nacht), water met een boot, dageraad, en een tweede ronde. Elk nieuw programma telt
// (renderer.info.programs groeit); bij elk programma dat buiten renderer.compile ontstaat, legt Material.onBuild het voorwerp, de
// ketting van ouders, het materiaal en de belangrijkste programmaparameters vast, plus het verschil met zijn tweeling (programwatch.js).
// window.__ow = { fase: 'kort'|'vol' }. Raakt geen opslag (wegwerpprofiel van de runner).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const held = new Set();
const keyDown = (k, code) => { held.add(k + '|' + code); for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); };
const keyUp = (k, code) => { held.delete(k + '|' + code); for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); };
const releaseAll = () => { for (const h of [...held]) { const [k, c] = h.split('|'); keyUp(k, c); } };
const CFG = window.__ow || {};
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 12) errs.push(a.map(String).join(' ').slice(0, 240)); ce.apply(console, a); };
const cw = console.warn; console.warn = (...a) => { const t = a.map(String).join(' '); if (/warm|voorwarm|voorcompil/i.test(t) && errs.length < 12) errs.push('warn: ' + t.slice(0, 240)); cw.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 12) errs.push(String(e.message)); });

// de vastlegging staat vóór de start klaar: zo telt ook wat bij het eerste beeld na het laadscherm linkt
for (let i = 0; i < 1800 && !(window.__scene3d && window.__scene3d.renderer); i++) await sleep(100);
const sc = window.__scene3d;
const r = sc.renderer;
const THREE = sc.THREE;
let fase = 'start';
let tStart = performance.now();
const late = [];
const counts = {};
let lastBuild = null;
{
  const oud = THREE.Material.prototype.onBuild;
  THREE.Material.prototype.onBuild = function (object, p, renderer) {
    lastBuild = { object, mat: this, p };
    if (oud) oud.call(this, object, p, renderer);
  };
  const progs = r.info.programs;
  const push = progs.push; // al omwikkeld door scene3d.js pinShaderPrograms: die blijft eronder lopen
  progs.push = function (...added) {
    const res = push.apply(this, added);
    try {
      const pw = window.__programWatch;
      if (pw && pw.started) {
        for (const prog of added) {
          const phase = pw.compiling ? 'compile' : 'draw';
          counts[fase] = counts[fase] || { compile: 0, draw: 0, proxy: 0 };
          const b = lastBuild && lastBuild.p ? lastBuild : null;
          const obj = b && b.object;
          const proxy = !!(obj && obj.layers && (obj.layers.mask & (1 << 31))); // prewarm3d.js: een stand-in op zijn eigen laag (bewust voorbereid)
          if (proxy) { counts[fase].proxy++; continue; }
          counts[fase][phase]++;
          if (phase !== 'draw' || late.length >= 400 || !b) continue;
          const chain = [];
          for (let o = obj; o && o.type !== 'Scene' && chain.length < 6; o = o.parent) chain.push(o.name || o.type);
          const m = b.mat, p = b.p;
          const twin = (pw.late().slice(-1)[0] || {}).diff || [];
          let top = obj; while (top && top.parent) top = top.parent;
          late.push({
            t: +((performance.now() - tStart) / 1000).toFixed(1), fase, prog: prog.name,
            obj: obj ? (obj.name || obj.type) : '?', chain: chain.join(' < '), inScene: !!(top && top.isScene),
            mat: m ? `${m.type}${m.name ? ':' + m.name : ''}` : '?', side: m ? m.side : null, transparent: !!(m && m.transparent), single: !!(m && m.forceSinglePass),
            depth: !!(m && (m.isMeshDepthMaterial || m.isMeshDistanceMaterial)), ud: obj && obj.userData ? Object.keys(obj.userData).slice(0, 6).join(',') : '', geo: obj && obj.geometry ? Object.entries(obj.geometry.attributes).map(([k, a]) => k + a.itemSize).join(',') + ':' + (obj.geometry.type || '') : '',
            mud: m && m.userData ? Object.keys(m.userData).slice(0, 6).join(',') : '', ro: obj ? obj.renderOrder : 0, pos: obj ? [Math.round(obj.position.x), Math.round(obj.position.y), Math.round(obj.position.z)] : null, vis: obj ? obj.visible : null,
            par: [p.instancing && 'inst', p.instancingColor && 'instColor', p.batching && 'batch', p.skinning && 'skin', p.doubleSided && 'dubbel', p.flipSided && 'flip',
              p.useFog && 'mist', p.shadowMapEnabled && 'schaduw', p.vertexColors && 'vcol', p.map && 'map', p.alphaTest && 'alphaTest',
              `pl${p.numPointLights}`, `sl${p.numSpotLights}`, `dl${p.numDirLights}`].filter(Boolean).join(' '),
            diff: twin.slice(0, 6),
          });
        }
      }
    } catch (e) { /* diagnostiek */ }
    return res;
  };
}

for (let i = 0; i < 3000 && !document.body.classList.contains('game-started'); i++) await sleep(100);
const bootMs = Math.round(performance.now());
const marks = JSON.parse(JSON.stringify(window.__loadMarks || {}));
tStart = performance.now();
const at0 = r.info.programs.length;
const D = window.__debug; const w = D.world; const pl = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const DN = await imp('daynight');
const PM = await imp('pausemenu');
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();

// de opening van een nieuw spel: de film overslaan (die meet F4b/F4c); alles wat tijdens de film linkt telt in fase 'start'
for (let i = 0; i < 60; i++) {
  if (cine.isCinematicActive()) cine.skipAllCinematics();
  else if (i > 8) break;
  await sleep(500);
}
const skipTick = () => { try { if (cine.isCinematicActive()) cine.skipAllCinematics(); if (PM.isPauseMenuOpen()) PM.closePauseMenu(); } catch (e) { /* geen film */ } };
let skipper = setInterval(skipTick, 300);
for (let i = 0; i < 25 && w.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
await sleep(3000);

let clock = 14;
const freeze = setInterval(() => {
  w.clock = clock;
  w.weather = Object.assign(w.weather || {}, { active: false, timer: 1e9, peak: 0, intensity: 0, overcast: 0, mist: 0, duration: Infinity, elapsed: 0 });
  try { DN.refreshDayNight(w); } catch (e) { /* oud */ }
}, 200);
const setClock = async (h) => { clock = h; await sleep(600); };
const teleport = (x, y) => {
  if (pl.inVehicle) { try { pl.exitVehicle(map, w); } catch (e) { /* al uit */ } }
  pl.x = x; pl.y = y; pl.vx = 0; pl.vy = 0; pl.z = 0; pl.vz = 0;
  pl.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
// wacht tot de buurt gebouwd is (zoals de spronglaadpoort) zodat de rit telt en niet het streamen
const settle = async (maxMs = 12000) => {
  const t0 = performance.now(); let calm = 0;
  while (performance.now() - t0 < maxMs) {
    let n = 0; try { const rc = sc.readyCounts(w); n = rc.data + rc.colliders + rc.geometry + (rc.near || 0); } catch (e) { n = 0; }
    calm = n === 0 ? calm + 1 : 0;
    if (calm >= 6) break;
    await sleep(200);
  }
};
const nearestRoad = (x, y, R = 200) => {
  let best = null;
  for (const rd of (map.roadsNear ? map.roadsNear(x, y, R) : []) || []) {
    if (rd.z || rd.cat === 'path' || rd.cat === 'foot' || rd.cat === 'cycle') continue;
    for (let i = 0; i < rd.pts.length - 1; i++) {
      const a = rd.pts[i], b = rd.pts[i + 1];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8) continue;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(mx - x, my - y);
      if (!best || d < best.d) best = { d, x: mx, y: my, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
  }
  return best;
};
const hero = () => (w.vehicles || []).find((v) => v.isHeroCar && !v.wrecked && !v.isBoat);
const drive = async (x, y, secs = 8) => {
  const rd = nearestRoad(x, y) || { x, y, a: 0 };
  const v = hero();
  if (!v) return 'geen auto';
  teleport(rd.x, rd.y);
  v.x = rd.x; v.y = rd.y; v.angle = rd.a; v.speed = 0;
  await sleep(400);
  try { pl.enterVehicle(v, w); } catch (e) { return 'instappen: ' + e.message; }
  await sleep(800);
  keyDown('w', 'KeyW'); await sleep(secs * 600);
  // slippen: remsporen (fx-skidmarks) en bandenrook
  keyDown('a', 'KeyA'); keyDown(' ', 'Space'); await sleep(1400);
  keyUp(' ', 'Space'); keyUp('a', 'KeyA'); await sleep(secs * 400);
  keyDown('s', 'KeyS'); await sleep(1200);
  releaseAll(); await sleep(600);
  return pl.inVehicle ? 'rijdt' : 'niet in de auto';
};
const walk = async (secs = 4) => { keyDown('w', 'KeyW'); await sleep(secs * 1000); keyUp('w', 'KeyW'); };
let RD = null; try { RD = await imp('rdnew'); } catch (e) { /* geen rd */ }
const wgs = (lat, lon, fb) => { try { const k = RD.wgsToWorld(lat, lon); return [k[0], k[1]]; } catch (e) { return fb; } };
const PW = await imp('scene3d/prewarm3d');
// wacht tot de opwarm-wachtrij (prewarm3d.js) leeg is: in het spel begint de stap voor een scène ruim voor de scène zelf
const warmQuiet = async (maxMs) => { const t0 = performance.now(); while (performance.now() - t0 < maxMs && PW.prewarmQueued()) await sleep(200); return Math.round(performance.now() - t0); };
const log = [];
const step = async (naam, fn) => {
  fase = naam;
  const n0 = r.info.programs.length, t0 = performance.now();
  let note = null;
  try { note = await fn(); } catch (e) { note = 'fout: ' + e.message; }
  log.push({ fase: naam, programmas: r.info.programs.length - n0, s: Math.round((performance.now() - t0) / 100) / 10, vlieg: (w.ambientAircraft || []).length, note: note || null });
};

const CITY = [[106, 59], [196, -6], [19, 256], [-48, 953], [349, 52], [-179, 373]];
log.push({ fase: 'start', programmas: r.info.programs.length - at0, s: Math.round((performance.now() - tStart) / 100) / 10, note: 'film overgeslagen' });
await step('stad-dag-voet', async () => { await setClock(14); teleport(CITY[0][0], CITY[0][1]); await settle(); await walk(5); await sleep(2000); });
await step('stad-dag-auto', async () => drive(CITY[1][0], CITY[1][1], 8));
await step('stad-dag-station', async () => { teleport(CITY[3][0], CITY[3][1]); await settle(); await walk(3); await sleep(2500); });
await step('stad-avond', async () => { await setClock(20.5); teleport(CITY[2][0], CITY[2][1]); await settle(); await walk(3); await sleep(2500); });
await step('stad-nacht-voet', async () => { await setClock(23.5); teleport(CITY[4][0], CITY[4][1]); await settle(); await walk(4); await sleep(2500); });
await step('stad-nacht-auto', async () => drive(CITY[5][0], CITY[5][1], 8));
await step('platteland-dag', async () => { await setClock(11); const [x, y] = wgs(53.33, 6.52, [-9000, 25000]); teleport(x, y); await settle(15000); await sleep(1500); return drive(x, y, 10); });
await step('platteland-ver', async () => { const [x, y] = wgs(53.32, 6.92, [26000, 30000]); teleport(x, y); await settle(15000); await walk(3); await sleep(3000); });
await step('platteland-nacht', async () => { await setClock(1); const [x, y] = wgs(53.24, 6.40, [-12000, 13000]); teleport(x, y); await settle(15000); await sleep(1500); return drive(x, y, 8); });
await step('water-boot', async () => {
  await setClock(16);
  teleport(530, 108); await settle(); await sleep(2500);
  let b = (w.vehicles || []).filter((v) => v.isBoat && !v.sinking && !v.isPolice).sort((a, q) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(q.x - pl.x, q.y - pl.y))[0];
  let note = 'bestaande boot';
  if (!b || Math.hypot(b.x - pl.x, b.y - pl.y) > 800) {
    const BW = await imp('vehicle/boatwater'); const SG = await imp('spatialgrid');
    const polys = SG.gridItems(map.waterGrid).filter((q) => q.bounds && q.bounds[2] - q.bounds[0] > 40).sort((a, q) => Math.hypot((a.bounds[0] + a.bounds[2]) / 2 - pl.x, (a.bounds[1] + a.bounds[3]) / 2 - pl.y) - Math.hypot((q.bounds[0] + q.bounds[2]) / 2 - pl.x, (q.bounds[1] + q.bounds[3]) / 2 - pl.y));
    for (const poly of polys.slice(0, 20)) { b = BW.spawnBoatOnWater(map, poly, Math.random, { plek: false }); if (b) break; }
    if (!b) return 'geen boot';
    w.vehicles.push(b); note = 'boot neergezet';
  }
  teleport(b.x, b.y); await settle(); await sleep(800); try { pl.enterVehicle(b, w); } catch (e) { return 'instappen: ' + e.message; }
  await sleep(600);
  keyDown('w', 'KeyW'); await sleep(6000); keyDown('a', 'KeyA'); await sleep(2000); releaseAll(); await sleep(2500);
  return note + (pl.inVehicle && pl.inVehicle.isBoat ? ', vaart' : ', niet in de boot');
});
await step('bourtange-koud', async () => {
  await setClock(15);
  const [x, y] = wgs(53.007127, 7.192677, [42470, 22800]); teleport(x, y); await sleep(2500); await walk(3); await sleep(2000);
});
await step('cutscenes', async () => {
  const CH = await imp('cutscenehost'); const PV = await imp('cutpreview');
  const script = await (await fetch('/storydata/script.json')).json();
  const msrc = await (await fetch('/js/missionstory.js')).text();
  const cat = PV.buildCatalog({ script, npcSource: msrc });
  const out = [];
  for (const [id, spot] of [['M20.3', wgs(53.007127, 7.192677, [42470, 22800])], ['M18.intro', [121, 193]], ['M25.intro', [100, 77]]]) {
    const e = cat.find((q) => q.id === id);
    if (!e || !e.def) { out.push(id + ' ontbreekt'); continue; }
    teleport(spot[0], spot[1]); await settle(); await sleep(1000);
    const anchor = { x: spot[0], y: spot[1], facing: 0.3, z: pl.gz || 0 };
    try { if (CH.prepareScript) CH.prepareScript(w, e.def, { lines: e.lines, duration: e.duration, anchor }); } catch (er) { out.push('prepare ' + er.message); }
    await sleep(2500);
    out.push(id + ' opwarm ' + (await warmQuiet(12000)) + ' ms');
    clearInterval(skipper);
    try { CH.playScript(w, e.def, { lines: e.lines, duration: e.duration, anchor, cine: { id: 'opwarm-' + id } }); } catch (er) { out.push('play ' + er.message); }
    await sleep(7000);
    if (cine.isCinematicActive()) cine.skipCinematic();
    skipper = setInterval(skipTick, 300);
    await sleep(1500);
    out.push(id);
  }
  return out.join(', ');
});
await step('treinrit', async () => {
  const ST = await imp('stationtravel');
  const sts = ST.getStationsForRender().filter((q) => q && q.name && Number.isFinite(q.x));
  const from = sts.find((q) => /^Groningen$/.test(q.name)) || sts[0];
  teleport(from.x, from.y); await settle(); await sleep(1000); const wq = await warmQuiet(12000);
  clearInterval(skipper);
  let ok = null;
  for (const q of sts) { if (q === from) continue; try { if (ST.startRideBetween(w, from.name, q.name)) { ok = q.name; break; } } catch (e) { /* volgende */ } }
  await sleep(9000);
  if (cine.isCinematicActive()) cine.skipCinematic();
  skipper = setInterval(skipTick, 300);
  await sleep(2000);
  return (ok ? 'naar ' + ok : 'geen rit') + ', opwarm ' + wq + ' ms';
});
await step('omver-nacht', async () => {
  // elke soort prop in de buurt één keer omver (een omvalkopie: breakables.js spawnBody), 's nachts
  await setClock(23.5); teleport(CITY[0][0], CITY[0][1]); await settle(); await sleep(1500);
  const BR = await imp('breakables');
  const kinds = new Set(); let n = 0;
  for (const p of BR.findProps(pl.x, pl.y, 90)) {
    if (kinds.has(p.kind) || !p.makeMesh) continue;
    kinds.add(p.kind);
    try { BR.breakProp(p, { vx: 4, vy: 1, speed: 8, lift: 0.5, nx: 1, ny: 0, byPlayer: false }); n++; } catch (e) { /* volgende */ }
    await sleep(250);
  }
  await sleep(2500);
  return n + ' soorten: ' + [...kinds].join(',');
});
await step('dageraad-stad', async () => { await setClock(5.5); teleport(CITY[0][0], CITY[0][1]); await settle(); await walk(3); await sleep(3000); });
if (CFG.fase !== 'kort') {
  // een tweede ronde langs dezelfde plekken: hier hoort niets meer bij te komen
  await step('ronde2-stad-auto', async () => { await setClock(14); return drive(CITY[1][0], CITY[1][1], 8); });
  await step('ronde2-nacht-auto', async () => { await setClock(23.5); return drive(CITY[5][0], CITY[5][1], 8); });
}
clearInterval(freeze); clearInterval(skipper); releaseAll();
// G21 (#1460): de tellers van de opwarmrij (bekeken, dubbel, dood, terug, getekend) en de rij aan het eind
let opwarmRij = null; try { opwarmRij = PW.prewarmStats ? PW.prewarmStats(true) : null; } catch (e) { /* oudere build */ }
const byObj = {};
for (const l of late) { const k = `${l.obj} | ${l.mat} | ${l.par}`; byObj[k] = (byObj[k] || 0) + 1; }
return JSON.stringify({
  bootMs, marks, programsAtStart: at0, programsEnd: r.info.programs.length, watch: window.__programWatch ? window.__programWatch.stats() : null,
  counts, steps: log, draws: late.length, byObj, late, errs, opwarmRij,
});

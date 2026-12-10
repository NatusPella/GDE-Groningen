// Page half of scripts/qa/binnenset_overgang.mjs (desktop --perf-script body), #1460 F4c. Zie de node-kant voor wat er gemeten wordt.
// window.__overgang = { cases: 'set,kruit,melding', sets: 'loket,kruitkelder', shots: true }. Raakt geen opslag (gde-* schrijven is hier dichtgezet).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
// tests schrijven nooit naar echte opslag
try { const set0 = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('gde-')) return; return set0.call(this, k, v); }; } catch (e) { /* geen opslag */ }
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sc = window.__scene3d;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__overgang || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const CH = await imp('cutscenehost');
const PV = await imp('cutpreview');
const SP = await imp('scene3d');
const STG = await imp('stagesets');
const ACH = await imp('achievements');
const { PL = (l) => l } = await imp('worldframe').catch(() => ({}));
const SETm = await imp('settings');
const GFX = await imp('gfxprofile');
SETm.withTempSettings({ autoResolution: false, quality: 'hoog', drawDistance: 'kort' });
GFX.resetDynamic();
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const startScreen = document.getElementById('start-screen'); if (startScreen) startScreen.style.display = 'none';
const fixWorld = () => {
  w.clock = 15;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
fixWorld();
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const script = await (await fetch('/storydata/script.json')).json();
const msrc = await (await fetch('/js/missionstory.js')).text();
const cat = PV.buildCatalog({ script, npcSource: msrc });
const CITY = PL([[121, 193]]).map((q) => [q[0], q[1]]);
let KRUIT = [42470, 22800];
try { const RD = await imp('rdnew'); const k = RD.wgsToWorld(53.007127, 7.192677); KRUIT = [k[0], k[1]]; } catch (e) { /* vaste plek */ }
const renderer = sc && sc.renderer;
const progs = () => (renderer && renderer.info && renderer.info.programs ? renderer.info.programs : []);
const fadeK = () => { const el = document.getElementById('stage-set-fade'); return el ? Number(getComputedStyle(el).opacity) || 0 : 0; };
const waitQuiet = async (maxMs) => {
  const t0 = performance.now(); let calm = 0;
  while (performance.now() - t0 < maxMs) {
    let n = 0; try { const rc = SP.readyCounts(w); n = rc.data + rc.colliders + rc.geometry + rc.gpu + rc.lod + (rc.near || 0); } catch (e) { n = 0; }
    calm = n === 0 ? calm + 1 : 0;
    if (calm >= 10) return Math.round(performance.now() - t0);
    await sleep(100);
  }
  return -1;
};
const shot = (name) => { if (CFG.shots) console.log('[capture] jpg:' + name + '@640'); };
// de openingsfilm of een plaatsbanner na een sprong: eerst weg, anders meet je de film en niet de overgang
const clearFilms = async () => { for (let i = 0; i < 12 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(600); } };
await clearFilms();
const results = { cases: {}, errs };
const cases = String(CFG.cases || 'set,kruit,melding').split(',');

// --- set: de overgang naar een binnenset ---
if (cases.includes('set')) {
  for (const kind of String(CFG.sets || 'loket,kruitkelder').split(',')) {
    for (const mode of ['koud', 'voor']) {
      const key = 'set-' + kind + '/' + mode;
      try {
        const spot = kind === 'kruitkelder' ? KRUIT : CITY[0];
        teleport(spot[0], spot[1]);
        await sleep(1500);
        const quiet = await waitQuiet(15000);
        await clearFilms();
        let prepared = null;
        if (mode === 'voor') { prepared = STG.prepareStageSet(kind, { x: p.x, y: p.y }); await sleep(2000); }
        const n0 = progs().length;
        const series = []; let shownAt = null, doneAt = null, maxStep = 0, blackMs = 0, last = 0, shots = 0, worstDt = 0;
        const t0 = performance.now();
        const set = STG.buildStageSet(w, kind, p, null, {});
        if (!set) { results.cases[key] = { fout: 'geen set (past hier niet)' }; continue; }
        let prevK = fadeK(), prevT = t0;
        while (performance.now() - t0 < 6000) {
          await frame();
          const now = performance.now(), ms = Math.round(now - t0), k = fadeK();
          series.push([ms, +k.toFixed(3), set.shown ? 1 : 0]);
          if (k >= 0.95) blackMs += now - prevT;
          maxStep = Math.max(maxStep, k - prevK);
          worstDt = Math.max(worstDt, now - prevT);
          if (shownAt === null && set.shown) shownAt = ms;
          if (shots === 0 && ms > 110) { shots++; shot(key.replace('/', '-') + '-a-duik'); }
          if (shots === 1 && set.shown && k >= 0.95) { shots++; shot(key.replace('/', '-') + '-b-zwart'); }
          if (doneAt === null && !STG.stageSetFading()) doneAt = ms;
          if (shots === 2 && doneAt !== null && ms > doneAt + 150) { shots++; shot(key.replace('/', '-') + '-c-binnen'); }
          prevK = k; prevT = now; last = ms;
          if (doneAt !== null && ms > doneAt + 400) break;
        }
        results.cases[key] = { ok: true, quietMs: quiet, prepared, shownAt, doneAt, blackMs: Math.round(blackMs), maxStep: +maxStep.toFixed(2), worstDt: Math.round(worstDt), newProgs: progs().length - n0, series: series.slice(0, 200) };
        STG.disposeStageSet(set);
        await sleep(1200);
      } catch (er) { results.cases[key] = { fout: String(er && er.stack || er).slice(0, 400) }; }
    }
  }
}

// de kruitkelderscène voorbereid laten beginnen; geeft de programma's die er bij het begin bij kwamen
const e20 = cat.find((x) => x.id === 'M20.3');
async function playKruit(during = null) {
  teleport(KRUIT[0], KRUIT[1]);
  const anchor = { x: KRUIT[0], y: KRUIT[1], facing: 0.3, z: p.gz || 0 };
  await sleep(1500);
  const quiet = await waitQuiet(20000);
  await clearFilms();
  const prepared = !!CH.prepareScript(w, e20.def, { lines: e20.lines, duration: e20.duration, anchor });
  await sleep(2500);
  await clearFilms();
  if (during && during.before) await during.before();
  const ids0 = new Set(progs().map((q) => q.id));
  const ok = CH.playScript(w, e20.def, { lines: e20.lines, duration: e20.duration, anchor, cine: { id: 'overgang-M20.3' } });
  const t0 = performance.now();
  let started = null;
  while (performance.now() - t0 < 9000) {
    await frame();
    const st = cine.cinematicState && cine.cinematicState();
    if (started === null && st && st.t > 0.02) started = performance.now() - t0;
    if (started !== null && performance.now() - t0 > started + 1500) break;
  }
  const fresh = progs().filter((q) => !ids0.has(q.id));
  return { ok, quiet, prepared, startedMs: started === null ? null : Math.round(started), fresh };
}
// wie gebruikt deze programma's? (de hele scène en de scènes van de nabewerking)
function usersOf(fresh) {
  const set = new Set(fresh);
  const out = [];
  const seen = new Set();
  const visit = (root, where) => {
    if (!root || !root.traverse) return;
    root.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m) continue;
        const pr = renderer.properties.get(m);
        const ps = pr && pr.programs ? [...pr.programs.values()] : [];
        for (const q of ps) {
          if (!set.has(q)) continue;
          const id = q.id + ':' + m.uuid;
          if (seen.has(id)) continue;
          seen.add(id);
          const chain = []; for (let a = o; a && chain.length < 6; a = a.parent) chain.push((a.name || a.type) + (a.userData && a.userData.kind ? '[' + a.userData.kind + ']' : ''));
          out.push({ prog: q.id, name: q.name, where, obj: chain.join(' < '), visible: o.visible, mat: m.type, matName: m.name || '', color: m.color ? m.color.getHexString() : '', map: !!m.map, transparent: !!m.transparent, fog: m.fog, vertexColors: !!m.vertexColors, depthTest: m.depthTest, side: m.side, defines: Object.keys(m.defines || {}), userData: Object.keys(m.userData || {}).slice(0, 8) });
        }
      }
    });
  };
  visit(SP.getScene(), 'scene');
  return out;
}

if (cases.includes('kruit')) {
  try {
    const r = await playKruit();
    results.cases['kruit-programmas'] = {
      ok: r.ok, quietMs: r.quiet, prepared: r.prepared, startedMs: r.startedMs, newProgs: r.fresh.length,
      progs: r.fresh.map((q) => ({ id: q.id, name: q.name, key: String(q.cacheKey || '').slice(0, 600) })),
      users: usersOf(r.fresh),
    };
  } catch (er) { results.cases['kruit-programmas'] = { fout: String(er && er.stack || er).slice(0, 400) }; }
  if (cine.isCinematicActive()) cine.skipCinematic();
  await sleep(1500);
}

// --- melding: een prestatie die al staat als de scène begint ---
if (cases.includes('melding')) {
  const toast = () => document.querySelector('#hud .ach-toast');
  const toastState = () => { const el = toast(); if (!el) return null; const cs = getComputedStyle(el); return { on: el.classList.contains('on'), held: el.classList.contains('ach-held'), visibility: cs.visibility, opacity: +Number(cs.opacity).toFixed(2), title: (el.querySelector('.ach-title') || {}).textContent || '' }; };
  try {
    let unlocked = false, voor = null;
    const r = await playKruit({
      before: async () => {
        unlocked = ACH.unlockAchievement(w, 'trein_1');
        for (let i = 0; i < 40; i++) { await sleep(100); const s = toastState(); if (s && s.on) break; }
        voor = toastState();
        shot('melding-a-voor');
      },
    });
    const inScene = toastState();
    shot('melding-b-scene');
    await sleep(1500);
    const inScene2 = toastState();
    if (cine.isCinematicActive()) cine.skipCinematic();
    let na = null;
    for (let i = 0; i < 30; i++) { await sleep(100); na = toastState(); if (na && na.on && !na.held && na.visibility === 'visible') break; }
    await sleep(300);
    shot('melding-c-na');
    results.cases.melding = { ok: r.ok, unlocked, startedMs: r.startedMs, voor, inScene, inScene2, na };
  } catch (er) { results.cases.melding = { fout: String(er && er.stack || er).slice(0, 400) }; }
}
return JSON.stringify(results);

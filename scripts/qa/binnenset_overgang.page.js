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
// wie maakt een nieuw programma aan? renderBufferDirect en compile onthouden het object en het materiaal; de push in info.programs leest dat
const born = new Map();
let phase = 'start';
let curObj = null, curMat = null, curVia = '';
function hookBirths() {
  if (!renderer || renderer.__f4cHook) return;
  renderer.__f4cHook = true;
  const rbd = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) { const o = curObj, m = curMat, v = curVia; curObj = object; curMat = material; curVia = scene ? (scene.isScene && scene === SP.getScene() ? 'draw' : 'draw:' + (scene.name || scene.type)) : 'draw:null'; try { return rbd.apply(this, arguments); } finally { curObj = o; curMat = m; curVia = v; } };
  const cmp = renderer.compile;
  renderer.compile = function (root) { const v = curVia; curVia = 'compile:' + (root && (root.name || root.type)); try { return cmp.apply(this, arguments); } finally { curVia = v; } };
  const arr = renderer.info.programs;
  const push0 = arr.push;
  arr.push = function (...ps) {
    for (const q of ps) {
      const chain = []; for (let a = curObj; a && chain.length < 7; a = a.parent) chain.push(a.name || a.type);
      const m = curMat;
      const o = curObj, tx = m && m.map;
      const extra = o ? { geo: o.geometry ? o.geometry.type + ':' + (o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0) : '', oname: o.name || '', ro: o.renderOrder, inst: !!o.isInstancedMesh, sprite: !!o.isSprite, oud: Object.keys(o.userData || {}).slice(0, 6), pos: o.position ? [o.position.x, o.position.y, o.position.z].map((v) => Math.round(v)) : null, scale: o.scale ? +o.scale.x.toFixed(2) : null, tex: tx ? (tx.name || '') + ' ' + (tx.image ? (tx.image.width + 'x' + tx.image.height + ' ' + (tx.image.src ? String(tx.image.src).slice(-60) : tx.image.tagName || tx.image.constructor.name)) : '') : '', blending: m ? m.blending : null, side: m ? m.side : null, matName: m ? m.name : '' } : {};
      born.set(q, { ...extra, fase: phase, via: curVia, obj: chain.join(' < '), mat: m ? m.type : '', color: m && m.color ? m.color.getHexString() : '', fog: m ? m.fog : null, transparent: m ? !!m.transparent : null, depthWrite: m ? m.depthWrite : null, map: m ? !!m.map : null, ud: m ? Object.keys(m.userData || {}).slice(0, 6) : [], at: Math.round(performance.now()) });
    }
    return push0.apply(this, ps);
  };
}
hookBirths();
// welke programma's van een MeshBasicMaterial met texture en kleur per hoekpunt (het bootschuim) bestaan er na de start?
const foamKeys = async () => { const PW = await imp('programwatch'); return progs().filter((q) => String(q.cacheKey).startsWith('basic,')).map((q) => ({ id: q.id, k: PW.parseKey(q.cacheKey) })).filter((x) => x.k && x.k.params[4] === 'uv' && (x.k.mask1 & 2048)).map((x) => ({ id: x.id, m2: x.k.mask2, fog: x.k.params[28] })); };
const foamAtStart = await foamKeys();
let wakeProbe = null;
try { const BW = await imp('boatwake3d'); const t = BW.buildWakeWarmup(); const props = renderer.properties.get(t.material); wakeProbe = { ok: true, side: t.material.side, transparent: t.material.transparent }; t.geometry.dispose(); t.material.dispose(); } catch (e) { wakeProbe = { fout: e.message }; }
// na de openingsfilm laadt de hele stad nog: eerst rustig laten worden, anders meet de eerste koude set de laadtijd van de stad
teleport(CITY[0][0], CITY[0][1]);
await sleep(2000);
const settleMs = await waitQuiet(40000);
await clearFilms();
const results = { cases: {}, errs, settleMs };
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
        phase = key;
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


// zoals F4b: eerst de koude scènes (onder meer de treinrit), dan de kruitkelder voorbereid
if (cases.includes('f4b')) {
  phase = 'f4b-koud';
  try {
    const ST = await imp('stationtravel');
    const sts = ST.getStationsForRender().filter((s) => s && s.name && Number.isFinite(s.x));
    const from = sts.find((s) => /^Groningen$/.test(s.name)) || sts[0];
    teleport(from.x, from.y);
    await sleep(2000);
    for (const s of sts) { if (s === from) continue; if (ST.startRideBetween(w, from.name, s.name)) break; }
    await sleep(2500);
    for (const id of ['M30.3', 'M18.intro', 'M01.intro', 'M25.intro']) {
      await clearFilms();
      const e = cat.find((x) => x.id === id);
      const spot = id === 'M30.3' ? [42505, 22712] : CITY[0];
      teleport(spot[0], spot[1]);
      await sleep(2000);
      CH.playScript(w, e.def, { lines: e.lines, duration: e.duration, anchor: { x: spot[0], y: spot[1], facing: 0.3, z: p.gz || 0 }, cine: { id: 'f4b-' + id } });
      await sleep(2500);
    }
    await clearFilms();
  } catch (er) { errs.push('f4b ' + String(er && er.message || er)); }
}

if (cases.includes('kruit')) {
  try {
    phase = 'kruit-koud';
    await playKruit(); // eerst eens spelen (koud), dan zoals F4b: voorbereid
    if (cine.isCinematicActive()) cine.skipCinematic();
    await sleep(1500);
    phase = 'kruit-voor';
    const r = await playKruit();
    results.cases['kruit-programmas'] = {
      ok: r.ok, quietMs: r.quiet, prepared: r.prepared, startedMs: r.startedMs, newProgs: r.fresh.length,
      progs: r.fresh.map((q) => ({ id: q.id, name: q.name, key: String(q.cacheKey || '').slice(0, 600) })),
      users: usersOf(r.fresh),
      born: r.fresh.map((q) => ({ id: q.id, ...(born.get(q) || {}) })),
    };
  } catch (er) { results.cases['kruit-programmas'] = { fout: String(er && er.stack || er).slice(0, 400) }; }
  if (cine.isCinematicActive()) cine.skipCinematic();
  await sleep(1500);
}

// --- melding: een prestatie die al staat als de scène begint ---
if (cases.includes('melding')) {
  phase = 'melding';
  const toast = () => document.querySelector('#hud .ach-toast');
  const toastState = () => { const el = toast(); if (!el) return null; const cs = getComputedStyle(el); return { on: el.classList.contains('on'), held: el.classList.contains('ach-held'), visibility: cs.visibility, opacity: +Number(cs.opacity).toFixed(2), title: (el.querySelector('.ach-title') || {}).textContent || '' }; };
  try {
    let unlocked = false, voor = null;
    const r = await playKruit({
      before: async () => {
        unlocked = ACH.unlockAchievement(w, 'trein_1');
        // het ritme van de meldingen (notifydirector.js: 20 s tussen twee informatieve) kan hem even laten wachten
        for (let i = 0; i < 320; i++) { await sleep(100); const s = toastState(); if (s && s.on && s.opacity > 0.9 && /Instappen/.test(s.title)) break; }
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
    phase = 'na';
    results.cases.melding = { ok: r.ok, unlocked, startedMs: r.startedMs, voor, inScene, inScene2, na };
  } catch (er) { results.cases.melding = { fout: String(er && er.stack || er).slice(0, 400) }; }
}
// elk programma van een MeshBasicMaterial dat na het opstarten nog ontstond (F4b zag er twee bij de kruitkelder): waar en tijdens welk deel
results.lateBasic = [...born.entries()].filter(([, b]) => /Basic/.test(b.mat || '')).map(([q, b]) => ({ id: q.id, ...b }));
// per programma dat pas bij het tekenen ontstond: het dichtstbijzijnde programma van hetzelfde soort en het verschil (programwatch.js diffKeys)
try {
  const PW = await imp('programwatch');
  const all = progs();
  for (const b of results.lateBasic) {
    const q = all.find((x) => x.id === b.id);
    if (!q) continue;
    const cands = [];
    for (const o of all) { if (o === q || o.name !== q.name) continue; cands.push(PW.diffKeys(o.cacheKey, q.cacheKey)); }
    cands.sort((x, y) => x.length - y.length);
    b.diff = cands.slice(0, 4);
    b.key = String(q.cacheKey).slice(0, 400);
  }
} catch (e) { errs.push('diff ' + e.message); }
results.foamAtStart = foamAtStart; results.foamAtEnd = await foamKeys(); results.wakeProbe = wakeProbe;
results.lateAll = [...born.values()].reduce((a, b) => { const k = b.fase + ' ' + (b.mat || b.via); a[k] = (a[k] || 0) + 1; return a; }, {});
return JSON.stringify(results);

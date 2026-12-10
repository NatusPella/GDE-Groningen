// Page half of scripts/qa/cutzwart.mjs (desktop --perf-script body): hoe lang is het beeld zwart of stil bij het BEGIN van een cutscene (#1460, F4b)?
// Per scène: de speler springt naar de plek, wacht (koud: 2 s; voor: tot de buurt klaar is, plus de voorbereiding die het spel zelf doet als
// de stap ernaartoe begint) en speelt de scène met de echte host (cutscenehost.playScript, of de treinrit van reisrit3d). Elk beeld (rAF):
// de dekking van de zwarte lagen (respawn-fade, stage-set-fade, rr3-zwart), de scènetijd, de GPU-taken die openstaan en het aantal
// programma's. Uit die reeks: hoe lang de klok stil stond, hoe lang het beeld (bijna) zwart was en of het ergens hard naar zwart sprong.
// window.__cutzwart = { cases: 'id,id', modes: 'koud,voor', shots: true }. Raakt geen opslag.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sc = window.__scene3d;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__cutzwart || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const CH = await imp('cutscenehost');
const PV = await imp('cutpreview');
const SP = await imp('scene3d');
const ST = await imp('stationtravel');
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
const CITY = PL([[167, 283], [121, 193], [105, 161], [100, 77]]).map((q) => [q[0], q[1]]);
// de plekken: Bourtange zoals de missies (missions_akte4/6); de stad: de vaste punten van de popin-probe
const SPOT = {
  'M20.3': null, // bourtangeKruit (wgsToWorld, hieronder)
  'M30.3': [42505, 22712],
  'story-opening-keuken': CITY[0], 'M18.intro': CITY[1], 'M01.intro': CITY[2], 'M25.intro': CITY[3], 'M03.intro': CITY[1],
};
try { const RD = await imp('rdnew'); const k = RD.wgsToWorld(53.007127, 7.192677); SPOT['M20.3'] = [k[0], k[1]]; } catch (e) { SPOT['M20.3'] = [42470, 22800]; }

const layers = () => ['respawn-fade', 'stage-set-fade'].map((id) => document.getElementById(id)).concat([...document.querySelectorAll('.rr3-zwart')]).filter(Boolean);
const darkness = () => { let k = 0; for (const el of layers()) k = Math.max(k, Number(getComputedStyle(el).opacity) || 0); return k; };
const progs = () => (sc && sc.renderer && sc.renderer.info && sc.renderer.info.programs ? sc.renderer.info.programs.length : 0);
const gpuOpen = () => { try { const rc = SP.readyCounts(w); return rc ? rc.gpu : -1; } catch (e) { return -1; } };
// wat er open staat (alleen de bronnen die niet 0 zijn), om te zien welk niveau de poort tegenhoudt
const openDetail = () => { try { const d = SP.readyCounts(w).detail || {}; return Object.entries(d).filter(([k, v]) => v && !/Near$/.test(k)).map(([k, v]) => k + v).join(' '); } catch (e) { return '?'; } };
const sceneT = () => { try { const st = cine.cinematicState && cine.cinematicState(); return st && Number.isFinite(st.t) ? st.t : -1; } catch (e) { return -1; } };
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

// één reeks van het begin van een scène: tot de klok 1,5 s loopt of maxMs voorbij is
async function record(start, tag, maxMs = 14000) {
  const rows = []; const t0 = performance.now(); let last = t0, tStart = null, shot = 0;
  const p0 = progs();
  const ids0 = new Set((sc.renderer.info.programs || []).map((q) => q.id));
  const ok = start();
  if (!ok) return { ok: false };
  await new Promise((res) => {
    const f = () => {
      const now = performance.now(), ms = now - t0, t = sceneT();
      rows.push([Math.round(ms), Math.round(now - last), +darkness().toFixed(3), +t.toFixed(3), gpuOpen(), progs() - p0, openDetail()]);
      last = now;
      if (CFG.shots && shot === 0 && ms > 90) { shot++; console.log('[capture] jpg:' + tag + '-a-100ms@640'); }
      if (tStart === null && t > 0.02) tStart = ms;
      if (CFG.shots && shot === 1 && tStart !== null && ms > tStart + 350) { shot++; console.log('[capture] jpg:' + tag + '-b-loopt@640'); }
      if ((tStart !== null && ms > tStart + 1500) || ms > maxMs || (!cine.isCinematicActive() && ms > 2000)) return res();
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  const newProgs = (sc.renderer.info.programs || []).filter((q) => !ids0.has(q.id)).map((q) => q.name || q.type || '?');
  let blackMs = 0, darkMs = 0, maxStep = 0, hardAt = null, worstDt = 0;
  for (let i = 1; i < rows.length; i++) {
    const [ms, dt, k] = rows[i];
    if (k >= 0.95) blackMs += dt;
    if (k >= 0.5) darkMs += dt;
    const step = k - rows[i - 1][2];
    if (step > maxStep) { maxStep = step; if (step > 0.5) hardAt = ms; }
    worstDt = Math.max(worstDt, dt);
  }
  if (rows.length && rows[0][2] > maxStep) { maxStep = rows[0][2]; if (maxStep > 0.5) hardAt = rows[0][0]; }
  const ready = (window.__cineReady || []).slice(-1)[0] || null;
  return { ok: true, holdMs: tStart === null ? null : Math.round(tStart), blackMs: Math.round(blackMs), darkMs: Math.round(darkMs), maxStep: +maxStep.toFixed(2), hardAt, worstDt, gpu0: rows.length ? rows[0][4] : -1, newProgs: newProgs.length, progNames: [...new Set(newProgs)].slice(0, 12), ready, rows: rows.slice(0, 160) };
}

const results = { cases: {}, errs };
const modes = String(CFG.modes || 'koud,voor').split(',');
const ids = String(CFG.cases || 'M20.3,M30.3,story-opening-keuken,M18.intro,M01.intro,M25.intro,trein').split(',');
for (const mode of modes) {
  for (const id of ids) {
    const key = id + '/' + mode;
    try {
      if (cine.isCinematicActive()) { cine.skipCinematic(); await sleep(600); }
      fixWorld();
      if (id === 'trein') {
        // de treinrit (reisrit3d): het eerste station met een directe verbinding
        const sts = ST.getStationsForRender().filter((s) => s && s.name && Number.isFinite(s.x));
        const from = sts.find((s) => /^Groningen$/.test(s.name)) || sts[0];
        teleport(from.x, from.y);
        await sleep(2000);
        const pre = mode === 'voor' ? { quietMs: await waitQuiet(15000) } : {};
        let pair = null, r = { ok: false };
        for (const s of sts) {
          if (s === from) continue;
          r = await record(() => ST.startRideBetween(w, from.name, s.name), 'trein-' + mode, 16000);
          if (r.ok) { pair = s; break; }
        }
        results.cases[key] = { ...pre, ...r, route: pair ? from.name + ' > ' + pair.name : null };
        if (cine.isCinematicActive()) cine.skipCinematic();
        await sleep(3000);
        continue;
      }
      const e = cat.find((x) => x.id === id);
      if (!e || !e.def) { results.cases[key] = { fout: 'niet in de catalogus' }; continue; }
      const spot = SPOT[id] || CITY[0];
      teleport(spot[0], spot[1]);
      const anchor = { x: spot[0], y: spot[1], facing: 0.3, z: p.gz || 0 };
      let pre = {};
      if (mode === 'voor') {
        await sleep(1500);
        pre = { quietMs: await waitQuiet(20000) };
        // de voorbereiding van het spel zelf (F4b): wat de stap ervoor doet als de scène eraan komt
        if (typeof CH.prepareScript === 'function') {
          try { pre.prepared = !!CH.prepareScript(w, e.def, { lines: e.lines, duration: e.duration, anchor }); } catch (er) { errs.push('prepare ' + er.message); }
          await sleep(2500);
        }
      } else await sleep(2000);
      const r = await record(() => CH.playScript(w, e.def, { lines: e.lines, duration: e.duration, anchor, cine: { id: 'cutzwart-' + id } }), id.replace(/[^\w.-]/g, '_') + '-' + mode);
      results.cases[key] = { ...pre, ...r };
      if (cine.isCinematicActive()) cine.skipCinematic();
      await sleep(1200);
    } catch (er) { results.cases[key] = { fout: String(er && er.message || er) }; }
  }
}
return JSON.stringify(results);

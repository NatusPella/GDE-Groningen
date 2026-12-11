// G20 (kwaliteitsronde 0.70, #1460): de straatsnede op afroep in de grote grondmaterialen van farlod.js, in beeld. Per kamer:
//   - vóór: de snede staat uit (interiorcut3d.js floorCutLive) en de pools van de verre grond tekenen het programma zonder snede;
//   - binnen: de snede staat aan, het programma van elke pool bestond al vóór de kamer openging (opgewarmd via de tweeling: geen link in
//     beeld), de langste frametijd rond de wissel, en een beeld (geen straat of groen door de vloer);
//   - weer buiten: de snede uit, het programma zonder snede terug, en een beeld (de grond is er).
// Kamers: A. een set (kroeg) op een weiland, waar het groen van een gestroomde tegel tot bij de speler ligt; B. de kamer van M18.intro als
// tussenfilmpje (zoals fpslaad.page.js). Optioneel cfg.kinds: meer sets op het weiland.
//   node scripts/qa/f3m_beeld.mjs --squad=g20 --page=snede --out=<worktree>/.scr/g20-beeld [--url-flags=warm]
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 12) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 12) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world;
const sc = window.__scene3d; const r = sc.renderer;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SS = await imp('stagesets');
const PG = await imp('pedgeom');
const UT = await imp('util');
const IC = await imp('interiorcut3d');
const MD = await imp('multidraw3d');
const PW = await imp('scene3d/prewarm3d').catch(() => null);
const out = { errs, kamers: {} };
for (let i = 0; i < 60; i++) { if (cine.isCinematicActive()) cine.skipAllCinematics(); else if (i > 8) break; await sleep(500); }
let skipOn = true;
const skipper = setInterval(() => { try { if (skipOn && cine.isCinematicActive()) cine.skipAllCinematics(); } catch (e) { /* geen film */ } }, 100);
for (let i = 0; i < 25 && w.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen,#start-screen{display:none !important}';
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
if (DN.refreshDayNight) DN.refreshDayNight(w);
const p = w.player;
if (p.inVehicle) p.exitVehicle(w.map, w);
await sleep(2000);

// de pools van de onDemand-grond (farlod.js) en welk programma ze nu tekenen
const lazyPools = () => [...MD.drawHub.pools.values()].filter((q) => q.material && q.material.userData && q.material.userData.interiorCutOnDemand);
const stand = (pre) => {
  const pools = lazyPools();
  let snede = 0, zonder = 0, nieuw = 0, geen = 0, tweeling = 0, tweelingKlaar = 0;
  const vreemd = [];
  for (const q of pools) {
    const prog = r.properties.get(q.material).currentProgram;
    const tw = IC.cutTwinOf(q.material);
    const twProgs = tw && r.properties.get(tw).programs ? [...r.properties.get(tw).programs.values()] : [];
    if (twProgs.length) tweelingKlaar++;
    if (!prog) { geen++; continue; }
    if (/intcut-straat-uit/.test(prog.cacheKey)) zonder++; else if (/intcut-straat\|/.test(prog.cacheKey)) snede++;
    if (twProgs.includes(prog)) tweeling++;
    else if (IC.floorCutLive() && vreemd.length < 3) vreemd.push({ cur: prog.cacheKey.slice(-160), twin: twProgs.map((t) => t.cacheKey.slice(-160)) });
    if (pre && !pre.has(prog)) nieuw++;
  }
  return { live: IC.floorCutLive(), pools: pools.length, zonderSnede: zonder, metSnede: snede, geenProgramma: geen, tweelingOpgewarmd: tweelingKlaar, tekentTweelingProgramma: tweeling, vreemd, nietVooraf: pre ? nieuw : undefined, programmas: r.info.programs.length };
};
// frametijden tot `ms` na nu
const frames = (ms) => new Promise((res) => {
  const t = []; let last = performance.now(); const end = last + ms;
  const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => b - a); res({ n: t.length, maxMs: +(t[0] || 0).toFixed(1), top3: t.slice(0, 3).map((v) => +v.toFixed(1)) }); } };
  requestAnimationFrame(f);
});
const opwarmKlaar = async () => { const t0 = performance.now(); while (PW && PW.prewarmQueued && PW.prewarmQueued() && performance.now() - t0 < 20000) await sleep(200); return Math.round(performance.now() - t0); };

// --- A. een set op een weiland ---------------------------------------------------------------------------------------------
const GROOT = { hw: 6.5, hd: 4.5 };
function grasPlek(cx, cy, r0, kinds) {
  const polys = (w.map.greenNear ? w.map.greenNear(cx, cy, r0) : []).filter((g) => kinds.includes(g.kind) && g.pts && g.pts.length > 3 && g.bounds);
  let best = null;
  for (const g of polys) {
    const b = g.bounds;
    for (let x = b[0] + GROOT.hw; x <= b[2] - GROOT.hw; x += 4) {
      for (let y = b[1] + GROOT.hd; y <= b[3] - GROOT.hd; y += 4) {
        const d = Math.hypot(x - cx, y - cy);
        if (best && d >= best.d) continue;
        let okk = true;
        for (let u = -GROOT.hw; u <= GROOT.hw && okk; u += 1.5) for (let v = -GROOT.hd; v <= GROOT.hd && okk; v += 1.5) {
          if (!UT.pointInPolygon(x + u, y + v, g.pts) || PG.isInsideBuilding(w.map, x + u, y + v)) okk = false;
        }
        if (okk && w.map.treesNear && w.map.treesNear(x, y, 7).length) okk = false;
        if (okk) best = { d: Math.round(d), x, y, kind: g.kind };
      }
    }
  }
  return best;
}
const TAKES = { start: cine.startCameraTake, stop: cine.stopCameraTake, active: cine.cameraTakeActive };
const PLANTSOEN = { x: 120.88, y: -725.14 };
const wl = CFG.weiland || grasPlek(PLANTSOEN.x, PLANTSOEN.y, 2500, ['meadow']);
out.weiland = wl;
if (wl) {
  p.x = wl.x; p.y = wl.y; p.vx = p.vy = 0; p.angle = 0;
  await sleep(12000);
  out.opwarmA = await opwarmKlaar();
  for (const kind of CFG.kinds || ['kroeg', 'kantoor']) {
    const K = out.kamers['weiland-' + kind] = {};
    const pre = new Set(r.info.programs);
    K.voor = stand(null);
    console.log('[capture] weiland-' + kind + '-a-voor');
    await sleep(800);
    const fr = frames(2500);
    let set = null;
    try { set = SS.buildStageSet(w, kind, { x: wl.x, y: wl.y, angle: 0 }, null, { noReal: true, gebouwOk: true }); } catch (e) { K.fout = String(e && e.message); continue; }
    if (!set) { K.fout = 'geen set'; continue; }
    K.plek = [Math.round(set.hold ? set.hold.x : wl.x), Math.round(set.hold ? set.hold.y : wl.y)];
    if (set.hold) { p.x = set.hold.x; p.y = set.hold.y; p.angle = set.hold.angle || 0; }
    const camTimer = setInterval(() => { SS.updateStageSet(set, 0.05); SS.holdStageSetCamera(set, TAKES); }, 16);
    K.wissel = await fr;
    await sleep(1500);
    K.binnen = stand(pre);
    console.log('[capture] weiland-' + kind + '-b-binnen');
    await sleep(1200);
    clearInterval(camTimer);
    SS.releaseStageSetCamera(TAKES);
    const fr2 = frames(2500);
    SS.disposeStageSet(set);
    p.x = wl.x; p.y = wl.y; p.vx = p.vy = 0;
    K.terug = await fr2;
    await sleep(1500);
    K.buiten = stand(pre);
    console.log('[capture] weiland-' + kind + '-c-buiten');
    await sleep(1200);
  }
}

// --- B. de kamer van M18.intro als tussenfilmpje (zoals fpslaad.page.js) -------------------------------------------------------
{
  const K = out.kamers['M18.intro'] = {};
  try {
    const CH = await imp('cutscenehost'); const PV = await imp('cutpreview');
    const script = await (await fetch('/storydata/script.json')).json();
    const msrc = await (await fetch('/js/missionstory.js')).text();
    const cat = PV.buildCatalog({ script, npcSource: msrc });
    const e = cat.find((q) => q.id === 'M18.intro');
    if (!e || !e.def) throw new Error('M18.intro ontbreekt');
    const spot = [121, 193];
    p.x = spot[0]; p.y = spot[1]; p.vx = p.vy = 0;
    p.gz = w.map.groundHeightAt ? w.map.groundHeightAt(spot[0], spot[1], 0) || 0 : 0;
    await sleep(10000);
    const anchor = { x: spot[0], y: spot[1], facing: 0.3, z: p.gz || 0 };
    if (CH.prepareScript) CH.prepareScript(w, e.def, { lines: e.lines, duration: e.duration, anchor });
    K.opwarm = await opwarmKlaar();
    const pre = new Set(r.info.programs);
    K.voor = stand(null);
    console.log('[capture] m18-a-voor');
    await sleep(800);
    skipOn = false;
    const fr = frames(4000);
    CH.playScript(w, e.def, { lines: e.lines, duration: e.duration, anchor, cine: { id: 'g20-binnen' } });
    for (let i = 0; i < 40 && !cine.isCinematicActive(); i++) await sleep(100);
    K.wissel = await fr;
    await sleep(2500);
    K.binnen = stand(pre);
    console.log('[capture] m18-b-binnen');
    await sleep(1500);
    console.log('[capture] m18-b2-binnen');
    await sleep(1200);
    const fr2 = frames(3000);
    skipOn = true;
    cine.skipAllCinematics();
    K.terug = await fr2;
    await sleep(2000);
    K.buiten = stand(pre);
    console.log('[capture] m18-c-buiten');
    await sleep(1200);
  } catch (e) { K.fout = String(e && e.message); }
}

clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

// F3s (kwaliteitsronde 0.70): gras en andere grondlagen door de vloer van een binnenset. Zelfde meting als f3p_vloer.page.js (stralen
// recht naar beneden over de vloer: welke wereldlagen buiten de set liggen boven de vloer, en dragen ze de snede?), nu op gras:
//   A. elke set van een missiestap midden in het Noorderplantsoen en op een weiland (een meadow-groenvlak in de buurt), met een beeld;
//   B. (cfg.fps) grofweg de frametijd in het plantsoen, zonder en met een open kamer;
//   C. (cfg.missie) M20 Het beleg van Bourtange gespeeld: de drie deurstappen in de kruitkelder (hold-stappen, de speler staat erin),
//      met een beeld en dezelfde meting per deur. De goto-stappen ertussen springen naar het doel (te voet), de rest speelt zichzelf.
//   node scripts/qa/f3m_beeld.mjs --squad=f3s --page=gras --out=<worktree>/.scr/f3s-na [--cfg={"fps":true,"missie":true,"sets":false}]
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 12) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 12) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SS = await imp('stagesets');
const H = await imp('players').catch(() => null);
const PG = await imp('pedgeom');
const UT = await imp('util');
const Z = await imp('interiorvolume');
const out = { errs, plekken: {} };
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
if (DN.refreshDayNight) DN.refreshDayNight(w);
await sleep(3000);
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
const p = me();
if (p.inVehicle) p.exitVehicle(w.map, w);
await sleep(1000);

// een plek waar de grootste kamer (de kroeg, 11 x 7 m) helemaal op één groenvlak van een soort ligt, zonder pand en zonder boom
const GROOT = { hw: 6.5, hd: 4.5 };
function grasPlek(cx, cy, r, kinds) {
  const polys = (w.map.greenNear ? w.map.greenNear(cx, cy, r) : []).filter((g) => kinds.includes(g.kind) && g.pts && g.pts.length > 3 && g.bounds);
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

const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);
// de meting van f3p_vloer.page.js, over de (gedraaide) voetafdruk van het binnenvolume: per laag (materiaal, polygonOffset, snede,
// naam) hoeveel stralen hem boven de vloer raken. ZONDER = een laag zonder snede (die staat dan in de kamer).
function meet(group) {
  const vol = Z.interiorVolumes().find((v) => v.id === 'binnenset' && Number.isFinite(v.floor));
  if (!vol || !vol.rect) return { fout: 'geen binnenvolume met vloer' };
  const r = vol.rect, base = vol.floor;
  const inSet = (o) => { for (let q = o; q; q = q.parent) if (q === group) return true; return false; };
  const cand = [];
  const sph = new THREE.Sphere();
  const R = Math.hypot(r.hu, r.hv);
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isSprite || !o.visible || inSet(o) || !o.geometry) return;
    if (o.isInstancedMesh) { if (!o.count) return; o.computeBoundingSphere(); } else if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.updateWorldMatrix(true, false);
    sph.copy(o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (Math.hypot(sph.center.x - r.cx, sph.center.z - r.cy) > sph.radius + R || Math.abs(sph.center.y - base) > sph.radius + 2.5) return;
    cand.push(o);
  });
  const lagen = {};
  let punten = 0, boven = 0, bovenOngesneden = 0;
  for (let u = -r.hu + 0.4; u <= r.hu - 0.4; u += 0.4) {
    for (let v = -r.hv + 0.4; v <= r.hv - 0.4; v += 0.4) {
      punten++;
      ray.set(new THREE.Vector3(r.cx + u * r.ux - v * r.uy, base + 2.2, r.cy + u * r.uy + v * r.ux), down);
      ray.far = 2.6;
      let hit = false, bare = false;
      for (const h of ray.intersectObjects(cand, false)) {
        if (inSet(h.object) || h.point.y <= base + 0.0005) continue;
        const mats = [].concat(h.object.material);
        const m = mats[(h.face && h.face.materialIndex) || 0] || mats[0];
        const cut = !!(m && m.userData && m.userData.interiorCut);
        const street = !!(m && m.userData && m.userData.interiorCutStreet);
        const key = (m ? m.type : '?') + (m && m.polygonOffset ? ':po' + m.polygonOffsetFactor : '') + (street ? ':straatsnede' : cut ? ':snede' : ':ZONDER') + ':' + (h.object.name || (h.object.parent && h.object.parent.name) || '-');
        const L = lagen[key] || (lagen[key] = { n: 0, maxDz: 0 });
        L.n++; L.maxDz = Math.max(L.maxDz, +(h.point.y - base).toFixed(3));
        hit = true;
        if (!cut) bare = true;
      }
      if (hit) boven++;
      if (bare) bovenOngesneden++;
    }
  }
  return { base: +base.toFixed(3), kandidaten: cand.length, punten, boven, bovenOngesneden, lagen };
}

const TAKES = { start: cine.startCameraTake, stop: cine.stopCameraTake, active: cine.cameraTakeActive };
const kinds = CFG.kinds || SS.STAGE_SETS;

// --- A. de acht sets op gras -----------------------------------------------------------------------------------------------------
const PLANTSOEN = { x: 120.88, y: -725.14 };
p.x = PLANTSOEN.x; p.y = PLANTSOEN.y; p.vx = p.vy = 0;
await sleep(8000);
const spots = [];
const ps = grasPlek(PLANTSOEN.x, PLANTSOEN.y, 160, ['park', 'grass']);
if (ps) spots.push(['plantsoen', ps]);
const wl = CFG.weiland || grasPlek(PLANTSOEN.x, PLANTSOEN.y, 2500, ['meadow']);
if (wl) spots.push(['weiland', wl]);
out.spots = spots;
if (CFG.sets !== false) {
  for (const [spotName, at0] of spots) {
    out.plekken[spotName] = {};
    p.x = at0.x; p.y = at0.y; p.vx = p.vy = 0;
    await sleep(spotName === 'plantsoen' ? 1500 : 9000); // de wereld en het gras rond de nieuwe plek laden
    for (const kind of kinds) {
      let set = null;
      try { set = SS.buildStageSet(w, kind, { x: at0.x, y: at0.y, angle: 0 }, null, { noReal: true, gebouwOk: true, noSearch: true }); } catch (e) { out.plekken[spotName][kind] = { fout: String(e && e.message) }; continue; }
      if (!set) { out.plekken[spotName][kind] = { fout: 'geen set' }; continue; }
      if (set.hold) { p.x = set.hold.x; p.y = set.hold.y; p.angle = set.hold.angle || 0; }
      const camTimer = setInterval(() => { SS.updateStageSet(set, 0.05); SS.holdStageSetCamera(set, TAKES); }, 16);
      await sleep(2500);
      out.plekken[spotName][kind] = meet(set.group);
      console.log('[capture] ' + spotName + '-' + kind);
      await sleep(1200);
      clearInterval(camTimer);
      SS.releaseStageSetCamera(TAKES);
      SS.disposeStageSet(set);
      p.x = at0.x; p.y = at0.y;
      await sleep(400);
    }
  }
}

// --- B. de frametijd, grofweg -------------------------------------------------------------------------------------------------
async function frames(ms) {
  const t = [];
  let last = performance.now();
  const end = last + ms;
  await new Promise((res) => { const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  t.shift();
  t.sort((a, b) => a - b);
  const avg = t.reduce((s, v) => s + v, 0) / t.length;
  return { n: t.length, gemMs: +avg.toFixed(2), p95Ms: +t[Math.floor(t.length * 0.95)].toFixed(2) };
}
if (CFG.fps && ps) {
  out.fps = {};
  p.x = ps.x; p.y = ps.y; p.vx = p.vy = 0; p.angle = 0;
  await sleep(4000);
  for (let r = 0; r < 3; r++) {
    out.fps['zonder-' + r] = await frames(6000);
    const set = SS.buildStageSet(w, 'kroeg', { x: ps.x, y: ps.y, angle: 0 }, null, { noReal: true, gebouwOk: true, noSearch: true });
    const camTimer = setInterval(() => { SS.updateStageSet(set, 0.05); SS.holdStageSetCamera(set, TAKES); }, 16);
    await sleep(1500);
    out.fps['kamer-' + r] = await frames(6000);
    clearInterval(camTimer); SS.releaseStageSetCamera(TAKES); SS.disposeStageSet(set);
    p.x = ps.x; p.y = ps.y; p.angle = 0;
    await sleep(1500);
  }
}

// --- C. M20 gespeeld: de drie deuren van de kruitkelder ------------------------------------------------------------------------
if (CFG.missie) {
  const M = await imp('missions');
  const defs = M.getMissionDefs();
  const idx = defs.findIndex((d) => d && d.label === 'Het beleg van Bourtange');
  const log = [];
  out.missie = { idx, log };
  if (idx >= 0) {
    const def = defs[idx];
    let voor = new Set(scene.children);
    out.missie.start = M.missionDebug.start(w, idx);
    let lastStage = -1, deur = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 9 * 60 * 1000) {
      const s = M.missionDebug.state();
      if (!s || s.phase !== 'active') { log.push({ eind: s && s.phase, voltooid: !!(s && s.completed && s.completed.includes(idx)), t: Math.round((performance.now() - t0) / 1000) }); break; }
      const stg = def.stages[s.stage];
      if (s.stage !== lastStage) {
        lastStage = s.stage;
        log.push({ stap: s.stage, kind: stg && stg.kind, label: stg && stg.label && stg.label.slice(0, 50), set: (stg && stg.set) || null, t: Math.round((performance.now() - t0) / 1000), speler: { x: Math.round(p.x), y: Math.round(p.y) } });
        if (stg && stg.set) {
          await sleep(2500);
          const nieuw = scene.children.filter((c) => !voor.has(c) && c.isGroup);
          deur++;
          // de setgroep: de nieuwe groep in de scène met de meeste meshes
          let group = null, best = -1;
          for (const g of nieuw) { let n = 0; g.traverse((o) => { if (o.isMesh) n++; }); if (n > best) { best = n; group = g; } }
          log.push({ deur, meting: group ? meet(group) : 'geen setgroep (kamer paste niet: buiten met de wachtfiguur)' });
          console.log('[capture] m20-deur' + deur);
        }
        voor = new Set(scene.children);
      }
      const tg = s.stageInfo && s.stageInfo.target;
      if (stg && stg.kind === 'goto' && tg && !p.inVehicle) { p.x = tg.x; p.y = tg.y; p.vx = p.vy = 0; }
      await sleep(400);
    }
    out.missie.duurS = Math.round((performance.now() - t0) / 1000);
  }
}

clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

// F3p (kwaliteitsronde 0.70): straat en stoep door de vloer van een binnenset. Elke set van een missiestap (stagesets.js) op twee
// plekken: waar M02 begint (de Herestraat, F3m beelden 6 en 8) en op de stoep van de dichtstbijzijnde straat met stoepen (kerb).
// Per set: een beeld vanaf de kamercamera, en een meting met stralen recht naar beneden op een raster over de vloer: welke
// wereldlagen (buiten de set) liggen er boven de vloer, en dragen ze de snede voor straatlagen (interiorcut3d.js, F3p)?
//   node scripts/qa/f3m_beeld.mjs --squad=f3p --page=vloer --out=<worktree>/.scr/f3p-voor
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SS = await imp('stagesets');
const BS = await imp('binnenset');
const H = await imp('players').catch(() => null);
const PG = await imp('pedgeom');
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
out.jump = window.__story.jump('M02');
await sleep(3000);
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
const p = me();
if (p.inVehicle) p.exitVehicle(w.map, w);
await sleep(1500);
const start = { x: p.x, y: p.y };

// de stoep van de dichtstbijzijnde straat met stoepen (roadsurface.js SIDEWALK_CATS), 0,9 m voorbij de rijbaan, waar de grootste kamer
// (de kroeg, 11 x 7 m) in geen pand steekt (zoals findSetSpot in het spel: een pand in de voetafdruk keurt de plek af)
const vrij = (x, y) => { for (let u = -6; u <= 6; u += 1) for (let v = -4; v <= 4; v += 1) if (PG.isInsideBuilding(w.map, x + u, y + v)) return false; return true; };
function kerbSpot(from) {
  let best = null;
  for (const r of (w.map && w.map.roadsNear ? w.map.roadsNear(from.x, from.y, 400) : [])) {
    if (!['major', 'normal', 'minor'].includes(r.cat) || r.z || r.bridge || r.tunnel || !r.pts) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1];
      const mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay);
      if (len < 14) continue;
      const d = Math.hypot(mx - from.x, my - from.y);
      if (d < 40 || (best && d >= best.d)) continue;
      const nx = -(by - ay) / len, ny = (bx - ax) / len, off = (r.width || 6) / 2 + 0.9;
      for (const sd of [1, -1]) {
        const x = mx + nx * off * sd, y = my + ny * off * sd;
        if (vrij(x, y)) { best = { d, x, y, road: r.name || r.cat }; break; }
      }
    }
  }
  return best;
}
const spots = [['herestraat', start]];
const ks = kerbSpot(start);
if (ks) spots.push(['stoep', ks]);
out.kerb = ks;

const TAKES = { start: cine.startCameraTake, stop: cine.stopCameraTake, active: cine.cameraTakeActive };
const kinds = CFG.kinds || SS.STAGE_SETS;
const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);
for (const [spotName, at0] of spots) {
  out.plekken[spotName] = {};
  p.x = at0.x; p.y = at0.y; p.vx = p.vy = 0;
  await sleep(spotName === 'herestraat' ? 500 : 6000); // de straat rond de nieuwe plek laden
  for (const kind of kinds) {
    const at = { x: at0.x, y: at0.y, angle: 0 };
    let set = null;
    try { set = SS.buildStageSet(w, kind, at, null, { noReal: true, gebouwOk: true, noSearch: true }); } catch (e) { out.plekken[spotName][kind] = { fout: String(e && e.message) }; continue; }
    if (!set) { out.plekken[spotName][kind] = { fout: 'geen set' }; continue; }
    if (set.hold) { p.x = set.hold.x; p.y = set.hold.y; p.angle = set.hold.angle || 0; }
    const camTimer = setInterval(() => { SS.updateStageSet(set, 0.05); SS.holdStageSetCamera(set, TAKES); }, 16);
    await sleep(2500);
    // stralen recht naar beneden over de vloer (0,5 m binnen de wanden): de wereldlagen buiten de set boven de vloer
    const fp = BS.setFootprint(set.kind, set.layout);
    const inSet = (o) => { for (let q = o; q; q = q.parent) if (q === set.group) return true; return false; };
    // kandidaten: meshes buiten de set waarvan de bol de vloer raakt (de hele scène per straal is te duur; sprites hebben een camera nodig)
    const cand = [];
    const sph = new THREE.Sphere();
    scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isSprite || !o.visible || inSet(o) || !o.geometry) return;
      if (o.isInstancedMesh) { if (!o.count) return; if (!o.boundingSphere) o.computeBoundingSphere(); } else if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.updateWorldMatrix(true, false);
      sph.copy(o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      if (Math.abs(sph.center.x - fp.cx) > sph.radius + fp.hw || Math.abs(sph.center.z - fp.cy) > sph.radius + fp.hd || Math.abs(sph.center.y - set.base) > sph.radius + 1.5) return;
      cand.push(o);
    });
    const lagen = {};
    let punten = 0, boven = 0, bovenOngesneden = 0;
    for (let u = -fp.hw + 0.5; u <= fp.hw - 0.5; u += 0.5) {
      for (let v = -fp.hd + 0.5; v <= fp.hd - 0.5; v += 0.5) {
        punten++;
        ray.set(new THREE.Vector3(fp.cx + u, set.base + 1.2, fp.cy + v), down);
        ray.far = 1.6;
        let hit = false, bare = false;
        for (const h of ray.intersectObjects(cand, false)) {
          if (inSet(h.object) || !h.object.isMesh || h.object.isSkinnedMesh || h.point.y <= set.base + 0.0005) continue;
          const mats = [].concat(h.object.material);
          const m = mats[(h.face && h.face.materialIndex) || 0] || mats[0];
          const cut = !!(m && m.userData && m.userData.interiorCut);
          const street = !!(m && m.userData && m.userData.interiorCutStreet);
          const key = (m ? m.type : '?') + (m && m.polygonOffset ? ':po' + m.polygonOffsetFactor : '') + (street ? ':straatsnede' : cut ? ':snede' : '') + (h.object.name ? ':' + h.object.name : '');
          const L = lagen[key] || (lagen[key] = { n: 0, maxDz: 0 });
          L.n++; L.maxDz = Math.max(L.maxDz, +(h.point.y - set.base).toFixed(3));
          hit = true;
          if (!cut) bare = true; // F3p: in een kamer met een eigen vloer snijden alle lagen met de snede vanaf de straatsnede
        }
        if (hit) boven++;
        if (bare) bovenOngesneden++;
      }
    }
    out.plekken[spotName][kind] = { base: +set.base.toFixed(3), kandidaten: cand.length, punten, boven, bovenOngesneden, lagen };
    console.log('[capture] ' + spotName + '-' + kind);
    await sleep(1200);
    clearInterval(camTimer);
    SS.releaseStageSetCamera(TAKES);
    SS.disposeStageSet(set);
    p.x = at0.x; p.y = at0.y;
    await sleep(500);
  }
}
clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

// F3m (kwaliteitsronde 0.70): binnenwanden. Twee vragen, gemeten in het echte spel (Electron):
//   A. Is een schil met alleen BackSide van binnenuit zichtbaar in de pijplijn van het spel? Een rode doos om een camera, in de eigen
//      scene met de eigen renderer: offscreen (renderTarget) en via het echte schermbeeld (de spelcamera in de doos gezet).
//   B. De binnensets van een missiestap (stagesets.js): elk beeld zet de missie de kamercamera (zoals missions.js na updateStageSet),
//      staat die camera bij het tekenen nog in world.cameraOverride en staat de spelcamera binnen de wanden?
//   C. Beppe's kamer (F3k): de camera binnen, en dezelfde kamer met de schil terug op alleen BackSide.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene; const renderer = sc.renderer;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3j || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SS = await imp('stagesets');
const BS = await imp('binnenset');
const H = await imp('players').catch(() => null);
const out = { errs, A: {}, B: {} };
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
if (DN.refreshDayNight) DN.refreshDayNight(w);
await sleep(3000);
if (CFG.jump !== false) { out.jump = window.__story.jump('M02'); await sleep(3000); }
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
const p = me();
if (p.inVehicle) p.exitVehicle(w.map, w);
await sleep(1500);

// --- de render-haak: de spelcamera ergens neerzetten (A) en het schermbeeld na de laatste pas lezen -------------------------
const gl = renderer.getContext();
let forceCam = null; // { x, y, z, lx, ly, lz } in three-coordinaten
let screenPx = null, frames = 0, overrideAtRender = 'unset', camAtRender = null;
const origRender = renderer.render.bind(renderer);
renderer.render = (s, cc) => {
  if (cc === sc.cam) {
    overrideAtRender = w.cameraOverride ? { bron: w.cameraOverride.bron || null, interior: !!w.cameraOverride.interior } : null;
    if (forceCam) { cc.position.set(forceCam.x, forceCam.y, forceCam.z); cc.lookAt(forceCam.lx, forceCam.ly, forceCam.lz); cc.updateMatrixWorld(true); }
    camAtRender = { x: cc.position.x, y: cc.position.y, z: cc.position.z };
  }
  origRender(s, cc);
  if (renderer.getRenderTarget() === null) {
    const W = gl.drawingBufferWidth, Hh = gl.drawingBufferHeight;
    const px = new Uint8Array(4 * 5);
    const pts = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.25], [0.5, 0.75]];
    pts.forEach(([u, v], i) => gl.readPixels(Math.floor(W * u), Math.floor(Hh * v), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(i * 4, i * 4 + 4)));
    screenPx = Array.from({ length: 5 }, (_, i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]);
    frames++;
  }
};
const waitFrames = async (n) => { const f0 = frames; for (let i = 0; i < 200 && frames < f0 + n; i++) await sleep(50); };
const red = (c) => c && c[0] > 120 && c[1] < 70 && c[2] < 70;

// --- A. een rode doos om de camera ----------------------------------------------------------------------------------------
const gz = (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(p.x, p.y, 60) : 0) || 0;
const C = { x: p.x, y: gz + 1.6, z: p.y }; // three: x, hoogte, z = kaart-y
const rt = new THREE.WebGLRenderTarget(64, 64);
const offCam = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
const variants = [
  ['basic-back', () => new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.BackSide })],
  ['lambert-back', () => new THREE.MeshLambertMaterial({ color: 0xff0000, emissive: 0x800000, side: THREE.BackSide })],
  ['basic-double', () => new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide })],
  ['basic-front', () => new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.FrontSide })],
];
for (const [name, mk] of CFG.a === false ? [] : variants) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6), mk());
  m.position.set(C.x, C.y, C.z);
  scene.add(m);
  const res = { off: [], screen: [] };
  forceCam = { x: C.x, y: C.y, z: C.z, lx: C.x + 10, ly: C.y, lz: C.z + 2 };
  for (let k = 0; k < 6; k++) {
    await waitFrames(5);
    offCam.position.set(C.x, C.y, C.z); offCam.lookAt(C.x + 10, C.y, C.z + 2); offCam.updateMatrixWorld(true);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.clear(); origRender(scene, offCam); renderer.setRenderTarget(prev);
    const b = new Uint8Array(4); renderer.readRenderTargetPixels(rt, 32, 32, 1, 1, b);
    res.off.push([b[0], b[1], b[2]]);
    res.screen.push(screenPx);
  }
  const lastScreen = res.screen[res.screen.length - 1] || [];
  out.A[name] = { offRood: red(res.off[res.off.length - 1]), schermRood: lastScreen.filter(red).length + '/5', off: res.off.slice(-2), scherm: lastScreen };
  if (name === 'basic-back') { console.log('[capture] A-basic-back'); await sleep(1200); }
  if (name === 'basic-double') { console.log('[capture] A-basic-double'); await sleep(1200); }
  scene.remove(m); m.geometry.dispose(); m.material.dispose();
}
forceCam = null;
await waitFrames(3);

// --- B. de binnensets van een missiestap -------------------------------------------------------------------------------------
const TAKES = { start: cine.startCameraTake, stop: cine.stopCameraTake, active: cine.cameraTakeActive }; // zoals missions.js (F3m)
const kinds = CFG.kinds || ['kantoor', 'serverkamer', 'loket', 'omakeuken', 'kroeg', 'woonkamer', 'garage', 'kruitkelder'];
for (const kind of kinds) {
  const at = { x: p.x, y: p.y, angle: 0 };
  let set = null;
  try { set = SS.buildStageSet(w, kind, at, null, { noReal: true, gebouwOk: true }); } catch (e) { out.B[kind] = { fout: String(e && e.message) }; continue; }
  if (!set) { out.B[kind] = { fout: 'geen set' }; continue; }
  if (set.hold) { p.x = set.hold.x; p.y = set.hold.y; p.angle = set.hold.angle || 0; }
  // als missions.js: elk beeld (tussen twee beelden in, dus vóór updateCinematics van het volgende) de kamercamera
  const camTimer = setInterval(() => {
    SS.updateStageSet(set, 0.05);
    if (SS.holdStageSetCamera) SS.holdStageSetCamera(set, TAKES);
    else if (!cine.isCinematicActive()) { const cp = SS.stageSetCamera(set); if (cp && (!w.cameraOverride || w.cameraOverride.bron === 'binnenset')) w.cameraOverride = cp; }
  }, 16);
  // diagnose: hoe vaak tekent elke schil (onBeforeRender per groep) en is het programma gelinkt
  const draws = new Map();
  set.kit.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; const ms = [].concat(o.material); if (!ms.some((m) => m.side === THREE.BackSide)) return; o.onBeforeRender = (r0, s0, cam0, g0, mat) => { if (cam0 === sc.cam) draws.set(mat.uuid, (draws.get(mat.uuid) || 0) + 1); }; });
  const f0 = frames;
  if (CFG.vroeg) { await sleep(400); console.log('[capture] B-' + kind + '-vroeg'); }
  await sleep(2500);
  const shells = [];
  set.kit.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; const ms = [].concat(o.material); if (!ms.some((m) => m.side === THREE.BackSide)) return; o.updateWorldMatrix(true, false); shells.push({ zichtbaar: o.visible, frustum: o.frustumCulled, layers: o.layers.mask, mats: ms.map((m) => ({ t: m.type, side: m.side, kleur: m.color && m.color.getHexString(), draws: draws.get(m.uuid) || 0, prog: !!(renderer.properties.get(m).currentProgram), transp: m.transparent, depthTest: m.depthTest, depthWrite: m.depthWrite, visible: m.visible })) }); });
  const fp = BS.setFootprint(set.kind, set.layout);
  const c = camAtRender;
  const binnen = !!(fp && c && Math.abs(c.x - fp.cx) < fp.hw && Math.abs(c.z - fp.cy) < fp.hd && c.y < set.base + fp.h);
  out.B[kind] = { overrideBijTekenen: overrideAtRender, camera: c && { dx: +(c.x - fp.cx).toFixed(2), dy: +(c.z - fp.cy).toFixed(2), h: +(c.y - set.base).toFixed(2) }, hw: fp && fp.hw, hd: fp && fp.hd, binnen, scherm: screenPx, beelden: frames - f0, schillen: shells };
  console.log('[capture] B-' + kind);
  await sleep(1200);
  if (CFG.diag) {
    // de programma's van de schil: gelinkt? (scene3d.js linkwacht slaat een draw over zolang één programma van het materiaal niet gelinkt is)
    const progs = [];
    set.kit.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; for (const m of [].concat(o.material)) { if (m.side !== THREE.BackSide) continue; const pr = renderer.properties.get(m).programs; progs.push({ kleur: m.color && m.color.getHexString(), n: pr ? pr.size : 0, linked: pr ? [...pr.values()].map((p) => !!p._linked) : [], keys: pr ? [...pr.keys()].map((k) => String(k).length) : [] }); } });
    out.B[kind].programmas = progs;
    // de GPU zelf vragen (zonder de pollgrens van 25 ms van scene3d.js): is het programma echt nog niet klaar?
    const ext = gl.getExtension('KHR_parallel_shader_compile');
    const direct = [];
    set.kit.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; for (const m of [].concat(o.material)) { const pr = renderer.properties.get(m).programs; if (!pr) continue; for (const p of pr.values()) if (!p._linked) direct.push({ t: m.type, kleur: m.color && m.color.getHexString(), klaar: ext ? gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR) : null, link: gl.getProgramParameter(p.program, gl.LINK_STATUS) }); } });
    out.B[kind].nietGelinkt = direct.slice(0, 12);
    // tekent de wand echt? (een gl-draw tussen onBeforeRender van de groep en de volgende)
    const tel = { getekend: {}, overgeslagen: {} };
    let wacht = null;
    const gd = ['drawElements', 'drawArrays'].map((n) => [n, gl[n]]);
    for (const [nm, fn] of gd) gl[nm] = function (...a) { if (wacht) { tel.getekend[wacht] = (tel.getekend[wacht] || 0) + 1; wacht = null; } return fn.apply(this, a); };
    const mde = gl.getExtension('WEBGL_multi_draw');
    set.kit.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; const prevBR = o.onBeforeRender; o.onBeforeRender = (r0, s0, cam0, g0, mat) => { if (cam0 !== sc.cam) return; if (wacht) tel.overgeslagen[wacht] = (tel.overgeslagen[wacht] || 0) + 1; wacht = mat.type + ':' + (mat.color ? mat.color.getHexString() : '') + ':' + mat.side; }; });
    await waitFrames(6);
    for (const [nm, fn] of gd) gl[nm] = fn;
    out.B[kind].tekenen = tel;
    window.__perfOffDyn = new Set(['linkwacht']);
    await waitFrames(6);
    out.B[kind].zonderLinkwacht = screenPx;
    console.log('[capture] B-' + kind + '-zonder-linkwacht');
    await sleep(1200);
    window.__perfOffDyn = undefined;
  }
  clearInterval(camTimer);
  if (SS.releaseStageSetCamera) SS.releaseStageSetCamera(TAKES);
  else if (w.cameraOverride && w.cameraOverride.bron === 'binnenset') w.cameraOverride = null;
  SS.disposeStageSet(set);
  await sleep(600);
}
// --- C. Beppe's kamer (F3k): staat de camera binnen, en is de schil ook met alleen BackSide dicht? -------------------------------
if (CFG.beppe !== false) {
  const R = await imp('beppe_visit_rules');
  let site = null;
  for (let i = 0; i < 60 && !(site && !site.provisional); i++) { if (window.__beppe) { window.__beppe.place(); site = window.__beppe.site(); } if (site && site.provisional) { p.x = site.house.x + 20; p.y = site.house.y + 20; } await sleep(1000); }
  if (site) {
    const a = site.house.a, ca = Math.cos(a), sa = Math.sin(a);
    const hp = (lx, lz) => ({ x: site.house.x + lx * ca - lz * sa, y: site.house.y + lx * sa + lz * ca });
    const frame = (x, y) => { const dx = x - site.house.x, dy = y - site.house.y; return { lx: +(dx * ca + dy * sa).toFixed(2), lz: +(-dx * sa + dy * ca).toFixed(2) }; };
    const door = hp(R.SPOTS.doorOutside.x, R.SPOTS.doorOutside.z);
    p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
    await sleep(6000);
    p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
    await sleep(800);
    tapKey('e', 'KeyE');
    for (let i = 0; i < 20 && !window.__beppe.visit().inside; i++) await sleep(250);
    await sleep(2500);
    const c = camAtRender;
    out.C = { binnen: window.__beppe.visit().inside, camera: c && frame(c.x, c.z), override: overrideAtRender };
    let shell = null;
    scene.traverse((o) => { if (!shell && o.name === 'beppe-room') shell = o.children.find((m) => m.isMesh && m.geometry && m.geometry.parameters && m.geometry.parameters.height > 2); });
    out.C.schilZijde = shell ? shell.material.side : null;
    out.C.dubbel = screenPx;
    console.log('[capture] C-beppe-dubbel');
    await sleep(1200);
    if (shell) {
      shell.material.side = THREE.BackSide; shell.material.needsUpdate = true;
      await waitFrames(20);
      out.C.achter = screenPx;
      console.log('[capture] C-beppe-backside');
      await sleep(1200);
      shell.material.side = THREE.DoubleSide; shell.material.needsUpdate = true;
    }
  } else out.C = { fout: 'geen plek' };
}

renderer.render = origRender;
clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

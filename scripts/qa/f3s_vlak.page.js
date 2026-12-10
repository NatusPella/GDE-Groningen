// F3s: welke wereldmeshes liggen er binnen de voetafdruk van een binnenset tussen 0,2 m onder en 0,5 m boven de vloer, en dragen ze de
// snede? Per mesh de hoekpunten in wereldcoordinaten (ook per instantie), op de plekken van deur 1 en 2 van M20 (Bourtange). Zo vond F3s
// het LOD-groen (farlod) en het beton van de wal (roadstructures3d) die de stralen van f3s_gras niet raakten.
//   node scripts/qa/f3m_beeld.mjs --squad=f3s --page=vlak --out=<worktree>/.scr/f3s-vlak
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world;
const sc = window.__scene3d; const THREE = sc.THREE; const scene = sc.scene; const renderer = sc.renderer;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const SS = await imp('stagesets');
const H = await imp('players');
const out = {};
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true; D.input.canLock = () => false;
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
await sleep(3000);
const p = H.hoofdspeler(w);
const TAKES = { start: cine.startCameraTake, stop: cine.stopCameraTake, active: cine.cameraTakeActive };
const progs = (set) => {
  const r = [];
  const fpx = set.layout.x, fpy = set.layout.y;
  const inSet = (o) => { for (let q = o; q; q = q.parent) if (q === set.group) return true; return false; };
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible || inSet(o) || !o.geometry || !o.geometry.attributes.position) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    o.updateWorldMatrix(true, false);
    const pos = o.geometry.attributes.position, n = Math.min(pos.count, 60000);
    const mats = o.isInstancedMesh ? Array.from({ length: Math.min(o.count, 4000) }, (_, i) => { const m4 = new THREE.Matrix4(); o.getMatrixAt(i, m4); return m4.premultiply(o.matrixWorld); }) : [o.matrixWorld];
    let hits = 0, minY = 1e9, maxY = -1e9;
    for (const M of mats) { for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); if (Math.abs(v.x - fpx) < 6 && Math.abs(v.z - fpy) < 4.5 && v.y > set.base - 0.2 && v.y < set.base + 0.5) { hits++; minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); } } if (hits > 200) break; }
    if (!hits) return;
    const m = [].concat(o.material)[0];
    const chain = []; for (let q = o; q && q !== scene; q = q.parent) chain.push(q.name || q.type);
    r.push({ chain: chain.join('<'), type: m.type, po: m.polygonOffset ? m.polygonOffsetFactor : 0, cut: m.userData.interiorCutStreet ? 'straat' : m.userData.interiorCut ? 'snede' : 'ZONDER', hits, dy: [+(minY - set.base).toFixed(3), +(maxY - set.base).toFixed(3)], color: m.color && m.color.getHexString(), map: !!m.map, rOrder: o.renderOrder, kind: o.userData && o.userData.kind });
  });
  return r;
};
for (const [naam, at, kind, ang] of [['deur1', { x: 42512.4, y: 22760.8 }, 'kruitkelder', 0], ['deur2', { x: 42538.4, y: 22796.8 }, 'kruitkelder', 0]]) {
  p.x = at.x; p.y = at.y; p.angle = ang;
  await sleep(9000);
  const set = SS.buildStageSet(w, kind, { x: at.x, y: at.y, angle: ang }, null, { noReal: true, gebouwOk: true, noSearch: true });
  if (set && set.hold) { p.x = set.hold.x; p.y = set.hold.y; p.angle = set.hold.angle || 0; }
  const camTimer = setInterval(() => { SS.updateStageSet(set, 0.05); SS.holdStageSetCamera(set, TAKES); }, 16);
  await sleep(3000);
  out[naam] = { base: set && set.base, vlak: progs(set) };
  console.log('[capture] diag2-' + naam);
  await sleep(1000);
  // en zonder de set: wat ligt er op de grond
  clearInterval(camTimer); SS.releaseStageSetCamera(TAKES); SS.disposeStageSet(set);
}
clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);

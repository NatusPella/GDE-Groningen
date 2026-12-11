// Page half of scripts/qa/sprongpoort.mjs (desktop --perf-script body): is de buurt klaar als het sprong-laadscherm weggaat (#1354, S9)?
// window.__sp = { places: ['Delfzijl', ...], after: [0, 5, 15, 30] }. Per plek: de speler springt (een gewone positiewissel, zoals snel
// reizen; watchJumps opent het laadscherm), we wachten tot #load-screen weg is en lezen dan readyCounts: near (grond, wegen en gebouwen
// binnen NEAR_R = 150 m), data, colliders, geometry, gpu, lod, population en de losse tellers. Daarna dezelfde lezing na de tijden in
// `after` (s). Er worden geen toetsen gedrukt; het laadscherm blijft zichtbaar (geen verborgen scherm zoals in de meting van 09-12).
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
const WPL = await imp('worldplaces');
const CFG = window.__sp || {};
const sc = window.__scene3d;
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message)));
let done = false;
const tick = () => {
  if (cine.isCinematicActive()) cine.skipCinematic();
  if (PM.isPauseMenuOpen()) PM.closePauseMenu();
  if (!done) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
const PLACES = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7);
const placeAt = (n) => PLACES.find((x) => x.name === n);
const read = () => {
  const c = sc.readyCounts(w);
  const d = c.detail || {};
  return { near: c.near, groundNear: d.groundNear, roadsNear: d.roadsNear, buildingsNear: d.buildingsNear, data: c.data, colliders: c.colliders, geometry: c.geometry, roads: d.roads, buildings: d.buildings, gpu: c.gpu, lod: c.lod, population: c.population };
};
const screenUp = () => !!document.getElementById('load-screen') && !document.getElementById('load-screen').classList.contains('out');
// eerst de startplek laten bouwen, zodat de eerste sprong niet in de opwarmfase valt
for (let i = 0; i < 600 && (screenUp() || w.bootWarming); i++) await sleep(100);
await sleep(3000);
const results = [];
for (const name of CFG.places || []) {
  const q = placeAt(name);
  if (!q) { results.push({ name, error: 'geen plek' }); continue; }
  if (p.inVehicle) p.exitVehicle(map, w);
  const t0 = performance.now();
  p.x = q.x; p.y = q.y; p.vx = 0; p.vy = 0; p.vz = 0; p.z = 0; p.gz = map.groundHeightAt ? map.groundHeightAt(q.x, q.y, 0) || 0 : 0;
  let saw = false;
  for (let i = 0; i < 30 && !saw; i++) { await sleep(50); saw = screenUp(); }
  // de hoogste stand tijdens het scherm: laat zien dat de tellers echt iets te wachten hadden
  const peak = { near: 0, data: 0, geometry: 0, gpu: 0, lod: 0, population: 0 };
  while (screenUp() && performance.now() - t0 < 60000) {
    const c = read();
    for (const k of Object.keys(peak)) peak[k] = Math.max(peak[k], c[k] || 0);
    await sleep(50);
  }
  const gone = (performance.now() - t0) / 1000;
  if (CFG.shots) { await sleep(400); console.log('[capture] jpg:' + name.toLowerCase() + '-na-scherm'); await sleep(600); }
  const r = { name, screen: saw, gone: +gone.toFixed(1), peak, at: {} };
  for (const s of CFG.after || [0, 5, 15]) {
    const wait = t0 + gone * 1000 + s * 1000 - performance.now();
    if (wait > 0) await sleep(wait);
    r.at[s] = read();
  }
  results.push(r);
  console.log('[sp-place] ' + JSON.stringify(r));
}
done = true;
return JSON.stringify({ results, errors: errors.slice(0, 30) });

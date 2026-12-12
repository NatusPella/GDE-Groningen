// G47 beeld, ronde 5 (alleen Box 13 van buiten).
// Dichter bij de deur dan in ronde 1, zodat de WINKELEN-prompt en het
// winkelicoon in beeld komen; daarna een tweede hoek voor de hele rij.
// Alleen in beeld.
// [capture] box13-deur, box13-rij
// [wait-ms] 60000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.player && window.__debug.world.map); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const uit = { controles: [], fouten: [], tellingen: {} };
const check = (naam, ok, info = '') => { uit.controles.push({ naam, ok: !!ok, info: String(info).slice(0, 400) }); };
const origErr = console.error.bind(console);
console.error = (...a) => { uit.fouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
window.addEventListener('error', (e) => uit.fouten.push('error: ' + e.message));

const cine = await imp('cinematics');
const DN = await imp('daynight');
const S = await imp('shops');

const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 20 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(300); }
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const shot = async (naam, ms = 1500) => { await sleep(ms); console.log('[capture] ' + naam); await sleep(900); };
let uur = 14;
const fix = () => {
  w.clock = uur;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
const teleport = (x, y, a = 0) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.angle = a; w.camYaw = a;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
let hold = null;
const houd = () => { w.clock = uur; if (hold && !p.inVehicle) { p.x = hold.x; p.y = hold.y; p.vx = p.vy = 0; p.angle = hold.a; w.camYaw = hold.a; } requestAnimationFrame(houd); };
requestAnimationFrame(houd);
const sta = async (x, y, a, ms) => { teleport(x, y, a); hold = { x, y, a }; fix(); await sleep(ms); };
const kijkNaar = (x, y, tx, ty) => Math.atan2(ty - y, tx - x);
const vrij = (x, y) => (map.findOpenSpawn && map.findOpenSpawn(x, y, 15)) || { x, y };

const laadZichtbaar = () => {
  const el = document.getElementById('loading');
  if (!el) return false;
  const cs = getComputedStyle(el);
  return !(el.style.display === 'none' || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0');
};
const wachtOpLaden = async (maxMs = 180000) => {
  const t0 = Date.now();
  while (!laadZichtbaar() && Date.now() - t0 < 10000) await sleep(500);
  const t1 = Date.now();
  while (laadZichtbaar() && Date.now() - t1 < maxMs) await sleep(500);
  await sleep(20000);
  return !laadZichtbaar();
};



const alle = S.getShopsForRender ? S.getShopsForRender() : (w.shops || []);
const box = alle.find((s) => s.type === 'garagebox');

// Na het laden nog even wachten tot ook de overgang (NAAR ...) echt weg is.
const rustig = async () => { await sleep(10000); return !laadZichtbaar(); };

if (box) {
  uur = 14;
  // Dicht bij de deur: dan verschijnen de WINKELEN-prompt en het winkelicoon.
  const f = box.face || { x: box.x, y: box.y, nx: 0, ny: 1 };
  const o1 = vrij(f.x + f.nx * 5, f.y + f.ny * 5);
  await sta(o1.x, o1.y, kijkNaar(o1.x, o1.y, f.x, f.y), 1500);
  const geladen = await wachtOpLaden();
  const rust = await rustig();
  check('Box 13 is geladen voor de foto', geladen && rust, 'laadscherm weg');
  uit.tellingen.box13Deur = { bord: [f.x, f.y], speler: [Math.round(p.x), Math.round(p.y)] };
  await shot('box13-deur');
  // Tweede hoek: iets verder, driekwart, zodat de rij garageboxen te zien is.
  const o2 = vrij(f.x + f.nx * 9, f.y + f.ny * 9);
  const hoek2 = kijkNaar(o2.x, o2.y, f.x, f.y) + 0.4;
  await sta(o2.x, o2.y, hoek2, 1500);
  await rustig();
  await shot('box13-rij');
}
clearInterval(skipper);
console.error('[perf-script] ' + JSON.stringify(uit)); // console.error: alleen die komt in het log van Electron
await sleep(500);
window.close();

// Paginascript (G47, #1503): de twee nieuwe winkels en de frituurschep in beeld.
// Wildwissel (jachtwinkel, Baflo) met bord en hoogzit, Box 13 (garagebox, Selwerd)
// met het bord op de deur, Pang & Zo (wapens, Binnenstad) en de frituurschep
// "Vette Klets" in de hand van de speler. Beelden: '[capture] <naam>'.
// Draaien met: node scripts/qa/levendig_beeld.mjs --page=wapens_g47_beeld.page.js
// (onder xvfb-run als er geen display is). Elke synthetische keydown krijgt een keyup.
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
const UI = await imp('shopui');

// De laadscherm-overlay (#loading) verdwijnt pas als de plek echt klaar is. Na een
// sprong verschijnt hij pas even later: eerst wachten tot hij zichtbaar wordt
// (max 10 s), dan tot hij weer weg is (max 180 s), daarna nog even voor de
// dressing (borden, kiosken) die pas in de tick-fase wordt gebouwd.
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
  await sleep(20000); // dressing en borden bouwen pas na de laadscherm-fase
  return !laadZichtbaar();
};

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

try {
  const shops = S.getShopsForRender();
  const jacht = shops.find((s) => s.type === 'jacht');
  const box = shops.find((s) => s.type === 'garagebox');
  const pang = shops.find((s) => s.type === 'wapens' && /Binnenstad/.test(s.name || ''));
  check('er staat precies één jachtwinkel', shops.filter((s) => s.type === 'jacht').length === 1, jacht && jacht.name);
  check('de jachtwinkel heet Wildwissel Baflo', jacht && jacht.name === 'Wildwissel Baflo', jacht && `${jacht.name} (${jacht.x}, ${jacht.y})`);
  check('er staat precies één garagebox', shops.filter((s) => s.type === 'garagebox').length === 1, box && box.name);
  check('de garagebox heet Box 13 Selwerd', box && box.name === 'Box 13 Selwerd', box && `${box.name} (${box.x}, ${box.y})`);
  check('Pang & Zo Binnenstad bestaat', !!pang, pang && `${pang.name} (${pang.x}, ${pang.y})`);
  uit.tellingen.winkels = { jacht: jacht && [jacht.x, jacht.y], box: box && [box.x, box.y], pang: pang && [pang.x, pang.y] };

  // --- 1. Wildwissel (Baflo): bord en hoogzit op het erf ---
  if (jacht) {
    uur = 14;
    const k = jacht.kiosk || { nx: 0, ny: 1 };
    const sx = jacht.x + k.nx * 10, sy = jacht.y + k.ny * 10;
    const o = vrij(sx, sy);
    await sta(o.x, o.y, kijkNaar(o.x, o.y, jacht.x, jacht.y), 1500);
    const geladen = await wachtOpLaden();
    const hz = jacht.hoogzit || null;
    uit.tellingen.wildwissel = { winkel: [jacht.x, jacht.y], speler: [Math.round(p.x), Math.round(p.y)], hoogzit: hz, geladen };
    check('hoogzit staat op het erf bij Wildwissel', !!hz, JSON.stringify(hz));
    check('Wildwissel is geladen voor de foto', geladen, 'laadscherm weg');
    await shot('wildwissel-baflo');
    // het menu van de winkel: naam, tagline en de zeldzame wapens met prijs
    try {
      UI.openShopMenu(w, S.shopMenuFor(w, jacht));
      await sleep(2500);
      check('het menu van Wildwissel opent', UI.isShopOpen(), 'open');
      await shot('wildwissel-menu');
      UI.closeShopMenu({ save: false });
      await sleep(1000);
    } catch (e) { uit.fouten.push('menu wildwissel: ' + (e && e.message ? e.message : e)); }
  }
  // --- 2. Box 13 (Selwerd): bord op de deur van de garagebox ---
  if (box) {
    uur = 14;
    const f = box.face || { x: box.x, y: box.y, nx: 0, ny: 1 };
    const sx = f.x + f.nx * 10, sy = f.y + f.ny * 10;
    const o = vrij(sx, sy);
    await sta(o.x, o.y, kijkNaar(o.x, o.y, f.x, f.y), 1500);
    const geladen = await wachtOpLaden();
    uit.tellingen.box13 = { winkel: [box.x, box.y], bord: [f.x, f.y], speler: [Math.round(p.x), Math.round(p.y)], geladen };
    check('Box 13 is geladen voor de foto', geladen, 'laadscherm weg');
    await shot('box13-selwerd');
    try {
      UI.openShopMenu(w, S.shopMenuFor(w, box));
      await sleep(2500);
      check('het menu van Box 13 opent', UI.isShopOpen(), 'open');
      await shot('box13-menu');
      UI.closeShopMenu({ save: false });
      await sleep(1000);
    } catch (e) { uit.fouten.push('menu box13: ' + (e && e.message ? e.message : e)); }
  }
  // --- 3. Pang & Zo (Binnenstad): de wapenwinkel waar de frituurschep ook ligt ---
  if (pang) {
    uur = 14;
    const o = vrij(pang.x + 12, pang.y - 8);
    await sta(o.x, o.y, kijkNaar(o.x, o.y, pang.x, pang.y), 1500);
    const geladen = await wachtOpLaden();
    check('Pang & Zo is geladen voor de foto', geladen, 'laadscherm weg');
    await shot('pang-en-zo-binnenstad');
    try {
      UI.openShopMenu(w, S.shopMenuFor(w, pang));
      await sleep(2500);
      check('het menu van Pang & Zo opent', UI.isShopOpen(), 'open');
      await shot('pang-en-zo-menu');
      UI.closeShopMenu({ save: false });
      await sleep(1000);
    } catch (e) { uit.fouten.push('menu pang: ' + (e && e.message ? e.message : e)); }
  }
  // --- 4. de frituurschep in de hand van de speler, op straat voor Pang & Zo ---
  {
    uur = 14;
    p.weapon = 'frituurschep';
    if (p.ammo) p.ammo.frituurschep = 1;
    const k = (pang && pang.kiosk) || { nx: 0, ny: 1 };
    const o = pang ? vrij(pang.x + k.nx * 10, pang.y + k.ny * 10) : { x: p.x, y: p.y };
    await sta(o.x, o.y, kijkNaar(o.x, o.y, pang ? pang.x : p.x + 10, pang ? pang.y : p.y), 1500);
    await wachtOpLaden();
    uit.tellingen.frituurschep = { wapen: p.weapon };
    check('de speler houdt de frituurschep vast', p.weapon === 'frituurschep', String(p.weapon));
    await shot('frituurschep-in-hand');
  }
} catch (e) {
  uit.fouten.push('script: ' + (e && e.stack ? e.stack : e));
}
clearInterval(skipper);
console.error('[perf-script] ' + JSON.stringify(uit)); // console.error: alleen die komt in het log van Electron
await sleep(500);
window.close();

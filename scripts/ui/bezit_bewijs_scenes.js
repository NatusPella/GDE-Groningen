// Scenes for scripts/owner_review_pack.mjs (via scripts/ui_shots.mjs, one Electron, 1920x1080): in-game pictures of finished UI/UX work
// for the owner review (docs/RELEASEGATE.md, "Eigenaar-review"). Every shot has its own try/catch: one screen that breaks
// does not stop the rest. The run uses a throwaway profile; nothing writes real saves.
//   node scripts/ui_shots.mjs --sizes=1920x1080 --scenes=scripts/ui/owner_review_scenes.js --out=<map> [--only=a,b]
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const done = [];
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const attempt = async (name, fn) => { console.error('[owner] ' + name); try { await fn(); } catch (e) { done.push(name + ' FOUT ' + (e && e.message)); console.log('[scene] ' + name + ': ' + (e && e.message)); } };
const loading = () => document.querySelector('.ls.on:not(.out)');

// --- 1. the game is already running here (ui_shots starts it): wait for the world
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading()); i++) {
  if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter');
  await sleep(1000);
}
const cine = await imp('cinematics');
// --- 2. the opening film with its skip hint (the first cinematic of a new game)
if (want('opening')) await attempt('opening', async () => {
  for (let i = 0; i < 40 && !cine.isCinematicActive(); i++) await sleep(500);
  if (cine.isCinematicActive()) { await sleep(3500); await shot('03-opening', 200); } else done.push('opening: geen film actief');
});
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) await sleep(250);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; if (!window.__shotsOnly || !/nodev/.test(window.__shotsOnly)) w.devJump = true;
const beat = setInterval(() => console.error('[owner] beat ' + Math.round(performance.now() / 1000)), 5000); D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const PM = await imp('pausemenu');
const SH = await imp('shops');
const SHUI = await imp('shopui');
const { P = (x, y) => [x, y] } = await imp('worldframe').catch(() => ({}));
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const settle = async () => { await sleep(1500); for (let i = 0; i < 60 && loading(); i++) await sleep(500); await sleep(1500); };
const sluit = async () => { for (let i = 0; i < 3; i++) { tap('Escape', 'Escape'); await sleep(300); } try { PM.closePauseMenu(); } catch (e) { /* weg */ } try { SHUI.closeShopMenu({ save: false }); } catch (e) { /* weg */ } await sleep(400); };
const menu = (naam, tab, opts, wait = 1800) => attempt(naam, async () => { console.error('[owner] open ' + tab); PM.openPauseMenu(tab, opts || {}); console.error('[owner] opened'); await shot(naam, wait); console.error('[owner] shot'); await sluit(); });


w.gate = { v: 1, open: ['farm', 'bezit', 'snackwagen', 'voetbal', 'hengelen'] };
const FR = await imp('featurereveal'); FR.setRevealSource({ open: () => true, owns: () => false });
const BG = await imp('bezitgate'); BG.setUnlockGate(() => true);
const BL = await imp('bezitlive');
const MF = await imp('mapfilters');
const MV = await imp('mapview');
if (want('menu')) {
  await menu('p08-menu-overzicht', 'boerderij', { sub: 'overzicht' });
  await menu('p08-menu-boerderij', 'boerderij', { sub: 'boerderij' });
  await menu('p08-menu-bedrijven', 'boerderij', { sub: 'bedrijven' });
  await menu('p08-menu-tekoop', 'boerderij', { sub: 'tekoop' }, 2500);
}
if (want('kaart')) await attempt('p08-kaart', async () => {
  teleport(...P(100, 77)); await settle();
  await BL.ensureIndex();
  const pxy = [p.x, p.y];
  let found = null;
  for (const r of [3000, 8000, 20000]) {
    const v = BL.forSaleView([pxy[0] - r, pxy[1] - r, pxy[0] + r, pxy[1] + r], 0.3);
    console.error('[p08] view ' + r + ' ' + v.mode + ' ' + (v.shapes || []).length + ' ' + JSON.stringify(v.shapes && v.shapes[0] && Object.keys(v.shapes[0])));
    const s = (v.shapes || []).find((q) => { const o = BL.parcelOffer(q.id); return o && o.forSale && o.shape; });
    if (s) { found = s; break; }
  }
  if (!found) throw new Error('geen perceel te koop met omtrek gevonden');
  console.error('[p08] perceel ' + JSON.stringify(found));
  MF.setLayer('tekoop', true);
  PM.openPauseMenu('map', {});
  await sleep(1500);
  MV.setMapView(found.x, found.y, 3);
  await sleep(2500);
  const cv = document.querySelector('canvas.mv-canvas') || [...document.querySelectorAll('canvas')].find((c) => c.offsetParent && c.width > 500);
  const r = cv.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  cv.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: cx, clientY: cy, bubbles: true }));
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX: cx, clientY: cy, bubbles: true }));
  await shot('p08-kaart-tekoop-kaart', 1500);
  await sluit();
});
console.log('[p08] klaar ' + JSON.stringify(done));

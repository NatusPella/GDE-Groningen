// The sheets under Systeem and Spullen (ADR 0096) with a filled player, plus a word count per sheet (log): node scripts/ui_shots.mjs --scenes=scripts/ui/system_sheets_scenes.js
// Nothing here writes saves: the run uses a throwaway profile.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  // a touch run taps the menu instead: the news panel of a fresh profile closes, 'Nieuw spel' is tapped
  if (/[?&]touch=1/.test(location.search)) {
    const news = document.querySelector('#start-screen .ss-news');
    if (news && !news.hidden) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })); } await sleep(500); }
    const item = (window.__menuStart ? { click: () => window.__menuStart('doorgaan') } : null);
    if (item) item.click();
  }
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) {
    for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); }
    await sleep(700);
  }
}
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics');
const VEH = await imp('vehicle');
const PM = await imp('pausemenu');
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const shot = async (n) => { if (!want(n)) return; await sleep(900); console.log('[capture] ' + n); await sleep(900); };
const LOG = [];
const Q = (s) => document.querySelector('#pause-menu ' + s);
const vis = (s) => [...document.querySelectorAll('#pause-menu ' + s)].find((e) => e.getClientRects().length);
const go = async (n, sub) => { PM.closePauseMenu(); await sleep(150); PM.openPauseMenu(n, sub ? { sub } : {}); await sleep(600); };
const click = async (s) => { const b = vis(s); if (b) { b.focus(); b.click(); await sleep(400); } else LOG.push('NIET GEVONDEN ' + s); return !!b; };
w.money = 500000;
const words = (n) => { const b = vis('.pm-sheet'); const t = b ? b.innerText : ''; console.log('[woorden] ' + n + ' ' + (t.match(/[\p{L}][\p{L}\p{N}'’-]*/gu) || []).length + (/%/.test(t) ? ' PROCENT' : '')); };
const snap = async (n) => { words(n); await shot(n); };
await go('settings', 'video');
for (const g of ['video', 'sound', 'spel', 'camera', 'display', 'a11y', 'online', 'besturing']) { await go('settings', g); await snap('set-' + g); }
await go('settings', 'video'); await click('[data-fold="video"]'); await snap('set-video-meer');
// Besturing: the tiles of two situations and the pages behind them
for (const g of ['voet', 'rijden', 'duif']) { await go('controls'); await click(`[data-tile-group="${g}"]`); await snap('besturing-' + g); }
await go('controls'); await click('[data-goto-sub="controls:toetsen"]'); await snap('besturing-toetsen');
await go('controls'); await click('[data-goto-sub="controls:knoppen"]'); await snap('besturing-controller');
await go('spel', 'acties'); await snap('opslaan');
await go('spel', 'acties'); await click('[data-action="spellen"]'); { const t = document.querySelector('.ssl-panel'); if (!t) LOG.push('Spellen opent niet'); } await shot('spellen');
for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })); }
await sleep(600);
await go('streken'); await snap('cheats');
await go('over'); await snap('over');
// an empty player first, then a filled one
await go('spullen'); await snap('spullen-leeg');
await go('garage'); await snap('garage-leeg');
PM.closePauseMenu();
const SH = await imp('shops'); const COMBAT = await imp('combat');
for (const k of Object.keys(COMBAT.WEAPONS || {}).filter((x) => x !== 'fists').slice(0, 6)) w.ammo[k] = 30;
for (const k of Object.keys(SH.VEHICLE_STOCK || {}).slice(0, 7)) { try { SH.addOwnedStock(k); } catch (e) { LOG.push('stock ' + k + ' ' + e.message); } }
await go('spullen'); await snap('spullen');
await go('garage'); await sleep(2500); await snap('garage');
console.log('[scenes] ' + JSON.stringify(LOG));

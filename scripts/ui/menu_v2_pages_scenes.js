// De bladen van het menu (ADR 0096) met nagebootst bezit, plus een loop met toetsen en een nagebootste controller (b-log): node scripts/ui_shots.mjs --scenes=scripts/ui/menu_v2_pages_scenes.js
// Scenes for scripts/ui_shots.mjs (run by desktop --perf-script, one page per
// window size). Each scene opens a screen and logs "[capture] <name>", which
// devtools.js turns into <out>/<size>-<name>.png. Nothing here writes saves:
// the run uses a throwaway profile.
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
await go('spel');
const FR = await imp('featurereveal'); FR.resetRevealSource();
const SQ = await imp('storyquery'); SQ.registerStoryQueries({ storyWorldOpen: () => true });
const BL = await imp('bezitlive'); try { BL.schenkHoeveCompleet(); } catch (e) { console.log('hoeve ' + e); }
const BG = await imp('bezitgate'); BG.setUnlockGate(() => true);
for (const p of ['velden', 'percelen', 'machines', 'erf']) { await go('boerderij', 'boerderij'); await click('[data-bd="' + p + '"]'); await shot('b-boer-' + p); }
for (const p of ['overzicht', 'bedrijven', 'tekoop', 'woningen', 'snack', 'club']) { await go('boerderij', p); await shot('b-bezit-' + p); }
await click('[data-vb="start"]'); await sleep(400); await shot('b-bezit-club-na');
for (const p of ['overzicht', 'selectie', 'training']) { await click('[data-vb="tab:' + p + '"]'); await shot('b-voetbal-' + p); }
for (const p of ['alles', 'vervoer', 'werk', 'sport']) { await go('spelen', p); await shot('b-spelen-' + p); }
for (const p of ['spullen', 'garage', 'verhaal', 'todo', 'fotos', 'loopbaan', 'prestaties', 'veroverd', 'visboek']) { await go(p); if (p === 'spullen') await sleep(14000); await shot('b-' + p); }
await go('verhaal', 'dagboek'); await shot('b-dagboek');
// keyboard and a mimicked controller: choose a tile, go to the button on the right, back with B
const key = async (k, code = k) => { const t = document.activeElement || document.body; t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); await sleep(250); };
const who = () => { const a = document.activeElement; return a ? `${a.tagName}.${String(a.className).slice(0, 60)} "${(a.textContent || '').trim().slice(0, 30)}"` : 'niets'; };
await go('boerderij', 'boerderij'); await click('[data-bd="percelen"]');
const t2 = vis('.tb-tile[data-tb="2"]');
if (t2) { t2.focus(); await sleep(300); LOG.push('TOETS focus tegel 3: ' + who() + ' | rechts: ' + (vis('.tb-row:not([hidden]) .bd-naam b') || {}).textContent); }
for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown']) { await key(k); LOG.push('TOETS ' + k + ' -> ' + who()); if (document.activeElement && document.activeElement.closest('.tb-row')) break; }
await shot('b-toets');
await key('Escape'); LOG.push('TOETS Escape -> ' + who() + ' | menu open ' + !!vis('.tb-tile'));
const pads = [{ id: 'nep', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) }];
navigator.getGamepads = () => pads;
window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pads[0] }));
const pad = async (i) => { pads[0].buttons[i] = { pressed: true, value: 1, touched: true }; pads[0].timestamp++; await sleep(180); pads[0].buttons[i] = { pressed: false, value: 0, touched: false }; pads[0].timestamp++; await sleep(300); };
await go('boerderij', 'boerderij'); await click('[data-bd="percelen"]');
const t0 = vis('.tb-tile[data-tb="0"]'); if (t0) { t0.focus(); await sleep(300); }
for (const [n, i] of [['rechts', 15], ['rechts', 15], ['A', 0]]) { await pad(i); LOG.push('PAD ' + n + ' -> ' + who() + ' | rechts: ' + (vis('.tb-row:not([hidden]) .bd-naam b') || {}).textContent); }
for (const [n, i] of [['rechts', 15], ['rechts', 15], ['rechts', 15], ['rechts', 15], ['rechts', 15], ['onder', 13]]) { await pad(i); LOG.push('PAD ' + n + ' -> ' + who()); if (document.activeElement && document.activeElement.closest('.tb-row')) break; }
await pad(1); LOG.push('PAD B -> ' + who() + ' | menu open ' + !!vis('.tb-tile'));
// Club under property: starting a match closes the menu
await go('boerderij', 'club'); await click('[data-vb="tab:training"]');
await click('[data-vb="train"]'); await sleep(800);
LOG.push('CLUB na train: menu zichtbaar ' + !!vis('.vb-tabs'));
const pre = document.createElement('pre'); pre.textContent = LOG.join('\n') || 'leeg'; pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#fff;color:#000;font:13px/1.25 monospace;white-space:pre-wrap'; document.body.appendChild(pre); await shot('b-log');

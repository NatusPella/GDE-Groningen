// QA 29-11 (groep ui): hoofdmenu en alle pauzemenu-onderdelen, voor scripts/ui_shots.mjs.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const cap = async (name) => { const n = window.__capAck || 0; console.log('[capture] ' + name); for (let i = 0; i < 300 && (window.__capAck || 0) === n; i++) await sleep(100); };
for (let i = 0; i < 60; i++) { const ss = document.querySelector('#start-screen'); if (ss && ss.getClientRects().length && !document.body.classList.contains('game-started')) break; await sleep(500); }
await sleep(3000);
if (want('hoofd')) await cap('hoofdmenu');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) {
    for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); }
    await sleep(700);
  }
}
const D = window.__debug; const w = D.world;
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
await sleep(3000);
const out = [];
const open = async (name, sub, cap_) => {
  if (!want(cap_)) return;
  try { PM.openPauseMenu(name, sub ? { sub } : {}); await sleep(1100); await cap(cap_); }
  catch (e) { out.push(cap_ + ' FOUT ' + e.message); }
  const el = document.querySelector('#pause-menu, .pause-menu, [data-panel]:not([hidden])');
  const sc = document.querySelector('[data-panel]:not([hidden])');
  if (sc) out.push(cap_ + ' panel scrollH=' + sc.scrollHeight + ' clientH=' + sc.clientHeight + ' overflowY=' + getComputedStyle(sc).overflowY);
  PM.closePauseMenu(); await sleep(300);
};
await open('spel', 'overzicht', 'pauze-spel');
await open('verhaal', 'opdrachten', 'pauze-opdrachten');
await open('todo', null, 'pauze-activiteiten');
await open('loopbaan', null, 'pauze-loopbaan');
await open('map', null, 'pauze-kaart');
await open('spullen', null, 'pauze-spullen');
await open('garage', null, 'pauze-garage');
await open('boerderij', 'overzicht', 'pauze-boerderij-overzicht');
await open('boerderij', 'boerderij', 'pauze-boerderij-boerderij');
await open('boerderij', 'bedrijven', 'pauze-boerderij-bedrijven');
await open('settings', 'video', 'pauze-instellingen');
await open('controls', 'toetsen', 'pauze-besturing');
await open('settings', 'hints', 'pauze-hints');
await open('spel', 'acties', 'pauze-acties');
clearInterval(skipper);
return JSON.stringify(out);

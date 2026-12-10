window.__shotsOnly = "garage,overzicht,todo";
window.__shotsTypes = "";
// QA-scene voor ui_shots.mjs: wacht tot de wereld echt draait, slaat de intro
// over en maakt dan een beeld van de HUD en van elk pauzemenu-onderdeel.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code) => {
  for (const t of [window, document]) {
    t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));
    t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true }));
  }
};
for (let i = 0; i < 240 && !document.body.classList.contains('game-started'); i++) {
  key('Enter', 'Enter');
  await sleep(500);
}
const imp = (f) => import('/js/' + f + '.js');
const D = window.__debug;
const w = D.world;
const p = w.player;
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
// de intro en de openingsscène: doorspoelen tot er niets meer speelt
for (let i = 0; i < 160; i++) {
  if (cine.isCinematicActive()) { try { cine.skipCinematic(); } catch (e) { /* volgende ronde */ } }
  if (w.paused) key(' ', 'Space');
  await sleep(250);
  if (!cine.isCinematicActive() && !w.paused) break;
}
await sleep(1500);
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(600); };
console.log('[scene] stap ' + (w.story && w.story.step) + ' geld ' + w.money + ' pauze ' + !!w.paused);
await shot('hud-stad', 2500);
for (const tab of ['overzicht', 'todo', 'map', 'telefoon', 'verhaal', 'loopbaan', 'veroverd', 'spullen', 'garage', 'prestaties', 'settings', 'controls', 'streken']) {
  try {
    PM.openPauseMenu(tab);
    await shot('menu-' + tab, 1400);
    PM.closePauseMenu();
  } catch (e) {
    console.log('[scene] ' + tab + ': ' + (e && e.message));
  }
  await sleep(500);
}
console.log('[scene] klaar');

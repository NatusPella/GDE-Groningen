window.__shotsOnly = "";
window.__shotsTypes = "";
// QA-scene: het Hulp-tabblad en het Geluid-tabblad, om de verwijzingen in de
// uitleg naast de echte menu's te leggen.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code) => {
  for (const t of [window, document]) {
    t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));
    t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true }));
  }
};
for (let i = 0; i < 240 && !document.body.classList.contains('game-started'); i++) { key('Enter', 'Enter'); await sleep(500); }
const imp = (f) => import('/js/' + f + '.js');
const D = window.__debug; const w = D.world;
const cine = await imp('cinematics');
const PM = await imp('pausemenu');
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
for (let i = 0; i < 160; i++) {
  if (cine.isCinematicActive()) { try { cine.skipCinematic(); } catch (e) {} }
  if (w.paused) key(' ', 'Space');
  await sleep(250);
  if (!cine.isCinematicActive() && !w.paused) break;
}
await sleep(1000);
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(600); };
try { PM.openPauseMenu('controls', { sub: 'hulp' }); await shot('hulp', 1600); PM.closePauseMenu(); } catch (e) { console.log('[scene] hulp: ' + e.message); }
await sleep(600);
try { PM.openPauseMenu('settings', { sub: 'sound' }); await shot('geluid', 1400); PM.closePauseMenu(); } catch (e) { console.log('[scene] geluid: ' + e.message); }
console.log('[scene] klaar');

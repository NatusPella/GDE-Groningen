// UI versie 2 (ADR 0096), deel kaart, laadscherm en hoofdmenu: de grote kaart, het hoofdmenu en de kaart rond een nieuw spel.
// node scripts/ui_shots.mjs --sizes=1280x720,1920x1080 --scenes=scripts/ui/ui2_kaartmenu_scenes.js --out=<map>
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]), .ls.on:not(.out)');
const klaar = () => document.body.classList.contains('game-started') && window.__debug && window.__debug.world && window.__debug.world.map && !laadt();
const done = [];
for (let i = 0; i < 240 && !klaar(); i++) {
  if (!document.body.classList.contains('game-started')) tap('Enter', 'Enter');
  if (window.__debug && window.__debug.world && window.__debug.world.paused) tap(' ', 'Space');
  if (i % 30 === 29) console.log('[scene] wacht ' + i + ' s, gestart ' + document.body.classList.contains('game-started') + ', wereld ' + !!(window.__debug && window.__debug.world && window.__debug.world.map) + ', kaart ' + (document.querySelector('#online-start') ? document.querySelector('#online-start').textContent.slice(0, 60) : '-') + ', laadt ' + laadt());
  if (i === 60) { console.log('[capture] wacht'); }
  await sleep(1000);
}
await sleep(3000);
const D = window.__debug; const w = D.world;
const cine = await imp('cinematics'); const PM = await imp('pausemenu');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
await document.fonts.ready;
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const shot = async (name, wait = 1500) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const probeer = async (naam, fn) => { if (!want(naam)) return; try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); } };
await probeer('kaart', async () => { PM.openPauseMenu('map'); await shot('kaart', 3500); PM.closePauseMenu(); });
await probeer('kaart-dicht', async () => { PM.openPauseMenu('map'); await sleep(1500); for (let i = 0; i < 6; i++) { tap('+', 'Equal'); await sleep(200); } await shot('kaart-dicht', 3000); PM.closePauseMenu(); });
await probeer('hoofdmenu', async () => { const L = await imp('launchchoiceui'); L.openHoofdmenu({ moeilijkheid: null }); await shot('hoofdmenu', 3000); document.getElementById('online-start')?.remove(); });
clearInterval(skipper);
return done;

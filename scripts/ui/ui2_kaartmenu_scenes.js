// UI versie 2 (ADR 0096), deel kaart, laadscherm en hoofdmenu: de grote kaart, het hoofdmenu en de kaart rond een nieuw spel.
// node scripts/ui_shots.mjs --sizes=1280x720,1920x1080 --scenes=scripts/ui/ui2_kaartmenu_scenes.js --out=<map>
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]), .ls.on:not(.out)');
const klaar = () => document.body.classList.contains('game-started') && window.__debug && window.__debug.world && window.__debug.world.map && !laadt();
const done = [];
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 500);
for (let i = 0; i < 240 && !klaar(); i++) {
  if (!document.body.classList.contains('game-started')) tap('Enter', 'Enter');
  if (window.__debug && window.__debug.world && window.__debug.world.paused) tap(' ', 'Space');
  if (i % 30 === 29) console.log('[scene] wacht ' + i + ' s, gestart ' + document.body.classList.contains('game-started') + ', wereld ' + !!(window.__debug && window.__debug.world && window.__debug.world.map) + ', kaart ' + (document.querySelector('#online-start') ? document.querySelector('#online-start').textContent.slice(0, 60) : '-') + ', laadt ' + laadt());
  if (i === 60) { console.log('[capture] wacht'); }
  await sleep(1000);
}
await sleep(3000);
const D = window.__debug; const w = D.world;
const PM = await imp('pausemenu');
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
await document.fonts.ready;
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const shot = async (name, wait = 1500) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const raakt = (naam) => { const r = ['.mv-tegels', '.mv-hl > .mapview-search', '.mv-hr', '.mapview-zoom', '.mapview-card', '.mv-dichtbij', '.mv-goal', '.mapview-osm'].map((s) => [s, document.querySelector('.mapview-overlay ' + s)]).filter(([, e]) => e && !e.hidden && e.offsetWidth).map(([s, e]) => [s, e.getBoundingClientRect()]); const f = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], c = r[j][1]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) f.push(r[i][0] + ' x ' + r[j][0]); } console.log('[scene] error-check overlap ' + naam + ': ' + (f.join(', ') || 'geen')); done.push(naam + ' overlap: ' + (f.join(', ') || 'geen')); };
const probeer = async (naam, fn) => { if (!want(naam)) return; try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); } };
await probeer('kaart', async () => { PM.openPauseMenu('map'); await shot('kaart', 3500); raakt('kaart'); PM.closePauseMenu(); });
await probeer('kaart-dicht', async () => { PM.openPauseMenu('map'); await sleep(1500); for (let i = 0; i < 6; i++) { tap('+', 'Equal'); await sleep(200); } await shot('kaart-dicht', 3000); PM.closePauseMenu(); });
await probeer('hoofdmenu', async () => { const L = await imp('launchchoiceui'); L.openHoofdmenu({ moeilijkheid: null }); await shot('hoofdmenu', 3000); document.getElementById('online-start')?.remove(); });
const weg = () => document.getElementById('online-start')?.remove();
await probeer('kaart-open', async () => { (await imp('fogmasklive')).revealMapPurchase(w.player.x, w.player.y); PM.openPauseMenu('map'); await sleep(1500); document.querySelector('[data-tegel="4"]').click(); await shot('kaart-open', 3000); for (let i = 0; i < 4; i++) { tap('+', 'Equal'); await sleep(200); } await shot('kaart-open-dicht', 3000); document.querySelector('[data-tegel="4"]').click(); PM.closePauseMenu(); });
await probeer('plek', async () => { PM.openPauseMenu('map'); await sleep(2000); document.querySelector('[data-act="dichtbij"]').click(); await sleep(300); document.querySelector('[data-bij="0"]').click(); await shot('plek', 2500); raakt('plek'); PM.closePauseMenu(); });
await probeer('dichtbij', async () => { PM.openPauseMenu('map'); await sleep(2000); document.querySelector('[data-act="dichtbij"]').click(); await shot('dichtbij', 1000); raakt('dichtbij'); PM.closePauseMenu(); });
await probeer('moeilijkheid', async () => { const M = await imp('difficultyui'); M.openDifficultyCard({ overMenu: true }); await shot('moeilijkheid', 2000); tap('Escape', 'Escape'); weg(); });
await probeer('woning', async () => { const M = await imp('startwoningui'); M.openStartwoningKaart({ overMenu: true }); await shot('woning', 2000); tap('Escape', 'Escape'); weg(); });
await probeer('toestemming', async () => { const M = await imp('onlineconsentui'); M.openOnlineStart({ naam: 'Proefspeler', terug: true }); await shot('toestemming', 2000); tap('Escape', 'Escape'); weg(); });
// X op een nagebootste controller (standaardindeling, knop 2): zet en haalt de speld in het midden van de kaart, door de echte gamepadlaag
await probeer('xspeld', async () => {
  const G = await imp('goal'); const knoppen = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const pad = { index: 0, id: 'proefpad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: knoppen, timestamp: 0 };
  const eigen = navigator.getGamepads; navigator.getGamepads = () => [pad]; window.dispatchEvent(new Event('gamepadconnected'));
  const druk = async (i) => { knoppen[i] = { pressed: true, value: 1 }; pad.timestamp++; await sleep(600); knoppen[i] = { pressed: false, value: 0 }; pad.timestamp++; await sleep(900); };
  PM.openPauseMenu('map'); await sleep(2000); G.clearUserWaypoint && G.clearUserWaypoint();
  const voor = !!G.getUserWaypoint(); await druk(2); const na = !!G.getUserWaypoint(); await shot('xspeld', 800); await druk(2); const weer = !!G.getUserWaypoint();
  console.log('[scene] error-check xspeld: voor ' + voor + ', na X ' + na + ', na nog eens X ' + weer); done.push('xspeld ' + voor + ' ' + na + ' ' + weer);
  navigator.getGamepads = eigen; PM.closePauseMenu();
});
await probeer('sessies', async () => { const M = await imp('serverbrowserui'); M.openServerbrowser({ naam: 'Proefspeler' }); await shot('sessies', 1500); tap('Escape', 'Escape'); });
await probeer('laden', async () => { const L = await imp('loadscreen'); L.startLoadScreen(w, { kind: 'travel', name: 'Uithuizen' }); await shot('laden', 1200); });
clearInterval(skipper);
return done;

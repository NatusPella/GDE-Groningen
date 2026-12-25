// UI versie 2 (ADR 0096): Spelen, hoofdmenu, moeilijkheid en het laadscherm, nieuw en gevuld.
// node scripts/ui_shots.mjs --sizes=1280x720,1920x1080 --scenes=scripts/ui/spelenmenu_scenes.js --out=<map>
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
const probeer = async (naam, fn) => { if (!want(naam)) return; try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); } };
const weg = () => { for (const s of ['#online-start', '#serverbrowser']) document.querySelectorAll(s).forEach((e) => e.remove()); };
const woorden = (el) => (el && el.innerText ? el.innerText.split(/\s+/).filter(Boolean).length : 0);
const telSpelen = (naam) => { const el = document.querySelector('#pause-menu [data-panel="spelen"] .pm-inner'); const kolom = el && el.closest('[data-panel]'); const t = el ? el.innerText.replace(/\s+/g, ' ').trim() : ''; console.log('[scene] woorden ' + naam + ': ' + woorden(el) + ' | ' + t.slice(0, 200)); done.push('woorden ' + naam + ' ' + woorden(el)); };
const FR = await imp('featurereveal'); FR.resetRevealSource();
const SQ = await imp('storyquery'); SQ.registerStoryQueries({ storyWorldOpen: () => true });
const LV = await imp('loopbaanlive');
const L = await imp('loopbaan');
const gaSpelen = async (sub) => { PM.closePauseMenu(); await sleep(150); PM.openPauseMenu('spelen', sub ? { sub } : {}); await sleep(900); };
// nieuwe speler: niets gespeeld
await probeer('spelen-nieuw', async () => { await gaSpelen('alles'); telSpelen('nieuw'); await shot('spelen-nieuw', 600); });
// halverwege en vol: een paar vakken met ervaring
const prof = LV.getProfiel();
L.VAKKEN.forEach((v, i) => { if (prof.vakken[v.id]) prof.vakken[v.id].xp = i < 3 ? 400 + i * 300 : i < 6 ? 120 : 0; });
await probeer('spelen-alles', async () => { await gaSpelen('alles'); telSpelen('alles'); await shot('spelen-alles', 600); });
for (const p of ['vervoer', 'werk', 'sport']) await probeer('spelen-' + p, async () => { await gaSpelen(p); telSpelen(p); await shot('spelen-' + p, 600); });
PM.closePauseMenu();
await probeer('hoofdmenu', async () => { weg(); const LC = await imp('launchchoiceui'); LC.openHoofdmenu({ moeilijkheid: null }); await shot('hoofdmenu', 3000); weg(); });
await probeer('moeilijkheid', async () => { weg(); const M = await imp('difficultyui'); M.openDifficultyCard({ overMenu: true }); await shot('moeilijkheid', 2000); tap('Escape', 'Escape'); weg(); });
await probeer('laden-reis', async () => { weg(); const LS = await imp('loadscreen'); LS.startLoadScreen(w, { kind: 'travel', name: 'Uithuizen', fromX: w.player.x, fromY: w.player.y, vehicle: 'trein' }); await shot('laden-reis', 1800); });
clearInterval(skipper);
return done;

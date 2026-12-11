// G45 (#1460): de melding na flauwvallen en het reputatieblok in Overzicht in beeld. Eerst een echte flauwval (requestRespawn zonder
// sterren): het moment en de grote kaart; dan de titelband zoals die zonder kaart staat; daarna Overzicht met het reputatieblok en de
// gemeten tekstmaat van de opsomming tegen de rest van het menu. Via scripts/qa/f3m_beeld.mjs --squad=g45 --page=restpunten.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const WD = await imp('world');
const EC = await imp('economy');
const PM = await imp('pausemenu');
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const keepDay = setInterval(() => { w.clock = 13; }, 250);
const out = { errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
const opening = setInterval(() => { if (cine.isCinematicActive && cine.isCinematicActive() && !w.pendingRespawn) cine.skipCinematic(); }, 150);
await sleep(8000);
clearInterval(opening);

// 1. een echte flauwval zonder sterren
w.wanted = 0; w.money = Math.max(w.money || 0, 400);
const voor = w.messages.length;
WD.requestRespawn(w);
await sleep(1400);
out.melding = w.messages.slice(voor).map((m) => m.text);
out.momentKaart = (document.querySelector('.bigmoment, [class*="bigmoment"], [data-bigmoment]') || {}).textContent || null;
console.log('[capture] flauwgevallen-moment');
for (let i = 0; i < 300 && (w.pendingRespawn || cine.isCinematicActive()); i++) { await sleep(100); if (i > 25 && cine.isCinematicActive()) cine.skipCinematic(); }
await sleep(1500);

// 2. de titelband zoals hij staat als er geen grote kaart is (cinematics.js: big NEER_TITEL)
cine.playCinematic({ id: 'respawn-card', priority: 4, duration: 4, letterbox: false, skippable: true, tint: 'death', big: EC.NEER_TITEL, hideHud: false });
await sleep(1500);
const big = document.querySelector('#cine .cine-big');
out.titel = big ? { tekst: big.textContent, fontSize: getComputedStyle(big).fontSize, breedte: Math.round(big.getBoundingClientRect().width), schermBreedte: innerWidth } : null;
console.log('[capture] flauwgevallen-titel');
await sleep(800);
cine.skipCinematic();
await sleep(800);

// 3. Overzicht met het reputatieblok
PM.openPauseMenu('overzicht');
await sleep(1500);
const blok = document.querySelector('.sp-reputatie');
if (blok) blok.scrollIntoView({ block: 'center' });
await sleep(700);
const maat = (el) => { if (!el) return null; const cs = getComputedStyle(el); return { fontSize: cs.fontSize, fontFamily: cs.fontFamily.split(',')[0], lineHeight: cs.lineHeight, color: cs.color }; };
out.reputatie = blok ? {
  li: maat(blok.querySelector('.sp-reputatie__lijst li')),
  ul: maat(blok.querySelector('.sp-reputatie__lijst')),
  p: maat(blok.querySelector(':scope > p.sp-hulp')),
  regels: maat(document.querySelector('.sp-regels dt') || document.querySelector('.sp-regels')),
  scoreLabel: maat(blok.querySelector('.sp-voortgang__pct span')),
} : null;
console.log('[capture] overzicht-reputatie');
await sleep(500);
PM.closePauseMenu();
clearInterval(keepDay);
return JSON.stringify(out);

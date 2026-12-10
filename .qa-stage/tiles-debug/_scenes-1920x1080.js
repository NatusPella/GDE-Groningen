window.__shotsOnly = "";
window.__shotsTypes = "";
// Diagnose: waarom staan de statustegels van het Overzicht op 1080p niet in beeld?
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
PM.openPauseMenu('overzicht');
await sleep(1800);
const box = (el) => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return { cls: el.className, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), display: cs.display, vis: cs.visibility, hidden: el.hidden };
};
const tiles = document.querySelector('#pause-menu .ov-tiles');
const inner = document.querySelector('#pause-menu .pm-inner.pm-game');
const sheet = document.querySelector('#pause-menu .pm-sheet');
const info = {
  tiles: box(tiles), inner: box(inner), sheet: box(sheet),
  scroll: inner ? { top: inner.scrollTop, sh: inner.scrollHeight, ch: inner.clientHeight } : null,
  bodies: [...document.querySelectorAll('#pause-menu .pm-sheet-body')].map((b) => {
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return { cls: b.className, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), sh: b.scrollHeight, ch: b.clientHeight, ov: cs.overflowY, kids: [...b.children].map((c) => ({ tag: c.tagName, cls: String(c.className).slice(0, 50), top: Math.round(c.getBoundingClientRect().top), h: Math.round(c.getBoundingClientRect().height), sh: c.scrollHeight, ch: c.clientHeight, ov: getComputedStyle(c).overflowY })) };
  }),
};
console.log('[tiles-debug] ' + JSON.stringify(info));
console.error('[tiles-debug] ' + JSON.stringify(info));
console.log('[capture] tiles-debug');
JSON.stringify(info);

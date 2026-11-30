// QA 29-11: meet de indeling van het pauzemenu (rects en stijlen), voor scripts/ui_shots.mjs
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(700); }
}
const D = window.__debug; D.input.canLock = () => false;
const PM = await imp('pausemenu');
await sleep(3000);
const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); const c = getComputedStyle(el); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), c.display, c.flexDirection, c.overflowY, c.height, c.minHeight, c.justifyContent, c.transform].join(' '); };
const out = { vw: innerWidth, vh: innerHeight, mz: getComputedStyle(document.getElementById('pause-menu')).getPropertyValue('--mz') };
PM.openPauseMenu('loopbaan'); await sleep(1200);
const L = document.querySelector('#pause-menu [data-panel="loopbaan"]:not([hidden]) .m-list');
out.kids = [...L.children].map((c) => c.tagName + '.' + c.className + ' ' + r(c));
{ const c = getComputedStyle(L); out.L = { cls: L.className, style: L.getAttribute('style'), pb: c.paddingBottom, mb: c.marginBottom, mh: c.minHeight, flex: c.flex, h: c.height, sh: L.scrollHeight, ch: L.clientHeight, ai: c.alignSelf, disp: c.display }; const m = L.parentElement; out.M = { cls: m.className, disp: getComputedStyle(m).display, gap: getComputedStyle(m).gap, grid: getComputedStyle(m).gridTemplateRows }; }
out.kids2 = [...(L.firstElementChild ? L.firstElementChild.children : [])].map((c) => c.tagName + '.' + c.className + ' ' + r(c)).slice(0, 12);
PM.openPauseMenu('spel', { sub: 'overzicht' }); await sleep(1200);
const B = document.querySelector('#pause-menu .pm-panel:not([hidden]) .sp-body');
let e = B; out.chain = []; while (e && e.id !== 'pause-menu') { out.chain.push(e.tagName + '.' + e.className.toString().slice(0, 40) + ' ' + r(e)); e = e.parentElement; }
return JSON.stringify(out, null, 1);

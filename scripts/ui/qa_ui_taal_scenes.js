// QA 29-11: taalcontrole, alle zichtbare tekst van de pauzemenu-onderdelen verzamelen (scripts/ui_shots.mjs)
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
await sleep(3000);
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
const out = {};
const grab = async (name, sub) => {
  try {
    PM.openPauseMenu(name, sub ? { sub } : {}); await sleep(900);
    const sc = document.querySelector('#pause-menu .pm-panel:not([hidden])');
    out[name + (sub ? ':' + sub : '')] = sc ? sc.innerText.replace(/\s+/g, ' ').slice(0, 6000) : '(geen paneel)';
    // ook de verborgen plaatsen: placeholders, titels, aria-labels
    const attrs = [...document.querySelectorAll('#pause-menu [placeholder], #pause-menu [title], #pause-menu [aria-label]')].map((e) => e.getAttribute('placeholder') || e.getAttribute('title') || e.getAttribute('aria-label'));
    out[name + (sub ? ':' + sub : '') + ' attrs'] = [...new Set(attrs)].join(' | ').slice(0, 3000);
  } catch (e) { out[name] = 'FOUT ' + e.message; }
  PM.closePauseMenu(); await sleep(200);
};
for (const [n, s] of [['spel', 'overzicht'], ['spel', 'samen'], ['spel', 'acties'], ['verhaal', 'opdrachten'], ['verhaal', 'personages'], ['todo'], ['loopbaan'], ['spullen'], ['garage'], ['veroverd'], ['prestaties'], ['fotos'], ['settings', 'video'], ['settings', 'sound'], ['settings', 'spel'], ['settings', 'moeilijkheid'], ['settings', 'besturing'], ['settings', 'camera'], ['settings', 'display'], ['settings', 'hints'], ['settings', 'a11y'], ['settings', 'online'], ['controls', 'toetsen'], ['controls', 'knoppen'], ['controls', 'overzicht'], ['controls', 'aanraken'], ['controls', 'hulp'], ['streken']]) await grab(n, s);
clearInterval(skipper);
return JSON.stringify(out);

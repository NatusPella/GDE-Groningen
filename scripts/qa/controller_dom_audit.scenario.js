// Scenario (body van een async functie, na controller_dom_audit.page.js): hoofdmenu, dan een nieuw spel, dan het pauzemenu.
const { scherm, press, sleep, PM, ST, uit } = window.__audit;
const want = (id) => !window.__only || id.includes(window.__only);
const shot = (n) => { if (window.__shotsOn) (window.__shotQ ||= []).push(n); return sleep(700); };
// 1. hoofdmenu
if (want('hoofdmenu')) {
  await scherm('hoofdmenu', async () => {}, { scopeSel: '#start-screen' });
  await shot('hoofdmenu');
}
// 2. nieuw spel starten (zoals de proefharnassen: A en Enter tot het spel loopt, cinematics overslaan)
const cine = await import('/js/cinematics.js');
const w = window.__debug.world;
for (let i = 0; i < 90 && !document.body.classList.contains('game-started'); i++) {
  await press('a', 100);
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  if (cine.isCinematicActive()) cine.skipCinematic();
  await sleep(1200);
}
uit.gestart = document.body.classList.contains('game-started');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 20 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(500); }
await sleep(3000);
await window.__audit.lichtRender();
w.devInvuln = true;
window.__debug.input.canLock = () => false;
// 3. het pauzemenu: alle onderdelen en alle tabbladen
const PLAN = [
  ['spel', ['overzicht', 'acties']], ['verhaal', ['opdrachten', 'personages']], ['todo', [null]], ['loopbaan', [null]], ['map', [null]],
  ['spullen', [null]], ['garage', [null]], ['boerderij', ['overzicht', 'boerderij', 'bedrijven', 'tekoop', 'snack', 'club']], ['veroverd', [null]], ['prestaties', [null]], ['fotos', [null]],
  ['settings', ['video', 'sound', 'spel', 'moeilijkheid', 'besturing', 'camera', 'display', 'hints', 'a11y', 'online']],
  ['controls', ['toetsen', 'knoppen', 'overzicht', 'aanraken', 'hulp']], ['over', [null]], ['streken', [null]], ['visboek', [null]], ['voetbal', [null]],
  ['spel', ['samen']], // als laatste: de naamkaart van Samen spelen sluit niet met B en blijft open
];
for (const [tab, subs] of PLAN) for (const sub of subs) {
  const id = 'pauze-' + tab + (sub ? '-' + sub : '');
  if (!want(id)) continue;
  await scherm(id, async () => { PM.closePauseMenu(); await sleep(250); PM.openPauseMenu(tab, sub ? { sub } : {}); }, { scopeSel: '#pause-menu' });
  await shot(id);
}
clearInterval(skipper);
return 'ok';

// Scenario (body van een async functie, na controller_dom_audit.page.js): hoofdmenu, dan een nieuw spel, dan het pauzemenu.
const { scherm, press, sleep, PM, ST, uit } = window.__audit;
const stap = (s) => { uit.stap = s; };
const want = (id) => !window.__only || id.includes(window.__only);
const shot = (n) => { if (window.__shotsOn) (window.__shotQ ||= []).push(n); return sleep(700); };
// 1. hoofdmenu
if (want('hoofdmenu')) {
  // het opstarten hoort niet bij de 90 s van het scherm: wacht eerst (max 20 s) tot de startpagina er is. Met ?startkeuze=alleen slaat het spel de startpagina
  // soms over (dan is er geen hoofdmenu om te meten): dat staat als overgeslagen in het rapport, niet als stilte
  for (let i = 0; i < 70; i++) { const st = document.getElementById('start-screen'); if (st && st.getClientRects().length) break; await sleep(300); }
  const stp = document.getElementById('start-screen');
  if (stp && stp.getClientRects().length) await scherm('hoofdmenu', async () => {}, { scopeSel: '#start-screen' });
  else uit.schermen.push({ id: 'hoofdmenu', overgeslagen: 'de startpagina stond niet in beeld (startkeuze=alleen)', interactief: 0, bereikbaar: 0, onbereikbaar: [], klikzonderfocus: [] });
  await shot('hoofdmenu');
}
// 2. nieuw spel starten (zoals de proefharnassen: A en Enter tot het spel loopt, cinematics overslaan)
const cine = await import('/js/cinematics.js');
const w = window.__debug.world;
stap('start');
for (let i = 0; i < 90 && !document.body.classList.contains('game-started'); i++) {
  const alleen = document.querySelector('[data-keuze="alleen"]'); if (alleen && alleen.getClientRects().length) alleen.click(); // Alleen spelen: geen Samen-naamkaart tussen de menu's
  if (!window.__nivGemeten && document.querySelector('.dk-keuze') && document.querySelector('.dk-keuze').getClientRects().length) { window.__nivGemeten = 1; await scherm('kaart-niveau', async () => {}, { scopeSel: '.dk-kaart' }); }
  await press('a', 100);
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  if (cine.isCinematicActive()) cine.skipCinematic();
  await sleep(1200);
}
stap('gestart');
// the character maker (19-12) opens after the difficulty and covers every screen: close it as a player does, or nothing below is measured
for (let i = 0; i < 40; i++) {
  const maker = document.querySelector('.km-overlay [data-knop="overslaan"]');
  if (maker && maker.getClientRects().length) { maker.click(); await sleep(1500); }
  else if (document.body.classList.contains('game-started')) break;
  await sleep(500);
}
uit.gestart = document.body.classList.contains('game-started');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 20 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(500); }
await sleep(3000);
stap('licht');
await window.__audit.lichtRender();
stap('licht klaar');
if (window.__only === 'debug') { // eenmalige diagnose van de naamkaart (zie controller_dom_audit.mjs --scherm=debug)
  const { press: p2 } = window.__audit;
  PM.openPauseMenu('spel'); await sleep(800);
  const C = await import('/js/onlineconsentui.js'); C.openOnlineStart({ terug: true }); await sleep(800);
  const snap = () => ({ act: document.activeElement && (document.activeElement.tagName + '.' + document.activeElement.className).slice(0, 40), ctx: document.documentElement.dataset.padCtx, osk: document.documentElement.classList.contains('osk-open'), kaartOpen: C.isOnlineStartOpen() });
  uit.debug = [snap()];
  for (const k of ['down', 'down', 'down', 'right']) { await p2(k); uit.debug.push(k + ' -> ' + JSON.stringify(snap())); }
  uit.debug.push('pad actief: ' + document.documentElement.dataset.pad + ' ' + (await import('/js/gamepad.js')).isPadActive());
  await p2('b'); uit.debug.push('na B: ' + JSON.stringify(snap()));
  return 'ok';
}
w.devInvuln = true;
window.__debug.input.canLock = () => false;
// 3. het pauzemenu: alle onderdelen en alle tabbladen
// own farm, businesses and club, or Bedrijven falls back to Nu and is never measured
(await import('/js/storyquery.js')).registerStoryQueries({ storyWorldOpen: () => true });
(await import('/js/bezitgate.js')).setUnlockGate(() => true);
try { (await import('/js/bezitlive.js')).schenkHoeveCompleet(); } catch (e) { uit.fouten.push('hoeve: ' + e.message); }
const PLAN = [
  ['spelen', ['alles', 'vervoer', 'werk', 'sport']],
  ['spel', ['overzicht', 'acties']], ['verhaal', ['opdrachten', 'personages', 'dagboek']], ['todo', [null]], ['loopbaan', [null]], ['map', [null]],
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
// 3b. de onderdelen van Boerderij en de stappen dieper (UI versie 2): het hoofd kiest er een, een knop in het blad opent de volgende
for (const [deel, via] of [['machines', ''], ['erf', ''], ['team', ''], ['kas', ''], ['percelen', 'velden'], ['gewas', 'velden'], ['loon', 'velden'], ['bank', 'kas']]) {
  const id = 'pauze-boerderij-deel-' + deel;
  if (!want(id)) continue;
  await scherm(id, async () => {
    PM.closePauseMenu(); await sleep(250); PM.openPauseMenu('boerderij', { sub: 'boerderij' }); await sleep(900);
    const klik = (d) => { const b = document.querySelector('#pause-menu [data-bd="' + d + '"]'); if (b) { b.click(); return true; } return false; };
    if (via) { klik(via); await sleep(500); }
    klik(deel);
    await sleep(700);
  }, { scopeSel: '#pause-menu' });
  await shot(id);
}
// 4. on the map the D-pad pans, so the tabs and the search must answer to their own buttons
if (want('pauze-map')) {
  const tabNu = () => { const t = document.querySelector('[data-tabblad][aria-selected="true"]'); return t && t.dataset.tabblad; };
  const openMap = async () => { PM.closePauseMenu(); await sleep(250); PM.openPauseMenu('map'); await sleep(1200); };
  await openMap(); const van = tabNu(); await press('rb'); await sleep(500); const naar = tabNu();
  await openMap(); await press('y'); await sleep(500); const zoek = document.querySelector('#pause-menu [data-find]'); const zoekt = !!(zoek && zoek.getClientRects().length);
  await press('b'); await openMap(); await press('start'); await sleep(500); const dicht = !PM.isPauseMenuOpen();
  uit.kaartKnoppen = { van, naar, zoekt, dicht };
}
clearInterval(skipper);
return 'ok';

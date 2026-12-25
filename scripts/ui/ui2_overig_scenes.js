// UI versie 2 (ADR 0096): de schermen die nog niet in beeld waren: Samen spelen met twee spelers, de lege lijst met openbare sessies, het foutscherm van het laden,
// de laadschermen in het spel en het kleine pauzeblad in een wedstrijd of bij een bijbaan.
//   node scripts/ui_shots.mjs --sizes=1280x720,1920x1080 --scenes=scripts/ui/ui2_overig_scenes.js --out=<map> [--only=samen-twee,sessies-leeg,fout,laden,kort]
// Samen spelen: de sessie is nagebootst (een gastheer met één gast, zonder netwerk); alleen de weergave telt. Niets schrijft naar echte opslag (wegwerpprofiel).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]):not(.done), .ls.on:not(.out)');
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
const D = window.__debug; const w = D.world; const p = w.player;
const PM = await imp('pausemenu');
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
await document.fonts.ready;
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const probeer = async (naam, fn) => { if (!want(naam)) return; try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); } };
const woorden = (n, sel) => { const el = document.querySelector(sel); const t = el && el.innerText ? el.innerText.split(/\s+/).filter((x) => /[A-Za-z]/.test(x)).length : -1; console.log('[scene] woorden ' + n + ': ' + t); done.push('woorden ' + n + ' ' + t); };
const klik = async (s, wacht = 500) => { const b = [...document.querySelectorAll('#pause-menu ' + s)].find((e) => e.getClientRects().length); if (b) { b.focus(); b.click(); await sleep(wacht); } return !!b; };
const FR = await imp('featurereveal'); FR.resetRevealSource();
const SQ = await imp('storyquery'); SQ.registerStoryQueries({ storyWorldOpen: () => true });

// een nagebootste sessie: wie het spel opende (plek 0) en een gast
const rooster = [
  { slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok', avatar: { naam: 'Tammo', kleur: '#4fb3ff', char: 'tammo' } },
  { slot: 1, char: 'tessa', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Roos', kleur: '#f2b134', char: 'tessa' } },
];
const rijen = (rol) => rooster.map((r) => ({
  slot: r.slot, naam: r.avatar.naam, kleur: r.avatar.kleur, vorm: ['driehoek', 'vierkant'][r.slot], jij: rol === 'host' ? r.slot === 0 : r.slot === 1,
  verbinding: 'ok', verbindingTekst: 'goed', ms: [null, 34][r.slot], passief: true, pvpInSpel: true, groep: '', leidt: false, doet: ['te voet', 'aan het stuur'][r.slot],
  afstand: [null, 40][r.slot], afstandTekst: ['', '40 m'][r.slot], x: p.x + 40 * r.slot, y: p.y - 30 * r.slot,
}));
const maakSessie = (rol) => {
  const hub = { roster: { max: 4, spelers: rooster }, cfg: {}, publiek: () => null, announce() {}, zetOpenbaar: () => ({ ok: true }), on() {}, off() {}, tick() {}, release() {} };
  w.coopSolo = false; w.coopRole = rol; w.coopPvp = { aan: true, passief: {} };
  w.coopRoster = rooster; w.coopSpelers = rijen(rol);
  w.coopNet = rol === 'host' ? { role: 'host', hub, route: 'kamer', info: {}, removing: {}, tick() {} } : { role: 'client', route: 'kamer', session: { slot: 1, caps: ['pvp'], welcome: { max: 4, lijst: rooster }, sendEvent: () => true, setInput() {}, tick() {} }, info: {}, tick() {} };
};
const weg = () => { w.coopNet = null; w.coopRole = null; w.coopSpelers = []; w.coopRoster = null; w.coopSolo = true; };
const gaSub = async (tab, sub) => { PM.closePauseMenu(); await sleep(150); PM.openPauseMenu(tab, sub ? { sub } : {}); await sleep(900); };

await probeer('samen-twee', async () => {
  maakSessie('host');
  { const CS = await imp('coopsave'); CS.writeSession(localStorage, CS.toSession(CS.readSession(localStorage), { code: 'KRWM7-PT2XB' })); }
  await sleep(500);
  await gaSub('spel', 'spelers'); woorden('samen-twee', '#pause-menu .pm-samen-spelers'); await shot('samen-twee');
  await klik('[data-kies="1"]'); await shot('samen-twee-gekozen', 500);
  await gaSub('spel', 'uitnodigen'); woorden('samen-code', '#pause-menu .sm-duo'); await shot('samen-code');
  PM.closePauseMenu(); weg();
});
await probeer('sessies-leeg', async () => {
  const M = await imp('serverbrowserui'); M.openServerbrowser({ naam: 'Proefspeler' }); await shot('sessies-leeg', 4000);
  tap('Escape', 'Escape'); await sleep(500); document.querySelectorAll('#serverbrowser').forEach((e) => e.remove());
});
await probeer('fout', async () => {
  const l = document.getElementById('loading'); if (!l) throw new Error('geen #loading');
  l.style.display = ''; l.classList.remove('done'); delete l.dataset.gone;
  window.__gdeBootFout('Een deel van de wereld kon niet geladen worden.'); await shot('fout', 800);
  l.style.display = 'none';
});
await probeer('laden', async () => {
  const LS = await imp('loadscreen');
  LS.startLoadScreen(w, { kind: 'travel', name: 'Uithuizen', fromX: p.x, fromY: p.y, vehicle: 'trein' }); await shot('laden-reis', 900);
  for (let i = 0; i < 100 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(200);
  LS.startLoadScreen(w, { kind: 'save', name: 'Groningen' }); await shot('laden-save', 900);
  for (let i = 0; i < 100 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(200);
  LS.startLoadScreen(w, { kind: 'snel', name: 'Zoutkamp' }); await shot('laden-snel', 700);
  for (let i = 0; i < 100 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(200);
});
await probeer('kort', async () => {
  // de wereld staat stil (w.paused) terwijl de nagebootste sessie bestaat, zodat updateGameplay er niet over struikelt
  const open = async (naam, fake, leeg) => {
    w.paused = true; fake(); await sleep(200);
    PM.openPauseMenu(); await sleep(1000); woorden(naam, '#pause-menu .pm-kort__blad'); await shot(naam, 500);
    PM.closePauseMenu(); await sleep(300); leeg(); w.paused = false; await sleep(500);
  };
  PM.closePauseMenu(); await sleep(300);
  await open('kort-wedstrijd', () => { w.voetbalGame = { career: true }; }, () => { w.voetbalGame = null; });
  const j = w.sideJobActions; const oud = j && { active: j.active, name: j.name };
  if (j) await open('kort-dienst', () => { j.active = () => true; j.name = () => 'Pakketdienst'; }, () => { j.active = oud.active; j.name = oud.name; });
});
clearInterval(skipper);
return done;

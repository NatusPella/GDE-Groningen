// G48 (besluit eigenaar 11-12): de figuurkeuze in Samen spelen in beeld. De sessie is nagebootst (geen netwerk), alleen de
// weergave telt: het tabblad Spelers met de keuze Tammo, Tessa of Eigen figuur (bezet = uit met de reden), en de wereld
// waarin een gast Tessa is: de computer-Tessa naast wie het spel opende staat dan niet in beeld, nooit twee keer dezelfde.
//   node .scr/slotrun.mjs figuur -- node scripts/ui_shots.mjs --sizes=1280x720 --scenes=scripts/ui/figuur_scenes.js --out=<map>
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]), .ls.on:not(.out)');
const klaar = () => document.body.classList.contains('game-started') && window.__debug && window.__debug.world && window.__debug.world.map && !laadt();
const done = [];
for (let i = 0; i < 90 && !klaar(); i++) {
  if (!document.body.classList.contains('game-started')) tap('Enter', 'Enter');
  if (window.__debug && window.__debug.world && window.__debug.world.paused) tap(' ', 'Space');
  await sleep(1000);
}
// staat er na het starten nog een laadscherm voor de wereld (in dit harnas soms), dan gaat het weg voor de beelden
for (const el of document.querySelectorAll('#loading, .ls.on, #start-screen')) el.style.display = 'none';
await sleep(3000);
const D = window.__debug; const w = D.world;
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const probeer = async (naam, fn) => { try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); } };
const PM = await imp('pausemenu');
const CC = await imp('coopclient');
const only = (window.__shotsOnly || '').split(',').filter(Boolean);
const wil = (n) => !only.length || only.includes(n);
const p = w.player;

// de gastheer is Tammo (Mo), Sanne is Tessa, Rik is zijn eigen figuur
const rooster = [
  { slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok', avatar: { naam: 'Mo', kleur: '#4fb3ff', fig: 'tammo' } },
  { slot: 1, char: 'sanne', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Sanne', kleur: '#5bd6a0', char: 'sanne', fig: 'anita' } },
  { slot: 2, char: 'rik', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Rik', kleur: '#f2b134', char: 'rik', fig: 'own' } },
];
const rijen = (mij) => rooster.map((r) => ({ slot: r.slot, naam: r.avatar.naam, kleur: r.avatar.kleur, vorm: ['driehoek', 'cirkel', 'vierkant'][r.slot], jij: r.slot === mij, verbinding: 'ok', verbindingTekst: 'goed', ms: r.slot === mij ? null : 30, passief: true, pvpInSpel: true, groep: '', leidt: false, doet: 'te voet', afstand: 3, afstandTekst: 'bij je', x: p.x + 2 * r.slot, y: p.y }));
const maakSessie = (rol, mij) => {
  const hub = { roster: { max: 4, spelers: rooster }, cfg: {}, publiek: () => null, announce() {}, _announceList() {}, zetOpenbaar: () => ({ ok: true }), on() {}, off() {} };
  w.coopSolo = false; w.coopRole = rol; w.coopPvp = { aan: true, passief: {} };
  w.coopRoster = rooster; w.coopSpelers = rijen(mij);
  w.coopNet = rol === 'host' ? { role: 'host', hub, route: 'kamer', info: {}, meedoen: { opdracht: null, standen: {} } } : { role: 'client', route: 'kamer', session: { slot: mij, caps: ['pvp'], welcome: { max: 4, lijst: rooster }, sendEvent: () => true }, info: {} };
};
const weg = () => { w.coopNet = null; w.coopRole = null; w.coopSpelers = []; w.coopFigures = {}; };
const sluit = async () => { tap('Escape', 'Escape'); await sleep(400); tap('Escape', 'Escape'); await sleep(600); };

if (wil('keuze')) await probeer('keuze', async () => {
  maakSessie('client', 2); await sleep(300); // Rik: Tammo en Tessa zijn van anderen
  PM.openPauseMenu('spelers'); await sleep(1800);
  const el = document.querySelector('#pause-menu .cs-figuren'); if (el) el.scrollIntoView({ block: 'center' });
  await shot('figuur-keuze-gast', 600);
  const k = document.querySelector('#pause-menu .cs-figuren button'); done.push('knoppen: ' + [...document.querySelectorAll('#pause-menu .cs-figuren button')].map((b) => `${b.textContent}${b.disabled ? '(uit)' : ''}${b.getAttribute('aria-pressed') === 'true' ? '(gekozen)' : ''}`).join(', ') + (k ? '' : ' GEEN'));
  await sluit(); weg();
});
if (wil('wereld')) await probeer('wereld', async () => {
  maakSessie('host', 0); w.paused = false;
  CC.applyOwnFigure(w);
  // de figuren van de gasten naast de gastheer: Sanne als Tessa, Rik als zijn eigen figuur
  for (const r of rooster.slice(1)) { const f = CC.ensureFigure(w, r.slot, r.char, r.avatar); f.x = p.x + Math.cos(p.angle + 2.4 + r.slot * 0.5) * 2.5; f.y = p.y + Math.sin(p.angle + 2.4 + r.slot * 0.5) * 2.5; f.angle = p.angle; }
  await sleep(2500);
  done.push('metgezel verborgen: ' + CC.companionTaken(w));
  await shot('figuur-wereld-host', 600);
  weg();
});
clearInterval(skipper);
return done;

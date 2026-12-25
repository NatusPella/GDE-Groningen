// Alle schermen van het menu met zeven tabs (ADR 0096), leeg spel: node scripts/ui_shots.mjs --scenes=scripts/ui/menu_v2_scenes.js --sizes=1280x720,1920x1080
// Scenes for scripts/ui_shots.mjs (run by desktop --perf-script, one page per
// window size). Each scene opens a screen and logs "[capture] <name>", which
// devtools.js turns into <out>/<size>-<name>.png. Nothing here writes saves:
// the run uses a throwaway profile.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 40 && !document.body.classList.contains('game-started'); i++) {
  // a touch run taps the menu instead: the news panel of a fresh profile closes, 'Nieuw spel' is tapped
  if (/[?&]touch=1/.test(location.search)) {
    const news = document.querySelector('#start-screen .ss-news');
    if (news && !news.hidden) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })); } await sleep(500); }
    const item = (window.__menuStart ? { click: () => window.__menuStart('doorgaan') } : null);
    if (item) item.click();
  }
  for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); }
  await sleep(2500);
  for (let k = 0; k < 6 && window.__debug && window.__debug.world.paused; k++) {
    for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); }
    await sleep(700);
  }
}
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics');
const VEH = await imp('vehicle');
const PM = await imp('pausemenu');
const { P = (x, y) => [x, y] } = await imp('worldframe').catch(() => ({}));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(600); };
const done = [`viewport ${innerWidth}x${innerHeight} dpr ${devicePixelRatio} ui ${getComputedStyle(document.documentElement).getPropertyValue('--ui')}`];
const key = (ty, k) => { for (const tg of [window]) tg.dispatchEvent(new KeyboardEvent(ty, { key: k, bubbles: true })); };
const press = async (k) => { key('keydown', k); key('keyup', k); await sleep(400); };
const root = () => document.querySelector('#pause-menu');
const info = (n) => { const r = root(); const b = (s) => { const e = r.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map(Math.round); }; done.push(n + ' ' + JSON.stringify({ top: b('.pm-top'), sheet: b('.pm-sheet'), zij: b('.pm-zij'), onder: b('.pm-onder'), foot: b('.pm-footer'), focus: (document.activeElement.textContent || '').trim().slice(0, 30), kort: r.classList.contains('pm-kort-open') })); };
const open = async (n, args, after) => {
  if (!want(n)) return;
  try {
    PM.openPauseMenu(...args); await sleep(600);
    if (after) await after();
    await shot('m-' + n, 1500); info(n);
  } catch (e) { done.push(n + ' FOUT ' + (e && e.stack)); }
  PM.closePauseMenu(); await sleep(300);
};
await open('nu', ['spel']);
await open('kaart', ['map']);
await open('spelen', ['spelen']);
await open('verhaal', ['verhaal']);
await open('album', ['prestaties']);
await open('bedrijven', ['boerderij']);
await open('spullen', ['spullen']);
await open('samen', ['samen']);
await open('systeem', ['settings']);
if (want('tegels') || want('wizard') || want('uitleg')) {
  const S = await imp('settings'); S.setSetting('onlineNaam', 'Kofschip'); S.setSetting('onlineMeedoen', true); S.setSetting('multiplayerConsentRemembered', true);
  await open('tegels', ['spel', { sub: 'samen' }]);
  await open('uitleg', ['spel', { sub: 'samen' }], async () => { root().querySelector('[data-uitleg]').click(); });
  await open('wizard', ['spel', { sub: 'samen' }], async () => { root().querySelector('.cs-start [data-act="kies-host"]').click(); await sleep(400); done.push('wizard ' + (root().querySelector('[data-samen-start] h2, [data-samen-start] h3, [data-samen-start] .sw-titel') || {}).textContent); });
  S.setSetting('onlineNaam', ''); S.setSetting('multiplayerConsentRemembered', false);
}
await open('opslaan', ['spel', { sub: 'acties' }], async () => { const a = root().querySelector('[data-action="save"]'); if (a) a.click(); await sleep(1500); });
await open('besturing', ['controls']);
if (want('kort')) {
  w.sideJobActions = { active: () => ({ id: 'taxi' }), name: () => 'Taxi', stop: () => {} };
  PM.openPauseMenu(); await sleep(800); await shot('m-kort', 1200); info('kort');
  const b = root().querySelector('[data-kort="besturing"]'); if (b) b.click(); await shot('m-kort-besturing', 900);
  PM.closePauseMenu();
}
if (['spelers','uitnodigen','sessie','wacht'].some(want)) {
const rooster = [{ slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok', avatar: { naam: 'Tammo', kleur: '#4fb3ff', char: 'tammo' } }, { slot: 1, char: 'rik', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Rik', kleur: '#f2b134', char: 'rik' } }, { slot: 2, char: 'sanne', rol: 'gast', verbinding: 'lag', avatar: { naam: 'Sanne', kleur: '#5bd6a0', char: 'sanne' } }, { slot: 3, char: 'bram', rol: 'gast', verbinding: 'lost', avatar: { naam: 'Bram', kleur: '#b78cff', char: 'bram' } }]; const rijen = (rol) => rooster.map((r) => ({ slot: r.slot, naam: r.avatar.naam, kleur: r.avatar.kleur, vorm: ['driehoek', 'vierkant', 'cirkel', 'vijfhoek'][r.slot], jij: rol === 'host' ? r.slot === 0 : r.slot === 1, verbinding: r.verbinding, verbindingTekst: { ok: 'goed', lag: 'hapert', lost: 'weg' }[r.verbinding], ms: [null, 34, 180, null][r.slot], passief: r.slot !== 1, pvpInSpel: true, groep: r.slot === 0 ? 'leidt Het Loket' : '', leidt: r.slot === 0, doet: ['te voet', 'in een voertuig', 'aan het stuur', 'onbekend'][r.slot], afstand: [null, 40, 420, null][r.slot], afstandTekst: ['', '40 m', '420 m', ''][r.slot], x: r.slot === 3 ? null : p.x + 40 * r.slot, y: r.slot === 3 ? null : p.y - 30 * r.slot })); const maakSessie = (rol) => { const hub = { roster: { max: 4, spelers: rooster }, cfg: {}, publiek: () => null, announce() {}, zetOpenbaar: () => ({ ok: true }), on() {}, off() {}, tick() {}, release() {} }; w.coopSolo = false; w.coopRole = rol; w.coopPvp = { aan: true, passief: {} }; w.coopRoster = rooster; w.coopSpelers = rijen(rol); w.coopNet = rol === 'host' ? { role: 'host', hub, route: 'kamer', info: {}, removing: {} } : { role: 'client', route: 'kamer', session: { slot: 1, caps: ['pvp'], welcome: { max: 4, lijst: rooster }, sendEvent: () => true, setInput() {} }, info: {} }; }; 
maakSessie('host'); { const CS = await imp('coopsave'); CS.writeSession(localStorage, CS.toSession(CS.readSession(localStorage), { code: 'GRN-482' })); } await sleep(800);
await open('spelers', ['spelers']);
await open('uitnodigen', ['spel', { sub: 'uitnodigen' }]);
await open('sessie', ['spel', { sub: 'sessie' }]);
w.coopNet = null; w.coopRole = null; w.coopSolo = true; w.coopSpelers = []; w.coopRoster = null;
}
console.log('[scene] ' + done.join(' | '));
clearInterval(skipper);
return done;

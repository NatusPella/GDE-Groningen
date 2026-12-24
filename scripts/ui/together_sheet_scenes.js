// Samen (ADR 0096): Players, Invite and Session with a faked full session, word counts in the log: node scripts/ui_shots.mjs --scenes=scripts/ui/together_sheet_scenes.js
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
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const shot = async (n) => { if (!want(n)) return; await sleep(900); console.log('[capture] ' + n); await sleep(900); };
const LOG = [];
const Q = (s) => document.querySelector('#pause-menu ' + s);
const vis = (s) => [...document.querySelectorAll('#pause-menu ' + s)].find((e) => e.getClientRects().length);
const go = async (n, sub) => { PM.closePauseMenu(); await sleep(150); PM.openPauseMenu(n, sub ? { sub } : {}); await sleep(600); };
const click = async (s) => { const b = vis(s); if (b) { b.focus(); b.click(); await sleep(400); } else LOG.push('NIET GEVONDEN ' + s); return !!b; };
w.money = 1240;
const words = (n) => { const el = vis('.pm-samen-spelers') || vis('.pm-samen'); if (!el) { LOG.push(n + ' GEEN BLAD'); return; } const t = el.innerText.split(/\s+/).filter((x) => /[A-Za-z]/.test(x)); LOG.push(n + ' woorden ' + t.length + ' geel ' + el.querySelectorAll('.ds-z-knop:not(.ds-z-knop--secundair):not(.ds-z-knop--ghost)').length + ' over ' + (el.scrollHeight - el.clientHeight) + ' breed ' + (el.scrollWidth - el.clientWidth)); };
const snap = async (n) => { words(n); await shot(n); };
await go('spel', 'samen'); await snap('sm-alleen');
const rooster = [{ slot: 0, char: 'tammo', rol: 'host', verbinding: 'ok', avatar: { naam: 'Tammo', kleur: '#4fb3ff', char: 'tammo' } }, { slot: 1, char: 'rik', rol: 'gast', verbinding: 'ok', avatar: { naam: 'Rik', kleur: '#f2b134', char: 'rik' } }, { slot: 2, char: 'sanne', rol: 'gast', verbinding: 'lag', avatar: { naam: 'Sanne', kleur: '#5bd6a0', char: 'sanne' } }, { slot: 3, char: 'bram', rol: 'gast', verbinding: 'lost', avatar: { naam: 'Bram', kleur: '#b78cff', char: 'bram' } }]; const rijen = (rol) => rooster.map((r) => ({ slot: r.slot, naam: r.avatar.naam, kleur: r.avatar.kleur, vorm: ['driehoek', 'vierkant', 'cirkel', 'vijfhoek'][r.slot], jij: rol === 'host' ? r.slot === 0 : r.slot === 1, verbinding: r.verbinding, verbindingTekst: { ok: 'goed', lag: 'hapert', lost: 'weg' }[r.verbinding], ms: [null, 34, 180, null][r.slot], passief: r.slot !== 1, pvpInSpel: true, groep: r.slot === 0 ? 'leidt Het Loket' : '', leidt: r.slot === 0, doet: ['te voet', 'in een voertuig', 'aan het stuur', 'onbekend'][r.slot], afstand: [null, 40, 420, null][r.slot], afstandTekst: ['', '40 m', '420 m', ''][r.slot], x: r.slot === 3 ? null : p.x + 40 * r.slot, y: r.slot === 3 ? null : p.y - 30 * r.slot })); const maakSessie = (rol) => { const hub = { roster: { max: 4, spelers: rooster }, cfg: {}, publiek: () => null, announce() {}, zetOpenbaar: () => ({ ok: true }), on() {}, off() {}, tick() {}, release() {} }; w.coopSolo = false; w.coopRole = rol; w.coopPvp = { aan: true, passief: {} }; w.coopRoster = rooster; w.coopSpelers = rijen(rol); w.coopNet = rol === 'host' ? { role: 'host', hub, route: 'kamer', info: {}, removing: {} } : { role: 'client', route: 'kamer', session: { slot: 1, caps: ['pvp'], welcome: { max: 4, lijst: rooster }, sendEvent: () => true, setInput() {}, tick() {} }, info: {} }; }; 
maakSessie('host'); { const CS = await imp('coopsave'); CS.writeSession(localStorage, CS.toSession(CS.readSession(localStorage), { code: 'KRWM7-PT2XB' })); } await sleep(600);
await go('spel', 'spelers'); await snap('sm-spelers');
await click('[data-kies="3"]'); await snap('sm-spelers-weg');
await click('[data-kies="1"]'); await click('[data-view="roep"]'); await snap('sm-roepen'); await click('[data-terug]');
await click('[data-kies="0"]'); await click('[data-view="profiel"]'); await snap('sm-figuur'); await click('[data-terug]');
await go('spel', 'uitnodigen'); await snap('sm-uitnodigen');
await click('[data-ww]'); await snap('sm-uitnodigen-ww');
await go('spel', 'sessie'); await snap('sm-sessie');
maakSessie('gast'); w.coopNet.role = 'client'; await go('spel', 'spelers'); await snap('sm-spelers-gast');
await go('spel', 'uitnodigen'); await snap('sm-uitnodigen-gast');
w.coopNet = null; w.coopRole = null; w.coopSolo = true; w.coopSpelers = []; w.coopRoster = null;
const pre = document.createElement('pre'); pre.textContent = LOG.join('\n') || 'leeg'; pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#fff;color:#000;font:16px/1.3 monospace;white-space:pre-wrap'; document.body.appendChild(pre); await shot('sm-log');

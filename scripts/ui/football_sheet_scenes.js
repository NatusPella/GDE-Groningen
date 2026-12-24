// The football sheet (ADR 0096) with a started career, word counts in the log: node scripts/ui_shots.mjs --scenes=scripts/ui/football_sheet_scenes.js
// De bladen van het menu (ADR 0096) met nagebootst bezit, plus een loop met toetsen en een nagebootste controller (b-log): node scripts/ui_shots.mjs --scenes=scripts/ui/menu_v2_pages_scenes.js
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
const V = await imp('voetbalcarrierelive'); const C = await imp('voetbalcarriere'); const UI = await imp('voetbalcarriereui');
const FR = await imp('featurereveal'); FR.resetRevealSource();
const SQ = await imp('storyquery'); SQ.registerStoryQueries({ storyWorldOpen: () => true });
const words = (n) => { const el = vis('.vb-pane'); if (!el) { LOG.push(n + ' GEEN BLAD'); return; } const t = el.innerText.split(/\s+/).filter((x) => /[A-Za-z]/.test(x)); LOG.push(n + ' woorden ' + t.length + ' geel ' + el.querySelectorAll('.ds-z-knop:not(.ds-z-knop--secundair):not(.ds-z-knop--ghost)').length + ' over ' + [...el.querySelectorAll('.ds-z-blad__hoofd, .ds-z-blad__naast')].map((x) => x.scrollHeight - x.clientHeight).join('/')); };
const snap = async (n) => { words(n); await shot(n); };
const tabTo = async (t) => { await click('[data-vb="tab:' + t + '"]'); };
await go('voetbal'); await snap('vb-nieuw');
await tabTo('vrij'); await snap('vb-nieuw-vrij'); await tabTo('overzicht');
await click('[data-vb="start"]'); await snap('vb-verder-wacht');
V.advance(w, 3); await go('voetbal'); await tabTo('overzicht'); await snap('vb-verder');
for (const t of ['vrij', 'selectie', 'training', 'stand']) { await tabTo(t); await snap('vb-' + t); }
await tabTo('selectie'); await click('[data-vb="slot:5"]'); await snap('vb-elftal-gekozen');
await tabTo('tactiek'); await snap('vb-tactiek'); await click('[data-vb="terug"]');
await tabTo('spelers'); await snap('vb-spelers'); await click('[data-vb="terug"]');
await tabTo('training'); await tabTo('trainmeer'); await snap('vb-trainmeer'); await click('[data-vb="terug"]');
await tabTo('stand'); await tabTo('cijfers'); await snap('vb-cijfers'); await click('[data-vb="terug"]'); await tabTo('kalender'); await snap('vb-kalender'); await click('[data-vb="terug"]');
await tabTo('overzicht'); await tabTo('meer'); await snap('vb-meer'); await click('[data-vb="terug"]');
await tabTo('club'); await snap('vb-club'); await click('[data-vb="cldeel:tenue"]'); await snap('vb-club-tenue');
{ const c = V.getCareer(); V.replaceCareer({ ...c, flags: { ...c.flags, shareReady: true }, roles: { trainer: true, manager: true } }); }
w.money = 500000; await go('voetbal'); await tabTo('overzicht'); await snap('vb-vol-verder'); await tabTo('club'); await click('[data-vb="cldeel:deel"]'); await snap('vb-vol-club');
for (const d of ['stadion', 'sponsors']) { await click('[data-vb="cldeel:' + d + '"]'); await snap('vb-club-' + d); }
await tabTo('selectie'); await click('[data-vb="slot:3"]'); await snap('vb-vol-elftal');
await go('boerderij', 'club'); await snap('vb-bedrijven-club');
const pre = document.createElement('pre'); pre.textContent = LOG.join('\n') || 'leeg'; pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#fff;color:#000;font:16px/1.3 monospace;white-space:pre-wrap'; document.body.appendChild(pre); await shot('vb-log');

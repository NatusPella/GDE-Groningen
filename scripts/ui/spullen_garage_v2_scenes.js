// Spullen en Garage in de vorm van UI versie 2 (ADR 0096): wapens, eten met de weggooivraag, het detail met Meer, en de garage met koop, slot en bevestigingen, plus een woordtelling per scherm (log): node scripts/ui_shots.mjs --scenes=scripts/ui/spullen_garage_v2_scenes.js
// Nothing here writes saves: the run uses a throwaway profile.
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
w.money = 500000;
const words = (n) => { const b = vis('.pm-sheet'); const t = b ? b.innerText : ''; console.log('[woorden] ' + n + ' ' + (t.match(/[\p{L}][\p{L}\p{N}'’-]*/gu) || []).length + (/%/.test(t) ? ' PROCENT' : '')); };
const snap = async (n) => { words(n); await shot(n); };
const COMBAT = await imp('combat'); const SH = await imp('shops'); const ETEN = await imp('eten');
const SP = await imp('spullen');
const garageOpen = async () => { await go('garage'); await sleep(2500); };
const kies = async (sel) => { const b = vis(sel); if (b) { b.focus(); b.click(); await sleep(700); } else LOG.push('NIET GEVONDEN ' + sel); };
for (const k of Object.keys(COMBAT.WEAPONS || {}).filter((x) => x !== 'fists').slice(0, 6)) w.ammo[k] = 30;
for (const k of ['patat', 'frikandel', 'bolus', 'kroket']) { try { ETEN.voegEtenToe(w, k, 3); } catch (e) { LOG.push('eten ' + k + ' ' + e.message); } }
for (const k of Object.keys(SH.VEHICLE_STOCK || {}).slice(0, 5)) { try { SH.addOwnedStock(k); } catch (e) { LOG.push('stock ' + k + ' ' + e.message); } }
// Bereikbaarheid met het D-pad: een wandeling met de pijltjes (zelfde route als de D-pad: padlogic.spatialNext) over het zichtbare blad; wat niet bereikt wordt staat in beeld.
const sleutel = (e) => (e.dataset && (e.dataset.spul || e.dataset.spulDeel || e.dataset.garageSelect || e.dataset.garageCat || e.dataset.garageDeliver || e.dataset.garageKoop || e.dataset.garageSell || e.dataset.spulAct || e.dataset.spulWeg || e.dataset.goto)) || e.tagName + '.' + (e.className.baseVal === undefined ? e.className : '').split(' ')[0];
const toets = (k) => { const t = document.activeElement || document.body; for (const type of ['keydown', 'keyup']) t.dispatchEvent(new KeyboardEvent(type, { key: k, code: k, bubbles: true, cancelable: true })); };
const bereik = async (naam) => {
  const paneel = vis('.pm-panel:not([hidden])') || document.querySelector('#pause-menu');
  const lijst = () => [...document.querySelectorAll('#pause-menu .pm-panel:not([hidden]) :is(button, summary, [tabindex="0"])')].filter((e) => !e.disabled && e.getClientRects().length && !e.closest('[hidden]'));
  const alle = lijst(); const gezien = new Set();
  const eerste = alle[0]; if (eerste) eerste.focus();
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const rich = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'];
  for (let n = 0; n < 260; n++) { toets(rich[Math.floor(rnd() * 4)]); if (n % 3 === 0) await sleep(15); const a = document.activeElement; if (a && alle.includes(a)) gezien.add(a); }
  const mis = alle.filter((e) => !gezien.has(e)).map(sleutel);
  const o = document.createElement('div'); o.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;color:#000;font:13px monospace;padding:4px;max-width:700px'; o.textContent = naam + ': bereikt ' + gezien.size + ' van ' + alle.length + (mis.length ? '; niet bereikt: ' + mis.join(', ') : '; alles bereikt'); document.body.appendChild(o);
  await snap('v2-bereik-' + naam); o.remove();
};
// Spullen: eten, met de weggooivraag
await go('spullen'); await click('[data-spul-deel="voedsel"]'); await sleep(600); await snap('v2-spullen-eten');
await click('[data-spul-weg]'); await snap('v2-spullen-weggooien');
await click('[data-spul-weg-nee]');
await click('[data-spul-deel="wapens"]'); await snap('v2-spullen-wapens');
await click('[data-spul-deel="thuis"]'); await sleep(500); await snap('v2-spullen-leeg');
await click('[data-spul-deel="alles"]'); await click('.sp-meer summary'); await snap('v2-spullen-meer');
await bereik('spullen');
// Garage: een eigen voertuig, een te koop en een op slot; de bevestigingsvraag bij verkopen
{ const GK = await imp('garageknown'); const rec = GK.knownRecord(); const ids = Object.entries(SH.VEHICLE_STOCK); for (const [k, sp] of ids.filter(([, sp]) => !sp.unlock).slice(5, 9)) if (!rec.keys.includes(k)) rec.keys.push(k); for (const [k] of ids.filter(([, sp]) => sp.unlock).slice(0, 2)) if (!rec.keys.includes(k)) rec.keys.push(k); }
await garageOpen(); await snap('v2-garage');
await click('[data-garage-cat="all"]'); await sleep(1500);
const kaarten = [...document.querySelectorAll('#pause-menu .gar-card')];
const teKoop = kaarten.find((c) => c.dataset.group === 'sale'); const slot = kaarten.find((c) => c.dataset.group === 'locked');
if (teKoop) { teKoop.focus(); teKoop.click(); await sleep(1200); await snap('v2-garage-te-koop'); } else LOG.push('geen te-koop-kaart');
if (slot) { slot.scrollIntoView(); slot.focus(); slot.click(); await sleep(1200); await snap('v2-garage-slot'); } else LOG.push('geen slot-kaart');
const eigen = kaarten.filter((c) => c.dataset.group === 'owned');
if (eigen[1]) { eigen[1].focus(); eigen[1].click(); await sleep(1200); await click('[data-garage-sell]'); await sleep(1500); await snap('v2-garage-verkopen'); await bereik('garage'); } else LOG.push('geen eigen kaart');
console.log('[scenes] ' + JSON.stringify(LOG));

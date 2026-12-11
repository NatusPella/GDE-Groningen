// G24 (#1033): de roostervlucht van M12 helemaal, met de automatische piloot: Lauwersoog, de landing op het UMCG, de cruise naar de
// Dollard en de vangst naast de mand. Bij elke nieuwe stap een beeld en een meting van de HUD; daarna de HUD na de vlucht.
// Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=heli. window.__f3j = { max } (seconden).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world;
const imp = (f) => import('/js/' + f + '.js');
const MAX = ((window.__f3j || {}).max || 600) * 1000;
const cine = await imp('cinematics');
const DN = await imp('daynight');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !w.heliRun) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const fix = () => { w.clock = 14; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const fixer = setInterval(fix, 500);
const grab = async (name) => { console.log('[capture] ' + name); await sleep(700); };
const zichtbaar = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0 && r.width > 0 && r.height > 0; };
const H = window.__heliRun;
const meet = (stap) => {
  const hh = document.getElementById('heli-hud'); const hud = document.getElementById('hud');
  const s = H.state ? H.state() : null;
  return { stap, t: Math.round(performance.now() / 1000), klassen: [...document.body.classList].filter((c) => /heli|cine|hide|montage/.test(c)), heliRun: !!w.heliRun, heliHud: zichtbaar(hh), heliTekst: hh ? (hh.querySelector('.hh-panel') || hh).textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : null, hud: zichtbaar(hud), leg: s && s.leg, legIndex: s && s.legIndex, phase: s && s.phase, catchP: s && s.catchP, heli: s && [Math.round(s.x), Math.round(s.y), Math.round(s.z)], ballon: s && s.balloon && [Math.round(s.balloon.x), Math.round(s.balloon.y), Math.round(s.balloon.z)] };
};
const out = { stappen: [], fouten: [] };
window.addEventListener('error', (e) => out.fouten.push(String(e.message).slice(0, 200)));
for (let k = 0; k < 60 && !(H && H.spot && H.spot()); k++) await sleep(500);
await sleep(3000);
let uitslag = null;
H.autopilot = true;
out.gestart = H.start('rooster', (r) => { uitslag = r; });
const t0 = performance.now();
let laatste = null; let n = 0;
while (!uitslag && performance.now() - t0 < MAX) {
  const s = H.state ? H.state() : null;
  const leg = s ? s.legIndex + '-' + s.leg + '-' + s.phase : null;
  const label = (document.querySelector('#heli-hud .hh-panel') || {}).textContent || '';
  const sleutel = leg + '|' + label.replace(/\d+/g, '').slice(0, 40);
  if (sleutel !== laatste && n < 14) { laatste = sleutel; n++; await sleep(1500); out.stappen.push(meet('leg-' + leg)); await grab(`r${String(n).padStart(2, '0')}-leg${leg}`); }
  await sleep(400);
}
out.uitslag = uitslag ? { ok: uitslag.ok, reason: uitslag.reason, variant: uitslag.variant } : 'geen (tijd op)';
if (!uitslag) { out.stappen.push(meet('tijd-op')); await grab('tijd-op'); H.abort(); out.afgebroken = true; }
await sleep(3000);
out.stappen.push(meet('na')); await grab('na');
await sleep(5000);
out.stappen.push(meet('na-8s')); await grab('na-8s');
H.autopilot = false;
clearInterval(skipper); clearInterval(fixer);
return JSON.stringify(out);

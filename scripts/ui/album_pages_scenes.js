// Nu, Spelen > Verhaal and the four Album sheets (ADR 0096), new player and a filled one, with a word count per sheet:
//   node scripts/ui_shots.mjs --scenes=scripts/ui/album_pages_scenes.js --sizes=1280x720
// Scenes for scripts/ui_shots.mjs (run by desktop --perf-script). Nothing here writes a real save: the run uses a throwaway profile.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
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
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const LOG = [`viewport ${innerWidth}x${innerHeight}`];
const Q = (s) => [...document.querySelectorAll('#pause-menu ' + s)].find((e) => e.getClientRects().length);
// visible words of the sheet (without tab bar, side list and footer)
const words = () => {
  const sheet = document.querySelector('#pause-menu .pm-sheet') || document.querySelector('#pause-menu');
  return (sheet.innerText || '').split(/\s+/).filter((x) => /[A-Za-zÀ-ÿ]/.test(x)).length;
};
const shot = async (n) => { await sleep(1300); LOG.push(`${n} woorden ${words()} focus "${(document.activeElement.textContent || '').trim().slice(0, 30)}"`); console.log('[capture] ' + n); await sleep(700); };
const click = async (s) => { const b = Q(s); if (b) { b.focus(); b.click(); await sleep(500); } else LOG.push('NIET GEVONDEN ' + s); };
const open = async (n, section, sub, after) => {
  if (!want(n)) return;
  try {
    PM.closePauseMenu(); await sleep(200);
    PM.openPauseMenu(section, sub ? { sub } : {}); await sleep(700);
    if (after) await after();
    await shot(n);
  } catch (e) { LOG.push(n + ' FOUT ' + (e && e.stack)); }
};
const FR = await imp('featurereveal'); FR.resetRevealSource();
const SQ = await imp('storyquery'); SQ.registerStoryQueries({ storyWorldOpen: () => true });
const sheets = async (p) => {
  await open(p + '-nu', 'spel', 'overzicht');
  await open(p + '-verhaal', 'verhaal', 'opdrachten');
  await open(p + '-prestaties', 'prestaties');
  await open(p + '-buurten', 'veroverd');
  await open(p + '-dagboek', 'verhaal', 'dagboek');
  await open(p + '-fotos', 'fotos');
};
await sheets('nieuw');
// a filled player: money, story steps done, achievements, a farm, photos and areas
w.money = 12500;
try { const BL = await imp('bezitlive'); BL.schenkHoeveCompleet(); } catch (e) { LOG.push('hoeve ' + e); }
try { const S = await imp('story'); const steps = S.getStorySteps(); S.devJumpTo(steps[9].id); await sleep(3000); for (let i = 0; i < 200 && document.getElementById('load-screen'); i++) await sleep(1000); await sleep(2000); LOG.push('laadscherm weg: ' + !document.getElementById('load-screen')); } catch (e) { LOG.push('verhaalsprong ' + e); }
try { const A = await imp('achievements'); const v = A.getAchievementView(); const ids = v.flatMap((c) => c.items.filter((_, i) => i < 3).map((a) => a.id)); for (const id of ids) A.unlockAchievement(w, id, { silent: true }); } catch (e) { LOG.push('prestaties ' + e); }
try {
  const F = await imp('fotomodus'); const list = [];
  const thumb = (i) => new Promise((res) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; c.getContext('2d').drawImage(img, 0, 0, 320, 180); res(c.toDataURL('image/jpeg', 0.7)); }; img.onerror = () => res(''); img.src = 'img/laad/' + ['vismarkt', 'kermis', 'luchtfoto', 'rondvaart', 'ringrace', 'duif'][i] + '.jpg'; });
  let g = F.loadGallery(localStorage);
  for (let i = 0; i < 6; i++) g = F.addShot(g, { id: 'proef' + i, thumb: await thumb(i), plaats: ['Vismarkt', 'Kermis', 'Ring', 'Reitdiep', 'Hoogkerk', 'Zuidlaren'][i], uur: '13:40', file: 'foto-' + i + '.png' });
  F.saveGallery(localStorage, g);
} catch (e) { LOG.push('fotos ' + e); }
await sheets('vol');
await open('vol-stappen', 'verhaal', 'opdrachten', () => click('[data-verhaal-alle]'));
await open('vol-mensen', 'verhaal', 'opdrachten', () => click('[data-subtab="personages"]'));
await open('vol-alleprestaties', 'prestaties', null, () => click('[data-ach-full]'));
await open('vol-gebieden', 'veroverd', null, () => click('[data-area-full="gebieden"]'));
await open('vol-dag', 'verhaal', 'dagboek', () => click('[data-db]'));
await open('vol-foto', 'fotos', null, () => click('[data-foto]'));
// B / Escape goes one step back from the list to the line
if (want('terug')) {
  const key = async (k) => { const t = document.activeElement || document.body; t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: k, bubbles: true })); await sleep(500); };
  for (const [n, sec, sub, s] of [['stappen', 'verhaal', 'opdrachten', '[data-verhaal-alle]'], ['prestaties', 'prestaties', null, '[data-ach-full]'], ['gebieden', 'veroverd', null, '[data-area-full="gebieden"]']]) {
    PM.closePauseMenu(); await sleep(200); PM.openPauseMenu(sec, sub ? { sub } : {}); await sleep(700);
    await click(s); await key('Escape'); LOG.push(`terug ${n}: ${Q(s) ? 'ja' : 'NEE'}`);
  }
}
PM.closePauseMenu();
clearInterval(skipper);
const pre = document.createElement('pre'); pre.textContent = LOG.join('\n'); pre.style.cssText = 'position:fixed;inset:0;z-index:99999;margin:0;padding:8px;background:#fff;color:#000;font:13px/1.3 monospace;white-space:pre-wrap'; document.body.appendChild(pre); await sleep(900); console.log('[capture] b-log'); await sleep(900);

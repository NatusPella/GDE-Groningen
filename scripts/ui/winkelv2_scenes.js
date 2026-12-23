// Winkels versie 2 (ADR 0096): elke winkelvorm, de kledingkast en de werkplaats, rechtstreeks geopend (zonder ernaartoe te lopen).
// node scripts/ui_shots.mjs --scenes=scripts/ui/winkelv2_scenes.js --sizes=1280x720,1920x1080
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]), .ls.on:not(.out)');
const klaar = () => document.body.classList.contains('game-started') && window.__debug && window.__debug.world && window.__debug.world.map && !laadt();
const done = [];
for (let i = 0; i < 240 && !klaar(); i++) {
  if (!document.body.classList.contains('game-started')) tap('Enter', 'Enter');
  if (window.__debug && window.__debug.world && window.__debug.world.paused) tap(' ', 'Space');
  await sleep(1000);
}
await sleep(3000);
const D = window.__debug; const w = D.world;
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const SH = await imp('shops'); const SU = await imp('shopui');
const shot = async (name, wait = 2200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const probeer = async (naam, fn) => { try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.stack)); } };
w.money = 1200; w.health = 55;
const winkel = (type) => SH.getShopsForRender().find((s) => s.type === type);
const open = async (naam, menu, voor) => probeer(naam, async () => {
  SU.openShopMenu(w, menu());
  await sleep(600);
  if (voor) await voor();
  await shot(naam);
  SU.closeShopMenu({ save: false }); await sleep(300);
});
for (const type of ['snack', 'wapens', 'auto', 'kapper', 'kleding', 'fietsen', 'tabak', 'pand', 'super', 'eikea']) {
  const s = winkel(type);
  if (!s) { done.push('geen winkel ' + type); continue; }
  await open('winkel-' + type, () => SH.shopMenuFor(w, s));
}
await open('kleding-kast', () => SH.wardrobeMenu(w));
await open('kleding-pashokje', () => SH.fittingRoomMenu(w, 'kleding'));
await open('kleding-winkel-shirt', () => SH.shopMenuFor(w, winkel('kleding')), async () => { tap('e', 'KeyE'); await sleep(500); tap('ArrowRight', 'ArrowRight'); });
await probeer('tuning', async () => {
  const T = await imp('tuningworkshopui');
  const v = (w.vehicles || []).find((x) => x.isHeroCar || x.playerOwned) || (w.vehicles || []).find((x) => x.model && x.model.name === 'hatch') || (w.vehicles || [])[0];
  T.openTuningWorkshop(w, v, { name: 'Knal & Kolder Tuning', kind: 'tuning' });
  await shot('tuning-lak', 3000);
  tap(']', 'BracketRight'); tap('ArrowRight', 'ArrowRight');
  await shot('tuning-strepen', 2000);
  tap('Escape', 'Escape'); tap('Escape', 'Escape'); await sleep(400);
});
clearInterval(skipper);
const kap = winkel('kapper');
if (kap) await open('winkel-kapper-later', () => SH.shopMenuFor(w, kap), () => sleep(20000)); // komen alle haarminiaturen nog?
return done;

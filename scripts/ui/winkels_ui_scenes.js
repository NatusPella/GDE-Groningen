// Winkels, kleding (kast, pashokje, winkel) en tuning in de stijl van UI versie 2, gevuld en leeg (keuring 23-12).
// bash .scr/shots.sh winkels_ui_scenes.js 1280x720 <uitmap>   (of: node scripts/ui_shots.mjs --scenes=scripts/ui/winkels_ui_scenes.js --sizes=1280x720,1920x1080)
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
const SH = await imp('shops'); const SU = await imp('shopui'); const CL = await imp('clothing');
const shot = async (name, wait = 2200) => { await sleep(wait); const r = document.querySelector('#shop-menu.visible, #tune-menu.visible'); const wr = r ? r.innerText.split(/\s+/).filter(Boolean).length : -1; console.log('[capture] ' + name); console.error('[woorden] ' + name + ' ' + wr); await sleep(700); done.push(name); };
const probeer = async (naam, fn) => { try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.stack)); try { SU.closeShopMenu({ save: false }); } catch (e2) { /* dicht */ } } };
const winkel = (type) => SH.getShopsForRender().find((s) => s.type === type);
const open = async (naam, menu, voor, wait) => probeer(naam, async () => {
  SU.openShopMenu(w, menu());
  await sleep(600);
  if (voor) await voor();
  await shot(naam, wait);
  SU.closeShopMenu({ save: false }); await sleep(300);
});
for (const geld of [1500, 0]) {
  w.money = geld; w.health = 55;
  const st = geld ? 'vol' : 'leeg';
  for (const type of ['snack', 'wapens', 'auto', 'kapper', 'fietsen', 'tabak', 'super']) {
    const s = winkel(type);
    if (!s) { done.push('geen winkel ' + type); continue; }
    if (!geld && !['snack', 'auto', 'fietsen'].includes(type)) continue;
    await open(`winkel-${type}-${st}`, () => SH.shopMenuFor(w, s), null, type === 'kapper' || type === 'fietsen' ? 9000 : 3500);
  }
  await open(`kleding-kast-${st}`, () => SH.wardrobeMenu(w));
  await open(`kleding-pashokje-${st}`, () => SH.fittingRoomMenu(w, 'kleding'));
  await open(`kleding-winkel-sets-${st}`, () => SH.shopMenuFor(w, winkel('kleding')));
  await open(`kleding-winkel-jas-${st}`, () => SH.shopMenuFor(w, winkel('kleding')), async () => { for (let i = 0; i < 3; i++) { tap('e', 'KeyE'); await sleep(500); } }, 4000);
  await open(`kleding-winkel-bril-${st}`, () => SH.shopMenuFor(w, winkel('kleding')), async () => { for (let i = 0; i < 5; i++) { tap('e', 'KeyE'); await sleep(500); } }, 4000);
}
w.money = 1500;
await probeer('kast-vol', async () => {
  for (const p of ['jack.blauw', 'jeans.nachtblauw', 'regenjas.geel', 'zonnebril.zwart', 'pet.roest', 'gympen.wit']) { try { CL.givePiece('tammo', p); } catch (e) { /* onbekend stuk */ } }
  SU.openShopMenu(w, SH.wardrobeMenu(w)); await sleep(600);
  for (let i = 0; i < 2; i++) { tap('e', 'KeyE'); await sleep(500); }
  await shot('kleding-kast-gevuld-soort', 4000);
  SU.closeShopMenu({ save: false }); await sleep(300);
});
await probeer('tuning', async () => {
  const T = await imp('tuningworkshopui');
  const v = (w.vehicles || []).find((x) => x.isHeroCar || x.playerOwned) || (w.vehicles || []).find((x) => x.model && x.model.name === 'hatch') || (w.vehicles || [])[0];
  T.openTuningWorkshop(w, v, { name: 'Knal & Kolder Tuning', kind: 'tuning' });
  await shot('tuning-leeg', 3500);
  tap('ArrowRight', 'ArrowRight'); await sleep(300); tap('ArrowRight', 'ArrowRight');
  await shot('tuning-lak-gewijzigd', 2500);
  tap(']', 'BracketRight'); tap('ArrowRight', 'ArrowRight');
  await shot('tuning-strepen', 2500);
  tap(']', 'BracketRight'); tap('ArrowRight', 'ArrowRight');
  await shot('tuning-velgen', 2500);
  for (let i = 0; i < 4; i++) { tap(']', 'BracketRight'); await sleep(250); }
  await shot('tuning-vijfde', 2500);
  for (let i = 0; i < 3; i++) { tap(']', 'BracketRight'); await sleep(250); }
  await shot('tuning-onderdelen', 2500);
  tap('Escape', 'Escape'); tap('Escape', 'Escape'); await sleep(400);
});
clearInterval(skipper);
return done;

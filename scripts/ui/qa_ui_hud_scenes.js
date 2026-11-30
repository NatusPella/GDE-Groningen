// QA 29-11 (groep ui): HUD, meldingen, winkel en dealer, wachtstap, trein; voor scripts/ui_shots.mjs.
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
const STORY = await imp('story');
const SH = await imp('shops');
const SHU = await imp('shopui');
const key = (ty, k, code) => { for (const tg of [window, document]) tg.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const cap = async (name, wait = 800) => { await sleep(wait); const n = window.__capAck || 0; console.log('[capture] ' + name); for (let i = 0; i < 300 && (window.__capAck || 0) === n; i++) await sleep(100); };
const settle = async () => { await sleep(1500); for (let i = 0; i < 60 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(500); await sleep(1500); };
const info = [];
w.clock = 11;
if (want('voet')) { teleport(...P(100, 77)); await settle(); await cap('hud-voet', 2500); }
if (want('gezocht')) {
  const WW = await imp('wantedwhy');
  w.wanted = 3; WW.noteWantedWhy(w, 'getuige');
  await cap('hud-gezocht', 1800);
  await cap('hud-gezocht2', 3500);
  w.wanted = 0;
}
if (want('meldingen')) {
  for (const [t, o] of [['Je hebt €50 gekregen', { kind: 'geld' }], ['Nieuwe opdracht: Langs de Vismarkt', { kind: 'missie' }], ['Prestatie: Stadjer in wording', { kind: 'prestatie' }], ['Tip: houd Shift ingedrukt om te rennen', { kind: 'tip' }], ['Tessa belt je', { kind: 'telefoon' }], ['Je fiets is gestolen', { kind: 'gevaar' }]]) { w.addMessage(t, 6, o); await sleep(250); }
  await cap('meldingen-1', 1200); await cap('meldingen-2', 4500);
  info.push('meldingen: ' + document.querySelectorAll('#hud .msg, #hud .hud-msg, .notice, #hud [class*=toast]').length);
}
if (want('winkel')) {
  const shops = SH.getShopsForRender();
  for (const type of ['auto', 'super']) {
    const s = shops.find((q) => q.type === type);
    if (!s) { info.push('winkel ' + type + ': geen'); continue; }
    teleport(s.x, s.y); await settle();
    for (let t = 0; t < 4 && !document.body.classList.contains('shop-open'); t++) { key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE'); await sleep(700); }
    info.push('winkel ' + type + ' open ' + document.body.classList.contains('shop-open'));
    await cap('winkel-' + type, 1200);
    info.push('tekst ' + type + ': ' + (document.querySelector('#shop-menu, .shop-menu, [data-shop]') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 700));
    SHU.closeShopMenu({ save: false });
  }
}
if (want('wacht')) {
  const ok = STORY.devJumpTo('M06');
  info.push('jump M06 ' + ok);
  await settle(); w.clock = 10;
  await sleep(2500);
  await cap('wachtstap-hud', 800);
  try { PM.openPauseMenu('spel', { sub: 'overzicht' }); await cap('wachtstap-menu', 1500); PM.closePauseMenu(); } catch (e) { info.push('pm ' + e.message); }
}
if (want('kaart')) {
  const MV = await imp('mapview');
  teleport(7222, -5787); await settle();
  await cap('minimap-percelen', 2500);
  PM.openPauseMenu('map'); await sleep(1500);
  for (const z of [4, 9]) { MV.setMapView(7222, -5787, z); await cap('kaart-zoom' + z, 1800); }
  PM.closePauseMenu();
}
if (want('trein')) {
  const RW = await imp('railway');
  const cab = (t) => RW.routePoint(t.route, t.c + (t.halfLen - 3));
  const standing = () => RW.getTrains().filter((q) => q.state === 'dwell' || q.state === 'parked');
  const c0 = P(100, 77);
  const first = standing().sort((a, b) => Math.hypot(...[0, 1].map((k) => cab(a)[k] - c0[k])) - Math.hypot(...[0, 1].map((k) => cab(b)[k] - c0[k])))[0];
  if (!first) info.push('trein: geen trein');
  else {
    teleport(...cab(first)); await settle();
    const t = standing().sort((a, b) => Math.hypot(cab(a)[0] - p.x, cab(a)[1] - p.y) - Math.hypot(cab(b)[0] - p.x, cab(b)[1] - p.y))[0];
    if (t) teleport(...cab(t));
    await sleep(400);
    key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE');
    await cap('hud-trein-stil', 2500);
    key('keydown', 'w', 'KeyW');
    await cap('hud-trein', 3500);
    key('keyup', 'w', 'KeyW');
    info.push('trein ' + JSON.stringify({ driving: !!w.trainDriving }));
  }
}
clearInterval(skipper);
return JSON.stringify(info, null, 1);

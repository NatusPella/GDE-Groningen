// Scenes voor de beeldregressie (#994, #996): de vijf grote momenten (missie geslaagd en mislukt, opgepakt, nieuw gebied,
// wanted omhoog) als stilstaand beeld nadat de stempel op zijn plek is; in Rustig drukwerk zonder stempelbeweging. Namen: zie SCHERMEN in
// scripts/ui/beeldregressie.mjs. Raakt alleen het wegwerpprofiel; elke synthetische keydown krijgt een keyup.
// window.__shotsOnly (--only=a,b) kiest scenes.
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
// F4f (#1460): een bevroren wereld, zodat twee runs hetzelfde beeld geven. Zonder dit liep de wereld op de wandklok tot het beeld:
// de klok in de zijbalk (11:02 tegen 11:31), Tessa op een andere plek, een voorbijganger, verkeer. Nu: geen speltijd meer
// (timeScale 0; de klok loopt alleen in updateGameplay, daynight.js), de klok op 11:00, Tessa vast naast de speler, geen
// voetgangers en geen rijdend verkeer, en pas een beeld als de wereld rond de speler geladen is. Alleen het geheugen, niets naar opslag.
const vastZet = async () => {
  const p = D.player, c = w.companion;
  // timeScale en de klok als vaste waarde: een gewone toewijzing werd elk beeld overschreven (de klok liep van 11:04 naar 11:09)
  Object.defineProperty(w, 'timeScale', { configurable: true, enumerable: true, get: () => 0, set: () => {} });
  Object.defineProperty(w, 'clock', { configurable: true, enumerable: true, get: () => 11, set: () => {} });
  try { (await imp('daynight')).refreshDayNight(w); } catch (e) { /* oudere build */ }
  // de plek van de start thuis (home.js), niet waar de speler na het laden stond: die verschilde per run een paar meter
  let plek = { x: p.x, y: p.y, a: p.angle };
  try { const h = (await imp('home')).homeSpawnPoint(); if (h && (h.x || h.y)) plek = { x: h.x, y: h.y, a: h.angle || 0 }; } catch (e) { /* oudere build */ }
  const zet = () => {
    p.x = plek.x; p.y = plek.y; p.angle = plek.a; if ('vx' in p) { p.vx = 0; p.vy = 0; }
    if (c && !c.inVehicle) { c.x = plek.x - Math.cos(plek.a) * 1.2 + Math.sin(plek.a) * 1.6; c.y = plek.y - Math.sin(plek.a) * 1.2 - Math.cos(plek.a) * 1.6; c.angle = plek.a; if ('vx' in c) { c.vx = 0; c.vy = 0; } }
    if (w.pedestrians) w.pedestrians = w.pedestrians.filter((e) => e === c || Math.hypot(e.x - plek.x, e.y - plek.y) > 150);
    if (w.vehicles) w.vehicles = w.vehicles.filter((v) => v.driver !== 'ai' || Math.hypot(v.x - plek.x, v.y - plek.y) > 150);
    w.camYaw = plek.a;
  };
  zet();
  const open = () => { try { const r = window.__scene3d.readyCounts(w); return (r.total || 0) - (r.population || 0); } catch (e) { return 0; } };
  let kalm = 0;
  for (let i = 0; i < 300 && kalm < 15; i++) { zet(); await sleep(200); kalm = open() === 0 ? kalm + 1 : 0; }
  // de volgcamera kwam per run een paar pixels anders uit (zijn demping en botsing met de gevel): een vaste camera achter de speler,
  // als cut zonder blend (scene3d.js cameraOverride). De HUD blijft staan; alleen het object in het geheugen.
  const gz = w.map.groundHeightAt ? w.map.groundHeightAt(plek.x, plek.y, 0) : 0, dx = Math.cos(plek.a), dy = Math.sin(plek.a);
  const pose = { position: { x: plek.x - dx * 5, y: plek.y - dy * 5, z: gz + 2.4 }, lookAt: { x: plek.x + dx * 3, y: plek.y + dy * 3, z: gz + 1.3 }, fov: 60, cut: true };
  Object.defineProperty(w, 'cameraOverride', { configurable: true, enumerable: true, get: () => pose, set: () => {} });
  for (let i = 0; i < 10; i++) await sleep(100);
  const houd = setInterval(zet, 50);
  console.log('[vast] plek ' + JSON.stringify([+plek.x.toFixed(2), +plek.y.toFixed(2), +plek.a.toFixed(3)]) + ', nog ' + open());
  return houd;
};
const cine = await imp('cinematics'); const BM = await imp('bigmoment');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const houd = await vastZet();
const shot = async (name, wait = 1200) => { await sleep(wait); console.log('[capture] ' + name); await sleep(700); done.push(name); };
const only = (window.__shotsOnly || '').split(',').filter(Boolean);
const wil = (n) => !only.length || only.includes(n);
const moment = async (naam, o) => {
  if (!wil(naam)) return;
  try {
    const r = BM.showBigMoment({ eigen: true, ...o });
    if (!r) { done.push(naam + ' NIET GETOOND'); return; }
    await shot(naam, 1800);
    await Promise.race([r.done, sleep((BM.bouwMoment(o).ms || 4200) + 3000)]);
    await sleep(600);
  } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); }
};
await moment('moment-geslaagd', { soort: 'geslaagd', titel: 'Mooi, dat gaait!', regelNl: 'Dat is gelukt. Netjes gedaan.', beloning: 450, tijd: 134 });
await moment('moment-mislukt', { soort: 'mislukt', titel: 'Nou, nait best.', regelNl: 'Dat ging mis. Probeer het nog eens.', tijd: 61 });
await moment('moment-opgepakt', { soort: 'opgepakt', beloning: -350 });
await moment('moment-gebied', { soort: 'gebied', titel: 'Selwerd', regelNl: 'Je bent hier voor het eerst.' });
await moment('moment-wanted', { soort: 'wanted', klein: 'Gezocht', titel: 'Pas op!', regelNl: 'De politie let op je.', sterren: 2 });
clearInterval(skipper); clearInterval(houd);
return done;

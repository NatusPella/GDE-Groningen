// Page half voor de beeldronde "nieuw" (21-11): nieuwe functies in het draaiende spel (HUD met doel, kaart, Spullen, toast, eindkaart, station).
// window.__mf = { size, sets }. Elke set draait in een eigen try. Wijzigt geen spelcode; alleen het wegwerpprofiel wordt geraakt.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__mf || { size: '1920x1080', sets: ['hint', 'hud', 'kaart', 'spullen', 'toast', 'eind', 'station'] };
const B = CFG.size.split('x')[0];
const wil = (s) => CFG.sets.includes(s);
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const laadt = () => !!document.querySelector('#loading:not([hidden]):not(.done), .ls.on:not(.out)');
const klaar = () => document.body.classList.contains('game-started') && window.__debug && window.__debug.world && window.__debug.world.map && !laadt();
const done = []; const notities = {};
for (let i = 0; i < 240 && !klaar(); i++) {
  if (!document.body.classList.contains('game-started')) tap('Enter', 'Enter');
  if (window.__debug && window.__debug.world && window.__debug.world.paused) tap(' ', 'Space');
  await sleep(1000);
}
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const cine = await imp('cinematics'); const PM = await imp('pausemenu'); const MV = await imp('mapview');
const { P } = await imp('worldframe');
const cap = async (name, wait = 1500) => { await sleep(wait); console.log('[capture] ' + name + '-' + B); await sleep(900); done.push(name); };
const probeer = async (naam, fn) => { try { await fn(); } catch (e) { done.push(naam + ' FOUT ' + (e && e.message)); try { PM.closePauseMenu(); } catch (e2) { /* niet open */ } } };
const sluit = async () => { try { PM.closePauseMenu(); } catch (e) { /* niet open */ } await sleep(700); };
// 9: overslaan-hint tijdens de openingsfilm, voordat we hem overslaan
if (wil('hint')) await probeer('hint', async () => {
  notities.openingActief = cine.isCinematicActive();
  await sleep(2500);
  notities.hintTekst = ((document.querySelector('.cine-skip, .cs-skip, [class*="skip"]') || {}).innerText || '').replace(/\s+/g, ' ');
  await cap('90-overslaan-hint-opening', 1500);
});
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(250); }
w.devInvuln = true; D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
await document.fonts.ready;
const teleport = (x, y) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
const settle = async () => { await sleep(1500); for (let i = 0; i < 60 && document.querySelector('.ls.on:not(.out)'); i++) await sleep(500); await sleep(2500); };
const DN = await imp('daynight');
const vast = () => { w.clock = 13; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
vast(); setInterval(vast, 800);
const STADS = P(100, 77);
teleport(...STADS); await settle();
w.uiPaused = false; w.paused = false;
const MQ = await imp('missionquery'); const MS = await imp('missions'); const GL = await imp('goal');

// 2: HUD met actief doel
if (wil('hud')) await probeer('hud', async () => {
  const defs = MQ.getMissionDefs();
  let i = defs.findIndex((d) => d && d.start && d.label);
  for (let k = 0; k < 60 && i < 0; k++) { await sleep(500); i = MQ.getMissionDefs().findIndex((d) => d && d.start && d.label); }
  notities.missie = i >= 0 ? defs[i].label : null;
  const d0 = defs[i]; GL.setGoal({ kind: 'mission', id: i, name: d0.label, sub: 'Missie', x: d0.start.x, y: d0.start.y }, { quiet: true });
  await sleep(3500);
  await cap('20-hud-te-voet-met-missiedoel', 1500);
  // eigen waypoint (paars) erbij, ver weg
  const [gx, gy] = P(700, 300); GL.setGoal({ kind: 'place', name: 'Eigen waypoint', x: gx, y: gy }, { quiet: true });
  await cap('21-hud-missiedoel-en-eigen-waypoint', 2500);
  w.wanted = 3; await cap('22-hud-politie-wanted-met-doel', 2500); w.wanted = 0;
  window.__missieIndex = i;
});

// 5b: missie-eindkaart na een gewonnen missie
if (wil('eind')) await probeer('eind', async () => {
  const i = window.__missieIndex;
  if (i === undefined || !MS.missionDebug.state() || MS.missionDebug.state().phase !== 'active') { done.push('eind: geen actieve missie'); return; }
  MS.missionDebug.win(w);
  await cap('50-missie-eindkaart-begin', 400);
  await cap('51-missie-eindkaart-na-staffel', 2800);
  await cap('52-missie-eindkaart-later', 3500);
  for (let k = 0; k < 10; k++) { tap('Enter', 'Enter'); await sleep(500); }
});

// 5a: prestatie-toast
if (wil('toast')) await probeer('toast', async () => {
  const AC = await imp('achievements');
  const ids = ['bus', 'politieauto', 'geflitst', 'overweg', 'ommelanden'];
  for (const id of ids) { try { if (!AC.isUnlocked || !AC.isUnlocked(id)) AC.unlockAchievement(w, id); } catch (e) { notities['toast-' + id] = e.message; } }
  await cap('60-prestatie-toast-meerdere', 1200);
  await cap('61-prestatie-toast-later', 2500);
  await sleep(8000);
});

// 3: kaart
if (wil('kaart')) await probeer('kaart', async () => {
  teleport(...STADS); await settle(); w.wanted = 0;
  MV.vergeetKaartUitleg();
  PM.openPauseMenu('map'); await sleep(3500);
  notities.uitleg = !!document.querySelector('.mv-help');
  await cap('30-kaart-zo-werkt-de-kaart', 800);
  for (const b of document.querySelectorAll('button')) if (/begrepen/i.test(b.textContent)) { b.click(); await sleep(900); }
  MV.setMapView(p.x, p.y, 3); await sleep(7000);
  await cap('31-kaart-route-legenda-pins', 1200);
  const index = await fetch('/world/index-provincie.json').then((r) => r.json()).then((j) => j.global);
  const dest = index.places.find((x) => x.name === 'Winsum') || index.places[5];
  MV.setMapView(dest.x, dest.y, 3); await sleep(5000);
  const cv = document.querySelector('.mapview-canvas'); const r = cv.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const toets = (type, el) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
  toets('mousedown', cv); toets('mouseup', window); await sleep(1200);
  await cap('32-kaart-plekkaart', 600);
  const reis = document.querySelector('[data-card="reis"]');
  if (reis) { reis.click(); await sleep(1200); }
  notities.reisKnop = !!reis;
  await cap('33-kaart-reispopup-reis-erheen', 800);
  await sluit();
});

// 4: Spullen met 3D-model
if (wil('spullen')) await probeer('spullen', async () => {
  PM.openPauseMenu('spullen'); await sleep(2500);
  await cap('40-spullen-overzicht', 600);
  const tegels = [...document.querySelectorAll('#pause-menu [class*="tegel"], #pause-menu [class*="tile"], #pause-menu .sp-tile, #pause-menu [data-item]')];
  notities.tegels = tegels.length + ' ' + (tegels[0] ? tegels[0].className : '');
  for (const t of tegels.slice(1, 4)) { t.click(); await sleep(1500); }
  await cap('41-spullen-detail-3d-model', 1500);
  const cv = document.querySelector('#pause-menu canvas');
  if (cv) { const r = cv.getBoundingClientRect(); const f = (ty, dx) => cv.dispatchEvent(new PointerEvent(ty, { bubbles: true, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2, pointerId: 1, buttons: 1 })); f('pointerdown', 0); f('pointermove', 80); f('pointerup', 80); await sleep(800); await cap('42-spullen-model-gedraaid', 500); }
  notities.canvas = !!cv;
  await sluit();
});

// 6: treinstation
if (wil('station')) await probeer('station', async () => {
  const SL = await imp('stationlife');
  const st = SL.allStations().find((s) => /Groningen/i.test(s.name)) || SL.allStations()[0];
  notities.stations = SL.allStations().length; notities.station = st && st.name;
  if (!st) { done.push('station: geen stations'); return; }
  const sx = st.x ?? (st.spot && st.spot.x), sy = st.y ?? (st.spot && st.spot.y);
  const nx = st.ty, ny = -st.tx; teleport(sx + nx * 5.2, sy + ny * 5.2); await settle(); await sleep(6000);
  notities.stationKeys = Object.keys(st).join(',');
  await cap('70-station-vertrekbord', 2000);
  await sleep(20000); await cap('71-station-later', 500); await sleep(25000); await cap('72-station-later-nog', 500);
});
return JSON.stringify({ size: CFG.size, done, notities });

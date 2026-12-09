// Akkers naar grootte (#1476, S2c): De Zonnehoek (1,2 ha, vier rijen van 100 m) naast de akker van Hoeve Zeldenrust (5 ha, twaalf rijen van 135 m),
// van boven gezien, half geploegd en half met graan, zodat de rijen en de cellen te tellen zijn. Een scriptbody voor desktop --perf-script:
//   node scripts/ui_shots.mjs --sizes=1600x900 --scenes=scripts/ui/akkermaat_scenes.js --out=<map> --timeout=600
// Uitvoer: '[capture] akker-<naam>' (een beeld) en '[am] <json>' (de maat en de plek) op stderr. Schrijft geen save: wegwerpprofiel.
// Samen spelen: alles lokaal in een spel (de gast-kant dekt farmfieldguest_test en de testbank-suite boeren).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const log = (o) => console.error('[am] ' + JSON.stringify(o));
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !cine.isCinematicActive('am-view')) cine.skipCinematic(); }, 100);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
const DN = await imp('daynight');
const fix = () => { w.clock = 13; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const houd = setInterval(fix, 400);
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);
let pose = null;
const ensureCam = () => { if (pose && !cine.isCinematicActive('am-view')) cine.playCinematic({ id: 'am-view', duration: 3600, priority: 9, letterbox: false, skippable: false, hidePlayers: false, shot: () => pose }); };
// x en y op de kaart, z de hoogte (zoals cinematics.js)
const cam = (x, y, z, lx, ly, lz, fov = 55) => { pose = { position: { x, y, z }, lookAt: { x: lx, y: ly, z: lz }, fov, cut: true }; ensureCam(); };
const shot = async (name, wait = 2500) => {
  ensureCam(); await sleep(wait); ensureCam(); await sleep(150); fix();
  const was = window.__capAck || 0;
  console.log('[capture] akker-' + name);
  for (let i = 0; i < 600 && (window.__capAck || 0) <= was; i++) await sleep(100);
  await sleep(200);
};
const PC = await imp('percelen'), B = await imp('boerderij'), Live = await imp('boerderijlive'), WW = await imp('boerderijwereld'), RD = await imp('rdnew');
const b = Live.getBoerderij();
log({ hoeve: Live.schenkHoeve() });
const rapport = [];
const toon = async (id, naam) => {
  const d = PC.perceelDef(id), [x, y] = RD.wgsToWorld(d.lat, d.lon), m = WW.maatVan(id);
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  let pos = null;
  for (let i = 0; i < 240 && !(pos = B.veldPositie(b, id)); i++) { p.x = x; p.y = y; await sleep(250); }
  if (!pos) { log({ id, fout: 'geen plek' }); rapport.push(id + ': geen plek'); return; }
  // half geploegd, half graan: de rijen en de cellen zijn dan te zien en te tellen
  B.metVeld(b, id, () => { B.rondTaakAf(b, 'ploegen', 1, { vrij: true }); B.rondTaakAf(b, 'zaaien', 1, { gewas: 'graan', vrij: true }); });
  B.tikUren(b, 30);
  p.x = pos.x - Math.cos(pos.a) * (m.len / 2 + 25); p.y = pos.y - Math.sin(pos.a) * (m.len / 2 + 25);
  await sleep(6000);
  const veld = WW._staat().velden.get(id);
  const info = { id, ha: d.ha, maat: `${m.rijen}x${m.len}`, rijenMesh: veld ? veld.rijen.length : null, cellenMesh: veld ? veld.cellen.count : null, afstand: Math.round(Math.hypot(pos.x - x, pos.y - y)) };
  log(info); rapport.push(JSON.stringify(info));
  // van schuin boven, vanaf de kop van de rijen
  const ux = Math.cos(pos.a), uy = Math.sin(pos.a), g0 = gh(pos.x, pos.y);
  const af = Math.max(m.len, m.rijen * 7) * 0.95;
  cam(pos.x - ux * af * 0.75 - uy * af * 0.35, pos.y - uy * af * 0.75 + ux * af * 0.35, g0 + af * 0.55, pos.x, pos.y, g0);
  await shot(naam + '-schuin', 3500);
  cam(pos.x + 0.01, pos.y + 0.01, g0 + af * 1.25, pos.x, pos.y, g0, 60);
  await shot(naam + '-boven', 2500);
  // zoals een speler het ziet: vanaf de kop van de rijen, 14 m hoog (een trekker die aankomt), langs de rijen kijkend
  const kx = pos.x - ux * (m.len / 2 + 14) - uy * (m.rijen * 7) * 0.45, ky = pos.y - uy * (m.len / 2 + 14) + ux * (m.rijen * 7) * 0.45;
  p.x = kx; p.y = ky; await sleep(4000);
  cam(kx, ky, gh(kx, ky) + 14, pos.x + ux * m.len * 0.2, pos.y + uy * m.len * 0.2, g0, 60);
  await shot(naam + '-laag', 3500);
  pose = null; cine.skipCinematic(); w.cameraOverride = null;
};
await toon(PC.START_PERCEEL, 'zonnehoek');
await toon('zeldenrust-akker', 'zeldenrust');
clearInterval(houd); clearInterval(skipper);
return rapport;

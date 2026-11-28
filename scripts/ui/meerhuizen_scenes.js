// Meer huizen betreedbaar (#1357, 28-11): een straat met huizen waarvan de voordeur voorheen op slot zat (zaad tussen 22% en 85%) en de kamer erachter,
// per soort woning. Een scriptbody voor desktop --perf-script (via ui_shots.mjs):
//   node scripts/ui_shots.mjs --sizes=1920x1080,1280x720 --scenes=scripts/ui/meerhuizen_scenes.js --only=voordeur,kamer --out=<map> --timeout=900
// 'voordeur': de speler bij de deur, camera in de straat (open deur of de melding "op slot"); 'kamer': de speler in de hal, twee camerastanden.
// Uitvoer: '[capture] b<scene>-<naam>' en '[bb] <json>'. Samen spelen: alles draait lokaal in een spel (de binnenwereld is van wie het spel opende).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (nr) => !ONLY.length || ONLY.includes(String(nr));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const log = (o) => console.error('[bb] ' + JSON.stringify(o));
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !cine.isCinematicActive('bb-view') && !cine.isCinematicActive('cs-shots')) cine.skipCinematic(); }, 100);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) await sleep(250);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const THREE = window.__scene3d.THREE;
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
const PM = await imp('pausemenu'); const DN = await imp('daynight'); const BUSY = await imp('busy');
const { P } = await imp('worldframe');
const stad = P(100, 77);
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);
let klok = 14;
const fix = () => { w.clock = klok; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const houd = setInterval(fix, 400);
let pose = null;
const camOff = () => { pose = null; if (cine.isCinematicActive('bb-view')) cine.skipCinematic(); w.cameraOverride = null; };
// het eigen camerabeeld; een ander filmpje (een sms, een melding) kan het vervangen: shot() zet het dan opnieuw
const ensureCam = () => { if (pose && !cine.isCinematicActive('bb-view')) cine.playCinematic({ id: 'bb-view', duration: 3600, priority: 9, letterbox: false, skippable: false, hidePlayers: false, shot: () => pose }); };
const cam = (x, y, z, lx, ly, lz, fov = 60) => { pose = { position: { x, y, z }, lookAt: { x: lx, y: ly, z: lz }, fov, cut: true }; ensureCam(); };
const jump = async (x, y, settle = 5000) => {
  camOff(); if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  await sleep(settle); p.x = x; p.y = y; p.gz = gh(x, y); fix();
};
let cur = null;
const report = [];
// een beeld: wacht tot desktop/devtools.js het heeft opgeslagen (window.__capAck), anders schuiven de beelden op een drukke machine op
const shot = async (name, wait = 1500) => {
  ensureCam(); await sleep(wait); ensureCam(); await sleep(150); fix();
  const was = window.__capAck || 0;
  console.log('[capture] b' + cur + '-' + name);
  for (let i = 0; i < 600 && (window.__capAck || 0) <= was; i++) await sleep(100);
  await sleep(200);
};
// alles terug naar gewoon lopen in de stad, tussen elke twee scenes
const reset = async () => {
  camOff();
  try { BUSY.quitRunningActivities(w); } catch (e) { log({ reset: 'activiteiten: ' + e.message }); }
  try { if (window.__voetbal) window.__voetbal.quit(); } catch (e) { /* geen wedstrijd */ }
  try { const PIG = await imp('pigeonmode'); if (w.pigeonMode) PIG.stopPigeonMode(w); } catch (e) { /* geen duif */ }
  try { const FP = await imp('firstperson'); FP.setFirstPerson(w, false); } catch (e) { /* geen eerste persoon */ }
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch (e) { /* al uit */ } }
  for (let i = 0; i < 20 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(150); }
  try { PM.closePauseMenu(); } catch (e) { /* niet open */ }
  w.weapon = 'fists'; w.wanted = 0; w.cinematicHidePlayers = false; w.cinematicHideNav = false; w.cameraOverride = null; w.paused = false;
  klok = 14; fix();
  for (const el of document.querySelectorAll('.bm-moment, .big-moment')) el.remove();
  await sleep(500);
};
const scene = async (nr, fn) => {
  if (!want(nr)) return;
  cur = nr; console.error('[bb] scene ' + nr);
  const ev = { nr, ok: true };
  try { await fn(ev); } catch (e) { ev.ok = false; ev.fout = String(e && e.stack || e).slice(0, 400); }
  log(ev); report.push(ev);
  await reset();
};
const IN = await imp('interiors'); const FR = await imp('interiorframe'); const KD = await imp('interiorkinds'); const RU = await imp('interiorrules');
// het gebied waar de huizen staan: het midden van een buurt of woonplaats uit grenzen.json (spelframe)
const PLEKKEN = { paddepoel: [-1460, -689], winsum: [-3652, -12242], warffum: [-1968, -30497], zuidbroek: [19972, 5112], binnenstad: [-19, 15] };
const gebied = (window.__shotsTypes || 'paddepoel').split(',')[0];
const bij = PLEKKEN[gebied] || PLEKKEN.paddepoel;
// de huizen: per soort het eerste huis dichtbij dat voorheen op slot zat (zaad 0.22 tot 0.85) en een kamer heeft
const diag = {};
const kies = async () => {
  await jump(bij[0], bij[1], 5000);
  let near = [];
  // de gevels worden naar afstand getekend: wacht tot er huizen met een plan zijn
  for (let t = 0; t < 12; t++) { near = map.buildingsNear(bij[0], bij[1], 90); if (near.filter((b) => b.entrance !== undefined).length > 15) break; await sleep(1500); }
  diag.near = near.length; diag.metGevel = near.filter((b) => b.entrance !== undefined).length; diag.plekZ = gh(bij[0], bij[1]);
  near = near.slice().sort((a, c) => Math.hypot(a.pts[0][0] - bij[0], a.pts[0][1] - bij[1]) - Math.hypot(c.pts[0][0] - bij[0], c.pts[0][1] - bij[1]));
  const per = {};
  for (const b of near) {
    const rec = IN.planForScene(b); const plan = rec && rec.ok ? rec.plan : null;
    if (!plan || plan.kind !== 'woning' || plan.sub) continue;
    const s01 = (plan.seed % 1000) / 1000;
    if (s01 < 0.22 || s01 >= 0.85) continue;
    const st = KD.homeStyleOf(b.type, plan.hall.u1 - plan.hall.u0);
    if (!per[st]) per[st] = { b, plan, st, type: b.type || 'yes' };
  }
  return per;
};
let HZ = null;
await scene('voordeur', async (ev) => {
  HZ = await kies();
  ev.diag = diag; ev.huizen = Object.fromEntries(Object.entries(HZ).map(([k, v]) => [k, v.type]));
  for (const [st, h] of Object.entries(HZ).slice(0, 3)) {
    const f = h.plan.frame, [dx, dy] = FR.toWorld(f, 0, -0.9), z = gh(dx, dy);
    camOff(); p.x = dx; p.y = dy; p.vx = p.vy = 0; p.gz = z;
    for (let i = 0; i < 30 && !IN.liveInteriors(); i++) await sleep(100);
    await sleep(2500);
    const [cx, cy] = FR.toWorld(f, 3.2, -6.5);
    cam(cx, cy, gh(cx, cy) + 2.2, f.ox, f.oy, z + 1.3, 58);
    p.x = dx; p.y = dy; // de speler blijft bij de deur staan
    await shot(st + '-deur', 2500);
    ev['deur_' + st] = { seed01: (h.plan.seed % 1000) / 1000, open: RU.doorState(h.plan, 12, false).open };
  }
});
await scene('kamer', async (ev) => {
  HZ = HZ || await kies();
  // de gewone spelcamera (een filmcamera in een pand wordt door camerapath.js boven het dak getild): de speler staat in de hal, eerst
  // kijkend naar de achterwand, dan kijkend naar de deur
  for (const [st, h] of Object.entries(HZ)) {
    const sp = IN.binnenplekInPand(w, h.b);
    if (!sp) { ev['kamer_' + st] = 'geen plek'; continue; }
    const z = gh(sp.x, sp.y);
    camOff(); p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0; p.gz = z;
    p.angle = sp.angle + Math.PI; // sp.angle kijkt naar de deurwand: de achterwand is de andere kant op
    await sleep(3500); p.x = sp.x; p.y = sp.y; p.angle = sp.angle + Math.PI;
    await shot(st + '-kamer-achter', 2000);
    p.angle = sp.angle; await shot(st + '-kamer-deur', 1500);
    ev['kamer_' + st] = { items: h.plan.layout.items.length, mensen: h.plan.layout.npc.map((n) => n.role), stijl: h.plan.style || null, gebouwd: IN.interiorStats() };
  }
});
clearInterval(skipper); clearInterval(houd);
return JSON.stringify(report);

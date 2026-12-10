// Gevels over de rand van de rijbaan (#1460, F4a; scripts/world/road_facades.mjs): zes vaste plekken uit
// building_road_overlap_audit.mjs ('rand', wereld van 10-12), voor en na een wereldbouw een op een te vergelijken.
// Een scriptbody voor desktop --perf-script (via ui_shots.mjs):
//   node scripts/ui_shots.mjs --sizes=1280x720 --scenes=scripts/ui/gevels_scenes.js --out=<map> --timeout=900
// Uitvoer: '[capture] g<nr>-<plek>-straat|boven' (beelden) en '[gv] <json>' (de wegen bij de gevel: type, breedte, bron).
// Samen spelen: alles draait lokaal in een spel (de wereld is voor iedereen dezelfde data).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const log = (o) => console.error('[gv] ' + JSON.stringify(o));
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await import('/js/cinematics.js');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !cine.isCinematicActive('gv-view')) cine.skipCinematic(); }, 100);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
const DN = await import('/js/daynight.js');
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);
const fix = () => { w.clock = 13; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const houd = setInterval(fix, 400);
let pose = null;
const ensureCam = () => { if (pose && !cine.isCinematicActive('gv-view')) cine.playCinematic({ id: 'gv-view', duration: 3600, priority: 9, letterbox: false, skippable: false, hidePlayers: true, shot: () => pose }); };
const cam = (x, y, z, lx, ly, lz, fov = 60) => { pose = { position: { x, y, z }, lookAt: { x: lx, y: ly, z: lz }, fov, cut: true }; ensureCam(); };
const jump = async (x, y, settle = 6000) => {
  pose = null; if (cine.isCinematicActive('gv-view')) cine.skipCinematic();
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  await sleep(settle); p.x = x; p.y = y; p.gz = gh(x, y); fix();
};
let cur = '';
const shot = async (name, wait = 1500) => {
  ensureCam(); await sleep(wait); ensureCam(); await sleep(150); fix();
  const was = window.__capAck || 0;
  console.log('[capture] ' + cur + '-' + name);
  for (let i = 0; i < 600 && (window.__capAck || 0) <= was; i++) await sleep(100);
  await sleep(200);
};
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
// x, y: het punt op de hartlijn bij de gevel; tx, ty: de richting van de weg; fx, fy: het midden van wat (voorheen) op de rijbaan lag
const PLEKKEN = [
  { nr: 1, plek: 'oudeschoolgang', x: -7283.6, y: -16109, tx: -0.904, ty: -0.428, fx: -7285, fy: -16106 },
  { nr: 2, plek: 'renteniersgang', x: -5127.3, y: -9325.3, tx: 0.989, ty: -0.148, fx: -5127, fy: -9323 },
  { nr: 3, plek: 'smitslaan', x: 20053.8, y: -3508, tx: -0.01, ty: -1, fx: 20051, fy: -3508 },
  { nr: 4, plek: 'kleine-dijkstraat', x: 18142.3, y: -19524.4, tx: 0.992, ty: -0.13, fx: 18142, fy: -19527 },
  { nr: 5, plek: 'nieuwstad', x: -3703.2, y: -12599, tx: 0.006, ty: -1, fx: -3700, fy: -12599 },
  { nr: 6, plek: 'bakkersstraat', x: -17866.1, y: -12909.4, tx: -0.162, ty: 0.987, fx: -17864, fy: -12909 },
];
const report = [];
for (const q of PLEKKEN) {
  if (ONLY.length && !ONLY.includes(String(q.nr))) continue;
  cur = 'g' + q.nr + '-' + q.plek;
  const ev = { nr: q.nr, plek: q.plek };
  try {
    // de speler achter de camera, buiten beeld
    await jump(q.x - q.tx * 30, q.y - q.ty * 30);
    const z = gh(q.x, q.y);
    ev.wegen = map.roadsNear(q.fx, q.fy, 10).filter((r) => r.cat === 'major' || r.cat === 'normal' || r.cat === 'minor')
      .map((r) => { let d = 1e9; for (let i = 0; i + 1 < r.pts.length; i++) d = Math.min(d, segD(q.fx, q.fy, r.pts[i], r.pts[i + 1])); return { type: r.type, naam: r.name, breedte: r.width, bron: r.widthSrc, afstand: +d.toFixed(2) }; });
    // langs de straat naar de gevel, op ooghoogte, en van schuin boven
    const lx = (q.x + q.fx) / 2, ly = (q.y + q.fy) / 2;
    cam(q.x - q.tx * 14, q.y - q.ty * 14, z + 2.2, lx, ly, z + 1, 60); await shot('straat');
    cam(q.x - q.tx * 10 + (q.x - q.fx) * 3, q.y - q.ty * 10 + (q.y - q.fy) * 3, z + 22, lx, ly, z, 55); await shot('boven');
  } catch (e) { ev.fout = String(e && e.stack || e).slice(0, 300); }
  log(ev); report.push(ev);
}
clearInterval(skipper); clearInterval(houd);
return JSON.stringify(report);

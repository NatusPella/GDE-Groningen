// G24 (#1178): de 3D-routelijn door een bebouwde buurt. Zet een doel (window.__goal, zoals de kaart doet), zet de speler in een
// auto op vaste plekken in de binnenstad (ook midden op de Grote Markt, het geval uit M01) en rijdt een stuk met de echte toetsen.
// Meet per plek of de getekende route (getActiveRoute) een pand doorsnijdt en neemt beelden van de lijn in het volgbeeld.
// Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=route.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const R = await imp('routing'), BH = await imp('buildinghit');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const keep = setInterval(() => { w.clock = 13; w.wanted = 0; }, 250);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const out = { plekken: [], errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
await sleep(7000);
const r1 = (v) => Math.round(v * 10) / 10;
// door een pand: bemonster elk stuk om de 1 m, tel de meters binnen een voetafdruk (de eerste en laatste 3 m tellen niet: daar staan speler en doel)
const doorPand = (pts) => {
  let m = 0, tot = 0; const stukken = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const L = Math.hypot(bx - ax, by - ay); const n = Math.max(1, Math.ceil(L));
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; tot += L / n; if (tot > 3 && BH.insideBuilding(w.map, x, y)) { m += L / n; if (stukken.length < 4) stukken.push([r1(x), r1(y)]); } }
  }
  return { meterInPand: r1(m), lengte: r1(tot), voorbeelden: stukken };
};
const auto = () => w.vehicles.find((v) => v && !v.driver && !v.isBoat && !v.isBike && !v.train && !v.heli && v.kind !== 'bus');
const DOEL = { kind: 'place', name: 'Boterdiep', x: -22.92, y: -491.56 };
window.__goal.set(DOEL);
const PLEKKEN = [
  { naam: 'markt-midden', x: 150, y: 41.7, a: -1.9 },
  { naam: 'markt-noordwest', x: 147, y: 48, a: -1.9 },
  { naam: 'vismarkt', x: 40, y: 120, a: -1.6 },
  { naam: 'oosterpoort', x: 700, y: 600, a: -2.2 },
  { naam: 'schilderswijk', x: 500, y: -350, a: 3.0 },
];
for (const s of PLEKKEN) {
  if (p.inVehicle) p.exitVehicle(w.map, w);
  p.x = s.x; p.y = s.y; p.vx = p.vy = 0;
  await sleep(3500);
  const v = auto();
  if (v) { v.x = s.x; v.y = s.y; v.angle = s.a; v.speed = 0; if (v.vx !== undefined) { v.vx = 0; v.vy = 0; } p.enterVehicle(v, w); }
  await sleep(3000);
  const r = R.getActiveRoute();
  const meting = r && r.pts ? doorPand(r.pts) : null;
  console.log(`[capture] ${s.naam}-stil`); await sleep(700);
  key('w', 'KeyW', true); await sleep(2200); key('w', 'KeyW', false);
  await sleep(600);
  console.log(`[capture] ${s.naam}-rijdend`); await sleep(700);
  const r2 = R.getActiveRoute();
  out.plekken.push({ naam: s.naam, inAuto: !!p.inVehicle, route: !!r, punten: r && r.pts ? r.pts.length : 0, start: r && r.pts ? r.pts[0].map(r1) : null, meting, naRijden: r2 && r2.pts ? doorPand(r2.pts) : null });
}
clearInterval(skipper); clearInterval(keep);
return JSON.stringify(out);

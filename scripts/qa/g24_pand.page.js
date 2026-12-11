// G24 (#1178): ligt de routelijn bij markt-noordwest in een pand of in een doorgang (passages.js, het model heeft daar een opening)?
// Zet hetzelfde doel en dezelfde auto als g24_route.page.js, leest de route en toetst elk punt in een voetafdruk op een doorgang.
// Draait via scripts/qa/f3m_beeld.mjs --squad=g24 --page=pand
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const R = await imp('routing'), PS = await imp('passages'), U = await imp('util');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const keep = setInterval(() => { w.clock = 13; w.wanted = 0; }, 250);
D.input.canLock = () => false;
const r1 = (v) => Math.round(v * 10) / 10;
await sleep(7000);
window.__goal.set({ kind: 'place', name: 'Boterdiep', x: -22.92, y: -491.56 });
const out = { plekken: [] };
const auto = () => w.vehicles.find((v) => v && !v.driver && !v.isBoat && !v.isBike && !v.train && !v.heli && v.kind !== 'bus');
for (const s of [{ naam: 'markt-noordwest', x: 147, y: 48, a: -1.9 }, { naam: 'markt-midden', x: 150, y: 41.7, a: -1.9 }]) {
  if (p.inVehicle) p.exitVehicle(w.map, w);
  p.x = s.x; p.y = s.y; p.vx = p.vy = 0;
  await sleep(3500);
  const v = auto();
  if (v) { v.x = s.x; v.y = s.y; v.angle = s.a; v.speed = 0; p.enterVehicle(v, w); }
  await sleep(3000);
  const rt = R.getActiveRoute();
  const pts = rt && rt.pts ? rt.pts : [];
  const inPand = [];
  let tot = 0;
  for (let i = 0; i + 1 < pts.length && tot < 200; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const L = Math.hypot(bx - ax, by - ay); const n = Math.max(1, Math.ceil(L));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n; const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; tot += L / n;
      for (const b of w.map.buildingsNear(x, y, 0.5)) {
        const bb = b.bounds; if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3] || !U.pointInPolygon(x, y, b.pts)) continue;
        let gang = false; try { gang = !!PS.inPassage(w.map, b, x, y, 0.3, 'vehicle'); } catch (e) { gang = 'fout ' + e.message; }
        if (inPand.length < 12) inPand.push({ x: r1(x), y: r1(y), gang, pand: (b.name || b.type || '') + ' ' + bb.map(r1).join(','), doorgangen: (PS.passagesOf(w.map, b) || []).length });
      }
    }
  }
  out.plekken.push({ naam: s.naam, eerste: pts.slice(0, 8).map((q) => q.map(r1)), inPand });
  console.log(`[capture] pand-${s.naam}`); await sleep(700);
}
clearInterval(skipper); clearInterval(keep);
return JSON.stringify(out);

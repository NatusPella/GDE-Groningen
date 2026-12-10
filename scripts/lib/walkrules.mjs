// De loopregels van het spel voor tests op een geladen tegelwereld (F3h, #1485): een voetpad zoals de spelbot het zoekt
// (botlogic.gridPath met walkStep: de botsing van collision.resolveWalker en de hoogte van map.surfaceAt, dus ook relingen,
// keerwanden en de vangrails die je op de kruin van een wal houden), een loper die dat pad afloopt zoals de spelbot (PathFollower
// zonder hoeken af te snijden, rennen 6,8 m/s, deelstappen zoals player.js) en de GPS-route te voet (routing.planLandRoute).
// Een vloedvulling over droog land en gebouwen alleen zag die muren niet: de spelbot liep vast voor de bolwerken van M30.
import { isInWater } from '../../game/js/util.js';

export async function walkRules(map) {
  const L = await import('../../game/js/botlogic.js');
  const Co = await import('../../game/js/collision.js');
  const R = await import('../../game/js/routing.js');
  const WALK = { byPlayer: true, noWalls: true };
  const _st = { z: 0, ribbon: null, kind: 'ground' };
  const surface = (x, y, st) => { _st.z = st ? st.z : 0; _st.ribbon = st ? st.ribbon : null; map.surfaceAt(x, y, _st); return { z: _st.z, ribbon: _st.ribbon }; };
  const resolve = (x, y, vx, vy, st) => { const z = st ? st.z : 0; const p = Co.resolveWalker(x, y, 0.4, map, vx, vy, WALK, z, 0); return isInWater(map, p[0], p[1], z) ? null : p; };
  // 0,6 m speling eerst, dan smaller (de kruin van een wal is een voetpad van 1,8 m breed), zoals de spelbot (bot.page.js footSteps)
  const steps = [0.6, 0.3, 0].map((lateral) => L.walkStep(resolve, surface, { lateral }));
  const step = steps[0];
  const dry = (x, y) => !isInWater(map, x, y);
  // dezelfde cel als de spelbot (bot.page.js footCell): droog met 0,9 m speling en vrij voor een loper
  // (footFree hoort er niet bij: die toetst op straathoogte en keurde op de kruin van een wal elke cel af; step loopt elke zet op de goede hoogte)
  const cell = (x, y) => dry(x, y) && dry(x + 0.9, y) && dry(x - 0.9, y) && dry(x, y + 0.9) && dry(x, y - 0.9);
  const footpath = (a, b, pad = 120, state = null) => { for (const st of steps) { const gp = L.gridPath({ x: a[0], y: a[1], state }, { x: b[0], y: b[1] }, cell, { pad, maxCells: 2e6, step: st }); if (gp) return gp; } return null; };
  // de loper: vast is 8 s zonder voortgang op het pad; { ok, t } of { ok: false, x, y, water }
  const walk = (a, pts, b, radius) => {
    const p = { x: a[0], y: a[1], st: { z: 0, ribbon: null, kind: 'ground' } };
    map.surfaceAt(p.x, p.y, p.st);
    const f = new L.PathFollower(pts, { reach: 0.9, cut: false });
    const goal = { x: b[0], y: b[1] };
    let best = Infinity, bestT = 0;
    for (let t = 0; t < 240; t += 1 / 60) {
      if (Math.hypot(goal.x - p.x, goal.y - p.y) <= radius) return { ok: true, t };
      const rem = f.done ? Math.hypot(goal.x - p.x, goal.y - p.y) : f.remaining(p);
      if (rem < best - 0.5) { best = rem; bestT = t; }
      if (t - bestT > 8) return { ok: false, x: p.x, y: p.y };
      const tg = f.next(p) || goal, ang = Math.atan2(tg.y - p.y, tg.x - p.x), vx = Math.cos(ang) * 6.8, vy = Math.sin(ang) * 6.8;
      for (let k = 0; k < 2; k++) {
        [p.x, p.y] = Co.resolveWalker(p.x + vx / 120, p.y + vy / 120, 0.4, map, vx, vy, WALK, p.st.z, 0);
        map.surfaceAt(p.x, p.y, p.st);
        if (isInWater(map, p.x, p.y, p.st.z)) return { ok: false, x: p.x, y: p.y, water: true };
      }
    }
    return { ok: false, x: p.x, y: p.y };
  };
  const lineLen = (q) => q.reduce((m, v, i) => (i ? m + Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0), 0);
  // de GPS-route te voet: { m, end } (end: hoe ver de lijn van het doel eindigt) of null
  const gps = (a, b) => { const g = R.planLandRoute(map, 'walk', a, b); return g ? { m: lineLen(g.pts), end: Math.hypot(g.pts.at(-1)[0] - b[0], g.pts.at(-1)[1] - b[1]), pts: g.pts } : null; };
  // één been: voetpad, loper en GPS; ok(c, m, info) is de teller van de test. Geeft { walk, gps } in meters (null: niet gevonden).
  const leg = (ok, from, to, a, b, radius) => {
    const out = { walk: null, gps: null };
    const fp = footpath(a, b);
    ok(!!fp, `${from} naar ${to}: een voetpad met de loopregels van het spel`);
    if (!fp) return out;
    out.walk = fp.length;
    const hemel = Math.hypot(a[0] - b[0], a[1] - b[1]);
    ok(fp.length <= hemel * 1.6 + 30, `${from} naar ${to}: ${Math.round(fp.length)} m lopen voor ${Math.round(hemel)} m hemelsbreed`);
    const r = walk(a, fp.pts, b, radius);
    ok(r.ok, `${from} naar ${to}: een loper die het pad volgt komt aan`, r.ok ? `${r.t.toFixed(0)} s` : `${r.water ? 'in het water' : 'vast'} bij ${Math.round(r.x)},${Math.round(r.y)}`);
    const g = gps(a, b);
    ok(!!g && g.end <= 15, `${from} naar ${to}: de GPS-route komt tot bij het doel`, g ? `${Math.round(g.m)} m, eindigt ${Math.round(g.end)} m van het doel` : 'geen route');
    // wie de gele lijn precies volgt komt aan (F3h: vanaf de oude noordwal liep de lijn over de kruin en stapte daar naar de straat, door de vangrail)
    const gw = g ? walk(a, g.pts.map((q) => ({ x: q[0], y: q[1] })), b, radius) : { ok: false, x: NaN, y: NaN };
    ok(gw.ok, `${from} naar ${to}: een loper die de GPS-lijn volgt komt aan`, gw.ok ? `${gw.t.toFixed(0)} s` : `vast bij ${Math.round(gw.x)},${Math.round(gw.y)}`);
    out.gps = g ? g.m : null;
    return out;
  };
  return { footpath, walk, gps, leg, cell, step, steps };
}

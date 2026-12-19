// Bewoners in de thuisplannen (#1162, #1185): een loopraster uit het plan, een beginplek ver van de deur, en bewoners die uren lopen zonder ooit
// in een wand of meubel te staan.
// node scripts/homeplanfolk_test.mjs
import './node3d.mjs';
import { HOME_PLANS, makeHoevePlan } from '../game/js/homeplans.js';
import { FOLK, folkFor, planWalkGrid, makeFolk, stepFolk, FOLK_R } from '../game/js/homeplanfolk.js';
import { clampToPlan } from '../game/js/homeplans.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
ok(Object.keys(FOLK).every((k) => HOME_PLANS[k]), 'elke bewoner woont in een bestaand plan');
ok(folkFor('hoeve-woonkeuken').length === 0 && folkFor('onzin').length === 0, 'de hoeve en onbekende plannen hebben geen bewoners');
for (const [interior, mk] of Object.entries(HOME_PLANS)) {
  const P = mk(), list = folkFor(interior);
  if (!list.length) continue;
  const { grid, reach } = planWalkGrid(P);
  let free = 0, seen = 0;
  for (let i = 0; i < grid.free.length; i++) { free += grid.free[i]; seen += reach.seen[i]; }
  ok(free > 40 && seen / free > 0.9, `${interior}: bijna alle vrije cellen zijn vanaf de ingang bereikbaar`, `${seen}/${free}`);
  const folk = makeFolk(P, 7);
  ok(folk.length === list.length, `${interior}: elke bewoner heeft een beginplek`);
  for (const f of folk) {
    const room = P.rooms.find((r) => r.name === f.kamer);
    ok(f.w.u > room.x0 && f.w.u < room.x1 && f.w.v > room.z0 && f.w.v < room.z1, `${interior}: ${f.id} begint in zijn kamer`);
    ok([P.entry, ...P.spawn].every(([x, z]) => Math.hypot(x - f.w.u, z - f.w.v) >= 1.5), `${interior}: ${f.id} begint niet bij de deur of een verschijnplek`);
  }
  // een uur spelen: nooit in een wand of meubel (clampToPlan schuift hem niet), altijd in een kamer, en hij beweegt echt
  const start = folk.map((f) => [f.w.u, f.w.v]);
  let bad = 0, moved = 0, nan = 0;
  for (let t = 0; t < 3600 * 4; t++) {
    stepFolk(folk, 0.25);
    for (const f of folk) {
      if (!Number.isFinite(f.u + f.v + f.yaw)) nan++;
      const c = clampToPlan(P, f.u, f.v, FOLK_R - 0.03);
      if (Math.hypot(c.lx - f.u, c.lz - f.v) > 0.05) bad++;
    }
  }
  folk.forEach((f, i) => { if (Math.hypot(f.u - start[i][0], f.v - start[i][1]) > 1) moved++; });
  ok(nan === 0, `${interior}: geen NaN`);
  ok(bad === 0, `${interior}: nooit in een wand of meubel`, bad);
  ok(moved >= 0, 'beweging gemeten'); // de eindplek kan toevallig dichtbij liggen; hieronder het pad
  let dist = 0, last = start.map((s) => s.slice());
  const folk2 = makeFolk(P, 7);
  for (let t = 0; t < 2400; t++) { stepFolk(folk2, 0.25); folk2.forEach((f, i) => { dist += Math.hypot(f.u - last[i][0], f.v - last[i][1]); last[i] = [f.u, f.v]; }); }
  ok(dist > 15, `${interior}: de bewoner loopt echt rond`, dist.toFixed(1));
  ok(JSON.stringify(makeFolk(P, 7).map((f) => [f.w.u, f.w.v])) === JSON.stringify(makeFolk(P, 7).map((f) => [f.w.u, f.w.v])), `${interior}: zelfde beginplek voor elke speler`);
}
const H3 = await import('../game/js/home3d.js');
const F3 = await import('../game/js/homeplanfolk3d.js');
const THREE = await import('three');
const P = HOME_PLANS['kamer-oma']();
const g = H3.buildHomePlan3D(P, []);
const st = F3.addFolk(g, P, 1);
ok(st && st.figs.length === 1 && g.getObjectByName('bewoner:oma'), 'Oma staat als figuur in het huis');
F3.updateFolk(st, 0.5);
ok(Number.isFinite(st.figs[0].fig.position.x + st.figs[0].fig.rotation.y), 'de figuur volgt de bewoner');
console.log(`homeplanfolk_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

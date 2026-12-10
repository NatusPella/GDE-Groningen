// F3v (#1460): een tegenstander met een doel rijdt ver van iedere speler op papier verder (game/js/offstagerun.js). Puur: geen wereld,
// de helpers van de AI zijn nagebootst. De echte kaart (M14 met alleen de tegels rond de speler geladen) staat in aiopts_sim_test.mjs.
//   node scripts/offstagerun_test.mjs
import assert from 'node:assert/strict';
import { OFFSTAGE, buildRun, stepRun, runPose, runTop, projectOnRun, offstageTick } from '../game/js/offstagerun.js';
import { RIVAL_PACE, RIVAL_RACING, rivalShare, rivalCruise } from '../game/js/pursuerpace.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };
const DT = 1 / 30;
const rijUit = (run, top, max = 3600) => { let tt = 0; while (!run.done && tt < max) { stepRun(run, top, DT); tt += DT; } return tt; };

t('een rechte weg van 2 km: op tempo, optrekken en aankomen in een echte tijd', () => {
  const run = buildRun([[0, 0], [2000, 0]]);
  const top = runTop(24, 27);
  assert.ok(Math.abs(top - 24 * OFFSTAGE.pace) < 1e-9, 'cruise maal het tempo');
  const tt = rijUit(run, top);
  // 2000 m op 21,6 m/s is 93 s, plus optrekken en afremmen
  assert.ok(run.done && tt > 93 && tt < 110, `aangekomen na ${tt.toFixed(1)} s`);
  const p = runPose(run);
  assert.ok(Math.abs(p.x - 2000) < 1e-6 && Math.abs(p.y) < 1e-6, 'op het eind');
});

t('bochten kosten tijd: een zigzag is trager dan dezelfde lengte rechtdoor', () => {
  const zig = [[0, 0]];
  for (let i = 1; i <= 20; i++) zig.push([i * 100, i % 2 ? 100 : 0]);
  const a = buildRun(zig);
  const b = buildRun([[0, 0], [a.total, 0]]);
  const ta = rijUit(a, 21.6), tb = rijUit(b, 21.6);
  assert.ok(ta > tb * 1.1, `zigzag ${ta.toFixed(0)} s, recht ${tb.toFixed(0)} s`);
  // een haakse bocht: niet sneller dan de minimale bochtsnelheid erdoor
  const haaks = buildRun([[0, 0], [300, 0], [300, 300]]);
  assert.ok(haaks.corner[1] < 12 && haaks.corner[1] >= OFFSTAGE.minCorner, `haakse bocht ${haaks.corner[1].toFixed(1)} m/s`);
  let vMax = 0;
  while (!haaks.done) { stepRun(haaks, 21.6, DT); if (Math.abs(haaks.s - 300) < 3) vMax = Math.max(vMax, haaks.v); }
  assert.ok(vMax <= haaks.corner[1] + 0.5, `door de haakse bocht met ${vMax.toFixed(1)} m/s`);
});

t('het doel naast de weg: het laatste stuk recht erheen, verder weg niet', () => {
  const r = buildRun([[0, 0], [500, 0]], { x: 520, y: 30 });
  assert.deepEqual(r.pts[r.pts.length - 1], [520, 30]);
  const r2 = buildRun([[0, 0], [500, 0]], { x: 900, y: 300 });
  assert.deepEqual(r2.pts[r2.pts.length - 1], [500, 0]);
  assert.equal(buildRun([[1, 1]]), null);
  assert.equal(buildRun(null), null);
  assert.ok(Math.abs(projectOnRun(r, 250, 40) - 250) < 1e-6, 'projectie op de lijn');
});

// een nagebootste wereld: een rechte weg langs de x-as van 0 tot 5000, de speler op `px`, geladen tot `geladen` m
function wereld({ px = 0, geladen = 2400 } = {}) {
  const speler = { x: px, y: 0 };
  const h = {
    now: 0,
    nearestPlayer: (x, y) => Math.hypot(x - speler.x, y - speler.y),
    netReady: () => true,
    snap: (x, y, maxD) => (Math.abs(y) <= maxD ? { x: Math.max(0, Math.min(5000, x)), y: 0 } : null),
    path: (a, b) => [[a.x, a.y], [b.x, b.y]],
    land: (v) => { if (Math.abs(v.x - speler.x) > geladen) return false; v.road = { naam: 'weg' }; return true; },
  };
  return { speler, h };
}
const racer = (x) => ({ x, y: 0, angle: 0, speed: 20, road: { naam: 'weg' }, plan: [1], model: { maxSpeed: 27 }, aiOpts: { goal: { x: 5000, y: 0 }, chase: true, cruise: 24, offstage: true } });

t('dichtbij rijdt de AI, ver weg gaat hij op papier, ook zonder geladen weg, en hij haalt zijn doel', () => {
  const { h } = wereld();
  const v = racer(100);
  assert.equal(offstageTick(v, DT, h), false, 'dichtbij: de AI rijdt');
  assert.equal(v.offstage, undefined);
  v.x = 450;
  assert.equal(offstageTick(v, DT, h), true, 'ver weg: op papier');
  assert.ok(v.offstage && v.road === null && v.plan.length === 0, 'van de weg van de AI af');
  let tt = 0;
  while (Math.hypot(v.x - 5000, v.y) > 45 && tt < 600) { h.now = tt; offstageTick(v, DT, h); tt += DT; }
  // 4550 m op 21,6 m/s: ruim 210 s; wie niets doet verliest dus
  assert.ok(tt > 200 && tt < 240, `bij het doel na ${tt.toFixed(0)} s`);
  assert.ok(v.offstage, 'nog op papier (de speler is ver weg)');
});

t('aansluiten: binnen backM van een speler weer op een geladen weg; de AI rijdt verder met zijn snelheid', () => {
  const { speler, h } = wereld({ px: 0 });
  const v = racer(600);
  offstageTick(v, DT, h);
  assert.ok(v.offstage);
  speler.x = 750; // de speler rijdt hem achterop (binnen backM)
  offstageTick(v, DT, h);
  assert.equal(v.offstage, null, 'terug bij de AI');
  assert.ok(v.road && v.speed > 15 && v.planAt === -99, 'op de weg, met vaart en een nieuw plan');
  // geen geladen weg onder hem: hij blijft op papier tot die er is
  const w2 = wereld({ px: 0, geladen: 100 });
  const u = racer(600);
  offstageTick(u, DT, w2.h);
  w2.speler.x = 800;
  assert.equal(offstageTick(u, DT, w2.h), true, 'zonder geladen weg: nog op papier');
  assert.ok(u.offstage && u.road === null);
});

t('een nieuw doel (de volgende routepost van een chase) geeft een nieuwe rit; zonder offstage of wrak: niets', () => {
  const { h } = wereld();
  const v = racer(500);
  offstageTick(v, DT, h);
  v.aiOpts = { ...v.aiOpts, goal: { x: 3000, y: 0 } };
  offstageTick(v, DT, h);
  assert.equal(v.offstage.goal.x, 3000);
  assert.ok(Math.abs(v.offstage.total - 2500) < 2, 'van hier naar het nieuwe doel');
  const g = racer(500); g.aiOpts.offstage = false;
  assert.equal(offstageTick(g, DT, h), false);
  const w = racer(500); w.wrecked = true;
  assert.equal(offstageTick(w, DT, h), false);
  const p = racer(500); p.parkedRoad = {}; // staat nog geparkeerd (M07): wacht op de speler
  assert.equal(offstageTick(p, DT, h), false);
  // een wagen op papier die stukgaat valt terug (de missie ziet hem als wrak)
  v.wrecked = true;
  assert.equal(offstageTick(v, DT, h), false);
  assert.equal(v.offstage, null);
});

t('het elastiek van de racer (besluit coördinator): voor jou trager, ver achter iets harder, wie niets doet: vol', () => {
  const N = RIVAL_PACE.standaard;
  assert.equal(rivalShare({ lead: 800, racing: false, mode: 'standaard' }), 1, 'niet meedoen: volle cruise');
  assert.equal(rivalShare({ lead: 800, mode: 'standaard' }), N.far, 'ver voor: far');
  assert.equal(rivalShare({ lead: 5, mode: 'standaard' }), N.far, 'net voor: far');
  assert.equal(rivalShare({ lead: -N.back * 0.9, mode: 'standaard' }), N.far, 'net achter: nog far (wie sneller is, houdt een gat)');
  assert.ok(Math.abs(rivalShare({ lead: -N.back * 2, mode: 'standaard' }) - N.behind) < 1e-9 && N.behind >= 1, 'ver achter: behind');
  const mid = rivalShare({ lead: -N.back * 1.5, mode: 'standaard' });
  assert.ok(mid > N.far && mid < N.behind, 'daartussen loopt het op');
  // de stand: Ontspannen ruimer, Uitdagend strakker
  assert.ok(RIVAL_PACE.ontspannen.far < N.far && N.far < RIVAL_PACE.uitdagend.far, 'far per stand');
  assert.ok(RIVAL_PACE.ontspannen.behind <= N.behind && N.behind < RIVAL_PACE.uitdagend.behind, 'behind per stand');
  assert.equal(rivalShare({ lead: 100, mode: 'onzin' }), N.far, 'onbekende stand: Normaal');
  // Normaal: ~12 m/s voor jou op 22 m/s cruise (de AI houdt zijn cruise op de dijk; stevig doorrijden is 12 tot 13 m/s)
  assert.ok(22 * N.far > 11 && 22 * N.far < 12.5, `voor-tempo ${(22 * N.far).toFixed(1)} m/s`);
  // rivalCruise: stilstaan geeft de volle cruise, rijden het elastiek (tijdconstante 4 s)
  const st = {};
  for (let i = 0; i < 300; i++) assert.equal(rivalCruise(st, { base: 22, speed: 0, lead: 900, dt: DT, mode: 'standaard' }), 22);
  let c = 0;
  for (let i = 0; i < 600; i++) c = rivalCruise(st, { base: 22, speed: 15, lead: 900, dt: DT, mode: 'standaard' });
  assert.ok(st.refV > RIVAL_RACING && Math.abs(c - 22 * N.far) < 1e-9, 'rijden: het elastiek');
});

console.log(`offstagerun_test: ${n} ok`);

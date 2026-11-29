// Hoogtemarkering (altmarker.js): doelhoogte, verschil, kleur, pijl, 3D-afstand, de hoogtelat en de lichtstraal; plus de HUD-gegevens
// voor ALLE poorten van M15 en alle ringen van de heli-plannen.
//   node scripts/altmarker_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const A = await import('../game/js/altmarker.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

const t = A.gateAltTarget({ lo: 15, hi: 75 });
ok(t.alt === 45 && t.tol === 30, 'poort: doelhoogte is het midden, marge de halve band');
ok(A.gateAltTarget({ z: 90, r: 13 }).alt === 90 && A.gateAltTarget({ z: 90, r: 13 }).tol === 13, 'ring: z en straal');
ok(A.gateAltTarget({ lo: 3, hi: 5 }).tol === A.ALT_MIN_TOL, 'een smalle band krijgt minstens de minimale marge');
ok(A.gateAltTarget(null) === null && A.gateAltTarget({}) === null, 'geen hoogte: null');

let r = A.altReadout(5, { alt: 45, tol: 30 }, 1200);
ok(r.color === 'bijna' || r.color === 'goed', 'dicht bij de band');
r = A.altReadout(100, { alt: 300, tol: 20 }, 2500);
ok(r.targetText === '300 m' && r.deltaText === '+200 m hoger' && r.arrow === 'omhoog' && r.color === 'ver', 'ver eronder: rood, +200 m hoger, pijl omhoog');
ok(r.distText === '2,5 km + 200 m omhoog' && Math.abs(r.dist3d - Math.hypot(2500, 200)) < 1e-9, '3D-afstand: horizontaal en verticaal');
r = A.altReadout(325, { alt: 300, tol: 20 }, 100);
ok(r.deltaText === '25 m lager' && r.arrow === 'omlaag' && r.color === 'bijna', 'iets erboven: geel, 25 m lager, pijl omlaag');
r = A.altReadout(305, { alt: 300, tol: 20 }, 100);
ok(r.color === 'goed' && r.arrow === 'geen' && r.hex === A.ALT_COLORS.goed && r.deltaText === 'Hoogte goed', 'binnen de marge: groen, geen pijl');
ok(A.altReadout(NaN, { alt: 1 }) === null && A.altReadout(1, null) === null, 'ontbrekende gegevens: null');

const bar = A.altBar(60, { alt: 120, tol: 20 });
ok(bar.range >= 150 && bar.me < bar.target && bar.lo < bar.target && bar.target < bar.hi && bar.hi <= 1, 'hoogtelat: jij onder het doel, band eromheen');
ok(bar.ticks[0] === 0 && bar.ticks[4] === bar.range, 'hoogtelat: streepjes lopen van 0 tot de top');
ok(A.altBar(900, { alt: 120, tol: 20 }).me <= 1, 'hoogtelat: een hoge stand blijft op de lat');

const p = A.polePlan(80, 26);
ok(p.height === 54 && p.shadowR >= 6 && A.polePlan(0) === null, 'lichtstraal: van de grond tot onder de ring');

// alle poorten van M15 en alle ringen van de heli-plannen krijgen leesbare hoogtegegevens
const MN = await import('../game/js/missions_nieuw.js');
const defs = MN.buildNieuwDefs({ map: null, walk: (x, y) => ({ x, y }), drive: (x, y) => ({ x, y }), models: {} });
const m15 = defs.find((d) => d.label === 'Laag over het graan');
const gates = m15.stages.find((s) => s.kind === 'airgates').gates;
const tab = A.altTable(gates);
ok(tab.length === gates.length && tab.every((x) => x.alt > 0 && x.tol >= A.ALT_MIN_TOL), `M15: alle ${gates.length} poorten hebben een doelhoogte en marge`);
for (const g of gates) {
  const tg = A.gateAltTarget(g);
  const lo = A.altReadout(g.lo - 40, tg, 500), hi = A.altReadout(g.hi + 60, tg, 500), mid = A.altReadout(tg.alt, tg, 500);
  ok(lo.arrow === 'omhoog' && lo.color !== 'goed' && hi.arrow === 'omlaag' && mid.color === 'goed', `M15 poort ${g.label}: te laag omhoog, te hoog omlaag, midden groen`);
}
const HP = await import('../game/js/heliplan.js');
const pads = { umcg: { x: 0, y: 0, deck: 30, r: 8 }, lauwersoog: { x: -9000, y: 7000, deck: 0, r: 6, id: 'lauwersoog' } };
for (const v of ['ballonjacht', 'traumaduif', 'rooster']) {
  const plan = HP.makePlan(v, pads);
  for (const leg of plan.legs) for (const q of leg.rings || []) {
    const tg = A.gateAltTarget({ z: q.z - 0, r: HP.RING_R });
    ok(tg && tg.alt === q.z && A.altReadout(q.z + 50, tg, 300).arrow === 'omlaag', `${v}: heli-ring op ${Math.round(q.z)} m geeft een bruikbaar verschil`);
  }
}
console.log(`altmarker_test: ${n} controles gehaald`);

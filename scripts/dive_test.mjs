// Vrij duiken (game/js/dive.js): diepte per soort water, zakken en stijgen, adem zonder dood, de bodem, de onderwaterlook.
//   node scripts/dive_test.mjs
import { DIVE, KIND_DEPTH, waterDepthOf, maxDiveDepth, canDive, makeDive, stepDive, underwaterLook, lightLook, wreckY } from '../game/js/dive.js';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const dt = 1 / 60;
// elke soort water: wie diep genoeg is, mag duiken; sloten en waden niet
for (const [kind, d] of Object.entries(KIND_DEPTH)) ok(waterDepthOf({ kind }) === d, 'terugval ' + kind);
ok(!canDive(null), 'droog land: geen duik');
ok(!canDive({ kind: 'sloot', depth: 0.6 }), 'sloot: waden');
ok(!canDive({ kind: 'vijver', depth: 1.1 }), 'te ondiep');
for (const kind of ['kanaal', 'diep', 'vaart', 'vijver', 'zee', 'meer']) ok(canDive({ kind }), 'duikbaar ' + kind, maxDiveDepth({ kind }));
ok(Math.abs(maxDiveDepth({ kind: 'zee' }) - (8 - DIVE.floorGap)) < 1e-9, 'zee 7,6 m');
ok(maxDiveDepth({ depth: 99 }) === DIVE.maxDepth, 'bovengrens');
const run = (st, inp, maxD, secs) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...stepDive(st, inp, maxD, dt)); return ev; };
// zakken tot de bodem, nooit dieper
let s = makeDive(), md = maxDiveDepth({ kind: 'diep' });
run(s, { down: true }, md, 1);
ok(s.depth > 1 && s.under, 'zakt', s.depth);
run(s, { down: true }, md, 1.5);
ok(Math.abs(s.depth - md) < 1e-9 && s.bottom, 'staat op de bodem', s.depth);
// stijgen en adem terug
run(s, { up: true }, md, 3);
ok(s.depth === 0, 'boven');
run(s, {}, md, 5);
ok(s.air === 1, 'adem vol', s.air);
// ondiep water: geen duik
s = makeDive(); run(s, { down: true }, 0, 2);
ok(s.depth === 0, 'ondiep: geen duik');
// adem op: gedwongen opstijging zonder schade, daarna weer lucht
s = makeDive(); const ev = run(s, { down: true }, 9, 29); ev.push(...run(s, {}, 9, 5));
ok(ev.some((e) => e.type === 'breathless'), 'adem op');
ok(ev.some((e) => e.type === 'surface') && s.depth === 0, 'komt vanzelf boven', s.depth);
ok(!s.forced || s.depth === 0, 'geen blijvende dwang');
// adem leeg aan het oppervlak: pas weer zakken na wat lucht
s = makeDive(); s.air = 0.1; run(s, { down: true }, 9, 0.5);
ok(s.depth < 0.5, 'te weinig adem om meteen weer te zakken');
// water wordt ondieper: de duiker wordt omhoog geduwd
s = makeDive(); run(s, { down: true }, 5, 3); run(s, { down: true }, 1.5, 0.1);
ok(s.depth <= 1.5, 'bodem duwt omhoog');
// eventregels
s = makeDive(); const e2 = run(s, { down: true }, 5, 1); ok(e2.filter((e) => e.type === 'dive').length === 1, 'één duik-event');
// onderwaterlook
ok(underwaterLook(-0.2).opacity === 0 && underwaterLook(0).muffleHz === 20000, 'boven water: niets');
const a = underwaterLook(0.5, 3), b = underwaterLook(7, 8);
ok(a.opacity > 0.3 && a.muffleHz < 3000, 'onder water: tint en gedempt', a);
ok(b.opacity > a.opacity && b.tint[1] < a.tint[1], 'dieper is donkerder', [a, b]);
// Samen spelen: een duiker staat voor medespelers als zwemmer diep in het water (z uit het snapshot)
import { stepRemoteSwim, swimMeshPose, swimDepth } from '../game/js/swimcam.js';
const rb = {}; stepRemoteSwim(rb, { z: swimDepth(0, 0) - 5, inWater: true, speed: 0, dt: 0.1 });
ok(rb.swimming === true, 'gast ziet een duiker als zwemmer');
ok(swimMeshPose(swimDepth(0, 0) - 5, 0, true, 'swim').y < swimDepth(0, 0) - 4.5, 'duiker hangt diep in beeld');
import { bedColor, lifeCounts, cellHash } from '../game/js/dive.js';
ok(bedColor('zee')[0] > bedColor('kanaal')[0], 'zand lichter dan slib');
ok(lifeCounts(1.5, 2).fish === 0 && lifeCounts(5, 2).fish > 0 && lifeCounts(5, 0).fish === 0, 'vissen per diepte en kwaliteit');
ok(cellHash(3, 4, 1) === cellHash(3, 4, 1) && cellHash(3, 4, 1) !== cellHash(4, 3, 1), 'vaste cellen');
// licht onder water en wrakken op eigen diepte (#1580, #1637)
{
  ok(lightLook(0, 3).caustics === 0 && lightLook(-1, 3).rays === 0, 'boven water geen lichtvlekken');
  const a = lightLook(1, 2), b = lightLook(6, 2), c = lightLook(1, 12), nacht = lightLook(1, 2, 0);
  ok(a.caustics > b.caustics && a.rays > b.rays, 'dieper kijken: minder licht', [a, b]);
  ok(a.caustics > c.caustics, 'diepe bodem: geen lichtvlekken', [a, c]);
  ok(nacht.caustics === 0 && nacht.rays === 0, 'in het donker geen stralen');
  ok(lightLook(30, 2).rays === 0, 'heel diep geen stralen');
  ok(wreckY(0.2, 6.8, 3, 10) === 0.2 - 3, 'wrak vlak bij de bodemschijf ligt op die bodem');
  ok(wreckY(0.2, 6.8, 3, 80) === 0.2 - 6.8, 'verder weg ligt het wrak op zijn eigen diepte');
}
console.log(bad ? `${bad} van ${n} mislukt` : `dive_test: alles ok (${n} controles)`); process.exit(bad ? 1 : 0);

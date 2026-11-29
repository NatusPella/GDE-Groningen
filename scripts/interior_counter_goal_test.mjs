// Waypoint naar de balie (interior_counter_goal.js): voor elk soort pand met een interieur ligt het doel binnen bij de balie (binnen de hal, in het
// pand, bereikbaar vanaf de ingang, op vloerhoogte) en bestaat de tussenstap bij de deur; een pand zonder balie of interieur houdt de gevel.
// Puur: synthetische panden (interior_fixtures.mjs) door dezelfde planInterior als het spel. Draai: node scripts/interior_counter_goal_test.mjs
import { planInterior } from '../game/js/interiorrules.js';
import { KINDS, walkGrid, reachable, reachableAt } from '../game/js/interiorlayout.js';
import { toLocal } from '../game/js/interiorframe.js';
import { entryOfPlan, makeStager, COUNTER_USE, DOOR_SWITCH_M, DOOR_SWITCH_BACK_M } from '../game/js/interior_counter_goal.js';
import { snapshotFromWorld } from '../game/js/navtarget.js';
import { building, subsFor } from './interior_fixtures.mjs';
import { mulberry32 } from '../game/js/rng.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

const rnd = mulberry32(2911);
const withCounter = new Set(), without = new Set();
let plans = 0, entries = 0;
for (const kind of ['winkel', 'horeca', 'kantoor', 'woning', 'kerk', 'station', 'bibliotheek', 'garage', 'publiek']) {
  const K = KINDS[kind];
  for (const sub of kind === 'woning' ? [null] : subsFor(kind)) {
    for (let i = 0; i < 4; i++) {
      const w = K.minW + 4 + rnd() * 8, d = K.minD + 4 + rnd() * 8;
      const { b, spot } = building(kind, sub, w, d, rnd);
      const p = planInterior(b, { spot, upper: false });
      if (!p.ok) continue;
      plans++;
      const tag = kind + '/' + sub;
      const e = entryOfPlan(p);
      if (!e) { without.add(tag); continue; }
      entries++; withCounter.add(tag);
      const fr = p.frame, H = p.hall;
      // de deur is de ingang in de gevel
      ok(Math.hypot(e.door.x - fr.ox, e.door.y - fr.oy) < 1e-9, tag + ': de tussenstap is de deur');
      // de balie ligt binnen het volume van de hal en in het pand
      const [u, v] = toLocal(fr, e.counter.x, e.counter.y);
      ok(u >= H.u0 && u <= H.u1 && v >= H.v0 && v <= H.v1, tag + ': de balie ligt in de hal', `${u.toFixed(2)},${v.toFixed(2)}`);
      ok(e.counter.x > 0 && e.counter.x < w && e.counter.y > 0 && e.counter.y < d, tag + ': de balie ligt binnen de voet van het pand', `${e.counter.x.toFixed(1)},${e.counter.y.toFixed(1)} in ${w.toFixed(1)}x${d.toFixed(1)}`);
      // bereikbaar vanaf de ingang
      const grid = walkGrid(p.layout), reach = reachable(p.layout, grid);
      ok(reachableAt(reach, e.u, e.v, 0.6), tag + ': de balie is bereikbaar vanaf de ingang', `${e.u.toFixed(2)},${e.v.toFixed(2)}`);
      ok(COUNTER_USE.includes(e.spot), tag + ': een echte baliehandeling', e.spot);
      // de stager: ver weg de deur, bij de deur de balie op vloerhoogte, binnen de balie
      const floorZ = 3.25;
      const stage = makeStager(() => ({ door: e.door, counter: e.counter, inside: false, floorZ }));
      const far = stage({ x: 1, y: 2, name: 'Doel' }, { x: e.door.x + 40, y: e.door.y - 40 });
      ok(far.stage === 'door' && far.x === e.door.x && far.y === e.door.y && far.z === undefined, tag + ': ver weg wijst het doel naar de deur');
      const at = stage({ x: 1, y: 2 }, { x: e.door.x + DOOR_SWITCH_M - 1, y: e.door.y });
      ok(at.stage === 'counter' && at.x === e.counter.x && at.y === e.counter.y && at.z === floorZ, tag + ': bij de deur wijst het doel naar de balie, op vloerhoogte');
      ok(at.facade.x === 1 && at.facade.y === 2, tag + ': de gevel blijft als facade bewaard');
    }
  }
}
ok(plans > 100, 'genoeg panden gepland', String(plans));
ok(entries > 60, 'genoeg panden met een balie', String(entries));
for (const t of ['winkel/bakker', 'winkel/supermarkt', 'winkel/kapper']) ok(withCounter.has(t), t + ' heeft een balie');
for (const k of ['horeca/cafe', 'horeca/kroeg', 'horeca/restaurant', 'bibliotheek/null', 'kantoor/null', 'publiek/gemeente', 'publiek/politie', 'garage/werkplaats']) ok(withCounter.has(k) || !subsFor(k.split('/')[0]).includes(k.split('/')[1]) && !k.endsWith('null'), k + ' heeft een balie', [...withCounter].join(','));
ok(!withCounter.has('woning/null'), 'een woning heeft geen balie: het doel blijft aan de gevel');
console.log('met balie:', [...withCounter].sort().join(' '));
console.log('zonder balie (doel blijft de gevel):', [...without].sort().join(' '));

// --- de stager: gedrag ---
const E = { door: { x: 10, y: 0 }, counter: { x: 10, y: -6 }, inside: false, floorZ: 1.5 };
let cur = E;
const st = makeStager(() => cur);
const t0 = { x: 10, y: 1, name: 'Bakker' };
const P = (x, y, extra = {}) => ({ x, y, ...extra });
ok(st(t0, P(10, 60)).stage === 'door', 'ver: deur');
ok(st(t0, P(10, 20)).stage === 'door', '20 m: deur');
ok(st(t0, P(10, DOOR_SWITCH_M - 0.5)).stage === 'counter', 'binnen de schakelafstand: balie');
ok(st(t0, P(10, DOOR_SWITCH_M + 1)).stage === 'counter', 'hysterese: iets verder blijft de balie');
ok(st(t0, P(10, DOOR_SWITCH_BACK_M + 1)).stage === 'door', 'duidelijk verder weg: weer de deur');
ok(st(t0, P(10, DOOR_SWITCH_M + 1)).stage === 'door', 'en dan niet terugflipperen op de grens');
cur = { ...E, inside: true };
const inn = st(t0, P(10, -3));
ok(inn.stage === 'counter' && inn.z === 1.5, 'binnen: de balie op vloerhoogte');
cur = E;
ok(st(t0, P(10, 1, { inVehicle: {} })).stage === 'door', 'in een voertuig: de deur, nooit de balie');
cur = null;
const plain = st(t0, P(10, 1));
ok(plain === t0, 'zonder interieur blijft het doel zoals het was (dezelfde gevel)');
ok(makeStager(() => { throw new Error('x'); })(t0, P(0, 0)) === t0, 'een fout in de zoekfunctie laat het doel ongemoeid');
ok(makeStager(null)(t0, P(0, 0)) === t0, 'zonder zoekfunctie ongemoeid');
ok(Number.isNaN(st({ x: NaN, y: 1 }, P(0, 0)).x), 'een kapot doelpunt blijft kapot (NaN), geen verzonnen plek');
ok(entryOfPlan(null) === null && entryOfPlan({ frame: {}, layout: { use: [] } }) === null, 'geen plan of geen balie: null');

// --- de pijl (navtarget.js snapshotFromWorld): een plaatsdoel en de winkel van het verhaal gaan via de stager; een missie of verhaalstap zonder winkel niet ---
{
  const stage = (pt) => ({ ...pt, x: 77, y: 88, stage: 'door' });
  const w = { mission: null, sideJob: null, storyFreePlay: false, storyGuide: { x: 1, y: 2, name: 'Koop een fiets', shopId: 'fiets1' } };
  const s1 = snapshotFromWorld(w, { speler: { x: 0, y: 0 }, modus: 'lopen', goal: { kind: 'place', x: 5, y: 6, name: 'Bakker' }, stage });
  ok(s1.eigen.x === 77 && s1.eigen.y === 88 && s1.eigen.name === 'Bakker' && s1.eigen.soort === 'place', 'een plaatsdoel gaat via de stager');
  ok(s1.verhaal.x === 77 && s1.verhaal.name === 'Koop een fiets' && s1.verhaal.shopId === 'fiets1', 'de winkel van het verhaal gaat via de stager');
  const s2 = snapshotFromWorld({ ...w, storyGuide: { x: 1, y: 2, name: 'Naar Beppe' } }, { speler: { x: 0, y: 0 }, modus: 'lopen', goal: { kind: 'mission', x: 5, y: 6, name: 'M1' }, stage });
  ok(s2.eigen.x === 5 && s2.eigen.y === 6, 'een missiedoel blijft waar het was');
  ok(s2.verhaal.x === 1 && s2.verhaal.y === 2, 'een verhaalstap zonder winkel blijft waar hij was');
  const s3 = snapshotFromWorld(w, { speler: { x: 0, y: 0 }, modus: 'lopen', goal: { kind: 'place', x: 5, y: 6, name: 'X' } });
  ok(s3.eigen.x === 5 && s3.verhaal.x === 1, 'zonder stager ongewijzigd (de oude aanroepers)');
}

console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);

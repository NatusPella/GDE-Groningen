// Pure test van de herbouwpoort (#1759): herbouw om beweging past in de planner of wacht hoogstens 100 ms.
//   node scripts/rebuildgate_test.mjs
import assert from 'node:assert/strict';
import { createRebuildGate, MAX_DEFER_MS, FORCE_FACTOR } from '../game/js/rebuildgate.js';
import { createFramePlanner } from '../game/js/streamplanner.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const fake = (room) => { const sp = []; return { headroom: () => room.v, spend: (c, ms) => sp.push([c, ms]), sp }; };

{
  const room = { v: 5 }, pl = fake(room), g = createRebuildGate({ threshold: 12, planner: pl, initialEstMs: 1 });
  ok(!g.allow(5, 0), 'onder de drempel: niet');
  ok(g.allow(12, 0), 'ruimte genoeg: meteen');
  room.v = 0;
  ok(!g.allow(12, 10), 'geen ruimte: wacht');
  ok(!g.allow(13, 60), 'nog steeds wachten binnen 100 ms');
  ok(g.allow(13, 10 + MAX_DEFER_MS), 'na 100 ms loopt hij toch');
  g.done(0.4); ok(pl.sp.length === 1 && pl.sp[0][0] === 'road' && pl.sp[0][1] === 0.4, 'de kosten gaan naar de planner');
  ok(g.allow(12 * FORCE_FACTOR, 0), 'ver verschoven: nooit wachten (geen gat in het zicht)');
  ok(g.stats().deferred === 2, 'twee keer uitgesteld');
  g.done(NaN); ok(pl.sp.length === 1, 'een ongeldige meting wordt genegeerd');
}
// met de echte planner: een volle pool stelt uit, een lege frame laat door; de uitgave telt als schuld
{
  const pl = createFramePlanner(), g = createRebuildGate({ threshold: 12, planner: pl, initialEstMs: 1 });
  pl.openFrame({ frameMs: 10 });
  ok(g.allow(12, 0), 'verse frame (1,5 ms): past');
  g.done(2.5);
  ok(!g.allow(12, 5), 'pool leeg na de herbouw: de volgende wacht');
  pl.openFrame({ frameMs: 10 });
  ok(pl.pool < 1.5, 'de overschrijding is schuld: de volgende frame krijgt minder');
  pl.setEnabled(false);
  ok(g.allow(12, 100), 'planner uit: nooit blokkeren');
}
console.log(`rebuildgate_test: ${n} controles groen`);

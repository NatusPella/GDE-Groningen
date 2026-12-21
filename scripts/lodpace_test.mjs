// Pure tests van het bouwtempo per stand (lodpace.js) en de bedrading in de planner, de ring en de bouwvolgorde (29-11).
//   node scripts/lodpace_test.mjs
import assert from 'node:assert/strict';
import { PACE, PACE_NEUTRAL, PACE_FULL_MS, paceFor, paceScale, aheadFor } from '../game/js/lodpace.js';
import { PLAN, budgetFor, createFramePlanner } from '../game/js/streamplanner.js';
import { createRingSmoother, RING_HOLD_MS } from '../game/js/lodstable.js';
import { createStreamAhead, noteStreamView, streamRank } from '../game/js/streambudget.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// Laag en Midden blijven zoals voorheen; Hoog en Ultra zijn ruimer en hun waarden lopen op
for (const k of ['laag', 'middel']) ok(JSON.stringify(PACE[k]) === JSON.stringify(PACE_NEUTRAL), `${k}: het tempo van vroeger`);
const order = ['laag', 'middel', 'vlot', 'hoog'];
for (let i = 1; i < order.length; i++) {
  const a = PACE[order[i - 1]], b = PACE[order[i]];
  ok(b.budget >= a.budget && b.ringHoldMs <= a.ringHoldMs && b.ringGrowMps >= a.ringGrowMps && b.prefetchM >= a.prefetchM && b.aheadM >= a.aheadM && b.viewBias >= a.viewBias && b.fadeS <= a.fadeS, `${order[i]} is niet trager dan ${order[i - 1]}`);
}
ok(paceFor('onbekend') === PACE_NEUTRAL && paceFor(null) === PACE_NEUTRAL, 'een onbekende stand krijgt het neutrale profiel');
ok(PACE.hoog.budget <= 2.5, 'het plafond blijft begrensd (de waakhond frame_budget.json houdt het gemiddelde in de gaten)');

// het vermenigvuldigtal is adaptief: vol bij ruime frames, 1 bij trage, monotoon ertussen
ok(paceScale(PACE.hoog, 8) === PACE.hoog.budget && paceScale(PACE.hoog, PACE_FULL_MS) === PACE.hoog.budget, 'ruime frames: het hele profiel');
ok(paceScale(PACE.hoog, PLAN.goodFrameMs) === 1 && paceScale(PACE.hoog, 40) === 1, 'een frame op de goede grens of trager: geen extra');
let prev = Infinity;
for (let f = 5; f <= 40; f += 0.5) { const s = paceScale(PACE.hoog, f); ok(s <= prev + 1e-9 && s >= 1, `monotoon bij ${f} ms`); prev = s; }
ok(paceScale(PACE_NEUTRAL, 5) === 1 && paceScale(null, 5) === 1 && paceScale(PACE.hoog, NaN) === 1, 'neutraal of onbekend: 1');

// het planner-plafond tilt mee, maar nooit in een film en nooit boven de vloer bij een trage frame
ok(budgetFor(10, { scale: 2, pressure: 1 }) === PLAN.pressureMs * 2, 'scale tilt het plafond (bij drukte)');
ok(budgetFor(10, { scale: 2 }) === PLAN.steadyMs, 'zonder drukte tilt scale het stabiele plafond niet (#1759)');
ok(budgetFor(10, { scale: 2, cine: true }) === budgetFor(10, { cine: true }), 'een film krijgt geen extra');
ok(budgetFor(40, { scale: 2, pressure: 1 }) === PLAN.floorMs, 'een trage frame blijft op de vloer');
ok(budgetFor(10, { scale: 0.5, pressure: 1 }) === PLAN.pressureMs, 'scale onder 1 verlaagt niets');
ok(budgetFor(50, { scale: 2, loading: true }) === PLAN.loadingMs, 'de laadsluier is ongewijzigd');
{
  const pl = createFramePlanner();
  for (let i = 0; i < 30; i++) pl.openFrame({ frameMs: 8, pace: PACE.hoog, pressure: 1 });
  ok(pl.scale === PACE.hoog.budget && pl.pool > PLAN.capMs, 'de planner past het profiel toe bij een snelle frame');
  for (let i = 0; i < 40; i++) pl.openFrame({ frameMs: 30, pace: PACE.hoog, pressure: 1 });
  ok(pl.scale === 1 && pl.pool <= PLAN.capMs, 'en laat het los als de frames traag worden');
  const p2 = createFramePlanner(); p2.openFrame({ frameMs: 8 });
  ok(p2.scale === 1 && p2.pool === PLAN.steadyMs, 'zonder profiel verandert er niets');
}

// de detailring: Ultra wacht korter en groeit sneller, zonder profiel de oude waarden
{
  const run = (pace) => {
    const sm = createRingSmoother(); if (pace) sm.configure(pace);
    sm.update(170, 0); sm.update(60, 16); // krimp
    let t = 16; while (sm.value < 170 && t < 20000) { t += 16; sm.update(170, t); }
    return t;
  };
  const old = run(null), ultra = run(PACE.hoog), hoog = run(PACE.vlot);
  ok(run(PACE_NEUTRAL) === old, 'het neutrale profiel is het oude gedrag');
  ok(old >= RING_HOLD_MS + 1000 && ultra < old / 2 && hoog < old && ultra <= hoog, `ring groeit terug: oud ${old} ms, Hoog ${hoog} ms, Ultra ${ultra} ms`);
}

// vooruitbouwen: alleen met snelheid en een profiel dat het wil, begrensd
ok(aheadFor(PACE.hoog, 300, 2) === 0 && aheadFor(PACE.laag, 300, 20) === 0 && aheadFor(null, 300, 20) === 0, 'stilstaan of een profiel zonder voorbouw: niets');
ok(aheadFor(PACE.hoog, 300, 20) === PACE.hoog.aheadM && aheadFor(PACE.hoog, 40, 20) === 40, 'tot het maximum van het profiel, of de vooruitkijkafstand');

// kijkrichting: zonder voorkeur is de rang de oude; met voorkeur gaat wat in beeld is voor wat erachter ligt
{
  const s = createStreamAhead(); s.x = 0; s.y = 0;
  const before = streamRank(s, 50, 0);
  noteStreamView(s, 1, 0, 0);
  ok(streamRank(s, 50, 0) === before && streamRank(s, -50, 0) === before, 'bias 0: ongewijzigd');
  noteStreamView(s, 1, 0, 45);
  ok(streamRank(s, 50, 0) < streamRank(s, -50, 0), 'wat de camera inkijkt gaat voor');
  ok(Math.abs(streamRank(s, 50, 0) - (50 - 45)) < 1e-9 && Math.abs(streamRank(s, -50, 0) - (50 + 45)) < 1e-9, 'precies de bias aan beide kanten');
  ok(streamRank(s, 0, 40) === 40, 'opzij: geen voor- of nadeel');
  noteStreamView(s, 0, 0, 45);
  ok(streamRank(s, 50, 0) === 50, 'een ongeldige kijkrichting zet de voorkeur uit');
  // onder een tegemoetkomende snelheid telt de rijrichting nog steeds mee
  const m = createStreamAhead(); m.x = 0; m.y = 0; m.dirX = 1; m.dirY = 0; m.speed = 20; m.lead = 60;
  noteStreamView(m, -1, 0, 45); // de speler kijkt achterom terwijl hij vooruit rijdt
  ok(streamRank(m, 100, 0) < streamRank(m, -100, 0), 'de rijrichting blijft belangrijker dan een blik over de schouder');
}

console.log(`lodpace_test: ${n} controles groen`);

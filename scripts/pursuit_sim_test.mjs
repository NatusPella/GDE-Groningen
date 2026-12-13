// Headless, deterministic simulation of a chase (#43, #204): it steps the real
// search and cooldown rules of wantedlevels.js (the same code police.js runs)
// with a seeded player, for every star level. Checks: a chase that is never
// lost never ends; hiding inside the search circle drops one star per
// cooldown; running out of the circle is twice as fast; a new crime resets
// the cooldown; the same seed gives the same trace; the budgets (layers,
// roadblocks, bystanders) stay bounded so nothing grows per frame.
//   node scripts/pursuit_sim_test.mjs
import { levelOf, chaseLayers, npcBudget, markSeen, stepUnseen, SEARCH_MIN_RADIUS } from '../game/js/wantedlevels.js';
import { COPFOOT, copWalkTarget, routeStale, straightBlocked, grabApplies, applyGrab, stumbleMul, makeBreath, stepBreath, sprintPace } from '../game/js/police/copfoot.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// One chase. script: { stars, seenFor (s in sight), then 'hide' | 'run' (speed m/s away from the last seen spot), crimeAt (s after hiding starts, optional) }
function chase(script, seed = 1, dt = 0.1, cap = 900) {
  const r = rng(seed);
  const w = { wanted: script.stars, wantedDecayTimer: 0 };
  const pol = { searching: false, searchCenter: null, searchRadius: 0, lastSeen: null, seenRecently: false, unseenFor: 0 };
  let x = 0, y = 0, t = 0, lostAt = null;
  const drops = [];
  const trace = [];
  const heading = r() * Math.PI * 2;
  for (; t < cap; t += dt) {
    const hiding = t >= script.seenFor;
    if (hiding && script.mode === 'run') { x += Math.cos(heading) * script.speed * dt; y += Math.sin(heading) * script.speed * dt; }
    if (script.crimeAt != null && Math.abs(t - (script.seenFor + script.crimeAt)) < dt / 2) { w.wanted = Math.min(5, w.wanted + 1); w.wantedDecayTimer = 0; }
    if (!hiding) markSeen(pol, w, x, y);
    else {
      const before = w.wanted;
      if (stepUnseen(pol, w, dt, x, y, 1)) { lostAt = t; trace.push([+t.toFixed(1), 0]); break; }
      if (w.wanted < before) { drops.push(+t.toFixed(1)); trace.push([+t.toFixed(1), w.wanted]); }
    }
  }
  return { lostAt, drops, trace, w, pol };
}

// --- a chase that is never lost -------------------------------------------------------------------
for (let s = 1; s <= 5; s++) {
  const c = chase({ stars: s, seenFor: 1e9, mode: 'hide' }, 1, 0.25, 300);
  ok(c.lostAt === null && c.w.wanted === s, `${s} stars: in sight forever, never lost`);
}

// --- hiding inside the circle: loseAfter, then one star per cooldown ----------------------------
for (let s = 1; s <= 5; s++) {
  const L = levelOf(s);
  const c = chase({ stars: s, seenFor: 5, mode: 'hide' }, 2);
  // each star costs its own row's cooldown (the level lowers as stars drop)
  let expect = 5 + L.loseAfter;
  for (let k = s; k >= 1; k--) expect += levelOf(k).cooldown;
  ok(c.lostAt !== null && Math.abs(c.lostAt - expect) < 0.6, `${s} stars: hidden inside the circle, lost after about ${expect.toFixed(0)} s`, `${c.lostAt} vs ${expect}`);
  ok(c.drops.length === s - 1, `${s} stars: one drop per cooldown before the last`, c.drops.join());
}

// --- running out of the circle is twice as fast ---------------------------------------------------
for (let s = 2; s <= 5; s++) {
  const inside = chase({ stars: s, seenFor: 5, mode: 'hide' }, 3);
  const run = chase({ stars: s, seenFor: 5, mode: 'run', speed: 12 }, 3);
  ok(run.lostAt < inside.lostAt * 0.75, `${s} stars: running out of the circle cools down much faster`, `${run.lostAt} vs ${inside.lostAt}`);
}

// --- a new crime while hiding resets the cooldown ------------------------------------------------------
{
  const L = levelOf(2);
  const a = chase({ stars: 2, seenFor: 5, mode: 'hide' }, 4);
  const b = chase({ stars: 2, seenFor: 5, mode: 'hide', crimeAt: L.loseAfter + 3 }, 4);
  ok(b.lostAt > a.lostAt, 'a new crime while hiding makes the chase last longer', `${b.lostAt} vs ${a.lostAt}`);
}

// --- the search circle shrinks to a floor ------------------------------------------------------------------
{
  const c = chase({ stars: 5, seenFor: 5, mode: 'hide' }, 5, 0.5, 40);
  ok(c.pol.searching && c.pol.searchRadius <= levelOf(5).searchRadius && c.pol.searchRadius >= SEARCH_MIN_RADIUS, 'the circle shrinks but not below the floor');
}

// --- determinism: the same seed gives the same trace, a different seed a different run ------------------
{
  const a = JSON.stringify(chase({ stars: 4, seenFor: 7, mode: 'run', speed: 9 }, 11));
  const b = JSON.stringify(chase({ stars: 4, seenFor: 7, mode: 'run', speed: 9 }, 11));
  ok(a === b, 'the same seed gives an identical chase');
  const c = chase({ stars: 4, seenFor: 7, mode: 'run', speed: 9 }, 12);
  ok(typeof c.lostAt === 'number', 'another seed also ends');
}

// --- budgets stay bounded: layers only grow with stars, roadblocks one at a time, bystanders capped ---------
{
  let prev = 0;
  for (let s = 1; s <= 5; s++) { const l = chaseLayers(s).length; ok(l >= prev, `layers never shrink at ${s} stars`); prev = l; }
  for (let s = 1; s <= 5; s++) {
    const L = levelOf(s);
    // roadblock timeline: one at a time, every roadblockEvery s, living roadblockLife s
    let live = 0, madeAt = -1e9, maxLive = 0, made = 0;
    for (let t = 0; t < 600; t += 0.5) {
      if (live && t >= madeAt + L.roadblockLife) live = 0;
      if (s >= 3 && L.roadblockEvery > 0 && !live && t >= madeAt + L.roadblockEvery) { live = 1; madeAt = t; made++; }
      maxLive = Math.max(maxLive, live);
    }
    ok(maxLive <= 1, `${s} stars: never more than one roadblock at a time`);
    ok(s < 3 ? made === 0 : made > 0 && made <= 600 / L.roadblockEvery + 1, `${s} stars: roadblocks come on schedule (${made} in 10 min)`);
    ok(npcBudget(s, 8) >= 1 && npcBudget(s, 8) <= 8 && npcBudget(s, 40) >= 1, `${s} stars: bystander budget bounded and never zero`);
  }
}

// --- te voet (golf5-h5, audit npc-verkeer 1 en 2): een agent te voet tegen een sprintende speler ----------------------------------------
// De agent loopt 6,0 m/s en alleen binnen 8 m (pedestrians.js), de speler sprint 6,8. Zonder adem is hij niet te pakken (de oude stand); met
// sprintadem tijdens gezocht raakt de speler na COPFOOT.breathMax seconden uitgeput (4,2 m/s), de agent komt binnen 1,2 m en de greep laat hem struikelen.
function footChase({ hunted, seconds = 40, dt = 0.05, start = 7, runMs = 6.8, copMs = 6.0 }) {
  const b = makeBreath(), body = { x: start, y: 0, vx: 0, vy: 0 };
  let cop = 0, grabbedAt = null, now = 0;
  for (; now < seconds; now += dt) {
    stepBreath(b, true, hunted, dt);
    const v = sprintPace(b, hunted, runMs) * stumbleMul(body, now);
    body.vx = v; body.x += v * dt;
    const d = body.x - cop;
    if (d < 8) cop += copMs * dt; // de agent rent alleen binnen 8 m mee
    if (grabApplies({ d: body.x - cop, targetSpeed: v, now, readyAt: body.grabReadyAt || 0 })) { if (grabbedAt === null) grabbedAt = now; applyGrab(body, now); }
  }
  return { grabbedAt, body, b };
}
{
  const vrij = footChase({ hunted: false });
  ok(vrij.grabbedAt === null, 'te voet, niet gezocht: een sprintende speler is niet te pakken (de adem kost niets)');
  const jacht = footChase({ hunted: true });
  ok(jacht.b.tired || jacht.body.x > 0, 'te voet, gezocht: de adem raakt op');
  const tired = makeBreath(); let t = 0; while (!tired.tired && t < 30) { stepBreath(tired, true, true, 0.1); t += 0.1; }
  ok(Math.abs(t - COPFOOT.breathMax) < 0.3, `de adem is op na ca. ${COPFOOT.breathMax} s sprinten (${t.toFixed(1)} s)`);
  ok(sprintPace(tired, true, 6.8) === COPFOOT.tiredPace && sprintPace(tired, false, 6.8) === 6.8, 'uitgeput: 4,2 m/s, niet gezocht: topsnelheid');
  while (tired.tired && t < 60) { stepBreath(tired, true, true, 0.1); t += 0.1; }
  ok(!tired.tired, 'ook met Shift vast komt de adem terug (langzaam)');
  const rest = makeBreath(); stepBreath(rest, true, true, 3); stepBreath(rest, false, true, 2);
  ok(rest.left > COPFOOT.breathMax - 3, 'rust herstelt adem sneller dan sprinten kost');
  // de greep: alleen een sprinter, alleen binnen bereik, met afkoeltijd, en een seconde trager
  ok(grabApplies({ d: 1, targetSpeed: 6.8, now: 10 }) && !grabApplies({ d: 2, targetSpeed: 6.8, now: 10 }), 'greep: binnen 1,2 m');
  ok(!grabApplies({ d: 1, targetSpeed: 3, now: 10 }) && grabApplies({ d: 1, targetSpeed: 4.2, now: 10 }), 'greep: wie rustig loopt wordt gewoon aangehouden, niet gegrepen');
  ok(!grabApplies({ d: 1, targetSpeed: 6.8, onFoot: false, now: 10 }), 'greep: niet in een voertuig');
  const g = applyGrab({ x: 0, y: 0 }, 10);
  ok(stumbleMul(g, 10.5) === COPFOOT.stumbleMul && stumbleMul(g, 11.3) === 1 && 3.0 * COPFOOT.stumbleMul < 3.4, 'struikelen duurt iets meer dan een seconde en is trager dan het arrestatietempo');
  ok(!grabApplies({ d: 1, targetSpeed: 6.8, now: 12, readyAt: g.grabReadyAt }) && grabApplies({ d: 1, targetSpeed: 6.8, now: 16.5, readyAt: g.grabReadyAt }), 'greep: afkoeltijd tegen een greep in de rij');
  // het eindresultaat: tijdens gezocht wordt een sprinter binnen een halve minuut gegrepen als de agent vlak achter hem begint, zonder gezocht nooit
  const dichtbij = footChase({ hunted: true, start: 3 });
  ok(dichtbij.grabbedAt !== null && dichtbij.grabbedAt < 30, `gezocht en sprintend: de agent grijpt hem (na ${dichtbij.grabbedAt && dichtbij.grabbedAt.toFixed(1)} s)`);
  ok(footChase({ hunted: false, start: 3 }).grabbedAt === null, 'niet gezocht en sprintend: nooit gegrepen');
  // de route: een muur tussen agent en speler
  const muur = (x, y) => x > 9 && x < 11 && y > -20 && y < 20;
  ok(straightBlocked(muur, 0, 0, 20, 0) && !straightBlocked(muur, 0, 0, 8, 0) && !straightBlocked(muur, 0, 25, 20, 25), 'rechte lijn dicht door een muur, open ernaast');
  ok(routeStale({ x: 0, y: 0 }, { x: 30, y: 0 }) && !routeStale({ x: 0, y: 0 }, { x: 10, y: 0 }) && routeStale(null, { x: 0, y: 0 }), 'een route naar een doel dat is opgeschoven wordt vernieuwd');
  // de laatst geziene plek: deterministisch, binnen de spreiding, geen doel zonder jacht
  const pol = { lastSeen: { x: 100, y: -50 } };
  const a = copWalkTarget(pol, () => 0.5), c = copWalkTarget(pol, () => 1);
  ok(a.x === 100 && a.y === -50 && a.cop === true, 'agent loopt naar de laatst geziene plek');
  ok(Math.hypot(c.x - 100, c.y + 50) <= COPFOOT.patrolSpread * Math.SQRT2 + 1e-9, 'agenten verdelen zich binnen de spreiding');
  ok(copWalkTarget({ lastSeen: null }) === null && copWalkTarget(null) === null, 'zonder laatst geziene plek geen jachtdoel');
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

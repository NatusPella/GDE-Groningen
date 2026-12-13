// De vijf opdrachten van de loopbaan Lucht (game/js/heliwerk.js, heliplan.js werkPlan, golf 4 g4): elke stapsoort heeft een eigen plan en een eigen
// regel, een eigen teller, en de verhaalstappen houden hun volgorde en ids. Een gesimuleerde heli (de echte vliegfysica, vlakke kaart) vliegt elk plan
// met een gewone piloot: ringen, stilhangen met de neus naar het doel en landen op de H.
//   node scripts/heliwerk_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const H = await import('../game/js/heliflight.js');
const P = await import('../game/js/heliplan.js');
const W = await import('../game/js/heliwerk.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

// de varianten en hun regels
ok(W.WERK_IDS.length === 5 && ['ambulance', 'rondvlucht', 'luchtfoto', 'spandoek', 'proefvlucht'].every(W.isWerk), 'vijf varianten');
ok(!W.isWerk('ballonjacht') && !W.isWerk('constructor') && !W.isWerk(undefined), 'de Ballonjacht en rommel zijn geen werkvariant');
ok(new Set(W.WERK_IDS.map(W.werkStat)).size === 5 && W.WERK_IDS.every((id) => /^heliRuns_/.test(W.werkStat(id))), 'elke variant heeft een eigen teller');
ok(W.werkStat('ballonjacht') === null, 'de Ballonjacht blijft op heliRuns');
ok(W.WERK_IDS.every((id) => W.WERK[id].rule && W.WERK[id].doneText && W.WERK[id].failText && W.WERK[id].medals[0] < W.WERK[id].medals[1]), 'elke variant heeft een regel, teksten en medailles');
ok(W.WERK_IDS.every((id) => !/\b(the|and|you)\b/i.test(JSON.stringify(W.WERK[id]))), 'alleen Nederlands');
ok(W.WERK.ambulance.landScore === 2 * W.WERK.rondvlucht.landScore, 'bij de ambulancevlucht telt de landing dubbel');
ok(W.WERK.spandoek.maxSpeed === 14 && W.WERK.proefvlucht.zonderHints && W.WERK.rondvlucht.rustig, 'elke variant heeft zijn eigen regel');

// de verhaalstappen: volgorde en ids ongewijzigd, elke soort een eigen variant
const arc = await import('../game/js/storyarc_depth_city_air.js');
const stappen = arc.DIEPTE_BLOKKEN.L2;
ok(stappen.map((s) => s.id).join() === 'dlx-windwijzer,dlx-vliegles,dlx-ambulance,dlx-rondvluchten,dlx-luchtfoto,dlx-spandoek,dlx-eindvlucht,dlx-brevet', 'de stapvolgorde en de stap-ids van Lucht zijn gelijk gebleven');
const vars = Object.fromEntries(stappen.filter((s) => s.goal && s.goal.telling === 'vlucht').map((s) => [s.id, s.goal.variant || null]));
ok(vars['dlx-ambulance'] === 'ambulance' && vars['dlx-rondvluchten'] === 'rondvlucht' && vars['dlx-luchtfoto'] === 'luchtfoto' && vars['dlx-spandoek'] === 'spandoek' && vars['dlx-eindvlucht'] === 'proefvlucht', 'elke stapsoort heeft zijn eigen variant');
ok(vars['dlx-vliegles'] === null, 'de eerste vliegles blijft de gewone rit');
ok(new Set(Object.values(vars).filter(Boolean)).size === 5, 'geen twee stappen delen een variant');
ok(W.variantVanDoel({ telling: 'vlucht', variant: 'spandoek' }) === 'spandoek' && W.variantVanDoel({ telling: 'vlucht' }) === null && W.variantVanDoel({ telling: 'trein', variant: 'spandoek' }) === null, 'variantVanDoel');
const storySrc = readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
ok(/variantVanDoel\(st\.goal\)/.test(storySrc) && /getStat\(wv \? werkStat\(wv\) : 'heliRuns'\)/.test(storySrc), 'story.js telt per variant en laat een stap zonder variant alle ritten tellen');
const runSrc = readFileSync(new URL('../game/js/helirun.js', import.meta.url), 'utf8');
ok(/recordStat\(world, werkStat\(r\.variant\)\)/.test(runSrc) && /huidigeVariant\(\)/.test(runSrc), 'helirun.js telt per variant en start de variant van de stap');

// de pure regels: stilhangen, comfort, te snel
const leg = { x: 0, y: 0, z: 50, focus: { x: 100, y: 0 } };
const goed = { x: 5, y: 3, z: 52, vx: 1, vy: 0, angle: 0.1 };
ok(W.holdCheck(goed, leg).ok, 'stil, op hoogte, neus naar het doel: goed');
ok(!W.holdCheck({ ...goed, angle: 2 }, leg).ok && !W.holdCheck({ ...goed, vx: 9 }, leg).ok && !W.holdCheck({ ...goed, z: 80 }, leg).ok && !W.holdCheck({ ...goed, x: 60 }, leg).ok, 'elk deel telt: neus, snelheid, hoogte, plek');
{ const st = { catchP: 0 }; let t = 0; while (!W.holdStep(st, leg, goed, 0.1) && t < 10) t += 0.1;
  ok(t >= W.HOLD.need - 0.2 && t < W.HOLD.need + 0.3, 'de foto duurt zo lang als HOLD.need');
  const st2 = { catchP: 2 }; W.holdStep(st2, leg, { ...goed, vx: 9 }, 1); ok(st2.catchP < 2, 'buiten de zone zakt de balk'); }
{ const rustig = W.makeComfort(), ruw = W.makeComfort();
  for (let i = 0; i < 300; i++) { W.comfortStep(rustig, { vx: 20, vy: 0, vz: 0.5 }, 0.1); W.comfortStep(ruw, { vx: i % 2 ? 30 : 5, vy: 0, vz: 0 }, 0.1); }
  ok(W.comfortScore(rustig) === W.COMFORT_MAX && W.comfortScore(ruw) < W.COMFORT_MAX / 2, 'rustig vliegen geeft het volle comfort, rukken kost punten'); }
ok(W.tePasSnel({ maxSpeed: 14 }, { vx: 20, vy: 0 }) && !W.tePasSnel({ maxSpeed: 14 }, { vx: 10, vy: 0 }) && !W.tePasSnel({}, { vx: 99, vy: 0 }), 'tePasSnel');

// de plannen
const [ux, uy] = wgsToWorld(53.2217, 6.5755);
const pads = { umcg: { id: 'umcg', x: ux, y: uy, deck: 0, r: 7 } };
H.registerHelipad({ id: 'umcg', x: ux, y: uy, r: 7, z: 0, exit: false });
for (const id of W.WERK_IDS) {
  const plan = P.makePlan(id, pads);
  ok(plan.variant === id && plan.legs.length >= 2, id + ': een eigen plan');
  ok(plan.legs[plan.legs.length - 1].kind === 'pad' && plan.legs[plan.legs.length - 1].why === 'home', id + ': eindigt met de landing op de H');
  ok(plan.legs.filter((l) => l.kind === 'rings').length <= 1, id + ': hooguit één ringenleg (helirun bouwt er één)');
  ok(plan.legs.every((l) => l.kind !== 'cruise' && l.kind !== 'catch'), id + ': geen ballon, geen cruise');
}
const kinds = (id) => P.makePlan(id, pads).legs.map((l) => l.kind).join();
ok(new Set(W.WERK_IDS.map(kinds)).size >= 3 && new Set(W.WERK_IDS.map((id) => JSON.stringify(P.makePlan(id, pads)))).size === 5, 'de plannen verschillen van opbouw of regel: ' + W.WERK_IDS.map(kinds).join(' | '));
ok(P.makePlan('luchtfoto', pads).legs.filter((l) => l.kind === 'hold').length === 3, 'de luchtfoto heeft drie foto-plekken');
ok(P.makePlan('spandoek', pads).legs[0].maxSpeed === 14 && P.makePlan('spandoek', pads).legs[0].rings.every((q) => q.z <= 30), 'het spandoek is laag en traag');
ok(P.makePlan('ballonjacht', pads).legs[0].kind === 'rings' && P.makePlan('ballonjacht', pads).legs[1].kind === 'catch', 'de gewone Ballonjacht is onveranderd');

// vliegen met de echte fysica
const map = { meta: { bounds: [-1e6, -1e6, 1e6, 1e6] }, buildingsNear: () => [], groundHeightAt: () => 0, waterNear: () => [], roadsNear: () => [], isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y] };
const DT = 1 / 30;
function vlieg(id, { snel = false } = {}) {
  const plan = P.makePlan(id, pads), st = P.newRunState(), keys = new Set();
  const w = { map, time: 0, vehicles: [], input: { isDown: (k) => keys.has(k), lookActive: () => false, mouse: { dx: 0, dy: 0 } }, addMessage: () => {}, particles: [], player: {} };
  const v = H.makeHeli(ux, uy, pads.umcg.deck + 1, 0);
  Object.assign(v, { onGround: false, rotor: 1, driver: 'player', groundZ: 0 });
  w.vehicles.push(v);
  const b = { x: 1e6, y: 1e6, z: 0, phase: 'ground' };
  const ev = [];
  let t = 0;
  while (t < 600 && st.leg < plan.legs.length && !v.wrecked) {
    const leg = plan.legs[st.leg];
    const tgt = P.legTarget(plan, st, b, pads, v);
    keys.clear();
    if (leg.kind === 'hold') {
      const d = Math.hypot(tgt.x - v.x, tgt.y - v.y);
      if (d > 40) for (const k of P.pilotKeys(v, tgt, 'catch')) keys.add(k);
      else {
        const sp = Math.hypot(v.vx || 0, v.vy || 0);
        if (sp > 1.5) keys.add('s');
        else if (d > 8) { const e = Math.atan2(tgt.y - v.y, tgt.x - v.x) - v.angle; if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) < 0.5) keys.add('w'); }
        const f = leg.focus || tgt, fe = Math.atan2(Math.sin(Math.atan2(f.y - v.y, f.x - v.x) - v.angle), Math.cos(Math.atan2(f.y - v.y, f.x - v.x) - v.angle));
        if (Math.abs(fe) > 0.15) keys.add(fe > 0 ? 'd' : 'a');
        if (tgt.z - v.z > 2) keys.add(' '); else if (tgt.z - v.z < -2) keys.add('control');
      }
    } else for (const k of P.pilotKeys(v, tgt, P.legMode(leg))) keys.add(k);
    if (snel && leg.kind === 'rings') keys.add('shift');
    H.flyHeli(v, DT, w);
    P.assist(v, keys, tgt, DT, P.legMode(leg), b);
    for (const e of P.advance(plan, st, v, b, DT)) ev.push(e[0]);
    t += DT;
  }
  return { done: st.leg >= plan.legs.length, t, st, ev, v };
}
for (const id of W.WERK_IDS) {
  const r = vlieg(id);
  ok(r.done && !r.v.wrecked, `${id}: een gewone piloot haalt het plan (${r.t.toFixed(0)} s, ringen ${r.st.ringsHit}/${r.st.ringsHit + r.st.ringsMissed}, ${r.ev.filter((e) => e === 'photo').length} foto's)`);
  const limiet = W.WERK[id].timeLimit;
  ok(!limiet || r.t < limiet, `${id}: binnen de tijd (${r.t.toFixed(0)} s van ${limiet})`);
}
ok(vlieg('luchtfoto').ev.filter((e) => e === 'photo').length === 3, 'drie foto\'s op de luchtfoto');
ok(vlieg('ambulance').ev.includes('photo'), 'de ambulancevlucht heeft zijn hijsmoment');
{ const snel = vlieg('spandoek', { snel: true }); ok(snel.ev.includes('snel'), 'vol gas door de spandoekstrook geeft "te snel" (ringen tellen niet)'); }
console.log(`heliwerk_test: ${n} controles ok`);

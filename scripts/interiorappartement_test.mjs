// Appartementen en verdiepingen (#1556, #1150; eigenaar 19-12: "in flats met appartementen kun je met trappen en een lift op en neer; en kun je
// elk appartement in"). Getest, zonder GPU en zonder Electron:
//   1  elke voordeur in de flatgang leidt naar een woning (interiorflat.js apartmentPlan): minstens 200 appartementen, 40 tot 110 m2 naar
//      het pand, met de kamerplanner (woonkamer, keuken, slaapkamer, badkamer bij genoeg ruimte), bewoners of leeg, deterministisch per
//      pand, verdieping en deurnummer (Samen spelen), en loopbaar met vrije deuren (interioraudit.js, vanaf de voordeur);
//   2  de toegang (aptAccess): eigen woning, opdracht/verhaal/Alle deuren open altijd; anders aanbellen, overdag laat een bewoner je vaak
//      binnen, 's nachts en in een leeg appartement niet;
//   3  alle verdiepingen onderling bereikbaar, met de lift en ook met de trap (op en af); liftlanding en trapaanloop vrij;
//   4  het pad van het spel (interiors.js): de lift omhoog, aanbellen/naar binnen, in het appartement op de hoogte van de verdieping,
//      één ruimte tegelijk in de scene, terug naar de gang voor dezelfde deur; de kamercode voor Samen spelen (multiplayerroom.js);
//   3b kantoren en publieke gebouwen van 2 tot 10 lagen: een etage (2) of een kern met lift en trap (3+), elke verdieping bereikbaar en loopbaar;
//   5  bouwtijd per verdieping en per appartement in plakken onder 8 ms (eis 2), hooguit twee interieurs tegelijk (MAX_LIVE).
// Draai: node scripts/interiorappartement_test.mjs [--verbose]
import './node3d.mjs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    if (url.endsWith('/game/js/scene3d.js')) {
      const r = next(url, ctx);
      return { ...r, source: String(r.source) + '\nexport function __setScene(s) { scene = s; }\n', shortCircuit: true };
    }
    return next(url, ctx);
  },
});
const THREE = await import('three');
const sc = await import('../game/js/scene3d.js');
const scene = new THREE.Scene();
sc.__setScene(scene);
const I = await import('../game/js/interiors.js');
const F = await import('../game/js/interiorflat.js');
const A = await import('../game/js/interioraudit.js');
const B3 = await import('../game/js/interiorbuild3d.js');
const R = await import('../game/js/multiplayerroom.js');
const ACC = await import('../game/js/interioraccess.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { toWorld } = await import('../game/js/interiorframe.js');
const { sliceFrame } = await import('../game/js/workers/mainslices.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');
const { INTERIOR_BUDGET } = await import('../game/js/interiorcensus.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const verbose = process.argv.includes('--verbose');
const show = (list) => list.slice(0, 3).map((b) => `${b.rule}: ${b.what}`).join('; ');
// (de kleinste van drie metingen: een drukke machine, GC en andere processen, zoals interior_perf_budget_test)
const best3 = (mk) => { let m = Infinity, g = null; for (let k = 0; k < 3; k++) { const [ms, v] = maxUnit(mk()); if (g) g.geometry.dispose(); g = v; m = Math.min(m, ms); } return [m, g]; };
const maxUnit = (it) => { let mx = 0, t = performance.now(), r; while (!(r = it.next()).done) { const now = performance.now(); mx = Math.max(mx, now - t); t = now; } return [Math.max(mx, performance.now() - t), r.value]; };

// --- de complexen: 2 tot 14 lagen, klein tot groot ------------------------------------------------------------------------------------
const rnd = mulberry32(20261219);
const flats = [];
for (let i = 0; i < 260 && flats.length < 70; i++) {
  const w = 6 + rnd() * 16, d = 8 + rnd() * 16, lagen = 2 + Math.floor(rnd() * 13);
  const { b } = building('woning', 'appartement', w, d, rnd);
  b.gid = 90000 + i; b.lv = lagen; b.type = 'apartments';
  const plan = planInterior(b);
  if (!plan.ok || plan.sub !== 'appartement') continue;
  if (lagen >= F.FLAT_MIN_LAGEN && plan.flatFloors > 1) flats.push({ b, plan, lagen });
}
ok(flats.length >= 40, 'genoeg flats van drie lagen en meer', String(flats.length));
ok(flats.some((f) => f.plan.flatFloors >= 10), 'ook flats van tien verdiepingen en meer');

// --- 1. de appartementen ---------------------------------------------------------------------------------------------------------
let apts = 0, empty = 0, withRooms = 0, aptUnit = 0, floorUnit = 0;
const areas = [];
for (const { plan } of flats) {
  for (let f = 1; f < plan.flatFloors; f++) {
    const fp = F.flatFloorPlan(plan, f, plan.flatFloors);
    if (!fp) continue;
    const doors = fp.layout.flat.doors;
    if (f <= 2) { const [ms, g] = best3(() => B3.buildInteriorGeometrySteps(fp, 0, { x: 0, y: 0 }, { sliceMs: 2 })); floorUnit = Math.max(floorUnit, ms); g.geometry.dispose(); }
    for (const d of doors) {
      const ap = F.apartmentPlan(plan, f, d, doors.length);
      ok(!!ap, `flat ${plan.seed} verdieping ${f} deur ${d.number}: er is een woning achter de deur`);
      if (!ap) continue;
      apts++;
      const L = ap.layout, H = plan.hall;
      areas.push(L.apt.area);
      ok(L.apt.area >= Math.min(F.APT_AREA.min, Math.floor((H.u1 - H.u0) * (H.v1 - H.v0))) - 1 && L.apt.area <= F.APT_AREA.max + 1, `appartement ${d.number}: 40 tot 110 m2 (of het hele pand)`, String(L.apt.area));
      ok(ap.hall.u0 >= H.u0 - 1e-6 && ap.hall.u1 <= H.u1 + 1e-6 && ap.hall.v1 <= H.v1 + 1e-6, `appartement ${d.number}: binnen de voetafdruk van het pand`);
      if (L.apt.empty) { empty++; ok(L.npc.length === 0, 'een leeg appartement heeft geen bewoners'); }
      if (['woonkamer', 'keuken', 'slaapkamer'].every((id) => L.rooms.some((r) => r.id === id))) withRooms++;
      ok(L.use.some((u) => u.id === 'gang' && u.number === d.number), `appartement ${d.number}: een plek om terug naar de gang te gaan`);
      ok(ap.door.w === 0 && ap.flatFloor === f && ap.flatApt === d.number, `appartement ${d.number}: geen deur in de gevel, op zijn verdieping`);
      const a = A.auditLayout(L, { startAt: { u: 0, v: ap.hall.v0 + 0.6 } });
      ok(!a.bad.length, `appartement ${d.number} (flat ${plan.seed}): loopbaar, deuren vrij`, show(a.bad));
      if (apts <= 3 || apts % 25 === 0) {
        ok(JSON.stringify(F.apartmentPlan(plan, f, d, doors.length).layout) === JSON.stringify(L), 'hetzelfde appartement bij hetzelfde pand (Samen spelen)');
        const [ms, g] = best3(() => B3.buildInteriorGeometrySteps(ap, 0, { x: 0, y: 0 }, { sliceMs: 2 }));
        aptUnit = Math.max(aptUnit, ms);
        ok(g.triangles <= B3.MAX_TRIANGLES && g.geometry.groups.length <= 3, `appartement ${d.number}: binnen het budget van een interieur`, String(g.triangles));
        g.geometry.dispose();
      }
    }
  }
}
areas.sort((a, b) => a - b);
ok(apts >= 200, 'minstens 200 appartementen', String(apts));
ok(withRooms >= apts * 0.5, 'de meeste appartementen hebben woonkamer, keuken en slaapkamer', `${withRooms} van ${apts}`);
ok(empty > 0 && empty < apts * 0.3, 'een paar appartementen staan leeg', `${empty} van ${apts}`);
ok(aptUnit <= INTERIOR_BUDGET.frameUnitMs && floorUnit <= INTERIOR_BUDGET.frameUnitMs, `bouwen in plakken onder ${INTERIOR_BUDGET.frameUnitMs} ms (eis 2)`, `appartement ${aptUnit.toFixed(1)} ms, verdieping ${floorUnit.toFixed(1)} ms`);

// --- 2. de toegang --------------------------------------------------------------------------------------------------------------
{
  ok(F.aptAccess(1, 2, 201, 3, { own: true }).open && F.aptAccess(1, 2, 201, 3, { always: true }).open, 'een eigen woning en Alle deuren open/opdracht/verhaal: altijd open');
  let open = 0, shut = 0, night = 0;
  for (let s = 0; s < 400; s++) {
    const before = F.aptAccess(s, 1, 101, 14);
    ok(!before.open, 'zonder aanbellen gaat een vreemde deur niet open');
    const r = F.aptAccess(s, 1, 101, 14, { asked: true });
    if (r.open) open++; else shut++;
    if (F.aptAccess(s, 1, 101, 3, { asked: true }).open) night++;
    ok(JSON.stringify(F.aptAccess(s, 1, 101, 14, { asked: true })) === JSON.stringify(r), 'de toegang is vast per deur en uur (Samen spelen)');
  }
  ok(open > 100 && shut > 50, 'overdag laat een bewoner je vaak binnen, niet altijd', `${open} open, ${shut} dicht`);
  ok(night === 0, 'midden in de nacht doet niemand open');
  for (const why of ['binnen', 'leeg', 'nacht', 'nee']) ok(typeof F.ACCESS_LINES[why] === 'string' && F.ACCESS_LINES[why].length > 10, `een zin bij ${why}`);
  ok(ACC.homeAlwaysOpenReason(null) === null, 'zonder instelling, opdracht of verhaal geen vrije toegang');
  ACC.setAllDoorsSource(() => true);
  ok(ACC.homeAlwaysOpenReason({ gid: 1 }) === 'instelling', 'Alle deuren open zet woningen open');
  ACC.setAllDoorsSource(() => false);
}

// --- 3. alle verdiepingen onderling bereikbaar, met de lift en met de trap ----------------------------------------------------------
{
  let checked = 0;
  for (const { plan } of flats) {
    const N = plan.flatFloors, spotsOf = (f) => (f === 0 ? plan.layout.use : (F.flatFloorPlan(plan, f, N) || { layout: { use: [] } }).layout.use);
    const reach = (useLift) => {
      const seen = new Set([0]), q = [0];
      while (q.length) {
        const f = q.pop(), ids = new Set(spotsOf(f).map((u) => u.id)), next = [];
        if (useLift && ids.has('lift')) next.push(F.liftTarget(f, N));
        if (!useLift && ids.has('trap')) next.push(F.stairTarget(f));
        if (!useLift && ids.has('trapop')) next.push(f + 1);
        for (const t of next) if (t < N && !seen.has(t)) { seen.add(t); q.push(t); }
      }
      return seen.size;
    };
    ok(reach(true) === N, `flat ${plan.seed}: elke verdieping met de lift`, `${reach(true)} van ${N}`);
    ok(reach(false) === N, `flat ${plan.seed}: elke verdieping met de trap`, `${reach(false)} van ${N}`);
    // en terug naar beneden met de trap
    for (let f = 1; f < N; f++) ok(spotsOf(f).some((u) => u.id === 'trap'), `flat ${plan.seed} verdieping ${f}: de trap naar beneden`);
    const a = A.auditLayout(plan.layout, {});
    ok(!a.bad.some((b) => b.rule === 'trap'), `flat ${plan.seed}: de liftlanding in de portiek is vrij`, show(a.bad));
    checked++;
  }
  ok(checked >= 40, 'genoeg flats op bereikbaarheid getest', String(checked));
}

// --- 3b. kantoren en publieke gebouwen van 2 tot 10 lagen (eigenaar 19-12: "gebouwen met meer verdiepingen kun je ook in") ---------------
// twee lagen: de etage met de trap (interiorupper.js); drie en meer: een kern met lift en trappenhuis op elke verdieping (interiorflat.js coreFloorPlan)
let coreBuildings = 0, coreFloors = 0, coreUnit = 0, twoLevel = 0;
{
  const rc = mulberry32(1219);
  const KS = [['kantoor', null], ['publiek', 'gemeente'], ['publiek', 'school'], ['publiek', 'ziekenhuis'], ['publiek', 'hotel']];
  let gid = 910000;
  for (const [kind, sub] of KS) for (let i = 0; i < 24; i++) {
    const c = building(kind, sub, 9 + rc() * 16, 10 + rc() * 14, rc);
    const lagen = 2 + (i % 9);
    c.b.gid = gid++; c.b.lv = lagen; c.b.levels = lagen;
    const plan = planInterior(c.b, { spot: c.spot });
    if (!plan.ok) continue;
    if (lagen === 2) { if (plan.levels === 2) twoLevel++; ok(!plan.core, `${kind}/${sub} ${plan.seed}: twee lagen is een etage, geen kern`); continue; }
    if (!plan.core) continue;
    coreBuildings++;
    const N = plan.flatFloors;
    ok(N === Math.min(F.FLAT_MAX_FLOORS, lagen), `${kind}/${sub} ${plan.seed}: zoveel verdiepingen als lagen`, `${N} van ${lagen}`);
    const plans = [plan];
    for (let f = 1; f < N; f++) plans.push(F.flatFloorPlan(plan, f, N));
    ok(plans.every(Boolean), `${kind}/${sub} ${plan.seed}: elke verdieping heeft een indeling`);
    if (!plans.every(Boolean)) continue;
    const ids = (f) => new Set(plans[f].layout.use.map((u) => u.id));
    const reach = (useLift) => {
      const seen = new Set([0]), q = [0];
      while (q.length) {
        const f = q.pop(), s = ids(f), next = [];
        if (useLift && s.has('lift')) next.push(F.liftTarget(f, N));
        if (!useLift && s.has('trap')) next.push(F.stairTarget(f));
        if (!useLift && s.has('trapop')) next.push(f + 1);
        for (const t of next) if (t < N && !seen.has(t)) { seen.add(t); q.push(t); }
      }
      return seen.size;
    };
    ok(reach(true) === N && reach(false) === N, `${kind}/${sub} ${plan.seed}: elke verdieping met de lift en met de trap`, `${reach(true)}/${reach(false)} van ${N}`);
    // de kern staat op elke verdieping op dezelfde plek (de schacht loopt recht door)
    const liftAt = (f) => plans[f].layout.items.find((it) => it.tag === 'lift');
    ok(plans.every((_, f) => liftAt(f) && Math.abs(liftAt(f).u - liftAt(0).u) < 1e-6 && Math.abs(liftAt(f).v - liftAt(0).v) < 1e-6), `${kind}/${sub} ${plan.seed}: de lift staat op elke verdieping recht boven elkaar`);
    for (let f = 1; f < N; f++) {
      const L = plans[f].layout, lift = L.use.find((u) => u.id === 'lift');
      const a = A.auditLayout(L, { wins: [], startAt: { u: lift.u, v: lift.v } });
      ok(!a.bad.length, `${kind}/${sub} ${plan.seed} verdieping ${f}: loopbaar vanaf de lift, landing en trap vrij`, show(a.bad));
      ok(['trap', 'lift'].every((id) => L.use.some((u) => u.id === id)) && (f + 1 >= N || L.use.some((u) => u.id === 'trapop')), `${kind}/${sub} ${plan.seed} verdieping ${f}: lift en trap op en af`);
      coreFloors++;
    }
    // deterministisch: dezelfde verdieping bij elke speler
    if (N > 2) ok(JSON.stringify(F.flatFloorPlan(plan, 2, N).layout.items) === JSON.stringify(plans[2].layout.items), `${kind}/${sub} ${plan.seed}: de verdieping is vast`);
    // bouwen in plakken (eis 2), een op de vier panden
    if (coreBuildings % 4 === 1) {
      const fp = plans[Math.min(N - 1, 1 + (coreBuildings % (N - 1)))];
      const [ms, g] = best3(() => B3.buildInteriorGeometrySteps(fp, 0, { x: 0, y: 0 }, { sliceMs: 2 }));
      coreUnit = Math.max(coreUnit, ms);
      ok(g && g.triangles <= B3.MAX_TRIANGLES, `${kind}/${sub} ${plan.seed}: een verdieping blijft onder het driehoekbudget`, String(g && g.triangles));
      if (g) g.geometry.dispose();
    }
  }
  ok(coreBuildings >= 60, 'genoeg kantoren en publieke gebouwen van 3 tot 10 lagen', String(coreBuildings));
  ok(coreFloors >= 300, 'genoeg verdiepingen getest', String(coreFloors));
  ok(twoLevel >= 5, 'gebouwen van twee lagen hebben een etage', String(twoLevel));
  ok(coreUnit < 8, 'een verdieping van een kantoor bouwen in plakken onder 8 ms (eis 2)', `${coreUnit.toFixed(1)} ms`);
}

// --- 4. het pad van het spel ------------------------------------------------------------------------------------------------------
const player = { x: 0, y: -3, z: 0, gz: 0, vz: 0, angle: 0, inVehicle: null, swimming: false, dead: false };
let near = [];
let pressed = false;
const w = {
  player, players: [player], clock: 12, audioEvents: [], messages: [], addMessage(t) { this.messages.push(t); },
  input: { wasPressed: (k) => pressed && k === 'e', consume() { pressed = false; } },
  map: { buildingsNear: () => near, groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }) }, insideExternal: false,
};
I.initInteriors(w);
const base = scene.children.length;
const press = () => { pressed = true; const t0 = performance.now(); const r = I.tryInteriorInteract(w); return [r, performance.now() - t0]; };
const standAt = (id, pick = null) => {
  const ls = I.liveInteriorList()[0], s = ls.plan.layout.use.find((u) => u.id === id && (!pick || pick(u)));
  if (!s) return null;
  const [x, y] = toWorld(ls.plan.frame, s.u, s.v); player.x = x; player.y = y;
  for (let k = 0; k < 2; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
  return s;
};
const ms = [];
let entered = 0;
for (const c of flats.slice(0, 5)) {
  near = [c.b];
  player.x = c.b.entrance.c; player.y = -2; player.gz = 0; player.z = 0;
  I.holdInterior(w, c.b); I.releaseSceneInterior(c.b);
  standAt('lift');
  press(); press(); // het liftpaneel openen, dan rijden
  const ls1 = I.liveInteriorList()[0];
  ok(ls1 && ls1.flatFloor === 1, 'met de lift naar de eerste verdieping');
  for (let k = 0; k < 2; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
  ok(player.interiorRoom === R.roomCode(1, 0), 'Samen spelen: de kamercode is die van de gang op verdieping 1', String(player.interiorRoom));
  // eerst zonder toegang: aanbellen; daarna met Alle deuren open naar binnen
  const bell = standAt('aanbellen');
  ACC.setAllDoorsSource(() => true);
  const [r, t] = press();
  ms.push(t);
  const ls2 = I.liveInteriorList();
  ok(r && ls2.length === 1 && ls2[0].plan.flatApt === bell.number, `naar binnen bij ${bell.number}`, `${r} ${ls2.length} ${ls2[0] && ls2[0].plan.flatApt}`);
  ok(scene.children.length === base + 1, 'één ruimte tegelijk in de scene', String(scene.children.length - base));
  ok(Math.abs(player.gz - c.plan.floorH) < 1e-6, 'in het appartement op de hoogte van de verdieping', String(player.gz));
  for (let k = 0; k < 2; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
  ok(I.insideInterior() && player.interiorRoom === R.roomCode(1, bell.number), 'binnen, met de kamercode van het appartement', String(player.interiorRoom));
  ok(new RegExp(String(bell.number)).test(w.interiorFloorLabel || ''), 'de HUD noemt het appartement', w.interiorFloorLabel);
  entered++;
  standAt('gang');
  const [r2, t2] = press();
  ms.push(t2);
  const ls3 = I.liveInteriorList()[0];
  ok(r2 && ls3 && ls3.flatFloor === 1 && !ls3.plan.flatApt, 'terug in de gang');
  const back = ls3.plan.layout.use.find((u) => u.id === 'aanbellen' && u.number === bell.number), [bx, by] = toWorld(ls3.plan.frame, back.u, back.v);
  ok(Math.hypot(player.x - bx, player.y - by) < 0.3, 'voor dezelfde voordeur');
  ACC.setAllDoorsSource(() => false);
  I.initInteriors(w);
  ok(scene.children.length === base, 'na het weggooien staat er niets meer in de scene');
}
ok(entered >= 5, 'vijf keer een appartement in en uit', String(entered));
ok(I.MAX_LIVE <= 2, 'hooguit twee interieurs tegelijk (MAX_LIVE)', String(I.MAX_LIVE));
const sorted = ms.slice(2).sort((a, b) => a - b), med = sorted[sorted.length >> 1] || 0;
ok(med <= 8, 'in of uit een appartement kost (mediaan) hooguit 8 ms', med.toFixed(1));

// --- 5. de kamercode ---------------------------------------------------------------------------------------------------------------
ok(R.roomCode(0, 0) === R.ROOM_NONE && R.roomCode(3, 0) !== R.roomCode(3, 305) && R.roomFloor(R.roomCode(12, 1207)) === 12 && R.roomApt(R.roomCode(12, 1207)) === 7, 'de kamercode: verdieping en appartement in twee bytes');
ok(R.roomCode(63, 9999) <= 0xffff && R.sameRoom(R.roomCode(2, 201), R.roomCode(2, 201)) && !R.sameRoom(R.roomCode(2, 201), R.roomCode(2, 0)), 'twee bytes; dezelfde ruimte ziet elkaar, een andere niet');

if (verbose) console.log(`${flats.length} flats, ${apts} appartementen (${empty} leeg, ${withRooms} met woonkamer, keuken en slaapkamer), m2 min ${areas[0]} mediaan ${areas[areas.length >> 1]} max ${areas[areas.length - 1]}, plak appartement ${aptUnit.toFixed(1)} ms, verdieping ${floorUnit.toFixed(1)} ms; ${coreBuildings} kantoren/publieke gebouwen met ${coreFloors} verdiepingen (plak ${coreUnit.toFixed(1)} ms), ${twoLevel} met een etage; in/uit mediaan ${med.toFixed(1)} ms`);
console.log(bad ? `interiorappartement_test: ${bad} van ${n} mislukt` : `interiorappartement_test: ${n} controles ok (${flats.length} flats, ${apts} appartementen, ${entered} keer in en uit)`);
process.exit(bad ? 1 : 0);

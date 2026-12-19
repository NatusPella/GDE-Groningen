// Interieurs: de harde prestatie-eisen (docs/INTERIEUR-PERFORMANCE.md) op een parametrische steekproef van alle soorten en varianten
// van de planner (minstens 200 interieurs), zonder GPU en zonder Electron:
//  eis 1  het plannen raakt het pand niet (niets per gebouw opgeslagen) en na het weggooien staat er niets meer in de scene
//  eis 2  plannen en bouwen gaan in plakken: geen plak boven 8 ms (de kleinste van drie metingen, tegen ruis van een drukke machine)
//  eis 3  per interieur hooguit 40 meshes, 120 knopen, 25 draw calls, 6 materialen en 6 programmavarianten, allemaal uit de gedeelde,
//         voorgecompileerde pool (nul nieuwe), 2 lichten; wat stilstaat zonder matrixAutoUpdate
//  eis 5  hooguit zes mensen per interieur
//  eis 6  hooguit twee interieurs tegelijk; na tien bouw-en-weggooirondes groeit de heap niet meer dan 12 MB
//  eis 9  de tellers van __scene3d.interiors() (interiorcensus.js)
// Draai: node scripts/interior_perf_budget_test.mjs [--verbose]   (vraagt de gevendorde three.js, zoals de andere interieurtests)
import './node3d.mjs';
import v8 from 'node:v8';
import vm from 'node:vm';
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
const B3 = await import('../game/js/interiorbuild3d.js');
const { planInteriorSteps, planInterior } = await import('../game/js/interiorrules.js');
const { KIND_IDS, KINDS } = await import('../game/js/interiorkinds.js');
const { INTERIOR_BUDGET, interiorCensusOf, interiorCensus } = await import('../game/js/interiorcensus.js');
const { sliceFrame } = await import('../game/js/workers/mainslices.js');
const { building, subsFor } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

const verbose = process.argv.includes('--verbose');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const UNIT_MS = INTERIOR_BUDGET.frameUnitMs;
const SLICE = I.BUILD_SLICE_MS;

ok(I.MAX_LIVE <= 2, 'hooguit twee interieurs tegelijk (eis 6)', String(I.MAX_LIVE));
ok(I.MAX_NPC <= 6, 'hooguit zes mensen per interieur (eis 5)', String(I.MAX_NPC));
ok(SLICE <= 4, 'een bouwplak is hooguit 4 ms werk (eis 2)', String(SLICE));

// the longest unit of a generator, and its result
function maxUnit(it) {
  let mx = 0, t = performance.now(), r;
  while (!(r = it.next()).done) { const now = performance.now(); mx = Math.max(mx, now - t); t = now; }
  return [Math.max(mx, performance.now() - t), r.value];
}
// the smallest of three measurements, and of five more when that is still over the limit (a busy machine: GC and other processes)
const best3 = (fn) => { let m = Infinity, v; for (let k = 0; k < 8 && (k < 3 || m > UNIT_MS); k++) { const [ms, val] = fn(); if (ms < m) m = ms; v = val; } return [m, v]; };

// --- 1. de steekproef: elke soort en variant, zes maten van klein tot groot -------------------------------------------------------------
const rnd = mulberry32(20261219);
const cases = [];
for (const kind of KIND_IDS) for (const sub of subsFor(kind)) for (let i = 0; i < 6; i++) {
  const K = KINDS[kind];
  const f = i / 5; // van de kleinste hal tot ca. 14 bij 16 m erboven
  const w = K.minW + 0.6 + f * 14 + rnd() * 1.5, d = K.minD + 0.6 + f * 16 + rnd() * 1.5;
  const c = { kind, sub, ...building(kind, sub, w, d, rnd), w, d };
  if (kind === 'woning' && !sub && i % 2) { c.b.entrance = { ...c.b.entrance, floors: 1 }; c.b.year = 1890 + i * 25; } // a home on one floor: the room planner (interiorrooms.js)
  cases.push(c);
}
ok(cases.length >= 200, 'de steekproef heeft minstens 200 interieurs', String(cases.length));

const perType = {};
let planned = 0, roomsPlans = 0;
for (const c of cases) {
  const before = JSON.stringify(c.b);
  const [planMs, plan] = best3(() => maxUnit(planInteriorSteps(c.b, { spot: c.spot })));
  ok(JSON.stringify(c.b) === before, `${c.kind}/${c.sub}: plannen schrijft niets in het pand (eis 1: niets per gebouw opgeslagen)`);
  if (!plan.ok) continue;
  planned++;
  if (plan.layout.rooms.some((r) => r.id === 'badkamer')) roomsPlans++;
  ok(JSON.stringify(planInterior(c.b, { spot: c.spot }).layout.items) === JSON.stringify(plan.layout.items), `${c.kind}/${c.sub}: in plakken plannen geeft hetzelfde plan als in een keer (Samen spelen: deterministisch)`);
  const [geoMs, g] = best3(() => maxUnit(B3.buildInteriorGeometrySteps(plan, 0, { x: 0, y: 0 }, { sliceMs: SLICE })));
  const t0 = performance.now(); const whole = B3.buildInteriorGeometry(plan, 0, { x: 0, y: 0 }); const wholeMs = performance.now() - t0;
  ok(whole.triangles === g.triangles, `${c.kind}/${c.sub}: in plakken bouwen geeft dezelfde geometrie`, `${whole.triangles} vs ${g.triangles}`);
  whole.geometry.dispose(); g.geometry.dispose();
  ok(planMs <= UNIT_MS, `${c.kind}/${c.sub} ${c.w.toFixed(0)}x${c.d.toFixed(0)}: geen planplak boven ${UNIT_MS} ms (eis 2)`, planMs.toFixed(1));
  ok(geoMs <= UNIT_MS, `${c.kind}/${c.sub} ${c.w.toFixed(0)}x${c.d.toFixed(0)}: geen bouwplak boven ${UNIT_MS} ms (eis 2)`, geoMs.toFixed(1));
  const key = c.sub ? `${c.kind}/${c.sub}` : c.kind;
  const r = perType[key] || (perType[key] = { n: 0, planUnit: 0, geoUnit: 0, geoAll: 0, tri: 0 });
  r.n++; r.planUnit = Math.max(r.planUnit, planMs); r.geoUnit = Math.max(r.geoUnit, geoMs); r.geoAll = Math.max(r.geoAll, wholeMs); r.tri = Math.max(r.tri, g.triangles);
}
ok(planned >= 200, 'minstens 200 interieurs van de steekproef zijn gepland', String(planned));
ok(roomsPlans >= 2, 'de steekproef heeft woningen met kamers uit de kamerplanner (gang, badkamer)', String(roomsPlans));

// --- 1b. minstens 200 per soort (opdracht coördinator 19-12): plannen en bouwen in plakken onder de grens, ook met de achterkamers van winkels
// en horeca (magazijn, personeelsruimte, keuken, toiletten) en de kleinere schuren en garageboxen; de geometrie blijft één mesh met drie groepen
const PER_KIND = Number((process.argv.find((a) => a.startsWith('--per-soort=')) || '').split('=')[1]) || 200;
const perKind = {};
for (const kind of KIND_IDS) {
  const K = KINDS[kind], subs = subsFor(kind), r = perKind[kind] = { n: 0, ok: 0, planUnit: 0, geoUnit: 0, tri: 0, backRooms: 0 };
  for (let i = 0; i < PER_KIND; i++) {
    const sub = subs[i % subs.length], f = (i % 10) / 9;
    const w = K.minW - 0.6 + f * 12 + rnd() * 2, d = K.minD - 0.6 + f * 14 + rnd() * 2;
    const c = building(kind, sub, w, d, rnd);
    c.b.gid = 500000 + i;
    r.n++;
    let [planMs, plan] = maxUnit(planInteriorSteps(c.b, { spot: c.spot }));
    if (planMs > UNIT_MS) [planMs, plan] = best3(() => maxUnit(planInteriorSteps(c.b, { spot: c.spot })));
    if (!plan.ok) continue;
    r.ok++;
    if (plan.layout.rooms.some((q) => ['magazijn', 'personeel', 'toiletten', 'keuken', 'opslag'].includes(q.id))) r.backRooms++;
    let [geoMs, g] = maxUnit(B3.buildInteriorGeometrySteps(plan, 0, { x: 0, y: 0 }, { sliceMs: SLICE }));
    if (geoMs > UNIT_MS) { g.geometry.dispose(); [geoMs, g] = best3(() => maxUnit(B3.buildInteriorGeometrySteps(plan, 0, { x: 0, y: 0 }, { sliceMs: SLICE }))); }
    ok(planMs <= UNIT_MS, `${kind}/${sub} ${w.toFixed(0)}x${d.toFixed(0)}: geen planplak boven ${UNIT_MS} ms (200 per soort)`, planMs.toFixed(1));
    ok(geoMs <= UNIT_MS, `${kind}/${sub} ${w.toFixed(0)}x${d.toFixed(0)}: geen bouwplak boven ${UNIT_MS} ms (200 per soort)`, geoMs.toFixed(1));
    ok(g.geometry.groups.length <= 3, `${kind}/${sub}: een geometrie met hooguit drie groepen (drie draw calls)`, String(g.geometry.groups.length));
    r.planUnit = Math.max(r.planUnit, planMs); r.geoUnit = Math.max(r.geoUnit, geoMs); r.tri = Math.max(r.tri, g.triangles);
    g.geometry.dispose();
  }
  ok(r.ok >= Math.min(PER_KIND, 200) * 0.6, `${kind}: de meeste van de ${r.n} maten zijn te plannen`, `${r.ok} van ${r.n}`);
}
for (const kind of ['winkel', 'horeca']) ok(perKind[kind].backRooms >= 20, `${kind}: grotere panden hebben achterkamers (magazijn, personeel, keuken, toiletten)`, String(perKind[kind].backRooms));
if (verbose) for (const [k, r] of Object.entries(perKind)) console.log(`${k.padEnd(12)} ${r.ok}/${r.n} gepland, plan-plak max ${r.planUnit.toFixed(1)} ms, bouw-plak max ${r.geoUnit.toFixed(1)} ms, ${r.tri} driehoeken max, ${r.backRooms} met achterkamers`);

// --- 2. het echte bouwpad van het spel (interiors.js) en de tellers -------------------------------------------------------------------
const player = { x: 0, y: -3, z: 0, angle: 0, inVehicle: null, swimming: false, dead: false, gz: 0 };
let near = [];
const w = { player, players: [player], clock: 12, audioEvents: [], addMessage() {}, map: { buildingsNear: () => near, groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }) }, insideExternal: false };
I.initInteriors(w);
const base = scene.children.length;
const sharedMats = new Set();
let censused = 0;
for (const c of cases.filter((_, i) => i % 3 === 0)) {
  near = [c.b];
  const fr = c.b.entrance;
  player.x = fr.c; player.y = -2;
  const held = I.holdInterior(w, c.b);
  if (!held) continue;
  I.releaseSceneInterior(c.b);
  for (let k = 0; k < 3; k++) { I.updateInteriors(1 / 60, w); sliceFrame(); }
  const cen = interiorCensus();
  ok(cen.live.length >= 1 && cen.live.length <= I.MAX_LIVE, 'de tellers zien het levende interieur', String(cen.live.length));
  for (const row of cen.live) {
    censused++;
    const key = row.sub ? `${row.kind}/${row.sub}` : row.kind;
    for (const k of ['meshes', 'nodes', 'drawCalls', 'materials', 'programs', 'lights']) ok(row[k] <= INTERIOR_BUDGET[k], `${key}: ${k} binnen het budget (eis 3)`, `${row[k]} > ${INTERIOR_BUDGET[k]}`);
    const r = perType[key] || (perType[key] = { n: 0 });
    for (const k of ['meshes', 'nodes', 'drawCalls', 'materials', 'programs']) r[k] = Math.max(r[k] || 0, row[k]);
  }
  for (const g of I.liveInteriorList()) {
    ok(g.mesh.matrixAutoUpdate === false && g.group.matrixAutoUpdate === false, 'het interieur en zijn groep staan stil zonder matrixAutoUpdate (eis 3)');
    for (const m of [].concat(g.mesh.material)) sharedMats.add(m);
    let own = 0;
    g.group.traverse((o) => { if (o.userData.person) return; for (const m of [].concat(o.material || [])) if (!(m.userData && m.userData.shared)) own++; });
    ok(own === 0, 'elk materiaal van het interieur komt uit de gedeelde, voorgecompileerde pool (eis 3: geen nieuwe shadercompilatie)', String(own));
    ok(g.npcs.length <= I.MAX_NPC, 'hooguit zes mensen (eis 5)', String(g.npcs.length));
  }
  I.initInteriors(w); // alles weg, zoals bij weglopen
  ok(I.liveInteriors() === 0 && scene.children.length === base, 'na het weggooien staat er niets meer in de scene (eis 1, eis 6)', `${I.liveInteriors()} levend, ${scene.children.length - base} knopen over`);
  ok(c.b.walk == null, 'na het weggooien heeft het pand geen botsingsvorm meer (eis 5)');
}
ok(censused >= 40, 'minstens 40 interieurs via het echte bouwpad geteld', String(censused));
ok(sharedMats.size <= 3, 'alle interieurs delen dezelfde drie materialen (eis 3: gedeelde pools, geen nieuwe shadercompilatie)', String(sharedMats.size));

// --- 3. het bouwen in plakken via de framesnijder: niets in de scene tot de laatste plak ---------------------------------------------
{
  const c = cases.find((x) => x.kind === 'winkel' && x.sub === 'supermarkt' && x.w > 12);
  near = [c.b]; player.x = c.b.entrance.c; player.y = -6;
  I.initInteriors(w);
  let frames = 0, sawPartial = false;
  while (I.liveInteriors() === 0 && frames < 400) {
    I.updateInteriors(1 / 60, w);
    const st = I.interiorStats();
    if ((st.building || st.planning) && scene.children.length !== base) sawPartial = true;
    sliceFrame();
    frames++;
  }
  ok(I.liveInteriors() === 1, 'de framesnijder bouwt het interieur af', `${frames} frames`);
  ok(!sawPartial, 'zolang het plan of de bouw loopt staat er niets van het interieur in de scene (eis 1)');
  const row = interiorCensus().live[0];
  ok(row && row.buildFrames > 1 && row.maxUnitMs >= 0, 'de bouw liep over meer dan een plak en de tellers kennen de bouwtijd (eis 9)', JSON.stringify(row));
  I.initInteriors(w);
}

// --- 4. geheugen: tien rondes bouwen en weggooien, de heap blijft begrensd (eis 6) ----------------------------------------------------
{
  v8.setFlagsFromString('--expose-gc');
  const gc = vm.runInNewContext('gc');
  const pick = cases.filter((c) => c.kind === 'winkel' || c.kind === 'woning').slice(0, 10);
  const round = () => { for (const c of pick) { near = [c.b]; player.x = c.b.entrance.c; I.holdInterior(w, c.b); I.releaseSceneInterior(c.b); I.initInteriors(w); } };
  round(); gc(); gc();
  const h0 = process.memoryUsage().heapUsed;
  for (let k = 0; k < 10; k++) round();
  gc(); gc();
  const grow = (process.memoryUsage().heapUsed - h0) / 1048576;
  ok(grow < 12, 'tien rondes van tien interieurs bouwen en weggooien laten de heap hooguit 12 MB groeien', grow.toFixed(1) + ' MB');
  if (verbose) console.log('heapgroei na 100 interieurs:', grow.toFixed(2), 'MB');
}

// --- 5. de census-telling zelf ---------------------------------------------------------------------------------------------------------
{
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(), [B3.solidMaterial, B3.lampMaterial, B3.glassMaterial]);
  m.geometry.clearGroups(); m.geometry.addGroup(0, 12, 0); m.geometry.addGroup(12, 12, 1); m.geometry.addGroup(24, 12, 0);
  g.add(m);
  const person = new THREE.Group(); person.userData.person = true; person.add(new THREE.Mesh(new THREE.BoxGeometry(), B3.solidMaterial)); g.add(person);
  const c = interiorCensusOf(g);
  ok(c.meshes === 1 && c.drawCalls === 2 && c.materials === 2 && c.nodes === 2, 'de telling: twee gebruikte materiaalgroepen zijn twee draw calls, mensen tellen niet mee', JSON.stringify(c));
}

const rows = Object.entries(perType).sort(([a], [b]) => a.localeCompare(b));
if (verbose) for (const [k, r] of rows) console.log(k.padEnd(22), `plan-plak ${(r.planUnit ?? 0).toFixed(1)} ms, bouw-plak ${(r.geoUnit ?? 0).toFixed(1)} ms, bouw in een keer ${(r.geoAll ?? 0).toFixed(1)} ms, ${r.tri ?? '-'} driehoeken, ${r.meshes ?? '-'} meshes, ${r.nodes ?? '-'} knopen, ${r.drawCalls ?? '-'} draw calls, ${r.materials ?? '-'} materialen, ${r.programs ?? '-'} programma's`);
if (bad) { console.error(`interior_perf_budget_test: ${bad} van ${n} controles faalden`); process.exit(1); }
console.log(`interior_perf_budget_test: ${n} controles ok (${planned} interieurs gepland, ${Object.values(perKind).reduce((a, r) => a + r.ok, 0)} in de ronde van ${PER_KIND} per soort, ${censused} via het spel geteld)`);

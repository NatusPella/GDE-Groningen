// F3n (kwaliteitsronde 0.70, #1460): voertuigen met een eigen doel (aiOpts: goal, chase, cruise, route). Van #804 tot F3l gaf de
// spellus (main.js) elk voertuig { budget } mee en las de verkeers-AI v.aiOpts niet meer: vluchtauto's, de racer van M14, de colonne
// van M23 en de ambulances reden als gewoon verkeer. Sinds F3l rijden ze weer met hun doel. Deze simulatie op de echte kaart roept
// de echte AI aan zoals de spellus dat doet (updateTrafficAI met { budget }, daarna de gebouwbotsing en de voertuigbotsing), met de
// echte spawn van de missie, en kijkt per geval: komt hij bij zijn doel, rijdt hij niet door een gebouw of door het water, blijft hij
// niet hangen, en eindigt de stap (ook als de speler niets doet).
//   node scripts/aiopts_sim_test.mjs                       (zonder game/world met de provincie: SKIP)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/aiopts_sim_test.mjs [--verbose] [--alleen=m07,h18,m14,m23,amb]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';

const verbose = process.argv.includes('--verbose');
const alleen = (process.argv.find((a) => a.startsWith('--alleen=')) || '').slice(9).split(',').filter(Boolean);
let seed = 777;
const reseed = (s) => { seed = s >>> 0; };
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// --- puur (ook zonder wereld) ----------------------------------------------------------------------------------------------
{
  const TR = await import('../game/js/vehicle/traffic.js');
  const EM = await import('../game/js/emergency.js');
  const CR = await import('../game/js/convoyrules.js');
  const pad = [[0, 0], [100, 0], [100, 300]];
  const a = TR.viaAlong(pad, 10, 2, 50);
  assert.ok(Math.abs(a.x - 60) < 1e-6 && Math.abs(a.y) < 1e-6, 'tussendoel: 50 m verder langs de weg');
  const b = TR.viaAlong(pad, 90, 0, 50);
  assert.ok(Math.abs(b.x - 100) < 1e-6 && Math.abs(b.y - 40) < 1e-6, 'tussendoel: om de hoek verder');
  const c = TR.viaAlong(pad, 100, 290, 50);
  assert.deepEqual(c, { x: 100, y: 300 }, 'tussendoel: niet voorbij het eind');
  assert.equal(TR.viaAlong(null, 0, 0), null);
  assert.ok(EM.callArrived(20, 0) && !EM.callArrived(60, 0.5) && EM.callArrived(60, 3) && !EM.callArrived(EM.ARRIVE_NEAR_M + 5, 30), 'ambulance: er is, ook stilstaand vlakbij');
  assert.ok(6 * CR.CONVOY.spacing * CR.CONVOY.trailStep < CR.CONVOY.warnGap, 'colonne: de plek van de laatste ligt binnen de waarschuwing');
  console.log('ok   puur: tussendoel, aankomst ambulance, plek in de colonne');
}

const env = process.env.GDE_PREBUILT_WORLD;
const root = env ? pathToFileURL(env.replace(/[\/]*$/, '/')) : new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log('SKIP aiopts_sim_test: geen game/world met de provincie (zet GDE_PREBUILT_WORLD)');
  process.exit(0);
}
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const V = await import('../game/js/vehicle.js');
const U = await import('../game/js/util.js');
const { roadSpot } = await import('../game/js/missiontarget.js');
const M = await import('../game/js/missions.js');
const { buildDefsNaMuseum } = await import('../game/js/missions_defs.js');
const { buildNieuwDefs } = await import('../game/js/missions_nieuw.js');
const { buildAkte5Defs } = await import('../game/js/missions_akte5.js');
const C = await import('../game/js/convoy.js');
const { convoyPace } = await import('../game/js/botlogic.js');
const E = await import('../game/js/emergency.js');
const { carModel, applyFleetFlags } = await import('../game/js/trafficfleet.js');
const { identityModel } = await import('../game/js/vehicle_identity.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
let RG = null;
// het wegennet van de provincie (de GPS en de verre doelen van de AI), zoals main.js het laadt
{
  const zlib = await import('node:zlib');
  RG = await import('../game/js/roadgraph.js');
  const layer = T.index.layers.provincie.global;
  RG.setRoadNet(RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(Buffer.from(files[layer.roadsFile])).toString('utf8'))));
}
const drive = (x, y) => roadSpot(map, x, y, true);
const walk = (x, y) => roadSpot(map, x, y);

// de tegels rond een rij punten (en langs de lijnen ertussen) in het geheugen
async function laad(punten, r = 700) {
  const keys = new Set();
  const add = (x, y) => { for (let dx = -r; dx <= r; dx += 100) for (let dy = -r; dy <= r; dy += 100) { const [i, j] = G.tileIndexOf(x + dx, y + dy); const k = G.tileKey(i, j); if (T.index.tiles[k]) keys.add(k); } };
  for (let a = 0; a < punten.length; a++) {
    const p = punten[a], q = punten[a + 1];
    add(p[0], p[1]);
    if (q) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 300; s < L; s += 300) add(p[0] + (q[0] - p[0]) * s / L, p[1] + (q[1] - p[1]) * s / L); }
  }
  await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
}

function nieuweWereld(px, py) {
  const world = { map, vehicles: [], pedestrians: [], bullets: [], particles: [], time: 0, wanted: 0, addMessage() {}, stats: {}, props: [] };
  world.player = { x: px, y: py, angle: 0, radius: 0.35, inVehicle: null, state: 'idle' };
  return world;
}
// de speler in een auto: zijn auto rijdt met de AI (een speler die goed rijdt), of staat stil
function spelerInAuto(world, pv) {
  pv.driver = 'player';
  world.player.inVehicle = pv;
  world.vehicles.push(pv);
}
function rijSpeler(world, pv, dt, opts) {
  if (opts) V.updateTrafficAI(pv, dt, map, world, Math.random, opts);
  else pv.applyControls(dt, 0, 0, 1);
  V.resolveVehicleBuildingCollision(pv, map, dt);
  world.player.x = pv.x; world.player.y = pv.y; world.player.angle = pv.angle;
}
const inGebouw = (x, y) => map.buildingsNear(x, y, 1).some((b) => b.pts && U.pointInPolygon(x, y, b.pts));
const inWater = (x, y) => U.isInWater(map, x, y);

// Eén beeld van de spellus voor de AI-voertuigen (main.js): budget, AI, gebouwbotsing; daarna de voertuigbotsing.
function stap(world, dt) {
  const pathBudget = { left: 8 };
  for (const v of world.vehicles) {
    if (v.driver === 'player') continue;
    V.updateTrafficAI(v, dt, map, world, Math.random, { budget: pathBudget });
    V.resolveVehicleBuildingCollision(v, map, dt);
  }
  V.resolveVehicleVehicleCollisions(world.vehicles, world);
}

// De meter per voertuig: beelden in een gebouw of in het water, de langste stilstand, de topsnelheid.
const meter = () => ({ gebouw: 0, water: 0, stil: 0, stilMax: 0, vmax: 0, n: 0 });
function meet(m, v, dt) {
  m.n++;
  if (inGebouw(v.x, v.y)) m.gebouw++;
  if (inWater(v.x, v.y)) m.water++;
  m.stil = Math.abs(v.speed) < 0.5 ? m.stil + dt : 0;
  m.stilMax = Math.max(m.stilMax, m.stil);
  m.vmax = Math.max(m.vmax, Math.abs(v.speed));
}
const fmtM = (m) => `gebouw ${m.gebouw}, water ${m.water}, langst stil ${m.stilMax.toFixed(1)} s, max ${m.vmax.toFixed(1)} m/s`;
const d2 = (a, x, y) => Math.hypot(a.x - x, a.y - y);
const DT = 1 / 30;

let n = 0, faal = 0;
const doe = (k) => !alleen.length || alleen.includes(k);
async function t(k, naam, f) {
  if (!doe(k)) return;
  try { await f(); n++; console.log('ok  ', naam); } catch (e) { faal++; console.log('FAIL', naam, '\n     ' + e.message.split('\n').join('\n     ')); }
}
const log = (s) => console.log('     ' + s);

const naMuseum = buildDefsNaMuseum({ walk, drive });
const chaseVan = (defs, naam) => {
  for (const def of defs) { const st = def.stages && def.stages.find((q) => q.kind === 'chase' && q.name === naam); if (st) return { def, st }; }
  throw new Error('geen chase ' + naam);
};

// --- M07 (H8): de tankwagen van Us Mem Vet vlucht van de groothandel naar Friesland ---------------------------------------------
// Stap: hij staat geparkeerd tot je op `parked` m bent (of na de wachttijd), dan vlucht hij (cruise 15,5, chase). Eindigt bij
// banden plat, kapen, klem (st.vast, chaseStuckStep), verder dan `escape` (ontsnapt) of na `time` s.
async function m07(spelerRijdt) {
  const { def, st } = chaseVan(naMuseum, 'Tankwagen Us Mem Vet');
  await laad([def.start ? [def.start.x, def.start.y] : st.from, st.from, [(st.from[0] + st.flee[0]) / 2, (st.from[1] + st.flee[1]) / 2], st.flee], 500);
  def.start = drive(1157.56, 406.06);
  const world = nieuweWereld(st.from[0] - 50, st.from[1]);
  const tw = M.spawnChaseVehicle(world, def, st);
  assert.ok(tw && tw.parkedRoad, 'de tankwagen staat geparkeerd bij de groothandel');
  // de speler komt aan (op 40 m): hij vlucht, zoals missions.js dat doet
  const sp = roadSpot(map, tw.x - 40, tw.y, true);
  const pv = V.spawnVehicleOnRoad(map, sp.road, false, () => 0.5, false, false, sp, false, null);
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y;
  tw.road = tw.parkedRoad; tw.aiOpts = tw.parkedAi; tw.parkedRoad = null; tw.planAt = 0;
  const m = meter(), SS = {};
  let einde = null, dmin = Infinity;
  const d0 = d2(tw, st.flee[0], st.flee[1]);
  for (let tt = 0; tt < st.time; tt += DT) {
    world.time = tt;
    rijSpeler(world, pv, DT, spelerRijdt ? { goal: { x: tw.x, y: tw.y }, chase: true, cruise: 24, pursue: tw } : null);
    stap(world, DT);
    meet(m, tw, DT);
    const d = d2(tw, pv.x, pv.y);
    dmin = Math.min(dmin, d);
    if (M.chaseStuckStep(SS, tw, DT, d)) { einde = { hoe: 'klem', tt }; break; }
    if (d > (st.escape || 380)) { einde = { hoe: 'ontsnapt', tt }; break; }
    if (spelerRijdt && d < 9) { einde = { hoe: 'ingehaald', tt }; break; }
  }
  const voortgang = d0 - d2(tw, st.flee[0], st.flee[1]);
  return { m, einde, voortgang, dmin };
}
await t('m07', 'M07 tankwagen, speler doet niets: hij vlucht richting Friesland en de stap eindigt (ontsnapt), niet door gebouw of water', async () => {
  reseed(11);
  const r = await m07(false);
  log(`${fmtM(r.m)}; einde ${r.einde ? r.einde.hoe + ' na ' + r.einde.tt.toFixed(1) + ' s' : '-'}; ${r.voortgang.toFixed(0)} m dichter bij Friesland`);
  assert.ok(r.einde && r.einde.hoe === 'ontsnapt' && r.einde.tt < 60, 'de tankwagen rijdt binnen een minuut weg (geen rondjes, niet klem)');
  assert.ok(r.voortgang > 150, 'hij rijdt naar zijn doel');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});
await t('m07', 'M07 tankwagen, speler zit erachter: in te halen (de jacht is te winnen)', async () => {
  reseed(12);
  const r = await m07(true);
  log(`${fmtM(r.m)}; einde ${r.einde ? r.einde.hoe + ' na ' + r.einde.tt.toFixed(1) + ' s' : '-'}; dichtst ${r.dmin.toFixed(1)} m`);
  assert.ok(r.einde && r.einde.hoe === 'ingehaald', 'een speler die erachteraan rijdt haalt hem in');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});

// --- H18: de trekker-limo van Jelle rijdt een route om de Martini (vijf meldpunten) -------------------------------------------
async function h18(spelerVolgt) {
  const { def, st } = chaseVan(naMuseum, 'Trekker-limo van Jelle');
  await laad([st.from, ...st.route.map((w) => w.at)], 600);
  def.start = drive(st.from[0], st.from[1]);
  const world = nieuweWereld(st.from[0], st.from[1]);
  const sp = roadSpot(map, st.from[0] - 8, st.from[1], true);
  const pv = V.spawnVehicleOnRoad(map, sp.road, false, () => 0.5, false, false, sp, false, null);
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y;
  const tl = M.spawnChaseVehicle(world, def, st);
  assert.ok(tl, 'de trekker-limo staat er');
  const m = meter(), SS = { t: 0 }, legT = [];
  let einde = null;
  for (let tt = 0; tt < (st.time || 180); tt += DT) {
    world.time = tt; SS.t = tt;
    rijSpeler(world, pv, DT, spelerVolgt ? { goal: { x: tl.x, y: tl.y }, chase: true, cruise: Math.max(6, Math.min(16, tl.speed + 3)) } : null);
    stap(world, DT);
    meet(m, tl, DT);
    const leg = SS.leg || 0;
    M.updateChaseRoute(world, st, SS, tl, DT);
    if ((SS.leg || 0) > leg) legT.push(tt);
    const d = d2(tl, pv.x, pv.y);
    if (SS.routeDone && d < (st.swarm.near || 150)) { einde = { hoe: 'duiven', tt }; break; }
    if (d > (st.escape || 380)) { einde = { hoe: 'ontsnapt', tt }; break; }
  }
  return { m, einde, legT };
}
await t('h18', 'H18 trekker-limo, speler volgt: alle vijf meldpunten, daarna de duiven; niet door gebouw of water', async () => {
  reseed(21);
  const r = await h18(true);
  log(`${fmtM(r.m)}; meldpunten op ${r.legT.map((x) => x.toFixed(0)).join(', ')} s; einde ${r.einde ? r.einde.hoe + ' na ' + r.einde.tt.toFixed(0) + ' s' : '-'}`);
  assert.equal(r.legT.length, 5, 'alle meldpunten van de torenwachter');
  assert.ok(r.einde && r.einde.hoe === 'duiven');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});
await t('h18', 'H18 trekker-limo, speler doet niets: hij rijdt weg en de stap eindigt (ontsnapt)', async () => {
  reseed(22);
  const r = await h18(false);
  log(`${fmtM(r.m)}; meldpunten op ${r.legT.map((x) => x.toFixed(0)).join(', ')} s; einde ${r.einde ? r.einde.hoe + ' na ' + r.einde.tt.toFixed(0) + ' s' : '-'}`);
  assert.ok(r.einde, 'de stap eindigt');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});

// --- M14 De dijk: race tegen Jelles trekker-limo naar de sluis van Delfzijl ---------------------------------------------------
async function m14(spelerRijdt, cruiseSpeler) {
  const defs = buildNieuwDefs({ map, walk, drive });
  const def = defs.find((d) => d.label === 'De dijk');
  const st = def.stages.find((q) => q.kind === 'chase' && q.race);
  // de tegels langs de weg die de GPS rijdt (in het spel laden ze rond de speler, die dezelfde weg rijdt)
  const weg = RG.roadPath(RG.snapRoad(def.start.x, def.start.y, 200), RG.snapRoad(st.finish.x, st.finish.y, 600));
  await laad(weg.filter((p, i) => i % 8 === 0 || i === weg.length - 1), 500);
  const rs = roadSpot(map, def.start.x, def.start.y, true);
  def.start = { ...rs };
  const world = nieuweWereld(def.start.x, def.start.y);
  const pv = V.spawnVehicleOnRoad(map, def.start.road, false, () => 0.5, false, false, def.start, false, def.vehicleModel ? { ...def.vehicleModel } : null);
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y;
  const rv = M.spawnChaseVehicle(world, def, st);
  assert.ok(rv, 'de racer staat er');
  const fin = st.finish;
  const m = meter();
  let rivaal = null, speler = null;
  for (let tt = 0; tt < 1500; tt += DT) {
    world.time = tt;
    rijSpeler(world, pv, DT, spelerRijdt ? { goal: { x: fin.x, y: fin.y }, chase: true, cruise: cruiseSpeler } : null);
    stap(world, DT);
    meet(m, rv, DT);
    if (verbose && Math.round(tt / DT) % 900 === 0) log(`t=${tt.toFixed(0)} racer (${rv.x.toFixed(0)}, ${rv.y.toFixed(0)}) ${d2(rv, fin.x, fin.y).toFixed(0)} m van de sluis, ${rv.speed.toFixed(1)} m/s, weg ${rv.road ? rv.road.cat + ' ' + (rv.road.name || '') : '-'}, route ${rv.routeEnd ? "ja" : "nee"} plan ${rv.plan ? rv.plan.length : 0}; speler ${d2(pv, fin.x, fin.y).toFixed(0)} m`);
    if (rivaal == null && d2(rv, fin.x, fin.y) < (st.rivalRadius || 40)) rivaal = tt;
    if (speler == null && d2(pv, fin.x, fin.y) < (st.radius || 16)) speler = tt;
    if (rivaal != null && (speler != null || !spelerRijdt)) break;
  }
  return { m, rivaal, speler, top: V.speedCap ? V.speedCap(pv) : pv.model.maxSpeed, afstand: Math.hypot(fin.x - def.start.x, fin.y - def.start.y) };
}
await t('m14', 'M14 De dijk, speler doet niets: de racer haalt de sluis (de stap eindigt), niet door gebouw of water', async () => {
  reseed(31);
  const r = await m14(false);
  log(`${fmtM(r.m)}; racer bij de sluis na ${r.rivaal == null ? '-' : r.rivaal.toFixed(0) + ' s'} (${r.afstand.toFixed(0)} m hemelsbreed)`);
  assert.ok(r.rivaal != null, 'de racer komt aan');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});
await t('m14', 'M14 De dijk, speler rijdt flink door: eerder bij de sluis dan de racer (te winnen)', async () => {
  reseed(32);
  const r0 = await m14(true, 99);
  log(`speler-top ${r0.top.toFixed(1)} m/s`);
  reseed(32);
  const r = await m14(true, r0.top * 0.85);
  log(`${fmtM(r.m)}; racer ${r.rivaal == null ? '-' : r.rivaal.toFixed(0) + ' s'}, speler (85% van zijn top) ${r.speler == null ? '-' : r.speler.toFixed(0) + ' s'}`);
  assert.ok(r.speler != null && (r.rivaal == null || r.speler < r.rivaal), 'te winnen zonder perfect te rijden');
});

// --- M23 De colonne: de vrienden van Oma volgen de snackwagen naar Aduard ----------------------------------------------------
await t('m23', 'M23 colonne: de vrienden volgen de snackwagen naar Aduard, niemand valt weg, niet door gebouw of water', async () => {
  reseed(+(process.env.F3N_SEED || 41));
  const defs = buildAkte5Defs({ map, walk, drive });
  const def = defs.find((d) => d.stages && d.stages.some((q) => q.kind === 'convoy' && q.first));
  const st = def.stages.find((q) => q.kind === 'convoy' && q.first);
  const doel = st.target.at;
  const start = def.start;
  await laad([[start.x, start.y], doel], 600);
  const rs = roadSpot(map, start.x, start.y, true);
  const world = nieuweWereld(rs.x, rs.y);
  const pv = V.spawnVehicleOnRoad(map, rs.road, false, () => 0.5, false, false, rs, false, identityModel('snackwagen'), Math.atan2(doel[1] - rs.y, doel[0] - rs.x));
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y; world.player.angle = pv.angle;
  const lead = world.player;
  const c = C.startConvoy(world, undefined, { x: pv.x, y: pv.y, angle: pv.angle });
  assert.ok(c.members.length >= 5, `de colonne staat er (${c.members.length})`);
  const ms = c.members.map(() => meter());
  let split = null, aan = null, klaar = null, maxLag = 0;
  for (let tt = 0; tt < 1500; tt += DT) {
    world.time = tt;
    if (tt > st.limoAfter && !c.limo) C.spawnLimo(world, c, lead);
    // een speler die voorop rijdt zoals de spelbot (botlogic.js convoyPace: 11 m/s, langzamer en wachten als iemand ver achter is)
    const sc = C.convoyStatus(world, c, lead);
    const tempo = convoyPace(c.members.map((mm) => d2(mm.v, pv.x, pv.y)), 11);
    const opDoel = Math.hypot(pv.x - doel[0], pv.y - doel[1]) < st.radius;
    rijSpeler(world, pv, DT, opDoel || tempo < 0.5 ? null : { goal: { x: doel[0], y: doel[1] }, chase: true, cruise: tempo });
    const r = C.updateConvoy(DT, world, c, () => {}, lead);
    if (verbose && Math.round(tt / DT) % 300 === 0) log(`t=${tt.toFixed(0)} speler ${Math.hypot(pv.x - doel[0], pv.y - doel[1]).toFixed(0)} m van Aduard, ${pv.speed.toFixed(1)} m/s, bij elkaar ${sc.near}/${sc.total}: ` + c.members.map((mm) => `${mm.spec.name.slice(0, 5)} ${d2(mm.v, pv.x, pv.y).toFixed(0)}m ${mm.v.speed.toFixed(1)} ${mm.v.road ? '' : 'GEEN WEG'}${mm.v.aiDeferred ? ' uitgesteld ' + mm.v.aiDeferred : ''}`).join(', '));
    stap(world, DT);
    c.members.forEach((mm, i) => meet(ms[i], mm.v, DT));
    if (process.env.F3N_DUMP && Math.round(tt / DT) === Math.round(+process.env.F3N_DUMP / DT)) {
      log(`  speler (${pv.x.toFixed(1)}, ${pv.y.toFixed(1)}) ${pv.speed.toFixed(1)} m/s hoek ${pv.angle.toFixed(2)} why ${pv._why} weg ${pv.road ? pv.road.name : '-'}`);
      for (const mm of c.members) { const w = mm.v, g = w.aiOpts && w.aiOpts.goal; log(`  ${mm.spec.name} (${w.x.toFixed(1)}, ${w.y.toFixed(1)}) ${w.speed.toFixed(1)} hoek ${w.angle.toFixed(2)} why ${w._why} weg ${w.road ? w.road.name : '-'} doel ${g ? d2(w, g.x, g.y).toFixed(0) : '-'} m blocked ${(w.blockedFor || 0).toFixed(1)} wait ${(w.waitFor || 0).toFixed(0)}`); }
      if (c.limo) log(`  limo (${c.limo.x.toFixed(1)}, ${c.limo.y.toFixed(1)}) ${c.limo.speed.toFixed(1)} why ${c.limo._why}`);
    }
    const dbg = process.env.F3N_LID && c.members.find((mm) => mm.spec.name.startsWith(process.env.F3N_LID));
    if (dbg && Math.round(tt / DT) % 60 === 0) { const g = dbg.v.aiOpts && dbg.v.aiOpts.goal; log(`  ${dbg.spec.name} t=${tt.toFixed(0)} (${dbg.v.x.toFixed(1)}, ${dbg.v.y.toFixed(1)}) ${dbg.v.speed.toFixed(1)} m/s hoek ${dbg.v.angle.toFixed(2)} weg ${dbg.v.road ? dbg.v.road.cat + '/' + dbg.v.road.type + ' ' + (dbg.v.road.name || '') + ' b' + dbg.v.road.width : '-'} doel ${g ? '(' + g.x.toFixed(0) + ', ' + g.y.toFixed(0) + ') ' + d2(dbg.v, g.x, g.y).toFixed(0) + ' m' : '-'} route ${dbg.v.routeEnd ? 'ja' : 'nee'} plan ${dbg.v.plan.length} water ${inWater(dbg.v.x, dbg.v.y)} stuck ${(dbg.v.stuckFor || 0).toFixed(1)} why ${dbg.v._why} wait ${(dbg.v.waitTimer || 0).toFixed(1)} lane ${dbg.v.laneMode} creep ${(dbg.v.creepUntil || 0).toFixed(0)}`); }
    for (const mm of c.members) maxLag = Math.max(maxLag, mm.lagT || 0);
    if (r && r.split) { split = r.split; break; }
    if (opDoel && aan == null) aan = tt;
    if (opDoel && sc.near >= Math.ceil(sc.total * 0.7)) { klaar = tt; break; }
  }
  c.members.forEach((mm, i) => log(`${mm.spec.name}: ${fmtM(ms[i])}`));
  log(`aan in Aduard na ${aan == null ? '-' : aan.toFixed(0) + ' s'}, stap klaar na ${klaar == null ? '-' : klaar.toFixed(0) + ' s'}, uiteen: ${split || '-'}, langst ver achter ${maxLag.toFixed(1)} s (uiteen na ${C.CONVOY.lagSecs} s)`);
  assert.equal(split, null, 'niemand valt weg bij een speler die wacht');
  assert.ok(klaar != null, 'de stap komt af');
  for (const x of ms) { assert.equal(x.gebouw, 0); assert.equal(x.water, 0); }
});

// --- Ambulance met een melding (emergency.js): sirene aan, met spoed naar een punt 250-650 m verderop ------------------------
await t('amb', 'Ambulance-melding: hij is binnen de tijd bij de melding, niet door gebouw of water', async () => {
  const pts = [[110, -30], [600, 400], [-400, 300], [300, -600], [-300, -400], [800, -100]];
  await laad(pts, 900);
  let aan = 0, ritten = 0;
  const tijden = [];
  for (let k = 0; k < pts.length; k++) {
    reseed(51 + k);
    // een ambulance in het verkeer rijdt op een gewone straat (de verkeersspawn), niet op een los dienstweggetje
    const rp = map.roadsNear(pts[k][0], pts[k][1], 150).filter((r) => r.cat === 'normal' || r.cat === 'major')
      .map((r) => ({ road: r, x: r.pts[r.pts.length >> 1][0], y: r.pts[r.pts.length >> 1][1] }))
      .sort((a, b) => Math.hypot(a.x - pts[k][0], a.y - pts[k][1]) - Math.hypot(b.x - pts[k][0], b.y - pts[k][1]))[0];
    if (!rp) continue;
    const world = nieuweWereld(rp.x + 30, rp.y + 30);
    const v = V.spawnVehicleOnRoad(map, rp.road, false, Math.random, false, false, rp, false, carModel('ambulance'));
    applyFleetFlags(v, 'ambulance');
    world.vehicles.push(v);
    E.startEmergencyCall(v, world);
    if (!v.call) continue;
    ritten++;
    const m = meter();
    const call = v.call;
    let tt = 0;
    for (; tt < 120; tt += DT) {
      world.time = tt;
      if (verbose && Math.round(tt / DT) % 300 === 0) log(`  t=${tt.toFixed(0)} (${v.x.toFixed(0)}, ${v.y.toFixed(0)}) ${d2(v, call.x, call.y).toFixed(0)} m, ${v.speed.toFixed(1)} m/s, ${v.road ? v.road.cat + ' ' + (v.road.name || '') : 'GEEN WEG'}, route ${v.routeEnd ? 'ja' : 'nee'}, plan ${v.plan ? v.plan.length : 0}, doel (${call.x.toFixed(0)}, ${call.y.toFixed(0)})`);
      world.player.x = v.x + 40; world.player.y = v.y + 40;
      stap(world, DT);
      meet(m, v, DT);
      if (E.callArrived(d2(v, call.x, call.y), v.stillFor || 0)) { aan++; tijden.push(tt); break; }
    }
    log(`rit ${k}: ${Math.round(Math.hypot(call.x - rp.x, call.y - rp.y))} m hemelsbreed, ${tt < 120 ? 'aan na ' + tt.toFixed(0) + ' s' : 'NIET aan'}; ${fmtM(m)}`);
    assert.equal(m.gebouw, 0, `rit ${k} door een gebouw`); assert.equal(m.water, 0, `rit ${k} door het water`);
  }
  assert.ok(ritten >= 5 && aan >= ritten - 1, `${aan}/${ritten} meldingen bereikt`);
});

console.log(`aiopts_sim_test: ${n} ok, ${faal} mislukt`);
process.exit(faal ? 1 : 0);

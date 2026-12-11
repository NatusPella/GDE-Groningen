// F3n (kwaliteitsronde 0.70, #1460): voertuigen met een eigen doel (aiOpts: goal, chase, cruise, route). Van #804 tot F3l gaf de
// spellus (main.js) elk voertuig { budget } mee en las de verkeers-AI v.aiOpts niet meer: vluchtauto's, de racer van M14, de colonne
// van M23 en de ambulances reden als gewoon verkeer. Sinds F3l rijden ze weer met hun doel. Deze simulatie op de echte kaart roept
// de echte AI aan zoals de spellus dat doet (updateTrafficAI met { budget }, daarna de gebouwbotsing en de voertuigbotsing), met de
// echte spawn van de missie, en kijkt per geval: komt hij bij zijn doel, rijdt hij niet door een gebouw of door het water, blijft hij
// niet hangen, en eindigt de stap (ook als de speler niets doet).
//   node scripts/aiopts_sim_test.mjs                       (zonder game/world met de provincie: SKIP)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/aiopts_sim_test.mjs [--verbose] [--alleen=m07,h18,m14rond,m14,m14stevig,m14traag,m14blok,m23,amb]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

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
  assert.ok(EM.callArrived(62, 0, 53) && !EM.callArrived(58, 0, 53) && !EM.callArrived(300, 0, 200), 'ambulance: wie vlakbij weer wegrijdt (de melding ligt om de hoek), is er ook');
  assert.ok(!EM.callExpired(100, 120, 900, 0) && EM.callExpired(121, 120, 900, 0) && EM.callExpired(121, 120, 100, 30) && !EM.callExpired(121, 120, 100, 2) && EM.callExpired(120 + EM.CALL_GRACE_S + 1, 120, 100, 0), 'ambulance: wie vlakbij en niet vast is, krijgt hooguit een minuut extra');
  // F3r: per schakel; de rubber-band mikt ruim binnen de waarschuwing, en een lange rij met korte schakels is heel
  assert.ok(CR.CONVOY.linkGap < CR.CONVOY.warnGap * 0.5 && CR.CONVOY.warnGap < CR.CONVOY.maxGap, 'colonne: de schakel ligt binnen de waarschuwing');
  assert.equal(CR.convoyChain([30, 60, 90, 120, 150, 180]).near, 6, 'colonne: 180 m lang met schakels van 30 m is bij elkaar');
  console.log('ok   puur: tussendoel, aankomst ambulance, schakels van de colonne');
}

const root = worldDirUrl();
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
const { convoyPace, convoyLinks, carControls } = await import('../game/js/botlogic.js');
const { viaAlong } = await import('../game/js/vehicle/traffic.js');
const E = await import('../game/js/emergency.js');
const PP = await import('../game/js/pursuerpace.js');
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
// F3r: de speler aan het stuur langs de GPS-lijn (zoals de spelbot: sturen naar een punt voor je op de lijn, gas tot `top`, rustiger
// in een bocht). Met de verkeers-AI als speler keerde de snackwagen op een kruising aan het Hoendiep en stond hij daarna klem in zijn
// eigen colonne; een speler rijdt gewoon door.
function rijGps(world, pv, dt, gps, top, end) {
  const look = Math.max(10, Math.abs(pv.speed) * 1.1);
  const q = viaAlong(gps, pv.x, pv.y, look) || end, b0 = viaAlong(gps, pv.x, pv.y, 12), b1 = viaAlong(gps, pv.x, pv.y, 45);
  let bend = 0;
  if (q && b0 && b1) { bend = Math.abs(U.normalizeAngle(Math.atan2(b1.y - b0.y, b1.x - b0.x) - Math.atan2(b0.y - pv.y, b0.x - pv.x))); }
  const want = top <= 0 ? 0 : Math.min(top, bend > 1.2 ? 6 : bend > 0.5 ? 10 : top);
  const c = q && top > 0 ? carControls(pv, q, { top: want }) : { steer: 0, throttle: 0 };
  // (staat het doel achter hem, dan keert hij zoals de spelbot: achteruit met het stuur andersom, carControls)
  const brake = top <= 0 || (!c.reverse && pv.speed > want + 2) ? 1 : 0;
  pv.applyControls(dt, brake ? 0 : c.throttle, c.steer, brake);
  V.resolveVehicleBuildingCollision(pv, map, dt);
  world.player.x = pv.x; world.player.y = pv.y; world.player.angle = pv.angle;
}
const inGebouw = (x, y) => map.buildingsNear(x, y, 1).some((b) => b.pts && U.pointInPolygon(x, y, b.pts));
// in het water, niet op een weg: de weg langs het Hoendiep bij de brug van Hoogkerk ligt in de kaart deels in het water; telt: verder dan een berm (4 m) van de weg (F3r; zaad 44 gaf een fatbike 3 m naast de weg langs het Hoendiep, boven de kade)
const opWeg = (x, y) => { const r = map.nearestRoadPoint(x, y, 30, true); return !!r && Math.hypot(r.x - x, r.y - y) <= (r.road.width || 6) / 2 + 4; };
const inWater = (x, y) => U.isInWater(map, x, y) && !opWeg(x, y);

// Eén beeld van de spellus voor de AI-voertuigen (main.js): budget, AI, gebouwbotsing; daarna de voertuigbotsing.
function stap(world, dt) {
  const pathBudget = { left: 8 };
  for (const v of world.vehicles) {
    if (v.driver === 'player') continue;
    V.updateTrafficAI(v, dt, map, world, Math.random, { budget: pathBudget });
    V.resolveVehicleBuildingCollision(v, map, dt);
  }
  V.resolveVehicleVehicleCollisions(world.vehicles, world);
  // F3v: de watertoets van de spellus (main.js): een tegenstander op papier viel in het spel bij een brug in een niet geladen tegel in
  // het kanaal en lag in de prak (zonder deze toets zag de simulatie dat niet)
  if (world.watertoets) for (const v of world.vehicles) if (v.driver !== 'player' && !v.wrecked) V.checkVehicleWater(v, map, world);
}

// De meter per voertuig: beelden in een gebouw of in het water, de langste stilstand, de topsnelheid.
const NAT_FRAMES = 10;
const meter = () => ({ gebouw: 0, water: 0, stil: 0, stilMax: 0, vmax: 0, n: 0 });
function meet(m, v, dt) {
  m.n++;
  if (inGebouw(v.x, v.y)) m.gebouw++;
  // (een bocht die 1/3 s over de kade snijdt telt niet: de kruising Hoendiep, Kerkstraat en Zuiderweg in Hoogkerk ligt aan het water)
  m.natRun = inWater(v.x, v.y) ? (m.natRun || 0) + 1 : 0;
  if (m.natRun >= NAT_FRAMES) { m.water += m.natRun === NAT_FRAMES ? NAT_FRAMES : 1; if (!m.natAt) m.natAt = `(${v.x.toFixed(0)}, ${v.y.toFixed(0)}) ${(v.speed || 0).toFixed(1)} m/s ${v.road ? v.road.cat + " " + (v.road.name || "") + (v.road.bridge ? " brug" : "") : "geen weg"}`; }
  m.stil = Math.abs(v.speed) < 0.5 ? m.stil + dt : 0;
  m.stilMax = Math.max(m.stilMax, m.stil);
  m.vmax = Math.max(m.vmax, Math.abs(v.speed));
}
const fmtM = (m) => `gebouw ${m.gebouw}, water ${m.water}${m.natAt ? " (eerst " + m.natAt + ")" : ""}, langst stil ${m.stilMax.toFixed(1)} s, max ${m.vmax.toFixed(1)} m/s`;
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
// rond: alleen de tegels binnen RING_M van de start (zoals in het spel rond een speler die stilstaat), niet langs de hele weg.
// F3v (#1460): zo zag Electron het: de racer reed 2,4 km van de speler heen en weer aan de rand van de geladen wereld.
// Het elastiek (pursuerpace.js rivalCruise) zoals updateChaseRace het elk beeld doet: voor jou trager, achter jou iets harder, wie
// niets doet krijgt zijn volle cruise. rijden: null (doet niets), 'ai' (de verkeers-AI als speler, cruise) of 'gps' (langs de
// GPS-lijn zoals de spelbot, tot `top` m/s).
const RING_M = 2400;
async function m14({ rijden = null, cruise = 0, top = 0, rond = false, mode = 'standaard' } = {}) {
  const defs = buildNieuwDefs({ map, walk, drive });
  const def = defs.find((d) => d.label === 'De dijk');
  const st = def.stages.find((q) => q.kind === 'chase' && q.race);
  // de tegels langs de weg die de GPS rijdt (in het spel laden ze rond de speler, die dezelfde weg rijdt)
  const weg = RG.roadPath(RG.snapRoad(def.start.x, def.start.y, 200), RG.snapRoad(st.finish.x, st.finish.y, 600));
  if (rond) assert.ok(!map.nearestRoadPoint(st.finish.x, st.finish.y, 60, true), 'rond: de sluis is niet geladen (een eerdere test laadde hem)');
  await laad(rond ? [[def.start.x, def.start.y]] : weg.filter((p, i) => i % 8 === 0 || i === weg.length - 1), rond ? RING_M : 500);
  const rs = roadSpot(map, def.start.x, def.start.y, true);
  def.start = { ...rs };
  const world = nieuweWereld(def.start.x, def.start.y);
  const pv = V.spawnVehicleOnRoad(map, def.start.road, false, () => 0.5, false, false, def.start, false, def.vehicleModel ? { ...def.vehicleModel } : null);
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y;
  const rv = M.spawnChaseVehicle(world, def, st);
  assert.ok(rv, 'de racer staat er');
  if (rond) world.watertoets = true;
  const fin = st.finish;
  const gpsFin = [...weg, [fin.x, fin.y]];
  const m = meter();
  const el = {}, base = rv.aiOpts.cruise;
  let rivaal = null, speler = null, papier = 0, natToets = null, shareSom = 0, n = 0;
  for (let tt = 0; tt < 1500; tt += DT) {
    world.time = tt;
    // (de GPS eindigt op de weg; de finish ligt ernaast, de speler rijdt het laatste stuk erheen zoals naar de marker)
    if (rijden === 'gps') rijGps(world, pv, DT, gpsFin, speler == null ? top : 0, { x: fin.x, y: fin.y });
    else rijSpeler(world, pv, DT, rijden === 'ai' ? { goal: { x: fin.x, y: fin.y }, chase: true, cruise } : null);
    if (rivaal == null) {
      rv.aiOpts.cruise = PP.rivalCruise(el, { base, speed: pv.speed, lead: d2(pv, fin.x, fin.y) - d2(rv, fin.x, fin.y), dt: DT, mode });
      shareSom += rv.aiOpts.cruise / base; n++;
    }
    stap(world, DT);
    if (rv.offstage) papier += DT; // op papier (offstagerun.js): geen weg onder hem, gebouw en water tellen niet
    else meet(m, rv, DT);
    // in het spel viel hij op papier bij een brug in een niet geladen tegel in het kanaal (de waterlaag is er, de weg niet): de
    // watertoets van de spellus met "overal water" mag een wagen op papier niet laten zinken
    if (rv.offstage && natToets == null) natToets = V.checkVehicleWater(rv, map, world, () => true) || !!rv.sinking;
    if (verbose && Math.round(tt / DT) % 900 === 0) log(`t=${tt.toFixed(0)} racer (${rv.x.toFixed(0)}, ${rv.y.toFixed(0)}) ${d2(rv, fin.x, fin.y).toFixed(0)} m van de sluis, ${rv.speed.toFixed(1)} m/s (cruise ${rv.aiOpts.cruise.toFixed(1)}), ${rv.offstage ? 'papier' : 'weg'}; speler ${d2(pv, fin.x, fin.y).toFixed(0)} m, ${pv.speed.toFixed(1)} m/s`);
    if (rivaal == null && d2(rv, fin.x, fin.y) < (st.rivalRadius || 40)) rivaal = tt;
    if (speler == null && d2(pv, fin.x, fin.y) < (st.radius || 16)) speler = tt;
    if (rivaal != null && (speler != null || !rijden)) break;
  }
  const len = weg.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - weg[i - 1][0], p[1] - weg[i - 1][1]) : 0), 0);
  return { m, rivaal, speler, papier, len, deel: n ? shareSom / n : 1, wrak: !!rv.wrecked || !!rv.sinking, natToets, top: V.speedCap ? V.speedCap(pv) : pv.model.maxSpeed, afstand: Math.hypot(fin.x - def.start.x, fin.y - def.start.y) };
}
const tijd = (s) => (s == null ? '-' : s.toFixed(0) + ' s');
// F3v: eerst (de tegels van de latere tests laden de hele weg): alleen de tegels rond de stilstaande speler. De racer gaat buiten
// beeld op papier verder (offstagerun.js) en is in een echte tijd bij de sluis: gemiddeld 12 tot 24 m/s over de GPS-lengte (volledig
// geladen rijdt de AI hem in 569 s, 19 m/s). Wie niets doet, verliest dus (zonder elastiek: wie niets doet rijdt niet mee).
await t('m14rond', 'M14 De dijk, alleen de tegels rond de speler, speler doet niets: de racer haalt de sluis op tijd (verlies)', async () => {
  reseed(30);
  const r = await m14({ rond: true });
  const gem = r.rivaal ? r.len / r.rivaal : 0;
  log(`${fmtM(r.m)}; racer bij de sluis na ${tijd(r.rivaal)} (GPS ${(r.len / 1000).toFixed(1)} km, gemiddeld ${gem.toFixed(1)} m/s, ${r.papier.toFixed(0)} s op papier, elastiek ${r.deel.toFixed(2)})`);
  assert.ok(!r.wrak, 'de racer ligt niet in de prak (water of botsing op papier)');
  assert.equal(r.natToets, false, 'op papier zinkt hij niet, ook niet boven water zonder geladen brug');
  assert.ok(r.rivaal != null, 'de racer komt aan, ook buiten de geladen tegels');
  assert.ok(gem >= 12 && gem <= 24, `een echte snelheid (${gem.toFixed(1)} m/s)`);
  // ruim voor de stilstand-stop van een opdracht (softlock, een kwartier): wie niets doet verliest echt
  assert.ok(r.rivaal < 750, 'de racer is er ruim voor de stilstand-stop');
  assert.ok(r.papier > 60, 'buiten beeld reed hij op papier');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});
await t('m14', 'M14 De dijk, speler doet niets (alle tegels): de racer haalt de sluis, niet door gebouw of water', async () => {
  reseed(31);
  const r = await m14();
  log(`${fmtM(r.m)}; racer bij de sluis na ${tijd(r.rivaal)} (${r.afstand.toFixed(0)} m hemelsbreed)`);
  assert.ok(r.rivaal != null, 'de racer komt aan');
  assert.equal(r.m.gebouw, 0); assert.equal(r.m.water, 0);
});
// Besluit coördinator (F3v): op Normaal wint een speler die stevig doorrijdt met ~12 tot 13 m/s gemiddeld over de GPS; wie duidelijk
// langzamer rijdt, verliest. De speler rijdt langs de GPS zoals de spelbot (rijGps) tot `top`; het gemiddelde is GPS-lengte / tijd.
const M14_STEVIG_TOP = 14, M14_TRAAG_TOP = 12;
await t('m14stevig', 'M14 De dijk, Normaal, speler rijdt stevig door (~12 tot 13 m/s gemiddeld): te winnen', async () => {
  reseed(32);
  const r = await m14({ rijden: 'gps', top: M14_STEVIG_TOP });
  const gem = r.speler ? r.len / r.speler : 0;
  log(`${fmtM(r.m)}; speler ${tijd(r.speler)} (gemiddeld ${gem.toFixed(1)} m/s, top ${M14_STEVIG_TOP}), racer ${tijd(r.rivaal)}, elastiek gemiddeld ${r.deel.toFixed(2)}`);
  assert.ok(gem > 0 && gem <= 13.5, `stevig, niet perfect: ${gem.toFixed(1)} m/s gemiddeld`);
  assert.ok(r.speler != null && (r.rivaal == null || r.speler < r.rivaal), 'te winnen met ~12 tot 13 m/s gemiddeld');
});
await t('m14traag', 'M14 De dijk, Normaal, speler rijdt traag (rond 10 m/s gemiddeld): de racer is eerder', async () => {
  reseed(33);
  const r = await m14({ rijden: 'gps', top: M14_TRAAG_TOP });
  const gem = r.speler ? r.len / r.speler : 0;
  log(`${fmtM(r.m)}; speler ${tijd(r.speler)} (gemiddeld ${gem.toFixed(1)} m/s, top ${M14_TRAAG_TOP}), racer ${tijd(r.rivaal)}, elastiek gemiddeld ${r.deel.toFixed(2)}`);
  assert.ok(r.rivaal != null && (r.speler == null || r.rivaal < r.speler), 'wie traag rijdt verliest: het elastiek maakt hem geen slak');
});

// F4k (#1460): in Electron bleef de trekker-limo op de Bredeweg voor altijd achter een stilstaande auto in zijn baan staan (een
// aangereden of achtergelaten auto zonder weg), op 200 m van een speler die niets deed: dichtbij gaat hij niet op papier, en een
// voertuig van een missie (chase) liet resolveDeadlocks over, dus haalde het een obstakel nooit in. Wie niets deed, verloor nooit.
await t('m14blok', 'M14 De dijk, een stilstaande auto in de baan van de limo, speler doet niets dichtbij: de limo haalt hem in', async () => {
  reseed(34);
  const defs = buildNieuwDefs({ map, walk, drive });
  const def = defs.find((d) => d.label === 'De dijk');
  const st = def.stages.find((q) => q.kind === 'chase' && q.race);
  await laad([[def.start.x, def.start.y]], 900);
  def.start = { ...roadSpot(map, def.start.x, def.start.y, true) };
  const world = nieuweWereld(def.start.x, def.start.y);
  const pv = V.spawnVehicleOnRoad(map, def.start.road, false, () => 0.5, false, false, def.start, false, null);
  spelerInAuto(world, pv);
  world.player.x = pv.x; world.player.y = pv.y;
  const rv = M.spawnChaseVehicle(world, def, st);
  assert.ok(rv, 'de racer staat er');
  // eerst een paar seconden rijden: dan ligt zijn weg vast
  for (let tt = 0; tt < 4; tt += DT) { world.time = tt; rijSpeler(world, pv, DT, null); stap(world, DT); }
  const a = rv.angle, ahead = map.nearestRoadPoint(rv.x + Math.cos(a) * 70, rv.y + Math.sin(a) * 70, 30, true);
  assert.ok(ahead && ahead.road, 'een weg voor de limo');
  const blok = V.spawnVehicleOnRoad(map, ahead.road, false, () => 0.5, false, false, { ...ahead, angle: a }, false, null);
  // in de rechterbaan (zoals de auto die in Electron voor de limo stond, 1,5 tot 2,8 m rechts van hem)
  blok.x = ahead.x - Math.sin(a) * 1.5; blok.y = ahead.y + Math.cos(a) * 1.5; blok.angle = a; blok.road = null; blok.speed = 0; blok.plan = []; // achtergelaten, dwars noch weg
  world.vehicles.push(blok);
  const f0 = d2(rv, st.finish.x, st.finish.y);
  let voorbij = null;
  for (let tt = 4; tt < 120; tt += DT) {
    world.time = tt;
    rijSpeler(world, pv, DT, null);
    stap(world, DT);
    const fwd = (rv.x - blok.x) * Math.cos(a) + (rv.y - blok.y) * Math.sin(a);
    if (voorbij == null && fwd > 8) voorbij = tt;
  }
  const winst = f0 - d2(rv, st.finish.x, st.finish.y);
  log(`limo voorbij de stilstaande auto na ${voorbij == null ? '-' : voorbij.toFixed(0) + ' s'}; ${winst.toFixed(0)} m dichter bij de sluis, ${d2(rv, pv.x, pv.y).toFixed(0)} m van de speler, ${rv.offstage ? 'op papier' : 'op de weg'}`);
  assert.ok(voorbij != null, 'de limo komt langs de stilstaande auto');
  assert.ok(winst > 300, 'en rijdt door naar de sluis');
});

// --- M23 De colonne: de vrienden van Oma volgen de snackwagen naar Aduard, Hoogkerk en de Grote Markt ---------------------------
// F3r (#1460): alle drie de etappes achter elkaar, met zes zaden. Besluit coördinator: een etappe is in ongeveer 4 tot 6 minuten te
// rijden. Over de echte wegen zijn de etappes 4,7, 6,4 en 6,1 km (GPS): 4 tot 6 minuten is 13 tot 27 m/s gemiddeld, niet te halen met
// een trekker van 12 m/s en de bochten van de stad. De test eist daarom een gemiddelde van minstens M23_MIN_MS over de GPS-lengte
// (etappe 1: binnen 13 minuten; gemeten 9 tot 10,5 en de stad in etappe 3 rond 6,5 m/s) en niemand die uitvalt. De speler volgt de GPS en rijdt zoals de spelbot (botlogic.js convoyPace over
// convoyLinks: 15 m/s, rustiger als een schakel uitrekt, stilstaan bij een gat; rijGps).
const M23_MIN_MS = 6;
// besluit eigenaar 11-12: een etappe in 4 tot 6 minuten, met de doorrit van missions.js (skipAhead: na `after` s naar `keep` m voor het
// doel). De simulatie doet de doorrit net als de missie (convoyrules.js pointBeforeEnd en skipAheadDue, de colonne opnieuw achter de
// snackwagen) en eist per etappe hoogstens M23_MAX_S. Zonder skipAhead op een etappe geldt de oude eis (gemiddeld M23_MIN_MS).
const M23_MAX_S = 6 * 60;
const CRM = await import('../game/js/convoyrules.js');
const lengte = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
await t('m23', `M23 colonne: drie etappes met zes zaden, elk met de doorrit binnen ${M23_MAX_S / 60} minuten (zonder: gemiddeld ${M23_MIN_MS} m/s); niemand valt weg, niet door gebouw of water`, async () => {
  const defs = buildAkte5Defs({ map, walk, drive });
  const def = defs.find((d) => d.stages && d.stages.some((q) => q.kind === 'convoy' && q.first));
  const etappes = def.stages.filter((q) => q.kind === 'convoy');
  assert.equal(etappes.length, 3, 'drie etappes');
  const doelVan = (q) => {
    if (q.target.at) return q.target.at;
    const lm = (map.meta.landmarks || []).find((l) => l.name === q.target.landmark);
    assert.ok(lm, 'landmark ' + q.target.landmark);
    const [dx, dy] = q.target.off || [0, 0];
    return [lm.x + dx, lm.y + dy];
  };
  const doelen = etappes.map((q) => { const [x, y] = doelVan(q); const r = drive(x, y); return [r.x, r.y]; });
  const van = +(process.env.F3R_VAN || 1); // (diagnose: begin bij etappe van)
  const start = van > 1 ? { x: doelen[van - 2][0], y: doelen[van - 2][1] } : def.start;
  await laad([[start.x, start.y], ...doelen], 600);
  const zaden = process.env.F3N_SEED ? [+process.env.F3N_SEED] : [41, 42, 43, 44, 45, 46];
  const fouten = [];
  const eis = (c, m) => { if (!c) fouten.push(m); };
  for (const zaad of zaden) {
    reseed(Math.imul(zaad, 2654435761)); // (gespreid: zaden 41 en 43 gaven met de LCG hetzelfde spel)
    const rs = roadSpot(map, start.x, start.y, true);
    const world = nieuweWereld(rs.x, rs.y);
    const pv = V.spawnVehicleOnRoad(map, rs.road, false, () => 0.5, false, false, rs, false, identityModel('snackwagen'), Math.atan2(doelen[van - 1][1] - rs.y, doelen[van - 1][0] - rs.x));
    spelerInAuto(world, pv);
    world.player.x = pv.x; world.player.y = pv.y; world.player.angle = pv.angle;
    const lead = world.player;
    let c = C.startConvoy(world, undefined, { x: pv.x, y: pv.y, angle: pv.angle });
    assert.ok(c.members.length >= 5, `de colonne staat er (${c.members.length})`);
    const ms = c.members.map(() => meter());
    let split = null, tt = 0, maxLag = 0, waarschuwingen = 0;
    const rij = [], kms = [], max = [], sprongen = [];
    for (let e = van - 1; e < etappes.length && !split; e++) {
      const st = etappes[e], doel = doelen[e];
      let klaar = null, km = 0, px0 = pv.x, py0 = pv.y;
      // de speler volgt de GPS (het wegennet van de provincie), zoals een speler met de route op de kaart
      let gps = RG.roadPath(RG.snapRoad(pv.x, pv.y), RG.snapRoad(doel[0], doel[1]));
      if (verbose && !(gps && gps.length > 1)) log(`etappe ${e + 1}: geen GPS-route, recht op het doel af`);
      max.push(st.skipAhead ? M23_MAX_S : gps && gps.length > 1 ? lengte(gps) / M23_MIN_MS : 900);
      // de doorrit (missions.js skipAhead): het punt bij het begin van de etappe, de tegels daar alvast
      const skip = st.skipAhead ? CRM.pointBeforeEnd(gps, st.skipAhead.keep) : null;
      if (st.skipAhead) eis(!!skip, `zaad ${zaad}: etappe ${e + 1} heeft een doorritpunt`);
      if (skip) await laad([[skip.x, skip.y], doel], 600);
      let gesprongen = !skip;
      for (let te = 0; te < 1500; te += DT, tt += DT) {
        world.time = tt;
        if (st.limoAfter && te > st.limoAfter && !c.limo) C.spawnLimo(world, c, lead);
        const sc = C.convoyStatus(world, c, lead);
        const tempo = convoyPace(convoyLinks(pv, c.members.map((mm) => mm.v)), 15);
        const opDoel = Math.hypot(pv.x - doel[0], pv.y - doel[1]) < st.radius;
        rijGps(world, pv, DT, gps, opDoel || tempo < 0.5 ? 0 : tempo, { x: doel[0], y: doel[1] });
        const r = C.updateConvoy(DT, world, c, () => { waarschuwingen++; }, lead);
        if (!gesprongen && CRM.skipAheadDue({ t: te, after: st.skipAhead.after, near: sc.near, total: sc.total, speed: pv.speed, inCar: true, ready: true,
          distLead: Math.hypot(pv.x - doel[0], pv.y - doel[1]), distPoint: Math.hypot(skip.x - doel[0], skip.y - doel[1]) })) {
          // zoals missions.js: de colonne weg, de snackwagen op het punt (stil), de colonne er weer achter, de limo ook als die er al was
          gesprongen = true;
          const hadLimo = !!c.limo;
          C.disposeConvoy(world, c);
          pv.x = skip.x; pv.y = skip.y; pv.angle = skip.angle; pv.speed = 0; pv.road = null;
          world.player.x = pv.x; world.player.y = pv.y; world.player.angle = pv.angle;
          c = C.startConvoy(world, undefined, { x: pv.x, y: pv.y, angle: pv.angle });
          if (hadLimo) C.spawnLimo(world, c, lead);
          eis(c.members.length >= 5, `zaad ${zaad}: etappe ${e + 1}: de colonne staat er na de doorrit (${c.members.length})`);
          sprongen[e - van + 1] = te;
          gps = RG.roadPath(RG.snapRoad(pv.x, pv.y), RG.snapRoad(doel[0], doel[1]));
          px0 = pv.x; py0 = pv.y;
          continue;
        }
        if (process.env.F3R_WHY && Math.round(te / DT) % 60 === 0) { const w = c.members.reduce((b, mm) => ((mm.v.convoyLink || 0) > (b.v.convoyLink || 0) ? mm : b)); const v = w.v; log(`e${e + 1} t=${te.toFixed(0)} tempo ${tempo.toFixed(1)} leider ${pv.speed.toFixed(1)} | slechtste ${w.spec.name.slice(0, 6)} schakel ${(v.convoyLink || 0).toFixed(0)} v ${v.speed.toFixed(1)} cruise ${v.aiOpts && v.aiOpts.cruise ? v.aiOpts.cruise.toFixed(1) : '-'} top ${v.model.maxSpeed.toFixed(1)} why ${v._why} weg ${v.road ? v.road.cat + ' b' + v.road.width : '-'} lane ${v.laneMode || '-'} | ` + c.members.map((mm) => mm.spec.name.slice(0, 3) + ' ' + (mm.v.convoyLink || 0).toFixed(0) + '/' + mm.v.speed.toFixed(0)).join(' ')); }
        if (verbose && Math.round(te / DT) % 300 === 0) log(`etappe ${e + 1} t=${te.toFixed(0)} speler ${Math.hypot(pv.x - doel[0], pv.y - doel[1]).toFixed(0)} m van het doel, ${pv.speed.toFixed(1)} m/s, bij elkaar ${sc.near}/${sc.total}: ` + c.members.map((mm) => `${mm.spec.name.slice(0, 5)} ${d2(mm.v, pv.x, pv.y).toFixed(0)}m ${mm.v.speed.toFixed(1)}${mm.v.road ? '' : ' GEEN WEG'}`).join(', '));
        const dbg = process.env.F3N_LID && c.members.find((mm) => mm.spec.name.startsWith(process.env.F3N_LID));
        if (dbg && te === 0) log("  weg " + JSON.stringify(dbg.v.road.pts) + " dir " + dbg.v.dir + " seg " + dbg.v.segIdx + " ends " + JSON.stringify(map.roadsNear(dbg.v.x, dbg.v.y, 40).map((r) => [r.cat, r.width, r.name, r.pts.length, r.pts[0].map(Math.round), r.pts[r.pts.length - 1].map(Math.round)])));
        if (dbg && Math.round(te / DT) % 60 === 0) { const w = dbg.v, g = w.aiOpts && w.aiOpts.goal; log(`  ${dbg.spec.name} t=${te.toFixed(0)} (${w.x.toFixed(1)}, ${w.y.toFixed(1)}) ${w.speed.toFixed(1)} m/s cruise ${w.aiOpts && w.aiOpts.cruise != null ? w.aiOpts.cruise.toFixed(1) : '-'} weg ${w.road ? w.road.cat + ' ' + (w.road.name || '') + ' b' + w.road.width : '-'} doel ${g ? d2(w, g.x, g.y).toFixed(0) + ' m' : '-'} route ${w.routeEnd ? 'ja' : 'nee'} water ${inWater(w.x, w.y)} why ${w._why} lane ${w.laneMode} stuck ${(w.stuckFor || 0).toFixed(1)} blocked ${(w.blockedFor || 0).toFixed(1)}`); }
        stap(world, DT);
        km += Math.hypot(pv.x - px0, pv.y - py0); px0 = pv.x; py0 = pv.y;
        c.members.forEach((mm, i) => meet(ms[i], mm.v, DT));
        for (const mm of c.members) maxLag = Math.max(maxLag, mm.lagT || 0);
        if (r && r.split) { split = r.split; break; }
        if (opDoel && sc.near >= Math.ceil(sc.total * 0.7)) { klaar = te; break; }
      }
      rij.push(klaar); kms.push(km / 1000);
      if (verbose) log(`etappe ${e + 1}: ${(km / 1000).toFixed(2)} km gereden in ${klaar == null ? "-" : klaar.toFixed(0) + " s"}`);
      if (klaar == null) break;
    }
    log(`zaad ${zaad}: ` + rij.map((k, e) => `etappe ${e + van} ${k == null ? 'NIET klaar' : (k / 60).toFixed(1) + ' min'} (${kms[e].toFixed(1)} km${sprongen[e] != null ? ', doorrit na ' + sprongen[e].toFixed(0) + ' s' : ''})`).join(', ') + `; uiteen: ${split || "-"}, waarschuwingen ${waarschuwingen}, teruggezet ${c.regroups || 0}, langst ver achter ${maxLag.toFixed(1)} s`);
    if (verbose) c.members.forEach((mm, i) => log(`  ${mm.spec.name}: ${fmtM(ms[i])}`));
    eis(split == null, `zaad ${zaad}: niemand valt weg bij een speler die wacht`);
    eis(rij.length === etappes.length - van + 1, `zaad ${zaad}: alle etappes`);
    rij.forEach((k, e) => eis(k != null && k <= max[e], `zaad ${zaad}: etappe ${e + van} binnen ${max[e].toFixed(0)} s (${k == null ? 'niet klaar' : k.toFixed(0) + ' s'})`));
    ms.forEach((x, i) => { eis(x.gebouw === 0, `zaad ${zaad}: ${c.members[i].spec.name} door een gebouw`); eis(x.water === 0, `zaad ${zaad}: ${c.members[i].spec.name} door het water (${x.water} beelden, eerst ${x.natAt})`); });
    C.disposeConvoy(world, c);
  }
  assert.deepEqual(fouten, []);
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
    let tt = 0, best = Infinity;
    const max = call.until - world.time + E.CALL_GRACE_S; // tot de melding echt verloopt (emergency.js callExpired)
    for (; tt < max; tt += DT) {
      world.time = tt;
      if (verbose && Math.round(tt / DT) % 300 === 0) log(`  t=${tt.toFixed(0)} (${v.x.toFixed(0)}, ${v.y.toFixed(0)}) ${d2(v, call.x, call.y).toFixed(0)} m, ${v.speed.toFixed(1)} m/s, ${v.road ? v.road.cat + ' ' + (v.road.name || '') : 'GEEN WEG'}, route ${v.routeEnd ? 'ja' : 'nee'}, plan ${v.plan ? v.plan.length : 0}, doel (${call.x.toFixed(0)}, ${call.y.toFixed(0)})`);
      world.player.x = v.x + 40; world.player.y = v.y + 40;
      stap(world, DT);
      meet(m, v, DT);
      const dc = d2(v, call.x, call.y); best = Math.min(best, dc);
      if (E.callArrived(dc, v.stillFor || 0, best)) { aan++; tijden.push(tt); break; }
      if (E.callExpired(tt, call.until, d2(v, call.x, call.y), v.stillFor || 0)) break;
    }
    log(`rit ${k}: ${Math.round(Math.hypot(call.x - rp.x, call.y - rp.y))} m hemelsbreed, ${tijden.length && tijden[tijden.length - 1] === tt ? 'aan na ' + tt.toFixed(0) + ' s' : 'NIET aan'}; ${fmtM(m)}`);
    assert.equal(m.gebouw, 0, `rit ${k} door een gebouw`); assert.equal(m.water, 0, `rit ${k} door het water`);
  }
  assert.ok(ritten >= 5 && aan === ritten, `${aan}/${ritten} meldingen bereikt voordat de melding verliep`);
});

console.log(`aiopts_sim_test: ${n} ok, ${faal} mislukt`);
process.exit(faal ? 1 : 0);

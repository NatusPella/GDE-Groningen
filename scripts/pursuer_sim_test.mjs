// De achtervolger van M22 en M10 (F3l, kwaliteitsronde 0.70, #1460): een simulatie op de echte kaart met de echte verkeers-AI
// (vehicle.js updateTrafficAI, aangeroepen zoals de spellus van main.js dat doet: met { budget }), de echte rubber-band
// (pursuerpace.js) en het rechtop-af-sturen dichtbij (vehicle/pursuit.js). De speler is een auto die stilstaat, langzaam rijdt
// of vol gas geeft. Toetsen (op Standaard):
//   - de limo rijdt sneller dan gewoon verkeer (de spellus gaf zijn chase-opties vroeger weg: 7,5 m/s en weg bij de kruising);
//   - een stilstaande speler: de limo staat binnen 20 s op je bumper en houdt je daar tot "ingehaald" (de bumpertijd);
//   - een speler die langzaam rijdt (6 m/s): ingehaald binnen 45 s;
//   - een speler die vol gas rijdt: niet ingehaald;
//   - Ontspannen is trager dan Standaard, Uitdagend sneller; ver weg en lang genoeg: hij geeft op.
//   node scripts/pursuer_sim_test.mjs                     (zonder game/world met de provincie: alleen de pure delen)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/pursuer_sim_test.mjs [--verbose]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';

const verbose = process.argv.includes('--verbose');
let seed = 4242;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const { pursuerCruise, pursuerFarStep, pursuerGiveUpAfter, PURSUER_PACE } = await import('../game/js/pursuerpace.js');
const { pursueSpeed, pursueGap } = await import('../game/js/vehicle/pursuit.js');
const { scaleTimeLimit } = await import('../game/js/difficulty.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };

// --- puur -------------------------------------------------------------------------------------------------
t('rubber-band: stilstaan of langzaam rijden geeft de eigen cruise, hard rijden je snelheid plus de marge, met een plafond', () => {
  const b = { base: 13, refTop: 30, d: 20 };
  assert.equal(pursuerCruise({ ...b, refSpeed: 0, mode: 'standaard' }), 13);
  assert.equal(pursuerCruise({ ...b, d: 30, refSpeed: 15, mode: 'standaard' }), 15 + PURSUER_PACE.standaard.margin);
  assert.equal(pursuerCruise({ ...b, d: 6, refSpeed: 15, mode: 'standaard' }), 15, 'vlak achter je: jouw snelheid, geen marge');
  assert.ok(pursuerCruise({ ...b, refSpeed: 30, mode: 'standaard' }) < 30, 'vol gas: de limo blijft onder jouw topsnelheid');
  assert.ok(pursuerCruise({ ...b, refSpeed: 12, d: 120, mode: 'standaard' }) > pursuerCruise({ ...b, refSpeed: 12, mode: 'standaard' }), 'ver achter: wat harder');
});
t('de stand: Ontspannen trager, Uitdagend sneller', () => {
  for (const rs of [0, 10, 20]) {
    const o = { base: 13, refTop: 30, d: 30, refSpeed: rs };
    const [a, s, u] = ['ontspannen', 'standaard', 'uitdagend'].map((mode) => pursuerCruise({ ...o, mode }));
    assert.ok(a < s && s < u, `${rs} m/s: ${a.toFixed(1)} < ${s.toFixed(1)} < ${u.toFixed(1)}`);
  }
  assert.ok(scaleTimeLimit(5, 'ontspannen') > 5 && scaleTimeLimit(5, 'uitdagend') < 5, 'de bumpertijd schaalt met de stand');
});
t('opgeven: alleen ver weg en lang genoeg; dichterbij komen telt terug', () => {
  let f = 0;
  for (let k = 0; k < 100; k++) f = pursuerFarStep(f, 120, 140, 0.1);
  assert.ok(f < pursuerGiveUpAfter('standaard'), '10 s ver weg: nog niet');
  for (let k = 0; k < 30; k++) f = pursuerFarStep(f, 120, 140, 0.1);
  assert.ok(f >= pursuerGiveUpAfter('standaard'), '13 s ver weg: hij geeft op');
  for (let k = 0; k < 30; k++) f = pursuerFarStep(f, 30, 140, 0.1);
  assert.ok(f < pursuerGiveUpAfter('standaard'), 'weer dichtbij: de teller loopt terug');
  assert.ok(pursuerGiveUpAfter('ontspannen') < pursuerGiveUpAfter('uitdagend'));
});
t('rechtop-af: dichten tot de bumpers raken, dan je snelheid', () => {
  const gap = pursueGap({ model: { len: 5.6 } }, { model: { len: 5.4 } });
  assert.ok(gap > 5.5 && gap < 6, `bumpers raken op ${gap.toFixed(2)} m`);
  assert.equal(pursueSpeed(gap, gap, 0, 13), 0, 'tegen je bumper en je staat stil: hij staat ook');
  assert.ok(pursueSpeed(20, gap, 0, 13) > 5, 'op 20 m: hij komt eraan');
  assert.equal(pursueSpeed(20, gap, 20, 13), 13, 'nooit boven zijn cruise');
});

// --- de simulatie op de echte kaart ---------------------------------------------------------------------------
const env = process.env.GDE_PREBUILT_WORLD;
const root = env ? pathToFileURL(env.replace(/[\/]*$/, '/')) : new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log(`SKIP de simulatie: geen game/world met de provincie (of zet GDE_PREBUILT_WORLD); pursuer_sim_test: ${n} puur`);
  process.exit(0);
}
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const { buildAkte5Defs } = await import('../game/js/missions_akte5.js');
const { roadSpot } = await import('../game/js/missiontarget.js');
const V = await import('../game/js/vehicle.js');
const { identityModel } = await import('../game/js/vehicle_identity.js');

const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const at = (x, y) => ({ x, y });
const stages = buildAkte5Defs({ map, walk: at, drive: at }).find((d) => d.mid === 'luik').stages;
const k = stages.findIndex((s) => s.pursuer);
const P = stages[k].pursuer, eerste = stages[k - 1].target.at, tweede = stages[k].target.at;
const keys = new Set();
for (const p of [eerste, tweede, P.from]) for (let dx = -900; dx <= 900; dx += 100) for (let dy = -900; dy <= 900; dy += 100) {
  const [i, j] = G.tileIndexOf(p[0] + dx, p[1] + dy); const kk = G.tileKey(i, j); if (T.index.tiles[kk]) keys.add(kk);
}
await Promise.all([...keys].map((kk) => T.store.request(kk, { priority: -1 })));
map.tileQueue.run(1e9);

// Een rit: de speler begint bij de eerste bocht (daar begint de stap) en rijdt `speed` m/s (0: stil) de weg af, weg van de limo;
// de limo begint op P.from, zoals spawnPursuer hem neerzet. Geeft wanneer hij op je bumper stond en wanneer je ingehaald bent.
function rit(speed, mode = 'standaard', T = 60) {
  const g1 = map.nearestRoadPoint(eerste[0], eerste[1], 200, true);
  // de kant op weg van de limo (die komt van P.from)
  const pv = V.spawnVehicleOnRoad(map, g1.road, false, () => 0.5, false, false, g1, false, identityModel('snackwagen'), Math.atan2(g1.y - P.from[1], g1.x - P.from[0]));
  pv.driver = 'player';
  const far = { x: pv.x + Math.cos(pv.angle) * 3000, y: pv.y + Math.sin(pv.angle) * 3000 };
  const world = { map, vehicles: [pv], pedestrians: [], bullets: [], particles: [], time: 0, wanted: 0, player: { x: pv.x, y: pv.y, inVehicle: pv, radius: 0.35 }, addMessage() {}, stats: {}, props: [] };
  const spot = roadSpot(map, P.from[0], P.from[1], true);
  let v = null;
  for (const pick of [0.1, 0.9]) {
    v = V.spawnVehicleOnRoad(map, spot.road, false, () => pick, false, false, spot, false, { ...P.model });
    if (spot.road.oneway || Math.cos(v.angle - Math.atan2(pv.y - v.y, pv.x - v.x)) > 0) break;
  }
  v.missionCar = true; v.chaseDodge = true;
  world.vehicles.push(v);
  const top = V.speedCap(pv);
  const opts = (d) => ({ goal: { x: pv.x, y: pv.y }, chase: true, cruise: pursuerCruise({ base: P.cruise, refSpeed: pv.speed, refTop: top, d, mode }), pursue: pv });
  v.aiOpts = opts(Math.hypot(pv.x - v.x, pv.y - v.y));
  const DT = 1 / 30, caughtFor = scaleTimeLimit(P.caughtFor, mode);
  let goalT = 0, caughtT = 0, bumper = null, caught = null, vmax = 0, dmin = Infinity, farT = 0, lost = null;
  for (let tt = 0, f = 0; tt < T; tt += DT, f++) {
    world.time = tt;
    const d = Math.hypot(pv.x - v.x, pv.y - v.y);
    if ((goalT -= DT) <= 0) { goalT = 0.4; v.aiOpts = opts(d); }
    if (speed > 0) V.updateTrafficAI(pv, DT, map, world, Math.random, { goal: far, chase: true, cruise: speed });
    else pv.applyControls(DT, 0, 0, 1);
    world.player.x = pv.x; world.player.y = pv.y;
    V.updateTrafficAI(v, DT, map, world, Math.random, { budget: { left: 8 } }); // zoals main.js
    V.resolveVehicleBuildingCollision(v, map, DT);
    V.resolveVehicleVehicleCollisions(world.vehicles, world);
    vmax = Math.max(vmax, v.speed); dmin = Math.min(dmin, d);
    const close = d < Math.max(P.caught, pursueGap(v, pv) + 1.2);
    if (close && bumper == null) bumper = tt;
    caughtT = close ? caughtT + DT : Math.max(0, caughtT - DT * 0.7);
    if (caughtT > caughtFor && caught == null) caught = tt;
    farT = pursuerFarStep(farT, d, P.shake, DT);
    if ((d > P.shake || farT > pursuerGiveUpAfter(mode)) && lost == null) lost = tt;
    if (verbose && f % 30 === 0) console.log(`     ${mode} ${speed} t=${tt.toFixed(0)} d=${d.toFixed(1)} limo=${v.speed.toFixed(1)} speler=${pv.speed.toFixed(1)} direct=${!!v._pursueDirect}`);
    if (caught != null || lost != null) break;
  }
  return { bumper, caught, vmax, dmin, lost };
}
const fmt = (r) => `op de bumper ${r.bumper == null ? '-' : r.bumper.toFixed(1) + ' s'}, ingehaald ${r.caught == null ? '-' : r.caught.toFixed(1) + ' s'}, kwijt ${r.lost == null ? '-' : r.lost.toFixed(1) + ' s'}, limo max ${r.vmax.toFixed(1)} m/s, dichtst ${r.dmin.toFixed(1)} m`;
const res = {};

t('stilstaan (Standaard): de limo staat binnen 20 s op je bumper en haalt je in (hij rijdt niet langs je en niet weg)', () => {
  const r = res.stil = rit(0);
  console.log('     ' + fmt(r));
  assert.ok(r.bumper != null && r.bumper < 20, `op de bumper na ${r.bumper}`);
  assert.ok(r.caught != null && r.caught < 20 + scaleTimeLimit(P.caughtFor, 'standaard'), `ingehaald na ${r.caught}`);
});
t('langzaam rijden (6 m/s, Standaard): ingehaald binnen 45 s', () => {
  const r = res.langzaam = rit(6);
  console.log('     ' + fmt(r));
  assert.ok(r.caught != null && r.caught < 45, fmt(r));
});
t('vol gas (Standaard): de limo jaagt harder dan gewoon verkeer, maar haalt je niet in', () => {
  const r = res.vol = rit(32);
  console.log('     ' + fmt(r));
  assert.ok(r.vmax > 12, `de limo reed hooguit ${r.vmax.toFixed(1)} m/s (gewoon verkeer: 7,5; zo reed hij toen de spellus zijn chase-opties weggaf)`);
  assert.equal(r.caught, null, fmt(r));
});
t('Ontspannen: bij langzaam rijden later of niet ingehaald dan op Standaard', () => {
  const r = res.ontspannen = rit(6, 'ontspannen');
  console.log('     ' + fmt(r));
  assert.ok(r.caught == null || r.caught > res.langzaam.caught, fmt(r));
});
console.log(`pursuer_sim_test: ${n}/8`);

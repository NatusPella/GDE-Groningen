// Vaste bewoners op de echte tegels (#1314): het rooster van 72 bewoners uit de plekken van het centrum, en wandelaars die ze
// overnemen en hun rooster lopen. Volgt vijf bewoners op een maandag: elk uur klopt hun bestemming met het rooster.
//   node scripts/residents_wereld_test.mjs [--secs=120]
// Slaat over zonder game/world (GAME_WORLD of een gebouwde wereld).
import './node3d.mjs';
const secsArg = process.argv.find((a) => a.startsWith('--secs='));
const TT = secsArg ? +secsArg.slice(7) : 120;
let seed = +(process.env.SEED || 11);
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
let virtueleMs = 0;
try { performance.now = () => virtueleMs; } catch (e) { /* oudere Node */ }
await import('../game/js/player.js');
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP residents_wereld_test: geen game/world'); process.exit(0); }
const map = T.world;
const P = await import('../game/js/pedestrians.js');
const R = await import('../game/js/pedroutes.js');
const TL = await import('../game/js/trafficlights.js');
const RES = await import('../game/js/residents.js');
const { weekdayOfGameDay } = await import('../game/js/dailyrhythm.js');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };
const DT = 1 / 30, CX = 192, CY = 138;
await loadArea(T, [CX - 600, CY - 600, CX + 600, CY + 600]);
const q = map.nearestRoadPoint(CX, CY, 300, true);
const sx = q ? q.x : CX, sy = q ? q.y : CY;
function makeWorld(hour, day) {
  const w = { map, vehicles: [], pedestrians: [], bullets: [], particles: [], props: [], wildlife: [], time: 0, wanted: 0, stats: {}, audioEvents: [], addMessage() {},
    weapon: 'fists', input: { mouse: { down: false, rightDown: false }, keys: {} }, player: { x: sx, y: sy, angle: 0, inVehicle: null, radius: 0.35, health: 100, speed: 0 },
    dayNight: { hour }, calendar: { day }, weather: { wet: 0 } };
  TL.initTrafficLights(w);
  return w;
}

// 1 een korte loop om de pool te bouwen
const w0 = makeWorld(8, 4);
for (let t = 0; t < 5; t += DT) { virtueleMs = t * 1000; w0.time = t; TL.updateTrafficLights(DT, w0); P.updatePedestrians(DT, w0); }
const roster = R.residentRoster(map);
ok(roster.length === 72, '72 bewoners uit de echte plekken', String(roster.length));
ok(roster.every((r) => r.home && Number.isFinite(r.home.x)), 'iedereen heeft een huis');
ok(roster.filter((r) => r.work).length >= 50, 'de meesten hebben een werkplek', String(roster.filter((r) => r.work).length));
const near = roster.filter((r) => r.work && Math.hypot(r.work.x - r.home.x, r.work.y - r.home.y) <= 1600).length;
ok(near >= roster.filter((r) => r.work).length * 0.8, 'werk ligt bij het huis in de buurt', `${near}`);
console.log(`  ${roster.length} bewoners, ${roster.filter((r) => r.work).length} met werk`);

// 2 dag 4 = maandag: bewoners nemen wandelaars over en lopen naar hun rooster
for (const [label, hour] of [['ochtendspits 08.00', 8], ['lunch 12.30', 12.5], ['avond 20.30', 20.5]]) {
  const stats = R.pedRhythmStats();
  const before = { claims: stats.resClaims, trips: stats.resTrips };
  const w = makeWorld(hour, 4);
  const seen = new Map();
  // 's avonds is bijna iedereen thuis en hoeft niemand ergens heen: daar duurt het langer voor een wandelaar een bewoner overneemt
  const duur = hour >= 20 ? TT * 3 : TT;
  for (let t = 0; t < duur; t += DT) {
    virtueleMs = t * 1000; w.time = t; w.dayNight.hour = hour;
    TL.updateTrafficLights(DT, w);
    P.updatePedestrians(DT, w);
    if (w.particles.length > 200) w.particles.length = 0;
    if (w.audioEvents.length > 100) w.audioEvents.length = 0;
    for (const p of w.pedestrians) if (p.resId !== undefined && p.resId !== null) seen.set(p.resId, p);
  }
  const claims = stats.resClaims - before.claims, trips = stats.resTrips - before.trips;
  let match = 0, total = 0;
  for (const [id, p] of seen) {
    const nav = p.nav; const dest = nav && ((nav.route && nav.route.dest) || nav.pending);
    if (!dest || dest.kind === 'street') continue;
    total++;
    // de wandelaar leest de weekdag van de speldag (dag 4 = maandag = 1), niet het dagnummer zelf
    const b = RES.residentBlock(roster[id], hour, weekdayOfGameDay(4));
    if (b && Math.hypot(b.place.x - dest.x, b.place.y - dest.y) < 2) match++;
  }
  console.log(`  ${label}: ${claims} bewoners overgenomen, ${trips} bestemmingen uit het rooster; ${match}/${total} routes eindigen op de rooster-plek`);
  ok(claims >= 1, `${label}: minstens een wandelaar neemt een bewoner over`, String(claims));
  ok(total === 0 || match / total >= 0.8, `${label}: routes van bewoners volgen het rooster`, `${match}/${total}`);
}

// 3 de dag door: vijf bewoners op maandag, de plek volgens het rooster wisselt logisch
const five = roster.filter((r) => r.work && r.arche !== 'nachtwerker').slice(0, 5);
for (const r of five) {
  const kinds = [];
  for (let h = 6; h < 24; h += 0.25) { const k = RES.residentBlock(r, h, 1).kind; if (kinds[kinds.length - 1] !== k) kinds.push(k); }
  ok(kinds[0] === 'huis' && kinds.length >= 2 && kinds.length <= 9, `${r.name} (${r.label}): ${kinds.join(' > ')}`);
  console.log(`  ${r.name} (${r.label}) maandag: ${RES.describeDay(r, 1)}`);
}
console.log(`residents_wereld_test: ${n - fails}/${n} controles`);
process.exit(fails ? 1 : 0);

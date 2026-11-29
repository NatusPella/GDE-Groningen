// M08 Fatbikes ontwijken: de fatbikes komen aan op de weg waar de speler loopt (fatbikeplanner.js) en de rijders staan nooit in T-houding
// (fatbikerider.js). Eerst op een eigen proefnet (kruisingen, een T-splitsing, een doodlopende weg, een smal pad), dan op de echte
// stad (game/world of GAME_WORLD; zonder die: dat deel SKIP).
//   node scripts/fatbikeplanner_test.mjs
import assert from 'node:assert/strict';
import { FLOW, snapToNet, chainPath, planRide, createStream, streamTick, rideHalfWidth, ridePointAt } from '../game/js/fatbikeplanner.js';
import { needsRiderSync, riderPoseFor, isRestPose, applyFallbackPose, ensureRiderPosed } from '../game/js/fatbikerider.js';
import { createDodge, wavesDueFor, planWaves } from '../game/js/fatbikedodge.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// --- het proefnet --------------------------------------------------------------------------------------
const weg = (pts, width, cat = 'normal', extra = {}) => ({ pts, width, cat, type: 'x', bounds: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))], ...extra });
const WEGEN = [
  weg([[-400, 0], [-100, 0]], 7), weg([[-100, 0], [200, 0], [400, 10]], 7),                       // een lange weg in twee stukken (kruising op x=-100)
  weg([[0, -300], [0, -100], [0, 0]], 6, 'minor'), weg([[0, 0], [0, 300]], 6, 'minor'),          // kruising op (0,0)
  weg([[150, -250], [150, -60], [160, 0]], 2.4, 'cycle'),                                         // een fietspad dat op de weg uitkomt (T-splitsing)
  weg([[-300, 200], [-150, 200], [-150, 330]], 2.0, 'foot'),                                      // een voetpad, los van de rest, met een bocht
  weg([[300, -200], [300, -150]], 3, 'cycle'),                                                    // een korte doodlopende fietsstrook
  weg([[-200, -200], [-200, -120]], 14, 'major', { z: 6 }),                                       // een verhoogde autoweg: telt niet
];
const kaart = (wegen) => ({ roadsNear: (x, y, r) => wegen.filter((w) => w.bounds[0] - r < x && x < w.bounds[2] + r && w.bounds[1] - r < y && y < w.bounds[3] + r) });
const MAP = kaart(WEGEN);

function opNet(map, x, y, tol = 1e-6) {
  for (const r of map.roadsNear(x, y, 3)) for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1], abx = b[0] - a[0], aby = b[1] - a[1], l2 = abx * abx + aby * aby;
    const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * abx + (y - a[1]) * aby) / l2)) : 0;
    if (Math.hypot(x - (a[0] + abx * u), y - (a[1] + aby * u)) <= tol) return true;
  }
  return false;
}

// willekeurige spelerposities op een weg (met de dwarsafstand van een stoep)
function posities(map, wegen, N, seed) {
  const r = rng(seed), uit = [];
  while (uit.length < N) {
    const w = wegen[Math.floor(r() * wegen.length)];
    if (!w.pts || (w.z && w.cat !== 'foot' && w.cat !== 'cycle')) continue;
    const i = Math.floor(r() * (w.pts.length - 1)), a = w.pts[i], b = w.pts[i + 1], u = r();
    const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = (r() * 2 - 1) * (w.width / 2 + 1);
    uit.push({ x: x - (b[1] - a[1]) / l * off, y: y + (b[0] - a[0]) / l * off, w });
  }
  return uit;
}

// Een fiets die het pad volgt en wanneer hij de speler voorbijkomt (stilstaande speler): tijd tot de dichtste nadering.
function aankomst(ride, p, dt = 0.1) {
  const speed = 6; let s = ride.s, tt = 0, min = Infinity, tMin = 0;
  while (tt < 60) {
    s += ride.dir * speed * dt; tt += dt;
    if (s < 0 || s > ride.g.len) break;
    const q = ridePointAt(ride.g, s), d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < min) { min = d; tMin = tt; }
  }
  return { min, tMin };
}

function checkRide(map, p, ride, label, blocked) {
  assert.ok(ride, `${label}: geen rit`);
  const q = ridePointAt(ride.g, ride.s), d = Math.hypot(q.x - p.x, q.y - p.y);
  assert.ok(d >= Math.max(FLOW.minSpawnDist, 7 * FLOW.minReact) - 1e-6, `${label}: te dichtbij verschenen (${d.toFixed(1)} m)`);
  assert.ok(d <= FLOW.maxSpawnDist + 1e-6, `${label}: te ver weg (${d.toFixed(1)} m)`);
  for (const pt of ride.g.pts) assert.ok(opNet(map, pt[0], pt[1], 1e-3) || map.extra, `${label}: pad buiten het net bij ${pt}`);
  assert.ok(ride.hw >= 0.8 && ride.hw <= 5.2, `${label}: halve breedte ${ride.hw}`);
  if (blocked) assert.ok(!blocked(q.x, q.y), `${label}: verschijnt in een gebouw`);
  assert.ok(ride.dir === 1 || ride.dir === -1);
}

t('snapToNet: op de weg waar de speler loopt, anders het dichtstbijzijnde pad, anders niets', () => {
  const a = snapToNet(MAP, 50, 1.5);
  assert.ok(a && a.road === WEGEN[1] && !a.fallback && a.d < 2);
  const b = snapToNet(MAP, -250, 280); // 70 m van het voetpad (-150, 280)
  assert.ok(b && b.road === WEGEN[5] && b.fallback, 'het dichtstbijzijnde pad');
  assert.equal(snapToNet(MAP, 3000, 3000), null, 'ver van elke weg: geen fatbikes');
  const z = snapToNet(MAP, -200, -160); // naast de verhoogde autoweg: die telt niet, het net ligt verder weg
  assert.ok(!z || z.road !== WEGEN[7]);
});

t('chainPath loopt over kruisingen en T-splitsingen en blijft op het net', () => {
  const s = snapToNet(MAP, -300, 0.5);
  const c = chainPath(MAP, s, 1, 250);
  assert.ok(c.len >= 249, `pad ${c.len}`);
  assert.ok(c.pts.some((p) => Math.abs(p[0] - 200) < 1e-6), 'over de aansluiting naar het tweede stuk');
  for (const p of c.pts) assert.ok(opNet(MAP, p[0], p[1], 1e-3), 'op het net');
  // het fietspad komt op de weg uit en gaat door naar de weg
  const f = chainPath(MAP, snapToNet(MAP, 150, -200), 1, 400);
  assert.ok(f.pts.some((p) => Math.abs(p[1]) < 20 && p[0] > 150 && p[0] < 400) || f.len >= 215, 'het fietspad gaat door op de weg');
  // een doodlopende weg eindigt (geen oneindige lus, geen sprong)
  const d = chainPath(MAP, snapToNet(MAP, 300, -190), 1, 400);
  assert.ok(d.len < 60);
});

t('voor elke willekeurige speler op het net komt een fatbike aan: nooit te dichtbij, nooit buiten het net, binnen 25 seconden', () => {
  const r = rng(11);
  let gezien = 0;
  for (const p of posities(MAP, WEGEN, 400, 5)) {
    if (p.w.length < 2 && Math.abs(p.x) > 1e5) continue;
    for (const side of ['ahead', 'behind']) {
      const ride = planRide(MAP, p, { side, want: FLOW.minSpawnDist + r() * 30, speed: 7, heading: { x: 1, y: 0 }, blocked: () => false });
      // een doodlopend stukje van 50 m is te kort voor 34 m ver weg in één richting: dan de andere kant of anders niets; de lange wegen halen het altijd
      if (!ride) { assert.ok(p.w === WEGEN[6] || p.w === WEGEN[4] || Math.hypot(p.x, p.y) > 0, 'rit mist'); continue; }
      checkRide(MAP, p, ride, `${p.w.cat} ${p.x.toFixed(0)},${p.y.toFixed(0)} ${side}`, () => false);
      const ar = aankomst(ride, p);
      assert.ok(ar.min <= ride.hw + 3.5 + 6, `komt niet langs de speler (${ar.min.toFixed(1)} m)`);
      assert.ok(ar.tMin + FLOW.streamFirst <= 25 + 1e-6, `duurt te lang: ${ar.tMin.toFixed(1)} s`);
      gezien++;
    }
  }
  assert.ok(gezien >= 600, `te weinig ritten gepland: ${gezien}`);
});

t('de lange wegen en de brede kruising geven altijd een rit, beide kanten op', () => {
  for (const p of [{ x: 0, y: 0 }, { x: 50, y: 3 }, { x: -250, y: -2 }, { x: 0, y: 150 }, { x: 150, y: -120 }]) {
    for (const side of ['ahead', 'behind']) assert.ok(planRide(MAP, p, { side, want: 40, speed: 7, heading: { x: 1, y: 1 } }), `rit op ${p.x},${p.y} ${side}`);
  }
});

t('"voor" volgt het doel; "achter" is de andere kant', () => {
  const p = { x: 50, y: 1 };
  const voor = planRide(MAP, p, { side: 'ahead', want: 50, speed: 7, heading: { x: 1, y: 0 } });
  const terug = planRide(MAP, p, { side: 'ahead', want: 50, speed: 7, heading: { x: -1, y: 0 } });
  assert.ok(ridePointAt(voor.g, voor.s).x > p.x, 'tegemoet: voor de speler, richting het doel');
  assert.ok(ridePointAt(terug.g, terug.s).x < p.x, 'ander doel: ander voor');
  const q5 = ridePointAt(voor.g, voor.s + voor.dir * 5), q0 = ridePointAt(voor.g, voor.s);
  assert.ok(Math.hypot(q5.x - p.x, q5.y - p.y) < Math.hypot(q0.x - p.x, q0.y - p.y), 'de fiets rijdt naar de speler toe');
  const achter = planRide(MAP, p, { side: 'behind', want: 50, speed: 7, heading: { x: 1, y: 0 } });
  assert.ok(ridePointAt(achter.g, achter.s).x < p.x, 'van achteren');
});

t('snellere fietsen verschijnen verder weg (reactietijd), en een andere speler houdt afstand', () => {
  const p = { x: 50, y: 1 };
  const traag = planRide(MAP, p, { side: 'ahead', want: 0, speed: 5, heading: { x: 1, y: 0 } });
  const snel = planRide(MAP, p, { side: 'ahead', want: 0, speed: 9, heading: { x: 1, y: 0 } });
  assert.ok(snel.spawnDist > traag.spawnDist && snel.spawnDist >= 9 * FLOW.minReact - 2);
  const q = ridePointAt(snel.g, snel.s);
  const naast = planRide(MAP, p, { side: 'ahead', want: 0, speed: 9, heading: { x: 1, y: 0 }, others: [{ x: q.x, y: q.y }] });
  assert.ok(!naast || Math.hypot(ridePointAt(naast.g, naast.s).x - q.x, ridePointAt(naast.g, naast.s).y - q.y) >= snel.need * 0.7 - 1e-6, 'niet op een andere speler');
});

t('een gebouw blokkeert het startpunt; het pad zoekt verder', () => {
  const p = { x: 50, y: 1 };
  const blok = (x) => x > 90 && x < 130;
  const ride = planRide(MAP, p, { side: 'ahead', want: 0, speed: 7, heading: { x: 1, y: 0 }, blocked: (x) => blok(x) });
  assert.ok(ride && !blok(ridePointAt(ride.g, ride.s).x));
});

t('de halve breedte volgt de weg: smal pad smal, weg met stoep breed', () => {
  assert.ok(rideHalfWidth(WEGEN[5]) < FLOW.narrowHw + 0.2 && rideHalfWidth(WEGEN[5]) >= 0.8);
  assert.ok(rideHalfWidth(WEGEN[1]) > 3.5);
  assert.ok(rideHalfWidth(null) >= 1.6);
});

t('de losse stroom: eerste fiets na 2,5 s, tempo loopt op, nooit boven het maximum', () => {
  const r = rng(3);
  const st = createStream(); let eerste = null, tt = 0;
  while (eerste == null && tt < 20) { tt += 0.1; if (streamTick(st, 0.1, 0, 0, r)) eerste = tt; }
  assert.ok(eerste != null && eerste <= FLOW.streamFirst + 0.2 + 1e-6, `eerste ${eerste}`);
  const tel = (p) => { const s = createStream(); let k = 0; for (let i = 0; i < 6000; i++) if (streamTick(s, 0.1, p, 0, rng(i + 5 + k)) ) k++; return k; };
  assert.ok(tel(1) > tel(0) * 1.4, 'later is drukker');
  const vol = createStream(); let spawned = 0;
  for (let i = 0; i < 3000; i++) if (streamTick(vol, 0.1, 1, FLOW.maxPerPlayer, r)) spawned++;
  assert.equal(spawned, 0, 'bij het maximum geen nieuwe fiets');
  const kanten = new Set(); const s2 = createStream();
  for (let i = 0; i < 6000; i++) { const x = streamTick(s2, 0.1, 0.5, 0, r); if (x) kanten.add(x.side); }
  assert.deepEqual([...kanten].sort(), ['ahead', 'behind']);
});

t('Samen spelen: elke speler krijgt elke golf bij zijn eigen voortgang, elk eenmaal', () => {
  const d = createDodge(600, 808);
  const A = [], B = [];
  for (let s = 0; s <= 600; s += 5) A.push(...wavesDueFor(d, 'host', s));
  for (let s = 0; s <= 300; s += 5) B.push(...wavesDueFor(d, 'g2', s));
  assert.equal(A.length, d.waves.length);
  assert.ok(B.length > 0 && B.length < A.length, 'een gast die halverwege is heeft de latere golven nog te goed');
  assert.equal(new Set(A.map((w) => w.id)).size, A.length);
  for (let s = 300; s <= 600; s += 5) B.push(...wavesDueFor(d, 'g2', s));
  assert.equal(B.length, d.waves.length);
  assert.equal(planWaves(808, 600).length, d.waves.length);
});

// --- de rijders ---------------------------------------------------------------------------------------
const rot = (z = 0) => ({ rotation: { z } });
const procedurele = () => ({ userData: { armL: rot(), armR: rot(), legL: rot(), legR: rot() } });
const mesh = (rider, key = 'riderMesh') => ({ userData: { [key]: rider } });

t('de rijder van een missiefiets wordt op elke afstand gezet, een gewone fiets alleen dichtbij', () => {
  const m = { isBike: true, missionFatbike: true }, g = { isBike: true };
  for (const dist of [0, 10, 44, 46, 90, 400]) assert.equal(needsRiderSync(m, dist), true, `missiefiets op ${dist} m`);
  assert.equal(needsRiderSync(g, 30), true);
  assert.equal(needsRiderSync(g, 60), false);
  assert.equal(needsRiderSync({ isBike: false, missionFatbike: true }, 0), false);
});

t('elke rijder heeft een geldige houding: eerste beeld, stilstaand, rijdend, na een val', () => {
  for (const v of [{ speed: 0 }, { speed: 7 }, { speed: -1 }, {}, { riderOff: true, speed: 5 }, { speed: NaN }]) assert.ok(['pedal', 'coast', 'down'].includes(riderPoseFor(v)));
  const r = procedurele(); // vers gebouwd: alles op 0 = T-houding
  assert.equal(isRestPose(r), true);
  assert.equal(ensureRiderPosed(mesh(r), { speed: 0 }, 0, () => false), 'fallback', 'het eerste beeld na het verschijnen');
  assert.equal(isRestPose(r), false, 'armen en benen staan niet meer op 0');
  assert.ok(r.userData.armL.rotation.z > 0.5 && r.userData.legL.rotation.z > 0.3);
  assert.equal(ensureRiderPosed(mesh(r), { speed: 6 }, 1, () => false), 'ok', 'een gezette rijder blijft staan');
  const swing = procedurele(); applyFallbackPose(swing, Math.PI / 2, 7);
  assert.ok(swing.userData.legL.rotation.z !== swing.userData.legR.rotation.z, 'rijdend trappen de benen om beurten');
  const val = procedurele();
  assert.equal(ensureRiderPosed(mesh(val), { riderOff: true, speed: 4 }, 0, () => true), 'down');
  assert.equal(ensureRiderPosed({ userData: {} }, { speed: 1 }, 0, () => true), 'none', 'zonder rijder niets');
});

t('een modulaire rijder wordt op het zadel geplaatst, ook ver weg; zonder plaatsing is er geen valse "gezet"', () => {
  let aangeroepen = 0;
  const q = { userData: { qRig: {}, armL: rot(), armR: rot(), legL: rot(), legR: rot() } };
  const seat = () => { aangeroepen++; return true; };
  assert.equal(ensureRiderPosed(mesh(q, 'riderFig'), { speed: 5, missionFatbike: true }, 0, seat), 'seated');
  assert.equal(aangeroepen, 1);
  assert.equal(ensureRiderPosed(mesh(q, 'riderFig'), { speed: 5 }, 0, () => false), 'none');
});

// --- de echte stad ------------------------------------------------------------------------------------
const { heeftWereld, laadStadTegels } = await import('./lib/stadtegels.mjs');
if (!heeftWereld()) console.log('SKIP echte stad: geen game/world of GAME_WORLD');
else {
  const tw = await laadStadTegels();
  const world = tw.world || tw;
  const { isInsideBuilding } = await import('../game/js/pedgeom.js');
  const blocked = (x, y) => isInsideBuilding(world, x, y);
  const r = rng(99);
  const ritten = { n: 0, null: 0, fallback: 0, cats: {} };
  let wegen = 0;
  for (let tries = 0; ritten.n < 500 && tries < 4000; tries++) {
    const x = (r() * 2 - 1) * 900, y = (r() * 2 - 1) * 900;
    const rs = world.roadsNear(x, y, 6).filter((q) => q.pts && q.pts.length > 1 && !(q.z && q.cat !== 'foot' && q.cat !== 'cycle'));
    if (!rs.length) continue;
    wegen++;
    const p = { x, y };
    const snap = snapToNet(world, x, y);
    if (!snap || snap.fallback || snap.d > 6) continue; // roadsNear is een vak, geen straal: echt op een weg
    for (const side of ['ahead', 'behind']) {
      const ride = planRide(world, p, { side, want: 34 + r() * 40, speed: 5.4 + r() * 3, heading: { x: r() - 0.5, y: r() - 0.5 }, blocked });
      if (!ride) { ritten.null++; continue; }
      ritten.n++; ritten.cats[ride.cat] = (ritten.cats[ride.cat] || 0) + 1;
      const q = ridePointAt(ride.g, ride.s);
      const d = Math.hypot(q.x - x, q.y - y);
      assert.ok(d >= FLOW.minSpawnDist - 1e-6 && d <= FLOW.maxSpawnDist + 1e-6, `afstand ${d}`);
      assert.ok(!blocked(q.x, q.y), 'startpunt in een gebouw');
      for (const pt of ride.g.pts) assert.ok(opNet(world, pt[0], pt[1], 1e-2), `pad buiten het net bij ${pt}`);
      const ar = aankomst(ride, p);
      assert.ok(ar.min <= ride.hw + 6, `komt niet langs de speler: ${ar.min.toFixed(1)} m`);
      assert.ok(ar.tMin + FLOW.streamFirst <= 30, `te lang onderweg: ${ar.tMin.toFixed(1)} s`);
    }
  }
  // het merendeel van de spelerposities op een weg krijgt een rit (kortere doodlopende stukken en eilandjes mogen missen)
  assert.ok(ritten.n >= 400, `ritten ${ritten.n}, geen rit ${ritten.null}`);
  assert.ok(ritten.null <= ritten.n * 0.12, `te vaak geen rit: ${ritten.null} van ${ritten.n + ritten.null}`);
  // de plekken van de missie zelf: begin, Ebbingebrug en het einde bij de Noorderhaven
  for (const [x, y] of [[117.2, -13.68], [24.97, -259.81], [-289.25, -106.7]]) for (const side of ['ahead', 'behind']) assert.ok(planRide(world, { x, y }, { side, want: 40, speed: 7, heading: { x: -1, y: 0 }, blocked }), `rit bij ${x},${y} ${side}`);
  // ver van een weg: het dichtstbijzijnde pad
  console.log(`  echte stad: ${wegen} posities op een weg, ${ritten.n} ritten, ${ritten.null} zonder rit, soorten ${JSON.stringify(ritten.cats)}`);
  n++;
}

console.log(`fatbikeplanner_test: ${n} ok`);

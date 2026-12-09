// Kwaliteitsronde 0.70 (S11b, #1478, rijden-overig taak 1-3): de oplegger van Hunze Vrachtvervoer staat bij de laaddeur van een
// loods (koppelen is een achteruitmanoeuvre), je lost achteruit tegen een laaddeur bij de klant, en de bak gaat niet door een gevel.
// Pure test op een nepkaart (freightdock.js) en de echte bijbaan (sidejob_vracht.js, met scripts/node3d.mjs in Node te laden).
//   node scripts/freightdock_test.mjs
import './node3d.mjs';
const F = await import('../game/js/freightdock.js');
const { TRAILER_KINDS, newTrailer } = await import('../game/js/semitrailer.js');
const job = (await import('../game/js/sidejob_vracht.js')).default;

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };
const box = (x0, y0, x1, y1, type = 'warehouse') => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], bounds: [x0, y0, x1, y1], type });
const mapOf = (buildings) => ({
  buildingsNear: (x, y, r) => buildings.filter((b) => b.bounds[0] <= x + r && b.bounds[2] >= x - r && b.bounds[1] <= y + r && b.bounds[3] >= y - r),
  inWaterRaw: () => false,
  isInWater: () => false,
  nearestRoadPoint: (x, y) => ({ x, y: 0, road: { pts: [[x - 50, 0], [x + 50, 0]], width: 7, cat: 'normal' } }),
  roadsNear: () => [],
  isOnBridge: () => false,
});
const spec = TRAILER_KINDS.koel;

// --- trailerHitsBuilding en trailerRear ---------------------------------------------------------------
const loods = box(20, 10, 60, 40);
const m1 = mapOf([loods]);
ok(!F.trailerHitsBuilding(m1, newTrailer('koel', 30, 0, 0)), 'een oplegger op de weg naast de loods raakt niets');
ok(F.trailerHitsBuilding(m1, newTrailer('koel', 40, 12, 0)), 'een oplegger die 2 m de loods in steekt raakt de gevel');
const kop = newTrailer('koel', 0, 0, Math.PI); // de neus naar het westen: de bak ligt naar het oosten
ok(Math.abs(F.trailerRear(kop).x - (spec.len - F.KP_FRONT)) < 1e-9, 'de achterkant ligt len - KP_FRONT achter het hulpstuk');
ok(F.trailerHitsBuilding(m1, newTrailer('koel', 9, 15, Math.PI)), 'ook de achterkant telt (niet alleen het hulpstuk)');

// --- findDock: een laaddeur in een gevel, de oplegger met zijn achterkant ertegen --------------------------
const d1 = F.findDock(m1, 0, 0, spec, { radius: 120, hallsOnly: true });
ok(!!d1, 'er is een laaddeur aan de loods');
if (d1) {
  const t = F.trailerAtDock(d1, spec);
  ok(!F.trailerHitsBuilding(m1, t), 'de oplegger aan de laaddeur staat vrij van de gevel');
  const r = F.trailerRear(t);
  const inPand = r.x > 20 && r.x < 60 && r.y > 10 && r.y < 40;
  ok(!inPand && Math.min(Math.abs(r.x - 20), Math.abs(r.x - 60), Math.abs(r.y - 10), Math.abs(r.y - 40)) < 1, 'de achterkant staat vlak tegen de gevel', JSON.stringify(r));
  ok(F.dockHulp(t, d1).ok, 'een oplegger aan de laaddeur telt als "tegen de deur"');
  const ver = { ...t, kx: t.kx + Math.cos(t.angle) * 6, ky: t.ky + Math.sin(t.angle) * 6 };
  const h = F.dockHulp(ver, d1);
  ok(!h.ok && h.achter > 4 && /Achteruit/.test(h.tip), 'zes meter ervoor: nog achteruit', JSON.stringify(h));
  const scheef = { ...t, angle: t.angle + 0.6 };
  ok(!F.dockHulp(scheef, d1).ok && /recht/.test(F.dockHulp(scheef, d1).tip), 'scheef: zet hem recht');
}
ok(F.findDock(mapOf([box(20, 10, 60, 40, 'house')]), 0, 0, spec, { hallsOnly: true }) === null, 'met hallsOnly geen laaddeur in een woonhuis');
// een loods die aan alle kanten krap tussen andere panden staat heeft geen laaddeur
const krap = mapOf([box(20, 10, 60, 40), box(-100, -20, 200, 5, 'house'), box(-100, 45, 200, 80, 'house'), box(-40, 6, 15, 44, 'house'), box(65, 6, 200, 44, 'house')]);
ok(F.findDock(krap, 40, 0, spec, { radius: 80, hallsOnly: true }) === null, 'geen laaddeur als er geen ruimte voor de neus is');

// --- de bijbaan: plek, lossen tegen de deur en de botsvorm -----------------------------------------------------
const klant = box(590, 10, 620, 30, 'retail');
const map = mapOf([loods, klant]);
const msgs = [];
const v = { x: 0, y: 0, angle: 0, speed: 0, model: { name: 'truck', len: 6.6, wid: 2.5, maxSpeed: 24, accel: 3.6, brake: 12, turnRate: 1.5 } };
const world = { map, time: 0, money: 1000, audioEvents: [], player: { x: 0, y: 0, inVehicle: v } };
const c = { world, vehicle: v, data: { base: { ...v.model } }, round: 0, streak: 0, level: 1, spot: { x: 0, y: 0 }, msg: (t) => msgs.push(t), addMesh: (m) => m, removeMesh() {}, pay: (b) => b, complete: (r) => { c.klaar = r; }, fail: (t) => { c.mislukt = t; } };
job.round(c);
const d = c.data;
const t0 = d.tr;
ok(!!d.laadDeur, 'de oplegger staat bij een laaddeur van de loods');
ok(!(Math.hypot(t0.kx - (-1.6 - 8), t0.ky) < 0.5 && Math.abs(t0.angle) < 0.01), 'niet meer 8 m recht achter de trekker');
ok(!F.trailerHitsBuilding(map, t0), 'de klaargezette oplegger staat niet in de gevel');
ok(!!d.dock, 'bij de klant is een laaddeur');
// koppelen: de trekker recht voor het hulpstuk
v.angle = t0.angle; v.x = t0.kx + Math.cos(v.angle) * 1.6; v.y = t0.ky + Math.sin(v.angle) * 1.6;
job.update(1 / 30, c);
ok(d.phase === 'load' && t0.coupled, 'koppelen lukt als de trekker recht voor de oplegger staat', d.phase);
for (let i = 0; i < 2000 && d.phase === 'load'; i++) { world.time += 0.5; job.update(0.5, c); }
ok(d.phase === 'haul', 'geladen');
const dock = d.dock;
// de trekker met de oplegger `afstand` m voor de laaddeur, recht ervoor
const zet = (afstand) => {
  const a = dock.angle, r = t0.spec.len - F.KP_FRONT + afstand;
  t0.angle = a; t0.kx = dock.x + Math.cos(a) * r; t0.ky = dock.y + Math.sin(a) * r;
  v.angle = a; v.x = t0.kx + Math.cos(a) * 1.6; v.y = t0.ky + Math.sin(a) * 1.6; v.speed = 0;
  d.prev = null;
};
zet(6);
job.update(1 / 30, c);
ok(d.phase === 'haul', '6 m voor de laaddeur is nog niet lossen', d.phase);
ok(/laaddeur/.test(job.view(c).goal.label), 'het bord zegt: achteruit tegen de laaddeur', job.view(c).goal.label);
zet(0.4);
job.update(1 / 30, c);
ok(d.phase === 'unload', 'tegen de laaddeur begint het lossen', d.phase);
// de botsvorm: 2,5 m verder achteruit, de gevel in, gaat niet
zet(0.4); job.update(1 / 30, c); // een vrije stand als vorige
const voorX = v.x, voorY = v.y;
v.x -= Math.cos(v.angle) * 2.5; v.y -= Math.sin(v.angle) * 2.5; v.speed = -3;
job.update(1 / 30, c);
ok(!F.trailerHitsBuilding(map, t0), 'de bak blijft buiten de gevel');
ok(Math.hypot(v.x - voorX, v.y - voorY) < 0.01 && v.speed === 0, 'de trekker staat stil op de vorige vrije plek');
ok(msgs.some((m) => /raakt de gevel/.test(m)), 'een klap tegen de gevel kost lading', msgs.slice(-2).join(' | '));
for (let i = 0; i < 2000 && !c.klaar; i++) { world.time += 0.5; job.update(0.5, c); }
ok(!!c.klaar, 'lossen tegen de laaddeur rondt de rit af');

// zonder loods en zonder klantpand: de oude plek en het oude lossen blijven werken
const v2 = { ...v, x: 0, y: 0, angle: 0, speed: 0, model: { ...v.model } };
const w2 = { ...world, map: mapOf([]), player: { x: 0, y: 0, inVehicle: v2 } };
const c2 = { ...c, world: w2, vehicle: v2, data: { base: { ...v2.model } } };
job.round(c2);
ok(!c2.data.laadDeur && !c2.data.dock, 'zonder panden geen laaddeur');
ok(Math.hypot(c2.data.tr.kx - (-1.6 - 8), c2.data.tr.ky) < 0.5, 'zonder loods staat de oplegger als vroeger achter de trekker');

console.log(`freightdock_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);

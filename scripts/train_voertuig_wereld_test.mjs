// Een trein rijdt niet door een voertuig heen (#1558): op de echte spoorlijnen van de gebouwde wereld, met het echte rooster, wordt
// elk voertuig (auto, fiets, motor, vrachtwagen) dat op een rijdende of stilstaande treinwagen staat, door de trein geraakt en
// uit de wagen gezet, op elke plek langs de lijn (ook waar het spoor verhoogd ligt). En geen twee treinen staan in elkaar.
//   GAME_WORLD=<wereld> node scripts/train_voertuig_wereld_test.mjs
import fs from 'node:fs';
import { heeftStationkaart, laadStationKaart } from './lib/stationkaart.mjs';

if (!heeftStationkaart()) { console.log('SKIP train_voertuig_wereld_test: geen wereld (GAME_WORLD)'); process.exit(0); }
const K = await laadStationKaart();
const RW = K.RW;
const { createServiceSource } = await import('../game/js/trainservice.js');
const rooster = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
const mkWorld = (x, y) => ({ map: K.map, vehicles: [], pedestrians: [], player: { x, y, angle: 0, vx: 0, vy: 0, z: 0, gz: 0, radius: 0.35 }, companion: null, time: 0, clock: 10, money: 0, wanted: 0, health: 100, armor: 0, input: { isDown: () => false, wasPressed: () => false, consume() {}, reset() {} }, onRespawn: [], audioEvents: [], particles: [], addMessage() {} });
let fails = 0, checks = 0;
const fail = (m) => { fails++; if (fails < 25) console.log('FAIL ' + m); };

const SOORTEN = [
  { naam: 'auto', halfLen: 2.2, halfWid: 0.9 },
  { naam: 'fiets', halfLen: 0.9, halfWid: 0.35 },
  { naam: 'motor', halfLen: 1.1, halfWid: 0.45 },
  { naam: 'vrachtwagen', halfLen: 4.5, halfWid: 1.3 },
];
const mk = (s, x, y, z, hoek) => ({ id: Math.random(), x, y, angle: hoek, halfLen: s.halfLen, halfWid: s.halfWid, z, speed: 0, driftX: 0, driftY: 0, vx: 0, vy: 0, health: 1e6, model: { len: s.halfLen * 2 }, driver: 'ai' });
// zit het voertuig (midden) nog in een wagen van de trein?
const inWagen = (v, t) => t.cars.some((c) => {
  const dx = v.x - c.x, dy = v.y - c.y, ca = Math.cos(c.angle), sa = Math.sin(c.angle);
  return Math.abs(dx * ca + dy * sa) < c.len / 2 - 0.05 && Math.abs(-dx * sa + dy * ca) < 1.45 - 0.05;
});

RW.initRailway(mkWorld(0, 0));
const routes = RW.getRoutes();
RW.setTreinDienst(createServiceSource({ rooster: () => rooster, routes: RW.getRoutes, dagsoort: () => 'werk', klok: (w) => w.clock || 0, opties: RW.treinDienstOpties }));
const zs = [];   // de hoogte van de wagens waar iets is getest
const sample = [];
// vind per spoorlijn een paar treinen op verschillende plekken door de dag te doorlopen
const w0 = mkWorld(0, 0);
for (const r of routes) {
  const p = RW.routePoint(r, Math.min(r.len / 2, 4000)); w0.player.x = p[0] + 8; w0.player.y = p[1] + 8;
}
for (let minuut = 300; minuut < 1400; minuut += 37) {
  w0.clock = minuut / 60;
  RW.updateRailway(1, w0);
  for (const t of RW.getTrains()) {
    if (!t.rit || !t.cars || !t.cars.length) continue;
    sample.push({ minuut, route: t.route.name, c: t.c, v: t.v });
  }
}
console.log(`${sample.length} treinstanden in de dag op ${routes.length} lijnen`);
// per lijn: de treinen op een spreiding van plekken (dwars door de dag), elk met elk soort voertuig op meerdere punten van de wagens
const perLijn = new Map();
for (const s of sample) { const l = perLijn.get(s.route) || []; l.push(s); perLijn.set(s.route, l); }
const lijst = [];
for (const [, l] of perLijn) { const stap = Math.max(1, Math.floor(l.length / 12)); for (let i = 0; i < l.length; i += stap) lijst.push(l[i]); }
for (const s of lijst) {
  const w = mkWorld(0, 0);
  const r = routes.find((q) => q.name === s.route);
  const p = RW.routePoint(r, s.c); w.player.x = p[0] + 30; w.player.y = p[1] + 30;
  w.clock = s.minuut / 60;
  RW.updateRailway(1, w);
  const t = RW.getTrains().find((q) => q.rit && q.route === r && Math.abs(q.c - s.c) < 5);
  if (!t) { fail(`geen trein op ${s.route} bij ${s.minuut}`); continue; }
  for (const soort of SOORTEN) {
    for (const zMode of ['wagenhoogte', 'grond']) {
      if (zMode === 'grond' && (t.cars[0].z || 0) > 2.2) continue; // onder een verhoogd spoor door rijden mag
      for (const wagen of [0, t.cars.length >> 1, t.cars.length - 1]) {
        const car = t.cars[wagen];
        if (!car) continue;
        const z = zMode === 'wagenhoogte' ? car.z || 0 : 0;
        zs.push(car.z || 0);
        for (const kant of [0, 0.8, -0.8]) {
          const v = mk(soort, car.x + Math.cos(car.angle + Math.PI / 2) * kant, car.y + Math.sin(car.angle + Math.PI / 2) * kant, z, car.angle + (wagen ? 0.7 : Math.PI / 2));
          w.vehicles = [v];
          RW.updateRailway(1 / 60, w);
          checks++;
          const tt = RW.getTrains().find((q) => q === t) || t;
          if (process.env.DBG && inWagen(v, tt) && fails < 1) console.log(JSON.stringify({ v: [v.x, v.y, v.angle], car: [car.x, car.y, car.angle, car.len, car.z], n: t.cars.length, tv: t.v, state: t.state, vz: v.z, hl: soort.halfLen }));
          if (inWagen(v, tt)) fail(`${soort.naam} (${zMode}, wagen ${wagen}, kant ${kant}) staat nog in de trein op ${s.route} bij minuut ${s.minuut}, wagenhoogte ${(car.z || 0).toFixed(1)}`);
        }
      }
    }
  }
}
// een gast (die de trein niet zelf stuurt, maar de wagens uit de snapshot ziet) rijdt er ook niet doorheen met zijn eigen voertuig
for (const s of lijst.slice(0, 40)) {
  const w = mkWorld(0, 0), r = routes.find((q) => q.name === s.route);
  const p = RW.routePoint(r, s.c); w.player.x = p[0] + 30; w.player.y = p[1] + 30; w.clock = s.minuut / 60;
  RW.updateRailway(1, w);
  const t = RW.getTrains().find((q) => q.rit && q.route === r && Math.abs(q.c - s.c) < 5);
  if (!t) continue;
  const saved = t.gastWeg; t.gastWeg = false;
  for (const soort of SOORTEN) {
    const car = t.cars[t.cars.length >> 1];
    const v = mk(soort, car.x, car.y, car.z || 0, car.angle + 0.4);
    w.player.inVehicle = v; w.player.x = v.x; w.player.y = v.y; w.vehicles = [v];
    RW.gastTreinContact(w);
    checks++;
    if (inWagen(v, t)) fail(`gast: ${soort.naam} staat nog in de trein op ${s.route} bij minuut ${s.minuut}`);
  }
  t.gastWeg = saved;
}
// de binnenbocht tussen korte wagens: drie wagens van 5 m op een bocht met straal 9 m overlappen aan de binnenkant; een voertuig daar werd uit de ene wagen
// in de buurwagen geduwd en bleef erin staan (Bad Nieuweschans). Na de duw staat het in geen enkele wagen meer.
{
  const r = routes[0], p = RW.routePoint(r, Math.min(r.len / 2, 4000));
  const w = mkWorld(p[0] + 30, p[1] + 30); w.clock = 10;
  RW.updateRailway(1, w);
  const t = RW.getTrains().find((q) => q.route === r) || RW.getTrains()[0];
  const oud = t.cars, R = 9, stap = 5 / R;
  const bocht = [-1, 0, 1].map((i) => ({ ...oud[0], len: 5, off: 0, x: p[0] + R * Math.sin(i * stap), y: p[1] + R * (1 - Math.cos(i * stap)), angle: i * stap, z: 0 }));
  t.cars = bocht; t.state = 'parked'; t.v = 0;
  const staatIn = (v) => bocht.some((c) => { const dx = v.x - c.x, dy = v.y - c.y; return Math.abs(dx * Math.cos(c.angle) + dy * Math.sin(c.angle)) < 2.45 && Math.abs(-dx * Math.sin(c.angle) + dy * Math.cos(c.angle)) < 1.4; });
  let slecht = 0, n = 0;
  for (const soort of SOORTEN) for (let lx = -4; lx <= 4; lx++) for (const ly of [-1.6, -0.8, 0.4, 0.8, 1.2, 1.6, 2.4]) for (const hoek of [0, 0.7, Math.PI / 2]) {
    const m = bocht[1];
    const v = mk(soort, m.x + Math.cos(m.angle) * lx - Math.sin(m.angle) * ly, m.y + Math.sin(m.angle) * lx + Math.cos(m.angle) * ly, 0, m.angle + hoek);
    w.vehicles = [v]; t.placedAt = t.c; t.placedRoute = t.route;
    RW.updateRailway(1 / 60, w);
    n++; checks++;
    if (staatIn(v)) slecht++;
  }
  t.cars = oud; t.placedAt = null;
  if (slecht) fail(`binnenbocht: ${slecht} van ${n} voertuigen staan na de duw nog in een wagen`);
  console.log(`binnenbocht: ${n} voertuigen, ${slecht} blijven in een wagen staan`);
}
const zmax =Math.max(...zs);
console.log(`${checks} voertuigen op wagens gezet, wagenhoogte tot ${zmax.toFixed(1)} m`);
// treinen onderling: geen twee treinen in elkaar, een hele dag per dagsoort (de plekken: het knooppunt)
process.env.GDE_AUDIT_LIB = '1';
const { auditTreinen } = await import('./train_overlap_audit.mjs');
for (const dag of ['werk', 'za', 'zo']) {
  const r = await auditTreinen({ dag, stap: 2, spots: 'hub' });
  checks++;
  if (r.paren.size) fail(`dag ${dag}: ${r.paren.size} paar(en) treinen staan in elkaar: ${[...r.paren.keys()].slice(0, 3).join(' | ')}`);
  console.log(`dag ${dag}: max ${r.maxTreinen} treinen tegelijk, ${r.paren.size} paren door elkaar`);
}
console.log(fails ? `${fails} fout(en)` : 'ok: elk voertuig op een trein wordt geraakt en geen twee treinen staan in elkaar');
process.exit(fails ? 1 : 0);

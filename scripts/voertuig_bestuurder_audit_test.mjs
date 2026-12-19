// Elk bewegend NPC-voertuig heeft een zichtbare bestuurder met een pose (bug "Quad (en andere voertuigen) rijdt zonder bestuurder").
// Per voertuigtype een steekproef van 300 spawns (andere seeds, afstanden en kijkrichtingen), gebouwd zoals de echte spawnpaden dat doen
// (spawnVehicleOnRoad voor verkeer, de landweggebruikers van countrylife.js voor quad en trekker, makeTwoWheeler voor fietsen).
// Controleert: (1) hasAiDriver is waar voor wat rijdt en onwaar voor wat geparkeerd staat of een wrak is; (2) er is een stoel met een pose,
// binnen de carrosserie; (3) de bestuurder is zichtbaar op elke afstand waarop het voertuigmesh bestaat (open voertuigen: altijd; gesloten
// auto's: binnen DRIVER_FIGURE_DIST met hysterese, dat is achter glas); (4) de regels in scene3d.js gebruiken deze module; (5) Samen spelen:
// het voertuig van een medespeler heeft op dezelfde stoel een zitplek (vehicleSeatAt) en geen dubbele NPC-figuur.
//   node scripts/voertuig_bestuurder_audit_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { hasAiDriver, driverFigureDist, isOpenVehicle, movingNeedsDriverFigure } from '../game/js/driverrule.js';
import { hystVisible } from '../game/js/lodstable.js';
const V = await import('../game/js/vehicle.js');
const { vehicleSeat, vehicleSeatAt } = await import('../game/js/seating3d.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; if (fails < 40) console.log('FAIL', name, info); } };
const src = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
const DIST = +/DRIVER_FIGURE_DIST = (\d+);/.exec(src)[1];
const DRAW = 260;            // de tekenafstand van voertuigen (detailDistanceFor, hoge stand), plus 15 m hysterese
const rngOf = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const ROAD = { pts: [[0, 0], [400, 0], [800, 0]], oneway: false, width: 6 };
const MAP = { roadHalfWidth: () => 3, buildingsNear: () => [], nearestRoadPoint: () => null };

// De typen die op een echte weg rijden en welke spawnroute ze nemen.
const TYPES = {
  auto: (r) => V.spawnVehicleOnRoad(MAP, ROAD, false, r),
  politie: (r) => V.spawnVehicleOnRoad(MAP, ROAD, true, r),
  bus: (r) => V.spawnVehicleOnRoad(MAP, ROAD, false, r, false, true),
  fiets: (r) => V.spawnVehicleOnRoad(MAP, ROAD, false, r, true),
  scooter: (r) => V.spawnVehicleOnRoad(MAP, ROAD, false, r, false, false, null, true),
  fietsLandweg: (r) => { const v = V.makeTwoWheeler('bike', 5, 5, 0, null, r); v.countryDrive = true; return v; },
  quadLandweg: () => { const v = new V.Vehicle(5, 5, 0, { ...V.QUAD_MODEL }); v.countryDrive = true; v.speed = 8; return v; },
  trekkerLandweg: () => { const v = new V.Vehicle(5, 5, 0, { ...V.TRACTOR_MODEL }); v.countryDrive = true; v.speed = 6; return v; },
  quadStad: () => { const v = new V.Vehicle(5, 5, 0, { ...V.QUAD_MODEL }); v.road = ROAD; v.speed = 8; return v; }, // overgedragen aan het stadsverkeer (handOver)
  quadMissie: () => { const v = new V.Vehicle(5, 5, 0, { ...V.QUAD_MODEL }); v.driver = 'npc'; v.speed = 8; return v; },
  trekkerBijbaan: () => { const v = new V.Vehicle(5, 5, 0, { ...V.TRACTOR_MODEL }); v.driver = 'npc'; v.speed = 6; return v; },
};
const CLOSED_FIG = (v) => !(v.isBike || v.isScooter || v.isBoat); // de typen waar scene3d een zittende figuur voor bouwt (needsDriver)

for (const [naam, make] of Object.entries(TYPES)) {
  let ridden = 0;
  for (let s = 1; s <= 300; s++) {
    const r = rngOf(s * 7919 + naam.length);
    const v = make(r);
    v.speed = v.speed || 5;
    ok(!v.parked, naam + ': rijdend voertuig is niet als geparkeerd gemarkeerd');
    ok(hasAiDriver(v), naam + ': rijdend voertuig heeft een bestuurder (hasAiDriver)', `seed ${s}`);
    if (!CLOSED_FIG(v)) { ridden++; continue; } // tweewielers hebben een ingebouwde berijder (ragdoll.syncBikeRider, bikerider.hasRider)
    ok(movingNeedsDriverFigure(v), naam + ': de scene bouwt een figuur');
    const seat = vehicleSeat(v, true);
    ok(seat && seat.pose && typeof seat.y === 'number', naam + ': stoel met pose', `seed ${s}`);
    ok(Math.abs(seat.x) <= v.model.len / 2 + 0.2 && Math.abs(seat.z) <= v.model.wid / 2, naam + ': stoel binnen de carrosserie', JSON.stringify(seat));
    ok(seat.pose.arms === 'wheel', naam + ': handen aan het stuur');
    // zichtbaarheid over alle afstanden (Manhattan, zoals scene3d), alle kijkrichtingen, beide kanten van de hysterese
    const on = driverFigureDist(v, DIST);
    for (let k = 0; k < 12; k++) {
      const ang = (s * 0.37 + k * 0.52) % (Math.PI * 2), e = 5 + ((s * 13 + k * 29) % (DRAW + 15 - 5));
      const man = Math.abs(Math.cos(ang)) * e + Math.abs(Math.sin(ang)) * e;
      for (const prev of [false, true]) {
        const zichtbaar = hystVisible(prev, man, on);
        if (isOpenVehicle(v)) ok(zichtbaar, naam + ': open voertuig toont zijn bestuurder zolang het mesh er is', `e ${e.toFixed(0)}`);
        else if (man <= DIST) ok(zichtbaar, naam + ': bestuurder binnen ' + DIST + ' m zichtbaar', `man ${man.toFixed(0)}`);
      }
    }
    // Samen spelen: een medespeler op zijn stoel in dit voertuig (snapshot-pad: coopzitten3d.stoelVoor = vehicleSeatAt)
    for (const stoel of [0, 1]) { const g = vehicleSeatAt(v, stoel); ok(g && g.pose, naam + ': gaststoel ' + stoel + ' heeft een pose'); }
    ok(!hasAiDriver({ ...v, driver: 'player' }), naam + ': met een speler achter het stuur geen NPC-figuur erbij');
  }
  console.log('  ' + naam + ': 300 spawns' + (ridden ? ' (tweewieler, ingebouwde berijder)' : ''));
}

// geparkeerd en wrak: leeg en stil is toegestaan, rijdend en leeg niet
const geparkeerd = new V.Vehicle(1, 1, 0, V.QUAD_MODEL); geparkeerd.parked = true;
ok(!movingNeedsDriverFigure(geparkeerd), 'geparkeerd voertuig hoeft geen bestuurder');
const wrak = new V.Vehicle(1, 1, 0, V.QUAD_MODEL); wrak.road = ROAD; wrak.wrecked = true;
ok(!hasAiDriver(wrak), 'een wrak heeft geen bestuurder');

// de regel staat echt in scene3d (geen kale drempel, geen eigen kopie van hasAiDriver)
ok(/from '\.\/driverrule\.js'/.test(src), 'scene3d importeert driverrule.js');
ok(/hystVisible\(df\.visible, driverDist, driverFigureDist\(v, DRIVER_FIGURE_DIST\)\)/.test(src), 'scene3d gebruikt driverFigureDist voor de zichtbaarheid');
ok(!/function hasAiDriver/.test(src), 'scene3d heeft geen eigen kopie van hasAiDriver');
// de oorzaak vastgelegd: een quad op 60 m schuin (Manhattan ~85 m) toonde vroeger geen berijder terwijl het low-poly wegverkeer al een echt voertuig was (CONVERT_R 70)
const q = new V.Vehicle(0, 0, 0, V.QUAD_MODEL); q.countryDrive = true;
ok(hystVisible(false, 85, driverFigureDist(q, DIST)), 'quad op 60 m schuin heeft zijn berijder');
console.log(`${n - fails}/${n} voertuig_bestuurder_audit`);
process.exit(fails ? 1 : 0);

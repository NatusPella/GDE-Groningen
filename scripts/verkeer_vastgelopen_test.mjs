// Kwaliteitsronde 0.70, S14b (#1049): AI-verkeer rond geparkeerde en achtergelaten auto's, en de uitloop van een bochtboog
// (game/js/vehicle/traffic.js).
//   node scripts/verkeer_vastgelopen_test.mjs
//
// junction_sim_test liep zaadgevoelig vast aan de Groningerweg (74 s stil, 7 van 8 zaden fout voor S14, 3 van 8 erna). De oorzaak zat
// niet in de voorrang maar in een doodlopend eind met geparkeerde auto's in beide bermen. Drie gevallen, alle drie nodig (alleen het
// eerste gaf nog 2 van 12 zaden fout; samen 12 van 12 groen):
//   1. Een achtergelaten auto (uit zijn vak geduwd) staat in de baan. Inhalen begon nooit: een geparkeerde auto aan de overkant telde
//      als tegenligger, en die komt nooit voorbij. Nu telt alleen verkeer dat kan rijden als tegenligger (deze test).
//   2. Na keren staat een auto met de neus tegen een geparkeerde auto: die blijft de voorligger, wachten en omkeren helpen niet.
//      Nu zet hij achteruit met tegenstuur, zoals tegen een muur (junction_sim_test, zaden 6 en 12345).
//   3. Een kruipende auto (de gridlock-breker) remde voor een geparkeerde auto naast zijn pad omdat zijn neus er scheef naar wees.
//      Een geparkeerde auto op het pad blijft een voorligger (junction_sim_test, zaad 6).
// De bochtboog (Pelsterstraat): de snelheidstoets keek pas 3 m vooruit, dus een auto in de laatste meters van de boog zag geen bocht
// meer en trok op met de neus nog uit de bocht; een busje zwaaide zo tegen de gevelhoek. Nu telt ook de koers van de auto zelf
// (de draai over de eerste 3 m van het pad).
import './node3d.mjs';
const V = await import('../game/js/vehicle.js');
const { beginVehicleFrame } = await import('../game/js/vehicleindex.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } else console.log('ok', name, info); };

const HATCH = { name: 'hatch', len: 3.8, wid: 1.7, maxSpeed: 42, accel: 9, brake: 23, turnRate: 3.0, color: '#c7c9cc' };
const VAN = { name: 'van', len: 5.0, wid: 2.0, maxSpeed: 34, accel: 6, brake: 18, turnRate: 2.2, color: '#ddd' };
const SEDAN = { name: 'sedan', len: 4.5, wid: 1.8, maxSpeed: 40, accel: 8, brake: 22, turnRate: 2.8, color: '#556' };
const DT = 1 / 30;

function setup(roads) {
  const MAP = { roads, roadsNear: () => roads, buildingsNear: () => [], waterNear: () => [], inWater: () => false, inWaterRaw: () => false, offStreetLevel: () => 0 };
  const world = {
    time: 100, map: MAP, vehicles: [], pedestrians: [], bullets: [], particles: [], props: [],
    stats: {}, wanted: 0, player: { x: 900, y: 900, inVehicle: null, radius: 0.35 }, police: {}, audioEvents: [], addMessage() {},
  };
  return { MAP, world };
}
// een stilstaande auto: geparkeerd (parked) of achtergelaten (geen weg, niet geparkeerd)
function still(x, y, angle, parked) {
  const p = new V.Vehicle(x, y, angle, SEDAN);
  p.parked = parked; p.road = null; p.speed = 0; p.driver = null;
  return p;
}

{
  // 1. een tweerichtingsstraat van 6 m (zoals de Groningerweg bij de kruising): een achtergelaten auto in de baan, aan de overkant
  //    twee geparkeerde auto's in de berm
  const ROAD = { pts: [[0, 0], [0, 100], [0, 200]], width: 6, cat: 'normal', oneway: false, speed: 8, id: 'straat' };
  const { MAP, world } = setup([ROAD]);
  const laneX = V.lanePoint(MAP, ROAD, 0, 1, { halfWid: 0.85, model: HATCH })[0];
  const car = new V.Vehicle(laneX, 20, Math.PI / 2, HATCH);
  car.road = ROAD; car.dir = 1; car.segIdx = 0; car.speed = 0;
  const wrak = still(laneX, 34, Math.PI / 2, false);
  const overkant = -Math.sign(laneX) * 4.4;
  world.vehicles.push(car, wrak, still(overkant, 44, -Math.PI / 2, true), still(overkant, 50, -Math.PI / 2, true));
  for (let i = 0; i < 30 * 20; i++) {
    world.time += DT;
    beginVehicleFrame(world);
    V.updateTrafficAI(car, DT, MAP, world, () => 0.5);
  }
  ok(car.y > 42, 'een auto haalt een achtergelaten auto in, ook met geparkeerde auto\'s aan de overkant', `y=${car.y.toFixed(1)} (wrak op 34)`);
  ok(Math.abs(car.x - laneX) < 0.6, 'en voegt daarna weer in zijn baan in', `x=${car.x.toFixed(2)}, baan ${laneX.toFixed(2)}`);
}
{
  // 2. een haakse bocht (een knik in de weg; een afslag op een kruispunt krijgt dezelfde boog): een busje komt met 9 m/s aan en trekt
  //    na de boog pas op als zijn neus de nieuwe richting volgt
  // (een rondje, zodat er geen doodlopend eind is waar de AI omkeert)
  const ROAD = { pts: [[0, -80], [0, 0], [80, 0], [80, -80], [0, -80]], width: 6.5, cat: 'normal', oneway: false, speed: 9, id: 'hoek' };
  const { MAP, world } = setup([ROAD]);
  const lx = V.lanePoint(MAP, ROAD, 0, 1, { halfWid: 1, model: VAN })[0];
  const car = new V.Vehicle(lx, -45, Math.PI / 2, VAN);
  car.road = ROAD; car.dir = 1; car.segIdx = 0; car.speed = 9;
  world.vehicles.push(car);
  let worst = 0, overshoot = 0;
  for (let i = 0; i < 30 * 12; i++) {
    world.time += DT;
    beginVehicleFrame(world);
    V.updateTrafficAI(car, DT, MAP, world, () => 0.5);
    // in de bocht: de koers wijkt nog meer dan 15 graden af van de nieuwe richting (+x)
    if (car.x > 0 && Math.abs(Math.atan2(Math.sin(car.angle), Math.cos(car.angle))) > 0.26) worst = Math.max(worst, Math.abs(car.speed));
    // hoe ver komt de auto na de bocht van zijn baan (in y)
    if (car.x > 6 && car.x < 60) overshoot = Math.max(overshoot, Math.abs(car.y - V.lanePoint(MAP, ROAD, 2, 1, { halfWid: 1, model: VAN })[1]));
  }
  ok(car.x > 25, 'het busje neemt de bocht', `x=${car.x.toFixed(1)}`);
  ok(worst < 6, 'het busje trekt niet op zolang de neus nog uit de bocht wijst', `${worst.toFixed(1)} m/s`);
  ok(overshoot < 0.45, 'na de bocht blijft het busje dicht bij zijn baan', `${overshoot.toFixed(2)} m`);
}

{
  // 3. een rijstrookwissel op een rechte weg is geen bocht: wie 2 m naast zijn baan rijdt en terugstuurt, houdt zijn snelheid
  const ROAD = { pts: [[0, 0], [0, 300], [0, 600]], width: 10, cat: 'major', oneway: false, speed: 14, id: 'recht' };
  const { MAP, world } = setup([ROAD]);
  const lx = V.lanePoint(MAP, ROAD, 0, 1, { halfWid: 0.85, model: HATCH })[0];
  const car = new V.Vehicle(lx + 2, 20, Math.PI / 2, HATCH);
  car.road = ROAD; car.dir = 1; car.segIdx = 0; car.speed = 13;
  world.vehicles.push(car);
  let slow = Infinity;
  for (let i = 0; i < 30 * 4; i++) {
    world.time += DT;
    beginVehicleFrame(world);
    V.updateTrafficAI(car, DT, MAP, world, () => 0.5);
    slow = Math.min(slow, car.speed);
  }
  ok(slow > 11.5 && Math.abs(car.x - lx) < 0.5, 'terugsturen naar de eigen baan op een rechte weg kost geen snelheid', `laagste ${slow.toFixed(1)} m/s, x ${car.x.toFixed(2)} (baan ${lx.toFixed(2)})`);
}

console.log(`verkeer_vastgelopen_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);

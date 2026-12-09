// Kwaliteitsronde 0.70, S14b (#1049): AI-verkeer rond geparkeerde en achtergelaten auto's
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
import './node3d.mjs';
const V = await import('../game/js/vehicle.js');
const { beginVehicleFrame } = await import('../game/js/vehicleindex.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } else console.log('ok', name, info); };

const HATCH = { name: 'hatch', len: 3.8, wid: 1.7, maxSpeed: 42, accel: 9, brake: 23, turnRate: 3.0, color: '#c7c9cc' };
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
console.log(`verkeer_vastgelopen_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);

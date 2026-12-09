// Kwaliteitsronde 0.70, S11 (#1478): het AI-verkeer reed door de oplegger. Het volgen (vehicle/traffic.js followSpeedLimit) zag
// alleen de trekker; de bak (12-14 m) bestond voor het verkeer niet. Nu draagt de trekker zijn botsvolume mee (v.oplegger, gezet door
// sidejob_vracht.js met freightdock.js trailerBody) en remt het verkeer ervoor, gekoppeld of los op zijn poten.
//   node scripts/oplegger_verkeer_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const V = await import('../game/js/vehicle.js');
const { newTrailer, couple, fifthWheel } = await import('../game/js/semitrailer.js');
const { trailerBody, trailerOutline } = await import('../game/js/freightdock.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } else console.log('ok', name); };

const HATCH = { name: 'hatch', len: 3.8, wid: 1.7, maxSpeed: 42, accel: 9, brake: 23, turnRate: 3.0, color: '#c7c9cc' };
const TREKKER = { name: 'truck', len: 6.2, wid: 2.5, maxSpeed: 25, accel: 4, brake: 12, turnRate: 1.2, color: '#888' };
const ROAD = { pts: [[0, 0], [0, 60], [0, 120], [0, 180]], width: 9, cat: 'normal', oneway: false, speed: 8, id: 'testweg' };
const MAP = { roads: [ROAD], roadsNear: () => [ROAD], buildingsNear: () => [], waterNear: () => [], inWater: () => false, inWaterRaw: () => false, offStreetLevel: () => 0 };
const DT = 1 / 30;

{
  // de geometrie: het midden van de bak ligt len/2 - KP_FRONT achter het hulpstuk, en de rechthoek valt samen met de omtrek
  const tr = newTrailer('koel', 10, 20, Math.PI / 2);
  const b = trailerBody(tr);
  ok(Math.abs(b.x - 10) < 1e-9 && Math.abs(b.y - (20 - (12.8 / 2 - 1.2))) < 1e-9, 'trailerBody: midden achter het hulpstuk', `${b.x} ${b.y}`);
  ok(b.halfLen === 6.4 && b.halfWid === 1.275 && b.coupled === false, 'trailerBody: maat en los');
  const ys = trailerOutline(tr).map((p) => p[1]);
  ok(Math.abs(Math.max(...ys) - (b.y + b.halfLen)) < 1e-9 && Math.abs(Math.min(...ys) - (b.y - b.halfLen)) < 1e-9, 'trailerBody valt samen met trailerOutline');
}

// Punt in de rechthoek van de bak (met een marge)?
function inBody(b, x, y, m = 0) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dy = y - b.y;
  return Math.abs(dx * c + dy * s) <= b.halfLen + m && Math.abs(-dx * s + dy * c) <= b.halfWid + m;
}
// Hoeken en midden van de neus van de auto.
const neus = (v) => [-1, 0, 1].map((k) => [
  v.x + Math.cos(v.angle) * v.halfLen - Math.sin(v.angle) * v.halfWid * k,
  v.y + Math.sin(v.angle) * v.halfLen + Math.cos(v.angle) * v.halfWid * k,
]);

// Een AI-auto rijdt de weg op (rechterbaan x = -1.5, richting +y). De bak staat in zijn baan; de trekker staat erbuiten.
function rit({ metBak, koers, kx, ky, gekoppeld = false }) {
  const car = new V.Vehicle(-1.5, 2, Math.PI / 2, HATCH);
  car.road = ROAD; car.dir = 1; car.segIdx = 0; car.speed = 8;
  const tr = newTrailer('koel', kx, ky, koers);
  // de trekker staat met zijn koppelpunt op het hulpstuk
  const kp = 1.6, tx = kx + Math.cos(koers) * kp, ty = ky + Math.sin(koers) * kp;
  const truck = new V.Vehicle(tx, ty, koers, TREKKER);
  truck.driver = 'player'; truck.speed = 0;
  if (gekoppeld) { const fw = fifthWheel(truck, kp); ok(Math.hypot(fw.x - kx, fw.y - ky) < 1e-6 && couple(truck, tr, kp), 'koppelen in de opzet'); }
  if (metBak) truck.oplegger = trailerBody(tr, {});
  const world = {
    time: 100, map: MAP, vehicles: [car, truck], pedestrians: [], bullets: [], particles: [], props: [],
    stats: {}, wanted: 0, player: { x: 300, y: 300, inVehicle: null, radius: 0.35 }, police: {}, audioEvents: [], addMessage() {},
  };
  const b = trailerBody(tr);
  let raak = false, minGap = Infinity;
  for (let i = 0; i < 30 * 12; i++) {
    world.time += DT;
    V.updateTrafficAI(car, DT, MAP, world, () => 0.5);
    for (const [x, y] of neus(car)) {
      if (inBody(b, x, y)) raak = true;
    }
    minGap = Math.min(minGap, b.y - b.halfWid - (car.y + car.halfLen));
  }
  return { car, raak, b };
}

{
  // 1. Achteruit tegen een laaddeur aan de overkant: de bak steekt dwars over de rechterbaan, de trekker staat ernaast op de stoep.
  //    De trekker zelf staat buiten de baan van de auto: zonder de bak reed hij erdoorheen (de fout).
  const zonder = rit({ metBak: false, koers: 0, kx: 6.5, ky: 40 });
  ok(zonder.raak, 'controle: zonder botsvolume rijdt de auto door de bak (de oude fout)');
  const met = rit({ metBak: true, koers: 0, kx: 6.5, ky: 40 });
  ok(!met.raak, 'met botsvolume remt de auto voor de dwarse bak', `auto op y=${met.car.y.toFixed(1)}`);
  ok(met.car.y + met.car.halfLen < met.b.y - met.b.halfWid && met.car.y > 20, 'de auto staat vlak voor de bak stil, niet ver ervoor', `y=${met.car.y.toFixed(1)}`);
}
{
  // 2. Een gekoppelde trekker met oplegger staat in de baan (rijrichting gelijk): de auto stopt achter de bak, niet achter de trekker.
  const met = rit({ metBak: true, koers: Math.PI / 2, kx: -1.5, ky: 52, gekoppeld: true });
  const achter = met.b.y - met.b.halfLen;
  ok(met.car.y + met.car.halfLen < achter, 'achter een staande vrachtwagen met oplegger stopt de auto achter de bak', `neus ${(met.car.y + met.car.halfLen).toFixed(1)}, bak begint op ${achter.toFixed(1)}`);
}
{
  // 3. De bedrading: sidejob_vracht zet het botsvolume bij elke pose en ruimt het op met de oplegger; het verkeer leest het.
  const vr = fs.readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
  const tf = fs.readFileSync(new URL('../game/js/vehicle/traffic.js', import.meta.url), 'utf8');
  ok(/function poseTrailer[\s\S]{0,200}v\.oplegger = trailerBody\(tr/.test(vr), 'poseTrailer zet v.oplegger');
  ok(/function clearTrailer[\s\S]{0,120}c\.vehicle\.oplegger = null/.test(vr), 'clearTrailer ruimt v.oplegger op');
  ok(tf.includes('trailerObstacles(near, v)'), 'followSpeedLimit neemt de opleggers van de buren mee');
}

console.log(`oplegger_verkeer_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);

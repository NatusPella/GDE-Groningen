// De enduro en de toermotor (#1420): eigen model, winkel, verkeer, versnellingsprofiel, Samen spelen-index.
//   node scripts/motor_enduro_toer_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
const { buildVehicleMesh, riderSeatFor, motorbikeRide } = await import('../game/js/models3d_vehicles.js');
const { MOTORBIKE_MODELS } = await import('../game/js/motomodels.js');
const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
const { pickMotor } = await import('../game/js/motortraffic.js');
const { profileFor } = await import('../game/js/gearbox.js');
const { VOERTUIGEN } = await import('../game/js/vehicleregister.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

for (const kind of ['enduro', 'toer']) {
  const model = { ...MOTORBIKE_MODELS[kind] };
  ok(model.motorbike === kind, kind + ': model');
  const v = { id: 3, isScooter: true, model, speed: 0 };
  const m = buildVehicleMesh(v);
  const body = m.children.find((c) => c.geometry && c.geometry.attributes.position.count > 200);
  ok(!!body, kind + ': eigen romp');
  const pos = body.geometry.attributes.position.array;
  ok(Array.from(pos).every(Number.isFinite), kind + ': eindig');
  const naked = buildVehicleMesh({ id: 3, isScooter: true, model: { ...MOTORBIKE_MODELS.naked }, speed: 0 });
  const nb = naked.children.find((c) => c.geometry && c.geometry.attributes.position.count > 200);
  ok(body.geometry.attributes.position.count > nb.geometry.attributes.position.count, kind + ': meer onderdelen dan de naked bike');
  ok(m.userData.wheels.length === 2, kind + ': twee wielen');
  ok(!!riderSeatFor(model) && !!motorbikeRide(model), kind + ': rijplek');
  ok(profileFor(v) !== null, kind + ': versnellingsprofiel');
}
const enduro = buildVehicleMesh({ id: 3, isScooter: true, model: { ...MOTORBIKE_MODELS.enduro }, speed: 0 });
const naked2 = buildVehicleMesh({ id: 3, isScooter: true, model: { ...MOTORBIKE_MODELS.naked }, speed: 0 });
ok(enduro.userData.wheelRadius > naked2.userData.wheelRadius, 'enduro: hogere wielen dan de naked bike');

ok(VEHICLE_STOCK.dwarsligger && VEHICLE_STOCK.dwarsligger.model.motorbike === 'enduro', 'winkel: dwarsligger is de enduro');
ok(VEHICLE_STOCK.landloper && VEHICLE_STOCK.landloper.model.motorbike === 'toer', 'winkel: landloper is de toermotor');
ok(VOERTUIGEN.motor.winkel.includes('dwarsligger') && VOERTUIGEN.motor.winkel.includes('landloper'), 'register: beide in de motorfamilie');

// de pick-up: eigen romp met laadbak, deuren, winkel en verkeer
{
  const pv = { id: 4, model: { name: 'pickup', len: 5.2, wid: 1.95, color: '#c9541e', maxSpeed: 30, accel: 8, brake: 20 }, health: 100 };
  const pm = buildVehicleMesh(pv);
  const g = pm.userData.body.geometry;
  g.computeBoundingBox();
  ok(Array.from(g.attributes.position.array).every(Number.isFinite), 'pickup: eindig');
  ok(g.boundingBox.max.x <= 2.7 && g.boundingBox.min.x >= -2.7 && g.boundingBox.max.y < 2.0 && g.boundingBox.max.y > 1.5, 'pickup: afmetingen', JSON.stringify(g.boundingBox));
  ok(pm.userData.wheels.length === 4, 'pickup: vier wielen');
  ok(!!VEHICLE_STOCK.laadbak && VEHICLE_STOCK.laadbak.model.name === 'pickup', 'winkel: laadbak');
  ok(VOERTUIGEN.pickup && VOERTUIGEN.pickup.winkel.includes('akkerbaas'), 'register: pickup');
  const { carModel } = await import('../game/js/trafficfleet.js');
  const cm = carModel('pickup', () => 0.3);
  ok(cm && cm.name === 'pickup' && cm.len > 5, 'verkeer: pickup is een verkeersauto', JSON.stringify(cm));
}
// de watertaxi, de kajuitboot en de kleine bestelbus
{
  const { BOAT_KINDS, boatHasCabin } = await import('../game/js/boattypes.js');
  for (const k of ['watertaxi', 'kajuitboot']) {
    const bm = buildVehicleMesh({ id: 11, isBoat: true, model: { ...BOAT_KINDS[k] }, health: 100 });
    const bg = bm.children[0].geometry; bg.computeBoundingBox();
    ok(Array.from(bg.attributes.position.array).every(Number.isFinite), k + ': eindig');
    const pid = [1,2,3,4,5,6,7,8,9,10].find((i) => !boatHasCabin({ id: i, model: { ...BOAT_KINDS[k], soort: '' } })); const plain = buildVehicleMesh({ id: pid, isBoat: true, model: { ...BOAT_KINDS[k], soort: '' }, health: 100 }).children[0].geometry;
    ok(bg.attributes.position.count > plain.attributes.position.count, k + ': meer onderdelen dan de gewone sloep');
    ok(bg.boundingBox.max.y > 1.4 && bg.boundingBox.max.y < 2.4, k + ': hoogte', String(bg.boundingBox.max.y));
    ok(!!VEHICLE_STOCK[k] && VEHICLE_STOCK[k].model.soort === k, 'winkel: ' + k);
  }
  const wv = buildVehicleMesh({ id: 6, model: { ...VEHICLE_STOCK.wendbus.model }, health: 100 });
  const wg = wv.userData.body.geometry; wg.computeBoundingBox();
  ok(Array.from(wg.attributes.position.array).every(Number.isFinite) && wg.boundingBox.max.x <= 2.3, 'wendbus: eindig en kort');
  ok(VEHICLE_STOCK.wendbus.model.len < 4.6 && VEHICLE_STOCK.wendbus.model.name === 'van', 'wendbus: kleiner dan de klusbus');
}
// de aanhanger als tuningonderdeel (#1420): een kar of een caravan achter de auto, in de buildcode, zonder oude codes te veranderen
{
  const L = await import('../game/js/vehiclelook.js');
  const THREEm = await import('three');
  const lengte = (tow) => {
    const m = buildVehicleMesh({ id: 8, model: { name: 'sedan', len: 4.3, wid: 1.8, color: '#2e5f9e', maxSpeed: 30, accel: 8, brake: 20 }, health: 100, look: tow ? { tow } : undefined });
    m.updateMatrixWorld(true);
    return new THREEm.Box3().setFromObject(m);
  };
  const kaal = lengte(null), kar = lengte('kar'), car = lengte('caravan');
  ok(kar.min.x < kaal.min.x - 1.5 && car.min.x < kar.min.x - 1, 'een kar en een caravan steken achter de auto uit, de caravan het verst', [kaal.min.x, kar.min.x, car.min.x].join(' '));
  ok(car.max.y > kaal.max.y, 'de caravan is hoger dan de auto');
  const code = L.lookCode({ tow: 'caravan' }, 'auto');
  ok(L.parseLook(code, 'auto').tow === 'caravan', 'de aanhanger zit in de buildcode');
  ok(L.parseLook(L.lookCode({ finish: 'matte', glow: '#112233' }, 'auto'), 'auto').tow === undefined, 'zonder aanhanger blijft alles zoals het was');
  const oud = 'L1' + L.ENUM_FIELDS.map((f, i) => (f === 'finish' ? '1' : '0')).join('') + '-'.repeat(4);
  ok(L.parseLook(oud, 'auto') && L.parseLook(oud, 'auto').finish && !L.parseLook(oud, 'auto').tow, 'een oude buildcode zonder staart blijft werken');
  ok(!L.fieldsFor('tweewieler').includes('tow') && !L.fieldsFor('boot').includes('tow') && L.fieldsFor('auto').includes('tow'), 'alleen een auto krijgt een aanhanger');
}
const seen = new Set();
for (let i = 0; i < 400; i++) for (const w of ['standaard', 'student', 'chic', 'industrie']) seen.add(pickMotor(w, Math.random).kind);
ok(seen.has('enduro') && seen.has('toer'), 'verkeer: beide komen voor', [...seen].join(','));

console.log(`motor_enduro_toer_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

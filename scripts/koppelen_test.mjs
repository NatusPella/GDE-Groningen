// Karren en opleggers (#1887): scharen (eigen draaisnelheid), klappen, en los- en aankoppelen.
import assert from 'node:assert/strict';
import './node3d.mjs';
const V = await import('../game/js/vehicle.js');
const { koppelToets } = await import('../game/js/koppelen.js');
const { duwAanhanger } = await import('../game/js/vehicle/trailer.js');
const { canEnterVehicle } = await import('../game/js/vehicle/enter.js');

const truck = () =>
  new V.Vehicle(0, 0, 0, {
    name: 'truck',
    vorm: 'oplegger',
    len: 6.4,
    wid: 2.5,
    trailer: 9.5,
    maxSpeed: 25,
    accel: 4,
    brake: 14,
    turnRate: 1.4,
  });
const hoek = (v) => Math.atan2(Math.sin(v.angle - v.trailerAngle), Math.cos(v.angle - v.trailerAngle));
const rijd = (v, sec, f) => {
  for (let t = 0; t < sec; t += 1 / 60) {
    f(v);
    V.stepBusTrailerAngle(v, 1 / 60);
  }
};

// rechtuit blijft hij recht, ook bij hard remmen
let v = truck();
v.speed = 22;
rijd(v, 1.5, (w) => {
  w.speed = Math.max(0, w.speed - 14 / 60);
});
assert.ok(Math.abs(hoek(v)) < 0.01);

// hard remmen in een bocht laat hem verder uitklappen dan rustig rijden
const bocht = (rem) => {
  const w = truck();
  w.speed = 22;
  let max = 0;
  rijd(w, 1.6, (x) => {
    x.angle += 0.35 / 60;
    x.speed = Math.max(0, x.speed - rem / 60);
  });
  rijd(w, 0.6, (x) => {
    max = Math.max(max, Math.abs(hoek(x)));
    x.angle += 0.35 / 60;
    x.speed = Math.max(0, x.speed - rem / 60);
  });
  return Math.max(max, Math.abs(hoek(w)));
};
assert.ok(bocht(14) > bocht(0) + 0.15, `${bocht(14)} tegen ${bocht(0)}`);

// achteruit schaart hij, tot de cabine en niet verder
v = truck();
v.trailerAngle = 0.1;
v.speed = -3;
rijd(v, 14, (w) => {
  if (w.speed) w.speed = -3;
});
assert.ok(Math.abs(hoek(v)) > 1.6 && Math.abs(hoek(v)) <= 1.6501);
assert.equal(v.speed, 0);

// stilstaand blijft de combinatie staan zoals hij staat
v = truck();
v.trailerAngle = -0.8;
v.speed = 0;
rijd(v, 3, () => {});
assert.ok(Math.abs(hoek(v) - 0.8) < 1e-9);

// een zijwaartse klap zet de oplegger aan het draaien
v = truck();
v.trailerAngle = 0;
v.speed = 8;
duwAanhanger(v, 0, 1, 10);
rijd(v, 0.3, () => {});
assert.ok(v.trailerAngle < -0.05, `de achterkant zwaait weg van de klap: ${v.trailerAngle}`);

// loskoppelen en weer aankoppelen
v = truck();
v.trailerAngle = 0;
const world = { vehicles: [v] };
v.speed = 5;
assert.equal(koppelToets(world, v), 'Sta stil om te koppelen.');
v.speed = 0;
assert.equal(koppelToets(world, v), 'Losgekoppeld.');
assert.equal(world.vehicles.length, 2);
assert.equal(v.model.vorm, 'trekker');
assert.ok(!v.model.trailer);
const los = world.vehicles[1];
assert.equal(los.model.name, 'aanhanger');
assert.ok(!canEnterVehicle(los));
assert.equal(koppelToets(world, v), 'Aangekoppeld.');
assert.equal(v.model.vorm, 'oplegger');
assert.equal(v.model.trailer, 9.5);
assert.equal(world.vehicles.length, 1);

// een auto met een kar; een oplegger past niet achter een auto
const auto = new V.Vehicle(0, 0, 0, {
  name: 'wagon',
  kar: 'caravan',
  trailer: 4.6,
  len: 4.5,
  wid: 1.8,
  maxSpeed: 30,
  accel: 8,
  brake: 23,
  turnRate: 2.5,
});
const w2 = { vehicles: [auto] };
koppelToets(w2, auto);
assert.ok(!auto.model.kar && !auto.model.trailer);
assert.equal(koppelToets(w2, auto), 'Aangekoppeld.');
assert.equal(auto.model.kar, 'caravan');
const oplegger = truck();
const w3 = { vehicles: [oplegger] };
oplegger.trailerAngle = 0;
koppelToets(w3, oplegger);
const kaal = new V.Vehicle(0, 0, 0, {
  name: 'wagon',
  len: 4.5,
  wid: 1.8,
  maxSpeed: 30,
  accel: 8,
  brake: 23,
  turnRate: 2.5,
});
assert.equal(koppelToets(w3, kaal), null);
// de steunpoten: achter een trekker ingeschoven, los uit, en bij het koppelen schuiven ze
const { pootStand, pootHoogte } = await import('../game/js/vehicle_oplegger.js');
assert.equal(pootStand(false, undefined, 5000), 0); // rijdend ontstaan: in
assert.equal(pootStand(true, undefined, 5000), 1); // los ontstaan: uit
assert.equal(pootStand(true, 1000, 1000), 0); // net losgekoppeld: nog in
assert.equal(pootStand(true, 1000, 3000), 1);
assert.equal(pootStand(false, 1000, 1000), 1); // net aangekoppeld: nog uit
assert.equal(pootHoogte(1), 0); // uit is op de grond
const M = await import('../game/js/models3d_vehicles.js');
const voet = (model) => {
  let y = null;
  M.buildVehicleMesh(new V.Vehicle(0, 0, 0, model)).traverse((o) => {
    if (o.userData.steunpoot) y = o.position.y;
  });
  return y;
};
assert.ok(voet({ name: 'truck', vorm: 'oplegger', len: 6.4, wid: 2.5, trailer: 9.5 }) > 0.4);
assert.equal(voet({ name: 'aanhanger', vorm: 'oplegger', len: 11.9, wid: 2.5 }), 0);
console.log('koppelen_test ok');

// lading gaat mee bij los- en aankoppelen; losse opleggers staan met de achterkant tegen een hal
const vracht = truck();
vracht.model = { ...vracht.model, vorm: 'dieploplegger', lading: 'bieten' };
vracht.trailerAngle = 0;
const w4 = { vehicles: [vracht] };
koppelToets(w4, vracht);
assert.ok(!vracht.model.lading && w4.vehicles[1].model.lading === 'bieten');
koppelToets(w4, vracht);
assert.equal(vracht.model.lading, 'bieten');
const { opleggerPlekken } = await import('../game/js/opleggerplekken.js');
const hallen = Array.from({ length: 12 }, (_, i) => ({
  type: 'industrial',
  pts: [
    [i * 60, 0],
    [i * 60 + 40, 0],
    [i * 60 + 40, 20],
    [i * 60, 20],
  ],
}));
const kaart = { buildingsNear: () => hallen, roadsNear: () => [], inWaterRaw: () => false };
const plekken = opleggerPlekken(kaart, -100, -100, 1000);
assert.ok(plekken.length >= 3, `${plekken.length} opleggers`);
for (const p of plekken) {
  const achter = p.y - (Math.sin(p.angle) * p.model.len) / 2;
  assert.ok(Math.abs(achter + 0.6) < 0.01 || Math.abs(achter - 20.6) < 0.01, `achterkant tegen de gevel: ${achter}`);
}
assert.equal(
  opleggerPlekken({ ...kaart, buildingsNear: () => hallen.map((h) => ({ ...h, type: 'house' })) }, -100, -100, 1000)
    .length,
  0,
);
console.log('koppelen_test lading en plekken ok');

// het verkeer kleedt opleggers en karren aan: een dieplader krijgt wisselende lading
const { kleedAan } = await import('../game/js/aanhanger.js');
const soorten = new Set();
for (let i = 0; i < 400; i++)
  soorten.add(kleedAan('dieplader', { name: 'truck', vorm: 'dieploplegger' }).lading || 'kisten');
assert.ok(soorten.size >= 8, [...soorten].join(', '));
assert.equal(kleedAan('oplegger', { name: 'truck', vorm: 'oplegger' }).lading, undefined);
console.log('koppelen_test verkeer ok');

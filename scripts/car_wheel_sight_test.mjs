// #1417: in het zicht uit de stoel is het stuur van sedan, taxi, hatch, suv en wagon vrij te zien: geen punt van de stuurring
// ligt achter het instrumentenpaneel (binnacle) of het dashboard vanuit het oog, en de ring zit ervoor, niet erin.
//   node scripts/car_wheel_sight_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';

const { Vehicle } = await import('../game/js/vehicle.js');
const { VOERTUIG_REGISTER } = await import('../game/js/propregister.js');
const { carBodyFit } = await import('../game/js/models3d_vehicles.js');
const { interiorLayout, interiorKlasse, klasseStijl } = await import('../game/js/carinteriorlayout.js');
const { vehicleSeat } = await import('../game/js/seating3d.js');
const { wheelPoseFor } = await import('../game/js/carinterior.js');

const mk = (model, flags = {}) => Object.assign(new Vehicle(0, 0, 0, model), flags);
const voertuigen = {
  'taxi (register)': mk({ ...VOERTUIG_REGISTER.hybrideTaxi.model }, { isTaxi: true }),
  'taxi (eigen)': mk({ name: 'taxi', len: 4.6, wid: 1.8, color: '#e8c93a', hybride: false }, { isTaxi: true }),
  sedan: mk({ name: 'sedan', len: 4.3, wid: 1.8, color: '#5a7392' }),
  hatch: mk({ name: 'hatch', len: 3.8, wid: 1.7, color: '#8a5a3a' }),
  suv: mk({ name: 'suv', len: 4.6, wid: 1.9, color: '#444444' }),
  wagon: mk({ name: 'wagon', len: 4.6, wid: 1.8, color: '#444444' }),
};

let n = 0;
for (const [naam, v] of Object.entries(voertuigen)) {
  const seat = vehicleSeat(v, true), romp = carBodyFit(v), klasse = interiorKlasse(v);
  const L = interiorLayout(seat, v.model.len, v.model.wid, romp, klasse, v.model.name);
  const K = klasseStijl(klasse, L, seat);
  const w = wheelPoseFor(seat, v.model.len, v.model.wid, klasse, romp, v.model.name, L, K);
  const e = L.eye, b = L.binnacle, d = L.dash;
  const boxes = {
    paneel: { x0: b.x - b.d / 2, x1: b.x + b.d / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2, z0: w.z - b.w / 2, z1: w.z + b.w / 2 },
    dashboard: { x0: d.x - d.d / 2, x1: d.x + d.d / 2, y0: d.y, y1: d.y + d.h, z0: -d.w / 2, z1: d.w / 2 },
  };
  const inb = (q, x) => q[0] > x.x0 && q[0] < x.x1 && q[1] > x.y0 && q[1] < x.y1 && q[2] > x.z0 && q[2] < x.z1;
  const c = Math.cos(w.tilt), s = Math.sin(w.tilt), N = 24;
  for (const [bn, box] of Object.entries(boxes)) {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, ly = w.r * Math.cos(a), lz = w.r * Math.sin(a);
      const p = [w.x - s * ly, w.y + c * ly, w.z + lz];
      assert.ok(!inb(p, box), `${naam}: stuurpunt ${i} zit in het ${bn}`);
      for (let t = 0.02; t < 0.98; t += 0.02) {
        const q = [e.x + (p[0] - e.x) * t, e.y + (p[1] - e.y) * t, e.z + (p[2] - e.z) * t];
        assert.ok(!inb(q, box), `${naam}: stuurpunt ${i} zit vanuit het oog achter het ${bn}`);
      }
    }
  }
  assert.ok(w.x < boxes.paneel.x0 && w.x > e.x, `${naam}: het stuur staat tussen het oog en het paneel`);
  n++;
}
console.log(`car_wheel_sight_test: ${n}/${Object.keys(voertuigen).length} ok`);

// #1723: de 12 m-streekbus, de trekker-oplegger, de herenfiets en de belettering op voertuigen.  node scripts/voertuig_1723_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const mem = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() } });

const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { TRAFFIC_MODELS } = await import('../game/js/vehicle.js');
const { textWidth, letterSide, LETTERS } = await import('../game/js/vehicle_lettering.js');
const { interieurVan } = await import('../game/js/businterieur.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// belettering: elke letter van de gebruikte namen bestaat, en hij blijft binnen maxW
for (const naam of ['OMMELANDLIJN', 'TERPVRACHT', 'STAPELKIST', 'AFVALHAP', 'BRANDWEER']) for (const c of naam) ok(LETTERS.includes(c), 'letter ' + c);
const dozen = [];
ok(letterSide({ box: (...a) => dozen.push(a) }, 'OMMELANDLIJN', { cx: 0, cy: 1, z: 1, s: 1, h: 0.4, color: 0, maxW: 2 }) === dozen.length && dozen.length > 20, 'dozen');
const xs = dozen.map((d) => [d[0] - d[3] / 2, d[0] + d[3] / 2]);
ok(Math.max(...xs.map((q) => q[1])) - Math.min(...xs.map((q) => q[0])) <= 2.001, 'binnen maxW');
ok(textWidth('', 1) === 0, 'leeg');

const solo = TRAFFIC_MODELS().find((m) => m.solo);
ok(solo && solo.len === 12, '12 m-bus in het verkeer');
ok(interieurVan(solo) && interieurVan(solo).doors.length === 2, 'streekbus heeft een interieur met twee deuren');
const heren = TRAFFIC_MODELS().find((m) => m.stijl === 'heren');
ok(heren, 'herenfiets in het verkeer');
const opl = { name: 'truck', vorm: 'oplegger', len: 6.4, wid: 2.5, trailer: 9.5, color: '#e8e6e0' };
for (const [label, model] of [['bus', solo], ['oplegger', opl], ['herenfiets', heren]]) {
  const g = buildVehicleMesh({ model, angle: 0, x: 0, y: 0, color: model.color, isBus: label === 'bus', isBike: label === 'herenfiets' });
  ok(g && g.children.length > 0, label + ' bouwt');
  if (label === 'oplegger') ok(g.userData.busRear && g.userData.busSections, 'de oplegger is een aparte sectie die kan knikken');
}
console.log(`voertuig_1723_test: ${n} ok`);

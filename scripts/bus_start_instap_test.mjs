// Stadsbus lijn 3 (kwaliteitsronde 0.70, #1460): bij het Hoofdstation stappen bij de eerste ronde reizigers in, zodat het eerste stuk niet leeg is.
//   node scripts/bus_start_instap_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { startInstappers, stapStartIn, START_INSTAP_R } = await import('../game/js/sidejob_bus.js');

const map = { escapeBuilding: (x, y) => [x, y] };
const halte = { name: 'Hoofdstation', x: 0, y: 0, kerb: { x: 0, y: 4 } };
function ctx(busX = 0) {
  const world = { map, pedestrians: [], time: 0 };
  const c = { world, data: { stops: [halte, { name: 'Herebrug', x: 200, y: 0 }] }, vehicle: { x: busX, y: 0, angle: 0, speed: 0, model: { len: 12 } }, track: (p) => p };
  return c;
}
let r = 0; const vast = () => (r = (r + 0.37) % 1);

const c = ctx();
assert.equal(startInstappers(c, vast), true, 'de bus staat bij de eerste halte: er wachten reizigers');
const n = c.data.startInstap.length;
assert.ok(n >= 2 && n <= 4, `twee tot vier reizigers (${n})`);
assert.equal(c.world.pedestrians.length, n);
for (let i = 0; i < 200 && c.data.startInstap.length; i++) stapStartIn(c, 0.1, true, 0);
assert.equal(c.data.startInstap.length, 0, 'ze lopen naar de deur en stappen in');
assert.equal(c.world.pedestrians.length, 0, 'en zijn dan uit de wereld (in de bus)');

const weg = ctx();
startInstappers(weg, vast);
stapStartIn(weg, 0.1, true, 5);
assert.equal(weg.data.startInstap.length, 0, 'rijdt de bus weg, dan zitten ze erin');
assert.equal(weg.world.pedestrians.length, 0);

const ver = ctx(START_INSTAP_R + 10);
assert.equal(startInstappers(ver, vast), false, 'staat de bus niet bij de halte, dan niemand');
assert.deepEqual(ver.data.startInstap, []);
stapStartIn(ver, 0.1, true, 0); // geen fout zonder lijst

const bron = (await import('node:fs')).readFileSync(new URL('../game/js/sidejob_bus.js', import.meta.url), 'utf8');
assert.match(bron, /const instap = !c\.streak && startInstappers\(c\)/, 'alleen de eerste ronde (daarna stapt bij de eindhalte al iemand in)');
assert.match(bron, /stapStartIn\(c, dt, inBus, vehicleSpeed\(v\)\)/);
console.log('bus_start_instap_test ok');

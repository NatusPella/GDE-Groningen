// De tweede sjouwer bij de verhuizing (kwaliteitsronde 0.70 S4b, #1481): de echte baan (sidejob_verhuizing.js) met een nepcontext.
// Een meespeler pakt met E (helperActie) iets bij de oude deur, loopt naar het busje en het staat er vanzelf in; bij het nieuwe adres
// pakt hij iets uit het busje en zet het vanzelf voor de deur. Valt hij weg, dan gaat wat hij droeg terug op de stapel.
//   node scripts/verhuizing_sjouwer_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const V = await import('../game/js/sidejob_verhuizing.js');
const job = V.default;
let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

// een context zoals sidejobs.js makeCtx hem geeft, zonder wereld: alleen wat de verhuizing leest
function ctx(helpers) {
  const meld = [], gast = [];
  const world = { time: 0, pedestrians: [], map: { escapeBuilding: (x, y) => [x, y] }, player: { x: 0, y: -40, inVehicle: null }, coopHelpers: () => helpers, coopMeld: (slot, t) => gast.push([slot, t]), companion: null };
  const v = { x: 0, y: 0, angle: 0, speed: 0, model: { len: 5 } };
  const c = {
    world, vehicle: v, data: {}, streak: 0, level: 1, owner: 0, done: null, meld, gast,
    msg: (x) => meld.push(x), addMesh: (m) => m, removeMesh: () => {}, track: (p) => p,
    complete: (r) => { c.done = r; }, fail: (w) => { c.done = { fail: w }; }, drop: () => {}, carry: () => {},
  };
  const items = ['doos', 'plant', 'lamp'].map((name, i) => ({ name, frag: 1, size: [0.4, 0.4, 0.4], color: 0xffffff, hp: 100, state: 'old', mesh: null, slot: i }));
  Object.assign(c.data, { items, old: { x: 10, y: 0, face: 0, street: 'Oudestraat' }, new: { x: 400, y: 0, face: 0, street: 'Nieuwestraat', area: 'Paddepoel' }, student: { name: 'Noor' }, phase: 'load', ped: null, dist: 390, prevSpeed: null, hitAt: -Infinity });
  return c;
}
const ACHTER = { x: -2.8, y: 0 }; // vanRear bij hoek 0

t('laden: E bij de oude deur pakt iets, lopen naar het busje zet het erin; alles erin geeft de rit', () => {
  const h = { slot: 1, x: 10.5, y: 0 };
  const c = ctx([h]);
  assert.equal(V.gastKanSjouwen(c.data), true, 'er is iets te sjouwen');
  assert.equal(job.helperActie(c, { slot: 1, x: 40, y: 0 }), false, 'te ver van de deur');
  assert.equal(job.helperActie(c, { ...h }), true, 'bij de deur: oppakken');
  assert.equal(c.data.items.filter((x) => x.state === 'gast').length, 1);
  assert.equal(job.helperActie(c, { ...h }), false, 'één ding tegelijk');
  job.update(0.1, c); // nog bij de deur: hij draagt
  assert.equal(c.data.items.filter((x) => x.state === 'gast').length, 1);
  Object.assign(h, ACHTER); job.update(0.1, c);
  assert.equal(c.data.items.filter((x) => x.state === 'van').length, 1, 'bij het busje staat het erin');
  assert.ok(c.gast.some(([s, txt]) => s === 1 && /in het busje/.test(txt)), 'de gast hoort het');
  // de rest: twee keer heen en weer
  for (let k = 0; k < 2; k++) { Object.assign(h, { x: 10.5, y: 0 }); assert.equal(job.helperActie(c, { ...h }), true); Object.assign(h, ACHTER); job.update(0.1, c); }
  assert.equal(c.data.phase, 'drive', 'alles ingeladen: rijden');
  assert.equal(V.gastKanSjouwen(c.data), false, 'onderweg niets te sjouwen: E blijft instappen');
});

t('uitladen: E bij het busje pakt iets, naar de deur lopen zet het neer; alles neer rondt de klus af', () => {
  const h = { slot: 2, x: -2.8, y: 0 };
  const c = ctx([h]);
  c.data.phase = 'unload';
  for (const it of c.data.items) it.state = 'van';
  c.data.new = { x: 6, y: 0, face: 0, street: 'Nieuwestraat', area: 'Paddepoel' };
  for (let k = 0; k < 3; k++) {
    Object.assign(h, { x: -2.8, y: 0 });
    assert.equal(job.helperActie(c, { ...h }), true, 'uit het busje');
    Object.assign(h, { x: 6.5, y: 0 }); job.update(0.1, c);
  }
  assert.ok(c.done && c.done.base > 0, 'de klus is af en betaalt');
});

t('wegvallen: wat de gast droeg gaat terug op de stapel', () => {
  const lijst = [{ slot: 1, x: 10.5, y: 0 }];
  const c = ctx(lijst);
  assert.equal(job.helperActie(c, { slot: 1, x: 10.5, y: 0 }), true);
  lijst.length = 0; job.update(0.1, c);
  assert.equal(c.data.items.filter((x) => x.state === 'old').length, 3, 'terug bij de oude deur');
  assert.equal(c.data.phase, 'load');
});

console.log(fout ? `verhuizing_sjouwer_test: ${fout} van ${n} mislukt` : `verhuizing_sjouwer_test: ${n}/${n} ok`);
process.exit(fout ? 1 : 0);

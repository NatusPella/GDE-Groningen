import assert from 'node:assert/strict';
import { startRaamboete, tikRaamboete, agentAfstandVan, WACHT_S } from '../game/js/police/raamboete.js';
import { roodGevolg, KRUIS_M } from '../game/js/roodgevolg.js';
import { zoekcirkel, RING_MAX_M, RING_ZIET_M, RING_ZOEKT_M } from '../game/js/police/zoekcirkel.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('aanbod alleen bij een agent dichtbij, hooguit één ster en genoeg geld, voor rood en te hard', () => {
  const a = startRaamboete({ kind: 'roodLicht', sterren: 0, geld: 500, agentAfstand: 10, tijd: 100 });
  assert.equal(a.bedrag, 45); assert.equal(a.tot, 100 + WACHT_S); assert.match(a.tekst, /Stop en betaal/);
  assert.equal(startRaamboete({ kind: 'teHard', geld: 500, agentAfstand: 10 }).bedrag, 60);
  assert.equal(startRaamboete({ kind: 'roodLicht', geld: 500, agentAfstand: 40 }), null, 'agent te ver weg: gewone boete');
  assert.equal(startRaamboete({ kind: 'roodLicht', sterren: 2, geld: 500, agentAfstand: 5 }), null, 'twee sterren: geen boete meer');
  assert.equal(startRaamboete({ kind: 'roodLicht', geld: 10, agentAfstand: 5 }), null, 'te weinig geld');
  assert.equal(startRaamboete({ kind: 'tegenVerkeer', geld: 500, agentAfstand: 5 }), null, 'alleen rood en te hard');
});
ok('stoppen betaalt, doorrijden is weigeren, wachten laat de boete per post komen', () => {
  const s = startRaamboete({ kind: 'roodLicht', geld: 500, agentAfstand: 10, tijd: 0 });
  assert.equal(tikRaamboete(s, { tijd: 1, snelheid: 6, agentAfstand: 10 }), 'wacht');
  assert.equal(tikRaamboete(s, { tijd: 2, snelheid: 0.5, agentAfstand: 10 }), 'betaald');
  assert.equal(tikRaamboete(s, { tijd: 2, snelheid: 0, agentAfstand: 0 }), 'betaald', 'te voet bij de agent');
  assert.equal(tikRaamboete(s, { tijd: 2, snelheid: 14, agentAfstand: 20 }), 'geweigerd');
  assert.equal(tikRaamboete(s, { tijd: 2, snelheid: 5, agentAfstand: 60 }), 'geweigerd', 'de agent blijft achter');
  assert.equal(tikRaamboete(s, { tijd: WACHT_S + 1, snelheid: 5, agentAfstand: 20 }), 'verlopen');
  assert.equal(tikRaamboete(null, {}), 'wacht');
});
ok('agentAfstandVan: te voet en in een wagen, niet de eigen of een wrak', () => {
  const w = { pedestrians: [{ isCop: true, x: 30, y: 0 }, { isCop: true, x: 5, y: 0, state: 'dead' }, { x: 2, y: 0 }], vehicles: [{ isPolice: true, x: 0, y: 12 }, { isPolice: true, x: 0, y: 3, wrecked: true }, { isPolice: true, x: 0, y: 4, driver: 'player' }] };
  assert.equal(agentAfstandVan(w, 0, 0), 12); assert.equal(agentAfstandVan({}, 0, 0), Infinity);
});
ok('roodGevolg: kruisend verkeer toetert, recht voor of achter je niet, leeg kruispunt mompelt', () => {
  const sp = { x: 0, y: 0, angle: 0 };   // je rijdt naar +x; kruisend is +-y
  const r = roodGevolg([{ x: 3, y: 15, speed: 8 }, { x: 40, y: 0, speed: 8 }, { x: -2, y: -20, speed: 6 }, { x: 2, y: 5, speed: 0 }, { x: 0, y: 10, speed: 5, isPlayer: true }], sp, 1);
  assert.equal(r.claxon.length, 2); assert.deepEqual(r.claxon[0], { x: 3, y: 15 }); assert.match(r.tekst, /./);
  const leeg = roodGevolg([{ x: 20, y: 0, speed: 8 }], sp); assert.equal(leeg.claxon.length, 0); assert.match(leeg.tekst, /niemand/);
  assert.deepEqual(roodGevolg([], null), { claxon: [], tekst: '' });
  assert.equal(roodGevolg([{ x: 3, y: KRUIS_M + 1, speed: 9 }], sp).claxon.length, 0);
});
ok('zoekcirkel: alleen overdag, klein als hij je ziet, begrensd tot de camera, niet pulserend bij beperkte beweging', () => {
  const heli = { spotX: 100, spotY: 50, ziet: false };
  const z = zoekcirkel({ heli, nacht: 0, camera: { x: 100, y: 50 }, t: 0 }); assert.equal(z.ziet, false); assert.ok(Math.abs(z.r - RING_ZOEKT_M) < 1e-9);
  assert.ok(zoekcirkel({ heli: { ...heli, ziet: true }, t: 0 }).r < z.r); assert.equal(zoekcirkel({ heli: { ...heli, ziet: true }, t: 0 }).r, RING_ZIET_M);
  assert.equal(zoekcirkel({ heli, nacht: 0.8 }), null, 'de bundel doet het s nachts'); assert.equal(zoekcirkel({ heli, nacht: 0.3 }) !== null, true);
  assert.equal(zoekcirkel({ heli, camera: { x: 100 + RING_MAX_M + 1, y: 50 } }), null);
  assert.equal(zoekcirkel({ heli, stil: true, t: 1.234 }).r, RING_ZOEKT_M); assert.notEqual(zoekcirkel({ heli, t: 1.234 }).r, RING_ZOEKT_M);
  assert.equal(zoekcirkel({ heli: null }), null); assert.equal(zoekcirkel({ heli: { spotX: NaN, spotY: 0 } }), null);
});
console.log(n + ' tests ok');

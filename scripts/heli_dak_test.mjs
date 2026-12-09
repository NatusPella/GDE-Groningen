// Kwaliteitsronde 0.70, S11 (#1478): een kapotte heli op een plat dak sloot je op. Opstijgen kon niet (motorstoring) en uitstappen
// ook niet ("je staat op een dak"), dus je brandde mee tot hij ontplofte. Nu mag je bij een kapotte heli op een dak uitstappen en
// klim je via de brandtrap naar beneden: de speler staat daarna op de grond naast het gebouw, niet op het dak en niet erin.
// Een heli die het nog doet blijft op het dak dicht (opstijgen kan). Pure test met de echte player.js en heliflight.js.
//   node scripts/heli_dak_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { Player } = await import('../game/js/player.js');
const H = await import('../game/js/heliflight.js');
const { pointInPolygon } = await import('../game/js/polygon.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok', naam); };

// een plat gebouw van 30 x 30 m rond (0, 0), 12 m hoog; verder lege grond
const pand = { pts: [[-15, -15], [15, -15], [15, 15], [-15, 15]], bounds: [-15, -15, 15, 15], height: 12 };
const map = {
  meta: { bounds: [-1e6, -1e6, 1e6, 1e6] },
  buildingsNear: (x, y, r) => (Math.abs(x) < 15 + r + 1 && Math.abs(y) < 15 + r + 1 ? [pand] : []),
  groundHeightAt: () => 0, waterNear: () => [], flatWaterNear: () => [], roadsNear: () => [], railNear: () => [],
  isOnBridge: () => false, coveredAt: () => false, escapeBuilding: (x, y) => [x, y],
};
const opDak = (extra = {}) => Object.assign(H.makeHeli(2, 3, 12, 0.3), { onGround: true, landKind: 'roof', z: 12, vx: 0, vy: 0, speed: 0, rotor: 0 }, extra);

t('een heli die het doet: op een dak blijft uitstappen dicht, opstijgen kan', () => {
  assert.match(H.heliExitBlock(opDak()), /dak/);
  assert.equal(H.heliRoofExitSpot(opDak({ landKind: 'ground' }), map), null, 'op de grond is er geen brandtrap nodig');
});

t('een kapotte heli op een dak laat je eruit', () => {
  assert.equal(H.heliExitBlock(opDak({ disabled: true })), '');
  assert.equal(H.heliExitBlock(opDak({ disabled: true, landKind: 'pad', landPad: { exit: false } })), '', 'ook op het UMCG-dek');
  assert.match(H.heliExitBlock(opDak({ disabled: true, onGround: false })), /landen/, 'in de lucht blijft het dicht');
});

t('uitstappen zet de speler via de brandtrap op de grond naast het pand', () => {
  const w = { map, vehicles: [], time: 0, messages: [], addMessage(tekst) { this.messages.push(tekst); }, audioEvents: [] };
  const v = opDak({ disabled: true });
  w.vehicles.push(v);
  const p = new Player(v.x, v.y);
  p.inVehicle = v; v.driver = 'player';
  p.tryEnterExit(map, w.vehicles, w);
  assert.equal(p.inVehicle, null, 'uitgestapt');
  assert.ok(!pointInPolygon(p.x, p.y, pand.pts), `niet in of op het pand (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
  assert.ok(Math.hypot(p.x - v.x, p.y - v.y) < 40, 'vlak bij het pand');
  assert.equal(p.gz, 0, 'op straatniveau, niet op het dak');
  assert.ok(w.messages.some((m) => /brandtrap/.test(m)), 'de speler hoort waarom hij beneden staat');
});

t('een heli die het doet zegt op het dak dat uitstappen niet kan, en houdt de speler binnen', () => {
  const w = { map, vehicles: [], time: 0, messages: [], addMessage(tekst) { this.messages.push(tekst); }, audioEvents: [] };
  const v = opDak();
  const p = new Player(v.x, v.y);
  p.inVehicle = v; v.driver = 'player';
  p.tryEnterExit(map, [v], w);
  assert.equal(p.inVehicle, v);
  assert.ok(w.messages.some((m) => /dak/.test(m)));
});

console.log(`heli_dak_test: ${n} ok`);

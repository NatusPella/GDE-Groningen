// Samen spelen (#1018): een gast pakt een rekfiets bij de gastheer. Het slot kraakt hij met een tweede E na 0,7 s (eerst kreeg hij alleen
// 'Dat slot zit dicht' en kon nooit een rekfiets pakken), een fiets die niet te claimen is geeft een melding in plaats van stilte, en de
// fiets die hij pakt is weg voor de gastheer (het is dezelfde wereld; de prop komt na het uitstappen en de gewone respawn terug).
//   node scripts/coopfietsrek_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const B = await import('../game/js/coopbestuur.js');
const BR = await import('../game/js/breakables.js');
const { findRideableProp, rideFirstFree } = await import('../game/js/rideprops.js');

let n = 0;
const t = (name, f) => { f(); n++; };
const meldingen = [];
const ingevoerd = [];
const world = {
  player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, vehicles: [], pedestrians: [], time: 0, paused: false, map: null,
  coop: { local: false }, coopFigures: { 1: { slot: 1, x: 50, y: 50.5, angle: 0, char: 'rik', naam: 'Rik', vx: 0, vy: 0, input: { mx: 0, my: 0, buttons: 0, yaw: 0 } } },
  coopMeld: (slot, tekst) => meldingen.push([slot, tekst]), messages: [], addMessage(m) { this.messages.push(m); },
};
B.zetBestuurHaken({
  vind: () => null, vindProp: findRideableProp, rijProp: (w, p, x, y) => rideFirstFree(w, p, x ?? p.x, y ?? p.y),
  misdaad: () => {}, enter(l, v) { v.driver = 'player'; l.inVehicle = v; ingevoerd.push(v); }, exit() {}, drive() {}, los: () => ({ ok: true, wacht: false }), bijGroep: () => true,
});
const mk = (k, x, y) => { const p = BR.makeProp('bike', x, y, { key: 'bike@' + k, angle: Math.PI / 2, face: Math.PI / 2, locked: true }); BR.addProp(p); return p; };
const a = mk('a', 50, 50), b = mk('b', 50.7, 50);
let called = 0; a.onBreak = () => { called++; };

t('eerste E: het slot kraakt, de fiets blijft staan', () => {
  B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 0);
  assert.match(meldingen.at(-1)[1], /rammelt aan het slot/);
});
t('te vroeg nog eens E: nog dicht', () => {
  world.time = 0.3;
  B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 0);
});
t('na 0,7 s: de gast zit op de fiets en het rek is leeg', () => {
  world.time = 0.8;
  B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 1, 'de gast rijdt');
  assert.equal(called, 1, 'de plek in het rek is leeg (onBreak)');
  assert.ok(BR.propsInRadius(50, 50, 0.1, ['bike']).every((p) => p !== a), 'weg voor de gastheer ook');
  assert.equal(world.vehicles.length, 1);
});
t('een gast die de fiets laat staan en een tweede probeert, kraakt opnieuw', () => {
  ingevoerd.length = 0; world.coopFigures[1].inVehicle = null;
  world.coopFigures[1].x = 50.7; world.coopFigures[1].y = 50.5;
  B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 0, 'een nieuwe fiets is nieuw slot: eerst kraken');
  assert.match(meldingen.at(-1)[1], /rammelt/);
});
console.log(`coopfietsrek_test: ${n}/${n}`);

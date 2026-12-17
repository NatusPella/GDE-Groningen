// Beeldrun-bug (#1460): herstelTik gaf een TypeError op n.hub.sessions.get als de hub geen sessies of lijst had
// (scène ui-samen-wachtkamer toonde "Er ging iets mis"). De tik moet dan stil niets doen.
import './node3d.mjs';
import assert from 'node:assert/strict';
import { zetWisselDeps, wisselTik } from '../game/js/coophostwisselnet.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const deps = { opKamer() {}, maakKamer: () => 'KAMER' };
for (const [naam, hub] of [['zonder sessies', { roster: { spelers: [{ slot: 1, verbinding: 'ok' }] } }], ['zonder lijst', { sessions: new Map() }], ['lege hub', {}]]) {
  const world = { coopNet: { role: 'host', hub, route: 'relay' } };
  zetWisselDeps(world, deps);
  let fout = null;
  try { for (let i = 0; i < 5; i++) wisselTik(world, 1); } catch (e) { fout = e; }
  ok(!fout, 'wisselTik valt niet om bij een hub ' + naam + (fout ? ': ' + fout.message : ''));
}
console.log('coophostwissel_herstel_bewaking_test: ' + n + ' controles OK');

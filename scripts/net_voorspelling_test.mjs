// #1669: voorspelling van de eigen beweging van een gast en de rem bij een trage gast (pure kern).
import assert from 'node:assert/strict';
import { voorspelStap, herstel, SNAP_M, snapshotStap, snapshotHz, HZ_STAPPEN } from '../game/js/net/voorspelling.js';

// de eigen tekening reageert direct op de stick, ook als de host nog niets terugstuurde
let p = { x: 0, y: 0, vx: 0, vy: 0 };
for (let i = 0; i < 6; i++) p = voorspelStap(p, { x: 1, y: 0 }, 1 / 60, 5);
assert.ok(p.x > 0.1, `na 100 ms al verder (${p.x.toFixed(3)} m)`);
assert.equal(p.y, 0);
for (let i = 0; i < 120; i++) p = voorspelStap(p, { x: 1, y: 0 }, 1 / 60, 5);
assert.ok(Math.abs(p.vx - 5) < 0.05, 'haalt de topsnelheid');
const diag = voorspelStap({ x: 0, y: 0, vx: 0, vy: 0 }, { x: 5, y: 5 }, 1, 5);
assert.ok(Math.hypot(diag.vx, diag.vy) <= 5.0001, 'een te grote stick wordt begrensd');
assert.deepEqual(voorspelStap({ x: 1, y: 2, vx: 0, vy: 0 }, null, 0.1, 5), { x: 1, y: 2, vx: 0, vy: 0 }, 'zonder invoer blijft hij staan');

// herstel: klein verschil gaat zacht weg, groot verschil is een sprong, heel klein blijft staan
const a = { x: 1, y: 0, vx: 2, vy: 0 };
let q = { x: 0.5, y: 0, vx: 2, vy: 0 };
for (let i = 0; i < 60; i++) q = herstel(q, a, 1 / 60);
assert.ok(Math.abs(q.x - 1) <= 0.04 + 1e-9, 'binnen een seconde in de dode zone bij de host');
assert.deepEqual(herstel({ x: 0, y: 0, vx: 0, vy: 0 }, { x: SNAP_M + 1, y: 0, vx: 1, vy: 0 }, 0.016), { x: SNAP_M + 1, y: 0, vx: 1, vy: 0 }, 'teleport: overnemen');
const stil = { x: 1, y: 1, vx: 0, vy: 0 };
assert.equal(herstel(stil, { x: 1.01, y: 1, vx: 0, vy: 0 }, 0.016), stil, 'onder de dode zone geen trilling');
assert.equal(herstel(stil, { x: NaN, y: 1 }, 0.016), stil, 'rommel verandert niets');

// de rem: trager = minder snapshots, met terugslag
assert.equal(snapshotStap(40), 0);
assert.equal(snapshotStap(200), 1);
assert.equal(snapshotStap(300), 2);
assert.equal(snapshotStap(900), 3);
assert.equal(snapshotStap(150, 1), 1, 'net onder de grens blijft de gast op zijn stap (terugslag)');
assert.equal(snapshotStap(100, 1), 0, 'ruim eronder mag hij terug');
assert.equal(snapshotStap(NaN), 0);
assert.deepEqual(HZ_STAPPEN.slice().sort((x, y) => y - x), HZ_STAPPEN, 'aflopend');
assert.equal(snapshotHz(0), 20); assert.equal(snapshotHz(99), HZ_STAPPEN[HZ_STAPPEN.length - 1]);
console.log('net_voorspelling_test OK');

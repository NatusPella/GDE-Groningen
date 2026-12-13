// The dev checker for the invariants of invariants.js (audit state machines 13-12): once per frame in dev mode, a
// broken rule gives one console line per second at most, with the holders of the pause. Nothing is repaired here and
// nothing is shown to the player; the line is for whoever has the dev tools or an Electron log open.
// window.__invariants: { check(), broken } for the test bench and the state fuzz test in Electron.
// Samen spelen: each device checks its own world object; nothing goes over the net.
import { createInvariantChecker, createThrottle, INVARIANTS } from './invariants.js';
import { hoofdspeler } from './players.js';
import { wisselBezig } from './coophostwissel.js';
import { isCinematicActive } from './cinematics.js';

const checker = createInvariantChecker();
const due = createThrottle(1);
let clock = 0;
let last = [];
const seen = new Map(); // id -> how often it was reported this session

export function invariantContext(world, screens = null) {
  return { player: hoofdspeler(world), screens: typeof screens === 'function' ? screens() : screens, cinematic: isCinematicActive(), wisselBezig: wisselBezig(world.coopWissel) };
}

// main.js: once per frame in dev mode. `screens`: () => ({ pauzemenu, kaart, winkel, wachtscherm, wiel }).
export function invariantTick(dt, world, screens = null) {
  if (!world || typeof document === 'undefined' || !document.body.classList.contains('game-started')) return last;
  clock += Math.max(0, dt || 0);
  last = checker.check(world, invariantContext(world, screens));
  for (const b of last) {
    seen.set(b.id, (seen.get(b.id) || 0) + 1);
    if (due(b.id, clock)) console.warn(`[invariant] ${b.id}: ${b.detail}${b.holders.length ? ' (pauze: ' + b.holders.join(', ') + ')' : ''}`);
  }
  return last;
}

if (typeof window !== 'undefined') {
  window.__invariants = {
    rules: () => INVARIANTS.map((r) => r.id),
    broken: () => last.map((b) => ({ ...b })),
    seen: () => Object.fromEntries(seen),
  };
}

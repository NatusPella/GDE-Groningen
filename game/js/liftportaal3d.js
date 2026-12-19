// The lift hall of the home flat comes alive (#1306, #1408): the steel leaves of both lifts slide with the doors of the lift state
// machine (flatnav.js liftTik), the floor display above each lift shows the floor of the cabin, and a lift is called when the player
// walks up to the call panel. The state is local per player (flatnav.js): every player rides his own cabin, nothing goes over the net.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { liftNew, liftRoep, liftTik, liftDeur, liftDisplay } from './flatnav.js';
import { LIFT_DOOR, LIFTS, CALL_PANEL, BACK_Z } from './flathal.js';
import { dsWereldCss } from './worldpalette.js';
const kleur = (hex) => dsWereldCss('#' + hex.toString(16).padStart(6, '0')); // canvaskleuren door het wereldpalet (artdirection_los_test)

export const LIFT_CALL_RADIUS = 1.6; // metres from the call panel at which the second lift answers
export const HOME_FLOOR = 11; // the flat of Tammo and Tessa lies on the 11th floor
// how far a steel leaf has slid out (m) for a door opening 0..1; a leaf hides behind the frame and never leaves the opening by more than its own width
export const leafSlide = (open) => Math.min(1, Math.max(0, open)) * (LIFT_DOOR.w / 2 - 0.04);
// the text on the floor display: 'B' for the lobby, else the floor number
export const displayText = (floor) => (floor <= 0 ? 'B' : String(floor));

// The state of the two lifts: lift A stands open on the home floor (the player just arrived), lift B waits somewhere else and
// answers a call at the panel (the ride is the real state machine: doors close, cabin runs, ding, doors open).
export function newHallLifts() {
  return { A: liftNew(HOME_FLOOR), B: liftNew(5), called: false };
}
// dt seconds; player in the flat's frame ({x, z}) or null; returns the sound events [{ lift, event }] for the caller to play (or ignore)
export function tickHallLifts(h, dt, player = null) {
  const ev = [];
  const near = !!player && Math.hypot(player.x - CALL_PANEL.x, player.z - BACK_Z) < LIFT_CALL_RADIUS;
  if (near && !h.called && h.B.floor !== HOME_FLOOR && h.B.fase === 'open') { liftRoep(h.B, HOME_FLOOR); h.called = true; }
  if (!near) h.called = false;
  for (const id of ['A', 'B']) for (const e of liftTik(h[id], dt)) ev.push({ lift: id, event: e });
  return ev;
}

// De geluiden bij de liftgebeurtenissen (#1306): het liftbelletje en de deuren staan in de geluidskaart (sfx/sfxmap.js: elevator_ding en
// elevator_doors); een motor heeft nog geen opname en blijft stil. Geeft [{ kind: 'fx', name, gain }] voor world.audioEvents, lokaal per speler
// (audioEvents zijn van dit apparaat, niets over het net). Lift A, waar je uitstapt, klinkt voller dan lift B aan de overkant.
export const LIFT_GELUID = { deur_open: 'elevator_doors', deur_dicht: 'elevator_doors', ding: 'elevator_ding' };
export function liftGeluiden(events) {
  const uit = [];
  for (const e of events || []) {
    const name = LIFT_GELUID[e.event];
    if (name) uit.push({ kind: 'fx', name, gain: e.lift === 'A' ? 1 : 0.6 });
  }
  return uit;
}

// A display texture that redraws only when the text changes.
function makeDisplay() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let last = null;
  const set = (text) => {
    if (text === last) return;
    last = text;
    const g = c.getContext('2d');
    g.fillStyle = kleur(0x101214); g.fillRect(0, 0, 128, 64);
    g.fillStyle = kleur(0xff6a2a); g.font = 'bold 44px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 34);
    tex.needsUpdate = true;
  };
  set('11');
  return { tex, set };
}

// Wire the groups built by home3d.js buildLiftHall: leaves with userData.liftLeaf and display meshes with userData.liftDisplay.
export function wireLiftHall(hall) {
  const leaves = [], displays = {};
  hall.traverse((o) => {
    if (o.userData && o.userData.liftLeaf) leaves.push(o);
    if (o.userData && o.userData.liftDisplay) {
      const d = makeDisplay();
      o.material = new THREE.MeshBasicMaterial({ map: d.tex });
      displays[o.userData.liftDisplay] = d;
    }
  });
  return { leaves, displays };
}
export function applyHallLifts(wired, h) {
  for (const o of wired.leaves) {
    const { lift, side, x0 } = o.userData.liftLeaf;
    o.position.x = x0 + side * leafSlide(liftDeur(h[lift]));
  }
  for (const id of Object.keys(wired.displays)) wired.displays[id].set(displayText(liftDisplay(h[id])));
}
export { LIFTS };

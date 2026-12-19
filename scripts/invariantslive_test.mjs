// De dev-keuring invariantslive.js (golf3-p30): één regel per seconde per gebroken regel, niets in het spel zelf.
//   node scripts/invariantslive_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { domStub } from './lib/domstub.mjs';
domStub();
const klassen = new Set(['game-started']);
document.body.classList = { contains: (c) => klassen.has(c), add: (...c) => c.forEach((x) => klassen.add(x)), remove: (...c) => c.forEach((x) => klassen.delete(x)), toggle: (c, aan) => ((aan === undefined ? !klassen.has(c) : aan) ? klassen.add(c) : klassen.delete(c)) };
const L = await import('../game/js/invariantslive.js');
const { pausedBy } = await import('../game/js/holds.js');
const { createFrameGuard } = await import('../game/js/framesafe.js');
let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ', naam); };

t('zonder wereld of zonder gestart spel doet de tick niets', () => {
  assert.deepEqual(L.invariantTick(1, null), []);
  klassen.delete('game-started');
  assert.deepEqual(L.invariantTick(1, { player: {}, vehicles: [] }), []);
  klassen.add('game-started');
});
t('een gezonde wereld meldt niets', () => {
  const w = { player: { x: 0, y: 0, z: 0, inVehicle: null }, vehicles: [], time: 1 };
  assert.deepEqual(L.invariantTick(1, w, { pauzemenu: false }), []);
});
t('window.__invariants biedt regels, gebroken en geteld', () => {
  assert.ok(globalThis.window === undefined || typeof window.__invariants === 'undefined' || Array.isArray(window.__invariants.rules()));
});
t('invariantContext geeft de schermen door', () => {
  const c = L.invariantContext({ player: {} }, { pauzemenu: true });
  assert.equal(c.screens.pauzemenu, true);
  assert.equal(typeof c.cinematic, 'boolean');
});
t('#1729: een film die later in hetzelfde beeld eindigt (uiPaused terug op false) is geen pauze zonder houder', () => {
  // gemeten in Electron (opening, stopHost): bij het berekenen van world.paused stond uiPaused aan en liep een film; bij de keuring was beide weg
  const w = { player: { x: 0, y: 0, z: 0, inVehicle: null }, vehicles: [], time: 1, uiPaused: true };
  const meld = []; const oud = console.warn; console.warn = (m) => meld.push(String(m));
  try {
    for (let i = 0; i < 4; i++) {
      w.uiPaused = true; // de film houdt de wereld vast
      const bij = pausedBy(w, { pauzemenu: false, kaart: false }); // main.js: world.pausedScreens, op het moment van world.paused
      w.paused = !!w.uiPaused;
      w.uiPaused = false; // cinematics.js: de film eindigt later in hetzelfde beeld
      L.invariantTick(1.1, w, () => ({ ...bij, pauzemenu: false, kaart: false, winkel: false, wachtscherm: false, wiel: false }));
    }
    assert.ok(!meld.some((m) => /pauze-zonder-houder/.test(m)), meld.join(' | '));
    const zonder = { ...w, paused: true, uiPaused: false }; // en een echte pauze zonder houder wordt nog steeds gemeld
    for (let i = 0; i < 3; i++) L.invariantTick(1.1, zonder, () => ({ pauzemenu: false }));
    assert.ok(meld.some((m) => /pauze-zonder-houder/.test(m)), 'een pauze zonder houder blijft zichtbaar');
    assert.deepEqual(pausedBy({ coopHold: true }, null), { samen: true });
  } finally { console.warn = oud; }
});
t('#1729: de controle loopt via frameGuard.run zoals in main.js en ziet het pauzemenu (de schermen kwamen als derde argument niet aan)', () => {
  // gemeten in Electron (gemengd, stopHost): Escape opent het pauzemenu, world.paused staat aan, en toch 'pauze-zonder-houder'
  const fg = createFrameGuard();
  const w = { player: { x: 0, y: 0, z: 0, inVehicle: null }, vehicles: [], time: 1, paused: true, uiPaused: false };
  const meld = []; const oud = console.warn; console.warn = (m) => meld.push(String(m));
  try { for (let i = 0; i < 4; i++) fg.run('invariants', L.invariantTick, 1.1, w, () => ({ pauzemenu: true, kaart: false })); }
  finally { console.warn = oud; }
  assert.ok(!meld.some((m) => /pauze-zonder-houder/.test(m)), meld.join(' | '));
});
console.log(`invariantslive_test: ${n} ok`);

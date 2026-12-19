// De oefenranges en de midgetgolf in het spel (#1673): starten, slaan, uitslag, stoppen; met een nepwereld.
//   node scripts/golfplekkenlive_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';

// een nep-element dat elke aanroep slikt: genoeg voor createBoard (minigamekit.js)
const nep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' || k === 'classList' ? nep() : k === 'hidden' ? false : nep()), set: () => true, apply: () => nep() });
const el = nep();
document.getElementById = () => el; document.createElement = () => nep(); document.querySelector = () => el;
if (!document.body) document.body = el; if (!document.head) document.head = el;

const L = await import('../game/js/golfplekkenlive.js');
const { MIDGET_PLEKKEN } = await import('../game/js/golfplekken.js');
const { geo } = await import('../game/js/minigamekit.js');
let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

const keys = new Set(), pressed = new Set();
const player = { x: 0, y: 0, vx: 0, vy: 0, inVehicle: null, swimming: false, exitVehicle() {} };
const w = {
  time: 0, paused: false, map: { groundHeightAt: () => 0 }, player, players: [player], audioEvents: [], messages: [], cards: [],
  input: { isDown: (k) => keys.has(k), wasPressed: (k) => pressed.has(k), consume: (k) => pressed.delete(k), blocked: false },
  addMessage(m) { this.messages.push(m); },
};
w.hoofdspeler = player;
const loop = (secs, dt = 1 / 30) => { for (let i = 0; i < Math.round(secs / dt); i++) { w.time += dt; L.plekUpdate(dt, w); L.plekTick(dt, w); L.plekCamera(w); } };

t('de plekken staan op de kaart en dichtbij verschijnt de prompt', () => {
  L.plekInit(w);
  const spots = L.plekSpots();
  assert.equal(spots.filter((s) => s.id.startsWith('golf-midget')).length, 3);
  const m = geo(MIDGET_PLEKKEN[0].lat, MIDGET_PLEKKEN[0].lon);
  player.x = m.x + 1; player.y = m.y;
  const p = L.plekPrompt(w);
  assert.ok(p && p.label === 'Midgetgolf' && p.key === 'E');
  player.x = m.x + 500;
  assert.equal(L.plekPrompt(w), null);
});
t('midgetgolf: starten, slaan tot de baan uit is, stoppen met Backspace', () => {
  const m = geo(MIDGET_PLEKKEN[0].lat, MIDGET_PLEKKEN[0].lon);
  player.x = m.x + 1; player.y = m.y;
  assert.equal(L.plekInteract(w), true);
  assert.equal(L.plekActive(), true);
  for (let slag = 0; slag < 3; slag++) {
    keys.add(' '); loop(0.6); keys.delete(' '); loop(0.1);      // vasthouden en loslaten
    loop(6);                                                       // de bal rolt uit
  }
  assert.ok(L.plekActive());
  pressed.add('backspace'); loop(0.05); pressed.delete('backspace');
  loop(0.1);
  assert.equal(L.plekActive(), false, 'Backspace stopt');
});
t('een volledige ronde midgetgolf eindigt met een kaart', () => {
  const m = geo(MIDGET_PLEKKEN[0].lat, MIDGET_PLEKKEN[0].lon);
  player.x = m.x + 1; player.y = m.y;
  L.plekInteract(w);
  for (let i = 0; i < 6 * 8 && L.plekActive(); i++) { keys.add(' '); loop(0.5); keys.delete(' '); loop(0.1); loop(8); }
  assert.equal(L.plekActive(), false, 'na zes banen is de ronde klaar');
});
t('de range: drie ballen, afstanden, uitslag en stoppen', () => {
  L.plekInit(w, { rangeLijst: [{ id: 'range-test', naam: 'Oefenrange bij Testbaan', x: 3000, y: 3000 }] });
  player.x = 3001; player.y = 3000;
  const p = L.plekPrompt(w);
  assert.ok(p && p.label === 'Oefenrange');
  assert.equal(L.plekInteract(w), true);
  for (let b = 0; b < 3; b++) { pressed.add('w'); loop(0.05); pressed.delete('w'); keys.add(' '); loop(0.9); keys.delete(' '); loop(0.1); loop(6); }
  assert.equal(L.plekActive(), false, 'na drie ballen is de ronde uit');
  assert.ok(w.messages.some((m) => /van de vlag/.test(m)), 'de afstand tot de vlag is gemeld');
});
t('de range stoppen met Backspace halverwege', () => {
  player.x = 3001; player.y = 3000;
  L.plekInteract(w);
  assert.equal(L.plekActive(), true);
  pressed.add('backspace'); loop(0.05); pressed.delete('backspace'); loop(0.1);
  assert.equal(L.plekActive(), false);
});
console.log(`${n} groepen ok`);

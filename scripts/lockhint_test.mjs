// #1526: lukt het terugvragen van de muis na het sluiten van een menu niet, dan krijgt de speler één korte hint (de echte input.js, een nep-canvas).
//   node scripts/lockhint_test.mjs
import assert from 'node:assert/strict';

const win = new EventTarget();
globalThis.window = win;
let weiger = 'reject';
const canvas = { requestPointerLock() { if (weiger === 'reject') return Promise.reject(new Error('geweigerd')); if (weiger === 'throw') throw new Error('x'); return undefined; } };
const doc = Object.assign(new EventTarget(), { getElementById: (id) => (id === 'game3d' ? canvas : null), pointerLockElement: null, hidden: false, activeElement: null, body: { classList: { contains: () => true, toggle() {}, add() {}, remove() {} } }, documentElement: { classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {}, style: { setProperty() {} } }, querySelector: () => null, querySelectorAll: () => [] });
globalThis.document = doc;
globalThis.KeyboardEvent = class extends Event {};

const { Input } = await import('../game/js/input.js');
const input = new Input(win);
input.canLock = () => true;
let hints = 0;
input.onLockHint = () => { hints++; };

// het menu was open en sluit: een geweigerde aanvraag geeft één hint
input.menuStand(true);
input.menuStand(false);
await new Promise((r) => setTimeout(r, 5));
assert.equal(hints, 1, 'een geweigerde aanvraag na het menu geeft een hint');

// een werkende aanvraag (geen weigering) geeft er geen
weiger = 'ok'; hints = 0; input._lockAsked = null;
input.menuStand(true); input.menuStand(false);
await new Promise((r) => setTimeout(r, 5));
assert.equal(hints, 0, 'een aanvraag die niet weigert geeft geen hint');

// een aanvraag door een klik (geen menu) geeft geen hint, dat is het gewone pad
weiger = 'reject'; hints = 0; input._lockAsked = null; input._lockFailedAt = null;
input.tryLock(true);
await new Promise((r) => setTimeout(r, 5));
assert.equal(hints, 0, 'een gewone klik-aanvraag geeft geen hint');

// de browser meldt de weigering met een pointerlockerror
weiger = 'ok'; hints = 0; input._lockAsked = null;
input.menuStand(true); input.menuStand(false);
doc.dispatchEvent(new Event('pointerlockerror'));
assert.equal(hints, 1, 'pointerlockerror na het menu geeft een hint');

// en een slagende vangst na de weigering laat niets achter
doc.pointerLockElement = canvas; doc.dispatchEvent(new Event('pointerlockchange'));
assert.equal(input.mouse.locked, true);
console.log('lockhint_test: 5 controles ok');

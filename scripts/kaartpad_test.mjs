// #1545: de kaart met een controller. Zuiver (kaartpad.js) en met de echte gamepad.js tegen een nep-controller:
// de stick schuift de kaart (pijltoetsen voor mapview.js) zonder dat de focus door de knoppen loopt; L3 wisselt naar de focusstand,
// B gaat daaruit eerst terug en sluit de kaart pas in de pannenstand.
//   node scripts/kaartpad_test.mjs
import assert from 'node:assert/strict';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// --- zuiver
const K = await import('../game/js/kaartpad.js');
ok(K.kaartPadStand({ open: false }) === null, 'dicht: geen stand');
ok(K.kaartPadStand({ open: true }) === K.KAART_PAD_PANNEN, 'open: standaard pannen');
for (const f of ['popup', 'kaartFocus', 'zoekveld', 'handmatig']) ok(K.kaartPadStand({ open: true, [f]: true }) === K.KAART_PAD_FOCUS, `${f} vraagt de focusstand`);
ok(K.pijlVerplaatstFocus(K.KAART_PAD_FOCUS) && !K.pijlVerplaatstFocus(K.KAART_PAD_PANNEN), 'alleen in de focusstand verplaatst een pijl de focus');
let r = K.kaartPadKnop('wissel', { open: true });
ok(r.afgehandeld && r.handmatig === true, 'L3 in pannen: naar focus');
r = K.kaartPadKnop('wissel', { open: true, handmatig: true });
ok(r.afgehandeld && r.handmatig === false, 'L3 in focus: terug naar pannen');
r = K.kaartPadKnop('terug', { open: true, handmatig: true });
ok(r.afgehandeld && r.handmatig === false, 'B in de handmatige focus: eerst terug naar pannen');
r = K.kaartPadKnop('terug', { open: true });
ok(!r.afgehandeld, 'B in pannen: niet hier afgehandeld, de kaart sluit');
r = K.kaartPadKnop('wissel', { open: true, popup: true });
ok(!r.afgehandeld, 'in een popup wisselt L3 niets');
r = K.kaartPadKnop('terug', { open: true, popup: true, handmatig: true });
ok(!r.afgehandeld, 'in een popup doet B zijn eigen werk (de popup sluiten)');
ok(!K.kaartPadKnop('wissel', { open: false }).afgehandeld, 'zonder kaart doet de knop niets');

// --- de echte gamepad.js
class ClassList {
  constructor() { this.s = new Set(); }
  add(c) { this.s.add(c); }
  remove(c) { this.s.delete(c); }
  toggle(c, on) { (on === undefined ? !this.s.has(c) : on) ? this.s.add(c) : this.s.delete(c); }
  contains(c) { return this.s.has(c); }
}
const el = () => ({ classList: new ClassList(), dataset: {}, querySelector: () => null, querySelectorAll: () => [], appendChild() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
class KeyboardEvent extends Event {
  constructor(type, init = {}) { super(type, init); Object.assign(this, { key: init.key, code: init.code, repeat: !!init.repeat }); }
}
const win = new EventTarget();
globalThis.KeyboardEvent = KeyboardEvent;
globalThis.window = win;
const body = el(); body.tagName = 'BODY';
body.querySelectorAll = (s) => globalThis.document.querySelectorAll(s);
body.dispatchEvent = (ev) => win.dispatchEvent(ev);
const mkBtn = (i) => ({
  tagName: 'BUTTON', id: 'b' + i, hidden: false, classList: new ClassList(), dataset: {}, scrollIntoView() {}, closest: () => null,
  getClientRects: () => [1], getBoundingClientRect: () => ({ left: 100 * i, top: 0, width: 80, height: 30 }),
  focus() { doc.activeElement = this; focusCalls.push(this.id); }, blur() { if (doc.activeElement === this) doc.activeElement = body; },
  matches: () => false, dispatchEvent(ev) { return win.dispatchEvent(ev); }, addEventListener() {},
});
const focusCalls = [];
const knoppen = [mkBtn(0), mkBtn(1), mkBtn(2)];
const root = { querySelector: () => null, querySelectorAll: () => [] };
const doc = Object.assign(new EventTarget(), {
  documentElement: el(), body, activeElement: knoppen[0], hidden: false, pointerLockElement: null,
  querySelector: (s) => (/mapview-overlay/.test(s) ? root : null),
  querySelectorAll: (s) => (/^button:not/.test(s) ? knoppen : []),
  getElementById: () => null,
});
globalThis.document = doc;
let rafCb = null;
globalThis.requestAnimationFrame = (f) => { rafCb = f; return 1; };
const pads = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads, userAgent: 'node' } });

const { Input } = await import('../game/js/input.js');
const { initGamepad, padState } = await import('../game/js/gamepad.js');
const { PAD_BUTTONS } = await import('../game/js/controls.js');
const input = new Input(win);
let kaartOpen = true;
const world = { player: { inVehicle: null }, coop: false };
initGamepad(input, world, { menuOpen: () => kaartOpen, phoneOpen: () => false, pauseOpen: () => false, mapOpen: () => kaartOpen });
let now = 1000;
const frame = (k = 1) => { for (let i = 0; i < k; i++) { now += 16; rafCb(now); } };
const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: PAD_BUTTONS.map(() => ({ pressed: false, value: 0 })) };
pads[0] = pad;
const press = (slot, on = true) => { const b = pad.buttons[PAD_BUTTONS.indexOf(slot)]; b.pressed = on; b.value = on ? 1 : 0; };
const escapes = [];
win.addEventListener('keydown', (e) => { if (e.key === 'Escape') escapes.push(e.key); });
const ups = [];
win.addEventListener('keyup', (e) => ups.push(e.key));
body.classList.add('game-started');
doc.body.classList.add('game-started');
frame(2); press('a'); frame(2); press('a', false); frame(2);
ok(padState().active, 'het pad is actief');

// pannen: de stick naar rechts geeft de pijl voor de kaart en laat de focus staan
focusCalls.length = 0;
pad.axes = [1, 0, 0, 0]; frame(8);
ok(input.isDown('arrowright'), 'de stick naar rechts is de pijl rechts (de kaart schuift)');
ok(focusCalls.length === 0, 'in de pannenstand loopt de focus niet door de knoppen');
pad.axes = [0.8, 0.8, 0, 0]; frame(8);
ok(input.isDown('arrowright') && input.isDown('arrowdown'), 'diagonaal pannen: twee pijlen tegelijk');
ok(focusCalls.length === 0, 'ook diagonaal beweegt de focus niet');
pad.axes = [0, 0, 0, 0]; frame(4);

// de rechterstick zoomt de kaart (omhoog is inzoomen) in de pannenstand
pad.axes = [0, 0, 0, -1]; frame(4);
ok(input.padZoom > 0.5, 'rechterstick omhoog: inzoomen (padZoom positief)');
pad.axes = [0, 0, 0, 1]; frame(4);
ok(input.padZoom < -0.5, 'rechterstick omlaag: uitzoomen');
pad.axes = [0, 0, 0, 0]; frame(4);
ok(input.padZoom === 0, 'stick los: geen zoom');

// L3 wisselt naar focus: nu loopt de stick wel door de knoppen
press('ls'); frame(2); press('ls', false); frame(2);
ok(doc.documentElement.dataset.mapPad === 'focus', 'L3: de focusstand staat op <html> (voor de hint)');
pad.axes = [1, 0, 0, 0]; frame(4);
ok(focusCalls.length > 0, 'in de focusstand loopt de stick door de knoppen');
pad.axes = [0, 0, 0, 0]; frame(4);

// B in de focusstand: eerst terug naar pannen, de kaart blijft open en er gaat geen Escape uit
escapes.length = 0;
press('b'); frame(2); press('b', false); frame(2);
ok(doc.documentElement.dataset.mapPad === 'pannen', 'B: terug naar de pannenstand');
ok(escapes.length === 0, 'die B sluit de kaart niet (geen Escape)');
focusCalls.length = 0;
pad.axes = [0, 1, 0, 0]; frame(6);
ok(focusCalls.length === 0, 'weer in pannen: de focus blijft staan');
pad.axes = [0, 0, 0, 0]; frame(4);

// B in de pannenstand sluit de kaart zoals altijd
press('b'); frame(2); press('b', false); frame(2);
ok(escapes.length >= 1, 'B in de pannenstand geeft Escape (de kaart sluit)');

// een gesloten kaart begint weer in pannen
kaartOpen = false; frame(3); kaartOpen = true; frame(3);
ok(doc.documentElement.dataset.mapPad !== 'focus', 'een nieuwe keer openen begint in pannen');
ok(ups.length > 0, 'elke synthetische keydown kreeg zijn keyup');

console.log(`kaartpad_test: ${n} controles geslaagd`);

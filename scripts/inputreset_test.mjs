// Invoer na een reset (audit 13-12 nr. 40): node scripts/inputreset_test.mjs
// Een herhaling van een vastgehouden toets na reset() is geen verse druk, en de tikstanden gaan uit.
// Samen spelen: lokaal per speler, geen netwerkbericht.
import assert from 'node:assert/strict';
let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
const winL = {};
globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error('test schreef naar opslag'); }, removeItem() {} };
globalThis.window = { addEventListener: (t, f) => { (winL[t] ||= []).push(f); }, requestAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = { getElementById: () => null, addEventListener() {}, hidden: false, activeElement: null, body: { classList: { contains: () => false, toggle() {} } }, documentElement: { classList: { toggle() {}, contains: () => false }, style: { setProperty() {} } } };
globalThis.KeyboardEvent = class { constructor(t, i) { this.type = t; Object.assign(this, i); } };
const { Input } = await import('../game/js/input.js');
const S = await import('../game/js/settings.js');
const inp = new Input(globalThis.window);
const toets = (type, key, repeat = false) => { const e = { type, key, code: '', repeat, preventDefault() {}, stopImmediatePropagation() {}, target: null }; for (const f of winL[type] || []) f(e); };

toets('keydown', 'e'); ok(inp.wasPressed('e'), 'een verse druk telt');
inp.endFrame(); inp.reset();
toets('keydown', 'e', true);
ok(!inp.wasPressed('e'), 'een herhaling na reset is geen verse druk');
toets('keyup', 'e'); toets('keydown', 'e');
ok(inp.wasPressed('e'), 'na loslaten telt de volgende druk weer');

S.setSetting('tikStand', 'rennen');
toets('keydown', 'Shift'); toets('keyup', 'Shift');
ok(inp.isDown('shift'), 'tikstand: rennen blijft aan');
inp.reset();
ok(!inp.isDown('shift'), 'reset zet het vastgehouden rennen uit');

// Samen spelen: tijdens een groepsstemming zijn J en N voor de stem, ook als een winkel eronder alle toetsen opeet
inp.endFrame();
let gestopt = false;
inp.jnGrab = () => true;
for (const f of winL.keydown) f({ type: 'keydown', key: 'j', code: '', repeat: false, __gde: 'touch', preventDefault() {}, stopImmediatePropagation() { gestopt = true; }, target: null });
ok(inp.wasPressed('j') && gestopt, 'J komt bij de stemming aan en niet bij het scherm eronder');
inp.endFrame(); inp.jnGrab = () => false; gestopt = false;
toets('keydown', 'n');
ok(inp.wasPressed('n'), 'zonder stemming werkt N zoals altijd');
console.log(`inputreset_test: ${n} controles ok`);
process.exit(0);

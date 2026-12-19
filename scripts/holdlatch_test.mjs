// Tik in plaats van ingedrukt houden (game/js/holdlatch.js en de aanhaking in input.js, 21-11):
//   node scripts/holdlatch_test.mjs
// Pure logica (standen, schakelaar, stilstand) en de echte Input-klasse met een nagebootst window; schrijft nooit naar opslag.
import assert from 'node:assert/strict';
import { makeDirLatch, TAP_MODES, TAP_DEFAULT, cleanTap, tapActions, makeLatch, IDLE_FRAMES } from '../game/js/holdlatch.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// standen
ok(TAP_DEFAULT === 'uit' && TAP_MODES.join() === 'uit,rennen,richten,beide,bewegen,alles', 'zes standen, standaard uit');
ok(cleanTap('kapot') === 'uit' && cleanTap(undefined) === 'uit' && cleanTap('beide') === 'beide', 'een onbekende stand valt terug op uit');
ok(!tapActions('uit').rennen && !tapActions('uit').richten, 'uit neemt niets over');
ok(tapActions('rennen').rennen && !tapActions('rennen').richten, 'rennen');
ok(!tapActions('richten').rennen && tapActions('richten').richten, 'richten');
ok(tapActions('beide').rennen && tapActions('beide').richten, 'beide');

// #1655: lopen en handelingen
ok(tapActions('bewegen').bewegen && !tapActions('bewegen').rennen && !tapActions('beide').bewegen, 'bewegen staat los van rennen en richten');
ok(tapActions('alles').rennen && tapActions('alles').richten && tapActions('alles').bewegen && tapActions('alles').handelingen, 'alles neemt alles over');
ok(!tapActions('beide').handelingen && !tapActions('uit').bewegen, 'uit en beide laten lopen en handelingen met rust');
const d = makeDirLatch();
d.press('w'); ok(d.holds('w') && !d.holds('s') && d.size === 1, 'een tik op W houdt vooruit vast');
d.press('d'); ok(d.holds('w') && d.holds('d') && d.size === 2, 'schuin lopen: twee assen');
d.press('arrowleft'); ok(!d.holds('d') && !d.holds('arrowleft'), 'een tik op de tegenovergestelde richting stopt alleen');
d.press('w'); ok(!d.holds('w') && d.size === 0, 'een tweede tik op dezelfde richting zet uit');
d.press('arrowup'); ok(d.holds('w') && d.holds('arrowup'), 'W en pijl omhoog delen een as');
ok(d.press('q') === false && d.size === 1, 'een andere toets doet niets');
d.clear(); ok(d.size === 0, 'wissen');

// de schakelaar: tik aan, tik uit
const l = makeLatch();
ok(l.on === false, 'begint uit');
ok(l.press() === true && l.on, 'een tik zet aan');
ok(l.press() === false && !l.on, 'een tweede tik zet uit');
l.press();
ok(l.step({ allowed: true, moving: true }) === false && l.on, 'blijft aan zolang het mag');
ok(l.step({ allowed: false }) === true && !l.on, 'een voertuig, menu of pauze wist hem');
ok(l.step({ allowed: false }) === false, 'een uitstaande schakelaar meldt niets');

// stilstand laat het rennen los, bewegen houdt hem vast
const r = makeLatch(); r.press();
for (let i = 0; i < IDLE_FRAMES - 1; i++) r.step({ moving: false, idleReleases: true });
ok(r.on, 'net onder de stilstandsgrens blijft hij aan');
r.step({ moving: true, idleReleases: true });
for (let i = 0; i < IDLE_FRAMES - 1; i++) r.step({ moving: false, idleReleases: true });
ok(r.on, 'bewegen zet de teller terug');
ok(r.step({ moving: false, idleReleases: true }) === true && !r.on, 'een poos stilstaan laat het rennen los');
const a = makeLatch(); a.press();
for (let i = 0; i < IDLE_FRAMES * 3; i++) a.step({ moving: false });
ok(a.on, 'het richten komt niet los door stilstaan');

// de echte Input met een nagebootst window
const winL = {}, docL = {};
globalThis.localStorage = { getItem: () => null, setItem: () => { throw new Error('test schreef naar opslag'); }, removeItem() {} };
globalThis.window = { addEventListener: (t, f) => { (winL[t] ||= []).push(f); }, requestAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.document = { getElementById: () => null, addEventListener: (t, f) => { (docL[t] ||= []).push(f); }, hidden: false, activeElement: null, body: { classList: { contains: () => false, toggle() {} } }, documentElement: { classList: { toggle() {}, contains: () => false }, style: { setProperty() {} } } };
globalThis.KeyboardEvent = class { constructor(t, i) { this.type = t; Object.assign(this, i); } };
const { Input } = await import('../game/js/input.js');
const S = await import('../game/js/settings.js');
const inp = new Input(globalThis.window);
const toets = (type, key) => { const e = { type, key, code: key === 'Shift' ? 'ShiftLeft' : '', preventDefault() {}, stopImmediatePropagation() {}, target: null }; for (const f of winL[type] || []) f(e); };
const muis = (type, button) => { for (const f of winL[type] || []) f({ type, button, target: null, preventDefault() {} }); };

// uit: gewoon ingedrukt houden
toets('keydown', 'Shift'); ok(inp.isDown('shift'), 'uit: Shift ingedrukt telt'); toets('keyup', 'Shift'); ok(!inp.isDown('shift'), 'uit: loslaten stopt het rennen');
muis('mousedown', 2); ok(inp.mouse.rightDown, 'uit: richten ingedrukt'); muis('mouseup', 2); ok(!inp.mouse.rightDown, 'uit: loslaten stopt het richten');

// rennen
S.setSetting('tikStand', 'rennen');
toets('keydown', 'Shift'); toets('keyup', 'Shift');
ok(inp.isDown('shift'), 'rennen: na een tik en loslaten blijft het rennen aan');
inp.endFrame(); ok(inp.isDown('shift'), 'rennen: blijft over beelden heen aan');
toets('keydown', 'Shift'); ok(!inp.isDown('shift'), 'rennen: een tweede tik zet uit');
toets('keyup', 'Shift');
toets('keydown', 'Shift'); toets('keyup', 'Shift'); ok(inp.isDown('shift'), 'rennen: opnieuw aan');
inp.latchOk = () => false; inp.endFrame();
ok(!inp.isDown('shift'), 'rennen: een voertuig of menu wist de stand');
toets('keydown', 'Shift'); ok(inp.isDown('shift'), 'in een voertuig geldt gewoon ingedrukt houden (handrem)'); toets('keyup', 'Shift'); ok(!inp.isDown('shift'), 'en loslaten stopt het');
muis('mousedown', 2); muis('mouseup', 2); ok(!inp.mouse.rightDown, 'rennen laat het richten ongemoeid (uit)');
inp.latchOk = () => true; inp.endFrame();

// richten
S.setSetting('tikStand', 'richten');
muis('mousedown', 2); muis('mouseup', 2);
ok(inp.mouse.rightDown, 'richten: een tik houdt het richten vast');
inp.setAim(true); ok(!inp.mouse.rightDown, 'richten: een tweede tik (ook van de controller) zet uit'); inp.setAim(false);
inp.setAim(true); inp.setAim(false); ok(inp.mouse.rightDown, 'richten: opnieuw aan');
inp.latchOk = () => false; inp.endFrame(); ok(!inp.mouse.rightDown, 'richten: een menu of voertuig wist de stand');
inp.latchOk = () => true; inp.endFrame();
toets('keydown', 'Shift'); toets('keyup', 'Shift'); ok(!inp.isDown('shift'), 'richten laat het rennen ongemoeid (uit)');

// terug naar uit wist wat aan stond
inp.setAim(true); ok(inp.mouse.rightDown, 'weer aan');
S.setSetting('tikStand', 'uit'); ok(!inp.mouse.rightDown, 'de optie uitzetten wist het vastgehouden richten');
S.setSetting('tikStand', 'beide');
toets('keydown', 'Shift'); toets('keyup', 'Shift'); muis('mousedown', 2); muis('mouseup', 2);
ok(inp.isDown('shift') && inp.mouse.rightDown, 'beide: rennen en richten blijven aan');
inp.reset(); // het venster verliest de focus
S.setSetting('tikStand', 'uit'); ok(!inp.isDown('shift') && !inp.mouse.rightDown, 'uit na beide: alles los');


// #1655: de echte Input met tikstand bewegen en alles
S.setSetting('tikStand', 'bewegen');
toets('keydown', 'w'); toets('keyup', 'w');
ok(inp.isDown('w') && inp.axis()[1] === -1, 'bewegen: na een tik en loslaten loopt de speler door');
inp.endFrame(); ok(inp.isDown('w'), 'bewegen: blijft over beelden heen aan');
toets('keydown', 's'); toets('keyup', 's');
ok(!inp.isDown('w') && !inp.isDown('s') && inp.axis()[1] === 0, 'bewegen: een tik op S stopt');
toets('keydown', 'w'); toets('keyup', 'w');
inp.latchOk = () => false; inp.endFrame(); inp.latchOk = null;
ok(!inp.isDown('w'), 'bewegen: een voertuig, menu of pauze wist de richting');
toets('keydown', 'w'); toets('keyup', 'w'); S.setSetting('tikStand', 'uit');
ok(!inp.isDown('w'), 'bewegen: de instelling uitzetten wist de richting');
S.setSetting('tikStand', 'alles'); inp.endFrame();
toets('keydown', 'Control'); toets('keyup', 'Control');
ok(inp.isDown('control'), 'alles: sluipen blijft aan na een tik');
toets('keydown', 'Control'); toets('keyup', 'Control');
ok(!inp.isDown('control'), 'alles: een tweede tik zet sluipen uit');
S.setSetting('tikStand', 'uit');

// #1656: muisknoppen en toetsen voor schieten en richten (muisbinds.js)
S.setSetting('muisBinds', { schieten: 'knop3' });
muis('mousedown', 0); ok(!inp.mouse.down, 'muisbinds: de linkerknop schiet niet meer als schieten op een zijknop staat');
muis('mousedown', 3); ok(inp.mouse.down, 'muisbinds: de zijknop schiet'); muis('mouseup', 3); ok(!inp.mouse.down, 'muisbinds: loslaten stopt');
S.setSetting('muisBinds', { schieten: 'toets:/', richten: 'toets:;' });
toets('keydown', '/'); ok(inp.mouse.down && !inp.isDown('/'), 'muisbinds: de schuine streep schiet en is geen speltoets'); toets('keyup', '/'); ok(!inp.mouse.down, 'muisbinds: loslaten stopt het schieten');
toets('keydown', ';'); ok(inp.mouse.rightDown, 'muisbinds: de puntkomma richt'); toets('keyup', ';'); ok(!inp.mouse.rightDown, 'muisbinds: loslaten stopt het richten');
S.setSetting('muisBinds', {});
muis('mousedown', 0); ok(inp.mouse.down, 'muisbinds: standaard schiet links weer'); muis('mouseup', 0);
import { effectsFor } from '../game/js/a11ylogic.js';
ok(effectsFor({ sway: false }).cameraSway === 0 && effectsFor({}).cameraSway === 1 && effectsFor({ sway: false }).cameraShake > 0, 'cameraDeinen uit zet alleen het deinen uit, niet het schudden');
console.log(`holdlatch_test: ${n} controles ok`);
process.exit(0);

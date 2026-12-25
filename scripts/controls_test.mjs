import fs from 'node:fs';
// Logic test for the control scheme (game/js/controls.js): rebinding with
// swaps, the key translation input.js uses, damaged saves, the controller
// tables and the glyph lookup.
//   node scripts/controls_test.mjs
import * as C from '../game/js/controls.js';
import { BELL_KEYS } from '../game/js/carillonrules.js';

let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

// keyboard
let r = C.bindKey({}, 'e', 'b');
ok(r.binds.e === 'b' && !r.swapped, 'bind e to a free key', r);
let t = C.keyTranslation(r.binds);
ok(t.get('b') === 'e', 'b now sends e');
ok(t.has('e') && t.get('e') === null, 'e itself does nothing now');
r = C.bindKey({}, 'e', 'f');
ok(r.swapped === 'f' && r.binds.e === 'f' && r.binds.f === 'e', 'binding e to f swaps them', r);
t = C.keyTranslation(r.binds);
ok(t.get('f') === 'e' && t.get('e') === 'f', 'swap translates both ways');
r = C.bindKey(r.binds, 'e', 'e');
ok(!('e' in r.binds) && !('f' in r.binds), 'binding back to the default clears both', r.binds);
ok(C.keyTranslation({}).size === 0, 'no binds, no translation');
ok(!C.isBindableKey('escape') && !C.isBindableKey('enter') && !C.isBindableKey('arrowup') && !C.isBindableKey('f5'), 'fixed keys cannot be bound');
ok(C.isBindableKey('g') && C.isBindableKey(' ') && C.isBindableKey('shift') && C.isBindableKey(';'), 'normal keys can');
r = C.bindKey({}, 'nonsense', 'g');
ok(Object.keys(r.binds).length === 0, 'unknown action ignored');
// three-way: w->x (x was coo), then x(coo)->w
r = C.bindKey({}, 'w', 'x');
ok(r.binds.w === 'x' && r.binds.x === 'w', 'w takes x, coo key goes to w', r.binds);
const phys = C.KEY_ACTIONS.map(([k]) => C.physicalKey(r.binds, k));
ok(new Set(phys).size === phys.length, 'never two actions on one key');

// damaged saves
ok(Object.keys(C.normalizeKeyBinds({ e: 'f' })).length === 0, 'a duplicate (e and f both on f) falls back to defaults');
ok(JSON.stringify(C.normalizeKeyBinds({ e: 'b', zz: 'q', w: 5, a: 'escape' })) === '{"e":"b"}', 'unknown, non-string and fixed entries are dropped');
// 11-12: G werd een actie; een oude indeling met iets op G blijft staan en G ruilt naar de vrijgekomen toets
ok(JSON.stringify(C.normalizeKeyBinds({ e: 'g' })) === '{"e":"g","g":"e"}', 'een bewaarde keuze op G blijft, de G-actie schuift naar E');
ok(C.KEY_ACTIONS.some(([k, , g]) => k === 'g' && g === 'actie'), 'de voertuigdiensten op G zijn aanpasbaar');
ok(JSON.stringify(C.normalizeKeyBinds(null)) === '{}', 'null is empty');

// controller remap
let p = C.bindButton({}, 'a', 'b');
ok(p.binds.a === 'b' && p.binds.b === 'a' && p.swapped === 'b', 'A and B swap', p);
const slots = C.buttonSlots(p.binds);
ok(slots.b === 'a' && slots.a === 'b', 'pressing B plays the A slot');
ok(Object.keys(C.bindButton({}, 'start', 'a').binds).length === 0, 'start is not remappable');
ok(Object.keys(C.normalizePadBinds({ a: 'b' })).length === 0, 'a broken pad permutation resets');

// glyph lookup
ok(C.padSlotFor('E', 'foot') === 'y', 'E on foot is Y');
ok(C.padSlotFor('SPACE', 'vehicle') === 'a', 'Space in a car is A (handbrake)');
ok(C.padSlotFor('LMB', 'foot') === 'rt' && C.padSlotFor('RMB', 'foot') === 'lt', 'mouse buttons are the triggers');
ok(C.padSlotFor('W', 'vehicle') === 'rt' && C.padSlotFor('S', 'vehicle') === 'lt', 'gas and brake on the triggers');
ok(C.padSlotFor('WASD', 'foot') === 'lstick' && C.padSlotFor('MOUSE', 'foot') === 'rstick', 'sticks');
ok(C.padSlotFor('ESC', 'menu') === 'b' && C.padSlotFor('Enter', 'menu') === 'a', 'menu back and ok');
ok(C.padSlotFor('K', 'foot') === 'down', 'the kiss is on the D-pad');
ok(C.padSlotFor('F', 'vehicle') === 'y', 'F falls back to what E does');
ok(C.padSlotFor('1', 'foodtruck') === 'up' && C.padSlotFor('6', 'foodtruck') === 'rb', 'the frituur menu on the D-pad and bumpers');
ok(C.padSlotFor('Q', 'skutsje') === 'rb' && C.padSlotFor('Z', 'skutsje') === 'lb', 'sail trim on the bumpers');
ok(C.padFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)') === 'ps', 'DualSense is ps');
ok(C.padFamily('Steam Deck Controller (Vendor: 28de)') === 'deck', 'Steam Deck');
ok(C.padFamily('Xbox Wireless Controller') === 'xbox', 'Xbox');

// the helicopter: WASD flies (stick), Space up, Ctrl down, Shift faster
ok(C.PAD_MAPS.heli.stick === 'move', 'heli: the left stick flies forward/back and turns');
ok(C.padSlotFor('W', 'heli') === 'lstick' && C.padSlotFor('A', 'heli') === 'lstick', 'heli: W and A are the left stick');
ok(C.padSlotFor('SPACE', 'heli') === 'a' && C.padSlotFor('CTRL', 'heli') === 'b', 'heli: up on A, down on B');
ok(C.PAD_MAPS.heli.rt === ' ' && C.PAD_MAPS.heli.lt === 'control', 'heli: RT up, LT down');
ok(C.padSlotFor('SHIFT', 'heli') === 'rb', 'heli: faster on RB');
ok(C.KEY_ACTIONS.some(([k, d]) => k === 'control' && /heli/.test(d)) && C.KEY_ACTIONS.some(([k, d]) => k === ' ' && /heli/.test(d)), 'heli up/down named in the rebind list');

// the radio: one station, so one on/off key (N) on foot; in a vehicle LB is the trekker hef (#495)
ok(C.KEY_ACTIONS.some(([k, d]) => k === 'n' && /radio aan of uit/i.test(d)), 'N turns the radio on or off');
ok(!C.KEY_ACTIONS.some(([k]) => k === 'b') && !C.KEY_ACTIONS.some(([k, d]) => k !== 'n' && /zender/i.test(d)), 'no separate previous/next station keys left (the next station is Shift+N, radiokeuze 21-11)');
ok(C.padSlotFor('N', 'foot') === 'up' && /volgende zender/i.test(C.slotUses('up')), 'N on foot is D-pad up (the next channel, F3q), and Besturing says so', C.slotUses('up'));
ok(C.PAD_MAPS.vehicle.lb === 't' && /hef/i.test(C.slotUses('lb')), 'LB in a vehicle is the trekker hef', C.slotUses('lb'));
{ const u = C.slotUseParts('lb'); ok(/hef/i.test(u.rijden) && u.voet && u.menu && u.rijden !== u.voet, 'S10: LB heeft een kolom te voet, rijden en menu', JSON.stringify(u)); }
ok(JSON.stringify(C.normalizeKeyBinds({ b: ';', n: ';' })) === '{"n":";"}', 'a saved bind for the old B action is dropped, N keeps its own');

// every situation maps every game key it needs to some button (F falls back to E via Y on foot, #495)
// Hengelen (i) zit op het pad alleen in een stilliggende boot; te voet is het toetsenbord/muis, want X
// blijft daar F (uitstappen bij de attracties en de F-knop op aanraakbediening).
const need = { foot: [' ', 'control', 'f', 'e', 'k', 'm', 'escape', 'shift', 'tab', 'o'], vehicle: [' ', 'e', 'h', 'l', 'q', 'm', 'escape', 'shift', 'i', 't', '@fire'],
  heli: [' ', 'control', 'e', 'shift'], pigeon: [' ', 'control', 'f', 'e', 'c', 'q', 'x', 'shift'], menu: ['enter', 'escape', 'q', 'e'], minigame: [' ', 'backspace', 'e'], foodtruck: ['1', '2', '3', '4', '5', '6', ' ', 'backspace'],
  pannenkoek: ['q', 'w', 'e', 'r', '1', '2', '3', 'backspace', 'escape'],
  klokken: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';', ' ', 'backspace', 'q', 'e', 'escape'], train: ['t', 'backspace', 'e', 'escape'] };
for (const [ctx, keys] of Object.entries(need)) {
  for (const k of keys) {
    const has = Object.values(C.PAD_MAPS[ctx]).includes(k) || (C.PAD_MAPS[ctx].stick === 'arrows' && false);
    ok(has, `${ctx} has a button for "${k}"`);
  }
}

// the phone is the pause menu (Esc): T is no longer a phone key, it is the trekker hef and the train walk (#495)
ok(!C.KEY_ACTIONS.some(([k, d]) => k === 't' && !/snelle zinnen/i.test(d)) && !C.KEY_ACTIONS.some(([, d]) => /^telefoon$/i.test(d)), 'no T phone action left (T is the quick-phrase wheel in Samen spelen, #1159)');
ok(C.PAD_MAPS.vehicle.lb === 't' && C.PAD_MAPS.train.down === 't', 'T is the trekker hef (LB) and the train walk (D-pad down)');
ok(JSON.stringify(C.normalizeKeyBinds({ t: 'j', m: 'g' })) === '{"m":"g","g":"m"}', 'a saved bind for the old T phone key is dropped, others stay');
ok(C.padSlotFor('ESC', 'foot') === 'start' && C.padSlotFor('ESC', 'vehicle') === 'start', 'Esc (the phone) is Start on the pad');
ok(C.padSlotFor('T', 'menu') === null, 'T means nothing in the menu any more');
ok(C.padSlotFor('I', 'foot') === null && C.padSlotFor('I', 'vehicle') === 'down', 'hengelen zit op D-pad omlaag in een stilliggende boot, niet te voet (X blijft F: uitstappen)');

// 11-12 (besluit eigenaar): een minigamebord toont de toets waar de actie nu op staat
{
  const K = await import('../game/js/keycap.js');
  ok(K.boundKeyText('E', { e: 'b' }) === 'B' && K.boundKeyText('SPATIE', {}) === 'SPATIE' && K.boundKeyText('Spatie', { ' ': 'v' }) === 'V', 'minigamebord: de aangepaste toets, anders het eigen label');
  ok(K.boundKeyText('Muis', {}) === 'Muis' && K.boundKeyText('BACKSPACE', { backspace: 'x' }) === 'X', 'een woord blijft, Backspace volgt zijn toets');
  const kit = fs.readFileSync(new URL('../game/js/minigamekit.js', import.meta.url), 'utf8');
  ok(/export const key = \(t\) => .*boundKeyText\(t\)/.test(kit), 'minigamekit key() gebruikt de toetsindeling');
}

// browser defaults: Ctrl+W closes the tab, so Ctrl's action starts on C
ok(C.physicalKey({}, 'control') === 'control' && C.keyWord({}, 'control') === 'Ctrl', 'desktop keeps Ctrl');
C.setKeyPlatform('browser');
ok(C.physicalKey({}, 'control') === 'c' && C.physicalKey({}, 'c') === 'g' && C.physicalKey({}, 'g') === 'b', 'browser: crouch/down on C, coo on G, the vehicle service on B (11-12)');
ok(C.keyWord({}, 'control') === 'C' && C.keyWord({}, ' ') === 'Spatie', 'keyWord for running text');
t = C.keyTranslation({});
ok(t.get('control') === null && t.get('c') === 'control' && t.get('g') === 'c', 'browser: Ctrl does nothing, C sends control, G sends c');
r = C.bindKey({}, 'control', 'control');
ok(r.binds.control === 'control' && C.physicalKey(r.binds, 'control') === 'control', 'browser: Ctrl can be chosen back', r.binds);
ok(C.keyTranslation(r.binds).get('control') === undefined, 'and then Ctrl is not remapped');
r = C.bindKey(r.binds, 'control', 'c');
ok(!('control' in r.binds), 'binding back to the browser default clears it', r.binds);
const bphys = C.KEY_ACTIONS.map(([k]) => C.physicalKey({}, k));
ok(new Set(bphys).size === bphys.length, 'browser defaults: never two actions on one key');
ok(JSON.stringify(C.normalizeKeyBinds({})) === '{}', 'browser: empty binds stay empty');
C.setKeyPlatform('desktop');

// look back in a vehicle: Q / right stick / middle mouse, any speed
ok(C.lookBackActive({ inVehicle: true, qDown: true }), 'Q looks back in a vehicle');
ok(C.lookBackActive({ inVehicle: true, middleDown: true, noLookBack: true }), 'middle mouse looks back even when a minigame owns Q');
ok(!C.lookBackActive({ inVehicle: true, qDown: true, noLookBack: true }), 'skutsje: Q trims the sail');
ok(!C.lookBackActive({ inVehicle: false, qDown: true }) && !C.lookBackActive({ inVehicle: true, qDown: true, override: true }), 'not on foot or in a cutscene');
for (const speed of [5, 20, 40, 60]) {
  // car drives +x; looking back the camera wants to sit 5 m ahead of it
  let carX = 0, camX = -5;
  const dt = 1 / 60;
  for (let i = 0; i < 120; i++) {
    carX += speed * dt;
    camX += (carX + 5 - camX) * C.chaseFollowLerp(dt, { lookBack: true, cut: i === 0 });
  }
  ok(camX - carX > 4.9, `looking back at ${speed} m/s the camera stays ahead of the car`, camX - carX);
}
ok(C.chaseFollowLerp(1 / 60) < 1, 'normal chase camera still eases');

// manual shifting: keys, clutch and the bumpers
ok(['.', ',', 'j'].every((k) => C.KEY_ACTIONS.some(([c]) => c === k)), 'shift up, shift down and the clutch are rebindable keys');
ok(C.PAD_MAPS.vehicleManual.rb === '.' && C.PAD_MAPS.vehicleManual.lb === ',' && C.PAD_MAPS.vehicleManual.ls === 'j', 'bumpers shift and L3 is the clutch in the manual vehicle map');
ok(C.PAD_MAPS.vehicleManual.rt === '@gas' && C.PAD_MAPS.vehicleManual.lt === '@brake' && C.PAD_MAPS.vehicleManual.stick === 'steer', 'gas, brake and steering stay as in the automatic vehicle map');
ok(C.PAD_MAPS.vehicleManual.up === 't', 'in a manual tractor the hef moves to the D-pad');
ok(new Set(C.KEY_ACTIONS.map(([k]) => C.physicalKey({}, k))).size === C.KEY_ACTIONS.length, 'no two actions share a default key');

// the carillon: all eight bell keys sit on the pad, each on its own button
ok(BELL_KEYS.every((k) => Object.values(C.PAD_MAPS.klokken).includes(k)), 'klokken: every bell key has a button');
ok(new Set(BELL_KEYS.map((k) => C.padSlotFor(k, 'klokken'))).size === BELL_KEYS.length, 'klokken: each bell is its own button');

// --- context-scoped keyboard & gamepad bindings (#1828) ---
{
  // situation -> remapping context mapping
  for (const s of ['plane', 'heli', 'pigeon']) ok(C.bindContextFor(s) === 'aircraft', `bindContextFor(${s}) === aircraft`);
  for (const s of ['vehicle', 'vehicleManual', 'bus', 'skutsje', 'trekker', 'train']) ok(C.bindContextFor(s) === 'vehicle', `bindContextFor(${s}) === vehicle`);
  for (const s of ['menu', 'osk', 'film', 'vliegschool']) ok(C.bindContextFor(s) === 'menu', `bindContextFor(${s}) === menu`);
  for (const s of ['foot', 'minigame', 'zit', 'coopvraag', 'zinnenwiel', 'hengelen', 'klokken', 'pannenkoek', 'klimtoren', 'voetbal', 'foodtruck']) ok(C.bindContextFor(s) === 'foot', `bindContextFor(${s}) === foot`);

  // no duplicate default keys in any context on desktop or browser
  for (const platform of ['desktop', 'browser']) {
    C.setKeyPlatform(platform);
    for (const c of C.BIND_CONTEXTS) {
      const defaults = C.KEY_ACTIONS.map(([k]) => C.physicalKey({}, k, c));
      ok(new Set(defaults).size === defaults.length, `${platform}/${c}: no duplicate default keys`);
    }
  }
  C.setKeyPlatform('desktop');

  // flat AZERTY layout falls back cleanly across ALL contexts including menu, film, vliegschool, osk
  const azerty = C.normalizeKeyBinds({ w: 'z', z: 'w', a: 'q', q: 'a' });
  ok(azerty.w === 'z' && azerty.a === 'q' && !azerty.foot && !azerty.menu, 'flat AZERTY stays flat for older versions', azerty);
  for (const sit of ['foot', 'vehicle', 'aircraft', 'menu', 'film', 'vliegschool', 'osk']) {
    ok(C.physicalKey(azerty, 'w', sit) === 'z' && C.physicalKey(azerty, 'a', sit) === 'q', `AZERTY keeps ZQSD in ${sit}`);
    const tr = C.keyTranslation(azerty, sit);
    ok(tr.get('z') === 'w' && tr.get('q') === 'a', `AZERTY translation keeps Z->W and Q->A in ${sit}`);
  }

  // rebound G works on foot and in every other context (single KEY_ACTIONS source of truth)
  const gBind = C.bindKey({}, 'g', 'b').binds;
  for (const c of C.BIND_CONTEXTS) {
    ok(C.physicalKey(gBind, 'g', c) === 'b' && C.keyTranslation(gBind, c).get('b') === 'g', `rebound G works in ${c}`);
  }

  // rebinding E in aircraft changes plane rudder right without affecting foot or vehicle, while keeping flat AZERTY
  let kb = C.bindKey(azerty, 'e', 'b', 'aircraft');
  ok(kb.binds.w === 'z' && kb.binds.a === 'q', 'flat base keys stay at top level when adding aircraft override', kb.binds);
  ok(C.physicalKey(kb.binds, 'e', 'aircraft') === 'b' && !kb.swapped, 'aircraft: e -> b', kb);
  ok(C.physicalKey(kb.binds, 'w', 'aircraft') === 'z' && C.physicalKey(kb.binds, 'a', 'aircraft') === 'q', 'aircraft inherits AZERTY from flat base');
  ok(C.physicalKey(kb.binds, 'e', 'foot') === 'e' && C.physicalKey(kb.binds, 'e', 'vehicle') === 'e', 'foot and vehicle e stay unchanged');
  // cross-context reuse: bind physical B to Q in vehicle as well
  kb = C.bindKey(kb.binds, 'q', 'b', 'vehicle');
  ok(C.physicalKey(kb.binds, 'q', 'vehicle') === 'b' && C.physicalKey(kb.binds, 'e', 'aircraft') === 'b', 'same physical key B reused in aircraft and vehicle');
  // swap inside aircraft only: bind Q in aircraft to B -> swaps with E in aircraft, vehicle unaffected
  kb = C.bindKey(kb.binds, 'q', 'b', 'aircraft');
  ok(kb.swapped === 'e' && C.physicalKey(kb.binds, 'q', 'aircraft') === 'b' && C.physicalKey(kb.binds, 'e', 'aircraft') === 'a', 'aircraft swap stays inside aircraft (Q was on A from AZERTY)', kb);
  ok(C.physicalKey(kb.binds, 'q', 'vehicle') === 'b' && C.physicalKey(kb.binds, 'e', 'foot') === 'e', 'other contexts untouched after aircraft swap');
  // overriding a flat bind back to its default in one context
  const wBack = C.bindKey(azerty, 'w', 'w', 'aircraft').binds;
  ok(C.physicalKey(wBack, 'w', 'aircraft') === 'w' && C.physicalKey(wBack, 'z', 'aircraft') === 'z', 'aircraft can override flat AZERTY W back to W', wBack);
  ok(C.physicalKey(wBack, 'w', 'foot') === 'z' && C.physicalKey(wBack, 'w', 'menu') === 'z', 'foot and menu keep flat AZERTY W -> Z');
  // active context default for physicalKey & keyWord
  C.setContextProvider(() => 'aircraft');
  ok(C.physicalKey(kb.binds, 'q') === 'b' && C.keyWord(kb.binds, 'q') === 'B', 'physicalKey/keyWord default to active context');
  C.setContextProvider(null);
  ok(C.physicalKey(kb.binds, 'q') === 'a', 'switching active context back to foot restores foot (AZERTY Q->A)');
  ok(C.physicalKey(kb.binds, 'e', 'all') === 'e' && C.physicalKey(kb.binds, 'w', 'all') === 'z', 'ctx="all" reads flat base directly');

  // browser defaults protect Ctrl+W in every context
  C.setKeyPlatform('browser');
  for (const c of C.BIND_CONTEXTS) {
    const tr = C.keyTranslation({}, c);
    ok(tr.get('control') === null, `browser/${c}: Ctrl is disabled to protect Ctrl+W`);
  }
  C.setKeyPlatform('desktop');

  // per-context gamepad swapping with flat base fallback
  const flatPad = C.bindButton({}, 'x', 'y').binds;
  ok(flatPad.x === 'y' && flatPad.y === 'x' && !flatPad.foot, 'flat padBinds stay flat for older versions', flatPad);
  let pb = C.bindButton(flatPad, 'a', 'b', 'vehicle');
  ok(pb.swapped === 'b' && C.physicalButton(pb.binds, 'a', 'vehicle') === 'b' && C.physicalButton(pb.binds, 'b', 'vehicle') === 'a', 'vehicle: A and B swapped', pb);
  ok(C.physicalButton(pb.binds, 'x', 'vehicle') === 'y', 'vehicle inherits flat X/Y swap');
  ok(C.physicalButton(pb.binds, 'a', 'foot') === 'a' && C.physicalButton(pb.binds, 'a', 'aircraft') === 'a' && C.physicalButton(pb.binds, 'a', 'menu') === 'a', 'foot, aircraft, menu pad buttons unaffected');
  ok(C.physicalButton(pb.binds, 'x', 'menu') === 'y', 'menu inherits flat X/Y swap');
  ok(C.buttonSlots(pb.binds, 'xbox', 'vehicle').b === 'a' && C.buttonSlots(pb.binds, 'xbox', 'menu').a === 'a', 'buttonSlots resolves per context');
  ok(Object.keys(C.bindButton({}, 'start', 'a', 'vehicle').binds).length === 0, 'start remains non-remappable in scoped mode');

  // normalization is idempotent and preserves flat base even if a context override is damaged
  ok(JSON.stringify(C.normalizeKeyBinds(kb.binds)) === JSON.stringify(kb.binds), 'normalizeKeyBinds is idempotent');
  ok(JSON.stringify(C.normalizePadBinds(pb.binds)) === JSON.stringify(pb.binds), 'normalizePadBinds is idempotent');
  const damagedCtx = C.normalizeKeyBinds({ w: 'z', z: 'w', aircraft: { e: 'f' } });
  ok(damagedCtx.w === 'z' && damagedCtx.z === 'w' && !damagedCtx.aircraft, 'damaged context override falls back to flat base without losing flat base', damagedCtx);

  // BIND_CONTEXT_TABS and slotUseInContext cover all four situations
  ok(C.BIND_CONTEXT_TABS.length === 4 && C.BIND_CONTEXT_TABS.map(([id]) => id).join(',') === 'foot,vehicle,aircraft,menu', 'BIND_CONTEXT_TABS lists all 4 situations');
  ok(Boolean(C.slotUseInContext('a', 'foot')) && Boolean(C.slotUseInContext('lb', 'vehicle')) && Boolean(C.slotUseInContext('a', 'aircraft')) && Boolean(C.slotUseInContext('a', 'menu')), 'slotUseInContext returns descriptions across all 4 situations');
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

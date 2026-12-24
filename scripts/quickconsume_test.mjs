// Quick-use consumables hotkey and action radial menu tests (game/js/quickconsume.js).
//   node scripts/quickconsume_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Minimal in-memory storage so difficulty/settings modules do not touch real storage.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const Q = await import('../game/js/quickconsume.js');
const E = await import('../game/js/eten.js');
const C = await import('../game/js/controls.js');
const R = await import('../game/js/actionradial.js');
const { radialHtml } = await import('../game/js/actionradialui.js');
const TL = await import('../game/js/touchlogic.js');
const { registerBusyProbe } = await import('../game/js/busy.js');
const { keyGlyph } = await import('../game/js/inputglyphs.js');

let n = 0;
let fails = 0;
const test = (name, fn) => {
  n++;
  try {
    fn();
  } catch (err) {
    fails++;
    console.log('FAIL', name, '\n  ', err.message);
  }
};

function makeWorld({ health = 100, time = 10, honger = { h: 0, b: 0 }, eten = {}, pressed = null } = {}) {
  const messages = [];
  const consumedKeys = [];
  const audioEvents = [];
  const w = {
    health,
    time,
    honger,
    eten: { ...eten },
    paused: false,
    uiPaused: false,
    coopHold: false,
    player: { x: 10, y: 20, character: 'tammo', ragdoll: false },
    audioEvents,
    messages,
    consumedKeys,
    addMessage(text, dur) { messages.push({ text, dur }); },
    input: {
      wasPressed: (k) => k === pressed,
      consume: (k) => consumedKeys.push(k),
    },
  };
  return w;
}

// 1. Controls, keybind migration, glyph, and action radial wheel items
test('controls: quick-consume keybind is in KEY_ACTIONS, LATER_ACTIONS, and WHEEL_ITEMS', () => {
  assert.ok(C.KEY_ACTIONS.some(([k, , g]) => k === Q.QUICK_CONSUME_KEY && g === 'actie'));
  assert.ok(keyGlyph(Q.QUICK_CONSUME_KEY), 'quick-consume key has a keyboard glyph');

  // Migration: an existing save binding another action to '=' swaps cleanly without conflict.
  const migrated = C.normalizeKeyBinds({ e: Q.QUICK_CONSUME_KEY });
  assert.equal(migrated.e, Q.QUICK_CONSUME_KEY);
  assert.equal(migrated[Q.QUICK_CONSUME_KEY], 'e');

  // Rebinding works via bindKey.
  const rebound = C.bindKey({}, Q.QUICK_CONSUME_KEY, 'k');
  assert.equal(rebound.binds[Q.QUICK_CONSUME_KEY], 'k');
  assert.equal(rebound.swapped, 'k');

  // Action radial entry exists in WV, WRIJ, and WLUCHT contexts.
  const item = C.WHEEL_ITEMS.find((it) => it.id === 'eten');
  assert.ok(item && item.action === 'etenwiel' && item.key === Q.QUICK_CONSUME_KEY);
  for (const ctx of ['foot', 'hengelen', 'vehicle', 'vehicleManual', 'bus', 'skutsje', 'trekker', 'heli', 'plane']) {
    const pages = C.wheelItemsFor(ctx);
    assert.ok(pages.some((p) => p.items.some((it) => it.id === 'eten')), `${ctx} includes consumables in wheel`);
  }
  assert.equal(C.wheelItemsFor('menu').length, 0);
  assert.equal(C.wheelItemsFor('minigame').length, 0);
});

// 2. Smart selection logic
test('smart selection: prioritizes EHBO at low health and food at moderate health or when hungry', () => {
  const low = makeWorld({ health: 40, eten: { ehbo: 1, kapsalon: 1, kroket: 2 } });
  assert.equal(Q.pickBestConsumable(low).id, 'ehbo', 'low health picks EHBO');

  const lowNoEhbo = makeWorld({ health: 40, eten: { krentenbol: 2, kapsalon: 1, kroket: 1 } });
  assert.equal(Q.pickBestConsumable(lowNoEhbo).id, 'kapsalon', 'low health without EHBO picks highest-HP food');

  const moderate = makeWorld({ health: 88, eten: { ehbo: 1, kapsalon: 1, kroket: 1, eierbal: 1, krentenbol: 1 } });
  assert.equal(Q.pickBestConsumable(moderate).id, 'eierbal', 'moderate health picks smallest food covering missing HP (12)');

  const moderateOnlyEhbo = makeWorld({ health: 75, eten: { ehbo: 1 } });
  assert.equal(Q.pickBestConsumable(moderateOnlyEhbo).id, 'ehbo', 'falls back to EHBO when no food is carried');

  const hungryFull = makeWorld({ health: 100, honger: { h: 12, b: 0 }, eten: { ehbo: 1, kapsalon: 1, krentenbol: 1 } });
  assert.equal(Q.pickBestConsumable(hungryFull).id, 'krentenbol', 'full health + peckish picks lowest-HP food');

  const fishOnly = makeWorld({ health: 80, eten: { 'vis:karper': 2 } });
  assert.equal(Q.pickBestConsumable(fishOnly).id, 'vis:karper', 'caught fish is selectable');

  const empty = makeWorld({ health: 50, eten: {} });
  assert.equal(Q.pickBestConsumable(empty), null, 'empty inventory returns null');
});

// 3. Hotkey consumption, sound effects, animation, and toast messages
test('hotkey: consumes EHBO at low health with shop_bag_rustle sound and HUD toast', () => {
  const w = makeWorld({ health: 40, time: 20, eten: { ehbo: 2, kroket: 1 }, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.health, 85);
  assert.equal(w.eten.ehbo, 1);
  assert.equal(w.eten.kroket, 1);
  assert.equal(w.paused, false, 'does not pause gameplay');
  assert.equal(w.audioEvents.length, 1);
  assert.equal(w.audioEvents[0].name, 'shop_bag_rustle');
  assert.equal(w.messages.length, 1);
  assert.match(w.messages[0].text, /EHBO-doos.*netjes verbonden/);
});

test('hotkey: consumes snack when hungry at full health with snack_wrap sound and eating animation', () => {
  const w = makeWorld({ health: 100, time: 30, honger: { h: 12, b: 0 }, eten: { ehbo: 1, kroket: 2 }, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.health, 100);
  assert.equal(w.eten.kroket, 1);
  assert.equal(w.eten.ehbo, 1);
  assert.equal(w.honger.h, 0, 'hunger is reset');
  assert.equal(w.player.etenAct, 'eat', 'eating animation started');
  assert.ok(w.player.etenTot > w.time);
  assert.equal(w.audioEvents.length, 1);
  assert.equal(w.audioEvents[0].name, 'snack_wrap');
  assert.equal(w.messages.length, 1);
  assert.match(w.messages[0].text, /Kroket/);
});

test('hotkey: full health with no hunger or empty inventory leaves inventory unchanged and shows eet() message', () => {
  const full = makeWorld({ health: 100, time: 40, honger: { h: 0, b: 0 }, eten: { kroket: 2 }, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(full), true);
  assert.equal(full.eten.kroket, 2);
  assert.equal(full.audioEvents.length, 0, 'no sfx when nothing is consumed');
  assert.equal(full.messages.length, 1);
  assert.match(full.messages[0].text, /je zit vol/);

  const empty = makeWorld({ health: 60, time: 40, eten: {}, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(empty), true);
  assert.deepEqual(empty.eten, {});
  assert.equal(empty.audioEvents.length, 0);
  assert.equal(empty.messages.length, 1);
  assert.equal(empty.messages[0].text, E.eet(empty, ''));
});

// 4. Double-consumption prevention (cooldown + eating animation)
test('double consumption guard: respects cooldown and active eating animation', () => {
  const w = makeWorld({ health: 50, time: 100, eten: { kroket: 3, ehbo: 2 }, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.eten.ehbo, 1, 'first press uses EHBO (health 50 -> 95)');

  // 0.5s later: blocked by cooldown
  w.time = 100.5;
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.eten.ehbo, 1);
  assert.equal(w.eten.kroket, 3, 'second press within cooldown is blocked');

  // After cooldown (102s), health is 95 -> eats kroket and starts 5s eating animation
  w.time = 102;
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.eten.kroket, 2);
  assert.equal(w.player.etenAct, 'eat');

  // 2s later (still eating, health drops to 80): snack is blocked by active eating animation
  w.time = 104;
  w.health = 80;
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.eten.kroket, 2, 'cannot start another snack while eating animation is active');

  // After eating finishes (108s): allowed again
  w.time = 108;
  assert.equal(Q.tryQuickConsume(w), true);
  assert.equal(w.eten.kroket, 1);
});

// 5. Blocking during pause, cutscenes, and incompatible minigames
test('guards: blocks quick consumption when paused, in cutscenes, or in minigames', () => {
  const paused = makeWorld({ health: 40, eten: { ehbo: 1 }, pressed: Q.QUICK_CONSUME_KEY });
  paused.paused = true;
  assert.equal(Q.tryQuickConsume(paused), false);
  assert.equal(paused.eten.ehbo, 1);

  const minigame = makeWorld({ health: 40, eten: { ehbo: 1 }, pressed: Q.QUICK_CONSUME_KEY });
  minigame.activityGame = 'carillon';
  assert.equal(Q.tryQuickConsume(minigame), false);
  assert.equal(minigame.eten.ehbo, 1);

  const pigeon = makeWorld({ health: 40, eten: { ehbo: 1 }, pressed: Q.QUICK_CONSUME_KEY });
  pigeon.pigeonMode = true;
  assert.equal(Q.tryQuickConsume(pigeon), false);

  let cine = true;
  registerBusyProbe('cinematic', () => cine);
  const cut = makeWorld({ health: 40, eten: { ehbo: 1 }, pressed: Q.QUICK_CONSUME_KEY });
  assert.equal(Q.tryQuickConsume(cut), false, 'blocked during cinematic');
  cine = false;
  assert.equal(Q.tryQuickConsume(cut), true, 'allowed once cinematic ends');
  assert.equal(cut.eten.ehbo, undefined);
});

// 6. Action radial menu population, selection, and touch integration
test('radial menu: opens list via runRadialAction, renders items, and consumes selected item', () => {
  const w = makeWorld({ health: 70, time: 200, eten: { ehbo: 1, kroket: 2, 'vis:karper': 1 } });
  Q.initQuickConsume(w);

  assert.equal(R.runRadialAction('etenwiel'), true, 'runRadialAction opens consumables radial');
  assert.equal(R.radialIsOpen(), true);
  assert.equal(w.paused, false, 'opening radial does not pause game');

  const model = R.radialModel();
  assert.equal(model.layout, 'lijst');
  assert.equal(model.items.length, 3);
  const html = radialHtml(model);
  assert.match(html, /EHBO-doos/);
  assert.match(html, /Kroket/);
  assert.match(html, /Karper/);
  assert.match(html, /2× · \+8 gezondheid/);

  // Pick Kroket
  const kroketIndex = model.items.findIndex((it) => it.id === 'kroket');
  assert.ok(kroketIndex >= 0);
  R.radialPick(kroketIndex);
  assert.equal(R.radialIsOpen(), false, 'wheel closes after selection');
  assert.equal(w.eten.kroket, 1);
  assert.equal(w.health, 78);
  assert.equal(w.audioEvents.length, 1);
  assert.equal(w.audioEvents[0].name, 'snack_wrap');
  assert.equal(w.messages.length, 1);
  assert.match(w.messages[0].text, /Kroket/);

  // Empty inventory radial feedback
  const empty = makeWorld({ health: 70, time: 210, eten: {} });
  Q.initQuickConsume(empty);
  assert.equal(R.runRadialAction('etenwiel'), false);
  assert.equal(R.radialIsOpen(), false);
  assert.equal(empty.messages.length, 1);
  assert.equal(empty.messages[0].text, 'Dat heb je niet bij je.');
});

test('touch controls: exposes consumables radial behind Meer and wires runRadialAction', () => {
  for (const ctx of ['foot', 'vehicle', 'bus', 'heli', 'plane']) {
    assert.ok(TL.touchMore(ctx).some((m) => m.action === '@etenwiel' && m.label === 'Eten'), `${ctx} has Eten behind Meer`);
  }
  for (const ctx of ['cutscene', 'minigame', 'menu', 'voetbal', 'pannenkoek']) {
    assert.ok(!TL.touchMore(ctx).some((m) => m.action === '@etenwiel'), `${ctx} does not expose Eten`);
  }
  const touchSrc = fs.readFileSync(new URL('../game/js/touch.js', import.meta.url), 'utf8');
  assert.ok(touchSrc.includes("a === '@etenwiel') { if (down) runRadialAction('etenwiel'); }"));
});

console.log(`quickconsume_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);

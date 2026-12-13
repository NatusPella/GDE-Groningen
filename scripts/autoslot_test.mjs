// golf4-g1 (audit voertuigen B9): a parked car that is not yours is locked, jiggling takes 1,2 s and may set off an alarm; the same for a guest.
//   node scripts/autoslot_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slotNodig, alarmKans, slotStap, rolAlarm, updateCarAlarms, KRAAK_S, ALARM_S, ALARM_TEKST } from '../game/js/autoslot.js';
const B = await import('../game/js/coopbestuur.js');

let n = 0;
const t = (name, f) => { f(); n++; };

t('welke auto op slot zit', () => {
  const geparkeerd = { id: 1, parked: true, model: { maxSpeed: 30 } };
  assert.ok(slotNodig(geparkeerd, false), 'een geparkeerde auto van een ander');
  assert.ok(!slotNodig(geparkeerd, true), 'je eigen auto niet');
  assert.ok(!slotNodig({ ...geparkeerd, parked: false }) && !slotNodig({ ...geparkeerd, driver: 'player' }), 'rijdend of bezet niet');
  for (const k of ['isBike', 'isScooter', 'isBoat', 'farm', 'coopBezit', 'raceCar']) assert.ok(!slotNodig({ ...geparkeerd, [k]: true }), k + ' zit niet op slot');
  assert.ok(!slotNodig({ ...geparkeerd, jobOwner: 0 }), 'het voertuig van een bijbaan niet');
  assert.ok(!slotNodig(null), 'niets');
});
t('de kans op alarm: een snelle auto vaker dan een roestbak', () => {
  assert.ok(alarmKans({ model: { maxSpeed: 20 } }) === 0.1 && alarmKans({ model: { maxSpeed: 60 } }) > 0.3 && alarmKans({ model: { maxSpeed: 200 } }) === 0.5);
});
t('morrelen: eerste E begint, te vroeg is bezig, na 1,2 s open', () => {
  const st = {}, v = { id: 7 };
  assert.equal(slotStap(st, v, 10), 'morrel');
  assert.equal(slotStap(st, v, 10.5), 'bezig');
  assert.equal(slotStap(st, v, 10 + KRAAK_S + 0.01), 'open');
  assert.equal(slotStap(st, v, 12), 'morrel', 'na het openen is de volgende keer weer nieuw');
  assert.equal(slotStap(st, { id: 8 }, 12.2), 'morrel', 'een andere auto is een nieuw slot');
  assert.equal(slotStap(st, { id: 8 }, 30), 'morrel', 'te lang gewacht: opnieuw');
});
t('alarm: toeteren en alarmlichten acht seconden, daarna stil', () => {
  const v = { id: 1, model: { maxSpeed: 60 } };
  assert.ok(rolAlarm(v, 100, () => 0), 'een lage worp geeft alarm');
  assert.ok(!rolAlarm(v, 101, () => 0), 'niet twee keer tegelijk');
  const w = { time: 100.1, vehicles: [v] };
  updateCarAlarms(w);
  assert.equal(v.indicator, 'hazard'); assert.ok(v.alarmOn);
  const horns = new Set(); for (let i = 0; i < 20; i++) { w.time = 100 + i * 0.2; updateCarAlarms(w); horns.add(v.horn); }
  assert.ok(horns.has(true) && horns.has(false), 'de toeter pulseert');
  w.time = 100 + ALARM_S + 0.1; updateCarAlarms(w);
  assert.ok(!v.horn && v.indicator === null && !v.alarmOn, 'stil na afloop');
  assert.ok(!rolAlarm({ id: 2, model: { maxSpeed: 30 } }, 0, () => 0.99), 'een hoge worp: geen alarm');
});

// een gast: dezelfde wachttijd bij dezelfde auto, en bij een alarm zijn eigen misdaadmelding
const meldingen = [], misdaden = [], ingevoerd = [];
const auto = { id: 99, x: 50, y: 50, angle: 0, halfLen: 2, halfWid: 1, parked: true, driver: null, speed: 0, model: { name: 'hatch', maxSpeed: 200, len: 4, wid: 1.8 } };
const world = {
  player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, vehicles: [auto], pedestrians: [], time: 0, paused: false, map: null,
  coop: { local: false }, coopFigures: { 1: { slot: 1, x: 50, y: 52, angle: 0, char: 'rik', naam: 'Rik', vx: 0, vy: 0, input: { mx: 0, my: 0, buttons: 0, yaw: 0 } } },
  coopMeld: (slot, tekst) => meldingen.push([slot, tekst]), messages: [], addMessage(m) { this.messages.push(m); },
};
B.zetBestuurHaken({
  vind: () => auto, vindProp: () => null, rijProp: () => null,
  misdaad: (w, slot, kind) => misdaden.push([slot, kind]), enter(l, v) { v.driver = 'player'; l.inVehicle = v; ingevoerd.push(v); }, exit() {}, drive() {}, los: () => ({ ok: true, wacht: false }), bijGroep: () => true,
});
t('een gast: eerste E morrelt, de auto blijft dicht', () => {
  B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 0);
  assert.equal(meldingen.at(-1)[1], ALARM_TEKST.morrel);
});
t('een gast: te vroeg is nog dicht', () => {
  world.time = 0.4; B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 0);
  assert.equal(meldingen.at(-1)[1], ALARM_TEKST.bezig);
});
t('een gast: na 1,2 s zit hij erin (en een snelle auto kan alarm hebben)', () => {
  world.time = 1.3; B.bestuurInstappen(world, 1);
  assert.equal(ingevoerd.length, 1, 'de gast rijdt');
  if (auto.alarmUntil) assert.ok(misdaden.some((m) => m[0] === 1 && m[1] === 'inbraakLawaai'), 'bij alarm geldt de melding voor die gast zelf');
});

// de gastheer en het Samen-spelen-pad delen de functies (bronscan)
const pl = readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8');
const cb = readFileSync(new URL('../game/js/coopbestuur.js', import.meta.url), 'utf8');
t('de gastheer en de gast gebruiken dezelfde regels', () => {
  assert.ok(pl.includes('slotStap(') && pl.includes('slotNodig(') && pl.includes('rolAlarm('));
  assert.ok(cb.includes('slotStap(') && cb.includes('slotNodig(') && cb.includes('rolAlarm('));
});
console.log(`autoslot_test: ${n}/${n}`);

// Besluit 14 (13-12): LT + A herhaalt je laatste actie, LT + Y wisselt snel van voertuig.
//   node scripts/padcombo_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { comboVoor, maakHerhaal, volgendVoertuig, isEigenVoertuig, isActieToets, COMBO_CTX, COMBO_SLOTS, STIL_TOT, WISSEL_AFSTAND } from '../game/js/padcombo.js';
import { wisselVoertuig } from '../game/js/voertuigwissel.js';
import { canEnterVehicle } from '../game/js/vehicle/enter.js';

let n = 0;
const t = (naam, f) => { f(); n++; };

t('alleen LT + A en LT + Y, alleen te voet en in een auto, bus of trekker', () => {
  assert.deepEqual({ ...COMBO_SLOTS }, { a: 'herhaal', y: 'wissel' });
  assert.equal(comboVoor({ ctx: 'foot', slot: 'a', ltHeld: true }), 'herhaal');
  assert.equal(comboVoor({ ctx: 'foot', slot: 'y', ltHeld: true }), 'wissel');
  assert.equal(comboVoor({ ctx: 'foot', slot: 'a', ltHeld: false }), null, 'zonder LT is het een gewone druk');
  assert.equal(comboVoor({ ctx: 'foot', slot: 'b', ltHeld: true }), null, 'andere knoppen blijven zoals ze zijn');
  for (const ctx of ['heli', 'plane', 'skutsje', 'menu', 'minigame', 'pigeon']) assert.equal(comboVoor({ ctx, slot: 'a', ltHeld: true }), null, ctx);
  assert.deepEqual([...COMBO_CTX], ['foot', 'vehicle', 'vehicleManual', 'bus', 'trekker']);
});
t('rijdend is LT de rem: A (handrem) en Y blijven gewoon', () => {
  assert.equal(comboVoor({ ctx: 'vehicle', slot: 'a', ltHeld: true, snelheid: STIL_TOT + 1 }), null);
  assert.equal(comboVoor({ ctx: 'vehicle', slot: 'y', ltHeld: true, snelheid: -(STIL_TOT + 1) }), null, 'ook achteruit');
  assert.equal(comboVoor({ ctx: 'vehicle', slot: 'y', ltHeld: true, snelheid: 0.3 }), 'wissel');
});
t('het geheugen van de laatste actie is per situatie en kent alleen losse actietoetsen', () => {
  const h = maakHerhaal();
  assert.equal(h.laatste('foot'), null);
  h.onthoud('foot', 'K'); h.onthoud('foot', ' '); h.onthoud('foot', 'shift'); h.onthoud('foot', '@fire');
  assert.equal(h.laatste('foot'), 'k', 'spatie, shift en @-acties tellen niet');
  h.onthoud('vehicle', 'l');
  assert.equal(h.laatste('vehicle'), 'l'); assert.equal(h.laatste('foot'), 'k', 'een andere situatie raakt je laatste actie niet');
  h.wis(); assert.equal(h.laatste('foot'), null);
  assert.ok(isActieToets('e') && !isActieToets(' ') && !isActieToets(null));
});
const auto = (id, x, y, extra = {}) => ({ id, x, y, z: 0, angle: 0, speed: 0, halfLen: 2.2, halfWid: 1, playerOwned: true, ...extra });
t('wisselen gaat naar je dichtstbijzijnde andere eigen voertuig, nooit naar dat van een ander', () => {
  const nu = auto(1, 0, 0, { driver: 'player' });
  const dicht = auto(2, 8, 0), ver = auto(3, 40, 0), vreemd = auto(4, 5, 0, { playerOwned: false }), bezet = auto(5, 6, 0, { driver: 'ai' });
  assert.equal(volgendVoertuig([nu, ver, dicht, vreemd, bezet], nu, canEnterVehicle), dicht);
  assert.equal(volgendVoertuig([nu, ver], nu, canEnterVehicle), null, 'te ver weg');
  assert.equal(volgendVoertuig([nu, vreemd, bezet], nu, canEnterVehicle), null, 'een auto van een ander is geen wissel');
  assert.ok(isEigenVoertuig(auto(9, 0, 0, { playerOwned: false, isHeroCar: true })) && !isEigenVoertuig(auto(9, 0, 0, { farm: true })));
  assert.equal(volgendVoertuig([nu, auto(6, 8, 0, { z: 6 })], nu, canEnterVehicle), null, 'een viaduct erboven is een andere weg');
  assert.equal(volgendVoertuig([nu, auto(7, 8, 0, { isPlane: true })], nu, canEnterVehicle), null, 'geen vliegtuig');
  assert.ok(WISSEL_AFSTAND > 5);
});
t('wisselVoertuig stapt uit en in met de haken van de speler en meldt wat er niet kan', () => {
  const calls = [];
  const nu = auto(1, 0, 0, { driver: 'player' }), dicht = auto(2, 8, 0);
  const p = { inVehicle: nu, exitVehicle(map, w) { calls.push('uit'); this.inVehicle = null; nu.driver = null; }, enterVehicle(v) { calls.push('in' + v.id); this.inVehicle = v; v.driver = 'player'; } };
  const msgs = [];
  const w = { player: p, vehicles: [nu, dicht], addMessage: (m) => msgs.push(m), time: 0 };
  assert.equal(wisselVoertuig(w, {}), true);
  assert.deepEqual(calls, ['uit', 'in2'], 'eerst uit, dan in');
  assert.equal(p.inVehicle, dicht);
  // geen ander eigen voertuig meer in de buurt (het eerste is nu het enige andere... maar dat is bezet? nee: het is vrij): terug naar het eerste
  assert.equal(wisselVoertuig(w, {}), true); assert.equal(p.inVehicle, nu, 'en weer terug');
  const leeg = { player: { ...p, inVehicle: nu }, vehicles: [nu], addMessage: (m) => msgs.push(m), time: 0 };
  leeg.player.exitVehicle = () => calls.push('x');
  assert.equal(wisselVoertuig(leeg, {}), true); assert.match(msgs.at(-1), /Geen ander voertuig/);
  assert.equal(calls.includes('x'), false, 'zonder doel stapt hij niet uit');
  const voet = { player: { inVehicle: null }, vehicles: [nu] };
  assert.equal(wisselVoertuig(voet, {}), false, 'te voet blijft Y gewoon Y');
  const gast = { coopRole: 'client', player: p, vehicles: [nu, dicht] };
  assert.equal(wisselVoertuig(gast, {}), false, 'een gast houdt zijn gewone Y (zie de regel bij Samen spelen)');
  const missie = { player: { ...p, inVehicle: nu }, vehicles: [nu, dicht], mission: { phase: 'active' }, addMessage: (m) => msgs.push(m), time: 0 };
  assert.equal(wisselVoertuig(missie, {}), true); assert.match(msgs.at(-1), /Hier kun je niet/);
});
t('de bedrading: gamepad.js en main.js kennen de combinaties', () => {
  const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.ok(/comboVoor\(\{ ctx, slot, ltHeld: !!slotsNu\.lt/.test(lees('gamepad.js')) && /if \(padCombo\(slot\)\) return;/.test(lees('gamepad.js')));
  assert.ok(/voertuigWissel: \(\) => wisselVoertuig\(world, world\.map\)/.test(lees('main.js')));
});
t('golf11: een gast achter het stuur stuurt LT + Y als bericht naar de host; als passagier of te voet blijft Y gewoon Y', () => {
  const verstuurd = [];
  const w = { coopRole: 'client', coopBestuurder: true, coopInVoertuig: true, coopZitId: 7, coopHost: { voertuigen: [{ id: 7, x: 1, y: 2, angle: 0 }] }, coopNet: { joined: true, session: { sendEvent: (e) => { verstuurd.push(e); return true; } } }, player: { inVehicle: null }, vehicles: [] };
  assert.equal(wisselVoertuig(w, null), true);
  assert.deepEqual(verstuurd, [{ k: 'wissel' }], 'het bericht naar de host');
  w.coopBestuurder = false; assert.equal(wisselVoertuig(w, null), false, 'passagier: Y blijft Y');
  w.coopBestuurder = true; w.coopInVoertuig = false; assert.equal(wisselVoertuig(w, null), false, 'te voet: Y blijft Y');
  assert.equal(verstuurd.length, 1);
});
console.log(`padcombo_test: ${n}/${n} ok`);

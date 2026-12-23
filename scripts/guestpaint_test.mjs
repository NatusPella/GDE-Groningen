// De kleurkeuze van een gast in de werkplaats (#1560): Shift+R kiest, R spuit de gekozen kleur; verzamellakken doen niet mee. Puur.
import assert from 'node:assert/strict';
import * as G from '../game/js/guestpaint.js';
import { pickPaintColor } from '../game/js/multiplayerwanted.js';

let ok = 0;
const t = (naam, f) => { f(); ok++; console.log('  ok ' + naam); };
const PAINTS = [{ id: 'rood', label: 'Brandweerrood', color: '#a11f1f' }, { id: 'groen', label: 'Stadjersgroen', color: '#1e9e56' }, { id: 'goud', label: 'Goud', color: '#d4af37', reward: true }];

t('zonder keuze de eerste kleur; R vraagt overspuiten in die kleur', () => {
  const w = {};
  const k = G.guestPaintKey(w, PAINTS, false);
  assert.deepEqual([k.spray, k.kleur], [true, '#a11f1f']);
  assert.equal(k.tekst, 'Overspuiten in Brandweerrood gevraagd.');
});
t('Shift+R gaat naar de volgende kleur zonder te spuiten, rond, en slaat verzamellakken over', () => {
  const w = {};
  const a = G.guestPaintKey(w, PAINTS, true);
  assert.equal(a.spray, false); assert.equal(a.tekst, 'Kleur: Stadjersgroen. {R} spuit, {SHIFT}+{R} volgende kleur.');
  assert.equal(G.guestPaintKey(w, PAINTS, false).kleur, '#1e9e56');
  G.guestPaintKey(w, PAINTS, true);
  assert.equal(G.chosenPaint(w, PAINTS).id, 'rood', 'na de laatste weer de eerste; goud (verzamellak) niet');
});
t('de wereld die het spel draait accepteert precies die kleur (pickPaintColor), behalve de huidige', () => {
  assert.equal(pickPaintColor(PAINTS, '#a11f1f', '#1e9e56'), '#1e9e56');
  assert.equal(pickPaintColor(PAINTS, '#a11f1f', '#a11f1f'), '#1e9e56', 'de huidige kleur: dan de volgende');
  assert.equal(pickPaintColor(PAINTS, null, '#d4af37'), '#a11f1f', 'een verzamellak kan een gast niet vragen');
});
t('zonder lijst: spuiten zonder kleur (de wereld kiest de volgende, zoals voor #1560)', () => {
  assert.deepEqual(G.guestPaintKey({}, [], false), { spray: true, kleur: null, tekst: '' });
  assert.deepEqual(G.guestPaintKey({}, null, true), { spray: false, kleur: null, tekst: '' });
});
// #1298: de echte gastlus (coopgastlokaal.js) in een werkplaats, in plaats van een regex op de bron
await import('./node3d.mjs');
const { gastWereld } = await import('./lib/gastwereld.mjs');
const Garages = await import('../game/js/garages.js');
const { updateGastLokaal } = await import('../game/js/coopgastlokaal.js');
const { PAINTS: ECHT } = await import('../game/js/shops.js');
const map = { meta: { garages: [{ x: 0, y: 0 }] }, buildingsNear: () => [], spawnZ: () => 0, surfaceAt: () => ({ z: 0 }), isOpenSpot: () => true, roadAt: () => null, groundHeightAt: () => 0, water: [], roadsNear: () => [{ cat: 'normal', width: 8, pts: [[-40, 10], [40, 10]] }] };
Garages.initGarages({ map });
const bay = Garages.getGaragesForRender()[0];
const inBay = (toetsen) => { const w = gastWereld({ ...toetsen, coopInVoertuig: true, map }); w.player.x = bay.x; w.player.y = bay.y; return w; };
const overspuit = (w) => w.verstuurd.filter((e) => e.k === 'overspuit');
const volgende = ECHT.filter((p) => !p.reward)[1];
t('de gastlus: Shift+R in de werkplaats kiest de volgende kleur en stuurt niets', () => {
  const w = inBay({ druk: ['r'], vast: ['shift'] });
  updateGastLokaal(w, 1 / 60);
  assert.equal(overspuit(w).length, 0);
  assert.ok(w.messages.some((m) => m.includes(volgende.label)), w.messages.join());
});
t('de gastlus: R zonder Shift spuit de gekozen kleur (de host krijgt hem mee)', () => {
  const eerst = inBay({ druk: ['r'], vast: ['shift'] });
  updateGastLokaal(eerst, 1 / 60);
  const w = inBay({ druk: ['r'] });
  w.coopLakKeuze = eerst.coopLakKeuze;
  updateGastLokaal(w, 1 / 60);
  assert.deepEqual(overspuit(w), [{ k: 'overspuit', geld: 500, kleur: volgende.color }]);
});
console.log(`guestpaint_test: ${ok}/${ok} ok`);

// De kleurkeuze van een gast in de werkplaats (#1560): Shift+R kiest, R spuit de gekozen kleur; verzamellakken doen niet mee. Puur.
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
t('bedrading: de gastlus leest Shift bij R in de werkplaats en stuurt de kleur mee', () => {
  const src = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  assert.match(src, /guestPaintKey\(world, PAINTS, !!\(input\.isDown && input\.isDown\('shift'\)\)\)/);
  assert.match(src, /if \(k\.spray\) gastOverspuit\(world, k\.kleur\)/);
});
console.log(`guestpaint_test: ${ok}/${ok} ok`);

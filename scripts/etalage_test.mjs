// Etalageruit die breekt (golf10, pakket 4): welke ruiten van een pui meedoen, waar ze staan, de gebroken rand uit de sleutel (voor elke speler
// gelijk), de klasse van de prop, de kapotlijst voor gasten en de bedrading van de streamer.
//   node scripts/etalage_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { etalagePanes, ruitPlace, ruitBreuk, RUIT_BREAK_SPEED } from '../game/js/etalage.js';
import { KIND_CLASS, impactClassProblems, propDefaults } from '../game/js/impactclasses.js';
import { KAPOT_SOORTEN } from '../game/js/coopextra.js';

let bad = 0, n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { bad++; console.error('FAIL', naam, '\n  ', e.message); } };
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// een pui zoals addShopfront hem levert: deur in de tweede vak (lage ruit, bovenlicht, twee zijruiten) en een grote ruit ernaast
const en = {
  shop: true, ax: 10, ay: 20, tx: 1, ty: 0, nx: 0, ny: -1, len: 12,
  windows: [
    { c: 2, w: 1.7, y0: 0.47, y1: 2.9 },        // grote etalage
    { c: 5, w: 1, y0: 0.05, y1: 2.2 },          // de deur zelf
    { c: 5, w: 1, y0: 2.27, y1: 2.9 },          // bovenlicht
    { c: 3.7, w: 0.3, y0: 0.47, y1: 2.9 },      // smalle zijruit
    { c: 8, w: 1.7, y0: 0.47, y1: 2.9 },        // tweede etalage
  ],
};

t('alleen grote ruiten van een winkelpui zijn etalage (geen deur, bovenlicht of smalle ruit)', () => {
  const p = etalagePanes(en);
  assert.deepEqual(p.map((q) => q.c), [2, 8]);
  assert.deepEqual(etalagePanes({ ...en, shop: false }), [], 'een woonhuis heeft geen etalage');
  assert.deepEqual(etalagePanes(null), []);
});

t('de ruit staat voor de gevel, langs de gevel, met de breedte van het glas', () => {
  const pl = ruitPlace(en, en.windows[0]);
  assert.ok(Math.abs(pl.x - 12) < 1e-9 && Math.abs(pl.y - (20 - 0.25)) < 1e-9, `botserpunt ${pl.x},${pl.y}`);
  assert.equal(pl.half, 0.85);
  // lengterichting is langs de gevel (hier de x-as): de hoek is een veelvoud van pi
  assert.ok(Math.abs(Math.sin(pl.angle)) < 1e-9, 'lengterichting langs de gevel');
  assert.ok(Math.abs(pl.gy - (20 - 0.075)) < 1e-9);
  assert.ok(Math.abs(pl.gz - (0.47 + 2.9) / 2) < 1e-9 && Math.abs(pl.h - 2.43) < 1e-9);
});

t('de gebroken rand komt uit de sleutel: gelijk voor elke speler, anders per ruit, binnen het glas', () => {
  const a = ruitBreuk('ruit@120,196', 1.7, 2.43), b = ruitBreuk('ruit@120,196', 1.7, 2.43), c = ruitBreuk('ruit@125,196', 1.7, 2.43);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.gap, c.gap);
  assert.ok(a.gap.length >= 9 && a.spikes.length === a.gap.length);
  for (const [u, v] of a.gap) assert.ok(Math.abs(u) <= 0.85 && Math.abs(v) <= 1.215, `punt binnen het glas ${u},${v}`);
});

t('klasse en drempel: ruit is klasse M, glas, breekt vanaf 5 m/s en een kogel breekt hem (geen topple)', () => {
  const d = propDefaults('ruit');
  assert.equal(KIND_CLASS.ruit.klasse, 'M');
  assert.equal(d.breakSpeed, RUIT_BREAK_SPEED);
  assert.equal(d.burst, 'glass');
  assert.ok(!d.topple, 'glassy zonder topple: een kogel breekt hem (breakables.js shootProp)');
  assert.deepEqual(impactClassProblems(), []);
});

t('de sleutel ruit@x10,y10 gaat in de kapotlijst naar gasten (achteraan, de index gaat over de draad)', () => {
  assert.ok(KAPOT_SOORTEN.includes('ruit'));
  assert.equal(KAPOT_SOORTEN[KAPOT_SOORTEN.length - 1], 'ruit');
  assert.ok(KAPOT_SOORTEN.length < 256);
});

t('de streamer maakt de props rond elke speler en toont de gebroken rand uit isPropBroken (bronscan)', () => {
  const s = bron('etalage3d.js');
  assert.match(s, /addPropStreamer\(stream\)/);
  assert.match(s, /streamPointsOf\(points, px, py\)/);
  assert.match(s, /nearAnyPlayer\(pts, place\.x, place\.y, REACH\)/);
  assert.match(s, /isPropBroken\(key\)/);
  assert.match(s, /makeProp\('ruit'/);
  assert.match(bron('streetfurniture3d.js'), /initEtalage3D\(sceneRef, mapRef\)/);
  assert.ok(!/\bworld\.player\b/.test(s), 'geen enkelspeler-aanname');
});

console.log(bad ? `etalage_test: ${bad} van ${n} FAALDEN` : `etalage_test: ${n}/${n} ok`);
process.exit(bad ? 1 : 0);

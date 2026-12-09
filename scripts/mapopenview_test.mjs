// #1479 (S7): de kaart opent met jou en het doel in beeld, buiten de kop, de zoomknoppen en de voetregel; Lagen staat dicht.
//   node scripts/mapopenview_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openView, coveredInsets } from '../game/js/mapopenview.js';

const cw = 1280, ch = 668, baseScale = 0.1;
const insets = { top: 180, right: 90, bottom: 60, left: 0 };
const toScreen = (v, x, y) => [cw / 2 + (x - v.cx) * baseScale * v.zoom, ch / 2 + (y - v.cy) * baseScale * v.zoom];
const inFree = ([sx, sy]) => sx >= insets.left && sx <= cw - insets.right && sy >= insets.top && sy <= ch - insets.bottom;

// zonder doel: op jezelf, minstens zoom 2
let v = openView({ me: { x: 100, y: 200 }, cw, ch, baseScale, insets, zoom: 1 });
assert.equal(v.zoom, 2);
assert.ok(inFree(toScreen(v, 100, 200)), 'jij staat in het vrije deel');

// doel 2,2 km verderop (het beeld uit de scorekaart): beide in het vrije deel, ook al moest er uitgezoomd worden
const me = { x: 0, y: 0 }, goal = { x: 1500, y: 1600 };
v = openView({ me, goal, cw, ch, baseScale, insets, zoom: 2 });
assert.ok(v.zoom < 2, 'uitgezoomd om alles te laten zien');
assert.ok(inFree(toScreen(v, me.x, me.y)) && inFree(toScreen(v, goal.x, goal.y)), 'jij en het doel liggen niet onder de kop of de voetregel');

// een doel vlakbij: niet verder inzoomen dan je had
v = openView({ me, goal: { x: 20, y: 10 }, cw, ch, baseScale, insets, zoom: 3 });
assert.equal(v.zoom, 3);
// de grenzen van de zoom
assert.equal(openView({ me, goal: { x: 1e6, y: 1e6 }, cw, ch, baseScale, insets, minZoom: 0.6 }).zoom, 0.6);

// de banden uit de rechthoeken: kop boven, zoomknoppen rechts, voetregel onder
const c = { left: 0, top: 0, right: 1280, bottom: 668 };
const ins = coveredInsets(c, [{ left: 50, top: 50, right: 400, bottom: 175 }, { left: 1195, top: 440, right: 1230, bottom: 600 }, { left: 875, top: 612, right: 1230, bottom: 640 }, { left: 5000, top: 0, right: 5100, bottom: 10 }]);
assert.deepEqual(ins, { top: 175, right: 85, bottom: 56, left: 0 });

// mapview.js gebruikt het, en Lagen opent niet meer vanzelf
const mv = fs.readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
assert.ok(/openView\(\{/.test(mv) && /coveredInsets\(/.test(mv), 'mapview opent met openView');
assert.ok(!/if \(!state\.legendGezien && !uitlegOpen && !smal\) \{ state\.legendGezien = true; toggleLegend\(true\); \}/.test(mv), 'Lagen staat niet meer open bij de eerste keer');
console.log('mapopenview_test ok');

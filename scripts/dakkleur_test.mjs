// Dakkleur uit de luchtfoto (#1504): de klassen van een dakkleur, de mediaan van de dakpixels, de normalisatie en de JPEG-lezer.
// Geen netwerk.   node scripts/dakkleur_test.mjs
import fs from 'node:fs';
import { classifyRoof, classifyRoofIndex, roofMedian, normaliseImage, hsv } from './world/dakkleur_lib.mjs';
import { decodeJpeg } from './lib/jpeg_decode.mjs';
import { ROOF_COLOURS, roofColourIndex } from '../game/js/buildingprofile.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };

// klassen
ok(classifyRoof([190, 90, 60]) === 'pannen-rood' || classifyRoof([190, 90, 60]) === 'pannen-oranje', 'oranjerode pannen', classifyRoof([190, 90, 60]));
ok(classifyRoof([170, 70, 55]) === 'pannen-rood', 'rode pannen', classifyRoof([170, 70, 55]));
ok(classifyRoof([95, 60, 50]) === 'pannen-bruin', 'bruine pannen');
ok(classifyRoof([60, 62, 70]) === 'pannen-antraciet', 'antraciet (blauwig van de lucht)');
ok(classifyRoof([40, 50, 95]) === 'zonnepanelen', 'zonnepanelen: donker en sterk blauw');
ok(classifyRoof([170, 172, 175]) === 'grijs', 'licht grijs schuin dak');
ok(classifyRoof([90, 130, 80]) === 'groen', 'groen dak');
ok(classifyRoof([70, 70, 72], true) === 'plat-donker' && classifyRoof([170, 168, 165], true) === 'plat-grijs', 'platte daken');
ok(classifyRoof([190, 170, 130], true) === 'grind', 'grind');
ok(classifyRoof([170, 70, 55], true) !== 'pannen-rood', 'een plat dak is nooit pannen');
ok(classifyRoofIndex([170, 70, 55]) === roofColourIndex('pannen-rood') && ROOF_COLOURS[classifyRoofIndex([170, 70, 55])].k === 'pannen-rood', 'index in het dakpalet');
ok(Math.round(hsv([255, 0, 0]).h) === 0 && Math.round(hsv([0, 0, 255]).h) === 240, 'hsv');

// mediaan: een rood dak van 10 x 8 m met een donkere rand (dakgoot, schaduw) en een paar witte schitteringen
const W = 100, H = 100, res = 0.5;
const img = { w: W, h: H, data: new Uint8ClampedArray(W * H * 4) };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4, inner = x >= 22 && x < 38 && y >= 22 && y < 34;
  const c = x >= 20 && x < 40 && y >= 20 && y < 36 ? (inner ? [170, 70, 55] : [20, 20, 22]) : [90, 120, 80];
  img.data.set([...c, 255], o);
}
img.data.set([255, 255, 255, 255], (25 * W + 25) * 4);
const toPx = (x, y) => [x / res, y / res];
const m = roofMedian(img, toPx, [[10, 10], [20, 10], [20, 18], [10, 18]], res);
ok(m && m.rgb.join() === '170,70,55', 'mediaan van de dakpixels, zonder rand en schittering', m && m.rgb.join());
ok(roofMedian(img, toPx, [[-5, 10], [5, 10], [5, 18], [-5, 18]], res) === null, 'half buiten het beeld: geen meting');

// normalisatie: een grijsblauwe waas over een rood dak gaat eraf
const haze = { w: 50, h: 50, data: new Uint8ClampedArray(50 * 50 * 4) };
for (let i = 0; i < 2500; i++) { const c = i % 3 === 0 ? [40, 50, 70] : i % 3 === 1 ? [235, 235, 240] : [150, 105, 105]; haze.data.set([...c, 255], i * 4); }
normaliseImage(haze);
const red = [haze.data[8], haze.data[9], haze.data[10]];
ok(hsv(red).s > hsv([150, 105, 105]).s, 'na de normalisatie is het dak roder', red.join());

// JPEG-lezer: een baseline-JPEG uit de repo
const jpg = decodeJpeg(fs.readFileSync(new URL('../docs/beeld-20-11/sims/na-skatepark.jpg', import.meta.url)));
let sum = 0, sum2 = 0;
for (let i = 0; i < jpg.w * jpg.h; i++) { const v = jpg.data[i * 4 + 1]; sum += v; sum2 += v * v; }
const mean = sum / (jpg.w * jpg.h), sd = Math.sqrt(sum2 / (jpg.w * jpg.h) - mean * mean);
ok(jpg.w === 491 && jpg.h === 311 && jpg.data[3] === 255, 'JPEG: maat en alfa', `${jpg.w}x${jpg.h}`);
ok(mean > 20 && mean < 235 && sd > 10, 'JPEG: een echt beeld (geen vlak)', `gem ${mean.toFixed(0)}, sd ${sd.toFixed(0)}`);
let threw = false;
try { decodeJpeg(Buffer.from([1, 2, 3])); } catch { threw = true; }
ok(threw, 'geen JPEG: een fout');

console.log(bad ? `${bad} van ${n} mislukt` : `dakkleur: ${n} checks ok`);
process.exit(bad ? 1 : 0);

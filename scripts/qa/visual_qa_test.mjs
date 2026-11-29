// Test van de beeldanalyse (scripts/qa/visual_qa_lib.mjs) op synthetische beelden: elke soort fout wordt gevonden en een gewoon beeld blijft schoon.
//   node scripts/qa/visual_qa_test.mjs
import assert from 'node:assert/strict';
import { keurBeeld, fingerprint, vergelijkMetGoud, dHash, hamming, popIn, downscale, regionStats } from './visual_qa_lib.mjs';

const W = 320, H = 180;
const maak = (fn) => { const rgba = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b] = fn(x, y); const i = (y * W + x) * 4; rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255; } return { w: W, h: H, rgba }; };
// een gewoon zomerbeeld: blauwe lucht, groen gras met ruis en een gebouw
const zomer = () => maak((x, y) => y < 70 ? [90 + (x % 7), 150, 215] : x > 100 && x < 200 && y < 130 ? [170 + (y % 9) * 3, 80 + (x % 11) * 2, 60] : [60 + ((x * 7 + y * 3) % 40), 130 + ((x + y) % 30), 50]);
const soorten = (img, meta) => keurBeeld(img, meta).bevindingen.map((b) => b.soort);

assert.deepEqual(soorten(zomer(), {}), [], 'een gewoon zomerbeeld is schoon');
assert.ok(soorten(maak(() => [0, 0, 0]), {}).includes('zwart-beeld'));
assert.ok(soorten(maak(() => [128, 128, 128]), {}).includes('leeg-beeld'));
assert.ok(soorten(maak((x, y) => [255 - (x % 10), 255 - (y % 4), 255]), {}).includes('overbelicht'));
assert.ok(soorten(maak((x, y) => [4 + (x % 5), 4 + (y % 5), 6]), {}).some((s) => s === 'te-donker' || s === 'zwart-beeld'));
assert.ok(soorten(maak((x, y) => [235 + (x % 5), 236 + (y % 4), 238]), {}).includes('winterlook'), 'wit boven en onder is winter');
assert.ok(soorten(maak((x, y) => (x + y) % 40 < 3 ? [90, 90, 90] : [120, 110, 100]), {}).includes('camera-in-object'), 'bijna één kleur');
assert.ok(soorten(zomer(), { hud: true }).includes('hud-in-film'));
assert.ok(soorten(zomer(), { dom: { tekstAfgekapt: ['.cine-line buiten het scherm'] } }).includes('tekst-afgekapt'));
assert.ok(soorten(zomer(), { dom: { tekstOverlap: ['.cine-line over .cine-big'] } }).includes('tekst-overlap'));
assert.ok(soorten(zomer(), { spreker: 'tessa', actors: [{ id: 'tessa', sx: 1.4, sy: 0.4, vz: true, afstand: 3, straal: 0.03 }] }).includes('spreker-niet-in-beeld'));
assert.ok(!soorten(zomer(), { spreker: 'tessa', actors: [{ id: 'tessa', sx: 0.5, sy: 0.4, vz: true, afstand: 3, straal: 0.002 }] }).includes('spreker-niet-in-beeld'));
assert.ok(soorten(zomer(), { actors: [{ id: 'rikus', sx: 0.5, sy: 0.4, vz: true, afstand: 3, straal: 0.03, zweeft: 1.2 }] }).includes('personage-zweeft'));
assert.ok(!soorten(zomer(), { actors: [{ id: 'rikus', sx: 0.5, sy: 0.4, vz: true, afstand: 3, straal: 0.03, zweeft: 0.6, zit: 0.46 }] }).includes('personage-zweeft'), 'wie zit zweeft niet');
// gezichtsluminantie: een donker hoofd bij Tessa (luminantie 0,15), een goed hoofd (0,5) en een wit hoofd (0,9)
const basis = zomer();
const metHoofd = (kleur) => maak((x, y) => Math.hypot(x - 160, y - 90) < 14 ? kleur : basis.rgba.slice((y * W + x) * 4, (y * W + x) * 4 + 3));
const tessa = { actors: [{ id: 'tessa', sx: 0.5, sy: 0.5 - 0.03, vz: true, afstand: 2, straal: 0.08, zweeft: 0 }] };
assert.ok(soorten(metHoofd([35, 25, 20]), tessa).includes('gezicht-te-donker'));
assert.ok(soorten(metHoofd([255, 215, 190]), tessa).includes('gezicht-te-licht'));
assert.ok(!soorten(metHoofd([150, 110, 90]), tessa).some((s) => s.startsWith('gezicht')), 'een gewoon gezicht blijft binnen 0,30 tot 0,70');
// regressie: dezelfde beeld = geen afwijking, een ander beeld wel
const a = fingerprint(zomer()), b = fingerprint(zomer()), c = fingerprint(maak((x, y) => [(x * 3) % 255, (y * 5) % 255, 90]));
assert.equal(vergelijkMetGoud(a, b).afwijkt, false);
assert.equal(vergelijkMetGoud(a, c).afwijkt, true);
assert.equal(hamming(dHash(zomer()), dHash(zomer())), 0);
// pop-in: stilstaande camera met een heel ander beeld
const stil = { x: 1, y: 2, z: 3 };
assert.ok(popIn(a, c, stil, stil), 'pop-in bij een stilstaande camera');
assert.equal(popIn(a, c, stil, { x: 5, y: 2, z: 3 }), null, 'een bewegende camera telt niet');
// miniatuur
const t = downscale(zomer(), 64);
assert.equal(t.w, 64); assert.equal(t.h, 36);
assert.ok(regionStats(t).n === 64 * 36);
console.log('visual_qa_test: ok');

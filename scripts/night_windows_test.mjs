// Nachtramen over de LOD-niveaus (pure test): hetzelfde ramenlicht in het verre en het detailniveau.
import assert from 'node:assert/strict';
import { litFraction } from '../game/js/nightrules.js';
import {
  FAR_WINDOW_GAIN, GLOW_PER_NIGHT, GLASS_EMISSIVE_SCALE, WINDOW_AREA, cellLit, cellRank, blurAmount, farWindowEmission, glassFarEmission,
} from '../game/js/windowglow.js';

// 1. een verlicht raam gloeit in het detailglas (voorbij de kamerrand) even sterk als in de verre laag
for (const night of [0.4, 0.7, 1]) {
  const far = FAR_WINDOW_GAIN * GLOW_PER_NIGHT * night; // lit = 1, blur = 0
  const glass = glassFarEmission(1, night);
  assert.ok(Math.abs(far - glass) < 1e-9, `glow ${night}: ver ${far} detail ${glass}`);
  assert.ok(Math.abs(farWindowEmission(1, 0, 1, GLOW_PER_NIGHT * night) - far) < 1e-9);
}
assert.ok(GLASS_EMISSIVE_SCALE > 0);

// 2. de verlichte fractie klopt per tijdstip (patroon per gebouw-seed is deterministisch)
for (const hour of [0, 3, 6.5, 12, 19, 21, 23]) {
  const f = litFraction('wonen', hour);
  let on = 0, n = 0;
  for (let seed = 0; seed < 40; seed++) for (let x = 0; x < 30; x++) for (let y = 0; y < 12; y++) { n++; if (cellLit(x, y, seed / 40, f)) on++; }
  assert.ok(Math.abs(on / n - f) < 0.03, `uur ${hour}: ${on / n} tegen ${f}`);
}
assert.ok(litFraction('wonen', 20) > litFraction('wonen', 3), 's avonds meer ramen dan laat in de nacht');
// hetzelfde raam brandt het hele traject: de rang van een cel hangt niet van het uur af, een groeiende fractie voegt alleen toe
for (let i = 0; i < 500; i++) {
  const r = cellRank(i % 17, i % 5, (i % 9) / 9);
  assert.equal(r, cellRank(i % 17, i % 5, (i % 9) / 9));
  assert.ok(!cellLit(i % 17, i % 5, (i % 9) / 9, 0.2) || cellLit(i % 17, i % 5, (i % 9) / 9, 0.5));
}

// 3. de verre laag is een middeling: de gemiddelde gloed blijft gelijk bij alle afstanden (blur 0 tot 1), geen hardere punten dan het raam zelf
const f = 0.5, glow = 1.5;
let lit = 0, n = 0;
for (let x = 0; x < 200; x++) for (let y = 0; y < 50; y++) { n++; if (cellLit(x, y, 0.3, f)) lit++; }
const avgNear = FAR_WINDOW_GAIN * glow * (lit / n) * WINDOW_AREA; // gemiddeld per cel bij blur 0
const avgFar = farWindowEmission(0, 1, f, glow);
assert.ok(Math.abs(avgNear - avgFar) / avgFar < 0.12, `middeling ${avgNear} tegen ${avgFar}`);
let prev = -1;
for (let fp = 0; fp <= 1.0; fp += 0.02) { const b = blurAmount(fp); assert.ok(b >= prev - 1e-12 && b >= 0 && b <= 1); prev = b; }
assert.equal(blurAmount(0.05), 0); assert.equal(blurAmount(0.6), 1);
// een raam van 0.4 cel breed is bij het begin van de blur (0.12 cel per pixel) nog ruim 3 pixels
assert.ok(0.4 / 0.12 >= 3);

// 4. de overgang ver-detail: som van de bijdragen blijft constant (fade t en 1-t van gelijke gloed)
for (let t = 0; t <= 1; t += 0.1) {
  const sum = t * glassFarEmission(1, 1) + (1 - t) * FAR_WINDOW_GAIN * GLOW_PER_NIGHT;
  assert.ok(Math.abs(sum - FAR_WINDOW_GAIN * GLOW_PER_NIGHT) < 1e-9);
}
console.log('night_windows_test: ok');

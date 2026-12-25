// Gedragstest voor pinmap.js: alle spelden vallen in beeld, spelden op dezelfde plek gaan uit elkaar en elke speld is een knop met een naam.
import assert from 'node:assert/strict';
import { pinMapHtml, pinView, spreadPins, PINS_MAX } from '../game/js/pinmap.js';
const pins = [
  { id: 'a', x: 0, y: 0, icon: 'gewas', label: 'Hoog <kerk>', own: true },
  { id: 'b', x: 20000, y: 9000, icon: 'gewas', label: 'Haren' },
];
const html = pinMapHtml(pins, 'b', { attr: 'data-veld' });
assert.equal(html.split('<button').length - 1, 2);
assert.match(html, /data-veld="b"[^>]*aria-pressed="true"/);
assert.match(html, /Hoog &lt;kerk&gt;/);
assert.match(html, /speld--eigen" data-veld="a"/);
const v = pinView(pins, 800, 400);
for (const p of pins) {
  const x = (p.x - v.x0) * v.k,
    y = (p.y - v.y0) * v.k;
  assert.ok(x > 40 && x < 760 && y > 20 && y < 380, `${p.id} in beeld`);
}
assert.ok(pinView([pins[0]], 800, 400).k <= 0.4, 'een losse speld houdt omgeving');
assert.equal(pinView([], 10, 10), null);
const same = spreadPins(
  [
    { x: 100, y: 100 },
    { x: 100, y: 100 },
    { x: 101, y: 100 },
  ],
  50,
  400,
  300,
);
for (let i = 0; i < 3; i++)
  for (let j = i + 1; j < 3; j++)
    assert.ok(Math.hypot(same[i].x - same[j].x, same[i].y - same[j].y) >= 38, 'los van elkaar');
assert.equal(
  pinMapHtml(
    Array.from({ length: 60 }, (_, i) => ({ id: i, x: i, y: i, icon: 'gewas', label: 'x' })),
    0,
  ).split('<button').length - 1,
  PINS_MAX,
);
console.log('pinmap_test: alles ok');

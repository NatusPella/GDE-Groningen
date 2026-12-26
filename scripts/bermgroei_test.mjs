// Het ruige gras langs de sloten (bermgroei.js, #1884): pollen op de kant, niet in het water, niet op de weg, begrensd en voor iedereen gelijk.
import assert from 'node:assert/strict';
import { bermPunten, bermVrij } from '../game/js/bermgroei.js';
const BERM_UIT = 0.35,
  BERM_HUIS = 18; // de maten uit bermgroei.js

const sloot = (pts) => ({ kind: 'sloot', pts });
const recht = [
  [0, 0],
  [60, 0],
  [60, 2],
  [0, 2],
];
for (const pts of [recht, [...recht].reverse()]) {
  const uit = bermPunten([sloot(pts)], 30, 1);
  assert.ok(uit.length > 60, 'twee oevers van 60 m staan vol');
  assert.ok(
    uit.every(([x, y]) => !(x > 0.3 && x < 59.7 && y > 0.05 && y < 1.95)),
    'niets in het water, ook niet bij de andere draairichting',
  );
  assert.ok(
    uit.every(([, y]) => y > -(BERM_UIT + 1) && y < 2 + BERM_UIT + 1),
    'en vlak langs de kant',
  );
}
assert.deepEqual(bermPunten([sloot(recht)], 30, 1), bermPunten([sloot(recht)], 30, 1), 'host en gast zien hetzelfde');
assert.equal(bermPunten([{ kind: 'water', pts: recht }], 30, 1).length, 0, 'alleen sloten');
assert.equal(bermPunten([sloot(recht)], 30, 1, { vrij: () => false }).length, 0, 'niet waar het niet mag (weg)');
assert.equal(bermPunten([sloot(recht)], 30, 1, { cap: 10 }).length, 10, 'begrensd');
assert.equal(bermPunten([sloot(recht)], 1000, 1000).length, 0, 'ver weg niets');
const vrij = bermVrij(
  [
    {
      pts: [
        [0, 0],
        [100, 0],
      ],
      width: 6,
    },
  ],
  [{ bounds: [200, 0, 210, 10] }],
);
assert.ok(!vrij(50, 0) && !vrij(50, 4), 'niet op de weg of op de stoep ernaast');
assert.ok(vrij(50, 6), 'een eind van de weg wel');
assert.ok(!vrij(210 + BERM_HUIS - 1, 5) && vrij(210 + BERM_HUIS + 1, 5), 'bij een huis is de kant gemaaid');
console.log('bermgroei_test: ok');

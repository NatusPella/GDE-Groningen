// Hertest (#1668): #766, de vaste startkade van de skûtsje-sprint wordt eerst gecontroleerd.
// Ligt die kade door een andere wereldbouw in het water of in een muur, dan start je ergens anders.
import './node3d.mjs';
import assert from 'node:assert/strict';
const { SKUTSJE } = await import('../game/js/pg_skutsje.js');
const { isInWater } = await import('../game/js/util.js');

const KADE = [747.3, 394.5];
const bijKade = (x, y) => Math.hypot(x - KADE[0], y - KADE[1]) < 0.05;
const vierkant = { pts: [[KADE[0] - 1, KADE[1] - 1], [KADE[0] + 1, KADE[1] - 1], [KADE[0] + 1, KADE[1] + 1], [KADE[0] - 1, KADE[1] + 1]] };
const kaart = ({ water = [], muur = false } = {}) => ({
  waterNear: () => water,
  escapeBuilding: (x, y) => (muur && bijKade(x, y) ? [x + 2, y] : [x, y]),
  isOpenSpot: () => true,
});

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const start = (map) => SKUTSJE.spots({ map });

t('droge, open kade: de vaste plek', () => {
  const [p] = start(kaart());
  assert.ok(bijKade(p.x, p.y), `${p.x}, ${p.y}`);
});

t('kade in het water: een andere, droge plek', () => {
  const map = kaart({ water: [vierkant] });
  const [p] = start(map);
  assert.ok(p && !bijKade(p.x, p.y));
  assert.equal(isInWater(map, p.x, p.y), false);
});

t('kade in een muur: een andere plek', () => {
  const [p] = start(kaart({ muur: true }));
  assert.ok(p && !bijKade(p.x, p.y));
});

t('nergens open: geen startplek in plaats van een slechte', () => {
  assert.deepEqual(start({ ...kaart(), isOpenSpot: () => false }), []);
});

console.log(`hertest_skutsje_start_test: ${n}/${n} ok`);
process.exit(0);

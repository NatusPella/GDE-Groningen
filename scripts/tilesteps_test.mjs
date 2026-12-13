// De tegelbouw van straatmeubilair en straatdetail in stukken (#1534):
//   node scripts/tilesteps_test.mjs
// furnitureForTileSteps en detailForTileSteps geven de controle terug tussen de zware stappen, zodat streetfurniture3d.js een tegel
// over beelden bouwt binnen het budget van de planner. De uitvoer moet gelijk zijn aan die van de gewone aanroep (die draait de
// generator in één keer uit), en deterministisch. (Bij de overstap is dit ook tegen de oude, niet-gesneden functies gehouden.)
globalThis.requestAnimationFrame = (f) => setImmediate(f);
const { furnitureForTile, furnitureForTileSteps } = await import('../game/js/streetfurniture.js');
const { detailForTile, detailForTileSteps } = await import('../game/js/streetdetail.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const rect = (x, y, w = 3, d = 4.5) => [[x - w, y - d], [x + w, y - d], [x + w, y + d], [x - w, y + d], [x - w, y - d]];
const buildings = [];
for (let i = 0; i < 60; i++) { buildings.push({ pts: rect(10 + i * 7, 12), h: 2 }); buildings.push({ pts: rect(10 + i * 7, -12), h: 2 }); }
for (let i = 0; i < 12; i++) buildings.push({ pts: rect(40 + i * 25, 80, 12, 9), h: 6 });
const roads = [
  { pts: [[0, 0], [100, 0], [200, 0], [300, 0], [450, 0]], type: 'residential', cat: 'normal', width: 6 },
  { pts: [[200, 0], [200, 90], [210, 200]], type: 'tertiary', cat: 'normal', width: 7 },
  { pts: [[-50, 60], [450, 60]], type: 'unclassified', cat: 'normal', width: 5 },
  { pts: [[0, 150], [500, 160]], type: 'motorway', cat: 'normal', width: 9, oneway: true },
  { pts: [[100, -50], [100, 20]], type: 'cycleway', cat: 'cycle', width: 2 },
];
const water = [{ pts: [[0, 200], [300, 200], [300, 230], [0, 230], [0, 200]], bounds: [0, 200, 300, 230] }];
const fresh = (o) => JSON.parse(JSON.stringify(o)); // elke aanroep eigen gegevens: de functies zetten bounds op de invoer
const dArgs = { x0: 0, y0: -100, size: 500, roads, buildings, water, rails: [], trees: [[50, 5], [80, -5], [120, 8]] };
const fArgs = { x0: 0, y0: -100, size: 500, roads, mapped: [], water, rails: [], buildings, opts: { lamps: false, bollards: false, livingBumps: false } };

const drain = (g) => { let steps = 0, r; while (!(r = g.next()).done) steps++; return { steps, value: r.value }; };

{
  const a = detailForTile(fresh(dArgs)), b = drain(detailForTileSteps(fresh(dArgs)));
  ok(a.length > 100, 'de detaillaag levert items', String(a.length));
  ok(b.steps >= 5, 'de detaillaag geeft de controle meerdere keren terug', String(b.steps));
  ok(JSON.stringify(a) === JSON.stringify(b.value), 'de detaillaag in stukken is gelijk aan in een keer');
  ok(JSON.stringify(detailForTile(fresh(dArgs))) === JSON.stringify(a), 'de detaillaag is deterministisch');
}
{
  const a = furnitureForTile(fresh(fArgs)), b = drain(furnitureForTileSteps(fresh(fArgs)));
  ok(a.items.length > 100, 'het straatmeubilair levert items', String(a.items.length));
  ok(b.steps >= 3, 'het straatmeubilair geeft de controle meerdere keren terug', String(b.steps));
  ok(JSON.stringify(a) === JSON.stringify(b.value), 'het straatmeubilair in stukken is gelijk aan in een keer');
}
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);

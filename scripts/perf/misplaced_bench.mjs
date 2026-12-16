// Kosten van misplacedBuilding (propfilter.js) per gebouw op de echte stadstegels: dit loopt in addTileSteps voor elk gebouw van elke
// nieuwe tegel (route a7: 45 % van tileworld.follow). Gebruik: GAME_WORLD=<wereldmap> node scripts/perf/misplaced_bench.mjs [rondes]
import { wereldMap, heeftWereld, laadStadTegels } from '../lib/stadtegels.mjs';
if (!heeftWereld()) { console.log('SKIP misplaced_bench: geen wereld (GAME_WORLD)'); process.exit(0); }
const { world: map } = await laadStadTegels(wereldMap());
const { misplacedBuilding } = await import('../../game/js/propfilter.js');
const rondes = +process.argv[2] || 5;
const seen = new Set(), list = [];
let seed = 99;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < 400; i++) for (const b of map.buildingsNear((rnd() - 0.5) * 7000, (rnd() - 0.5) * 7000, 60)) if (!seen.has(b)) { seen.add(b); list.push(b); }
let times = [], hits = 0;
for (let r = 0; r < rondes; r++) {
  const t0 = performance.now(); hits = 0;
  for (const b of list) if (misplacedBuilding(map, b)) hits++;
  times.push(performance.now() - t0);
}
times.sort((a, b) => a - b);
console.log(`gebouwen ${list.length}, weg/water ${hits}, mediaan ${times[times.length >> 1].toFixed(1)} ms (${(times[times.length >> 1] / list.length * 1000).toFixed(1)} us per gebouw)`);

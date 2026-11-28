// Liggen de scèneplekken van H1 tot H3 op de echte kaart op een goede plek?  node scripts/regie_plekken_test.mjs   (regie 28-11, #1406)
// Leest de OSM-tegels van de provincie (data/cache/province, alleen lezen) en toetst per reisscène van cutscenes_h1h3.js: de plek van de scène
// en het doel van de stap liggen niet in een gebouw en niet in water, minstens 5 m van een gevel (de camera's staan 5 m rond het paar), en
// op of naast een weg, pad of plein (binnen 12 m); en het kijkpunt (een gevel mag) ligt niet in water. Zonder tegels slaat de test zich over.
import { provinceDir, loadAround, describe } from './plek_probe.mjs';
import { sceneSpec } from '../game/js/cutscenes_akte1.js';
import { H1H3_SCENES } from '../game/js/cutscenes_h1h3.js';
import { STEPS } from '../game/js/storyarc_nieuw.js';

if (!provinceDir()) { console.log('SKIP regie_plekken_test: geen data/cache/province'); process.exit(0); }
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
for (const id of H1H3_SCENES) {
  const spec = sceneSpec(id);
  const step = STEPS.find((s) => s.id === id);
  const targets = [['scèneplek', spec.place.at], ['doel van de stap', step.goal.at]];
  if (spec.place.look) targets.push(['kijkpunt', spec.place.look]);
  for (const [naam, p] of targets) {
    const map = loadAround(p[0], p[1], 60);
    const d = describe(map, p[0], p[1]);
    if (naam !== 'kijkpunt') ok(!d.inBuilding, `${id} ${naam}: niet in een gebouw`, d.buildingName); // het kijkpunt mag een gevel zijn
    ok(!d.water, `${id} ${naam}: niet in water`);
    if (naam === 'kijkpunt') continue;
    ok(d.building >= 5, `${id} ${naam}: minstens 5 m van een gevel`, `${d.building.toFixed(1)} m (${d.buildingName})`);
    ok(d.road <= 12, `${id} ${naam}: op of naast een weg, pad of plein`, `${d.road.toFixed(1)} m`);
    console.log(`  ${id.padEnd(15)} ${naam.padEnd(17)} gebouw ${d.building.toFixed(0).padStart(3)} m  weg ${d.road.toFixed(1).padStart(5)} m  ${d.roadKind} ${d.roadName}`);
  }
}
console.log(`regie_plekken_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);

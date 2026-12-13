// Wind in de bomen (treewind.js, treewind3d.js, 13-12): de sterkte uit het weer, de uitwijking van kroon en stam, en de bedrading.
//   node scripts/treewind_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TREE_WIND, treeWindAmp, windDir, treeSway } from '../game/js/treewind.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

ok(treeWindAmp(null) === TREE_WIND.calm && treeWindAmp({}) === TREE_WIND.calm, 'geen weer of rustig weer: een zacht briesje');
ok(treeWindAmp({ intensity: 1, kind: 'storm' }) > treeWindAmp({ intensity: 1, kind: 'motregen' }) && treeWindAmp({ intensity: 1, kind: 'motregen' }) > TREE_WIND.calm, 'storm waait harder dan regen, regen harder dan droog');
ok(treeWindAmp({ windStrength: 1 }) > TREE_WIND.calm, 'de bries aan de kust telt mee');
ok(treeWindAmp({ intensity: 5, kind: 'storm', windStrength: 9 }) <= TREE_WIND.max, 'nooit boven het maximum');
ok(treeWindAmp({ intensity: 1 }, true) === 0, 'uitzetter (?perfoff=boomwind)');
ok(Number.isFinite(treeWindAmp({ intensity: NaN })) , 'NaN in het weer geeft geen NaN');

const d = windDir(120);
ok(Math.abs(Math.hypot(d[0], d[1]) - 1) < 1e-9, 'de windrichting is een eenheidsvector');
const gras = fs.readFileSync(new URL('../game/js/grass.js', import.meta.url), 'utf8');
ok(gras.includes('Math.sin(time * 0.013) * 0.6 + 0.7') && gras.includes('uGWindDir) * 0.09 - uGTime * 1.3'), 'het gras gebruikt nog dezelfde richting en vlaaggolf (bomen en gras wuiven samen)');

const amp = 0.2;
let max = 0;
for (let t = 0; t < 60; t += 0.05) {
  const s = treeSway(100, -50, t, d, amp);
  max = Math.max(max, Math.hypot(s[0], s[1]));
}
ok(max > amp * 0.6 && max <= amp * 1.05, 'de kroon wijkt hooguit ongeveer de sterkte uit (' + max.toFixed(3) + ' m bij ' + amp + ' m)');
const top = treeSway(100, -50, 3, d, amp, 1), voet = treeSway(100, -50, 3, d, amp, 0), half = treeSway(100, -50, 3, d, amp, 0.25);
ok(voet[0] === 0 && voet[1] === 0, 'de voet van de stam staat stil');
ok(Math.abs(half[0] - top[0] * 0.25) < 1e-12, 'de stam buigt mee met het kwadraat van de hoogte');
const buur = treeSway(100.8, -50.4, 3, d, amp, 1);
ok(Math.hypot(buur[0] - top[0], buur[1] - top[1]) < amp * 0.2, 'kroon en zijlob (een meter ernaast) bewegen bijna gelijk: de boom blijft heel');
const a = treeSway(0, 0, 10, d, amp), b = treeSway(400, 300, 10, d, amp);
ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4, 'bomen ver uit elkaar bewegen niet in de maat');
ok(treeSway(5, 5, 7, d, 0)[0] === 0, 'sterkte 0: geen beweging');
const s0 = treeSway(10, 20, 4, d, amp), s1 = treeSway(10, 20, 4 + 1 / 60, d, amp);
ok(Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) < 0.02, 'vloeiend: per beeld hooguit een paar centimeter');

const w3 = fs.readFileSync(new URL('../game/js/treewind3d.js', import.meta.url), 'utf8');
ok(w3.includes("replace('#include <project_vertex>'") && w3.includes('gl_Position = projectionMatrix * mvPosition;'), 'de uitwijking zit na de projectie van three, in wereldruimte');
ok(w3.includes('position.y * position.y') && w3.includes('USE_INSTANCING'), 'stam: kwadraat van de hoogte; werkt met en zonder instancing');
ok(w3.includes("if (prev) prev.call(mat, shader, r);") && w3.includes('customProgramCacheKey'), 'een bestaande patch (randfade, LOD-fade) blijft werken en de programmasleutel verschilt');
ok(w3.includes('twO.x * 0.37 + twO.z * 0.53') && w3.includes('uTreeWind.w * 1.7 + twPh') && w3.includes('uTreeWind.w * 2.9 + twPh * 1.7'), 'de shader volgt de referentie');
const s3 = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(s3.includes("applyTreeWind(TREE_TRUNK_MAT, 'trunk'); applyTreeWind(TREE_CANOPY_MAT);") && s3.includes('applyTreeWind(edgeFadeClone(TREE_CANOPY_MAT'), 'stam, kroon en verre kroon wuiven');
ok(s3.indexOf('applyTreeWind(edgeFadeClone(TREE_CANOPY_MAT') < s3.indexOf("lodFadeMaterial(TREE_FAR_MAT, 'treecrown', 0, 3)"), 'de LOD-klonen van de verre kroon erven de wind');
ok(s3.includes('stepTreeWind(world);'), 'elke frame bijgewerkt');
console.log(`treewind_test: ${n} controles geslaagd`);

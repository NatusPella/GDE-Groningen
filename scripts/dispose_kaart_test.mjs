// disposeObject geeft een eigen materiaalkaart vrij (#1593): het label van de gastheer bij een gast lekte zijn canvaskaart.
//   node scripts/dispose_kaart_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { disposeObject, setHoldMaterials } = await import('../game/js/scene3d.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const kaart = (eigen) => ({ userData: eigen ? { eigen: true } : {}, gedisposed: 0, dispose() { this.gedisposed++; } });
const mat = (map) => ({ map, userData: {}, gedisposed: 0, dispose() { this.gedisposed++; } });
const wortel = (...mats) => ({ traverse(f) { f(this); for (const m of mats) f({ material: m }); }, material: null });
let eigen = kaart(true), gedeeld = kaart(false);
disposeObject(wortel(mat(eigen), mat(gedeeld)));
ok(eigen.gedisposed === 1, 'eigen kaart vrijgegeven');
ok(gedeeld.gedisposed === 0, 'een kaart zonder eigen-teken blijft staan (kan gedeeld zijn)');
// vastgehouden materialen (setHoldMaterials): de kaart gaat mee in de wachtrij en wordt pas later vrijgegeven
eigen = kaart(true);
setHoldMaterials(true); disposeObject(wortel(mat(eigen))); ok(eigen.gedisposed === 0, 'vastgehouden: nog niet'); setHoldMaterials(false);
const src = fs.readFileSync(new URL('../game/js/avatarlabel3d.js', import.meta.url), 'utf8');
ok(/tex\.userData\.eigen = true/.test(src), 'het label markeert zijn kaart als eigen');
console.log(`dispose_kaart_test: ${n} ok`);

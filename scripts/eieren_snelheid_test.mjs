// #824: de eierenmissie (M09) noemt de snelheidsgrens in de HUD en waarschuwt als de speler te
// hard rijdt. De regel staat in missions.js; dit is een broncheck, want de missierunner heeft
// three en een wereld nodig.
//   node scripts/eieren_snelheid_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const missions = lees('missions.js');
const akte2 = lees('missions_akte2.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

t('de grens staat in de HUD-tekst van de eierenmissie', () => {
  assert.match(missions, /function eggText\(def\)/);
  assert.match(missions, /onder \$\{grens\} km\/u/);
  assert.match(missions, /def\.eggs\.rough\.speed \* 3\.6/);
});

t('te hard rijden geeft een waarschuwing met dezelfde grens', () => {
  assert.match(missions, /eieren-snelheid/);
  assert.match(missions, /Te hard: de eieren dansen achterin/);
  assert.match(missions, /Math\.round\(def\.eggs\.rough\.speed \* 3\.6\)/);
});

t('de missie noemt 30 km/u in de intro en houdt de straf draaglijk', () => {
  assert.match(akte2, /onder 30 km\/u blijft elk ei heel/);
  assert.match(akte2, /rough: \{ speed: 8\.33, per: 0\.25 \}/);
  assert.match(akte2, /failAt: 38/);
});

console.log(`eieren_snelheid_test: ${n}/${n} ok`);

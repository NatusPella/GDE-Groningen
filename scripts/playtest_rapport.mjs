// Playtest-rapport (#829): leest een geëxporteerde save (GDE-save-envelope of
// een kale save) en print de faal-/succesratio per missie plus het kasboek.
//   node scripts/playtest_rapport.mjs pad/naar/gde-save-....json
import fs from 'node:fs';
import { ontleedSave, missieRijen, financienRijen } from './lib/playtestrapport.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/playtest_rapport.mjs <save.json>');
  process.exit(2);
}
let save;
try {
  save = ontleedSave(fs.readFileSync(file, 'utf8')).save;
} catch (e) {
  console.error('geen geldige save:', e.message);
  process.exit(2);
}

const rows = missieRijen(save);
console.log(`Missies met minstens één poging: ${rows.length}`);
console.log('faalratio  pogingen  fails  klaar   verdiend  missie');
for (const r of rows) {
  console.log(`${String(Math.round(r.failRatio * 100)).padStart(3)}%${' '.repeat(9)}${String(r.pogingen).padStart(4)}${String(r.fails).padStart(8)}${String(r.done).padStart(7)}  €${String(r.earned).padStart(7)}  ${r.label}`);
}

const fin = financienRijen(save);
const top = (list, n = 5) => list.slice(0, n).map(([k, v]) => `${k} €${v}`).join(' · ') || '-';
console.log('\nInkomsten per categorie:', top(fin.in));
console.log('Uitgaven per categorie:', top(fin.out));
if (Number.isFinite(save.speeltijd)) console.log(`Speeltijd: ${Math.round(save.speeltijd / 60)} min`);

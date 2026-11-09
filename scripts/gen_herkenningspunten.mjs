// #820: genereert game/js/herkenningspunten.js uit game/landmarkkits.json.
// De kits zijn de bron van de herkenningspunten in de provincie (kerken, molens, borgen, torens,
// kapellen, vuurtorens, ...). Eén richting: pas de kits aan, draai dit script, commit het resultaat.
//   node scripts/gen_herkenningspunten.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'game', 'landmarkkits.json'), 'utf8'));
const SOORT = {
  church: 'kerk', mill: 'molen', castle: 'borg', tower: 'toren', chapel: 'kapel',
  lighthouse: 'vuurtoren', watertower: 'watertoren', museum: 'museum', factory: 'fabriek',
  station: 'station', school: 'school', farm: 'boerderij', silo: 'silo', flat: 'flat',
};
const round = (v) => Math.round(Number(v) * 10) / 10;
const rows = [];
for (const it of raw.items || []) {
  const naam = String(it.n || '').trim();
  const soort = SOORT[it.k] || 'overig';
  if (!naam || !Number.isFinite(it.x) || !Number.isFinite(it.y)) continue;
  rows.push([naam, round(it.x), round(it.y), soort]);
}
rows.sort((a, b) => a[3].localeCompare(b[3], 'nl') || a[0].localeCompare(b[0], 'nl'));
const per = {};
for (const r of rows) per[r[3]] = (per[r[3]] || 0) + 1;
const soorten = Object.entries(per).sort((a, b) => b[1] - a[1]);
const lines = rows.map((r) => '  ' + JSON.stringify(r) + ',');
const out = `// GEGENEREERD door scripts/gen_herkenningspunten.mjs uit game/landmarkkits.json.
// Niet met de hand aanpassen: pas de kits aan en draai het script opnieuw.
// Vorm: [naam, x, y, soort]. x en y zijn wereldcoördinaten (RD New, zoals de kaart).
export const HERKENNINGSPUNTEN = [
${lines.join('\n')}
];
// Totaal per soort, aflopend op aantal.
export const HERKENNINGSPUNT_SOORTEN = ${JSON.stringify(soorten.map(([id, totaal]) => ({ id, totaal })))};
`;
fs.writeFileSync(path.join(root, 'game', 'js', 'herkenningspunten.js'), out);
console.log(`herkenningspunten.js: ${rows.length} punten, ${soorten.length} soorten`);

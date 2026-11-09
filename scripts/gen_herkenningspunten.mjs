// Genereert game/js/herkenningspunten.js uit game/landmarkkits.json (#820).
//   node scripts/gen_herkenningspunten.mjs          # schrijven
//   node scripts/gen_herkenningspunten.mjs --check  # alleen controleren (CI/agent)
import fs from 'node:fs';
import { selecteer, SOORT_VOLGORDE } from './lib/herkenningspunten.mjs';

const ROOT = new URL('../', import.meta.url);
const SRC = new URL('game/landmarkkits.json', ROOT);
const OUT = new URL('game/js/herkenningspunten.js', ROOT);
const CHECK = process.argv.includes('--check');

const items = JSON.parse(fs.readFileSync(SRC, 'utf8')).items || [];
const punten = selecteer(items);
const soorten = SOORT_VOLGORDE.filter((s) => punten.some((p) => p.soort === s));
const body = `// Gegenereerd uit game/landmarkkits.json door scripts/gen_herkenningspunten.mjs.
// Niet met de hand wijzigen: draai het script opnieuw (de sync-test bewaakt het).
// ${punten.length} herkenningspunten met een naam in de provincie (#820).
export const HERKENNINGSPUNTEN_TOTAAL = ${punten.length};
export const HERKENNINGSPUNTEN_SOORTEN = ${JSON.stringify(soorten)};
export const HERKENNINGSPUNTEN = ${JSON.stringify(punten)};
`;
if (CHECK) {
  const huidig = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (huidig !== body) {
    console.error('herkenningspunten.js loopt achter op landmarkkits.json; draai node scripts/gen_herkenningspunten.mjs');
    process.exit(1);
  }
  console.log(`herkenningspunten.js is gelijk aan de bron (${punten.length} punten)`);
} else {
  fs.writeFileSync(OUT, body);
  console.log(`game/js/herkenningspunten.js geschreven: ${punten.length} punten`);
}

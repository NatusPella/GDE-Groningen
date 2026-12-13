// #1389: wat het inspreken van de loopbaanzinnen (game/js/loopbaanbarks_data.js) kost, in tekens, spraak, geld en pakketgrootte.
// Geen TTS, geen netwerk, geen sleutel: alleen de raming voor het besluit van de eigenaar (een opname per zin per speler, dus
// Tammo en Tessa allebei). Zelfde schattingen als scripts/tts_lines.py --dry-run (14 tekens per seconde, $0,00015 per seconde) en
// een mp3 van 48 kbps (6 kB per seconde).
//   node scripts/loopbaanbarks_lijst.mjs [--per-set=N]    N zinnen per set (standaard alle 32)
import { BARKS } from '../game/js/loopbaanbarks_data.js';

const arg = process.argv.find((a) => a.startsWith('--per-set='));
const perSet = arg ? Math.max(1, +arg.slice(10)) : Infinity;
let zinnen = 0, tekens = 0, sets = 0;
for (const rangen of Object.values(BARKS)) for (const set of Object.values(rangen)) {
  sets++;
  for (const s of set.slice(0, perSet)) { zinnen++; tekens += s.length; }
}
const spraak = zinnen * 0.6 + tekens / 14;
const speakers = 2;
console.log(`${sets} sets, ${zinnen} zinnen per speaker, ${tekens} tekens`);
console.log(`ca. ${Math.round(spraak)} s spraak per speaker, ca. $${(spraak * 0.00015 * speakers).toFixed(2)} voor ${speakers} sprekers`);
console.log(`ca. ${(spraak * 6 * speakers / 1024).toFixed(0)} MB extra in het pakket (mp3 48 kbps, ${speakers} sprekers), ${zinnen * speakers} clips`);

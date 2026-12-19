// #1574: de opdrachtenlijst voor de afslagstem van de vrachtnavigatie (alle zinnen uit vrachtnav.js alleSpreekZinnen). Geen TTS, geen netwerk, geen sleutel:
// alleen de raming en de lijst. De coordinator bewaakt het budget en draait de opname.
//   node scripts/vrachtnav_lijst.mjs            raming
//   node scripts/vrachtnav_lijst.mjs --jobs     schrijft scripts/tts_vrachtnav.json
// Opnemen (coordinator): python3 scripts/tts_lines.py --jobs scripts/tts_vrachtnav.json --dry-run, dan zonder --dry-run met --budget.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { alleSpreekZinnen } from '../game/js/vrachtnav.js';
const { styleOf, langOf, TAMMO_ACCENT } = await import('./tts_cast.mjs');

const STEM = { speaker: 'Navigatie', voice: 'Kore', who: 'kalme navigatiestem in een auto, monotoon en heel licht vermoeid', tag: 'kalm, monotoon' };
const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// De opdrachten in het formaat van tts_lines.py (zelfde velden als tts_vrachtloopbaan.json).
export function opdrachten() {
  return alleSpreekZinnen().map((text) => ({
    key: `${STEM.speaker}|${text}`, speaker: STEM.speaker, text, area: 'vracht-navigatie', out: 'lines', lang: langOf(TAMMO_ACCENT), voice: STEM.voice, who: STEM.who, tag: STEM.tag,
    style: styleOf(STEM.who, STEM.tag, TAMMO_ACCENT), file: `navigatie/${slug(text).slice(0, 60)}_${crypto.createHash('sha1').update(text).digest('hex').slice(0, 8)}.mp3`,
  }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const jobs = opdrachten();
  const tekens = jobs.reduce((a, j) => a + j.text.length, 0);
  const spraak = jobs.length * 0.6 + tekens / 14;
  console.log(`${jobs.length} zinnen, ${tekens} tekens, ca. ${Math.round(spraak)} s spraak, ca. $${(spraak * 0.00015).toFixed(2)}`);
  if (process.argv.includes('--jobs')) {
    fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts_vrachtnav.json'), JSON.stringify(jobs, null, 1) + '\n');
    console.log(`${jobs.length} opdrachten -> scripts/tts_vrachtnav.json`);
  }
}

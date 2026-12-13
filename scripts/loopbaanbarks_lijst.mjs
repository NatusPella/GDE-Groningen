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

// --jobs: schrijft scripts/tts_loopbaanbarks.json, de opdrachten voor de ingesproken zinnen (de eerste GESPROKEN_PER_SET van elke set,
// Tammo en Tessa/Anita, standaard Nederlands), in de vorm van tts_lines_list.mjs. Opnemen (coordinator):
//   python3 scripts/tts_lines.py --jobs scripts/tts_loopbaanbarks.json --dry-run     dan zonder --dry-run met --budget 2
if (process.argv.includes('--jobs')) {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const crypto = await import('node:crypto');
  const { fileURLToPath } = await import('node:url');
  const { DUO, styleOf, langOf } = await import('./tts_cast.mjs');
  const { GESPROKEN_PER_SET } = await import('../game/js/loopbaanbarks.js');
  const hash = (x) => crypto.createHash('sha1').update(x).digest('hex');
  const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const jobs = [];
  for (const [vak, rangen] of Object.entries(BARKS)) for (const [n, set] of Object.entries(rangen)) for (const text of set.slice(0, GESPROKEN_PER_SET)) {
    for (const speaker of ['Tammo', 'Anita']) {
      const c = DUO[speaker], key = `${speaker}|${text}`, tag = 'droog, in zichzelf mompelend';
      jobs.push({ key, speaker, text, area: `loopbaan-${vak}-${n}`, out: 'lines', lang: langOf(c.accent), voice: c.voice, who: c.who, tag, style: styleOf(c.who, tag, c.accent), file: `${slug(speaker)}/${slug(text).slice(0, 32)}_${hash(key).slice(0, 8)}.mp3` });
    }
  }
  const uit = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts_loopbaanbarks.json');
  fs.writeFileSync(uit, JSON.stringify(jobs, null, 1) + '\n');
  console.log(`${jobs.length} opdrachten -> scripts/tts_loopbaanbarks.json`);
}

// Maakt scripts/tts_jobs_nl_heropname_19_12.json: Tammo en Tessa (stem Anita) opnieuw in standaard Nederlands
// waar de opname in tts.json nog Gronings is (lang gro met een spreektekst die van de ondertitel afwijkt; #1510, #1650).
// De clip wordt op zijn plek vervangen (zelfde bestandsnaam). Gebruik: node scripts/tts_jobs_nl_heropname_19_12_maak.mjs,
// dan python scripts/tts_lines.py --jobs scripts/tts_jobs_nl_heropname_19_12.json --budget 1
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DUO } from './tts_cast.mjs';
const VL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'audio', 'voicelines');
const jobs = [];
for (const out of readdirSync(VL)) {
  const lp = path.join(VL, out, 'tts.json'), mp = path.join(VL, out, 'manifest.json');
  if (!existsSync(lp) || !existsSync(mp)) continue;
  const log = JSON.parse(readFileSync(lp, 'utf8')), man = JSON.parse(readFileSync(mp, 'utf8'));
  for (const [key, e] of Object.entries(log)) {
    const speaker = key.split('|')[0], text = key.slice(speaker.length + 1);
    if (!DUO[speaker] || e.lang !== 'gro' || e.input === text || !man[key]) continue;
    const who = speaker === 'Tammo' ? 'jonge Nederlandse man, droog en deadpan' : DUO[speaker].who;
    const tag = ((e.style || '').match(/Tone: ([^.]+)\./) || [])[1] || (speaker === 'Tammo' ? 'droog, kort' : 'vlot, ad rem');
    jobs.push({
      key, speaker, text, area: 'heropname-nederlands', out, lang: 'own', voice: DUO[speaker].voice, who, tag,
      style: `${DUO[speaker].accent}; ${who}. Tone: ${tag}.`, file: man[key].src,
    });
  }
}
writeFileSync(new URL('./tts_jobs_nl_heropname_19_12.json', import.meta.url), JSON.stringify(jobs, null, 1) + '\n');
console.log(jobs.length + ' opdrachten');

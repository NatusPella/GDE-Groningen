// Maakt scripts/tts_jobs_stad_16_12.json: de inspreeklijst van h3-euroborg en h3-oosterhaven (Siebe Lubbers, Wobbe Reitsma, #1383)
// uit game/storydata/script.json. Tammo en Tessa (stem Anita) blijven in hun bestaande stem; de nieuwe stemmen staan in tts_cast.mjs (STAD_CAST).
// Gebruik: node scripts/tts_jobs_stad_16_12_maak.mjs, dan python scripts/tts_lines.py --jobs scripts/tts_jobs_stad_16_12.json --rpm 100 --budget 0.5
import { sharedData } from './lib/shareddata.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DUO, STAD_CAST } from './tts_cast.mjs';
const data = JSON.parse(readFileSync(new URL(`../${sharedData('storydata/script.json')}`, import.meta.url), 'utf8'));
const IDS = ['h3-euroborg', 'h3-oosterhaven'];
const STEMMEN = {
  ...STAD_CAST,
  Tammo: { voice: DUO.Tammo.voice, who: 'jonge Nederlandse man, droog en deadpan', tag: 'droog, kort' },
  Anita: { voice: DUO.Anita.voice, who: 'Nederlandse vrouw, lacherig en ad rem', tag: 'vlot, ad rem' },
};
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').slice(0, 30).replace(/^_|_$/g, '');
const jobs = [];
for (const id of IDS) {
  const sc = data.scenes.find((s) => s.id === id);
  if (!sc) throw new Error('scène ontbreekt: ' + id);
  for (const l of sc.lines) {
    if (l.channel === 'app-stil') continue;
    const naam = l.voice || l.speaker;
    const s = STEMMEN[naam];
    if (!s) throw new Error('onbekende spreker ' + naam);
    const h = createHash('sha1').update(naam + '|' + l.text).digest('hex').slice(0, 8);
    jobs.push({
      key: `${naam}|${l.text}`, speaker: naam, text: l.text, area: id, out: 'lines', lang: 'nl',
      voice: s.voice, who: s.who, tag: s.tag,
      style: `spoken in standard Dutch, clear, without a regional accent; ${s.who}. Tone: ${s.tag}.`,
      file: `${slug(naam)}/${slug(l.text)}_${h}.mp3`,
    });
  }
}
writeFileSync(new URL('./tts_jobs_stad_16_12.json', import.meta.url), JSON.stringify(jobs, null, 1) + '\n');
console.log('jobs:', jobs.length);

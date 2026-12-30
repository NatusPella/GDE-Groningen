// Maakt scripts/tts_jobs_verhaal_072.json: de inspreeklijst van de Westerkwartier-stappen (h7-rotonde, h7-pannenkoekenschip, h7-houtwal, #1384)
// uit game/storydata/script.json. Alleen een lijst: geen opnames, de coördinator draait de TTS (python scripts/tts_lines.py --jobs scripts/tts_jobs_verhaal_072.json --dry-run).
// Gebruik: node scripts/tts_jobs_verhaal_072_maak.mjs
import { sharedData } from './lib/shareddata.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const data = JSON.parse(readFileSync(new URL(`../${sharedData('storydata/script.json')}`, import.meta.url), 'utf8'));
const IDS = ['h7-rotonde', 'h7-pannenkoekenschip', 'h7-houtwal'];
const STEMMEN = {
  Tammo: { voice: 'Orus', who: 'jonge Nederlandse man, droog en deadpan', tag: 'droog, deadpan' },
  Anita: { voice: 'Callirrhoe', who: 'Nederlandse vrouw, lacherig en ad rem', tag: 'lacherig, ad rem' },
  Jikke: { voice: 'Erinome', who: 'oudere vrouw uit het Westerkwartier, kordaat en droog', tag: 'kordaat, droog' },
  Hielke: { voice: 'Iapetus', who: 'joviale schipper en bakker uit het Westerkwartier', tag: 'joviaal, trots' },
  Hennie: { voice: 'Enceladus', who: 'oude dorpsdichter uit het Westerkwartier, zacht en peinzend', tag: 'zacht, peinzend' },
};
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').slice(0, 30).replace(/^_|_$/g, '');
const jobs = [];
for (const id of IDS) {
  const sc = data.scenes.find((s) => s.id === id);
  if (!sc) throw new Error('scène ontbreekt: ' + id);
  for (const l of sc.lines) {
    if (l.channel === 'app-stil') continue;
    const naam = (l.voice || l.speaker.split(' ')[0]);
    const s = STEMMEN[naam];
    if (!s) throw new Error('onbekende spreker ' + naam);
    const h = createHash('sha1').update(naam + '|' + l.text).digest('hex').slice(0, 8);
    jobs.push({
      key: `${naam}|${l.text}`, speaker: naam, text: l.text, area: id, out: 'lines', lang: 'nl',
      voice: s.voice, who: s.who, tag: s.tag,
      style: `spoken in standard Dutch, clear and light, without a regional accent; ${s.who}. Tone: ${s.tag}.`,
      file: `${slug(naam)}/${slug(l.text)}_${h}.mp3`,
    });
  }
}
writeFileSync(new URL('./tts_jobs_verhaal_072.json', import.meta.url), JSON.stringify(jobs, null, 1) + '\n');
console.log('jobs:', jobs.length);

// Maakt scripts/tts_jobs_golf7-wens-8.json uit docs/radio-nieuwe-regels.json (#1043). Alleen een lijst: geen opnames,
// de regels staan niet in de game zolang ze geen stem hebben (voice_coverage). Gebruik: node scripts/tts_jobs_golf7-wens-8_maak.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const bron = JSON.parse(readFileSync(new URL('../docs/radio-nieuwe-regels.json', import.meta.url), 'utf8'));
const STEMMEN = {
  Geesje: { voice: 'Pulcherrima', who: 'Groningse radiopresentatrice van praatzender Radio Proat, warm en droog', tag: 'warm, ontspannen, als radiopresentatrice' },
  Aaltje: { voice: 'Zephyr', who: 'een sceptische, droge koe uit het Ommeland', tag: 'droog, laconiek' },
  Grietje: { voice: 'Autonoe', who: 'een wijze, droge koe uit het Ommeland die alles ziet', tag: 'droog, bedachtzaam' },
};
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').slice(0, 30).replace(/^_|_$/g, '');
const jobs = [];
for (const p of bron.pools) {
  for (const r of p.nieuw) {
    const [naam, tekst] = Array.isArray(r) ? r : ['Geesje', r];
    const s = STEMMEN[naam];
    if (!s) throw new Error('onbekende spreker ' + naam);
    const speaker = naam === 'Geesje' ? 'Geesje' : 'Koe ' + naam;
    const h = createHash('sha1').update(speaker + '|' + tekst).digest('hex').slice(0, 8);
    jobs.push({
      key: `${speaker}|${tekst}`, speaker, text: tekst, area: p.poel, out: 'lines', lang: 'nl',
      voice: s.voice, who: s.who, tag: s.tag,
      style: `spoken in standard Dutch, clear and light, without a regional accent; ${s.who}. Tone: ${s.tag}.`,
      file: `${slug(speaker)}/${slug(tekst)}_${h}.mp3`,
    });
  }
}
writeFileSync(new URL('./tts_jobs_golf7-wens-8.json', import.meta.url), JSON.stringify(jobs, null, 1) + '\n');
console.log('jobs:', jobs.length);

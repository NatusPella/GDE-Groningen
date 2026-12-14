// Maakt scripts/tts_jobs_v072_s12_stemmen.json: de inspreeklijst van de DJ-regels en de zender-idents (#1650) uit
// game/js/radiochannels.js. Alleen een lijst: geen opnames, de coördinator draait de TTS-ronde samen met #1388 en #1510.
// Een regel zonder opname blijft ondertitel met mompelstem (radio.js radioLine), dus de game werkt ook zonder deze ronde.
// Gebruik: node scripts/tts_jobs_v072_s12_stemmen_maak.mjs
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CHANNELS } from '../game/js/radiochannels.js';

// De naam waaronder de opnames staan (radio.js djSpeaker): Geesje is de Radio Proat-presentatrice, Rikus de verteller.
const SPREKER = { Geesje: 'Geesje (Radio Proat)' };
const STEMMEN = {
  Geesje: { voice: 'Pulcherrima', who: 'Groningse radiopresentatrice van praatzender Radio Proat, warm en droog', tag: 'warm, ontspannen, als radiopresentatrice' },
  Rikus: { voice: 'Schedar', who: 'Rikus, nacht-dj van Nachtstreek, warm en droog', tag: 'zacht, warm, als nacht-dj' },
  'Meneer Fluweel': { voice: 'Algieba', who: 'gladde, zachte nacht-dj van een jazzzender', tag: 'zacht, fluwelen, traag' },
  'Boer Harm': { voice: 'Rasalgethi', who: 'joviale boer en dj van een streekzender', tag: 'joviaal, gemoedelijk' },
  'DJ Bonkie': { voice: 'Fenrir', who: 'jonge, druk pratende dj van een beatzender', tag: 'energiek, snel, met een grijns' },
  'Meneer Ruis': { voice: 'Algenib', who: 'schorre, spookachtige dj van een zender die er niet hoort te zijn', tag: 'schor, mysterieus, traag' },
  'Wadwind Wil': { voice: 'Achird', who: 'ontspannen dj van een kustzender', tag: 'ontspannen, vrolijk' },
  'Zware Dieuwke': { voice: 'Gacrux', who: 'rauwe, stoere vrouwelijke dj van een gitaarzender', tag: 'rauw, stoer, met humor' },
  'Kapitein Koen': { voice: 'Iapetus', who: 'enthousiaste stadionomroeper en dj', tag: 'luid, opgewonden, als stadionomroeper' },
};
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').slice(0, 30).replace(/^_|_$/g, '');
const jobs = [];
for (const z of CHANNELS) {
  const s = STEMMEN[z.dj];
  if (!s) throw new Error('geen stem voor DJ ' + z.dj);
  const speaker = SPREKER[z.dj] || z.dj;
  for (const [soort, text] of [['ident', z.ident], ...(z.lines || []).map((t) => ['regel', t])]) {
    const h = createHash('sha1').update(speaker + '|' + text).digest('hex').slice(0, 8);
    jobs.push({
      key: `${speaker}|${text}`, speaker, text, area: `RADIO.${z.id}.${soort}`, out: 'lines', lang: 'nl',
      voice: s.voice, who: s.who, tag: s.tag,
      style: `spoken in standard Dutch, clear and light, without a regional accent; ${s.who}. Tone: ${s.tag}.`,
      file: `${slug(speaker)}/${slug(text)}_${h}.mp3`,
    });
  }
}
writeFileSync(new URL('./tts_jobs_v072_s12_stemmen.json', import.meta.url), JSON.stringify(jobs, null, 1) + '\n');
console.log('jobs:', jobs.length);

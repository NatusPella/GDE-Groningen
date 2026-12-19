// #1650, #1508, #1510: de laatste opdrachtenlijst voor de TTS-ronde van de coordinator (dit script spreekt zelf niets in).
// Wat al in een lijst staat (tts_lines.json: 16 wachtende regels, tts_rondes/) hoort bij `node scripts/tts_lines_list.mjs` en
// `node scripts/tts_rondes.mjs`. Hier staat wat nog geen lijst had:
//  - politie: de zes bevelen krijgen drie extra stemmen (v2 tot v4), zodat het 6 x 5 wordt in plaats van 6 x 2 (herhaling binnen een halve minuut);
//  - straat: 24 nieuwe voorbijgangerszinnen in standaard Nederlands (Gronings alleen met zorg, geen echte plekken of personen), elk met drie stemmen.
// Uitvoer: scripts/tts_v077_rest.json in het formaat van tts_barks.json (file, speaker, text, say, tag, voice, lang, style) plus kosten_usd.
// Verbinden met het spel (audio.js POLICE_BARK_KEYS-clips v2 tot v4 en NPC_PHRASE_AUDIO voor phrase_10 tot en met phrase_33) komt pas NA de ronde:
// zonder opname zijn die paden stil.
//   node scripts/tts_v077_rest_maak.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIP_CAST, styleOf } from './tts_cast.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const UIT = path.join(ROOT, 'scripts', 'tts_v077_rest.json');
const STANDAARD = 'spoken in natural, everyday standard Dutch (Nederlands), clear and relaxed, no dialect and no regional accent';
const TEKENS_PER_S = 14, PRIJS_PER_S = 0.00015, BUDGET_USD = 30;
export const kostenVan = (tekst) => (0.6 + tekst.length / TEKENS_PER_S) * PRIJS_PER_S;

const POLITIE = {
  stop_politie: ['luid roepend, streng', 'Stop! Politie!'],
  zet_kant: ['bevelend, door een megafoon', 'Zet de auto aan de kant!'],
  verdachte_voertuig: ['zakelijk, over de portofoon', 'Verdacht voertuig, alle eenheden.'],
  handen_omhoog: ['schreeuwend, bevelend', 'Sta stil! Handen omhoog!'],
  achtervolging: ['gehaast, over de portofoon', 'Achtervolging gaande, richting centrum.'],
  aangehouden: ['zakelijk, opgelucht, over de portofoon', 'Verdachte aangehouden.'],
};
const EXTRA_AGENTEN = [
  { speaker: 'Agent (2)', voice: 'Charon', who: 'Nederlandse politieagent van middelbare leeftijd, kalm maar gezaghebbend' },
  { speaker: 'Agente (2)', voice: 'Aoede', who: 'jonge Nederlandse politieagente, helder en snel' },
  { speaker: 'Agent (3)', voice: 'Gacrux', who: 'Nederlandse politieagent met een zware stem, kortaf' },
];
// [toon, zin]; droog: niet bij regen (zoals streetbarks.js). Geen merken, geen echte personen, altijd zomer.
const STRAAT = [
  ['vriendelijk, terloops', 'Goedemorgen!'], ['vriendelijk, terloops', 'Mooi weertje, hè?'], ['luchtig, in het voorbijgaan', 'Kijk uit, een fietser!'],
  ['mopperend, goedmoedig', 'Altijd die drukte op het Ebbingekwartier.'], ['nieuwsgierig', 'Weet jij waar de bus naartoe gaat?'],
  ['vrolijk', 'Ik ga lekker een ijsje halen.'], ['moe, glimlachend', 'Nog even en het is weekend.'], ['droog, geamuseerd', 'Die fiets staat daar al een week.'],
  ['vriendelijk', 'Fijne dag nog!'], ['zuchtend, grappig', 'Ik ben mijn sleutels weer kwijt.'], ['enthousiast', 'Heb je de Martinitoren al gezien? Prachtig.'],
  ['rustig', 'Even zitten op het bankje, het is zo warm.'], ['verbaasd', 'Wat een mooie zonsondergang vandaag.'], ['druk, haastig', 'Ik moet nog naar het station!'],
  ['losjes', 'Zin in een terrasje?'], ['droog', 'De Grote Markt is nooit leeg.'], ['tevreden', 'Lekker, vers brood van de bakker.'],
  ['vriendelijk, luid', 'Hé, lang niet gezien!'], ['lachend', 'Dit weer, daar kun je niet over klagen.'], ['bedachtzaam', 'Zou het vanavond nog onweren?'],
  ['sportief, buiten adem', 'Ik ga een rondje hardlopen langs het Noord-Willemskanaal.'], ['vrolijk', 'Kom, we pakken de fiets.'],
  ['kalm', 'Het park is vandaag heerlijk rustig.'], ['droog, schouderophalend', 'Het is hier altijd gezellig, hoor.'],
];

export function maakJobs() {
  const jobs = [];
  const mk = (file, cast, tag, text, accent) => ({
    file, speaker: cast.speaker, text, say: text, tag, voice: cast.voice, lang: 'own',
    style: styleOf(cast.who, tag, accent), kosten_usd: +kostenVan(text).toFixed(5),
  });
  for (const [sleutel, [tag, tekst]] of Object.entries(POLITIE)) {
    EXTRA_AGENTEN.forEach((c, i) => jobs.push(mk(`police/${sleutel}_v${i + 2}.ogg`, c, tag, tekst, STANDAARD)));
  }
  STRAAT.forEach(([tag, tekst], i) => {
    CLIP_CAST.npc.forEach((c, v) => jobs.push(mk(`npc/phrase_${10 + i}_v${v}.ogg`, { ...c, who: c.who.replace('Groningse', 'Nederlandse') }, tag, tekst, STANDAARD)));
  });
  return jobs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const jobs = maakJobs();
  const totaal = jobs.reduce((n, j) => n + j.kosten_usd, 0);
  if (process.argv.includes('--check')) {
    const nu = fs.existsSync(UIT) ? fs.readFileSync(UIT, 'utf8') : '';
    if (nu !== JSON.stringify(jobs, null, 1) + '\n') { console.error('tts_v077_rest.json is niet actueel: draai node scripts/tts_v077_rest_maak.mjs'); process.exit(1); }
  } else fs.writeFileSync(UIT, JSON.stringify(jobs, null, 1) + '\n');
  console.log(`${jobs.length} opdrachten, ca. $${totaal.toFixed(3)} (budget $${BUDGET_USD})`);
}

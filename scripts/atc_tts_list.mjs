// Makes the recording list of the air traffic control lines (game/js/atcdata.js) for the coordinator's TTS round:
//   scripts/tts_atc_nieuw_29_11.json        input for scripts/tts_opnameronde.mjs (same shape as tts_radio_nieuw_29_11.json)
//   docs/verhaal/TTS-NIEUW-29-11-atc.md     the same list for people (id, speaker, text, tone, duration)
//   node scripts/atc_tts_list.mjs           write both files
//   node scripts/atc_tts_list.mjs --check   exit 1 when the files differ from the data (used by scripts/atc_test.mjs)
// Nothing is recorded here and the key is never read: the coordinator runs the recording round.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ATC_LINES, ATC_SPEAKERS } from '../game/js/atcdata.js';
import { speakSeconds } from '../game/js/radioflow.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const voiceOf = new Map(ATC_SPEAKERS.map((s) => [s.speaker, s]));
const ACCENT = 'spoken in standard Dutch, clear, without a regional accent, over an aviation radio';

export function buildJson() {
  return ATC_LINES.map((l) => {
    const v = voiceOf.get(l.speaker);
    return {
      file: `atc/${l.id}.mp3`, speaker: l.speaker, cast: 'atc-toren', text: l.text, tag: l.tone, voice: v.voice, who: v.who, lang: 'nl',
      style: `${ACCENT}; ${v.who}. Tone: ${l.tone}.`, id: l.id, prio: l.prio === 'emergency' ? 1 : 2,
    };
  });
}

export function buildMarkdown() {
  const total = ATC_LINES.reduce((a, l) => a + speakSeconds(l.text), 0);
  const md = [];
  md.push('# Nieuwe luchtverkeersleiding-regels voor stem (29-11): de toren en de verkeersinformatie', '');
  md.push('Door de bouw genoteerd, niet ingesproken: er is geen audio gegenereerd. De regels staan in `game/js/atcdata.js`; de planner is `game/js/atcflow.js`, de koppeling met het spel `game/js/atc.js`, de test `scripts/atc_test.mjs`. Zonder opname toont het spel de regel als ondertitel met een korte radiopiep: nooit stilte of een fout.', '');
  md.push('**Invoer voor de coördinator:** `scripts/tts_atc_nieuw_29_11.json` (zelfde vorm als `scripts/tts_radio_nieuw_29_11.json`: file, speaker, cast, text, tag, voice, who, lang, style; plus `id` en `prio`). De bank zoekt een regel op `speaker|text`: neem de regel op onder precies de spreker en de tekst hieronder. Pas de tekst NIET aan na de opname. Taal: standaard Nederlands (`lang: nl`), geen Gronings; de stijlregel vraagt om een lichte radioklank (geen aparte ruisbestanden: het spel legt geen filter over deze regels).', '');
  md.push('Opnemen doet de coördinator met `node scripts/tts_opnameronde.mjs`. Regenereren van deze lijst: `node scripts/atc_tts_list.mjs`.', '');
  md.push('## Stemmen (voorstel, nog geen opname)', '', '| Spreker | Voorgestelde stem | Rol | Opmerking |', '|---|---|---|---|');
  md.push('| Verkeersleider Wessel | Charon | Groningen Toren (Eelde), het UMCG-dek, ballonjacht | rustig, droog, mannelijk; Charon wordt al door andere rollen gebruikt, onderscheid door de radiostijl |');
  md.push('| Verkeersleidster Marit | Sulafat | Groningen Informatie (onderweg), de grasstrips, Lauwersoog, Eemshaven, de ballon | warm en helder, vrouwelijk; Sulafat wordt al gedeeld |', '');
  md.push(`Totaal: ${ATC_LINES.length} regels, geschat ${Math.round(total / 60)} minuten audio (${(total / ATC_LINES.length).toFixed(1)} s gemiddeld; schatting 2,4 woorden per seconde). Prioriteit 1: de noodmeldingen (te laag, overtrek, te snel, onweer), prioriteit 2: de rest.`, '');
  md.push('## Regels', '', '| Id | Spreker | Tekst | Toon | Duur (s) | Prio |', '|---|---|---|---|---|---|');
  for (const l of ATC_LINES) md.push(`| ${l.id} | ${l.speaker} | ${l.text} | ${l.tone} | ${speakSeconds(l.text)} | ${l.prio === 'emergency' ? 1 : 2} |`);
  return md.join('\n') + '\n';
}

const JSON_PATH = path.join(ROOT, 'scripts', 'tts_atc_nieuw_29_11.json');
const MD_PATH = path.join(ROOT, 'docs', 'verhaal', 'TTS-NIEUW-29-11-atc.md');
const jsonText = () => JSON.stringify(buildJson(), null, 1) + '\n';

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const same = (p, t) => fs.existsSync(p) && fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') === t;
    const ok = same(JSON_PATH, jsonText()) && same(MD_PATH, buildMarkdown());
    console.log(ok ? 'atc_tts_list: de lijst klopt met de data' : 'atc_tts_list: de lijst loopt achter, draai node scripts/atc_tts_list.mjs');
    process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(JSON_PATH, jsonText());
  fs.writeFileSync(MD_PATH, buildMarkdown());
  console.log(`atc_tts_list: ${ATC_LINES.length} regels geschreven`);
}

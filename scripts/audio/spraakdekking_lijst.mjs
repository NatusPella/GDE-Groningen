// Schrijft de lijst 'nog in te spreken' uit de spraakdekking-audit:
//   docs/verhaal/TTS-ONTBREKEND-29-11.md   voor mensen
//   scripts/tts_ontbreekt.json             voor de coordinator (zelfde velden als een tts_lines.json-taak:
//                                          id, speaker, voice, text, tag, manifest, prio, durS, costUsd)
// Opnemen doet dit script niet (geen sleutel, geen netwerk).
//   node scripts/audio/spraakdekking_lijst.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { REPO } from '../voicelines_collect.mjs';
import { buildRegistry } from './spraakdekking.mjs';
import { DUO } from '../tts_cast.mjs';

const rows = buildRegistry().filter((r) => r.status === 'ontbreekt');
// Tooncodes uit de dossiers: de tag van de regel zelf (banterlines) of de pool van de spreker (tts_lines_list.mjs)
const POOL = {
  Tammo: ['droog, laconiek', 'sarcastisch, zuchtend', 'deadpan, licht verbaasd', 'mompelend, stiekem trots', 'droog, met een stille grijns'],
  Anita: ['lacherig, ad rem', 'plagend, zelfverzekerd', 'enthousiast, snel', 'ongeduldig, bazig', 'warm, grinnikend'],
};
const BANTER_TAG = { sad: 'verdrietig, zacht', determined: 'vastberaden, rustig', proud: 'trots, warm', dry: 'droog, laconiek', puzzled: 'verward, vragend', 'surprised, touched': 'verrast, ontroerd' };
const JS = path.join(REPO, 'game', 'js');
const tagOf = (r, i) => {
  if (r.file.endsWith('banterlines.js')) {
    const s = fs.readFileSync(path.join(JS, 'banterlines.js'), 'utf8');
    const at = s.indexOf(JSON.stringify(r.text).slice(1, -1)) >= 0 ? s.indexOf(r.text) : s.indexOf(r.text.replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
    const m = at >= 0 ? /,\s*'([^']+)'\s*\]/.exec(s.slice(at, at + r.text.length + 40)) : null;
    if (m && BANTER_TAG[m[1]]) return BANTER_TAG[m[1]];
  }
  const p = POOL[r.speaker] || ['neutraal'];
  return p[i % p.length];
};
// prio: 1 eerste uur (M01 tot en met M03 en de opening), 2 Jelle-missies, 3 Rikus en radio, 4 rest
const prioOf = (r) => (/careerbeats/.test(r.file) ? 4 : /banterlines/.test(r.file) ? 4 : 4);
const durOf = (t) => Math.round((t.split(/\s+/).length / 2.6 + 0.6) * 10) / 10; // ca. 2,6 woorden per seconde, plus een korte staart
const COST_PER_S = 0.00015; // OPNAMERONDE-735.md: ca. 197 s audio kostte ca. $0,03

const out = rows.map((r, i) => ({
  id: 'sd-' + crypto.createHash('sha1').update(r.speaker + '|' + r.text).digest('hex').slice(0, 8),
  speaker: r.speaker, voice: DUO[r.speaker] ? DUO[r.speaker].voice : null, text: r.text, tag: tagOf(r, i), manifest: 'lines', prio: prioOf(r),
  source: r.file, context: r.context, durS: durOf(r.text),
}));
out.sort((a, b) => a.prio - b.prio || a.source.localeCompare(b.source));
const secs = out.reduce((a, x) => a + x.durS, 0);
const cost = Math.round(secs * COST_PER_S * 100) / 100;
fs.writeFileSync(path.join(REPO, 'scripts', 'tts_ontbreekt.json'), JSON.stringify({ note: 'Gegenereerd door scripts/audio/spraakdekking_lijst.mjs (29-11). Taken in de vorm van tts_lines.json; de coordinator voert de ronde uit.', secs: Math.round(secs), costUsd: cost, jobs: out }, null, 1) + '\n');

const md = [];
md.push('# TTS: nog in te spreken (29-11)', '');
md.push('Uit de spraakdekking-audit (`node scripts/audio/spraakdekking.mjs`, regressietest `spraakdekking_test.mjs`). Niet ingesproken: de coordinator voert de ronde uit. JSON-versie: `scripts/tts_ontbreekt.json` (taken met `speaker`, `voice`, `text`, `tag`, `manifest: lines`).', '');
md.push(`Totaal: **${out.length} regels**, ca. **${Math.round(secs)} seconden** audio, schatting **$${cost}** (ca. $0,00015 per seconde, afgeleid van de meting in \`docs/verhaal/OPNAMERONDE-735.md\`; ruwe schatting). Tessa spreekt Nederlands onder de stemnaam Anita; Tammo spreekt Gronings met standaard Nederlandse tekst zoals de bestaande clips.`, '');
md.push('Prioriteit: 1 eerste uur, 2 Jelle-missies, 3 Rikus en radio, 4 rest. De prioriteiten 1 tot en met 3 zijn leeg: alle regels van het verhaal (script.json) en van Rikus, Jelle, Berend, Oma, Sjabbe en Beppe hebben een opname; zie de uitleg in het eindrapport en `docs/verhaal/TTS-DEKKING-29-11.md`.', '');
md.push('| id | spreker | toon | ca. s | prio | bron | tekst |', '|---|---|---|---|---|---|---|');
for (const x of out) md.push(`| ${x.id} | ${x.speaker} | ${x.tag} | ${x.durS} | ${x.prio} | ${x.source.replace('game/js/', '')} ${x.context} | ${x.text.replace(/\|/g, '/')} |`);
fs.writeFileSync(path.join(REPO, 'docs', 'verhaal', 'TTS-ONTBREKEND-29-11.md'), md.join('\n') + '\n');
console.log(`${out.length} regels, ${Math.round(secs)} s, $${cost}`);

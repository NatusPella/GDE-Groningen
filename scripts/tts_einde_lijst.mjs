// #1508: de TTS-opdrachten voor de 56 nieuwe regels van het slot en de epiloog (canon 11-12, G43).
// Bron: de tabellen in docs/verhaal/TTS-NIEUW-11-12-einde.md; de opdrachten (stem, stijl, bestandsnaam) komen uit
// scripts/tts_lines.json, dus draai eerst `node scripts/tts_lines_list.mjs`. Dit script roept geen TTS aan, leest
// geen sleutel en schrijft alleen scripts/tts_einde_1508.json (de lijst voor de coordinator).
// Tammo spreekt in deze regels gewoon Nederlands (canon 11-12; geen Gronings, zie #1510): zijn opdrachten krijgen
// hier een standaard-Nederlandse stijl en lang 'own'. De andere sprekers houden hun eigen stem en stijl.
//   node scripts/tts_lines_list.mjs && node scripts/tts_einde_lijst.mjs
//   python3 scripts/tts_lines.py --jobs scripts/tts_einde_1508.json --dry-run     (wat kost het, wat is al klaar)
//   python3 scripts/tts_lines.py --jobs scripts/tts_einde_1508.json --budget 1     (de echte ronde, coordinator)
//   node scripts/tts_einde_lijst.mjs --check     faalt als de lijst niet precies de 56 regels van het document bevat
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUO, styleOf } from './tts_cast.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC = path.join(REPO, 'docs', 'verhaal', 'TTS-NIEUW-11-12-einde.md');
const JOBS = path.join(REPO, 'scripts', 'tts_lines.json');
const OUT = path.join(REPO, 'scripts', 'tts_einde_1508.json');
const NL_ACCENT = 'spoken in standard Dutch, clear, dry and plain, without a regional accent';
const SPEAKER_ALIAS = { Tessa: 'Anita' };   // de stem van Tessa heet in tts_cast Anita

// Het document: "## Naam (n)" gevolgd door tabelrijen "| scene | regel |".
export function parseDoc(md) {
  const rows = [];
  let speaker = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^## (.+?) \((\d+)\)\s*$/);
    if (h) { speaker = h[1]; continue; }
    const r = line.match(/^\| ([^|]+?) \| (.+) \|$/);
    if (r && speaker && r[1] !== 'Scène' && !/^-+$/.test(r[1])) rows.push({ speaker, scene: r[1], text: r[2] });
  }
  return rows;
}

export function build(md, jobs) {
  const rows = parseDoc(md);
  const out = [], missing = [];
  for (const r of rows) {
    const cast = SPEAKER_ALIAS[r.speaker] || r.speaker;
    const job = jobs.find((j) => j.text === r.text && (j.speaker === cast || j.speaker === r.speaker));
    if (!job) { missing.push(r); continue; }
    const j = { ...job, area: r.scene };
    if (j.speaker === 'Tammo') {
      j.lang = 'own';
      j.style = styleOf(DUO.Tammo.who, j.tag, NL_ACCENT);
    }
    out.push(j);
  }
  return { rows, out, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { rows, out, missing } = build(fs.readFileSync(DOC, 'utf8'), JSON.parse(fs.readFileSync(JOBS, 'utf8')));
  const perSpeaker = {};
  for (const j of out) { const p = perSpeaker[j.speaker] || (perSpeaker[j.speaker] = { n: 0, tekens: 0 }); p.n++; p.tekens += j.text.length; }
  const tekens = out.reduce((a, j) => a + j.text.length, 0);
  if (!process.argv.includes('--check')) fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`${rows.length} regels in het document, ${out.length} opdrachten${process.argv.includes('--check') ? '' : ` -> scripts/tts_einde_1508.json`}, ${tekens} tekens, ca. ${Math.round(tekens / 14 + out.length * 0.6)} s spraak`);
  for (const [s, p] of Object.entries(perSpeaker)) console.log(`  ${s}: ${p.n} regels, ${p.tekens} tekens`);
  if (missing.length) { console.log(`ONTBREEKT in tts_lines.json (draai eerst tts_lines_list.mjs): ${missing.length}`); missing.forEach((m) => console.log(`  ${m.speaker}: ${m.text}`)); }
  process.exit(missing.length || out.length !== 56 ? 1 : 0);
}

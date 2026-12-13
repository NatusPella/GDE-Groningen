// #1388: TTS-rondes per fase met een poort. Knipt de opdrachten van scripts/tts_lines.json (maak die eerst met
// `node scripts/tts_lines_list.mjs`) in rondes van ten hoogste 600 regels, per fase van het bouwplan
// (docs/verhaal/bijbel-28-11/03-wereld-en-bouwplan.md 4.4 en 5.2), en schrijft ze naar scripts/tts_rondes/ronde-NN.json
// (te geven aan `python3 scripts/tts_lines.py --jobs <bestand>`), met per ronde: aantal regels, tekens, geschatte spraak,
// geschatte kosten en welke dialecten (Gronings, Fries) een nalezing nodig hebben. Geen TTS, geen netwerk, geen sleutel.
//   node scripts/tts_rondes.mjs                 maakt de rondes en toont het overzicht
//   node scripts/tts_rondes.mjs --gate=<n>      de poort voor ronde n: faalt tenzij (1) het tekstakkoord voor die ronde in
//                                               scripts/tts_rondes/akkoord.json staat, (2) voice_coverage groen is en
//                                               (3) de opnamelijst niet achterloopt; toont dan het opnamecommando
//   node scripts/tts_rondes.mjs --akkoord=<n>   legt het tekstakkoord voor ronde n vast (door de coordinator na nalezing)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(REPO, 'scripts', 'tts_rondes');
const JOBS = path.join(REPO, 'scripts', 'tts_lines.json');
const AKKOORD = path.join(DIR, 'akkoord.json');
export const MAX_RONDE = 600, MIN_RONDE = 300;
const TEKENS_PER_S = 14, PRIJS_PER_S = 0.00015;   // dezelfde schatting als tts_lines.py --dry-run (ca. $0,47 voor 3110 s)

// De fase waar een opdracht bij hoort: het scene-id (M = missie, h = hoofdstuk, F = slot, B = Beppe, ...) of de groepsnaam.
export function faseVan(job) {
  const a = String(job.area || '');
  if (job.out === 'hints' || /^Hints|^HUD-kaarten/.test(a)) return '7 Hints en HUD';
  if (/^F\d/.test(a) || /^Na het verhaal|^h1[3-6]/.test(a)) return '5 Het slot';
  if (/^M\d|^Missie|^Keuzegesprekken/.test(a)) return '4 Hoofdverhaal en missies';
  if (/^h\d/.test(a) || /^Terugkeer|^Carrière|^[A-Z]\d/.test(a)) return '3 Loopbanen en hoofdstukken';
  if (/^Rondvaart|^Duivenmodus|^Ommeland|^Wereld|^Intro/.test(a)) return '2 Bijbanen en wereld';
  return '6 Overig';
}

// De nalezing: Gronings of Fries in de stijl van de opdracht.
export const dialectVan = (job) => (/Gronings|Grunnegs/.test(job.style || '') ? 'Gronings' : /Frisian|Frysk/.test(job.style || '') ? 'Fries' : null);

export function maakRondes(jobs, max = MAX_RONDE, min = MIN_RONDE) {
  const perFase = new Map();
  for (const j of jobs) { const f = faseVan(j); (perFase.get(f) || perFase.set(f, []).get(f)).push(j); }
  const rondes = [];
  let open = null;
  for (const [fase, lijst] of [...perFase].sort((a, b) => a[0].localeCompare(b[0]))) {
    for (let i = 0; i < lijst.length; i += max) {
      const stuk = lijst.slice(i, i + max);
      // een kleine ronde schuift bij de vorige als die ruimte heeft (rondes van 300 tot 600 regels)
      if (stuk.length < min && open && open.jobs.length + stuk.length <= max) { open.jobs.push(...stuk); open.fases.add(fase); continue; }
      open = { fases: new Set([fase]), jobs: [...stuk] };
      rondes.push(open);
    }
  }
  return rondes.map((r, n) => {
    const tekens = r.jobs.reduce((a, j) => a + j.text.length, 0);
    const spraak = r.jobs.length * 0.6 + tekens / TEKENS_PER_S;
    const dialect = {};
    for (const j of r.jobs) { const d = dialectVan(j); if (d) dialect[d] = (dialect[d] || 0) + 1; }
    return { nr: n + 1, fases: [...r.fases], regels: r.jobs.length, tekens, spraakSeconden: Math.round(spraak), kosten: +(spraak * PRIJS_PER_S).toFixed(2), dialect, jobs: r.jobs };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
  const rondes = maakRondes(JSON.parse(fs.readFileSync(JOBS, 'utf8')));
  fs.mkdirSync(DIR, { recursive: true });
  const akk = fs.existsSync(AKKOORD) ? JSON.parse(fs.readFileSync(AKKOORD, 'utf8')) : {};
  if (arg('akkoord')) { akk[arg('akkoord')] = new Date().toISOString().slice(0, 10); fs.writeFileSync(AKKOORD, JSON.stringify(akk, null, 1) + '\n'); console.log(`tekstakkoord voor ronde ${arg('akkoord')} vastgelegd`); process.exit(0); }
  if (arg('gate')) {
    const r = rondes.find((x) => String(x.nr) === arg('gate'));
    if (!r) { console.log(`ronde ${arg('gate')} bestaat niet (${rondes.length} rondes)`); process.exit(1); }
    const fouten = [];
    if (!akk[r.nr]) fouten.push('geen tekstakkoord (node scripts/tts_rondes.mjs --akkoord=' + r.nr + ' na nalezing, ook van het dialect: ' + JSON.stringify(r.dialect) + ')');
    const cov = spawnSync(process.execPath, ['scripts/voice_coverage.mjs', '--quiet'], { cwd: REPO, encoding: 'utf8' });
    if (cov.status !== 0) fouten.push('voice_coverage is niet groen');
    const lijst = spawnSync(process.execPath, ['scripts/tts_opnamelijst.mjs', '--check'], { cwd: REPO, encoding: 'utf8' });
    if (lijst.status !== 0) fouten.push('de opnamelijst loopt achter (node scripts/tts_opnamelijst.mjs)');
    if (fouten.length) { console.log('POORT DICHT voor ronde ' + r.nr + ':\n  ' + fouten.join('\n  ')); process.exit(1); }
    console.log(`poort open voor ronde ${r.nr}: python3 scripts/tts_lines.py --jobs scripts/tts_rondes/ronde-${String(r.nr).padStart(2, '0')}.json --budget ${Math.max(1, Math.ceil(r.kosten * 2))}`);
    process.exit(0);
  }
  for (const f of fs.readdirSync(DIR)) if (/^ronde-\d+\.json$/.test(f)) fs.unlinkSync(path.join(DIR, f));
  let md = '# TTS-rondes per fase (#1388)\n\nGemaakt door `node scripts/tts_rondes.mjs` uit `scripts/tts_lines.json`. Kosten zijn een schatting (dezelfde als `tts_lines.py --dry-run`).\n\n| Ronde | Fase | Regels | Tekens | Spraak (s) | Kosten ($) | Nalezing |\n|---|---|---|---|---|---|---|\n';
  let totaal = 0;
  for (const r of rondes) {
    fs.writeFileSync(path.join(DIR, `ronde-${String(r.nr).padStart(2, '0')}.json`), JSON.stringify(r.jobs, null, 1) + '\n');
    totaal += r.kosten;
    const dial = Object.entries(r.dialect).map(([d, n]) => `${d} ${n}`).join(', ') || '-';
    md += `| ${r.nr} | ${r.fases.join(' + ')} | ${r.regels} | ${r.tekens} | ${r.spraakSeconden} | ${r.kosten} | ${dial} |\n`;
    console.log(`ronde ${r.nr}: ${r.fases.join(' + ')}: ${r.regels} regels, ${r.tekens} tekens, ca. ${r.spraakSeconden} s, ca. $${r.kosten}, dialect ${dial}`);
  }
  md += `\nTotaal: ${rondes.reduce((a, r) => a + r.regels, 0)} regels, ca. $${totaal.toFixed(2)}. Poort per ronde: \`node scripts/tts_rondes.mjs --gate=<n>\`.\n`;
  fs.writeFileSync(path.join(DIR, 'OVERZICHT.md'), md);
}

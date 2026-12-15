// Welke inspreeklijsten (scripts/tts_jobs_*.json en de lijsten met een `key`) wachten nog op de TTS-ronde? (#1388, #1650, #1510)
// Alleen lezen: geen netwerk, geen sleutel, geen opname. Een regel wacht als zijn sleutel niet in het manifest van zijn bank staat
// (game/audio/voicelines/<out>/manifest.json). Kosten zijn de schatting van tts_rondes.mjs (14 tekens per seconde, $0,00015 per seconde).
//   node scripts/tts_wachtrij.mjs            tabel per lijst
//   node scripts/tts_wachtrij.mjs --json     als json
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEKENS_PER_S = 14, PRIJS_PER_S = 0.00015;
const manifesten = new Map();
function manifest(bank) {
  if (!manifesten.has(bank)) {
    const f = path.join(ROOT, 'game', 'audio', 'voicelines', bank, 'manifest.json');
    manifesten.set(bank, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
  }
  return manifesten.get(bank);
}

export function wachtrij(dir = path.join(ROOT, 'scripts')) {
  const lijsten = [];
  for (const f of readdirSync(dir).filter((n) => /^tts_.*\.json$/.test(n)).sort()) {
    let jobs;
    try { jobs = JSON.parse(readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; }
    if (!Array.isArray(jobs) || !jobs.length || !jobs.every((j) => j && typeof j.key === 'string' && typeof j.text === 'string')) continue;
    const wacht = jobs.filter((j) => !(j.key in manifest(j.out || 'lines')));
    const tekens = wacht.reduce((n, j) => n + (j.say || j.text).length, 0);
    const seconden = wacht.length * 0.6 + tekens / TEKENS_PER_S;
    lijsten.push({ bestand: f, regels: jobs.length, wachtend: wacht.length, tekens, seconden: Math.round(seconden), kosten: +(seconden * PRIJS_PER_S).toFixed(3) });
  }
  return lijsten;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const l = wachtrij();
  if (process.argv.includes('--json')) console.log(JSON.stringify(l, null, 1));
  else {
    const w = Math.max(...l.map((x) => x.bestand.length));
    for (const x of l) console.log(`${x.bestand.padEnd(w)}  ${String(x.wachtend).padStart(5)} / ${String(x.regels).padEnd(5)} wachten  ${String(x.tekens).padStart(6)} tekens  ca. $${x.kosten.toFixed(2)}`);
    const t = l.reduce((a, x) => ({ n: a.n + x.wachtend, k: a.k + x.kosten }), { n: 0, k: 0 });
    console.log(`totaal: ${t.n} regels wachten, ca. $${t.k.toFixed(2)}`);
  }
}

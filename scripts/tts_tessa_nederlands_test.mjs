// Tessa (intern Anita) spreekt standaard Nederlands (#134, verhaal.md). Oude opnames in het
// Gronings staan in de tts-logs; elke daarvan moet in de herinspreeklijst staan (lang own).
// Zodra een opname opnieuw is gemaakt, is de log 'own' en blijft de test groen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(REPO, 'game', 'audio', 'voicelines');
const jobsFile = path.join(REPO, 'scripts', 'tts_jobs_golf8-besluiten-tekst.json');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FOUT: ' + m); } };
ok(fs.existsSync(jobsFile), 'tts_jobs_golf8-besluiten-tekst.json ontbreekt');
const jobs = fs.existsSync(jobsFile) ? JSON.parse(fs.readFileSync(jobsFile, 'utf8')) : [];
const have = new Set(jobs.map((j) => j.out + '|' + j.key));
for (const j of jobs) {
  ok(j.speaker === 'Anita' && j.lang === 'own', `job ${j.key} is geen Nederlandse Tessa-regel`);
  ok(!/Gronings dialect/.test(j.style), `job ${j.key} heeft een Groningse stijl`);
}
let stale = 0;
for (const dir of fs.readdirSync(VL)) {
  const lp = path.join(VL, dir, 'tts.json'), mp = path.join(VL, dir, 'manifest.json');
  if (!fs.existsSync(lp)) continue;
  const log = JSON.parse(fs.readFileSync(lp, 'utf8'));
  const man = fs.existsSync(mp) ? JSON.parse(fs.readFileSync(mp, 'utf8')) : {};
  for (const [k, v] of Object.entries(log)) {
    if (!k.startsWith('Anita|') || !man[k]) continue;
    for (const e of Array.isArray(v) ? v : [v]) {
      if (e.lang !== 'gro' || e.input === k.slice(6)) continue;
      if (!String(man[k].src).endsWith(String(e.src).split('/').pop())) continue;
      stale++;
      ok(have.has(dir + '|' + k), `Groningse Tessa-opname zonder herinspreekjob: ${dir} ${k}`);
    }
  }
}
console.log(`${jobs.length} jobs, ${stale} Groningse opnames nog te vervangen`);
if (fail) process.exit(1);
console.log('tts_tessa_nederlands_test OK');

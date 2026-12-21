// #1043: de TTS-lijst voor de radiopoelen klopt met het voorstel, past de richtlijn en staat in de game.
import { readFileSync } from 'node:fs';
const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const bron = JSON.parse(lees('../docs/radio-nieuwe-regels.json'));
const jobs = JSON.parse(lees('./tts_jobs_golf7-wens-8.json'));
const game = lees('../game/js/funlines.js') + lees('../game/js/flavourlines.js');
let fout = 0; const ok = (c, m) => { if (!c) { fout++; console.log('FOUT', m); } };
const regels = bron.pools.flatMap((p) => p.nieuw.map((r) => (Array.isArray(r) ? r[1] : r)));
ok(jobs.length === regels.length && jobs.length === 21, `21 jobs (${jobs.length})`);
ok(new Set(jobs.map((j) => j.file)).size === jobs.length, 'unieke bestandsnamen');
for (const j of jobs) {
  ok(regels.includes(j.text), 'job zonder bron: ' + j.text);
  ok(j.text.split(/\s+/).length <= 14, 'langer dan 14 woorden: ' + j.text);
  ok(!/de Grunn/i.test(j.text), 'de Grunn: ' + j.text);
  ok(game.includes(j.text) || game.includes(j.text.replace(/'/g, "\\'")), 'ingesproken maar niet in de game: ' + j.text);
  ok(j.voice && j.style && j.file.endsWith('.mp3'), 'veld ontbreekt: ' + j.key);
}
console.log(fout ? `radio_ttsjobs_test: ${fout} fout(en)` : 'radio_ttsjobs_test: ok');
process.exit(fout ? 1 : 0);

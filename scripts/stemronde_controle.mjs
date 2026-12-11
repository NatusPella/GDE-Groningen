// Technische controle van een stemronde (28-11): per opgenomen clip de duur, de tekens per seconde,
// de piek en het gemiddelde volume. Er wordt niets beluisterd: alleen gemeten. Een clip is verdacht
// als hij te kort of te lang is voor zijn tekst (afgekapt of leeg), te zacht of te hard is, of clipt.
//   node scripts/stemronde_controle.mjs --jobs=<bestand met jobs> [--uit=<json>]
// De jobs hebben de vorm van scripts/tts_lines.json (key, out, file, text, speaker, lang).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Strip tags repeatedly until stable so nested fragments cannot survive.
function stripTagsStable(s, rep = '') { let o = String(s); let p; do { p = o; o = o.replace(/<[^>]*>/g, rep); } while (o !== p); return o; }


const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const jobs = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('jobs', 'scripts/tts_lines.json')), 'utf8'));

const meet = (p) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const e = r.stderr || '';
  const dur = /Duration: (\d+):(\d+):([\d.]+)/.exec(e);
  const mean = /mean_volume: (-?[\d.]+) dB/.exec(e), max = /max_volume: (-?[\d.]+) dB/.exec(e);
  return { dur: dur ? +dur[1] * 3600 + +dur[2] * 60 + +dur[3] : NaN, mean: mean ? +mean[1] : NaN, max: max ? +max[1] : NaN };
};

const rijen = [];
let ontbreekt = 0;
for (const j of jobs) {
  const p = path.join(VL, j.out, j.file);
  if (!fs.existsSync(p)) { ontbreekt++; continue; }
  const m = meet(p);
  const tekens = stripTagsStable(j.text || '').length;
  const cps = tekens / m.dur;
  const flags = [];
  if (!(m.dur > 0.3)) flags.push('leeg');
  // een lange regel in een erg korte clip is afgekapt; een korte regel in een lange clip is gevuld met stilte of gebrabbel
  if (tekens >= 15 && cps > 24) flags.push('te kort voor de tekst (afgekapt?)');
  if (tekens >= 15 && cps < 7) flags.push('te lang voor de tekst');
  if (m.dur > 14) flags.push('langer dan 14 s');
  if (m.max > -0.2) flags.push('piek tegen volle schaal');
  if (m.mean < -30) flags.push('zacht');
  if (m.mean > -12) flags.push('hard');
  rijen.push({ speaker: j.speaker, area: j.area, lang: j.lang, tekens, dur: +m.dur.toFixed(2), cps: +cps.toFixed(1), mean: m.mean, max: m.max, flags, file: `${j.out}/${j.file}`, text: j.text });
}
const verdacht = rijen.filter((r) => r.flags.length);
const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`${rijen.length} clips gemeten (${ontbreekt} nog niet opgenomen), ${verdacht.length} verdacht`);
if (rijen.length) console.log(`mediaan: ${med(rijen.map((r) => r.cps))} tekens/s, ${med(rijen.map((r) => r.mean))} dB gemiddeld, ${med(rijen.map((r) => r.dur))} s`);
for (const r of verdacht) console.log(`VERDACHT ${r.speaker} ${r.area} ${r.dur}s ${r.cps} cps ${r.mean}dB: ${r.flags.join(', ')} :: ${r.text}`);
if (arg('uit', '')) fs.writeFileSync(path.resolve(ROOT, arg('uit', '')), JSON.stringify(rijen, null, 1));

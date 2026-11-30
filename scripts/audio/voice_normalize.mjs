// Loudness repair for new TTS clips, without re-recording: applies one gain per clip so that it lands on -18 LUFS, never above -1.5 dBTP.
// Input is the measure.json of voice_measure.mjs (loudness and true peak of every new clip).
//   node scripts/audio/voice_normalize.mjs <dir> [--apply] [--max-gain=8]
// Without --apply it only writes normalize_plan.json. With --apply the mp3 is re-encoded in place (mono, 24 kHz, 48 kbit/s, like the TTS post chain)
// The plan (normalize_plan.json) lists the applied gain per clip; tts.json is not touched (its notation would change).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const dir = process.argv[2];
const APPLY = process.argv.includes('--apply');
const MAXG = +((process.argv.find((a) => a.startsWith('--max-gain=')) || '--max-gain=8').slice(11));
const TARGET = -18, PEAK = -1.5, TOL = 2.5;

const all = JSON.parse(fs.readFileSync(path.join(dir, 'measure.json'), 'utf8'));
const plan = [];
for (const x of all) {
  if (x.set !== 'new' || x.error || x.lufs == null || x.tp == null || x.dur < 1.5) continue;
  if (x.bank === 'test') continue;
  const off = Math.abs(x.lufs - TARGET) > TOL, hot = x.tp > -1;
  if (!off && !hot) continue;
  let g = Math.max(-MAXG, Math.min(MAXG, TARGET - x.lufs));
  g = Math.min(g, PEAK - x.tp);
  if (Math.abs(g) < 0.3) continue;
  plan.push({ bank: x.bank, key: x.key, src: x.src, file: x.file, lufs: x.lufs, tp: x.tp, gain: +g.toFixed(1) });
}
console.log(`plan: ${plan.length} clips (omhoog ${plan.filter((p) => p.gain > 0).length}, omlaag ${plan.filter((p) => p.gain < 0).length})`);
fs.writeFileSync(path.join(dir, 'normalize_plan.json'), JSON.stringify(plan, null, 1));
if (!APPLY) process.exit(0);

const run = (args) => new Promise((res) => { const c = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; c.stderr.on('data', (d) => { e += d; }); c.on('close', (code) => res({ code, e })); });
let i = 0, done = 0, fail = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < plan.length) {
    const p = plan[i++];
    const tmp = p.file + '.norm.mp3';
    const r = await run(['-v', 'error', '-y', '-i', p.file, '-af', `volume=${p.gain}dB,alimiter=limit=0.84:level=disabled:attack=1:release=20`, '-ac', '1', '-ar', '24000', '-b:a', '48k', '-f', 'mp3', tmp]);
    if (r.code !== 0 || !fs.existsSync(tmp) || fs.statSync(tmp).size < 500) { fail++; try { fs.unlinkSync(tmp); } catch {} console.error('MISLUKT ' + p.src); continue; }
    fs.renameSync(tmp, p.file);
    if (++done % 100 === 0) console.error(done + '/' + plan.length);
  }
}));
console.log(`klaar: ${done} genormaliseerd, ${fail} mislukt`);

// Meting van het geluid van het eerste halfuur (29-11): per gesproken regel van C00.1 tot en met h3-bert
// het manifest-item, de echte duur, de luidheid (LUFS), de piek, stilte voor en na en of de clip abrupt begint of eindigt.
// Er wordt niets beluisterd: alleen gemeten met ffmpeg.
//   node scripts/audio_halfuur_meting.mjs [--uit=.scr/polish-geluid/meting.json] [--tot=h3-bert]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const uit = path.resolve(ROOT, arg('uit', '.scr/polish-geluid/meting.json'));
const tot = arg('tot', 'h3-bert');

const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/storydata/script.json'), 'utf8'));
const banks = {};
for (const b of ['lines', 'story', 'banter']) banks[b] = JSON.parse(fs.readFileSync(path.join(VL, b, 'manifest.json'), 'utf8'));
const eind = script.scenes.findIndex((s) => s.id === tot);
const scenes = script.scenes.slice(0, eind + 1);

// welke clips zijn nieuw sinds de stemronde van 28-11 (git: toegevoegd vanaf 28-11)
let nieuw = new Set();
try {
  const o = execFileSync('git', ['log', '--since=2026-11-28', '--diff-filter=A', '--name-only', '--format=', '--', 'game/audio/voicelines'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  nieuw = new Set(o.split('\n').filter(Boolean));
} catch { /* geen git */ }

const ff = (args) => new Promise((res) => {
  const p = spawn('ffmpeg', ['-hide_banner', '-nostats', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  let e = ''; p.stderr.on('data', (d) => { e += d; }); p.on('close', () => res(e));
});
const ffRaw = (args) => new Promise((res) => {
  const p = spawn('ffmpeg', ['-hide_banner', '-nostats', '-loglevel', 'error', ...args], { stdio: ['ignore', 'pipe', 'ignore'] });
  const c = []; p.stdout.on('data', (d) => c.push(d)); p.on('close', () => res(Buffer.concat(c)));
});
const num = (re, s) => { const m = re.exec(s); return m ? +m[1] : NaN; };

async function meet(p) {
  const e = await ff(['-i', p, '-af', 'volumedetect,ebur128=peak=true', '-f', 'null', '-']);
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(e);
  const dur = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : NaN;
    const sum = e.slice(e.lastIndexOf('Summary:'));
  // PCM-analyse: begin en eind van het hoorbare deel (drempel -50 dB), niveau van de eerste en laatste 15 ms daarvan,
  // en stiltegaten midden in de clip (meer dan 0,7 s: een TTS-haper)
  const raw = await ffRaw(['-i', p, '-f', 's16le', '-ac', '1', '-ar', '24000', '-']);
  const x = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1))), sr = 24000, thr = 0.003 * 32768;
  let on = 0, off = x.length - 1;
  while (on < x.length && Math.abs(x[on]) < thr) on++;
  while (off > on && Math.abs(x[off]) < thr) off--;
  const dbw = (i0, n) => { let m = 0; for (let i = i0; i < Math.min(x.length, i0 + n); i++) m = Math.max(m, Math.abs(x[i])); return m ? +(20 * Math.log10(m / 32768)).toFixed(1) : -99; };
  const w = Math.round(0.015 * sr);
  let gat = 0, run = 0, clip = 0;
  for (let i = on; i <= off; i++) { if (Math.abs(x[i]) < thr) { run++; if (run > gat) gat = run; } else run = 0; if (Math.abs(x[i]) >= 32767) clip++; }
  const padVoor = on / sr, padNa = (x.length - 1 - off) / sr;
  return {
    dur, lufs: num(/I:\s+(-?[\d.]+) LUFS/, sum), lra: num(/LRA:\s+([\d.]+) LU/, sum), tp: num(/Peak:\s+(-?[\d.]+) dBFS/, sum),
    mean: num(/mean_volume: (-?[\d.]+) dB/, e), max: num(/max_volume: (-?[\d.]+) dB/, e),
    lead: +padVoor.toFixed(3), trail: +padNa.toFixed(3), gat: +(gat / sr).toFixed(2), clip,
    startMax: dbw(on, w), endMax: dbw(Math.max(0, off - w), w), startEdge: dbw(on, 24), endEdge: dbw(Math.max(0, off - 24), 24), speech: +((off - on) / sr).toFixed(2),
  };
}

const rijen = [];
for (const sc of scenes) for (const [i, l] of sc.lines.entries()) {
  if (l.textOnly) { rijen.push({ scene: sc.id, i, speaker: l.speaker, text: l.text, textOnly: true }); continue; }
  const bank = banks[l.rec] || banks.lines;
  const key = `${l.voice || l.speaker}|${l.text}`;
  const ent = bank[key];
  rijen.push({ scene: sc.id, i, speaker: l.speaker, voice: l.voice, channel: l.channel, rec: l.rec, text: l.text, key, ent: ent || null });
}
const werk = rijen.filter((r) => r.ent);
let k = 0;
const bron = (r) => path.join(VL, r.rec === 'story' ? 'story' : r.rec, r.ent.src);
await Promise.all(Array.from({ length: 6 }, async () => {
  while (k < werk.length) {
    const r = werk[k++];
    const p = bron(r);
    if (!fs.existsSync(p)) { r.bestandOntbreekt = true; continue; }
    r.nieuw = nieuw.has(path.relative(ROOT, p).split(path.sep).join('/'));
    r.m = await meet(p);
  }
}));
fs.mkdirSync(path.dirname(uit), { recursive: true });
fs.writeFileSync(uit, JSON.stringify(rijen, null, 1));
console.log(`${rijen.length} regels, ${werk.length} met opname, ${rijen.filter((r) => !r.ent && !r.textOnly).length} zonder manifest-item -> ${uit}`);

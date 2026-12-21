// Herstelt het einde van spraakclips (#1434, 29-11): knipt het ruisplateau na het laatste woord af, geeft de clip een fade-out
// van 30 ms en zet de vaste 120 ms stilte erachter (zoals de opnamepijplijn). Deterministisch en herhaalbaar: een schone clip
// wordt niet aangeraakt, een gerepareerde clip is bij een tweede run schoon. De gesproken tekst en de sleutel veranderen niet.
//   node scripts/tts_staart_fix.mjs [--dry] [--map=lines] [--speaker=Tammo] [--log=.scr/tts-ruis/fix.json]
// Alleen duren in het manifest veranderen (korter). De originelen staan in git: `git checkout <basis> -- <pad>` met de basis uit
// docs/TTS-RUIS-29-11.md. Het mp3-pad codeert opnieuw met dezelfde instellingen als tts_lines.py (mono, 24 kHz, 48 kbit/s), het
// ogg-pad met libvorbis q4 (zoals audio_slank.mjs). Er wordt geen loudnorm herhaald: de versterking blijft zoals ze was.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decode, analyseClip, beoordeel, repareer, SR } from './tts_staart_lib.mjs';
import { alleClips } from './tts_staart_meting.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DRY = process.argv.includes('--dry');
const logPad = path.resolve(ROOT, arg('log', '.scr/tts-ruis/fix.json'));

const run = (cmd, args, input) => new Promise((res) => {
  const p = spawn(cmd, args, { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  let o = '', e = ''; p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { e += d; });
  p.on('close', (c) => res({ code: c, out: o, err: e }));
  if (input) { p.stdin.on('error', () => {}); p.stdin.end(Buffer.from(input.buffer, input.byteOffset, input.byteLength)); }
});
const lufs = async (f) => { const r = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']); const s = r.err.slice(r.err.lastIndexOf('Summary:')); const m = /I:\s+(-?[\d.]+) LUFS/.exec(s); return m ? +m[1] : NaN; };
const probe = async (f) => parseFloat((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).out);

async function codeer(y, dst) {
  const tmp = dst + '.fix' + path.extname(dst);
  const inn = ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0'];
  const uit = dst.endsWith('.ogg') ? ['-c:a', 'libvorbis', '-q:a', '4', '-map_metadata', '-1'] : ['-af', 'asetnsamples=n=1152:p=0', '-ac', '1', '-ar', String(SR), '-b:a', '48k', '-map_metadata', '-1'];
  const r = await run('ffmpeg', [...inn, ...uit, tmp], y);
  if (r.code !== 0) throw new Error('ffmpeg: ' + r.err.slice(0, 200));
  fs.renameSync(tmp, dst);
}

const clips = alleClips().filter((c) => !arg('speaker', '') || c.speaker === arg('speaker', ''));
const log = [], dur = new Map(); // bank -> Map(src -> nieuwe duur)
let k = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (k < clips.length) {
    const c = clips[k++];
    const x = await decode(c.file);
    const a = analyseClip(x);
    const b = beoordeel(a);
    if (a.leeg || b.score <= 0 || a.dur < 0.2) continue;
    const y = repareer(x, a);
    const rec = { bank: c.bank, src: c.src, key: c.key, speaker: c.speaker, redenen: b.redenen, voorDur: +a.dur.toFixed(3), voorHiss: a.hissMs };
    if (!DRY) {
      rec.voorLufs = await lufs(c.file);
      const voorBytes = fs.statSync(c.file).size;
      await codeer(y, c.file);
      rec.naLufs = await lufs(c.file);
      // het opnieuw coderen zet de luidheid ca. 0,5 dB lager: terugbrengen naar de oude waarde (een tweede keer coderen, met winst)
      const dG = rec.voorLufs - rec.naLufs;
      if (Number.isFinite(dG) && Math.abs(dG) > 0.1 && Math.abs(dG) < 2) {
        const g = Math.pow(10, dG / 20), z = new Int16Array(y.length);
        let m = 0; for (const v of y) m = Math.max(m, Math.abs(v));
        const gg = Math.min(g, 31000 / Math.max(1, m)); // nooit boven -0,5 dBFS
        for (let i = 0; i < y.length; i++) z[i] = Math.round(y[i] * gg);
        await codeer(z, c.file);
        rec.naLufs = await lufs(c.file);
      }
      rec.bytes = fs.statSync(c.file).size - voorBytes;
      rec.naDur = +(await probe(c.file)).toFixed(3);
      if (!c.bark) { if (!dur.has(c.bank)) dur.set(c.bank, new Map()); dur.get(c.bank).set(c.src, +rec.naDur.toFixed(2)); }
    }
    log.push(rec);
  }
}));

// manifestduren bijwerken, met behoud van de opmaak (json.dump indent=0)
for (const [bank, m] of dur) {
  const mp = path.join(VL, bank, 'manifest.json');
  let t = fs.readFileSync(mp, 'utf8');
  for (const [src, d] of m) {
    const esc = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`("src": "${esc}",\\r?\\n\\s*"dur": )[\\d.]+`, 'g'), `$1${d}`);
  }
  fs.writeFileSync(mp, t);
}
fs.mkdirSync(path.dirname(logPad), { recursive: true });
fs.writeFileSync(logPad, JSON.stringify(log, null, 1));
const dl = log.filter((r) => Number.isFinite(r.voorLufs) && Number.isFinite(r.naLufs)).map((r) => Math.abs(r.naLufs - r.voorLufs));
console.log(`${clips.length} clips bekeken, ${log.length} ${DRY ? 'zouden worden gerepareerd' : 'gerepareerd'}`);
if (!DRY) console.log(`grootste LUFS-verschil ${Math.max(0, ...dl).toFixed(2)}, bytes ${log.reduce((s, r) => s + (r.bytes || 0), 0)}`);

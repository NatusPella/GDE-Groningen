// Montage van de gameplaytrailer van 30-11: knipt de opgenomen clips (scripts/trailer/shots/*) op de maat van de muziek,
// zet de bijschriften in het lettertype van het spel erover en mixt de muziek op -14 LUFS met een true peak onder -1 dBTP.
//   node scripts/trailer/montage30.mjs scripts/trailer/plans/gameplay30.json --clips=<map> --out=<map> [--only-seg] [--no-final]
// Plan: { music, audioLen?, beat, grid, snap, entries: [{ clip, ss, beats | len, at?, cap?, kicker?, big?, capAt?, capLen? }] }
//  - len of beats*beat bepaalt de duur; `at` (seconden op de muziek) dwingt een harde inzet af: het stuk ervoor wordt aangepast;
//  - cap/kicker: bijschrift (kicker klein en groen erboven); big: groot midden in beeld (hoofdstuk of slogan).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ffmpegPath, ffprobePath } from './lib/tools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const planFile = args.find((a) => !a.startsWith('--'));
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const clips = path.resolve(opt('clips', '.'));
const out = path.resolve(opt('out', '.'));
const tmp = path.join(out, 'seg');
fs.mkdirSync(tmp, { recursive: true });
const FF = ffmpegPath(), FP = ffprobePath();
const FONT = path.resolve(HERE, '..', '..', 'game', 'fonts', 'BarlowCondensed-ExtraBold.ttf').replace(/\\/g, '/').replace(/\\/g, '\\\\').replace(/:/g, '\\:');
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28, ...o }); if (r.status !== 0) throw new Error(`${path.basename(cmd)} ${a.slice(-6).join(' ')}\n${String(r.stderr).slice(-900)}`); return r; };
const dur = (f) => parseFloat(run(FP, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout);

const musicLen = plan.audioLen || dur(plan.music);
const beat = plan.beat || 0.6134;
// tijdlijn opbouwen: begintijden, met harde inzetten (`at`)
let t = 0;
const skipMissing = args.includes('--skip-missing');
const gone = [];
const E = plan.entries.map((e) => ({ ...e })).filter((e) => { const ok = fs.existsSync(path.join(clips, e.clip + '.mp4')); if (!ok && skipMissing) gone.push(e.clip); return ok || !skipMissing; });
if (gone.length) console.log('clips ontbreken en zijn overgeslagen:', gone.join(', '));
E.forEach((e, i) => {
  if (e.at != null) {
    if (i > 0) E[i - 1].len = e.at - E[i - 1].start; // het stuk ervoor loopt precies tot de inzet
    t = e.at;
  }
  e.start = t;
  e.len = e.len ?? (e.beats ? e.beats * beat : 2);
  t = e.start + e.len;
});
// het laatste stuk loopt tot het einde van de muziek
const last = E[E.length - 1];
last.len = musicLen - last.start;
if (args.includes('--dry')) {
  for (const e of E) console.log(`${e.start.toFixed(2).padStart(7)} ${e.len.toFixed(2).padStart(5)}  ${e.clip}${e.cap ? '  | ' + e.cap : ''}`);
  console.log('eind', (last.start + last.len).toFixed(2), 'muziek', musicLen.toFixed(2));
  process.exit(0);
}
const warn = [];
const info = (f) => { const d = dur(f); return d; };

// 1. segmenten (60 fps, 1920x1080, vaste duur)
if (!args.includes('--no-seg') && !args.includes('--no-final-seg')) {
  E.forEach((e, i) => {
    const f = path.join(clips, e.clip + '.mp4');
    if (!fs.existsSync(f)) throw new Error('clip ontbreekt: ' + f);
    const d = info(f);
    const ss = e.ss || 0;
    const avail = d - ss;
    let len = e.len;
    const pad = len > avail + 0.02 ? len - avail : 0;
    if (pad > 0.05) warn.push(`${i} ${e.clip}: clip ${avail.toFixed(2)} s, nodig ${len.toFixed(2)} s (laatste beeld ${pad.toFixed(2)} s vastgehouden)`);
    const seg = path.join(tmp, String(i).padStart(3, '0') + '.mp4');
    const vf = `fps=60,scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p${pad > 0.02 ? `,tpad=stop_mode=clone:stop_duration=${pad.toFixed(3)}` : ''},trim=duration=${len.toFixed(4)},setpts=PTS-STARTPTS`;
    run(FF, ['-v', 'error', '-y', '-ss', String(ss), '-i', f, '-an', '-vf', vf, '-r', '60', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', seg]);
  });
  fs.writeFileSync(path.join(tmp, 'list.txt'), E.map((e, i) => `file '${path.join(tmp, String(i).padStart(3, '0') + '.mp4').replace(/\\/g, '/')}'`).join('\n'));
  run(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', path.join(out, 'stom.mp4')]);
}
fs.writeFileSync(path.join(out, 'tijdlijn.json'), JSON.stringify(E.map((e, i) => ({ i, start: +e.start.toFixed(3), len: +e.len.toFixed(3), clip: e.clip, ss: e.ss || 0, cap: e.cap || null, kicker: e.kicker || null })), null, 1));
if (warn.length) console.log('let op:\n' + warn.join('\n'));
if (args.includes('--no-final')) process.exit(0);

// 2. bijschriften (drawtext) en geluid
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, '’').replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/%/g, '\\%').replace(/,/g, '\\,');
const filters = [];
for (const e of E) {
  if (!e.cap && !e.kicker) continue;
  const a = e.start + (e.capAt ?? 0.15), len = e.capLen ?? Math.max(1.2, e.len - 0.3), z = a + len;
  const fade = `if(lt(t\\,${a.toFixed(3)}+0.25)\\,(t-${a.toFixed(3)})/0.25\\,if(gt(t\\,${(z - 0.2).toFixed(3)})\\,(${z.toFixed(3)}-t)/0.2\\,1))`;
  const en = `between(t\\,${a.toFixed(3)}\\,${z.toFixed(3)})`;
  if (e.big) {
    filters.push(`drawbox=x=0:y=ih/2-170:w=iw:h=300:color=black@0.5:t=fill:enable='${en}'`);
    if (e.kicker) filters.push(`drawtext=fontfile='${FONT}':text='${esc(e.kicker)}':fontsize=44:fontcolor=0x3fc97a:x=(w-text_w)/2:y=h/2-150:alpha='${fade}':enable='${en}'`);
    filters.push(`drawtext=fontfile='${FONT}':text='${esc(e.cap || '')}':fontsize=${e.size || 150}:fontcolor=0xf3ead3:shadowcolor=0xe8505b:shadowx=6:shadowy=6:x=(w-text_w)/2:y=h/2-80:alpha='${fade}':enable='${en}'`);
  } else {
    const top = !!e.top; // boven in beeld (waar het spel zelf ondertitels onderin toont)
    filters.push(`drawbox=x=0:y=${top ? 0 : 'ih-330'}:w=iw:h=${top ? 290 : 330}:color=black@0.42:t=fill:enable='${en}'`);
    if (e.kicker) filters.push(`drawtext=fontfile='${FONT}':text='${esc(e.kicker)}':fontsize=40:fontcolor=0x3fc97a:x=110:y=${top ? 60 : 'h-250'}:alpha='${fade}':enable='${en}'`);
    filters.push(`drawtext=fontfile='${FONT}':text='${esc(e.cap || '')}':fontsize=${e.size || 118}:fontcolor=0xf3ead3:shadowcolor=0xe8505b:shadowx=5:shadowy=5:x=110:y=${top ? 110 : 'h-205'}:alpha='${fade}':enable='${en}'`);
  }
}
// kaarten van het plan (los van de clips): 18+
for (const k of plan.cards || []) {
  filters.push(`drawtext=fontfile='${FONT}':text='${esc(k.text)}':fontsize=${k.size || 64}:fontcolor=0xf3ead3:box=1:boxcolor=0xd93f3f@0.92:boxborderw=18:x=${k.x || 'w-text_w-70'}:y=${k.y || '70'}:enable='between(t\\,${k.at}\\,${k.at + k.len})'`);
}
// tpad: het beeld loopt een fractie korter dan de muziek (afronding van de segmenten); het laatste beeld blijft dan staan tot het einde
fs.writeFileSync(path.join(out, 'filters.txt'), '[0:v]' + filters.map((f) => f + ',\n').join('') + 'tpad=stop_mode=clone:stop_duration=1[v]');

// luidheid: eerst meten (loudnorm, twee rondes), dan lineair toepassen
const music = plan.music;
const AF0 = `loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json`;
const m = run(FF, ['-hide_banner', '-nostats', '-i', music, '-af', AF0, '-f', 'null', '-'], { allowFail: true });
const mj = /\{[\s\S]*"target_offset"[\s\S]*?\}/.exec(m.stderr);
if (!mj) throw new Error('loudnorm-meting mislukt:\n' + m.stderr.slice(-500));
const ms = JSON.parse(mj[0]);
const AF = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${ms.input_i}:measured_TP=${ms.input_tp}:measured_LRA=${ms.input_lra}:measured_thresh=${ms.input_thresh}:offset=${ms.target_offset}:linear=true,alimiter=limit=0.84:level=false,afade=t=out:st=${(musicLen - 0.35).toFixed(2)}:d=0.35`;
const finalFile = path.join(out, opt('name', 'trailer.mp4'));
// de filters in een scriptbestand (de lijst is te lang voor de opdrachtregel)
const fscript = path.join(out, 'filters.txt');
run(FF, ['-v', 'error', '-y', '-i', path.join(out, 'stom.mp4'), '-i', music, '-/filter_complex', fscript, '-af', AF, '-map', '[v]', '-map', '1:a', '-t', musicLen.toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', '60', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', finalFile]);
console.log('klaar:', finalFile, dur(finalFile).toFixed(2), 's');

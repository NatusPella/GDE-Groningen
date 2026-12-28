// Repairs spoken clips without recording anything new: cuts the noise blast the TTS left after the last word, removes the
// trains of short blips around or between the words, and applies the tail repair of #1434 (tts_staart_lib.mjs). The
// originals are in git. Durations in the manifests follow.
//   node scripts/audio_repair.mjs [--dry] [--log=.scr/audio-repair.json] [file ...]   (paths below game/audio)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { AUDIO, decode, isSpeech, shippedClips, voiceTexts } from './audio_quality_lib.mjs';
import { analyseClip, beoordeel, repareer, spectrum, SR } from './tts_staart_lib.mjs';
import { blockDc, findBlips, findBlast, fade } from './audio_repair_lib.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const logFile = args.find((a) => a.startsWith('--log='))?.slice(6) ?? '.scr/audio-repair.json';
const named = args.filter((a) => !a.startsWith('--'));

const run = async (cmd, cmdArgs, input) => {
  // Windows now and then refuses a spawn in a long series: try again
  for (let attempt = 0; ; attempt++) {
    try {
      return await runOnce(cmd, cmdArgs, input);
    } catch (e) {
      if (attempt >= 6) throw e;
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

const runOnce = (cmd, cmdArgs, input) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => resolve({ code, err }));
    if (input) p.stdin.end(Buffer.from(input.buffer, input.byteOffset, input.byteLength));
  });

const raw = ['-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0'];

async function loudness(inputArgs, input) {
  const { err } = await run(
    'ffmpeg',
    ['-hide_banner', '-nostats', ...inputArgs, '-af', 'ebur128', '-f', 'null', '-'],
    input,
  );
  return Number(/I:\s+(-?[\d.]+) LUFS/.exec(err.slice(err.lastIndexOf('Summary:')))?.[1] ?? NaN);
}

async function encode(y, file) {
  const tmp = file + '.fix' + path.extname(file);
  const codec = file.endsWith('.ogg')
    ? ['-c:a', 'libvorbis', '-q:a', '4']
    : ['-af', 'asetnsamples=n=1152:p=0', '-b:a', '48k'];
  const r = await run(
    'ffmpeg',
    ['-v', 'error', '-y', ...raw, ...codec, '-ac', '1', '-ar', String(SR), '-map_metadata', '-1', tmp],
    y,
  );
  if (r.code !== 0) throw new Error(`ffmpeg ${file}: ${r.err}`);
  fs.renameSync(tmp, file);
}

const gained = (y, g) => {
  let peak = 1;
  for (const v of y) peak = Math.max(peak, Math.abs(v));
  const gain = Math.min(g, 27500 / peak); // never above -1.5 dBFS
  return y.map((v) => Math.round(v * gain));
};

/** The repaired samples of one clip with what was done, or null when nothing had to be done. */
export async function repair(file, letters) {
  const x = await decode(file, SR, 1);
  let y = Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))));
  const done = [];
  const blast = findBlast(y, spectrum)?.cut;
  if (blast) {
    y = y.slice(0, blast);
    fade(y, y.length, SR * 0.02);
    done.push('ruisknal');
  }
  const blips = findBlips(y);
  if (blips) {
    for (const [a, b] of blips.mute) y.fill(0, a, b);
    y = y.slice(blips.from, blips.to);
    fade(y, y.length, SR * 0.02);
    done.push('blips');
  }
  if (Math.abs(y.reduce((s, v) => s + v, 0) / y.length) > 0.008 * 32768) {
    blockDc(y);
    done.push('dc');
  }
  const tail = analyseClip(y);
  if (!tail.leeg && tail.dur >= 0.2 && beoordeel(tail).score > 0) {
    y = repareer(y, tail);
    done.push('staart');
  }
  if (!done.length) return null;
  // the cut may not have taken words along: more than 18 letters a second is not speech
  if (letters >= 12 && letters / (y.length / SR - 0.16) > 18 && x.length / SR > y.length / SR + 0.3)
    return { rejected: done };
  return { y, done, before: x.length / SR, after: y.length / SR };
}

export async function write(file, result) {
  const full = path.join(AUDIO, file);
  // an edit of the start or a blast changes what is measured: then the pipeline level, else the level it had
  const cut = result.done.includes('ruisknal') || result.done.includes('blips');
  const wanted = cut ? -18 : await loudness(['-i', full]);
  const own = await loudness(raw, result.y);
  const usable = Number.isFinite(wanted) && Number.isFinite(own) && Math.abs(wanted - own) < 8;
  await encode(usable ? gained(result.y, 10 ** ((wanted - own) / 20)) : result.y, full);
  if (usable) {
    const got = await loudness(['-i', full]);
    if (Math.abs(wanted - got) > 0.1 && Math.abs(wanted - got) < 2)
      await encode(gained(result.y, 10 ** ((2 * wanted - own - got) / 20)), full);
  }
}

/** Sets the duration of the repaired clips in the manifest of their bank, keeping its layout. */
export function updateManifests(durations) {
  for (const f of fs.readdirSync(AUDIO, { recursive: true })) {
    const rel = f.replaceAll('\\', '/');
    if (!rel.endsWith('manifest.json')) continue;
    const bank = path.posix.dirname(rel);
    const full = path.join(AUDIO, rel);
    const text = fs.readFileSync(full, 'utf8');
    const next = text.replace(/("src":\s*"([^"]+)",\s*"dur":\s*)([\d.]+)/g, (all, head, src, dur) => {
      const now = durations.get(`${bank}/${src}`);
      return now === undefined ? all : head + +now.toFixed(2);
    });
    if (next !== text) fs.writeFileSync(full, next);
  }
}

if (process.argv[1]?.endsWith('audio_repair.mjs')) {
  const texts = voiceTexts(),
    log = [],
    durations = new Map();
  const files = named.length ? named : shippedClips().filter(isSpeech);
  let k = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (k < files.length) {
        const file = files[k++];
        const letters = texts.get(file)?.text.replace(/[^\p{L}\p{N}]/gu, '').length ?? 0;
        const result = await repair(file, letters);
        if (!result) continue;
        if (result.rejected) log.push({ file, rejected: result.rejected });
        else {
          if (!DRY) await write(file, result);
          durations.set(file, result.after);
          log.push({ file, done: result.done, before: +result.before.toFixed(2), after: +result.after.toFixed(2) });
        }
      }
    }),
  );
  if (!DRY) updateManifests(durations);
  log.sort((a, b) => a.file.localeCompare(b.file));
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  fs.writeFileSync(logFile, JSON.stringify(log, null, 1));
  const count = {};
  for (const e of log) for (const d of e.done ?? ['afgewezen']) count[d] = (count[d] ?? 0) + 1;
  console.log(`${files.length} clips bekeken, ${durations.size} ${DRY ? 'te repareren' : 'gerepareerd'}`, count);
}

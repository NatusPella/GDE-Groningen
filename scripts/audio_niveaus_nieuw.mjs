// Meet de niveaus van nieuwe of gewijzigde stemclips (besluit eigenaar 13-12: niveaus meten, niet beluisteren).
// Per clip: geintegreerde luidheid (LUFS) en true peak (dBFS van ebur128). Een clip valt op bij een luidheid buiten -21..-15 LUFS (de stemrondes mikken op -18)
// of een piek boven -1 dB. Dit is de meting voor de nieuwe rondes (ronde 1 en 2, loopbaanzinnen, barks); de coordinator draait hem na de opname.
// Vereist ffmpeg. Geen luistertest: alleen meten.
//   node scripts/audio_niveaus_nieuw.mjs --since=<git-ref>     clips die sinds die ref nieuw of gewijzigd zijn (standaard origin/main)
//   node scripts/audio_niveaus_nieuw.mjs --map=lines/tammo     alle clips onder game/audio/voicelines/<map>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
export const LUFS_MIN = -21, LUFS_MAX = -15, TP_MAX = -1;

export function meet(file) {
  return spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr || '';
}
export function parse(stderr) {
  const i = stderr.lastIndexOf('Summary:');
  const t = i >= 0 ? stderr.slice(i) : stderr;
  const lufs = +(t.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1];
  const tp = +(t.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1];
  return { lufs: Number.isFinite(lufs) ? lufs : null, tp: Number.isFinite(tp) ? tp : null };
}
export const valtOp = (m) => m.lufs === null || m.lufs < LUFS_MIN || m.lufs > LUFS_MAX || (m.tp !== null && m.tp > TP_MAX);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let files;
  if (arg('map')) {
    const root = path.join(REPO, 'game', 'audio', 'voicelines', arg('map'));
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    files = walk(root).filter((f) => /\.(mp3|ogg|wav)$/.test(f));
  } else {
    const lijst = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', `${arg('since', 'origin/main')}...HEAD`, '--', 'game/audio'], { cwd: REPO, encoding: 'utf8' });
    files = lijst.split('\n').filter((f) => /\.(mp3|ogg|wav)$/.test(f)).map((f) => path.join(REPO, f));
  }
  let op = 0;
  for (const f of files) {
    let m;
    m = parse(meet(f));
    const val = valtOp(m);
    if (val) { op++; console.log(`OPVALLEND ${path.relative(REPO, f)}: ${m.lufs} LUFS, ${m.tp} dBTP`); }
  }
  console.log(`${files.length} clips gemeten, ${op} buiten ${LUFS_MIN}..${LUFS_MAX} LUFS of boven ${TP_MAX} dBTP`);
  process.exit(0);
}

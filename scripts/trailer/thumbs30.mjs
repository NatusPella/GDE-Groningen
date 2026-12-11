// Miniaturen voor de gameplaytrailer van 30-11: het beeld uit het spel (t30-a / t30-b, met het logo) met een grote Nederlandse regel erop, 1280x720 JPEG onder 2 MB.
//   node scripts/trailer/thumbs30.mjs --clips=<map met t30-a.png en t30-b.png> --out=<map>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ffmpegPath } from './lib/tools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const clips = path.resolve(opt('clips', '.')), out = path.resolve(opt('out', '.'));
fs.mkdirSync(out, { recursive: true });
const FONT = path.resolve(HERE, '..', '..', 'game', 'fonts', 'BarlowCondensed-ExtraBold.ttf').replace(/\\/g, '/').replace(/\\/g, '\\\\').replace(/:/g, '\\:');
const make = (src, dst, lines) => {
  const f = [`drawbox=x=0:y=ih-270:w=iw:h=270:color=black@1.0:t=fill`];
  lines.forEach((t, i) => f.push(`drawtext=fontfile='${FONT}':text='${t}':fontsize=116:fontcolor=0xf3ead3:shadowcolor=0xe8505b:shadowx=6:shadowy=6:x=(w-text_w)/2:y=h-${255 - i * 125}`));
  for (const q of [2, 4, 6, 8]) {
    const r = spawnSync(ffmpegPath(), ['-v', 'error', '-y', '-i', src, '-vf', `${f.join(',')},scale=1280:720:flags=lanczos`, '-q:v', String(q), '-pix_fmt', 'yuvj420p', dst], { encoding: 'utf8' });
    if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
    if (fs.statSync(dst).size < 1.9e6) { console.log(`${dst}: ${(fs.statSync(dst).size / 1e3).toFixed(0)} kB`); return; }
  }
};
make(path.join(clips, 't30-a.png'), path.join(out, 'miniatuur-A-ontdek-jezelf-in-grunn.jpg'), ['ONTDEK JEZELF', 'IN GRUNN.']);
make(path.join(clips, 't30-b.png'), path.join(out, 'miniatuur-B-kon-minder.jpg'), ['EEN ZOMER IN GRUNN.', 'KON MINDER.']);

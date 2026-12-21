// Meet het einde van alle spraakclips (alle banken, mp3 en ogg) en schrijft .scr/tts-ruis/meting.json (niet in git).
//   node scripts/tts_staart_meting.mjs [--uit=.scr/tts-ruis/meting.json] [--map=lines]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, analyseClip, beoordeel } from './tts_staart_lib.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const uit = path.resolve(ROOT, arg('uit', '.scr/tts-ruis/meting.json'));
const alleen = arg('map', '');

export function alleClips() {
  const list = [], seen = new Set();
  for (const bank of fs.readdirSync(VL)) {
    const mp = path.join(VL, bank, 'manifest.json');
    if (!fs.existsSync(mp)) continue;
    if (alleen && bank !== alleen) continue;
    const man = JSON.parse(fs.readFileSync(mp, 'utf8'));
    for (const [key, e] of Object.entries(man)) {
      if (!e || !e.src) continue;
      const f = path.join(VL, bank, e.src);
      if (seen.has(f) || !fs.existsSync(f)) continue;
      seen.add(f);
      list.push({ bank, src: e.src, key, speaker: key.split('|')[0], manDur: e.dur, file: f });
    }
  }
  // clips zonder manifest (de korte barks in tammo/ en anita/)
  if (!alleen) for (const d of ['tammo', 'anita']) {
    const dir = path.join(VL, d);
    for (const n of fs.readdirSync(dir)) if (/\.(ogg|mp3)$/.test(n)) { const f = path.join(dir, n); if (!seen.has(f)) list.push({ bank: d, src: n, key: n, speaker: d === 'tammo' ? 'Tammo' : 'Anita', bark: true, file: f }); }
  }
  return list;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const clips = alleClips();
  let k = 0;
  const res = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (k < clips.length) {
      const c = clips[k++];
      const a = analyseClip(await decode(c.file));
      const { score, redenen } = beoordeel(a);
      res.push({ bank: c.bank, src: c.src, key: c.key, speaker: c.speaker, bark: !!c.bark, score, redenen, ...a });
    }
  }));
  res.sort((p, q) => q.score - p.score);
  fs.mkdirSync(path.dirname(uit), { recursive: true });
  fs.writeFileSync(uit, JSON.stringify(res));
  console.log(`${res.length} clips gemeten, ${res.filter((r) => r.score > 0).length} met score > 0 -> ${path.relative(ROOT, uit)}`);
}

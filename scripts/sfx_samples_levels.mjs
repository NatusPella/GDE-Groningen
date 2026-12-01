// Niveau van de echte opnames in game/audio/sfx zoals ze in de mix klinken: RMS van het hoorbare deel (dB)
// + sample-gain + categorieniveau (mixplan.js). sfx_levels.mjs meet alleen de synthvarianten, maar de opnames
// vervangen die bijna overal (samples.js FX_VERVANG), dus dit is wat de speler hoort.
//   node scripts/sfx_samples_levels.mjs [--json] [--cat=deur,ui]
// Vereist ffmpeg in het pad.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SAMPLE_INFO } from '../game/js/sfx/samples.js';
import { categoryLevel } from '../game/js/sfx/mixplan.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'audio', 'sfx');
const AF = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,astats=metadata=0';

export function measureClip(file) {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-nostats', '-hide_banner', '-i', file, '-af', AF, '-f', 'null', '-'], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', () => {
      const i = err.lastIndexOf('Overall');
      const tail = i >= 0 ? err.slice(i) : '';
      const rms = /RMS level dB:\s*(-?[\d.]+|-inf)/.exec(tail);
      const pk = /Peak level dB:\s*(-?[\d.]+|-inf)/.exec(tail);
      const dur = /Number of samples:\s*(\d+)/.exec(tail);
      const sr = /(\d+) Hz/.exec(err);
      resolve(rms && pk ? { rmsDb: Number(rms[1]), peakDb: Number(pk[1]), secs: dur && sr ? Number(dur[1]) / Number(sr[1]) / 1 : 0 } : null);
    });
    p.on('error', () => resolve(null));
  });
}

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--cat=')) || '').slice(6).split(',').filter(Boolean);
  const keys = Object.keys(SAMPLE_INFO).filter((k) => !only.length || only.includes(SAMPLE_INFO[k].cat));
  const rows = [];
  const queue = [...keys];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const k = queue.shift();
      const info = SAMPLE_INFO[k];
      const ext = ['ogg', 'wav', 'mp3'].find((e) => { try { return require_exists(path.join(dir, `${k}.${e}`)); } catch (x) { return false; } });
      if (!ext) { rows.push({ key: k, cat: info.cat, err: 'geen bestand' }); continue; }
      const m = await measureClip(path.join(dir, `${k}.${ext}`));
      if (!m) { rows.push({ key: k, cat: info.cat, err: 'geen meting' }); continue; }
      const mixDb = m.rmsDb + 20 * Math.log10(info.gain) + 20 * Math.log10(categoryLevel(info.cat));
      rows.push({ key: k, cat: info.cat, gain: info.gain, ...m, mixDb });
    }
  }));
  return rows;
}

import fs from 'node:fs';
function require_exists(f) { return fs.existsSync(f); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = await main();
  const good = rows.filter((r) => !r.err && Number.isFinite(r.mixDb));
  const med = good.map((r) => r.mixDb).sort((a, b) => a - b)[Math.floor(good.length / 2)];
  if (process.argv.includes('--json')) console.log(JSON.stringify({ median: med, rows }, null, 1));
  else {
    console.log(`${good.length} opnames, mediaan mixniveau ${med.toFixed(1)} dB`);
    for (const r of good.sort((a, b) => a.mixDb - b.mixDb)) console.log(r.key.padEnd(28), r.cat.padEnd(9), 'mix', r.mixDb.toFixed(1).padStart(6), 'rms', r.rmsDb.toFixed(1).padStart(6), 'piek', r.peakDb.toFixed(1).padStart(6), 'gain', r.gain, r.secs.toFixed(2) + 's');
    for (const r of rows.filter((x) => x.err)) console.log('FOUT', r.key, r.err);
  }
}

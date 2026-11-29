// Controle: klopt de duur in elk stemmanifest met de echte duur van het bestand? Een te korte duur laat een scène doorgaan terwijl de
// clip nog klinkt (twee stemmen over elkaar); een te lange duur geeft stilte. Alleen lezen, met ffprobe.
//   node scripts/stemduur_manifest_check.mjs [--tol=0.15]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const tol = +((process.argv.find((a) => a.startsWith('--tol=')) || '--tol=0.15').slice(6));
const probe = (p) => new Promise((res) => {
  const c = spawn('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { stdio: ['ignore', 'pipe', 'ignore'] });
  let o = ''; c.stdout.on('data', (d) => { o += d; }); c.on('close', () => res(parseFloat(o)));
});
let bad = [], n = 0, ontbreekt = 0;
for (const bank of fs.readdirSync(VL).filter((d) => fs.existsSync(path.join(VL, d, 'manifest.json')))) {
  const mp = path.join(VL, bank, 'manifest.json');
  const man = JSON.parse(fs.readFileSync(mp, 'utf8'));
  const keys = Object.keys(man); let k = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (k < keys.length) {
      const key = keys[k++], e = man[key];
      if (!e || !e.src) continue;
      const p = path.join(VL, bank, e.src);
      if (!fs.existsSync(p)) { ontbreekt++; continue; }
      const d = await probe(p); n++;
      if (Number.isFinite(d) && Math.abs(d - e.dur) > tol) bad.push({ bank, key, src: e.src, man: e.dur, echt: +d.toFixed(2) });
    }
  }));
}
console.log(`${n} clips gecontroleerd, ${ontbreekt} bestanden ontbreken, ${bad.length} met een duur die meer dan ${tol} s afwijkt`);
for (const b of bad) console.log(`${b.bank} ${b.man}s -> ${b.echt}s ${b.key.slice(0, 80)}`);
if (bad.length) process.exitCode = 1;

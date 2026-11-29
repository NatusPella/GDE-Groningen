// De cutscenemix (sfx/cutmix.js) doorgerekend over ALLE scènes van het eerste halfuur (C00.1 t/m h3-bert), met de echte opnameduren
// (scripts/lib/cutscene_data.mjs). cutmix_test dekt alleen de oude flat- en M01-M05-scènes; hier ook h1, h2, N1 t/m N4, J1, S01 en h3.
//   node scripts/audio_halfuur_cutmix.mjs [--uit=.scr/polish-geluid/cutmix.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../game/js/sfx/cutmix.js';
import { SCENE_MUSIC } from '../game/js/sfx/cutmuziek.js';
import { loadUnits } from './lib/cutscene_data.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const uit = path.resolve(ROOT, (process.argv.find((a) => a.startsWith('--uit=')) || '--uit=.scr/polish-geluid/cutmix.json').slice(6));
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/storydata/script.json'), 'utf8'));
const ids = script.scenes.slice(0, script.scenes.findIndex((s) => s.id === 'h3-bert') + 1).map((s) => s.id);
const data = await loadUnits();
const rijen = [];
for (const id of ids) {
  const u = data.scriptUnits.find((x) => x.id === id) || data.units.find((x) => x.id === id);
  if (!u) { rijen.push({ id, fout: 'geen eenheid' }); continue; }
  const lines = u.lines.filter((l) => l && (l.dur || l.vdur || l.voiceDur));
  const mode = M.sceneMusicMode({ id: 'story-' + id }, u.lines, u.duration, SCENE_MUSIC);
  const s = M.simulateMix(u.lines, u.duration, mode);
  const ook = {};
  for (const m of ['uit', 'laag', 'vol']) { const q = M.simulateMix(u.lines, u.duration, m); ook[m] = +q.inLineMax.toFixed(1); }
  const L = u.lines.filter((l) => Number.isFinite(l.at)).sort((a, b) => a.at - b.at);
  let maxGat = 0, overlap = 0, tussen = [];
  for (let i = 1; i < L.length; i++) { const g = L[i].at - (L[i - 1].at + L[i - 1].dur); tussen.push(+g.toFixed(2)); if (g > maxGat) maxGat = g; if (g < -0.01) overlap++; }
  const eindStilte = L.length ? +(u.duration - (L[L.length - 1].at + L[L.length - 1].dur)).toFixed(1) : null;
  const kort = L.filter((l) => l.voiceDur && l.dur < l.voiceDur + 0.2).length;   // venster korter dan de opname: afgekapt
  rijen.push({ id, gaps: tussen, maxGat: +maxGat.toFixed(2), overlap, eindStilte, kort, n: u.lines.length, duration: +(+u.duration).toFixed(1), coverage: +(+s.coverage).toFixed(2), mode, inLineMax: +s.inLineMax.toFixed(1), final: +s.final.toFixed(1), pumps: s.pumps, ook, bron: data.scriptUnits.includes(u) ? 'script' : 'scene' });
}
fs.mkdirSync(path.dirname(uit), { recursive: true });
fs.writeFileSync(uit, JSON.stringify(rijen, null, 1));
for (const r of rijen) console.log(r.fout ? `${r.id}: ${r.fout}` : `${r.id.padEnd(14)} n${String(r.n).padStart(2)} ${String(r.duration).padStart(5)}s stem${Math.round(r.coverage * 100)}% ${r.mode.padEnd(4)} inLineMax ${r.inLineMax} dB pomp ${r.pumps} einde ${r.final} dB gat max ${r.maxGat}s overlap ${r.overlap} staart ${r.eindStilte}s kort ${r.kort}`);
const slecht = rijen.filter((r) => r.fout || r.inLineMax > M.LINE_MAX_DB || r.pumps || r.maxGat > 3 || r.overlap || r.kort);
console.log(`${rijen.length} scènes, ${slecht.length} met een bevinding`);

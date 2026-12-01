// Egaliseert de opnames van alledaagse geluiden (UI, deuren, winkels, voetstappen) en schrijft game/js/sfx/sampletrim.js.
// Twee regels, beide gemeten met scripts/sfx_samples_levels.mjs (RMS van het hoorbare deel x gain x categorie):
//  1. varianten van een familie (stap_wet_0..5, ui_tick_soft_0/1) komen op de mediaan van hun familie (verschil tot 4,5 dB tussen twee stappen op hetzelfde grind of tussen twee deurklikken);
//  2. een familie die meer dan 3 dB onder de mediaan van haar categorie ligt komt daar 3 dB onder (hover-tikjes en schuifregelaar lagen 9 dB onder de rest, de lichtschakelaar en de koffiemachine 10).
// De trim is begrensd op -4 en +6 dB en duwt piek x spelniveau (SAMPLE_INFO.gain, zonder categorieniveau) nooit boven -1 dBFS.
//   node scripts/sfx_samples_trim.mjs            toon wat er zou veranderen (exit 1 als sampletrim.js niet klopt)
//   node scripts/sfx_samples_trim.mjs --write    schrijf sampletrim.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureClip } from './sfx_samples_levels.mjs';
import { SAMPLE_INFO } from '../game/js/sfx/samples.js';
import { categoryLevel } from '../game/js/sfx/mixplan.js';
import { SAMPLE_TRIM_DB } from '../game/js/sfx/sampletrim.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'game', 'audio', 'sfx');
const CATS = ['ui', 'deur', 'winkel', 'voetstap'];
const MIN_DB = -4, MAX_DB = 6, PEAK_MAX = -1, BELOW = 3;
const FILE_STEP = /^stap_/;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };

const rows = [];
const keys = Object.keys(SAMPLE_INFO).filter((k) => CATS.includes(SAMPLE_INFO[k].cat));
const queue = [...keys];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const k = queue.shift();
    const f = ['ogg', 'wav', 'mp3'].map((e) => path.join(dir, `${k}.${e}`)).find((x) => fs.existsSync(x));
    if (!f) continue;
    const m = await measureClip(f);
    if (!m || !Number.isFinite(m.rmsDb)) continue;
    // de bestaande trim zit niet in de meting: de meting is van het bestand zelf
    const info = SAMPLE_INFO[k];
    const base = 20 * Math.log10(info.gain / (SAMPLE_TRIM_LIN(k)) * categoryLevel(info.cat));
    // de piek telt zonder categorieniveau: audio_ruis_test meet piek x SAMPLE_INFO.gain en die blijft onder 1
    const peakBase = 20 * Math.log10(info.gain / SAMPLE_TRIM_LIN(k));
    rows.push({ key: k, cat: info.cat, fam: k.replace(/_\d+$/, ''), mix: m.rmsDb + base, peak: m.peakDb + peakBase });
  }
}));
function SAMPLE_TRIM_LIN(k) { return Math.pow(10, (SAMPLE_TRIM_DB[k] || 0) / 20); }

const out = {};
for (const cat of CATS) {
  const inCat = rows.filter((r) => r.cat === cat);
  if (!inCat.length) continue;
  const catMed = med(inCat.map((r) => r.mix));
  const fams = new Map();
  for (const r of inCat) { if (!fams.has(r.fam)) fams.set(r.fam, []); fams.get(r.fam).push(r); }
  for (const list of fams.values()) {
    const target = Math.max(med(list.map((r) => r.mix)), catMed - BELOW);
    for (const r of list) {
      let db = target - r.mix;
      db = Math.max(MIN_DB, Math.min(MAX_DB, db));
      db = Math.min(db, PEAK_MAX - r.peak);
      db = Math.round(db * 2) / 2;
      if (Math.abs(db) >= 0.5) out[r.key] = db;
    }
  }
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
const body = `// GEGENEREERD door scripts/sfx_samples_trim.mjs --write: de trim (dB) per opname om de alledaagse geluiden gelijk te trekken. Niet met de hand aanpassen.
// Reden en regels staan in dat script; gebruik: sfx/samples.js (SAMPLE_INFO.gain) en sfx/foley.js (voetstappen).
export const SAMPLE_TRIM_DB = ${JSON.stringify(sorted, null, 2)};

export const sampleTrim = (key) => (Object.prototype.hasOwnProperty.call(SAMPLE_TRIM_DB, key) ? Math.pow(10, SAMPLE_TRIM_DB[key] / 20) : 1);
`;
const file = path.join(root, 'game', 'js', 'sfx', 'sampletrim.js');
if (process.argv.includes('--write')) { fs.writeFileSync(file, body); console.log(`${Object.keys(sorted).length} trims geschreven`); }
else {
  const cur = fs.readFileSync(file, 'utf8');
  const same = cur === body;
  console.log(same ? 'sampletrim.js klopt' : `sampletrim.js wijkt af (${Object.keys(sorted).length} trims berekend)`);
  process.exit(same ? 0 : 1);
}

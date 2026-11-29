// Meting van stemclips: duur versus tekst, stilte voor en na, loudness, clipping, grondtoon per figuur.
// Alleen lezen (ffmpeg); schrijft measure.json naar de opgegeven map.
//   node scripts/audio/voice_measure.mjs --since=2026-11-29 --out=<dir> [--baseline=30]
// "Nieuw" is een clip waarvan de tts.json-regel een datum >= --since heeft. De basis zijn oudere clips van dezelfde figuur.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VL = path.join(ROOT, 'game', 'audio', 'voicelines');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const SINCE = arg('since', '2026-11-29');
const OUT = arg('out', path.join(ROOT, '.scr', 'voice_measure'));
const BASE_N = +arg('baseline', 30);
const BANKS = arg('banks', '').split(',').filter(Boolean);
const SR = 8000;
// src is relative to the bank folder for most banks, but to voicelines/ for atc and radio
const resolve = (d, src) => { const a = path.join(VL, d, src); return fs.existsSync(a) ? a : path.join(VL, src); };

function run(args) {
  return new Promise((res) => {
    const c = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = []; let err = '';
    c.stdout.on('data', (d) => out.push(d));
    c.stderr.on('data', (d) => { err += d; });
    c.on('close', () => res({ out: Buffer.concat(out), err }));
  });
}

async function measure(file) {
  const raw = (await run(['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'])).out;
  const n = raw.length >> 1;
  const a = new Int16Array(n);
  for (let i = 0; i < n; i++) a[i] = raw.readInt16LE(i * 2);
  const FR = SR / 50;
  const db = [];
  for (let i = 0; i + FR <= n; i += FR) {
    let e = 0; for (let j = 0; j < FR; j++) e += a[i + j] * a[i + j];
    e /= FR; db.push(e > 0 ? 10 * Math.log10(e / 32768 ** 2) : -99);
  }
  const TH = -45;
  const first = db.findIndex((x) => x > TH);
  let last = -1;
  for (let i = db.length - 1; i >= 0; i--) if (db[i] > TH) { last = i; break; }
  const dur = n / SR;
  const lead = first < 0 ? dur : first * 0.02;
  const trail = last < 0 ? dur : (db.length - 1 - last) * 0.02;
  let maxPause = 0, cur = 0;
  for (let i = Math.max(first, 0); i <= last; i++) { if (db[i] <= TH) { cur++; maxPause = Math.max(maxPause, cur); } else cur = 0; }
  const tailDb = db.length ? Math.max(...db.slice(Math.max(0, db.length - 3))) : -99;
  let peak = 0, clip = 0;
  for (let i = 0; i < n; i++) { const v = Math.abs(a[i]); if (v > peak) peak = v; if (v >= 32000) clip++; }
  const W = SR * 0.04, lmin = Math.floor(SR / 350), lmax = Math.floor(SR / 70);
  const f0s = [];
  for (let k = 0; k < db.length; k += 3) {
    if (db[k] < -35) continue;
    const s = k * FR; if (s + W + lmax > n) break;
    let r0 = 0; for (let j = 0; j < W; j++) r0 += a[s + j] * a[s + j];
    if (r0 === 0) continue;
    let best = 0, bl = 0;
    for (let l = lmin; l <= lmax; l++) { let r = 0; for (let j = 0; j < W; j++) r += a[s + j] * a[s + j + l]; if (r > best) { best = r; bl = l; } }
    if (bl && best / r0 > 0.5) f0s.push(SR / bl);
  }
  f0s.sort((x, y) => x - y);
  const f0 = f0s.length >= 5 ? f0s[f0s.length >> 1] : null;
  const l = (await run(['-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'])).err;
  const tail = l.slice(l.lastIndexOf('Summary'));
  const m = /I:\s*(-?[\d.]+) LUFS/.exec(tail);
  const tp = /Peak:\s*(-?[\d.]+) dBFS/.exec(tail);
  return { dur, lead, trail, maxPause: maxPause * 0.02, tailDb, peak: peak / 32768, clip, f0, lufs: m ? +m[1] : null, tp: tp ? +tp[1] : null };
}

const items = [];
for (const d of fs.readdirSync(VL)) {
  if (BANKS.length && !BANKS.includes(d)) continue;
  const f = path.join(VL, d, 'tts.json');
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [key, v] of Object.entries(j)) {
    const bar = key.indexOf('|');
    items.push({ bank: d, key, who: bar < 0 ? '?' : key.slice(0, bar), text: bar < 0 ? key : key.slice(bar + 1), file: resolve(d, v.src), src: v.src, voice: v.voice, lang: v.lang, input: v.input || '', via: v.via || '-', model: v.model, date: (v.date || '').slice(0, 10), isNew: (v.date || '') >= SINCE });
  }
}
const fresh = items.filter((x) => x.isNew && fs.existsSync(x.file));
const byWho = {};
for (const x of items.filter((y) => !y.isNew && fs.existsSync(y.file))) (byWho[x.who] ||= []).push(x);
const base = [];
for (const w of new Set(fresh.map((x) => x.who))) {
  const ar = byWho[w] || [];
  const step = Math.max(1, Math.floor(ar.length / BASE_N));
  base.push(...ar.filter((_, i) => i % step === 0).slice(0, BASE_N));
}
const todo = [...fresh.map((x) => ({ ...x, set: 'new' })), ...base.map((x) => ({ ...x, set: 'base' }))];
console.error(`new ${fresh.length}, baseline ${base.length}, missing files ${items.filter((x) => x.isNew && !fs.existsSync(x.file)).length}`);
let idx = 0, done = 0;
const results = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (idx < todo.length) {
    const t = todo[idx++];
    try { results.push({ ...t, ...(await measure(t.file)) }); } catch (e) { results.push({ ...t, error: String(e) }); }
    if (++done % 100 === 0) console.error(done + '/' + todo.length);
  }
}));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(results));
console.error('klaar: ' + results.length);

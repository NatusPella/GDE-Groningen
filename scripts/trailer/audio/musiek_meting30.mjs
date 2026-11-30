// Meting van de muziek van de trailer van 30-11: onsets, raster en energie per 2 s uit een mono f32le-dump (ffmpeg -i <mp3> -ac 1 -ar 11025 -f f32le music.f32).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const b = fs.readFileSync(process.env.GDE_TRAILER_MUSIC_F32 || path.join(os.homedir(), 'gde-trailer-30-11', 'music.f32'));
const f = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const sr = 11025, hop = 110; // 10 ms
const env = [];
for (let i = 0; i + hop <= f.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += f[i + j] ** 2; env.push(Math.sqrt(s / hop)); }
// onset = positive flux of log energy
const flux = env.map((v, i) => i ? Math.max(0, Math.log(v + 1e-5) - Math.log(env[i - 1] + 1e-5)) : 0);
// strongest onsets
const peaks = [];
for (let i = 3; i < flux.length - 3; i++) if (flux[i] > 0.5 && flux[i] >= Math.max(...flux.slice(i - 3, i + 4))) peaks.push([i / 100, flux[i]]);
console.log('grote onsets (s):', peaks.filter((p) => p[1] > 1.2).map((p) => p[0].toFixed(2) + '(' + p[1].toFixed(1) + ')').join(' '));
// beatgrid fit: voor bpm 94..98 en offset 0..period, som van flux op rasterpunten
let best = null;
for (let bpm = 94; bpm <= 98; bpm += 0.02) { const P = 60 / bpm; for (let off = 0; off < P; off += 0.01) { let s = 0, n = 0; for (let t = off; t < env.length / 100 - 1; t += P) { const i = Math.round(t * 100); s += Math.max(flux[i - 1] || 0, flux[i] || 0, flux[i + 1] || 0); n++; } const sc = s / n; if (!best || sc > best.sc) best = { bpm, off, sc }; } }
console.log('raster', best);
// energie per 2 s in dB
const rows = []; for (let t = 0; t < env.length / 100; t += 4) { let s = 0, n = 0; for (let i = Math.round(t * 100); i < Math.min(env.length, Math.round((t + 2) * 100)); i++) { s += env[i] ** 2; n++; } rows.push(t + ':' + (10 * Math.log10(s / n + 1e-9)).toFixed(0)); }
console.log(rows.join(' '));
for (const bpm of [96, 97, 97.82, 98]) { let b2 = null; const P = 60 / bpm; for (let off = 0; off < P; off += 0.005) { let s = 0, n = 0; for (let t = off; t < env.length / 100 - 1; t += P) { const i = Math.round(t * 100); s += Math.max(flux[i - 1] || 0, flux[i] || 0, flux[i + 1] || 0); n++; } if (!b2 || s / n > b2.sc) b2 = { off: +off.toFixed(3), sc: +(s / n).toFixed(3) }; } console.log(bpm, JSON.stringify(b2)); }

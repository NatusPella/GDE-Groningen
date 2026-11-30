// Energie in dB per stap uit dezelfde dump: node musiek_envelop30.mjs <van> <tot> <stap in s>.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const b = fs.readFileSync(process.env.GDE_TRAILER_MUSIC_F32 || path.join(os.homedir(), 'gde-trailer-30-11', 'music.f32')); const f = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
const [a, z, step] = process.argv.slice(2).map(Number); const hop = Math.round(11025 * step); const out = [];
for (let t = a; t < z; t += step) { let s = 0; const i0 = Math.round(t * 11025); for (let j = 0; j < hop; j++) s += f[i0 + j] ** 2; out.push(t.toFixed(2) + ':' + (10 * Math.log10(s / hop + 1e-10)).toFixed(0)); }
console.log(out.join(' '));

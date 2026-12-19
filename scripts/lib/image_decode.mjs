// Beeld -> { w, h, data (RGBA) }. Eerst de eigen baseline-JPEG-lezer (scripts/lib/jpeg_decode.mjs); Mapillary levert vaak progressieve JPEG's
// (SOF2), die leest hij niet: dan valt het terug op ffmpeg (alleen ontwikkeling, buiten het spel; GDE_FFMPEG wijst een ander programma aan).
import { spawnSync } from 'node:child_process';
import { decodeJpeg } from './jpeg_decode.mjs';

export function parsePpm(buf) {
  let p = 0;
  const tok = () => { while (buf[p] === 0x20 || buf[p] === 0x0a || buf[p] === 0x0d || buf[p] === 0x09) p++; let s = ''; while (p < buf.length && ![0x20, 0x0a, 0x0d, 0x09].includes(buf[p])) s += String.fromCharCode(buf[p++]); return s; };
  if (tok() !== 'P6') throw new Error('geen PPM');
  const w = +tok(), h = +tok(); tok(); p++;
  if (!(w > 0 && h > 0) || buf.length < p + w * h * 3) throw new Error('PPM te kort');
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = buf[p + i * 3]; data[i * 4 + 1] = buf[p + i * 3 + 1]; data[i * 4 + 2] = buf[p + i * 3 + 2]; data[i * 4 + 3] = 255; }
  return { w, h, data };
}
export function decodeImage(buf, { ffmpeg = process.env.GDE_FFMPEG || 'ffmpeg' } = {}) {
  try { return decodeJpeg(buf); } catch { /* progressief of geen JPEG */ }
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', 'pipe:0', '-vf', 'scale=w=640:h=-2', '-f', 'image2pipe', '-vcodec', 'ppm', 'pipe:1'], { input: buf, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout || !r.stdout.length) throw new Error('beeld niet te lezen');
  return parsePpm(r.stdout);
}

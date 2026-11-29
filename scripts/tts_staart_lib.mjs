// Meting van het einde (de staart) van een spraakclip (#1434, 29-11: "Tammo TTS eindigt met ruis").
// Pure functies op PCM (Int16Array, 24 kHz mono) plus een decoder via ffmpeg. Er wordt niets beluisterd:
// alles is een benadering met energie, zero-crossing-rate, spectrale vlakheid en hoogfrequente energie.
//
// Begrippen:
//   spraakeinde  = laatste frame (10 ms) dat boven max(-48 dBFS, spraakniveau - 32 dB) ligt
//   staart       = alles na het spraakeinde (hoort stil te zijn: de pijplijn voegt 120 ms stilte toe)
//   uitloop      = de laatste 250 ms van het spraakdeel (het einde van het laatste woord)
import { spawn } from 'node:child_process';

export const SR = 24000;
const FR = 240; // 10 ms
const ABS_FLOOR = -48;
const REL_DROP = 32;

export function decode(file) {
  return new Promise((res) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const c = []; p.stdout.on('data', (d) => c.push(d));
    p.on('close', () => { const b = Buffer.concat(c); res(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)))); });
  });
}

const db = (e) => (e > 0 ? 10 * Math.log10(e / (32768 * 32768)) : -99);
function rmsDb(x, a, b) { a = Math.max(0, a); b = Math.min(x.length, b); if (b <= a) return -99; let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return db(e / (b - a)); }
function peakDb(x, a, b) { a = Math.max(0, a); b = Math.min(x.length, b); let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m ? db(m * m) : -99; }
function zcr(x, a, b) { a = Math.max(0, a); b = Math.min(x.length, b); let z = 0; for (let i = a + 1; i < b; i++) if ((x[i] >= 0) !== (x[i - 1] >= 0)) z++; return b - a > 1 ? z / (b - a) : 0; }
function dcOf(x, a, b) { a = Math.max(0, a); b = Math.min(x.length, b); let s = 0; for (let i = a; i < b; i++) s += x[i]; return b > a ? s / (b - a) / 32768 : 0; }

// radix-2 FFT in place
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// spectrale vlakheid (0 = toon, 1 = witte ruis) en aandeel energie boven 5 kHz over [a,b)
export function spectrum(x, a, b) {
  const N = 512; a = Math.max(0, Math.min(a, x.length - N)); b = Math.min(x.length, Math.max(b, a + N));
  const acc = new Float64Array(N / 2); let frames = 0;
  for (let s = a; s + N <= b; s += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) acc[k] += re[k] * re[k] + im[k] * im[k];
    frames++;
  }
  if (!frames) return { flat: 0, hf: 0 };
  let ls = 0, s = 0, hf = 0, tot = 0;
  const lo = 4, kHf = Math.floor(5000 / (SR / N));
  for (let k = lo; k < N / 2; k++) { const v = acc[k] + 1e-9; ls += Math.log(v); s += v; tot += acc[k]; if (k >= kHf) hf += acc[k]; }
  const n = N / 2 - lo;
  return { flat: Math.exp(ls / n) / (s / n), hf: tot > 0 ? hf / tot : 0 };
}

// Het patroon van de nieuwe opnamen (29-11): de TTS laat een ruisvloer van ca. -45 dBFS na het laatste woord staan,
// de opnameketen snijdt die op een vaste drempel (-45 dB) af en dat laat een plateau van 50 tot 250 ms ruis dat
// plotseling in digitale stilte valt. "ruisplateau" = de aaneengesloten frames aan het eind onder LAAG dBFS.
export const LAAG = -38;       // onder dit niveau (dBFS, 10 ms RMS) is een frame ruis of uitdoving, geen spraak
export const AUDIBLE = -70;    // onder dit niveau is een frame digitale stilte
export function analyseClip(x) {
  const nF = Math.floor(x.length / FR);
  const lv = new Float64Array(nF);
  for (let f = 0; f < nF; f++) lv[f] = rmsDb(x, f * FR, (f + 1) * FR);
  const sorted = [...lv].sort((p, q) => p - q);
  const speechDb = sorted[Math.floor(nF * 0.9)] ?? -99;
  let aud = -1, first = -1;
  for (let f = 0; f < nF; f++) { if (lv[f] > AUDIBLE) aud = f; if (first < 0 && lv[f] > LAAG) first = f; }
  const out = { samples: x.length, dur: x.length / SR, speechDb: +speechDb.toFixed(1) };
  if (aud < 0 || first < 0) { out.leeg = true; return out; }
  // laatste frame boven LAAG = het echte spraakeinde; daarna volgt het ruisplateau
  let last = aud; while (last > first && lv[last] <= LAAG) last--;
  // een ruisstoot na een lange stilte (>= 120 ms onder -50 dB), zwakker dan de spraak - 20 dB, is geen spraak: neem het frame voor de stilte
  for (let guard = 0; guard < 4; guard++) {
    let s0 = last; while (s0 > first && lv[s0 - 1] > -52) s0--;
    if (last - s0 > 50) break;
    let mx = -99; for (let f = s0; f <= last; f++) mx = Math.max(mx, lv[f]);
    let p = s0 - 1; while (p > first && lv[p] <= LAAG) p--;
    if (p > first && s0 - p - 1 >= 12 && mx < speechDb - 20) last = p; else break;
  }
  // een vlakke ruisvloer vlak boven de grens (< -36 dB, verschil tussen frames <= 2 dB, minstens 5 frames) hoort ook bij de staart
  { let f = last; while (f - 1 > first && lv[f - 1] < -36 && Math.abs(lv[f - 1] - lv[f]) <= 2) f--; if (last - f >= 5) last = f - 1; }
  const plat = aud - last;                       // frames ruis na het spraakeinde (tot de digitale stilte)
  out.platMs = plat * 10;
  out.env = Array.from(lv.slice(Math.max(0, nF - 60)), (v) => Math.max(-100, Math.round(v))); // laatste 600 ms, 10 ms per punt
  out.envStart = Math.max(0, nF - 60) * FR / SR;
  out.speechEnd = (last + 1) * FR / SR;
  out.audEnd = (aud + 1) * FR / SR;
  out.tailSilence = (x.length - (aud + 1) * FR) / SR; // digitale stilte aan het eind
  out.endLvl = lv[aud];                          // niveau van het laatste hoorbare frame
  out.platLvl = plat ? lv.slice(last + 1, aud + 1).reduce((p, q) => p + q, 0) / plat : -99; // gemiddeld ruisniveau in het plateau
  out.platMax = plat ? Math.max(...lv.slice(last + 1, aud + 1)) : -99;
  out.platRel = plat ? out.platMax - speechDb : -99;
  // het ruisdeel zelf: het plateau zonder de eerste 3 frames (de natuurlijke uitdoving van het woord)
  const hiss = lv.slice(last + 4, aud + 1);
  out.hissMs = hiss.length * 10;
  out.hissMax = hiss.length ? Math.max(...hiss) : -99;
  out.hissRel = hiss.length ? out.hissMax - speechDb : -99;
  // hoe plat is het plateau: spreiding van het niveau (dB) in het plateau zonder de eerste 3 frames (uitdoving)
  { const z = lv.slice(last + 4, aud + 1); if (z.length >= 3) { const m = z.reduce((p, q) => p + q, 0) / z.length; out.platSd = Math.sqrt(z.reduce((p, q) => p + (q - m) ** 2, 0) / z.length); } else out.platSd = null; }
  const a0 = (last + 4) * FR, a1 = (aud + 1) * FR;
  if (a1 - a0 >= 600) { const sp = spectrum(x, a0, a1); out.platFlat = sp.flat; out.platHf = sp.hf; out.platZcr = zcr(x, a0, a1); }
  // de sprong naar stilte: niveau van het laatste hoorbare frame tegenover het spraakniveau
  out.stap = out.endLvl - (aud + 1 < nF ? Math.max(lv[aud + 1], -90) : -90);
  out.dc = dcOf(x, 0, x.length);
  // stoot na een stilte (het oude patroon, voice_tailfix.py): frames boven LAAG na een gat van 120 ms
  { let gap = 0, burst = 0; for (let f = last + 1; f < nF; f++) { if (lv[f] <= -55) gap++; else if (gap >= 12) burst++; } out.burstFrames = burst; }
  // tik (alleen melden): grootste sprong tussen twee samples in de laatste 12 ms van het hoorbare deel, tegenover de rms daar
  let jump = 0; const e1 = Math.min(x.length, (aud + 1) * FR), k0 = Math.max(1, e1 - 288);
  for (let i = k0; i < e1; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]));
  const r = Math.sqrt(Math.pow(10, rmsDb(x, k0, e1) / 10)) * 32768;
  out.endJump = jump / 32768; out.endClick = r > 1 ? jump / r : 0;
  out.lastLoud = rmsDb(x, Math.max(0, e1 - 480), e1);
  // hard einde: amplitude (0..1) in de laatste 2 ms voor de digitale stilte; een uitgefade eind ligt hier onder 0,01
  { let m = 0; for (let i = Math.max(0, e1 - 48); i < e1; i++) m = Math.max(m, Math.abs(x[i])); out.endAmp = m / 32768; }
  return out;
}

// Eén score (hoger = erger) en de redenen. Drempels staan in docs/TTS-RUIS-29-11.md.
export const DREMPEL = { hissMs: 40, hissMax: -60, burst: 3, endAmp: 0.01 };
export function beoordeel(a) {
  const r = [];
  let score = 0;
  if (a.leeg) return { score: 0, redenen: ['leeg'] };
  if (a.dur < 0.2) { r.push('te kort'); score += 5; }
  if (a.hissMs >= DREMPEL.hissMs && a.hissMax > DREMPEL.hissMax) {
    r.push(`ruis ${a.hissMs} ms tot ${a.hissMax.toFixed(0)} dB (${a.hissRel.toFixed(0)} dB onder spraak), valt ${a.stap.toFixed(0)} dB in stilte`);
    score += 1 + a.hissMs / 60 + (a.hissMax - DREMPEL.hissMax) / 4;
  }
  if (a.burstFrames >= DREMPEL.burst) { r.push(`stoot na stilte ${a.burstFrames} fr`); score += 3; }
  if (a.endAmp > DREMPEL.endAmp) { r.push(`hard einde zonder uitdoving (${(a.endAmp * 100).toFixed(1)}% van vol)`); score += 1 + a.endAmp * 100; }
  if (Math.abs(a.dc) > 0.004) { r.push(`DC ${(a.dc * 100).toFixed(2)}%`); score += 1; }
  return { score: +score.toFixed(2), redenen: r };
}

const FADE = Math.round(0.03 * SR), HOLD = Math.round(0.02 * SR), PAD = Math.round(0.12 * SR);
// Nieuwe samples: spraak tot het laatste frame boven LAAG, 20 ms nahouden, 30 ms fade, 120 ms stilte.
export function repareer(x, a) {
  let end = Math.min(x.length, Math.round(a.speechEnd * SR) + HOLD);
  // een clip die zelf hard eindigt (de opname is daar afgekapt): de fade moet over het echte einde van de inhoud lopen
  let echt = end; while (echt > 0 && Math.abs(x[echt - 1]) < 16) echt--;
  end = Math.min(end, echt);
  const y = new Int16Array(end + PAD);
  y.set(x.subarray(0, end));
  const f = Math.min(FADE, end);
  for (let i = 0; i < f; i++) { const g = 0.5 - 0.5 * Math.cos(Math.PI * i / f); y[end - 1 - i] = Math.round(y[end - 1 - i] * g); }
  return y;
}


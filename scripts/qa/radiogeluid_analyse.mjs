// Keuring van het radiogeluid (kwaliteitsronde 0.70, F4i): leest de uitvoer van
//   node scripts/qa/tester_bugs.mjs --check=radiogeluid --out=<map>
// (result.json met de opgenomen segmenten van scripts/qa/radiotap.js) en keurt per segment met vaste drempels (DREMPELS hieronder):
//   klik      : geen sprong van sample tot sample (tweede differentie ver boven de omgeving) in het muziekpad (radio, zwiep), niet meer
//               dan in de rust van dezelfde run
//   clip      : geen sample boven 0,99 (de limiter moet het opvangen)
//   gat       : geen stilte van meer dan 150 ms in het muziekpad terwijl de radio aan staat
//   zwiep     : de afstemzwiep duurt ~0,22 s (0,15 tot 0,40) en is niet harder dan de muziek vlak ervoor (en niet onhoorbaar zacht)
//   midden    : een nieuw nummer na een wissel begint niet op 0 (een nummer van 70 s of langer)
//   overlap   : na de overgang speelt nog maar één nummer (overlap hoogstens wachten + crossfade)
//   harde-stop: een nummer wordt nooit gepauzeerd terwijl het nog hoorbaar is (gain > 0,05 en de muziekbus open)
//   sprong    : de eigen gain van een spelend nummer springt nooit meer dan 0,15 in één keer
//   ident     : de DJ-ident komt 1,1 s na de laatste tik (0,8 tot 2,0 s) en nooit tijdens het doortikken
//   volume-0  : muziekvolume 0 geeft een stil muziekpad, ook bij een wissel (de zwiep loopt door de muziekbus)
// Schrijft <map>/radiogeluid/<segment>.wav (16 bit stereo, de uitgang) en <segment>-muziekpad.wav, keuring.json en golfvorm.svg (golfvorm, muziekpad, zwiep en klikken per
// segment). Exit 1 als een keuring faalt, exit 3 als het spel te traag liep om te keuren (mediaan < minFps beelden per seconde). Gebruik: node scripts/qa/radiogeluid_analyse.mjs --in=<map> [--svg=<pad>] [--wav=0]
// De rekenregels zijn puur en geëxporteerd; scripts/radiogeluid_analyse_test.mjs bewijst ze op synthetische signalen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DREMPELS = Object.freeze({
  klikFactor: 12,        // |tweede differentie| boven 12x de mediaan van de omgeving (±20 ms)...
  klikMin: 0.04,         // ...en boven 0,04 absoluut (onder -28 dBFS hoor je geen tik)
  klikPerSegment: 0,     // klikken die in de rust (zonder wissel) niet voorkomen
  clip: 0.99,
  gatMs: 150,
  stilRms: 1e-4,         // -80 dBFS: stil
  zwiepMinS: 0.15, zwiepMaxS: 0.40,
  zwiepMaxDb: -3,        // de zwiep blijft duidelijk onder de muziek (RMS van de zwiep tegen het gewone muziekniveau van de run)
  zwiepMinDb: -24,       // en wel te horen
  middenMinS: 3,
  overlapMaxS: 2.0,      // SWITCH_WAIT_MAX_S (1,5) + SWITCH_FADE_S (0,25) + een audioblok
  hardeStopGain: 0.05,
  sprongMax: 0.15,
  identMinS: 0.8, identMaxS: 2.0,
  minFps: 4,             // daaronder is de run te traag om te keuren (exit 3, niet 1): opnieuw draaien als de machine rustig is
});

// ---- signaal ----------------------------------------------------------------------------------------------------------------------

export function decodeInt16(b64) {
  const buf = Buffer.from(b64 || '', 'base64');
  const i16 = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 2));
  const f = new Float32Array(i16.length);
  for (let i = 0; i < i16.length; i++) f[i] = i16[i] / 32767;
  return f;
}

export function rms(x, a = 0, b = x.length) {
  let s = 0; const n = Math.max(1, b - a);
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return Math.sqrt(s / n);
}
export const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

const median = (arr) => { if (!arr.length) return 0; const s = [...arr].sort((p, q) => p - q); return s[s.length >> 1]; };

// Klikken: plekken waar de tweede differentie ver boven die van de omgeving uitsteekt, ook boven die van de 1 tot 10 ms ervoor en
// erna. Een stap of een knip in het signaal geeft één losse piek; een aanslag in de muziek (een drum, een medeklinker) blijft daarna
// nog ruw (de galm, de ruis van een bekken) en telt dus niet. Geeft [{ t (s), score, d2 }], hoogstens één per 5 ms.
export function findClicks(x, sr, { factor = DREMPELS.klikFactor, min = DREMPELS.klikMin } = {}) {
  const n = x.length;
  if (n < 8) return [];
  const W = Math.max(16, Math.round(sr * 0.0025)); // vensters van 2,5 ms
  const nw = Math.floor(n / W);
  const winMean = new Float32Array(nw);
  const d2 = new Float32Array(n);
  for (let i = 2; i < n; i++) d2[i] = Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]);
  for (let w = 0; w < nw; w++) { let s = 0; for (let i = w * W; i < (w + 1) * W; i++) s += d2[i]; winMean[w] = s / W; }
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + d2[i];
  const mean = (a, b) => { a = Math.max(0, a); b = Math.min(n, b); return b > a ? (cum[b] - cum[a]) / (b - a) : 0; };
  const n1 = Math.round(sr * 0.001), n10 = Math.round(sr * 0.01);
  const R = 8; // ±8 vensters = ±20 ms
  const out = [];
  let lastAt = -Infinity;
  for (let w = 0; w < nw; w++) {
    const around = [];
    for (let k = w - R; k <= w + R; k++) if (k >= 0 && k < nw && Math.abs(k - w) > 1) around.push(winMean[k]);
    const base = Math.max(median(around), 1e-6);
    for (let i = w * W; i < (w + 1) * W; i++) {
      if (d2[i] > min && d2[i] > factor * base && i - lastAt > sr * 0.005) {
        const near = Math.max(base, mean(i - n10, i - n1), mean(i + n1, i + n10));
        if (d2[i] <= factor * near) continue;
        out.push({ t: Math.round((i / sr) * 10000) / 10000, score: Math.round((d2[i] / near) * 10) / 10, d2: Math.round(d2[i] * 10000) / 10000 });
        lastAt = i;
      }
    }
  }
  return out;
}

// Een envelop [rms0, piek0, rms1, piek1, ...] per `env` samples: de langste reeks stille blokken tussen [a, b) seconden, in ms.
export function longestSilenceMs(envArr, env, sr, { from = 0, to = Infinity, stil = DREMPELS.stilRms } = {}) {
  const blockS = env / sr;
  let best = 0, run = 0;
  for (let k = 0; k * 2 < envArr.length; k++) {
    const t = k * blockS;
    if (t < from || t >= to) { run = 0; continue; }
    if (envArr[k * 2] < stil) { run++; if (run > best) best = run; } else run = 0;
  }
  return Math.round(best * blockS * 1000);
}

// De zwiep in een envelop: aaneengesloten stukken boven 10% van de piek. Geeft [{ t, dur, rms }] (rms over het stuk).
export function tuneBursts(envArr, env, sr, { rel = 0.1, minRms = 1e-4, joinS = 0.04, minS = 0.03 } = {}) {
  const blockS = env / sr;
  let peak = 0;
  for (let k = 0; k * 2 < envArr.length; k++) peak = Math.max(peak, envArr[k * 2]);
  if (peak < minRms) return [];
  const thr = peak * rel;
  const out = [];
  let start = -1, sum = 0, cnt = 0;
  const close = (k) => { out.push({ t: Math.round(start * blockS * 1000) / 1000, dur: Math.round((k - start) * blockS * 1000) / 1000, rms: Math.sqrt(sum / Math.max(1, cnt)) }); start = -1; sum = 0; cnt = 0; };
  for (let k = 0; k * 2 < envArr.length; k++) {
    const v = envArr[k * 2];
    if (v > thr) { if (start < 0) start = k; sum += v * v; cnt++; } else if (start >= 0) close(k);
  }
  if (start >= 0) close(envArr.length / 2);
  // de ruis zakt soms even onder de grens (en de fluittoon begint zacht): stukjes dichter dan joinS bij elkaar zijn één zwiep
  const merged = [];
  for (const b of out) {
    const last = merged[merged.length - 1];
    if (last && b.t - (last.t + last.dur) < joinS) {
      const d = Math.round((b.t + b.dur - last.t) * 1000) / 1000;
      last.rms = Math.sqrt((last.rms ** 2 * last.dur + b.rms ** 2 * b.dur) / Math.max(1e-9, last.dur + b.dur)); last.dur = d;
    } else merged.push({ ...b });
  }
  return merged.filter((b) => b.dur >= minS);
}

// RMS van een envelop over [from, to) seconden
export function envRms(envArr, env, sr, from = 0, to = Infinity) {
  const blockS = env / sr;
  let s = 0, c = 0;
  for (let k = 0; k * 2 < envArr.length; k++) { const t = k * blockS; if (t >= from && t < to) { s += envArr[k * 2] ** 2; c++; } }
  return c ? Math.sqrt(s / c) : 0;
}

// Uit het statuslog ([sampleIndex, [[id, gain, currentTime], ...]]): hoe lang speelden er twee of meer nummers tegelijk (langste stuk, s),
// en waar begon elk nummer dat er nieuw bij kwam (currentTime bij de eerste keer).
export function overlapAndStarts(state, sr) {
  let longest = 0, runStart = null, lastT = 0;
  const seen = new Set();
  const starts = [];
  for (let k = 0; k < state.length; k++) {
    const [idx, playing] = state[k];
    const t = idx / sr;
    if (k === 0) for (const p of playing) seen.add(p[0]);
    else for (const p of playing) if (!seen.has(p[0])) { seen.add(p[0]); starts.push({ t: Math.round(t * 1000) / 1000, id: p[0], pos: p[2] }); }
    if (playing.length > 1) { if (runStart === null) runStart = t; longest = Math.max(longest, t - runStart); } else runStart = null;
    lastT = t;
  }
  const lastPlaying = state.length ? state[state.length - 1][1].length : 0;
  return { overlapS: Math.round(longest * 1000) / 1000, starts, eindSpelend: lastPlaying, duurS: lastT };
}

// ---- keuring van één segment ------------------------------------------------------------------------------------------------------

// De stukken waar de radio zelf iets met het geluid doet: blokken met twee nummers of een nummer onder volle gain (statuslog), elke
// pause() en de tijd rond Shift+N (de muziekbus loopt dan), met 60 ms marge. Samengevoegd tot [van, tot] in seconden.
export function transitionWindows(seg, sr, pad = 0.06) {
  const raw = [];
  const blockS = (seg.state && seg.state.length > 1) ? (seg.state[1][0] - seg.state[0][0]) / sr : 0.043;
  for (const e of seg.state || []) {
    const playing = e[1] || [];
    if (playing.length > 1 || playing.some((p) => p[1] < 0.99)) raw.push([e[0] / sr - blockS - pad, e[0] / sr + blockS + pad]);
  }
  for (const p of seg.pauses || []) raw.push([p.t - pad, p.t + pad]);
  for (const [l, t] of seg.marks || []) if (l.startsWith('Shift+N')) raw.push([t - pad, t + 2 + pad]);
  raw.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const w of raw) { const last = out[out.length - 1]; if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]); else out.push([Math.max(0, w[0]), w[1]]); }
  return out;
}

const markTimes = (seg, label) => (seg.marks || []).filter(([l]) => l === label).map(([, t]) => t);

export function judgeSegment(seg, { rustKlikken = null, muziekRms = 0, busGain = 1 } = {}) {
  const sr = seg.sr;
  const L = seg.Lf || decodeInt16(seg.L), R = seg.Rf || decodeInt16(seg.R);
  const M = seg.Mf || (seg.M ? decodeInt16(seg.M) : null);
  const res = { naam: seg.name, duurS: Math.round((L.length / sr) * 100) / 100, checks: {}, info: {} };
  const ok = (k, pass, detail) => { res.checks[k] = { ok: !!pass, ...detail }; };
  // klik: op het muziekpad (de radio zelf, zonder de geluiden van de stad); zonder muziekpad op de uitgang. Geoordeeld wordt alleen
  // waar de radio iets doet (een overgang: twee nummers of een gain onder 1 in het statuslog, een pause(), het aan- en uitzetten),
  // met 60 ms marge; daarbuiten is een losse piek een aanslag in de muziek zelf (staat als info in het rapport)
  const clicks = (M ? findClicks(M, sr) : [...findClicks(L, sr), ...findClicks(R, sr)]).sort((a, b) => a.t - b.t);
  const win = transitionWindows(seg, sr);
  const inWin = clicks.filter((c) => win.some(([a, b]) => c.t >= a && c.t <= b));
  res.info.klikken = clicks.slice(0, 20);
  res.info.overgangen = win.map(([a, b]) => [Math.round(a * 1000) / 1000, Math.round(b * 1000) / 1000]);
  const extra = rustKlikken === null ? inWin.length : Math.max(0, inWin.length - Math.floor(rustKlikken * win.reduce((t, [a, b]) => t + b - a, 0)));
  ok('klik', extra <= DREMPELS.klikPerSegment, { inOvergang: inWin.length, bovenRust: extra, buitenOvergang: clicks.length - inWin.length, waar: inWin.slice(0, 5) });
  // clip
  ok('clip', (seg.clip || 0) === 0 && (seg.peak || 0) <= DREMPELS.clip, { piek: seg.peak, samplesBoven: seg.clip || 0, nan: seg.nan || 0 });
  // gat: niet tussen 'Shift+N uit' en 'Shift+N aan' (+0,6 s), niet bij volume 0
  const uit = markTimes(seg, 'Shift+N uit')[0], aan = markTimes(seg, 'Shift+N aan')[0];
  if (seg.name !== 'muziek-0') {
    let gat = 0;
    if (uit !== undefined && aan !== undefined) gat = Math.max(longestSilenceMs(seg.music, seg.env, sr, { to: uit }), longestSilenceMs(seg.music, seg.env, sr, { from: aan + 1.2 }));
    else gat = longestSilenceMs(seg.music, seg.env, sr);
    ok('gat', gat <= DREMPELS.gatMs, { langsteStilteMs: gat });
  }
  // zwiep
  // de zwiep tegen de muziek vlak ervoor (0,7 tot 0,1 s): de zwiep is gemeten vóór de muziekbus, de muziek erna; de stand van de bus
  // (statuslog) brengt ze op één lijn. Zonder muziek ervoor telt de muziek uit de rust.
  const busAt = (t) => { let b = null; for (const e of seg.state || []) { if (e[0] / sr > t) break; if (Number.isFinite(e[2])) b = e[2]; } return b !== null ? b : busGain; };
  const bursts = tuneBursts(seg.tune, seg.env, sr);
  res.info.zwiepen = bursts.map((b) => {
    const before = envRms(seg.music, seg.env, sr, Math.max(0, b.t - 0.7), b.t - 0.1);
    const bus = busAt(b.t);
    // het oordeel gaat tegen het gewone muziekniveau van de run (muziekRms: de mediaan over de rust en de muziek vóór elke zwiep, dus
    // over meerdere nummers); tegen de muziek vlak ervoor staat erbij (een stil stukje in een nummer zegt weinig over de zwiep)
    return { ...b, bus, muziekVoor: Math.round(before * 1e5) / 1e5,
      db: muziekRms > 0 ? Math.round(db((b.rms * bus) / muziekRms) * 10) / 10 : null,
      dbVlakErvoor: before > DREMPELS.stilRms ? Math.round(db((b.rms * bus) / before) * 10) / 10 : null };
  });
  if (bursts.length && seg.name !== 'muziek-0') {
    const durOk = bursts.every((b) => b.dur >= DREMPELS.zwiepMinS && b.dur <= DREMPELS.zwiepMaxS * Math.max(1, Math.round(b.dur / 0.3)));
    const dbs = res.info.zwiepen.map((b) => b.db).filter((v) => v !== null);
    const lvlOk = dbs.every((v) => v <= DREMPELS.zwiepMaxDb && v >= DREMPELS.zwiepMinDb);
    ok('zwiep', durOk && lvlOk, { aantal: bursts.length, duurS: bursts.map((b) => b.dur), tovMuziekDb: dbs });
  }
  // midden, overlap
  if (seg.state && seg.state.length) {
    const o = overlapAndStarts(seg.state, sr);
    res.info.nieuweNummers = o.starts;
    if (o.starts.length) ok('midden', o.starts.every((s) => s.pos >= DREMPELS.middenMinS || s.pos === null), { posities: o.starts.map((s) => s.pos) });
    ok('overlap', o.overlapS <= DREMPELS.overlapMaxS && o.eindSpelend <= 1, { langsteOverlapS: o.overlapS, eindSpelend: o.eindSpelend });
  }
  // harde stop
  // wat er werkelijk klonk: de eigen gain maal de muziekbus t.o.v. zijn gewone stand (radio uit: de bus is al dicht)
  const hard = (seg.pauses || []).filter((p) => p.gain * (Number.isFinite(p.bus) ? Math.min(1, p.bus / Math.max(busGain, 1e-6)) : 1) > DREMPELS.hardeStopGain);
  ok('harde-stop', hard.length === 0, { aantal: hard.length, voorbeelden: hard.slice(0, 5) });
  // sprong
  const jumps = (seg.steps || []).filter((s) => Math.abs(s.to - s.from) > DREMPELS.sprongMax);
  res.info.gainStappen = (seg.steps || []).length;
  ok('sprong', jumps.length === 0, { aantal: jumps.length, grootste: jumps.length ? Math.max(...jumps.map((s) => Math.round(Math.abs(s.to - s.from) * 1000) / 1000)) : 0, voorbeelden: jumps.slice(0, 5) });
  // ident: in 'ident' komt hij na 'blijf'; tijdens het tikken (snel en langzaam binnen 1,1 s) niet
  const mumbles = (seg.mumbles || []).map((m) => m.t);
  if (seg.name === 'ident') {
    const blijf = markTimes(seg, 'blijf')[0];
    const firstN = markTimes(seg, 'N')[0];
    const tijdensTikken = mumbles.filter((t) => t >= firstN && t < blijf + 0.5).length;
    const na = mumbles.filter((t) => t >= blijf);
    // in speltijd als die er is (de ident telt world.time; een traag beeld rekt de echte tijd op), anders in audiotijd
    const wtMumbles = (seg.mumbles || []).filter((m) => Number.isFinite(m.wt) && m.t >= blijf);
    const delay = Number.isFinite(seg.blijfWt) && wtMumbles.length ? Math.round((wtMumbles[0].wt - seg.blijfWt) * 1000) / 1000
      : na.length ? Math.round((na[0] - blijf) * 1000) / 1000 : null;
    // de laatste tik is vlak voor 'blijf' (loslaten): de wachttijd telt vanaf daar
    // geen ident terwijl de radio niet mocht praten (er liep een stem: speech.js radioMayTalk) is goed gedrag, geen fout; dan telt alleen
    // dat hij niet tijdens het tikken kwam
    const mag = (seg.magPraten || []).filter(([t]) => t >= DREMPELS.identMinS - 0.3 && t <= DREMPELS.identMaxS);
    const stemBezig = delay === null && mag.length > 0 && mag.every(([, v]) => !v);
    ok('ident', tijdensTikken === 0 && (stemBezig || (delay !== null && delay >= DREMPELS.identMinS && delay <= DREMPELS.identMaxS)), { tijdensTikken, naBlijvenS: delay, ...(stemBezig ? { stemBezig: true } : {}) });
  } else if (seg.name === 'n-snel') {
    const ns = markTimes(seg, 'N');
    const tijdens = mumbles.filter((t) => t >= ns[0] && t < ns[ns.length - 1] + 0.5).length;
    ok('ident', tijdens === 0, { tijdensTikken: tijdens, totaal: mumbles.length });
  }
  // volume 0
  if (seg.name === 'muziek-0') {
    const v0 = markTimes(seg, 'volume 0')[0] || 0;
    const r = envRms(seg.music, seg.env, sr, v0 + 1.0);
    let peak = 0;
    for (let k = 0; k * 2 < seg.music.length; k++) if (k * seg.env / sr >= v0 + 1.0) peak = Math.max(peak, seg.music[k * 2 + 1]);
    ok('volume-0', r < DREMPELS.stilRms && peak < 1e-3, { rms: r, piek: peak });
  }
  res.ok = Object.values(res.checks).every((c) => c.ok);
  return res;
}

// ---- wav en grafiek ---------------------------------------------------------------------------------------------------------------

export function wavStereo16(L, R, sr) {
  const n = Math.min(L.length, R.length);
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4);
  }
  return buf;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Kleine meervoudige grafiek: per segment de golfvorm van de uitgang (min/max per 5 ms, grijs), de RMS van het muziekpad (blauw) en
// van de zwiep (oranje) op dezelfde lineaire schaal, de marks (stippellijn met label) en gevonden klikken (rood streepje).
export function svgChart(segs, judged) {
  const Wd = 860, H = 96, padL = 170, padT = 28, gap = 22;
  const tMax = Math.max(...segs.map((s) => (s.Lf.length / s.sr)));
  const plotW = Wd - padL - 16;
  const x = (t) => padL + (t / tMax) * plotW;
  const totalH = padT + segs.length * (H + gap) + 44;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${totalH}" width="${Wd}" height="${totalH}" font-family="system-ui, sans-serif" font-size="11">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="${padL}" y="16" font-size="13" fill="#191919" font-weight="600">Radio F3q op de echte uitgang (F4i): golfvorm, muziekpad en afstemzwiep per moment</text>`];
  segs.forEach((s, si) => {
    const y0 = padT + si * (H + gap), mid = y0 + H / 2;
    const j = judged[si];
    const bad = Object.entries(j.checks).filter(([, c]) => !c.ok).map(([k]) => k);
    parts.push(`<text x="4" y="${mid - 4}" fill="#191919" font-weight="600">${esc(s.name)}</text>`);
    parts.push(`<text x="4" y="${mid + 10}" fill="${bad.length ? '#b3261e' : '#666666'}">${bad.length ? '✗ ' + esc(bad.slice(0, 2).join(', ')) : '✓ alles binnen'}</text>`);
    if (bad.length > 2) parts.push(`<text x="4" y="${mid + 23}" fill="#b3261e">${esc(bad.slice(2).join(', '))}</text>`);
    parts.push(`<line x1="${padL}" x2="${padL + plotW}" y1="${mid}" y2="${mid}" stroke="#e5e5e5"/>`);
    // golfvorm min/max per 5 ms
    const step = Math.max(1, Math.round(s.sr * 0.005));
    let top = '', bot = '';
    for (let i = 0; i < s.Lf.length; i += step) {
      let mn = 0, mx = 0;
      for (let k = i; k < i + step && k < s.Lf.length; k++) { const v = (s.Lf[k] + s.Rf[k]) / 2; if (v < mn) mn = v; if (v > mx) mx = v; }
      const xx = x(i / s.sr).toFixed(1);
      top += `${xx},${(mid - mx * H / 2).toFixed(1)} `; bot = `${xx},${(mid - mn * H / 2).toFixed(1)} ` + bot;
    }
    parts.push(`<polygon points="${top}${bot}" fill="#c9c9c9"/>`);
    const line = (envArr, color) => {
      let pts = '';
      const blockS = s.env / s.sr;
      for (let k = 0; k * 2 < envArr.length; k += 4) pts += `${x(k * blockS).toFixed(1)},${(mid - Math.min(1, envArr[k * 2] * 1.41) * H / 2).toFixed(1)} `;
      parts.push(`<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`);
    };
    line(s.music, '#257de0');
    line(s.tune, '#f47230');
    for (const [l, t] of s.marks || []) {
      parts.push(`<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${y0}" y2="${y0 + H}" stroke="#666666" stroke-dasharray="3 3"/>`);
      parts.push(`<text x="${(x(t) + 2).toFixed(1)}" y="${y0 + 9}" fill="#666666" font-size="9">${esc(l)}</text>`);
    }
    const win = j.info.overgangen || [];
    for (const c of j.info.klikken || []) {
      const inWin = win.some(([a, b]) => c.t >= a && c.t <= b);
      parts.push(`<line x1="${x(c.t).toFixed(1)}" x2="${x(c.t).toFixed(1)}" y1="${y0 + H - 10}" y2="${y0 + H}" stroke="${inWin ? '#b3261e' : '#9c9c9c'}" stroke-width="2"/>`);
    }
  });
  const ly = totalH - 26;
  parts.push(`<rect x="${padL}" y="${ly - 8}" width="14" height="8" fill="#c9c9c9"/><text x="${padL + 18}" y="${ly}" fill="#191919">uitgang (golfvorm)</text>`);
  parts.push(`<line x1="${padL + 140}" x2="${padL + 154}" y1="${ly - 4}" y2="${ly - 4}" stroke="#257de0" stroke-width="2"/><text x="${padL + 158}" y="${ly}" fill="#191919">muziekpad (RMS)</text>`);
  parts.push(`<line x1="${padL + 270}" x2="${padL + 284}" y1="${ly - 4}" y2="${ly - 4}" stroke="#f47230" stroke-width="2"/><text x="${padL + 288}" y="${ly}" fill="#191919">afstemzwiep (RMS, voor de muziekbus)</text>`);
  parts.push(`<line x1="${padL + 500}" x2="${padL + 500}" y1="${ly - 9}" y2="${ly}" stroke="#b3261e" stroke-width="2"/><text x="${padL + 506}" y="${ly}" fill="#191919">klik in overgang</text>`);
  parts.push(`<line x1="${padL + 600}" x2="${padL + 600}" y1="${ly - 9}" y2="${ly}" stroke="#9c9c9c" stroke-width="2"/><text x="${padL + 606}" y="${ly}" fill="#191919">piek in de muziek</text>`);
  parts.push(`<text x="${padL}" y="${ly + 14}" fill="#666666">tijd: 0 tot ${tMax.toFixed(1)} s per rij</text>`);
  parts.push('</svg>');
  return parts.join('\n');
}

// ---- alles ------------------------------------------------------------------------------------------------------------------------

export function judgeRun(r) {
  const segs = (r.segs || []).map((s) => ({ ...s, Lf: decodeInt16(s.L), Rf: decodeInt16(s.R), Mf: s.M ? decodeInt16(s.M) : null }));
  const rust = segs.find((s) => s.name === 'rust');
  let rustKlikken = null, muziekRms = 0;
  if (rust) {
    const c = rust.Mf ? findClicks(rust.Mf, rust.sr).length : findClicks(rust.Lf, rust.sr).length + findClicks(rust.Rf, rust.sr).length;
    rustKlikken = c / (rust.Lf.length / rust.sr);
    muziekRms = envRms(rust.music, rust.env, rust.sr);
  }
  // het gewone muziekniveau: de mediaan van de rust en van de muziek vlak vóór elke zwiep (meerdere nummers, niet één stil stukje)
  const levels = muziekRms > 0 ? [muziekRms] : [];
  for (const s of segs) {
    if (s.name === 'muziek-0') continue;
    for (const b of tuneBursts(s.tune, s.env, s.sr)) { const v = envRms(s.music, s.env, s.sr, Math.max(0, b.t - 0.7), b.t - 0.1); if (v > DREMPELS.stilRms) levels.push(v); }
  }
  if (levels.length) muziekRms = [...levels].sort((a, b) => a - b)[levels.length >> 1];
  const busGain = r.start && r.start.audio && Number.isFinite(r.start.audio.musicBus) ? r.start.audio.musicBus : 1;
  for (const s of segs) {
    const p = (r.segmenten || []).find((x) => x.name === s.name);
    if (p) { if (p.magPraten) s.magPraten = p.magPraten; if (Number.isFinite(p.blijfWt)) s.blijfWt = p.blijfWt; s.fps = p.fps; }
  }
  const judged = segs.map((s) => { const j = judgeSegment(s, { rustKlikken, muziekRms, busGain }); j.info.fps = s.fps; return j; });
  // onder last (andere Electron-runs op dezelfde machine) loopt het spel op een paar beelden per seconde: dan zegt de keuring weinig
  const fpsList = segs.map((s) => s.fps).filter(Number.isFinite).sort((a, b) => a - b);
  const traag = fpsList.length && fpsList[fpsList.length >> 1] < DREMPELS.minFps;
  return { traag, fpsMediaan: fpsList.length ? fpsList[fpsList.length >> 1] : null, segs, judged, rustKlikkenPerS: rustKlikken, muziekRms, busGain, ok: judged.length > 0 && judged.every((j) => j.ok) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const IN = path.resolve(arg('in', '.'));
  const raw = JSON.parse(fs.readFileSync(path.join(IN, 'result.json'), 'utf8'));
  const r = raw.results ? raw.results.radiogeluid : raw;
  if (!r || !r.segs) { console.error('geen radiogeluid-segmenten in', IN, r && r.fout ? r.fout : ''); process.exit(2); }
  const { segs, judged, rustKlikkenPerS, muziekRms, busGain, ok, traag, fpsMediaan } = judgeRun(r);
  const OUT = path.join(IN, 'radiogeluid');
  fs.mkdirSync(OUT, { recursive: true });
  if (arg('wav', '1') !== '0') {
    for (const s of segs) {
      fs.writeFileSync(path.join(OUT, `${s.name}.wav`), wavStereo16(s.Lf, s.Rf, s.sr));
      if (s.Mf) fs.writeFileSync(path.join(OUT, `${s.name}-muziekpad.wav`), wavStereo16(s.Mf, s.Mf, s.sr));
    }
  }
  const report = { ok, traag, fpsMediaan, drempels: DREMPELS, rustKlikkenPerS, muziekRms, busGain, start: r.start, tunes: r.tunes, segmenten: judged, pagina: r.segmenten, fouten: r.fouten };
  fs.writeFileSync(path.join(OUT, 'keuring.json'), JSON.stringify(report, null, 1));
  fs.writeFileSync(arg('svg', path.join(OUT, 'golfvorm.svg')), svgChart(segs, judged));
  for (const j of judged) {
    const bad = Object.entries(j.checks).filter(([, c]) => !c.ok);
    console.log(`${j.ok ? 'OK  ' : 'FOUT'} ${j.naam.padEnd(11)} ${bad.length ? bad.map(([k, c]) => `${k} ${JSON.stringify(c)}`).join(' | ') : Object.keys(j.checks).join(', ')}`);
  }
  console.log(`rust: ${rustKlikkenPerS === null ? '-' : rustKlikkenPerS.toFixed(2)} klik/s, muziek RMS ${muziekRms.toFixed(4)}, bus ${busGain}; uitvoer ${OUT}`);
  if (traag) { console.log(`TE TRAAG: mediaan ${fpsMediaan} beelden per seconde (< ${DREMPELS.minFps}); de keuring is niet betrouwbaar, draai opnieuw op een rustige machine`); process.exit(3); }
  process.exit(ok ? 0 : 1);
}

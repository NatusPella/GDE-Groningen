// Goedkope beeldmetrieken voor de vergelijking van een gebouwmodel met een referentiefoto (scripts/world/gebouw_beeldvergelijk.mjs).
// Alles is zuiver en deterministisch (geen willekeur), werkt op kleine beelden { w, h, rgb } en kent geen netwerk of GPU.
// De metrieken zeggen niet "goed" of "fout" maar "verdacht": een lage score is een reden om het beeld zelf te bekijken.

export const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---- kleur ---------------------------------------------------------------------------------------------------------------
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const fLab = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
export function rgb2lab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
// kleurverschil; de lichtheid telt half (de render heeft vlakke belichting, de foto zon en schaduw)
export const deltaE = (p, q) => Math.hypot(0.5 * (p[0] - q[0]), p[1] - q[1], p[2] - q[2]);

// Lab-punten van de pixels waar `region` 1 is (hoogstens `max` stuks, gelijkmatig gekozen)
export function labPixels(img, region, max = 3000) {
  const idx = [];
  for (let i = 0; i < img.w * img.h; i++) if (!region || region[i]) idx.push(i);
  const step = Math.max(1, Math.ceil(idx.length / max));
  const out = [];
  for (let k = 0; k < idx.length; k += step) { const i = idx[k]; out.push(rgb2lab(img.rgb[i * 3], img.rgb[i * 3 + 1], img.rgb[i * 3 + 2])); }
  return out;
}
// k-means op Lab; beginpunten uit de kwantielen van de lichtheid, dus deterministisch
export function kmeansPalette(pts, k = 4, iters = 10) {
  if (!pts.length) return [];
  const sorted = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  k = Math.min(k, sorted.length);
  let C = Array.from({ length: k }, (_, i) => sorted[Math.floor(((i + 0.5) / k) * sorted.length)].slice());
  let count = new Array(k).fill(0);
  for (let it = 0; it < iters; it++) {
    const sum = C.map(() => [0, 0, 0]); count = new Array(k).fill(0);
    for (const p of pts) {
      let b = 0, bd = Infinity;
      for (let j = 0; j < k; j++) { const d = (p[0] - C[j][0]) ** 2 + (p[1] - C[j][1]) ** 2 + (p[2] - C[j][2]) ** 2; if (d < bd) { bd = d; b = j; } }
      sum[b][0] += p[0]; sum[b][1] += p[1]; sum[b][2] += p[2]; count[b]++;
    }
    C = C.map((c, j) => (count[j] ? [sum[j][0] / count[j], sum[j][1] / count[j], sum[j][2] / count[j]] : c));
  }
  return C.map((c, j) => ({ lab: c, w: count[j] / pts.length })).filter((c) => c.w > 0).sort((a, b) => b.w - a.w);
}
export function paletteDistance(A, B) {
  if (!A.length || !B.length) return NaN;
  const one = (P, Q) => P.reduce((s, p) => s + p.w * Math.min(...Q.map((q) => deltaE(p.lab, q.lab))), 0);
  return (one(A, B) + one(B, A)) / 2;
}
export const paletteScore = (d) => (Number.isFinite(d) ? 1 / (1 + (d / 14) ** 2) : 0.5);
export const labToHex = (lab) => {
  const fy = (lab[0] + 16) / 116, fx = fy + lab[1] / 500, fz = fy - lab[2] / 200;
  const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
  const lr = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, lg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, lb = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  const g = (v) => Math.round(255 * clamp01(v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  return '#' + [g(lr), g(lg), g(lb)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

// ---- lucht en randen -------------------------------------------------------------------------------------------------------
// lucht in een foto: vanaf de bovenrand uitgroeien over pixels die blauw of wit/grijs-licht zijn en weinig textuur hebben
export function skyMask(img) {
  const { w, h, rgb } = img, sky = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  const L = (i) => lum(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
  const skyish = (i) => {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], l = L(i);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return l > 105 && (b >= r - 6 || mx - mn < 28);
  };
  const stack = [];
  for (let x = 0; x < w; x++) if (skyish(x)) { stack.push(x); seen[x] = 1; }
  while (stack.length) {
    const i = stack.pop(); sky[i] = 1;
    const x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx; if (seen[j]) continue; seen[j] = 1;
      if (skyish(j) && Math.abs(L(j) - L(i)) < 14) stack.push(j);
    }
  }
  return sky;
}
// bovenrand: per kolom de eerste rij van boven die geen lucht is (h als er niets is); `solid` = 1 voor gebouw/gevulde pixels
export function topProfile(solid, w, h) {
  const out = new Float64Array(w);
  for (let x = 0; x < w; x++) { let y = 0; while (y < h && !solid[y * w + x]) y++; out[x] = y; }
  return out;
}
// de gelijkenis van twee bovenrandprofielen op de kolommen waar het model staat (modelTop < h); schuif de foto hooguit `maxShift` kolommen.
// -> { score 0-1, shift, err (px), errAbs (px zonder schuif) }
export function topEdgeMatch(modelTop, photoTop, h, maxShift = 0.15) {
  const w = modelTop.length, cols = [];
  for (let x = 0; x < w; x++) if (modelTop[x] < h - 1) cols.push(x);
  if (cols.length < 8) return { score: 0.5, shift: 0, err: NaN, errAbs: NaN, n: cols.length };
  let mh = 0; for (const x of cols) mh = Math.max(mh, h - modelTop[x]);
  const evalShift = (s) => { let e = 0, n = 0; for (const x of cols) { const px = x + s; if (px < 0 || px >= w) continue; e += Math.abs(modelTop[x] - photoTop[px]); n++; } return n > cols.length * 0.6 ? e / n : Infinity; };
  const base = evalShift(0);
  let best = base, bs = 0;
  const lim = Math.round(w * maxShift);
  for (let s = -lim; s <= lim; s++) { const e = evalShift(s); if (e < best) { best = e; bs = s; } }
  return { score: clamp01(1 - best / (mh * 0.5 || 1)), shift: bs, err: best, errAbs: base, n: cols.length };
}

// ---- ritme (vensters en traveeen) --------------------------------------------------------------------------------------------
// gemiddelde luminantie per kolom binnen `region` en de rijen y0..y1; N monsters over de breedte van het gebied
export function columnProfile(img, region, y0, y1, x0, x1, N = 128) {
  const out = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const xa = Math.floor(x0 + ((x1 - x0) * k) / N), xb = Math.max(xa + 1, Math.floor(x0 + ((x1 - x0) * (k + 1)) / N));
    let s = 0, n = 0;
    for (let x = xa; x < xb; x++) for (let y = y0; y < y1; y++) { const i = y * img.w + x; if (region && !region[i]) continue; s += lum(img.rgb[i * 3], img.rgb[i * 3 + 1], img.rgb[i * 3 + 2]); n++; }
    out[k] = n ? s / n : NaN;
  }
  // gaten (niets zichtbaar) opvullen met het gemiddelde
  let m = 0, c = 0; for (const v of out) if (!Number.isNaN(v)) { m += v; c++; }
  m = c ? m / c : 0;
  for (let k = 0; k < N; k++) if (Number.isNaN(out[k])) out[k] = m;
  return out;
}
export function highpass(p, frac = 0.125) {
  const N = p.length, r = Math.max(2, Math.round(N * frac)), out = new Float64Array(N);
  for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(N - 1, i + r); j++) { s += p[j]; n++; } out[i] = p[i] - s / n; }
  return out;
}
// dominante periode via autocorrelatie van het hoogdoorlaat-profiel: { lag, r, bays } of null als er geen ritme is
export function dominantPeriod(profile, { minLag = 4, minR = 0.2 } = {}) {
  const x = highpass(profile), N = x.length;
  let e = 0; for (const v of x) e += v * v;
  if (e < 1e-6 * N) return null;
  const ac = new Float64Array(N);
  for (let l = 0; l < N / 2 + 1; l++) { let s = 0; for (let i = 0; i + l < N; i++) s += x[i] * x[i + l]; ac[l] = s / e * (N / (N - l)); }
  const peaks = [];
  for (let l = minLag; l < N / 2; l++) if (ac[l] > ac[l - 1] && ac[l] >= ac[l + 1] && ac[l] > minR) peaks.push({ lag: l, r: ac[l] });
  if (!peaks.length) return null;
  const top = Math.max(...peaks.map((q) => q.r));
  const f = peaks.find((q) => q.r >= 0.8 * top); // de kleinste periode die bijna zo sterk is als de sterkste
  const best = { lag: f.lag, r: f.r, bays: Math.round((N / f.lag) * 10) / 10 };
  return best;
}
// genormaliseerde kruiscorrelatie van twee hoogdoorlaat-profielen, met een kleine schuif
export function profileCorrelation(a, b, maxShift = 0.1) {
  const x = highpass(a), y = highpass(b), N = x.length, lim = Math.round(N * maxShift);
  let best = -1, bs = 0;
  for (let s = -lim; s <= lim; s++) {
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < N; i++) { const j = i + s; if (j < 0 || j >= N) continue; sxy += x[i] * y[j]; sxx += x[i] * x[i]; syy += y[j] * y[j]; }
    const c = sxy / Math.sqrt(sxx * syy || 1);
    if (c > best) { best = c; bs = s; }
  }
  return { corr: best, shift: bs };
}
export function rhythmScore(pm, pp) {
  // pm: periode van het model, pp: van de foto
  if (!pm && !pp) return { score: 0.6, why: 'geen ritme in beide' };
  if (pm && !pp) return { score: 0.6, why: 'foto toont geen ritme (afgedekt of glad)' };
  if (!pm && pp) return { score: 0.25, why: 'foto heeft ritme (ramen/traveeen), model niet' };
  const ratio = Math.min(pm.bays, pp.bays) / Math.max(pm.bays, pp.bays);
  return { score: clamp01((ratio - 0.4) / 0.5), why: `traveeen model ${pm.bays} tegen foto ${pp.bays}` };
}

// dak tegen gevel: gemiddelde luminantie van het bovenste vijfde van het model-gebied tegen de rest
export function roofFacade(img, region) {
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < img.w * img.h; i++) if (region[i]) { const y = (i / img.w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!(y1 > y0 + 5)) return NaN;
  const cut = y0 + (y1 - y0) * 0.2;
  let a = 0, na = 0, b = 0, nb = 0;
  for (let i = 0; i < img.w * img.h; i++) if (region[i]) { const l = lum(img.rgb[i * 3], img.rgb[i * 3 + 1], img.rgb[i * 3 + 2]); if (((i / img.w) | 0) < cut) { a += l; na++; } else { b += l; nb++; } }
  return na && nb ? a / na / (b / nb) : NaN;
}

// ---- samenvatting ----------------------------------------------------------------------------------------------------------
export const WEIGHTS = { palet: 0.3, ritme: 0.2, rand: 0.35, dak: 0.15 };
export const THRESH = { totaal: 0.45, palet: 0.35, ritme: 0.3, rand: 0.3 };

// vergelijkt een fotobeeld met een modelrender van dezelfde camera. model: { img, mask }, photo: { img }
export function compareImages(model, photo, opts = {}) {
  const { w, h } = model.img;
  const mask = model.mask;
  // gebied: het model, een paar pixels naar binnen
  const inner = erode(mask, w, h, 2);
  const pal = kmeansPalette(labPixels(photo.img, inner, 3000), opts.k || 4);
  const palM = kmeansPalette(labPixels(model.img, inner, 3000), opts.k || 4);
  const dP = paletteDistance(pal, palM);
  const sc = { palet: paletteScore(dP) };
  // ritme: het middelste 60% van de rijen van het model
  let y0 = h, y1 = 0, x0 = w, x1 = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) { const y = (i / w) | 0, x = i % w; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  let rhythm = { score: 0.5, why: 'geen modelgebied' }, pM = null, pP = null, corr = null, profM = null, profP = null;
  if (x1 - x0 > 16 && y1 - y0 > 16) {
    const ra = Math.round(y0 + (y1 - y0) * 0.35), rb = Math.round(y0 + (y1 - y0) * 0.95);
    profM = columnProfile(model.img, mask, ra, rb, x0, x1 + 1);
    profP = columnProfile(photo.img, mask, ra, rb, x0, x1 + 1);
    pM = dominantPeriod(profM); pP = dominantPeriod(profP);
    rhythm = rhythmScore(pM, pP);
    corr = profileCorrelation(profM, profP);
    rhythm.score = clamp01(0.6 * rhythm.score + 0.4 * clamp01(corr.corr + 0.1));
  }
  sc.ritme = rhythm.score;
  // bovenrand
  const sky = skyMask(photo.img);
  const photoSolid = sky.map((v) => (v ? 0 : 1));
  const tm = topProfile(mask, w, h), tp = topProfile(photoSolid, w, h);
  const te = topEdgeMatch(tm, tp, h);
  sc.rand = te.score;
  // dak tegen gevel
  const rfM = roofFacade(model.img, mask), rfP = roofFacade(photo.img, inner);
  sc.dak = Number.isFinite(rfM) && Number.isFinite(rfP) ? clamp01(1 - Math.abs(Math.log(rfP / rfM)) / 1.0) : 0.5;
  const total = Object.entries(WEIGHTS).reduce((s, [k, wt]) => s + wt * sc[k], 0);
  const suspects = [];
  if (sc.palet < THRESH.palet) suspects.push('palet te anders');
  if (sc.ritme < THRESH.ritme) suspects.push('ritme te anders');
  if (sc.rand < THRESH.rand) suspects.push('silhouet te anders');
  return {
    score: total, scores: sc, suspects,
    palet: { foto: pal.map((p) => ({ w: +p.w.toFixed(2), lab: p.lab.map((v) => +v.toFixed(1)) })), model: palM.map((p) => ({ w: +p.w.toFixed(2), lab: p.lab.map((v) => +v.toFixed(1)) })), dE: dP },
    ritme: { model: pM, foto: pP, why: rhythm.why, corr: corr && corr.corr, profM: profM && Array.from(profM, (v) => +v.toFixed(1)), profP: profP && Array.from(profP, (v) => +v.toFixed(1)) },
    rand: { shift: te.shift, err: te.err, errAbs: te.errAbs, model: Array.from(tm, (v) => +v.toFixed(0)), foto: Array.from(tp, (v) => +v.toFixed(0)) },
    dak: { model: rfM, foto: rfP },
  };
}
export function erode(m, w, h, r = 1) {
  const o = new Uint8Array(w * h);
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
    let ok = 1;
    for (let dy = -r; dy <= r && ok; dy += r) for (let dx = -r; dx <= r; dx += r) if (!m[(y + dy) * w + x + dx]) { ok = 0; break; }
    o[y * w + x] = ok;
  }
  return o;
}

// Vergelijking zonder bekende camera (Commons-foto's): de foto is vrij gekaderd, dus kijkt het alleen naar de vorm en kleur van het gebouwgebied.
// photo: { img }, model: { img, mask } (een render van een van de hoofdkanten). Geeft dezelfde vorm terug als compareImages, minus het dak.
export function compareFramed(model, photo, opts = {}) {
  const { w, h } = photo.img;
  const sky = skyMask(photo.img);
  const solid = sky.map((v) => (v ? 0 : 1));
  const tp = topProfile(solid, w, h);
  // kolommen waar iets hoger dan 25% van het beeld boven de onderrand uitsteekt
  const cols = []; for (let x = 0; x < w; x++) if (h - tp[x] > h * 0.25) cols.push(x);
  if (cols.length < w * 0.15) return { score: 0.5, scores: { palet: 0.5, ritme: 0.5, rand: 0.5 }, suspects: [], onbruikbaar: true };
  const px0 = cols[0], px1 = cols[cols.length - 1] + 1;
  let top = h; for (const x of cols) top = Math.min(top, tp[x]);
  const py1 = Math.round(Math.min(h, top + (h - top) * 0.85));
  const pregion = new Uint8Array(w * h);
  for (let y = Math.round(top); y < py1; y++) for (let x = px0; x < px1; x++) if (solid[y * w + x]) pregion[y * w + x] = 1;
  const mw = model.img.w, mh = model.img.h;
  let x0 = mw, x1 = 0, y0 = mh, y1 = 0;
  for (let i = 0; i < mw * mh; i++) if (model.mask[i]) { const y = (i / mw) | 0, x = i % mw; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 8 || y1 - y0 < 8) return { score: 0.5, scores: { palet: 0.5, ritme: 0.5, rand: 0.5 }, suspects: [], onbruikbaar: true };
  const pal = kmeansPalette(labPixels(photo.img, pregion, 3000), opts.k || 4);
  const palM = kmeansPalette(labPixels(model.img, erode(model.mask, mw, mh, 2), 3000), opts.k || 4);
  const dP = paletteDistance(pal, palM);
  const sc = { palet: paletteScore(dP) };
  const ra = Math.round(y0 + (y1 - y0) * 0.35), rb = Math.round(y0 + (y1 - y0) * 0.95);
  const pa = Math.round(top + (py1 - top) * 0.35);
  const profM = columnProfile(model.img, model.mask, ra, rb, x0, x1 + 1);
  const profP = columnProfile(photo.img, pregion, pa, py1, px0, px1);
  const pM = dominantPeriod(profM), pP = dominantPeriod(profP);
  const rh = rhythmScore(pM, pP);
  const corr = profileCorrelation(profM, profP);
  sc.ritme = clamp01(0.6 * rh.score + 0.4 * clamp01(corr.corr + 0.1));
  // bovenrand, genormaliseerd op de eigen omhullende (alleen de vorm)
  const tm = topProfile(model.mask, mw, mh);
  const N = 64, a = new Float64Array(N), b = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const xm = Math.min(mw - 1, Math.floor(x0 + ((x1 - x0 + 1) * (k + 0.5)) / N)), xp = Math.min(w - 1, Math.floor(px0 + ((px1 - px0) * (k + 0.5)) / N));
    a[k] = (y1 - tm[xm]) / (y1 - y0 || 1); b[k] = (py1 - tp[xp]) / (py1 - top || 1);
  }
  let e = 0; for (let k = 0; k < N; k++) e += Math.abs(Math.min(1, Math.max(0, a[k])) - Math.min(1, Math.max(0, b[k])));
  sc.rand = clamp01(1 - e / N / 0.35);
  const total = (WEIGHTS.palet * sc.palet + WEIGHTS.ritme * sc.ritme + WEIGHTS.rand * sc.rand) / (WEIGHTS.palet + WEIGHTS.ritme + WEIGHTS.rand);
  const suspects = [];
  if (sc.palet < THRESH.palet) suspects.push('palet te anders');
  if (sc.ritme < THRESH.ritme) suspects.push('ritme te anders');
  if (sc.rand < THRESH.rand) suspects.push('silhouet te anders');
  return {
    score: total, scores: sc, suspects, kader: true,
    palet: { foto: pal.map((p) => ({ w: +p.w.toFixed(2), lab: p.lab.map((v) => +v.toFixed(1)) })), model: palM.map((p) => ({ w: +p.w.toFixed(2), lab: p.lab.map((v) => +v.toFixed(1)) })), dE: dP },
    ritme: { model: pM, foto: pP, why: rh.why, corr: corr.corr, profM: Array.from(profM, (v) => +v.toFixed(1)), profP: Array.from(profP, (v) => +v.toFixed(1)) },
    rand: { model: Array.from(a, (v) => +v.toFixed(2)), foto: Array.from(b, (v) => +v.toFixed(2)) },
  };
}

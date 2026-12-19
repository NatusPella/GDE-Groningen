// Gevelkleur uit een straatbeeldfoto (docs/ECHTE-DATA-STRAATBEELD.md). Puur: werkt op een RGBA-buffer, geen netwerk, geen bestanden.
//   facadeColor(img, { building, exclude, road }) -> { rgb, hex, px, spread, wb } | null
// img { w, h, data }: RGBA. building, exclude, road: lijsten ringen [[x, y], ...] (genormaliseerd 0..1; even-odd). Alleen de pixels
// binnen `building` tellen; `exclude` (lucht, begroeiing, voertuigen, mensen) valt eruit. Ramen en deuren vallen af op helderheid en
// glaskleur; de rest gaat door k-means (3 groepen) en de grootste groep geeft de mediane kleur. Schaduwcorrectie: het asfalt (road) is
// een grijswaarde-referentie voor de witbalans (begrensd), zodat een koude of warme foto de kleur niet verschuift.
export const MAXW = 320;

export function downscale(img, maxw = MAXW) {
  const f = Math.max(1, Math.floor(img.w / maxw));
  const w = Math.floor(img.w / f), h = Math.floor(img.h / f), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const i = ((y * f + dy) * img.w + x * f + dx) * 4; r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; }
    const o = (y * w + x) * 4, n = f * f; data[o] = r / n; data[o + 1] = g / n; data[o + 2] = b / n; data[o + 3] = 255;
  }
  return { w, h, data };
}

// even-odd vulling van ringen op een w*h-raster: Uint8Array (1 = binnen)
export function rasterize(rings, w, h) {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const py = (y + 0.5) / h, xs = [];
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > py) !== (yj > py)) xs.push(xi + ((py - yi) / (yj - yi)) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] * w - 0.5)), b = Math.min(w - 1, Math.floor(xs[k + 1] * w - 0.5));
      for (let x = a; x <= b; x++) m[y * w + x] = 1;
    }
  }
  return m;
}

const median = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const toHex = (rgb) => (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];

export function facadeColor(src, { building, exclude = [], road = [] }, { minPx = 300 } = {}) {
  const img = downscale(src);
  const { w, h, data } = img;
  const bm = rasterize(building, w, h);
  const ex = exclude.length ? rasterize(exclude, w, h) : null;
  // witbalans uit het asfalt: de kanalen schalen naar dezelfde helderheid, begrensd op 0,85 .. 1,18
  let gain = [1, 1, 1], wb = false;
  if (road.length) {
    const rm = rasterize(road, w, h), R = [], G = [], B = [];
    for (let i = 0; i < w * h; i++) if (rm[i] && !bm[i]) { R.push(data[i * 4]); G.push(data[i * 4 + 1]); B.push(data[i * 4 + 2]); }
    if (R.length >= 400) {
      const r = median(R), g = median(G), b = median(B), m = (r + g + b) / 3;
      if (m > 25) { gain = [m / Math.max(1, r), m / Math.max(1, g), m / Math.max(1, b)].map((v) => Math.min(1.18, Math.max(0.85, v))); wb = true; }
    }
  }
  const px = [];
  for (let i = 0; i < w * h; i++) if (bm[i] && !(ex && ex[i])) {
    px.push([Math.min(255, data[i * 4] * gain[0]), Math.min(255, data[i * 4 + 1] * gain[1]), Math.min(255, data[i * 4 + 2] * gain[2])]);
  }
  if (px.length < minPx) return null;
  const L = px.map(([r, g, b]) => lum(r, g, b));
  const ml = median(L);
  // ramen en deuren: veel donkerder dan de gevel, of glas (blauwig en donker); spiegelingen en lucht (heel licht en blauwig)
  const keep = px.filter(([r, g, b], i) => L[i] > 0.45 * ml && L[i] < 245 && !(b > r + 12) && !(g > r + 4 && g > b + 4) && !(b >= r && L[i] > 170));
  // een gevel die voor het grootste deel door lucht, begroeiing of ramen wordt bedekt zegt niets: minstens 35% van het masker moet gevel zijn
  if (keep.length < minPx * 0.6 || keep.length < 0.35 * px.length) return null;
  // k-means, k = 3, begin op de helderheidskwantielen (deterministisch)
  const order = keep.map((p, i) => i).sort((a, b) => lum(...keep[a]) - lum(...keep[b]));
  let cent = [0.2, 0.5, 0.8].map((q) => keep[order[Math.floor(q * (order.length - 1))]].slice());
  let lab = new Int8Array(keep.length);
  for (let it = 0; it < 12; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    keep.forEach((p, i) => {
      let b = 0, bd = 1e9;
      for (let c = 0; c < 3; c++) { const d = (p[0] - cent[c][0]) ** 2 + (p[1] - cent[c][1]) ** 2 + (p[2] - cent[c][2]) ** 2; if (d < bd) { bd = d; b = c; } }
      lab[i] = b; sum[b][0] += p[0]; sum[b][1] += p[1]; sum[b][2] += p[2]; sum[b][3]++;
    });
    cent = sum.map((s, c) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[c]));
  }
  const cnt = [0, 0, 0];
  lab.forEach((c) => cnt[c]++);
  // de grootste groep, tenzij een bijna even grote groep duidelijk verzadigder is (baksteen tegen grijze kozijnen, reflecties en schaduw)
  const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
  let big = cnt.indexOf(Math.max(...cnt));
  for (let c = 0; c < 3; c++) if (c !== big && cnt[c] >= 0.6 * cnt[big] && sat(cent[c]) > sat(cent[big]) + 0.1 && !(cent[c][1] > cent[c][0] + 4 && cent[c][1] > cent[c][2] + 4) && !(cent[c][2] > cent[c][0])) big = c;
  const mem = keep.filter((p, i) => lab[i] === big);
  const rgb = [0, 1, 2].map((k) => Math.round(median(mem.map((p) => p[k]))));
  const spread = Math.round(mem.reduce((s, p) => s + Math.abs(p[0] - rgb[0]) + Math.abs(p[1] - rgb[1]) + Math.abs(p[2] - rgb[2]), 0) / mem.length / 3 * 10) / 10;
  return { rgb, hex: toHex(rgb), px: mem.length, share: Math.round((100 * mem.length) / px.length) / 100, spread, wb };
}

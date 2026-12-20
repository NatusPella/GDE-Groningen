// Gevelkleur uit een foto (ontwikkeling): maskers voor lucht, groen, grond en ramen, daarna k-means op de rest.
// Zonder afhankelijkheden (de JPEG-lezer is scripts/lib/jpeg_decode.mjs; Python met PIL stond niet in de venv).
//   import { analyseGevel } from './gevel_kleur.mjs'  ->  { rgb, rgb2, mat, conf, frac, share }
//   node scripts/world/gevel_kleur.mjs --cache=<map>   (alle foto's in <cache>/img -> <cache>/kleur_foto.json en contactbladen in <cache>/bladen)
import fs from 'fs';
import path from 'path';
import { decodeJpeg } from '../lib/jpeg_decode.mjs';
import { encodePng, drawNumber } from '../lib/png_write.mjs';

function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx / 255];
}
// materiaal uit tint, verzadiging en helderheid (gecorrigeerde kleur)
export function classifyMaterial(rgb) {
  const [h, s, v] = hsv(rgb[0], rgb[1], rgb[2]);
  if (s < 0.09) return v > 0.80 ? 'pleister-wit' : v > 0.30 ? 'beton' : 'metaal';
  const warm = h < 50 || h >= 330;
  if (!warm) return h >= 170 && h <= 260 && s > 0.08 ? (v > 0.5 ? 'glas' : 'metaal') : (v > 0.7 ? 'pleister-creme' : 'beton');
  if (s < 0.22) return v > 0.78 ? 'pleister-creme' : v > 0.5 ? 'natuursteen' : 'beton';
  if (h >= 330 || h < 10) return v < 0.36 ? 'baksteen-donker' : v < 0.46 ? 'baksteen-bruin' : 'baksteen-rood';
  if (h < 22) return v < 0.38 ? 'baksteen-donker' : v < 0.50 ? 'baksteen-bruin' : s > 0.42 ? 'baksteen-oranje' : 'baksteen-rood';
  if (h < 34) return v < 0.40 ? 'baksteen-bruin' : s > 0.40 ? (v > 0.62 ? 'baksteen-geel' : 'baksteen-oranje') : v > 0.66 ? 'natuursteen' : 'baksteen-bruin';
  return s > 0.30 ? 'baksteen-geel' : v > 0.7 ? 'pleister-creme' : 'natuursteen';
}

export const BINNEN = /(interieur|interior|orgel|organ|preekstoel|plattegrond|\bmap\b|kaart|grafzerk|poster|logo|schilderij|painting|tekening|drawing|luchtfoto|aerial|panorama|detail|klok\b|vitrine|binnen|doopvont|kansel|gewelf|vault|altar|altaar|zaal|hall interior|plafond)/i;
// k-means (k = 4) op gevelpixels [[r,g,b],...]: het hoofdcluster (een duidelijk warm cluster gaat voor het grootste), de bijkleur en het aandeel van het hoofdcluster
export function dominant(pts) {
  const lum = (p) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
  const sorted = pts.slice().sort((a, b) => lum(a) - lum(b));
  const K = 4;
  let cen = Array.from({ length: K }, (_, k) => sorted[Math.floor(((k + 0.5) / K) * sorted.length)].slice());
  let lab = new Int32Array(pts.length);
  for (let it = 0; it < 12; it++) {
    const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
    for (let p = 0; p < pts.length; p++) {
      let bi = 0, bd = 1e9;
      for (let k = 0; k < K; k++) { const d = (pts[p][0] - cen[k][0]) ** 2 + (pts[p][1] - cen[k][1]) ** 2 + (pts[p][2] - cen[k][2]) ** 2; if (d < bd) { bd = d; bi = k; } }
      lab[p] = bi; const s = sum[bi]; s[0] += pts[p][0]; s[1] += pts[p][1]; s[2] += pts[p][2]; s[3]++;
    }
    for (let k = 0; k < K; k++) if (sum[k][3]) cen[k] = [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]];
  }
  const cnt = new Array(K).fill(0); for (const l of lab) cnt[l]++;
  const order = [...Array(K).keys()].filter((k) => cnt[k]).sort((a, b) => cnt[b] - cnt[a]);
  // een duidelijk warm gekleurd cluster (baksteen, zandsteen) gaat voor het grootste: dak, schaduw en straat trekken het gemiddelde anders naar grijs
  const chroma = order.find((k) => { const [hh, ss, vv] = hsv(cen[k][0], cen[k][1], cen[k][2]); return cnt[k] >= pts.length * 0.2 && ss >= 0.2 && vv >= 0.38 && (hh < 50 || hh >= 330); });
  const main = chroma !== undefined ? chroma : order[0], share = cnt[main] / pts.length;
  const second = order.find((k) => k !== main && cnt[k] > pts.length * 0.12) ?? order.find((k) => k !== main) ?? main;
  const rgb = cen[main].map(Math.round), rgb2 = cen[second].map(Math.round);
  return { rgb, rgb2, share, cen: cen[main] };
}

// Schaduw: een gevel in de schaduw geeft in de foto een te donkere en grijze baksteen. De kleur van het spel is de albedo bij zonlicht, dus een donkere
// meting (helderheid < 0,42) wordt opgetild (x 1,3, hoogstens tot 0,62); lichtere kleuren blijven zoals gemeten.
export function liftShade(rgb) {
  const mx = Math.max(...rgb) / 255;
  if (mx >= 0.42) return rgb.slice();
  const f = Math.min(1.3, 0.62 / Math.max(mx, 0.05));
  return rgb.map((v) => Math.min(255, Math.round(v * f)));
}
export function analyseGevel(buf, opt = {}) {
  const img = decodeJpeg(buf);
  // verklein tot 120 breed
  const S = Math.max(1, Math.round(img.w / 120)), w = Math.floor(img.w / S), h = Math.floor(img.h / S);
  const px = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = ((y * S + j) * img.w + x * S + i) * 4; r += img.data[o]; g += img.data[o + 1]; b += img.data[o + 2]; }
    const n = S * S, o2 = (y * w + x) * 3; px[o2] = r / n; px[o2 + 1] = g / n; px[o2 + 2] = b / n;
  }
  const N = w * h, H = new Float32Array(N), Sa = new Float32Array(N), V = new Float32Array(N);
  for (let i = 0; i < N; i++) { const t = hsv(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]); H[i] = t[0]; Sa[i] = t[1]; V[i] = t[2]; }
  const mask = new Uint8Array(N); // 1 lucht, 2 groen, 3 grond, 4 raam/donker, 5 overbelicht
  // lucht: vulling vanaf de bovenrand (blauw of laagverzadigd licht), niet lager dan 62%
  const skyLike = (i) => { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2]; return (b >= r + 6 && b >= g - 4 && V[i] > 0.40) || (Sa[i] < 0.14 && V[i] > 0.72 && Math.abs(r - b) < 14); };
  const stack = [];
  for (let x = 0; x < w; x++) if (skyLike(x)) { mask[x] = 1; stack.push(x); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || mask[j] || ((j / w) | 0) > h * 0.62 || !skyLike(j)) continue;
      mask[j] = 1; stack.push(j);
    }
  }
  for (let i = 0; i < N; i++) {
    if (mask[i]) continue;
    const y = (i / w) | 0;
    if (H[i] >= 55 && H[i] <= 175 && Sa[i] > 0.12 && V[i] > 0.12) mask[i] = 2; // groen en olijf: bomen, gras, klimop
    else if (y > h * 0.88 || (y > h * 0.72 && Sa[i] < 0.12 && V[i] < 0.62)) mask[i] = 3;
    else if (V[i] < 0.20 || (px[i * 3 + 2] > px[i * 3] + 10 && V[i] < 0.5 && Sa[i] > 0.15)) mask[i] = 4;
    else if (V[i] > 0.96 && Sa[i] < 0.08) mask[i] = 5;
  }
  // grijswaarde-referentie: laag verzadigd (lucht-wolken, wit)
  let ref = [0, 0, 0], nr = 0;
  for (let i = 0; i < N; i++) if (mask[i] === 1 && Sa[i] < 0.14 && V[i] > 0.6) { ref[0] += px[i * 3]; ref[1] += px[i * 3 + 1]; ref[2] += px[i * 3 + 2]; nr++; }
  let gain = [1, 1, 1];
  if (nr > N * 0.02) { const m = (ref[0] + ref[1] + ref[2]) / 3 / nr; gain = [0, 1, 2].map((c) => Math.min(1.12, Math.max(0.88, m / (ref[c] / nr)))); }
  // gevelpixels: in de middenzone (10% rand weg), anders alles
  const pts = [];
  let facade = 0, central = 0;
  for (let i = 0; i < N; i++) {
    const x = i % w, y = (i / w) | 0, inC = x >= w * 0.08 && x < w * 0.92 && y >= h * 0.08 && y < h * 0.92;
    if (inC) central++;
    if (mask[i]) continue;
    facade++;
    if (inC) pts.push([Math.min(255, px[i * 3] * gain[0]), Math.min(255, px[i * 3 + 1] * gain[1]), Math.min(255, px[i * 3 + 2] * gain[2])]);
  }
  const frac = pts.length / Math.max(1, central);
  if (pts.length < 30) return { rgb: null, conf: 0, frac, mask, w, h, px, gain };
  // k-means (k=4), deterministisch: begin op de kwantielen van de helderheid
  const { rgb, rgb2, share, cen: cenMain } = dominant(pts);
  const mat = classifyMaterial(rgb);
  // betrouwbaarheid: veel gevel, een duidelijk hoofdcluster, geen overheersend dak/lucht; foto via de plaats (geo) zakt een niveau
  let conf = frac < 0.30 || share < 0.28 ? 1 : frac >= 0.45 && share >= 0.40 ? 3 : 2;
  // geen lucht in beeld: waarschijnlijk een binnenopname of een detail; een blauw hoofdcluster is water of lucht
  let skyN = 0; for (let i = 0; i < N; i++) if (mask[i] === 1) skyN++;
  const [mh, ms] = hsv(cenMain[0], cenMain[1], cenMain[2]);
  // zwart-wit (oude foto's: de kleur zegt niets), of grotendeels lucht of wit vlak (poster, tekening, beeld): onbruikbaar
  let greenN = 0; for (let i = 0; i < N; i++) if (mask[i] === 2) greenN++;
  let satSum = 0; for (let i = 0; i < N; i++) satSum += Sa[i];
  if (satSum / N < 0.05) conf = 0;
  else if (skyN > N * 0.6) conf = Math.min(conf, 1);
  if (conf > 1 && greenN > N * 0.5) conf = 1; // een landschap of tuin met een gebouw erin: de kleur zegt weinig over de gevel
  if (conf > 0 && (skyN < N * 0.015 || (mh >= 185 && mh <= 265 && ms > 0.22) || (opt.title && BINNEN.test(opt.title)))) conf = 1;
  if (opt.via === 'commons-geo' && conf > 1) conf--;
  return { rgb, rgb2, mat, conf, frac: +frac.toFixed(2), share: +share.toFixed(2), mask, w, h, px, gain };
}

// --- bulk: alle foto's, contactbladen ---
if (process.argv[1] && process.argv[1].endsWith('gevel_kleur.mjs') && process.argv.includes('--alt')) {
  // kandidaatfoto's (gevel_fotos.mjs --alt): per gebouw de beste; betrouwbaarheid 2 alleen bij een sterke gevel (3) of bij overeenstemming van twee kandidaten
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const CACHE = arg('cache', 'data/cache/gevelkleur');
  const alt = {};
  for (const f of fs.readdirSync(CACHE)) if (/^bronlog_alt_\d+\.json$/.test(f)) Object.assign(alt, JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8')));
  const res = {}, sheet = [];
  for (const [id, cl] of Object.entries(alt)) {
    const an = [];
    for (let k = 0; k < cl.length; k++) {
      try { const a = analyseGevel(fs.readFileSync(path.join(CACHE, 'img', 'alt', `${id}_${k}.jpg`)), { title: cl[k].title }); if (a.rgb) an.push({ k, a, lg: cl[k] }); } catch (e) { /* niet te lezen */ }
    }
    if (!an.length) continue;
    an.sort((x, y) => y.a.conf - x.a.conf || x.k - y.k);
    const best = an[0], agree = an.filter((o) => o !== best && o.a.conf >= 2 && Math.hypot(o.a.rgb[0] - best.a.rgb[0], o.a.rgb[1] - best.a.rgb[1], o.a.rgb[2] - best.a.rgb[2]) < 45).length;
    const cat = best.lg.via === 'commons-categorie' || best.lg.via === 'wikipedia' || best.lg.via === 'commons-naam'; // een foto uit de categorie van het gebouw zelf: het onderwerp is zeker
    const conf = cat ? best.a.conf : best.a.conf >= 3 || (best.a.conf >= 2 && agree >= 1) ? 2 : 1;
    res[id] = { rgb: best.a.rgb, rgb2: best.a.rgb2, mat: best.a.mat, conf, k: best.k, agree, lg: best.lg };
    sheet.push(id);
  }
  fs.writeFileSync(path.join(CACHE, 'kleur_alt.json'), JSON.stringify(res));
  // contactbladen van de gekozen kandidaat
  const VIA = arg('via', ''); // --via=wikipedia: alleen de bladen van die herkomst met betrouwbaarheid >= 2
  const dir = path.join(CACHE, VIA ? 'bladen_' + VIA : 'bladen_alt'); fs.mkdirSync(dir, { recursive: true });
  const ids = (VIA ? sheet.filter((id) => res[id].lg.via === VIA && res[id].conf >= 2) : sheet).sort((a, b) => res[a].conf - res[b].conf || (a < b ? -1 : 1)), index = [];
  for (let b = 0; b < Math.ceil(ids.length / 12); b++) {
    const CW = 168, CH = 150, W = CW * 4, Hh = CH * 3, out = new Uint8Array(W * Hh * 3).fill(40);
    for (let k = 0; k < 12; k++) {
      const id = ids[b * 12 + k]; if (!id) break;
      const cx = (k % 4) * CW, cy = Math.floor(k / 4) * CH, r = res[id];
      const im = decodeJpeg(fs.readFileSync(path.join(CACHE, 'img', 'alt', `${id}_${r.k}.jpg`)));
      for (let y = 0; y < 112; y++) for (let x = 0; x < 168; x++) { const sx = Math.min(im.w - 1, Math.floor((x / 168) * im.w)), sy = Math.min(im.h - 1, Math.floor((y / 112) * im.h)), o = (sy * im.w + sx) * 4, d = ((cy + y) * W + cx + x) * 3; out[d] = im.data[o]; out[d + 1] = im.data[o + 1]; out[d + 2] = im.data[o + 2]; }
      for (let y = 114; y < 148; y++) for (let x = 2; x < 166; x++) { const c = x < 112 ? r.rgb : r.rgb2, d = ((cy + y) * W + cx + x) * 3; out[d] = c[0]; out[d + 1] = c[1]; out[d + 2] = c[2]; }
      drawNumber(out, W, cx + 2, cy + 2, b * 12 + k + 1, 3, [255, 255, 255], [0, 0, 0]);
      drawNumber(out, W, cx + 140, cy + 2, r.conf, 3, [255, 255, 0], [0, 0, 0]);
      index.push(`${b * 12 + k + 1}\t${id}\t${r.mat}\t${r.conf}`);
    }
    fs.writeFileSync(path.join(dir, `blad${String(b + 1).padStart(3, '0')}.png`), encodePng(W, Hh, out));
  }
  fs.writeFileSync(path.join(dir, 'index.tsv'), index.join('\n'));
  const hist = {}; for (const id of ids) hist[res[id].conf] = (hist[res[id].conf] || 0) + 1;
  console.log('alt: gebouwen met kandidaat', ids.length, 'betrouwbaarheid', JSON.stringify(hist));
} else if (process.argv[1] && process.argv[1].endsWith('gevel_kleur.mjs')) {
  const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const CACHE = arg('cache', 'data/cache/gevelkleur');
  const log = JSON.parse(fs.readFileSync(path.join(CACHE, 'bronlog.json'), 'utf8'));
  const top = JSON.parse(fs.readFileSync(path.join(CACHE, 'top1000.json'), 'utf8'));
  const res = {};
  const order = [];
  for (const c of top) {
    const f = path.join(CACHE, 'img', c.id + '.jpg');
    if (!fs.existsSync(f)) continue;
    try {
      const a = analyseGevel(fs.readFileSync(f), { via: log[c.id] && log[c.id].via, title: log[c.id] && log[c.id].title });
      if (a.rgb) { res[c.id] = { rgb: a.rgb, rgb2: a.rgb2, mat: a.mat, conf: a.conf, frac: a.frac, share: a.share }; order.push(c.id); a.id = c.id; }
      else res[c.id] = { fout: 'te weinig gevel', conf: 0 };
    } catch (e) { res[c.id] = { fout: String(e.message).slice(0, 60), conf: 0 }; }
  }
  fs.writeFileSync(path.join(CACHE, 'kleur_foto.json'), JSON.stringify(res));
  // contactbladen: 12 per blad (4 x 3), cel 168 x 150: foto (168x112), daaronder hoofd- en bijkleur en het nummer
  const LIJST = arg('lijst', ''); // --lijst=<json met ids>: alleen bladen voor die gebouwen (in die volgorde), map bladen_lijst
  const dir = path.join(CACHE, LIJST ? 'bladen_lijst' : 'bladen'); fs.mkdirSync(dir, { recursive: true });
  const ids = LIJST ? JSON.parse(fs.readFileSync(LIJST, 'utf8')).filter((id) => res[id] && res[id].rgb) : Object.keys(res).sort((a, b) => (res[a].conf || 0) - (res[b].conf || 0) || (a < b ? -1 : 1)); const index = []; // eerst de onzekere (1), dan 2, dan 3
  const sheets = Math.ceil(ids.length / 12);
  for (let b = 0; b < sheets; b++) {
    const CW = 168, CH = 150, W = CW * 4, Hh = CH * 3, out = new Uint8Array(W * Hh * 3).fill(40);
    for (let k = 0; k < 12; k++) {
      const id = ids[b * 12 + k]; if (!id) break;
      const cx = (k % 4) * CW, cy = Math.floor(k / 4) * CH, r = res[id];
      const f = path.join(CACHE, 'img', id + '.jpg');
      try {
        const im = decodeJpeg(fs.readFileSync(f));
        for (let y = 0; y < 112; y++) for (let x = 0; x < 168; x++) {
          const sx = Math.min(im.w - 1, Math.floor((x / 168) * im.w)), sy = Math.min(im.h - 1, Math.floor((y / 112) * im.h)), o = (sy * im.w + sx) * 4, d = ((cy + y) * W + cx + x) * 3;
          out[d] = im.data[o]; out[d + 1] = im.data[o + 1]; out[d + 2] = im.data[o + 2];
        }
      } catch (e) { /* leeg vlak */ }
      if (r.rgb) {
        for (let y = 114; y < 148; y++) for (let x = 2; x < 166; x++) { const c = x < 112 ? r.rgb : r.rgb2, d = ((cy + y) * W + cx + x) * 3; out[d] = c[0]; out[d + 1] = c[1]; out[d + 2] = c[2]; }
      }
      drawNumber(out, W, cx + 2, cy + 2, b * 12 + k + 1, 3, [255, 255, 255], [0, 0, 0]);
      drawNumber(out, W, cx + 140, cy + 2, r.conf || 0, 3, [255, 255, 0], [0, 0, 0]);
      index.push(`${b * 12 + k + 1}\t${id}\t${r.mat || ''}\t${r.conf}\t${(r.rgb || []).join(',')}`);
    }
    fs.writeFileSync(path.join(dir, `blad${String(b + 1).padStart(3, '0')}.png`), encodePng(W, Hh, out));
  }
  fs.writeFileSync(path.join(dir, 'index.tsv'), index.join('\n'));
  const hist = {}; for (const id of ids) { const c = res[id].conf; hist[c] = (hist[c] || 0) + 1; }
  console.log(`geanalyseerd ${ids.length}, blad ${sheets}, betrouwbaarheid`, JSON.stringify(hist));
}

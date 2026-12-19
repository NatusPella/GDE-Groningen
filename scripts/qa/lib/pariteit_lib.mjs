// Mapillary-wereldcontrole, deel 2: beeld-voor-beeld (docs/MAPILLARY-QA.md). Puur en deterministisch: geen netwerk, geen token,
// geen bestanden. Beelden zijn { w, h, data } met data RGBA (zoals scripts/lib/pngdiff.mjs decodePng). Goedkope metrieken op
// een klein raster (128 x 72): kleurpalet in Lab met lucht- en grondmasker, bovenrandprofiel (skyline), helderheidsritme per rij
// en kolom, de weg (breedte en horizon) en de aandelen groen, grijs en roodbruin. Alle scores lopen van 0 (anders) tot 1 (gelijk).
import { wgsToRd, RD_ORIGIN_X, RD_ORIGIN_Y } from '../../../game/js/rdnew.js';

export const RW = 128, RH = 72;           // vergelijkingsraster (16:9)
export const OOGHOOGTE = 2.5;             // m boven de grond (autodak of dashboardcamera)
export const KIJKAFSTAND = 30;            // m: het kijkpunt ligt zover voor de camera

// ---------------------------------------------------------------- geometrie
// kijkrichting in graden (kompas, met de klok mee vanaf noord) -> eenheidsvector in spelcoordinaten (x oost, y zuid)
export const richtingVector = (graden) => { const r = (graden * Math.PI) / 180; return [Math.sin(r) + 0, -Math.cos(r) + 0]; };
// horizontale beeldhoek (graden) uit de camera_parameters van Mapillary ([brandpunt, k1, k2], brandpunt genormeerd op de langste zijde)
export function horizontaleHoek(cam, d = 90) {
  const f = Array.isArray(cam) ? Number(cam[0]) : NaN;
  if (!Number.isFinite(f) || f <= 0.05) return d;
  const h = (2 * Math.atan(0.5 / f) * 180) / Math.PI;
  return Math.max(40, Math.min(115, h));
}
// verticale beeldhoek van de speler-camera bij een 16:9 beeld met dezelfde horizontale hoek
export const verticaleHoek = (hfov) => Math.round(((2 * Math.atan(Math.tan((hfov * Math.PI) / 360) * (9 / 16))) * 180 / Math.PI) * 10) / 10;

// een Mapillary-beeld (veldnamen van de Graph API) -> punt, of null als het niet bruikbaar is
export function puntUitBeeld(b, categorie) {
  const g = b.computed_geometry || b.geometry;
  if (!g || !Array.isArray(g.coordinates) || b.is_pano || (b.camera_type && b.camera_type !== 'perspective')) return null;
  const [lon, lat] = g.coordinates;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lat < 52 || lat > 54 || lon < 5.5 || lon > 8) return null;
  const hdg = Number.isFinite(b.computed_compass_angle) ? b.computed_compass_angle : b.compass_angle;
  if (!Number.isFinite(hdg)) return null;
  if (b.width && b.height && b.width / b.height < 1.3) return null; // geen staande of vierkante beelden
  const [rx, ry] = wgsToRd(lat, lon);
  const maand = b.captured_at ? new Date(b.captured_at).getUTCMonth() + 1 : null;
  return { id: String(b.id), cat: categorie, rx: Math.round(rx * 10) / 10, ry: Math.round(ry * 10) / 10, kijk: Math.round(((hdg % 360) + 360) % 360 * 10) / 10, hfov: Math.round(horizontaleHoek(b.camera_parameters) * 10) / 10, oog: OOGHOOGTE, maand, jaar: b.captured_at ? new Date(b.captured_at).getUTCFullYear() : null };
}
export const zomerMaand = (m) => m >= 5 && m <= 9; // het spel is altijd zomer: alleen zomerbeelden zijn vergelijkbaar (constitution 3)

// zaad-RNG (mulberry32), zodat de steekproef bij dezelfde invoer dezelfde is
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Een gespreide steekproef: uit `punten` (alle van een categorie) hoogstens n, onderling minstens `minAfstand` m uit elkaar
// en niet meer dan `perReeks` per reeks (sequence). Deterministisch voor een zaad.
export function kiesSteekproef(punten, n, { minAfstand = 120, perReeks = 3, zaad = 7 } = {}) {
  const r = rng(zaad);
  const gesorteerd = punten.slice().sort((a, b) => a.id.localeCompare(b.id));
  for (let i = gesorteerd.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [gesorteerd[i], gesorteerd[j]] = [gesorteerd[j], gesorteerd[i]]; }
  const gekozen = [], reeks = new Map();
  for (const p of gesorteerd) {
    if (gekozen.length >= n) break;
    if (gekozen.some((q) => Math.hypot(q.rx - p.rx, q.ry - p.ry) < minAfstand)) continue;
    const s = p.reeks || ''; if (s && (reeks.get(s) || 0) >= perReeks) continue;
    reeks.set(s, (reeks.get(s) || 0) + 1);
    gekozen.push(p);
  }
  return gekozen.sort((a, b) => a.id.localeCompare(b.id));
}

// Een punt -> camerapunt voor scripts/kwaliteit/beeldregressie.mjs (soort 'wereld'): absolute plek in spelcoordinaten, vaste tijd en weer
export function camerapunt(p) {
  const [vx, vy] = richtingVector(p.kijk);
  const x = p.rx - RD_ORIGIN_X, y = RD_ORIGIN_Y - p.ry;
  const r1 = (v) => Math.round(v * 10) / 10;
  return { id: 'mly-' + p.id, soort: 'wereld', titel: `Mapillary ${p.cat} ${p.id}`, verkeer: true, camAbs: [r1(x), r1(y), p.oog], kijkAbs: [r1(x + vx * KIJKAFSTAND), r1(y + vy * KIJKAFSTAND), p.oog], fov: verticaleHoek(p.hfov), onstabiel: 'vergelijking met een foto, geen referentie' };
}
export function camerapunten(punten, { seed = 7 } = {}) {
  return { schema: 1, formaat: '1920x1080', seed, klok: 13, weer: 'helder', dag: 12, preset: 'quality:hoog,shadows:true,drawDistance:heelver,resolution:1,autoResolution:false', standaardDrempel: { minSsim: 0, maxSlecht: 1 }, beschrijving: 'Mapillary-pariteit (scripts/qa/mapillary_pariteit.mjs): de camera op de plek en in de richting van een Mapillary-beeld; geen referenties, het oordeel volgt uit de vergelijking.', punten: punten.map(camerapunt) };
}

// ---------------------------------------------------------------- beeldbewerking
// center-crop naar 16:9 en middelen naar w x h; geeft Float32 RGB (0..255), lengte w*h*3
export function naarRaster(img, w = RW, h = RH) {
  const doel = w / h;
  let cw = img.w, ch = img.h, cx0 = 0, cy0 = 0;
  if (img.w / img.h > doel) { cw = Math.round(img.h * doel); cx0 = Math.floor((img.w - cw) / 2); } else { ch = Math.round(img.w / doel); cy0 = Math.floor((img.h - ch) / 2); }
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const ya = cy0 + Math.floor((y * ch) / h), yb = Math.max(ya + 1, cy0 + Math.floor(((y + 1) * ch) / h));
    for (let x = 0; x < w; x++) {
      const xa = cx0 + Math.floor((x * cw) / w), xb = Math.max(xa + 1, cx0 + Math.floor(((x + 1) * cw) / w));
      let r = 0, g = 0, b = 0, n = 0;
      // hoogstens 6x6 monsters per cel (genoeg voor een gemiddelde, en snel bij 1920x1080)
      const sx = Math.max(1, Math.floor((xb - xa) / 6)), sy = Math.max(1, Math.floor((yb - ya) / 6));
      for (let yy = ya; yy < yb; yy += sy) for (let xx = xa; xx < xb; xx += sx) { const o = (yy * img.w + xx) * 4; r += img.data[o]; g += img.data[o + 1]; b += img.data[o + 2]; n++; }
      const o = (y * w + x) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
    }
  }
  return { w, h, rgb: out };
}

// sRGB (0..255) -> CIE Lab (D65)
export function lab(r, g, b) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
// tint (0..360), verzadiging en helderheid (0..1)
export function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx ? d / mx : 0, mx / 255];
}

// ---------------------------------------------------------------- metrieken
const SKY_MAX_LUM_STEP = 0.18;
// Het luchtmasker: per kolom van boven af zolang de pixel er als lucht uitziet (blauw of bijna wit/grijs en helder, of een
// vlakke grijze wolkenlaag); stopt bij de eerste pixel die dat niet is of bij een harde sprong in helderheid.
function luchtMasker(rgb, w, h) {
  const rand = new Int16Array(w), mask = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let y = 0, vorig = null;
    for (; y < h; y++) {
      const o = (y * w + x) * 3, r = rgb[o], g = rgb[o + 1], b = rgb[o + 2];
      const [hh, s, v] = hsv(r, g, b);
      const blauw = b >= r + 6 && b >= g - 4 && v > 0.45;
      const wit = s < 0.22 && v > 0.62;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const groenig = hh > 60 && hh < 170 && s > 0.2;
      const sprong = vorig !== null && Math.abs(lum - vorig) > SKY_MAX_LUM_STEP;
      if (!(blauw || wit) || groenig || sprong) break;
      vorig = lum; mask[y * w + x] = 1;
    }
    rand[x] = y;
  }
  return { rand, mask };
}

const LAB_BINS = [4, 5, 5]; // L, a, b
function palet(rgb, w, h, kies) {
  const hist = new Float32Array(LAB_BINS[0] * LAB_BINS[1] * LAB_BINS[2]); let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!kies(x, y)) continue;
    const o = (y * w + x) * 3, [L, a, b] = lab(rgb[o], rgb[o + 1], rgb[o + 2]);
    const li = Math.min(LAB_BINS[0] - 1, Math.floor(L / (100 / LAB_BINS[0])));
    const ai = Math.max(0, Math.min(LAB_BINS[1] - 1, Math.floor((a + 40) / (80 / LAB_BINS[1]))));
    const bi = Math.max(0, Math.min(LAB_BINS[2] - 1, Math.floor((b + 40) / (80 / LAB_BINS[2]))));
    hist[(li * LAB_BINS[1] + ai) * LAB_BINS[2] + bi]++; n++;
  }
  if (n) for (let i = 0; i < hist.length; i++) hist[i] /= n;
  return { hist, n: n / (w * h) };
}

// Alle metrieken van een raster ({ w, h, rgb })
export function metrieken(ras) {
  const { w, h, rgb } = ras;
  const { rand, mask } = luchtMasker(rgb, w, h);
  const luchtAandeel = mask.reduce((s, v) => s + v, 0) / (w * h);
  const skyline = Array.from(rand, (v) => v / h);
  const lumRij = new Float32Array(h), lumKol = new Float32Array(w);
  let groen = 0, grijs = 0, bruin = 0, lumSom = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 3, r = rgb[o], g = rgb[o + 1], b = rgb[o + 2];
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    lumRij[y] += lum / w; lumKol[x] += lum / h; lumSom += lum;
    if (mask[y * w + x]) continue;
    const [hh, s, v] = hsv(r, g, b);
    if (hh >= 70 && hh <= 170 && s > 0.18 && v > 0.12) groen++;
    else if (s < 0.17 && v > 0.15 && v < 0.85) grijs++;
    else if ((hh <= 40 || hh >= 340) && s > 0.22 && v < 0.75) bruin++;
  }
  const grond = Math.max(1, w * h * (1 - luchtAandeel));
  // de weg: onderste vijfde, de langste reeks bijna-grijze pixels rond het midden (breedte als aandeel van het beeld)
  const wegBreedte = [0.9, 0.8].map((fy) => {
    const y = Math.min(h - 1, Math.floor(fy * h)), vlak = (x) => { const o = (y * w + x) * 3, [, s, v] = hsv(rgb[o], rgb[o + 1], rgb[o + 2]); return s < 0.2 && v > 0.12 && v < 0.8; };
    let a = Math.floor(w / 2), b = a;
    if (!vlak(a)) { for (let d = 1; d < w / 4 && !vlak(a); d++) { if (vlak(Math.floor(w / 2) + d)) a = b = Math.floor(w / 2) + d; else if (vlak(Math.floor(w / 2) - d)) a = b = Math.floor(w / 2) - d; } if (!vlak(a)) return 0; }
    while (a > 0 && vlak(a - 1)) a--; while (b < w - 1 && vlak(b + 1)) b++;
    return (b - a + 1) / w;
  });
  const mid = skyline.slice(Math.floor(w * 0.25), Math.floor(w * 0.75)).sort((p, q) => p - q);
  return {
    skyline, luchtAandeel, horizon: mid[mid.length >> 1] ?? 0,
    paletLucht: palet(rgb, w, h, (x, y) => mask[y * w + x] === 1), paletGrond: palet(rgb, w, h, (x, y) => mask[y * w + x] === 0),
    lumRij: Array.from(lumRij), lumKol: Array.from(lumKol), gemLum: lumSom / (w * h),
    aandeel: { groen: groen / grond, grijs: grijs / grond, roodbruin: bruin / grond },
    weg: { breed90: wegBreedte[0], breed80: wegBreedte[1] },
  };
}

// ---------------------------------------------------------------- scores
const klem = (v) => Math.max(0, Math.min(1, v));
const doorsnede = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i]); return s; };
function correlatie(a, b) {
  const n = a.length; let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  if (saa < 1e-9 && sbb < 1e-9) return 1;
  if (saa < 1e-9 || sbb < 1e-9) return 0;
  return sab / Math.sqrt(saa * sbb);
}
const MAD = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
export const GEWICHT = { palet: 0.25, skyline: 0.2, ritme: 0.2, weg: 0.15, aandelen: 0.2 };

// m: metrieken van het Mapillary-beeld, s: die van het spelbeeld -> { score, delen: { palet, skyline, ritme, weg, aandelen } }
export function vergelijkMetrieken(m, s) {
  const lucht = m.paletLucht.n > 0.03 || s.paletLucht.n > 0.03 ? doorsnede(m.paletLucht.hist, s.paletLucht.hist) : 1;
  const grond = doorsnede(m.paletGrond.hist, s.paletGrond.hist);
  const delen = {
    palet: klem(0.3 * lucht + 0.7 * grond),
    skyline: klem(1 - MAD(m.skyline, s.skyline) / 0.25),
    ritme: klem((0.5 * (correlatie(m.lumRij, s.lumRij) + 1)) * 0.6 + 0.4 * (0.5 * (correlatie(m.lumKol, s.lumKol) + 1)) - 0.5 * Math.abs(m.gemLum - s.gemLum)),
    weg: klem(1 - (Math.abs(m.weg.breed90 - s.weg.breed90) + Math.abs(m.weg.breed80 - s.weg.breed80)) / 1.0 - Math.abs(m.horizon - s.horizon) / 0.5),
    aandelen: klem(1 - (Math.abs(m.aandeel.groen - s.aandeel.groen) + Math.abs(m.aandeel.grijs - s.aandeel.grijs) + Math.abs(m.aandeel.roodbruin - s.aandeel.roodbruin)) / 1.2),
  };
  let score = 0;
  for (const [k, g] of Object.entries(GEWICHT)) score += g * delen[k];
  return { score: Math.round(score * 1000) / 1000, delen: Object.fromEntries(Object.entries(delen).map(([k, v]) => [k, Math.round(v * 1000) / 1000])) };
}

const pct = (v) => Math.round(v * 100) + '%';
// Wat wijkt af, in gewone Nederlandse zinnen (spel = het spelbeeld, foto = het Mapillary-beeld)
export function beschrijfAfwijking(m, s) {
  const z = [];
  const dl = s.luchtAandeel - m.luchtAandeel;
  if (Math.abs(dl) > 0.08) z.push(`lucht: ${pct(s.luchtAandeel)} van het spelbeeld tegen ${pct(m.luchtAandeel)} van de foto (${dl > 0 ? 'meer lucht in het spel: lagere bebouwing of een lagere horizon' : 'minder lucht in het spel: te hoge gebouwen of bomen, of de horizon te hoog'})`);
  const dh = s.horizon - m.horizon;
  if (Math.abs(dh) > 0.1) z.push(`horizon: de bovenrand ligt in het spel ${dh > 0 ? 'lager' : 'hoger'} (${pct(s.horizon)} tegen ${pct(m.horizon)} van de beeldhoogte)`);
  for (const k of ['groen', 'grijs', 'roodbruin']) {
    const d = s.aandeel[k] - m.aandeel[k];
    if (Math.abs(d) > 0.12) z.push(`${k === 'roodbruin' ? 'rood-bruin (baksteen, daken)' : k}: ${pct(s.aandeel[k])} in het spel tegen ${pct(m.aandeel[k])} op de foto`);
  }
  const dw = s.weg.breed90 - m.weg.breed90;
  if (Math.abs(dw) > 0.2) z.push(`weg: ${dw > 0 ? 'breder' : 'smaller'} in het spel (${pct(s.weg.breed90)} tegen ${pct(m.weg.breed90)} van de beeldbreedte onderin)`);
  const dg = s.gemLum - m.gemLum;
  if (Math.abs(dg) > 0.12) z.push(`helderheid: het spel is ${dg > 0 ? 'lichter' : 'donkerder'} dan de foto (${pct(s.gemLum)} tegen ${pct(m.gemLum)})`);
  return z.length ? z : ['geen grote afwijking in de goedkope metrieken (kleur, rand, ritme, weg)'];
}

// Kleine schema-SVG van de bovenrand en de weg van beide beelden (geen foto): blauw foto, oranje spel
export function schemaSvg(m, s, maat = [192, 108]) {
  const [W, H] = maat, X = (i, n) => ((i / (n - 1)) * W).toFixed(1), Y = (v) => (v * H).toFixed(1);
  const lijn = (sk, kleur) => `<polyline fill="none" stroke="${kleur}" stroke-width="1.6" points="${sk.map((v, i) => X(i, sk.length) + ',' + Y(v)).join(' ')}"/>`;
  const weg = (w, kleur) => `<line x1="${((0.5 - w.breed90 / 2) * W).toFixed(1)}" x2="${((0.5 + w.breed90 / 2) * W).toFixed(1)}" y1="${(0.9 * H).toFixed(1)}" y2="${(0.9 * H).toFixed(1)}" stroke="${kleur}" stroke-width="3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schema van bovenrand en weg"><rect width="${W}" height="${H}" fill="#f4f1e8" stroke="#999"/>${lijn(m.skyline, '#1f5fbf')}${lijn(s.skyline, '#e07a1f')}${weg(m.weg, '#1f5fbf')}${weg(s.weg, '#e07a1f')}</svg>`;
}

// Het gemiddelde per categorie en het totaal
export function perCategorie(rijen) {
  const p = new Map();
  for (const r of rijen) { const a = p.get(r.cat) || { n: 0, som: 0, delen: {} }; a.n++; a.som += r.score; for (const [k, v] of Object.entries(r.delen)) a.delen[k] = (a.delen[k] || 0) + v; p.set(r.cat, a); }
  return [...p.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([cat, a]) => ({ cat, n: a.n, score: Math.round((a.som / a.n) * 1000) / 1000, delen: Object.fromEntries(Object.entries(a.delen).map(([k, v]) => [k, Math.round((v / a.n) * 1000) / 1000])) }));
}

// Nepbeelden in de vorm van de Graph API (voor --droog en de test): per categorie `n` beelden rond een eigen punt, deterministisch
export function fixtureBeelden(categorieen, n = 40, zaad = 11) {
  const r = rng(zaad), uit = {};
  let i = 1;
  for (const cat of categorieen) {
    const lon0 = 6.50 + r() * 0.2, lat0 = 53.20 + r() * 0.12;
    uit[cat] = Array.from({ length: n }, () => ({
      id: String(100000 + i++), computed_geometry: { type: 'Point', coordinates: [lon0 + (r() - 0.5) * 0.01, lat0 + (r() - 0.5) * 0.006] },
      computed_compass_angle: Math.round(r() * 3600) / 10, camera_type: r() < 0.9 ? 'perspective' : 'fisheye', camera_parameters: [0.4 + r() * 0.2, -0.1, 0.01],
      captured_at: Date.UTC(2021 + Math.floor(r() * 4), Math.floor(r() * 12), 10), is_pano: r() < 0.05, width: 2704, height: 1520, sequence: 's' + Math.floor(r() * 6),
    }));
  }
  return uit;
}

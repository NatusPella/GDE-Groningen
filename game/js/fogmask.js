// De ontdekte kaart (fog of war, playtest 19-12; docs/KAART-ONTWERP.md): een laagresolutie raster over de hele provincie
// waarin elke cel van 100 m bij 100 m "gezien" of "nog niet gezien" is. Het raster vult zich door te bewegen (de straal hangt
// af van hoe je reist: vliegend zie je veel verder dan te voet), door een plek te bezoeken, door een uitkijkpunt of een
// gekochte streekkaart en door een snelreis (alleen het doel). Puur en Node-safe: geen DOM, geen opslag, geen netwerk.
// fogmasklive.js houdt het masker van deze speler bij (per speler, #429: de groep deelt het niet vanzelf), mapview.js en de
// minikaart (hud_panel.js) lezen het. Opslag: in de save (veld `kaart`), compact als run-lengtes (encodeMask).

// Het vaste raster: een doos in wereldmeters die de hele provincie met een rand omvat (wgsToWorld van 52.80 N 6.10 O en
// 53.60 N 7.30 O, afgerond). Vast, zodat een opgeslagen masker na een nieuwe wereldbouw op dezelfde plek blijft liggen.
export const FOG_RES = 100;
export const FOG_BOX = Object.freeze([-32000, -44000, 50000, 48000]);
const FOG_VERSION = 1;

// De straal (m) die je ziet terwijl je reist. Te voet zie je de straat en de huizen om je heen; in een auto de weg en wat
// erlangs ligt; vliegend overzie je een groot stuk land. Een stilstaande speler ziet de kleinste straal van zijn soort.
export const REVEAL_R = Object.freeze({ voet: 160, fiets: 190, auto: 240, boot: 300, trein: 260, vliegend: 750 });
export const VIEWPOINT_R = 2200;   // een uitkijkpunt (toren, terp, brug, molen): het land rondom
export const MAP_BUY_R = 3200;     // een gekochte streekkaart: het gebied rond het loket
export const TRAVEL_R = 260;       // een snelreis: alleen het doel
const PLACE_R = 180;        // een bezochte plek (missiedoel, winkel, huis)

// De soort reizen van een speler (plain object, geen THREE): vliegend, boot, trein, fiets, auto of te voet.
export function travelKind(p) {
  if (!p) return 'voet';
  const v = p.inVehicle;
  if (p.pigeonMode || p.flying || (v && (v.isHeli || v.isPlane || v.isBalloon || v.flying))) return 'vliegend';
  if (!v) return 'voet';
  if (v.isBoat) return 'boot';
  if (v.isTrain) return 'trein';
  if (v.isBike || v.kind === 'bike' || v.kind === 'fiets') return 'fiets';
  return 'auto';
}
export const revealRadius = (kind) => REVEAL_R[kind] || REVEAL_R.voet;

// Een leeg masker over het vaste raster (of een eigen doos voor tests).
export function createFogMask(box = FOG_BOX, res = FOG_RES) {
  const w = Math.ceil((box[2] - box[0]) / res), h = Math.ceil((box[3] - box[1]) / res);
  return { v: FOG_VERSION, x0: box[0], y0: box[1], res, w, h, bits: new Uint8Array(w * h), count: 0, stamp: 0 };
}

export function cellOf(m, x, y) {
  if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return -1;
  const i = Math.floor((x - m.x0) / m.res), j = Math.floor((y - m.y0) / m.res);
  if (i < 0 || j < 0 || i >= m.w || j >= m.h) return -1;
  return j * m.w + i;
}

// Is deze plek gezien? Buiten het raster: nee.
export function isRevealed(m, x, y) {
  const c = cellOf(m, x, y);
  return c >= 0 && m.bits[c] === 1;
}

// Een cirkel onthullen. Geeft het geraakte venster in cellen ({ i0, j0, i1, j1, n }) of null als er niets nieuw werd.
// Kosten: hooguit (2r/res)^2 cellen, voor de grootste straal (streekkaart, 3,2 km) zo'n 4.100; voor te voet 13.
export function revealCircle(m, x, y, r) {
  if (!m || !Number.isFinite(x) || !Number.isFinite(y) || !(r > 0)) return null;
  const res = m.res;
  const i0 = Math.max(0, Math.floor((x - r - m.x0) / res)), i1 = Math.min(m.w - 1, Math.floor((x + r - m.x0) / res));
  const j0 = Math.max(0, Math.floor((y - r - m.y0) / res)), j1 = Math.min(m.h - 1, Math.floor((y + r - m.y0) / res));
  if (i1 < i0 || j1 < j0) return null;
  const r2 = r * r;
  let n = 0;
  for (let j = j0; j <= j1; j++) {
    const cy = m.y0 + (j + 0.5) * res - y;
    const row = j * m.w;
    for (let i = i0; i <= i1; i++) {
      const cx = m.x0 + (i + 0.5) * res - x;
      if (cx * cx + cy * cy > r2) continue;
      if (m.bits[row + i] === 0) { m.bits[row + i] = 1; n++; }
    }
  }
  if (!n) return null;
  m.count += n;
  m.stamp++;
  return { i0, j0, i1, j1, n };
}

// Een veelhoek onthullen (een bezochte buurt bij het afleiden van een oude save): elke cel waarvan het midden erin ligt.
// ring: [[x, y], ...]. Geeft het aantal nieuwe cellen.
export function revealPolygon(m, ring) {
  if (!m || !Array.isArray(ring) || ring.length < 3) return 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of ring) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const i0 = Math.max(0, Math.floor((x0 - m.x0) / m.res)), i1 = Math.min(m.w - 1, Math.floor((x1 - m.x0) / m.res));
  const j0 = Math.max(0, Math.floor((y0 - m.y0) / m.res)), j1 = Math.min(m.h - 1, Math.floor((y1 - m.y0) / m.res));
  let n = 0;
  for (let j = j0; j <= j1; j++) {
    const py = m.y0 + (j + 0.5) * m.res;
    for (let i = i0; i <= i1; i++) {
      const px = m.x0 + (i + 0.5) * m.res;
      let inside = false;
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const ya = ring[a][1], yb = ring[b][1];
        if ((ya > py) !== (yb > py) && px < ((ring[b][0] - ring[a][0]) * (py - ya)) / (yb - ya) + ring[a][0]) inside = !inside;
      }
      const c = j * m.w + i;
      if (inside && m.bits[c] === 0) { m.bits[c] = 1; n++; }
    }
  }
  if (n) { m.count += n; m.stamp++; }
  return n;
}

// Twee maskers samen (kaart delen): alles wat de ander zag komt erbij. Geeft het aantal nieuwe cellen. Alleen op hetzelfde raster.
export function mergeMask(into, other) {
  if (!into || !other || into.w !== other.w || into.h !== other.h || into.res !== other.res || into.x0 !== other.x0 || into.y0 !== other.y0) return 0;
  let n = 0;
  const a = into.bits, b = other.bits;
  for (let i = 0; i < a.length; i++) if (b[i] === 1 && a[i] === 0) { a[i] = 1; n++; }
  if (n) { into.count += n; into.stamp++; }
  return n;
}

// Welk deel van een doos (wereldmeters) is gezien, 0 tot 1 (de teller in de kaartkop en de tests).
export function revealedFraction(m, box = null) {
  if (!m) return 0;
  if (!box) return m.bits.length ? m.count / m.bits.length : 0;
  const i0 = Math.max(0, Math.floor((box[0] - m.x0) / m.res)), i1 = Math.min(m.w - 1, Math.floor((box[2] - m.x0) / m.res));
  const j0 = Math.max(0, Math.floor((box[1] - m.y0) / m.res)), j1 = Math.min(m.h - 1, Math.floor((box[3] - m.y0) / m.res));
  let n = 0, t = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { t++; n += m.bits[j * m.w + i]; }
  return t ? n / t : 0;
}

// --- opslag ------------------------------------------------------------------------------------------
// Run-lengtes over de rij-voor-rij cellen, beginnend met een run nullen, elke lengte als varint (7 bits per byte), daarna
// base64. Een ontdekte kaart bestaat uit aaneengesloten vlekken, dus een volle provincie past in een paar kilobyte (de test
// meet het). Geen Buffer en geen btoa nodig: een eigen base64, zodat Node en de browser hetzelfde schrijven.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return s;
}
function fromB64(s) {
  const clean = String(s).replace(/[^A-Za-z0-9+/]/g, '');
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const q = [0, 1, 2, 3].map((k) => (i + k < clean.length ? B64.indexOf(clean[i + k]) : -1));
    const n = ((q[0] & 63) << 18) | ((Math.max(0, q[1]) & 63) << 12) | ((Math.max(0, q[2]) & 63) << 6) | (Math.max(0, q[3]) & 63);
    out.push((n >> 16) & 255);
    if (q[2] >= 0) out.push((n >> 8) & 255);
    if (q[3] >= 0) out.push(n & 255);
  }
  return out;
}

export function encodeMask(m) {
  if (!m) return null;
  const bytes = [];
  const push = (n) => { while (n >= 128) { bytes.push((n & 127) | 128); n = Math.floor(n / 128); } bytes.push(n); };
  let cur = 0, run = 0;
  for (let i = 0; i < m.bits.length; i++) {
    if (m.bits[i] === cur) { run++; continue; }
    push(run); cur = m.bits[i]; run = 1;
  }
  push(run);
  return { v: FOG_VERSION, x0: m.x0, y0: m.y0, res: m.res, w: m.w, h: m.h, rle: toB64(bytes) };
}

// Terug naar een masker; een kapot of vreemd veld geeft null (de save laadt dan met een afgeleid masker, nooit stuk).
// Een masker op een ander raster wordt overgezet: elke geziene cel onthult de cel(len) van het vaste raster op zijn midden.
export function decodeMask(data, box = FOG_BOX, res = FOG_RES) {
  if (!data || typeof data !== 'object' || typeof data.rle !== 'string') return null;
  const w = data.w | 0, h = data.h | 0, r = Number(data.res);
  if (!(w > 0 && h > 0 && r > 0) || w * h > 4e6 || !Number.isFinite(data.x0) || !Number.isFinite(data.y0)) return null;
  const bytes = fromB64(data.rle);
  const src = new Uint8Array(w * h);
  let at = 0, cur = 0, k = 0;
  while (k < bytes.length && at <= src.length) {
    let n = 0, mul = 1, b;
    do { b = bytes[k++]; n += (b & 127) * mul; mul *= 128; } while (b >= 128 && k < bytes.length);
    if (cur) src.fill(1, at, Math.min(src.length, at + n));
    at += n; cur ^= 1;
  }
  if (at !== src.length) return null;
  const m = createFogMask(box, res);
  if (data.x0 === m.x0 && data.y0 === m.y0 && w === m.w && h === m.h && r === m.res) {
    m.bits.set(src);
    for (let i = 0; i < src.length; i++) m.count += src[i];
    return m;
  }
  // elke cel van het vaste raster waarvan het midden in een geziene cel van het oude raster ligt
  for (let j = 0; j < m.h; j++) {
    const sj = Math.floor((m.y0 + (j + 0.5) * m.res - data.y0) / r);
    if (sj < 0 || sj >= h) continue;
    for (let i = 0; i < m.w; i++) {
      const si = Math.floor((m.x0 + (i + 0.5) * m.res - data.x0) / r);
      if (si >= 0 && si < w && src[sj * w + si]) { m.bits[j * m.w + i] = 1; m.count++; }
    }
  }
  return m;
}

// --- een oude save (zonder veld `kaart`) ---------------------------------------------------------------
// Wat al bekend was, komt op de kaart: de bezochte buurten (de veelhoeken van Veroverd), de plekken waar je was (bezochte
// herkenningspunten, missiedoelen, het eigen huis, de laatste plek) met een ruime straal, en de gebruikte uitkijkpunten met hun
// volle straal. src: { buurten: [ring], plekken: [{x, y}], uitkijk: [{x, y}], pos: {x, y} }. Geeft het nieuwe masker.
export function seedLegacy(src = {}, box = FOG_BOX, res = FOG_RES) {
  const m = createFogMask(box, res);
  for (const ring of src.buurten || []) revealPolygon(m, ring);
  for (const p of src.plekken || []) if (p) revealCircle(m, p.x, p.y, PLACE_R * 2);
  for (const p of src.uitkijk || []) if (p) revealCircle(m, p.x, p.y, VIEWPOINT_R);
  if (src.pos) revealCircle(m, src.pos.x, src.pos.y, REVEAL_R.auto * 2);
  return m;
}

// --- het mistniveau per kaartcel ------------------------------------------------------------------------
// De kaart tekent zijn eigen masker op zijn eigen raster (mapview.js, 80 m per pixel, de doos van de provincie). Per cel van dat
// raster: 0 waar je was, anders het mistniveau dat de streek geeft (bekend uit een uitkijkpunt: lichter; onbekend: zwaar). De zachte
// rand komt van de blur van het kaartmasker. Alle getallen 0 tot 255. grid: { w, h, minx, miny, res }; streekLevel(i): het niveau
// zonder ontdekking (bijv. applyStreekMist); out: Uint8Array van w * h.
export const FOG_LEVEL = Object.freeze({ gezien: 0, overzien: 150, onbekend: 228 });
// De dekking van de mistkleur boven de kleurloze, onscherpe waas (mapview.js drawDiscovery). Keuring 23-12 (draait het besluit van 19-12
// "onbekend is echt donker" terug): onbekend gebied is papier met een licht raster, geen zwart vlak; water en hoofdwegen blijven als vorm zichtbaar.
export const FOG_TINT = 0.86;
// Staat de mist aan? De instelling "Hele kaart tonen" (heleKaart) zet hem uit; een oude instelling showFog: false ook.
export const fogShown = (settings) => !!settings && settings.showFog !== false && !settings.heleKaart;
export function fogLevels(m, grid, streekLevel, out = new Uint8Array(grid.w * grid.h)) {
  const { w, h, minx, miny, res } = grid;
  const col = new Int32Array(w);
  for (let i = 0; i < w; i++) { const fi = Math.floor((minx + (i + 0.5) * res - m.x0) / m.res); col[i] = fi >= 0 && fi < m.w ? fi : -1; }
  for (let j = 0; j < h; j++) {
    const fj = Math.floor((miny + (j + 0.5) * res - m.y0) / m.res);
    const rowOk = fj >= 0 && fj < m.h, frow = fj * m.w;
    for (let i = 0; i < w; i++) {
      const at = j * w + i;
      const seen = rowOk && col[i] >= 0 && m.bits[frow + col[i]] === 1;
      out[at] = seen ? FOG_LEVEL.gezien : streekLevel(at);
    }
  }
  return out;
}

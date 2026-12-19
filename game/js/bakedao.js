// Gebakken licht per tegel (#1319): een occlusieraster van de grond rond de gebouwen, in de wereldbouw uitgerekend en als BLOB 'ao1'
// in de tegel gezet. Het spel legt het over de grondmaterialen (terrain3d.js: terrein, wegen, gras) in plaats van het live te
// berekenen: contactschaduw tegen gevels en donkere straatkloven zonder een extra pass. Puur (geen three.js, geen DOM): de wereldbouw
// (scripts/world/pack_tiles.mjs), de tegelstroom (tileworld.js) en scripts/bakedao_test.mjs delen deze code.
// Samen spelen: lokaal per speler (rendering); de gegevens zitten in de tegel en zijn dus voor elke speler gelijk.
import { tileOrigin, TILE_M } from './gdt.js';

export const AO_NAME = 'ao1';          // de naam van de BLOB in de tegel
const AO_VERSION = 1;           // in index.json: global.bakedAo, zodat een wereld zonder dit blijkt
export const AO_CELL = 8;              // m per cel van het opgeslagen raster
export const AO_N = TILE_M / AO_CELL;  // 125 cellen per tegelzijde
export const AO_WINDOW = 512;          // cellen per zijde van het venster in het spel (4096 m): 4 x 4 tegels, wrap-around
export const AO_OPEN = 255;            // geen occlusie
export const AO_MIN = 0.55;            // de donkerste waarde (factor op de kleur) in een nauwe straatkloof
const PAD = 28;                        // m buiten de tegel waar gebouwen nog meetellen
const RCELL = 4;                       // m per cel van het hoogteraster
const STEPS = 8;                       // stappen van RCELL m per richting (32 m)
const DIRS = 8;

// Hoogte (m) van een gebouwrij; zonder cijfer drie verdiepingen.
const buildingHeight = (b) => (Number.isFinite(b.h) && b.h > 0 ? b.h : Number.isFinite(b.hm) && b.hm > 0 ? b.hm : 9);

// buildings: [{ pts: [[x, y], ...] (wereldmeters), h }]. Geeft een Uint8Array(AO_N * AO_N), rij = y van zuid naar noord, of null als
// niets in deze tegel schaduw geeft (dan staat er niets in de tegel).
export function bakeAoGrid(buildings, i, j) {
  const [ox, oy] = tileOrigin(i, j);
  const R = Math.round((TILE_M + 2 * PAD) / RCELL), x0 = ox - PAD, y0 = oy - PAD;
  const H = new Float32Array(R * R);
  let any = false;
  for (const b of buildings || []) {
    const pts = b && b.pts;
    if (!pts || pts.length < 3) continue;
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const p of pts) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); }
    if (bx1 < x0 || bx0 > x0 + R * RCELL || by1 < y0 || by0 > y0 + R * RCELL) continue;
    const h = buildingHeight(b);
    const r0 = Math.max(0, Math.floor((by0 - y0) / RCELL)), r1 = Math.min(R - 1, Math.ceil((by1 - y0) / RCELL));
    for (let r = r0; r <= r1; r++) {
      const y = y0 + (r + 0.5) * RCELL, xs = [];
      for (let k = 0, n = pts.length; k < n; k++) {
        const p = pts[k], q = pts[(k + 1) % n];
        if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
      xs.sort((a, c) => a - c);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - x0) / RCELL - 0.5)), c1 = Math.min(R - 1, Math.floor((xs[k + 1] - x0) / RCELL - 0.5));
        for (let c = c0; c <= c1; c++) { if (H[r * R + c] < h) H[r * R + c] = h; any = true; }
      }
    }
  }
  if (!any) return null;
  const out = new Uint8Array(AO_N * AO_N).fill(AO_OPEN);
  let dark = false;
  const dx = [], dy = [];
  for (let d = 0; d < DIRS; d++) { dx.push(Math.cos((d * 2 * Math.PI) / DIRS)); dy.push(Math.sin((d * 2 * Math.PI) / DIRS)); }
  for (let b = 0; b < AO_N; b++) {
    for (let a = 0; a < AO_N; a++) {
      const cx = (ox + (a + 0.5) * AO_CELL - x0) / RCELL, cy = (oy + (b + 0.5) * AO_CELL - y0) / RCELL; // in cellen van het hoogteraster
      const ci = Math.floor(cx), cj = Math.floor(cy);
      if (H[cj * R + ci] > 0) continue; // onder een dak: niet te zien
      let occl = 0;
      for (let d = 0; d < DIRS; d++) {
        let best = 0;
        for (let s = 1; s <= STEPS; s++) {
          const px = Math.floor(cx + dx[d] * s), py = Math.floor(cy + dy[d] * s);
          if (px < 0 || py < 0 || px >= R || py >= R) break;
          const h = H[py * R + px];
          if (h > 0) { const t = h / (s * RCELL); if (t > best) best = t; }
        }
        occl += best / Math.sqrt(1 + best * best); // sinus van de horizonhoek
      }
      const v = Math.max(AO_MIN, 1 - 0.6 * (occl / DIRS) * 1.6);
      const q = Math.round(v * 255);
      if (q < AO_OPEN - 2) { out[b * AO_N + a] = q; dark = true; }
    }
  }
  return dark ? out : null;
}

// Het venster in het spel: een toroidaal raster van AO_WINDOW x AO_WINDOW cellen over wat nu geladen is. Een tegel schrijft zijn 125 x 125
// cellen op zijn plek (mod 512) en een tegel die wegvalt zet ze weer open; wat niet geladen is, is open. Geen three.js: terrain3d.js
// legt `data` als texture over de grond en luistert op `onChange`. Vier bytes per cel (RGBA): r het licht, g, b, a de grondkleur uit de
// luchtfoto (groundcolor.js, #1168; 0, 0, 0 = geen kleur). Eén texture voor beide: geen extra texture of sampler in de shader.
export class AoWindow {
  constructor(n = AO_WINDOW) {
    this.n = n; this.data = new Uint8Array(n * n * 4); this.tiles = new Set(); this.colorTiles = new Set(); this.version = 0; this.onChange = null;
    for (let k = 0; k < n * n; k++) this.data[k * 4] = AO_OPEN;
  }
  get count() { return this.tiles.size; }
  get colorCount() { return this.colorTiles.size; }
  _each(i, j, f) {
    const n = this.n;
    for (let b = 0; b < AO_N; b++) {
      const row = ((((j * AO_N + b) % n) + n) % n) * n;
      for (let a = 0; a < AO_N; a++) f(row + ((((i * AO_N + a) % n) + n) % n), b * AO_N + a);
    }
  }
  add(i, j, bytes) {
    if (!bytes || bytes.length !== AO_N * AO_N) return false;
    this._each(i, j, (o, k) => { this.data[o * 4] = bytes[k]; });
    this.tiles.add(i + ',' + j); this._changed();
    return true;
  }
  remove(i, j) {
    if (!this.tiles.delete(i + ',' + j)) return false;
    this._each(i, j, (o) => { this.data[o * 4] = AO_OPEN; });
    this._changed();
    return true;
  }
  // rgb: Uint8Array(AO_N * AO_N * 3) uit groundColorRgb
  addColor(i, j, rgb) {
    if (!rgb || rgb.length !== AO_N * AO_N * 3) return false;
    this._each(i, j, (o, k) => { this.data[o * 4 + 1] = rgb[k * 3]; this.data[o * 4 + 2] = rgb[k * 3 + 1]; this.data[o * 4 + 3] = rgb[k * 3 + 2]; });
    this.colorTiles.add(i + ',' + j); this._changed();
    return true;
  }
  removeColor(i, j) {
    if (!this.colorTiles.delete(i + ',' + j)) return false;
    this._each(i, j, (o) => { this.data[o * 4 + 1] = this.data[o * 4 + 2] = this.data[o * 4 + 3] = 0; });
    this._changed();
    return true;
  }
  _changed() { this.version++; if (this.onChange) this.onChange(this); }
  // de factor (0..1) op wereldplek (x, y), bilineair zoals de grafische kaart het doet
  sample(x, y) {
    const n = this.n, gx = (x - 330) / AO_CELL - 0.5, gy = (y - 75) / AO_CELL - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const at = (cx, cy) => this.data[(((((cy % n) + n) % n) * n) + ((((cx % n) + n) % n))) * 4];
    return ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy) / 255;
  }
  // de grondkleur [r, g, b] (0..255) van de cel op (x, y), of null zonder kleur
  colorAt(x, y) {
    const n = this.n, cx = Math.floor((x - 330) / AO_CELL), cy = Math.floor((y - 75) / AO_CELL);
    const o = (((((cy % n) + n) % n) * n) + ((((cx % n) + n) % n))) * 4;
    const d = this.data;
    return d[o + 1] || d[o + 2] || d[o + 3] ? [d[o + 1], d[o + 2], d[o + 3]] : null;
  }
}
export const aoWindow = new AoWindow();

// Sim-kern (#1460, v077-b): de terreinhoogte (terrainraster.js sampleRaster/TerrainField.at) als dichte typed arrays, voor bulkvragen
// (honderden auto's, voetgangers en dieren per frame) zonder Map-opzoeking op een sleutelstring per punt. Alleen het terrein:
// de ribbons (bruggen, viaducten, perrons) van elevation.js surfaceAt blijven bij de wereld; de brug vraagt hier de grondhoogte
// en past daar zijn eigen hoogte op toe.
//
// Geheugenindeling:
//   z          Float32Array  alle rasters achter elkaar (rij voor rij, w*h per raster); NaN = geen data
//   rw, rh     Int32Array(nr)   breedte, hoogte (cellen)
//   rcell      Float64Array(nr) celgrootte (m)
//   rx0, ry0   Float64Array(nr) wereldhoek van cel (0,0)
//   roff       Int32Array(nr)   begin in z
//   tileGrid   Int32Array(tw*th) raster-index per 1-km-tegel (-1 = niets); tegel (tx, ty) = floor((x - GRID_X0)/1000), idem y; pas aangemaakt bij de eerste tegel
//   order      levende raster-indexen in invoegvolgorde; free: vrije slots per celaantal (hergebruik na drop, het z-blok krimpt niet)
export const TILE = 1000, GRID_X0 = 330, GRID_Y0 = 75;

export class HeightField {
  constructor(tw = 1024, th = 1024) {
    this.tw = tw; this.th = th; this.tileGrid = null; // pas bij de eerste tegel (4 MB)
    this.nr = 0; this.z = new Float32Array(0);
    this.rw = new Int32Array(8); this.rh = new Int32Array(8); this.rcell = new Float64Array(8);
    this.rx0 = new Float64Array(8); this.ry0 = new Float64Array(8); this.roff = new Int32Array(8);
    this.used = 0; this.rev = 0; // rev telt elke add/drop: de WASM-brug (simwasm.js) ziet daaraan dat zijn kopie verouderd is
    this.order = [];  // alle levende rasters in invoegvolgorde (de zoekvolgorde van TerrainField.at)
    this.free = new Map(); // celaantal -> lijst vrije slots met die grootte (hergebruik na drop)
  }
  _growMeta() {
    const g = (a, T) => { const b = new T(a.length * 2); b.set(a); return b; };
    this.rw = g(this.rw, Int32Array); this.rh = g(this.rh, Int32Array); this.rcell = g(this.rcell, Float64Array);
    this.rx0 = g(this.rx0, Float64Array); this.ry0 = g(this.ry0, Float64Array); this.roff = g(this.roff, Int32Array);
  }
  _tileIdx(R) {
    if (R.w * R.cell !== TILE) return -1;
    const tx = Math.floor((R.x0 - GRID_X0 + 1) / TILE), ty = Math.floor((R.y0 - GRID_Y0 + 1) / TILE);
    return tx >= 0 && ty >= 0 && tx < this.tw && ty < this.th ? ty * this.tw + tx : -1;
  }
  _fill(k, R) {
    this.rw[k] = R.w; this.rh[k] = R.h; this.rcell[k] = R.cell; this.rx0[k] = R.x0; this.ry0[k] = R.y0;
    this.z.set(R.z, this.roff[k]);
  }
  /** Voegt een gedecodeerd raster ({ w, h, cell, x0, y0, z }) toe. @returns {number} rasterindex */
  add(R) {
    this.rev++;
    const size = R.w * R.h, fl = this.free.get(size);
    let k;
    if (fl && fl.length) { k = fl.pop(); this._fill(k, R); }
    else {
      const need = this.used + size;
      if (need > this.z.length) { const z = new Float32Array(Math.max(need, this.z.length * 2)); z.set(this.z.subarray(0, this.used)); this.z = z; }
      if (this.nr === this.rw.length) this._growMeta();
      k = this.nr++; this.roff[k] = this.used; this.used = need; this._fill(k, R);
    }
    this.order.push(k);
    const ti = this._tileIdx(R);
    if (ti >= 0) { if (!this.tileGrid) this.tileGrid = new Int32Array(this.tw * this.th).fill(-1); this.tileGrid[ti] = k; }
    return k;
  }
  /** Vervangt de inhoud van raster k (zelfde plek in de zoekvolgorde als de grootte gelijk blijft); anders drop + add. @returns {number} nieuwe index */
  replace(k, R) {
    if (this.rw[k] * this.rh[k] === R.w * R.h) {
      const old = { w: this.rw[k], cell: this.rcell[k], x0: this.rx0[k], y0: this.ry0[k] };
      const oi = this._tileIdx(old); if (oi >= 0 && this.tileGrid) this.tileGrid[oi] = -1;
      this._fill(k, R);
      const ni = this._tileIdx(R); if (ni >= 0) { if (!this.tileGrid) this.tileGrid = new Int32Array(this.tw * this.th).fill(-1); this.tileGrid[ni] = k; }
      return k;
    }
    this.drop(k);
    return this.add(R);
  }
  /** Haalt raster k weg (de plek komt vrij voor een raster van dezelfde grootte). Een tegelverwijzing gaat weg, wie hem ook bezat (zoals TerrainField.drop). */
  drop(k) {
    this.rev++;
    const old = { w: this.rw[k], cell: this.rcell[k], x0: this.rx0[k], y0: this.ry0[k] };
    const ti = this._tileIdx(old); if (ti >= 0 && this.tileGrid) this.tileGrid[ti] = -1;
    const i = this.order.indexOf(k); if (i >= 0) this.order.splice(i, 1);
    const size = this.rw[k] * this.rh[k];
    this.rw[k] = 0; this.rh[k] = 0;
    let fl = this.free.get(size); if (!fl) this.free.set(size, fl = []);
    fl.push(k);
  }
  /** Bilineair in raster k; NaN buiten het raster of bij geen data (zoals sampleRaster: null). */
  sampleIn(k, x, y) {
    const w = this.rw[k], h = this.rh[k], cell = this.rcell[k];
    const u = (x - this.rx0[k]) / cell - 0.5, v = (y - this.ry0[k]) / cell - 0.5;
    if (u < -0.5 || v < -0.5 || u > w - 0.5 || v > h - 0.5) return NaN;
    const i = Math.max(0, Math.min(w - 2, Math.floor(u))), j = Math.max(0, Math.min(h - 2, Math.floor(v)));
    const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j));
    const z = this.z, o = this.roff[k] + j * w + i;
    const a = z[o], b = z[o + 1], c = z[o + w], d = z[o + w + 1];
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv; // NaN plant zich voort: geen data
  }
  /** Hoogte in (x, y) in m; 0 waar geen raster dekt (vlak), zoals TerrainField.at. */
  at(x, y) {
    const tx = Math.floor((x - GRID_X0) / TILE), ty = Math.floor((y - GRID_Y0) / TILE);
    let T = -1;
    if (this.tileGrid && tx >= 0 && ty >= 0 && tx < this.tw && ty < this.th) {
      T = this.tileGrid[ty * this.tw + tx];
      if (T >= 0) { const z = this.sampleIn(T, x, y); if (z === z) return z; }
    }
    const o = this.order;
    for (let i = 0; i < o.length; i++) {
      const k = o[i];
      if (k === T) continue;
      const w = this.rw[k] * this.rcell[k], h = this.rh[k] * this.rcell[k];
      if (x < this.rx0[k] || y < this.ry0[k] || x > this.rx0[k] + w || y > this.ry0[k] + h) continue;
      const z = this.sampleIn(k, x, y);
      if (z === z) return z;
    }
    return 0;
  }
}

/** Bulk: out[i] = hoogte in (xs[i], ys[i]) voor i < n. */
export function sampleHeights(F, xs, ys, n, out) {
  for (let i = 0; i < n; i++) out[i] = F.at(xs[i], ys[i]);
  return out;
}

// Sim-kern (#1460, v077-b): ruimtelijke hash als dicht raster op typed arrays (counting sort), per stap of per frame opnieuw gebouwd.
// Vervangt voor bewegende entiteiten (auto's, voetgangers, dieren) de Map-van-arrays van spatialgrid.js: geen Map, geen array per cel,
// geen Set voor ontdubbelen (elk punt zit in precies een cel). Punten, geen vakken: een kaartrand-clamp maakt de uitkomst een
// superset (de beller test de echte afstand zelf, net als bij SpatialGrid.queryRadius).
//
// Geheugenindeling (alles Int32Array, behalve de ingangen):
//   cellStart[c] .. cellStart[c+1]  = bereik in `items` voor cel c (c = cy * nx + cx), lengte nx*ny+1
//   items[k]                        = entiteitsindex (0..n-1), per cel oplopend gesorteerd op index (stabiel, dus herhaalbaar)
//   cellOf[i]                       = cel van entiteit i (voor een snelle eigen-cel-lookup)
export class PointGrid {
  /** @param {number} cell celgrootte in m  @param {number} nx aantal cellen in x  @param {number} ny aantal cellen in y  @param {number} maxItems capaciteit */
  constructor(cell = 16, nx = 256, ny = 256, maxItems = 4096) {
    this.cell = cell; this.inv = 1 / cell; this.nx = nx; this.ny = ny;
    this.ox = 0; this.oy = 0; // wereldpositie van de linkeronderhoek van cel (0,0)
    this.cellStart = new Int32Array(nx * ny + 1);
    this.items = new Int32Array(maxItems);
    this.cellOf = new Int32Array(maxItems);
    this.count = 0;
  }
  /** Zet het venster zo dat (cx, cy) in het midden valt. */
  centerOn(cx, cy) { this.ox = cx - this.nx * this.cell * 0.5; this.oy = cy - this.ny * this.cell * 0.5; }
  _cx(x) { const c = Math.floor((x - this.ox) * this.inv); return c < 0 ? 0 : c >= this.nx ? this.nx - 1 : c; }
  _cy(y) { const c = Math.floor((y - this.oy) * this.inv); return c < 0 ? 0 : c >= this.ny ? this.ny - 1 : c; }
  /**
   * Bouwt het raster uit xs/ys[0..n-1]. `skip` (Uint8Array, optioneel): 1 = niet opnemen.
   * @returns {number} aantal opgenomen punten
   */
  build(xs, ys, n, skip = null) {
    if (n > this.items.length) { this.items = new Int32Array(n * 2); this.cellOf = new Int32Array(n * 2); }
    const cs = this.cellStart, nx = this.nx;
    cs.fill(0);
    let m = 0;
    for (let i = 0; i < n; i++) {
      if (skip && skip[i]) { this.cellOf[i] = -1; continue; }
      const c = this._cy(ys[i]) * nx + this._cx(xs[i]);
      this.cellOf[i] = c; cs[c + 1]++; m++;
    }
    for (let c = 0; c < cs.length - 1; c++) cs[c + 1] += cs[c];
    // vul met een tweede teller; hergebruik de items zelf als cursor via een kopie van de starts
    const cur = this._cur || (this._cur = new Int32Array(cs.length));
    cur.set(cs);
    for (let i = 0; i < n; i++) {
      const c = this.cellOf[i];
      if (c < 0) continue;
      this.items[cur[c]++] = i;
    }
    this.count = m;
    return m;
  }
  /**
   * Alle punten in de cellen die het vierkant (x +- r, y +- r) raken, in `out` (Int32Array); stopt bij out.length.
   * @returns {number} aantal gevonden indexen (een superset van de punten binnen r)
   */
  queryRadius(out, x, y, r) {
    const cx0 = this._cx(x - r), cx1 = this._cx(x + r), cy0 = this._cy(y - r), cy1 = this._cy(y + r);
    const cs = this.cellStart, it = this.items, cap = out.length, nx = this.nx;
    let k = 0;
    for (let cy = cy0; cy <= cy1; cy++) {
      const row = cy * nx;
      for (let cx = cx0; cx <= cx1; cx++) {
        const a = cs[row + cx], b = cs[row + cx + 1];
        for (let j = a; j < b; j++) { if (k >= cap) return k; out[k++] = it[j]; }
      }
    }
    return k;
  }
}

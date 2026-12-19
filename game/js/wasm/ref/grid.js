// JS-terugval en referentie van het CSR-raster (wasm/src/grid.rs, ADR 0076). Dezelfde celindeling, dezelfde limieten en dezelfde
// volgorde van een query (cel voor cel, cx buiten, per cel oplopende itemindex, elk item eenmaal).
export const MAX_CELLS = 4194304;
export const MAX_REFS = 33554432;
const cellOf = (v, cell) => Math.floor(v / cell);

export class RefGrid {
  // bounds: Float64Array met n x [minx, miny, maxx, maxy]; null als het raster te groot wordt
  static build(bounds, n, cell) {
    if (!(cell > 0)) return null;
    let mincx = 2147483647, mincy = 2147483647, maxcx = -2147483648, maxcy = -2147483648;
    for (let i = 0; i < n; i++) {
      const a = cellOf(bounds[4 * i], cell), b = cellOf(bounds[4 * i + 1], cell), c = cellOf(bounds[4 * i + 2], cell), d = cellOf(bounds[4 * i + 3], cell);
      if (a < mincx) mincx = a;
      if (b < mincy) mincy = b;
      if (c > maxcx) maxcx = c;
      if (d > maxcy) maxcy = d;
    }
    if (n === 0) mincx = mincy = maxcx = maxcy = 0;
    const w = Math.max(1, maxcx - mincx + 1), h = Math.max(1, maxcy - mincy + 1);
    if (w * h > MAX_CELLS) return null;
    let refs = 0;
    for (let i = 0; i < n; i++) {
      const a = cellOf(bounds[4 * i], cell), b = cellOf(bounds[4 * i + 1], cell), c = cellOf(bounds[4 * i + 2], cell), d = cellOf(bounds[4 * i + 3], cell);
      if (c >= a && d >= b) refs += (c - a + 1) * (d - b + 1);
      if (refs > MAX_REFS) return null;
    }
    const cells = w * h;
    const offs = new Uint32Array(cells + 1), items = new Uint32Array(Math.max(1, refs));
    for (let i = 0; i < n; i++) {
      const a = cellOf(bounds[4 * i], cell), b = cellOf(bounds[4 * i + 1], cell), c = cellOf(bounds[4 * i + 2], cell), d = cellOf(bounds[4 * i + 3], cell);
      for (let cx = a; cx <= c; cx++) for (let cy = b; cy <= d; cy++) offs[(cx - mincx) * h + (cy - mincy) + 1]++;
    }
    for (let c = 0; c < cells; c++) offs[c + 1] += offs[c];
    const fill = offs.slice(0, cells);
    for (let i = 0; i < n; i++) {
      const a = cellOf(bounds[4 * i], cell), b = cellOf(bounds[4 * i + 1], cell), c = cellOf(bounds[4 * i + 2], cell), d = cellOf(bounds[4 * i + 3], cell);
      for (let cx = a; cx <= c; cx++) for (let cy = b; cy <= d; cy++) items[fill[(cx - mincx) * h + (cy - mincy)]++] = i;
    }
    const g = new RefGrid();
    Object.assign(g, { cell, cx0: mincx, cy0: mincy, w, h, n, offs, items, bounds: Float64Array.from(bounds.subarray(0, 4 * n)), stamp: new Uint32Array(Math.max(1, n)), gen: 0 });
    return g;
  }

  // Schrijft de itemindices naar out; geeft het aantal, of -1 als out te klein is.
  query(minx, miny, maxx, maxy, exact, out) {
    const cxa = Math.max(0, cellOf(minx, this.cell) - this.cx0), cxb = Math.min(this.w - 1, cellOf(maxx, this.cell) - this.cx0);
    const cya = Math.max(0, cellOf(miny, this.cell) - this.cy0), cyb = Math.min(this.h - 1, cellOf(maxy, this.cell) - this.cy0);
    if (cxa > cxb || cya > cyb) return 0;
    this.gen = (this.gen + 1) >>> 0;
    if (this.gen === 0) { this.stamp.fill(0); this.gen = 1; }
    const { stamp, gen, offs, items, bounds } = this;
    let count = 0;
    for (let cx = cxa; cx <= cxb; cx++) {
      for (let cy = cya; cy <= cyb; cy++) {
        const k = cx * this.h + cy;
        for (let p = offs[k], e = offs[k + 1]; p < e; p++) {
          const it = items[p];
          if (stamp[it] === gen) continue;
          stamp[it] = gen;
          if (exact && !(minx <= bounds[4 * it + 2] && maxx >= bounds[4 * it] && miny <= bounds[4 * it + 3] && maxy >= bounds[4 * it + 1])) continue;
          if (count >= out.length) return -1;
          out[count++] = it;
        }
      }
    }
    return count;
  }
  get cells() { return this.w * this.h; }
}

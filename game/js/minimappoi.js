// Minimap POI spatial indexing, fixed-capacity top-k selection, priority sorting,
// screen-space occupancy grid, and top-k police selection (pure, zero DOM / Three.js).

export const POI_GRID_CELL_M = 250;
export const POI_GRID_MIN_ITEMS = 24;

// Coarse 250 m spatial grid cached per static POI array reference + length.
const staticGridCache = new WeakMap();

function cellKey(cx, cy) {
  return (cx + 32768) * 65536 + (cy + 32768);
}

export function getStaticPoiGrid(list, cellSize = POI_GRID_CELL_M) {
  let entry = staticGridCache.get(list);
  if (entry && entry.len === list.length && entry.cellSize === cellSize) return entry;
  const cells = new Map();
  const inv = 1 / cellSize;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || !Number.isFinite(it.x) || !Number.isFinite(it.y)) continue;
    const k = cellKey(Math.floor(it.x * inv), Math.floor(it.y * inv));
    let bucket = cells.get(k);
    if (!bucket) {
      bucket = [];
      cells.set(k, bucket);
    }
    bucket.push(i);
  }
  entry = { len: list.length, cellSize, cells };
  staticGridCache.set(list, entry);
  return entry;
}

// Reusable scratch arrays for top-k distance and original index tracking.
const _topD2 = [];
const _topIdx = [];

function insertTopK(out, max, it, d2, idx) {
  const n = out.length;
  if (n === max) {
    const last = max - 1;
    if (d2 > _topD2[last] || (d2 === _topD2[last] && idx >= _topIdx[last])) return;
  }
  let pos = n < max ? n : max - 1;
  while (pos > 0) {
    const prevD2 = _topD2[pos - 1];
    if (d2 > prevD2 || (d2 === prevD2 && idx >= _topIdx[pos - 1])) break;
    out[pos] = out[pos - 1];
    _topD2[pos] = prevD2;
    _topIdx[pos] = _topIdx[pos - 1];
    pos--;
  }
  out[pos] = it;
  _topD2[pos] = d2;
  _topIdx[pos] = idx;
}

// Fill `out` with up to `max` nearest items from `list` within radius `r` of (x, y),
// optionally filtered by `predicate(item)`. Preserves exact distance + input-order
// tie-breaking of a full linear sort without allocating tuples or intermediate arrays.
export function nearestWithinInto(list, x, y, r, max, out, predicate = null, indexed = true) {
  out.length = 0;
  if (!list || !list.length || max <= 0 || !(r >= 0)) return out;
  const r2 = r * r;
  if (indexed && list.length >= POI_GRID_MIN_ITEMS) {
    const grid = getStaticPoiGrid(list, POI_GRID_CELL_M);
    const inv = 1 / grid.cellSize;
    const cx0 = Math.floor((x - r) * inv);
    const cy0 = Math.floor((y - r) * inv);
    const cx1 = Math.floor((x + r) * inv);
    const cy1 = Math.floor((y + r) * inv);
    const cells = grid.cells;
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const bucket = cells.get(cellKey(cx, cy));
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const idx = bucket[b];
          const it = list[idx];
          const dx = it.x - x;
          const dy = it.y - y;
          if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2) continue;
          if (predicate && !predicate(it)) continue;
          insertTopK(out, max, it, d2, idx);
        }
      }
    }
    return out;
  }
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it) continue;
    const dx = it.x - x;
    const dy = it.y - y;
    if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 > r2) continue;
    if (predicate && !predicate(it)) continue;
    insertTopK(out, max, it, d2, i);
  }
  return out;
}

// Stable in-place descending priority sort for flat [kind, x, y, ...] POI arrays.
export function sortFlatPoisByPriority(flat, priorityFn) {
  const n = flat.length;
  for (let i = 3; i < n; i += 3) {
    const kind = flat[i];
    const x = flat[i + 1];
    const y = flat[i + 2];
    const pri = priorityFn(kind);
    let j = i - 3;
    while (j >= 0 && priorityFn(flat[j]) < pri) {
      flat[j + 3] = flat[j];
      flat[j + 4] = flat[j + 1];
      flat[j + 5] = flat[j + 2];
      j -= 3;
    }
    flat[j + 3] = kind;
    flat[j + 4] = x;
    flat[j + 5] = y;
  }
  return flat;
}

// Screen-space occupancy grid sized to the POI icon gap (MM_POI_GAP_PX) so overlap
// checks inspect only the 3x3 cell neighborhood instead of scanning all placed icons.
export class PoiOccupancyGrid {
  constructor(sizePx, cellPx, initialCap = 64) {
    this.cellPx = Math.max(1, cellPx);
    this.invCell = 1 / this.cellPx;
    this.cols = Math.max(1, Math.ceil(sizePx / this.cellPx));
    this.rows = this.cols;
    this.head = new Int16Array(this.cols * this.rows);
    this.head.fill(-1);
    this.xs = new Float64Array(initialCap);
    this.ys = new Float64Array(initialCap);
    this.next = new Int16Array(initialCap);
    this.count = 0;
  }

  clear() {
    if (this.count > 0) {
      this.head.fill(-1);
      this.count = 0;
    }
  }

  _cellX(sx) {
    const c = Math.floor(sx * this.invCell);
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  _cellY(sy) {
    const r = Math.floor(sy * this.invCell);
    return r < 0 ? 0 : r >= this.rows ? this.rows - 1 : r;
  }

  add(sx, sy) {
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
    const idx = this.count;
    if (idx >= this.xs.length) {
      const cap = this.xs.length * 2;
      const nxs = new Float64Array(cap);
      const nys = new Float64Array(cap);
      const nnext = new Int16Array(cap);
      nxs.set(this.xs);
      nys.set(this.ys);
      nnext.set(this.next);
      this.xs = nxs;
      this.ys = nys;
      this.next = nnext;
    }
    const cell = this._cellY(sy) * this.cols + this._cellX(sx);
    this.xs[idx] = sx;
    this.ys[idx] = sy;
    this.next[idx] = this.head[cell];
    this.head[cell] = idx;
    this.count = idx + 1;
  }

  isBlocked(sx, sy, gap2) {
    if (!this.count || !Number.isFinite(sx) || !Number.isFinite(sy)) return false;
    const cx = this._cellX(sx);
    const cy = this._cellY(sy);
    const x0 = cx > 0 ? cx - 1 : 0;
    const x1 = cx + 1 < this.cols ? cx + 1 : this.cols - 1;
    const y0 = cy > 0 ? cy - 1 : 0;
    const y1 = cy + 1 < this.rows ? cy + 1 : this.rows - 1;
    const cols = this.cols;
    const head = this.head;
    const next = this.next;
    const xs = this.xs;
    const ys = this.ys;
    for (let r = y0; r <= y1; r++) {
      const rowOff = r * cols;
      for (let c = x0; c <= x1; c++) {
        let i = head[rowOff + c];
        while (i !== -1) {
          const dx = xs[i] - sx;
          const dy = ys[i] - sy;
          if (dx * dx + dy * dy < gap2) return true;
          i = next[i];
        }
      }
    }
    return false;
  }
}

// Keep only the nearest `max` police units in `out` using pre-allocated slot objects
// from `pool`, ordered by ascending squared distance `d` without sorting or slicing.
export function pushTopPolice(out, pool, max, x, y, kind, angle, d2) {
  const n = out.length;
  if (n === max && d2 >= out[max - 1].d) return;
  let slot;
  if (n < max) {
    slot = pool[n] || (pool[n] = { x: 0, y: 0, kind: '', angle: 0, d: 0 });
  } else {
    slot = out[max - 1];
  }
  slot.x = x;
  slot.y = y;
  slot.kind = kind;
  slot.angle = angle;
  slot.d = d2;
  let pos = n < max ? n : max - 1;
  while (pos > 0 && d2 < out[pos - 1].d) {
    out[pos] = out[pos - 1];
    pos--;
  }
  out[pos] = slot;
}

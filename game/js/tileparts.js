import { packValue } from './tilepack.js';

// A decoded tile in bounded parts from the decoder worker to the main thread (golf 3, F7 streaming).
// Pure: no DOM, no Worker, no timers of its own (the caller passes post, now and the timer functions), so
// scripts/tileparts_test.mjs checks every rule without a browser.
//
// Why: a tile was decoded in a worker and came back as ONE message. Taking a message in is a structured-clone
// deserialisation on the main thread, as large as the tile: 8 ms for the median city tile, up to 25 to 30 ms for a
// dense one (measured with v8.deserialize, docs/STREAMING-13-12.md). That work sat outside every budget: no
// planner class, no frame slice, and four tiles can land in one frame (the store loads four at a time). Driving
// into the city was a row of hitches nobody could see in a section.
//
// Now the worker keeps the decoded tile and hands it over in parts of about one millisecond each:
//  - splitTile() cuts the row sections into parts of PART_WEIGHT (an estimate of the clone cost, weigh());
//    a small tile (most of the countryside) still goes in one message;
//  - the main thread pulls parts when it has budget (createPartFlow.pump, called by TileWorld.follow with the
//    tile budget of the frame planner), nearest tile first, and puts them together again (createAssembler):
//    the tile is the same object tree as before, rows and ids in the same order;
//  - nothing can hang: before the first pump (the boot), and when nobody has pumped for IDLE_MS (a title
//    screen, a test, a hidden tab), every waiting part is pulled at once.

// the weight of a part: about 1 ms of deserialising on the main thread (WEIGHT_PER_MS)
export const PART_WEIGHT = 4000;
// weight units per millisecond (calibrated in node on the tiles of the province, scripts/perf/tileparts_meet.mjs)
export const WEIGHT_PER_MS = 4700;
// a tile up to this weight goes in one message, as before
export const SINGLE_MAX = PART_WEIGHT * 1.5;
// without a pump for this long, the flow stops waiting for one (ms)
export const IDLE_MS = 250;
// with rows still waiting in the tile queue, the parts get this share of the frame's tile budget
export const PARTS_SHARE = 0.5;

// An estimate of what a value costs to deserialise: objects and arrays count, numbers and strings a little.
export function weigh(v) {
  if (v === null || typeof v !== 'object') return typeof v === 'string' ? 0.5 : 0.15;
  if (ArrayBuffer.isView(v)) return 1 + v.byteLength / 8192;
  let w = 1;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) w += weigh(v[i]); return w; }
  for (const k in v) w += 0.3 + weigh(v[k]);
  return w;
}

const splittable = (s) => !!s && Array.isArray(s.rows);

// { head, parts, weight }: head is the tile with the rows of its row sections taken out (rows: [], n: how many),
// parts are [{ s: section index, rows, gids?, w }] in the order of the tile. A tile no heavier than `single`
// comes back as { tile, weight } (one message).
export function splitTile(tile, partWeight = PART_WEIGHT, single = SINGLE_MAX) {
  const secs = tile.sections || [];
  const rowW = [];
  let total = 0;
  for (let k = 0; k < secs.length; k++) {
    const s = secs[k];
    if (!splittable(s)) { total += weigh(s); rowW.push(null); continue; }
    const ws = new Float64Array(s.rows.length);
    for (let r = 0; r < s.rows.length; r++) { ws[r] = weigh(s.rows[r]) + (s.gids ? 0.15 : 0); total += ws[r]; }
    rowW.push(ws);
  }
  if (!(total > single)) return { tile, weight: total };
  const parts = [];
  let headW = 0;
  const headSections = secs.map((s, k) => {
    if (!splittable(s)) { headW += weigh(s); return s; }
    const ws = rowW[k];
    let from = 0, w = 0;
    const cut = (to) => {
      if (to <= from) return;
      const part = { s: k, rows: s.rows.slice(from, to), w };
      if (s.gids) part.gids = s.gids.slice(from, to);
      if (s.bnd) part.bnd = s.bnd.slice(4 * from, 4 * to); // workers/tileprep.js: the boxes travel with their rows
      parts.push(part);
      from = to; w = 0;
    };
    for (let r = 0; r < ws.length; r++) {
      if (w > 0 && w + ws[r] > partWeight) cut(r);
      w += ws[r];
    }
    cut(ws.length);
    const { rows, gids, bnd, ...rest } = s;
    void rows;
    if (bnd) rest.bn = true; // the head says the boxes come with the parts (the assembler makes the array)
    return gids ? { ...rest, rows: [], gids: [], n: s.rows.length } : { ...rest, rows: [], n: s.rows.length };
  });
  return { head: { ...tile, sections: headSections }, parts, weight: total, headWeight: headW };
}

// Puts the parts back: add(part) in any order of sections, in order within a section; tile() when all are in.
export function createAssembler(head) {
  const sections = head.sections.map((s) => {
    if (!splittable(s) || s.n === undefined) return s;
    const { n, bn, ...rest } = s;
    if (bn) rest.bnd = new Float64Array(4 * n);
    return s.gids ? { ...rest, rows: [], gids: [] } : { ...rest, rows: [] };
  });
  return {
    add(part) {
      const s = sections[part.s];
      if (!s || !Array.isArray(s.rows)) throw new Error('tegeldeel voor een onbekende sectie ' + part.s);
      if (part.bnd && s.bnd) s.bnd.set(part.bnd, 4 * s.rows.length);
      for (let i = 0; i < part.rows.length; i++) s.rows.push(packValue(part.rows[i]));
      if (part.gids) { if (!s.gids) s.gids = []; for (let i = 0; i < part.gids.length; i++) s.gids.push(part.gids[i]); }
    },
    tile() { return { ...head, sections }; },
  };
}

// ---------------------------------------------------------------- the worker's side

// #1040: the buffers a tile message may hand over instead of copying (postMessage transfer list): the raster and blob bytes of its
// non-row sections. Only a view that owns its whole buffer (gdt.js ownBytes): a shared buffer would detach for every other view on it.
// The worker keeps nothing of a posted tile or head (the parts hold only rows), so a transferred buffer is never read there again.
export function tileTransfer(tile) {
  const out = [];
  const secs = (tile && tile.sections) || [];
  for (let k = 0; k < secs.length; k++) {
    const s = secs[k];
    const v = s && ((s.raster && s.raster.data) || s.bytes);
    if (v && ArrayBuffer.isView(v) && v.byteOffset === 0 && v.byteLength === v.buffer.byteLength && v.byteLength > 0 && !out.includes(v.buffer)) out.push(v.buffer);
  }
  return out;
}

// post(msg): to the main thread. job(id, tile): a decoded tile is ready; message(msg): { id, pull: n } or { id, drop: true }.
// Messages out: { id, tile } (small), or { id, head, n, w } followed by { id, part } for every pull.
// post(msg, transfer): `transfer` is the list of buffers to hand over (tileTransfer), only when job() got transfer = true.
export function createPartServer(post, { partWeight = PART_WEIGHT, single = SINGLE_MAX } = {}) {
  const jobs = new Map(); // id -> { parts, next }
  return {
    // extra: fields for the first message ({ ms, prepMs }: the worker's own times for the main thread's counters)
    job(id, tile, extra = null, transfer = false) {
      const sp = splitTile(tile, partWeight, single);
      if (sp.tile) { post({ id, tile: sp.tile, ...extra }, transfer ? tileTransfer(sp.tile) : []); return 1; }
      jobs.set(id, { parts: sp.parts, next: 0 });
      post({ id, head: sp.head, n: sp.parts.length, w: sp.headWeight, ...extra }, transfer ? tileTransfer(sp.head) : []);
      return sp.parts.length + 1;
    },
    message(msg) {
      const j = msg && jobs.get(msg.id);
      if (!j) return false;
      if (msg.drop) { jobs.delete(msg.id); return true; }
      let n = Math.max(0, msg.pull | 0);
      while (n-- > 0 && j.next < j.parts.length) { const part = j.parts[j.next]; j.parts[j.next++] = null; post({ id: msg.id, part }); }
      if (j.next >= j.parts.length) jobs.delete(msg.id);
      return true;
    },
    get open() { return jobs.size; },
  };
}

// ---------------------------------------------------------------- the main thread's side

// expect(id, { post, prio }) before the job goes to the worker: post(msg) reaches that worker, prio() is the
// urgency of the tile now (lower first: the store's priority, a distance in metres).
// message(id, msg) -> true when it was a head or a part (the caller keeps handling { tile } and { error } itself).
// pump(allowMs, rowsWaiting) once a frame -> the estimated ms of what arrived since the last pump.
// onTile(id, tile) when a tile is whole.
export function createPartFlow({ onTile, now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (t) => clearTimeout(t), partWeight = PART_WEIGHT, weightPerMs = WEIGHT_PER_MS, idleMs = IDLE_MS } = {}) {
  const expected = new Map(); // id -> { post, prio }
  const jobs = new Map();     // id -> { asm, total, pulled, got, post, prio, seq }
  const stats = { tiles: 0, parts: 0, pulls: 0, auto: 0, maxOpen: 0, arrivedMs: 0, maxFrameMs: 0 };
  let pumped = false, lastPump = -Infinity, arrivedW = 0, timer = null, seq = 0;
  const auto = () => !pumped || now() - lastPump > idleMs;
  const prioOf = (j) => { try { const v = j.prio ? j.prio() : 0; return Number.isFinite(v) ? v : 0; } catch (e) { return 0; } };
  // a tile somebody asked for by name (a cutscene shot -1000, a teleport or a warm point -500) is wanted now: all its parts at once
  const now_ = (j) => prioOf(j) < 0;
  const pull = (j, id, n) => { if (n <= 0) return; j.pulled += n; stats.pulls++; try { j.post({ id, pull: n }); } catch (e) { stats.gone = (stats.gone || 0) + 1; /* the worker is gone: the decoder's own guard takes the job back */ } };
  const pullAll = () => { for (const [id, j] of jobs) if (j.pulled < j.total) { stats.auto++; pull(j, id, j.total - j.pulled); } };
  function arm() {
    if (timer !== null || !jobs.size) return;
    timer = setTimer(() => { timer = null; if (auto()) pullAll(); arm(); }, idleMs);
    if (timer && typeof timer.unref === 'function') timer.unref();
  }
  const finish = (id, j) => { jobs.delete(id); stats.tiles++; if (!jobs.size && timer !== null) { clearTimer(timer); timer = null; } onTile(id, j.asm.tile()); };
  return {
    stats,
    expect(id, { post, prio = null } = {}) { expected.set(id, { post, prio }); },
    forget(id) {
      expected.delete(id);
      const j = jobs.get(id);
      if (!j) return false;
      jobs.delete(id);
      try { j.post({ id, drop: true }); } catch (e) { stats.gone = (stats.gone || 0) + 1; }
      return true;
    },
    message(id, msg) {
      if (!msg) return false;
      if (msg.head) {
        const ex = expected.get(id);
        expected.delete(id);
        if (!ex) return true; // nobody waits for it any more (a timeout took it back)
        const j = { asm: createAssembler(msg.head), total: msg.n | 0, pulled: 0, got: 0, post: ex.post, prio: ex.prio, seq: seq++ };
        arrivedW += msg.w || 0;
        if (!j.total) { stats.tiles++; onTile(id, j.asm.tile()); return true; }
        jobs.set(id, j);
        stats.maxOpen = Math.max(stats.maxOpen, jobs.size);
        if (auto() || now_(j)) { stats.auto++; pull(j, id, j.total); }
        arm();
        return true;
      }
      if (msg.part) {
        const j = jobs.get(id);
        if (!j) return true;
        j.asm.add(msg.part);
        j.got++; stats.parts++;
        arrivedW += msg.part.w || partWeight;
        if (j.got >= j.total) finish(id, j);
        return true;
      }
      if (msg.tile !== undefined || msg.error !== undefined) expected.delete(id);
      return false;
    },
    // allowMs: the tile budget of this frame; rowsWaiting: the tile queue still has rows to work in (they share the budget)
    pump(allowMs, rowsWaiting = false) {
      pumped = true; lastPump = now();
      const arrivedMs = arrivedW / weightPerMs;
      arrivedW = 0;
      stats.arrivedMs += arrivedMs; stats.maxFrameMs = Math.max(stats.maxFrameMs, arrivedMs);
      if (!jobs.size) return arrivedMs;
      let outstanding = 0;
      for (const j of jobs.values()) outstanding += j.pulled - j.got;
      const allow = Number.isFinite(allowMs) ? Math.max(0, allowMs) : 1e9;
      let room = Math.round(Math.max(1, allow * weightPerMs * (rowsWaiting ? PARTS_SHARE : 1) / partWeight)) - outstanding;
      const order = [...jobs].filter(([, j]) => j.pulled < j.total).map(([id, j]) => [id, j, prioOf(j)]);
      order.sort((a, b) => a[2] - b[2] || a[1].seq - b[1].seq);
      for (const [id, j, pr] of order) {
        if (pr < 0) { pull(j, id, j.total - j.pulled); continue; } // its priority rose since the head came in
        if (room <= 0) break;
        const n = Math.min(room, j.total - j.pulled);
        pull(j, id, n);
        room -= n;
      }
      return arrivedMs;
    },
    get open() { return jobs.size; },
    get waiting() { let n = 0; for (const j of jobs.values()) n += j.total - j.got; return n; },
  };
}

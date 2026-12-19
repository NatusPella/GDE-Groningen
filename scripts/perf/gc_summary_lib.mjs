// #1613: V8 --trace-gc-regels (GDE_JS_FLAGS="--trace-gc", zie desktop/main.js) omzetten naar een samenvatting:
// aantal en pauzetijd per soort, major GC's per minuut, heappiek, en welke GC's een frame van meer dan N ms kunnen verklaren.
// Pure functies, geen bestandstoegang; de CLI staat in gc_summary.mjs.

// "[123:0x55]   1234 ms: Scavenge 25.3 (30.1) -> 22.4 (31.1) MB, 1.2 / 0.0 ms  (average mu = 1.000, ...) allocation failure;"
const LINE = /(\d+(?:\.\d+)?) ms: ([A-Za-z][A-Za-z -]*?) (\d+(?:\.\d+)?) \((\d+(?:\.\d+)?)\) -> (\d+(?:\.\d+)?)(?: \((\d+(?:\.\d+)?)\))? MB, (?:(\d+(?:\.\d+)?) \/ )?(\d+(?:\.\d+)?) ms\s*(.*)$/;

export function isMajor(kind) { return /mark-?(sweep|compact)/i.test(kind) && !/minor/i.test(kind); }

export function parseGcLine(line) {
  const m = LINE.exec(line);
  if (!m) return null;
  const kind = m[2].trim();
  return {
    t: Number(m[1]), kind, major: isMajor(kind),
    beforeMB: Number(m[3]), afterMB: Number(m[5]),
    ms: m[7] !== undefined ? Number(m[7]) : Number(m[8]),   // "pauze / extern": de eerste is de pauze
    reason: (m[9] || '').replace(/\(average mu[^)]*\)\s*/, '').replace(/;\s*$/, '').trim(),
  };
}

export function parseGcLog(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) { const e = parseGcLine(line); if (e) out.push(e); }
  return out;
}

const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] : 0);
const r1 = (x) => Math.round(x * 10) / 10;

export function summarizeGc(events, { slowMs = 8 } = {}) {
  const by = {};
  let total = 0, peak = 0;
  const pauses = [];
  for (const e of events) {
    const b = by[e.kind] || (by[e.kind] = { count: 0, totalMs: 0, maxMs: 0 });
    b.count++; b.totalMs += e.ms; b.maxMs = Math.max(b.maxMs, e.ms);
    total += e.ms; pauses.push(e.ms);
    peak = Math.max(peak, e.beforeMB);
  }
  for (const b of Object.values(by)) { b.totalMs = r1(b.totalMs); b.maxMs = r1(b.maxMs); }
  pauses.sort((a, b) => a - b);
  const spanMs = events.length > 1 ? events[events.length - 1].t - events[0].t : 0;
  const major = events.filter((e) => e.major);
  return {
    count: events.length, totalPauseMs: r1(total), p95Ms: r1(pct(pauses, 0.95)), maxMs: r1(pauses[pauses.length - 1] || 0),
    majorCount: major.length, majorMaxMs: r1(Math.max(0, ...major.map((e) => e.ms))),
    majorPerMinute: spanMs > 0 ? r1(major.length / (spanMs / 60000)) : 0,
    heapPeakMB: r1(peak), spanMs,
    slow: events.filter((e) => e.ms >= slowMs).map((e) => ({ t: e.t, kind: e.kind, ms: r1(e.ms), reason: e.reason })),
    by,
  };
}

// Welke GC's vallen binnen of net voor een hapering? hitches: [{ t, ms }] op dezelfde tijdas (ms sinds start).
// Een GC verklaart een hapering als zijn pauze in het venster [t - duur - marge, t] eindigt.
export function gcNearHitches(events, hitches, { margeMs = 20 } = {}) {
  return hitches.map((h) => {
    const van = h.t - h.ms - margeMs;
    const hits = events.filter((e) => e.t >= van && e.t <= h.t + margeMs);
    return { t: h.t, ms: h.ms, gc: hits.map((e) => ({ kind: e.kind, ms: e.ms })), verklaardMs: r1(hits.reduce((s, e) => s + e.ms, 0)) };
  });
}

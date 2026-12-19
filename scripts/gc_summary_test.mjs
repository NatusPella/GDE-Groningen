// #1613: de GC-logparser en -samenvatting op een vaste voorbeeldlog. node scripts/gc_summary_test.mjs
import { parseGcLine, parseGcLog, summarizeGc, gcNearHitches } from './perf/gc_summary_lib.mjs';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const LOG = [
  '[1234:0x5581]      812 ms: Scavenge 25.3 (30.1) -> 22.4 (31.1) MB, 1.2 / 0.0 ms  (average mu = 1.000, current mu = 1.000) allocation failure;',
  'ruis die geen GC-regel is',
  '[1234:0x5581]    30500 ms: Mark-Compact 1120.1 (1250.2) -> 880.0 (1250.2) MB, 45.3 / 0.0 ms (average mu = 0.9, current mu = 0.8) finalize incremental marking via task; GC in old space requested',
  '[1234:0x5581]    60900 ms: Scavenge 900.0 (1250.0) -> 850.5 (1250.0) MB, 3.4 / 0.0 ms  (average mu = 0.9, current mu = 0.9) allocation failure;',
  '[1234:0x5581]    61000 ms: Mark-sweep 950.0 (1250.0) -> 800.0 (1250.0) MB, 120.0 / 0.0 ms (average mu = 0.5, current mu = 0.3) allocation failure; GC in old space requested',
  '[1234:0x5581]    61100 ms: Minor Mark-Sweep 100.0 (200.0) -> 90.0 (200.0) MB, 2.0 / 0.0 ms (average mu = 1.0) task;',
].join('\n');

const one = parseGcLine(LOG.split('\n')[0]);
ok(one && one.kind === 'Scavenge' && one.t === 812 && one.ms === 1.2 && !one.major, 'Scavenge-regel');
ok(one && one.beforeMB === 25.3 && one.afterMB === 22.4 && one.reason === 'allocation failure', 'heap en reden');
ok(parseGcLine('niets') === null, 'ruis geeft null');
const ev = parseGcLog(LOG);
ok(ev.length === 5, 'vijf GC-regels', ev.length);
ok(ev[1].major && ev[1].kind === 'Mark-Compact', 'Mark-Compact is major');
ok(ev[3].major && ev[3].kind === 'Mark-sweep', 'Mark-sweep is major');
ok(!ev[4].major && ev[4].kind === 'Minor Mark-Sweep', 'Minor Mark-Sweep is niet major');

const s = summarizeGc(ev, { slowMs: 40 });
ok(s.count === 5 && s.majorCount === 2, 'tellers', `${s.count}/${s.majorCount}`);
ok(s.totalPauseMs === 171.9, 'pauze samen', s.totalPauseMs);
ok(s.maxMs === 120 && s.majorMaxMs === 120, 'maxima');
ok(s.heapPeakMB === 1120.1, 'heappiek', s.heapPeakMB);
ok(s.slow.length === 2 && s.slow[0].kind === 'Mark-Compact', 'trage GCs', s.slow.length);
ok(s.by.Scavenge.count === 2 && s.by.Scavenge.totalMs === 4.6, 'per soort');
ok(s.majorPerMinute > 1.9 && s.majorPerMinute < 2.1, 'major per minuut', s.majorPerMinute);
const leeg = summarizeGc([]);
ok(leeg.count === 0 && leeg.maxMs === 0 && leeg.p95Ms === 0 && leeg.majorPerMinute === 0, 'lege log');

const near = gcNearHitches(ev, [{ t: 61050, ms: 200 }, { t: 5000, ms: 100 }]);
ok(near[0].gc.length === 2 && near[0].verklaardMs > 120, 'hapering bij de major GC verklaard', JSON.stringify(near[0]));
ok(near[1].gc.length === 0 && near[1].verklaardMs === 0, 'hapering zonder GC blijft onverklaard');

console.log(`${n - fails}/${n} gc_summary`);
process.exit(fails ? 1 : 0);

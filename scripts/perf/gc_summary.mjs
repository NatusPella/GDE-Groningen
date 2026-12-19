// #1613: samenvatting van een V8 --trace-gc-log (GDE_JS_FLAGS="--trace-gc", alleen ontwikkelrun). Meet niets zelf.
//   node scripts/perf/gc_summary.mjs <log> [--slow=8] [--json]
import fs from 'node:fs';
import { parseGcLog, summarizeGc } from './gc_summary_lib.mjs';
const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!file) { console.error('gebruik: node scripts/perf/gc_summary.mjs <log> [--slow=8] [--json]'); process.exit(2); }
const slow = Number((process.argv.find((a) => a.startsWith('--slow=')) || '--slow=8').slice(7));
const s = summarizeGc(parseGcLog(fs.readFileSync(file, 'utf8')), { slowMs: slow });
if (process.argv.includes('--json')) { console.log(JSON.stringify(s, null, 2)); process.exit(0); }
console.log(`${s.count} GC's, pauze samen ${s.totalPauseMs} ms (p95 ${s.p95Ms}, max ${s.maxMs}); major ${s.majorCount} (${s.majorPerMinute}/min, max ${s.majorMaxMs} ms); heappiek ${s.heapPeakMB} MB`);
for (const [k, b] of Object.entries(s.by)) console.log(`  ${k}: ${b.count}x, ${b.totalMs} ms samen, max ${b.maxMs} ms`);
for (const e of s.slow) console.log(`  traag: ${e.t} ms ${e.kind} ${e.ms} ms ${e.reason}`);

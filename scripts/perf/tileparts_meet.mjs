// Wat kost een tegel die uit de decoder-werker komt op de hoofdthread, in één bericht en in delen (tileparts.js)?
// v8.deserialize staat model voor het aannemen van een bericht (dezelfde serialisatie als postMessage in V8).
// Per tegel: het gewicht (weigh), de tijd van het hele bericht, en van de delen (som, grootste deel). De verhouding
// gewicht per ms is waar WEIGHT_PER_MS op is afgesteld.
//   node scripts/perf/tileparts_meet.mjs <wereldmap> [--n=120]
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';

let dir = path.resolve(process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || process.env.GAME_WORLD || 'game/world');
if (!fs.existsSync(path.join(dir, 'index.json')) && fs.existsSync(path.join(dir, 'world', 'index.json'))) dir = path.join(dir, 'world');
if (!fs.existsSync(path.join(dir, 'index.json'))) { console.log(`SKIP tileparts_meet: geen wereld in ${dir}`); process.exit(0); }
const N = Number((process.argv.find((a) => a.startsWith('--n=')) || '--n=120').slice(4));
const { decodeCompressed } = await import('../../game/js/tilestore.js');
const TW = await import('../../game/js/tileworld.js');
const { SECTION } = await import('../../game/js/gdt.js');
const P = await import('../../game/js/tileparts.js');
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
try { TW.mergeIndex(idx, JSON.parse(fs.readFileSync(path.join(dir, 'index-provincie.json'), 'utf8'))); } catch (e) { /* alleen de stad */ }
const ASIDE = [SECTION.BUILDINGS, SECTION.ROADS, SECTION.WATER, SECTION.GREEN, SECTION.TREES, SECTION.RAILS, SECTION.CANOPIES, SECTION.PASSAGES, SECTION.FURNITURE, SECTION.PARCELS];
const city = new Set(idx.cityTiles || []);
const keys = Object.keys(idx.tiles);
const rest = keys.filter((k) => !city.has(k));
const pick = [...keys.filter((k) => city.has(k)), ...[...rest].sort((a, b) => idx.tiles[b].raw - idx.tiles[a].raw).slice(0, 25), ...rest.filter((_, i) => i % Math.max(1, Math.floor(rest.length / N)) === 0)];
const best = (fn) => { let b = Infinity, out; for (let r = 0; r < 3; r++) { const t = performance.now(); out = fn(); b = Math.min(b, performance.now() - t); } return [b, out]; };
const rows = [];
for (const k of pick) {
  const m = idx.tiles[k], file = idx.packs[m.pack].file;
  const fd = fs.openSync(path.join(dir, file), 'r'); const b = new Uint8Array(m.len); fs.readSync(fd, b, 0, m.len, m.off); fs.closeSync(fd);
  const tile = await decodeCompressed(b, ASIDE, TW.GAME_SKIP_SECTIONS);
  const ser = v8.serialize({ id: 1, tile });
  const [whole] = best(() => v8.deserialize(ser));
  const sp = P.splitTile(tile);
  let sum = 0, max = 0, n = 1;
  if (sp.parts) {
    n = sp.parts.length + 1;
    const [h] = best(() => v8.deserialize(v8.serialize({ id: 1, head: sp.head, n: sp.parts.length })));
    sum = h; max = h;
    for (const part of sp.parts) { const s = v8.serialize({ id: 1, part }); const [ms] = best(() => v8.deserialize(s)); sum += ms; max = Math.max(max, ms); }
  } else { sum = whole; max = whole; }
  rows.push({ k, city: city.has(k), raw: m.raw, w: sp.weight, whole, sum, max, n });
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))] || 0; };
const f = (v) => v.toFixed(2);
for (const [naam, sel] of [['stad', (r) => r.city], ['provincie', (r) => !r.city], ['alle', () => true]]) {
  const a = rows.filter(sel);
  if (!a.length) continue;
  const wpm = a.map((r) => r.w / r.whole);
  console.log(`${naam} (${a.length} tegels): heel bericht p50 ${f(q(a.map((r) => r.whole), 0.5))} p95 ${f(q(a.map((r) => r.whole), 0.95))} max ${f(q(a.map((r) => r.whole), 1))} ms | in delen: grootste deel p50 ${f(q(a.map((r) => r.max), 0.5))} p95 ${f(q(a.map((r) => r.max), 0.95))} max ${f(q(a.map((r) => r.max), 1))} ms, som p50 ${f(q(a.map((r) => r.sum), 0.5))} max ${f(q(a.map((r) => r.sum), 1))} ms, delen p50 ${q(a.map((r) => r.n), 0.5)} max ${q(a.map((r) => r.n), 1)} | gewicht per ms p10 ${Math.round(q(wpm, 0.1))} p50 ${Math.round(q(wpm, 0.5))} p90 ${Math.round(q(wpm, 0.9))}`);
}
const tw = rows.reduce((s, r) => s + r.w, 0), tm = rows.reduce((s, r) => s + r.whole, 0);
console.log(`totaal: gewicht ${Math.round(tw)} in ${f(tm)} ms = ${Math.round(tw / tm)} gewicht per ms (WEIGHT_PER_MS staat op ${P.WEIGHT_PER_MS}, PART_WEIGHT op ${P.PART_WEIGHT})`);

// Audit van de regelgebaseerde borden (roadsigns/placement.js, branch v077-g-borden) tegen de echte borden uit Mapillary (docs/ECHTE-DATA-STRAATBEELD.md):
// welk deel van de beoogde borden heeft binnen 12 m een echt bord van dezelfde soort, en omgekeerd; per soort; alleen binnen het gebied
// van de data. Alleen-lezen, op een gebouwde wereld (GAME_WORLD); zonder placement.js of wereld meldt het dat en stopt het.
//   node scripts/world/mapillary_borden_audit.mjs [--r=12] [--json=<pad>]
import fs from 'node:fs';
import zlib from 'node:zlib';
import '../node3d.mjs';
import { buildIndex, auditSigns, mergeSigns } from '../../game/js/mapillarysigns.js';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const R = Number(arg('r', 12));
let placement;
try { placement = await import('../../game/js/roadsigns/placement.js'); } catch { console.log('mapillary_borden_audit: geen roadsigns/placement.js (branch v077-g-borden)'); process.exit(0); }
const { loadGameWorld } = await import('../worldload.mjs');
const T = await loadGameWorld().catch(() => null);
if (!T) { console.log('mapillary_borden_audit: geen game/world (zet GAME_WORLD)'); process.exit(0); }
const map = T.world.map || T.world;
const index = buildIndex(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../../godot/data-src/scenery/mapillary_borden.json.gz', import.meta.url)))));
const planned = placement.roadSignsForMap(map);
// alleen het gebied van de data: de omhullende van de echte borden
let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
for (const it of index.items) { x0 = Math.min(x0, it.x); x1 = Math.max(x1, it.x); y0 = Math.min(y0, it.y); y1 = Math.max(y1, it.y); }
// de data is een rechthoek van vakken, maar bij gaten (water, buitengebied) telt een beoogd bord alleen als er binnen 150 m ergens echt straatbeeld is
const nearAny = (x, y) => index.near(x, y, 150).length > 0;
const inBox = planned.filter((p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && nearAny(p.x, p.y));
const total = auditSigns(inBox, index, R);
const bySeries = (id) => (id.startsWith('A1-') ? 'A1 (snelheid)' : id.replace(/-.*$/, '').replace(/\d+$/, '') + '-reeks');
const per = {};
for (const p of inBox) { const k = p.id; (per[k] = per[k] || []).push(p); }
const rows = Object.entries(per).filter(([, v]) => v.length >= 5).sort((a, b) => b[1].length - a[1].length).slice(0, 15).map(([id, v]) => ({ id, n: v.length, pct: auditSigns(v, index, R).pctPlanned }));
const m = mergeSigns(inBox, index, { r: R, add: false });
console.log(`mapillary_borden_audit: ${planned.length} beoogde borden, ${inBox.length} in het gebied van de data, ${index.n} echte borden`);
console.log(`  beoogd met een echte tegenhanger binnen ${R} m: ${total.plannedMatched} van ${total.planned} (${total.pctPlanned}%)`);
console.log(`  echt met een beoogde tegenhanger binnen ${R} m: ${total.realMatched} van ${total.real} (${total.pctReal}%)`);
console.log('  per soort (beoogd): ' + rows.map((r) => `${r.id} ${r.n} -> ${r.pct}%`).join(', '));
console.log(`  mergeSigns zet ${m.matched} borden op de echte plek`);
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ planned: planned.length, inBox: inBox.length, total, rows, bySeries: bySeries('A1-30') }));

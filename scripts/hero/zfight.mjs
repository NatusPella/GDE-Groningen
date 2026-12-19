// Hulpmiddel: toont de grootste z-fight-paren van een heromodel met hun plaats (lokale coordinaten), om ze weg te werken.
//   node scripts/hero/zfight.mjs <entry-id> [niveau=1] [n=6]
import { buildModel, instances, coplanarPairs } from '../lib/herotest_lib.mjs';
const [, , id, lod = '1', n = '6'] = process.argv;
const inst = instances().find((i) => i.entry.id === id);
const m = buildModel(inst.entry, inst.fp, Number(lod));
const cp = coplanarPairs(m.B);
console.log(Object.keys(cp));
console.log(cp.pairs, cp.area.toFixed(1)); for (const p of cp.top.sort((a, b) => b.ov - a.ov).slice(0, Number(n))) console.log(JSON.stringify(p));
// bounding box van de betrokken massieven, om te zien wat het is
const bb = (si) => { const so = m.B.solids[si], p = m.B.groups[so.g].p; const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = so.from * 9; i < so.to * 9; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[i + k]); b[k + 3] = Math.max(b[k + 3], p[i + k]); } return b.map((v) => +v.toFixed(2)).join(' '); };
for (const p of cp.top.slice(0, 2)) console.log('massief', p.solids.map((s) => s + ': ' + bb(s)).join(' | '));

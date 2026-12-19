// Hulpmiddel: Jaccard van het kitplan van elke kerk tegen de BAG-omtrek, nieuw (plan uit de omtrek) en oud (een rechthoek van de minimale omhullende).
//   node scripts/hero/kerken_jaccard.mjs
import '../node3d.mjs';
import fs from 'node:fs';
const LK = await import('../../game/js/landmarkkit.js');
const CP = await import('../../game/js/churchplan.js');
const items = JSON.parse(fs.readFileSync('game/landmarkkits.json', 'utf8')).items.filter((i) => (i.k === 'church' || i.k === 'chapel') && i.o && i.o.length >= 6);
const rows = [];
for (const it of items) {
  const p = LK.landmarkParams(it); if (!p || p.ruin) continue;
  const box = LK.outlineBox(it.o), flip = !!(p.plan && p.plan.flip);
  const poly = CP.kitOutline(it.o, box, flip);
  const jn = CP.jaccard(CP.planPolygons(CP.churchNumbers(p)), poly, 0.5);
  const L = box.len, W = box.wid;
  const jo = CP.jaccard([[[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]]], poly, 0.5);
  rows.push({ n: it.n, type: p.ctype, jn, jo, tower: p.plan && p.plan.tower ? 1 : 0 });
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
console.log('kerken', rows.length, 'nieuw gem.', mean(rows.map((r) => r.jn)).toFixed(3), 'oud gem.', mean(rows.map((r) => r.jo)).toFixed(3));
console.log('>=0.9 nieuw', rows.filter((r) => r.jn >= 0.9).length, 'oud', rows.filter((r) => r.jo >= 0.9).length, 'met toren-aanhangsel', rows.filter((r) => r.tower).length);
for (const t of ['saalkerk', 'gotisch', 'romaans', 'klokkenstoel']) { const q = rows.filter((r) => r.type === t); if (q.length) console.log(t, q.length, 'nieuw', mean(q.map((r) => r.jn)).toFixed(3), 'oud', mean(q.map((r) => r.jo)).toFixed(3)); }
if (process.argv.includes('--slecht')) {
  const bad = rows.map((r, i) => ({ ...r, i })).sort((a, b) => a.jn - b.jn).slice(0, 6);
  for (const b of bad) { const it = items.filter((_, k) => k >= 0)[b.i]; void it; }
}

// Hero-landmarks stad 2: koppelt elk model aan de gebouwen van de gebouwde tegelwereld (game/world of GAME_WORLD, alleen lezen):
// per model de gebouwen die stad2EntryFor aanwijst, en de gebouwen in de tegels die het model hadden moeten krijgen maar missen.
//   GAME_WORLD=<map> node scripts/hero_stad2_koppeling.mjs [--json=uit.json]
// Uitkomst: elk van de modellen hoort aan precies een gebouw te koppelen (of aan alle delen van een gesplitst gebouw).
import './node3d.mjs';
import fs from 'node:fs';
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP hero_stad2_koppeling: geen wereld (game/world of GAME_WORLD)'); process.exit(0); }
const REG = await import('../game/js/landmarks/herocity2_registry.js');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const rows = [];
let exact = 0, none = 0, multi = 0;
for (const e of REG.STAD2_ENTRIES) {
  const [cx, cy] = e.site.cen;
  await loadArea(T, [cx - 80, cy - 80, cx + 80, cy + 80]);
  const near = T.world.buildingsNear(cx, cy, 70);
  const hit = near.filter((b) => REG.stad2EntryFor(b) === e);
  const parts = near.filter((b) => b.pts && REG.stad2PartOf && REG.stad2PartOf(b) === e);
  const r = { id: e.id, hits: hit.length, parts: parts.length, near: near.length, area: e.site.area, areas: near.filter((b) => b.pts).map((b) => { let a = 0; for (let i = 0; i < b.pts.length; i++) { const p = b.pts[i], q = b.pts[(i + 1) % b.pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.round(Math.abs(a) / 2); }).filter((a) => a > 60).slice(0, 6) };
  rows.push(r);
  if (r.hits + r.parts === 1) exact++; else if (!r.hits && !r.parts) none++; else multi++;
}
console.log(`${REG.STAD2_ENTRIES.length} modellen: ${exact} koppelen aan precies een gebouw, ${none} aan geen, ${multi} aan meer dan een of aan delen`);
for (const r of rows.filter((r) => r.hits + r.parts !== 1)) console.log(`  ${r.id}: koppelt ${r.hits} (delen ${r.parts}); site ${r.area} m2; gebouwen dichtbij: ${r.areas.join(' ')}`);
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(rows));
process.exit(none || multi ? 1 : 0);

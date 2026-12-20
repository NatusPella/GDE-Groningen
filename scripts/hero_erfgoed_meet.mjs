// Snelle meting van de erfgoed-hero's (ontwikkelhulp): driehoeken, hoogte, gesloten massieven en bouwtijd per gebouw en niveau.
//   node scripts/hero_erfgoed_meet.mjs [id,id,...] [--kind=kerk]
import './node3d.mjs';
const K = await import('../game/js/landmarks/herokit.js');
const I = await import('../game/js/landmarks/heroerfgoed_index.js');
const { manifoldCheck } = await import('./lib/herotest_lib.mjs');
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'))[0]?.split(',');
const kind = (process.argv.find((a) => a.startsWith('--kind=')) || '').slice(7);
for (const e of I.ERFGOED_ENTRIES) {
  if (ids && !ids.includes(e.id)) continue;
  if (kind && e.row.kind !== kind) continue;
  const out = [];
  for (const lod of [0, 1]) {
    const B = new K.HeroBuilder(lod), P = { len: e.row.len, wid: e.row.wid, h: e.realH };
    const t0 = performance.now(); let mx = 0, last = t0;
    try { for (const _ of e.build(B, P)) { const t = performance.now(); mx = Math.max(mx, t - last); last = t; void _; } } catch (err) { console.log(e.id, 'FOUT', err.stack.split('\n').slice(0, 3).join(' | ')); break; }
    let y1 = -1e9; for (const g of B.groups) for (let i = 1; i < g.p.length; i += 3) y1 = Math.max(y1, g.p[i]);
    const mf = manifoldCheck(B);
    out.push(`L${lod} ${B.triangleCount} tri h ${y1.toFixed(1)}/${e.realH} open ${mf.bad.length}/${mf.solids} ${(performance.now() - t0).toFixed(0)}ms stap ${mx.toFixed(1)}`);
  }
  console.log(e.id.padEnd(16), out.join(' | '));
}

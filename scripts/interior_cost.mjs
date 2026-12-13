// Wat kost een interieur (#1550, meting vóór de lazy-load): per soort pand de planningstijd, de bouwtijd van de geometrie, de driehoeken,
// het geheugen en de draw calls, op de generator van het spel (geen wereld, geen GPU: de bouwtijd is de CPU-kant). Draai:
//   node scripts/interior_cost.mjs [--json]
// De draw calls: de hal is één mesh met drie materiaalgroepen (vast, lamp, glas) = 3, het deurblad 1, de deur-cue hooguit 3, en de mensen
// (hooguit MAX_NPC = 8, elk een eigen mesh, alleen als ze door een raam of deur te zien zijn). Het geheugen is de vertexdata op de CPU.
import './node3d.mjs';
const B3 = await import('../game/js/interiorbuild3d.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { KIND_IDS, KINDS } = await import('../game/js/interiorkinds.js');
const { building, subsFor } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

const rnd = mulberry32(1550);
const rows = [];
for (const kind of KIND_IDS) {
  for (const sub of subsFor(kind)) {
    const plan = [], build = [], tri = [], mem = [];
    for (let i = 0; i < 5; i++) {
      const K = KINDS[kind];
      const w = K.minW + 1 + rnd() * 8, d = K.minD + 1 + rnd() * 8;
      const { b, spot } = building(kind, sub, w, d, rnd);
      const t0 = performance.now();
      const p = planInterior(b, { spot });
      const t1 = performance.now();
      if (!p.ok) continue;
      const g = B3.buildInteriorGeometry(p, 0, { x: 0, y: 0 });
      B3.buildLeafGeometry(p, 0, 0x6b2a24, !!p.shop).geometry.dispose();
      const t2 = performance.now();
      plan.push(t1 - t0); build.push(t2 - t1); tri.push(g.triangles);
      const a = g.geometry.attributes;
      mem.push(a.position.array.byteLength + a.normal.array.byteLength + a.color.array.byteLength + a.uv.array.byteLength);
      g.geometry.dispose();
    }
    if (!plan.length) continue;
    const avg = (x) => x.reduce((s, v) => s + v, 0) / x.length, mx = (x) => Math.max(...x);
    rows.push({ soort: `${kind}/${sub}`, n: plan.length, planMs: +avg(plan).toFixed(2), bouwMs: +avg(build).toFixed(2), bouwMsMax: +mx(build).toFixed(2), driehoeken: Math.round(avg(tri)), driehoekenMax: mx(tri), kb: Math.round(avg(mem) / 1024), kbMax: Math.round(mx(mem) / 1024), drawCalls: 4 });
  }
}
const tot = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
const res = { rijen: rows, gemiddeld: { planMs: +tot('planMs').toFixed(2), bouwMs: +tot('bouwMs').toFixed(2), driehoeken: Math.round(tot('driehoeken')), kb: Math.round(tot('kb')) }, maxBouwMs: Math.max(...rows.map((r) => r.bouwMsMax)), live: 'MAX_LIVE = 2 tegelijk: 2 x (3 + 1 + 3) draw calls en hooguit 2 x 8 mensen' };
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  console.log('soort                  plan ms  bouw ms (max)  driehoeken (max)   kB (max)  draw calls');
  for (const r of rows) console.log(`${r.soort.padEnd(22)} ${String(r.planMs).padStart(7)} ${String(r.bouwMs).padStart(8)} (${String(r.bouwMsMax).padStart(5)}) ${String(r.driehoeken).padStart(10)} (${String(r.driehoekenMax).padStart(5)}) ${String(r.kb).padStart(6)} (${String(r.kbMax).padStart(4)}) ${String(r.drawCalls).padStart(6)}`);
  console.log(`\ngemiddeld: plan ${res.gemiddeld.planMs} ms, bouw ${res.gemiddeld.bouwMs} ms, ${res.gemiddeld.driehoeken} driehoeken, ${res.gemiddeld.kb} kB; langste bouw ${res.maxBouwMs} ms (een frame heeft 16,7 ms)`);
  console.log(res.live);
}

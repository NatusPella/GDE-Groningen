// Runner (cwd = uitgepakte v077-x-landmarks1): de hero-landmarks op niveau 0 (hero) en 1 (massa), op de voetafdruk uit de kaartdata.
import { bron, schrijf } from './lib.mjs';
import { uitDriehoeken, srgbUitLineair } from './geo.mjs';
await bron('scripts/node3d.mjs');
const K = await bron('game/js/landmarks/herokit.js');
const R = await bron('game/js/landmarks/heroregistry.js');
const F = await bron('game/js/landmarks/herofootprints.js');

function bouw(entry, fp, lod) {
  const B = new K.HeroBuilder(lod);
  for (const _ of entry.build(B, { len: fp.len, wid: fp.wid, h: entry.realH })) void _;
  const tr = [];
  for (const g of B.groups) {
    const perVertex = g.c && g.c.length === g.p.length;
    for (let i = 0; i < g.p.length; i += 9) {
      const p = Array.from(g.p.slice(i, i + 9));
      const c = perVertex ? g.c.slice(i, i + 3) : [0.6, 0.6, 0.6];
      tr.push({ p, rgb: [srgbUitLineair(c[0]), srgbUitLineair(c[1]), srgbUitLineair(c[2])] });
    }
  }
  return { geo: uitDriehoeken(tr), tris: B.triangleCount };
}
const items = [], gezien = new Set();
for (const fp of F.HERO_FOOTPRINTS) {
  const entry = R.heroEntry(fp.entry);
  if (fp.entry === 'euroborg' && gezien.has('euroborg')) continue; // vier tribunes met dezelfde vorm: één voorbeeld
  gezien.add(fp.entry);
  const lijst = [];
  for (const [lod, naam] of [[0, 'hero (dichtbij)'], [1, 'massa (verder weg)']]) {
    const m = bouw(entry, fp, lod);
    lijst.push({ naam, tris: m.tris, geo: m.geo });
  }
  items.push({ naam: fp.key + (fp.entry === 'euroborg' ? ' (een van vier tribunes)' : ''), maat: `${fp.len.toFixed(1)} x ${fp.wid.toFixed(1)} m, echte hoogte ${entry.realH} m`, gens: lijst });
}
schrijf({ items });

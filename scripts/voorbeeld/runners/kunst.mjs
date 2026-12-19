// Runner (cwd = uitgepakte v077-x-kunst): de top 100 kunstwerken uit artworks.js, gebouwd door de parametrische bouwers, drie niveaus.
import { bron, schrijf } from './lib.mjs';
import { serialiseer, geometrieWortel } from './geo.mjs';
await bron('scripts/node3d.mjs');
const { KUNSTWERKEN: K } = await bron('game/js/kunst/artworks.js');
const M = await bron('game/js/kunst/kunstmodels.js');
const D = await bron('game/js/kunst/kunstdata.js');
const hero = new Set(M.kunstHeroIds(K, 15));
const NIVEAU = ['LOD 0 (dichtbij)', 'LOD 1', 'LOD 2 (ver)'];
const items = [];
for (const r of K) {
  const gens = [];
  for (const l of [0, 1, 2]) {
    const g = M.kunstGeometrie(r, l, hero.has(r.id));
    const geo = g && g.geo && serialiseer(geometrieWortel([g.geo], ...(g.draai ? [[g.draai]] : [])));
    if (geo) gens.push({ naam: NIVEAU[l], tris: geo.tris, geo });
  }
  items.push({ naam: r.naam, info: `${r.plaats}${r.stad ? ' (stad)' : ''}, ${r.soort}/${r.sub}, ${r.materiaal}, ${r.h} x ${r.b} m${hero.has(r.id) ? ', hero-beeld' : ''}`, gens });
}
schrijf({ items });

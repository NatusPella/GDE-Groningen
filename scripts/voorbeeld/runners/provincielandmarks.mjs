// Runner (cwd = uitgepakte v077-x-landmarks2): de provincielandmarks (kerken, molens, borgen, boerderijen, sluizen en meer) per type op drie niveaus.
import { bron, schrijf } from './lib.mjs';
import { serialiseer } from './geo.mjs';
await bron('scripts/node3d.mjs');
const { CASES, K, paramsOf } = await bron('scripts/lib/provincekits_cases.mjs');
const eenheid = (tx = 0, ty = 0, tz = 0) => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, tz, 1] });
const mesh = (geometry, at) => ({ isMesh: true, visible: true, name: '', parent: null, geometry, material: { color: { r: 1, g: 1, b: 1 } }, matrixWorld: eenheid(...at) });
const wortel = (...meshes) => ({ updateMatrixWorld() {}, traverse(fn) { meshes.forEach(fn); } });
const NIVEAU = ['volledig (dichtbij)', 'massa', 'silhouet (ver)'];
const items = [];
for (const c of CASES) {
  const p = paramsOf(c);
  const gens = [];
  for (const l of [0, 1, 2]) {
    const g = K.landmarkGeometry({ ...p }, l);
    if (!g || !g.geometry) continue;
    const delen = [mesh(g.geometry, [0, 0, 0])];
    if (g.sails) delen.push(mesh(g.sails, g.sailsAt || [0, 0, 0]));
    const geo = serialiseer(wortel(...delen));
    if (geo) gens.push({ naam: NIVEAU[l], tris: geo.tris, geo });
  }
  items.push({ naam: c.id, info: c.note, gens });
}
schrijf({ items });

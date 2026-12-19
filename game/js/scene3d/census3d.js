// Scene-telling per soort (v077, #1460): hoeveel knopen, meshes en matrixwandeling kost wat bovenin de scène? Geen GPU, geen tijdmeting,
// alleen tellen. In het spel: `window.__scene3d.census()` (en de uitvoer van scripts/perf/nodecensus.mjs --scene); in Node: dezelfde functie op een
// los opgebouwde scène (scripts/scenebudget_test.mjs bewaakt de bovengrenzen). De "wandeling" is wat updateMatrixWorld van three nu doorloopt:
// een knoop met matrixWorldAutoUpdate false telt zelf mee, zijn kinderen niet (zoals bij een verborgen of vastgehouden groep).
import { isStaticHeld, isStillRoot } from './statichold3d.js';

// De soort van een groep bovenin de scène: de naam (building, road, water ...), anders het type, anders 'los'.
export function kindOf(o) {
  if (o.name) return o.name;
  if (o.isInstancedMesh) return 'instanced';
  if (o.isMesh) return 'mesh';
  if (o.isSprite) return 'sprite';
  if (o.isLight) return 'light';
  return o.children && o.children.length ? 'los' : 'leeg';
}
// Zoals three r160: een knoop die zijn eigen matrix bijwerkt (matrixAutoUpdate) geeft `force` door, en dan lopen ook kinderen met
// matrixWorldAutoUpdate false mee (#1460: de vlag op een kind van een bewegende groep spaart niets).
function walkOf(o, force = false) {
  let n = 1;
  if (!o.matrixWorldAutoUpdate && !force) return n;
  const f = force || (o.matrixAutoUpdate && !isStillRoot(o)) || o.matrixWorldNeedsUpdate; // een stille wortel staat tijdens de render vast
  for (let i = 0; i < o.children.length; i++) { const k = o.children[i]; if (k.matrixWorldAutoUpdate || f) n += walkOf(k, f); }
  return n;
}
function countTree(o, acc) {
  acc.nodes++;
  if (o.isMesh) acc.meshes++;
  if (o.matrixAutoUpdate === false) acc.frozen++;
  if (o.visible === false) acc.hidden++;
  for (let i = 0; i < o.children.length; i++) countTree(o.children[i], acc);
}
// scene: de scène (of elke groep). Geeft { nodes, meshes, frozen, hidden, walk, held, still (stille wortels), groups, kinds: { naam: { groups, nodes, meshes, walk, held } } }.
export function sceneCensus(scene) {
  const total = { nodes: 0, meshes: 0, frozen: 0, hidden: 0, walk: 1, held: 0, still: 0, groups: scene.children.length, kinds: {} };
  for (let i = 0; i < scene.children.length; i++) {
    const c = scene.children[i];
    const a = { nodes: 0, meshes: 0, frozen: 0, hidden: 0 };
    countTree(c, a);
    const w = walkOf(c), held = isStaticHeld(c) ? 1 : 0, k = kindOf(c);
    if (isStillRoot(c)) total.still++;
    const t = total.kinds[k] || (total.kinds[k] = { groups: 0, nodes: 0, meshes: 0, walk: 0, held: 0 });
    t.groups++; t.nodes += a.nodes; t.meshes += a.meshes; t.walk += w; t.held += held;
    total.nodes += a.nodes; total.meshes += a.meshes; total.frozen += a.frozen; total.hidden += a.hidden; total.walk += w; total.held += held;
  }
  total.nodes++;
  return total;
}

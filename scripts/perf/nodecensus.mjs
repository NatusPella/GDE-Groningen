// Deterministische scene-telling per object (geen GPU, geen tijd): knopen, meshes, unieke materialen en
// matrixAutoUpdate-vrije knopen per voertuigmodel en per NPC. Gebruik: node scripts/perf/nodecensus.mjs [--json]
import '../node3d.mjs';
const THREE = await import('three');
await import('../../game/js/player.js');
const { buildVehicleMesh } = await import('../../game/js/models3d_vehicles.js');
const { VOERTUIG_REGISTER } = await import('../../game/js/propregister.js');
const { MODELLEN, catalogusModel } = await import('../../game/js/vehicle_catalog.js');

const EXTRA = {
  bakwagen: { model: { name: 'truck', len: 8.5, wid: 2.5, color: '#e8e6e0' } }, bus: { model: { name: 'bus', len: 11.2, wid: 2.55, trailer: 6.8, color: '#132a44' }, isBus: true },
  vuilniswagen: { model: { name: 'truck', vorm: 'vuilnis', len: 8.6, wid: 2.5, color: '#3f8a5a' } }, brandweerwagen: { model: { name: 'truck', vorm: 'brandweer', len: 8.8, wid: 2.5, color: '#b8201f' } },
  tractor: { model: { name: 'tractor', len: 4.3, wid: 2.3, color: '#3f7d3a' } }, quad: { model: { name: 'quad', len: 2.1, wid: 1.2, color: '#b8322a' } },
  foodtruck: { model: { name: 'foodtruck', len: 5.4, wid: 2.1, color: '#2f6fb0' } }, ambulance: { model: { name: 'van', len: 5.6, wid: 2, color: '#f1d21c' }, isAmbulance: true },
  fiets: { model: { name: 'bike', len: 1.75, wid: 0.5, color: '#1c1c1c' }, isBike: true }, racefiets: { model: { name: 'bike', stijl: 'race', len: 1.75, wid: 0.5, color: '#c43d2b' }, isBike: true },
  bakfiets: { model: { name: 'bike', cargo: true, len: 2.55, wid: 0.72, color: '#2f4a3a' }, isBike: true }, fatbike: { model: { name: 'bike', fat: true, len: 1.95, wid: 0.62, color: '#20221f' }, isBike: true },
  step: { model: { name: 'scooter', len: 1.1, wid: 0.4, color: '#e8e6e0' }, isScooter: true }, bromfiets: { model: { name: 'scooter', moped: true, len: 1.7, wid: 0.62, color: '#e6e1d6' }, isScooter: true },
};
// De scene-telling per soort (game/js/scene3d/census3d.js): in het spel `__scene3d.census()`, hier voor een los opgebouwde scène.
export { sceneCensus } from '../../game/js/scene3d/census3d.js';
// Keurt een telling (de uitvoer van __scene3d.census()) tegen scenebudget_limits.json. Geeft een lijst afwijkingen (leeg = goed).
export function checkSceneCensus(c, limits) {
  const bad = [];
  if (!c || typeof c !== 'object') return ['scene-telling ontbreekt'];
  for (const k of ['meshes', 'nodes', 'walk']) {
    if (!Number.isFinite(c[k]) || c[k] < 0) bad.push(`totaal ${k} ontbreekt of is ongeldig`);
    else if (c[k] > limits.totaal[k]) bad.push(`totaal ${k} ${c[k]} > ${limits.totaal[k]}`);
  }
  if (!Number.isFinite(c.groups) || c.groups < 0 || !Number.isFinite(c.held) || c.held < 0 || c.held > c.groups) {
    bad.push('groepsaantallen ontbreken of zijn ongeldig');
  }
  if (!c.kinds || typeof c.kinds !== 'object') bad.push('telling per soort ontbreekt');
  for (const [kind, lim] of Object.entries(limits.perSoort || {})) {
    const t = c.kinds && c.kinds[kind];
    if (t && (!Number.isFinite(t.groups) || t.groups <= 0 || !Number.isFinite(t.nodes) || t.nodes < 0)) {
      bad.push(`${kind}: ongeldige groepstelling`);
      continue;
    }
    if (t && t.groups && t.nodes / t.groups > lim.maxGroepKnopen) bad.push(`${kind}: gemiddeld ${(t.nodes / t.groups).toFixed(1)} knopen per groep > ${lim.maxGroepKnopen}`);
  }
  const v = limits.vastAandeel;
  if (v && c.groups && c.held / c.groups < v.minimaalVanGroepen) bad.push(`vastgehouden groepen ${c.held}/${c.groups} < ${v.minimaalVanGroepen}`);
  return bad;
}
export function census(root) {
  let nodes = 0, meshes = 0, frozen = 0, hidden = 0; const mats = new Set(), geos = new Set();
  root.traverse((o) => {
    nodes++;
    if (o.matrixAutoUpdate === false) frozen++;
    if (o.visible === false) hidden++;
    if (o.isMesh) { meshes++; geos.add(o.geometry); for (const m of [].concat(o.material)) mats.add(m); }
  });
  return { nodes, meshes, frozen, hidden, mats: mats.size, geos: geos.size };
}
// Het aantal knopen dat three.js' updateMatrixWorld doorloopt: een knoop met matrixWorldAutoUpdate false telt zelf mee, zijn kinderen niet.
// v077 (#1460): zoals three r160 het echt doet. Een knoop die zijn eigen matrix bijwerkt (matrixAutoUpdate) geeft `force` door aan al zijn
// kinderen, en dan helpt hun matrixWorldAutoUpdate = false niets: alleen een vaste ouder (of een kind dat uit de kinderlijst hangt, zoals
// skeletonhold.js doet) houdt een boom buiten de wandeling. De oude telling (alleen de vlag) staat er als walkNodesFlag naast.
export function walkNodes(o, force = false) {
  let n = 1;
  const f = force || o.matrixAutoUpdate || o.matrixWorldNeedsUpdate;
  if (o.matrixWorldAutoUpdate || force) for (const k of o.children) if (k.matrixWorldAutoUpdate || f) n += walkNodes(k, f);
  return n;
}
export function walkNodesFlag(o) {
  let n = 1;
  if (o.matrixWorldAutoUpdate) for (const k of o.children) n += walkNodesFlag(k);
  return n;
}
export async function vehicleCensus() {
  const rows = [];
  for (const [id, e] of Object.entries(VOERTUIG_REGISTER)) {
    if (e.lod) continue;
    const m = buildVehicleMesh({ id: 'c-' + id, health: 100, model: { ...e.model }, isTaxi: !!e.isTaxi, isPolice: !!e.isPolice });
    rows.push({ id, ...census(m) });
  }
  // de catalogusmodellen (#1460): elk model in zijn nieuwste en oudere generatie, met de vlaggen van zijn klasse
  for (const m of MODELLEN) for (const oud of [false, true]) rows.push({ id: `cat-${m.id}${oud ? '-oud' : ''}`, ...census(buildVehicleMesh({ id: 'c-' + m.id, health: 100, model: { ...catalogusModel(m.id, { oud, color: '#c7c9cc' }) }, isTaxi: m.klasse === 'taxi', isPolice: m.klasse === 'politie' })) });
  for (const [id, spec] of Object.entries(EXTRA)) rows.push({ id, ...census(buildVehicleMesh({ id: 'c-' + id, health: 100, ...spec })) });
  return rows;
}
const checkArg = process.argv.find((a) => a.startsWith('--check='));
if (process.argv[1] && process.argv[1].endsWith('nodecensus.mjs') && checkArg) {
  const fs = await import('node:fs');
  const lim = JSON.parse(fs.readFileSync(new URL('./scenebudget_limits.json', import.meta.url), 'utf8'));
  const bad = checkSceneCensus(JSON.parse(fs.readFileSync(checkArg.slice(8), 'utf8')), lim);
  console.log(bad.length ? bad.join('\n') : 'scene-telling binnen de grenzen');
  process.exit(bad.length ? 1 : 0);
} else if (process.argv[1] && process.argv[1].endsWith('nodecensus.mjs')) {
  const rows = await vehicleCensus();
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else { console.log('id nodes meshes frozen hidden mats geos'); for (const r of rows) console.log(r.id, r.nodes, r.meshes, r.frozen, r.hidden, r.mats, r.geos);
    const s = (k) => rows.reduce((a, r) => a + r[k], 0); console.log('SOM', s('nodes'), s('meshes'), s('frozen'), s('hidden'), s('mats'), s('geos')); }
}

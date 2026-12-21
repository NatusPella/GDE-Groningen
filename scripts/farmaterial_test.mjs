// Far-LOD material per quality (21-12, #1759): node scripts/farmaterial_test.mjs
// Legt de keuze per stand vast: Hoog en Ultra (quality 'hoog', de standaard) houden het PBR-materiaal van de verre gebouwen, Midden en Laag
// krijgen Lambert met dezelfde gevelpatch; een wissel van stand bouwt de tegels opnieuw.
import './node3d.mjs';
globalThis.window.__perfOffDyn = new Set(['pool']);
const THREE = await import('three');
const { FAR_BUILDING_KIND, FAR_LAMBERT_LIFT, farBuildingKind } = await import('../game/js/farmaterial.js');
const { LEVEL_SETTINGS, DEVICE_PROFILES } = await import('../game/js/qualityladder.js');
const { setSetting } = await import('../game/js/settings.js');
const { createFarLOD } = await import('../game/js/farlod.js');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// de keuze per stand: de standaard (Hoog en Ultra) blijft beeldgelijk
ok(farBuildingKind('hoog') === 'standard', 'Hoog en Ultra houden het PBR-materiaal');
ok(farBuildingKind('middel') === 'lambert' && farBuildingKind('laag') === 'lambert', 'Midden en Laag krijgen Lambert');
ok(farBuildingKind(undefined) === 'standard' && farBuildingKind('onzin') === 'standard', 'een onbekende stand valt terug op de standaard');
for (const lvl of ['vlot', 'hoog']) ok(farBuildingKind(LEVEL_SETTINGS[lvl].quality) === 'standard', `trede ${lvl} is beeldgelijk met het oude gedrag`);
ok(farBuildingKind(LEVEL_SETTINGS.middel.quality) === 'lambert' && farBuildingKind(LEVEL_SETTINGS.laag.quality) === 'lambert', 'trede middel en laag zijn versoberd');
for (const [k, p] of Object.entries(DEVICE_PROFILES)) ok(farBuildingKind(p.settings.quality) === 'lambert', `apparaatprofiel ${k} is versoberd`);
ok(Object.keys(FAR_BUILDING_KIND).sort().join() === 'hoog,laag,middel', 'de tabel dekt elke kwaliteit');
ok(FAR_LAMBERT_LIFT > 1 && FAR_LAMBERT_LIFT < 1.3, 'de helderheidscorrectie is bescheiden', String(FAR_LAMBERT_LIFT));

// de laag zelf
const b = { pts: [[30, 30], [50, 30], [50, 44], [30, 44]], bounds: [30, 30, 50, 44], h: 4, hm: 12, type: 'yes' };
function build() {
  const buildingGrid = new SpatialGrid(40);
  buildingGrid.insert(b, b.bounds);
  const map = { buildingGrid, roadGrid: new SpatialGrid(40), greenGrid: new SpatialGrid(80), terrainOn: false };
  const lod = createFarLOD(new THREE.Scene(), map, { flatGeometry: (g) => g, colors: { roads: {}, sidewalk: '#8a8a8a', green: '#4a6b3a' }, sidewalkExtra: 1.2, roadColorOf: null });
  const pump = () => { for (let i = 0; i < 300 && (!lod.stats.tiles || lod.stats.queued); i++) lod.update(50, 50, 2000, 2000, 60); };
  const mat = () => { let m = null; lod.root.traverse((o) => { if (!m && o.isMesh && o.geometry.getAttribute('lodWall')) m = o.material; }); return m; };
  return { lod, pump, mat };
}
const stub = () => ({ uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}', fragmentShader: '#include <common>\nvoid main() {\n#include <color_fragment>\n#include <emissivemap_fragment>\n}' });

setSetting('quality', 'hoog');
const A = build(); A.pump();
let m = A.mat();
ok(m && m.isMeshStandardMaterial, 'op Hoog tekenen de verre gebouwen met het PBR-materiaal');
let sh = stub(); m.onBeforeCompile(sh);
ok(!sh.fragmentShader.includes(`*= ${FAR_LAMBERT_LIFT.toFixed(2)};`), 'op Hoog geen helderheidscorrectie in de shader');

setSetting('quality', 'middel');
A.lod.update(50, 50, 2000, 2000, 60); A.pump();
m = A.mat();
ok(m && m.isMeshLambertMaterial, 'na een wissel naar Midden is de tegel opnieuw gebouwd met Lambert', m && m.type);
if (m) {
  sh = stub(); m.onBeforeCompile(sh);
  ok(/attribute vec2 lodWall/.test(sh.vertexShader) && /plinth/.test(sh.fragmentShader), 'Lambert houdt dezelfde gevelpatch');
  ok(sh.fragmentShader.includes(`diffuseColor.rgb *= ${FAR_LAMBERT_LIFT.toFixed(2)};`), 'Lambert krijgt de helderheidscorrectie');
  ok(m.flatShading === true && m.vertexColors === true, 'Lambert blijft plat geschaduwd met vertexkleuren');
}

setSetting('quality', 'hoog');
A.lod.update(50, 50, 2000, 2000, 60); A.pump();
ok(A.mat() && A.mat().isMeshStandardMaterial, 'terug naar Hoog geeft het PBR-materiaal terug');

console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);

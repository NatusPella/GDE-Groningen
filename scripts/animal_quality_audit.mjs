// Dierenkwaliteit (29-11): driehoeken per dier uit het register (dierenregister.js) op het dichtste niveau, getoetst aan de
// minimumnorm (zie game/js/modelquality.js): dichtbij (< 15 m) minstens NEAR_MIN_TRIS driehoeken, voor kleine dieren minder.
//   node scripts/animal_quality_audit.mjs [--json]
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const REG = await import('../game/js/dierenregister.js');
const AM = await import('../game/js/animalmodels.js');
const NORM = await import('../game/js/modelquality.js');
for (const id of [...AM.ANIMAL_MODEL_IDS, ...AM.PASTURE_MODEL_IDS, ...AM.PET_MODEL_IDS, ...AM.FISH_MODEL_IDS]) AM.primeAnimalModel(id, JSON.parse(fs.readFileSync(new URL(`../game/models/dieren/${id}.json`, import.meta.url))));
export function trisOf(obj) {
  let t = 0;
  obj.traverse((o) => { const g = o.geometry; if (!g || !(o.isMesh || o.isSkinnedMesh || o.isInstancedMesh)) return; t += (g.index ? g.index.count : g.attributes.position.count) / 3; });
  return t;
}
export async function auditAnimals() {
  const rows = [];
  const mods = { wildlife: await import('../game/js/wildlife.js'), countryside: await import('../game/js/countryside.js') };
  for (const d of REG.DIEREN) {
    const m = d.model;
    if (!m || !mods[m.module] || !mods[m.module][m.fn]) { rows.push({ id: d.id, fout: 'geen bouwer' }); continue; }
    let obj = null;
    try { obj = mods[m.module][m.fn](...(m.args || [])); } catch (e) { rows.push({ id: d.id, fout: String(e.message).slice(0, 60) }); continue; }
    const box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3());
    // een pakketmodel (animalmodels.js) heeft per niveau een eigen geometrie: het dichtste niveau telt, niet alle niveaus samen
    const packTris = obj.userData && obj.userData.animalModel ? AM.animalModelTris(obj.userData.animalModel) : null;
    const tris = packTris ? packTris[0] : trisOf(obj);
    rows.push({ id: d.id, soort: d.soort, tris: Math.round(tris), len: +Math.max(sz.x, sz.z).toFixed(2), hoog: +sz.y.toFixed(2), min: NORM.animalNearMin(d.id), bron: m.fn });
  }
  // de weide (countryside.js) kiest het pakketmodel voor koe en paard: die tellen als het dier dat de speler daar ziet
  for (const [id, pack] of [['koe', 'koe'], ['paard', 'paard']]) {
    const row = rows.find((r) => r.id === id), t = AM.animalModelTris(pack);
    if (row && t) { row.erf = row.tris; row.tris = t[0]; row.bron = 'pakketmodel ' + pack; }
  }
  return rows;
}
if (import.meta.url === new URL(process.argv[1], 'file:///').href || process.argv[1].endsWith('animal_quality_audit.mjs')) {
  const rows = await auditAnimals();
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(r.fout ? `${r.id}: ${r.fout}` : `${r.id.padEnd(8)} ${String(r.tris).padStart(6)} tris  min ${String(r.min).padStart(5)}  ${r.tris >= r.min ? 'ok   ' : 'ONDER'} ${r.len}m x ${r.hoog}m  ${r.bron}`);
}

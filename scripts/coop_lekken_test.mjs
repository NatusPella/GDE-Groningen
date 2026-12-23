// Lekken bij Samen spelen (opdracht 24-10): wat een gast van een stuntavond of een bezige speler in de scene zet, gaat er met zijn
// geometrie en materialen weer uit (renderer.info.geometries bleef stijgen). Zonder renderer: de dispose-gebeurtenissen van three tellen.
//   node scripts/coop_lekken_test.mjs
import './node3d.mjs';
import { registerHooks } from 'node:module';
// coopextra3d.js en coopbezig3d.js krijgen een eigen scene (getScene), met de echte disposeObject
registerHooks({ resolve(spec, ctx, next) {
  const r = next(spec, ctx);
  if (!/game\/js\/scene3d\.js$/.test(r.url) || !/coop(extra|bezig)3d\.js$/.test(ctx.parentURL || '')) return r;
  return { url: 'data:text/javascript,' + encodeURIComponent(`export { disposeObject } from ${JSON.stringify(r.url)}; export const getScene = () => globalThis.__lekScene;`), shortCircuit: true };
} });
const { stuntPropMesh } = await import('../game/js/stuntavond.js');
const { disposeObject } = await import('../game/js/scene3d.js');
const { ruimMeshOp } = await import('../game/js/coopruim.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };

function bouw() {
  const first = stuntPropMesh('parasol', 0);
  const g = new first.constructor(); // een Group
  const tel = { geo: 0, mat: 0, totGeo: 0, totMat: 0 };
  for (const kind of ['parasol', 'kliko', 'chair', 'table', 'stoepbord']) {
    const m = stuntPropMesh(kind, 1);
    m.traverse((o) => {
      if (o.geometry) { tel.totGeo++; o.geometry.addEventListener('dispose', () => tel.geo++); }
      if (o.material) { tel.totMat++; o.material.addEventListener('dispose', () => tel.mat++); }
    });
    g.add(m);
  }
  return { g, tel };
}
{ const { g, tel } = bouw(); disposeObject(g); ok(tel.totGeo > 5 && tel.geo === tel.totGeo && tel.mat === tel.totMat, 'disposeObject geeft de stuntgroep vrij', JSON.stringify(tel)); }
{ const { g, tel } = bouw(); ruimMeshOp(null, g, { materiaal: true }); ok(tel.geo === tel.totGeo && tel.mat === tel.totMat, 'ruimMeshOp met materiaal geeft de groep vrij', JSON.stringify(tel)); }

// #1298: de echte syncGastStunt en syncBezig tegen een nep-scene, in plaats van een regex op de bron
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const E = await import('../game/js/coopextra.js');
const X = await import('../game/js/coopextra3d.js');
const B = await import('../game/js/coopbezig3d.js');
const scene = globalThis.__lekScene = new THREE.Scene();
const tel = () => { const c = { totGeo: 0, geo: 0, totMat: 0, mat: 0 }; scene.traverse((o) => {
  if (o.geometry) { c.totGeo++; o.geometry.addEventListener('dispose', () => c.geo++); }
  if (o.material) { c.totMat++; o.material.addEventListener('dispose', () => c.mat++); }
}); return c; };
{
  const stand = E.nieuweStand(); stand.at = 1;
  const avond = (x) => stand.misc.set(E.MISC_STUNT, { at: 1, data: E.codeerStunt({ x, y: 5, props: [{ kind: 'parasol', x: x + 1, y: 5, alive: true }, { kind: 'kliko', x: x + 2, y: 5, alive: true }] }) });
  const w = { coopExtra: stand, time: 1, map: null };
  avond(5); ok(X.syncGastStunt(w) === 2 && scene.children.length === 1, 'de stuntavond van de gastheer staat in de scene');
  const eerste = tel();
  avond(40); X.syncGastStunt(w);
  ok(scene.children.length === 1 && eerste.totGeo > 0 && eerste.geo === eerste.totGeo, 'een nieuwe avond: de oude groep gaat met zijn geometrie weg', JSON.stringify(eerste));
  const tweede = tel();
  stand.misc.delete(E.MISC_STUNT); X.syncGastStunt(w);
  ok(scene.children.length === 0 && tweede.geo === tweede.totGeo && tweede.totGeo > 0, 'avond voorbij: niets blijft achter', JSON.stringify(tweede));
}
{
  const w = { coopRole: 'client', coopNet: { session: { slot: 1 } }, coopBezigVan: { 2: { a: 'pannenkoek', t: 0 } }, coopFigures: { 2: { x: 3, y: 3, angle: 0, gz: 0 } }, map: null };
  B.syncBezig(w, 0.016);
  const c = tel();
  ok(B.hasBezigMeshes() && c.totGeo > 0 && c.totMat > 0, 'de pan van een ander staat in beeld');
  w.coopBezigVan = {}; B.syncBezig(w, 0.016); B.syncBezig(w, 0.016);
  ok(!B.hasBezigMeshes() && scene.children.length === 0 && c.geo === c.totGeo && c.mat === c.totMat, 'klaar met bakken: geometrie en materialen zijn vrij', JSON.stringify(c));
}

console.log(bad ? `${bad} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);

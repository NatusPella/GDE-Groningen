// Tekent de parkeerwacht (parkeerwacht.js, puur en getest): een gewone mensfiguur in een donkerblauw uniform met een pet, een klein klembord in de hand
// tijdens het schrijven. Alleen three.js; niet in beeld bekeken. Zet world.parkeerwachtFiguur: zonder dit bestand (headless) valt de bon meteen, als vroeger.
import { getScene } from './scene3d.js';
import { buildPersonMesh, animatePersonWalk } from './models3d_people.js';
import { ruimMeshOp } from './coopruim.js';
import { devWarn } from './devwarn.js';
import { isGast } from './players.js';
import { wachtStuurTik, wachtenVanHost } from './multiplayerparkeren.js';
import { isInsideBuilding, lineOfSight } from './pedgeom.js';

const meshes = new Map(); // wacht-object -> { mesh, prev }
const LOOK = { variant: 'male', pants: 0x1f2a44, shoes: 0x1a1a1e, hair: 0x3a2b20, hairStyle: 'short', cap: 0x1f2a44, seed: 77 };

// Elke frame (main.js): maak, verplaats en ruim op volgens world.parkeerwachten.
export function syncParkeerwachten(world, dt) {
  world.parkeerwachtFiguur = true;
  // het pad voor een nieuwe wacht (parkeerwacht.js bestelWacht): begin en lijn vrij van gebouwen; parkeerbon.js blijft zo puur (geen kaart, geen three.js)
  if (!world.parkeerwachtPad) world.parkeerwachtPad = (ax, ay, bx, by) => { const m = world.map; if (!m) return true; try { return !isInsideBuilding(m, ax, ay) && lineOfSight(m, ax, ay, bx, by); } catch (er) { devWarn('parkeerwacht3d.pad', er); return true; } };
  const scene = getScene();
  if (!scene) return;
  const gast = isGast(world);
  if (!gast) wachtStuurTik(world, dt);
  const lijst = gast ? wachtenVanHost(world) : world.parkeerwachten || [];
  for (const [w, e] of meshes) if (!lijst.includes(w)) { ruimMeshOp(scene, e.mesh); meshes.delete(w); }
  for (const w of lijst) {
    let e = meshes.get(w);
    if (!e) {
      try {
        const mesh = buildPersonMesh(0x2b3b63, 0xe0b090, LOOK);
        mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        scene.add(mesh); e = { mesh }; meshes.set(w, e);
      } catch (er) { devWarn('parkeerwacht3d', er); continue; }
    }
    const map = world.map;
    let gz = 0;
    if (map && map.groundHeightAt) { try { gz = map.groundHeightAt(w.x, w.y, 0); } catch (er) { devWarn('parkeerwacht3d.hoogte', er); /* hoogte onbekend: vlak */ } }
    e.mesh.position.set(w.x, gz, w.y);
    let binnen = false;
    if (map) { try { binnen = isInsideBuilding(map, w.x, w.y); } catch (er) { devWarn('parkeerwacht3d.gebouw', er); /* onbekend: laten zien */ } }
    e.mesh.visible = !binnen;   // een wacht die door een obstakel komt is onzichtbaar, geen figuur in een muur
    e.mesh.rotation.set(0, -w.angle, 0);
    animatePersonWalk(e.mesh, w.fase === 'schrijf' ? 0 : w.sp, dt);
  }
}

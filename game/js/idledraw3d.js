// H2 (#1460): een effectpool die niets toont, hoeft ook niet getekend te worden. Elke pool (puin, rook, vonken, bloed, kogelgaten, ...) is een
// eigen mesh met een eigen shaderprogramma; ook met alleen nulmatrices kostte hij elk beeld een programmawissel met uniform-upload en een draw.
// Een pool met niets levends staat nu op visible=false en komt terug op het moment dat er iets in gespawnd wordt (`wake`).
// De prewarm (prewarm3d.js scanForPrewarm) warmt ook verborgen objecten voor, dus het eerste verschijnen compileert niets in het beeld.
// ?perfoff=h2draws zet dit en het overslaan van lege instanced meshes (scene3d.js hookLinkGuard) uit, voor een gepaarde A/B-meting.
import { perfOff } from './devflags.js';

// Zet de mesh zichtbaar zolang er iets in leeft (alleen schrijven bij verandering).
export function showWhen(mesh, live) {
  if (!mesh) return;
  const v = live || perfOff('h2draws');
  if (mesh.visible !== v) mesh.visible = v;
}

// Een spawn maakt de pool meteen zichtbaar, ook als zijn update dat beeld al voorbij is.
export function wake(mesh) {
  if (mesh && !mesh.visible) mesh.visible = true;
}

// Een draw die niets tekent: een instanced mesh zonder instanties, of een geometrie met drawRange.count 0 (de kogelstrepen zonder kogels). three
// kiest er toch een programma voor en stuurt de uniformen opnieuw (renderBufferDirect roept setProgram voor de drawCount-controle).
export function emptyDraw(o, geometry) {
  return (o.isInstancedMesh === true && o.count === 0) || geometry.drawRange.count === 0;
}

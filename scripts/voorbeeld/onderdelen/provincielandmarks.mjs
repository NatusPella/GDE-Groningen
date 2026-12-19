// Provincielandmarks: kerken, molens, borgen, boerderijen, sluizen, gemalen en meer per type, drie niveaus (v077-x-landmarks2).
import fs from 'node:fs';
import path from 'node:path';
import { pagina3d } from '../viewer3d.mjs';

export const meta = {
  id: 'provincielandmarks', titel: 'Landmarks van de provincie', ref: 'v077-x-landmarks2',
  wat: 'De herkenbare gebouwen en objecten uit de provincie (kerktypen, molens, borgen, boerderijen, sluizen, gemalen, sporthallen en meer) per type als draaibaar 3D-model, met driehoekenaantallen op drie niveaus.',
  mist: 'Geen plaatsing in de echte wereld, geen omgeving of gracht-water, geen nachtlicht en geen overgangen tussen de niveaus. De voorbeelden staan op verzonnen proefplekken.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  const uit = path.join(ctx.tmp, 'provincielandmarks.json');
  ctx.draai(dir, ctx.runner('provincielandmarks.mjs'), [`--uit=${uit}`]);
  const { items } = JSON.parse(fs.readFileSync(uit, 'utf8'));
  const html = pagina3d({
    titel: 'Landmarks van de provincie', pagina: 'provincielandmarks',
    intro: 'Eén voorbeeld per type uit <code>game/js/provincekits.js</code>, gebouwd door de echte generator. Niveau 0 zie je dichtbij, niveau 1 en 2 verder weg.',
    bronTekst: `branch ${meta.ref} (${ctx.sha(meta.ref)}), docs/LANDMARKS-PROVINCIE.md`,
    items,
  });
  return { html };
}

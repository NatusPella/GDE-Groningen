// Kleding: de herkenbare outfits als patroonkaarten (voor, rug, op afstand) uit v077-x-kleding3d. De echte 3D-kleding bouwt een andere
// agent; daar verwijst de index naar docs/kleding-3d.html.
import fs from 'node:fs';
import path from 'node:path';
import { wikkel } from '../schil.mjs';

export const meta = {
  id: 'kleding', titel: 'Kleding (patroonkaarten)', ref: 'v077-x-kleding3d',
  wat: 'Alle herkenbare outfits (politie, supporter, hulpdiensten, beroepen) als platte patroonkaarten met onderdelenlijst, kleurhistogram en begroting, plus de patroonatlas. Dit is wat er van de kleding al bestaat.',
  mist: 'Geen 3D-model van een persoon met de kleding aan (die staat op docs/kleding-3d.html zodra de andere agent klaar is), geen animatie, geen stof of schaduw.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  ctx.draai(dir, path.join(dir, 'scripts', 'kleding_galerij.mjs'));
  const h = fs.readFileSync(path.join(dir, 'docs', 'kleding-galerij.html'), 'utf8');
  const html = wikkel(h, { titel: 'Kleding: patroonkaarten van de herkenbare outfits', pagina: 'kleding', item: 'section', naam: 'h2', bron: `branch ${meta.ref} (${ctx.sha(meta.ref)}), docs/KLEDING-DETAIL-19-12.md` });
  return { html };
}

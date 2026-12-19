// Interieur-plattegronden: de galerij van v077-g-interieur (per soort een plattegrond met vloer, wanden, deuren, ramen, meubels, vrije zones en looproutes).
import fs from 'node:fs';
import path from 'node:path';
import { wikkel, sectiesVanH2 } from '../schil.mjs';

export const meta = {
  id: 'interieur', titel: 'Interieur-plattegronden', ref: 'v077-g-interieur',
  wat: 'Per soort gebouw een plattegrond van het binnenste zoals de planner hem indeelt: vloer, wanden, deuren, ramen, meubels (vol of open), vrije zones en de looproutes van de voordeur naar elke plek van gebruik. Ook een verdieping, een flatgang en een appartement.',
  mist: 'Geen 3D-kamers, geen verlichting, geen bewoners en geen deuren die openen. Het zijn plattegronden uit de planner, geen beeld uit het spel.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  ctx.draai(dir, path.join(dir, 'scripts', 'interieur_galerij.mjs'));
  let h = fs.readFileSync(path.join(dir, 'docs', 'interieur-galerij.html'), 'utf8');
  const heeftH2 = /<h2/.test(h);
  if (heeftH2) h = sectiesVanH2(h);
  const html = wikkel(h, { titel: 'Interieur-plattegronden', pagina: 'interieur', item: heeftH2 ? 'section.vb-item' : 'figure', naam: heeftH2 ? 'h2' : 'figcaption', bron: `branch ${meta.ref} (${ctx.sha(meta.ref)})` });
  return { html, extra: heeftH2 ? '' : 'let op: geen h2-secties' };
}

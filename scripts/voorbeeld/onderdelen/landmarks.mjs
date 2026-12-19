// Hero-landmarks: de zeventien hero-modellen op heroniveau en massaniveau (v077-x-landmarks1).
import fs from 'node:fs';
import path from 'node:path';
import { pagina3d } from '../viewer3d.mjs';

export const meta = {
  id: 'landmarks', titel: 'Hero-landmarks', ref: 'v077-x-landmarks1',
  wat: 'De hero-gebouwen van Groningen (Martinitoren, Stadhuis, Hoofdstation en meer) als draaibaar 3D-model, op het heroniveau en het massaniveau van op afstand, met het aantal driehoeken.',
  mist: 'Geen omgeving, geen straat, geen nachtlicht en geen ramen die oplichten, geen overgang tussen de niveaus op afstand. De provincielandmarks staan op een aparte pagina.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  const uit = path.join(ctx.tmp, 'landmarks.json');
  ctx.draai(dir, ctx.runner('landmarks.mjs'), [`--uit=${uit}`]);
  const { items } = JSON.parse(fs.readFileSync(uit, 'utf8'));
  const html = pagina3d({
    titel: 'Hero-landmarks van Groningen', pagina: 'landmarks',
    intro: 'De modellen uit <code>game/js/landmarks/</code>, gebouwd op de voetafdruk uit de kaartdata. Het heroniveau zie je van dichtbij, het massaniveau van verder weg.',
    bronTekst: `branch ${meta.ref} (${ctx.sha(meta.ref)})`,
    items: items.map((it) => ({ naam: it.naam, info: it.maat, gens: it.gens })),
  });
  return { html, items: items.length };
}

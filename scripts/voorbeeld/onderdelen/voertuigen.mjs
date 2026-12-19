// Voertuigen: de catalogusmodellen als draaibaar 3D-model, nieuwste en oudere generatie (v077-x-voertuigen).
import fs from 'node:fs';
import path from 'node:path';
import { pagina3d } from '../viewer3d.mjs';

export const meta = {
  id: 'voertuigen', titel: 'Voertuigen', ref: 'v077-x-voertuigen',
  wat: 'De nieuwe catalogus van eigen voertuigmodellen per echte klasse (personenauto, bestel, taxi, politie, vrachtwagenvormen), draaibaar in 3D, met het aantal driehoeken per generatie.',
  mist: 'Geen verkeersgedrag, geen vlootverdeling per wijk, geen schade of slijtage, geen licht en nacht. Kleuren in dit voorbeeld zijn willekeurig gekozen; in het spel volgen ze de vlootverdeling.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  const uit = path.join(ctx.tmp, 'voertuigen.json');
  ctx.draai(dir, ctx.runner('voertuigen.mjs'), [`--uit=${uit}`]);
  const { items } = JSON.parse(fs.readFileSync(uit, 'utf8'));
  const html = pagina3d({
    titel: 'Voertuigen: eigen modellen per klasse', pagina: 'voertuigen',
    intro: 'Alle modellen uit <code>vehicle_catalog.js</code>, gebouwd door de echte bouwer van het spel. Alle merk- en modelnamen zijn verzonnen. Per model de nieuwste en (waar die er is) de oudere generatie.',
    bronTekst: `branch ${meta.ref} (${ctx.sha(meta.ref)})`,
    items: items.map((it) => ({ naam: it.naam, info: `${it.klasse}${it.jaren ? ', bouwjaren ' + it.jaren : ''}`, gens: it.gens })),
  });
  return { html, tris: items.reduce((n, it) => n + it.gens.reduce((m, g) => m + g.geo.tris, 0), 0), items: items.length };
}

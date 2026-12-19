// Kunstwerken: de top 100 van de provincie als draaibaar 3D-model uit de parametrische bouwers van v077-x-kunst.
import fs from 'node:fs';
import path from 'node:path';
import { pagina3d } from '../viewer3d.mjs';

export const meta = {
  id: 'kunst', titel: 'Kunstwerken', ref: 'v077-x-kunst',
  wat: 'De honderd bekendste kunstwerken in de openbare ruimte van de provincie, gebouwd door de nieuwe bouwbibliotheek (twaalf soorten: staand, ruiter, dier, fontein, abstract, kinetisch en meer), draaibaar, met driehoekenaantallen op drie niveaus.',
  mist: 'Geen plaatsing op de echte plek, geen sokkelomgeving, geen foto\'s van het echte kunstwerk om mee te vergelijken (die staan niet in de repo), geen nachtverlichting of concertlicht. Een beeld van een historisch persoon heeft geen persoonsnaam.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  const uit = path.join(ctx.tmp, 'kunst.json');
  ctx.draai(dir, ctx.runner('kunst.mjs'), [`--uit=${uit}`]);
  const { items } = JSON.parse(fs.readFileSync(uit, 'utf8'));
  const html = pagina3d({
    titel: 'Kunstwerken van de provincie: de top 100', pagina: 'kunst',
    intro: 'Een model per kunstwerk uit <code>game/js/kunst/artworks.js</code>, op de maten uit de bron. De kleuren zijn de materiaalkleuren van de bouwer.',
    bronTekst: `branch ${meta.ref} (${ctx.sha(meta.ref)}), docs/KUNST-ONTWERP.md`,
    items,
  });
  return { html };
}

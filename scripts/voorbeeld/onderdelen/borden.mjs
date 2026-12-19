// Verkeersborden en bewegwijzering: de galerij van v077-g-borden (catalogus, wegwijzers, portaalborden met matrixsignalering en
// gele flitsers, echte borden uit de bouwstap), met het lettertype ingebed en een lettertype-controle in de browser.
import fs from 'node:fs';
import path from 'node:path';
import { wikkel, sectiesVanH2, esc } from '../schil.mjs';
import { STANDAARD_PADEN } from '../bron.mjs';

export const meta = {
  id: 'borden', titel: 'Verkeersborden en bewegwijzering', ref: 'v077-g-borden',
  wat: 'De volledige borden-catalogus volgens het RVV 1990 (ruim 260 borden), wegwijzers per type, portaalborden met matrixsignalering en de gele flitsers, de echte bewegwijzering uit de bouwstap, de letterhoogtes en een controle van het bordenletter.',
  mist: 'Geen borden in de wereld (plaatsing, hoogte, schaduw en verwering), geen beweging van de flitsers, geen nachtverlichting en geen leesbaarheid op rijsnelheid. Wat je ziet zijn SVG-tekeningen, geen 3D-borden.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref, { paden: [...STANDAARD_PADEN, 'docs/bewegwijzering_voorbeelden.json', 'game/fonts/BarlowCondensed-SemiBold.ttf'] });
  ctx.draai(dir, path.join(dir, 'scripts', 'roadsigns_gallery.mjs'));
  const uit = path.join(ctx.tmp, 'borden.json');
  ctx.draai(dir, ctx.runner('borden.mjs'), [`--uit=${uit}`]);
  const d = JSON.parse(fs.readFileSync(uit, 'utf8'));
  let h = fs.readFileSync(path.join(dir, 'docs', 'verkeersborden-galerij.html'), 'utf8');
  const ttf = fs.readFileSync(path.join(dir, 'game', 'fonts', 'BarlowCondensed-SemiBold.ttf')).toString('base64');
  h = h.replace(/url\(\.\.\/game\/fonts\/BarlowCondensed-SemiBold\.ttf\)/, `url(data:font/ttf;base64,${ttf}) format('truetype')`);
  h = sectiesVanH2(h);
  const rijen = d.woorden.map((x) => `<tr data-w="${esc(x.w)}" data-e="${x.px100}"><td>${esc(x.w)}</td><td>${x.px100.toFixed(1)}</td><td class="vb-m">...</td><td class="vb-v">...</td></tr>`).join('');
  const controle = `<section class="vb-item" data-naam="Lettertype-controle"><h2>Lettertype-controle</h2>
<p>Het bordenletter is ${esc(d.familie)} (gewicht ${esc(String(d.gewicht))}, vrije licentie). De pure laag van het spel meet de breedte van een bordtekst uit de TTF zelf; de pagina meet hetzelfde woord op 100 px met het ingebedde lettertype in je browser. Een afwijking boven 1,5 procent zou betekenen dat de borden anders breken dan het spel denkt.</p>
<p>Controle van de branch (<code>roadsigns_font.mjs --check</code>): <b>${d.check.ok ? 'geslaagd' : 'MISLUKT'}</b> (${esc(d.check.tekst)}).</p>
<table style="border-collapse:collapse"><tr><th align="left">Woord</th><th align="left">Spel (px op 100)</th><th align="left">Browser</th><th align="left">Verschil</th></tr>${rijen}</table><p id="vb-lettertype-uitslag"></p>
<script>(function(){var f="600 100px '${d.familie}'";var rows=[].slice.call(document.querySelectorAll('tr[data-w]'));
function meet(){var c=document.createElement('canvas').getContext('2d');c.font=f;var slecht=0;rows.forEach(function(r){var w=c.measureText(r.dataset.w).width,e=+r.dataset.e,v=(w-e)/e*100;r.querySelector('.vb-m').textContent=w.toFixed(1);r.querySelector('.vb-v').textContent=(v>=0?'+':'')+v.toFixed(2).replace('.',',')+' %';if(Math.abs(v)>1.5)slecht++});
document.getElementById('vb-lettertype-uitslag').textContent=slecht?slecht+' van '+rows.length+' woorden wijken meer dan 1,5 procent af'+(slecht===rows.length?' (het lettertype is waarschijnlijk niet geladen).':' (kijk of het woord een spatie of cijfers bevat: de pure laag telt de spatiebreedte anders dan de browser).'):':'Alle woorden binnen 1,5 procent: het lettertype past bij het spel.'}
if(document.fonts&&document.fonts.load)document.fonts.load(f).then(meet,meet);else meet()})();</script></section>`;
  h = h.replace('</body>', controle + '</body>');
  const html = wikkel(h, { titel: 'Verkeersborden en bewegwijzering', pagina: 'borden', item: 'section.vb-item', naam: 'h2', bron: `branch ${meta.ref} (${ctx.sha(meta.ref)}), docs/BEWEGWIJZERING.md` });
  return { html };
}

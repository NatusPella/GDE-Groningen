// Kaart: de nieuwe minimalistische kaart (v077-k-kaart) op vijf zoomniveaus en vijf plekken met mist, plus de eigen galerij van die branch.
import fs from 'node:fs';
import path from 'node:path';
import { wikkel, sectiesVanH2, esc } from '../schil.mjs';

export const meta = {
  id: 'kaart', titel: 'Kaart', ref: 'v077-k-kaart',
  wat: 'De nieuwe minimalistische kaart: vijf zoomniveaus, mist (fog of war) en veertien activiteitentypen met eigen vorm en kleur, getekend op vijf vaste plekken (binnenstad, Paddepoel, een dorp, platteland en de ring). Dit zijn de echte kaartmodules, uitgevoerd in Node en omgezet naar SVG.',
  mist: 'Geen wegen, water of gebouwen als achtergrond (alleen de provinciegrens, de namen en de pictogrammen die het kaartmodel kiest), geen beweging of zoomovergang, geen live buslocaties, en de activiteiten zijn de vaste menuplekken als stand-in voor de echte missies.',
};

export async function bouw(ctx) {
  const dir = ctx.pak(meta.ref);
  const uit = path.join(ctx.tmp, 'kaart.json');
  ctx.draai(dir, ctx.runner('kaart.mjs'), [`--uit=${uit}`]);
  const d = JSON.parse(fs.readFileSync(uit, 'utf8'));
  ctx.draai(dir, path.join(dir, 'scripts', 'kaart_galerij.mjs'));
  const orig = fs.readFileSync(path.join(dir, 'docs', 'kaart-galerij.html'), 'utf8');
  const plekken = [...d.plekken, { id: 'binnenstad-open', naam: 'Binnenstad, zonder mist (ter vergelijking)' }];
  const blok = plekken.map((p) => {
    const sch = d.schermen.filter((s) => s.plekId === p.id);
    return `<section class="vb-item" data-naam="Kaartbeeld: ${esc(p.naam)}"><h2>Kaartbeeld: ${esc(p.naam)}</h2><div class="vb-rij">${sch.map((s) => `<figure>${s.svg}<figcaption>${esc(d.niveaus.find((n) => n.id === s.zid)?.naam || s.zid)} (zoom ${s.zoom}), ${s.n} elementen</figcaption></figure>`).join('')}</div></section>`;
  }).join('\n');
  const legenda = `<section class="vb-item" data-naam="De veertien activiteitentypen"><h2>De veertien activiteitentypen</h2><div class="vb-rij">${d.legenda.map((l) => `<figure class="vb-leg">${l.svg}<figcaption>${esc(l.label)}<br><small>${esc(l.fam)}</small></figcaption></figure>`).join('')}</div></section>`;
  const eigen = `<style>.vb-rij{display:flex;gap:14px;flex-wrap:wrap}.vb-rij figure{margin:0;width:min(100%,480px)}.vb-kaart{width:100%;height:auto;display:block;border-radius:6px}.vb-groot .vb-rij figure{width:100%}.vb-leg{width:110px!important;text-align:center}.vb-bedien{margin:12px 0}.vb-bedien label{font-size:14px}</style>
<div class="vb-bedien"><label><input type="checkbox" id="vb-groot"> Groot weergeven (volle breedte)</label></div>
<script>document.getElementById('vb-groot').onchange=function(e){document.body.classList.toggle('vb-groot',e.target.checked)}</script>
<h1 style="font-size:20px">Kaartbeelden met de echte modules</h1>
<p>Per plek vijf niveaus (provincie, regio, stad, wijk, straat). Geel is de speler; boven de mist staan alleen de plekken die de speler al heeft gezien (een rit richting het centrum en een uitkijkpunt). De kleuren en vormen per soort staan in de legenda.</p>
${legenda}
${blok}`;
  let h = sectiesVanH2(orig.replace('Kaartgalerij (playtest 19-12)', 'Kaartgalerij van de branch (tabellen, voor en na, mist)'));
  h = h.replace(/(<h1[^>]*>[\s\S]*?<\/h1>[\s\S]*?<\/p>)/, (m) => m + eigen);
  const html = wikkel(h, { titel: 'Kaart: zoomniveaus, mist en activiteitentypen', pagina: 'kaart', item: 'section.vb-item', naam: 'h2', bron: `branch ${meta.ref} (${ctx.sha(meta.ref)}), docs/KAART-ONTWERP.md` });
  return { html };
}

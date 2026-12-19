// De index van het voorbeeldpakket: overzicht van de onderdelen, de eerlijke regel, links naar beelden uit de Electron-rondes en
// één knop die alle feedback uit de eigen localStorage-sleutel verzamelt en kopieert.
import fs from 'node:fs';
import path from 'node:path';
import { SCHIL_CSS, FEEDBACK_SLEUTEL, EERLIJK, esc } from './schil.mjs';
import { git } from './bron.mjs';

// Beelden uit de Electron-rondes: de pagina's blijven waar ze staan, we linken er alleen naartoe (het zijn grote bestanden).
export function beeldenPaden(uitMap = path.resolve('docs', 'voorbeeld')) {
  const uit = [];
  try {
    const gemeen = path.resolve(git(['rev-parse', '--path-format=absolute', '--git-common-dir']), '..');
    const kand = [];
    const wt = path.join(gemeen, '.claude', 'worktrees');
    if (fs.existsSync(wt)) for (const d of fs.readdirSync(wt)) kand.push(path.join(wt, d));
    const zus = path.resolve(gemeen, '..');
    if (fs.existsSync(zus)) for (const d of fs.readdirSync(zus)) if (/^v077-e-ronde/.test(d)) kand.push(path.join(zus, d));
    for (const k of kand) {
      const scr = path.join(k, '.scr');
      if (!fs.existsSync(scr)) continue;
      for (const r of fs.readdirSync(scr)) {
        const f = path.join(scr, r, 'beelden.html');
        if (fs.existsSync(f)) uit.push({ naam: `${path.basename(k)} / ${r}`, href: path.relative(uitMap, f).split(path.sep).join('/') });
      }
    }
  } catch { /* geen beelden gevonden: de sectie blijft leeg */ }
  return uit.sort((a, b) => a.naam.localeCompare(b.naam));
}

const KLEDING = { id: 'kleding3d', titel: 'Kleding in 3D', wat: 'De 3D-kleding wordt door een andere agent gebouwd (v077-x-kleding3d) en staat op een eigen pagina.', mist: 'Hier staat alleen een verwijzing; de pagina is docs/kleding-3d.html zodra die er is.', href: '../kleding-3d.html' };

export function indexHtml(lijst, { beelden = beeldenPaden() } = {}) {
  const kaart = (o) => o.fout
    ? `<article class="vb-k vb-mis"><h2>${esc(o.titel)}</h2><p>${esc(o.wat)}</p><p><b>Niet gebouwd:</b> ${esc(o.fout)}</p></article>`
    : `<article class="vb-k"><h2><a href="${esc(o.bestand)}">${esc(o.titel)}</a></h2><p>${esc(o.wat)}</p><p class="vb-s"><b>Zit er niet in:</b> ${esc(o.mist)}</p><p class="vb-s">Bron: ${(o.bronnen || []).map((b) => `<code>${esc(b.ref)}</code> (${esc(b.sha)})`).join(', ')} &middot; ${o.kb} kB</p><p><a class="vb-knop" href="${esc(o.bestand)}">Open ${esc(o.titel.toLowerCase())}</a></p></article>`;
  const kl = `<article class="vb-k"><h2>${esc(KLEDING.titel)}</h2><p>${esc(KLEDING.wat)}</p><p class="vb-s"><b>Zit er niet in:</b> ${esc(KLEDING.mist)}</p><p><a class="vb-knop" href="${KLEDING.href}">Open kleding-3d.html</a></p></article>`;
  const css = `${SCHIL_CSS}
body{margin:0;background:var(--ds-c-papier);color:var(--ds-c-inkt);font:15px/1.5 Arial,sans-serif}
main{max-width:1100px;margin:0 auto;padding:12px}
h1{font:400 40px/1.1 'Bebas Neue','Arial Narrow',Arial,sans-serif;letter-spacing:.02em;margin:12px 0}
.vb-raster{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.vb-k{background:var(--ds-c-wit);border:1px solid var(--ds-c-inkt);border-left:6px solid var(--ds-c-bord);border-radius:var(--ds-r);padding:8px 14px}
.vb-k h2{font-size:18px;margin:4px 0}.vb-s{font-size:13px;color:var(--ds-c-inkt-zacht);margin:4px 0}.vb-mis{border-left-color:var(--ds-c-rood);background:var(--ds-c-rood-vlak)}
a.vb-knop{display:inline-block;text-decoration:none}
#vb-alles{width:100%;min-height:160px;font:13px ui-monospace,Consolas,monospace;border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:8px;box-sizing:border-box}
ul.vb-lijst{padding-left:20px}`;
  const js = `(function(){var K=${JSON.stringify(FEEDBACK_SLEUTEL)},LAB={goed:'Goed',aanpassen:'Aanpassen',weg:'Weg'};
function laad(){try{return JSON.parse(localStorage.getItem(K)||'{}')}catch(e){return {}}}
function tekst(){var d=laad(),r=[];Object.keys(d).sort().forEach(function(p){Object.keys(d[p]).sort().forEach(function(n){var e=d[p][n];if(e&&(e.keuze||e.tekst))r.push(p+' | '+n+' | '+(LAB[e.keuze]||'geen keuze')+(e.tekst?' | '+e.tekst:''))})});return r.join('\\n')}
var ta=document.getElementById('vb-alles'),kn=document.getElementById('vb-alle-knop'),tl=document.getElementById('vb-telling');
function toon(){var t=tekst();ta.value=t;tl.textContent=t?t.split('\\n').length+' regels feedback':'Nog geen feedback gegeven.'}
document.getElementById('vb-toon').onclick=toon;
kn.onclick=function(){toon();var t=ta.value,o=kn.textContent,klaar=function(){kn.textContent=t?'Gekopieerd':'Nog geen feedback';setTimeout(function(){kn.textContent=o},1800)};
 var val=function(){ta.select();try{document.execCommand('copy')}catch(e){}klaar()};
 if(t&&navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(klaar,val);else if(t)val();else klaar()};
toon()})();`;
  return `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voorbeelden van het nieuwe werk</title><style>${css}</style></head><body>
<div class="vb-balk"><b>GDE Groningen: voorbeelden van het nieuwe werk</b></div>
<p class="vb-eerlijk">${esc(EERLIJK)}</p>
<main>
<h1>Kijk mee en geef feedback</h1>
<p>Elke pagina hieronder is zelfstandig: dubbelklik een bestand om het in je browser te openen, zonder de repo of een build. Bij elk onderdeel kies je <b>Goed</b>, <b>Aanpassen</b> of <b>Weg</b> en schrijf je desgewenst een opmerking. Je feedback blijft in je eigen browser (alleen onder de sleutel <code>${FEEDBACK_SLEUTEL}</code>). De 3D-pagina's laden three.js van een CDN en hebben dus internet nodig; gebruik Chrome of Edge, zodat de feedback tussen de pagina's gedeeld wordt.</p>
<div class="vb-raster">
${lijst.map(kaart).join('\n')}
${kl}
</div>
<h2>Beelden uit de Electron-ronde</h2>
<p>Dit zijn schermafdrukken uit het echte spel van eerdere rondes. Ze staan op deze computer en zijn groot, daarom linken we alleen. Ze staan niet in dit pakket.</p>
${beelden.length ? `<ul class="vb-lijst">${beelden.map((b) => `<li><a href="${esc(b.href)}">${esc(b.naam)}</a></li>`).join('')}</ul>` : '<p><i>Geen beeldpagina\'s gevonden op deze computer.</i></p>'}
<h2>Alle feedback</h2>
<p>Verzamelt alles wat je op alle pagina's hebt gegeven, als platte tekst: pagina, onderdeel, keuze en opmerking.</p>
<p><button type="button" class="vb-knop" id="vb-alle-knop">Alle feedback kopieren</button> <button type="button" class="vb-knop" id="vb-toon">Vernieuwen</button> <span id="vb-telling"></span></p>
<textarea id="vb-alles" readonly aria-label="Alle feedback als tekst"></textarea>
</main>
<script>${js}</script>
</body></html>
`;
}

// Gedeelde schil van het voorbeeldpakket (docs/voorbeeld/): DS3-tokens als gewone CSS, het feedbackscript (Goed / Aanpassen / Weg
// per onderdeel, één kopieerknop) en de eerlijke regel dat dit een voorbeeld is. Alleen tekst, geen netwerk.
// De feedback staat in localStorage onder één eigen sleutel; spelsleutels worden nooit gelezen.

export const FEEDBACK_SLEUTEL = 'gde-voorbeeld-feedback';
export const EERLIJK = 'Dit is een voorbeeld, niet het echte spel: licht, afstand en beweging beoordelen we in Electron.';

export const TOKENS_CSS = `:root{--ds-c-papier:#f5efe0;--ds-c-papier-2:#ebe2cb;--ds-c-wit:#fff;--ds-c-inkt:#1d1b17;--ds-c-inkt-zacht:#4d483c;--ds-c-bord:#0e6b3c;--ds-c-geel:#f9c80e;--ds-c-geel-hover:#ffd633;--ds-c-rood:#b3261e;--ds-c-rood-vlak:#fbe1dc;--ds-c-groen-vlak:#dcefdc;--ds-c-amber-vlak:#fdebc8;--ds-r:10px;--ds-lijn:1px;--ds-lijn-dik:2px}`;

export const SCHIL_CSS = `${TOKENS_CSS}
.vb-balk,.vb-balk *{box-sizing:border-box}
.vb-balk{font:15px/1.4 Arial,sans-serif;background:var(--ds-c-bord);color:var(--ds-c-wit);padding:10px 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:50}
.vb-balk a{color:var(--ds-c-wit)}.vb-balk b{font-size:17px}
.vb-eerlijk{font:14px/1.4 Arial,sans-serif;background:var(--ds-c-amber-vlak);color:var(--ds-c-inkt);border-left:6px solid #a15c00;padding:8px 16px;margin:0}
.vb-knop{font:700 14px Arial,sans-serif;background:var(--ds-c-geel);color:var(--ds-c-inkt);border:2px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:6px 14px;cursor:pointer;min-height:36px}
.vb-knop:hover{background:var(--ds-c-geel-hover)}.vb-knop:focus-visible,.vb-fb button:focus-visible,.vb-fb textarea:focus-visible{outline:2px solid var(--ds-c-inkt);outline-offset:2px}
.vb-fb{font:13px/1.3 Arial,sans-serif;color:var(--ds-c-inkt);background:var(--ds-c-papier);border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:6px 8px;margin:6px 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center;max-width:100%}
.vb-fb button{font:700 13px Arial,sans-serif;background:var(--ds-c-wit);color:var(--ds-c-inkt);border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:4px 10px;cursor:pointer;min-height:30px}
.vb-fb button[aria-pressed=true][data-k=goed]{background:var(--ds-c-groen-vlak);border-width:2px}
.vb-fb button[aria-pressed=true][data-k=aanpassen]{background:var(--ds-c-amber-vlak);border-width:2px}
.vb-fb button[aria-pressed=true][data-k=weg]{background:var(--ds-c-rood-vlak);border-width:2px}
.vb-fb textarea{flex:1 1 200px;min-width:140px;font:13px Arial,sans-serif;min-height:30px;height:30px;resize:vertical;border:1px solid var(--ds-c-inkt);border-radius:6px;padding:4px 6px}
.vb-uitleg{font:14px/1.5 Arial,sans-serif;background:var(--ds-c-wit);color:var(--ds-c-inkt);border:1px solid var(--ds-c-inkt);border-radius:var(--ds-r);padding:10px 16px;margin:12px auto;max-width:1100px}
.vb-uitleg h2{font-size:17px;margin:0 0 4px}.vb-uitleg p{margin:4px 0}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

// Het script dat in elke pagina komt. cfg = { pagina, item, naam } : item is een CSS-selector voor de dingen waar feedback bij hoort,
// naam een selector binnen het item voor de naam (anders de eerste kop of data-naam).
export function feedbackScript(cfg) {
  return `(function(){
var CFG=${JSON.stringify(cfg)},K=${JSON.stringify(FEEDBACK_SLEUTEL)};
function laad(){try{return JSON.parse(localStorage.getItem(K)||'{}')}catch(e){return {}}}
function bewaar(d){try{localStorage.setItem(K,JSON.stringify(d))}catch(e){}}
var tekstVan=function(el){return (el.textContent||'').replace(/\\s+/g,' ').trim()};
function naamVan(el,i){var n=el.getAttribute('data-naam');if(n)return n;var s=CFG.naam&&el.querySelector(CFG.naam);if(!s)s=el.querySelector('h1,h2,h3,h4,.id,b');return s?tekstVan(s).slice(0,80):'onderdeel '+(i+1)}
var LAB={goed:'Goed',aanpassen:'Aanpassen',weg:'Weg'};
function platteTekst(d){var r=[];var p=d[CFG.pagina]||{};Object.keys(p).forEach(function(n){var e=p[n];if(e&&(e.keuze||e.tekst))r.push(CFG.pagina+' | '+n+' | '+(LAB[e.keuze]||'geen keuze')+(e.tekst?' | '+e.tekst:''))});return r.join('\\n')}
function kopieer(t,knop){var klaar=function(){var o=knop.textContent;knop.textContent=t?'Gekopieerd':'Nog geen feedback';setTimeout(function(){knop.textContent=o},1800)};
 var val=function(){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove();klaar()};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(klaar,val);else val()}
var items=[].slice.call(document.querySelectorAll(CFG.item));
items.forEach(function(el,i){var naam=naamVan(el,i),d=laad();d[CFG.pagina]=d[CFG.pagina]||{};var e=d[CFG.pagina][naam]||{};
 var b=document.createElement('div');b.className='vb-fb';b.setAttribute('role','group');b.setAttribute('aria-label','Feedback op '+naam);
 var kn={};['goed','aanpassen','weg'].forEach(function(k){var x=document.createElement('button');x.type='button';x.textContent=LAB[k];x.setAttribute('data-k',k);x.setAttribute('aria-pressed',e.keuze===k?'true':'false');
  x.onclick=function(){var dd=laad();dd[CFG.pagina]=dd[CFG.pagina]||{};var ee=dd[CFG.pagina][naam]||{};ee.keuze=ee.keuze===k?'':k;dd[CFG.pagina][naam]=ee;bewaar(dd);Object.keys(kn).forEach(function(q){kn[q].setAttribute('aria-pressed',ee.keuze===q?'true':'false')})};kn[k]=x;b.appendChild(x)});
 var t=document.createElement('textarea');t.placeholder='Opmerking (optioneel)';t.value=e.tekst||'';t.setAttribute('aria-label','Opmerking bij '+naam);
 t.oninput=function(){var dd=laad();dd[CFG.pagina]=dd[CFG.pagina]||{};var ee=dd[CFG.pagina][naam]||{};ee.tekst=t.value;dd[CFG.pagina][naam]=ee;bewaar(dd)};b.appendChild(t);
 el.appendChild(b)});
var kb=document.getElementById('vb-kopieer');if(kb)kb.onclick=function(){kopieer(platteTekst(laad()),kb)};
})();`;
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Balk bovenaan een onderdeelpagina
export function balk(titel) {
  return `<div class="vb-balk"><a href="index.html">&larr; Overzicht</a><b>${esc(titel)}</b><button type="button" class="vb-knop" id="vb-kopieer">Kopieer mijn feedback</button></div><p class="vb-eerlijk">${esc(EERLIJK)} Per onderdeel kies je Goed, Aanpassen of Weg, met een opmerking. Alles blijft in je eigen browser tot je op de knop drukt.</p>`;
}

// Zet een bestaande, zelfstandige galerijpagina in de schil: balk erin, feedbackscript erachter, links naar de repo vervangen.
export function wikkel(html, { titel, pagina, item, naam, bron }) {
  let h = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(titel)}</title>`).replace(/<a href="[^"]*\.md">([^<]*)<\/a>/g, '$1');
  if (!/<body/.test(h)) { h = h.replace(/(<\/style>)(?![\s\S]*<\/style>)/, '$1<body>'); h = h.replace(/<\/html>\s*$/, '</body></html>'); if (!/<\/body>/.test(h)) h += '</body>'; }
  const kop = `<style>${SCHIL_CSS}</style>`;
  h = h.includes('</head>') ? h.replace('</head>', kop + '</head>') : kop + h;
  const uitleg = `<div class="vb-uitleg"><h2>${esc(titel)}</h2><p>Bron: ${esc(bron)}.</p></div>`;
  h = h.replace(/<body[^>]*>/, (m) => m + balk(titel) + uitleg);
  const sc = `<script>${feedbackScript({ pagina, item, naam })}</script>`;
  h = h.includes('</body>') ? h.replace('</body>', sc + '</body>') : h + sc;
  return h;
}

// Wikkelt elk deel van een pagina dat met een <h2> begint (tot de volgende <h2> of het einde van de body) in
// <section class="vb-item" data-naam="...">, zodat bij elk deel feedbackknoppen komen.
export function sectiesVanH2(html) {
  const i0 = html.indexOf('<h2'), i1 = html.lastIndexOf('</body>');
  if (i0 < 0) return html;
  const eind = i1 < 0 ? html.length : i1;
  const delen = html.slice(i0, eind).split(/(?=<h2[ >])/);
  const uit = delen.map((d) => {
    const m = d.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
    const naam = m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : 'onderdeel';
    return `<section class="vb-item" data-naam="${esc(naam)}">${d}</section>`;
  }).join('\n');
  return html.slice(0, i0) + uit + html.slice(eind);
}

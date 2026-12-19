// Gedeelde HTML-onderdelen van de Mapillary-rapporten: zelfstandige pagina (geen externe bronnen, geen foto's) met feedbackknoppen.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = `body{font:14px/1.45 system-ui,sans-serif;margin:1.2rem auto;max-width:1100px;padding:0 1rem;color:#222;background:#fff}
h1{font-size:1.5rem}h2{margin-top:2rem;border-bottom:2px solid #ddd}h3{margin:1.2rem 0 .3rem}
table{border-collapse:collapse;margin:.5rem 0}td,th{border:1px solid #ccc;padding:3px 8px;text-align:right}th{background:#f0f0f0}td:first-child,th:first-child{text-align:left}
.kaartjes{display:flex;flex-wrap:wrap;gap:10px}.kaart{font-size:12px;width:190px}.fb{margin:.3rem 0}.fb button{margin-right:4px;padding:2px 8px;cursor:pointer}
.fb button.aan{background:#2c7;color:#fff}.fb button.aan[data-w=Aanpassen]{background:#e90}.fb button.aan[data-w=Weg]{background:#c33}
.fb input{width:60%;max-width:420px}.slecht{color:#a00}.goed{color:#070}.noot{color:#666;font-size:12px}
#kopieer{position:sticky;bottom:0;background:#fffbe0;padding:8px;border-top:2px solid #cc9}`;

// Feedbackregel: knoppen Goed/Aanpassen/Weg + tekstveld voor een onderwerp `id` met titel `titel`
export function feedback(id, titel) {
  return `<div class="fb" data-id="${esc(id)}" data-titel="${esc(titel)}"><button data-w="Goed">Goed</button><button data-w="Aanpassen">Aanpassen</button><button data-w="Weg">Weg</button> <input placeholder="Opmerking" aria-label="Opmerking bij ${esc(titel)}"></div>`;
}

const SCRIPT = `document.addEventListener('click',function(e){var b=e.target;if(b.tagName==='BUTTON'&&b.parentNode.classList.contains('fb')){var on=b.classList.contains('aan');[].forEach.call(b.parentNode.querySelectorAll('button'),function(x){x.classList.remove('aan')});if(!on)b.classList.add('aan');}
if(b.id==='kopieerknop'){var r=[];[].forEach.call(document.querySelectorAll('.fb'),function(f){var a=f.querySelector('button.aan'),t=f.querySelector('input').value.trim();if(a||t)r.push('- '+f.dataset.titel+' ['+f.dataset.id+']: '+(a?a.dataset.w:'-')+(t?' | '+t:''));});
var tekst='Feedback '+document.title+'\\n'+(r.length?r.join('\\n'):'(niets ingevuld)');var ta=document.getElementById('uitvoer');ta.value=tekst;ta.style.display='block';ta.select();try{navigator.clipboard.writeText(tekst)}catch(x){try{document.execCommand('copy')}catch(y){}}}});`;

export function pagina({ titel, body, bron }) {
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>${esc(titel)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style></head><body><h1>${esc(titel)}</h1>${body}<p class="noot">Bron: ${esc(bron)}. Geen foto's in dit rapport.</p><div id="kopieer"><button id="kopieerknop">Kopieer mijn feedback</button><textarea id="uitvoer" rows="8" style="display:none;width:100%"></textarea></div><script>${SCRIPT}</script></body></html>`;
}
export { esc };

// Maakt docs/karaktermaker-voorbeeld.html: de schermen van de karaktermaker als statische mock-ups met de gegevens uit de catalogus
// (uiterlijk.js), zonder foto's, met per scherm de knoppen Goed, Aanpassen en Weg en een knop "Kopieer mijn feedback".
//   node scripts/karaktermaker_voorbeeld.mjs
import fs from 'node:fs';
import * as U from '../game/js/uiterlijk.js';
const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const figuur = (u, naam) => {
  const huid = hex(U.HUID_BY_ID[u.huid].hex), haar = (U.HAARKLEUREN.find((k) => k.id === u.haarkleur) || {}).hex;
  const hh = haar != null ? hex(haar) : '#4a3320';
  const breed = { smal: 38, gemiddeld: 46, breed: 56 }[u.bouw], hoogte = 150 + u.lengte * 4;
  return `<figure class="fig"><svg viewBox="0 0 120 200" role="img" aria-label="${esc(naam)}: ${esc(u.haarstijl)}, ${esc(u.huid)}"><rect x="${60 - breed / 2}" y="${200 - hoogte + 40}" width="${breed}" height="${hoogte - 50}" rx="8" fill="#3f6ea8"/><circle cx="60" cy="${200 - hoogte + 24}" r="20" fill="${huid}"/><path d="M40 ${200 - hoogte + 22} q20 -${u.haarstijl === 'bald' ? 4 : 26} 40 0 z" fill="${hh}"/>${u.gezicht !== 'geen' ? `<path d="M48 ${200 - hoogte + 34} q12 8 24 0" stroke="${hh}" stroke-width="4" fill="none"/>` : ''}</svg><figcaption>${esc(naam)}</figcaption></figure>`;
};
const rij = (label, waarde) => `<div class="rij"><span>${esc(label)}</span><b>&lsaquo; ${esc(waarde)} &rsaquo;</b></div>`;
const opt = (v) => (U.opties(v).find((o) => o.id === U.defaultUiterlijk('tammo')[v]) || {}).label || '';
const swatches = (lijst) => `<div class="sw">${lijst.map((o) => `<i title="${esc(o.label)}" style="background:${o.hex != null ? hex(o.hex) : '#8a6a44'}"></i>`).join('')}</div>`;
const scherm = (id, titel, uitleg, inhoud) => `<section class="sc" id="${id}" data-scherm="${esc(titel)}"><h2>${esc(titel)}</h2><p>${esc(uitleg)}</p>${inhoud}
<div class="fb"><button data-v="Goed">Goed</button><button data-v="Aanpassen">Aanpassen</button><button data-v="Weg">Weg</button><input type="text" placeholder="Wat moet er anders?" aria-label="Opmerking bij ${esc(titel)}"></div></section>`;
const tammo = U.defaultUiterlijk('tammo'), tessa = U.defaultUiterlijk('anita');
const begin = scherm('begin', 'Het begin van het spel', 'Nieuw spel, na de moeilijkheid en vóór de opening. Toets en controller, geen muis nodig. Overslaan is het standaarduiterlijk.',
  `<div class="duo">${figuur(tammo, 'Tammo')}${figuur(tessa, 'Tessa')}</div>${U.VELDEN.filter((v) => U.opties(v).length > 1).map((v) => rij(U.VELD_LABEL[v], opt(v))).join('')}
  <h3>Huidskleur</h3>${swatches(U.HUID)}<h3>Haarkleur</h3>${swatches(U.HAARKLEUREN)}<h3>Haarstijlen</h3><p>${U.HAARSTIJLEN.map((s) => esc(s.label)).join(', ')}</p>
  <p class="kn"><span>Willekeurig</span><span>Standaard</span><span>Overslaan</span><span class="p">Klaar</span></p>`);
const kast = scherm('kast', 'De kast thuis', 'Alleen wat je hebt: kleding, haar (stijl en kleur) en kleuren die je bezit. Bouw en gezicht zijn vast. Acht plekken voor Mijn outfits, wisselen met toets 6.',
  `<div class="duo">${figuur({ ...tammo, haarstijl: 'bun' }, 'Tammo')}</div><div class="rij"><span>Haarstijl</span><b>&lsaquo; Knotje &rsaquo;</b></div><div class="rij"><span>Jurk (Zomerjurk, mint)</span><b>Aan</b></div><div class="rij"><span>Mijn outfits</span><b>1 2 3 4 5 6 7 8</b></div>`);
const winkel = scherm('winkel', 'Het pashokje', 'Je past alles uit het aanbod, ook wat je niet hebt. Prijs per stuk en voor de hele look. Kopen of Terug.',
  `<div class="duo">${figuur(tessa, 'Tessa')}</div><div class="rij"><span>Colbert, marine</span><b>€ 60</b></div><div class="rij"><span>Pantalon, zwart</span><b>€ 48</b></div><div class="rij"><span>Hele look</span><b>€ 108</b></div><p class="kn"><span class="p">Kopen</span><span>Terug</span></p>`);
const samen = scherm('samen', 'Samen spelen', 'In de wachtkamer en op de naamkaart zie je elkaars uiterlijk. Een korte code (16 tekens) naast de kledingcode; een oude versie toont de standaardlook.',
  `<div class="duo">${figuur({ ...tammo, huid: 'koffie', haarstijl: 'braid' }, 'Speler 1')}${figuur({ ...tessa, huid: 'porselein', gezicht: 'volbaard', haarstijl: 'bald' }, 'Speler 2')}${figuur({ ...tessa, huid: 'olijf', lengte: -2 }, 'Speler 3')}</div><p>Codes: <code>${U.encodeUiterlijk(U.randomUiterlijk(1, 'tammo'), 'tammo')}</code></p>`);
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Karaktermaker: voorbeeld</title>
<style>body{font:17px/1.4 system-ui,sans-serif;margin:0;background:#f4efe3;color:#1d1a16}main{max-width:900px;margin:0 auto;padding:16px}h1{font-size:30px}.sc{background:#fff;border:3px solid #1d1a16;border-radius:10px;padding:14px;margin:16px 0}
.duo{display:flex;gap:12px;justify-content:center}.fig{margin:0;text-align:center}.fig svg{height:200px}.rij{display:flex;justify-content:space-between;border:2px solid #1d1a16;border-radius:8px;padding:8px 12px;margin:5px 0}
.sw{display:flex;flex-wrap:wrap;gap:6px}.sw i{width:26px;height:26px;border:2px solid #1d1a16;border-radius:50%;display:inline-block}.kn span{display:inline-block;border:2px solid #1d1a16;border-radius:8px;padding:6px 12px;margin:4px 6px 0 0}.kn .p{background:#1d1a16;color:#fff}
.fb{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.fb button,#kopieer{font:inherit;border:2px solid #1d1a16;border-radius:8px;padding:6px 14px;background:#fff;cursor:pointer}.fb button[aria-pressed=true]{background:#1d1a16;color:#fff}.fb input{flex:1;min-width:200px;font:inherit;padding:6px;border:2px solid #1d1a16;border-radius:8px}
button:focus-visible,input:focus-visible{outline:4px solid #2f6fb0;outline-offset:2px}</style></head><body><main><h1>Karaktermaker: voorbeeld</h1>
<p>Statische mock-ups met de gegevens uit het spel (geen foto's). Geef per scherm Goed, Aanpassen of Weg, schrijf wat er anders moet en kopieer je feedback onderaan.</p>
${begin}${kast}${winkel}${samen}
<p><button id="kopieer">Kopieer mijn feedback</button> <span id="melding" role="status"></span></p></main>
<script>
document.querySelectorAll('.fb button').forEach(b=>b.addEventListener('click',()=>{b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');}));
document.getElementById('kopieer').addEventListener('click',async()=>{const t=[...document.querySelectorAll('.sc')].map(s=>{const v=s.querySelector('button[aria-pressed=true]');return s.dataset.scherm+': '+(v?v.dataset.v:'geen keuze')+(s.querySelector('input').value?' - '+s.querySelector('input').value:'');}).join('\\n');
try{await navigator.clipboard.writeText(t);document.getElementById('melding').textContent='Gekopieerd';}catch(e){document.getElementById('melding').textContent='Kopieer zelf:\\n'+t;}});
</script></body></html>`;
fs.writeFileSync(new URL('../docs/karaktermaker-voorbeeld.html', import.meta.url), html);
console.log('docs/karaktermaker-voorbeeld.html geschreven (' + html.length + ' tekens)');

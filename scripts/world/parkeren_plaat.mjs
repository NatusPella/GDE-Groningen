// Maakt docs/parkeren-paddepoel.html: een zelfstandige plaat (geen verzoeken, geen afbeeldingen) van Paddepoel met alle plekken van het spel,
// de bezetting op een kiesbare tijd, de afwijking per auto en feedbackknoppen. Schrijft ook de tabel voor docs/ECHTE-DATA-PARKEREN.md naar stdout met --tabel.
//   node scripts/world/parkeren_plaat.mjs [--tabel]
import '../node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, p))).toString('utf8'));
const D = await import('../../game/js/parkeerdata.js');
const P = await import('../../game/js/parkedcars.js');
const V = await import('../../game/js/vehicle.js');
const B = await import('../../game/js/parkeerbezetting.js');
const { SpatialGrid } = await import('../../game/js/spatialgrid.js');
D.initParkeerdata(lees('game/data/parkeren_groningen.json.gz'), lees('game/data/parkeren_osm.json.gz'));
const PB = [-2665.5, -2167.6, -669.9, 162.3];
const w = { map: { roadGrid: new SpatialGrid(64), hasRoads: () => true, roadsNear: () => [], buildingsNear: () => [], treesNear: () => [], isOnBridge: () => false, bounds: [-9e3, -9e3, 9e3, 9e3], neighbourhoodPoints: [], meta: {}, reservedAt: () => false, nearestRoadPoint: () => null }, vehicles: [], time: 100, calendar: { day: 100 }, dayNight: { hour: 12 }, player: { x: 0, y: 0, id: 1 } };
const KL = B.KLASSEN, GR = D.GROEPEN;
const rows = [];
for (let gx = Math.floor(PB[0] / 64); gx <= Math.floor(PB[2] / 64); gx++) for (let gy = Math.floor(PB[1] / 64); gy <= Math.floor(PB[3] / 64); gy++) {
  for (const s of P.celSlots(w, gx, gy)) {
    if (!s.real && s.groep !== 'oprit') continue;
    const m = s.model;
    rows.push([+s.x.toFixed(2), +s.y.toFixed(2), +s.angle.toFixed(3), m.len, m.wid, s.pid, KL.indexOf(s.klasse), GR.indexOf(s.groep), s.imp ? +(s.imp[0] * 57.2958).toFixed(1) : 0, s.imp && s.imp[3] ? 1 : 0, V.MODELS.indexOf(m) < 0 ? 0 : V.MODELS.indexOf(m)]);
  }
}
const kleuren = V.MODELS.map((m) => m.color);
let bez = fs.readFileSync(path.join(root, 'game/js/parkeerbezetting.js'), 'utf8').replace(/^export /gm, '');
const ESC = (s) => s.replace(/<\/script/gi, '<\\/script');
if (process.argv.includes('--tabel')) {
  const soorten = [['werk', 'ma-vr', 3], ['za', 'za', 6], ['zo', 'zo', 0]];
  const uren = [0, 3, 6, 8, 10, 12, 14, 16, 18, 20, 22];
  const lijn = (v) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(v * 7.999))];
  let out = '| soort plek | dag | ' + uren.map((u) => u + 'u').join(' | ') + ' | verloop 0-24 uur |\n|---|---|' + uren.map(() => '---').join('|') + '|---|\n';
  for (const k of ['woon', 'wijk', 'schil', 'centrum', 'winkel', 'kantoor', 'terrein', 'garage', 'pr', 'dorp', 'oprit', 'invalide', 'laden', 'laad']) for (const [, naam, js] of soorten) {
    let sp = ''; for (let u = 0; u < 24; u++) sp += lijn(B.bezettingKansDag(k, u + 0.5, js));
    out += `| ${k} | ${naam} | ` + uren.map((u) => Math.round(100 * B.bezettingKansDag(k, u, js)) + '%').join(' | ') + ` | ${sp} |\n`;
  }
  console.log(out);
}
// vaste SVG-weergaven: drie tijden van een uitsnede rond het midden van Paddepoel (voor wie geen scripts kan of wil draaien)
const CX = -1667, CY = -1000, UW = 400, UH = 300;
const TIJDEN = [['dinsdagnacht 03:00', 3, 2], ['dinsdagmiddag 14:00', 14, 2], ['zaterdagmiddag 14:00', 14, 6]];
const GK = { betaald: '#6e8fb8', vergunning: '#9a7bb8', laad: '#58b878', deelauto: '#58b8b0', laden: '#d8b04a', invalide: '#4a7fd8', taxi: '#e0c850', arts: '#c85a5a', kiss: '#d88a4a', overig: '#8a8f96', oprit: '#a88a6a' };
const STATISCH = TIJDEN.map(([naam, uur, dag]) => {
  let el = '', bezet = 0, tot = 0;
  for (const r of rows) {
    const [x, y, a, len, wid, pid, k, g, h, streep, m] = r;
    if (Math.abs(x - CX) > UW / 2 || Math.abs(y - CY) > UH / 2) continue;
    tot++;
    const b = B.h32(pid, 100, 11) < B.bezettingKansDag(KL[k], uur, dag, false);
    const tf = `translate(${(x - CX + UW / 2).toFixed(1)} ${(y - CY + UH / 2).toFixed(1)}) rotate(${(a * 57.2958).toFixed(0)})`;
    el += `<rect transform="${tf}" x="${(-len / 2).toFixed(2)}" y="${(-wid / 2).toFixed(2)}" width="${len}" height="${wid}" fill="${b ? kleuren[m] : 'none'}" stroke="${b && (Math.abs(h) > 7 || streep) ? '#ff9a2e' : b ? 'none' : GK[GR[g]] || '#888'}" stroke-width="${b ? 0.35 : 0.2}"/>`;
    if (b) bezet++;
  }
  return `<figure><svg viewBox="0 0 ${UW} ${UH}" role="img" aria-label="Paddepoel, ${naam}">${el}</svg><figcaption>${naam}: ${bezet} van ${tot} plekken bezet</figcaption></figure>`;
}).join('');
const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Parkeren in Paddepoel: plekken, bezetting en slordigheid</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#1b1d20;color:#e8e6de}#app{display:grid;grid-template-columns:1fr 340px;height:100vh}#statisch{padding:12px 16px 24px}#statisch .rij{display:flex;flex-wrap:wrap;gap:12px}#statisch figure{margin:0}#statisch svg{background:#2a2d31;border:1px solid #3a3e44;width:420px;height:auto}figcaption{font-size:12px;color:#a9a69c}
#kaart{position:relative;overflow:hidden}canvas{display:block;width:100%;height:100%;background:#2a2d31;cursor:grab}
aside{overflow:auto;padding:12px;background:#22252a;border-left:1px solid #3a3e44}h1{font-size:16px;margin:0 0 6px}h2{font-size:14px;margin:14px 0 4px}
label{display:block;margin:4px 0}.leg span{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-2px}.f{border:1px solid #3a3e44;border-radius:6px;padding:6px;margin:6px 0}
textarea{width:100%;box-sizing:border-box;background:#1b1d20;color:#e8e6de;border:1px solid #3a3e44}button{background:#3a6ea5;color:#fff;border:0;padding:6px 10px;border-radius:4px;cursor:pointer}
#info{position:absolute;left:8px;bottom:8px;background:#000a;padding:4px 8px;border-radius:4px;font-size:12px}small{color:#a9a69c}</style></head><body>
<div id="app"><div id="kaart"><canvas id="c"></canvas><div id="info"></div></div>
<aside><h1>Paddepoel: parkeren in het spel</h1><small>Bovenaanzicht, noord boven. Alle plekken uit de gemeentedata (CC BY 4.0) en OpenStreetMap (ODbL), de bezetting van het spel en de afwijking per auto. Slepen en scrollen om te verplaatsen en in te zoomen.</small>
<h2>Tijd</h2><label>Uur: <b id="uurt"></b><input id="uur" type="range" min="0" max="24" step="0.25" value="14" style="width:100%"></label>
<label>Dag: <select id="dag"><option value="2">dinsdag</option><option value="4">donderdag (koopavond)</option><option value="5">vrijdag</option><option value="6">zaterdag</option><option value="0">zondag</option></select></label>
<label><input id="vak" type="checkbox"> schoolvakantie (dag 1-3 van het spel)</label><label><input id="afw" type="checkbox" checked> afwijkingen markeren (oranje: meer dan 7 graden of op de streep)</label>
<h2>Bezetting per soort</h2><canvas id="g" width="320" height="120" style="width:320px;height:120px;cursor:default"></canvas><div id="tel"></div>
<h2>Legenda</h2><div class="leg" id="leg"></div>
<h2>Feedback</h2><small>Kies per onderdeel en kopieer alles in een keer.</small><div id="fb"></div><button id="kop">Kopieer mijn feedback</button> <span id="ok"></span></aside></div>
<section id="statisch"><h1>Vaste weergave (zonder scripts): winkelcentrum en omgeving in drie tijden</h1><small>Dezelfde plekken en dezelfde bezetting als de interactieve kaart, een uitsnede van 400 bij 300 meter. Grijs is een lege plek, gekleurd een auto, oranje omlijnd een afwijking van meer dan 7 graden of een auto op de streep.</small><div class="rij">${STATISCH}</div></section>
<script>
"use strict";
${ESC(bez)}
const RIJEN=${JSON.stringify(rows)};const KLEUR=${JSON.stringify(kleuren)};const KL=${JSON.stringify(KL)};const GR=${JSON.stringify(GR)};
const GKLEUR={betaald:'#6e8fb8',vergunning:'#9a7bb8',laad:'#58b878',deelauto:'#58b8b0',laden:'#d8b04a',invalide:'#4a7fd8',taxi:'#e0c850',arts:'#c85a5a',kiss:'#d88a4a',overig:'#8a8f96',oprit:'#a88a6a'};
const cv=document.getElementById('c'),cx=cv.getContext('2d'),gc=document.getElementById('g').getContext('2d');
let zoom=0.6,ox=0,oy=0;const x0=${PB[0]},y0=${PB[1]},x1=${PB[2]},y1=${PB[3]};
function pas(){cv.width=cv.clientWidth;cv.height=cv.clientHeight;if(!ox&&!oy){ox=cv.width/2-((x0+x1)/2)*zoom;oy=cv.height/2-((y0+y1)/2)*zoom}teken()}
function teken(){const uur=+document.getElementById('uur').value,dag=+document.getElementById('dag').value,vak=document.getElementById('vak').checked,afw=document.getElementById('afw').checked;
document.getElementById('uurt').textContent=String(Math.floor(uur)).padStart(2,'0')+':'+String(Math.round((uur%1)*60)).padStart(2,'0');
cx.clearRect(0,0,cv.width,cv.height);const tel={};let bezet=0;
for(const r of RIJEN){const [x,y,a,len,wid,pid,k,g,h,streep,m]=r;const sx=ox+x*zoom,sy=oy+y*zoom;if(sx<-20||sy<-20||sx>cv.width+20||sy>cv.height+20)continue;
const kl=KL[k],gr=GR[g];const b=h32(pid,100,11)<bezettingKansDag(kl,uur,dag,vak);
cx.save();cx.translate(sx,sy);cx.rotate(a);const L=len*zoom,W=wid*zoom;
if(zoom>0.25){cx.strokeStyle=GKLEUR[gr]||'#888';cx.lineWidth=1;cx.strokeRect(-L/2-0.5*zoom,-W/2-0.2*zoom,L+1*zoom,W+0.4*zoom)}
if(b){cx.fillStyle=KLEUR[m]||'#999';cx.globalAlpha=0.92;cx.fillRect(-L/2,-W/2,L,W);cx.globalAlpha=1;if(afw&&(Math.abs(h)>7||streep)){cx.strokeStyle='#ff9a2e';cx.lineWidth=2;cx.strokeRect(-L/2,-W/2,L,W)}}
cx.restore();tel[kl]=tel[kl]||[0,0];tel[kl][1]++;if(b){tel[kl][0]++;bezet++}}
document.getElementById('info').textContent=bezet+' van '+RIJEN.length+' plekken bezet';
document.getElementById('tel').innerHTML=Object.entries(tel).sort((a,b)=>b[1][1]-a[1][1]).map(([k,v])=>k+': '+v[0]+'/'+v[1]+' ('+Math.round(100*v[0]/v[1])+'%)').join('<br>');grafiek(dag,vak,uur)}
function grafiek(dag,vak,uur){gc.clearRect(0,0,320,120);gc.strokeStyle='#3a3e44';gc.strokeRect(0.5,0.5,319,119);const lijnen=['woon','winkel','kantoor','centrum','pr','garage'],kl=['#e8a','#6c6','#69f','#fc6','#c9f','#9cc'];
lijnen.forEach((k,i)=>{gc.beginPath();gc.strokeStyle=kl[i];for(let u=0;u<=24;u+=0.5){const v=bezettingKansDag(k,u,dag,vak),px=u/24*318+1,py=118-v*116;u?gc.lineTo(px,py):gc.moveTo(px,py)}gc.stroke();gc.fillStyle=kl[i];gc.fillText(k,4+i*50,10)});
gc.strokeStyle='#fff';gc.beginPath();gc.moveTo(uur/24*318+1,0);gc.lineTo(uur/24*318+1,120);gc.stroke()}
document.getElementById('leg').innerHTML=Object.entries(GKLEUR).map(([k,c])=>'<div><span style="background:'+c+'"></span>'+k+'</div>').join('')+'<div><span style="background:#ff9a2e"></span>afwijking van meer dan 7 graden, of op de streep</div>';
const ONDER=['Plekken per soort (haaks, langs, schuin, invalide, laden, laadpaal, oprit)','Bezetting per uur en weekdag','Slordigheid: hoek, afstand, streep','Opritten en erven','Parkeerbeleid en tarieven','Deze plaat zelf'];
document.getElementById('fb').innerHTML=ONDER.map((o,i)=>'<div class="f"><b>'+o+'</b><br><label style="display:inline"><input type="radio" name="f'+i+'" value="Goed"> Goed</label> <label style="display:inline"><input type="radio" name="f'+i+'" value="Aanpassen"> Aanpassen</label> <label style="display:inline"><input type="radio" name="f'+i+'" value="Weg"> Weg</label><textarea rows="2" id="t'+i+'" placeholder="Wat moet er anders?"></textarea></div>').join('');
document.getElementById('kop').onclick=()=>{const t='Feedback parkeren Paddepoel\\n'+ONDER.map((o,i)=>{const v=document.querySelector('input[name=f'+i+']:checked');return '- '+o+': '+(v?v.value:'geen keuze')+(document.getElementById('t'+i).value?' | '+document.getElementById('t'+i).value:'')}).join('\\n')+'\\nTijd op de plaat: '+document.getElementById('uurt').textContent+', dag '+document.getElementById('dag').selectedOptions[0].text;
const ok=()=>document.getElementById('ok').textContent='Gekopieerd';if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,()=>{});else{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}};
for(const id of ['uur','dag','vak','afw'])document.getElementById(id).oninput=teken;
let sl=null;cv.onmousedown=e=>{sl=[e.clientX,e.clientY]};window.onmouseup=()=>{sl=null};cv.onmousemove=e=>{if(sl){ox+=e.clientX-sl[0];oy+=e.clientY-sl[1];sl=[e.clientX,e.clientY];teken()}};
cv.onwheel=e=>{e.preventDefault();const f=e.deltaY<0?1.25:0.8,r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;ox=mx-(mx-ox)*f;oy=my-(my-oy)*f;zoom*=f;teken()};
window.onresize=pas;pas();
</script></body></html>`;
fs.writeFileSync(path.join(root, 'docs/parkeren-paddepoel.html'), html);
console.error('plaat:', rows.length, 'plekken,', (html.length / 1024).toFixed(0), 'kB');

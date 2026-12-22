// Controle van het prototype in een eigen headless Chrome: elke stand één keer tekenen, melden wat overloopt, te klein is of een icoon mist,
// en de woorden en getallen per scherm tellen. Draaien: node docs/ui-prototype-21-12/controle.mjs [uitvoermap]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url));
const uit = process.argv[2];
if (uit) fs.mkdirSync(uit, { recursive: true });
const c = await launchChrome({ debugPort: 9100 + (process.pid >> 2) % 400, profileDir: tmpProfile('gde-uiproef-' + process.pid), url: pathToFileURL(path.join(hier, 'index.html')).href, args: ['--window-size=1400,900'] });
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
let fouten = 0;
try {
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await slaap(300); for (let i = 0; i < 60 && !(await c.evalJs('!!(window.PROEF && PROEF.UIT.meting?.WINKEL)')); i++) await slaap(200);
  await c.evalJs(`document.getElementById('doos').style.width='1280px';PROEF.S.set['toegangMinder beweging']=true;PROEF.teken();document.fonts.ready.then(()=>1)`);
  const standen = [];
  for (const v of ['', 'nieuw', 'laden', 'samen']) standen.push(['hoofdmenu-' + (v || 'start'), `S.scherm='titel';S.vel='${v}'`]);
  const { tabs, subs, scenes, instel } = await c.evalJs(`({tabs:PROEF.TABS.map(t=>t[0]),subs:Object.fromEntries(Object.entries(PROEF.SUBS).map(([k,v])=>[k,v.map(x=>x[0])])),scenes:Object.keys(PROEF.SCENES),instel:PROEF.INSTEL.map(x=>x[0])})`);
  for (const t of tabs) for (const s of subs[t] || ['']) {
    if (s === 'instellingen') for (const g of instel) standen.push([`pauze-instel-${g}`, `S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}';S.kies.instel='${g}'`]);
    else standen.push([`pauze-${t}${s ? '-' + s : ''}`, `S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}'`]);
  }
  for (const s of scenes) standen.push(['hud-' + s, `S.scherm='spel';S.scene='${s}'`]);
  standen.push(['hud-alles', `S.scherm='spel';S.scene='rijden';S.stand='alles'`], ['hud-wiel', `S.stand='slim';S.scene='lopen';S.wiel=0`], ['hud-berichten', `S.wiel=-1;S.scene='gezocht';for(const k of ['tel','radio','geld'])PROEF.H[k]=Date.now()+9e4`]);
  const { diep, laad } = await c.evalJs(`({diep:PROEF.UIT.meting.DIEP,laad:PROEF.UIT.meting.LAAD})`);
  const thuisbij = { visboek: 'doen', bericht: 'doen', spellen: 'systeem', controller: 'systeem', aanraken: 'systeem', oefenen: 'systeem', nieuws: 'systeem', rol: 'systeem', klembord: 'systeem', melden: 'systeem', uitnodigen: 'samen', thuis: 'nu', zoeken: 'nu' };
  standen.push(['kaart-gekozen', `S.wiel=-1;S.scherm='pauze';PROEF.DOE.kaartdoel()`], ['kaart-lagen', `S.kaart.sel='';S.kaart.open='vervoer'`], ['kaart-dichtbij', `S.kaart.open='zoek'`], ['kaart-stad', `S.kaart.open='';S.kaart.z=2;delete S.kaart.uit.gebied`], ['kaart-grunn', `PROEF.DOE.zoom(1);PROEF.DOE.zoom(1)`]);
  for (const p of ['outfits', 'top', 'hair', 'hat', 'glasses', 'outer', 'bottom', 'shoes', 'back', 'extra']) standen.push(['kleding-' + p, `S.scherm='pauze';S.tab='bezit';S.sub.bezit='kleding';S.plek='${p}'`]);
  standen.push(['kleding-tessa', `S.wie='tessa';S.plek='top';PROEF.DOE.trek('top','jurk.mint')`], ['kleding-winkel', `S.wie='tammo';S.winkel='winkel';S.scherm='winkel';S.plek='outer';PROEF.DOE.trek('outer','regenjas.mosterd');PROEF.DOE.trek('hat','bucket_hat.zand')`], ['kleding-maker', `S.winkel='maker';S.plek='lijf'`], ['kleding-maker-outfits', `S.plek='outfits'`], ['kleding-tessa-outfits', `S.winkel='winkel';S.scherm='pauze';S.wie='tessa';PROEF.DOE.vast(2)`]);
  for (const d of diep) standen.push(['diep-' + d, `S.scherm='pauze';S.tab='${thuisbij[d] || 'bezit'}';S.sub.bezit='land';S.sub.doen='mensen';S.sub.systeem='over';S.diep='${d}'`]);
  const winkels = await c.evalJs('PROEF.UIT.meting.WINKEL');
  for (const t of ['team', 'machines', 'erf', 'kas']) standen.push(['diep-boer-' + t, `S.scherm='pauze';S.tab='bezit';S.diep='boerderij';S.kies.boer='${t}'`]);
  for (const t of ['stand', 'tenue']) standen.push(['diep-club-' + t, `S.scherm='pauze';S.tab='bezit';S.diep='spelers';S.kies.club='${t}'`]);
  for (const w of winkels) standen.push(['winkel-' + w, `S.wie='tammo';PROEF.DOE.winkelin('${w}')`]);
  for (const f of ['stripe', 'rimStyle', 'spoiler', 'glow', 'motor']) standen.push(['winkel-tuning-' + f, `PROEF.DOE.winkelin('tuning');PROEF.DOE.tunevoor(0);S.auto.glow='cyaan';S.motor.turbo=true;PROEF.DOE.tc('${f}')`]);
  standen.push(['winkel-mand', `PROEF.DOE.winkelin('snack');PROEF.DOE.mand('snack','eierbal','1');PROEF.DOE.mand('snack','patat','1')`]);
  for (const l of laad) standen.push(['laden-' + l, `S.diep='';S.scherm='laden';S.laad='${l}';PROEF.UIT.meting.zetLaad(.55)`]);
  standen.push(['vraag', `S.scherm='pauze';S.tab='systeem';S.sub.systeem='opslaan';S.vraag='stoppen'`]);
  const deel = process.argv[3] ? new RegExp(process.argv[3]) : null; // tweede argument: alleen deze schermen
  for (const [naam, js] of standen) {
    const r = await c.evalJs(`(async()=>{const S=PROEF.S;${js};PROEF.teken();await new Promise(r=>setTimeout(r,60));
      const st=document.getElementById('stage'),b=st.getBoundingClientRect(),m=[];
      for(const e of st.querySelectorAll('*')){if(e.closest('svg,.veld,.kaart,.kaart2,.moment,.land,.mm,.figuur,.haarkop,.missieband'))continue;const q=e.getBoundingClientRect();if(!q.width)continue;
        const eigen=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        if(eigen&&parseFloat(getComputedStyle(e).fontSize)<13)m.push('klein: '+e.textContent.trim().slice(0,30));
        if(eigen&&(q.left<b.left-1||q.right>b.right+1||q.top<b.top-1||q.bottom>b.bottom+1))m.push('buiten beeld: '+e.textContent.trim().slice(0,30));
        if(e.scrollWidth>e.clientWidth+(e.querySelector('.prijs,.aantal')?11:2)&&!e.matches('.snee')&&e.clientWidth&&!e.closest('.foto,.dot,.knop')&&getComputedStyle(e).display!=='inline'&&!e.querySelector('.dot')&&!e.matches('.stage,.hud,.ring,.vorm,.mm,.maat,.maat *'))m.push('te breed: '+(e.className||e.tagName)+' '+e.textContent.trim().slice(0,30))}
      const blad=st.querySelector('.in');if(blad){const w=blad.getBoundingClientRect();for(const e of blad.querySelectorAll('*')){if(e.closest('svg,.kaart,.kaart2,.land,.figuur,.haarkop,.snee')||e.matches('.kaart ~ .kolom'))continue;const q=e.getBoundingClientRect();if(q.bottom>w.bottom-4){m.push('onder het blad: '+(e.className.baseVal??e.className)+' '+Math.round(q.bottom-w.bottom));break}}}
      for(const v of st.querySelectorAll('.f'))if(!v.textContent.trim()&&!v.getAttribute('aria-label')&&!v.querySelector('[aria-label]'))m.push('zonder naam: '+v.dataset.a);
      const t=[];const w=document.createTreeWalker(st,4);while(w.nextNode()){if(!w.currentNode.parentElement.closest('kbd'))t.push(w.currentNode.textContent)}
      const s=t.join(' ');return{m:[...new Set(m)],w:(s.match(/[\\p{L}][\\p{L}'’-]*/gu)||[]).length,g:(s.match(/\\d[\\d.,:]*/g)||[]).length,mis:st.innerHTML.includes('undefined')}})()`);
    if (deel && !deel.test(naam)) continue;
    if (r.mis) r.m.push('undefined in beeld');
    fouten += r.m.length;
    console.log(naam.padEnd(26), String(r.w).padStart(3), 'woorden', String(r.g).padStart(3), 'getallen', r.m.length ? '| ' + r.m.join(' | ') : '');
    if (uit) { const d = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } }); const box = await c.evalJs(`(()=>{const r=document.getElementById('doos').getBoundingClientRect();return[r.left+scrollX,r.top+scrollY]})()`); if (box[0] || box[1]) { const e = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: true, clip: { x: box[0], y: box[1], width: 1280, height: 720, scale: 1 } }); fs.writeFileSync(path.join(uit, naam + '.jpg'), Buffer.from(e.result.data, 'base64')); } else fs.writeFileSync(path.join(uit, naam + '.jpg'), Buffer.from(d.result.data, 'base64')); }
  }
  const ex = c.events.filter((e) => e.method === 'Runtime.exceptionThrown');
  for (const e of ex) { fouten++; console.log('FOUT', e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text); }
} finally { await c.close(); }
console.log(fouten ? `${fouten} bevindingen` : 'ALLES OK');
process.exitCode = fouten ? 1 : 0;

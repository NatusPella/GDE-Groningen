// Controle van het prototype in een eigen headless Chrome: elke stand één keer tekenen, melden wat overloopt, te klein is of een icoon mist,
// en de woorden en getallen per scherm tellen. Draaien: node docs/ui-prototype-21-12/controle.mjs [uitvoermap]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url));
const uit = process.argv[2];
if (uit) fs.mkdirSync(uit, { recursive: true });
const c = await launchChrome({ debugPort: 9187, profileDir: tmpProfile('gde-uiproef'), url: pathToFileURL(path.join(hier, 'index.html')).href, args: ['--window-size=1400,900'] });
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
let fouten = 0;
try {
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await slaap(600);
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
  for (const [naam, js] of standen) {
    const r = await c.evalJs(`(async()=>{const S=PROEF.S;${js};PROEF.teken();await new Promise(r=>setTimeout(r,60));
      const st=document.getElementById('stage'),b=st.getBoundingClientRect(),m=[];
      for(const e of st.querySelectorAll('*')){if(e.closest('svg,.veld,.kaart,.moment'))continue;const q=e.getBoundingClientRect();if(!q.width)continue;
        const eigen=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        if(eigen&&parseFloat(getComputedStyle(e).fontSize)<13)m.push('klein: '+e.textContent.trim().slice(0,30));
        if(eigen&&(q.left<b.left-1||q.right>b.right+1||q.top<b.top-1||q.bottom>b.bottom+1))m.push('buiten beeld: '+e.textContent.trim().slice(0,30));
        if(e.scrollWidth>e.clientWidth+2&&e.clientWidth&&!e.closest('.foto,.dot,.knop')&&getComputedStyle(e).display!=='inline'&&!e.querySelector('.dot')&&!e.matches('.stage,.hud,.ring,.vorm,.mm,.maat,.maat *'))m.push('te breed: '+(e.className||e.tagName)+' '+e.textContent.trim().slice(0,30))}
      const blad=st.querySelector('.in');if(blad){const w=blad.getBoundingClientRect();for(const e of blad.querySelectorAll('*')){if(e.closest('svg,.kaart')||e.matches('.kaart ~ .kolom'))continue;const q=e.getBoundingClientRect();if(q.bottom>w.bottom-4){m.push('onder het blad: '+(e.className.baseVal??e.className)+' '+Math.round(q.bottom-w.bottom));break}}}
      for(const v of st.querySelectorAll('.f'))if(!v.textContent.trim()&&!v.getAttribute('aria-label')&&!v.querySelector('[aria-label]'))m.push('zonder naam: '+v.dataset.a);
      const t=[];const w=document.createTreeWalker(st,4);while(w.nextNode()){if(!w.currentNode.parentElement.closest('kbd'))t.push(w.currentNode.textContent)}
      const s=t.join(' ');return{m:[...new Set(m)],w:(s.match(/[\\p{L}][\\p{L}'’-]*/gu)||[]).length,g:(s.match(/\\d[\\d.,:]*/g)||[]).length,mis:st.innerHTML.includes('undefined')}})()`);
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

// Bedient het prototype met een gesimuleerde controller (navigator.getGamepads) in een eigen headless Chrome.
// Per scherm: elke knop bereikbaar met de pijltjes, zichtbare keuze, niets eroverheen, A werkt zonder de keuze kwijt te raken, B brengt je eruit.
// Daarna tochten in echte tijd: menu, wiel, kaart, stemmen, winkel, vasthouden, doorlopen en een controller die wegvalt.
// Draaien: node docs/ui-prototype-21-12/controller.mjs [regex van schermen | tocht]
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
import { alleStanden, vrijePoort } from './standen.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url)), keus = process.argv[2] || '', slaap = (ms) => new Promise((r) => setTimeout(r, ms));
const c = await launchChrome({ debugPort: await vrijePoort(), profileDir: tmpProfile('gde-uipad-' + process.pid), url: 'about:blank', args: ['--window-size=1400,900'] });
let fout = 0, goed = 0; const ok = (v, t) => { if (v) goed++; else fout++; console.log((v ? 'ok   ' : 'FOUT ') + t); };
// de nagebootste controller; __stap laat de test de leeslus zelf een keer draaien in plaats van per beeldje
const NEP = `(()=>{const r=window.requestAnimationFrame.bind(window);window.__stap=true;window.requestAnimationFrame=f=>{if(f.name==='padlus'){window.__pl=f;window.__n=(window.__n||0)+1;if(window.__stap)return 0}return r(f)};window.__raf=r;
  const pad=window.__pad={id:'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
  navigator.getGamepads=()=>[pad.connected?pad:null,null,null,null];window.__fout=[];addEventListener('error',e=>__fout.push(e.message));
  window.__druk=(b,aan)=>{pad.buttons[b]={pressed:aan,touched:aan,value:+aan}};window.__tik=b=>{__druk(b,true);__pl();__druk(b,false);__pl()}})()`;
const SCAN = `(async(js,volgA)=>{const S=PROEF.S,st=document.getElementById('stage'),m=new Set();const f=()=>[...st.querySelectorAll('.f')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&e.getBoundingClientRect().width);const naam=e=>e.dataset.a+' ('+(e.getAttribute('aria-label')||e.textContent.trim()).slice(0,24)+')';
  S.vraag='';S.diep='';S.vel='';S.wiel=-1;eval(js);PROEF.teken();document.activeElement?.blur?.();await new Promise(r=>setTimeout(r,30));
  const bak=structuredClone(S),geld=PROEF.geld,H=structuredClone(PROEF.H);const terug=()=>{for(const k in S)delete S[k];Object.assign(S,structuredClone(bak));PROEF.geld=geld;for(const k in PROEF.H)delete PROEF.H[k];Object.assign(PROEF.H,structuredClone(H));PROEF.teken()};
  const lijst=f(),r={n:lijst.length,a:0,m:[]};const vak={contains:e=>!S.vraag||st.querySelector('.vraag').contains(e)};const dek=new Set(lijst.filter(e=>{const q=e.getBoundingClientRect(),o=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return o&&!e.contains(o)&&!o.contains(e)}).map(e=>e.dataset.a));
  if(lijst.length){__tik(13);let b=document.activeElement;if(!b.classList.contains('f')||!st.contains(b))m.add('eerste druk kiest niets');else{
    const al=()=>[...st.querySelectorAll('.f')],id=e=>al().indexOf(e),wil=f().filter(e=>vak.contains(e)).length,ge=new Set([id(b)]),rij=[id(b)];
    while(rij.length){const i=rij.pop();for(const d of [12,13,14,15]){const e=al()[i];if(!e)continue;e.focus({preventScroll:true});if(d>13&&e.classList.contains('instel'))continue;__tik(d);const j=id(document.activeElement);if(j>=0&&!ge.has(j)){ge.add(j);rij.push(j)}}}
    f().forEach(e=>{const i=id(e);if(vak.contains(e)){if(!ge.has(i)&&!dek.has(e.dataset.a))m.add('onbereikbaar: '+naam(e))}else if(ge.has(i))m.add('keuze ontsnapt uit de vraag: '+naam(e))});
    const s=st.getBoundingClientRect();f().forEach(e=>{if(!ge.has(id(e)))return;e.focus({preventScroll:true});const q=e.getBoundingClientRect(),x=q.x+q.width/2,y=q.y+q.height/2;if(x<s.left||x>s.right||y<s.top||y>s.bottom)m.add('keuze buiten beeld: '+naam(e));else{const o=document.elementFromPoint(x,y);if(o&&!e.contains(o)&&!o.contains(e)&&!o.closest('.melding'))m.add('bedekt: '+naam(e)+' door '+(o.closest('[data-a]')?.dataset.a||o.className))}if(getComputedStyle(e).outlineStyle==='none')m.add('keuze onzichtbaar: '+naam(e))});
  }}
  for(const k of st.querySelectorAll('.hints kbd,.voet kbd'))if(/^(Esc|↵|Tab|Q|E|\\[|\\]|J|N|\\/)$/.test(k.textContent))m.add('toetsenbordteken bij controller: '+k.textContent);
  if(volgA){for(let i=0;i<lijst.length;i++){terug();const e=f()[i];if(!e||!vakBinnen(e))continue;if(e.hasAttribute('data-hold'))continue;const n=naam(e),v=__fout.length;e.focus({preventScroll:true});__tik(0);r.a++;if(__fout.length>v)m.add('fout bij A op '+n+': '+__fout.at(-1));if(!st.innerHTML)m.add('leeg na A op '+n);const g=f();if(g.length&&S.scherm!=='spel'&&S.scherm!=='laden'&&!g.includes(document.activeElement))m.add('keuze weg na A op '+n)}}
  function vakBinnen(e){return !S.vraag||st.querySelector('.vraag').contains(e)}
  terug();const begin=S.scherm;let k=0;if(begin!=='spel')for(;k<5&&!(S.scherm==='spel'||S.scherm==='titel'&&!S.vel);k++)__tik(1);if(begin!=='spel'&&k===5)m.add('B komt er niet uit');terug();r.m=[...m];return r})`;
try {
  await c.send('Page.enable'); await c.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await c.send('Page.addScriptToEvaluateOnNewDocument', { source: NEP }); await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.navigate', { url: pathToFileURL(path.join(hier, process.env.GDE_UI_PAGINA || 'index.html')).href });
  for (let i = 0; i < 100; i++) { await slaap(150); if (await c.evalJs('!!(window.PROEF&&PROEF.UIT.meting?.WINKEL&&window.__pl)').catch(() => false)) break; }
  await c.evalJs(`document.getElementById('doos').style.width='1280px';PROEF.S.set['toegangMinder beweging']=true;PROEF.teken();document.fonts.ready.then(()=>1)`);
  if (keus !== 'tocht') {
    const deel = new RegExp(keus || '.'); let knoppen = 0, a = 0, n = 0;
    const alle = await alleStanden(c); await c.evalJs(`__tik(12);1`); // de eerste druk wisselt de toetstekens; daarna pas scannen. Sommige schermen bouwen voort op het vorige; die draaien dus altijd mee
    for (const [naam, js] of alle) { if (!deel.test(naam) || naam.endsWith('wiel')) { if (/^(kaart|kleding)/.test(naam)) await c.evalJs(`(()=>{const S=PROEF.S;${js}})()`); continue; }
      const r = await c.evalJs(`${SCAN}(${JSON.stringify(js)},true)`); n++; knoppen += r.n; a += r.a; fout += r.m.length; if (r.m.length) console.log(naam.padEnd(26), r.n, 'knoppen |', r.m.join(' | ')); }
    console.log(`${n} schermen, ${knoppen} knoppen langsgegaan, ${a} keer A gedrukt`);
  }
  if (!keus || keus === 'tocht') {
    const S = (x) => c.evalJs(`JSON.parse(JSON.stringify(PROEF.S.${x}??null))`), js = (x) => c.evalJs(x);
    await js(`document.getElementById('doos').scrollIntoView();window.__stap=false;__raf(__pl);1`);
    const lus = (n = 2) => js(`new Promise(k=>{const d=__n+${n};const w=()=>__n>=d?k(1):setTimeout(w,4);w()})`); // wacht tot de leeslus de stand echt gezien heeft
    const druk = async (b, ms = 0) => { await js(`__druk(${b},true)`); await lus(); if (ms) await slaap(ms); await js(`__druk(${b},false)`); await lus(3); };
    const stick = async (x, y, ms = 60, r = 0) => { await js(`__pad.axes[${r}]=${x};__pad.axes[${r + 1}]=${y}`); await lus(); await slaap(ms); await js(`__pad.axes[${r}]=0;__pad.axes[${r + 1}]=0`); await lus(3); };
    const zet = (x) => js(`(()=>{const S=PROEF.S;S.vraag='';S.diep='';S.vel='';S.wiel=-1;${x};PROEF.teken();document.activeElement?.blur?.()})()`), nu = () => js(`document.activeElement?.dataset?.a||''`), naar = (a) => js(`document.querySelector('#stage [data-a="${a}"]').focus({preventScroll:true})`);
    const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, START = 9, OP = 12, NEER = 13, RECHTS = 15;
    await zet(`S.scherm='titel'`); const m = await js(`(()=>{const q=document.querySelector('#stage').getBoundingClientRect();return[q.x+q.width/2,q.y+30]})()`); for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: m[0], y: m[1], button: 'left', clickCount: 1 });
    await druk(NEER); ok(await js(`getComputedStyle(document.activeElement).outlineStyle!=='none'&&document.activeElement.classList.contains('f')`), 'na de muis is de keuze met de controller zichtbaar');
    ok(await S('apparaat') === 'xbox', 'de tekens wisselen naar letterknoppen');
    await naar('vel:nieuw'); await druk(A); ok(await S('vel') === 'nieuw', 'A opent Nieuw spel'); await druk(B); ok(!(await S('vel')), 'B sluit het blad');
    await js(`[...document.querySelectorAll('#stage .f')].find(e=>e.textContent.includes('Doorgaan')).focus()`); await druk(A); ok(await S('scherm') === 'laden', 'A op Doorgaan laadt'); for (let i = 0; i < 40 && await S('scherm') !== 'spel'; i++) await slaap(250); ok(await S('scherm') === 'spel', 'het laden loopt door naar het spel');
    await druk(LB); ok(await S('wiel') >= 0, 'LB opent het wiel, zoals in het spel'); await stick(1, 0, 200); const w = await S('wiel'); await stick(0, 1, 200); const w2 = await S('wiel'); ok(w !== w2 && w > 0, 'de stick wijst een vak van het wiel aan'); await druk(B); ok(await S('wiel') === -1 && await S('scherm') === 'spel', 'B sluit het wiel zonder menu');
    await druk(VIEW); ok(await S('tab') === 'kaart' && await S('scherm') === 'pauze', 'View opent de kaart');
    const k0 = await S('kaart'); await stick(1, 0, 500, 2); const k1 = await S('kaart'); ok(k1.x > k0.x + 20, 'rechterstick schuift de kaart'); await druk(RT); const k2 = await S('kaart'); ok(k2.z < k1.z, 'RT zoomt in'); await druk(LT); ok((await S('kaart')).z === k1.z, 'LT zoomt uit');
    await druk(X); ok((await S('kaart')).sel === 'pin', 'X zet een speld in het midden'); await druk(B); ok(!(await S('kaart')).sel && await S('scherm') === 'pauze', 'B laat de speld los en blijft op de kaart');
    await druk(Y); ok((await S('kaart')).open === 'zoek', 'Y zoekt op de kaart'); await druk(B);
    await druk(START); ok(await S('scherm') === 'spel', 'Start sluit het menu'); await druk(START); ok(await S('scherm') === 'pauze', 'Start opent het menu');
    await druk(RB); await druk(RB); ok(await S('tab') === 'doen', 'RB gaat tabbladen verder'); await druk(RT); ok(await js(`PROEF.S.sub.doen`) === 'mensen', 'RT gaat naar het volgende onderdeel'); await druk(Y); ok(await S('diep') === 'zoeken', 'Y opent Zoeken'); await druk(B);
    await zet(`S.scherm='pauze';S.tab='voortgang';S.sub.voortgang='prestaties'`); await naar('kies:presta:0'); await druk(RECHTS, 1300); const ver = +(await nu()).split(':')[2]; ok(ver >= 4, `vasthouden loopt door (${ver} verder)`); await naar('kies:presta:0'); await druk(RECHTS); ok(await nu() === 'kies:presta:1', 'kort drukken gaat precies een stap');
    await naar('kies:presta:0'); await stick(.4, 0, 100); ok(await nu() === 'kies:presta:0', 'een beetje drift doet niets'); await stick(.75, .7, 60); ok(await nu() !== '', 'schuin duwen kiest een richting');
    await zet(`S.scherm='pauze';S.tab='systeem';S.sub.systeem='instellingen';S.kies.instel='geluid'`); const instel = await js(`(()=>{const e=[...document.querySelectorAll('#stage .instel')].find(e=>e.dataset.a.startsWith('zet:'));e.focus();return e.outerHTML})()`); await druk(RECHTS); ok(await js(`document.activeElement.outerHTML`) !== instel, 'rechts verzet een instelling');
    await zet(`S.scherm='pauze';S.tab='systeem';S.sub.systeem='opslaan';S.vraag='stoppen'`); for (let i = 0; i < 6; i++) await druk(i % 2 ? OP : RECHTS); ok(await js(`!!document.activeElement.closest('.vraag')`), 'de keuze blijft in de vraag'); await druk(B); ok(!(await S('vraag')) && await S('scherm') === 'pauze', 'B zegt nee');
    await zet(`S.scherm='pauze';S.tab='bezit';S.sub.bezit='spullen'`); await js(`document.querySelector('#stage [data-hold]').focus()`); await druk(A); ok(await js(`document.querySelector('.melding')?.textContent.includes('Houd vast')`), 'kort A op rood doet niets'); await druk(A, 1300); ok(await js(`/weg/i.test(document.querySelector('.melding')?.textContent||'')`), 'A vasthouden op rood voert uit');
    await zet(`S.scherm='spel';S.scene='samen';delete PROEF.H.gestemd`); await druk(A); ok(await js(`!!PROEF.H.gestemd&&/voor/.test(document.querySelector('.melding').textContent)`), 'A stemt voor'); await js(`delete PROEF.H.gestemd`); await druk(B); ok(await js(`/tegen/.test(document.querySelector('.melding').textContent)`) && await S('scherm') === 'spel', 'B stemt tegen en opent geen menu');
    await zet(`S.scherm='pauze';S.tab='bezit';S.sub.bezit='garage';S.kies.wagen='0'`); await js(`document.querySelector('#stage [data-a="winkelin:tuning"]').focus()`); await druk(A); ok(await S('winkel') === 'tuning' && await S('scherm') === 'winkel', 'A op Pimpen gaat naar de tuning');
    await naar('tune:lak:rood'); await druk(A); ok(await nu() === 'tune:lak:rood', 'na het kiezen van een kleur blijf je op die kleur'); await druk(RB); ok(await S('tc') === 'stripe', 'RB gaat naar Strepen'); const g = await js('PROEF.geld'); await naar('monteren'); await druk(A); ok(await js('PROEF.geld') === g - 60 && await js(`document.activeElement.classList.contains('f')`), 'A betaalt en je hebt nog een keuze'); await druk(B); ok(await S('scherm') === 'spel', 'B loopt de winkel uit');
    await zet(`S.scherm='spel';S.scene='lopen';S.sub.bedrijven='burger'`); await druk(LB); await druk(A); ok(await js(`document.querySelector('.tab.op').textContent==='Bedrijven'`) && await js(`document.querySelector('#stage h2').textContent==='Snackwagen'`), 'LB en A openen je laatste bedrijf'); await druk(B); ok(await S('scherm') === 'spel' && await S('wiel') === -1, 'B gaat meteen terug het spel in');
    await zet(`PROEF.H.tip=Date.now()+9e4;S.tip='spelers'`); await druk(OP); ok(await js(`document.querySelector('#stage h2').textContent==='Voetbal'`), 'omhoog opent waar de melding over gaat'); await druk(B); ok(await S('scherm') === 'spel', 'en B is weer spelen');
    await zet(`S.scherm='pauze';S.tab='bezit'`); await druk(RB); ok(await S('tab') === 'bedrijven', 'RB vanaf Bezit opent Bedrijven'); const eerst = await js(`document.querySelector('#stage h2').textContent`); await druk(RT); ok(await js(`document.querySelector('#stage h2').textContent`) !== eerst, 'RT gaat naar het volgende bedrijf');
    await js(`__pad.connected=false;dispatchEvent(new Event('gamepaddisconnected'))`); await slaap(150); ok(await S('scherm') === 'pauze' && await S('apparaat') === 'toets', 'controller weg: het spel pauzeert en toont toetsen');
    await js(`__pad.connected=true;__pad.id='DualSense Wireless Controller (Vendor: 054c Product: 0ce6)'`); await druk(NEER); ok(await S('apparaat') === 'ps' && await js(`/○/.test(document.querySelector('#stage').textContent)`), 'een andere controller toont vormknoppen');
    ok(!(await js('__fout.length')), 'geen scriptfouten');
  }
} catch (e) { fout++; console.log('FOUT test gestopt: ' + e.message); } finally { await Promise.race([c.close(), slaap(3000)]); }
console.log(fout ? `${fout} bevindingen` : `ALLES OK${goed ? ` (${goed} stappen)` : ''}`); process.exit(fout ? 1 : 0);

// Bedient het prototype in een eigen headless Chrome met echte toetsen en muis: navigatie, vasthouden, stemmen, vergelijken en de pagina op smal scherm.
// Draaien: node docs/ui-prototype-21-12/bediening.mjs [uitvoermap]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
import { vrijePoort } from './standen.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url)); const uit = process.argv[2]; if (uit) fs.mkdirSync(uit, { recursive: true });
const c = await launchChrome({ debugPort: await vrijePoort(), profileDir: tmpProfile('gde-uibedien' + process.pid), url: pathToFileURL(path.join(hier, 'index.html')).href, args: ['--window-size=1400,900'] });
const slaap = (ms) => new Promise((r) => setTimeout(r, ms)); let fout = 0;
const ok = (v, t) => { console.log((v ? 'ok   ' : 'FOUT ') + t); if (!v) fout++; };
const maat = (w, h, mobile = false) => c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
const KC = { Enter: 13, Escape: 27, Tab: 9, ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40 };
const toets = async (key, ms = 0) => { const windowsVirtualKeyCode = KC[key] || key.toUpperCase().charCodeAt(0); const d = { key, code: KC[key] ? key : 'Key' + key.toUpperCase(), windowsVirtualKeyCode };
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', ...d, ...(key === 'Enter' ? { text: '\r' } : key.length === 1 ? { text: key } : {}) }); if (ms) await slaap(ms); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...d }); await slaap(120); };
// wacht tot er niets meer beweegt: twee beeldjes, alle korte animaties klaar en de pagina uitgeschoven
const rust = () => c.evalJs(`(async()=>{const b=()=>new Promise(r=>requestAnimationFrame(r));await b();await b();await Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<3000&&!a.effect.target?.closest?.('.melding')).map(a=>a.finished.catch(()=>0)));for(let y=NaN,n=0;n<4;){await b();n=scrollY===y?n+1:0;y=scrollY}return 1})()`);
const klik = async (sel, ms = 0) => { await rust(); const p = await c.evalJs(`(()=>{const e=${sel};if(!e)return null;e.scrollIntoView({block:'center',behavior:'instant'});const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})()`); if (!p) { ok(false, 'niet gevonden: ' + sel); return; }
  const m = (type) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await m('mousePressed'); if (ms) await slaap(ms); await m('mouseReleased'); await slaap(150); };
const st = () => c.evalJs(`({s:PROEF.S.scherm,t:PROEF.S.tab,sub:PROEF.S.sub[PROEF.S.tab]||'',vel:PROEF.S.vel,oud:PROEF.S.oud,wiel:PROEF.S.wiel})`);
const knop = (t) => `[...document.querySelectorAll('#stage button,#bar button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)}))`;
const foto = async (naam, extra = {}) => { if (uit) fs.writeFileSync(path.join(uit, naam + '.jpg'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, ...extra })).result.data, 'base64')); };
try {
  await maat(1200, 900); for (let i = 0; i < 60 && !(await c.evalJs('!!(window.PROEF && PROEF.UIT.meting?.WINKEL)')); i++) await slaap(200); await slaap(300);
  await klik(knop('Nieuw spel')); ok((await st()).vel === 'nieuw', 'Nieuw spel opent het blad');
  await toets('Escape'); ok(!(await st()).vel, 'Esc sluit het blad');
  await klik(knop('Doorgaan')); ok((await st()).s === 'laden', 'Doorgaan toont het laadscherm'); for (let i = 0; i < 40 && (await st()).s !== 'spel'; i++) await slaap(250); ok((await st()).s === 'spel', 'Doorgaan start het spel');
  await toets('Tab'); ok((await st()).wiel >= 0, 'Tab opent het wiel');
  await toets('Escape'); ok((await st()).wiel < 0, 'Esc sluit het wiel');
  await toets('Escape'); ok((await st()).s === 'pauze', 'Esc opent het menu');
  await toets('e'); await toets('e'); ok((await st()).t === 'doen', 'E gaat twee tabbladen verder');
  await toets(']'); const na = await st(); ok(na.sub === 'mensen', '] gaat naar het volgende onderdeel');
  await toets('q'); ok((await st()).t === 'kaart', 'Q gaat terug');
  const a = await c.evalJs(`document.activeElement?.textContent`); await toets('ArrowRight'); await toets('ArrowDown'); const b = await c.evalJs(`document.activeElement?.closest('#stage')?document.activeElement.outerHTML.slice(0,80):''`); ok(b && b !== a, 'pijltjes verplaatsen de keuze');
  await klik(knop('Doen')); await klik(knop('Activiteiten')); await klik(knop('Hengelen')); ok(await c.evalJs(`document.querySelector('#stage h2')?.textContent==='Hengelen'`), 'een tegel vult het detail');
  await klik(knop('Vergelijk met nu')); ok((await st()).oud, 'Vergelijk toont het huidige scherm'); await klik(knop('Terug naar het voorstel'));
  await klik(knop('Bezit')); await klik(knop('Spullen')); const n = `document.querySelectorAll('#stage .grid button').length`; const voor = await c.evalJs(n);
  await klik(knop('Weggooien')); const kort = await c.evalJs(n); await klik(knop('Weggooien'), 1200); const [lang, mel] = await c.evalJs(`[${n},document.querySelector('#stage').innerText]`);
  ok(kort === voor, 'kort klikken op rood doet niets'); ok(/Weggegooid/i.test(mel) || lang < voor, 'vasthouden op rood voert uit');
  await klik(knop('Systeem')); await klik(knop('Instellingen')); const rij = `[...document.querySelectorAll('#stage .instel')].find((e)=>e.textContent.includes('Gloed'))`; const sw = rij + '.outerHTML'; const s0 = await c.evalJs(sw); await klik(rij); ok(s0 !== await c.evalJs(sw), 'een schakelaar schakelt');
  await klik(knop('HUD')); await klik(`document.querySelector('[data-b="c:samen"]')`); const stem = await c.evalJs(`document.querySelector('#stage').innerText`); await klik(`document.querySelector('#stage')`); await toets('j'); ok(stem !== await c.evalJs(`document.querySelector('#stage').innerText+document.querySelector('#stage .dots,.stipjes')?.outerHTML`), 'J stemt mee');
  const S = (x) => c.evalJs(`JSON.stringify(PROEF.S.${x})`), geld = () => c.evalJs('PROEF.geld'), op = (d) => `document.querySelector('#stage [data-a="${d}"]')`;
  await klik(knop('Winkels')); await klik(`document.querySelector('[data-b="w:snack"]')`); await klik(op('mand:snack:eierbal:1')); await klik(op('mand:snack:eierbal:1')); let g = await geld(); await klik(knop('Betalen')); ok(await geld() === g - 6, 'twee eierballen kosten zes euro');
  await klik(`document.querySelector('[data-b="w:tuning"]')`); await klik(op('tune:lak:rood')); await toets('e'); ok(await S('tc') === '"stripe"', 'E gaat naar het volgende onderdeel van de auto'); g = await geld(); await klik(knop('Monteren')); ok(await geld() === g - 60 && await S('autoWas.lak') === '"rood"', 'rode lak wordt gemonteerd en betaald');
  await klik(op('tune:stripe:racing')); await toets('Escape'); ok((await st()).s === 'spel' && await S('auto.stripe') === undefined, 'weglopen zonder te betalen laat de auto zoals hij was');
  await klik(knop('Winkels')); await klik(`document.querySelector('[data-b="w:auto"]')`); ok(await c.evalJs(`document.querySelector('#stage').innerText.includes('sparen')`), 'te duur zegt hoeveel je nog moet sparen');
  await klik(`document.querySelector('[data-b="w:kapper"]')`); await klik(op('trek:hair:curly')); g = await geld(); await klik(knop('Knippen')); ok(await geld() === g - 15, 'de kapper rekent alleen het nieuwe kapsel');
  await c.evalJs(`PROEF.S.scherm='pauze';PROEF.S.tab='bezit';PROEF.S.sub.bezit='kleding';PROEF.S.diep='';PROEF.S.plek='outfits';PROEF.teken()`); await klik(op('vast:1')); const v1 = await S('look.tammo.outer'); await klik(op('vast:3')); ok(v1 && v1 !== await S('look.tammo.outer'), 'een standaardoutfit wisselt met een klik');
  await klik(op('tab:bedrijven')); await klik(op('sub:boerderij')); await klik(op('kies:boer:erf')); ok(await c.evalJs(`document.querySelectorAll('#stage .erf').length===6`), 'boerderij toont het erf'); await klik(op('kies:boer:percelen')); await klik(op('kies:perceel:2')); await klik(op('naarakker:2')); ok(await c.evalJs(`document.querySelector('#stage .detail h2').textContent==='Aardappels'`), 'een perceel op de kaart brengt je naar dat veld'); await klik(op('sub:gebouw')); await klik(op('kies:huis:0')); await klik(op('diep:thuis')); await toets('Escape'); ok(!(await c.evalJs('PROEF.S.diep')) && (await st()).s === 'pauze', 'Esc gaat een stap terug');
  await klik(`document.querySelector('[data-toon="pauze:kaart"]')`); ok((await st()).t === 'kaart', 'Bekijk springt naar het scherm');
  // een klik ververst alleen wat verandert
  const tel = async (doe) => { await rust(); await c.evalJs(`(()=>{window.__an=[];window.__top=document.querySelector('.top');window.__zij=document.querySelector('.zij');window.__in=document.querySelector('.in');if(!window.__luister){window.__luister=1;document.addEventListener('animationstart',e=>{if(e.target.closest('#stage')&&!e.target.closest('.melding'))__an.push(e.target.className)},true)}})()`); await doe(); await rust(); return c.evalJs(`({an:__an.join(' ; '),n:__an.length,top:__top===document.querySelector('.top'),zij:__zij===document.querySelector('.zij'),blad:__in===document.querySelector('.in')})`); };
  await c.evalJs(`PROEF.S.scherm='pauze';PROEF.S.tab='bedrijven';PROEF.S.sub.bedrijven='boerderij';PROEF.S.diep='';PROEF.S.kies.boer='velden';PROEF.teken()`);
  let v = await tel(() => klik(op('kies:akker:3'))); ok(v.n === 0 && v.top && v.zij && v.blad && await c.evalJs(`document.querySelector('#stage .detail h2').textContent==='Uien'`), 'een veld kiezen ververst alleen het detail, zonder animatie '+JSON.stringify(v));
  v = await tel(() => klik(op('kies:boer:team'))); ok(v.n === 0 && v.top && v.zij && v.blad, 'wisselen binnen een blad geeft geen animatie');
  v = await tel(() => klik(op('sub:winkel'))); ok(v.n === 1 && v.top && v.zij && !v.blad, `een ander bedrijf beweegt alleen het blad (${v.n})`);
  v = await tel(() => klik(op('tab:kaart'))); ok(v.top, 'de bovenbalk blijft staan bij een ander tabblad');
  // de tab Bedrijven en snel openen
  const kopt = (t) => c.evalJs(`document.querySelector('#stage h2').textContent==='${t}'`), actiefTab = () => c.evalJs(`document.querySelector('.tab.op')?.textContent`);
  await klik(op('tab:bezit')); await toets('e'); ok(await actiefTab() === 'Bedrijven', 'E vanaf Bezit opent Bedrijven'); await klik(op('sub:burger')); ok(await kopt('Snackwagen') && await c.evalJs(`!document.querySelector('#stage [data-a="terug"]')`), 'links kies je een bedrijf, zonder extra laag'); await klik(op('tab:nu')); await klik(op('tab:bedrijven')); ok(await kopt('Snackwagen'), 'Bedrijven onthoudt waar je was'); await klik(op('tab:doen')); await klik(op('sub:spelers')); ok(await kopt('Voetbal'), 'voetballen staat onder Doen'); await klik(op('team:1:-1')); await klik(op('team:1:-1')); ok(await c.evalJs(`PROEF.S.duel[0]!==PROEF.S.duel[1]`), 'je speelt nooit tegen je eigen team'); await klik(op('aftrap')); ok((await st()).s === 'spel' && await S('scene') === '"wedstrijd"', 'een snelle wedstrijd begint meteen'); await toets('Escape'); ok(await kopt('Thuis tegen Oldambt'), 'Nu toont daarna voetbal'); await klik(op('competitie')); ok((await st()).s === 'spel' && await c.evalJs(`document.querySelector('#stage').innerText.includes('Oldambt')`), 'de volgende competitiewedstrijd kan meteen'); await toets('Escape'); await klik(op('snelpot')); ok(await kopt('Voetbal'), 'snel spelen kan ook vanaf Nu');
  await c.evalJs(`PROEF.S.club=false;PROEF.S.tab='bedrijven';PROEF.S.sub.bedrijven='club';PROEF.teken()`); ok(!(await c.evalJs(`!!document.querySelector('[data-a="sub:club"]')`)) && await kopt('Boerderij'), 'zonder club staat Club niet in het menu'); await klik(op('sub:bord')); await klik(op('kies:koop:4')); await klik(op('clubkoop')); ok(await kopt('Club') && await c.evalJs(`!!document.querySelector('[data-a="sub:club"]')`), 'een deel kopen zet Club in het menu'); await c.evalJs(`PROEF.S.deel=2;PROEF.S.kies.koop=0;1`); await klik(op('sub:burger')); await klik(knop('Verder spelen'));
  await toets('Tab'); await toets('Enter'); ok(await actiefTab() === 'Bedrijven' && await kopt('Snackwagen'), 'Tab en Enter openen je laatste bedrijf'); await toets('Escape'); ok((await st()).s === 'spel', 'terug gaat meteen het spel weer in');
  await c.evalJs(`PROEF.S.scherm='spel';PROEF.S.scene='voetbal';PROEF.teken()`); await toets('Escape'); ok((await st()).t === 'nu' && await kopt('Thuis tegen Oldambt'), 'na het voetballen toont Nu de wedstrijd'); await toets('Escape'); ok((await st()).s === 'spel', 'en nog een keer Esc is weer spelen');
  await c.evalJs(`PROEF.S.scene='trekker';PROEF.teken();PROEF.S.scene='rijden';PROEF.teken()`); await toets('Escape'); ok(await kopt('Bieten zijn rijp'), 'ook onderweg toont Nu je velden'); await klik(op('veld:2')); ok(await kopt('Boerderij') && await c.evalJs(`document.querySelector('#stage .detail h2').textContent==='Aardappels'`), 'een veld op Nu opent dat veld'); ok(await actiefTab() === 'Bedrijven', 'dat is dezelfde plek als de tab'); await klik(op('tab:nu')); await klik(op('naar:doen/verhaal')); ok((await st()).t === 'doen', 'het verhaal is een stap weg'); await klik(op('tab:nu')); ok(await kopt('Bieten zijn rijp'), 'even kijken verandert Nu niet'); await toets('Escape');
  await c.evalJs(`PROEF.S.set['interfaceNu beweegt mee']=false;1`); await toets('Escape'); ok(await kopt('Papieren wapens'), 'uitgezet toont Nu altijd het verhaal'); await c.evalJs(`delete PROEF.S.set['interfaceNu beweegt mee'];PROEF.S.scherm='spel';PROEF.S.scene='lopen';PROEF.teken()`);
  await klik(`[...document.querySelectorAll('#bar button')].find(b=>b.textContent==='Bieten rijp')`); await c.evalJs(`document.querySelector('#stage').parentElement.focus?.();1`); await klik(op('tip')); ok(await kopt('Boerderij'), 'de melding brengt je naar de boerderij'); await toets('Escape'); ok((await st()).s === 'spel', 'en terug');
  await slaap(900); // de pagina schuift nog zacht naar het vorige scherm
  for (const [sel, wil] of [['[data-winkel="tuning"]', 'winkel'], ['[data-laad="slapen"]', 'laden'], ['[data-diep="boerderij"]', 'pauze']]) { await klik(`document.querySelector('${sel}')`); ok((await st()).s === wil, 'knop in de uitleg opent ' + wil); await slaap(900); }
  await slaap(700);
  for (const [w, kleur] of [[1200, 'light'], [1200, 'dark'], [360, 'light']]) {
    await maat(w, 900, w < 500); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: kleur }] }); await slaap(300);
    const o = await c.evalJs(`[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight]`); ok(o[0] <= w, `pagina ${w} px ${kleur}: geen zijwaartse schuif (${o[0]})`);
    await foto(`pagina-${w}-${kleur}`, { captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: o[2], scale: 1 } });
  }
} finally { await c.close?.(); }
console.log(fout ? fout + ' fout' : 'alles goed'); process.exit(fout ? 1 : 0);

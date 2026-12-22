// Bedient het prototype in een eigen headless Chrome met echte toetsen en muis: navigatie, vasthouden, stemmen, vergelijken en de pagina op smal scherm.
// Draaien: node docs/ui-prototype-21-12/bediening.mjs [uitvoermap]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url)); const uit = process.argv[2]; if (uit) fs.mkdirSync(uit, { recursive: true });
const c = await launchChrome({ debugPort: 9188, profileDir: tmpProfile('gde-uibedien'), url: pathToFileURL(path.join(hier, 'index.html')).href, args: ['--window-size=1400,900'] });
const slaap = (ms) => new Promise((r) => setTimeout(r, ms)); let fout = 0;
const ok = (v, t) => { console.log((v ? 'ok   ' : 'FOUT ') + t); if (!v) fout++; };
const maat = (w, h, mobile = false) => c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
const KC = { Enter: 13, Escape: 27, Tab: 9, ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40 };
const toets = async (key, ms = 0) => { const windowsVirtualKeyCode = KC[key] || key.toUpperCase().charCodeAt(0); const d = { key, code: KC[key] ? key : 'Key' + key.toUpperCase(), windowsVirtualKeyCode };
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', ...d, ...(key === 'Enter' ? { text: '\r' } : key.length === 1 ? { text: key } : {}) }); if (ms) await slaap(ms); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...d }); await slaap(120); };
const klik = async (sel, ms = 0) => { const p = await c.evalJs(`(()=>{const e=${sel};if(!e)return null;e.scrollIntoView({block:'center',behavior:'instant'});const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})()`); if (!p) { ok(false, 'niet gevonden: ' + sel); return; }
  const m = (type) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await m('mousePressed'); if (ms) await slaap(ms); await m('mouseReleased'); await slaap(150); };
const st = () => c.evalJs(`({s:PROEF.S.scherm,t:PROEF.S.tab,sub:PROEF.S.sub[PROEF.S.tab]||'',vel:PROEF.S.vel,oud:PROEF.S.oud,wiel:PROEF.S.wiel})`);
const knop = (t) => `[...document.querySelectorAll('#stage button,#bar button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)}))`;
const foto = async (naam, extra = {}) => { if (uit) fs.writeFileSync(path.join(uit, naam + '.jpg'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, ...extra })).result.data, 'base64')); };
try {
  await maat(1200, 900); await slaap(700);
  await klik(knop('Nieuw spel')); ok((await st()).vel === 'nieuw', 'Nieuw spel opent het blad');
  await toets('Escape'); ok(!(await st()).vel, 'Esc sluit het blad');
  await klik(knop('Doorgaan')); ok((await st()).s === 'spel', 'Doorgaan start het spel');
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
  await klik(knop('Weggooien')); const kort = await c.evalJs(n); await klik(knop('Weggooien'), 1300); const lang = await c.evalJs(n) ; const mel = await c.evalJs(`document.querySelector('#stage').innerText`);
  ok(kort === voor, 'kort klikken op rood doet niets'); ok(/Weggegooid/i.test(mel) || lang < voor, 'vasthouden op rood voert uit');
  await klik(knop('Systeem')); await klik(knop('Instellingen')); const rij = `[...document.querySelectorAll('#stage .instel')].find((e)=>e.textContent.includes('Gloed'))`; const sw = rij + '.outerHTML'; const s0 = await c.evalJs(sw); await klik(rij); ok(s0 !== await c.evalJs(sw), 'een schakelaar schakelt');
  await klik(knop('HUD')); await klik(`document.querySelector('[data-b="c:samen"]')`); const stem = await c.evalJs(`document.querySelector('#stage').innerText`); await klik(`document.querySelector('#stage')`); await toets('j'); ok(stem !== await c.evalJs(`document.querySelector('#stage').innerText+document.querySelector('#stage .dots,.stipjes')?.outerHTML`), 'J stemt mee');
  await klik(`document.querySelector('[data-toon="pauze:kaart"]')`); ok((await st()).t === 'kaart', 'Bekijk springt naar het scherm');
  await slaap(700);
  for (const [w, kleur] of [[1200, 'light'], [1200, 'dark'], [360, 'light']]) {
    await maat(w, 900, w < 500); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: kleur }] }); await slaap(300);
    const o = await c.evalJs(`[document.documentElement.scrollWidth,innerWidth,document.documentElement.scrollHeight]`); ok(o[0] <= w, `pagina ${w} px ${kleur}: geen zijwaartse schuif (${o[0]})`);
    await foto(`pagina-${w}-${kleur}`, { captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: o[2], scale: 1 } });
  }
} finally { await c.close?.(); }
console.log(fout ? fout + ' fout' : 'alles goed'); process.exit(fout ? 1 : 0);

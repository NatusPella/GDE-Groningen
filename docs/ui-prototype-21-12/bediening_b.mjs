// Bedient route B in een eigen headless Chrome: echte klikken en toetsen, het pauzeblad, wisselen, de opdrachten (kortste weg in beide indelingen),
// de nagebootste controller en de schakelaar in index.html. Draaien: node docs/ui-prototype-21-12/bediening_b.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
import { vrijePoort } from './standen.mjs';
const hier = path.dirname(fileURLToPath(import.meta.url)), url = (f) => pathToFileURL(path.join(hier, f)).href, slaap = (ms) => new Promise((r) => setTimeout(r, ms));
let fout = 0; const ok = (v, t) => { console.log((v ? 'ok   ' : 'FOUT ') + t); if (!v) fout++; };
const c = await launchChrome({ debugPort: await vrijePoort(), profileDir: tmpProfile('gde-uib' + process.pid), url: url('route-b.html'), args: ['--window-size=1400,900'] });
const js = (x) => c.evalJs(x), klaar = async () => { for (let i = 0; i < 80; i++) { if (await js('!!(window.PROEF&&PROEF.UIT.meting?.WINKEL&&(!/route-b/.test(location.pathname)||PROEF.B))').catch(() => 0)) return; await slaap(150); } throw new Error('laadt niet'); };
const rust = () => js(`(async()=>{const b=()=>new Promise(r=>requestAnimationFrame(r));await b();await b();for(let y=NaN,n=0;n<3;){await b();n=scrollY===y?n+1:0;y=scrollY}return 1})()`);
const muis = async (sel, ms = 0) => { await rust(); const p = await js(`(()=>{const e=${sel};if(!e)return null;const q=e.getBoundingClientRect();return[q.x+q.width/2,q.y+q.height/2]})()`); if (!p) return ok(false, 'niet gevonden: ' + sel); const m = (type) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await m('mousePressed'); if (ms) await slaap(ms); await m('mouseReleased'); await rust(); };
const op = (a, ms) => muis(`document.querySelector('#stage [data-a="${a}"]')`, ms);
const toets = async (key) => { const v = { Escape: 27, Backspace: 8, Tab: 9 }[key] || key.toUpperCase().charCodeAt(0), d = { key, windowsVirtualKeyCode: v }; await c.send('Input.dispatchKeyEvent', { type: 'keyDown', ...d }); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...d }); await rust(); };
const S = (x) => js(`PROEF.S.${x}`), kop = () => js(`document.querySelector('#stage h2')?.textContent`), tekst = () => js(`document.querySelector('#stage').innerText`);
try {
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false }); await c.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await klaar(); await slaap(300);
  ok(await js('PROEF.TABS.length') === 6, 'zes tabs');
  // de kortste weg per opdracht
  const weg = [[['Escape'], 'spel:trein', 'begin:trein'], [['Escape'], 'tab:bezit', 'zaak:boerderij', 'siloleeg'], [['Escape'], 'heelmenu', 'spel:voetbal', 'competitie'], [['Escape'], 'naar:spelen/verhaal', 'begin:verhaal']];
  for (let i = 0; i < 4; i++) { await muis(`(()=>{const e=document.querySelector('[data-taak="${i}"]');e.scrollIntoView({block:'center'});return e})()`); await rust(); await js(`document.getElementById('doos').scrollIntoView({block:'center'})`); for (const s of weg[i]) await (Array.isArray(s) ? toets(s[0]) : op(s)); const t = await js(`document.querySelectorAll('#taken li')[${i}].textContent`); ok(await js('PROEF.B.taak') === -1 && t.includes(`${weg[i].length} klikken`) && t.includes(`Kortste weg: ${weg[i].length}`), 'opdracht: ' + t); }
  // pauzeblad
  await js(`PROEF.B.zetSpeler('half');PROEF.DOE.begin('trein')`); await toets('Escape'); ok(await S('scherm') === 'kort', 'Esc tijdens een rit geeft het kleine blad'); await op('korttoets'); ok(/Hoorn/.test(await tekst()), 'Besturing toont de toetsen van de trein');
  await toets('Escape'); ok(await S('scherm') === 'spel', 'Esc gaat terug naar de rit'); await toets('Escape'); await op('halt'); ok(await S('scherm') === 'kort', 'kort klikken op Stoppen doet niets'); await op('halt', 1100); ok(await S('scherm') === 'spel' && await js(`PROEF.S.bewaard.trein==='Loppersum'`), 'vasthouden bewaart de rit');
  await toets('Escape'); ok(await S('scherm') === 'pauze' && /Bewaard bij Loppersum/.test(await tekst()), 'Nu zegt waar je was'); await op('begin:trein'); ok(await S('scene') === 'b_trein' && !(await js('PROEF.S.bewaard.trein')), 'Verder pakt de rit weer op');
  await js(`PROEF.DOE.spel('vracht','beurs')`); await op('begin:vracht'); ok(await js(`!!PROEF.S.bewaard.trein&&PROEF.S.rit==='vracht'`), 'een andere rit beginnen bewaart de vorige');
  await toets('Escape'); await op('extra:vracht'); ok(await kop() === 'Vracht', 'Vrachtbeurs vanaf het pauzeblad'); await toets('Backspace'); ok(await S('scherm') === 'pauze' && !(await S('diep')), 'Backspace gaat een stap terug'); await toets('Escape'); ok(await S('scherm') === 'spel', 'Esc sluit altijd');
  await js(`PROEF.S.rit='';PROEF.S.scene='lopen';PROEF.S.bezig='trein';PROEF.teken()`); await js(`PROEF.S.scene='rijden';PROEF.teken()`); ok(await S('bezig') === 'trein', 'alleen instappen wisselt niets');
  await js(`PROEF.DOE.spel('boer','velden')`); await js(`document.activeElement.blur()`); await js(`PROEF.DOE.zaak('boerderij')`); await op('spel:boer'); ok(await S('tab') === 'spelen' && await S('spel') === 'boer', 'van het kasboek naar het werk'); await op('zaak:boerderij'); ok(await S('tab') === 'bezit', 'en terug naar je zaak');
  await op('tab:spelen'); await op('sub:werk'); const voor = await js(`(window.__e=[...document.querySelectorAll('#stage .top,#stage .zij,#stage .blad')]).length`); await op('sub:sport'); ok(voor === 3 && await js('__e.every(e=>e.isConnected)'), 'wisselen van onderdeel laat balk en lijst staan');
  await muis(`document.querySelector('[data-b="sp:nieuw"]')`); ok(/Dichtbij/.test(await tekst()) && await js('!PROEF.TABS[3][3]'), 'een nieuwe speler ziet wat dichtbij is, zonder rode stip bij Bezit'); await op('tab:bezit'); ok(await kop() === 'Nog geen zaak', 'en een uitweg bij Bezit');
  await muis(`document.querySelector('[data-b="sp:vol"]')`); await js(`PROEF.S.kies.veldsoort='3';PROEF.DOE.spel('boer','velden')`); ok(/Nog 20/.test(await tekst()), 'vijfentwintig velden passen: vijf dichtbij en Nog 20');
  for (const [w, h] of [[1200, 0], [360, 0]]) { await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 500 }); await slaap(200); const b = await js('document.documentElement.scrollWidth'); ok(b <= w, `route B op ${w} px: geen zijwaartse schuif (${b})`); }
  // dezelfde opdrachten in de eerste indeling, en de schakelaar
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false }); await c.send('Page.navigate', { url: url('index.html') }); await slaap(400); await klaar();
  const wegA = [[['Escape'], 'tab:doen', 'sub:loopbanen', 'kies:vak:0', 'verder'], [['Escape'], 'tab:bedrijven', 'kies:boer:kas', 'toast:Alles uit de silo verkocht'], null, [['Escape'], 'naar:doen/verhaal', 'verder']], n = [5, 4, 0, 3];
  for (const i of [0, 1, 3]) { await js(`PROEF.S.scherm='spel';PROEF.S.scene='boer';PROEF.S.kies={};PROEF.S.sub={};PROEF.teken();document.getElementById('doos').scrollIntoView({block:'center'})`); await muis(`document.querySelector('#stage .bg')`); for (const s of wegA[i]) await (Array.isArray(s) ? toets(s[0]) : op(s)); ok(wegA[i].length === n[i], `eerste indeling, opdracht ${i + 1}: ${wegA[i].length} klikken`); }
  await js('scrollTo(0,0)'); await muis(`document.querySelector('[data-route="b"]')`); let hoog = 0; for (let i = 0; i < 60 && !hoog; i++) { await slaap(150); hoog = await js(`(()=>{const f=document.getElementById('routeb');return !f.hidden&&f.style.height?f.offsetHeight:0})()`); } ok(hoog > 1200 && hoog < 6000 && await js(`document.querySelector('main.pagina').hidden`), `de schakelaar toont route B (${hoog} px hoog)`);
  await muis(`document.querySelector('[data-route="a"]')`); ok(await js(`!document.querySelector('main.pagina').hidden&&document.getElementById('routeb').hidden`), 'en weer terug');
  for (const w of [360]) { await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: true }); await slaap(200); const b = await js('document.documentElement.scrollWidth'); ok(b <= w, `index op ${w} px: geen zijwaartse schuif (${b})`); }
  const ex = c.events.filter((e) => e.method === 'Runtime.exceptionThrown'); for (const e of ex) ok(false, e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text);
} finally { await c.close?.(); }
console.log(fout ? fout + ' fout' : 'alles goed'); process.exitCode = fout ? 1 : 0;

// Blijvende proefsessie voor wereld-beeld-QA (29-11): start het spel in headless Chrome met een wegwerpprofiel (localStorage-sleutels geblokkeerd),
// wacht op de wereld en luistert dan op <map>/cmd.js. Eerste regel 'SHOT <naam>' maakt een screenshot <map>/<naam>.png; anders wordt de JS
// uitgevoerd (async body, return = uitvoer in <map>/out.txt). 'STOP' sluit af.
//   GDE_STAGE_DIR=<stage>/game node scripts/qa/world_qa_repl.mjs --dir=<map> [--port=9151 --debug=9188]
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchChrome, tmpProfile } from './chrome_page_harness.mjs';
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIR = arg('dir', ''); const STAGE = process.env.GDE_STAGE_DIR || '';
if (!DIR || !STAGE) { console.log('--dir en GDE_STAGE_DIR zijn nodig'); process.exit(2); }
fs.mkdirSync(DIR, { recursive: true });
const port = Number(arg('port', 9151));
const srv = await startServer({ port, stageDir: STAGE });
const prof = tmpProfile('gde-wqa');
const c = await launchChrome({ debugPort: Number(arg('debug', 9188)), profileDir: prof, url: 'about:blank' });
const out = (s) => fs.writeFileSync(path.join(DIR, 'out.txt'), String(s));
try {
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const B=new Set(['gde-save-v1','gde-settings','gde-prestaties-v1']);const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(B.has(k))return;return o.call(this,k,v);};})();` });
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.navigate', { url: `http://localhost:${port}/index.html?startkeuze=alleen` });
  for (let i = 0; i < 120; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world && window.__debug.world.map && window.__scene3d)').catch(() => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
  await c.evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
    for(let i=0;i<300&&!document.body.classList.contains('game-started');i++){ if(i%30===5) for(const t of [window,document]){t.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));t.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',bubbles:true}));} await sleep(100);}
    const w=window.__debug.world; for(let i=0;i<25&&w.paused;i++){for(const t of [window,document]){t.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true}));t.dispatchEvent(new KeyboardEvent('keyup',{key:' ',code:'Space',bubbles:true}));} await sleep(500);}
    w.devInvuln=true; window.__debug.input.canLock=()=>false; if(document.pointerLockElement) document.exitPointerLock(); return 1;})()`, 300000);
  out('KLAAR');
  const cmd = path.join(DIR, 'cmd.js'); let laatst = '';
  for (;;) {
    await new Promise((r) => setTimeout(r, 600));
    let s = ''; try { s = fs.readFileSync(cmd, 'utf8'); } catch { continue; }
    if (!s || s === laatst) continue; laatst = s;
    const t = s.trim();
    if (t === 'STOP') break;
    if (t.startsWith('SHOT ')) { await c.shot(path.join(DIR, t.slice(5).trim() + '.png')); out('SHOT ok'); continue; }
    let uit; try { uit = await c.evalJs(`(async()=>{${s}})().then((v)=>typeof v==='string'?v:JSON.stringify(v))`, 600000); } catch (e) { uit = 'FOUT ' + e.message; }
    out(uit);
  }
} finally { await c.close(); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* blijft */ } }

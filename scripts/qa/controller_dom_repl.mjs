// Blijvende proefsessie voor de controlleraudit (29-11): start het spel één keer in headless Chrome (zoals controller_dom_audit.mjs), laadt het
// auditharnas en wacht dan op JS-opdrachten in <map>/cmd.js; de uitkomst komt in <map>/out.txt. Zo kost een proef seconden in plaats van minuten.
//   GDE_STAGE_DIR=<stage>/game node scripts/qa/controller_dom_repl.mjs --dir=<map> [--port=9150 --debug=9187]
// Stoppen: schrijf 'STOP' in <map>/cmd.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, launchChrome, tmpProfile } from './chrome_page_harness.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIR = arg('dir', ''); const STAGE = process.env.GDE_STAGE_DIR || '';
if (!DIR || !STAGE) { console.log('--dir en GDE_STAGE_DIR zijn nodig'); process.exit(2); }
fs.mkdirSync(DIR, { recursive: true });
const srv = await startServer({ port: Number(arg('port', 9150)), stageDir: STAGE });
const prof = tmpProfile('gde-ctl');
const c = await launchChrome({ debugPort: Number(arg('debug', 9187)), profileDir: prof, url: `http://localhost:${arg('port', 9150)}/index.html?startkeuze=alleen` });
try {
  for (let i = 0; i < 60; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world)').catch(() => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
  await c.evalJs(`(async()=>{${fs.readFileSync(path.join(HERE, 'controller_dom_audit.page.js'), 'utf8')}})()`);
  await c.evalJs(`window.__only='repl'; 0`);
  await c.evalJs(`(async()=>{${fs.readFileSync(path.join(HERE, 'controller_dom_audit.scenario.js'), 'utf8')}})()`, 900000);
  fs.writeFileSync(path.join(DIR, 'out.txt'), 'KLAAR');
  const cmd = path.join(DIR, 'cmd.js'); let laatst = '';
  for (;;) {
    await new Promise((r) => setTimeout(r, 700));
    let s = ''; try { s = fs.readFileSync(cmd, 'utf8'); } catch { continue; }
    if (!s || s === laatst) continue; laatst = s;
    if (s.trim() === 'STOP') break;
    let uit; try { uit = await c.evalJs(`(async()=>{${s}})().then((v)=>typeof v==='string'?v:JSON.stringify(v))`, 600000); } catch (e) { uit = 'FOUT ' + e.message; }
    fs.writeFileSync(path.join(DIR, 'out.txt'), String(uit));
  }
} finally { await c.close(); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* blijft */ } }

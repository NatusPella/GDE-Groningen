// Blijvende proefsessie op het echte spel in headless Chrome (geen Electron, geen nieuwe stage): start het spel met ?startkeuze=alleen,
// wacht op window.__debug en voert dan JS-opdrachten uit die in <map>/cmd.js staan; de uitkomst komt in <map>/out.txt.
// Een opdracht die 'SHOT:<bestand>' teruggeeft, krijgt een screenshot (PNG) op dat pad.
//   GDE_STAGE_DIR=<stage>/game node scripts/qa/game_repl.mjs --dir=<map> [--port=9160 --debug=9190] [--query=...]
// Stoppen: schrijf 'STOP' in <map>/cmd.js. Poort >= 9150 (9130 is van de eigenaar, 9000 nooit).
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchChrome, tmpProfile } from './chrome_page_harness.mjs';
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIR = arg('dir', ''); const STAGE = process.env.GDE_STAGE_DIR || '';
if (!DIR || !STAGE) { console.log('--dir en GDE_STAGE_DIR zijn nodig'); process.exit(2); }
fs.mkdirSync(DIR, { recursive: true });
const port = Number(arg('port', 9160));
const srv = await startServer({ port, stageDir: STAGE });
const prof = tmpProfile('gde-repl');
const c = await launchChrome({ debugPort: Number(arg('debug', 9190)), profileDir: prof, url: `http://localhost:${port}/index.html?startkeuze=alleen${arg('query', '')}` });
fs.writeFileSync(path.join(DIR, 'pids.txt'), String(c.pid));
try {
  for (let i = 0; i < 90; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world)').catch(() => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
  fs.writeFileSync(path.join(DIR, 'out.txt'), 'KLAAR');
  const cmd = path.join(DIR, 'cmd.js'); let laatst = '';
  for (;;) {
    await new Promise((r) => setTimeout(r, 500));
    let s = ''; try { s = fs.readFileSync(cmd, 'utf8'); } catch { continue; }
    if (!s || s === laatst) continue; laatst = s;
    if (s.trim() === 'STOP') break;
    let uit; try { uit = await c.evalJs(`(async()=>{${s}})().then((v)=>typeof v==='string'?v:JSON.stringify(v))`, 600000); } catch (e) { uit = 'FOUT ' + e.message; }
    if (typeof uit === 'string' && uit.startsWith('SHOT:')) { const f = uit.slice(5).trim(); await c.shot(f); uit = 'SHOT ok ' + f; }
    fs.writeFileSync(path.join(DIR, 'out.txt'), String(uit));
  }
} finally { await c.close(); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* blijft */ } }

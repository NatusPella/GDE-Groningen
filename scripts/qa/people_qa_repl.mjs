// Persistent headless-Chrome session for the people QA (29-11): boots the real game once (game/ of this checkout over an existing stage),
// then runs JS from <dir>/cmd.js and writes the result to <dir>/out.txt. The page can call `await __shot('name')` (CDP binding) to save a JPEG into <dir>/shots.
//   GDE_STAGE_DIR=<stage>/game node scripts/qa/people_qa_repl.mjs --dir=<map> [--port=9152 --debug=9188 --flags=...]
// Stop: write STOP into <dir>/cmd.js. Port >= 9150 (9130 belongs to the owner).
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchChrome, tmpProfile } from './chrome_page_harness.mjs';
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIR = arg('dir', ''); const STAGE = process.env.GDE_STAGE_DIR || '';
if (!DIR || !STAGE) { console.log('--dir and GDE_STAGE_DIR are required'); process.exit(2); }
fs.mkdirSync(path.join(DIR, 'shots'), { recursive: true });
const PORT = Number(arg('port', 9152));
const srv = await startServer({ port: PORT, stageDir: STAGE });
const prof = tmpProfile('gde-mensen');
const flags = arg('flags', 'perf&noattract&startkeuze=alleen&stil');
const c = await launchChrome({ debugPort: Number(arg('debug', 9188)), profileDir: prof, url: `http://localhost:${PORT}/index.html?${flags}`, args: ['--window-size=1280,720'] });
await c.send('Runtime.addBinding', { name: '__nodeShot' });
c.events.push = function (...a) { return Array.prototype.push.apply(this, a); };
const shotLoop = setInterval(async () => {
  while (c.events.length) {
    const e = c.events.shift();
    if (e.method === 'Runtime.bindingCalled' && e.params.name === '__nodeShot') {
      try { const d = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 }); fs.writeFileSync(path.join(DIR, 'shots', e.params.payload + '.jpg'), Buffer.from(d.result.data, 'base64')); } catch (err) { console.log('shot error', err.message); }
      await c.send('Runtime.evaluate', { expression: 'window.__shotDone=(window.__shotDone||0)+1' });
    }
  }
}, 100);
await c.evalJs(`window.__shot=(n)=>{const k=(window.__shotDone||0);window.__nodeShot(String(n));return new Promise((r)=>{const t=setInterval(()=>{if((window.__shotDone||0)>k){clearInterval(t);r(n)}},50)})}; 0`);
try {
  for (let i = 0; i < 90; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world && document.body.classList.contains("game-started"))').catch(() => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
  fs.writeFileSync(path.join(DIR, 'out.txt'), 'KLAAR');
  const cmd = path.join(DIR, 'cmd.js'); let laatst = '';
  for (;;) {
    await new Promise((r) => setTimeout(r, 500));
    let s = ''; try { s = fs.readFileSync(cmd, 'utf8'); } catch { continue; }
    if (!s || s === laatst) continue; laatst = s;
    if (s.trim() === 'STOP') break;
    let uit; try { uit = await c.evalJs(`(async()=>{${s}})().then((v)=>typeof v==='string'?v:JSON.stringify(v))`, 600000); } catch (e) { uit = 'FOUT ' + e.message; }
    fs.writeFileSync(path.join(DIR, 'out.txt'), String(uit));
  }
} finally { clearInterval(shotLoop); await c.close(); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* stays */ } }

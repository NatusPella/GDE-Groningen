// Het radiowiel en de hint in beeld, in headless Chrome met een gestagede game-map (30-11; geen Electron).
//   GDE_STAGE_DIR=<stage>/game node scripts/qa/radiowiel_chrome.mjs --out=<map> [--port=9170 --debug=9195]
// Het profiel staat in <map> (binnen de worktree; een profiel buiten de worktree geeft 'toegang geweigerd').
// Uitvoer: <map>/*.png en <map>/radiowiel_chrome.json met wat het spel zei (hint, vakken, middenregel).
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchChrome } from './chrome_page_harness.mjs';

const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const STAGE = process.env.GDE_STAGE_DIR ? path.resolve(process.env.GDE_STAGE_DIR) : '';
const OUT = path.resolve(arg('out', ''));
if (!STAGE || !arg('out', '')) { console.log('GDE_STAGE_DIR en --out zijn nodig'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const profile = path.join(OUT, `profiel-${process.pid}`);
fs.mkdirSync(profile, { recursive: true });
const srv = await startServer({ port: Number(arg('port', 9170)), stageDir: STAGE, gameDir: STAGE });
const c = await launchChrome({ debugPort: Number(arg('debug', 9195)), profileDir: profile, url: `http://localhost:${arg('port', 9170)}/index.html?startkeuze=alleen` });
const log = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const maat = async (w, h) => { await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(700); };
const snap = async (naam) => { await sleep(1500); await c.shot(path.join(OUT, naam + '.png')); fs.writeFileSync(path.join(OUT, 'radiowiel_chrome.json'), JSON.stringify(log, null, 1)); console.log('snap', naam); };
const KEYS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (type, k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true })); };
const tap = async (k, code, ms = 90) => { key('keydown', k, code); await sleep(ms); key('keyup', k, code); await sleep(150); };
`;
const page = (body) => c.evalJs(`(async()=>{${KEYS}${body}})().then((v)=>typeof v==='string'?v:JSON.stringify(v))`, 300000);
try {
  for (let i = 0; i < 120; i++) { if (await c.evalJs('!!(window.__debug && window.__debug.world)').catch(() => false)) break; await sleep(2000); }
  log.start = await page(`
    for (let i = 0; i < 60 && !window.__debug; i++) await sleep(1000);
    await sleep(1500); await tap('2', 'Digit2');
    for (let i = 0; i < 240 && !document.body.classList.contains('game-started'); i++) await sleep(500);
    for (let i = 0; i < 25 && window.__debug.world.paused; i++) { await tap(' ', 'Space'); await sleep(700); }
    const D = window.__debug; const w = D.world;
    const cine = await import('/js/cinematics.js');
    window.__skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
    w.devInvuln = true; D.input.canLock = () => false;
    if (document.pointerLockElement) document.exitPointerLock();
    w.clock = 14;
    const st = document.head.appendChild(document.createElement('style')); st.textContent = '#loading,#load-screen{display:none !important}';
    return 'ok ' + document.body.classList.contains('game-started');
  `);
  await maat(1280, 720);
  log.voet = await page(`
    let t0 = Date.now(), h = null;
    for (let i = 0; i < 12; i++) { h = document.getElementById('radio-hint'); if (h && !h.hidden) break; await sleep(2000); }
    return h ? { hidden: h.hidden, klasse: h.className, tekst: h.textContent, ms: Date.now() - t0 } : null;
  `);
  await snap('1-hint-te-voet');
  log.instap = await page(`
    const D = window.__debug; const w = D.world; const p = w.player;
    const auto = (w.vehicles || []).filter((v) => v && !v.isBoat && !v.isBike && !v.isHeli && !v.isPlane && !v.isBus && !v.dead).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!auto) return { fout: 'geen auto' };
    p.x = auto.x + 2; p.y = auto.y + 1; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
    await sleep(1500); p.enterVehicle(auto, w); await sleep(6000);
    const h = document.getElementById('radio-hint');
    return { inVehicle: !!p.inVehicle, hint: h ? { hidden: h.hidden, klasse: h.className, tekst: h.textContent } : null };
  `);
  await snap('2-hint-instappen');
  log.wiel = JSON.parse(await page(`
    key('keydown', 'n', 'KeyN'); for (let i = 0; i < 20 && !document.getElementById('radio-wiel'); i++) { key('keydown', 'n', 'KeyN'); await sleep(500); } await sleep(1500);
    const el = document.getElementById('radio-wiel');
    const vakken = [...document.querySelectorAll('#radio-wiel .rw-vak')].map((g) => g.getAttribute('aria-label'));
    const m = document.querySelector('#radio-wiel .rw-midden');
    return { open: !!el, vakken, midden: m ? m.innerText : null };
  `));
  await snap('3-wiel-1280x720');
  await maat(1920, 1080); await snap('4-wiel-1920x1080'); await maat(1280, 720);
  const n = (log.wiel.vakken || []).length;
  log.vak = [];
  for (let i = 0; i < n; i++) {
    const r = JSON.parse(await page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true })); await sleep(120); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true })); await sleep(1800);
      const s = document.querySelector('#radio-wiel .rw-vak.rw-sel'); const m = document.querySelector('#radio-wiel .rw-midden');
      return { sel: s ? s.getAttribute('aria-label') : null, midden: m ? m.innerText.replace(/\\n/g, ' | ') : null };`));
    log.vak.push(r);
    if (/^Uit/.test(r.sel || '')) await snap('5-wiel-uit');
    else if (/^Radio Noordkust/.test(r.sel || '')) await snap('6-wiel-noordkust');
  }
  log.sluit = await page(`key('keyup', 'n', 'KeyN'); await sleep(900); return { wielNog: !!document.getElementById('radio-wiel') && document.getElementById('radio-wiel').style.display !== 'none' };`);
  await snap('7-na-loslaten');
  await page('clearInterval(window.__skipper); return 1;');
} catch (e) { log.fout = String(e && e.message || e); } finally {
  fs.writeFileSync(path.join(OUT, 'radiowiel_chrome.json'), JSON.stringify(log, null, 1));
  await c.close(); srv.close();
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* blijft */ } process.exit(0); }, 3000);
}

// De webversie (Pages-indeling) als speler in headless Chrome (F4o, kwaliteitsronde 0.70): titelscherm, nieuw spel,
// de opening (zwarte beelden, overslaan), dan 2 minuten rijden met een route over de weg; console-fouten, laadtijden,
// tegelstreaming (netwerk), opslag (gde-* sleutels in een wegwerpprofiel), de radiokaart en het zenderwiel, opslaan en
// opnieuw laden. Mobiel: 412x915 met touch-emulatie en alleen aanrakingen (geen toetsen) waar een speler dat ook doet.
//   node scripts/web_rit.mjs [--mobiel] [--url=http://localhost:8794/GDE-Groningen/play/] [--out=.scr/webrit] [--rit=120]
// Vereist een lopende `node web/serve.mjs 8794 --prefix=/GDE-Groningen/` (een gebouwde web-dist). Nooit poort 9000.
// Rijden: de auto wordt via window.__debug aangewezen (player.enterVehicle) in plaats van ernaartoe te lopen; sturen en gas gaan
// daarna als speler (toetsen of de aanraakknoppen). Raakt geen echte opslag: eigen profielmap, na afloop weg.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { carControls, PathFollower, WedgeDetector } from '../game/js/botlogic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const MOBIEL = process.argv.includes('--mobiel');
const URL0 = arg('url', 'http://localhost:8794/GDE-Groningen/play/');
const OUT = path.resolve(ROOT, arg('out', `.scr/webrit-${MOBIEL ? 'mobiel' : 'desktop'}`));
const RIT_S = +arg('rit', '120');
const CDP = +arg('cdp', MOBIEL ? '9346' : '9345');
const CHROME = arg('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const PROFILE = path.join(ROOT, '.scr', `webrit-prof-${MOBIEL ? 'm' : 'd'}-${process.pid}`);
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = MOBIEL ? 412 : 1280, H = MOBIEL ? 915 : 720;

const report = { mode: MOBIEL ? 'mobiel 412x915 touch' : 'desktop 1280x720', url: URL0, stappen: [], console: [], failed: [], tiles: { requests: 0, bytes: 0, overTijd: [] }, marks: {}, rit: [] };
const stap = (ok, wat, extra = '') => { const l = `${ok ? 'ok  ' : 'FOUT'} ${wat}${extra !== '' ? ' - ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`; console.log(l); report.stappen.push(l); };

const chrome = spawn(CHROME, [`--remote-debugging-port=${CDP}`, `--user-data-dir=${PROFILE}`, '--headless=new', `--window-size=${W},${H}`,
  '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-extensions', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pend = new Map(); const handlers = [];
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; const t = setTimeout(() => { pend.delete(i); rej(new Error('CDP time-out ' + method)); }, 60000); pend.set(i, { res: (v) => { clearTimeout(t); res(v); }, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; };
const evq = async (expr, d = null) => { try { return await ev(expr); } catch (e) { return d; } };
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(r.data, 'base64')); };
const waitFor = async (expr, ms, label) => { const t = Date.now(); while (Date.now() - t < ms) { if (await evq(expr, false)) return Date.now() - t; await sleep(300); } stap(false, 'time-out: ' + label); return -1; };
// toetsen: elke keyDown krijgt een keyUp (AGENTS.md)
const KEYS = { w: ['w', 'KeyW', 87], a: ['a', 'KeyA', 65], s: ['s', 'KeyS', 83], d: ['d', 'KeyD', 68], n: ['n', 'KeyN', 78], ' ': [' ', 'Space', 32], Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27], m: ['m', 'KeyM', 77] };
const held = new Set();
const keyDown = async (k, rep = false) => { const [key, code, vk] = KEYS[k]; held.add(k); await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, autoRepeat: rep, text: key.length === 1 ? key : undefined }); };
const keyUp = async (k) => { const [key, code, vk] = KEYS[k]; held.delete(k); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk }); };
const press = async (k, ms = 60) => { await keyDown(k); await sleep(ms); await keyUp(k); };
const releaseKeys = async () => { for (const k of [...held]) await keyUp(k); };
// aanrakingen
const fingers = new Map();
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const fDown = async (fid, x, y) => { fingers.set(fid, { id: fid, x, y }); await touch('touchStart', [...fingers.values()]); };
const fMove = async (fid, x, y) => { fingers.set(fid, { id: fid, x, y }); await touch('touchMove', [...fingers.values()]); };
const fUp = async (fid) => { const f = fingers.get(fid); if (!f) return; fingers.delete(fid); await touch('touchEnd', [f]).catch(() => {}); };
const center = (sel) => evq(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; let sx = 0, sy = 0, n = 0;
  for (let y = 3; y < innerHeight; y += 6) for (let x = 3; x < innerWidth; x += 6) { const h = document.elementFromPoint(x, y); if (h && (h === el || el.contains(h))) { sx += x; sy += y; n++; } }
  return n ? { x: sx / n, y: sy / n } : null; })()`);
const tapEl = async (sel, ms = 80) => { const c = await center(sel); if (!c) return false; await fDown(90, c.x, c.y); await sleep(ms); await fUp(90); return true; };
const btnSel = async (re) => evq(`(() => { const e = [...document.querySelectorAll('#touch-ui .t-btn')].find((e) => ${re}.test(e.getAttribute('aria-label') || '')); if (!e) return null; e.id = e.id || ('tb-' + Math.random().toString(36).slice(2)); return '#' + e.id; })()`);

async function cleanup() {
  try { await releaseKeys(); } catch {}
  for (const f of [...fingers.keys()]) { try { await fUp(f); } catch {} }
  try { ws && ws.close(); } catch {}
  try { chrome.kill(); } catch {}
  await sleep(1500);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch {}
}

try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${CDP}/json`)).json(); } catch { await sleep(250); } }
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } else handlers.forEach((h) => h(d)); };
  const reqs = new Map();
  let t0 = Date.now();
  handlers.push((d) => {
    const p = d.params;
    if (d.method === 'Network.requestWillBeSent') reqs.set(p.requestId, { url: p.request.url });
    else if (d.method === 'Network.responseReceived') { if (p.response.status >= 400) report.failed.push(`${p.response.status} ${p.response.url}`); }
    else if (d.method === 'Network.loadingFinished') { const r = reqs.get(p.requestId); if (r && /\/world\//.test(r.url)) { report.tiles.requests++; report.tiles.bytes += p.encodedDataLength; } }
    else if (d.method === 'Network.loadingFailed') { const r = reqs.get(p.requestId); if (!(p.canceled)) report.failed.push(`FAILED ${r && r.url} ${p.errorText}`); }
    else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) report.console.push(`[${Math.round((Date.now() - t0) / 1000)}s] ${p.type}: ${p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`);
    else if (d.method === 'Runtime.exceptionThrown') report.console.push(`[${Math.round((Date.now() - t0) / 1000)}s] exception: ` + ((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text).slice(0, 400));
    else if (d.method === 'Log.entryAdded' && p.entry.level === 'error') report.console.push(`[${Math.round((Date.now() - t0) / 1000)}s] log: ${p.entry.text} ${p.entry.url || ''}`.slice(0, 300));
  });
  for (const m of ['Network.enable', 'Runtime.enable', 'Log.enable', 'Page.enable']) await send(m);
  if (MOBIEL) {
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2.625, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
  }
  // de zwartbeeldcontrole van het spel (blackframe.js) vanaf het begin aan
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__blackCheck = true; window.__zicht = (re) => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!re.test(n.nodeValue)) continue; let e = n.parentElement, ok = true; for (let x = e; x && ok; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) ok = false; } if (ok && e.getClientRects().length) return true; } return false; };` });

  // --- 1. laden tot het startmenu ---
  t0 = Date.now();
  await send('Page.navigate', { url: URL0 });
  let menuAt = -1, naam = false, intro = false, tik = false, nieuws = false;
  while (Date.now() - t0 < 300000) {
    const st = await evq(`(() => ({ naam: !!document.querySelector('input[placeholder="Je naam"]'), skip: __zicht(/over te slaan/), tik: __zicht(/Tik om te beginnen/) && !document.querySelector('[data-hm]'),
      nieuws: !!document.querySelector('.ss-news:not([hidden])'), menu: !!document.querySelector('[data-hm="nieuw"]') && __zicht(/Nieuw spel/) && !__zicht(/over te slaan/) }))()`, {});
    if (st.naam) {
      naam = true; report.marks.naamvraagS = Math.round((Date.now() - t0) / 100) / 10; await shot('01-naamvraag');
      await ev(`(()=>{const i=document.querySelector('input[placeholder="Je naam"]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,'Proefspeler');i.dispatchEvent(new Event('input',{bubbles:true}));const c=document.querySelector('.os-consent-vink');if(c&&c.checked)c.click();})()`);
      if (MOBIEL) await tapEl('[data-doorgaan]'); else await ev(`document.querySelector('[data-doorgaan]').click()`);
      await sleep(1500); continue;
    }
    if (st.skip) { if (!intro) { intro = true; await sleep(2500); await shot('02-introfilm'); }
      if (MOBIEL) { const c = { x: W / 2, y: H / 2 }; await fDown(91, c.x, c.y); await sleep(2600); await fUp(91); } else { await keyDown(' '); for (let i = 0; i < 9; i++) { await sleep(300); await keyDown(' ', true); } await keyUp(' '); }
      continue; }
    if (st.tik) { tik = true; await fDown(92, 60, 300); await sleep(80); await fUp(92); await sleep(1200); continue; }
    if (st.nieuws) { nieuws = true; if (MOBIEL) await tapEl('.ss-news-close'); else await ev(`document.querySelector('.ss-news-close').click()`); await sleep(1000); continue; }
    if (st.menu) { menuAt = Date.now() - t0; break; }
    await sleep(500);
  }
  report.marks.menuS = menuAt < 0 ? null : Math.round(menuAt / 100) / 10;
  report.marks.loadMarks = await evq('JSON.stringify(window.__loadMarks||{})');
  stap(menuAt > 0, 'startmenu bereikt', { s: report.marks.menuS, naamvraag: naam, introfilm: intro, tikOmTeBeginnen: tik, nieuws });
  await sleep(2000);
  await shot('03-menu');
  report.marks.menuItems = await evq(`[...document.querySelectorAll('#start-screen [data-hm], #start-screen .sp-menu button')].map(e=>e.textContent.trim()).join(' | ')`);

  // --- 2. nieuw spel: de opening (cutscene-begin en de binnenset) ---
  const tNew = Date.now();
  if (MOBIEL) await tapEl('[data-hm="nieuw"]'); else { await ev(`document.querySelector('[data-hm="nieuw"]').focus()`); await press('Enter'); }
  // de keuze hoe pittig (moeilijkheid) en eventuele andere vragen voor het begin: Standaard, als speler (tik of Enter)
  let gestart = -1, keuzes = [];
  while (Date.now() - tNew < 120000) {
    if (await evq(`document.body.classList.contains('game-started')`, false)) { gestart = Date.now() - tNew; break; }
    const k = await evq(`(() => { const b = document.querySelector('.dk-keuze[data-niveau="standaard"]'); return b && b.getClientRects().length ? 'standaard' : null; })()`);
    if (k) { keuzes.push(k); await shot('03b-moeilijkheid'); if (MOBIEL) await tapEl('.dk-keuze[data-niveau="standaard"]'); else { await ev(`document.querySelector('.dk-keuze[data-niveau="standaard"]').focus()`); await press('Enter'); } await sleep(1500); continue; }
    await sleep(500);
  }
  if (gestart < 0) report.marks.vastNaNieuw = await evq('document.body.innerText.slice(0, 400)');
  report.marks.keuzesVoorStart = keuzes;
  stap(gestart >= 0, 'Nieuw spel start het spel', Math.round(gestart / 100) / 10 + ' s');
  // eerste filmbeelden: om de 1,5 s een beeld tot 9 s, met de scène en of het beeld zwart is
  const filmlog = [];
  for (let i = 0; i < 6; i++) {
    await sleep(1500);
    const f = await evq(`(() => { const c = document.getElementById('cine'); const s = window.__story && window.__story.current && window.__story.current(); return { cine: !!(c && c.classList.contains('active')), step: s && s.id, binnen: !!(window.__debug && window.__debug.world && (window.__debug.world.interior || window.__debug.world.indoor || window.__debug.world.binnen)), zwart: (window.__blackFrames || []).length, t: Math.round(performance.now()) }; })()`, {});
    filmlog.push(f);
    await shot(`04-opening-${i}`);
  }
  report.marks.opening = filmlog;
  report.marks.blackFramesOpening = await evq('(window.__blackFrames || []).slice(0, 20)');
  stap(filmlog.some((f) => f.cine), 'de opening speelt een filmpje', filmlog.map((f) => `${f.step}:${f.cine ? 'film' : '-'}`).join(' '));
  stap(!(report.marks.blackFramesOpening || []).length, 'geen zwarte beelden in het begin van de opening (blackframe.js)', (report.marks.blackFramesOpening || []).length);
  // overslaan tot de speler zelf speelt
  for (let i = 0; i < 25; i++) {
    const s = await evq(`(() => { const c = document.getElementById('cine'); return { cine: !!(c && c.classList.contains('active')), step: window.__story && window.__story.current() && window.__story.current().id }; })()`, {});
    if (!s.cine && s.step && s.step !== 'M00') break;
    if (s.cine) { if (MOBIEL) { const b = await btnSel('/overslaan/i'); const c = b && await center(b); if (c) { await fDown(93, c.x, c.y); await sleep(2400); await fUp(93); } else await sleep(1500); } else { await keyDown(' '); for (let k = 0; k < 8; k++) { await sleep(300); await keyDown(' ', true); } await keyUp(' '); } }
    await sleep(1500);
  }
  const naOpening = await evq(`(() => { const w = __debug.world, p = w.player; return { step: __story.current() && __story.current().id, x: Math.round(p.x), y: Math.round(p.y), keys: Object.keys(w).filter((k) => /interior|indoor|binnen|scene|set/i.test(k)).slice(0, 20) }; })()`, {});
  stap(!!naOpening.step && naOpening.step !== 'M00', 'na de opening speelt de speler zelf (eerste verhaalstap)', naOpening);
  await sleep(1500);
  await shot('05-na-opening');
  report.marks.blackFramesNaOpening = await evq('(window.__blackFrames || []).length');

  // --- 3. opslag: welke gde-sleutels staan er (in het wegwerpprofiel) ---
  report.marks.opslagNaStart = await evq(`Object.keys(localStorage).filter((k) => /^g[dt]e/.test(k)).map((k) => k + ':' + (localStorage.getItem(k) || '').length)`);
  stap((report.marks.opslagNaStart || []).every((k) => /^gde/.test(k)), 'alle sleutels heten gde-* (geen oude gte-*)', report.marks.opslagNaStart);

  // --- 4. rijden: een auto in de buurt, 2 minuten over de weg naar een verre geparkeerde auto ---
  const pick = await evq(`(() => { const w = __debug.world, p = w.player; const c = (w.vehicles || []).filter((q) => !q.wrecked && !q.isBoat && !q.isHeli && !q.isPlane && !q.isBike && !q.isBus && !q.isTrain && !q.driver).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d);
    if (!c.length) return null; const v = c[0].q; p.enterVehicle(v, w); return { d: Math.round(c[0].d), n: c.length }; })()`);
  await sleep(2500);
  const inAuto = await evq('!!__debug.world.player.inVehicle');
  stap(inAuto, 'in een auto (dichtstbijzijnde, via __debug aangewezen)', pick);
  let ritOk = false;
  if (inAuto) {
    // N: de radiokaart; vasthouden: het zenderwiel (desktop) of Meer > Radio en Meer > Zenders (mobiel)
    if (MOBIEL) {
      await sleep(800);
      await tapEl('#touch-ui .t-more'); await sleep(400);
      const meer = await evq(`[...document.querySelectorAll('#touch-ui .t-panel .t-btn')].map((e) => e.getAttribute('aria-label'))`);
      stap((meer || []).includes('Radio') && (meer || []).includes('Zenders'), 'Meer heeft Radio en Zenders in de auto', meer);
      await shot('06-meer-open');
      const rb = await btnSel('/^Radio$/'); const rc = rb && await center(rb);
      if (rc) { await fDown(94, rc.x, rc.y); await sleep(90); await fUp(94); }
      await sleep(900);
      report.marks.radiokaart = await evq(`(() => { const k = document.getElementById('radio-kaart'); if (!k) return null; const r = k.getBoundingClientRect(); const bs = [...document.querySelectorAll('#touch-ui .t-btn')].map((b) => ({ n: b.getAttribute('aria-label'), r: b.getBoundingClientRect() })).filter((b) => b.r.width > 0);
        const over = bs.filter((b) => !(b.r.right <= r.left || r.right <= b.r.left || b.r.bottom <= r.top || r.bottom <= b.r.top)).map((b) => b.n);
        return { on: k.classList.contains('on'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), tekst: k.innerText.replace(/\\s+/g, ' ').slice(0, 80), over }; })()`);
      stap(report.marks.radiokaart && report.marks.radiokaart.on, 'Radio (tik) toont de zenderkaart', report.marks.radiokaart);
      stap(report.marks.radiokaart && !report.marks.radiokaart.over.length, 'de zenderkaart ligt niet onder een aanraakknop', report.marks.radiokaart && report.marks.radiokaart.over);
      await shot('07-radiokaart');
      await tapEl('#touch-ui .t-more'); await sleep(400);
      const zb = await btnSel('/^Zenders$/'); const zc = zb && await center(zb);
      if (zc) { await fDown(95, zc.x, zc.y); await sleep(90); await fUp(95); }
      await sleep(700);
      const wiel = await evq(`(() => { const w = document.getElementById('radio-wiel'); return !!w && w.classList.contains('rw-open') && w.style.display !== 'none'; })()`);
      stap(wiel, 'Zenders opent het zenderwiel in het spel', wiel);
      await shot('08-zenderwiel');
      // een tik op Uit zet de radio uit
      const uit = await center('#radio-wiel .rw-vak.rw-uit');
      if (uit) { await fDown(96, uit.x, uit.y); await sleep(80); await fUp(96); }
      await sleep(800);
      stap(await evq(`(async () => !(await import('./js/radio.js')).radioIsOn())()`), 'een tik op Uit zet de radio uit', '');
    } else {
      await press('n'); await sleep(900);
      report.marks.radiokaart = await evq(`(() => { const k = document.getElementById('radio-kaart'); if (!k) return null; const r = k.getBoundingClientRect(); return { on: k.classList.contains('on'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), tekst: k.innerText.replace(/\\s+/g, ' ').slice(0, 80) }; })()`);
      stap(report.marks.radiokaart && report.marks.radiokaart.on, 'N toont de zenderkaart', report.marks.radiokaart);
      await shot('07-radiokaart');
      await keyDown('n'); for (let i = 0; i < 4; i++) { await sleep(200); await keyDown('n', true); } await sleep(200);
      const wiel = await evq(`(() => { const w = document.getElementById('radio-wiel'); return !!w && w.classList.contains('rw-open') && w.style.display !== 'none'; })()`);
      await shot('08-zenderwiel');
      await keyUp('n'); await sleep(500);
      stap(wiel, 'N vasthouden opent het zenderwiel', wiel);
      if (await evq(`!!document.querySelector('#radio-wiel.rw-open')`)) await press('Escape');
    }
    // rijden
    // een doel op ca. 1,2 km in de eerste richting waarvoor routing.js een route over de weg vindt
    const plan = await evq(`import('./js/routing.js').then((R) => { const v = __debug.world.player.inVehicle; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const b = [v.x + Math.cos(a) * 1200, v.y + Math.sin(a) * 1200];
      const r = R.planLandRoute(__debug.world.map, 'drive', [v.x, v.y], b); if (r && r.pts && r.pts.length > 3) { const e = r.pts[r.pts.length - 1]; return { doel: { x: e[0], y: e[1], d: Math.round(Math.hypot(e[0] - v.x, e[1] - v.y)) }, pts: r.pts }; } } return null; }).catch((e) => ({ fout: e.message }))`);
    const doel = plan && plan.doel, pts = plan && plan.pts;
    stap(Array.isArray(pts), 'route over de weg gepland', doel ? { afstand: Math.round(doel.d), punten: Array.isArray(pts) ? pts.length : pts } : 'geen doel');
    const follower = new PathFollower(Array.isArray(pts) ? [...pts, [doel.x, doel.y]] : [[doel ? doel.x : 0, doel ? doel.y : 0]], { reach: 7 });
    const wedge = new WedgeDetector();
    const tRit = Date.now();
    let start = null, eind = null, maxV = 0, afstand = 0, vorige = null, klem = 0;
    let gas = null, stickOn = false; const org = MOBIEL ? { x: Math.round(W * 0.25), y: Math.round(H * 0.45) } : { x: 110, y: H - 230 }; // de stickzone: links, boven de knoppen
    const tilesStart = report.tiles.requests;
    while (Date.now() - tRit < RIT_S * 1000) {
      const f = await evq(`(() => { const w = __debug.world, v = w.player.inVehicle; if (!v) return null; return { x: v.x, y: v.y, angle: v.angle, speed: v.speed || 0, t: w.time, fps: Math.round(1000 / Math.max(1, (__debug.frameStats || {}).frameMs || 16)), cine: !!document.querySelector('#cine.active'), pauze: !!w.paused }; })()`);
      if (!f) { stap(false, 'uit de auto tijdens het rijden'); break; }
      if (!start) start = f;
      if (vorige) afstand += Math.hypot(f.x - vorige.x, f.y - vorige.y);
      vorige = f; maxV = Math.max(maxV, f.speed); eind = f;
      if (report.rit.length === 0 || Date.now() - tRit - report.rit[report.rit.length - 1].ms > 5000) report.rit.push({ ms: Date.now() - tRit, x: Math.round(f.x), y: Math.round(f.y), v: +f.speed.toFixed(1), fps: f.fps, tegels: report.tiles.requests - tilesStart });
      if (f.cine || f.pauze) { await releaseKeys(); await sleep(1000); continue; }
      const aim = follower.next({ x: f.x, y: f.y }) || (doel ? { x: doel.x, y: doel.y } : { x: f.x + 10, y: f.y });
      const c = carControls({ x: f.x, y: f.y, angle: f.angle, speed: f.speed }, aim, { stopAt: false, top: 16 });
      let steer = c.steer, thr = c.throttle;
      if (wedge.update(f.t, f.speed, thr)) { wedge.reset(); klem++; steer = -Math.sign(steer || 1); thr = -1; }
      if (MOBIEL) {
        const gs = await btnSel(thr >= 0 ? '/^Gas$/' : '/^(Rem|Achteruit)$/');
        const gc = gs && await center(gs);
        if (gc && (!gas || gas.sel !== gs)) { if (gas) await fUp(gas.fid); gas = { sel: gs, fid: 30 + (thr >= 0 ? 0 : 1) }; await fDown(gas.fid, gc.x, gc.y); }
        if (!stickOn) { await fDown(1, org.x, org.y); stickOn = true; }
        await fMove(1, org.x + Math.max(-1, Math.min(1, steer)) * 50, org.y);
      } else {
        if (thr > 0.1) { if (!held.has('w')) await keyDown('w'); if (held.has('s')) await keyUp('s'); } else if (thr < -0.1) { if (!held.has('s')) await keyDown('s'); if (held.has('w')) await keyUp('w'); } else { if (held.has('w')) await keyUp('w'); if (held.has('s')) await keyUp('s'); }
        if (steer < -0.25) { if (!held.has('a')) await keyDown('a'); if (held.has('d')) await keyUp('d'); } else if (steer > 0.25) { if (!held.has('d')) await keyDown('d'); if (held.has('a')) await keyUp('a'); } else { if (held.has('a')) await keyUp('a'); if (held.has('d')) await keyUp('d'); }
      }
      if (Date.now() - tRit > 30000 && !report.marks.shot30) { report.marks.shot30 = true; await shot('09-rijden-30s'); }
      if (Date.now() - tRit > 90000 && !report.marks.shot90) { report.marks.shot90 = true; await shot('10-rijden-90s'); }
      await sleep(250);
    }
    await releaseKeys(); if (gas) await fUp(gas.fid); if (stickOn) await fUp(1);
    report.marks.ritAfstandM = Math.round(afstand); report.marks.ritMaxV = +maxV.toFixed(1); report.marks.ritKlem = klem;
    report.marks.ritTegelverzoeken = report.tiles.requests - tilesStart;
    ritOk = afstand > 300;
    stap(ritOk, `${RIT_S} s gereden`, { afstand: Math.round(afstand), maxV: +maxV.toFixed(1), klem, tegelverzoeken: report.tiles.requests - tilesStart, fps: report.rit.map((r) => r.fps) });
    await shot('11-na-rit');
  }

  // --- 5. opslaan via het pauzemenu, herladen, Doorgaan ---
  const snap = () => evq(`(() => { const w = __debug.world, p = w.player, q = p.inVehicle || p; return { x: Math.round(q.x), y: Math.round(q.y), money: w.money, step: __story.current() && __story.current().id }; })()`, {});
  const voor = await snap();
  if (MOBIEL) await tapEl('#touch-ui .t-pause'); else await press('Escape');
  stap((await waitFor(`!!document.querySelector('#pause-menu.visible')`, 15000, 'pauzemenu')) >= 0, 'pauzemenu open');
  await sleep(600);
  await ev(`document.querySelector('#pause-menu [data-action="save"]').scrollIntoView({ block: 'center' })`);
  await sleep(500);
  if (MOBIEL) await tapEl('#pause-menu [data-action="save"]'); else await ev(`document.querySelector('#pause-menu [data-action="save"]').click()`);
  await sleep(2500);
  await shot('12-opgeslagen');
  report.marks.opslagNaOpslaan = await evq(`Object.keys(localStorage).filter((k) => /^g[dt]e/.test(k)).map((k) => k + ':' + (localStorage.getItem(k) || '').length)`);
  const saveKey = await evq(`Object.keys(localStorage).find((k) => /^gde-save-v1/.test(k)) || ''`);
  stap(!!saveKey, 'Opslaan schrijft een gde-save-v1-sleutel', saveKey);
  t0 = Date.now();
  await send('Page.reload', { ignoreCache: false });
  const cont = await waitFor(`!!document.querySelector('[data-hm="doorgaan"]') && !__zicht(/over te slaan/)`, 240000, 'Doorgaan na herladen');
  report.marks.herladenTotMenuS = cont < 0 ? null : Math.round(cont / 100) / 10;
  if (await evq(`!!document.querySelector('.ss-news:not([hidden])')`)) { if (MOBIEL) await tapEl('.ss-news-close'); else await ev(`document.querySelector('.ss-news-close').click()`); await sleep(800); }
  if (MOBIEL) await tapEl('[data-hm="doorgaan"]'); else { await ev(`document.querySelector('[data-hm="doorgaan"]').focus()`); await press('Enter'); }
  await waitFor(`document.body.classList.contains('game-started')`, 120000, 'spel na Doorgaan');
  await sleep(6000);
  const na = await snap();
  stap(na.step === voor.step && Math.abs((na.money || 0) - (voor.money || 0)) < 1 && Math.hypot(na.x - voor.x, na.y - voor.y) < 60, 'na herladen: zelfde stap, geld en plek', { voor, na });
  await shot('13-na-herladen');
  report.marks.zwarteBeeldenTotaal = await evq('(window.__blackFrames || []).length');
} catch (e) {
  stap(false, 'fout in de rit: ' + (e && e.stack || e));
} finally {
  fs.writeFileSync(path.join(OUT, 'rapport.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify({ marks: report.marks, console: report.console.slice(0, 40), consoleAantal: report.console.length, failed: report.failed.slice(0, 20), tiles: report.tiles }, null, 1));
  await cleanup();
}
process.exit(report.stappen.some((l) => l.startsWith('FOUT')) ? 1 : 0);

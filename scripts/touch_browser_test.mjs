// De aanraaklaag in een echte (headless) Chrome met telefoonemulatie: de echte touch.js tegen een nagebootste wereld,
// zonder het spel, de wereld of Electron. Per scherm (telefoon staand en liggend, kleine telefoon, tablet) en per
// voertuigsoort bewijst dit met echte aanrakingen (Input.dispatchTouchEvent) dat:
//   - elke knop >= 48 px raakvlak heeft, binnen de veilige randen blijft en niets over elkaar ligt;
//   - de stick en een knop tegelijk werken (multi-touch) en loslaten alles loslaat;
//   - de pagina niet scrolt of zoomt en een lang indrukken geen contextmenu opent;
//   - (F4o) Zenders achter Meer opent het echte zenderwiel (actionradialui.js), dat binnen het scherm past, vakken van >= 48 px heeft,
//     een tik op een vak kiest en een tik naast het wiel sluit.
// Schrijft beelden naar .scr/mobiel-touch/ (uit te zetten met --geen-beeld). Zonder Chrome of zonder three.js (THREE=<pad>, of een gestaged spel): SKIP.
//   node scripts/touch_browser_test.mjs [--out=<map>] [--poort=9161]
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, '.scr', 'mobiel-touch')));
const PORT = Number(arg('poort', 9161));
const BEELD = !process.argv.includes('--geen-beeld');
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
const THREE = [process.env.THREE, path.join(ROOT, 'desktop/build/game/vendor/npm/three@0.160.0/build/three.module.js'),
  path.join(ROOT, '..', 'doorspeel-28-11/desktop/build/game/vendor/npm/three@0.160.0/build/three.module.js')].find((p) => p && fs.existsSync(p));
if (!CHROME || !THREE) { console.log('SKIP geen Chrome of geen three.js'); process.exit(0); }
if (BEELD) fs.mkdirSync(OUT, { recursive: true });

let fails = 0, n = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script type="importmap">{"imports":{"three":"/vendor/three.js","https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js":"/vendor/three.js","three/addons/":"/vendor/addons/"}}</script>
<link rel="stylesheet" href="/game/fonts/fonts.css"><link rel="stylesheet" href="/game/js/ds-tokens.css"><link rel="stylesheet" href="/game/js/ds-components.css">
<style>html,body{margin:0;height:100%;background:#7aa66a}body{overflow:hidden}#ph{position:fixed;inset:0;background:linear-gradient(#9cc7e8 50%,#6f9a5d 50%)}</style>
</head><body class="game-started"><div id="ph"></div>
<script type="module">
const log = []; const held = new Set();
const input = { padHold: (k, v) => { log.push([k, v]); v ? held.add(k) : held.delete(k); }, padAxis: [0, 0], padLook: false, mouse: { down: false, rightDown: false, dx: 0, dy: 0, wheel: 0 } };
window.__t = { log, held, input, world: { time: 10, minigameUntil: 0, player: { inVehicle: null }, noLookBack: false } };
window.__t.setVehicle = (kind, speed) => { window.__t.world.player.inVehicle = kind ? { speed, isBus: kind === 'bus', isHeli: kind === 'heli', isPlane: kind === 'plane' } : null; };
const { initTouch } = await import('/game/js/touch.js');
window.__t.on = initTouch(input, window.__t.world, { menuOpen: () => false });
// F4o: het zenderwiel zoals radio.js het opent (dezelfde pagina's uit radiocontrol.js, de echte zenders), getekend door actionradialui.js
const AR = await import('/game/js/actionradial.js');
const { initActionRadialUi } = await import('/game/js/actionradialui.js');
const { radioDialPages, radioDialRow, radioDialResult } = await import('/game/js/radiocontrol.js');
const { CHANNELS } = await import('/game/js/radiochannels.js');
initActionRadialUi();
window.__t.AR = AR;
window.__t.radio = [];
AR.setRadialAction('radiowiel', () => {
  const pages = radioDialPages(CHANNELS.map((c) => ({ id: c.id, name: c.name, dj: c.dj, sub: c.sub, status: 'open', frequency: c.frequency })), { currentId: 'gmusic', on: true });
  return AR.openRadialPages('radio', pages, { sel: radioDialRow(pages), runner: (it) => window.__t.radio.push(radioDialResult(it)) });
});
window.__ready = true;
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/t.html') { res.setHeader('content-type', 'text/html'); return res.end(PAGE); }
  if (u === '/vendor/three.js') { res.setHeader('content-type', 'text/javascript'); return fs.createReadStream(THREE).pipe(res); }
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  const ext = path.extname(f);
  res.setHeader('content-type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png' }[ext] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-touchtest-'));
const dbg = PORT + 1;
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${dbg}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--enable-features=OverlayScrollbar', 'about:blank'], { stdio: 'ignore' });

async function cleanup() {
  try { chrome.kill(); } catch (e) { /* al weg */ }
  server.close();
  await sleep(600);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome houdt een bestand nog even vast */ }
}

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json();
      const pg = list.find((t) => t.type === 'page');
      if (pg) return pg.webSocketDebuggerUrl;
    } catch (e) { /* nog niet klaar */ }
    await sleep(250);
  }
  throw new Error('Chrome start niet');
}

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails)); return r.result.value; };

const SCREENS = [
  { naam: 'telefoon-staand-390x844', w: 390, h: 844, safe: { top: 47, bottom: 34, left: 0, right: 0 } },
  { naam: 'telefoon-liggend-844x390', w: 844, h: 390, safe: { top: 0, bottom: 21, left: 47, right: 47 } },
  { naam: 'klein-staand-360x800', w: 360, h: 800, safe: { top: 24, bottom: 0, left: 0, right: 0 } },
  { naam: 'klein-liggend-800x360', w: 800, h: 360, safe: { top: 0, bottom: 0, left: 0, right: 0 } },
  { naam: 'tablet-staand-768x1024', w: 768, h: 1024, safe: { top: 24, bottom: 20, left: 0, right: 0 } },
  { naam: 'android-staand-412x915', w: 412, h: 915, safe: { top: 24, bottom: 0, left: 0, right: 0 } },
];
const VOERTUIGEN = [['voet', null, 0], ['auto-rijdend', 'auto', 12], ['auto-stil', 'auto', 0], ['bus', 'bus', 5], ['heli', 'heli', 0], ['vliegtuig', 'plane', 30]];

try {
  ws = new WebSocket(await connect());
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); } });
  await send('Page.enable'); await send('Runtime.enable');

  for (const sc of SCREENS) {
    await send('Emulation.setDeviceMetricsOverride', { width: sc.w, height: sc.h, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    try { await send('Emulation.setSafeAreaInsetsOverride', { insets: sc.safe }); } catch (e) { /* oudere Chrome: geen override */ }
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/t.html?touch=1` });
    for (let i = 0; i < 80 && !(await ev('!!window.__ready')); i++) await sleep(150);
    ok(await ev('!!window.__ready'), `${sc.naam}: pagina met touch.js laadt`);
    if (!(await ev('!!window.__t && window.__t.on'))) { ok(false, `${sc.naam}: aanraaklaag staat aan`); continue; }
    const insets = await ev(`(() => { const p = document.querySelector('#touch-ui div[style*="fixed"]'); const c = getComputedStyle(p); return [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat); })()`);
    const safeSeen = insets[0] === sc.safe.top && insets[1] === sc.safe.right && insets[2] === sc.safe.bottom && insets[3] === sc.safe.left;
    for (const [vnaam, kind, speed] of VOERTUIGEN) {
      await ev(`window.__t.setVehicle(${JSON.stringify(kind)}, ${speed})`);
      await sleep(520); // de aanraaklaag leest de wereld om de 200 ms
      const rects = await ev(`[...document.querySelectorAll('#touch-ui .t-btn')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') || '?', x: r.x, y: r.y, w: r.width, h: r.height, panel: !!e.closest('.t-panel') }; })`);
      const vis = rects.filter((r) => !r.panel && r.w > 0);
      ok(vis.length >= 3, `${sc.naam} ${vnaam}: er staan knoppen op het scherm`, vis.length);
      for (const r of vis) {
        ok(r.w >= 47.5 && r.h >= 47.5, `${sc.naam} ${vnaam}: ${r.n} is minstens 48 px (${Math.round(r.w)}x${Math.round(r.h)})`);
        ok(r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= sc.w + 0.5 && r.y + r.h <= sc.h + 0.5, `${sc.naam} ${vnaam}: ${r.n} staat binnen het scherm`);
        if (safeSeen) ok(r.x >= sc.safe.left - 0.5 && r.x + r.w <= sc.w - sc.safe.right + 0.5 && r.y >= sc.safe.top - 0.5 && r.y + r.h <= sc.h - sc.safe.bottom + 0.5, `${sc.naam} ${vnaam}: ${r.n} blijft binnen de veilige randen`);
      }
      // de draaiwenk (staand) mag geen knop bedekken en blijft onder de notch; zijn tekst is minstens 14 px
      const wenk = await ev(`(() => { const e = document.querySelector('#touch-ui .t-turn'); if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(e).fontSize) }; })()`);
      if (wenk) {
        ok(wenk.fs >= 14, `${sc.naam} ${vnaam}: de draaiwenk is minstens 14 px`, wenk.fs);
        ok(wenk.y >= sc.safe.top - 0.5 && wenk.x >= sc.safe.left - 0.5, `${sc.naam} ${vnaam}: de draaiwenk staat onder de notch`, wenk);
        for (const b of vis) ok(!(wenk.x < b.x + b.w && b.x < wenk.x + wenk.w && wenk.y < b.y + b.h && b.y < wenk.y + wenk.h), `${sc.naam} ${vnaam}: de draaiwenk ligt niet over ${b.n}`);
      }
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const a = vis[i], b = vis[j];
        ok(!(a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1), `${sc.naam} ${vnaam}: ${a.n} en ${b.n} liggen niet over elkaar`);
      }
      if (BEELD && ['voet', 'auto-rijdend'].includes(vnaam)) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(OUT, `${sc.naam}-${vnaam}.png`), Buffer.from(shot.data, 'base64'));
      }
    }
    ok(safeSeen || insets.every((v) => v === 0), `${sc.naam}: de veilige randen zijn bruikbaar (override ${JSON.stringify(insets)})`);

    // --- multi-touch: stick en Gas tegelijk (auto), daarna alles los
    await ev(`window.__t.setVehicle('auto', 12)`); await sleep(520);
    const gas = await ev(`(() => { const e = [...document.querySelectorAll('#touch-ui .t-btn')].find((x) => x.getAttribute('aria-label') === 'Gas'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    const sx = Math.round(sc.w * 0.15), sy = Math.round(sc.h * 0.45);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 1 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 1 }, { x: gas.x, y: gas.y, id: 2 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + 70, y: sy, id: 1 }, { x: gas.x, y: gas.y, id: 2 }] });
    await sleep(60);
    let st = await ev(`({ held: [...window.__t.held], ax: window.__t.input.padAxis })`);
    ok(st.held.includes('w'), `${sc.naam}: Gas houdt W vast terwijl de stick actief is`, st);
    ok(st.held.includes('d') && st.ax[0] > 0.5, `${sc.naam}: de stick stuurt naar rechts terwijl Gas ingedrukt is`, st);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: sx + 70, y: sy, id: 1 }] }); // alleen de gasvinger blijft over
    await sleep(60);
    st = await ev(`({ held: [...window.__t.held], ax: window.__t.input.padAxis })`);
    ok(st.held.includes('w') && !st.held.includes('d') && st.ax[0] === 0, `${sc.naam}: de stick loslaten laat Gas staan`, st);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(60);
    st = await ev(`({ held: [...window.__t.held], ax: window.__t.input.padAxis })`);
    ok(st.held.length === 0 && st.ax[0] === 0 && st.ax[1] === 0, `${sc.naam}: alles los na het loslaten van beide vingers`, st);

    // --- Meer: elke extra actie is bereikbaar (binnen het scherm, >= 48 px) en een tik drukt de toets kort in
    const meer = await ev(`(() => { const e = document.querySelector('#touch-ui .t-more'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: meer.x, y: meer.y, id: 5 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(100);
    const pan = await ev(`[...document.querySelectorAll('#touch-ui .t-panel .t-btn')].map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label'), x: r.x, y: r.y, w: r.width, h: r.height }; })`);
    ok(pan.length >= 3, `${sc.naam}: Meer toont de extra acties`, pan.length);
    for (const r of pan) ok(r.w >= 47.5 && r.h >= 47.5 && r.x >= sc.safe.left - 0.5 && r.y >= sc.safe.top - 0.5 && r.x + r.w <= sc.w - sc.safe.right + 0.5 && r.y + r.h <= sc.h - sc.safe.bottom + 0.5, `${sc.naam}: Meer-actie ${r.n} is groot genoeg en bereikbaar`, r);
    const vast = await ev(`[...document.querySelectorAll('#touch-ui .t-more, #touch-ui .t-pause')].map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label'), x: r.x, y: r.y, w: r.width, h: r.height }; })`);
    for (const r of pan) for (const v of vast) ok(!(r.x < v.x + v.w && v.x < r.x + r.w && r.y < v.y + v.h && v.y < r.y + r.h), `${sc.naam}: Meer-actie ${r.n} ligt niet over ${v.n}`);
    for (let i = 0; i < pan.length; i++) for (let j = i + 1; j < pan.length; j++) { const a = pan[i], b = pan[j]; ok(!(a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1), `${sc.naam}: Meer-acties ${a.n} en ${b.n} liggen niet over elkaar`); }
    if (BEELD && ['telefoon-staand-390x844', 'klein-liggend-800x360'].includes(sc.naam)) fs.writeFileSync(path.join(OUT, `${sc.naam}-meer-open.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (pan.length) {
      await ev('window.__t.log.length = 0');
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pan[0].x + pan[0].w / 2, y: pan[0].y + pan[0].h / 2, id: 6 }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(250);
      const lg = await ev('window.__t.log');
      ok(lg.some((e) => e[1] === true) && lg.some((e) => e[1] === false) && (await ev('window.__t.held.size')) === 0, `${sc.naam}: een tik op ${pan[0].n} drukt de toets in en laat hem weer los`, lg);
      ok(!(await ev(`document.querySelector('#touch-ui .t-panel').classList.contains('open')`)), `${sc.naam}: het Meer-paneel sluit na een tik`);
    }

    // --- F4o: de radio in de auto. Radio en Zenders staan achter Meer; Zenders opent het zenderwiel, dat past en met de vinger werkt
    const tik = async (x, y, idn = 7, houd = 0) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: idn }] }); if (houd) await sleep(houd); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    ok(pan.some((r) => r.n === 'Radio') && pan.some((r) => r.n === 'Zenders'), `${sc.naam}: in de auto staan Radio en Zenders achter Meer`, pan.map((r) => r.n));
    await tik(meer.x, meer.y); await sleep(100);
    const zb = await ev(`(() => { const e = [...document.querySelectorAll('#touch-ui .t-panel .t-btn')].find((x) => x.getAttribute('aria-label') === 'Zenders'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (zb) {
      // een trage tik (0,5 s, zoals op een telefoon die het druk heeft): de klik na het loslaten mag het wiel niet meteen sluiten
      await tik(zb.x, zb.y, 7, 500); await sleep(450); // het wiel stempelt open (--ds-m-lang)
      const wiel = await ev(`(() => { const w = document.getElementById('radio-wiel'); if (!w || w.style.display === 'none') return null; const r = w.querySelector('.rw-wrap').getBoundingClientRect();
        const vakken = [...w.querySelectorAll('.rw-vak[data-pw]')].map((g) => { const b = g.getBoundingClientRect(); return { i: +g.getAttribute('data-pw'), naam: (g.querySelector('.rw-naam') || {}).textContent || '', x: b.x, y: b.y, w: b.width, h: b.height }; });
        const fs = [...w.querySelectorAll('.rw-naam')].map((t) => t.getBoundingClientRect().height);
        return { x: r.x, y: r.y, w: r.width, h: r.height, vakken, minNaam: Math.min(...fs), open: w.classList.contains('rw-open') }; })()`);
      ok(wiel && wiel.open, `${sc.naam}: Zenders opent het zenderwiel`, wiel);
      if (wiel) {
        ok(wiel.x >= -0.5 && wiel.y >= -0.5 && wiel.x + wiel.w <= sc.w + 0.5 && wiel.y + wiel.h <= sc.h + 0.5, `${sc.naam}: het zenderwiel past op het scherm`, [wiel.x, wiel.y, wiel.w, wiel.h]);
        ok(wiel.vakken.length >= 3 && wiel.vakken.some((v) => v.naam === 'Uit'), `${sc.naam}: het wiel heeft zenders en Uit`, wiel.vakken.map((v) => v.naam));
        for (const v of wiel.vakken) ok(Math.min(v.w, v.h) >= 47.5, `${sc.naam}: vak ${v.naam} is minstens 48 px om op te tikken (${Math.round(v.w)}x${Math.round(v.h)})`);
        ok(wiel.minNaam >= 9.5, `${sc.naam}: de zendernamen zijn leesbaar (regel minstens 10 px hoog)`, wiel.minNaam);
        const voet = await ev(`(() => { const z = (q) => { const e = document.querySelector('#radio-wiel ' + q); return e ? getComputedStyle(e).display !== 'none' : null; }; return { tik: z('.rw-tik'), toets: z('.rw-toets') }; })()`);
        ok(voet.tik === true && voet.toets === false, `${sc.naam}: onder het wiel staat wat de vinger doet, niet welke toets`, voet);
        if (BEELD && ['android-staand-412x915', 'klein-liggend-800x360'].includes(sc.naam)) fs.writeFileSync(path.join(OUT, `${sc.naam}-zenderwiel.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
        // een tik op een ander vak (niet het midden van het wiel: het middelpunt van het vak ligt op de ring) kiest die zender
        const doel = wiel.vakken.find((v) => v.naam && v.naam !== 'G-Music' && v.naam !== 'Uit');
        const cx = wiel.x + wiel.w / 2, cy = wiel.y + wiel.h / 2;
        const vx = doel.x + doel.w / 2, vy = doel.y + doel.h / 2;
        const k = 0.8; // iets naar binnen vanaf het midden van de omhullende rechthoek: op de ring, niet erbuiten
        await ev('window.__t.radio.length = 0');
        await tik(cx + (vx - cx) * k, cy + (vy - cy) * k); await sleep(150);
        const keus = await ev('window.__t.radio');
        ok(keus.length === 1 && keus[0] && keus[0].type === 'zender', `${sc.naam}: een tik op ${doel.naam} kiest die zender`, keus);
        ok(!(await ev('window.__t.AR.radialIsOpen()')), `${sc.naam}: na de keuze is het wiel dicht`);
        // opnieuw open en naast het wiel tikken: dicht zonder keuze
        // meteen na de keuze (het wiel vervaagt nog) gaat een tik op Meer gewoon naar Meer
        await tik(meer.x, meer.y); await sleep(100);
        ok(await ev(`document.querySelector('#touch-ui .t-panel').classList.contains('open')`), `${sc.naam}: een tik op Meer direct na de keuze opent Meer (het vervagende wiel vangt hem niet)`);
        await tik(zb.x, zb.y); await sleep(450);
        ok(await ev('window.__t.AR.radialIsOpen()'), `${sc.naam}: het wiel gaat een tweede keer open`);
        await ev('window.__t.radio.length = 0');
        const naast = sc.h > sc.w ? [sc.w / 2, Math.max(sc.safe.top + 4, wiel.y - 30)] : [Math.max(4, wiel.x - 30), sc.h / 2];
        await tik(naast[0], naast[1]); await sleep(150);
        ok(!(await ev('window.__t.AR.radialIsOpen()')) && (await ev('window.__t.radio.length')) === 0, `${sc.naam}: een tik naast het wiel sluit het zonder keuze`, naast);
      }
    }

    // --- pagina: geen scroll, geen zoom, geen contextmenu
    const pg = await ev(`(() => { const h = document.documentElement; const t = document.getElementById('touch-ui'); const m = document.querySelector('meta[name=viewport]').content;
      const ce = new Event('contextmenu', { cancelable: true, bubbles: true }); (document.getElementById('ph')).dispatchEvent(ce);
      return { noscroll: h.scrollHeight <= innerHeight + 1 && h.scrollWidth <= innerWidth + 1, ta: getComputedStyle(t).touchAction, os: getComputedStyle(h).overscrollBehaviorY, noZoom: /user-scalable=no/.test(m) && /maximum-scale=1/.test(m), ctxBlocked: ce.defaultPrevented }; })()`);
    ok(pg.noscroll && pg.ta === 'none' && pg.os === 'none' && pg.noZoom, `${sc.naam}: geen scroll, geen zoom, touch-action none`, pg);
    ok(pg.ctxBlocked, `${sc.naam}: lang indrukken opent geen contextmenu`);
  }
} catch (e) {
  fails++; console.log('FAIL fout in de test: ' + (e && e.message || e));
} finally {
  await cleanup();
}
console.log(fails ? `touch_browser_test: ${fails} van ${n} controles mislukt` : `touch_browser_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);

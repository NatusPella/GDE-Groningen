// GDE Groningen desktop shell: serves the (offline, vendored) game from app://game/
// so ES modules, fetch, AudioWorklet and localStorage behave exactly like
// on http://localhost, without a server or an internet connection.
const { app, BrowserWindow, Menu, protocol, shell, ipcMain, dialog, clipboard, session } = require('electron');
const { createCoopCore } = require('./coopcore.cjs');
const { haalLiveBussen } = require('./livebussen.cjs');
const { haalUpdateBestand } = require('./updatecheck.cjs');
const { stuurAppTelling } = require('./appcount.cjs');
const { haalLiveTreinen } = require('./livetrains.cjs');
const path = require('path');
const fs = require('fs/promises');
const fsSync = require('fs');
const { argValue, hasFlag, allArgs } = require('./args.cjs');
const { steamSwitches } = require('./steamflags.cjs');
const { gpuSwitches } = require('./gpuflags.cjs');
const { visibleTestMode, visibleWindowOptions, visibleSwitches } = require('./testvisible.cjs');
const { isGameUrl, safeExternalUrl, isGameSender } = require('./externurl.cjs');
const { INVITE_SCHEME, parseInviteUri, extractInviteFromArgv, mayRegisterProtocol } = require('./deeplink.cjs');
const { devtoolsShortcut, insideDir, rechtToegestaan } = require('./guards.cjs');
const { describeGone, reloadAllowed } = require('./gpuevents.cjs');
const { serveStatusVoor, serveLogRegel, LAADFOUT_TEKST, HANG_TEKST, hangKeuze } = require('./servefout.cjs');
const { windowsDistro } = require('./windistro.cjs');
const { cspHeaders } = require('./csp.cjs');
const { MAP_NAAM, fotoDoelpad } = require('./fotomap.cjs');

// window mode survives restarts; fullscreen unless the player chose windowed
const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');
function loadWindowState() {
  try { return { fullscreen: true, ...JSON.parse(fsSync.readFileSync(STATE_FILE(), 'utf8')) }; } catch (e) { return { fullscreen: true }; }
}
function saveWindowState(state) {
  try { fsSync.writeFileSync(STATE_FILE(), JSON.stringify(state)); } catch (e) { /* ignore */ }
}

const SCHEME = 'app';
const HOST = 'game';
require('./ipcguard.cjs').guardIpc(ipcMain, (e) => isGameSender(e, SCHEME, HOST)); // #1602: IPC alleen vanuit het spel zelf, vóór elke registratie
// GDE_GAME_DIR serves another staged copy (perf runs against an older build).
// Resolved once, so the app:// path check compares real folders (#593).
const GAME_DIR = path.resolve(app.isPackaged ? path.join(process.resourcesPath, 'game') : process.env.GDE_GAME_DIR || path.join(__dirname, 'build', 'game'));

const { cacheHeaders } = require('./httpcache.cjs');
const packagedValidatorCache = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};

require('./envcompat.js'); // GTE_* -> GDE_*

// the name everywhere, also when run unpackaged (npm start): menu, About
// panel, Dock, Windows taskbar grouping
const APP_NAME = 'GDE Groningen';
app.setName(APP_NAME);
// the debug harness (devtools.js: test switches, benchmark, perf script, story
// test, trailer) only runs unpackaged or with GDE_DEV=1
// P28 (B22): een fout in het hoofdproces (ook in de verpakte app) komt in het logboek en geeft één Nederlandse melding, niet de Engelse standaarddialoog
let hoofdFoutGemeld = false;
process.on('uncaughtException', (err) => {
  try { fsSync.appendFileSync(path.join(app.getPath('userData'), 'gpu-events.log'), `${new Date().toISOString()} hoofdproces: ${err && err.stack ? err.stack : err}
`); } catch (e) { /* ignore */ }
  if (hoofdFoutGemeld) return;
  hoofdFoutGemeld = true;
  try { dialog.showErrorBox('GDE Groningen', 'Er ging iets mis in het spel. Start het opnieuw; blijft dit gebeuren, meld het dan via ‘Fout of idee?’ in het pauzemenu.'); } catch (e) { /* ignore */ }
});
const devtools = !app.isPackaged || process.env.GDE_DEV === '1' ? require('./devtools.js') : null;
// test runs get a throwaway profile, so they never touch the player's saves,
// settings or achievements
if (devtools && (devtools.isTestRun || (process.env.GDE_DEV === '1' && process.env.GDE_TEST_PROFILE))) {
  // GDE_TEST_PROFILE picks another throwaway dir, so parallel test runs
  // don't block each other through the single-instance lock
  // een absolute GDE_TEST_PROFILE blijft absoluut (testharnassen in de werkmap; %TEMP% is hier soms niet schrijfbaar)
  app.setPath('userData', path.isAbsolute(process.env.GDE_TEST_PROFILE || '') ? process.env.GDE_TEST_PROFILE : path.join(require('os').tmpdir(), process.env.GDE_TEST_PROFILE || 'gde-test-profile'));
} else {
  // saves, settings and prestaties: "GDE Groningen", copied once from the
  // pre-0.29 folder (userdata.js; on any error it keeps using that one)
  const { chooseUserData } = require('./userdata.js');
  app.setPath('userData', chooseUserData(app.getPath('appData'), APP_NAME, { log: console.log }).dir);
}
if (process.platform === 'win32') app.setAppUserModelId('nl.natuspella.gde-groningen');
// #1610: een harde crash laat een minidump achter in <userData>/Crashpad (alleen lokaal; er wordt niets verstuurd, constitution 4).
try { require('electron').crashReporter.start({ uploadToServer: false, submitURL: '', compress: true, productName: 'GDE Groningen' }); } catch (e) { /* zonder crashrapport spelen is beter dan niet starten */ }

// codeCache: V8-codecache voor de ~1000 modules ook op het eigen schema (standaard alleen http(s); Electron 45, map 'Code Cache' in userData).
// Gemeten: zie bij pageWebPreferences (v8CacheOptions) hieronder.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } },
]);

// the theme song starts on the title screen without waiting for a click
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// laptops with an integrated and a separate GPU: render on the separate one
app.commandLine.appendSwitch('force_high_performance_gpu');
// the GPU path (#1039, gpuflags.cjs): no software fallback on a new GPU, no occlusion tracking; ANGLE/D3D11 and vsync stay as they are
for (const [name, value] of gpuSwitches()) app.commandLine.appendSwitch(name, value);
// GDE_TEST_VISIBLE=1 (testvisible.cjs, only with the debug harness): a test run the owner can watch, so no throttling of a covered window
const TEST_VISIBLE = visibleTestMode(process.env, !!devtools);
if (TEST_VISIBLE) for (const [name, value] of visibleSwitches()) app.commandLine.appendSwitch(name, value);
// the Steam overlay (only with --steam-overlay in the launch option, steamflags.cjs)
for (const [name, value] of steamSwitches()) app.commandLine.appendSwitch(name, value);
// golf3-p27 (#1040): V8-vlaggen voor een A/B-meting van de heap, alleen in een ontwikkel- of testrun en standaard uit:
// GDE_JS_FLAGS="--trace-gc" (GC-tijdstippen naast de hitchlog) of "--max-semi-space-size=32" (grotere jonge generatie). Niet blind aan voor spelers.
if (devtools && process.env.GDE_JS_FLAGS) app.commandLine.appendSwitch('js-flags', process.env.GDE_JS_FLAGS);

async function serve(request) {
  const url = new URL(request.url);
  let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { return new Response('Bad request', { status: 400 }); } // een kapot %-teken is een 400, geen afgewezen belofte
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(GAME_DIR, rel));
  // a folder boundary, not a string prefix: app://game/../game2/x must not be served (#593)
  if (!insideDir(GAME_DIR, file)) return new Response('Forbidden', { status: 403 });
  try {
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    // media elements ask for byte ranges (seeking, buffering ahead): answer
    // with just that slice, so the player never re-reads a track from byte 0
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
    const wantedRange = !!(range && (range[1] || range[2]));
    // #657: ETag/Last-Modified: een ongewijzigd bestand wordt een 304.
    // #774: de ETag is een hash van de inhoud (httpcache.cjs), zodat een
    // botsing op grootte en mtime geen stale data geeft. Een byte-range leest
    // daarvoor niet eerst het hele mediabestand; daar blijft de validator op
    // grootte + mtime.
    const reqHeaders = { 'if-none-match': request.headers.get('if-none-match'), 'if-modified-since': request.headers.get('if-modified-since') };
    // In een gepackagede build zijn de gamestatic-bestanden onveranderlijk binnen de sessie:
    // valideer eerst zonder fs.readFile en bij een warme cache-hit ook zonder fs.stat.
    const cacheOpts = !wantedRange && app.isPackaged
      ? { immutableKey: `${app.getVersion()}:${path.relative(GAME_DIR, file)}`, cache: packagedValidatorCache, file }
      : null;
    const st = cacheOpts && packagedValidatorCache.has(cacheOpts.immutableKey) ? null : await fs.stat(file);
    const body = wantedRange || cacheOpts ? null : await fs.readFile(file);
    const cc = cacheHeaders(st, reqHeaders, body, cacheOpts);
    const validators = { etag: cc.etag, 'last-modified': cc.lastModified, 'cache-control': cc.cacheControl };
    if (cc.fresh) return new Response(null, { status: 304, headers: validators });
    if (wantedRange) {
      const fh = await fs.open(file, 'r');
      try {
        const size = (await fh.stat()).size;
        const start = range[1] ? +range[1] : Math.max(0, size - +range[2]);
        const end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
        if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
        const buf = Buffer.alloc(end - start + 1);
        await fh.read(buf, 0, buf.length, start);
        return new Response(buf, { status: 206, headers: { 'content-type': type, ...validators, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(buf.length) } });
      } finally {
        await fh.close();
      }
    }
    const payload = body || await fs.readFile(file);
    return new Response(payload, { status: 200, headers: { 'content-type': type, ...validators, ...cspHeaders(type, payload), 'accept-ranges': 'bytes', 'content-length': String(payload.length) } });
  } catch (e) {
    const status = serveStatusVoor(e);
    if (status !== 404) { try { fsSync.appendFileSync(path.join(app.getPath('userData'), 'gpu-events.log'), `${new Date().toISOString()} ${serveLogRegel(file, e)}
`); } catch (e2) { /* ignore */ } } // P28 (B21)
    return new Response(status === 404 ? 'Not found' : 'Tijdelijk niet beschikbaar', { status, ...(status === 503 ? { headers: { 'retry-after': '1' } } : {}) });
  }
}

function buildMenu() {
  if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: APP_NAME, submenu: [
      { role: 'about', label: `Over ${APP_NAME}` }, { type: 'separator' },
      { role: 'hide', label: `Verberg ${APP_NAME}` }, { role: 'hideOthers', label: 'Verberg andere' }, { role: 'unhide', label: 'Toon alles' },
      { type: 'separator' }, { role: 'quit', label: `Stop ${APP_NAME}` },
    ] },
    { label: 'Bewerken', submenu: [{ role: 'undo', label: 'Ongedaan maken' }, { role: 'redo', label: 'Opnieuw' }, { type: 'separator' }, { role: 'cut', label: 'Knippen' }, { role: 'copy', label: 'Kopiëren' }, { role: 'paste', label: 'Plakken' }, { role: 'selectAll', label: 'Alles selecteren' }] },
    { label: 'Beeld', submenu: [{ role: 'togglefullscreen', label: 'Volledig scherm' }, { role: 'reload', label: 'Herladen' }] },
    { label: 'Venster', submenu: [{ role: 'minimize', label: 'Minimaliseer' }, { role: 'close', label: 'Sluit venster' }] },
  ]));
}

// every window the game opens (also the extra cutpreview one) gets the same
// webPreferences: context isolation on, Node off and the sandbox on
function pageWebPreferences() {
  // #656: een geminimaliseerd/achtergrondvenster niet op volle snelheid laten doorrenderen (GDE_NO_THROTTLE=1: alleen testruns met beeldbewijs)
  const prefs = { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !process.env.GDE_NO_THROTTLE && !TEST_VISIBLE, preload: path.join(__dirname, 'preload.js') };
  // #1594: V8 bewaart de codecache van de spelscripts (gde://, codeCache: true) vanaf de eerste start en niet pas na de hitteteller;
  // GDE_V8_CACHE=standaard zet het standaard Electron-gedrag terug (A/B: scripts/perf/v8cache_ab.mjs; gemeten 24-12: tweede start ca. 1,0 s
  // eerder bij het titelscherm, eerste start 0,1 tot 0,3 s later, derde start gelijk).
  if (process.env.GDE_V8_CACHE !== 'standaard') prefs.v8CacheOptions = 'bypassHeatCheck';
  return prefs;
}

// #587: the page never chooses what the OS opens. An http(s) link goes to the
// player's browser, a page of the game itself opens in its own window and
// everything else (file:, ms-msdt:, search-ms:, javascript:, data:, ...) is
// refused instead of handed to shell.openExternal.
function guardPage(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isGameUrl(url, SCHEME, HOST)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1280, height: 800, backgroundColor: '#0c140e', autoHideMenuBar: true, webPreferences: pageWebPreferences() } };
    }
    const external = safeExternalUrl(url);
    if (external) shell.openExternal(external);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e, url) => {
    if (isGameUrl(url, SCHEME, HOST)) return;
    e.preventDefault();
    const external = safeExternalUrl(url);
    if (external) shell.openExternal(external);
  });
  // a game window opened from the page (window.open) is guarded too
  contents.on('did-create-window', (child) => guardPage(child.webContents));
}

let mainWindow = null;
let rendererReady = false;
let pendingInvite = extractInviteFromArgv(allArgs());

function forwardInviteCode(code) {
  if (!code) return;
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : BrowserWindow.getAllWindows()[0];
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.focus();
    if (rendererReady) {
      win.webContents.send('gde:invite', code);
      return;
    }
  }
  pendingInvite = code;
}

function registerInviteProtocol() {
  if (!mayRegisterProtocol({ packaged: app.isPackaged, devtools: !!devtools, distro: windowsDistro({ packaged: app.isPackaged }) })) return;
  try {
    // '--' na het schema: wat er in de URL staat kan nooit als opdrachtregelschakelaar gelezen worden
    app.setAsDefaultProtocolClient(INVITE_SCHEME, process.execPath, ['--']);
  } catch (e) { /* ignore protocol registration failures in restricted environments */ }
}

function createWindow() {
  // --trailer=3840x2160: that many device pixels of page, whatever the screen
  // --window-size=1280x720: a test run's window in CSS px (HUD layout checks with --smoke-test)
  const size = argValue('--window-size');
  const trailerSize = devtools && devtools.trailerSize;
  const rec = trailerSize ? trailerSize.split('x').map(Number) : size ? size.split('x').map((v) => Number(v) * (require('electron').screen.getPrimaryDisplay().scaleFactor || 1)) : null;
  const recScale = rec ? require('electron').screen.getPrimaryDisplay().scaleFactor || 1 : 1;
  const win = new BrowserWindow({
    ...(rec && rec[0] > 0 && rec[1] > 0
      ? { width: Math.round(rec[0] / recScale), height: Math.round(rec[1] / recScale), useContentSize: true, enableLargerThanScreen: true, resizable: false }
      : { width: 1600, height: 900, minWidth: 960, minHeight: 600 }),
    backgroundColor: '#f3ead3',
    title: APP_NAME,
    // Windows/Linux window and taskbar icon (macOS takes the .icns from the bundle); both files are inside the asar when packaged.
    // The .ico carries hand-tuned 16-48 px images for the taskbar and title bar.
    ...(process.platform !== 'darwin' ? { icon: path.join(__dirname, 'resources', process.platform === 'win32' ? 'icon.ico' : 'window-icon.png') } : {}),
    autoHideMenuBar: true,
    // --clip (trailer clips): no frame, so the page is exactly the requested size (a frame costs 16 x 39 px)
    ...(devtools && devtools.clipMode ? { frame: false, x: 0, y: 0 } : {}),
    show: false,
    // GDE_TEST_VISIBLE=1: shown at once, top left, windowed, on top (a hidden window never got 'ready-to-show' under --in-process-gpu)
    ...(TEST_VISIBLE ? visibleWindowOptions({ sized: !!(rec && rec[0] > 0 && rec[1] > 0), frameless: !!(devtools && devtools.clipMode) }) : {}),
    fullscreen: !TEST_VISIBLE && !rec && !hasFlag('--windowed') && loadWindowState().fullscreen,
    webPreferences: pageWebPreferences(),
  });
  // GDE_TEST_VISIBLE=1: a minimised test window is not drawn and not watchable; put it back (test runs only)
  if (TEST_VISIBLE) win.on('minimize', () => setTimeout(() => { if (!win.isDestroyed() && win.isMinimized()) win.restore(); }, 300));
  win.once('ready-to-show', () => {
    if (devtools && devtools.clipMode && rec) win.setBounds({ x: 0, y: 0, width: Math.round(rec[0] / recScale), height: Math.round(rec[1] / recScale) });
    win.show();
  });
  const syncFullscreen = () => {
    const on = win.isFullScreen();
    if (!hasFlag('--windowed')) saveWindowState({ fullscreen: on });
    win.webContents.send('gde:fullscreen', on);
  };
  win.on('enter-full-screen', syncFullscreen);
  win.on('leave-full-screen', syncFullscreen);
  // the page's own <title> would overwrite the window title; keep it short
  win.on('page-title-updated', (e) => e.preventDefault());
  // #587: see guardPage; cutpreview.html opens in its own window, http(s) in the
  // browser and every other scheme is refused
  guardPage(win.webContents);
  // GPU- of renderproces weg: logregel in userData, melding naar de pagina (technische info) en
  // bij een renderproces één zachte herlaadronde
  const gone = (text) => {
    try {
      const logFile = path.join(app.getPath('userData'), 'gpu-events.log');
      // #1065: het logboek groeide zonder grens; boven 256 kB blijven de laatste 100 regels over
      try { if (fsSync.statSync(logFile).size > 262144) fsSync.writeFileSync(logFile, fsSync.readFileSync(logFile, 'utf8').split('\n').slice(-100).join('\n')); } catch (e) { /* nog geen logboek */ }
      fsSync.appendFileSync(logFile, `${new Date().toISOString()} ${text}\n`);
    } catch (e) { /* ignore */ }
    if (!win.isDestroyed()) win.webContents.send('gde:gpu-event', text);
  };
  // #1065: per venster één luisteraar, en weg als het venster sluit (anders bleef er één per createWindow hangen)
  const onChildGone = (e, d) => { const t = describeGone('child', d); if (t) gone(t); };
  app.on('child-process-gone', onChildGone);
  win.on('closed', () => app.removeListener('child-process-gone', onChildGone));
  // een vastgelopen venster: alleen loggen, de speler beslist zelf (niets afsluiten of herladen)
  // P28 (B22): een hoofdframe dat niet laadt (index.html weg) geeft een Nederlandse melding en een logregel in plaats van een leeg venster
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return; // -3: een afgebroken navigatie, geen fout
    gone(`laden mislukt (${code} ${desc})`);
    try { dialog.showErrorBox('GDE Groningen', LAADFOUT_TEKST); } catch (e2) { /* ignore */ }
  });
  // #1612: de speler beslist (wachten of herladen) in een dialoog; één tegelijk, en hij verdwijnt weer als het venster zelf bijkomt
  let hangOpen = false;
  win.on('unresponsive', () => {
    gone('venster reageert niet meer');
    if (!hangKeuze(hangOpen, 0).toon || win.isDestroyed()) return;
    hangOpen = true;
    dialog.showMessageBox(win, { type: 'warning', title: HANG_TEKST.titel, message: HANG_TEKST.titel, detail: HANG_TEKST.bericht, buttons: HANG_TEKST.knoppen, defaultId: 0, cancelId: 0, noLink: true })
      .then((r) => { hangOpen = false; if (hangKeuze(false, r.response).herlaad && !win.isDestroyed()) { app.emit('gde-coop-reset'); win.webContents.reload(); } })
      .catch(() => { hangOpen = false; });
  });
  win.on('responsive', () => gone('venster reageert weer'));
  let reloads = [];
  win.webContents.on('render-process-gone', (e, d) => {
    const t = describeGone('render', d);
    if (!t) return;
    gone(t);
    const r = reloadAllowed(reloads, Date.now());
    reloads = r.history;
    // #1065: na een herlaad kent de nieuwe pagina de verbindingen van Samen spelen niet meer: de TCP-server en de poort op de router gaan dicht
    if (r.ok && !win.isDestroyed()) { reloads.push(Date.now()); app.emit('gde-coop-reset'); win.webContents.reload(); }
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    // F11, Alt+Enter (the Windows habit) and Ctrl+Cmd+F on the Mac toggle
    // fullscreen; swallowed so the game never sees the Enter/F
    const macFull = process.platform === 'darwin' && input.control && input.meta && input.key.toLowerCase() === 'f';
    if (input.key === 'F11' || (input.alt && input.key === 'Enter') || macFull) {
      if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
    // #593: DevTools only exists with the debug harness (unpackaged or GDE_DEV=1),
    // so a release build cannot open a scripting console on the player's saves.
    if (devtools && devtoolsShortcut(input)) {
      e.preventDefault();
      win.webContents.toggleDevTools();
    }
  });
  // debug harness (test switches, benchmark, smoke/story test): not in a packaged install
  const initialInvite = pendingInvite;
  pendingInvite = null;
  const query = [
    ...(devtools ? devtools.queryParts() : []),
    ...(initialInvite ? [`kamer=${encodeURIComponent(initialInvite)}`] : []),
  ].filter(Boolean).join('&');
  if (devtools) devtools.attach(win, { gameDir: GAME_DIR });
  mainWindow = win;
  rendererReady = false;
  win.on('closed', () => { if (mainWindow === win) { mainWindow = null; rendererReady = false; } });
  win.webContents.on('did-finish-load', () => {
    rendererReady = true;
    if (pendingInvite && !win.isDestroyed()) {
      const code = pendingInvite;
      pendingInvite = null;
      win.webContents.send('gde:invite', code);
    }
  });
  win.loadURL(`${SCHEME}://${HOST}/index.html${query ? '?' + query : ''}`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('open-url', (event, url) => {
    event.preventDefault();
    const code = parseInviteUri(url);
    if (code) forwardInviteCode(code);
  });
  app.on('second-instance', (event, commandLine) => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    const code = extractInviteFromArgv(commandLine);
    if (code) forwardInviteCode(code);
  });
  ipcMain.on('gde:is-fullscreen', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    e.returnValue = w ? w.isFullScreen() : loadWindowState().fullscreen;
  });
  ipcMain.on('gde:set-fullscreen', (e, on) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w) w.setFullScreen(!!on);
  });
  ipcMain.on('gde:quit', () => app.quit());
  // Coöp online (#95): TCP + UPnP in het main-proces (coopcore.cjs); alleen op verzoek van het spel (?coop)
  let coop = null;
  const coopFor = (sender) => (coop = coop || createCoopCore({ gameDir: GAME_DIR, ...(process.env.GDE_COOP_TEST ? { upnp: false, localIp: '127.0.0.1' } : {}), emit: (kind, payload) => { if (!sender.isDestroyed()) sender.send('gde:coop-event', kind, payload); } }));
  ipcMain.handle('gde:coop-host', (e, max) => coopFor(e.sender).host({ max: Number(max) || 8 }));
  ipcMain.handle('gde:coop-join', (e, code) => coopFor(e.sender).join(String(code || '').slice(0, 80)));
  ipcMain.on('gde:coop-send', (e, id, bytes) => { if (coop && Number.isInteger(id) && bytes && bytes.length <= 8192) coop.send(id, new Uint8Array(bytes)); });
  ipcMain.on('gde:coop-close', (e, id) => { if (coop && Number.isInteger(id)) coop.close(id); });
  ipcMain.on('gde:coop-max', (e, n) => { if (coop && Number.isInteger(n)) coop.setMax(n); });
  ipcMain.handle('gde:coop-diagnose', (e) => coopFor(e.sender).diagnose());
  ipcMain.handle('gde:coop-stop', () => (coop ? coop.stop() : null));
  app.on('before-quit', () => { if (coop) coop.stop(); }); // sluit de poort op de router weer
  app.on('gde-coop-reset', () => { if (coop) coop.stop(); }); // renderproces herladen (#1065)
  require('./gpuinfo.cjs').registerGpuInfo({ ipcMain, app, screen: require('electron').screen }); // 0.64.1: Technische info (gpudiag.js)
  ipcMain.handle('gde:live-bussen', () => haalLiveBussen());
  // ADR 0061: installer, zip of portable; de nieuwe-versie-melding linkt naar hetzelfde soort bestand
  const distro = windowsDistro({ packaged: app.isPackaged });
  ipcMain.on('gde:windows-distro', (e) => { e.returnValue = distro; });
  ipcMain.handle('gde:update-controle', () => haalUpdateBestand()); // ADR 0058: zonder argumenten: de vaste url (update/latest.json op GitHub), niets van de speler // #395: zonder argumenten: de vaste url, niets van de speler
  ipcMain.handle('gde:app-telling', (e) => (isGameSender(e, SCHEME, HOST) ? stuurAppTelling() : false)); // ADR 0059: zonder argumenten: de vaste url, niets van de speler
  ipcMain.handle('gde:live-treinen', () => haalLiveTreinen()); // #1085: idem, de vertragingen van de treinen
  ipcMain.handle('gde:clipboard-write', (e, text) => { if (!isGameSender(e, SCHEME, HOST)) return false; try { clipboard.writeText(String(text).slice(0, 200000)); return true; } catch (er) { return false; } });
  ipcMain.handle('gde:clipboard-read', (e) => { if (!isGameSender(e, SCHEME, HOST)) return null; try { return clipboard.readText(); } catch (er) { return ''; } });
  ipcMain.handle('gde:save-text', async (e, name, text) => {
    // een .json is een export van saves; 'Alles exporteren' (exportalles.js MAX_ALL_CHARS) is veel groter dan een rapport
    const json = String(name).endsWith('.json');
    // nooit afkappen bij een .json: een half bestand is niet te lezen
    if (json && String(text).length > 128_000_000) return false;
    const w = BrowserWindow.fromWebContents(e.sender);
    const res = await dialog.showSaveDialog(w, {
      defaultPath: path.join(app.getPath('documents'), path.basename(name || 'foutrapport.txt')),
      filters: [json ? { name: 'JSON', extensions: ['json'] } : { name: 'Tekst', extensions: ['txt'] }],
    });
    if (res.canceled || !res.filePath) return false;
    // #1074: een schijf die vol is of een map zonder schrijfrecht gaf een afgewezen belofte in het renderproces; nu gewoon 'niet bewaard'
    try { await fs.writeFile(res.filePath, json ? String(text) : String(text).slice(0, 2_000_000), 'utf8'); } catch (e) { return false; }
    return true;
  });
  // #1640: een foto zonder bewaarvenster naar Afbeeldingen/GDE Groningen; false = niet bewaard
  ipcMain.handle('gde:save-foto', async (e, name, bytes) => {
    if (!isGameSender(e, SCHEME, HOST) || !bytes) return false;
    const buf = Buffer.from(bytes);
    const map = path.join(app.getPath('pictures'), MAP_NAAM);
    const doel = fotoDoelpad(map, name, buf.length);
    if (!doel) return false;
    try { await fs.mkdir(map, { recursive: true }); await fs.writeFile(doel, buf); } catch (er) { return false; }
    return true;
  });
  ipcMain.handle('gde:open-foto-map', async (e) => {
    if (!isGameSender(e, SCHEME, HOST)) return false;
    const map = path.join(app.getPath('pictures'), MAP_NAAM);
    try { await fs.mkdir(map, { recursive: true }); return (await shell.openPath(map)) === ''; } catch (er) { return false; }
  });
  app.whenReady().then(async () => {
    app.setAboutPanelOptions({
      applicationName: APP_NAME,
      applicationVersion: app.getVersion(),
      version: '',
      copyright: '© 2026 NatusPella · Met liefde in Grunn gemaakt, met AI',
      credits: 'Zomer vol misdaad · GDE = Grootste Diefstal Ever',
    });
    if (process.platform === 'darwin' && !app.isPackaged && app.dock) app.dock.setIcon(path.join(__dirname, 'resources', 'icon.png'));
    protocol.handle(SCHEME, serve);
    // geen microfoon, camera, locatie of meldingen voor de pagina: alleen wat het spel zelf nodig heeft (audit 13-12)
    session.defaultSession.setPermissionRequestHandler((wc, recht, geef) => geef(rechtToegestaan(recht)));
    session.defaultSession.setPermissionCheckHandler((wc, recht) => rechtToegestaan(recht));
    // #1758: code, stijl en lettertypen zijn immutable (httpcache.cjs); bij een andere versie gaat de oude HTTP-cache leeg
    if (app.isPackaged) {
      const vFile = path.join(app.getPath('userData'), 'cache-versie.txt');
      let vorige = '';
      try { vorige = fsSync.readFileSync(vFile, 'utf8').trim(); } catch (e) { /* eerste start */ }
      if (vorige !== app.getVersion()) {
        try { await session.defaultSession.clearCache(); fsSync.writeFileSync(vFile, app.getVersion()); } catch (e) { console.warn('cache leegmaken mislukt', e && e.message); }
      }
    }
    buildMenu();
    registerInviteProtocol();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}


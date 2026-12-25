// Bridge for the game page: only these desktop features, nothing else of
// Node/Electron is reachable from the renderer.
const { contextBridge, ipcRenderer } = require('electron');

const listeners = new Set();
const coopListeners = new Set();
ipcRenderer.on('gde:coop-event', (e, kind, payload) => { for (const fn of coopListeners) fn(kind, payload); });
ipcRenderer.on('gde:fullscreen', (e, on) => { for (const fn of listeners) fn(on); });
const gpuListeners = new Set();
ipcRenderer.on('gde:gpu-event', (e, text) => { for (const fn of gpuListeners) fn(String(text)); });
const inviteListeners = new Set();
ipcRenderer.on('gde:invite', (e, code) => {
  if (typeof code !== 'string' || !code) return;
  for (const fn of inviteListeners) fn(code);
});

contextBridge.exposeInMainWorld('gdeDesktop', {
  isDesktop: true,
  // GPU- of renderproces weggevallen (main.js); fn(tekst)
  onGpuEvent: (fn) => { if (typeof fn === 'function') gpuListeners.add(fn); },
  platform: process.platform,
  // Steam sets SteamDeck=1 for a game on the Deck (game/js/deck.js: the first-start defaults)
  isSteamDeck: process.env.SteamDeck === '1',
  isFullscreen: () => ipcRenderer.sendSync('gde:is-fullscreen'),
  setFullscreen: (on) => ipcRenderer.send('gde:set-fullscreen', !!on),
  onFullscreenChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  // Validated room code from a gde://join?kamer=XXXXX-XXXXX deep link (desktop/main.js)
  onInvite: (fn) => { if (typeof fn !== 'function') return () => {}; inviteListeners.add(fn); return () => inviteListeners.delete(fn); },
  quit: () => ipcRenderer.send('gde:quit'),
  // Klembord voor de tekstvelden (js/textfield.js): zonder menu plakt Electron zelf niet altijd
  // Via het main-proces: `clipboard` bestaat niet in een preload met sandbox (Electron 45) en navigator.clipboard faalt zonder gebaar (benchmarkrapport 22-11)
  clipboard: { readText: () => ipcRenderer.invoke('gde:clipboard-read'), writeText: (t) => ipcRenderer.invoke('gde:clipboard-write', String(t).slice(0, 200000)) },
  // Foutrapport (errorlog.js): a save dialog, then the text to that file; true when saved
  saveTextFile: (name, text) => ipcRenderer.invoke('gde:save-text', String(name), String(text)),
  // Fotomodus (#1640): een foto (bytes) zonder bewaarvenster naar Afbeeldingen/GDE Groningen, en die map openen
  saveFoto: (name, bytes) => ipcRenderer.invoke('gde:save-foto', String(name), bytes),
  openFotoMap: () => ipcRenderer.invoke('gde:open-foto-map'),
  // Coöp online (#95): alleen deze vier aanroepen; TCP en UPnP draaien in het main-proces
  coop: {
    host: (max) => ipcRenderer.invoke('gde:coop-host', max),
    join: (code) => ipcRenderer.invoke('gde:coop-join', String(code)),
    send: (id, bytes) => ipcRenderer.send('gde:coop-send', id, bytes),
    close: (id) => ipcRenderer.send('gde:coop-close', id),
    setMax: (n) => ipcRenderer.send('gde:coop-max', n),
    stop: () => ipcRenderer.invoke('gde:coop-stop'),
    diagnose: () => ipcRenderer.invoke('gde:coop-diagnose'),
    onEvent: (fn) => { coopListeners.add(fn); return () => coopListeners.delete(fn); },
  },
  // Live bussen (#395): één vaste leesopvraag (GET) naar de open buslocaties, zonder gegevens van de speler; main.js doet hem (geen CORS in het main-proces)
  liveBussen: () => ipcRenderer.invoke('gde:live-bussen'),
  // Nieuwe versie melden (ADR 0058): één vaste leesopvraag naar update/latest.json op GitHub, zonder gegevens van de speler; main.js doet hem
  updateControle: () => ipcRenderer.invoke('gde:update-controle'),
  // ADR 0061: 'setup' | 'zip' | 'portable' | null (geen Windows of een ontwikkelrun); welk Windows-bestand de melding aanwijst
  windowsDistro: () => ipcRenderer.sendSync('gde:windows-distro'),
  // Anonieme apptelling (ADR 0059): één vaste pixelopvraag per start, zonder gegevens van de speler; main.js doet hem
  appTelling: () => ipcRenderer.invoke('gde:app-telling'),
  liveTreinen: () => ipcRenderer.invoke('gde:live-treinen'),
  // 0.64.1: GPU-status van het hoofdproces voor Technische info (gpudiag.js): alleen lezen, niets over de speler
  gpuInfo: () => ipcRenderer.invoke('gde:gpu-info'),
  // only answered in a --trailer-frames run (main.js)
  captureFrame: (n) => ipcRenderer.invoke('gde:capture-frame', n),
  // only in a --clip run (clipvideo.js): begin / frame / png / end of a clip, one frame at a time
  clip: (cmd, arg) => ipcRenderer.invoke('gde:clip', cmd, arg),
  // only in a --trailer-video run: the sound sheet the export mixes
  videoBegin: (sheet) => ipcRenderer.invoke('gde:video-begin', sheet),
});

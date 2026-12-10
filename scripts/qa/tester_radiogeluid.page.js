// Page half of scripts/qa/tester_bugs.mjs --check=radiogeluid (kwaliteitsronde 0.70, F4i): the radio of F3q, measured on the real
// output instead of by ear. scripts/qa/radiotap.js (--bench-eval) records the limiter output, the music path, the tuning sweep and the
// SFX/voice path; this script plays the moments one by one, each in its own segment: radio on, four taps on N slow and fast, Alt+N,
// Shift+N off and on, the wheel, the DJ ident after 1,1 s (and none while tapping on), in a vehicle, and the music volume at 0.
// Besides the samples it logs per audio block which records play (gain > 0), every pause() of a record with its gain at that moment,
// every gain step of a record's own gain node, and every mumble tone of the DJ ident. scripts/qa/radiogeluid_analyse.mjs judges it all.
// Runs with GDE_MENU_TEST=1 and --audio-graph (nothing is heard). Never writes the real saves or settings (storage keys blocked).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const BLOCK = ['gde-save-v1', 'gde-settings', 'gde-prestaties-v1'];
const setItem0 = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) { if (BLOCK.some((b) => String(k).startsWith(b))) return; return setItem0.call(this, k, v); };
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d && window.__radio); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const T = window.__radioTap;
const out = { fouten: [], segmenten: [], log: [] };
if (!T) return JSON.stringify({ results: { radiogeluid: { fout: 'geen radiotap (bench-eval ontbreekt)' } } });
const cine = await import('/js/cinematics.js');
const RA = await import('/js/audio/radio.js');
const AR = await import('/js/actionradial.js');
const SET = await import('/js/settings.js');
const SPEECH = await import('/js/speech.js');
const origErr = console.error.bind(console);
console.error = (...a) => { out.fouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };

// start a new game and skip the films
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 400; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(150); if (i > 60 && !cine.isCinematicActive()) break; }
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 200);
await sleep(3000);
w.devInvuln = true; w.clock = 13;
D.input.canLock = () => false;

// keys as a player presses them: keydown, a short hold, keyup (always a keyup)
const ev = (type, key, code, mods = {}) => window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, ...mods }));
const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
async function tapN({ shift = false, alt = false, holdMs = 70 } = {}) {
  if (shift) ev('keydown', 'Shift', 'ShiftLeft', { shiftKey: true });
  if (alt) ev('keydown', 'Alt', 'AltLeft', { altKey: true });
  ev('keydown', shift ? 'N' : 'n', 'KeyN', { shiftKey: shift, altKey: alt });
  await frames(2); await sleep(holdMs);
  ev('keyup', shift ? 'N' : 'n', 'KeyN', { shiftKey: shift, altKey: alt });
  if (alt) ev('keyup', 'Alt', 'AltLeft');
  if (shift) ev('keyup', 'Shift', 'ShiftLeft');
  await frames(2);
}

// --- what plays, per audio block ---------------------------------------------------------------------------------------------------
const elId = (el) => (el && (el.gmusicTrack ? el.gmusicTrack.id : el.gmusicJingleKey)) || '?';
const allEls = () => { const s = new Set(RA.radioTrackEls()); const c = RA.radioCurrentTrackEl(); if (c) s.add(c); return [...s]; };
T.stateFn = () => {
  const playing = [];
  for (const el of allEls()) if (!el.paused && !el.ended && el.gmusicGain && el.gmusicGain.gain.value > 0.01) playing.push([elId(el), Math.round(el.gmusicGain.gain.value * 1000) / 1000, Math.round(el.currentTime * 10) / 10]);
  return [playing, (window.__audio.state() || {}).musicBus];
};
const now = () => (T.ctx ? T.ctx.currentTime : 0);
// pause() of a record while it is still loud is a hard cut
const pause0 = HTMLMediaElement.prototype.pause;
const pauses = [];
HTMLMediaElement.prototype.pause = function () {
  try { if (this.gmusicGain && !this.paused) pauses.push({ t: now(), seg: T.cur ? T.cur.name : null, id: elId(this), gain: Math.round(this.gmusicGain.gain.value * 1000) / 1000, bus: (window.__audio.state() || {}).musicBus }); } catch (e) { /* meting */ }
  return pause0.call(this);
};
// every step of a record's own gain (setElGain in audio/radio.js writes .value per frame)
const desc = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
const steps = [];
Object.defineProperty(AudioParam.prototype, 'value', {
  configurable: true, get() { return desc.get.call(this); },
  set(v) {
    try {
      if (this.__el && !this.__el.paused) { const from = desc.get.call(this); if (Math.abs(v - from) > 0.001) steps.push({ t: now(), seg: T.cur ? T.cur.name : null, id: elId(this.__el), from: Math.round(from * 1000) / 1000, to: Math.round(v * 1000) / 1000 }); }
    } catch (e) { /* meting */ }
    desc.set.call(this, v);
  },
});
const markEls = () => { for (const el of allEls()) if (el.gmusicGain) el.gmusicGain.gain.__el = el; };
setInterval(markEls, 100);
// the DJ ident: playTextMumble('R') plays triangle tones around 205 Hz on the sting bus
const lastSet = new WeakMap();
const sv0 = AudioParam.prototype.setValueAtTime;
AudioParam.prototype.setValueAtTime = function (v, t) { try { lastSet.set(this, v); } catch (e) { /* meting */ } return sv0.call(this, v, t); };
const mumbles = [];
const ostart0 = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function (...a) {
  try { const f = lastSet.has(this.frequency) ? lastSet.get(this.frequency) : this.frequency.value; if (this.type === 'triangle' && f > 170 && f < 250) mumbles.push({ t: now(), wt: w.time, seg: T.cur ? T.cur.name : null }); } catch (e) { /* meting */ }
  return ostart0.apply(this, a);
};

// --- wait until a record really plays ----------------------------------------------------------------------------------------------
if (!window.__radio.on()) window.__radio.toggle();
let st = null;
for (let i = 0; i < 120; i++) {
  st = RA.radioState();
  const el = RA.radioCurrentTrackEl();
  if (st.started && el && !el.paused && el.currentTime > 1 && el.gmusicTrack) break;
  await sleep(500);
}
out.start = { state: RA.radioState(), audio: window.__audio.state(), taps: T.taps, sr: T.sr, recorder: T.ready, recorderFout: T.err, zender: window.__radio.station(), zenders: window.__radio.stations() };
await sleep(2500); // the first fade-in of the station is over

// beelden per seconde in een segment: onder last (andere Electron-runs) zegt een meting bij 1 tot 2 beelden per seconde weinig
let frameCount = 0;
(function countFrames() { frameCount++; requestAnimationFrame(countFrames); })();
async function seg(name, fn, tailMs = 3000) {
  markEls();
  const f0 = frameCount, p0 = performance.now();
  T.start(name);
  await sleep(600); // a little of what was before
  const info = { name, zenderVoor: window.__radio.station() };
  try { await fn(info); } catch (e) { info.fout = String(e && e.message || e).slice(0, 200); }
  await sleep(tailMs);
  T.stop();
  info.fps = Math.round(((frameCount - f0) / Math.max(0.001, (performance.now() - p0) / 1000)) * 10) / 10;
  info.zenderNa = window.__radio.station();
  info.radioState = RA.radioState();
  out.segmenten.push(info);
  await sleep(400);
}
const mark = (l) => T.mark(l);

await seg('rust', async () => { mark('rust'); await sleep(2500); }, 500);
await seg('n-langzaam', async () => { for (let i = 0; i < 4; i++) { mark('N'); await tapN(); await sleep(1600); } }, 2500);
await seg('n-snel', async () => { for (let i = 0; i < 4; i++) { mark('N'); await tapN({ holdMs: 50 }); await sleep(110); } }, 3500);
await seg('alt-n', async () => { mark('Alt+N'); await tapN({ alt: true }); }, 3000);
await seg('shift-n', async () => { mark('Shift+N uit'); await tapN({ shift: true }); await sleep(2200); mark('Shift+N aan'); await tapN({ shift: true }); }, 3500);
await seg('wiel', async (info) => {
  mark('wiel open');
  info.open = !!window.__radio.wheel();
  await sleep(900);
  const m = AR.radialModel();
  const items = (m && m.items) || [];
  const cur = window.__radio.station();
  const idx = items.findIndex((it) => it && !it.disabled && it.radio && it.radio !== cur && it.id !== 'zender-uit');
  info.items = items.length; info.keuze = idx >= 0 ? items[idx].radio : null;
  mark('wiel kies');
  if (idx >= 0) AR.radialPick(idx); else AR.closeRadial();
}, 3500);
await seg('ident', async (info) => {
  // tap on for a while (no ident), then stay: one ident after IDENT_SETTLE_S (1,1 s)
  for (let i = 0; i < 3; i++) { mark('N'); await tapN({ holdMs: 40 }); if (i < 2) await sleep(450); }
  mark('blijf');
  info.blijfAt = now();
  info.blijfWt = w.time; // de ident wacht in speltijd (world.time): bij een traag beeld loopt die achter op de klok
  // mag de radio praten (speech.js radioMayTalk)? Een stem die loopt houdt de ident tegen (bewust: nooit over een stem heen)
  info.magPraten = [];
  for (let i = 0; i < 30; i++) { info.magPraten.push([Math.round((now() - info.blijfAt) * 100) / 100, !!SPEECH.radioMayTalk()]); await sleep(150); }
}, 0);

// in a vehicle: the nearest car without a driver (te voet is everything above)
await seg('voertuig', async (info) => {
  const p = w.player;
  const vs = (w.vehicles || []).filter((v) => v && !v.driver && !v.isTrain && !v.isBoat && !v.isHeli && !v.isPlane);
  vs.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const v = vs[0];
  if (!v) { info.fout = 'geen voertuig'; return; }
  p.x = v.x + 2; p.y = v.y; await sleep(300);
  mark('instappen');
  try { p.enterVehicle(v, w); } catch (e) { info.fout = 'instappen: ' + e.message; }
  await sleep(2500);
  info.inVoertuig = !!p.inVehicle; info.model = v.model || v.type || null;
  mark('N'); await tapN();
  await sleep(2500);
  mark('uitstappen');
  try { if (p.inVehicle) p.exitVehicle(w.map, w); } catch (e) { info.fout = 'uitstappen: ' + e.message; }
}, 3000);

// the music slider at 0: the music path must be silent, a switch too (and the tune, which runs through the music bus)
const vol0 = SET.getSettings().musicVolume;
await seg('muziek-0', async () => {
  mark('volume 0'); SET.setSetting('musicVolume', 0);
  await sleep(1500);
  mark('N'); await tapN();
  await sleep(1500);
}, 1000);
SET.setSetting('musicVolume', vol0);
await sleep(1500);
clearInterval(skipper);

out.pauses = pauses;
out.steps = steps.length > 4000 ? steps.slice(-4000) : steps;
out.stepCount = steps.length;
out.mumbles = mumbles;
out.tunes = T.tunes;
out.verlorenBlokken = T.lost; // de recorder (audiothread) gaf een blok niet door: dan is een sprong in de opname geen klik van het spel
out.eind = { state: RA.radioState(), audio: window.__audio.state() };
// marks and events in segment time
out.segs = T.segs.map((s) => {
  const e = T.export(s);
  const t0 = s.t0 === null ? s.at : s.t0;
  const rel = (list) => list.filter((x) => x.seg === s.name).map((x) => ({ ...x, t: Math.round((x.t - t0) * 1000) / 1000 }));
  e.pauses = rel(pauses); e.steps = rel(steps); e.mumbles = rel(mumbles);
  return e;
});
return JSON.stringify({ results: { radiogeluid: out } });

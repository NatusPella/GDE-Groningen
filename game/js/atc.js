// Air traffic control while flying (29-11): the glue between the world and the planner (atcflow.js, lines in atcdata.js).
// One small tick call from main.js (updateAtc): it reads the flight (plane, heli, balloon), turns it into events, and plays the
// next tower line with its recording (linevoice bank, key "speaker|text") or, without a recording, as a subtitle with a short beep:
// never an error and never silence without a hint. Routine lines go through the radio class of the speech channel (every other voice
// cuts them, they wait for silence), emergencies through the job class. Subtitles follow the setting "Ondertitels aan" (a11y.js hides
// them), the whole thing follows "Luchtverkeersleiding" in Instellingen (settings.luchtverkeersleiding, default on).
// It reads the plane and the heli, it never changes them (plane*/HUD code is not touched).
// Samen spelen: local per player (the body of this device, hoofdspeler); every flying player hears his own tower. The heli and
// plane mission of the opener stays the world's; the guest only gets the tower for his own flight.
import { hoofdspeler } from './players.js';
import { getSettings } from './settings.js';
import { lineVoiceFor } from './linevoice.js';
import { playLineVoice, playRadioJingle } from './audio.js';
import { canSpeak, radioMayTalk } from './speech.js';
import { isCinematicActive } from './cinematics.js';
import { createSubtitle } from './subtitleui.js';
import { getDifficultyLevel } from './difficulty.js';
import { helipadById } from './heliflight.js';
import { ROOSTER } from './heliplan.js';
import { heliRunVariant } from './helirun.js';
import { STATIONS } from './atcdata.js';
import { createAtc, observe, nextEntry, commit, TUNING } from './atcflow.js';

const TICK = 0.25;       // s of game time between two looks
const TRAFFIC = [120, 600]; // m: other craft this near are worth a call
const WORDS_PER_S = 2.4;

let st = null;
let acc = 0;
let sub = null;
let subUntil = 0;
let lastWorld = null;

const speakSeconds = (text) => Math.round((String(text).trim().split(/\s+/).filter(Boolean).length / WORDS_PER_S + 0.5) * 10) / 10;

function subtitle() {
  if (!sub) sub = createSubtitle({ id: 'atc-sub', speaker: 'atc-speaker bt-speaker', line: 'atc-line' });
  return sub;
}
function hideSub() {
  subUntil = 0;
  if (sub) sub.hide();
}

// Where the stations are in this world: the strips from vliegplekken.json (w.planeVelden), the heli places from the plan and the helipads.
export function stationPositions(w) {
  const out = new Map();
  const velden = (w && w.planeVelden) || [];
  for (const def of STATIONS) {
    if (def.id === 'eelde') { const e = velden.find((v) => v.id === 'eelde'); if (e) out.set(def.id, { x: e.x, y: e.y }); }
    else if (def.veld) { const v = velden.find((q) => q.naam === def.veld); if (v) out.set(def.id, { x: v.x, y: v.y }); }
    else if (def.id === 'lauwersoog') out.set(def.id, { x: ROOSTER.lauwersoog.x, y: ROOSTER.lauwersoog.y });
    else if (def.id === 'eemshaven') out.set(def.id, { x: ROOSTER.eemshaven.x, y: ROOSTER.eemshaven.y });
    else if (def.id === 'umcg') { const p = helipadById('umcg'); if (p && Math.abs(p.x) < 1e8) out.set(def.id, { x: p.x, y: p.y }); }
  }
  if (!out.has('eelde')) { const p = helipadById('eelde'); if (p) out.set('eelde', { x: p.x, y: p.y }); }
  return out;
}

function craftOf(w, p) {
  if (w.balloonRide && w.balloonRide.craft) return { kind: 'balloon', v: w.balloonRide.craft };
  const v = p && p.inVehicle;
  if (v && v.isPlane && !v.wrecked) return { kind: 'plane', v };
  if (v && v.isHeli && !v.wrecked) return { kind: 'heli', v };
  return { kind: null, v: null };
}

function trafficNear(w, v) {
  const near = (o) => { const d = Math.hypot(o.x - v.x, o.y - v.y); return d >= TRAFFIC[0] && d <= TRAFFIC[1]; };
  let balloon = false, heli = false, plane = false;
  for (const b of w.balloonCrafts || []) if (b !== v && near(b)) { balloon = true; break; }
  for (const o of w.vehicles || []) {
    if (o === v || o.wrecked || o.sinking) continue;
    if (o.isHeli && !heli && near(o)) heli = true;
    else if (o.isPlane && !plane && near(o)) plane = true;
  }
  return { balloon, heli, plane };
}

// The context of one tick for atcflow.observe(); exported for the test of the glue.
export function buildContext(w, p, pos = stationPositions(w)) {
  const { kind, v } = craftOf(w, p);
  if (!kind || !v) return { kind: null };
  const gh = w.map && typeof w.map.groundHeightAt === 'function' ? w.map.groundHeightAt(v.x, v.y, 0) : (v.groundZ || 0);
  const stations = [];
  for (const [id, at] of pos) stations.push({ id, d: Math.hypot(at.x - v.x, at.y - v.y) });
  const home = stations.find((s) => s.id === 'eelde');
  const wx = w.weather && w.weather.active ? w.weather.intensity || 0 : 0;
  const tr = trafficNear(w, v);
  return {
    kind,
    onGround: kind === 'balloon' ? !!v.onGround : v.onGround !== false,
    speed: Math.abs(v.speed || 0),
    agl: Math.max(0, (v.z || 0) - gh),
    vz: Number.isFinite(v.vz) ? v.vz : 0,
    throttle: v.throttle || 0,
    stalled: !!(v.plane && v.plane.stalled),
    stations,
    nearStation: stations.some((s) => s.d < TUNING.lowNearStationM),
    homeD: home ? home.d : 1e9,
    stormy: wx > 0.7,
    rain: wx > 0.15,
    trafficBalloon: tr.balloon, trafficHeli: tr.heli, trafficPlane: tr.plane,
    heliRunVariant: kind === 'heli' ? heliRunVariant() : null,
    balloonRide: kind === 'balloon',
  };
}

export function initAtc() {
  st = createAtc();
  acc = 0;
  hideSub();
}

// Called every frame from main.js (next to updateFlavour). dt in game seconds.
export function updateAtc(dt, w) {
  if (!w || !dt) return;
  if (w !== lastWorld) { lastWorld = w; initAtc(); }
  if (!st) initAtc();
  if (subUntil && w.time >= subUntil) hideSub();
  if (w.paused) return;
  acc += dt;
  if (acc < TICK) return;
  acc = 0;
  let on = true;
  try { on = getSettings().luchtverkeersleiding !== false; } catch (e) { on = true; }
  const p = hoofdspeler(w);
  if (!on || !p || isCinematicActive() || w.pendingRespawn || p.dead) { if (st.queue.length) st.queue = []; hideSub(); st.prev = null; return; }
  const c = buildContext(w, p);
  let chill = false;
  try { chill = getDifficultyLevel() === 'ontspannen'; } catch (e) { chill = false; }
  observe(st, c, w.time, { chill });
  if (!c.kind || !st.queue.length) return;
  const e = nextEntry(st, w.time, { mayRoutine: radioMayTalk(), mayEmergency: canSpeak('job', 'atc') });
  if (!e) return;
  speak(w, e);
}

function speak(w, e) {
  const l = e.line;
  const rec = lineVoiceFor(l.speaker, l.text);
  const emergency = e.prio === 'emergency';
  let dur;
  if (rec) {
    if (!playLineVoice(rec.src, rec.dur, emergency ? 'job' : 'radio')) return; // the channel is taken: try again next tick
    dur = rec.dur;
  } else {
    // without a recording: the subtitle and a short beep of the radio, no speech
    playRadioJingle('tussen');
    dur = speakSeconds(l.text);
  }
  commit(st, e, w.time, dur);
  try {
    const s = subtitle();
    if (s) { s.show(l.speaker, l.text); subUntil = w.time + Math.max(2, dur + 0.4); }
  } catch (err) { /* a missing DOM (test run) is no reason to stop the flight */ }
}

export const atcState = () => st;

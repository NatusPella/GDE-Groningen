import { createBarkBag } from './barkbag.js';
import { NEER_MELDING } from './economy.js'; // de melding bij neergaan (flauwgevallen) start de sting
import { setStoryRadioCue } from './storyradio.js';
import { clamp } from './util.js';
import { FLAGS, perfOff } from './devflags.js';
import { getSettings, onSettingsChange } from './settings.js';
import { zetMono } from './monoaudio.js'; // Mono-geluid: één kanaal op de uitgang
import { refreshThemeVolume } from './theme.js';
import { vehicleContacts } from './vehicle.js';
import { gearboxReadout } from './gearbox.js';
import { createBank, buildImpulse, variantsOf, bufferNames } from './sfx/dsp.js';
import { FX_INFO } from './sfx/fxbank.js';
import { createStemTeller, declick, voiceCap } from './sfx/stemlimiet.js';
import { cutMusicState, setCutMixOff, whenSpeechQuiet } from './sfx/cutmusic.js';
import { zetCutStil, cutStil } from './sfx/cutstil.js';
import { plan as mixPlan, speechDuckFactor, categoryLevel, duckVeilig } from './sfx/mixplan.js';
import { speechDuckStep } from './sfx/sfxfeel.js';
import { createLinkups } from './sfx/linkups.js';
import { brakeSoundOn, brakeFollow, brakeReleaseTimes, squealLevelStep, SQUEAL_HOLD_S, SQUEAL_FADE_TAU, SQUEAL_STOP_AFTER_S } from './sfx/remgeluid.js';
import { createSamples, SAMPLE_INFO, vervangSleutel, variatie, autoDeurPlan, slipLoopNiveau, slipLoopRate, grindNodig, DRIFT_SLIP, driftLoopNiveau, driftLoopRate, HANDREM_MIN_V, SLIPSTOOT_SLIP } from './sfx/samples.js';
import { initAmbience, updateAmbience, ambienceStats, getPlace, playAnimalCall } from './sfx/ambience.js';
import { musicLowpassFor } from './sfx/binnenklank.js';
import { createVoicePreloader } from './voiceprewarm.js';
import { initFoley, updateFoley, propHit, foleyStats } from './sfx/foley.js';
import { speel as speelMissieSting, stingVanEvent, medailleSting } from './sfx/stingen.js';
import { isSfxEvent, eventCoolOk } from './sfx/sfxmap.js';
import { initUiSfx, uiFx, uiWorldInit, updateUiSfx, uiDomEvent, isUiGestureTarget } from './sfx/ui.js';
import { updateSkySfx } from './sfx/sky.js';
import { keysReady, PLANE_KEYS, BOAT_KEYS } from './sfx/aircraft.js';
import { setScenarioHost, updateScenarioMusic, scenarioPlaying, scenarioKey, scenarioBytes } from './audio/scenario.js';
import { registerMemSource } from './memwatch.js';
import { bouwSireneVoice, maakHoornWave, sireneToon } from './audiosirene.js';
import { createParamMemo } from './audio/paramwrite.js';
import { audioDiag, kiesLatencyHint, leesVorige } from './audiodiag.js';
import { createNoiseRegistry } from './audio/ruisbronnen.js';
import { setSpatialHost, makePanner, setPannerPos, distToListener, inverseGain, spatialOut, updateListener, listenerPos, listenerVel, listenerFwd, MAX_DISTANCE, SOURCE_HEIGHT, HRTF_NEAR } from './audio/spatial.js';
import { MIN_TRACK_S } from './musicpick.js';
import * as speech from './speech.js';
import { drunkLevel } from './drunk.js';
import { SPEAKER_MAX, SPEAKER_STOP, SPEAKER_LEVEL, SPEAKER_REF, SPEAKER_ROLLOFF, dopplerRate, edgeFade, pannerGain, pickSpeakers, pickSpeakerTrack } from './bikespeaker.js';
import { barMusicPick, BAR_MUSIC_R } from './venuelife.js'; // G44: muziek uit de open kroegen
import { zakenBinnen } from './horecazaken.js';
import { readClock } from './dailyrhythm.js';
import { rammelInterval } from './studentenfiets.js';
import { PRESTATIE_GELUID, notenVoor, ruisVoor } from './achievementgeluid.js'; // #840: eigen prestatiegeluid
import { KEYS } from './storagekeys.js';
import { loadMuted, createMuteController } from './audiomute.js';
import { noteSound, richtingPijl } from './soundcaptions.js';
import { PAK_NOTEN } from './lokgeluid.js';
import { stingNoten, stingDuur, createStingGate } from './stings.js';
import { GMUSIC_VOLUME, masterGain, musicVolume, musicBusGain, volumeValue } from './sfx/volume.js';
import { dempMelding, stemNiveau } from './coopgeluid.js';
import { hoofdspeler } from './players.js';
import { onReset } from './lifecycle.js';
import { setVehicleVoices, buildEngineVoice, buildHeliVoice, buildEarlyReflections, buildSquealVoice, buildRumbleVoice, buildScrapeVoice } from './audio/vehiclevoices.js';
import { setWaterHost, updateSailing, updatePaddling, noMotor, sailPowered } from './audio/water.js';
// De radio en de G-Music-machine wonen in audio/radio.js (#519); de namen die
// de rest van het spel hier importeert blijven dezelfde.
import { setRadioDeps, loadGMusicManifest, updateGMusic, enqueueGmusicJingle, cueGmusicTrack, radioSleep, radioWake, radioUnlock, radioCtxStalled, radioWasSuspended, watchRadio, radioPoke, radioState, radioTrackEls, radioCurrentTrackEl, radioOn, radioProg } from './audio/radio.js';
import { devWarn } from './devwarn.js';
export { setRadioOn, setRadioProgramme, setRadioChannel, radioTrackEls as radioTrackList, radioNowTrack, onRadioBreak, radioInBreak, setRadioBreakWanted } from './audio/radio.js';

// the camera comes from main.js (setAudioCamera): audio.js does not import scene3d.js (#108)
let getCamera = () => null;
export function setAudioCamera(fn) { getCamera = fn; }

if (typeof window !== 'undefined') window.__speech = speech;

const SPEED_OF_SOUND = 343;
const ENGINE_VOICES = 4;
const ENGINE_RANGE = 70;
const SIREN_VOICES = 3;
const SPEECH_RANGE = 45;
const SIREN_LOW_FREQ = 440;
const SIREN_HOLD_MIN = 0.5;
const SIREN_HOLD_MAX = 0.7;

// Pre-recorded TTS voicelines - Tammo/Tessa only, never reused by NPCs/
// police/anyone else. The script is intentionally asymmetric (not every
// character has every line) - playVoiceline() below just no-ops on a
// missing key rather than substituting the wrong character's line.
// Each key now has 3 phrasing variants (same character voice/delivery,
// different words) picked at random - the first is the original file, _v1/
// _v2 are the newer additions, per feedback that a single fixed line per
// trigger got repetitive fast.
function variants(dir, key) {
  return [`./audio/voicelines/${dir}/${key}.ogg`, `./audio/voicelines/${dir}/${key}_v1.ogg`, `./audio/voicelines/${dir}/${key}_v2.ogg`];
}
const TAMMO_LINES = {
  wapen_opgepakt: variants('tammo', 'wapen_opgepakt'),
  geld_opgepakt: variants('tammo', 'geld_opgepakt'),
  auto_gejat: variants('tammo', 'auto_gejat'),
  missie_gestart: variants('tammo', 'missie_gestart'),
  missie_gelukt: variants('tammo', 'missie_gelukt'),
  missie_mislukt: variants('tammo', 'missie_mislukt'),
  opgepakt: variants('tammo', 'opgepakt'),
  water_panic: variants('tammo', 'water_panic'),
};
const ANITA_LINES = {
  wapen_opgepakt: variants('anita', 'wapen_opgepakt'),
  geld_opgepakt: variants('anita', 'geld_opgepakt'),
  missie_gestart: variants('anita', 'missie_gestart'),
  missie_gelukt: variants('anita', 'missie_gelukt'),
  missie_mislukt: variants('anita', 'missie_mislukt'),
  opgepakt: variants('anita', 'opgepakt'),
  kus: variants('anita', 'kus'),
};

// NPC ambient chatter, police barks, Kiekdoar phone-feed lines - each key has
// a few voice variants recorded for it; playX() below always picks one at
// random so the same trigger doesn't sound identical every time.
const NPC_PHRASE_AUDIO = Array.from({ length: 34 }, (_, i) =>
  [0, 1, 2].map((v) => `./audio/npc/phrase_${i}_v${v}.ogg`));

// a story moment that asks for one record (storyradio.js, muzieklijst C06 and C28) cues it on the radio
setStoryRadioCue(cueGmusicTrack);

const POLICE_BARK_KEYS = ['stop_politie', 'zet_kant', 'verdachte_voertuig', 'handen_omhoog', 'achtervolging', 'aangehouden'];
const POLICE_BARK_AUDIO = {};
for (const k of POLICE_BARK_KEYS) POLICE_BARK_AUDIO[k] = [0, 1, 2, 3, 4].map((v) => `./audio/police/${k}_v${v}.ogg`);
const POLICE_CHASE_START_KEYS = ['stop_politie', 'zet_kant', 'verdachte_voertuig', 'handen_omhoog', 'achtervolging'];
// #1389, #1650: the barks rotate over every recorded clip (5 lines x 5 voices) instead of a fresh
// random pick, so a chase doesn't hear the same clip twice in a row; a clip heard in the
// last minute waits its turn. The street phrases rotate their three voices the same way.
export const POLICE_BARK_COOLDOWN = 60;
const chaseBarkBag = createBarkBag(POLICE_CHASE_START_KEYS.flatMap((k) => POLICE_BARK_AUDIO[k]), { cooldown: POLICE_BARK_COOLDOWN });
const arrestBarkBag = createBarkBag(POLICE_BARK_AUDIO.aangehouden);
const npcVariantBags = NPC_PHRASE_AUDIO.map((paths) => createBarkBag(paths));

const SIKKOM_AUDIO_KEYS = ['wanted_up_1', 'wanted_up_2', 'wrecked_up_1', 'wrecked_up_2', 'copkill_up', 'pedkill_up', 'kill_up', 'mission_up', 'weather_storm_start', 'weather_storm_end'];
const SIKKOM_AUDIO = {};
for (const k of SIKKOM_AUDIO_KEYS) SIKKOM_AUDIO[k] = [0, 1].map((v) => `./audio/nieuws/${k}_v${v}.ogg`);

let ctx = null;
let master = null;
let sfxBus = null;
let worldBus = null;
let worldIn = null;
let voiceBus = null;
let voiceDry = null;
let voiceMeter = null, voiceMeterBuf = null, voiceMeterT = -1, voiceMeterV = null;
// Het niveau (RMS, 0..1) van wat er nu gesproken wordt, of null als er geen stem klinkt of er geen geluid is (gedempt, geen context).
// Eén meting per audioframe, ook als meerdere acteurs het vragen; geen allocaties. Voor de kaak in cutscenes (actoranim.js setVoiceLevelSource).
export function voiceLevel() {
  if (!ctx || muted || !voiceMeter || !voiceMeterBuf) return null;
  if (!storyVoice && !banterVoice && !contactVoice) return null;
  const t = ctx.currentTime;
  if (t === voiceMeterT) return voiceMeterV;
  voiceMeterT = t;
  voiceMeter.getFloatTimeDomainData(voiceMeterBuf);
  let sum = 0;
  for (let i = 0; i < voiceMeterBuf.length; i++) sum += voiceMeterBuf[i] * voiceMeterBuf[i];
  voiceMeterV = Math.sqrt(sum / voiceMeterBuf.length);
  return voiceMeterV;
}
let engineBus = null;
let sirenBus = null;
let musicBus = null;
let musicOut = null;
let musicLp = null; // drunk.js muffles the music
let scenarioOut = null; // scenario-, missie- en thuismuziek: eigen uitgang en filter, zonder de binnenmuur van de radio (audit 13-12)
let scenarioLp = null;
let trafficBus = null;
let ambBus = null;
let uiBus = null;
let stingBus = null;
let reverb = null;
let bank = null;
let samples = null;   // de CC0-opnames van game/audio/sfx (sfx/samples.js, #460)
let kit = null;
let noiseBuffer = null;
let worldReady = false;

// One-shot voice budget by priority: 0 ambience/foley, 1 normal, 2 must-play.
const VOICE_CAPS = [26, 54, 76];
let activeVoices = 0;
// de ruisbronnen (audio/ruisbronnen.js): telt de levende lussen en zet een doorlopende ruisstem die uit hoort te zijn maar open staat alsnog dicht
const ruis = createNoiseRegistry({ onFix: (naam, param) => { try { param.cancelScheduledValues(0); param.value = 0; paramMemo.forget(param); } catch (e) { devWarn('audio', e); } fix('ruis-vast:' + naam); } });
const stemTeller = createStemTeller();   // per categorie (sfx/stemlimiet.js)
function voiceOk(prio = 1) { return activeVoices < voiceCap(prio, VOICE_CAPS); }

const AMB_LEVEL = 0.9;
const duckState = { amount: 0, until: 0, level: 0 };
// hoe sterk een uitgesproken regel nu de motor en de omgeving dempt (0..1), zacht in en uit (#173)
let speechLevel = 0;
// the duck holds a moment after the last word, so the mix does not pump between two lines (sfx/sfxfeel.js)
const speechDuck = { level: 0, hold: 0 };

function duckAmbience(amount, hold) {
  if (!ctx) return;
  ({ amount, hold } = duckVeilig(amount, hold));
  const t = ctx.currentTime;
  if (t > duckState.until) duckState.amount = 0;
  duckState.amount = Math.max(duckState.amount, amount);
  duckState.until = Math.max(duckState.until, t + hold);
}

function updateDucking(dt) {
  const t = ctx.currentTime;
  if (sirenAudible > 0.05) duckAmbience(clamp(sirenAudible * 3, 0, 0.5), 0.2);
  if (t > duckState.until) duckState.amount = 0;
  const target = duckState.amount;
  duckState.level += (target - duckState.level) * Math.min(1, dt * (target > duckState.level ? 12 : 1.5));
  speechLevel = speechDuckStep(speechDuck, voiceBusy(), dt);
  ambBus.gain.value = AMB_LEVEL * (1 - duckState.level) * speechDuckFactor('omgeving', speechLevel);
}

// Street canyon vs open square: two generated impulse responses, wet levels
// set from building density around the listener (see sfx/ambience.js).
function buildReverb() {
  const send = ctx.createGain();
  send.gain.value = 0.18;
  const canyon = ctx.createConvolver();
  canyon.buffer = buildImpulse(ctx, 1.1, { decay: 3.2, damp: 0.25, seed: 7, early: [[0.011, 0.5], [0.019, 0.4], [0.031, 0.35], [0.047, 0.25]] });
  const open = ctx.createConvolver();
  open.buffer = buildImpulse(ctx, 2.2, { decay: 2.2, damp: 0.45, seed: 11, early: [[0.06, 0.2], [0.11, 0.12]] });
  // binnen (audit 13-12): een kleine kamer en een hal of kerk in plaats van de straatgalm
  const room = ctx.createConvolver();
  room.buffer = buildImpulse(ctx, 0.45, { decay: 3.6, damp: 0.3, seed: 19, early: [[0.004, 0.6], [0.009, 0.45], [0.015, 0.3]] });
  const hall = ctx.createConvolver();
  hall.buffer = buildImpulse(ctx, 2.6, { decay: 2.4, damp: 0.35, seed: 23, early: [[0.02, 0.35], [0.045, 0.3], [0.08, 0.2]] });
  const roomGain = ctx.createGain();
  roomGain.gain.value = 0;
  const hallGain = ctx.createGain();
  hallGain.gain.value = 0;
  room.connect(roomGain).connect(worldIn);
  hall.connect(hallGain).connect(worldIn);
  const canyonGain = ctx.createGain();
  canyonGain.gain.value = 0.3;
  const openGain = ctx.createGain();
  openGain.gain.value = 0.15;
  send.connect(canyon).connect(canyonGain).connect(worldIn);
  send.connect(open).connect(openGain).connect(worldIn);
  // #1758 graph-bypass: the room and hall convolvers only get the signal while their wet gain is up (outside they sit at 0 and still convolved
  // every block); `on` is the current state, `idleAt` when the gain was last seen at 0
  const bypass = { room: { node: room, on: false, idleAt: 0 }, hall: { node: hall, on: false, idleAt: 0 } };
  return { send, canyonGain, openGain, roomGain, hallGain, bypass };
}
const CONVOLVER_IDLE_S = 4; // the wet gain fades with a 0.5 s time constant: after 4 s it is under -50 dB and the feed may go
function feedConvolver(send, b, wanted, t) {
  if (wanted > 0.001) {
    b.idleAt = 0;
    if (!b.on) { send.connect(b.node); b.on = true; }
  } else if (b.on) {
    if (!b.idleAt) b.idleAt = t;
    else if (t - b.idleAt >= CONVOLVER_IDLE_S) { try { send.disconnect(b.node); } catch (e) { devWarn('audio', e); } b.on = false; b.idleAt = 0; }
  }
}

function setReverb(density, openness, closedCabin, inside = null) {
  if (!reverb) return;
  const t = ctx.currentTime;
  const out = inside ? inside.outside : 1; // binnen: geen straatgalm, wel die van de kamer of hal
  reverb.canyonGain.gain.setTargetAtTime((0.08 + density * 0.55) * out, t, 0.5);
  reverb.openGain.gain.setTargetAtTime((0.05 + openness * 0.4 + (1 - density) * 0.05) * out, t, 0.5);
  reverb.roomGain.gain.setTargetAtTime(inside ? inside.room : 0, t, 0.5);
  reverb.hallGain.gain.setTargetAtTime(inside ? inside.hall : 0, t, 0.5);
  if (reverb.bypass) { feedConvolver(reverb.send, reverb.bypass.room, inside ? inside.room : 0, t); feedConvolver(reverb.send, reverb.bypass.hall, inside ? inside.hall : 0, t); }
  reverb.send.gain.setTargetAtTime(closedCabin ? 0.05 : 0.2, t, 0.3);
}

let engine = null;
let sirenVoices = [];
let engineVoices = [];
let heliVoice = null;
let sirenAudible = 0;
let mixAccum = 0;

let seenBullets = new WeakSet();
let seenParticles = new WeakSet();
let seenDeadPeds = new WeakSet();
let seenWrecks = new WeakSet();
const lastCrashAt = new WeakMap();
const hornWasOn = new WeakMap();
const MAX_RICOCHETS_PER_FRAME = 3;
const CRASH_MIN_GAP = 0.35;

const MUTE_STORAGE_KEY = KEYS.muted;
const PLAYER_HURT_MIN_GAP = 0.4;

let prev = null;
let seenMessages = null;
let muted = loadMuted(MUTE_STORAGE_KEY, typeof localStorage !== 'undefined' ? localStorage : null);
const muteController = createMuteController({
  key: MUTE_STORAGE_KEY,
  storage: typeof localStorage !== 'undefined' ? localStorage : null,
  get: () => muted,
  set: (v) => { muted = v; },
  apply: () => { if (ctx) applyOutputGains(0.05); },
  refresh: () => refreshThemeVolume(),
  ensure: () => { if (!ctx) ensureCtx(); },
  unlock: () => unlockAudio(),
  resume: () => resumeCtx('unmute'),
  world: () => lastWorld,
  touch: () => isTouchDevice(),
  notify: (aan, { touch }) => dempMelding(aan, { touch }),
});
let lastHurtAt = -Infinity;
const engineState = { freq: 42, gain: 0, gear: 0, shiftUntil: 0, startAt: 0, vehicle: null, kind: 0, startDelay: -1, prevThr: 0 };
const sirenState = { gain: 0 };
const musicState = { gain: GMUSIC_VOLUME };

function nowSec() {
  return performance.now() / 1000;
}

// The whole output, from the saved master volume (sfx/volume.js). Mute is
// applied by the callers, so the watchdog can tell "quiet" from "muted".
function masterLevel() {
  return masterGain(getSettings(), { menu: menuAudio });
}

// Title screen: the city itself at a lower level and no music; the theme song
// waits for Doorgaan / Nieuw spel (theme.js). Leaving re-primes the change
// detectors so loading a save doesn't chime its money and armour.
let menuAudio = false;
export function setMenuAudio(on) {
  if (menuAudio === !!on) return;
  menuAudio = !!on;
  if (!menuAudio && worldReady && lastWorld) primeWorld(lastWorld);
  if (ctx && master) applyOutputGains(0.6);
}

onSettingsChange((st) => {
  if (!ctx) return;
  zetMono(ctx.destination, !!st.monoGeluid);
  const t = ctx.currentTime;
  if (master && !muted) master.gain.setTargetAtTime(masterLevel(), t, 0.05);
  if (musicOut && !muted) musicOut.gain.setTargetAtTime(masterLevel(), t, 0.05);
  if (scenarioOut && !muted) scenarioOut.gain.setTargetAtTime(masterLevel(), t, 0.05);
  if (worldBus) worldBus.gain.setTargetAtTime(volumeValue(st.sfxVolume, 0.75), t, 0.05);
  if (voiceBus) voiceBus.gain.setTargetAtTime(volumeValue(st.voiceVolume), t, 0.05);
  if (voiceDry) voiceDry.gain.setTargetAtTime(volumeValue(st.voiceVolume), t, 0.05);
  // the music slider lands at once, also while no game runs (title screen) or
  // the theme song owns the music and updateGMusic does not touch the bus
  if (musicBus) musicBus.gain.setTargetAtTime(musicBusGain(st, musicState.gain) * stingDuckMul(0), t, 0.05);
});

export function isMuted() {
  return muted;
}

// Dempen is per speler (#434): elke gast hoort zijn eigen uitgang en houdt zijn
// eigen stand. Dezelfde toets, de knop en de indicator op de HUD zetten hem
// weer aan. Bij het aanzetten vragen we de browser om een verse start: een
// context die het OS of de tab tijdens het dempen liet vallen, start alleen in
// een echte handeling weer, en een gast die niet meer hoort hoe hij terug moet,
// blijft anders stil zitten.
export function setMuted(on) {
  return muteController.setMuted(on);
}

export function toggleMute() {
  return muteController.toggleMute();
}

// touch-device is the class of touch.js: there the U key does not exist, so
// the indicator says tap instead.
function isTouchDevice() {
  return typeof document !== 'undefined' && !!document.documentElement && document.documentElement.classList.contains('touch-device');
}

function buildNoiseBuffer(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function buildEngine() {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;
  filter.connect(engineBus);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.value = engineState.freq;
  osc1.connect(filter);
  osc1.start();

  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.value = engineState.freq * 2;
  osc2.detune.value = 8;
  const gain2 = ctx.createGain();
  gain2.gain.value = 0.35;
  osc2.connect(gain2).connect(filter);
  osc2.start();

  return { osc1, osc2, filter };
}

// --- 3D positioning -------------------------------------------------------
// World (x, y) maps to three/WebAudio (x, z); the listener follows the 3D
// camera, so the same right-handed frame is shared by picture and sound.
// listenerPos and listenerVel live in audio/spatial.js (updateListener moves them).

// NL/EU two-tone "hi-lo" wail, one pooled voice per nearby police unit.
function buildSirenVoice() {
  return bouwSireneVoice({ ctx, bestemming: sirenBus, maakPanner: (o) => makePanner(o), laagFrequentie: SIREN_LOW_FREQ });
}

// --- synthesized engines (sfx/engineworklet.js) ---------------------------
// Until the worklet has loaded, or where AudioWorklet is missing (non-secure
// origins), the oscillator engines above stay in charge.
let synth = { player: null, traffic: null };

async function loadEngineWorklet() {
  if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return;
  try {
    await ctx.audioWorklet.addModule(new URL('./sfx/engineworklet.js', import.meta.url));
  } catch (e) {
    return;
  }
  const player = new AudioWorkletNode(ctx, 'gde-engine', {
    numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 1], processorOptions: { voices: 1, road: true, stereo: true },
  });
  const traffic = new AudioWorkletNode(ctx, 'gde-engine', {
    numberOfInputs: 0, numberOfOutputs: ENGINE_VOICES, outputChannelCount: Array(ENGINE_VOICES).fill(1),
    processorOptions: { voices: ENGINE_VOICES, running: true },
  });
  engine.osc1.stop(); engine.osc2.stop(); engine.filter.disconnect();
  engineBus.gain.cancelScheduledValues(ctx.currentTime);
  engineBus.gain.value = 1;
  player.connect(engineBus, 0);
  engineEarly = buildEarlyReflections();
  player.connect(engineEarly.input, 0);
  const roadGain = ctx.createGain();
  player.connect(roadGain, 1);
  roadGain.connect(worldIn);
  rumbleVoice.gain.gain.cancelScheduledValues(ctx.currentTime);
  rumbleVoice.gain.gain.value = 0;
  paramMemo.forget(rumbleVoice.gain.gain);
  engineVoices.forEach((voice, i) => {
    voice.osc.stop();
    voice.gain.disconnect();
    voice.distLp = ctx.createBiquadFilter();
    voice.distLp.type = 'lowpass';
    voice.distLp.Q.value = 0.5;
    voice.distLp.frequency.value = 2000;
    traffic.connect(voice.distLp, i);
    voice.distLp.connect(voice.panner);
  });
  engineState.vehicle = null;
  synth = { player, traffic };
}

let engineEarly = null;

function playTone({ freq, freqEnd, type = 'sine', duration = 0.15, gain = 0.3, delay = 0, filterFreq = null, out = null, bus = null, prio = 1 }) {
  if (!voiceOk(prio)) return;
  activeVoices++;
  const t0 = ctx.currentTime + delay;
  const t1 = t0 + duration;
  const osc = ctx.createOscillator();
  if (type === 'horn') osc.setPeriodicWave(maakHoornWave(ctx));
  else osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t1);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.01, duration * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t1);

  let tail = osc;
  let filter = null;
  if (filterFreq) {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    osc.connect(filter);
    tail = filter;
  }
  tail.connect(g).connect(out ? out.node : bus || sfxBus);
  if (out) out.hold();

  osc.start(t0);
  osc.stop(t1 + 0.03);
  osc.onended = () => {
    activeVoices--;
    osc.disconnect();
    g.disconnect();
    if (filter) filter.disconnect();
    if (out) out.release();
  };
}

function playNoiseBurst({ duration = 0.12, freq = 1200, freqEnd, q = 1, gain = 0.5, type = 'bandpass', delay = 0, out = null, bus = null, prio = 1 }) {
  if (!voiceOk(prio)) return;
  // een NaN in een van de waarden gooit hieronder (setValueAtTime) nadat de stem is geteld: de teller bleef dan hangen en de bron zonder einde
  if (!Number.isFinite(duration + freq + q + gain + delay) || (freqEnd !== undefined && !Number.isFinite(freqEnd))) { audioDiag.note('nan', 'noise-burst met een niet-eindige waarde'); return; }
  activeVoices++;
  const t0 = ctx.currentTime + delay;
  const t1 = t0 + duration;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t1);
  filter.Q.value = q;

  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t1);

  src.connect(filter).connect(g).connect(out ? out.node : bus || sfxBus);
  if (out) out.hold();
  src.start(t0, Math.random() * Math.max(0, 1.9 - duration));
  src.stop(t1 + 0.03);
  src.onended = () => {
    activeVoices--;
    src.disconnect();
    filter.disconnect();
    g.disconnect();
    if (out) out.release();
  };
}

// One-shot from the procedural sample bank (sfx/dsp.js); silently skipped
// while the buffer is still being rendered or the voice budget is spent.
function playBuf(name, { out = null, bus = null, gain = 0.5, rate = 1, delay = 0, prio = 1, lp = 0, buffer: own = null, cat = null } = {}) {
  if (!ctx || (!bank && !own) || !voiceOk(prio)) return null;
  const buffer = own || bank.get(name);
  if (!buffer) return null;
  // per categorie een grens (sfx/stemlimiet.js): een menigte stappen of dieren eet de stemmen van een knal niet op
  // een niet-eindige delay of rate geeft NaN-tijden en een RangeError in start(): zonder deze bewaking zou de teller nooit teruggegeven worden (review 21-11)
  if (!Number.isFinite(delay) || delay < 0) delay = 0;
  if (!Number.isFinite(rate) || rate <= 0) rate = 1;
  if (!stemTeller.neem(cat, prio)) return null;
  activeVoices++;
  try {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  // declick: een korte fade in en uit, zodat een opname die niet op nul begint of eindigt niet tikt
  const dk = declick(buffer.duration / Math.max(0.05, rate));
  const t0 = ctx.currentTime + delay;
  const level = Number.isFinite(gain) ? gain : 0;
  if (dk.fadeIn > 0 && level > 0) {
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(level, t0 + dk.fadeIn);
    if (dk.fadeUit > 0) {
      g.gain.setValueAtTime(level, t0 + dk.uitStart);
      g.gain.linearRampToValueAtTime(0, t0 + dk.uitStart + dk.fadeUit);
    }
  } else g.gain.value = level;
  let filter = null;
  if (lp) {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lp;
    src.connect(filter).connect(g);
  } else src.connect(g);
  g.connect(out ? out.node : bus || sfxBus);
  if (out) out.hold();
  src._gain = g; // voor een opname die een toestand volgt en snel uit moet (releaseBrakeVoice, #1528)
  src.start(t0);
  src.onended = () => {
    activeVoices--;
    stemTeller.geef(cat);
    src.disconnect();
    g.disconnect();
    if (filter) filter.disconnect();
    if (out) out.release();
  };
  return src;
  } catch (e) {
    activeVoices--;
    stemTeller.geef(cat);
    return null;
  }
}

function playHit(out) {
  playNoiseBurst({ duration: 0.09, freq: 1800, freqEnd: 400, q: 0.8, gain: 0.5, out });
  playTone({ freq: 140, freqEnd: 60, type: 'triangle', duration: 0.08, gain: 0.35, out });
}

function playCopSting(out) {
  playTone({ freq: 260, freqEnd: 70, type: 'sawtooth', duration: 0.35, gain: 0.3, filterFreq: 900, out });
  playNoiseBurst({ duration: 0.2, freq: 500, freqEnd: 120, q: 0.7, gain: 0.25, delay: 0.02, out });
}

function playPedSting(out) {
  playTone({ freq: 900, freqEnd: 500, type: 'sine', duration: 0.12, gain: 0.28, out });
}

// Sampled shot (sfx/dsp.js) with a sine sub-thump for weight and the
// street's slap-back; the old synthesized version stays as the fallback
// while the samples are still being rendered.
// [sample prefix, variants, gain, pitch]: G47 gives the new guns their own voice from the existing recordings: the revolver a
// lower, fuller pistol, the karabijn and the mitrailleur a deeper, heavier burst, the dubbelloops a slightly lower shotgun.
const GUN_BUF = { pistol: ['gun_pistol_', 3, 0.85], uzi: ['gun_uzi_', 3, 0.6], shotgun: ['gun_shotgun_', 2, 0.95], jachtgeweer: ['gun_shotgun_', 2, 1, 0.72], revolver: ['gun_pistol_', 3, 0.95, 0.8], karabijn: ['gun_uzi_', 3, 0.72, 0.82], mitrailleur: ['gun_uzi_', 3, 0.78, 0.7], dubbelloops: ['gun_shotgun_', 2, 1, 0.9] };
const HEAVY_SHOT = new Set(['shotgun', 'dubbelloops']);
const RAPID_SHOT = new Set(['uzi', 'karabijn', 'mitrailleur']);
function playGunshot(x, y, weapon, close = false) {
  const out = spatialOut(x, y, { ref: 8, rolloff: 0.8, prio: close ? 2 : 1 });
  if (!out) return;
  const [pre, n, gain, pitch = 1] = GUN_BUF[weapon] || GUN_BUF.pistol;
  const r = (0.94 + Math.random() * 0.12) * pitch;
  const heavy = HEAVY_SHOT.has(weapon), rapid = RAPID_SHOT.has(weapon);
  if (playBuf(pre + Math.floor(Math.random() * n), { out, gain, rate: r, prio: close ? 2 : 1 })) {
    playTone({ freq: heavy ? 72 : weapon === 'revolver' ? 80 : 96, freqEnd: 36, type: 'sine', duration: heavy ? 0.3 : weapon === 'revolver' ? 0.22 : 0.16, gain: weapon === 'uzi' ? 0.22 : rapid ? 0.28 : 0.4, out, prio: close ? 2 : 1 });
    if (!rapid || Math.random() < 0.3) playBuf('gun_echo', { out, gain: heavy || weapon === 'revolver' ? 0.3 : 0.2, rate: r, delay: 0.03, lp: 2600 });
    if (close) duckAmbience(heavy ? 0.55 : 0.3, 0.35);
    return;
  }
  if (heavy) {
    playNoiseBurst({ duration: 0.28, freq: 1600, freqEnd: 250, q: 0.6, gain: 0.6, out });
    playTone({ freq: 120, freqEnd: 40, type: 'triangle', duration: 0.2, gain: 0.45, out });
  } else if (rapid) {
    playNoiseBurst({ duration: 0.06, freq: 2800, freqEnd: 900, q: 0.9, gain: 0.38, out });
    playTone({ freq: 200, freqEnd: 80, type: 'triangle', duration: 0.05, gain: 0.22, out });
  } else {
    playNoiseBurst({ duration: 0.12, freq: 2400, freqEnd: 600, q: 0.8, gain: 0.5, out });
    playTone({ freq: 170, freqEnd: 50, type: 'triangle', duration: 0.1, gain: 0.35, out });
  }
}

function playRicochet(x, y) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.2, range: 60 });
  if (!out) return;
  const r = Math.random();
  const k = 0.85 + Math.random() * 0.35;
  if (r < 0.3) {
    playBuf('ric_whine', { out, gain: 0.12, rate: k });
    return;
  }
  playNoiseBurst({ duration: 0.05, freq: 3200 * k, freqEnd: 1500, q: 1.5, gain: 0.22, type: 'highpass', out });
  if (r < 0.65) playTone({ freq: 2600 * k, freqEnd: 1400 * k, type: 'sine', duration: 0.09, gain: 0.06, out });
  else playTone({ freq: 1900 * k, freqEnd: 3100 * k, type: 'triangle', duration: 0.12, gain: 0.035, out });
  if (Math.random() < 0.4) playNoiseBurst({ duration: 0.12, freq: 700, freqEnd: 300, q: 0.8, gain: 0.08, type: 'lowpass', delay: 0.01, out });
}

function playExplosion(x, y) {
  noteSound('explosion', { dist: Math.hypot(x - listenerPos.x, y - listenerPos.z), dir: richtingPijl(x - listenerPos.x, y - listenerPos.z, listenerFwd.x, listenerFwd.z) });
  const out = spatialOut(x, y, { ref: 10, rolloff: 0.7, prio: 2 });
  if (!out) return;
  duckAmbience(0.75, 1.6);
  playFx('explosion_boom', x, y);
  playNoiseBurst({ duration: 1.1, freq: 1400, freqEnd: 70, q: 0.5, gain: 0.85, type: 'lowpass', out, prio: 2 });
  playTone({ freq: 90, freqEnd: 28, type: 'sine', duration: 0.9, gain: 0.55, out, prio: 2 });
  playNoiseBurst({ duration: 1.7, freq: 500, freqEnd: 60, q: 0.6, gain: 0.25, type: 'lowpass', delay: 0.2, out, prio: 2 });
  playBuf('glass', { out, gain: 0.2, rate: 0.8, delay: 0.03 });
  for (let i = 0; i < 5; i++) playBuf('prop_metal', { out, gain: 0.05, rate: 0.6 + Math.random() * 0.8, delay: 0.5 + Math.random() * 1.4 });
}

// One effect of sfx/fxbank.js at a place: mixer category level, a random
// variant, the speed-of-sound delay and an air low pass from sfx/mixplan.js
// (the panner does the distance gain). false while the sample still renders.
const fxLastAt = new Map();
const sfxEventLast = new Map();
const FX_MIN_GAP = 0.12;
// why an effect did not sound, for the QA run (scripts/qa/sfx_levels.mjs)
const fxStats = { played: 0, notReady: 0, far: 0, noOut: 0, gap: 0 };
export function sfxStats() { return { ...fxStats, size: bank ? bank.size() : -1, pending: bank ? bank.pending() : -1, ready: bank ? Object.keys(FX_INFO).filter((n) => bank.has(n)).length : 0, total: Object.keys(FX_INFO).length }; }
function playFx(name, x, y, opts = {}) {
  // een opname in plaats van de synth (sfx/samples.js FX_VERVANG, SFX ronde 3): alleen als hij geladen is
  const rec = samples ? vervangSleutel(name, (k) => samples.has(k)) : null;
  if (rec && ctx) {
    // an event of the central sound map (sfx/sfxmap.js): a cool-down per event, not per clip
    if (isSfxEvent(name) && !eventCoolOk(sfxEventLast, name, ctx.currentTime)) return true;
    return playSample(rec, x, y, { gain: opts.gain });
  }
  const info = FX_INFO[name] || FX_INFO[`${name}_0`];
  if (!ctx || !bank || !info) return false;
  // the same effect twice within a blink (two events for one thing) is one
  if (ctx.currentTime - (fxLastAt.get(name) ?? -1) < FX_MIN_GAP) { fxStats.gap++; return true; }
  fxLastAt.set(name, ctx.currentTime);
  const names = bufferNames().includes(name) ? [name] : variantsOf(name);
  const buf = names[Math.floor(Math.random() * names.length)];
  const d = distToListener(x, y);
  if (d > info.range) { fxStats.far++; return true; }
  const out = spatialOut(x, y, { ref: info.ref, rolloff: 0.6, range: info.range, prio: 2 });
  if (!out) { fxStats.noOut++; return true; }
  const p = mixPlan(info, d, Math.floor(Math.random() * 1e9));
  const speaking = voiceBusy() ? speechDuckFactor(info.cat, 1) : 1;
  const src = playBuf(buf, { out, gain: info.gain * p.gain * (opts.gain ?? 1) * speaking, rate: p.rate * (opts.rate ?? 1), delay: p.delay, lp: p.lp, prio: 2, cat: info.cat });
  if (src) fxStats.played++; else fxStats.notReady++;
  return !!src;
}

// One recording of sfx/samples.js at a place (#460): the same bus, panner, distance cut-off, air low pass and
// speech ducking as playFx, a little random pitch (+-4%) and level (+-1.5 dB), a cool-down against repeats.
// false = no recording loaded: the caller plays its synth. true = handled (also when too far or just played).
export function sampleStats() { return samples ? { ...samples.stats } : null; }
function playSample(key, x, y, opts = {}) {
  const info = SAMPLE_INFO[key];
  if (!ctx || !samples || !info) return false;
  const buffer = samples.buffer(key);
  if (!buffer) return false;
  if (!samples.cool(key, ctx.currentTime)) return true;
  const d = distToListener(x, y);
  if (d > info.range) return true;
  const out = spatialOut(x, y, { ref: info.ref, rolloff: 0.6, range: info.range, prio: 2 });
  if (!out) return true;
  const p = mixPlan(info, d, 0);   // vertraging en luchtfilter; niveau en variatie hieronder
  const v = variatie();
  const speaking = voiceBusy() ? speechDuckFactor(info.cat, 1) : 1;
  const src = playBuf(null, { buffer, out, gain: info.gain * categoryLevel(info.cat) * v.gain * (opts.gain ?? 1) * speaking, rate: v.rate * (opts.rate ?? 1), delay: p.delay + (opts.delay ?? 0), lp: p.lp, prio: 2, cat: info.cat });
  if (src && opts.onVoice) opts.onVoice(src);
  return true;
}

// Een remopname laten volgen wat de rem doet (#1528): zodra de rem los is of het voertuig bijna stilstaat, gaat hij binnen ca. 0,1 s uit
// in plaats van helemaal uit te spelen.
function releaseBrakeVoice(src) {
  if (!ctx || !src || !src._gain) return;
  const t = ctx.currentTime, { rampEnd, stopAt } = brakeReleaseTimes(t);
  try {
    const p = src._gain.gain;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(0, rampEnd);
    src.stop(stopAt);
  } catch (e) { devWarn('audio', e); }
}
function holdBrakeVoice(v, slot) {
  return (src) => { v[slot] = src; src.addEventListener('ended', () => { if (v[slot] === src) v[slot] = null; }); };
}

// In- en uitstappen bij een auto, bestelwagen of taxi: de greep, de deur open en daarna dicht (#460). false = de synth.
function playAutoDeur(x, y) {
  if (!samples || !samples.has('auto_deur_open')) return false;
  for (const s of autoDeurPlan()) playSample(s.key, x, y, { delay: s.delay });
  return true;
}

// The odd weapons (combat.js / throwables.js): swings, what they hit, the
// water pistol, the carbidbus (fuse hiss, then the deep Hogeland boom) and
// firework rockets (whistle, crack and crackle). e = { sub, weapon, material }.
function playWeaponSfx(e, x, y) {
  const r = 0.92 + Math.random() * 0.16;
  switch (e.sub) {
    case 'swing': {
      const slow = e.weapon === 'polsstok' ? 0.55 : e.weapon === 'bezem' ? 1.4 : 1;
      if (playFx('swing_whoosh', x, y, { rate: Math.sqrt(slow) })) break;   // the rendered whoosh (#173); the synth below while it renders
      const out = spatialOut(x, y, { ref: 3, rolloff: 1.3, range: 40 });
      if (!out) return;
      playNoiseBurst({ duration: 0.16 / slow, freq: 900 * slow * r, freqEnd: 300, q: 0.9, gain: 0.176, type: 'bandpass', out });
      break;
    }
    case 'shot': playGunshot(x, y, e.weapon, true); break;
    case 'empty': {
      if (playFx('empty_click', x, y)) break;
      const out = spatialOut(x, y, { ref: 2, rolloff: 1.4, range: 25, prio: 2 });
      if (!out) return;
      playTone({ freq: 2400 * r, freqEnd: 1900 * r, type: 'square', duration: 0.025, gain: 0.08, out, prio: 2 });
      playNoiseBurst({ duration: 0.03, freq: 3800, q: 1.5, gain: 0.16, type: 'bandpass', delay: 0.06, out, prio: 2 });
      break;
    }
    case 'hit': {
      const out = spatialOut(x, y, { ref: 4, rolloff: 1.1, range: 60 });
      if (!out) return;
      const m = e.material;
      if (m === 'flesh') {
        playBuf('punch', { out, gain: 0.35, rate: r });
        playTone({ freq: 140 * r, freqEnd: 60, type: 'sine', duration: 0.08, gain: 0.12, out });
      } else if (m === 'metal') {
        playTone({ freq: 1350 * r, freqEnd: 1250 * r, type: 'triangle', duration: 0.22, gain: 0.07, out });
        playTone({ freq: 2210 * r, freqEnd: 2100 * r, type: 'sine', duration: 0.16, gain: 0.04, out });
        playBuf('punch', { out, gain: 0.25, rate: 1.2 * r });
      } else if (m === 'broom') {
        playNoiseBurst({ duration: 0.18, freq: 4200, freqEnd: 2200, q: 0.6, gain: 0.12, type: 'highpass', out });
      } else if (m === 'pan') {
        // G47, the frituurschep: the flat clang of thin steel, lower and shorter than the bike pump's ring, and a short sizzle of
        // the snack bar's fryer (sfx/sfxmap.js fryer_sizzle, its own gap keeps it from repeating on every hit)
        playTone({ freq: 690 * r, freqEnd: 610 * r, type: 'triangle', duration: 0.16, gain: 0.09, out });
        playTone({ freq: 1530 * r, freqEnd: 1450 * r, type: 'sine', duration: 0.1, gain: 0.035, out });
        playNoiseBurst({ duration: 0.04, freq: 2600, freqEnd: 1200, q: 1.1, gain: 0.1, out });
        playBuf('punch', { out, gain: 0.22, rate: 1.1 * r });
        playFx('fryer_sizzle', x, y, { gain: 0.45 });
      } else {
        // the hollow "tok" of wood: a bat, a pole, the klomp even lower
        const f = m === 'klomp' ? 380 : 520;
        playTone({ freq: f * r, freqEnd: f * 0.7 * r, type: 'triangle', duration: 0.09, gain: 0.2, out });
        playNoiseBurst({ duration: 0.05, freq: 1600, freqEnd: 700, q: 1.2, gain: 0.12, out });
        playBuf('punch', { out, gain: 0.3, rate: 0.85 * r });
      }
      break;
    }
    case 'squirt': {
      const out = spatialOut(x, y, { ref: 2, rolloff: 1.4, range: 25 });
      if (out) playNoiseBurst({ duration: 0.09, freq: 3000 * r, freqEnd: 1800, q: 1.4, gain: 0.05, type: 'bandpass', out });
      break;
    }
    case 'fuse': {
      if (playFx('carbid_fuse', x, y)) break; // the rendered hiss; the noise bursts below are the fallback
      const out = spatialOut(x, y, { ref: 3, rolloff: 1.2, range: 40 });
      if (!out) return;
      for (let i = 0; i < 4; i++) playNoiseBurst({ duration: 0.55, freq: 5200, freqEnd: 4600, q: 0.7, gain: 0.05, type: 'highpass', delay: 0.2 + i * 0.5, out });
      break;
    }
    case 'carbid': {
      // sampled boom (tik, crack, sub thump, reflections) first; the old
      // synthesized version stays as the fallback while it still renders
      duckAmbience(0.85, 2.4);
      if (playFx('carbid_boom', x, y)) {
        if (e.water) {
          const wet = spatialOut(x, y, { ref: 14, rolloff: 0.6, prio: 2 });
          if (wet) playBuf('step_wet_0', { out: wet, gain: 0.5, rate: 0.5, delay: 0.1 });
        }
        break;
      }
      const out = spatialOut(x, y, { ref: 14, rolloff: 0.6, prio: 2 });
      if (!out) return;
      playTone({ freq: 70, freqEnd: 22, type: 'sine', duration: 1.3, gain: 0.7, out, prio: 2 });
      playNoiseBurst({ duration: 1.4, freq: 1100, freqEnd: 50, q: 0.5, gain: 0.9, type: 'lowpass', out, prio: 2 });
      playBuf('gun_echo', { out, gain: 0.5, rate: 0.5, delay: 0.08, lp: 1400 });
      playBuf('gun_echo', { out, gain: 0.3, rate: 0.45, delay: 0.5, lp: 900 });
      if (e.water) playBuf('step_wet_0', { out, gain: 0.5, rate: 0.5, delay: 0.1 });
      break;
    }
    case 'launch': {
      // the fuse catches, a whoosh off the stick, then the rising whistle
      const out = spatialOut(x, y, { ref: 5, rolloff: 0.9, range: 140, prio: 2 });
      if (!out) return;
      playNoiseBurst({ duration: 0.12, freq: 5200, freqEnd: 4200, q: 0.7, gain: 0.128, type: 'highpass', out, prio: 2 });
      playNoiseBurst({ duration: 0.4, freq: 700, freqEnd: 2600, q: 0.8, gain: 0.512, delay: 0.05, out, prio: 2 });
      playTone({ freq: 1300 * r, freqEnd: 3400 * r, type: 'sine', duration: 1.1, gain: 0.176, delay: 0.12, out, prio: 2 });
      playTone({ freq: 1310 * r, freqEnd: 3430 * r, type: 'triangle', duration: 1.1, gain: 0.064, delay: 0.12, out, prio: 2 });
      break;
    }
    case 'incoming': {
      // a rocket coming down (H18's misfired fireworks): a falling whistle
      const out = spatialOut(x, y, { ref: 6, rolloff: 0.9, range: 140, h: 6, prio: 2 });
      if (!out) return;
      playTone({ freq: 3200 * r, freqEnd: 1100 * r, type: 'sine', duration: 1.0, gain: 0.1, out, prio: 2 });
      playNoiseBurst({ duration: 0.9, freq: 2400, freqEnd: 900, q: 1.2, gain: 0.1, out, prio: 2 });
      break;
    }
    case 'rumble': {
      // #974: een zware, rollende aardbeving: een diepe dreun bij het begin, een brede
      // sublaag die aanzwelt en wegzakt, en meer geratel van glas en servies daarbovenop.
      const dur = Math.max(3, Math.min(10, e.dur || 6));
      playTone({ freq: 58, freqEnd: 19, type: 'sine', duration: 1.9, gain: 0.75, bus: worldBus || undefined, prio: 2 });
      playNoiseBurst({ duration: dur, freq: 120, freqEnd: 45, q: 0.42, gain: 0.85, type: 'lowpass', bus: worldBus || undefined, prio: 2 });
      playTone({ freq: 34, freqEnd: 24, type: 'sine', duration: dur, gain: 0.55, bus: worldBus || undefined, prio: 2 });
      playTone({ freq: 23, freqEnd: 18, type: 'triangle', duration: dur * 0.9, gain: 0.3, delay: 0.15, bus: worldBus || undefined, prio: 2 });
      for (let i = 0; i < 18; i++) playNoiseBurst({ duration: 0.05, freq: 800 + Math.random() * 1400, q: 2, gain: 0.05, type: 'bandpass', delay: 0.25 + Math.random() * (dur * 0.8), bus: worldBus || undefined });
      break;
    }
    case 'firework': {
      // rendered shell (crack, thump, glitter) first; the synthesized one below is the fallback
      if (playFx('firework_burst', x, y)) break;
      // a shell opening: a sharp crack, a soft low thump, then the glitter crackling down
      const out = spatialOut(x, y, e.far ? { ref: 120, rolloff: 0.5, range: 3200, h: Number.isFinite(e.z) ? e.z : undefined, prio: 2 } : { ref: 12, rolloff: 0.7, range: 300, h: Number.isFinite(e.z) ? e.z : undefined, prio: 2 });
      if (!out) return;
      playNoiseBurst({ duration: 0.07, freq: 4200 * r, freqEnd: 1500, q: 0.7, gain: 0.5, type: 'highpass', out, prio: 2 });
      playNoiseBurst({ duration: 0.35, freq: 900, freqEnd: 150, q: 0.6, gain: 0.35, type: 'lowpass', out, prio: 2 });
      playTone({ freq: 95 * r, freqEnd: 45, type: 'sine', duration: 0.3, gain: 0.25, out, prio: 2 });
      const n = 10 + Math.floor(Math.random() * 8);
      for (let i = 0; i < n; i++) playNoiseBurst({ duration: 0.02 + Math.random() * 0.03, freq: 3000 + Math.random() * 3500, q: 2, gain: 0.05 + Math.random() * 0.05, type: 'bandpass', delay: 0.12 + Math.random() * 1.2, out });
      break;
    }
    case 'burst': {
      const out = spatialOut(x, y, e.far ? { ref: 120, rolloff: 0.5, range: 3200, h: Number.isFinite(e.z) ? e.z : undefined, prio: 2 } : { ref: 10, rolloff: 0.7, range: 250, h: Number.isFinite(e.z) ? e.z : undefined, prio: 2 });
      if (!out) return;
      playNoiseBurst({ duration: 0.5, freq: 1800, freqEnd: 120, q: 0.6, gain: 0.55, type: 'lowpass', out });
      playTone({ freq: 110, freqEnd: 40, type: 'sine', duration: 0.4, gain: 0.3, out });
      for (let i = 0; i < 9; i++) playNoiseBurst({ duration: 0.03, freq: 3500 + Math.random() * 2500, q: 2, gain: 0.07, type: 'bandpass', delay: 0.25 + Math.random() * 0.9, out });
      break;
    }
    default:
      break;
  }
}

// Layered by strength: body thud, crunch, an inharmonic panel ring, and for
// hard hits a rattle of debris and glass.
function playCrash(x, y, impact) {
  const out = spatialOut(x, y, { ref: 6, rolloff: 1 });
  if (!out) return;
  const k = clamp(impact / 14, 0.08, 1);
  playTone({ freq: 90 + k * 20, freqEnd: 36, type: 'sine', duration: 0.16 + k * 0.28, gain: 0.2 + k * 0.45, out });
  const crunch = k > 0.15 && playBuf('crunch_' + Math.floor(Math.random() * 3), { out, gain: 0.18 + k * 0.5, rate: 1.3 - k * 0.45 + Math.random() * 0.1, lp: 2500 + k * 6000 });
  playNoiseBurst({ duration: 0.1 + k * 0.35, freq: 650 + k * 700, freqEnd: 140, q: 0.8, gain: (0.22 + k * 0.45) * (crunch ? 0.4 : 1), out });
  if (k > 0.45) duckAmbience(0.35 * k, 0.6);
  if (k > 0.7) playBuf('glass', { out, gain: 0.12 + (k - 0.7) * 0.5, rate: 0.9 + Math.random() * 0.2, delay: 0.02 });
  if (k < 0.2) return;
  const base = 190 + Math.random() * 140;
  const ring = 0.2 + k * 0.45;
  playTone({ freq: base, freqEnd: base * 0.94, type: 'square', duration: ring, gain: 0.05 * k, filterFreq: 1800 + k * 2500, out });
  playTone({ freq: base * 2.76, freqEnd: base * 2.6, type: 'triangle', duration: ring * 0.8, gain: 0.06 * k, out });
  playTone({ freq: base * 5.4, type: 'sine', duration: ring * 0.6, gain: 0.04 * k, out });
  playNoiseBurst({ duration: 0.06 + k * 0.1, freq: 2600, freqEnd: 1200, q: 1.6, gain: 0.18 * k, type: 'bandpass', delay: 0.015, out });
  if (k < 0.4) return;
  const ticks = 3 + Math.floor(k * 5);
  for (let i = 0; i < ticks; i++) {
    const d = 0.06 + Math.random() * (0.25 + k * 0.35);
    if (Math.random() < 0.5) playTone({ freq: 3000 + Math.random() * 3500, type: 'sine', duration: 0.05 + Math.random() * 0.08, gain: 0.03 + 0.04 * k, delay: d, out });
    else playNoiseBurst({ duration: 0.03 + Math.random() * 0.05, freq: 1800 + Math.random() * 2500, q: 2, gain: 0.08 * k, type: 'bandpass', delay: d, out });
  }
}

function playBell(x, y) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.2, range: 45 });
  if (!out) return;
  if (playBuf('bikebell', { out, gain: 0.4, rate: 0.96 + Math.random() * 0.08 })) return;
  const f = 2750 + Math.random() * 250;
  for (const d of [0, 0.14]) {
    playTone({ freq: f, type: 'sine', duration: 0.55, gain: 0.12, delay: d, out });
    playTone({ freq: f * 1.49, type: 'sine', duration: 0.4, gain: 0.05, delay: d, out });
    playTone({ freq: f * 2.43, type: 'sine', duration: 0.25, gain: 0.025, delay: d, out });
    playNoiseBurst({ duration: 0.012, freq: 5200, q: 2, gain: 0.1, type: 'bandpass', delay: d, out });
  }
}

// Straatgeluiden van de straatscènes (#1316, streeteventlive.js), allemaal procedureel (geen sample): een straatmuzikant tokkelt een
// korte pentatonische frase op een gitaar (driehoeksgolf met snel wegvallend filter), een duo voegt een tweede, hogere stem toe die
// de hoofdstem een terts hoger volgt, en een rommelmarkt geeft het geroezemoes van kramen: ruis door een bandfilter en af en toe een
// kassabelletje of een muntje. De frases zijn kort (hooguit 3 s) en worden door de aanroeper met pauzes gestuurd.
const BUSKER_SCALE = [0, 2, 4, 7, 9];   // majeur pentatonisch
const BUSKER_PATTERNS = [[0, 2, 3, 2, 4, 3, 2, 0], [2, 4, 3, 2, 0, 2, 1, 0], [0, 1, 2, 4, 3, 2, 1, 2]];
export function busk(note, octave) { return 196 * Math.pow(2, (BUSKER_SCALE[((note % 5) + 5) % 5] + 12 * (octave + Math.floor(note / 5))) / 12); }
function playBusker(x, y, e) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.1, range: 40, h: 1.2 });
  if (!out) return;
  const pat = BUSKER_PATTERNS[(e.pat | 0) % BUSKER_PATTERNS.length], step = 0.26 + (e.pat % 3) * 0.04;
  pat.forEach((n, i) => {
    const fr = busk(n, 0);
    playTone({ freq: fr, type: 'triangle', duration: 0.5, gain: 0.07, delay: i * step, filterFreq: 1900, out, prio: 0 });
    playTone({ freq: fr * 2, type: 'sine', duration: 0.22, gain: 0.025, delay: i * step, out, prio: 0 });
    playNoiseBurst({ duration: 0.012, freq: 3200, q: 1.2, gain: 0.03, type: 'bandpass', delay: i * step, out, prio: 0 });
  });
  if (e.duo) pat.forEach((n, i) => { if (i % 2 === 0) playTone({ freq: busk(n + 2, 1), type: 'sine', duration: 0.6, gain: 0.05, delay: i * step + 0.02, filterFreq: 2400, out, prio: 0 }); });
}
function playMarktGeroezemoes(x, y) {
  const out = spatialOut(x, y, { ref: 5, rolloff: 1.1, range: 38, h: 1.3 });
  if (!out) return;
  for (let k = 0; k < 6; k++) playNoiseBurst({ duration: 0.22 + Math.random() * 0.25, freq: 500 + Math.random() * 700, q: 1.6, gain: 0.05, type: 'bandpass', delay: k * 0.4 + Math.random() * 0.2, out, prio: 0 });
  if (Math.random() < 0.6) { const f = 2300 + Math.random() * 400; playTone({ freq: f, type: 'sine', duration: 0.35, gain: 0.04, delay: 0.3 + Math.random() * 1.5, out, prio: 0 }); playTone({ freq: f * 1.5, type: 'sine', duration: 0.2, gain: 0.02, delay: 0.3, out, prio: 0 }); }
}

// De reclametaxi (#404, reklametaxi3d.js): een noot van het goedkope deuntje op de plek van de taxi, met afstandsdemping
// (spatialOut) en Doppler (dopplerCents) op de snelheid van de taxi; stem 'hat' is een tikje ruis. De taxi speelt zelf
// geen opname: alles is een korte toon of ruisstoot.
export function playReklameNoot(x, y, { freq, dur = 0.12, stem = 'lead', gain = 0.09, vx = 0, vy = 0, delay = 0 }) {
  const out = spatialOut(x, y, { ref: 5, rolloff: 1.2, range: 95, h: 1.7, prio: 0 });
  if (!out) return;
  if (stem === 'hat') { playNoiseBurst({ duration: 0.03, freq: 6200, q: 1.5, gain: gain * 0.7, type: 'highpass', delay, out, prio: 0 }); return; }
  const f = freq * Math.pow(2, clamp(dopplerCents({ x, y }, vx, vy), -250, 250) / 1200);
  playTone({ freq: f, type: stem === 'bas' ? 'triangle' : 'square', duration: dur, gain: stem === 'bas' ? gain * 1.4 : gain, delay, filterFreq: stem === 'bas' ? 600 : 3400, out, prio: 0 });
}

// De megafoon van de reclametaxi: een kort kraakje (bandfilter op ruis) bij elke kreet.
export function playReklameKraak(x, y) {
  const out = spatialOut(x, y, { ref: 5, rolloff: 1.1, range: 110, h: 1.8, prio: 0 });
  if (!out) return;
  playNoiseBurst({ duration: 0.09, freq: 1700, q: 2.5, gain: 0.12, type: 'bandpass', out, prio: 0 });
  playTone({ freq: 880, freqEnd: 660, type: 'square', duration: 0.08, gain: 0.05, delay: 0.1, filterFreq: 2400, out, prio: 0 });
}

// De rammel van een studentenfiets (#402, studentenfiets.js): een losse ketting- en spatbordtik, kort en dof, alleen dichtbij te horen.
function playRammel(x, y) {
  const out = spatialOut(x, y, { ref: 3, rolloff: 1.4, range: 28, h: 0.6 });
  if (!out) return;
  playNoiseBurst({ duration: 0.03, freq: 3300 + Math.random() * 900, q: 3, gain: 0.1, type: 'bandpass', out });
  playNoiseBurst({ duration: 0.026, freq: 1700 + Math.random() * 400, q: 4, gain: 0.07, type: 'bandpass', delay: 0.05 + Math.random() * 0.05, out });
  playTone({ freq: 880 + Math.random() * 300, type: 'square', duration: 0.035, gain: 0.02, delay: 0.03, out });
}

// Level-crossing bell: one hard metallic strike per event (railway.js repeats it).
function playCrossingBell(x, y) {
  if (playFx('crossing_bell', x, y)) return;
  const out = spatialOut(x, y, { ref: 6, rolloff: 1.1, range: 130, h: 2.5 });
  if (!out) return;
  playTone({ freq: 1480, type: 'triangle', duration: 0.28, gain: 0.32, out });
  playTone({ freq: 1480 * 2.76, type: 'sine', duration: 0.16, gain: 0.1, out });
  playNoiseBurst({ duration: 0.015, freq: 4200, q: 2, gain: 0.24, type: 'bandpass', out });
}

function playTrainHorn(x, y, steam = false) {
  if (steam && playFx('stoomfluit', x, y)) return;   // ronde 4: de stoomfluit van de museumtrein (M19), anders de gewone hoorn
  if (playFx('train_horn', x, y)) return;   // de opname (samples.js FX_VERVANG), anders de synth hieronder
  const out = spatialOut(x, y, { ref: 10, rolloff: 0.8, range: 260, h: 3 });
  if (!out) return;
  playTone({ freq: 370, type: 'sawtooth', duration: 0.55, gain: 0.16, filterFreq: 1400, out });
  playTone({ freq: 466, type: 'sawtooth', duration: 0.55, gain: 0.14, filterFreq: 1400, out });
  playTone({ freq: 311, type: 'sawtooth', duration: 0.7, gain: 0.16, filterFreq: 1300, delay: 0.62, out });
}

// Wheel sets over a rail joint: "dadam".
function playTrainClack(x, y, k) {
  const out = spatialOut(x, y, { ref: 8, rolloff: 1, range: 140, h: 0.5 });
  if (!out) return;
  for (const d of [0, 0.09]) {
    playNoiseBurst({ duration: 0.07, freq: 320 + k * 180, freqEnd: 120, q: 1.4, gain: 0.12 + k * 0.18, type: 'bandpass', delay: d, out });
    playTone({ freq: 95, freqEnd: 60, type: 'sine', duration: 0.1, gain: 0.08 + k * 0.1, delay: d, out });
  }
}

// Short vowel-ish "hé!" from a buzzy source through two formant filters.
function playShout(x, y, strength = 0.5) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.2, range: 50, h: 1.6 });
  if (!out) return;
  const t0 = ctx.currentTime;
  const dur = 0.22 + strength * 0.12;
  const f0 = (Math.random() < 0.5 ? 140 : 230) * (0.9 + Math.random() * 0.25) * (1 + strength * 0.15);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * 0.9, t0);
  osc.frequency.linearRampToValueAtTime(f0 * 1.12, t0 + dur * 0.3);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.16 + strength * 0.12, t0 + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass'; f1.frequency.value = 550 + Math.random() * 250; f1.Q.value = 5;
  const f2 = ctx.createBiquadFilter();
  f2.type = 'bandpass'; f2.frequency.value = 1500 + Math.random() * 500; f2.Q.value = 7;
  const mix2 = ctx.createGain();
  mix2.gain.value = 0.6;
  osc.connect(f1).connect(g);
  osc.connect(f2).connect(mix2).connect(g);
  g.connect(out.node);
  out.hold();
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
  osc.onended = () => {
    osc.disconnect(); f1.disconnect(); f2.disconnect(); mix2.disconnect(); g.disconnect();
    out.release();
  };
  playNoiseBurst({ duration: 0.05, freq: 2400, q: 0.8, gain: 0.08, type: 'highpass', out });
}

// drunk.js: a short "hic" (a throat click and a quick upward chirp) and a
// breathy little giggle.
function playHiccup(x, y, female) {
  const out = spatialOut(x, y, { ref: 3, rolloff: 1.2, range: 25, h: 1.6 });
  if (!out) return;
  const t0 = ctx.currentTime;
  const f0 = (female ? 420 : 260) * (0.92 + Math.random() * 0.16);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(f0 * 1.9, t0 + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4;
  osc.connect(bp).connect(g).connect(out.node);
  out.hold();
  osc.start(t0);
  osc.stop(t0 + 0.13);
  osc.onended = () => { osc.disconnect(); bp.disconnect(); g.disconnect(); out.release(); };
  playNoiseBurst({ duration: 0.025, freq: 1800, q: 2, gain: 0.12, type: 'bandpass', out });
}

function playGiggle(x, y, female) {
  const out = spatialOut(x, y, { ref: 3, rolloff: 1.2, range: 25, h: 1.6 });
  if (!out) return;
  const t0 = ctx.currentTime;
  const n = 4 + Math.floor(Math.random() * 3);
  const base = (female ? 520 : 330) * (0.94 + Math.random() * 0.12);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  for (let i = 0; i < n; i++) {
    const s = t0 + i * 0.105;
    const f = base * (1.18 - i * 0.05);
    osc.frequency.setValueAtTime(f, s);
    osc.frequency.linearRampToValueAtTime(f * 0.86, s + 0.08);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.1, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.085);
  }
  const f1 = ctx.createBiquadFilter();
  f1.type = 'bandpass'; f1.frequency.value = female ? 1100 : 750; f1.Q.value = 3;
  osc.connect(f1).connect(g).connect(out.node);
  out.hold();
  osc.start(t0);
  osc.stop(t0 + n * 0.105 + 0.05);
  osc.onended = () => { osc.disconnect(); f1.disconnect(); g.disconnect(); out.release(); };
}

function playDoor(x, y, open) {
  if (playFx(open ? 'door_house_open' : 'door_house_close', x, y)) return;
  const out = spatialOut(x, y, { ref: 3, rolloff: 1.2, range: 40 });
  if (!out) return;
  if (open) {
    playNoiseBurst({ duration: 0.03, freq: 3200, q: 2, gain: 0.4, type: 'bandpass', out });
    playNoiseBurst({ duration: 0.16, freq: 900, freqEnd: 600, q: 4, gain: 0.128, type: 'bandpass', delay: 0.04, out });
  } else {
    playTone({ freq: 95, freqEnd: 48, type: 'sine', duration: 0.16, gain: 0.72, out });
    playNoiseBurst({ duration: 0.1, freq: 500, freqEnd: 160, q: 0.7, gain: 0.48, type: 'lowpass', out });
    playNoiseBurst({ duration: 0.025, freq: 2800, q: 2, gain: 0.32, type: 'bandpass', delay: 0.02, out });
  }
}

function playEngineStart(x, y, delay) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1, range: 60 });
  if (!out) return;
  for (let i = 0; i < 5; i++) {
    playTone({ freq: 140 + i * 6, freqEnd: 115, type: 'sawtooth', duration: 0.09, gain: 0.14, filterFreq: 700, delay: delay + i * 0.095, out });
  }
  playTone({ freq: 45, freqEnd: 110, type: 'sawtooth', duration: 0.22, gain: 0.32, filterFreq: 650, delay: delay + 0.48, out });
  playTone({ freq: 110, freqEnd: 44, type: 'sawtooth', duration: 0.35, gain: 0.24, filterFreq: 520, delay: delay + 0.7, out });
}

function playEngineStop(x, y) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1, range: 50 });
  if (!out) return;
  playTone({ freq: 46, freqEnd: 22, type: 'sawtooth', duration: 0.45, gain: 0.2, filterFreq: 380, out });
  playNoiseBurst({ duration: 0.08, freq: 300, q: 1, gain: 0.16, type: 'lowpass', delay: 0.35, out });
}

function playShiftBlip(up, freq) {
  if (up) {
    playNoiseBurst({ duration: 0.04, freq: 1600, q: 1.5, gain: 0.07, type: 'bandpass' });
    playTone({ freq: freq * 2.2, freqEnd: freq * 1.3, type: 'sawtooth', duration: 0.12, gain: 0.06, filterFreq: 900 });
  } else {
    playTone({ freq: freq * 1.2, freqEnd: freq * 2.1, type: 'sawtooth', duration: 0.14, gain: 0.07, filterFreq: 1000 });
  }
}

// A horse instead of a bike bell: a falling, warbling neigh and a snort.
function playWhinny(x, y) {
  const out = spatialOut(x, y, { ref: 5, rolloff: 1, range: 70, h: 2 });
  if (!out || !voiceOk(1)) return;
  activeVoices++;
  const t0 = ctx.currentTime, t1 = t0 + 1.1;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(620, t0);
  osc.frequency.linearRampToValueAtTime(980, t0 + 0.12);
  osc.frequency.exponentialRampToValueAtTime(330, t1);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 16;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 55;
  lfo.connect(lfoGain).connect(osc.frequency);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1300;
  filter.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t1);
  osc.connect(filter).connect(g).connect(out.node);
  out.hold();
  osc.start(t0); lfo.start(t0);
  osc.stop(t1 + 0.02); lfo.stop(t1 + 0.02);
  osc.onended = () => {
    activeVoices--;
    osc.disconnect(); lfo.disconnect(); lfoGain.disconnect(); filter.disconnect(); g.disconnect();
    out.release();
  };
  playNoiseBurst({ duration: 0.25, freq: 500, freqEnd: 180, q: 0.7, gain: 0.18, type: 'lowpass', delay: 1.0, out });
}

// Aaien (#437): een kat spint (laag, snel pulserend ruisje), een hond piept blij. Alleen bestaande bouwstenen (toon en ruis), geen opname.
function playAaiGeluid(kind, x, y) {
  const out = spatialOut(x, y, { ref: 3, rolloff: 1, range: 25 });
  if (!out) return;
  if (kind === 'purr') {
    for (let j = 0; j < 22; j++) playNoiseBurst({ duration: 0.05, freq: 140 + (j % 2) * 30, q: 2, gain: 0.05, type: 'lowpass', delay: j * 0.055, out });
  } else {
    playTone({ freq: 700, freqEnd: 1050, type: 'sine', duration: 0.09, gain: 0.07, out });
    playTone({ freq: 760, freqEnd: 1150, type: 'sine', duration: 0.09, gain: 0.07, delay: 0.14, out });
  }
}

function playSplash(x, y) {
  const out = spatialOut(x, y, { ref: 6, rolloff: 1, range: 80 });
  if (!out) return;
  playNoiseBurst({ duration: 0.7, freq: 1600, freqEnd: 220, q: 0.5, gain: 0.5, type: 'lowpass', out });
}

// Geluid onder water (#1637): gedempt en dichtbij, op de UI-bus (het is het eigen oor, niet de wereld). Kort en zuinig: een paar tonen en ruisstoten.
function playDuikGeluid(kind) {
  if (!ctx || muted || !uiBus) return;
  if (kind === 'duik_in') {
    playNoiseBurst({ duration: 0.5, freq: 900, freqEnd: 180, q: 0.6, gain: 0.07, type: 'lowpass', bus: uiBus, prio: 2 });
    for (let i = 0; i < 4; i++) playTone({ freq: 420 + i * 90, freqEnd: 760 + i * 120, type: 'sine', duration: 0.07, gain: 0.03, delay: 0.08 + i * 0.07, bus: uiBus, prio: 2 });
  } else if (kind === 'duik_boven') {
    playNoiseBurst({ duration: 0.45, freq: 500, freqEnd: 1500, q: 0.6, gain: 0.06, bus: uiBus, prio: 2 });
    playNoiseBurst({ duration: 0.6, freq: 1200, freqEnd: 200, q: 0.5, gain: 0.06, type: 'lowpass', delay: 0.3, bus: uiBus, prio: 2 });
  } else if (kind === 'duik_bellen') {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const f = 500 + Math.random() * 500; playTone({ freq: f, freqEnd: f * 1.6, type: 'sine', duration: 0.06, gain: 0.025, delay: i * (0.05 + Math.random() * 0.06), bus: uiBus, prio: 2 }); }
  } else if (kind === 'duik_brom') {
    playNoiseBurst({ duration: 2.4, freq: 140, freqEnd: 110, q: 0.7, gain: 0.04, type: 'lowpass', bus: uiBus, prio: 2 });
  } else if (kind === 'duik_adem') {
    playHeartbeat(0.6);
  }
}

// Two slightly detuned horn discs; low < 1 for vans/buses, boats honk deep.
function playHorn(x, y, duration = 0.4, low = 1) {
  // SFX ronde 5: een korte toeter is vaak een echte opname (sfxmap.js car_horn_short); een lange of lage claxon blijft synth
  if (duration <= 0.45 && low === 1 && Math.random() < 0.5 && playFx('car_horn_short', x, y)) return;
  const out = spatialOut(x, y, { ref: 6, rolloff: 1, range: 90 });
  if (!out) return;
  const d = 1 + (Math.random() - 0.5) * 0.04;
  playTone({ freq: 415 * low * d, type: 'horn', duration, gain: 0.22, filterFreq: 3200, out });
  playTone({ freq: 498 * low * d * 1.004, type: 'horn', duration, gain: 0.18, filterFreq: 3200, out });
}

function hornPitch(v) {
  return v.isBoat ? 0.45 : v.isBus ? 0.7 : v.model && v.model.name === 'van' ? 0.85 : v.isHeroCar ? 0.96 : 1;
}

function playPlayerHurt() {
  const now = nowSec();
  if (now - lastHurtAt < PLAYER_HURT_MIN_GAP) return;
  lastHurtAt = now;
  playTone({ freq: 160, freqEnd: 55, type: 'sine', duration: 0.22, gain: 0.4 });
  playNoiseBurst({ duration: 0.15, freq: 300, freqEnd: 90, q: 0.6, gain: 0.3 });
}

function playArmorUp(out) {
  playTone({ freq: 700, type: 'triangle', duration: 0.09, gain: 0.3, out });
  playTone({ freq: 1050, type: 'triangle', duration: 0.12, gain: 0.3, delay: 0.07, out });
}

function playArmorDown() {
  playNoiseBurst({ duration: 0.08, freq: 2200, freqEnd: 900, q: 1.4, gain: 0.35, type: 'highpass' });
  playTone({ freq: 500, freqEnd: 260, type: 'square', duration: 0.07, gain: 0.15 });
}

function playCashChime(out) {
  const notes = [660, 880, 1320];
  notes.forEach((f, i) => playTone({ freq: f, type: 'sine', duration: 0.14, gain: 0.22, delay: i * 0.05, out }));
}

// #840: het eigen geluid van een prestatie. De noten staan in achievementgeluid.js; hier alleen de
// synth-route. De sting-bus valt onder de Effecten-instelling en de mute-knop, net als de andere stings.
function playPrestatieSting({ goud = false } = {}) {
  for (const n of notenVoor(goud)) playTone({ ...n, bus: stingBus, prio: 2 });
  const r = ruisVoor(goud);
  if (r) playNoiseBurst({ ...r, bus: stingBus, prio: 2 });
}

function playSwitchClick() {
  playNoiseBurst({ duration: 0.03, freq: 3500, freqEnd: 1800, q: 2, gain: 0.25, type: 'highpass' });
}

function playDeathSting() {
  duckAmbience(0.6, 2.5);
  playTone({ freq: 220, freqEnd: 55, type: 'sawtooth', duration: 0.5, gain: 0.35, filterFreq: 1200 });
  playTone({ freq: 165, freqEnd: 45, type: 'sawtooth', duration: 0.55, gain: 0.3, delay: 0.04, filterFreq: 900 });
  playNoiseBurst({ duration: 0.3, freq: 700, freqEnd: 150, q: 0.6, gain: 0.3 });
}

function playMissionJingle() {
  const notes = [523.25, 659.25, 784, 1046.5];
  notes.forEach((f, i) => playTone({ freq: f, type: 'triangle', duration: 0.16, gain: 0.24, delay: i * 0.09 }));
}

// One-shot playback for the pre-recorded voicelines above - routed through
// voiceBus, so the Stemmen slider sets them apart from the effects.
// A missing/unplayable file (network hiccup, or an asymmetric-script key
// with no recording for this character) fails silently, never throws.
// pos = {x, y} places the clip in the world; omitted = plain stereo.
function playClip(src, pos = null, gain = 1) {
  if (!ctx || muted) return null;
  const el = newVoiceEl(src);
  const nodes = [];
  try {
    const node = ctx.createMediaElementSource(el);
    nodes.push(node);
    let out = node;
    // de pratende mensen staan onder de effecten (#434); al het andere op 1
    if (gain !== 1) {
      const g = ctx.createGain();
      g.gain.value = gain;
      node.connect(g);
      nodes.push(g);
      out = g;
    }
    if (pos) {
      const panner = makePanner({ ref: 4, rolloff: 1.2, model: distToListener(pos.x, pos.y, pos.h ?? 1.6) < HRTF_NEAR ? 'HRTF' : 'equalpower' });
      setPannerPos(panner, pos.x, pos.y, pos.h ?? 1.6);
      out.connect(panner).connect(voiceBus);
      nodes.push(panner);
    } else {
      out.connect(voiceBus);
    }
  } catch (e) { devWarn('audio', e); }
  // after the speakClip listeners (registered later) have run
  const cleanup = () => { for (const n of nodes) n.disconnect(); nodes.length = 0; setTimeout(() => releaseEl(el), 0); };
  el.addEventListener('ended', cleanup, { once: true });
  el.addEventListener('error', cleanup, { once: true });
  el.play().catch(() => { if (el.gdeLive) el.dispatchEvent(new Event('error')); });
  return el;
}

// A finished voice element lets go of its media player right away instead
// of waiting for GC: Chromium caps live players per page and refuses new
// ones past that (every later clip silent).
let liveVoiceEls = 0;
function newVoiceEl(src) {
  const el = new Audio(src);
  liveVoiceEls++;
  el.gdeLive = true;
  return el;
}
// de eerstvolgende stemmen van een scène alvast binnenhalen (voiceprewarm.js); stil, kost niets als er geen geluid is
const voicePreloader = createVoicePreloader((src) => { const el = new Audio(); el.preload = 'auto'; el.src = src; return el; }, (el) => { try { el.removeAttribute('src'); el.load(); } catch (e) { devWarn('audio', e); } });
export function preloadVoices(srcs) {
  if (!ctx || muted) return 0;
  return voicePreloader.preload(srcs);
}
function releaseEl(el) {
  if (!el || !el.gdeLive) return;
  el.gdeLive = false;
  liveVoiceEls--;
  try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) { devWarn('audio', e); }
}

// Every voice below asks speech.js for the one talking channel first
// (priorities, holds, queue and gaps live there); a clip reports its real
// length and its end back so the next line starts right after it.
function speakClip(cls, src, { pos = null, guess = 2, owner = null, onEnd = null, gain = 1 } = {}) {
  if (!ctx || muted) return null;
  let el = null;
  const tok = speech.begin(cls, guess, { owner, stop: () => { if (el) { el.pause(); el.dispatchEvent(new Event('ended')); } } });
  if (!tok) return null;
  el = playClip(src, pos, gain);
  if (!el) { speech.end(tok); return null; }
  el.addEventListener('loadedmetadata', () => { if (Number.isFinite(el.duration)) speech.extend(tok, el.duration); }, { once: true });
  const done = () => { speech.end(tok); if (onEnd) onEnd(); };
  el.addEventListener('ended', done, { once: true });
  el.addEventListener('error', done, { once: true });
  return el;
}

// The one way to speak (every play*Voice below is a wrapper that adds its own
// gate): asks speech.js for the channel, plays src (pos = in the world, else
// plain stereo), ducks the ambience for duck = [level, seconds] and reports
// the clip's end through onEnd. Returns the element, or null when the channel
// is taken or nothing can play.
function playVoice(src, { cls = 'react', owner = null, pos = null, dur = 2, onEnd = null, duck = null, gain = 1 } = {}) {
  const el = speakClip(cls, src, { pos, guess: dur, owner, onEnd, gain });
  if (el && duck) duckAmbience(duck[0], duck[1]);
  return el;
}

// Voicelines/police/Kiekdoar - the event-driven reactions - also keep a
// short cooldown of their own so a burst of events can't chain them.
const SPOKEN_MIN_GAP = 1.4;
let lastSpokenAt = -Infinity;

function playSpokenClip(src, pos = null, cls = 'react') {
  if (!ctx) return false;
  const now = ctx.currentTime;
  if (cls === 'react' && now - lastSpokenAt < SPOKEN_MIN_GAP) return false;
  if (!playVoice(src, { cls, pos, dur: SPOKEN_MIN_GAP, duck: [0.45, 2.2] })) return false;
  lastSpokenAt = now;
  return true;
}

// NPC ambient chatter gets its OWN, much longer cooldown on top of the
// channel - with up to ~45 pedestrians nearby it would otherwise starve out
// the lines that matter. Per explicit feedback ("nog steeds veel te veel en
// te vaak") this is deliberately strict.
const NPC_SPOKEN_MIN_GAP = 14;
let lastNpcSpokenAt = -Infinity;

function playNpcSpokenClip(src, pos) {
  if (!ctx) return false;
  const now = ctx.currentTime;
  if (now - lastNpcSpokenAt < NPC_SPOKEN_MIN_GAP) return false;
  // de ambient stemmen onder de effecten (#434, coopgeluid.js)
  if (!playVoice(src, { cls: 'ambient', pos, dur: 1.2, gain: stemNiveau(1) })) return false;
  lastNpcSpokenAt = now;
  return true;
}

// Mission story cutscene dialogue: one line at a time, straight into the
// voice bus. A story scene holds the channel, so nothing else talks over it.
let storyScene = false;
let storyVoice = null;
// cinematics.js tells whether a scene really runs, so a scene that ended
// without setStoryScene(false) can't keep every other voice quiet
let storyProbe = null;
export function setStoryProbe(fn) { storyProbe = fn; }

// Scenes overlap (the intro montage starts while another cutscene is being
// replaced, a mission scene inside a voiced cinematic): each caller is its
// own owner and the story hold lasts until the last one lets go.
const storyOwners = new Set();
export function setStoryScene(on, who = 'scene') {
  if (on) storyOwners.add(who);
  else storyOwners.delete(who);
  storyScene = storyOwners.size > 0;
  if (storyScene) {
    if (!speech.holding('story')) {
      speech.hold('story', 'story', (by) => { if (by === 'watchdog') { storyOwners.clear(); storyScene = false; stopStoryVoice(); } },
        { alive: () => storyScene && (!storyProbe || storyProbe()) });
    }
  } else { speech.release('story'); stopStoryVoice(); }
}

export function stopStoryVoice() {
  const v = storyVoice;
  storyVoice = null;
  if (!v) return;
  v.el.pause();
  if (v.node) v.node.disconnect();
  speech.end(v.tok);
  releaseEl(v.el);
}

// #734 (F9): de scèneklok en de stem moeten samen stilstaan. Alleen het
// media-element van de verteller wordt hier gepauzeerd; ambience en muziek
// houden hun eigen demping.
// true while a story recording is playing (the opening film waits for it, intromontage.js holdForVoice)
export const isStoryVoiceBusy = () => {
  const e = storyVoice && storyVoice.el;
  return !!e && !e.ended && !(e.paused && e.currentTime === 0) && !(Number.isFinite(e.duration) && e.duration > 0 && e.currentTime >= e.duration - 0.05);
};
export function pauseStoryVoice() {
  const v = storyVoice;
  if (v && v.el && typeof v.el.pause === 'function' && !v.el.paused) { try { v.el.pause(); return true; } catch (e) { devWarn('audio', e); } }
  return false;
}
export function resumeStoryVoice() {
  const v = storyVoice;
  if (v && v.el && typeof v.el.play === 'function' && v.el.paused) { try { const p = v.el.play(); if (p && p.catch) p.catch(() => {}); return true; } catch (e) { devWarn('audio', e); } }
  return false;
}

// The shared body of the one-at-a-time voices (story, banter, contact): own
// handle (get/set/stop), straight into the voice bus (radio: the broadcast
// band), channel token from speech.js, ducking once the length is known.
// strict: no token (the channel is taken) means no clip.
function playExclusive(src, { cls, owner, radio = false, duck, strict, get, set, stop }) {
  const v = { el: newVoiceEl(src), node: null, tok: null };
  v.tok = speech.begin(cls, 3, { owner, stop: () => { if (get() === v) stop(); } });
  if (strict && !v.tok) { releaseEl(v.el); return null; }
  try {
    v.node = ctx.createMediaElementSource(v.el);
    if (radio) {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 240;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4600;
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1900; pk.Q.value = 0.8; pk.gain.value = 3;
      v.node.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(voiceDry || voiceBus);
    } else v.node.connect(cls === 'call' ? voiceDry || voiceBus : voiceBus);
  } catch (e) { devWarn('audio', e); }
  set(v);
  const done = () => { if (get() === v) stop(); };
  v.el.addEventListener('ended', done, { once: true });
  v.el.addEventListener('error', done, { once: true });
  v.el.addEventListener('loadedmetadata', () => {
    const d = Number.isFinite(v.el.duration) ? v.el.duration : 3;
    speech.extend(v.tok, d);
    duckAmbience(duck, d + 0.4);
  }, { once: true });
  v.el.play().catch(done);
  return v;
}

// radio: Rikus on Nachtstreek (recaps, the studio shots): a gentle
// broadcast band (no deep lows, rounded highs, a little presence).
export function playStoryVoice(src, { radio = false } = {}) {
  stopStoryVoice();
  if (!ctx || muted) return;
  playExclusive(src, { cls: 'story', owner: 'story', radio, duck: 0.5, strict: false, get: () => storyVoice, set: (x) => { storyVoice = x; }, stop: stopStoryVoice });
}

// Speech-bubble lines (linevoice.js): from the speaker's spot, lowest but
// one on the channel. A bubble whose voice can't play right now stays silent.
export function playBubbleVoice(src, dur, pos = null) {
  if (!ctx || muted || storyScene) return false;
  if (pos && distToListener(pos.x, pos.y) > SPEECH_RANGE) return false;
  return !!playVoice(src, { cls: 'ambient', pos, dur, duck: [0.3, dur] });
}

// Narration in front of the player (the rondvaart guide, navigation, cows,
// Radio Nachtstreek, Jelle's post-game taunts, HUD card lines; cls = its
// channel class): false (try again) while the channel is taken, true when
// it plays or can't play at all (muted), so the caller moves on.
export function playLineVoice(src, dur, cls = 'job') {
  if (!ctx || muted || storyScene) return true;
  if (!playVoice(src, { cls, dur, duck: [0.45, dur + 0.3] })) return false;
  if (cls !== 'radio') lastSpokenAt = ctx.currentTime;
  return true;
}

// Car banter (banter.js): one line at a time with its own handle, so a crash
// can cut it off. banter.js holds the channel for the whole exchange
// (speech.hold('banter')); a call or story scene ends it.
let banterVoice = null;

export function stopBanterVoice() {
  const v = banterVoice;
  banterVoice = null;
  if (!v) return;
  v.el.pause();
  if (v.node) v.node.disconnect();
  speech.end(v.tok);
  releaseEl(v.el);
}

export function pauseBanterVoice(paused) {
  const v = banterVoice;
  if (!v) return;
  if (paused) v.el.pause();
  else v.el.play().catch(() => {});
}

// Whether the channel is taken for car banter (another line talks or holds it).
export function voiceBusy() {
  return !speech.canSpeak('banter', 'banter');
}

export function playBanterVoice(src) {
  stopBanterVoice();
  if (!ctx || muted || storyScene) return false;
  return !!playExclusive(src, { cls: 'banter', owner: 'banter', duck: 0.3, strict: true, get: () => banterVoice, set: (x) => { banterVoice = x; }, stop: stopBanterVoice });
}

// Story contacts (storycontact.js: Jelle's calls, voicemails, livestreams):
// the 'call' class under their own owner; storycontact holds the channel
// for the whole contact (holdContactChannel) so nothing talks over it.
let contactVoice = null;

export function stopContactVoice() {
  const v = contactVoice;
  contactVoice = null;
  if (!v) return;
  v.el.pause();
  if (v.node) v.node.disconnect();
  speech.end(v.tok);
  releaseEl(v.el);
}

export function pauseContactVoice(paused) {
  const v = contactVoice;
  if (!v) return;
  if (paused) v.el.pause();
  else v.el.play().catch(() => {});
}

// radio: Rikus' Nachtstreek on the phone (storycontact.js), in the same broadcast band as playStoryVoice
export function playContactVoice(src, { radio = false } = {}) {
  stopContactVoice();
  if (!ctx || muted) return false;
  return !!playExclusive(src, { cls: 'call', owner: 'contact', radio, duck: 0.4, strict: true, get: () => contactVoice, set: (x) => { contactVoice = x; }, stop: stopContactVoice });
}

// true when the contact got the channel (false: a story scene or a call has it)
export function holdContactChannel(on, alive = null) {
  if (!on) { speech.release('contact'); return true; }
  return speech.hold('contact', 'call', null, { alive });
}

// Phone calls (phonefeed.js startCall): the call holds the channel and each
// line plays through here; onEnd fires when the clip is done (or failed).
// Returns the playing element (truthy) or null: storytalk.js stops its own line with it (stopVoiceEl).
export function playCallVoice(src, onEnd) {
  if (!ctx || muted) return null;
  return playVoice(src, { cls: 'call', owner: 'call', dur: 3, onEnd }) || null;
}

// Stop one clip that playVoice started (its 'ended' frees the channel, speakClip done).
export function stopVoiceEl(el) {
  if (!el || el.ended || typeof el.pause !== 'function') return;
  try { el.pause(); el.dispatchEvent(new Event('ended')); } catch (e) { devWarn('audio', e); }
}

// Stop a clip with a short fade (default 80 ms) instead of a click; stopVoiceEl then frees the channel.
export function fadeStopVoiceEl(el, ms = 80) {
  if (!el || el.ended || typeof el.pause !== 'function') return;
  if (typeof el.volume !== 'number' || typeof setTimeout !== 'function') { stopVoiceEl(el); return; }
  const v0 = el.volume;
  const steps = 4;
  for (let i = 1; i <= steps; i++) setTimeout(() => { try { el.volume = Math.max(0, v0 * (1 - i / steps)); } catch (e) { devWarn('audio', e); } }, (ms * i) / steps);
  setTimeout(() => stopVoiceEl(el), ms);
}

// Phone messages read aloud (phonefeed.js): the 'call' class under its own
// owner, so a call, a story contact or a story scene keeps it waiting, and it
// waits for a playing line to end instead of cutting it off. 'play', 'wait'
// (try again next frame) or 'off' (muted: the card stays silent).
export function playSmsVoice(src, dur, onEnd) {
  if (!ctx || muted) return 'off';
  if (storyScene || speech.clipPlaying() || !speech.canSpeak('call', 'sms')) return 'wait';
  if (!playVoice(src, { cls: 'call', owner: 'sms', dur: dur || 3, onEnd, duck: [0.4, (dur || 3) + 0.4] })) return 'wait';
  return 'play';
}

// A text arriving: a soft double tick, quieter than the ringtone.
export function playPhonePing() {
  if (!ctx || muted || !uiBus) return;
  [[0, 1567.98], [0.09, 2093]].forEach(([d, f]) => playTone({ freq: f, type: 'sine', duration: 0.09, gain: 0.022, delay: d, bus: uiBus, prio: 2 }));
}

function playVoiceline(character, key) {
  if (storyScene) return false;
  const paths = (character === 'anita' ? ANITA_LINES : TAMMO_LINES)[key];
  if (!paths || !paths.length) return false;
  return playSpokenClip(paths[Math.floor(Math.random() * paths.length)]);
}

// Bijbaantje boss lines (sidejobvoice.js): above reactions and bubbles,
// below car banter and calls; quiet during a story scene.
export function playJobVoice(src) {
  if (storyScene) return false;
  return playSpokenClip(src, null, 'job');
}

export function playAutoGejatLine(world) {
  if (hoofdspeler(world).character === 'tammo') playVoiceline('tammo', 'auto_gejat');
}

function playRandomVariant(paths, pos = null) {
  if (!paths || !paths.length) return false;
  return playSpokenClip(paths[Math.floor(Math.random() * paths.length)], pos);
}

// Returns false (bubble stays hidden, cooldown untouched) when the speaker is
// too far away to be heard.
export function playNpcPhrase(index, x, y) {
  const bag = npcVariantBags[index];
  if (!bag) return false;
  const pos = x === undefined ? null : { x, y };
  if (pos && distToListener(x, y) > SPEECH_RANGE) return false;
  if (!ambientVoiceFree(x, y)) return false;
  return playNpcSpokenClip(bag.next(ctx.currentTime, { force: true }), pos);
}

// A passer-by's line that its speech bubble speaks (pedestrians.js sayAmbient): free when
// a voice can be heard there and no street voice spoke in the last NPC_SPOKEN_MIN_GAP s;
// claimAmbientVoice() then holds that gap, like a played street phrase does.
export function ambientVoiceFree(x, y) {
  if (!ctx || muted || storyScene) return false;
  if (x !== undefined && distToListener(x, y) > SPEECH_RANGE) return false;
  return ctx.currentTime - lastNpcSpokenAt >= NPC_SPOKEN_MIN_GAP;
}
export function claimAmbientVoice() {
  if (ctx) lastNpcSpokenAt = ctx.currentTime;
}

function playPoliceClip(src, x, y) {
  return src ? playSpokenClip(src, x === undefined ? null : { x, y }) : false;
}

function nearestPoliceSource(world) {
  const p = hoofdspeler(world);
  let best = null;
  let bestD = Infinity;
  const consider = (x, y) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) { bestD = d; best = { x, y, d }; }
  };
  for (const v of world.vehicles) {
    if (v.isPolice && !v.hijacked && !v.wrecked && v.driver !== 'player') consider(v.x, v.y);
  }
  for (const ped of world.pedestrians) {
    if (ped.isCop && ped.state !== 'dead') consider(ped.x, ped.y);
  }
  return best;
}

const CHASE_BARK_NEAR = 45;
const CHASE_BARK_WAIT = 5;
const CHASE_BARK_FALLBACK_DIST = 30;
let chaseBarkDeadline = null;

// Waits briefly for a unit to come within earshot; otherwise the bark is
// placed in the direction of the nearest unit at a still-audible distance.
function updateChaseBark(world) {
  if (chaseBarkDeadline === null) return;
  if (world.wanted === 0) { chaseBarkDeadline = null; return; }
  const src = nearestPoliceSource(world);
  const expired = world.time >= chaseBarkDeadline;
  if (!(src && src.d <= CHASE_BARK_NEAR) && !expired) return;
  chaseBarkDeadline = null;
  const p = hoofdspeler(world);
  let x = p.x, y = p.y;
  if (src) {
    const k = src.d > CHASE_BARK_FALLBACK_DIST ? CHASE_BARK_FALLBACK_DIST / src.d : 1;
    x = p.x + (src.x - p.x) * k;
    y = p.y + (src.y - p.y) * k;
  }
  // null when every clip was heard in the last minute: then the unit stays quiet
  playPoliceClip(chaseBarkBag.next(world.time), x, y);
}

// Story UI sounds (missionstory.js, storycontact.js): a soft rising sting
// under a clue, and the ringtone of an incoming story call (two short
// double rings, a phone in a pocket rather than the room).
export function playClueSting() {
  if (!ctx || muted || !stingBus) return;
  // een sting valt nooit midden in een zin (sfx/cutmix.js): onder een stem wacht hij op de stilte erna
  whenSpeechQuiet(playClueStingNu);
}
function playClueStingNu() {
  if (!ctx || muted || !stingBus) return;
  [[659.25, 0, 0.9], [987.77, 0.11, 0.9], [1318.5, 0.22, 1.2]].forEach(([freq, delay, duration]) =>
    playTone({ freq, type: 'sine', duration, gain: 0.05, delay, bus: stingBus, prio: 2 }));
  playTone({ freq: 329.6, type: 'triangle', duration: 1.4, gain: 0.035, bus: stingBus, prio: 2 });
}

// A line without a recording (the new story's text-only lines): a soft mumble under the
// subtitle, one voiced "syllable" per few letters over the line's reading time, higher for
// Tessa and the radio, lower for Tammo. No speech, only a sound that the scene is talking.
export function playTextMumble(who = '', text = '', dur = 2.5) {
  if (!ctx || muted || !stingBus) return;
  const n = Math.max(3, Math.min(14, Math.round(String(text).length / 4)));
  const base = who === 'A' ? 235 : who === 'T' ? 118 : who === 'V' ? 160 : who === 'R' ? 205 : 150;
  const step = Math.min(0.32, Math.max(0.12, (dur * 0.85) / n));
  for (let i = 0; i < n; i++) {
    const f = base * (0.9 + ((i * 7 + text.length) % 5) * 0.06);
    playTone({ freq: f, freqEnd: f * 0.93, type: 'triangle', duration: step * 0.8, gain: 0.018, delay: i * step + (i % 4 === 3 ? 0.08 : 0), filterFreq: 900 + ((i * 3) % 4) * 220, bus: stingBus, prio: 2 });
  }
}

// The jingle of a radio advert (radioads.js, #409): a short bright run of notes on the sting bus, 'start' going
// up, 'tussen' between two adverts and 'end' coming down. No recording; the station voice is playTextMumble('R').
export function playRadioJingle(kind = 'start') {
  if (!ctx || muted || !stingBus) return;
  const notes = kind === 'end' ? [[784, 0], [659.25, 0.12], [523.25, 0.24]]
    : kind === 'tussen' ? [[659.25, 0], [880, 0.1]]
      : [[523.25, 0], [659.25, 0.1], [783.99, 0.2], [1046.5, 0.3], [783.99, 0.46], [1046.5, 0.56]];
  for (const [f, d] of notes) {
    playTone({ freq: f, type: 'square', duration: 0.16, gain: 0.028, delay: d, filterFreq: 2400, bus: stingBus, prio: 2 });
    playTone({ freq: f * 2, type: 'sine', duration: 0.12, gain: 0.016, delay: d, bus: stingBus, prio: 2 });
  }
}

// Korte stings (stings.js, procedureel, geen opname): een eigen gainknoop per sting, zodat een sting met hogere prioriteit
// de lopende kan afbreken. Alleen voor jezelf, op de stingbus (dus onder het effectenvolume), niet bij pauze, menu of filmpje,
// nooit twee tegelijk en met een korte afkoeling. De radio en de scenarioloop gaan er even zachter van (stingDuck).
const stingGate = createStingGate();
let stingNode = null;
const stingDuck = { until: 0, level: 0 };
function playSting(name, world) {
  if (!ctx || muted || !stingBus || storyScene || menuAudio || (world && (world.paused || world.menuMuffle))) return;
  const sfx = volumeValue(getSettings().sfxVolume, 0.75);
  if (Number.isFinite(sfx) && sfx < 0.01) return;
  const t = ctx.currentTime;
  const r = stingGate.request(name, t);
  if (!r.ok) return;
  if (r.afbreken && stingNode) { try { stingNode.gain.cancelScheduledValues(t); stingNode.gain.setTargetAtTime(0, t, 0.03); } catch (e) { devWarn('audio', e); } }
  const node = ctx.createGain();
  node.connect(stingBus);
  stingNode = node;
  for (const nt of stingNoten(name)) playTone({ ...nt, bus: node, prio: 2 });
  stingDuck.until = Math.max(stingDuck.until, t + stingDuur(name));
  setTimeout(() => { try { node.disconnect(); } catch (e) { devWarn('audio', e); } if (stingNode === node) stingNode = null; }, (stingDuur(name) + 0.5) * 1000);
}
// 1 = de radio op zijn zachtst door een sting, 0 = niets; zacht in en uit
function stingDuckMul(dt) {
  const target = ctx && ctx.currentTime < stingDuck.until ? 1 : 0;
  stingDuck.level += (target - stingDuck.level) * Math.min(1, dt * (target > stingDuck.level ? 10 : 2.5));
  return 1 - 0.45 * stingDuck.level;
}

// De eindkaart met impact (bigmoment.js, endcardimpact.js): een whoosh bij het binnenkomen, een zware inslag, oplopende
// tikjes bij de optellende beloning, een munt aan het eind, een klein sterrengeluid en een korte fanfare-stoot bij de glans.
// Procedureel op de sting- en ui-bus (dus onder Effecten en de mute-knop), geen bestanden. Alleen voor jezelf: de kaart is
// lokaal per speler. Bewust zonder melodie: de gewone missiesting speelt al op "geklaard!".
export function playEindkaartGeluid(naam, i = 0) {
  if (!ctx || muted || !stingBus) return;
  const sting = { bus: stingBus, prio: 2 };
  switch (naam) {
    case 'whoosh':
      if (uiFx('ui_endcard_whoosh')) break;   // SFX ronde 5: een opname (sfxmap.js), de synth blijft de terugval
      playNoiseBurst({ duration: 0.24, freq: 500, freqEnd: 2600, q: 0.8, gain: 0.07, type: 'bandpass', ...sting });
      break;
    case 'inslag':
      playTone({ freq: 110, freqEnd: 38, type: 'sine', duration: 0.38, gain: 0.3, ...sting });
      playNoiseBurst({ duration: 0.12, freq: 900, freqEnd: 150, q: 0.6, gain: 0.12, type: 'lowpass', ...sting });
      break;
    case 'dof':
      playTone({ freq: 90, freqEnd: 45, type: 'sine', duration: 0.3, gain: 0.2, ...sting });
      break;
    case 'tik':
      playTone({ freq: 700 + Math.min(7, i) * 95, type: 'triangle', duration: 0.05, gain: 0.035, bus: uiBus || stingBus, prio: 2 });
      break;
    case 'munt':
      [1318.5, 1760].forEach((f, k) => playTone({ freq: f, type: 'sine', duration: 0.16, gain: 0.06, delay: k * 0.06, ...sting }));
      break;
    case 'ster':
      playTone({ freq: 520 + Math.min(4, i) * 110, type: 'triangle', duration: 0.12, gain: 0.05, ...sting });
      playTone({ freq: 140, freqEnd: 70, type: 'sine', duration: 0.1, gain: 0.12, ...sting });
      break;
    case 'stempel':
      [523.25, 783.99, 1046.5].forEach((f) => playTone({ freq: f, type: 'square', duration: 0.3, gain: 0.025, filterFreq: 2600, ...sting }));
      playTone({ freq: 98, freqEnd: 55, type: 'sine', duration: 0.25, gain: 0.18, ...sting });
      break;
    default: break;
  }
}

// De prestatie als moment (achievementunlock.js, wens 21-11): een korte slag bij de inslag van de kaart, tikjes van de teller en een
// zachte glans. Aanvullend op de prestatie-sting (playPrestatieSting); de teller-tik en -munt zijn die van de eindkaart. De slag
// is lichter dan de eindkaart-inslag en klinkt nooit samen met die: de prestatie wacht tot de eindkaart weg is (achievements.js).
export function playPrestatieMoment(naam, i = 0, goud = false) {
  if (!ctx || muted || !stingBus) return;
  const sting = { bus: stingBus, prio: 2 };
  switch (naam) {
    case 'slag':
      if (goud) uiFx('ui_achievement');   // SFX ronde 5: een kort fanfaretje bij goud (sfxmap.js)
      playTone({ freq: 150, freqEnd: 52, type: 'sine', duration: 0.22, gain: goud ? 0.2 : 0.15, ...sting });
      playNoiseBurst({ duration: 0.05, freq: 2400, freqEnd: 900, q: 0.8, gain: 0.05, type: 'highpass', ...sting });
      break;
    case 'tik':
    case 'munt':
      playEindkaartGeluid(naam, i);
      break;
    case 'glans':
      playTone({ freq: goud ? 2093 : 1568, type: 'sine', duration: 0.16, gain: 0.028, ...sting });
      break;
    default: break;
  }
}

// De klok van een missie of klus staat op 30 s (twee tonen) of 10 s (drie, hoger): een piep, geen stem (#985).
export function playTimeWarning(urgent = false) {
  if (!ctx || muted || !uiBus) return;
  const n = urgent ? 3 : 2, f = urgent ? 1318.5 : 987.8;
  for (let i = 0; i < n; i++) playTone({ freq: f, type: 'sine', duration: 0.08, gain: 0.035, delay: i * 0.14, bus: uiBus, prio: 2 });
  if (urgent) uiFx('klok_tik'); // ronde 4: een echte klok-tik onder de piepjes (alleen bij de laatste 10 s)
}

// One heartbeat when badly hurt (lowhealth.js): a low "lub-dub", louder the closer to death.
export function playHeartbeat(strength = 0.5) {
  if (!ctx || muted || !uiBus) return;
  const g = 0.06 + 0.1 * Math.max(0, Math.min(1, strength));
  playTone({ freq: 62, freqEnd: 42, type: 'sine', duration: 0.16, gain: g, bus: uiBus, prio: 2 });
  playTone({ freq: 54, freqEnd: 38, type: 'sine', duration: 0.14, gain: g * 0.75, delay: 0.19, bus: uiBus, prio: 2 });
}

// Zwaar ademen als je bijna dood bent (lowhealth.js, #436): een korte ruisstoot die oploopt en afloopt, geen woorden.
export function playHeavyBreath(strength = 0.5) {
  if (!ctx || muted || !uiBus) return;
  const s = Math.max(0, Math.min(1, strength));
  playNoiseBurst({ duration: 0.5, freq: 520, freqEnd: 900, q: 0.7, gain: 0.035 + 0.05 * s, bus: uiBus, prio: 2 });
  playNoiseBurst({ duration: 0.55, freq: 820, freqEnd: 420, q: 0.7, gain: 0.03 + 0.04 * s, delay: 0.62, bus: uiBus, prio: 2 });
}

// Two glasses touching (H11's toasts, missionstory.js playToast): a bright
// ting with a short second ring, softer for small jenever glasses.
// Lift of the home flat (flatnav.js liftTik events: motor_start, motor_stop, ding, deur_open, deur_dicht): short synthesized sounds, local per player.
export function playLiftGeluid(event) {
  if (!ctx || muted || !uiBus) return;
  if (event === 'ding') {
    playTone({ freq: 1320, type: 'sine', duration: 0.5, gain: 0.03, bus: uiBus, prio: 2 });
    playTone({ freq: 990, type: 'sine', duration: 0.6, gain: 0.025, delay: 0.18, bus: uiBus, prio: 2 });
  } else if (event === 'deur_open' || event === 'deur_dicht') {
    const open = event === 'deur_open';
    playTone({ freq: open ? 170 : 130, freqEnd: open ? 130 : 170, type: 'triangle', duration: 0.7, gain: 0.02, bus: uiBus, prio: 2 });
  } else if (event === 'motor_start' || event === 'motor_stop') {
    const start = event === 'motor_start';
    playTone({ freq: start ? 60 : 85, freqEnd: start ? 85 : 55, type: 'sawtooth', duration: 0.6, gain: 0.014, bus: uiBus, prio: 2 });
  }
}

export function playGlassClink(small = false) {
  if (!ctx || muted || !stingBus) return;
  const base = small ? 3300 : 2480;
  for (const [f, g, d] of [[1, 0.045, 0.45], [1.51, 0.022, 0.3], [2.76, 0.012, 0.18]]) playTone({ freq: base * f, type: 'sine', duration: d, gain: g, bus: stingBus, prio: 2 });
  playTone({ freq: base * 1.04, type: 'sine', duration: 0.25, gain: 0.018, delay: 0.07, bus: stingBus, prio: 2 });
}

// Tammo whistles up a pigeon (pigeonmode.js): a soft two-note "fuu-fiet".
function playWhistle() {
  if (!ctx || muted || !uiBus) return;
  playTone({ freq: 1250, freqEnd: 1500, type: 'sine', duration: 0.2, gain: 0.05, bus: uiBus, prio: 2 });
  playTone({ freq: 1700, freqEnd: 2350, type: 'sine', duration: 0.3, gain: 0.05, delay: 0.26, bus: uiBus, prio: 2 });
}

export function playPhoneRing(rings = 2) {
  if (!ctx || muted || !uiBus) return;
  for (let k = 0; k < rings; k++) {
    for (const [d, f] of [[0, 1318.5], [0.16, 1174.7]]) {
      playTone({ freq: f, type: 'square', duration: 0.12, gain: 0.03, delay: k * 1.1 + d, filterFreq: 2600, bus: uiBus, prio: 2 });
      playTone({ freq: f * 2, type: 'sine', duration: 0.1, gain: 0.02, delay: k * 1.1 + d + 0.01, bus: uiBus, prio: 2 });
    }
  }
}

export function playSikkomLine(key) {
  playRandomVariant(SIKKOM_AUDIO[key]);
}

// A steady source for another module (kartbaan.js's engine): it
// connects its own nodes to `bus`. null until the audio runs.
export function ambientOut() {
  return ctx && worldBus && !muted ? { ctx, bus: worldBus } : null;
}

const audioLog = [];
function logAudio(ev, extra) {
  audioLog.push({ t: +(nowSec()).toFixed(1), ev, ...extra });
  if (audioLog.length > 30) audioLog.shift();
}

function resumeCtx(why) {
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || document.hidden) return;
  logAudio('resume', { why, from: ctx.state });
  ctx.resume().catch(() => {});
}

// Na een tabwissel of een hersteld apparaat start de uitvoer op nul en komt in ca. 0,25 s omhoog: de buffers die vlak voor het
// suspend liepen, klinken anders met een tik of een stoot door (#1021). De wachter slaat de gaincontrole over zolang dit loopt.
let softUntil = 0;
function softResume() {
  if (!ctx) return;
  const t = ctx.currentTime;
  softUntil = t + 0.5;
  for (const node of [master, musicOut, scenarioOut]) {
    if (!node) continue;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0, t);
    node.gain.setTargetAtTime(muted ? 0 : masterLevel(), t + 0.03, 0.07);
  }
}

function onVisibilityChange() {
  if (!ctx) return;
  if (document.hidden) {
    // de radio zwijgt en gaat mee met de ctx (audio/radio.js)
    radioSleep();
    ctx.suspend().catch(() => {});
  } else {
    radioWake();
    softResume();
    // a resume() racing the suspend() above can lose: the watchdog retries
    resumeCtx('visible');
  }
}

// Safari only lets an AudioContext/media element start inside a real user
// gesture, and a context the OS suspended later (device change, fullscreen,
// focus loss) may need one too: every pointer/key press resumes what's
// stopped. Cheap when everything already runs.
function unlockAudio() {
  if (!ctx || document.hidden) return;
  radioUnlock();
  resumeCtx('input');
}

// ?stil in the URL: never create any audio (for automated/test sessions),
// without touching the player's saved mute setting.
// ?stil&audiograf: the full graph runs (G-Music, voices, ducks, watchdog) but
// ends in a muted sink, so tests can check the gain/duck state machine.
const GRAPH_TEST = FLAGS.audiograf;
const SILENT_MODE = FLAGS.stil && !GRAPH_TEST;
let outNode = null;
function output() {
  if (!outNode) {
    zetMono(ctx.destination, !!getSettings().monoGeluid);
    if (GRAPH_TEST) { outNode = ctx.createGain(); outNode.gain.value = 0; outNode.connect(ctx.destination); } else outNode = ctx.destination;
  }
  return outNode;
}

// Unity below 0.6, then a tanh knee towards 1: stacked big moments saturate
// gently instead of clipping, without the makeup gain a compressor adds.
function buildSoftClip() {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.4 * Math.tanh((a - 0.6) / 0.4));
  }
  const ws = ctx.createWaveShaper();
  ws.curve = curve;
  return ws;
}

let meter = null;
let limiter = null;
let clipStage = null;
let meterOut = null;
let latencyHint = 'balanced';

function readPrevGlitches() {
  try { return typeof localStorage !== 'undefined' && !FLAGS.dev && !FLAGS.stil ? leesVorige(localStorage) : null; } catch (e) { return null; }
}

// Last stage: the soft-clipped SFX and the music (which bypasses the soft-clip) are summed at the destination, where a sum
// above 1.0 would clip hard (a crack). A fast limiter (threshold -2 dB, ratio 20, no knee) only acts on those peaks.
// ?geenlimiter skips it (A/B test). A NaN would poison its detector, so the watchdog rebuilds it (rebuildLimiter).
function buildLimiter() {
  const l = ctx.createDynamicsCompressor();
  l.threshold.value = -2;
  l.knee.value = 0;
  l.ratio.value = 20;
  l.attack.value = 0.002;
  l.release.value = 0.12;
  return l;
}

function rebuildLimiter() {
  if (!limiter) return;
  const old = limiter;
  limiter = buildLimiter();
  try { old.disconnect(); } catch (e) { devWarn('audio', e); }
  clipStage.connect(limiter);
  musicLp.connect(limiter);
  if (scenarioLp) scenarioLp.connect(limiter);
  limiter.connect(output());
  if (meterOut) limiter.connect(meterOut);
  audioDiag.setLimiter(limiter);
  audioDiag.note('nan', 'limiter opnieuw gebouwd');
}

function buildGraph() {
  master = ctx.createGain();
  master.gain.value = muted ? 0 : masterLevel();
  const clip = buildSoftClip();
  clipStage = clip;
  limiter = FLAGS.geenlimiter ? null : buildLimiter();
  if (limiter) { master.connect(clip); clip.connect(limiter); limiter.connect(output()); } else master.connect(clip).connect(output());
  // the watchdog listens here for a NaN that silences the whole mix
  meter = ctx.createAnalyser();
  meter.fftSize = 256;
  clip.connect(meter);

  worldBus = ctx.createGain();
  worldBus.gain.value = volumeValue(getSettings().sfxVolume, 0.75);
  worldBus.connect(master);
  // the city behind the unfolded phone (pause menu) sounds muffled; the menu's own clicks do not
  worldIn = ctx.createBiquadFilter();
  worldIn.type = 'lowpass';
  worldIn.frequency.value = 20000;
  worldIn.Q.value = 0.5;
  worldIn.connect(worldBus);

  // spoken lines skip the effects slider but share the master soft-clip
  voiceBus = ctx.createGain();
  voiceBus.gain.value = volumeValue(getSettings().voiceVolume);
  voiceBus.connect(master);
  // lipsync (actorlife.js): een meter op de stemmen, los van de uitgang (een AnalyserNode wordt ook zonder bestemming bijgewerkt)
  voiceMeter = ctx.createAnalyser();
  voiceMeter.fftSize = 512;
  voiceMeter.smoothingTimeConstant = 0;
  voiceBus.connect(voiceMeter);
  // telefoon- en radiostemmen horen niet in de ruimte om je heen: droog, zonder zijn naar de galm (audit 13-12), met dezelfde schuif
  voiceDry = ctx.createGain();
  voiceDry.gain.value = voiceBus.gain.value;
  voiceDry.connect(master);
  voiceDry.connect(voiceMeter);
  voiceMeterBuf = new Float32Array(voiceMeter.fftSize);

  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.9;
  sfxBus.connect(worldIn);

  engineBus = ctx.createGain();
  engineBus.gain.value = 0;
  engineBus.connect(worldIn);

  sirenBus = ctx.createGain();
  sirenBus.gain.value = 0;
  sirenBus.connect(worldIn);

  // Music bypasses the SFX soft-clip so loud world sounds never squash it.
  musicOut = ctx.createGain();
  setScenarioHost({ ctx: () => ctx, musicOut: () => scenarioOut, getSettings, musicVolume, radioOn: () => radioOn, stingDuck });
  setSpatialHost({ ctx: () => ctx, muted: () => muted, voiceOk: (p) => voiceOk(p), sfxBus: () => sfxBus, getCamera: () => getCamera() });
  musicOut.gain.value = muted ? 0 : masterLevel();
  musicLp = ctx.createBiquadFilter();
  musicLp.type = 'lowpass';
  musicLp.frequency.value = 20000;
  musicOut.connect(musicLp);
  musicLp.connect(limiter || output());
  scenarioOut = ctx.createGain();
  scenarioOut.gain.value = muted ? 0 : masterLevel();
  scenarioLp = ctx.createBiquadFilter();
  scenarioLp.type = 'lowpass';
  scenarioLp.frequency.value = 20000;
  scenarioOut.connect(scenarioLp);
  scenarioLp.connect(limiter || output());
  if (limiter) { meterOut = ctx.createAnalyser(); meterOut.fftSize = 2048; limiter.connect(meterOut); }
  musicBus = ctx.createGain();
  // from the saved music slider, not just the bare base level: the very first
  // record already plays at the volume the player chose (#461)
  musicBus.gain.value = musicBusGain(getSettings(), musicState.gain);
  musicBus.connect(musicOut);

  trafficBus = ctx.createGain();
  trafficBus.gain.value = 1;
  trafficBus.connect(worldIn);

  ambBus = ctx.createGain();
  ambBus.gain.value = AMB_LEVEL;
  ambBus.connect(worldIn);

  uiBus = ctx.createGain();
  uiBus.gain.value = 0.8;
  uiBus.connect(worldBus);

  stingBus = ctx.createGain();
  stingBus.gain.value = 0.8;
  stingBus.connect(worldIn);

  reverb = buildReverb();
  sfxBus.connect(reverb.send);
  const voiceSend = ctx.createGain();
  voiceSend.gain.value = 0.3;
  voiceBus.connect(voiceSend).connect(reverb.send);
  const ambSend = ctx.createGain();
  ambSend.gain.value = 0.5;
  ambBus.connect(ambSend).connect(reverb.send);

  noiseBuffer = buildNoiseBuffer(2);
  // de bouwstenen van de lange voertuigstemmen staan in audio/vehiclevoices.js:
  // die krijgen hier de knopen van deze graaf, zodat ze niets terug hoeven te
  // importeren (zie de kop van dat bestand)
  setVehicleVoices({ ctx, noiseBuffer, makePanner, trafficBus, engineBus, sfxBus });
  // het watergeluid (zeil- en roeiboten) woont in audio/water.js (#497): het krijgt
  // hier de WebAudio-bouwstenen en de ruimtelijke uitgang, zodat het niets uit
  // audio.js importeert (dezelfde naad als de radio en de scenariomuziek).
  setWaterHost({ ready: () => !!ctx && !muted, playBuf, playNoiseBurst, playTone, spatialOut, distToListener });
  // de radio en de G-Music-machine in audio/radio.js krijgen hier de muziekbus,
  // de gainstand en de noodgrepen van de watchdog; zo importeert dat bestand
  // niets terug (zie de kop daar). De scenariomuziek blijft hier: de radio
  // leent hem per beeld via updateScenarioMusic.
  setRadioDeps({
    ctx, musicBus, musicState, stingDuckMul, fix, resumeCtx, nowSec, updateScenarioMusic,
    scenarioPlaying,
  });
  bank = createBank(ctx);
  samples = createSamples(ctx);
  registerMemSource('audio', () => (samples ? { buffers: samples.stats.geladen - samples.stats.uit, bytes: samples.bytes(), uit: samples.stats.uit, scenarioBytes: scenarioBytes() } : null));
  engine = buildEngine();
  sirenVoices = Array.from({ length: SIREN_VOICES }, buildSirenVoice);
  engineVoices = Array.from({ length: ENGINE_VOICES }, buildEngineVoice);
  heliVoice = buildHeliVoice();
  squealVoice = buildSquealVoice();
  rumbleVoice = buildRumbleVoice();
  hornVoice = buildHornVoice();
  scrapeVoice = buildScrapeVoice();
  // de doorlopende ruisbuffers van de vier synthstemmen: gain open terwijl de bron uit hoort te zijn = ruis die blijft hangen
  ruis.bewaak('heli-synth', heliVoice.gain.gain, (w) => !!w.policeHeli);
  ruis.bewaak('schuren', scrapeVoice.gain.gain, (w) => !w.paused && w.time < scrapeVoice.until + 1.5);
  ruis.bewaak('bandenpiep-synth', squealVoice.gain.gain, () => !!squealVoice.target || squealVoice.level > 0.002);
  ruis.bewaak('rommel', rumbleVoice.gain.gain, (w) => { const v = hoofdspeler(w).inVehicle; return !synth.player && !!v && !w.paused; });
  loadEngineWorklet();
  audioDiag.attach({ ctx, master, limiter, meter, meterOut, latencyHint, voices: () => activeVoices, ruis: () => ruis.stand(), engineVoices: () => engineVoices.filter((v) => v && v.target).length, vorige: readPrevGlitches() });
  setInterval(() => { try { if (!FLAGS.dev && !FLAGS.stil) audioDiag.bewaar(localStorage); } catch (e) { devWarn('audio', e); } }, 30000);

  kit = {
    ctx, bank,
    buses: { sfx: sfxBus, amb: ambBus, ui: uiBus, sting: stingBus, world: worldBus },
    tone: playTone, noise: playNoiseBurst, buf: playBuf, spatial: spatialOut,
    dist: distToListener, listener: listenerPos, makePanner, setPannerPos,
    duckAmb: duckAmbience, setReverb, muted: () => muted, speech: () => speechLevel,
    engineSynth: () => !!synth.traffic,
    samples,   // de opnames (sfx/samples.js), voor sfx/aircraft.js
    track: (naam, src, opts) => ruis.volg(naam, src, opts),   // een lus bijhouden in het ruisregister (technische info)
  };
  initUiSfx(kit);
}

// Created lazily: on game start, or earlier by a menu gesture on the title
// screen so its UI ticks are audible.
function ensureCtx() {
  if (ctx) return true;
  if (SILENT_MODE) return false;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  // 'balanced' gives the audio thread a few quanta of headroom: a busy CPU
  // (shader compiles, a heavy frame) then no longer starves the output. A machine that glitched last session
  // (audiodiag.js counted audio-clock underruns) gets 'playback': bigger buffers, ~30 ms more delay, no gaps.
  // No sampleRate is passed: the browser takes the device's own rate, so nothing is resampled twice.
  latencyHint = kiesLatencyHint(readPrevGlitches());
  try { ctx = new AC({ latencyHint }); } catch (e) { ctx = new AC(); latencyHint = 'interactive'; }
  speech.setSpeechClock(() => ctx.currentTime);
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);
  // touch: Chrome grants the user activation on the release (touchend, pointerup, click), not on the press (#227)
  window.addEventListener('pointerup', unlockAudio, true);
  window.addEventListener('touchend', unlockAudio, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  for (const ev of ['focus', 'pageshow']) window.addEventListener(ev, () => resumeCtx(ev));
  document.addEventListener('fullscreenchange', () => resumeCtx('fullscreen'));
  ctx.addEventListener('statechange', () => logAudio('state', { state: ctx.state }));
  buildGraph();
  return true;
}

export function initAudio(world) {
  if (!world.audioEvents) world.audioEvents = [];
  if (worldReady || SILENT_MODE || !ensureCtx()) return;
  worldReady = true;
  contactCursor = vehicleContacts.head;
  loadGMusicManifest();
  if (samples) samples.start();   // de opnames op de achtergrond: tot ze er zijn klinkt de synth
  primeWorld(world);
}

function primeWorld(world) {
  for (const b of world.bullets) seenBullets.add(b);
  for (const pt of world.particles) seenParticles.add(pt);
  for (const ped of world.pedestrians) if (ped.state === 'dead') seenDeadPeds.add(ped);
  for (const v of world.vehicles) if (v.wrecked) seenWrecks.add(v);

  prev = {
    kills: world.stats.kills,
    copKills: world.stats.copKills,
    pedKills: world.stats.pedKills,
    health: world.health,
    armor: world.armor,
    money: world.money,
    weapon: world.weapon,
    missionPhase: world.mission ? world.mission.phase : null,
    wanted: world.wanted,
  };
  seenMessages = new WeakSet();
  for (const m of world.messages) seenMessages.add(m);
  initAmbience(kit, world);
  initFoley(kit, world);
  uiWorldInit(world);
}

function onUiDom(kind, e) {
  if (!ctx) {
    if (kind === 'focus' || kind === 'pointer' || !isUiGestureTarget(kind, e) || !ensureCtx()) return;
  }
  uiDomEvent(kind, e);
}

if (!SILENT_MODE && typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => onUiDom('focus', e), true);
  document.addEventListener('click', (e) => onUiDom('click', e), true);
  document.addEventListener('input', (e) => onUiDom('input', e), true);
  window.addEventListener('pointerdown', (e) => onUiDom('pointer', e), true);
  window.addEventListener('keydown', (e) => onUiDom('key', e), true);
}

// Fraction of top speed at which each gear runs out; the engine note climbs
// through each band and drops on the upshift.
const GEAR_TOPS = [0.15, 0.3, 0.48, 0.7, 1.05];

const BUS_GEAR_TOPS = [0.22, 0.45, 0.72, 1.05];

function gearFor(frac, current, tops = GEAR_TOPS) {
  let g = Math.min(current, tops.length - 1);
  while (g < tops.length - 1 && frac > tops[g]) g++;
  while (g > 0 && frac < tops[g - 1] - 0.04) g--;
  return g;
}

// Mirrors the worklet's PROFILES: idle/redline rpm, upshift dip time,
// output level. 0 petrol four, 1 hero Escort, 2 bus diesel, 3 brommer,
// 4 outboard, 5 V8, 6 van diesel.
const ENGINE_SPECS = [
  { idle: 800, red: 6200, shift: 0.18, level: 0.38 },
  { idle: 850, red: 6200, shift: 0.2, level: 0.4 },
  { idle: 600, red: 2300, shift: 0.3, level: 0.38 },
  { idle: 1700, red: 8000, shift: 0, level: 0.2 },
  { idle: 900, red: 5500, shift: 0, level: 0.36 },
  { idle: 750, red: 7000, shift: 0.16, level: 0.38 },
  { idle: 750, red: 4300, shift: 0.2, level: 0.38 },
  { idle: 0, red: 48000, shift: 0, level: 0.24 },
  { idle: 1300, red: 13000, shift: 0.08, level: 0.4 },
  { idle: 1200, red: 10000, shift: 0.1, level: 0.4 },
  { idle: 1000, red: 7500, shift: 0.16, level: 0.38 },
  { idle: 1800, red: 12000, shift: 0, level: 0.2 }, // 11: elektrische auto
  { idle: 900, red: 7500, shift: 0.14, level: 0.5 }, // 12: opgevoerde tokkie-auto
];

// Deelsteps are electric (kind 7); the police motor and the Snorscooter
// (model.moped) are a real two-stroke brommer.
function engineKind(v) {
  if (v.isScooter && v.model.motorbike) return v.model.motorbike === 'sport' ? 8 : v.model.motorbike === 'naked' || v.model.motorbike === 'enduro' ? 9 : 10;
  if (v.isScooter) return v.isPolice || v.model.moped ? 3 : 7;
  if (v.isBoat) return 4;
  if (v.isBus) return 2;
  if (v.isHeroCar) return 1;
  if (v.model && v.model.electric) return 11;
  if (v.model && v.model.tokkie) return 12;
  const name = v.model && v.model.name;
  if (name === 'sport' || name === 'police' || v.isPolice) return 5;
  if (name === 'van') return 6;
  // farm vehicles: the tractor a slow diesel like the bus, the quad a small single
  if (name === 'tractor') return 2;
  // vettruck 23-11: a lorry (the Us Mem Vet tanker, the bakwagen) is a low diesel too, not the petrol four of a hatchback
  if (name === 'truck') return 2;
  if (name === 'quad') return 3;
  return 0;
}

// rpm for a vehicle from its speed, gear and throttle. st carries gear state.
function engineRpm(v, st, kind, throttle, t) {
  const S = ENGINE_SPECS[kind];
  const speed = Math.abs(v.speed);
  const frac = speed / (v.model.maxSpeed || 30);
  let shifted = 0;
  if (kind === 3) return { rpm: throttle > 0 ? 3800 + 3400 * Math.min(1, frac) : S.idle + 1800 * Math.min(1, frac), shifted };
  if (kind === 11) return { rpm: 1800 + 9500 * Math.min(1, speed / ((v.model.maxSpeed || 34) * 0.7)), shifted };
  if (kind === 7) return { rpm: 2400 + 42000 * Math.min(1, speed / 10), shifted };
  if (kind === 4) return { rpm: S.idle + (S.red - S.idle) * (throttle !== 0 ? 0.35 + 0.6 * Math.min(1, frac) : frac * 0.4), shifted };
  if (v.speed < -0.2) { st.gear = 0; return { rpm: S.idle + (S.red * 0.7 - S.idle) * clamp(speed / (v.model.maxSpeed * 0.25), 0, 1), shifted }; }
  const tops = kind === 2 ? BUS_GEAR_TOPS : GEAR_TOPS;
  const g = gearFor(frac, st.gear, tops);
  if (g !== st.gear) { shifted = g > st.gear ? 1 : -1; st.gear = g; }
  let rpm = Math.max(S.idle, S.red * 0.93 * frac / tops[g]);
  if (g === 0 && throttle > 0 && speed < 4) rpm = Math.max(rpm, S.idle + (kind === 2 ? 300 : 700) * (1 - speed / 4));
  return { rpm, shifted };
}

function synthPost(node, msg) {
  if (node) node.port.postMessage(msg);
}

const SURFACE_CODE = { asfalt: 0, klinkers: 1, gras: 2, fietspad: 3 };

// een vliegtuig klinkt met zijn eigen opnames (sfx/aircraft.js); zonder die opnames blijft de motorsynth
const planeSamplesReady = () => keysReady(kit, PLANE_KEYS);
const boatSamplesReady = () => keysReady(kit, BOAT_KEYS);

// A recorded idle loop under the engine synth of a passenger car (#988, sfx/samples.js motor_auto_stationair): the body of a real engine at idle
// and low revs, pitched with the rpm and faded out as the revs climb, so the worklet carries the rest. ENGINE_LAYER_ON switches it off.
// Kind 2 (de bus en de trekker, een traag diesel) krijgt een eigen lus: motor_diesel_stationair (SFX ronde 3, de trekker op stationair).
const ENGINE_LAYER_ON = true, ENGINE_LAYER_KINDS = new Set([0, 1, 2, 5, 6, 10]);
const engineLayerKey = (kind) => (kind === 2 ? 'motor_diesel_stationair' : 'motor_auto_stationair');
let engineLayer = null;
function updateEngineLayer(dt, on, rpm, spec, muffle, key = 'motor_auto_stationair') {
  const t = ctx.currentTime;
  const buf = ENGINE_LAYER_ON && samples && samples.buffer(key);
  if (engineLayer && engineLayer.key !== key) {   // een ander voertuigtype: de oude lus loopt uit
    engineLayer.gain.gain.setTargetAtTime(0, t, 0.08);
    const l = engineLayer; engineLayer = null;
    try { l.src.stop(t + 0.4); } catch (e) { devWarn('audio', e); }
  }
  if (on && buf && !engineLayer) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(sfxBus);
    src.start();
    ruis.volg('motorlaag', src, { max: 2 });
    engineLayer = { src, gain, key };
  }
  if (!engineLayer) return;
  if (on && buf) {
    const k = clamp((rpm - spec.idle) / Math.max(1, (spec.red - spec.idle) * 0.5), 0, 1);
    engineLayer.src.playbackRate.setTargetAtTime(0.85 + 0.9 * k, t, 0.06);
    engineLayer.gain.gain.setTargetAtTime(SAMPLE_INFO[key].gain * categoryLevel('voertuig') * (1 - 0.85 * k) * (muffle < 16000 ? 0.5 : 1), t, 0.1);
  } else {
    engineLayer.gain.gain.setTargetAtTime(0, t, 0.12);
    const l = engineLayer; engineLayer = null;
    try { l.src.stop(t + 0.6); } catch (e) { devWarn('audio', e); }
  }
}

// De rit (#882): de motor van de taxi zoals je hem van binnen hoort, gedempt en zacht (de passagier zit niet zelf in het voertuig, dus de gewone
// motor klinkt niet). Dezelfde opname als de motorlaag; toonhoogte en niveau volgen de snelheid. world.ritTaxi is het voertuig van de rit.
let ritMotor = null;
function updateRitMotor(world) {
  const t = ctx.currentTime, v = world.ritTaxi, buf = samples && samples.buffer('motor_auto_stationair');
  const aan = !!(v && buf && !world.paused && !cutStil());
  if (aan && !ritMotor) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 850;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(lp).connect(gain).connect(sfxBus);
    src.start();
    ruis.volg('ritmotor', src, { max: 2 });
    ritMotor = { src, gain };
  }
  if (!ritMotor) return;
  if (aan) {
    const k = clamp(Math.abs(v.speed || 0) / 20, 0, 1);
    ritMotor.src.playbackRate.setTargetAtTime(0.8 + 0.7 * k, t, 0.12);
    ritMotor.gain.gain.setTargetAtTime(SAMPLE_INFO.motor_auto_stationair.gain * categoryLevel('voertuig') * (0.8 - 0.3 * k), t, 0.2);
  } else {
    ritMotor.gain.gain.setTargetAtTime(0, t, 0.15);
    const l = ritMotor; ritMotor = null;
    try { l.src.stop(t + 0.8); } catch (e) { devWarn('audio', e); }
  }
}

function updateEngineSynth(dt, world) {
  const S = engineState;
  const v = hoofdspeler(world).inVehicle;
  const t = ctx.currentTime;
  // a helicopter's rotor is sfx/sky.js, not a car engine
  const motor = !!(v && !cutStil() && !v.isBike && !v.isHeli && !(v.isPlane && planeSamplesReady()) && !(v.isBoat && boatSamplesReady()) && !v.wrecked && !v.shiftParked && !noMotor(v));
  if (motor && v !== S.vehicle) {
    S.vehicle = v;
    S.kind = engineKind(v);
    S.gear = 0;
    S.shiftUntil = 0;
    S.prevThr = 0;
    if (S.startDelay < 0 && Math.abs(v.speed) > 1) synthPost(synth.player, { type: 'run', i: 0, kind: S.kind });
    else synthPost(synth.player, { type: 'start', i: 0, kind: S.kind, at: t + Math.max(0, S.startDelay) });
  } else if (!motor && S.vehicle) {
    S.vehicle = null;
    synthPost(synth.player, { type: 'stop', i: 0 });
  }
  S.startDelay = -1;

  const rain = clamp(world.weather ? world.weather.intensity || 0 : 0, 0, 1);
  let road = { gain: 0 };
  if (v && !v.wrecked && !v.isHeli && !(v.isPlane && planeSamplesReady()) && !world.paused) {
    const speed = Math.abs(v.speed);
    const small = v.isBike || v.isScooter;
    const surface = v.isBoat ? 4 : SURFACE_CODE[v.surface] ?? 0;
    const coasting = v.isBike && !v._mount && !(v.throttle > 0) && speed > 0.8;
    road = {
      speed, surface, small: small ? 1 : 0,
      wet: surface === 2 || v.isBoat ? 0 : rain,
      water: v.isBoat ? 1 : 0,
      wind: small ? 1 : sailPowered(v) ? 1 : v.isBoat ? 0.8 : v.isBus ? 0.25 : 0.4,
      free: coasting ? speed * 9 : 0,
      gain: clamp(speed / 1.2, v.isBoat ? 1 : 0, 1) * (v.isBus ? 0.36 : small ? 0.3 : 0.32),
    };
  }

  if (!S.vehicle) {
    updateEngineLayer(dt, false, 0, ENGINE_SPECS[0], 16000);
    S.gain += (0 - S.gain) * Math.min(1, dt * 4);
    synthPost(synth.player, { type: 'p', v: [], road });
    return;
  }
  const spec = ENGINE_SPECS[S.kind];
  const thr = world.paused ? 0 : v.throttle || 0;
  const speed = Math.abs(v.speed);
  const prevGear = S.gear;
  let { rpm: baseRpm, shifted } = engineRpm(v, S, S.kind, thr, t);
  // geared vehicles: the gearbox (gearbox.js) owns gear and revs, mapped onto this engine's range
  const gb = v.gb;
  if (gb) {
    const p = gb.p;
    baseRpm = spec.idle + clamp((gb.rpm - p.idle) / (p.red - p.idle), 0, 1.02) * (spec.red - spec.idle);
    if (gb.stalled) baseRpm = 0;
    const g = Math.max(0, gb.gear - 1);
    shifted = g === prevGear ? 0 : g > prevGear ? 1 : -1;
    S.gear = g;
  }
  let rpm = baseRpm;
  let load = thr > 0 ? 0.9 : speed < 0.4 ? 0.25 : 0.15;
  if (thr < 0 && v.speed <= 0.3) load = 0.7;
  if (shifted > 0 && speed > 2 && thr > 0 && spec.shift) S.shiftUntil = t + spec.shift;
  if (speed < 0.5 && thr > 0 && v.handbrake) rpm = spec.red * 0.6;
  if (thr > 0) rpm += (v.slip || 0) * spec.red * 0.08;
  if (t < S.shiftUntil) load = 0.3;
  rpm = Math.min(rpm, spec.red * 0.95);
  S.prevThr = thr;
  S.rpm = rpm;

  // an electric motor is silent standing still and whines up with speed
  const gain = spec.level * (world.paused ? 0.5 : 1) * (S.kind === 7 || S.kind === 11 ? clamp(speed / 2.5, 0, 1) * (0.6 + 0.4 * (thr > 0 ? 1 : 0)) : 1);
  S.gain += (clamp(0.15 + 0.35 * load * rpm / spec.red, 0, 0.5) - S.gain) * Math.min(1, dt * 4);
  const camD = distToListener(v.x, v.y, 0.7);
  const muffle = clamp(16000 / (1 + Math.max(0, camD - 5) / 6), 1200, 16000);
  if (engineEarly) {
    const place = getPlace();
    engineEarly.level.gain.setTargetAtTime(v.isBoat ? 0 : 0.05 + 0.13 * clamp(place.density || 0, 0, 1), ctx.currentTime, 0.5);
  }
  updateEngineLayer(dt, ENGINE_LAYER_KINDS.has(S.kind) && !v.isBoat && !v.isPlane && !world.paused && !(t < S.startAt), rpm, spec, muffle, engineLayerKey(S.kind));
  synthPost(synth.player, { type: 'p', v: [{ i: 0, kind: S.kind, rpm, load, gain, pitch: 1, muffle }], road });
}

// The HUD's rev counter and gear (hud_panel.js): the engine sound's own
// state, so the needle and the sound agree. null when no engine runs.
export function engineReadout() {
  const S = engineState;
  if (!S.vehicle) return null;
  const spec = ENGINE_SPECS[S.kind];
  const gb = S.vehicle.gb;
  const geared = !!gb || (S.kind !== 3 && S.kind !== 4 && S.kind !== 7 && S.kind !== 11);
  const out = { rpm: S.rpm || spec.idle, red: spec.red, gear: geared ? S.gear : -1, reverse: S.vehicle.speed < -0.2, gears: gb ? gb.p.tops.length : geared ? (S.kind === 2 ? BUS_GEAR_TOPS : GEAR_TOPS).length : 0 };
  if (gb) out.gb = gearboxReadout(gb);
  return out;
}

const trafficEngine = new WeakMap();

function trafficEngineParams(v, dt, fresh) {
  let st = trafficEngine.get(v);
  const speed = Math.abs(v.speed);
  if (!st) { st = { gear: 0, prev: speed, load: 0.3 }; trafficEngine.set(v, st); }
  const acc = dt > 0 ? (speed - st.prev) / dt : 0;
  st.prev = speed;
  const target = acc > 0.3 ? clamp(0.4 + acc / (v.model.accel || 8) * 0.4, 0, 0.8) : acc < -0.6 ? 0.12 : speed < 0.3 ? 0.22 : 0.3;
  st.load += (target - st.load) * Math.min(1, dt * 2.5);
  const kind = engineKind(v);
  const { rpm } = engineRpm(v, st, kind, acc > 0.3 ? 1 : 0, 0);
  return { kind, rpm, load: st.load, snap: fresh };
}

function updateEngine(dt, world) {
  if (synth.player) { updateEngineSynth(dt, world); return; }
  const v = hoofdspeler(world).inVehicle;
  const motor = v && !cutStil() && !v.isBike && !v.isHeli && !noMotor(v);
  const speed = motor ? Math.abs(v.speed) : 0;
  const t = ctx.currentTime;
  let targetGain = 0, targetFreq = 42, cutoff = 300;
  if (motor && v.isScooter) {
    targetGain = speed > 0.2 ? 0.03 + speed * 0.006 : 0;
    const brommer = v.isPolice || v.model.moped;
    targetFreq = brommer ? 70 + speed * 12 : 300 + speed * 70;
    cutoff = brommer ? 700 : 2600;
    if (brommer) targetGain *= 0.7;
  } else if (motor) {
    const frac = speed / (v.model.maxSpeed || 30);
    const g = v.speed < 0 ? 0 : gearFor(frac, engineState.gear);
    if (g !== engineState.gear) {
      const up = g > engineState.gear;
      engineState.gear = g;
      if (!v.isBoat && speed > 2) {
        engineState.shiftUntil = t + (up ? 0.13 : 0.08);
        playShiftBlip(up, engineState.freq);
      }
    }
    const lo = g ? GEAR_TOPS[g - 1] : 0;
    const rpm = clamp((frac - lo) / (GEAR_TOPS[g] - lo), 0, 1);
    const load = v.throttle > 0 ? 1 : 0.55;
    targetFreq = 40 + rpm * 62 + g * 5;
    targetGain = clamp((0.12 + rpm * 0.2 + speed * 0.004) * load, 0.1, 0.5);
    cutoff = 260 + rpm * 900 * load + speed * 6;
    if (t < engineState.startAt) targetGain = 0;
    if (t < engineState.shiftUntil) { targetGain *= 0.35; targetFreq *= 0.8; }
  }
  if (motor && v.tuning) targetGain *= v.tuning.geluid; // uitlaat uit tuningplan.js (#196)
  const k = Math.min(1, dt * (t < engineState.shiftUntil ? 14 : 6));
  engineState.gain += (targetGain - engineState.gain) * k;
  engineState.freq += (targetFreq - engineState.freq) * k;

  engineBus.gain.value = engineState.gain * 0.65 * speechDuckFactor('voertuig', speechLevel);
  engine.osc1.frequency.value = engineState.freq;
  engine.osc2.frequency.value = engineState.freq * 2 + 4;
  engine.filter.frequency.value = cutoff;
}

// --- tyre squeal, surface rumble, player horn ---------------------------------

const SQUEAL_RANGE = 55;
const NO_VEHICLES = [];
let squealVoice = null;
let rumbleVoice = null;
let hornVoice = null;
let scrapeVoice = null;
let contactCursor = 0;
let bellReadyAt = 0;

// Player horn: two detuned discs driven into a soft clipper (the brassy
// "honk"), then a resonant horn-bell formant and a gentle top cut.
function hornDrive() {
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); }
  return curve;
}

function buildHornVoice() {
  const mix = ctx.createGain();
  mix.gain.value = 0.7;
  const shaper = ctx.createWaveShaper();
  shaper.curve = hornDrive();
  shaper.oversample = '2x';
  const bell = ctx.createBiquadFilter();
  bell.type = 'peaking';
  bell.frequency.value = 1750;
  bell.Q.value = 1.4;
  // #502: de boventoon stond op 7 en duwde de toeter ver boven de motor uit;
  // 3 houdt het nog steeds brassy, maar niet meer schel.
  bell.gain.value = 3;
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = 520;
  body.Q.value = 1.1;
  body.gain.value = 4;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 4200;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const a = ctx.createOscillator();
  a.setPeriodicWave(maakHoornWave(ctx));
  a.frequency.value = 415;
  const b = ctx.createOscillator();
  b.setPeriodicWave(maakHoornWave(ctx));
  b.frequency.value = 523;
  const bGain = ctx.createGain();
  bGain.gain.value = 0.8;
  a.connect(mix);
  b.connect(bGain).connect(mix);
  mix.connect(shaper).connect(body).connect(bell).connect(filter).connect(gain).connect(sfxBus);
  a.start();
  b.start();
  return { a, b, bGain, gain, on: false };
}

// The recorded tyre squeal (sfx/samples.js, #460): one chirp per slide, not an endless loop. It starts from the beginning of the
// recording once the slide has lasted SQUEAL_MIN_S (a one-frame twitch makes no sound), loops the steady middle while the slide
// lasts (level and pitch follow the slip) and fades out when the grip is back for SQUEAL_HOLD_S. The synth voice stays underneath.
const SQUEAL_MIN_S = 0.08;   // SQUEAL_HOLD_S komt uit sfx/remgeluid.js (#1528)
function startSquealSample(voice, buffer) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const d = buffer.duration;
  src.loopStart = Math.min(0.25, d * 0.2);
  src.loopEnd = Math.max(src.loopStart + 0.3, d - 0.2);
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(voice.panner);
  src.start();
  ruis.volg('bandpiep', src, { max: 2 });
  return { src, gain };
}
// A seamless loop of tyres sliding in a real drift (band_drift): under the squeal once the slide is wide, level and pitch follow the slip.
function startPlainLoop(voice, buffer) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(gain).connect(voice.panner);
  src.start();
  ruis.volg('banddrift', src, { max: 2 });
  return { src, gain };
}
function stopSquealSample(l, t) {
  l.gain.gain.cancelScheduledValues(t);
  l.gain.gain.setTargetAtTime(0, t, SQUEAL_FADE_TAU);
  try { l.src.stop(t + SQUEAL_STOP_AFTER_S); } catch (e) { devWarn('audio', e); }
}

function updateSqueal(dt, world) {
  let best = null, bestScore = 0;
  for (const v of world.paused ? NO_VEHICLES : world.vehicles) {
    const slip = v.slip || 0;
    if (slip < 0.3 || v.wrecked || v.isBoat || v.surface === 'gras') continue;
    if (Math.abs(v.speed) < 1.5 && !v._burnout) continue;
    const d = distToListener(v.x, v.y, 0.4);
    if (d > SQUEAL_RANGE) continue;
    const score = slip * (v.driver === 'player' ? 2 : 1) / (1 + d * 0.05);
    if (score > bestScore) { bestScore = score; best = v; }
  }
  const voice = squealVoice;
  const t = ctx.currentTime;
  if (best !== voice.target) { voice.target = best; voice.fresh = true; }
  let target = 0;
  if (best) {
    const slip = best.slip;
    const small = best.isBike || best.isScooter;
    target = clamp((slip - 0.3) / 0.6, 0, 1) * (small ? 0.12 : 0.34) * (voice.loop ? 0.6 : 1);
    const wob = Math.sin(t * 23) * 60 + Math.sin(t * 7.3) * 90;
    const f = (small ? 2200 : 950) + slip * 700 + wob;
    voice.band.frequency.setTargetAtTime(f, t, 0.05);
    voice.osc.frequency.setTargetAtTime(f * 0.99, t, 0.05);
    setPannerPos(voice.panner, best.x, best.y, 0.4, !voice.fresh);
    voice.fresh = false;
  }
  voice.level = squealLevelStep(voice.level, target, dt);   // #1528: omlaag binnen ca. 0,1 s
  if (voice.level < 0.002 && target === 0) voice.level = 0;
  voice.gain.gain.setTargetAtTime(voice.level, t, 0.03);
  const buf = samples && samples.buffer('band_piep_bocht');
  voice.loop = !!buf; // the synth stays softer underneath once the recording is there
  if (buf) {
    const sl = voice.slide || (voice.slide = { run: 0, rest: 0, cur: null });
    const on = !!best && !(best.isBike || best.isScooter);
    if (on) { sl.run += dt; sl.rest = 0; } else { sl.rest += dt; if (sl.rest > SQUEAL_HOLD_S) sl.run = 0; }
    if (!sl.cur && on && sl.run >= SQUEAL_MIN_S) sl.cur = startSquealSample(voice, buf);
    if (sl.cur) {
      const dbuf = samples.buffer('band_drift');
      if (dbuf && on && best.slip >= DRIFT_SLIP && !sl.drift) sl.drift = startPlainLoop(voice, dbuf);
      if (sl.drift) {
        const dl = on ? driftLoopNiveau(best.slip) * SAMPLE_INFO.band_drift.gain * categoryLevel('voertuig') : 0;
        sl.drift.gain.gain.setTargetAtTime(dl, t, 0.06);
        if (on) sl.drift.src.playbackRate.setTargetAtTime(driftLoopRate(best.slip, Math.abs(best.speed)), t, 0.1);
        if (!on || best.slip < DRIFT_SLIP - 0.12) { stopSquealSample(sl.drift, t); sl.drift = null; }
      }
      if (on) {
        const lvl = slipLoopNiveau(best.slip) * SAMPLE_INFO.band_piep_bocht.gain * categoryLevel('voertuig');
        sl.cur.gain.gain.setTargetAtTime(lvl, t, 0.04);
        sl.cur.src.playbackRate.setTargetAtTime(slipLoopRate(best.slip), t, 0.08);
      } else if (sl.rest > SQUEAL_HOLD_S) { stopSquealSample(sl.cur, t); sl.cur = null; if (sl.drift) { stopSquealSample(sl.drift, t); sl.drift = null; } }
    }
  } else if (voice.slide && voice.slide.cur) { stopSquealSample(voice.slide.cur, t); voice.slide.cur = null; }
}

// One-shots of the recordings that follow what a car does (#460): the handbrake pulled above ~25 km/h or a sudden slide
// (handrem_bocht), hard braking on grass (remmen_grind). Only vehicles in earshot; the cool-downs live in samples.js.
function updateSampleTriggers(world) {
  if (!samples || world.paused) return;
  for (const v of world.vehicles) {
    if (v.wrecked || v.isBoat || v.isHeli || v.isBike || v.isScooter) {
      v._hbWas = false;
      if (v._hbVoice) { releaseBrakeVoice(v._hbVoice); v._hbVoice = null; }
      if (v._grindVoice) { releaseBrakeVoice(v._grindVoice); v._grindVoice = null; }
      continue;
    }
    const hb = !!v.handbrake, slip = v.slip || 0;
    const burst = slip >= SLIPSTOOT_SLIP;
    const edge = (hb && !v._hbWas) || (burst && !v._slipHi);
    v._hbWas = hb;
    if (slip < 0.4) v._slipHi = false; else if (burst) v._slipHi = true;
    const fast = Math.abs(v.speed) > HANDREM_MIN_V;
    if (edge && fast && distToListener(v.x, v.y, 0.4) < SQUEAL_RANGE) playSample('handrem_bocht', v.x, v.y, { onVoice: holdBrakeVoice(v, '_hbVoice') });
    // SFX ronde 6: de handrem aantrekken terwijl je stilstaat of langzaam rolt is het ratelende klikje (bij hoge snelheid klinkt de slip hierboven, niet beide)
    else if (hb && !v._hbClick && !fast && v.driver && distToListener(v.x, v.y, 0.4) < 25) playFx('handbrake_ratchet', v.x, v.y);
    v._hbClick = hb;
    // #1528: de opnames volgen de rem; los, geen slip meer of bijna stil: binnen ca. 0,1 s uit
    if (v._hbVoice && !brakeSoundOn(hb || slip >= 0.4, v.speed)) { releaseBrakeVoice(v._hbVoice); v._hbVoice = null; }
    const grind = grindNodig(v);
    const grindAct = brakeFollow(v._grindState || (v._grindState = { on: false }), grind);
    if (grindAct === 'release' && v._grindVoice) { releaseBrakeVoice(v._grindVoice); v._grindVoice = null; }
    if (grind && !v._grindVoice && (v._grindAt === undefined || world.time - v._grindAt > 2) && distToListener(v.x, v.y, 0.4) < SQUEAL_RANGE) {
      v._grindAt = world.time;
      playSample('remmen_grind', v.x, v.y, { onVoice: holdBrakeVoice(v, '_grindVoice') });
    }
  }
}

const RUMBLE = {
  klinkers: { freq: 190, q: 0.9, rate: 4.2, depth: 0.85, gain: 0.014, max: 0.32 },
  asfalt: { freq: 140, q: 0.6, rate: 1.2, depth: 0.08, gain: 0.005, max: 0.12 },
  fietspad: { freq: 160, q: 0.6, rate: 1.5, depth: 0.12, gain: 0.006, max: 0.13 },
  gras: { freq: 320, q: 0.5, rate: 1.6, depth: 0.55, gain: 0.011, max: 0.26 },
  grind: { freq: 420, q: 0.7, rate: 2.4, depth: 0.7, gain: 0.012, max: 0.28 },   // zandweg en erf (#1651): knerpend, hoger dan gras
};

// AudioParam-events only on change (audio/paramwrite.js); paramMemo.stats is the counter for a measuring run
export const paramMemo = createParamMemo();
function updateRumble(dt, world) {
  const v = hoofdspeler(world).inVehicle;
  const t = ctx.currentTime;
  const r = rumbleVoice;
  if (synth.player) return;
  if (!v || v.isBoat || v.isHeli || v.wrecked || world.paused) { paramMemo.set(r.gain.gain, 0, t, 0.1); return; }
  const p = RUMBLE[v.surface] || RUMBLE.asfalt;
  const speed = Math.abs(v.speed);
  const scale = v.isBike || v.isScooter ? 0.45 : v.isBus ? 1.3 : 1;
  const g = Math.min(p.max, speed * p.gain) * scale * clamp(speed / 1.5, 0, 1);
  paramMemo.set(r.filter.frequency, p.freq * (v.isBus ? 0.7 : 1), t, 0.1, 0.5);
  paramMemo.set(r.filter.Q, p.q, t, 0.1);
  paramMemo.set(r.lfo.frequency, clamp(speed * p.rate, 2, 90), t, 0.05, 0.05);
  paramMemo.set(r.lfoDepth.gain, p.depth * 0.5, t, 0.1);
  paramMemo.set(r.am.gain, 1 - p.depth * 0.5, t, 0.1);
  paramMemo.set(r.gain.gain, g, t, 0.12);
}

function updatePlayerHorn(world) {
  const v = hoofdspeler(world).inVehicle;
  const t = ctx.currentTime;
  const pressing = !!(v && v.horn && !v.wrecked && !world.paused);
  const bell = v && (v.isBike || (v.isScooter && !v.isPolice)); // an e-step has a bell too
  if (pressing && bell) {
    if (t >= bellReadyAt && v._mount === 'horse') { playWhinny(v.x, v.y); bellReadyAt = t + 1.6; }
    else if (t >= bellReadyAt) {
      playBell(v.x, v.y);
      // tuning (#196): de dubbele bel is een tweede, hogere tik net na de eerste
      if (v.tuning && v.tuning.claxon === 'bel2') setTimeout(() => playBell(v.x, v.y), 140);
      bellReadyAt = t + 0.45;
    }
  } else if (!pressing) bellReadyAt = 0;
  const on = pressing && !bell;
  if (on && !hornVoice.on) {
    let low = v.isScooter ? 1.55 : hornPitch(v);
    const single = v.isScooter || v.isHeroCar;
    // tuning (#196): de toeter klinkt hoger en vrolijker, de melodietoeter loopt drie noten omhoog
    const claxon = v.tuning && v.tuning.claxon;
    if (claxon === 'toeter') low *= 1.18;
    if (claxon === 'melodie') {
      low *= 1.12;
      for (const [i, m] of [1.26, 1.5].entries()) {
        const at = t + 0.16 * (i + 1);
        hornVoice.a.frequency.setValueAtTime(415 * low * m, at);
        hornVoice.b.frequency.setValueAtTime(498 * low * m * 1.004, at);
      }
    }
    hornVoice.a.frequency.setValueAtTime(415 * low, t);
    hornVoice.b.frequency.setValueAtTime(498 * low * 1.004, t);
    hornVoice.bGain.gain.setValueAtTime(single ? 0 : 0.85, t);
  }
  if (on !== hornVoice.on) {
    hornVoice.on = on;
    // #502: de spelertoeter ging met 0.42 plus een clipper en twee
    // formant-boosts rechtstreeks naar de sfx-bus (0.9) en was daarmee vele
    // malen luider dan de motor (engineBus op gain * 0.65) en de NPC-toeter
    // (0.22 + 0.18 via de ruimtelijke mixer). 0.16 zet hem onder de motor; de
    // scooter-bel houdt dezelfde verhouding als eerst (0.12 / 0.42).
    hornVoice.gain.gain.setTargetAtTime(on ? (v && v.isScooter ? 0.046 : 0.16) : 0, t, on ? 0.006 : 0.025);
  }
}

// Collision contacts recorded by vehicle.js: crunches scaled by closing
// speed, rate-limited scrapes while sliding along walls or cars.
function updateContactAudio(world) {
  const vc = vehicleContacts;
  if (vc.head - contactCursor > vc.cap) contactCursor = vc.head - vc.cap;
  for (; contactCursor < vc.head; contactCursor++) {
    const c = vc.list[contactCursor % vc.cap];
    if (!c.a) continue;
    if (c.impact >= 1.5) {
      const la = lastCrashAt.get(c.a) ?? -Infinity;
      const lb = c.b ? lastCrashAt.get(c.b) ?? -Infinity : -Infinity;
      if (world.time - Math.max(la, lb) >= CRASH_MIN_GAP) {
        playCrash(c.x, c.y, c.impact);
        lastCrashAt.set(c.a, world.time);
        if (c.b) lastCrashAt.set(c.b, world.time);
      }
    } else if (c.slide > 3 && !c.a.isBike && !c.a.isScooter) {
      const sv = scrapeVoice;
      if (world.time > sv.until) sv.fresh = true;
      sv.until = world.time + 0.16;
      sv.target = Math.max(sv.fresh ? 0 : sv.target, clamp(c.slide / 12, 0.2, 1));
      sv.x = c.x; sv.y = c.y;
    }
  }
}

function updateScrape(dt, world) {
  const sv = scrapeVoice;
  const t = ctx.currentTime;
  const on = !world.paused && world.time < sv.until;
  const target = on ? sv.target : 0;
  sv.target *= Math.max(0, 1 - dt * 2);
  sv.level += (target - sv.level) * Math.min(1, dt * (target > sv.level ? 8 : 5));
  if (sv.level < 0.002 && !on) { sv.level = 0; sv.target = 0; }
  if (sv.level > 0) {
    setPannerPos(sv.panner, sv.x, sv.y, 0.5, !sv.fresh);
    sv.fresh = false;
    sv.band.frequency.setTargetAtTime(550 + sv.level * 350, t, 0.12);
  }
  sv.gain.gain.setTargetAtTime(sv.level * 0.07, t, 0.08);
}

const MAX_EVENTS_PER_FRAME = 8;

// world.audioEvents: [{kind, x, y, strength?}], up to MAX_EVENTS_PER_FRAME a
// frame; returns how many it took (the rest waits for the next frame).
function playAudioEvents(world) {
  const q = world.audioEvents;
  const n = Math.min(q.length, MAX_EVENTS_PER_FRAME);
  let doorDelay = 0;
  for (let i = 0; i < n; i++) {
    const e = q[i];
    const speler = hoofdspeler(world);
    const x = e.x ?? speler.x, y = e.y ?? speler.y;
    noteSound(e.kind, { sub: e.kind === 'weapon' ? e.sub : e.kind === 'fx' ? e.name : e.kind === 'sample' ? e.key : '', dist: Math.hypot(x - speler.x, y - speler.y), dir: richtingPijl(x - listenerPos.x, y - listenerPos.z, listenerFwd.x, listenerFwd.z) });
    switch (e.kind) {
      case 'bell': playBell(x, y); break;
      case 'busker': playBusker(x, y, e); break;   // #1316: straatmuzikant en duo
      case 'marktgeroezemoes': playMarktGeroezemoes(x, y); break;   // #1316: rommelmarkt
      case 'crossing_bell': playCrossingBell(x, y); break;
      case 'train_horn': playTrainHorn(x, y, !!e.steam); break;
      case 'train_clack': playTrainClack(x, y, clamp(e.strength ?? 0.5, 0, 1)); break;
      case 'horn': playHorn(x, y, e.strength ? 0.15 + clamp(e.strength, 0, 1) * 0.65 : 0.4, e.low || 1); break;
      case 'shout': if (!((e.strength ?? 0.5) < 0.5 && Math.random() < 0.5 && playFx('npc_gasp', x, y))) playShout(x, y, clamp(e.strength ?? 0.5, 0, 1)); break;   // SFX ronde 6: een kijker die filmt hapt soms naar adem in plaats van te roepen
      case 'hiccup': playHiccup(x, y, !!e.female); break;
      case 'weapon': playWeaponSfx(e, x, y); break;
      case 'giggle': if (!(Math.random() < 0.5 && playFx(Math.random() < 0.5 ? 'npc_laugh' : 'npc_chuckle', x, y))) playGiggle(x, y, !!e.female); break;   // SFX ronde 5: soms een echte lach
      case 'door_open': if (!(e.auto && playAutoDeur(x, y)) && !(e.wood && Math.random() < 0.5 && playFx('door_interior_open', x, y)) && !(e.wood && playFx('door_wood_open', x, y))) playDoor(x, y, true); doorDelay = 0.3; break;
      case 'door_close': if (!(e.auto && playAutoDeur(x, y)) && !(e.wood && Math.random() < 0.5 && playFx('door_interior_close', x, y)) && !(e.wood && playFx('door_wood_close', x, y))) playDoor(x, y, false); break;
      case 'sample': playSample(e.key, x, y, e); break;   // een opname van sfx/samples.js (treindeuren)
      // a minigame foot on the run-up (pg_fierljep.js) and a boat hitting a bridge (rondvaartchase.js)
      case 'step': playBuf('prop_wood', { out: spatialOut(x, y, { ref: 4, range: 50 }) || undefined, gain: 0.12 + clamp(e.strength ?? 0.5, 0, 1) * 0.2, rate: 0.9 + Math.random() * 0.2 }); break;
      case 'impact': propHit({ strength: e.strength ?? 0.7, material: e.material || 'wood' }, x, y); playFx('splash_big', x, y); break;
      case 'engine_start':
        if (synth.player) { engineState.startDelay = doorDelay; break; }
        playEngineStart(x, y, doorDelay);
        engineState.startAt = ctx.currentTime + doorDelay + 0.75;
        engineState.gear = 0;
        break;
      case 'engine_stop': if (!synth.player && !playFx('engine_off', x, y)) playEngineStop(x, y); break;
      case 'gear-ok': playNoiseBurst({ duration: 0.03, freq: 700, q: 3, gain: 0.05, type: 'bandpass', bus: uiBus }); break;
      case 'gear-grind': {
        for (let j = 0; j < 3; j++) playNoiseBurst({ duration: 0.05, freq: 1800 + j * 400, q: 1.5, gain: 0.06, type: 'bandpass', delay: j * 0.045, bus: uiBus });
        break;
      }
      case 'gear-refuse': playTone({ freq: 220, type: 'square', duration: 0.1, gain: 0.04, bus: uiBus }); break;
      case 'engine_sputter': {   // een beschadigde motor hoest: twee korte, ongelijke stoten (22-11)
        playTone({ freq: 130, freqEnd: 70, type: 'sawtooth', duration: 0.09, gain: 0.1, filterFreq: 600, bus: uiBus });
        playTone({ freq: 110, freqEnd: 55, type: 'sawtooth', duration: 0.12, gain: 0.08, filterFreq: 500, delay: 0.13, bus: uiBus });
        break;
      }
      case 'engine_stall': playTone({ freq: 90, freqEnd: 35, type: 'sawtooth', duration: 0.35, gain: 0.12, filterFreq: 500, bus: uiBus }); break;
      case 'prop_hit': propHit(e, x, y); break;
      case 'bullet_hit': playBulletHit(x, y, e.material, clamp(e.strength ?? 0.5, 0, 1)); break;
      case 'coo': case 'flap': case 'bonk': case 'poop': case 'splat': case 'plop': case 'pala': case 'padelglas': case 'padelgaas': playCritterEvent(e.kind, x, y, clamp(e.strength ?? 0.5, 0, 1), e.pitch); break;
      case 'splash': playSplash(x, y); break;
      case 'duik_in': case 'duik_boven': case 'duik_bellen': case 'duik_brom': case 'duik_adem': playDuikGeluid(e.kind); break;   // onder water (#1637), duikstatus.js
      case 'golf': playGolfEvent(e.sub, x, y, clamp(e.strength ?? 0.5, 0, 1)); break;   // golfphysics.js events (#453)
      case 'purr': case 'yip': playAaiGeluid(e.kind, x, y); break;   // aaien.js (#437)
      case 'fx': playFx(e.name, x, y, e); break;
      case 'animal': playAnimalCall(e.name, x, y); break;   // een meeuw of eend als losse roep (cutscenesfx.js), dezelfde dieren als de omgeving
      case 'warm': if (samples && Array.isArray(e.keys)) for (const k of e.keys.slice(0, 48)) samples.has(k); break;   // een cutscene vraagt haar opnames vooraf (cutscenehost.js): has() laadt een luie opname
      // one carillon-game bell (carillon.js): the tower's bell sample at the right pitch, no gap limit
      case 'bell_note': {
        const out = spatialOut(x, y, { ref: 8, rolloff: 0.7, range: 400, prio: 2 });
        if (out) playBuf('bell_carillon', { out, gain: 0.5 * clamp(e.gain ?? 1, 0, 1.5), rate: clamp(e.rate ?? 1, 0.25, 4), prio: 2 });
        break;
      }
      case 'whistle': playWhistle(); break;
      case 'sizzle': {
        // Pannenkoekenschip: het beslag in de pan. Kort, hoog en zacht, zodat het
        // onder de stem en de muziek blijft.
        playNoiseBurst({ duration: Math.max(0.4, Math.min(1.6, e.dur || 0.9)), freq: 5200, freqEnd: 3600, q: 0.8, gain: 0.075, type: 'bandpass', bus: worldBus || undefined, prio: 2 });
        playNoiseBurst({ duration: 0.08, freq: 7000, q: 1.4, gain: 0.04, type: 'bandpass', bus: worldBus || undefined, prio: 2 });
        break;
      }
      case 'applause': {
        // Cabaret: een zaal die klapt. Losse klapjes met een kleine spreiding, geen opname.
        const n = 10 + Math.round(clamp(e.strength ?? 0.6, 0, 1) * 8);
        for (let i = 0; i < n; i++) {
          playNoiseBurst({ duration: 0.03 + Math.random() * 0.02, freq: 1500 + Math.random() * 900, q: 1.1, gain: 0.035 + Math.random() * 0.02, type: 'bandpass', delay: i * 0.043 + Math.random() * 0.02, bus: worldBus || undefined, prio: 2 });
        }
        playNoiseBurst({ duration: 0.9, freq: 600, freqEnd: 400, q: 0.5, gain: 0.035, type: 'lowpass', bus: worldBus || undefined, prio: 2 });
        break;
      }
      case 'bumper': {
        // Botsauto's: één korte elektromotor-aanzet bij het begin van de rit.
        const g = 0.05 * clamp(e.strength ?? 0.5, 0, 1);
        playTone({ freq: 120, freqEnd: 230, type: 'sawtooth', duration: 0.9, gain: g, filterFreq: 900, bus: worldBus || undefined, prio: 2 });
        playTone({ freq: 180, freqEnd: 280, type: 'square', duration: 0.9, gain: g * 0.4, filterFreq: 1300, bus: worldBus || undefined, prio: 2 });
        break;
      }
      case 'sting': playSting(e.name, world); break;   // stings.js: afteller, finish, uitslag, Meedoen?, trein, halte
      case 'gore': case 'gore_splat': case 'ko': case 'poof': playGoreEvent(e.kind, x, y, clamp(e.strength ?? 0.5, 0, 1)); break;
      case 'animal_hit': {
        const out = spatialOut(x, y, { ref: 6, rolloff: 1, range: 70 });
        const k = clamp(e.strength ?? 0.5, 0, 1);
        if (out) {
          playBuf('body_hit', { out, gain: 0.25 + k * 0.3, rate: 0.95 - k * 0.3 });
          playTone({ freq: 110 - k * 40, freqEnd: 40, type: 'sine', duration: 0.18 + k * 0.2, gain: 0.15 + k * 0.3, out });
        }
        break;
      }
      case 'caw': case 'peck': playCritterEvent(e.kind, x, y, clamp(e.strength ?? 0.5, 0, 1)); break;
      case 'whoosh': playBuf('whoosh', { out: spatialOut(x, y, { ref: 6, range: 60 }) || undefined, gain: 0.18 + clamp(e.strength ?? 0.5, 0, 1) * 0.2 }); break;
      case 'camera_shutter':
        if (playFx('camera_click', x, y)) break;
        playNoiseBurst({ duration: 0.025, freq: 3200, q: 2, gain: 0.14, type: 'bandpass', bus: uiBus });
        playNoiseBurst({ duration: 0.03, freq: 2400, q: 2, gain: 0.12, type: 'bandpass', delay: 0.07, bus: uiBus });
        break;
      case 'alarm': {
        if (playFx('alarm_ring', x, y)) break;
        const out = spatialOut(x, y, { ref: 6, range: 90 });
        if (out) for (let j = 0; j < 6; j++) playTone({ freq: j % 2 ? 900 : 1300, type: 'square', duration: 0.22, gain: 0.07, delay: j * 0.24, out });
        break;
      }
      case 'lok': {   // #1641: een vondst tinkelt zacht, hoger en luider naarmate je dichterbij komt (lokgeluid.js)
        const out = spatialOut(x, y, { ref: 6, rolloff: 0.8, range: 60 });
        if (out) playTone({ freq: clamp(e.freq ?? 1175, 800, 2400), type: 'sine', duration: 0.35, gain: 0.03 + 0.06 * clamp(e.strength ?? 0.3, 0, 1), out });
        break;
      }
      case 'lokpak':   // #1641: het pakken van een vondst, drie noten omhoog
        for (const n of PAK_NOTEN) playTone({ freq: n.freq, type: 'sine', duration: 0.22, gain: 0.1, delay: n.delay, bus: uiBus, prio: 2 });
        break;
      case 'notify':
        playTone({ freq: 1568, type: 'sine', duration: 0.3, gain: 0.12, bus: uiBus, prio: 2 });
        playTone({ freq: 2093, type: 'sine', duration: 0.25, gain: 0.09, delay: 0.08, bus: uiBus, prio: 2 });
        break;
      // een medaille van een minigame (achievements.js geeft e.medal mee) krijgt zijn eigen sting; zonder medaille of zonder bank het oude geluid
      case 'prestatie':
        if (!(medailleSting(e.medal) && speelMissieSting(medailleSting(e.medal)))) playPrestatieSting({ goud: !!e.goud }); // #840: eigen prestatiegeluid (gewoon of goud)
        break;
      case 'prestatiemoment': // achievementunlock.js: slag, teller-tikjes en glans van de prestatiekaart (alleen lokaal, nooit via het net)
        if (!(world.paused || world.menuMuffle)) playPrestatieMoment(e.naam, e.i || 0, !!e.goud);
        break;
      case 'achievement':
        if (!(medailleSting(e.medal) && speelMissieSting(medailleSting(e.medal)))) playPrestatieSting({ goud: true }); // medailles en uitdagingen: de gouden variant
        break;
      case 'missiesting': { const naam = stingVanEvent(e); if (naam && !(world.paused || world.menuMuffle)) speelMissieSting(naam); break; }   // de missie-agents: stingen.push(world, 'stap')
      default: break;
    }
  }
  return n;
}

// Bullet impacts by surface; a share of the hard ones whine off as ricochets.
const IMPACT_BUF = { stone: ['imp_stone_', 3], metal: ['imp_metal_', 3], dirt: ['imp_dirt', 0], wood: ['imp_wood', 0], water: ['imp_water', 0] };
let impactsThisFrame = 0;
let impactFrameAt = -1;
function playBulletHit(x, y, material, k) {
  if (!ctx) return;
  if (impactFrameAt !== ctx.currentTime) { impactFrameAt = ctx.currentTime; impactsThisFrame = 0; }
  if (++impactsThisFrame > 4) return;
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.2, range: 70 });
  if (!out) return;
  const r = 0.9 + Math.random() * 0.2;
  if (material === 'glass') {
    playBuf('glass', { out, gain: 0.12 + k * 0.12, rate: 1.1 + Math.random() * 0.3 });
    return;
  }
  if (material === 'flesh') {
    playBuf('body_hit', { out, gain: 0.28 + k * 0.2, rate: 0.9 * r });
    return;
  }
  const [pre, n] = IMPACT_BUF[material] || IMPACT_BUF.stone;
  playBuf(n ? pre + Math.floor(Math.random() * n) : pre, { out, gain: 0.16 + k * 0.22, rate: r });
  if ((material === 'stone' || material === 'metal') && Math.random() < 0.18) playBuf('ric_whine', { out, gain: 0.08, rate: 0.9 + Math.random() * 0.3, delay: 0.01 });
}

function playGoreEvent(kind, x, y, k) {
  const big = kind === 'gore' || kind === 'ko';
  const out = spatialOut(x, y, { ref: big ? 7 : 4, rolloff: 1.1, range: big ? 80 : 45 });
  if (!out) return;
  const r = 0.9 + Math.random() * 0.2;
  if (kind === 'gore') {
    playBuf('squelch_' + Math.floor(Math.random() * 3), { out, gain: 0.3 + k * 0.22, rate: r, prio: 2 });
    playBuf('body_hit', { out, gain: 0.22, rate: 0.7 * r });
  } else if (kind === 'ko') {
    // a non-lethal knockdown (knockfx3d.js): the body hitting the ground and
    // the cartoon "seeing stars" twinkle
    playBuf('body_fall', { out, gain: 0.25 + k * 0.2, rate: r });
    playBuf('dizzy', { out, gain: 0.16, rate: r, delay: 0.25 });
  } else if (kind === 'gore_splat') playBuf('gore_splat', { out, gain: 0.12 + k * 0.14, rate: r * (0.85 + Math.random() * 0.4) });
  else {
    playBuf('poof', { out, gain: 0.22 + k * 0.1, rate: r });
    playBuf('flutter', { out, gain: 0.16, rate: r * 1.2 });
  }
}

// Golf (#453): de geluiden van golfphysics.js, procedureel met dezelfde bouwstenen als de rest (geen opname, geen stem):
// slag (wedge of putter), stuiter, rol, zand, plons, tik op de rand en de hole zelf.
function playGolfEvent(sub, x, y, k) {
  const out = spatialOut(x, y, { ref: 4, rolloff: 1.2, range: 70, model: 'equalpower', h: 0.3 });
  if (!out) return;
  const r = 0.95 + Math.random() * 0.1;
  if (sub === 'slag') {
    playTone({ freq: 2100 * r, freqEnd: 1000, type: 'triangle', duration: 0.05, gain: 0.05 + k * 0.07, out });
    playTone({ freq: 150, freqEnd: 70, type: 'sine', duration: 0.09, gain: 0.07 + k * 0.1, out });
    playNoiseBurst({ duration: 0.05, freq: 3200, freqEnd: 1800, q: 1.4, gain: 0.04 + k * 0.06, type: 'bandpass', out });
  } else if (sub === 'putt') {
    playTone({ freq: 1000 * r, freqEnd: 620, type: 'triangle', duration: 0.035, gain: 0.04 + k * 0.05, out });
    playNoiseBurst({ duration: 0.025, freq: 2400, q: 2, gain: 0.025 + k * 0.03, type: 'bandpass', out });
  } else if (sub === 'stuiter') {
    playTone({ freq: 240 * r, freqEnd: 110, type: 'sine', duration: 0.07, gain: 0.04 + k * 0.1, out });
    playNoiseBurst({ duration: 0.05, freq: 700, freqEnd: 300, q: 0.9, gain: 0.03 + k * 0.07, type: 'lowpass', out });
  } else if (sub === 'rol') {
    playNoiseBurst({ duration: 0.22, freq: 380 + k * 500, q: 0.7, gain: 0.012 + k * 0.03, type: 'bandpass', out });
  } else if (sub === 'zand') {
    playNoiseBurst({ duration: 0.2, freq: 1300, freqEnd: 600, q: 0.6, gain: 0.06 + k * 0.06, type: 'bandpass', out });
  } else if (sub === 'plons') playSplash(x, y);
  else if (sub === 'rand') {
    playTone({ freq: 1500 * r, freqEnd: 1100, type: 'triangle', duration: 0.05, gain: 0.05, out });
    playTone({ freq: 1900 * r, freqEnd: 1300, type: 'triangle', duration: 0.04, gain: 0.04, out, delay: 0.06 });
  } else if (sub === 'hole') {
    playTone({ freq: 430, freqEnd: 170, type: 'sine', duration: 0.1, gain: 0.1, out });
    playTone({ freq: 1250 * r, freqEnd: 900, type: 'triangle', duration: 0.07, gain: 0.05, out, delay: 0.05 });
    playTone({ freq: 1550 * r, freqEnd: 1000, type: 'triangle', duration: 0.06, gain: 0.035, out, delay: 0.11 });
  }
}

function playCritterEvent(kind, x, y, k, pitch) {
  const out = spatialOut(x, y, { ref: 3, rolloff: 1.3, range: 40, model: 'equalpower', h: 0.6 });
  if (!out) return;
  const r = 0.92 + Math.random() * 0.16;
  if (kind === 'coo') playBuf('pigeon', { out, gain: 0.12 + k * 0.12, rate: r });
  else if (kind === 'flap') playBuf('flutter', { out, gain: 0.08 + k * 0.14, rate: r * 1.1 });
  else if (kind === 'bonk') { playBuf('punch', { out, gain: 0.2 + k * 0.15, rate: 1.4 * r }); playTone({ freq: 700, freqEnd: 380, type: 'triangle', duration: 0.12, gain: 0.05, out }); }
  else if (kind === 'pala') { const pt = Number.isFinite(pitch) ? clamp(pitch, 0.6, 1.4) : r; playBuf('punch', { out, gain: 0.12 + k * 0.12, rate: 1.9 * pt }); playTone({ freq: 520 * pt, freqEnd: 300 * pt, type: 'triangle', duration: 0.08, gain: 0.05, out }); } // golf 4: de toon volgt de slagkwaliteit (balgevoel.js palaToon)
  else if (kind === 'padelglas') { playTone({ freq: 1500 * r, freqEnd: 900, type: 'triangle', duration: 0.1, gain: 0.05 + k * 0.08, out }); playNoiseBurst({ duration: 0.06, freq: 4200, freqEnd: 2600, q: 2, gain: 0.05 + k * 0.06, type: 'bandpass', out }); }
  else if (kind === 'padelgaas') playNoiseBurst({ duration: 0.14, freq: 1800, freqEnd: 700, q: 0.8, gain: 0.05 + k * 0.07, type: 'bandpass', out });
  else if (kind === 'poop') playNoiseBurst({ duration: 0.09, freq: 500, freqEnd: 180, q: 1.2, gain: 0.12, type: 'bandpass', out });
  else if (kind === 'splat') playBuf('step_wet_' + Math.floor(Math.random() * 4), { out, gain: 0.25 + k * 0.1, rate: 0.75 * r });
  else if (kind === 'plop') playTone({ freq: 700, freqEnd: 240, type: 'sine', duration: 0.07, gain: 0.08 + k * 0.08, out });
  else if (kind === 'caw') playBuf(Math.random() < 0.5 ? 'gull_0' : 'gull_1', { out, gain: 0.16 + k * 0.1, rate: r });
  else if (kind === 'peck') playTone({ freq: 2400, freqEnd: 1800, type: 'triangle', duration: 0.03, gain: 0.05 + k * 0.04, out });
}

// Keeps each voice on the same source while it stays among the nearest;
// a voice is only handed to a new source once it has faded out.
function assignVoices(voices, candidates) {
  const wanted = new Set(candidates);
  for (const voice of voices) if (voice.target && !wanted.has(voice.target)) voice.target = null;
  const taken = new Set();
  for (const voice of voices) if (voice.target) taken.add(voice.target);
  for (const c of candidates) {
    if (taken.has(c)) continue;
    const free = voices.find((voice) => !voice.target && voice.level < 0.005);
    if (!free) break;
    free.target = c;
    free.fresh = true;
    taken.add(c);
  }
}

function nearestSorted(items, range, max) {
  const list = [];
  for (const it of items) {
    const d = distToListener(it.x, it.y);
    if (d <= range) list.push({ it, d });
  }
  list.sort((a, b) => a.d - b.d);
  return list.slice(0, max).map((e) => e.it);
}

function fadeVoice(voice, target, dt, rate) {
  voice.level = voice.level || 0;
  voice.level += (target - voice.level) * Math.min(1, dt * rate);
  if (voice.level < 0.002 && target === 0) voice.level = 0;
  paramMemo.set(voice.gain.gain, voice.level, ctx.currentTime, 0.04);
}

function placeVoice(voice, x, y, h = SOURCE_HEIGHT) {
  setPannerPos(voice.panner, x, y, h, !voice.fresh);
  voice.fresh = false;
}

function dopplerCents(src, svx, svy) {
  const dx = listenerPos.x - src.x, dy = listenerPos.z - src.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d, uy = dy / d;
  const vs = clamp(svx * ux + svy * uy, -60, 60);
  const vl = clamp(-(listenerVel.x * ux + listenerVel.y * uy), -60, 60);
  return 1200 * Math.log2((SPEED_OF_SOUND + vl) / (SPEED_OF_SOUND - vs));
}

const _sirenUnits = [];
function updateSiren(dt, world) {
  const chaseActive = world.wanted > 0;
  const intensity = clamp(world.wanted / 5, 0, 1);
  // ambulances on a call and a player-switched siren sound without a chase too
  // one reused list filled in a plain loop: no filter and no concat over all vehicles every frame (#1287)
  const units = _sirenUnits;
  units.length = 0;
  const sirenUnit = (v) => !cutStil() && !v.wrecked && !v.sinking && (v.sirenOn || (chaseActive && v.isPolice && !v._mount && !v._commandeered && !v.hijacked && v.driver !== 'player'));
  for (const v of world.vehicles) if (sirenUnit(v)) units.push(v);
  if (world.coopSirenUnits) for (const v of world.coopSirenUnits) if (sirenUnit(v)) units.push(v);
  const targetGain = chaseActive ? 0.18 + intensity * 0.22 : units.length ? 0.22 : 0;
  sirenState.gain += (targetGain - sirenState.gain) * Math.min(1, dt * 2.2);
  sirenBus.gain.value = sirenState.gain;
  if (units.length && !sirenState.captioned) { sirenState.captioned = true; noteSound('siren'); } else if (!units.length) sirenState.captioned = false;

  assignVoices(sirenVoices, nearestSorted(units, MAX_DISTANCE, SIREN_VOICES));

  // Stepped hi-lo alternation, not a swept wail: hold each fixed pitch for
  // 0.5-0.7s (higher wanted level = faster alternation, still in range) and
  // step within ~30ms, like a two-tone horn, not a glide.
  const hold = SIREN_HOLD_MAX - intensity * (SIREN_HOLD_MAX - SIREN_HOLD_MIN);
  const t = ctx.currentTime;
  let audible = 0;
  for (const voice of sirenVoices) {
    const v = voice.target;
    fadeVoice(voice, v ? 1 : 0, dt, 3);
    if (v) {
      placeVoice(voice, v.x, v.y, 1.6);
      const cents = dopplerCents(v, Math.cos(v.angle) * v.speed, Math.sin(v.angle) * v.speed);
      voice.osc.detune.setTargetAtTime(cents, t, 0.1);
      audible = Math.max(audible, voice.level * inverseGain(distToListener(v.x, v.y, 1.6), 8, 0.9));
    }
    if (voice.level > 0 && t >= voice.nextToggle) {
      voice.toneHigh = !voice.toneHigh;
      const toon = sireneToon(voice.target);
      voice.osc.frequency.setTargetAtTime(voice.toneHigh ? toon.high : toon.low, t, 0.012);
      voice.nextToggle = t + hold * toon.hold;
    }
  }
  sirenAudible = sirenState.gain * audible;
}

function vehicleVoiceParams(v) {
  const s = Math.abs(v.speed);
  if (v.isBoat) return { type: 'sawtooth', freq: 28 + s * 7, cutoff: 240 + s * 40, gain: 0.1 + s * 0.02 };
  if (v.isScooter) return v.isPolice || v.model.moped ? { type: 'triangle', freq: 70 + s * 8, cutoff: 600 + s * 25, gain: 0.03 + s * 0.004 } : { type: 'triangle', freq: 260 + s * 70, cutoff: 2600, gain: s > 0.5 ? 0.02 + s * 0.004 : 0 };
  if (v.isBus) return { type: 'sawtooth', freq: 30 + s * 2.4, cutoff: 280 + s * 14, gain: 0.12 + s * 0.008 };
  return { type: 'sawtooth', freq: 40 + s * 3.2, cutoff: 300 + s * 16, gain: 0.06 + s * 0.009 };
}

function isEngineRunning(v) {
  if (v.wrecked || v.isBike || v.isHeli || v.parked || v.driver === 'player' || noMotor(v)) return false;
  if (Math.abs(v.speed) > 0.2) return true;
  // a driven car idles: city traffic, racers, and the Ommeland's road users (countrylife.js)
  return v.isBoat || v.racer || v.countryDrive || (!!v.road && !v.isHeroCar);
}

// Fietsers met een Bluetooth-speakertje (#401, bikespeaker.js): een NPC-fietser in de buurt draait een record uit de G-Music-bibliotheek.
// Een eigen element per stem, door een klein-speakerfilter en een panner (afstandsdemping) naar de muziekbus: het volume schaalt dus
// mee met het muziekvolume en zwijgt in een filmpje of als de muziek uit is. Doppler via playbackRate (zonder toonhoogtebehoud).
const bikeSpeakers = { voices: [], active: [], t: 0 };

// de afspeelsnelheid door het Doppler-effect voor deze fiets en de luisteraar (de camera)
function bikeSpeakerRate(v) {
  const sp = Number.isFinite(v.speed) ? v.speed : 0, a = Number.isFinite(v.angle) ? v.angle : 0;
  return dopplerRate({ x: v.x, y: v.y }, { x: Math.cos(a) * sp, y: Math.sin(a) * sp }, { x: listenerPos.x, y: listenerPos.z }, listenerVel);
}

function startBikeSpeaker(v) {
  // de nummers van de zender komen uit audio/radio.js: alleen lezen
  const tracks = radioTrackEls();
  const lib = tracks.map((el) => (el.gmusicBad || !el.gmusicTrack ? null : { id: el.gmusicTrack.id, duration: el.duration }));
  const current = radioCurrentTrackEl();
  const pick = pickSpeakerTrack(lib, Math.random, current && current.gmusicTrack ? current.gmusicTrack.id : null, MIN_TRACK_S);
  if (!pick) return null;
  const el = new Audio(tracks[pick.index].src);
  el.loop = true;
  el.preservesPitch = false;
  el.webkitPreservesPitch = false;
  const rate0 = bikeSpeakerRate(v); // meteen op de goede toonhoogte, niet vanaf 1 erheen glijden
  el.defaultPlaybackRate = rate0; el.playbackRate = rate0;
  try { el.currentTime = pick.start; } catch (e) { devWarn('audio', e); }
  const src = ctx.createMediaElementSource(el);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220; // een speakertje heeft geen bas en geen hoge top
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  const gain = ctx.createGain(); gain.gain.value = 0;
  const panner = makePanner({ ref: SPEAKER_REF, rolloff: SPEAKER_ROLLOFF, maxDist: SPEAKER_STOP + 10 });
  src.connect(hp).connect(lp).connect(gain).connect(panner).connect(musicBus);
  const p = el.play(); if (p && p.catch) p.catch(() => {});
  const voice = { v, el, nodes: [src, hp, lp, gain, panner], gain, panner, level: 0, rate: rate0, fresh: true, track: tracks[pick.index].gmusicTitle || '?', ending: false };
  bikeSpeakers.voices.push(voice);
  return voice;
}

function stopBikeSpeaker(voice) {
  try { voice.el.pause(); voice.el.removeAttribute('src'); voice.el.load(); } catch (e) { devWarn('audio', e); }
  for (const n of voice.nodes) { try { n.disconnect(); } catch (e) { devWarn('audio', e); } }
  const i = bikeSpeakers.voices.indexOf(voice); if (i >= 0) bikeSpeakers.voices.splice(i, 1);
}

function updateBikeSpeakers(dt, world) {
  const B = bikeSpeakers;
  const mv = musicVolume(getSettings());
  // aan als er muziek te horen is: niet in een menu, de telefoon of een filmpje (muziekbus op 0), niet gedempt, volume niet op nul
  const on = !menuAudio && !muted && !world.paused && radioTrackEls().length > 0 && musicState.gain > 0.05 && mv >= 0.01;
  B.t -= dt;
  if (B.t <= 0) {
    B.t = 0.25;
    B.active = on ? pickSpeakers(world.vehicles, { x: listenerPos.x, y: listenerPos.z }, B.active, { max: SPEAKER_MAX }) : [];
  }
  for (const voice of B.voices.slice()) if (!B.active.includes(voice.v)) voice.ending = true;
  for (const v of B.active) {
    if (B.voices.some((x) => x.v === v) || B.voices.length >= SPEAKER_MAX) continue;
    startBikeSpeaker(v);
  }
  const t = ctx.currentTime;
  for (const voice of B.voices.slice()) {
    const v = voice.v, d = distToListener(v.x, v.y, 1.2);
    if (voice.ending && voice.level < 0.01) { stopBikeSpeaker(voice); continue; }
    const target = voice.ending ? 0 : SPEAKER_LEVEL * edgeFade(d);
    voice.level += (target - voice.level) * Math.min(1, dt * (voice.ending ? 6 : 2.5));
    voice.gain.gain.setTargetAtTime(voice.level, t, 0.05);
    setPannerPos(voice.panner, v.x, v.y, 1.2, !voice.fresh);
    voice.fresh = false;
    voice.rate += (bikeSpeakerRate(v) - voice.rate) * Math.min(1, dt * 10);
    if (Math.abs(voice.el.playbackRate - voice.rate) > 0.002) voice.el.playbackRate = voice.rate;
    if (voice.el.paused && !voice.el.ended && !voice.ending) { const p = voice.el.play(); if (p && p.catch) p.catch(() => {}); }
  }
}

// Muziek uit de kroeg (G44, #1499, venuelife.js): 's avonds en 's nachts klinkt uit de dichtstbijzijnde open kroeg een plaat van de eigen
// zenders, door de muur (laagdoorlaat, geen hoog) en met afstandsdemping. Eén stem tegelijk, een eigen element zoals de fietsspeaker, naar
// de muziekbus (volgt het muziekvolume, zwijgt in een menu of filmpje). Bestaande opnames: geen nieuwe.
const barVoice = { el: null, nodes: [], gain: null, panner: null, level: 0, venue: null, t: 0, pick: null };
const barClock = { hour: 14, weekday: 3, wet: 0 };
const barCafes = [];
function stopBarVoice() {
  const B = barVoice;
  if (!B.el) return;
  try { B.el.pause(); B.el.removeAttribute('src'); B.el.load(); } catch (e) { devWarn('audio', e); }
  for (const n of B.nodes) { try { n.disconnect(); } catch (e) { devWarn('audio', e); } }
  B.el = null; B.nodes = []; B.gain = null; B.panner = null; B.level = 0; B.venue = null;
}
function startBarVoice(venue) {
  const tracks = radioTrackEls();
  const lib = tracks.map((el) => (el.gmusicBad || !el.gmusicTrack ? null : { id: el.gmusicTrack.id, duration: el.duration }));
  const cur = radioCurrentTrackEl();
  const pick = pickSpeakerTrack(lib, Math.random, cur && cur.gmusicTrack ? cur.gmusicTrack.id : null, MIN_TRACK_S);
  if (!pick) return;
  const el = new Audio(tracks[pick.index].src);
  el.loop = true;
  try { el.currentTime = pick.start; } catch (e) { devWarn('audio', e); }
  const src = ctx.createMediaElementSource(el);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; // door de muur: de bas en de dreun, geen hoog
  const gain = ctx.createGain(); gain.gain.value = 0;
  const panner = makePanner({ ref: 6, rolloff: 1.1, maxDist: BAR_MUSIC_R + 15 });
  src.connect(lp).connect(gain).connect(panner).connect(musicBus);
  const p = el.play(); if (p && p.catch) p.catch(() => {});
  Object.assign(barVoice, { el, nodes: [src, lp, gain, panner], gain, panner, level: 0, venue });
  setPannerPos(panner, venue.x, venue.y, 1.6, false);
}
function updateBarMusic(dt, world) {
  const B = barVoice;
  const mv = musicVolume(getSettings());
  const on = !perfOff('levendig') && !menuAudio && !muted && !world.paused && !world.insideKind && radioTrackEls().length > 0 && musicState.gain > 0.05 && mv >= 0.01;
  B.t -= dt;
  if (B.t <= 0) {
    B.t = 1;
    readClock(world, barClock);
    const lis = { x: listenerPos.x, y: listenerPos.z };
    barCafes.length = 0;
    if (on) for (const z of zakenBinnen(lis.x, lis.y, BAR_MUSIC_R, barVenueBuf)) if (z.soort === 'cafe') barCafes.push(z);
    B.pick = on ? barMusicPick(barCafes, lis, barClock.hour, barClock.weekday) : null;
    // een andere kroeg is dichterbij: eerst de oude uit laten gaan
    if (B.el && B.pick && B.venue && Math.hypot(B.pick.venue.x - B.venue.x, B.pick.venue.y - B.venue.y) > 4) B.pick = null;
  }
  if (!B.el && B.pick) startBarVoice(B.pick.venue);
  if (!B.el) return;
  const d = distToListener(B.venue.x, B.venue.y, 1.6);
  const target = B.pick ? 0.55 * B.pick.level * edgeFade(d * (SPEAKER_STOP / BAR_MUSIC_R)) : 0;
  B.level += (target - B.level) * Math.min(1, dt * (target < B.level ? 3 : 1.2));
  B.gain.gain.setTargetAtTime(B.level, ctx.currentTime, 0.08);
  if (!B.pick && B.level < 0.01) { stopBarVoice(); return; }
  if (B.el.paused && !B.el.ended && B.pick) { const p = B.el.play(); if (p && p.catch) p.catch(() => {}); }
}
const barVenueBuf = [];

function updateTrafficAudio(dt, world) {
  const running = [];
  let rammelaars = 0;
  const pl = hoofdspeler(world);
  for (const v of world.vehicles) {
    if (!cutStil() && isEngineRunning(v)) running.push(v);
    // een studentenfiets met een los spatbord of ketting rammelt, in de buurt van de speler en niet meer dan drie tegelijk
    if (v.isBike && !v.wrecked && v.model.student && v.model.student.rammel) {
      v._rammelT = (v._rammelT || 0) - dt;
      if (v._rammelT <= 0) {
        const iv = rammelInterval(v.speed);
        v._rammelT = iv || 0.4;
        if (iv && rammelaars < 3 && pl && Math.abs(v.x - pl.x) < 30 && Math.abs(v.y - pl.y) < 30) { rammelaars++; playRammel(v.x, v.y); }
      }
    }
    const horn = !!v.horn;
    if (horn && !hornWasOn.get(v) && v.driver !== 'player') {
      if (v._mount === 'horse') playWhinny(v.x, v.y);
      else if (v.isBike) playBell(v.x, v.y);
      else playHorn(v.x, v.y, 0.4, hornPitch(v));
    }
    hornWasOn.set(v, horn);
  }
  assignVoices(engineVoices, nearestSorted(running, ENGINE_RANGE, ENGINE_VOICES));
  const t = ctx.currentTime;
  if (synth.traffic) {
    const msg = [];
    engineVoices.forEach((voice, i) => {
      const v = voice.target;
      if (!v) {
        fadeVoice(voice, 0, dt, 4);
        msg.push({ i, gain: voice.level });
        return;
      }
      const p = trafficEngineParams(v, dt, voice.fresh);
      const pitch = Math.pow(2, clamp(dopplerCents(v, Math.cos(v.angle) * v.speed, Math.sin(v.angle) * v.speed), -250, 250) / 1200);
      placeVoice(voice, v.x, v.y, v.isBoat ? 0.5 : 0.7);
      const d = distToListener(v.x, v.y, 0.7);
      paramMemo.set(voice.distLp.frequency, clamp(2400 / (1 + d / 10), 250, 2400), t, 0.15, 2);
      const level = v.isBus ? 0.42 : v.isBoat ? 0.38 : v.isScooter ? (p.kind === 7 ? 0.16 * clamp(Math.abs(v.speed) / 2.5, 0, 1) : 0.18) : p.kind === 11 ? 0.12 * clamp(Math.abs(v.speed) / 2.5, 0, 1) : p.kind === 12 ? 0.42 + p.load * 0.12 : 0.28 + p.load * 0.1;
      fadeVoice(voice, level, dt, 3);
      msg.push({ i, kind: p.kind, rpm: p.rpm, load: p.load, gain: voice.level, pitch, snap: p.snap });
    });
    synthPost(synth.traffic, { type: 'p', v: msg });
  }
  for (const voice of synth.traffic ? [] : engineVoices) {
    const v = voice.target;
    if (!v) { fadeVoice(voice, 0, dt, 4); continue; }
    const p = vehicleVoiceParams(v);
    if (voice.osc.type !== p.type) voice.osc.type = p.type;
    voice.osc.frequency.setTargetAtTime(p.freq, t, voice.fresh ? 0.001 : 0.08);
    voice.filter.frequency.setTargetAtTime(p.cutoff, t, 0.08);
    placeVoice(voice, v.x, v.y, v.isBoat ? 0.5 : 0.7);
    fadeVoice(voice, Math.min(0.3, p.gain) * 0.6, dt, 4);
  }

  const heli = world.policeHeli;
  if (heli) setPannerPos(heliVoice.panner, heli.x, heli.y, heli.z ?? 30, true);
  paramMemo.set(heliVoice.gain.gain, heli && !cutStil() ? 0.35 : 0, t, 0.4);
}

function spatialAt(x, y, opts) {
  return spatialOut(x, y, opts || { ref: 5 });
}

function updateWorldEvents(world) {
  const p = hoofdspeler(world);

  for (const b of world.bullets) {
    if (seenBullets.has(b)) continue;
    seenBullets.add(b);
    // the player's own shots come as 'weapon' events (combat.js fireGun)
    if (b.owner === 'player') continue;
    const sp = Math.hypot(b.vx, b.vy) || 1;
    playGunshot(b.x - (b.vx / sp) * b.traveled, b.y - (b.vy / sp) * b.traveled, 'pistol');
  }

  let ricochets = 0;
  const splashes = [];
  for (const pt of world.particles) {
    if (seenParticles.has(pt)) continue;
    seenParticles.add(pt);
    if (pt.kind === 'spark' && ricochets < MAX_RICOCHETS_PER_FRAME) { ricochets++; playRicochet(pt.x, pt.y); }
    else if (pt.kind === 'splash') { splashes.push(pt); playSplash(pt.x, pt.y); }
  }

  const newlyDead = [];
  for (const ped of world.pedestrians) {
    if (ped.state !== 'dead' || seenDeadPeds.has(ped)) continue;
    seenDeadPeds.add(ped);
    newlyDead.push(ped);
  }

  if (!world.paused) updateContactAudio(world);
  const newlyWrecked = [];
  for (const v of world.vehicles) {
    if (!v.wrecked || seenWrecks.has(v)) continue;
    seenWrecks.add(v);
    newlyWrecked.push(v);
    if (!v.isBike && !v.isScooter && !splashes.some((s) => Math.hypot(s.x - v.x, s.y - v.y) < 3)) playExplosion(v.x, v.y);
  }

  const at = (src) => spatialAt((src || p).x, (src || p).y);
  if (world.stats.kills > prev.kills) {
    const out = at(newlyDead[0] || newlyWrecked[0]);
    if (out) playHit(out);
  }
  if (world.stats.copKills > prev.copKills) {
    const out = at(newlyDead.find((d) => d.isCop) || newlyWrecked.find((v) => v.isPolice));
    if (out) playCopSting(out);
  }
  if (world.stats.pedKills > prev.pedKills) {
    const out = at(newlyDead.find((d) => !d.isCop));
    if (out) playPedSting(out);
  }
}

let lastDeathAt = -Infinity;

export function updateAudio(dt, world) {
  const events = world.audioEvents || (world.audioEvents = []);
  lastWorld = world;
  // Dempen en weer aanzetten werkt ook zonder (of voor) een audio-context: een
  // gast met een bewaarde dempstand zat anders vast, want de toets werd pas na
  // de ctx-controle bekeken (#434). ?stil is een test- of trailersessie: daar
  // verandert de toets niets en wordt er niets bewaard.
  if (!menuAudio && !SILENT_MODE && world.input && world.input.wasPressed('u')) toggleMute();
  if (!ctx || !worldReady) { events.length = 0; return; }
  // a busy frame (shots, footsteps, birds) used to swallow everything past the
  // first eight (rockets, the jachtgeweer): the rest now plays next frame
  guarded('linkups', () => runLinkups(world));
  let played = events.length;
  if (!muted) guarded('events', () => { played = playAudioEvents(world); });
  events.splice(0, played);
  if (events.length > MAX_EVENTS_PER_FRAME * 3) events.splice(0, events.length - MAX_EVENTS_PER_FRAME * 3);
  if (ctx.state !== 'running') resumeCtx('frame');

  speech.tick();
  guarded('diag', () => audioDiag.tick());
  guarded('watchdog', () => watchdog(world));
  if (worldIn) {
    const hz = world.menuMuffle ? MENU_MUFFLE_HZ : Math.min(20000, world.underwaterHz || 20000); // onder water (divefx3d.js) klinkt de stad gedempt
    if (Math.abs(worldIn.frequency.value - hz) > 50) worldIn.frequency.setTargetAtTime(hz, ctx.currentTime, 0.06);
  }
  const lpHz = musicLowpassHz(world);
  if (musicLp && Math.abs(musicLp.frequency.value - lpHz) > 50) musicLp.frequency.setTargetAtTime(lpHz, ctx.currentTime, 0.4);
  const scnHz = musicLowpassHz(world, false);
  if (scenarioLp && Math.abs(scenarioLp.frequency.value - scnHz) > 50) scenarioLp.frequency.setTargetAtTime(scnHz, ctx.currentTime, 0.4);
  // one failing subsystem (a NaN into an AudioParam throws) must not stop
  // the music and ducking updates further down
  guarded('world', () => updateWorldAudio(dt, world));
  mixAccum += dt;
  if (mixAccum >= 1 / 30) {
    const mdt = mixAccum;
    mixAccum = 0;
    guarded('worldmix', () => updateWorldMixers(mdt, world));
  }
  guarded('ducking', () => updateDucking(dt));
  if (bank.pending() === 0 && warmList.length) bank.warm([warmList.pop()]);
  if (!menuAudio) guarded('gmusic', () => updateGMusic(dt, world));
}

// A loaded save changes health, money and armour at once: the change detectors start again from the loaded values, so a save
// with less health gives no cry of pain and one with more money no cash chime (audit state machines 13-12, nr. 39).
let reprime = false;
onReset('load', 'audio-detectors', () => { reprime = true; });

function updateWorldAudio(dt, world) {
  updateListener(world);
  if (reprime) { reprime = false; primeWorld(world); }
  updateWorldEvents(world);
  const pickupOut = () => { const p = hoofdspeler(world); return spatialAt(p.x, p.y); };
  if (world.health < prev.health) playPlayerHurt();
  if (world.armor > prev.armor) { const o = pickupOut(); if (o) playArmorUp(o); }
  else if (world.armor < prev.armor) playArmorDown();
  if (world.money > prev.money) { const o = pickupOut(); if (o) playCashChime(o); }
  if (world.weapon !== prev.weapon) playSwitchClick();

  const missionPhase = world.mission ? world.mission.phase : null;
  if (missionPhase === 'active' && prev.missionPhase !== 'active') {
    if (!speelMissieSting('start')) playMissionJingle();   // sfx/stingen.js; het oude akkoord als de bank nog rendert
    playVoiceline(hoofdspeler(world).character, 'missie_gestart');
  }

  for (const m of world.messages) {
    if (seenMessages.has(m)) continue;
    seenMessages.add(m);
    if (m.text === NEER_MELDING || m.text === 'OPGEPAKT') {
      lastDeathAt = world.time;
      playDeathSting();
      if (m.text === 'OPGEPAKT') {
        playVoiceline(hoofdspeler(world).character, 'opgepakt');
        const cop = nearestPoliceSource(world);
        const src = arrestBarkBag.next(world.time, { force: true });
        if (cop && cop.d < SPEECH_RANGE) playPoliceClip(src, cop.x, cop.y);
        else playPoliceClip(src);
      }
    } else if (m.text.indexOf('geklaard!') !== -1) {
      if (!speelMissieSting('geslaagd')) playMissionJingle();
      playVoiceline(hoofdspeler(world).character, 'missie_gelukt');
    } else if (m.text.indexOf('mislukt') !== -1) {
      // a mission failed by dying/arrest already got the death voiceline
      if (world.time - lastDeathAt < 3) continue;
      playVoiceline(hoofdspeler(world).character, 'missie_mislukt');
    } else if (m.text.endsWith('munitie')) {
      playVoiceline(hoofdspeler(world).character, 'wapen_opgepakt');
    } else if (m.text.startsWith('+ €')) {
      playVoiceline(hoofdspeler(world).character, 'geld_opgepakt');
    } else if (m.text.startsWith('Kusje voor')) {
      playVoiceline(world.companion ? world.companion.character : null, 'kus');
    } else if (m.text === 'Nat geworden!') {
      playVoiceline(hoofdspeler(world).character, 'water_panic');
    }
  }

  if (world.wanted > 0 && prev.wanted === 0) {
    if (!scenarioPlaying()) enqueueGmusicJingle('hoge_wanted');
    chaseBarkDeadline = world.time + CHASE_BARK_WAIT;
  } else if (world.wanted > prev.wanted && chaseBarkDeadline === null) {
    // a star more: the police call it out (the next clip in the rotation, not the one from the start)
    chaseBarkDeadline = world.time + CHASE_BARK_WAIT;
  }
  updateChaseBark(world);
  prev.wanted = world.wanted;
  prev.kills = world.stats.kills;
  prev.copKills = world.stats.copKills;
  prev.pedKills = world.stats.pedKills;
  prev.health = world.health;
  prev.armor = world.armor;
  prev.money = world.money;
  prev.weapon = world.weapon;
  prev.missionPhase = missionPhase;

}

// De doorlopende mixers (motoren, ambience, foley) hoeven niet elke 60 Hz-
// frame: 30 Hz met de opgetelde dt klinkt gelijk en kost de helft. De
// gebeurtenissen (schoten, stemmen, meldingen) blijven wel per frame lopen.
function updateWorldMixers(dt, world) {
  zetCutStil(world); // pauzerende cutscene: alle voertuiglussen stil (sfx/cutstil.js)
  // elke mixer apart: gooit er één (een NaN in een AudioParam), dan blijven de andere bijwerken. Eerder hield een fout in bv. updateSqueal
  // alles daarna (rumble, schuren, ambience, voetstappen) op de laatste stand: een wind- of regenbed dat nooit meer uitging (ruis die blijft)
  guarded('engine', () => updateEngine(dt, world));
  guarded('ritmotor', () => updateRitMotor(world));
  guarded('paddling', () => updatePaddling(dt, world));
  guarded('sailing', () => updateSailing(dt, world));
  guarded('squeal', () => updateSqueal(dt, world));
  guarded('sampletriggers', () => updateSampleTriggers(world));
  guarded('rumble', () => updateRumble(dt, world));
  guarded('scrape', () => updateScrape(dt, world));
  guarded('horn', () => updatePlayerHorn(world));
  guarded('siren', () => updateSiren(dt, world));
  guarded('traffic', () => updateTrafficAudio(dt, world));
  guarded('bikespeaker', () => updateBikeSpeakers(dt, world));
  guarded('barmusic', () => updateBarMusic(dt, world)); // G44: muziek uit de open kroegen
  guarded('ambience', () => updateAmbience(dt, world));
  guarded('foley', () => updateFoley(dt, world));
  guarded('skysfx', () => updateSkySfx(dt, world, kit));
  guarded('uisfx', () => updateUiSfx(dt, world));
}

const guardFails = {};
function guarded(name, fn) {
  try { fn(); } catch (e) {
    const n = (guardFails[name] = (guardFails[name] || 0) + 1);
    if (n === 1 || n % 600 === 0) { console.warn('audio', name, e); logAudio('throw', { where: name, msg: String(e && e.message) }); }
  }
}

// drunk.js only updates its level while gameplay runs; tie the muffle to
// world.drunk too so a sober (or respawned) player never keeps it
const MENU_MUFFLE_HZ = 750;
const MENU_MUSIC_HZ = 1400;

function musicLowpassHz(world, diegetic = true) {
  const lvl = world.drunk > 0 ? drunkLevel() : 0;
  let hz = Number.isFinite(lvl) ? 20000 * Math.pow(0.045, clamp(lvl, 0, 1)) : 20000;
  // G-Music keeps playing, softly, behind the unfolded phone
  if (world.menuMuffle) hz = Math.min(hz, MENU_MUSIC_HZ);
  if (world.underwaterHz < 19999) hz = Math.min(hz, world.underwaterHz * 1.5); // onder water ook de muziek
  // in a pand: the radio through the walls, per kind (#1164); scenario music stays clear (audit 13-12)
  return musicLowpassFor(hz, { diegetic, insideKind: world.insideKind, insideSub: world.insideSub, narrowStation: radioProg.music === 'nachtstreek' });
}

function applyOutputGains(tc) {
  const t = ctx.currentTime;
  for (const node of [master, musicOut, scenarioOut]) {
    if (!node) continue;
    node.gain.cancelScheduledValues(t);
    node.gain.setTargetAtTime(muted ? 0 : masterLevel(), t, tc);
  }
}

// --- watchdog ---------------------------------------------------------------
// Every WATCHDOG_S: drops voice holds nobody owns any more (speech.sweep),
// resumes a stopped context, puts the output and music gains back where the
// mute/settings say, lifts a stale muffle or scenario hold on G-Music,
// replaces a dead music element and notices a NaN in the mix.
const WATCHDOG_S = 2;
let watchdogAt = 0;
const watch = { runs: 0, fixes: 0, nan: 0, lastFix: null };
let meterBuf = null;

function fix(what) {
  watch.fixes++;
  watch.lastFix = what;
  logAudio('fix', { what });
}

function watchdog(world, force = false) {
  const now = nowSec();
  if (!force && now < watchdogAt) return;
  watchdogAt = now + WATCHDOG_S;
  watch.runs++;
  const freed = speech.sweep();
  if (freed.length) fix('hold:' + freed.join(','));
  if (!document.hidden && ctx.state !== 'running') { radioCtxStalled(); resumeCtx('watchdog'); }
  if (!document.hidden && radioWasSuspended()) fix('gmusic-suspended');
  const want = muted ? 0 : masterLevel();
  if (master && Math.abs(master.gain.value - want) > 0.02 && ctx.state === 'running' && ctx.currentTime > softUntil) { applyOutputGains(0.1); fix('master-gain'); }
  else if (musicOut && Math.abs(musicOut.gain.value - want) > 0.02 && ctx.state === 'running') { applyOutputGains(0.1); fix('music-gain'); }
  if (!Number.isFinite(musicState.gain)) { musicState.gain = 0; fix('music-nan'); }
  if (musicLp && musicLowpassHz(world) >= 19999 && musicLp.frequency.value < 15000 && !(world.drunk > 0)) {
    musicLp.frequency.cancelScheduledValues(ctx.currentTime);
    musicLp.frequency.setTargetAtTime(20000, ctx.currentTime, 0.3);
    fix('lowpass');
  }
  // het G-Music-deel van de controle woont in audio/radio.js (#519): een
  // vastgelopen zender, een dode media-element of een stilgevallen teken
  watchRadio(now);
  ruis.controleer(world);
  if (meter) {
    if (!meterBuf) meterBuf = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(meterBuf);
    if (meterBuf.some((x) => !Number.isFinite(x))) { watch.nan++; fix('nan'); resetSynth(); rebuildLimiter(); audioDiag.note('nan', 'NaN in de mix'); }
  }
}

// The engine synth is the only hand-written DSP: if the mix ever turns NaN,
// cut it loose (the classic engine voices take over) instead of staying silent.
function resetSynth() {
  for (const k of ['player', 'traffic']) {
    const n = synth[k];
    if (!n) continue;
    try { n.disconnect(); } catch (e) { devWarn('audio', e); }
    synth[k] = null;
  }
}

function audioState() {
  if (!ctx) return { ctx: null, silentMode: SILENT_MODE, graphTest: GRAPH_TEST };
  const r3 = (x) => +(+x).toFixed(3);
  return {
    ctx: ctx.state, time: r3(ctx.currentTime), hidden: document.hidden, graphTest: GRAPH_TEST, muted,
    master: r3(master.gain.value), musicOut: r3(musicOut.gain.value), musicBus: r3(musicBus.gain.value),
    musicTarget: r3(musicState.gain), lowpass: Math.round(musicLp.frequency.value), ambience: r3(ambBus.gain.value),
    ambDuck: r3(duckState.level), musicDuck: speech.musicDuck(), cutMix: cutMusicState(),
    gmusic: radioState(),
    bikeSpeakers: bikeSpeakers.voices.map((q) => { const d = distToListener(q.v.x, q.v.y, 1.2); return { track: q.track, d: +d.toFixed(1), rate: +q.el.playbackRate.toFixed(3), level: +q.level.toFixed(3), vol: +(q.level * pannerGain(d, SPEAKER_REF, SPEAKER_ROLLOFF)).toFixed(3), ending: q.ending, paused: q.el.paused, lis: [+listenerPos.x.toFixed(1), +listenerPos.z.toFixed(1), +listenerVel.x.toFixed(1), +listenerVel.y.toFixed(1)] }; }),
    // G46: de kroegmuziek (venuelife.js) voor de beeldtest: wat er gekozen is, of er een stem speelt en hoe hard
    barMusic: { pick: !!barVoice.pick, playing: !!barVoice.el && !barVoice.el.paused, level: r3(barVoice.level), d: barVoice.venue ? +distToListener(barVoice.venue.x, barVoice.venue.y, 1.6).toFixed(1) : null, venue: barVoice.venue ? [Math.round(barVoice.venue.x), Math.round(barVoice.venue.y)] : null },
    scenario: scenarioKey(), storyScene, sceneLive: storyProbe ? !!storyProbe() : null, voiceEls: liveVoiceEls, activeVoices, capGeweigerd: stemTeller.stats.geweigerd,
    diag: audioDiag.snapshot(), synth: !!synth.player, speech: speech.speechState(), watchdog: { ...watch }, log: audioLog.slice(-12),
  };
}

if (typeof window !== 'undefined') {
  window.__audio = {
    state: audioState,
    // runs the watchdog now (tests; the game runs it every WATCHDOG_S)
    heal: () => { if (ctx && lastWorld) watchdog(lastWorld, true); return audioState(); },
    speech,
    setStoryScene: (on) => setStoryScene(on),
    cutMixOff: setCutMixOff, // meting: de cutscenemix uit (de oude stand) of aan, zie scripts/qa/cutmix_live.mjs
    // tests: break one thing on purpose, the watchdog must repair it
    poke: (what) => {
      if (!ctx) return false;
      const t = ctx.currentTime;
      if (what === 'master') { master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(0, t); } else if (what === 'music') { musicOut.gain.cancelScheduledValues(t); musicOut.gain.setValueAtTime(0, t); } else if (what === 'lowpass') { musicLp.frequency.cancelScheduledValues(t); musicLp.frequency.setValueAtTime(300, t); } else if (what === 'suspend') ctx.suspend(); else if (!radioPoke(what)) return false;
      return true;
    },
  };
}
let lastWorld = null;

// What sfx/linkups.js watches (set once by main.js): bridges, trains and the listener.
const linkups = createLinkups();
let linkEnv = null;
export function setSfxLinks(env) { linkEnv = env; }
function runLinkups(world) {
  if (!linkEnv || world.paused) return;
  const q = world.audioEvents;
  for (const e of linkups.step(world, { ...linkEnv, listener: () => hoofdspeler(world) })) if (q.length < 64) q.push({ ...e });
}

const warmList = ['glass', 'crunch_0', 'crunch_1', 'crunch_2', 'bikebell', 'ric_whine', 'prop_metal', 'bell_big', 'bell_carillon', 'thunder_0', 'thunder_1', 'thunder_2', 'bird_0', 'bird_1', 'bird_2', 'bird_3', 'bird_4',
  'gull_0', 'gull_1', 'clink', 'cow', 'sheep', 'duck', 'heron', 'seal', 'pigeon', 'flutter', 'dog', 'cat', 'step_gras_2', 'step_gras_3', 'step_wood_2', 'step_wood_3', 'step_wet_2', 'step_wet_3', 'poof', 'dizzy', 'gore_splat', 'squelch_2', 'squelch_1', 'squelch_0',
  'imp_water', 'imp_wood', 'imp_dirt', 'imp_metal_2', 'imp_metal_1', 'imp_metal_0', 'imp_stone_2', 'imp_stone_1', 'imp_stone_0',
  'gun_echo', 'gun_shotgun_1', 'gun_shotgun_0', 'gun_uzi_2', 'gun_uzi_1', 'gun_uzi_0', 'gun_pistol_2', 'gun_pistol_1', 'gun_pistol_0'];
// The first play of a sample that is not rendered yet is silent (playBuf gets null while the worker
// renders it): every effect of fxbank.js is warmed at start, so shop bell, bridge, train and the rest
// are there the first time they are needed (issue #173; found with scripts/qa/sfx_levels.mjs).
// and every other sample of the bank after them (~32 MB, rendered one at a time in the worker): none stays
// silent the first time (a sound found only through a QA run, scripts/qa/sfx_levels.mjs)
for (const n of bufferNames()) if (!warmList.includes(n)) warmList.unshift(n);
for (const n of Object.keys(FX_INFO)) warmList.push(n);





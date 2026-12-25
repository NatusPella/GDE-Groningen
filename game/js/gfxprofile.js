// Graphics presets, GPU detection, the first-run advice card and dynamic
// resolution. A preset sets every graphics setting at once; the player can
// still change each one in Instellingen > Beeld.
import { icoon } from './icons.js';
import { devWarn } from './devwarn.js';
import { getSettings, setSetting } from './settings.js';
import { DRAW_DISTANCE_LABELS } from './viewdist.js';
import { KEYS } from './storagekeys.js';
import { FLAGS, perfOff } from './devflags.js';
import { frameWorkMs } from './framecap.js';
import { makeGovernor, governorFrame, settleScale, setPaused as setGovernorPaused, cpuLevelOf, governorSnapshot, trimmedPace, judgeFloorTest, setFloorVerdict, exportGovState, seedGovernor, encodeGovState, parseGovState, FLOORS } from './qualitygovernor.js';
import { setLodBias } from './lodlevels.js';
import { gpuFrameMs } from './gputimer.js';
import { escapeHtml } from './htmlescape.js';
import { LEVEL_SETTINGS, LADDER_ORDER, LEVEL_LABELS, DENSITY_LABELS, DEVICE_PROFILES, deviceProfileFor, profileOf } from './qualityladder.js';

// 13-12: de standen staan in qualityladder.js (met hun budget en de apparaatprofielen); dit is dezelfde tabel onder de oude naam.
//   laag: schaduwen uit, 150 m, 75% resolutie, rustige straat      middel: schaduwen aan, 350 m, normale drukte
export const GFX_PRESETS = {
  laag: { ...LEVEL_SETTINGS.laag },
  middel: { ...LEVEL_SETTINGS.middel },
  // Hoog (sleutel 'vlot'): Ultra's look with a view of 350 m ('normaal') instead of 900 m (far LOD, soft haze from 40% of the view), so
  // clearly lighter than Ultra. Until 23-11 this was 'kort' (150 m, a haze wall at 63 to 153 m); 'ver' (600 m) was as heavy as Ultra.
  vlot: { ...LEVEL_SETTINGS.vlot },
  hoog: { ...LEVEL_SETTINGS.hoog },
};
export const PRESET_ORDER = [...LADDER_ORDER];
// #893: één heldere reeks van licht naar zwaar. De sleutels blijven zoals ze zijn (bestaande
// instellingen, de benchmark en ?preset= verwijzen ernaar), maar de namen die de speler ziet
// lopen op: Laag, Midden, Hoog, Ultra. 'vlot' is de soepele stand met de look van de zwaarste
// stand en een ruime (maar kortere) zichtafstand; daarom heet die Hoog, en de zwaarste heet Ultra.
// "Gemiddeld" en "Vlot" klonken als twee losse maten naast Laag en Hoog, terwijl het er vier
// op één lijn zijn.
const LABELS = LEVEL_LABELS;
export const presetLabel = (name) => LABELS[name] || name;
// Eén regel per stand, voor de segmented control in Instellingen > Beeld: wat je kiest, niet
// alleen hoe het heet.
export const PRESET_HINTS = {
  laag: 'Lichtste stand: minder detail, korte zichtafstand, schaduwen uit, een rustige straat',
  middel: 'Middenweg: schaduwen aan, normale zichtafstand, iets minder verkeer en voetgangers',
  vlot: 'De look van Ultra met een normale zichtafstand en zachte mist: duidelijk lichter dan Ultra',
  hoog: 'Alles op zijn mooist: verste zichtafstand en de grootste schaduwkaart',
};

// "schaduwen uit · resolutie 75%, automatisch · zichtafstand kort"
export function describePreset(name) {
  const p = GFX_PRESETS[name];
  const res = `resolutie ${Math.round(p.resolution * 100)}%${p.autoResolution ? ', automatisch' : ''}`;
  return [p.shadows ? 'schaduwen aan' : 'schaduwen uit', res, `zichtafstand ${DRAW_DISTANCE_LABELS[p.drawDistance]}`, `straat ${DENSITY_LABELS[p.worldDensity].toLowerCase()}`].join(' · ');
}

const SETTING_WORDS = {
  quality: (v) => `kwaliteit ${v}`,
  shadows: (v) => (v ? 'schaduwen aan' : 'schaduwen uit'),
  resolution: (v) => `resolutie ${Math.round(v * 100)}%`,
  autoResolution: (v) => (v ? 'adaptieve kwaliteit aan' : 'adaptieve kwaliteit uit'),
  drawDistance: (v) => `zichtafstand ${DRAW_DISTANCE_LABELS[v] || v}`,
  worldDensity: (v) => `straat ${(DENSITY_LABELS[v] || v).toLowerCase()}`,
};
// what applying a preset changes compared with the current settings
export function describeChanges(name, st = getSettings()) {
  return Object.entries(GFX_PRESETS[name]).filter(([k, v]) => st[k] !== v).map(([k, v]) => SETTING_WORDS[k](v)).join(' · ');
}

// a small gear, for the advice card and the benchmark banner
export const GEAR_SVG = icoon('tandwiel');

export function applyPreset(name) {
  for (const [k, v] of Object.entries(GFX_PRESETS[name])) setSetting(k, v);
}

// --- device profiles (qualityladder.js) ------------------------------------
// A level tuned for one kind of machine (Steam Deck, an integrated GPU). Not a step of the slider: the first start applies one when
// it recognises the machine, and Instellingen names it while the settings still match. Per device, like every graphics setting.
export function applyDeviceProfile(name) {
  const p = DEVICE_PROFILES[name];
  if (!p) return false;
  for (const [k, v] of Object.entries(p.settings)) setSetting(k, v);
  return true;
}
export const currentDeviceProfile = (st = getSettings()) => profileOf(st);
export const deviceProfileLabel = (name) => (DEVICE_PROFILES[name] ? DEVICE_PROFILES[name].label : '');
// Pure: what the first start applies after its measurement picked `pick`. The measurement stays the judge (a profile was never
// measured on every machine of its kind): a profile only replaces a pick that is at least as heavy as the level the profile is
// built on, so it never makes a machine work harder than the measurement allowed. Today that is the Steam Deck (Midden or
// better -> the Deck profile: Midden at 85% resolution); the profile for an integrated GPU is a choice in Geavanceerd.
export function refineFirstRunPick(pick, { deck = false, gpu = null } = {}) {
  const name = deviceProfileFor({ deck, gpuWhy: gpu ? classifyGpu(gpu).why : '' });
  if (name !== 'steamdeck' || !GFX_PRESETS[pick]) return pick;
  return PRESET_ORDER.indexOf(pick) >= PRESET_ORDER.indexOf(DEVICE_PROFILES[name].base) ? name : pick;
}

// the preset the settings match exactly, else null (the player tuned them)
export function currentPreset(st = getSettings()) {
  return PRESET_ORDER.find((n) => Object.entries(GFX_PRESETS[n]).every(([k, v]) => st[k] === v)) || null;
}

// The out-of-the-box graphics: de preset Vlot (Hoog: Ultra's look met een zichtafstand van 350 m),
// zodat een eerste start op een iGPU-laptop speelbaar blijft.
const GFX_DEFAULT = { ...GFX_PRESETS.vlot };
export const isDefaultGfx = (st = getSettings()) => Object.entries(GFX_DEFAULT).every(([k, v]) => st[k] === v);

// 29-11: een expliciete keuze van de speler in Instellingen (ook vanuit het hoofdmenu, voor het eerste spel) wint van de automatische
// meting en het mobiele profiel. Alleen de beeldsleutels tellen; de marker staat in dezelfde opslag als het advies (readAdvice), dus
// de eerste-start-meting, de adviseur en het mobiele profiel laten de keuze met rust, ook als ze toevallig gelijk is aan de standaard.
export const GFX_KEYS = Object.keys(GFX_PRESETS.vlot);
export function noteGfxChoiceByPlayer(key) {
  if (key !== undefined && !GFX_KEYS.includes(key)) return false;
  if (readAdvice()) return false;
  writeAdvice('speler');
  return true;
}
// Pure: moet de meting bij de eerste start lopen? Nooit na een eigen keuze, een bestaand advies of op een bestaande save.
export const firstRunMeasureDue = ({ hasSave = false, isDefault = true, advice = null } = {}) => !hasSave && !!isDefault && !advice;

// --- phones and tablets --------------------------------------------------

// Touch devices start lighter than a desktop: the same settings as a preset,
// tuned for a small screen with a shared GPU and a battery.
export const MOBILE_PROFILES = {
  telefoon: { quality: 'laag', shadows: false, drawDistance: 'kort', resolution: 0.6, autoResolution: true, worldDensity: 'rustig' },
  // a phone with little memory or few cores (deviceMemory <= 3 or <= 4 cores): the same, a smaller render
  telefoonZwak: { quality: 'laag', shadows: false, drawDistance: 'kort', resolution: 0.5, autoResolution: true, worldDensity: 'rustig' },
  tablet: { quality: 'laag', shadows: false, drawDistance: 'normaal', resolution: 0.75, autoResolution: true, worldDensity: 'rustig' },
  tabletKrachtig: { quality: 'middel', shadows: true, drawDistance: 'normaal', resolution: 0.8, autoResolution: true, worldDensity: 'normaal' },
};

// Pure: which profile a touch device gets from its screen (CSS px) and
// machine. A phone has a short side under 600 px; a strong tablet has
// plenty of memory and cores.
export function mobileProfileFor({ width = 0, height = 0, cores = 0, memory = 0 } = {}) {
  const short = Math.min(width, height) || Math.max(width, height);
  if (short && short < 600) return (memory > 0 && memory <= 3) || (cores > 0 && cores <= 4) ? 'telefoonZwak' : 'telefoon';
  if (cores >= 8 && memory >= 6) return 'tabletKrachtig';
  return 'tablet';
}

// First start on a touch device: apply the profile once, and only while the
// graphics are still the out-of-the-box ones. Remembered in the same key the
// desktop advice uses, so that card doesn't follow. Returns the profile name.
export function applyMobileProfile(info = {}) {
  if (readAdvice() || !isDefaultGfx()) return null;
  const name = mobileProfileFor(info);
  for (const [k, v] of Object.entries(MOBILE_PROFILES[name])) setSetting(k, v);
  writeAdvice('mobiel:' + name);
  return name;
}

// 29-11: op een telefoon is ingedrukt houden (rennen, richten) met één duim vermoeiend: de eerste start zet Tikken in plaats van
// ingedrukt houden op 'beide' (eén tik aan, een tweede uit), zolang de speler daar zelf niets aan veranderde. Alleen bij het
// mobiele eerste-startprofiel, dus een bestaande telefoonspeler houdt zijn eigen keuze. De stuurhulp (bikeAssist, driftAssist)
// staat al standaard aan.
export const MOBILE_INPUT_DEFAULTS = Object.freeze({ tikStand: 'beide' });
export function mobileInputPatch(st = getSettings()) {
  const out = {};
  for (const [k, v] of Object.entries(MOBILE_INPUT_DEFAULTS)) if (st[k] === 'uit') out[k] = v;
  return out;
}
export function applyMobileInput(st = getSettings()) {
  const patch = mobileInputPatch(st);
  for (const [k, v] of Object.entries(patch)) setSetting(k, v);
  return patch;
}

// --- benchmark result ---------------------------------------------------

// trailer.js runBenchmarkSuite: the full run on the current settings plus
// the other presets on its heaviest shots; Instellingen > Beeld shows it.
let bench = null;
export const getBenchResult = () => bench;

// the best looking preset that runs smoothly (50 fps), else the fastest
export function recommendPreset(fps, cur) {
  const measured = PRESET_ORDER.filter((n) => fps[n] > 0);
  if (!measured.length) return null;
  const smooth = measured.filter((n) => fps[n] >= 50);
  const pick = smooth.length ? smooth[smooth.length - 1] : measured.reduce((a, b) => (fps[b] > fps[a] ? b : a));
  return pick === cur ? null : pick;
}

export function setBenchResult(stats, preset, fps) {
  bench = stats ? { avg: stats.avg, low: stats.low, heaviest: stats.heaviest, preset, fps, rec: recommendPreset(fps, preset), banner: true } : null;
}

export function dismissBenchBanner() {
  if (bench) bench.banner = false;
}

// --- GPU detection ------------------------------------------------------

export function readGpu(gl) {
  let renderer = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch (e) { /* masked */ }
  // ?gpu=<renderer string>: test the advice as if on that GPU
  if (FLAGS.gpu) renderer = FLAGS.gpu;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  return { renderer, maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0, cores: nav.hardwareConcurrency || 0, memory: nav.deviceMemory || 0 };
}

const lower = (a, b) => PRESET_ORDER[Math.min(PRESET_ORDER.indexOf(a), PRESET_ORDER.indexOf(b))];

// #1015: Mesa (Linux, radeonsi) names a card it does not know yet (an older libdrm and a new generation such as RDNA 4) only
// "AMD Radeon Graphics (radeonsi, gfx1201, ...)": the name of an iGPU. The gfx target says what the chip is. true: a discrete
// Radeon (RDNA 1 to 4: Navi 1x, 2x, 3x, 4x), false: an APU's iGPU, null: no gfx target in the string.
const AMD_DISCRETE_GFX = new Set(['gfx1010', 'gfx1011', 'gfx1012', 'gfx1030', 'gfx1031', 'gfx1032', 'gfx1034', 'gfx1100', 'gfx1101', 'gfx1102', 'gfx1200', 'gfx1201']);
export function amdGfxDiscrete(renderer) {
  const m = /\b(gfx\d{2,4}[a-z]?)(?![a-z0-9])/i.exec(String(renderer || '')); // gfx1201, gfx90c, gfx1103_r1
  return m ? AMD_DISCRETE_GFX.has(m[1].toLowerCase()) : null;
}

// Pure: the preset a GPU string and machine suggest. ANGLE strings look like
// "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)".
export function classifyGpu({ renderer = '', maxTexture = 0, cores = 0, memory = 0 }) {
  const r = renderer.toLowerCase();
  let tier = 'hoog', why = 'onbekend';
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(r)) { tier = 'laag'; why = 'software'; }
  else if (/mali|adreno|powervr|videocore|vivante|tegra|immortalis/.test(r)) { tier = 'laag'; why = 'mobiel'; }
  else if (/intel/.test(r)) {
    // 0.64.1: Arc B-series (B570, B580) is a discrete card like the A-series
    if (/arc\(tm\) [ab]\d|arc [ab]\d/.test(r)) { tier = 'hoog'; why = 'intel arc'; }
    else if (/arc/.test(r)) { tier = 'middel'; why = 'intel arc igpu'; }
    else { tier = 'laag'; why = 'intel igpu'; }
  } else if (/radeon|amd/.test(r)) {
    // RX 5000 to 9000 (0.64.1: the RX 9070 XT is strong; a new generation needs no new rule), Radeon Pro, Vega VII, R9
    // #1015: also the Radeon AI PRO (R9700, RDNA 4) and a new card Mesa names by its gfx target only
    if (/rx\s?\d|radeon pro|radeon ai pro|vii|r9 /.test(r) || amdGfxDiscrete(r) === true) { tier = 'hoog'; why = 'radeon'; }
    else { tier = 'middel'; why = 'radeon igpu'; }
  } else if (/nvidia|geforce|quadro|rtx|gtx/.test(r)) {
    if (/\bmx\s?\d{3}|\bgt\s?\d{3}\b|\b9\d0m\b/.test(r)) { tier = 'middel'; why = 'geforce instap'; }
    else { tier = 'hoog'; why = 'geforce'; }
  } else if (/apple/.test(r)) {
    // #804: een basis M1/M2/M3 (geen Pro/Max/Ultra) is een iGPU: hoog op een
    // Retina-scherm was daar onspeelbaar (29 fps gemiddeld, stad 13). Het advies
    // stopt daarom bij Gemiddeld; de speler kan zelf hoger kiezen.
    if (/m\d(\s|,|\)|$)/.test(r) && !/pro|max|ultra/.test(r)) { tier = 'middel'; why = 'ingebouwde gpu (basis)'; }
    else { tier = 'hoog'; why = 'ingebouwde gpu'; }
  }
  if (maxTexture && maxTexture < 8192) { tier = 'laag'; why += ', kleine textures'; }
  if (cores && cores <= 2) { tier = 'laag'; why += ', 2 kernen'; }
  else if (cores && cores <= 4) { tier = lower(tier, 'middel'); why += ', 4 kernen'; }
  if (memory && memory <= 4) { tier = lower(tier, 'middel'); why += ', weinig geheugen'; }
  return { tier, why };
}

// Pure: what a few seconds of frame times say (median ms at the current
// settings) combined with the GPU's own tier.
export function adviseFromSample(gpuTier, medianMs, current) {
  // 17.5 ms is just over 60 fps: a machine that stays under it keeps Hoog, one between 17.5 and 22 ms gets Vlot (Hoog's look, a short view)
  const measured = medianMs > 30 ? 'laag' : medianMs > 22 ? 'middel' : medianMs > 17.5 ? 'vlot' : 'hoog';
  let pick = lower(gpuTier, measured);
  // a weak GPU that still renders smoothly here only drops one step
  if (measured === 'hoog' && pick === 'laag') pick = 'middel';
  return PRESET_ORDER.indexOf(pick) < PRESET_ORDER.indexOf(current || 'hoog') ? pick : null;
}

// Pure: the frame times of the first-run sample (ms) -> the preset to apply, or null.
// Fewer than ten frames is not a measurement; the caller keeps the current settings.
export function presetFromSample(gpuTier, times, current) {
  if (!Array.isArray(times) || times.length < 10) return null;
  const sorted = [...times].sort((a, b) => a - b);
  return adviseFromSample(gpuTier, sorted[sorted.length >> 1], current || 'hoog');
}

// --- automatic choice on the first start (besluit eigenaar 23-11) ---------
// A new player gets the best preset that runs at 60 fps on this computer, without a question. The measurement runs on ULTRA (preset
// 'hoog'): the frame interval at 60 Hz only shows how much is left over when the heaviest setting is drawn, so measuring the default
// (Hoog) could never reach Ultra. The steps have a margin: Ultra needs a median under 17.5 ms (60 fps plus vsync jitter) AND a 90th
// percentile under 25 ms (the 1% low, not too many dropped frames); each lighter preset takes over where the one above misses. The GPU's own tier
// caps the pick (a basic iGPU that happened to draw a quiet frame does not get Ultra).
export const AUTO_GFX_VERSION = 1;
// 21-12 (ADR 0095, stabiel 60 fps): the pick follows the 1% low (the 99th percentile of the frame time) next to the median: a machine that is
// fast on average but stutters (p99 over 25 ms = a 1% low under 40 fps) does not get Ultra, one over 35 ms does not get Hoog.
export const AUTO_GFX = { ultraMedianMs: 17.5, ultraLow1Ms: 25, hoogMedianMs: 22, hoogLow1Ms: 35, middelMedianMs: 30, minFrames: 10 };
// Pure: frame intervals (ms) measured on Ultra -> the preset to use; null without a measurement (fewer than minFrames frames).
export function autoPresetFromSample(gpuTier, times, p = AUTO_GFX) {
  const v = Array.isArray(times) ? times.filter((x) => Number.isFinite(x) && x > 0) : [];
  if (v.length < p.minFrames) return v.length ? 'laag' : null; // a visible machine too slow for ten frames gets the lightest preset
  const s = [...v].sort((a, b) => a - b);
  const median = s[s.length >> 1], low1 = s[Math.min(s.length - 1, Math.ceil(s.length * 0.99) - 1)];
  const measured = median <= p.ultraMedianMs && low1 <= p.ultraLow1Ms ? 'hoog' : median <= p.hoogMedianMs && low1 <= p.hoogLow1Ms ? 'vlot' : median <= p.middelMedianMs ? 'middel' : 'laag';
  let pick = lower(gpuTier || 'hoog', measured);
  // a weak GPU that still renders Ultra smoothly here only drops to Midden, not further
  if (measured === 'hoog' && pick === 'laag') pick = 'middel';
  return pick;
}
// What the settings remember (gde-settings, key gfxAuto): '<version>:<preset>', or '' when the player never had an automatic choice.
export const autoGfxValue = (preset) => `${AUTO_GFX_VERSION}:${preset}`;
export function parseAutoGfx(v) {
  const m = /^(\d+):([a-z]+)$/.exec(typeof v === 'string' ? v : '');
  return m && GFX_PRESETS[m[2]] ? { version: Number(m[1]), preset: m[2] } : null;
}
// One wording for the automatic choice: the line in Instellingen and the message after Opnieuw meten (pausemenu.js).
export const autoGfxLabel = (preset) => `Gekozen op basis van je pc: ${presetLabel(preset)}`;
// The line in Instellingen > Beeld: only while the current settings are still the preset that was chosen automatically.
export function autoGfxNote(st = getSettings()) {
  const a = parseAutoGfx(st.gfxAuto);
  return a && currentPreset(st) === a.preset ? autoGfxLabel(a.preset) : '';
}

// Measures `ms` of real frames on Ultra and applies the pick. render(): draws a frame when the caller drives the loop itself (the boot
// screen); in a running game the game loop draws and this only listens to the frame times. Resolves with { pick, median, frames } or null
// (aborted: the old settings are back unless restoreOnAbort returns false). The first AUTO_SKIP_MS (shaders, the first stream burst of
// the longer view) are not counted.
const AUTO_SKIP_MS = 500;
let autoMeasuring = false;
export const isAutoMeasuring = () => autoMeasuring;
export function measureAutoPreset({ ms = 3500, render = null, signal = null, restoreOnAbort = true } = {}) {
  const before = { ...getSettings() };
  let gpu = { tier: 'hoog' };
  try { gpu = classifyGpu(readGpu(window.__scene3d && window.__scene3d.renderer ? window.__scene3d.renderer.getContext() : null)); } catch (e) { /* geen WebGL: standaard */ }
  autoMeasuring = true;
  applyPreset('hoog');
  return new Promise((resolve) => {
    const times = [];
    let last = 0, t0 = 0, done = false;
    const finish = (aborted) => {
      if (done) return;
      done = true;
      autoMeasuring = false;
      if (aborted) {
        const restore = typeof restoreOnAbort === 'function' ? restoreOnAbort() : restoreOnAbort;
        if (restore) for (const k of Object.keys(GFX_PRESETS.hoog)) setSetting(k, before[k]);
        resolve(null);
        return;
      }
      const pick = autoPresetFromSample(gpu.tier, times) || 'vlot';
      applyPreset(pick);
      setSetting('gfxAuto', autoGfxValue(pick));
      const s = [...times].sort((a, b) => a - b);
      resolve({ pick, median: s.length ? +s[s.length >> 1].toFixed(1) : null, frames: times.length, gpu: gpu.tier });
    };
    const step = (now) => {
      if (done) return;
      if (signal && signal.aborted) { finish(true); return; }
      if (typeof document !== 'undefined' && document.hidden) { last = 0; requestAnimationFrame(step); return; }
      if (!t0) t0 = now;
      if (last && now - t0 > AUTO_SKIP_MS) times.push(now - last);
      last = now;
      if (render) { try { render(); } catch (e) { /* renderer nog niet klaar */ } }
      if (now - t0 < ms + AUTO_SKIP_MS || times.length < AUTO_GFX.minFrames) requestAnimationFrame(step);
      else finish(false);
    };
    if (signal) signal.onabort = () => finish(true);
    requestAnimationFrame(step);
  });
}

// Non-blocking first-run graphics measurement (#1833): waits for a calm gameplay moment after the game starts,
// samples real frames via measureAutoPreset, refines for known devices (Steam Deck), and writes the advice marker.
// Local per player (Samen spelen: nothing goes over the net). Never overwrites an explicit player graphics choice.
export const FIRST_RUN_BG_SETTLE_MS = 1500;
let activeFirstRunCancel = null;

function defaultFirstRunReady(isMenuOpen) {
  if (typeof document === 'undefined' || !document.body) return false;
  if (document.hidden || !document.body.classList.contains('game-started')) return false;
  if (document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud')) return false;
  if (document.getElementById('load-screen')) return false;
  if (typeof isMenuOpen === 'function' && isMenuOpen()) return false;
  return true;
}

export function scheduleFirstRunMeasure({
  ms = 3500,
  settleMs = FIRST_RUN_BG_SETTLE_MS,
  pollMs = 250,
  timeoutExtraMs = 7000,
  force = false,
  deck = false,
  isMenuOpen = null,
  isReady = () => defaultFirstRunReady(isMenuOpen),
  isDue = () => firstRunMeasureDue({ hasSave: false, isDefault: isDefaultGfx(), advice: readAdvice() }),
  measure = measureAutoPreset,
  apply = applyPreset,
  applyProfile = applyDeviceProfile,
  refine = refineFirstRunPick,
  setAuto = (pick) => setSetting('gfxAuto', autoGfxValue(pick)),
  getAdvice = readAdvice,
  saveAdvice = writeAdvice,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
  now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()),
  floorTest = null,
  onDone = null,
} = {}) {
  if (activeFirstRunCancel) activeFirstRunCancel();
  let phase = 'wait';
  let calmSince = 0;
  let pollId = 0;
  let timeoutId = 0;
  let ctl = null;
  let abortReason = '';
  let adviceBefore = null;

  const cleanup = () => {
    if (pollId) { clearIntervalFn(pollId); pollId = 0; }
    if (timeoutId) { clearTimer(timeoutId); timeoutId = 0; }
    if (activeFirstRunCancel === cancel) activeFirstRunCancel = null;
  };
  const finish = (outcome) => {
    if (phase === 'done') return;
    phase = 'done';
    cleanup();
    if (typeof onDone === 'function') onDone(outcome);
  };
  const cancel = () => {
    if (phase === 'done') return;
    abortReason = abortReason || 'cancelled';
    if (ctl) ctl.abort();
    finish({ status: abortReason, pick: null, profile: null });
  };
  activeFirstRunCancel = cancel;

  const startMeasure = () => {
    if (phase !== 'wait') return;
    if (!force && !isDue()) { finish({ status: 'player-choice', pick: null, profile: null }); return; }
    phase = 'measure';
    adviceBefore = getAdvice();
    ctl = new AbortController();
    timeoutId = setTimer(() => {
      if (phase !== 'measure') return;
      abortReason = isReady() ? 'timeout' : 'interrupted';
      ctl.abort();
    }, ms + timeoutExtraMs);
    Promise.resolve(measure({
      ms,
      signal: ctl.signal,
      restoreOnAbort: () => abortReason !== 'player-choice',
    })).then(async (res) => {
      // #1758: the floor test runs at the chosen preset; the governor stays still meanwhile
      if (res && floorTest && phase !== 'done' && !ctl.signal.aborted) {
        autoMeasuring = true;
        try { await floorTest(ctl.signal); } catch (e) { devWarn('gfxprofile', e); } finally { autoMeasuring = false; }
      }
      if (phase === 'done') return;
      const playerChose = abortReason === 'player-choice' || (!force && getAdvice() !== adviceBefore);
      if (playerChose) { finish({ status: 'player-choice', pick: null, profile: null }); return; }
      if (abortReason === 'interrupted' && !res) { finish({ status: 'interrupted', pick: null, profile: null }); return; }
      let pick = res ? res.pick : null;
      if (!pick) { pick = 'laag'; apply(pick); setAuto(pick); }
      const profile = refine(pick, { deck });
      const appliedProfile = profile && profile !== pick ? !!applyProfile(profile) : false;
      saveAdvice('eerste-start:' + (pick || 'vlot'));
      finish({ status: 'measured', pick, profile: appliedProfile ? profile : null });
    }, () => {
      if (phase === 'done') return;
      if (abortReason === 'player-choice' || abortReason === 'interrupted') {
        finish({ status: abortReason, pick: null, profile: null });
        return;
      }
      apply('laag');
      setAuto('laag');
      saveAdvice('eerste-start:laag');
      finish({ status: 'measured', pick: 'laag', profile: null });
    });
  };

  const tick = () => {
    if (phase === 'done') return;
    if (phase === 'wait') {
      if (!force && !isDue()) { finish({ status: 'player-choice', pick: null, profile: null }); return; }
      if (isReady()) {
        const t = now();
        if (!calmSince) calmSince = t;
        if (t - calmSince >= settleMs) startMeasure();
      } else {
        calmSince = 0;
      }
      return;
    }
    if (phase === 'measure') {
      if (!force && getAdvice() !== adviceBefore) { abortReason = 'player-choice'; ctl.abort(); }
      else if (!isReady()) { abortReason = 'interrupted'; ctl.abort(); }
    }
  };

  pollId = setIntervalFn(tick, pollMs);
  tick();
  return cancel;
}

// --- the governor's memory per GPU and the floor test (#1758, ADR 0095) -----
// The end level of the governor (and the verdict of the floor test) is kept in gde-settings (gfxGov) behind a key of GPU, preset and
// window size, so the next start does not walk down the ladder again with a hitch per step. Pure helpers first, then the runtime.
export const gpuKey = (renderer) => String(renderer || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'onbekend';
export const govMemoryKey = (renderer, preset, width, height) =>
  `${gpuKey(renderer)}|${/^[a-z]+$/.test(preset) ? preset : 'vlot'}|${Math.round((width || 0) / 160) * 160}x${Math.round((height || 0) / 160) * 160}`;
export const encodeGovMemory = (key, state) => `${key}|${encodeGovState(state)}`;
// '' / a bad string / another key: null
export function parseGovMemory(str, key) {
  if (typeof str !== 'string' || !str.startsWith(key + '|')) return null;
  return parseGovState(str.slice(key.length + 1));
}
export const GOV_MEMORY_RE = /^[a-z0-9-]{1,40}\|[a-z]+\|\d+x\d+\|[0-9,]*;c\d+;p(-1|0|1)$/;

// Measures the trimmed pace of real frames at the full scale and at the floor scale (the title screen: a resize hitch does not matter there)
// and returns judgeFloorTest's verdict (null when it could not measure). applyScale(s) sets the drawing buffer's scale; render() draws a
// frame when the caller drives the loop. raf/clock are injectable for the test.
export function measureFloorTest({ ms = 1500, skipMs = 450, render = null, applyScale, signal = null, raf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null), floor = FLOORS.scale } = {}) {
  if (!raf || typeof applyScale !== 'function') return Promise.resolve(null);
  const phase = (scale) => new Promise((resolve) => {
    const times = [];
    let t0 = 0, last = 0;
    try { applyScale(scale); } catch (e) { resolve(null); return; }
    const step = (now) => {
      if (signal && signal.aborted) { resolve(null); return; }
      if (!t0) t0 = now;
      if (last && now - t0 > skipMs) times.push(now - last);
      last = now;
      if (render) { try { render(); } catch (e) { devWarn('gfxprofile', e); } }
      if (now - t0 < ms + skipMs) raf(step); else resolve(times);
    };
    raf(step);
  });
  return (async () => {
    const full = await phase(1);
    const low = full ? await phase(floor) : null;
    try { applyScale(1); } catch (e) { devWarn('gfxprofile', e); }
    if (!full || !low) return null;
    return judgeFloorTest(trimmedPace(full), trimmedPace(low));
  })();
}

// --- first-run advice ----------------------------------------------------

const ADVICE_KEY = KEYS.gfxAdvice;
let sampling = false;
export const isAdvisorSampling = () => sampling;

export function readAdvice() {
  try { return localStorage.getItem(ADVICE_KEY); } catch (e) { return 'x'; }
}
export function writeAdvice(v) {
  try { localStorage.setItem(ADVICE_KEY, v); } catch (e) { /* ignore */ }
}

const CSS = `
#gfx-advice { position: fixed; right: 28px; bottom: 64px; z-index: 31; width: min(400px, calc(100vw - 32px)); box-sizing: border-box;
  background: color-mix(in srgb, var(--ds-c-glas) 94%, transparent); border: 1px solid color-mix(in srgb, var(--ds-c-licht-groen) 45%, transparent); border-radius: 12px; box-shadow: 0 12px 36px color-mix(in srgb, var(--ds-c-ink-inkt) 50%, transparent);
  padding: 16px 20px 18px; color: var(--ds-c-creme); font-family: var(--ds-font-kop); animation: gfx-adv-in 0.35s ease both; } /* ds3-film: scene */
@keyframes gfx-adv-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
#gfx-advice h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; font-size: 26px; font-weight: normal; letter-spacing: 1.5px; color: var(--ds-c-licht-groen); }
#gfx-advice h3 svg { width: 20px; height: 20px; fill: none; stroke: var(--ds-c-licht-groen); stroke-width: 1.8; stroke-linejoin: round; }
#gfx-advice p { margin: 0 0 6px; font: 16px/1.38 var(--ds-font-tekst); letter-spacing: 0.2px; }
#gfx-advice .gfx-what { font-size: 14px; color: color-mix(in srgb, var(--ds-c-creme) 60%, transparent); }
#gfx-advice .gfx-row { display: flex; gap: 8px; margin-top: 14px; }
#gfx-advice button { font: 19px var(--ds-font-kop); letter-spacing: 1.5px; padding: 7px 16px; border-radius: 4px; cursor: pointer;
  background: transparent; color: var(--ds-c-creme); border: 1px solid color-mix(in srgb, var(--ds-c-licht-groen) 60%, transparent); }
#gfx-advice button.primary { background: var(--ds-c-licht-groen); color: var(--ds-c-glas); border-color: var(--ds-c-licht-groen); }
#gfx-advice button:hover { border-color: var(--ds-c-licht-groen); color: var(--ds-c-licht-groen); }
#gfx-advice button:focus-visible { border-color: var(--ds-c-licht-groen); color: var(--ds-c-licht-groen); outline: 2px solid var(--ds-c-creme); outline-offset: 2px; }
#gfx-advice button.primary:hover { background: var(--ds-c-licht-groen); border-color: var(--ds-c-licht-groen); color: var(--ds-c-glas); box-shadow: 0 0 0 2px var(--ds-c-creme); }
#gfx-advice button.primary:focus-visible { background: var(--ds-c-licht-groen); border-color: var(--ds-c-licht-groen); color: var(--ds-c-glas); outline: 2px solid var(--ds-c-creme); outline-offset: 2px; }
`;

let card = null;

function showAdvice(pick) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  card = document.createElement('div');
  card.id = 'gfx-advice';
  card.className = 'gfx-advice';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'gfx-adv-title');
  card.innerHTML = `<h3 id="gfx-adv-title">${GEAR_SVG}Soepeler spelen?</h3>
    <p>Je computer heeft het zwaar met deze stand. Met ${escapeHtml(presetLabel(pick))} loopt Grunn een stuk vloeiender. Je kunt het altijd terugzetten bij Instellingen › Beeld.</p>
    <p class="gfx-what">${escapeHtml(presetLabel(pick))}: ${escapeHtml(describePreset(pick))}</p>
    <div class="gfx-row"><button type="button" class="primary" data-act="apply">Toepassen</button><button type="button" data-act="no">Nee, bedankt</button></div>`;
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'apply') {
      applyPreset(pick);
      writeAdvice('toegepast:' + pick);
      card.innerHTML = `<h3>${GEAR_SVG}Toegepast</h3><p>Beeld staat nu op ${escapeHtml(presetLabel(pick))}. Terugzetten kan altijd bij Instellingen › Beeld.</p>`;
      setTimeout(hideAdvice, 4000);
    } else {
      writeAdvice('nee');
      hideAdvice();
    }
  });
  document.body.appendChild(card);
}

export function hideAdvice() {
  if (card) { card.remove(); card = null; }
}

// From the title screen on (also during the attract intro): a few seconds of
// frame times plus the GPU string. Asks once; never when the player already
// picked graphics settings of their own.
export function startGfxAdvisor(gl) {
  if (!FLAGS.gfxadvies) {
    if (readAdvice() || (FLAGS.noattract || FLAGS.storytest || FLAGS.trailer || FLAGS.benchmark || FLAGS.stil)) return;
    if (currentPreset() !== 'hoog' && !isDefaultGfx()) return;
  }
  const gpu = classifyGpu(readGpu(gl));
  const times = [];
  let last = 0, t0 = 0;
  sampling = true;
  const step = (now) => {
    if (document.hidden) { last = 0; requestAnimationFrame(step); return; }
    if (!t0) t0 = now;
    if (last && now - t0 > 2500) times.push(now - last);
    last = now;
    if (now - t0 < 7000 || times.length < 60) { requestAnimationFrame(step); return; }
    sampling = false;
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];
    const pick = adviseFromSample(gpu.tier, median, currentPreset() || 'hoog');
    window.__gfxAdvice = { gpu, median: +median.toFixed(1), pick };
    if (!pick) { writeAdvice('ok'); return; }
    if (!document.body.classList.contains('game-started')) showAdvice(pick);
  };
  requestAnimationFrame(step);
}

// --- adaptive quality ---------------------------------------------------

// With autoResolution on, sustained slow frames step the view down and a
// long run of good ones steps it back up. Each second is judged by its
// median frame time and median main-thread time, so hitches (streaming, GC,
// a worker burst) never count. The deliberate wait of the frame cap (Zuinige
// modus, #96) is subtracted first (#561): 30 fps on a 60 Hz screen is the cap
// holding the frame back, not a slow GPU. GPU-bound (the frame much longer than the
// main thread's work, for at least two seconds; three on Hoog): render scale,
// down to 60%. CPU-bound: cpuLevel 1-2, fewer facade details and a shadow
// map every other frame (scene3d.js). A step back up that has to be undone
// again soon makes the next step up wait twice as long (15 s up to 2 min).
const DYN_MIN = 0.5;
const SLOW_MS = 27, GOOD_MS = 19;
// cpuLevel 3: no shadow map but one frame in four, the shortest view and detail ring, fewer facade details and a thinner city
const CPU_LEVEL_MAX = 3;
const COOL_MS = 2500, UP_WAIT_MS = 15000, UP_WAIT_MAX = 120000;
// 24-11: laad- en opwarmpieken (shaders, streaming) duwen cpuLevel niet omhoog: de eerste CPU_WARM_MS van het oordelen telt niet
// voor cpuLevel (wel voor de renderschaal), en een stap omhoog vraagt CPU_SLOW_SECONDS trage seconden achter elkaar (was 2)
const CPU_WARM_MS = 45000, CPU_SLOW_SECONDS = 3;
// #1046: de eerste seconden na de spelstart (shaders die nog linken, texture-uploads) zijn geen maat voor de GPU: tijdens de startgrace telt een frame
// langer dan GRACE_HITCH_MS niet mee, zodat de renderschaal en de schaduwkaart niet midden in de opening wisselen.
const GRACE_HITCH_MS = 100;
// 13-12, bewezen stappen: een lagere renderschaal kost beeld, dus hij moet zich terugbetalen. Een reeks stappen omlaag is een
// proef: de frametijd van elke beoordeelde seconde erna (het gemiddelde zonder de traagste tiende) wordt vergeleken met die van
// vlak voor de eerste stap. Wint het beeld PROBE_MIN_GAIN, dan is de reeks bewezen en blijft de schaal staan. Eén stap zegt nog
// niets: met vsync blijft een beeld van 40 ms op 90% schaal (32 ms) in dezelfde emmer. Maar is de schaal PROBE_DEPTH gezakt (de
// helft van de pixels minder) of staat hij op de bodem, en is er PROBE_SECONDS seconden later nog niets gewonnen, dan was de
// videokaart de rem niet: de processor zit net over een vsync-grens (17 tot 21 ms werk op 60 Hz leest als 33 ms met een gat van
// 12 tot 16 ms), of iets buiten het spel remt. De hele reeks gaat terug en de schaal blijft SCALE_LOCK_MS met rust (verdubbelt
// tot SCALE_LOCK_MAX zolang het niet helpt); trage seconden tellen in die tijd voor cpuLevel. Een reeks die blijft hangen (geen
// winst, ook geen volgende stap) gaat na PROBE_STALL seconden terug. Zo eindigt een processor-gebonden machine niet meer op 50%
// resolutie zonder een beeld per seconde te winnen (scripts/qualityladder_test.mjs speelt de machines na).
const PROBE_SECONDS = 3, PROBE_STALL = 9, PROBE_DEPTH = 0.3, PROBE_MIN_GAIN = 0.08, SCALE_LOCK_MS = 60000, SCALE_LOCK_MAX = 600000;
const dyn = { grace: 0, scale: 1, cpuLevel: 0, ms: [], cpu: [], sum: 0, slowGpu: 0, slowCpu: 0, good: 0, cool: 0, upWait: UP_WAIT_MS, upAt: 0, lastUp: -1e9, now: 0, probe: null, scaleLockUntil: 0, scaleLockMs: SCALE_LOCK_MS, lastMeans: [] };
export const dynamicScale = () => dyn.scale;
export const startGrace = (ms) => { dyn.grace = Math.max(0, ms); };
export const cpuLevel = () => dyn.cpuLevel;

// back to full scale (a new run in scripts/gfx_profile_test.mjs)
export function resetDynamic() {
  gov = newGovernor(); setLodBias(1);
  Object.assign(dyn, { grace: 0, scale: 1, cpuLevel: 0, ms: [], cpu: [], sum: 0, slowGpu: 0, slowCpu: 0, good: 0, cool: 0, upWait: UP_WAIT_MS, upAt: 0, lastUp: -1e9, now: 0, probe: null, scaleLockUntil: 0, scaleLockMs: SCALE_LOCK_MS, lastMeans: [] });
}

function median(a) {
  a.sort((x, y) => x - y);
  return a[a.length >> 1];
}
// the mean without the slowest tenth (a sorted array): hitches do not move it, a shift between two vsync buckets does
function trimmedMean(sorted) {
  const n = Math.max(1, Math.floor(sorted.length * 0.9));
  let s = 0;
  for (let i = 0; i < n; i++) s += sorted[i];
  return s / n;
}
export const scaleLocked = () => dyn.now < dyn.scaleLockUntil;

// --- per-frame counter (development and measurement only) ----------------
// ?dev, ?testmenu, ?benchmark or ?perf (or window.__gfxPerfAan = true in a run)
// keep a window of the last 120 frames: the draw calls the renderer made, the
// main-thread CPU time of the frame and what the static batches cost
// (staticbatch3d.js noteBatchWork). window.__gfxPerf holds the latest frame
// and the averages; a player never pays for it.
const PERF_WINDOW = 120;
const PERF_MIN = 30;
let perfWin = null;

export const perfCounterOn = () => !!(FLAGS.dev || FLAGS.testmenu || FLAGS.benchmark || FLAGS.perf
  || (typeof window !== 'undefined' && window.__gfxPerfAan));

function makePerfWindow() {
  return {
    n: 0, i: 0, f: 0, pendMeshes: 0, pendMs: 0,
    ms: new Float32Array(PERF_WINDOW), cpu: new Float32Array(PERF_WINDOW), draws: new Float32Array(PERF_WINDOW),
    batchMeshes: new Float32Array(PERF_WINDOW), batchMs: new Float32Array(PERF_WINDOW),
    out: { frames: 0, draws: 0, cpu: 0, batchMeshes: 0, batchMs: 0, avgDraws: 0, avgCpu: 0, avgBatchMeshes: 0, avgBatchMs: 0 },
  };
}
const perf = () => perfWin || (perfWin = makePerfWindow());

// staticbatch3d.js, once per frame per batcher: the draw slots its merged cells
// and loose batch meshes hold, and the ms the batcher spent (dev/benchmark only)
export function noteBatchWork(meshes, ms) {
  if (!perfCounterOn()) return;
  const w = perf();
  w.pendMeshes += meshes;
  w.pendMs += ms;
}

// the window as plain numbers (scripts/gfx_profile_test.mjs and a run)
export function perfSnapshot() {
  if (!perfWin) return null;
  const w = perfWin, n = w.n;
  return {
    frames: n,
    ms: Array.from(w.ms.subarray(0, n)), cpu: Array.from(w.cpu.subarray(0, n)), draws: Array.from(w.draws.subarray(0, n)),
    batchMeshes: Array.from(w.batchMeshes.subarray(0, n)), batchMs: Array.from(w.batchMs.subarray(0, n)),
    avgDraws: w.out.avgDraws, avgCpu: w.out.avgCpu, avgBatchMeshes: w.out.avgBatchMeshes, avgBatchMs: w.out.avgBatchMs,
  };
}

export function resetPerfCounter() {
  perfWin = null;
  if (hooked) { hooked.renderer.render = hooked.orig; hooked = null; }
  if (typeof window !== 'undefined') delete window.__gfxPerf;
}

// three resets info.render at the start of every render() (info.autoReset, its default) and a
// frame has one scene render plus the post-chain's quads, so the calls of the frame are summed
// here (the same hook scripts/perf/routes.js uses)
let hooked = null;
function hookRenderer() {
  const s = typeof window !== 'undefined' ? window.__scene3d : null;
  if (!s || !s.renderer) return null;
  if (hooked && hooked.renderer === s.renderer) return hooked;
  const renderer = s.renderer, orig = renderer.render;
  const h = hooked = { renderer, orig, calls: 0 };
  renderer.render = function (...args) {
    const out = orig.apply(this, args);
    h.calls += renderer.info.render.calls || 0;
    return out;
  };
  return h;
}

function notePerfFrame(ms, cpuMs) {
  const w = perf();
  const h = hookRenderer();
  const i = w.i;
  w.ms[i] = ms;
  w.cpu[i] = cpuMs;
  w.draws[i] = h ? h.calls : 0;
  if (h) h.calls = 0;
  w.batchMeshes[i] = w.pendMeshes;
  w.batchMs[i] = w.pendMs;
  w.pendMeshes = 0; w.pendMs = 0;
  w.i = (i + 1) % PERF_WINDOW;
  if (w.n < PERF_WINDOW) w.n++;
  const o = w.out;
  o.frames = w.n; o.draws = w.draws[i]; o.cpu = cpuMs; o.batchMeshes = w.batchMeshes[i]; o.batchMs = w.batchMs[i];
  // the averages every 16 frames, so a frame costs only its ring slot
  if (++w.f % 16 === 0 && w.n >= PERF_MIN) {
    let sd = 0, sc = 0, sb = 0, sbm = 0;
    for (let k = 0; k < w.n; k++) { sd += w.draws[k]; sc += w.cpu[k]; sb += w.batchMeshes[k]; sbm += w.batchMs[k]; }
    o.avgDraws = +(sd / w.n).toFixed(1); o.avgCpu = +(sc / w.n).toFixed(2);
    o.avgBatchMeshes = +(sb / w.n).toFixed(1); o.avgBatchMs = +(sbm / w.n).toFixed(3);
  }
  if (typeof window !== 'undefined') window.__gfxPerf = o;
}

// The adaptive quality governor (qualitygovernor.js, #1460, docs/RENDER-STREAMING.md laag 7): per frame instead of per second,
// with its knobs fed into what already listens to the scale and cpuLevel (render scale, shadow level and the shadow pass every
// other frame, facade detail, crowd in simload.js) plus the LOD bias (lodlevels.js) and the shadow distance (shadowDistFactor).
// cpuLevel never reaches 3 here, so the view distance stays at its floor or above (ADR 0079). ?perfoff=regelaar: the old judge.
const newGovernor = () => Object.assign(makeGovernor(), { deferScale: true }); // the render scale only moves at a calm moment (settleQualityScale)
let gov = newGovernor();
let govPaused = false, govOn = true;
// scripts/gfx_profile_test.mjs and qualityladder_test.mjs keep testing the older per-second judge (the same as ?perfoff=regelaar)
export function setGovernorOn(on) { govOn = !!on; }
// main.js: a loading screen or a cutscene is no measure of the load
export function setQualityPaused(on) { govPaused = !!on; }
export const shadowDistFactor = () => gov.knobs.shadowDist;
// the emergency step (shadowStep 2): the shadow map is drawn only every 4th frame
export const bloomOn = () => gov.knobs.bloom > 0 && !!getSettings().bloom; // the last emergency step: no bloom passes (postfx3d.js setBloom)
export const shadowEveryFourth = () => gov.knobs.shadowStep >= 2;
export const qualitySnapshot = () => ({ ...governorSnapshot(gov), regelaar: govOn && !perfOff('regelaar'), aan: !!getSettings().autoResolution, schaal: dyn.scale, cpuLevel: dyn.cpuLevel });
// main.js, at a calm moment (pause, menu, settings, loading screen): the governor's render scale becomes the drawing buffer's. True when it changed.
export function settleQualityScale() {
  if (!govOn || perfOff('regelaar') || !getSettings().autoResolution) return false;
  settleScale(gov);
  rememberGovernor();
  if (dyn.scale === gov.knobs.scale) return false;
  dyn.scale = gov.knobs.scale;
  return true;
}
// the remembered state of the governor (see above): read once the renderer is known, written at a calm moment when it changed
let memCtx = null, memSeeded = false, memSaved = '', memChanges = -1, pendingSim = NaN;
function memoryKey() {
  if (!memCtx) {
    try {
      const sc = typeof window !== 'undefined' ? window.__scene3d : null;
      if (!sc || !sc.renderer) return '';
      memCtx = readGpu(sc.renderer.getContext()).renderer || 'onbekend';
    } catch (e) { memCtx = 'onbekend'; }
  }
  const w = typeof window !== 'undefined' ? window.innerWidth : 0, h = typeof window !== 'undefined' ? window.innerHeight : 0;
  return govMemoryKey(memCtx, currentPreset(), w, h);
}
function seedFromMemory() {
  const key = memoryKey();
  if (!key) return false;
  memSeeded = true;
  const st = parseGovMemory(getSettings().gfxGov, key);
  memSaved = st ? encodeGovMemory(key, st) : '';
  if (!st || !seedGovernor(gov, st)) return false;
  memChanges = gov.changes;
  return true;
}
function rememberGovernor() {
  if (!memSeeded || gov.changes === memChanges) return;
  memChanges = gov.changes;
  const key = memoryKey();
  if (!key) return;
  const str = encodeGovMemory(key, exportGovState(gov));
  if (str !== memSaved && GOV_MEMORY_RE.test(str)) { memSaved = str; setSetting('gfxGov', str); }
}
// The floor test's verdict (the title screen, startscreen.js): pixels that cost nothing take the render scale off the governor's ladder.
// the title screen sets the render scale for the floor test (the caller then calls refreshRenderScale)
export function setFloorScale(sc) { dyn.scale = sc; }
export function applyFloorVerdict(v) {
  if (!v) return null;
  setFloorVerdict(gov, v);
  gov.changes++;
  rememberGovernor();
  return v;
}
// any system that knows how long the simulation part of the frame took reports it here before noteFrame (a frame with a long simulation is no
// measure of the graphics load, qualitygovernor.js)
export function noteSimTime(ms) { pendingSim = ms; }
function governedFrame(ms, cpuMs, simMs = NaN) {
  dyn.now += ms;
  if (dyn.grace > 0) { dyn.grace -= ms; setGovernorPaused(gov, true); return false; }
  setGovernorPaused(gov, govPaused);
  const seeded = !memSeeded && !govPaused && seedFromMemory();
  if (!governorFrame(gov, ms, cpuMs, gpuFrameMs(), simMs) && !seeded) return false;
  const k = gov.knobs;
  dyn.probe = null;
  dyn.cpuLevel = cpuLevelOf(k); // dyn.scale follows at a calm moment (settleQualityScale)
  setLodBias(k.lodBias);
  if (typeof window !== 'undefined') window.__gfxDyn = { scale: dyn.scale, cpuLevel: dyn.cpuLevel, median: +gov.ema.toFixed(1), cpu: +cpuMs.toFixed(1), regelaar: gov.level };
  // the shadow distance and the LOD bias may change while the scale and cpuLevel do not: refresh anyway
  return true;
}

// One rendered in-game frame: interval and main-thread ms. True when
// something changed.
export function noteFrame(ms, cpuMs, simMs = pendingSim) {
  pendingSim = NaN;
  if (perfCounterOn()) notePerfFrame(ms, cpuMs);
  if (autoMeasuring) return false;
  const st = getSettings();
  if (!st.autoResolution || FLAGS.dynvast) { // ?dynvast: beeldtools onder last (beeldregressie, hertest, wereldbugs): geen terugval
    dyn.probe = null;
    if (gov.level) { gov = newGovernor(); setLodBias(1); }
    if (dyn.scale === 1 && dyn.cpuLevel === 0) return false;
    dyn.scale = 1; dyn.cpuLevel = 0;
    return true;
  }
  if (!(ms > 0)) return false;
  // a frame past 250 ms is a hitch (or a hidden window) to the judgement, but a machine that only manages 3 fps must still be seen as slow:
  // it counts as 250 (each second is judged by its median, so single hitches do not move it)
  ms = Math.min(ms, 250); cpuMs = Math.min(cpuMs, 250);
  // Zuinige modus (#96): het bewuste wachten van de frame-cap telt niet als traag beeld (#561).
  const meetMs = frameWorkMs(ms, !!st.zuinig);
  if (govOn && !perfOff('regelaar')) return governedFrame(meetMs, cpuMs, simMs);
  dyn.now += ms;
  if (dyn.grace > 0) { dyn.grace -= ms; if (ms > GRACE_HITCH_MS) return false; }
  if (dyn.cool > 0) { dyn.cool -= ms; return false; }
  dyn.ms.push(meetMs); dyn.cpu.push(cpuMs); dyn.sum += meetMs;
  if (dyn.sum < 1000) return false;
  const med = median(dyn.ms), cpu = median(dyn.cpu);
  const mean = trimmedMean(dyn.ms); // median() sorted it
  dyn.ms = []; dyn.cpu = []; dyn.sum = 0;
  const was = dyn.scale + dyn.cpuLevel * 10;
  // a chain of scale steps under test: has it paid for itself yet?
  if (dyn.probe) {
    const pr = dyn.probe;
    pr.n++;
    const deep = dyn.scale <= pr.from - PROBE_DEPTH + 1e-9 || dyn.scale <= DYN_MIN;
    if ((pr.before - mean) / pr.before >= PROBE_MIN_GAIN) {
      dyn.probe = null;
      dyn.scaleLockMs = SCALE_LOCK_MS; // it helped: the next doubt starts short again
    } else if ((deep && pr.n >= PROBE_SECONDS) || pr.n >= PROBE_STALL) {
      dyn.probe = null;
      dyn.scale = pr.from;
      dyn.scaleLockUntil = dyn.now + dyn.scaleLockMs;
      dyn.scaleLockMs = Math.min(SCALE_LOCK_MAX, dyn.scaleLockMs * 2);
      dyn.slowGpu = dyn.slowCpu = 0; dyn.good = 0;
      dyn.cool = COOL_MS;
      if (typeof window !== 'undefined') window.__gfxDyn = { scale: dyn.scale, cpuLevel: dyn.cpuLevel, median: +med.toFixed(1), cpu: +cpu.toFixed(1), reverted: true };
      return true;
    }
  }
  dyn.lastMeans.push(mean); if (dyn.lastMeans.length > 2) dyn.lastMeans.shift();
  // while the scale is locked (it did not help a moment ago) a slow second is the processor's
  const gpuBound = med - cpu > Math.max(6, med * 0.35) && !scaleLocked();
  const hoog = st.quality === 'hoog';
  if (med > SLOW_MS) {
    dyn.good = 0;
    // far over budget (a weak machine): each such second counts double, so the steps come twice as fast
    const sev = med > SLOW_MS * 2.5 ? 2 : 1;
    if (gpuBound) { dyn.slowGpu += sev; dyn.slowCpu = 0; } else { dyn.slowCpu += sev; dyn.slowGpu = 0; }
    if (dyn.slowGpu >= (hoog ? 3 : 2) && dyn.scale > DYN_MIN) {
      const from = dyn.scale;
      dyn.scale = Math.max(DYN_MIN, dyn.scale - 0.1);
      dyn.slowGpu = 0;
      // ?perfoff=schaalproef: de oude regel (elke stap blijft staan), voor de A/B-meting van scripts/perf/ladder.mjs --regelaar
      if (perfOff('schaalproef')) dyn.probe = null;
      else if (dyn.probe) dyn.probe.n = 0;
      else dyn.probe = { from, before: dyn.lastMeans.reduce((a, b) => a + b, 0) / dyn.lastMeans.length, n: 0 };
    } else if (dyn.slowCpu >= CPU_SLOW_SECONDS && dyn.cpuLevel < CPU_LEVEL_MAX && dyn.now >= CPU_WARM_MS) {
      dyn.cpuLevel++;
      dyn.slowCpu = 0;
    }
  } else {
    dyn.slowGpu = dyn.slowCpu = 0;
    if (med < GOOD_MS && ++dyn.good >= 5 && dyn.now >= dyn.upAt) {
      dyn.good = 0;
      if (dyn.scale < 1) { dyn.scale = Math.min(1, dyn.scale + 0.05); dyn.lastUp = dyn.now; }
      else if (dyn.cpuLevel > 0) dyn.cpuLevel--;
    }
  }
  dyn.scale = Math.round(dyn.scale * 20) / 20;
  const now = dyn.scale + dyn.cpuLevel * 10;
  if (now === was) return false;
  // every step up waits upWait after the last change; undoing a recent step
  // up doubles that wait
  if (now < was) dyn.upWait = dyn.now - dyn.lastUp < 30000 ? Math.min(UP_WAIT_MAX, dyn.upWait * 2) : UP_WAIT_MS;
  dyn.upAt = dyn.now + dyn.upWait;
  dyn.cool = COOL_MS;
  if (typeof window !== 'undefined') window.__gfxDyn = { scale: dyn.scale, cpuLevel: dyn.cpuLevel, median: +med.toFixed(1), cpu: +cpu.toFixed(1) };
  return true;
}

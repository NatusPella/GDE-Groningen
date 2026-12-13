// De radio en de G-Music-machine, uit audio.js gehaald (#519): de zenderstand
// met zijn programma en onderbrekingen, de wachtrij met jingles en nummers, de
// twee noodgrepen voor een dode zender en de per-beeld-afhandeling
// updateGMusic(). Wat dit bestand uit de audiograaf nodig heeft — de muziekbus,
// de gainstand, de stingdemping, de klok en de scenariomuziek — komt via één
// setter, setRadioDeps(), net als bij audio/vehiclevoices.js. Zo importeert dit
// bestand niets terug uit audio.js en blijft de module-cyclus op 0. Verder is
// dit een verplaatsing: dezelfde namen, dezelfde volgorde, dezelfde commentaren.
import { getSettings } from '../settings.js';
import { isThemeActive } from '../theme.js';
import { KEYS } from '../storagekeys.js';
import { MIN_TRACK_S, normalizeTrack, pushHistory, pickJingle, STATION_NAME } from '../musicpick.js';
import { channelById, pushLog } from '../radiochannels.js';
import { pickChannelTrack, createSwitchMix, rampGain, liveStart } from '../radioswitch.js';
import { playTune } from '../sfx/radiotune.js';
import { createMusicWatch } from '../musicwatch.js';
import * as speech from '../speech.js';
import { tickCutMusic, cutMusicActive, cutMusicGain } from '../sfx/cutmusic.js';
import { GMUSIC_VOLUME, musicBusGain } from '../sfx/volume.js';
import { trackTrim, jingleTrim, trackCutDue } from '../radiolevel.js';
import { createGmusicPreloadWindow } from './gmusicpreload.js';

import { devWarn } from '../devwarn.js';
const GMUSIC_MANIFEST_URL = './audio/gmusic/manifest.json';
const GMUSIC_DUCK_VOLUME = 0.5;
const GMUSIC_JINGLES = {
  station_id: './audio/gmusic/jingles/station_id.ogg',
  nummerovergang: './audio/gmusic/jingles/nummerovergang.ogg',
  rij_knipoog: './audio/gmusic/jingles/rij_knipoog.ogg',
  hoge_wanted: './audio/gmusic/jingles/hoge_wanted.ogg',
};
const AMBIENT_JINGLE_KEYS = ['station_id', 'nummerovergang', 'rij_knipoog'];

// De knoppen van de audiograaf in audio.js, neergezet vanuit buildGraph() waar
// de muziekbus, de gainstand en de ctx bestaan. `fix` en `resumeCtx` zijn de
// noodgrepen van de watchdog daarginds: de teller en het logboek blijven daar,
// dus de melding dat de radio iets repareerde komt daar ook vandaan.
let ctx = null;
let musicBus = null;
let musicState = null;
let stingDuckMul = () => 1;
let fix = () => {};
let resumeCtx = () => {};
let scenarioPlaying = () => false;   // speelt er een scenariotrack? (scenarioNow in audio.js)
let updateScenarioMusic = () => null;
let nowSec = () => performance.now() / 1000;

export function setRadioDeps(deps) {
  ({ ctx, musicBus, musicState, stingDuckMul, fix, resumeCtx, scenarioPlaying, updateScenarioMusic, nowSec } = deps);
}

// The radio (radio.js): one station, on or off. Off holds the music like a
// scenario track does. The programme (musicpick.js PROGRAMMES) picks the
// pool and the jingles; a new programme starts with the next record.
// Every `every` records the radio takes a talk break: the record ends, the
// break handler voices its segment and calls done, then the music goes on.
export let radioOn = true;
export let radioProg = { name: '', music: 'gmusic', jingles: true, every: 3 };
let radioBreak = null;
let breakId = 0;
let inBreak = false;
let recordsSinceBreak = 0;
const radioHolds = () => !radioOn;
// F3q: wie de radio zelf aan- of uitzet hoort dat meteen (0,3 tot 0,5 s), niet de trage scènefade van anderhalve seconde
const QUICK_FADE_S = 1.2;
let quickFadeUntil = -1;
export function setRadioOn(on) {
  const was = radioOn;
  radioOn = !!on;
  if (radioOn !== was) quickFadeUntil = nowSec() + QUICK_FADE_S;
  if (radioOn && !was) freshPick = true;
  // off ends a break without the music; back on goes on with the next record
  if (!radioOn) { inBreak = false; breakId++; } else if (!was && gmusicStarted && !gmusicHeld && gmusicCurrentEl && gmusicCurrentEl.ended && !channelStale) advanceGmusicQueue();
}
export function setRadioProgramme(p) {
  radioProg = p;
}
// The chosen channel (radiochannels.js) decides the pool of records. Another channel plays other music at once (29-11): a short
// crossfade to a record from that channel's pool, never the record that just played (radioswitch.js). While the radio is off, held
// by a scenario track or asleep, the switch waits (channelStale) and the first thing that comes back is the new channel, never the old record.
let radioChannelId = 'gmusic';
const gmusicLog = []; // { id, at (minutes) } for a channel's minutes rule; this session only
// F4i: één menger voor alle nummers die weggaan (bij doortikken meer dan één); elk loopt vanaf zijn eigen niveau weg en wordt pas
// gepauzeerd als het stil is (radioswitch.js createSwitchMix), en elke gain gaat met een korte ramp (rampGain) in plaats van per beeld
const switchMix = createSwitchMix();
let channelStale = false;
// a record that opens with dead air (manifest "start", seconds) begins where the music does
// the hand-over at the end of the music (radiolevel.js trackCutDue): the file's silent tail plays on unheard while the next item starts;
// gmusicCut stops the real 'ended' event from handing over a second time
function cutAtMusicEnd(el) {
  if (!el || el !== gmusicCurrentEl || el.gmusicCut || el.paused || el.ended || inBreak || gmusicHeld || gmusicSuspended || !el.gmusicTrack) return;
  if (!trackCutDue(el.gmusicTrack, el.currentTime, el.duration)) return;
  el.gmusicCut = true;
  onGmusicEnded({ target: el });
}
const trackStart = (el) => (el && el.gmusicTrack && el.gmusicTrack.start) || 0;
const setElTrim = (el, v) => { if (el && el.gmusicTrim && Number.isFinite(v)) el.gmusicTrim.gain.value = v; };
// a record that is paused takes its level at once (it is silent; a ramp would let it start at its old level, gemeten in F4i), one that plays ramps
const setElGain = (el, v) => { if (el && el.gmusicGain) rampGain(el.gmusicGain.gain, v, ctx && ctx.currentTime, el.paused ? 0 : undefined); };
const audibleEl = (el) => !!el && !el.paused && !el.ended && !!el.gmusicGain && el.gmusicGain.gain.value > 0.01;
// F4i: waar het nieuwe nummer begint (radioswitch.js liveStart). Een nummer zonder eindtijd in het manifest kent zijn lengte pas als het
// bestand geladen is: dan schuift het daar nog naar het midden, zolang het niet te horen is (anders begon het steeds vooraan).
function seekLive(el) {
  const t = el.gmusicTrack;
  try { el.currentTime = t ? liveStart(t, Math.random, el.duration) : trackStart(el); } catch (e) { /* not seekable yet */ devWarn('radio', e); }
  if (!t || t.end > 0 || (Number.isFinite(el.duration) && el.duration > 0)) return;
  el.addEventListener('loadedmetadata', () => {
    if (el !== gmusicCurrentEl || audibleEl(el)) return;
    try { el.currentTime = liveStart(t, Math.random, el.duration); } catch (e) { devWarn('radio', e); }
  }, { once: true });
}
export function setRadioChannel(id) {
  if (!id || id === radioChannelId) return;
  radioChannelId = id;
  gmusicQueue = [];
  if (!gmusicStarted || !gmusicTracks.length) return;
  channelStale = true;
  applyStaleChannel();
}
// the switch itself, as soon as the radio may play
function applyStaleChannel() {
  if (!channelStale || !gmusicStarted || !radioOn || gmusicHeld || gmusicSuspended || !gmusicTracks.length) return;
  channelStale = false;
  switchChannelNow();
}
// stop every record that is still fading out (the tab goes to the background: no fade needed, the context stops too)
function endSwitchMix() {
  for (const old of silentStop) { if (old !== gmusicCurrentEl) { try { if (!old.paused) old.pause(); } catch (e) { devWarn('radio', e); } } }
  silentStop.clear();
  for (const old of switchMix.leaving()) { if (old !== gmusicCurrentEl) { try { if (!old.paused) old.pause(); } catch (e) { /* al weg */ devWarn('radio', e); } } }
  switchMix.abort();
}
function switchChannelNow() {
  inBreak = false; breakId++;
  recordsSinceBreak = 0;
  const prev = gmusicCurrentEl;
  // F4i: niet het nummer dat speelde en ook geen nummer dat nog wegloopt (dat zou midden in zijn fade verspringen)
  const avoid = [prev, ...switchMix.leaving()].filter((e) => e && e.gmusicTrack).map((e) => e.gmusicTrack.id);
  const el = nextTrackEl(avoid);
  gmusicQueue = [];
  gmusicPendingSince = null;
  const fade = !!prev && prev !== el && !prev.paused && !prev.ended && !!prev.gmusicGain;
  gmusicCurrentEl = el;
  gmusicAnnounceOnPlay = true;
  gmusicRetryAt = 0;
  el.gmusicCut = false;
  // F3q: de nieuwe zender liep al: het nummer begint ergens in het eerste deel, niet steeds bij de intro (radioswitch.js liveStart).
  // Klinkt het nog (een kleine pool gaf een nummer terug dat net wegliep), dan geen sprong: het komt van waar het is weer op.
  const stillOn = audibleEl(el);
  if (!stillOn) seekLive(el);
  if (fade || switchMix.active()) {
    // F3q: een korte afstemzwiep (sfx/radiotune.js) over de wissel, door de muziekbus (volume, dempen en duck gelden)
    if (fade && playTune(ctx, musicBus)) tuneCount++;
    switchMix.begin(nowSec(), fade ? [[prev, prev.gmusicGain.gain.value]] : [], el, stillOn ? el.gmusicGain.gain.value : 0);
    if (stillOn) switchMix.newPlaying(nowSec());
    else {
      setElGain(el, 0);
      // alleen als dit nog het nieuwe nummer is: een 'playing' van een tussenzender telt niet voor de volgende wissel
      el.addEventListener('playing', () => { if (el === gmusicCurrentEl) switchMix.newPlaying(nowSec()); }, { once: true });
    }
  } else {
    setElGain(el, 1);
    if (prev && prev !== el && !prev.paused) prev.pause();
  }
  armGmusicQueue();
  playGmusicCurrent();
}
let tuneCount = 0;
// each frame: what leaves fades out (from its own level), the new record fades in; a record that is silent stops
function tickSwitchMix() {
  const r = switchMix.step(nowSec());
  if (!r) return;
  for (const [el, g] of r.gains) if (el !== gmusicCurrentEl) setElGain(el, g);
  setElGain(gmusicCurrentEl, r.next);
  for (const el of r.stop) if (el !== gmusicCurrentEl) silentStop.add(el);
}
// F4i: pauzeer pas als de gain in de graaf echt stil is. Bij een heel traag beeld (gemeten bij 1 tot 2 beelden per seconde onder last)
// liep de audiograaf achter op de klok van de menger en werd een nummer op 0,1 gepauzeerd; nu wacht het tot de ramp beneden is
const silentStop = new Set();
function tickSilentStop() {
  for (const el of silentStop) {
    if (el === gmusicCurrentEl || el.paused || !el.gmusicGain) { silentStop.delete(el); continue; }
    if (el.gmusicGain.gain.value <= 0.01) { silentStop.delete(el); try { el.pause(); } catch (e) { /* al weg */ devWarn('radio', e); } } else setElGain(el, 0);
  }
}
export function onRadioBreak(fn) {
  radioBreak = fn;
}
// radio.js (radioflow.js): a news bulletin is due, so the record that ends now is followed by a break even if `every` records have not
// passed yet (a bulletin every 4 to 8 minutes, not only on the programme's own break rhythm)
let breakWanted = () => false;
export function setRadioBreakWanted(fn) {
  breakWanted = typeof fn === 'function' ? fn : () => false;
}
export function radioInBreak() {
  return inBreak;
}

// Fire-and-forget: initAudio() stays sync, this just fills in gmusicTracks
// whenever the manifest resolves. An empty or missing manifest leaves it
// empty, which every playback path below treats as "nothing to play".
export async function loadGMusicManifest() {
  try {
    const res = await fetch(GMUSIC_MANIFEST_URL);
    if (!res.ok) return;
    const data = await res.json();
    const tracks = (Array.isArray(data.tracks) ? data.tracks : []).map(normalizeTrack).filter(Boolean);
    gmusicTracks = tracks.map((t) => {
      const el = wireGmusicEl(new Audio('./audio/gmusic/' + t.file));
      // #660: geen preload='auto' meer voor alle 34 nummers (~128 MB); het
      // speelvenster wordt pas gearmd als het aan de beurt is (armGmusicQueue).
      const raw = t.id.replace(/_/g, ' ');
      el.gmusicTitle = GMUSIC_TITLES[t.id] || raw; // keyed by file id, so no file name reads as a title
      if (!t.artist) t.artist = trackArtist(el.gmusicTitle);
      el.gmusicTrack = t;
      setElTrim(el, trackTrim(t));
      return el;
    });
  } catch (e) {
    // no manifest yet / bad JSON / fetch blocked - G-Music just stays silent
  }
}

// Station-style playback: jingle, shuffled track, jingle, track, ... all through
// ONE queue and ONE current element, so two items can never play at once.
// Every event handler ignores events from anything but gmusicCurrentEl, and
// the per-frame safety net in updateGMusic only ever resumes the current
// element - advancing happens exclusively via its 'ended' event.
const GMUSIC_RETRY_MIN = 0.5;
const GMUSIC_RETRY_MAX = 8;
const GMUSIC_PENDING_TIMEOUT = 5;

let gmusicTracks = [];
// what played lately, both pools together (musicpick.js); kept
// between sessions so a new one doesn't open with the record you just heard
const GMUSIC_HISTORY_KEY = KEYS.radioHistory;
const gmusicHistory = loadMusicHistory();
let lastJingleKey = null;
// the in-game hour (world.clock), for the night records
let musicHour = NaN;
let gmusicQueue = [];
let gmusicCurrentEl = null;
let gmusicStarted = false;
let gmusicFadingIn = false;
let gmusicPendingSince = null;
let gmusicSuspended = false;
// G-Music paused (position kept) while a scenario track plays
let gmusicHeld = false;
let gmusicRetryAt = 0;
let gmusicRetryDelay = GMUSIC_RETRY_MIN;
let gmusicAnnounceOnPlay = false;
// Set once a genuine track (not a jingle) is actually playing; updateGMusic
// flushes it into a HUD toast since it runs every frame with `world` in scope.
let pendingTrackAnnounce = null;

// Made-up Grunneger acts for the G-Music playlist; tracks without a named
// act get one picked from their title.
const GMUSIC_ARTISTS = {
  'Onder de Martinitoren': "Lil' Eierbal",
  'Hart van beton': 'MC Moi Moi',
  'Ivoren toren in Helpman': 'De Helpman Hustlers',
  'Staal op staal': 'Sjonnie Kiekdoar & de Ringweg Crew',
  'Vismarktsprint': 'DJ Kapsalon Kees',
  'Trouw aan het blok': 'Paddepoel Posse',
  'Perfectie kent geen grens': 'Young Kruudmoes',
  'De geest van Oosterpark': 'Spookie Stadjer',
  'Goudgeld op de oprit': 'Rijke Riekus',
  'Suikerbuiken in de nacht': 'DJ Suikerbiet',
  "Oosterpark is m'n droom": 'Stadjer Supreme',
  'Staal en suiker': 'Beton Bert & de Bietenbende',
  'Wie stoan nait stil': 'De Nait Soezen Crew',
  'Kleur in de wind': 'Windkracht Wiebke',
  'Geen stoplicht houdt ons tegen': 'Ringweg Drillers',
  'Goud in de nacht': 'Nachtbus Nino',
  'Hatchback op de ring': 'De Uitlaatjes',
  'Zomerse droom in de Stad': 'DJ Dageraad feat. MC Zernike',
  'Trots op mien grond': 'Wierde Wind',
  'Koplampen in de mist': 'Lil Polder',
  'Zunne op de ring': 'Zomerzoet Soezen',
  'Kapsalon Kees en de Vismarkt': 'MC Zoutkorrel',
  'Klompendans bij de sloot': 'Jelle en de Natte Voeten',
  'Rood licht is een mening': 'De Ringweg Drillers',
  'Elfde Verdieping': 'De Fietstunnels',
  'Net te dichtbij': 'Tessa & Tammo',
  'Kroket in de zon': 'DJ Frituurpan',
  'Grunn is nooit klaar': 'Wierde Wind en de Bietenbende',
  'Laagwater om middernacht': 'Wad en Wolk',
  'Zon op de gracht': 'Lil Polder',
  'Brugwachter wacht niet': 'Orgel Oosterhaven',
  'Naar boven, nooit naar beneden': 'De Martinitoren Ensemble',
  'Veenbrand': 'Zware Klei',
  'Vlucht over de Hereweg': 'Stalen Stuur',
  'Ridder zonder benzine': 'Ridder Roelof en de Roestbak',
  'Zwarte bus naar nergens': 'Kleimonster',
  'Bruggen van turf en wind': 'Terpdonder',
  'De horizon trekt zijn jas aan': 'Hemelhoog Hendrik en het Weidse Orkest',
};
// file ids (Oosterpark_is_m_n_droom) can't carry every character of a title, and Dutch titles take a capital only on the first word and on
// names (Taaladvies: 'De avonden', not 'De Avonden'); the Title Case in some file names is an English habit (#AI-tells 23-11).
// 'Elfde Verdieping' stays as it is: that is how Rikus says it in recorded lines.
const GMUSIC_TITLES = {
  'De_Geest_Van_Oosterpark': 'De geest van Oosterpark',
  'Oosterpark_is_m_n_droom': "Oosterpark is m'n droom",
  'Naar_Boven_Nooit_Naar_Beneden': 'Naar boven, nooit naar beneden',
  'Hart_van_Beton': 'Hart van beton',
  'Ivoren_Toren_in_Helpman': 'Ivoren toren in Helpman',
  'Vismarkt_Sprint': 'Vismarktsprint',
  'Kleur_in_de_Wind': 'Kleur in de wind',
  'Goud_in_de_Nacht': 'Goud in de nacht',
  'Hatchback_op_de_Ring': 'Hatchback op de ring',
  'Koplampen_in_de_Mist': 'Koplampen in de mist',
  'Klompendans_bij_de_Sloot': 'Klompendans bij de sloot',
  'Rood_Licht_Is_Een_Mening': 'Rood licht is een mening',
  'Brugwachter_Wacht_Niet': 'Brugwachter wacht niet',
  'Fietsend_door_de_Ochtend': 'Fietsend door de ochtend',
  'Hooge_Lucht': 'Hooge lucht',
  'Kasseien_bij_Middernacht': 'Kasseien bij middernacht',
  'Langs_het_Grunneger_Land': 'Langs het Grunneger land',
  'Op_de_Fietse_noar_Klompenoord': 'Op de fietse noar Klompenoord',
  'Zilverglans_op_het_Asfalt': 'Zilverglans op het asfalt',
  'Zilverweide_Groen': 'Zilverweide groen',
  'Moi_op_de_dijk': 'Moi op de dijk',
  'Windkracht_zeven': 'Windkracht zeven',
  'Slik_en_zonnebril': 'Slik en zonnebril',
  'Zomer_op_het_wad': 'Zomer op het wad',
};
const GMUSIC_SPARE_ARTISTS = ['Oma Trijntje & de Stadjers', 'Grunn Gang', 'Lord Stoepkrijt', 'De Diepenring Boys', 'Tante Tjoedie', 'Big Bommen Berend'];

function trackArtist(title) {
  if (GMUSIC_ARTISTS[title]) return GMUSIC_ARTISTS[title];
  let h = 0;
  for (const c of String(title)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return GMUSIC_SPARE_ARTISTS[h % GMUSIC_SPARE_ARTISTS.length];
}

function wireGmusicEl(el) {
  // #660: pas belasten als dit nummer (of de volgende) aan de beurt is
  el.preload = 'none';
  try {
    // #592: bewaar de node op het element. Een weggegooid element met een node blijft anders via de
    // audiograaf hangen (removeAttribute('src') + load() geven hem niet vrij) en elke revive lekt er een.
    const node = ctx.createMediaElementSource(el);
    // een eigen gain per element: de crossfade bij een zenderwissel draait het oude nummer zacht uit en het nieuwe in
    const g = ctx.createGain();
    // a trim per record or jingle (radiolevel.js): every record lands at the same loudness; set once the element knows what it plays
    const trim = ctx.createGain();
    node.connect(trim);
    trim.connect(g);
    g.connect(musicBus);
    el.gmusicNode = node;
    el.gmusicTrim = trim;
    el.gmusicGain = g;
  } catch (e) { /* geen graaf: dan speelt dit element gewoon zonder node */ }
  el.addEventListener('ended', onGmusicEnded);
  // a stub or silent file is no record: never picked again, and if it is the current one, on to the next
  el.addEventListener('loadedmetadata', () => {
    if (el.gmusicTrack && Number.isFinite(el.duration) && el.duration < MIN_TRACK_S) {
      el.gmusicBad = true;
      if (el === gmusicCurrentEl && !inBreak) advanceGmusicQueue();
    }
  });
  el.addEventListener('playing', onGmusicPlaying);
  return el;
}

// Een element dat we loslaten (dode zender, vervangen jingle) eerst uit de graaf halen (#592).
function discardGmusicEl(el) {
  if (!el || !el.gmusicNode) return;
  try { el.gmusicNode.disconnect(); } catch (e) { /* al los */ devWarn('radio', e); }
  try { if (el.gmusicTrim) el.gmusicTrim.disconnect(); } catch (e) { /* al los */ devWarn('radio', e); }
  el.gmusicTrim = null;
  try { if (el.gmusicGain) el.gmusicGain.disconnect(); } catch (e) { /* al los */ devWarn('radio', e); }
  el.gmusicNode = null;
  el.gmusicGain = null;
}

// one element per jingle, reused: a fresh one per cycle stayed wired to the
// music bus for good and piled up media players over a long session
const jingleEls = {};
function makeJingleEl(key) {
  const old = jingleEls[key];
  if (old && !old.error && old !== gmusicCurrentEl) return old;
  // een dode of vervangen jingle gaat de deur uit: zijn node hoort niet in de graaf te blijven (#592)
  if (old && (old !== gmusicCurrentEl || old.error)) discardGmusicEl(old);
  const el = wireGmusicEl(new Audio(GMUSIC_JINGLES[key]));
  el.gmusicJingleKey = key;
  setElTrim(el, jingleTrim(key));
  jingleEls[key] = el;
  return el;
}

function loadMusicHistory() {
  try {
    const h = JSON.parse(localStorage.getItem(GMUSIC_HISTORY_KEY) || '[]');
    return Array.isArray(h) ? h.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

function randomAmbientJingleEl(chance = 1) {
  const key = pickJingle(AMBIENT_JINGLE_KEYS, lastJingleKey, { chance });
  if (!key) return null;
  lastJingleKey = key;
  return makeJingleEl(key);
}

// the next record from the programme's pool
let freshPick = false; // radio just switched on: new records first (musicpick.js NIEUW)
function nextTrackEl(excludeId = null) {
  const good = gmusicTracks.filter((x) => !x.gmusicBad);
  const tracks = (good.length ? good : gmusicTracks).map((el) => el.gmusicTrack);
  const nowMin = nowSec() / 60;
  // one rule for the pick (radioswitch.js): a channel of its own plays from its own pool (no borrowing; too small a pool falls back
  // to the G-Music programme), its own history, and never the record named in excludeId
  const t = pickChannelTrack({ channelId: radioChannelId, tracks, history: gmusicHistory, log: gmusicLog, nowMin, station: radioProg.music, hour: musicHour, fresh: freshPick, excludeId });
  freshPick = false;
  const el = gmusicTracks.find((x) => x.gmusicTrack === t) || gmusicTracks[0];
  pushLog(gmusicLog, el.gmusicTrack.id, nowMin);
  pushHistory(gmusicHistory, el.gmusicTrack.id);
  try { localStorage.setItem(GMUSIC_HISTORY_KEY, JSON.stringify(gmusicHistory)); } catch (e) { /* private mode */ }
  return el;
}

// a jingle between records most of the time, then the record
function buildGmusicCycle() {
  const j = randomAmbientJingleEl(0.6);
  return j ? [j, nextTrackEl()] : [nextTrackEl()];
}

function onGmusicEnded(e) {
  if (e.target !== gmusicCurrentEl) return;
  // the file's silent tail ends after the hand-over already happened (cutAtMusicEnd): a break is running, don't start another
  if (e.target.gmusicCut && inBreak) return;
  if (!e.target.gmusicJingleKey) recordsSinceBreak++;
  if (radioBreak && radioOn && !gmusicHeld && (recordsSinceBreak >= radioProg.every || breakWanted())) {
    const records = recordsSinceBreak;
    recordsSinceBreak = 0;
    inBreak = true;
    const id = ++breakId;
    radioBreak(() => {
      if (id !== breakId || !inBreak) return;
      inBreak = false;
      advanceGmusicQueue();
    }, records);
    return;
  }
  advanceGmusicQueue();
}

function onGmusicPlaying(e) {
  if (e.target !== gmusicCurrentEl) return;
  gmusicRetryDelay = GMUSIC_RETRY_MIN;
  if (gmusicAnnounceOnPlay) {
    gmusicAnnounceOnPlay = false;
    if (e.target.gmusicTitle) pendingTrackAnnounce = e.target.gmusicTitle;
  }
}

function playGmusicCurrent() {
  const el = gmusicCurrentEl;
  if (!el || el.gmusicPlayInFlight || gmusicSuspended || gmusicHeld) return;
  el.gmusicPlayInFlight = true;
  el.play().then(() => {
    el.gmusicPlayInFlight = false;
  }, () => {
    el.gmusicPlayInFlight = false;
    if (el !== gmusicCurrentEl) return;
    gmusicRetryAt = nowSec() + gmusicRetryDelay;
    gmusicRetryDelay = Math.min(GMUSIC_RETRY_MAX, gmusicRetryDelay * 2);
  });
}

// "Tune in" like a real running station: start mid-way through a random
// track (or occasionally a jingle) with a subtle fade-in.
// #660: alleen het nummer dat speelt en de volgende in de wachtrij bufferen
// #761: en het venster ook weer disarmen; anders blijft een element dat de wachtrij verlaat op
// preload 'auto' staan en staat na ±11 wissels de hele cyclus weer te bufferen (~128 MB).
const gmusicPreload = createGmusicPreloadWindow();
function armGmusicQueue() {
  gmusicPreload.arm([gmusicCurrentEl, ...gmusicQueue]);
}

function startGmusicRandomly() {
  gmusicStarted = true;
  gmusicPendingSince = nowSec();
  gmusicFadingIn = true;
  musicState.gain = 0;
  musicBus.gain.value = 0;

  const startAsJingle = Math.random() < 0.25 && speech.radioMayTalk();
  const el = startAsJingle ? randomAmbientJingleEl() : nextTrackEl();
  gmusicQueue = startAsJingle ? [nextTrackEl()] : buildGmusicCycle();
  gmusicCurrentEl = el;
  gmusicAnnounceOnPlay = true;
  armGmusicQueue();

  const startPlayback = () => {
    if (gmusicPendingSince === null || el !== gmusicCurrentEl) return;
    gmusicPendingSince = null;
    const dur = el.duration;
    el.gmusicCut = false;
    if (isFinite(dur) && dur > 1) el.currentTime = Math.random() * dur * 0.8;
    playGmusicCurrent();
  };
  if (el.readyState >= 1) startPlayback();
  else {
    el.addEventListener('loadedmetadata', startPlayback, { once: true });
    el.addEventListener('error', () => { gmusicPendingSince = null; }, { once: true });
  }
}

function advanceGmusicQueue() {
  if (!gmusicQueue.length) {
    if (!gmusicTracks.length) return;
    gmusicQueue = buildGmusicCycle();
  }
  // the next record of the queue: what was still fading out of a switch goes on fading out, the new one is simply the current one
  switchMix.dropNext();
  const prevEl = gmusicCurrentEl;
  // a jingle never talks over a voice: skip it and go straight on with music
  const noJingle = () => !speech.radioMayTalk() || !radioProg.jingles;
  while (gmusicQueue.length > 1 && gmusicQueue[0].gmusicJingleKey && noJingle()) gmusicQueue.shift();
  if (gmusicQueue[0].gmusicJingleKey && noJingle() && gmusicTracks.length) gmusicQueue = [nextTrackEl()];
  const el = gmusicQueue.shift();
  gmusicCurrentEl = el;
  setElGain(el, 1);
  if (prevEl && prevEl !== el && !prevEl.paused) prevEl.pause();
  el.gmusicCut = false;
  try { el.currentTime = trackStart(el); } catch (e) { /* not seekable yet */ }
  gmusicAnnounceOnPlay = el !== cuedEl; // a story record comes without an announcement (#1606, 32)
  if (el === cuedEl) { cuedEl = null; pushHistory(gmusicHistory, el.gmusicTrack.id); }
  armGmusicQueue();
  playGmusicCurrent();
}

// A story moment asks for one record (storyradio.js; muzieklijst C06 and C28): it comes now, from
// the top, without a jingle or an announcement in front (Rikus plays it "zonder praatje"). Only on
// G-Music or Nachtstreek and with the radio on; off or on another channel it stays the player's radio.
// #1606 (32): asked during a talk block (inBreak), the record waits for the end of the talk instead of being pushed away by the next record
let cuedEl = null;
export function cueGmusicTrack(file) {
  if (!radioOn || !gmusicStarted || gmusicHeld) return false;
  if (radioChannelId !== 'gmusic' && radioChannelId !== 'nachtstreek') return false;
  const el = gmusicTracks.find((x) => x.gmusicTrack && x.gmusicTrack.file === file);
  if (!el || el.gmusicBad) return false;
  if (el === gmusicCurrentEl) return true;
  if (inBreak) { gmusicQueue = [el]; cuedEl = el; return true; }
  gmusicQueue = [el];
  advanceGmusicQueue();
  gmusicAnnounceOnPlay = false;
  pushHistory(gmusicHistory, el.gmusicTrack.id);
  return true;
}

// Queued rather than layered over the running track: it replaces the next
// ambient jingle so music never overlaps.
export function enqueueGmusicJingle(key) {
  if (!gmusicStarted || !speech.radioMayTalk() || !radioOn || !radioProg.jingles) return;
  const next = gmusicQueue[0];
  if (next && next.gmusicJingleKey === key) return;
  const el = makeJingleEl(key);
  if (next && next.gmusicJingleKey) gmusicQueue[0] = el;
  else gmusicQueue.unshift(el);
}

// A music element that failed (network hiccup, decoder gone) is swapped for
// a fresh one on the same file, so the station keeps going.
function reviveGmusicEl(el) {
  discardGmusicEl(el); // #592: eerst de node van het dode element loskoppelen; daarna pas het element loslaten
  const fresh = wireGmusicEl(new Audio(el.src));
  fresh.gmusicTitle = el.gmusicTitle;
  fresh.gmusicJingleKey = el.gmusicJingleKey;
  fresh.gmusicTrack = el.gmusicTrack;
  setElTrim(fresh, el.gmusicTrack ? trackTrim(el.gmusicTrack) : jingleTrim(el.gmusicJingleKey));
  const i = gmusicTracks.indexOf(el);
  if (i >= 0) gmusicTracks[i] = fresh;
  if (el.gmusicJingleKey && jingleEls[el.gmusicJingleKey] === el) jingleEls[el.gmusicJingleKey] = fresh;
  try { el.removeAttribute('src'); el.load(); } catch (e) { /* ignore */ }
  gmusicCurrentEl = fresh;
  gmusicRetryAt = 0;
  advanceGmusicQueue();
}

export function updateGMusic(dt, world) {
  musicHour = world.clock;
  if (!gmusicStarted) {
    // the theme song owns the music until it ends, then G-Music takes over
    if (isThemeActive()) return;
    if (gmusicTracks.length) startGmusicRandomly();
  } else if (gmusicPendingSince !== null) {
    if (nowSec() - gmusicPendingSince > GMUSIC_PENDING_TIMEOUT) gmusicPendingSince = null;
  } else {
    // Resume-only safety net (autoplay block, media-key pause, tab switch);
    // a broken file is skipped, an ended one is left to its 'ended' event.
    const el = gmusicCurrentEl;
    if (el && el.paused && !el.ended && !el.gmusicPlayInFlight && !gmusicSuspended && !gmusicHeld && nowSec() >= gmusicRetryAt) {
      if (el.error) advanceGmusicQueue();
      else playGmusicCurrent();
    }
    cutAtMusicEnd(el);
  }

  // F3q: staat de zenderkaart nog (radiocardui.js), dan komt de titel daarin en volgt er geen losse melding
  if (pendingTrackAnnounce && announceSink) {
    let taken = false;
    try { taken = !!announceSink(pendingTrackAnnounce, trackArtist(pendingTrackAnnounce)); } catch (e) { devWarn('radio.announceSink', e); }
    if (taken) pendingTrackAnnounce = null;
  }
  if (pendingTrackAnnounce) {
    const night = radioProg.music === 'nachtstreek' && (!radioProg.channel || radioProg.channel === 'gmusic' || radioProg.channel === 'nachtstreek');
    // a channel notice (radiovehicle.js: 'channel · DJ' on getting in or switching) that is still up keeps its channel line: only the title and artist arrive
    const np0 = world.nowPlaying;
    const keep = np0 && np0.kind === 'zender' && world.time - np0.at < 12;
    world.nowPlaying = keep
      ? { title: pendingTrackAnnounce, artist: trackArtist(pendingTrackAnnounce), station: np0.station, programme: '', kind: 'zender', channel: np0.channel || radioChannelId, at: world.time }
      : { title: pendingTrackAnnounce, artist: (night ? 'Rikus draait: ' : '') + trackArtist(pendingTrackAnnounce), station: radioProg.stationName || STATION_NAME, programme: radioProg.name, at: world.time };
    pendingTrackAnnounce = null;
  }

  tickCutMusic(dt); // de cutscenemix (sfx/cutmix.js): onder een stem 16 dB omlaag, in een dialoogscène 'uit'
  const scene = updateScenarioMusic(dt, world) || radioHolds();

  // Only spoken lines (the speech.js channel) dip the music, gently;
  // vehicles, sirens and stings never touch it. A scenario track fades
  // G-Music out and pauses it; it resumes where it was afterwards.
  const duck = cutMusicActive() ? 0 : speech.musicDuck(); // in een cutscene stuurt de cutscenemix, niet de gespreksdemping erbij
  const ducked = duck > 0;
  const targetGain = scene ? 0 : GMUSIC_VOLUME + (GMUSIC_DUCK_VOLUME - GMUSIC_VOLUME) * duck;
  const quick = nowSec() < quickFadeUntil && !scenarioPlaying();
  const lerpRate = quick ? dt * 6 : scene ? dt * 1.8 : gmusicFadingIn || gmusicHeld ? dt * 0.8 : dt * (ducked ? 1.5 : 0.8);
  musicState.gain += (targetGain - musicState.gain) * Math.min(1, lerpRate);
  if (!Number.isFinite(musicState.gain)) musicState.gain = targetGain;
  // F4i: met een ramp, niet per beeld een stap (bij 15 beelden per seconde, gemeten, is een stap bij Shift+N tot 0,3 groot)
  rampGain(musicBus.gain, musicBusGain(getSettings(), musicState.gain) * stingDuckMul(dt) * cutMusicGain(), ctx && ctx.currentTime);
  if (gmusicFadingIn && Math.abs(targetGain - musicState.gain) < 0.02) gmusicFadingIn = false;
  if (scene && !gmusicHeld && musicState.gain < 0.02) {
    gmusicHeld = true;
    if (gmusicCurrentEl && !gmusicCurrentEl.paused) gmusicCurrentEl.pause();
  } else if (!scene && gmusicHeld) {
    gmusicHeld = false;
    gmusicRetryAt = 0;
    // another channel was picked while it was held: the new channel starts, not the old record
    if (channelStale) applyStaleChannel();
    // switched off between two records (or in a break): on with the next one
    else if (gmusicCurrentEl && gmusicCurrentEl.ended) { if (!inBreak) advanceGmusicQueue(); } else playGmusicCurrent();
  }
  applyStaleChannel();
  tickSwitchMix();
  tickSilentStop();
}

// De tab gaat naar de achtergrond of komt terug (visibilitychange in audio.js):
// de zender zwijgt en gaat mee met de ctx, en pakt daarna de wachtrij weer op.
export function radioSleep() {
  gmusicSuspended = true;
  endSwitchMix();
  if (gmusicCurrentEl && !gmusicCurrentEl.paused) gmusicCurrentEl.pause();
}
export function radioWake() {
  gmusicSuspended = false;
  gmusicRetryAt = 0;
}

// Een echte handeling van de speler (unlockAudio in audio.js): alles wat de
// browser liet vallen mag weer starten, ook het nummer dat al klaarstond.
export function radioUnlock() {
  gmusicSuspended = false;
  const el = gmusicCurrentEl;
  if (el && el.paused && !el.ended && gmusicPendingSince === null && !gmusicHeld) playGmusicCurrent();
}

// Het G-Music-deel van de watchdog in audio.js: een vastgelopen zender, een
// dode media-element of een teken dat stilviel wordt hier hersteld. De melding
// gaat via fix() terug naar de teller en het logboek daarginds.
const musicWatch = createMusicWatch();
export function radioCtxStalled() {
  if (gmusicSuspended) gmusicSuspended = false;
}
export function radioWasSuspended() {
  if (!gmusicSuspended) return false;
  gmusicSuspended = false;
  gmusicRetryAt = 0;
  return true;
}
export function watchRadio(now) {
  if (gmusicHeld && !scenarioPlaying() && !radioHolds()) { gmusicHeld = false; gmusicRetryAt = 0; playGmusicCurrent(); fix('gmusic-held'); }
  const el = gmusicCurrentEl;
  if (el && el.error && gmusicPendingSince === null) { reviveGmusicEl(el); fix('gmusic-dead'); }
  // silence while the radio should play: nudge, then the next record
  const mw = musicWatch.step(now, {
    active: gmusicStarted && radioOn && !gmusicHeld && !gmusicSuspended && gmusicPendingSince === null && !document.hidden && gmusicTracks.length > 0,
    hasEl: !!gmusicCurrentEl, ended: !!(gmusicCurrentEl && gmusicCurrentEl.ended),
    currentTime: gmusicCurrentEl ? gmusicCurrentEl.currentTime : 0, inBreak,
  });
  if (mw === 'resume') {
    if (gmusicCurrentEl) gmusicCurrentEl.gmusicPlayInFlight = false;
    gmusicRetryAt = 0; resumeCtx('musicwatch'); playGmusicCurrent(); fix('music-resume');
  } else if (mw === 'advance') {
    gmusicRetryAt = 0; resumeCtx('musicwatch'); advanceGmusicQueue(); fix('music-advance');
  } else if (mw === 'endBreak') {
    inBreak = false; breakId++; advanceGmusicQueue(); fix('music-break');
  }
}

// De testhaak window.__audio.poke() van audio.js: één ding expres kapotmaken,
// de watchdog moet het repareren. Alleen de twee radiostanden wonen hier.
export function radioPoke(what) {
  if (what === 'held') { gmusicHeld = true; return true; }
  if (what === 'gmusic') { gmusicSuspended = true; return true; }
  return false;
}

// Voor audioState() in audio.js: dezelfde velden als altijd, alleen van hier.
export function radioState() {
  return {
    started: gmusicStarted, held: gmusicHeld, suspended: gmusicSuspended, pending: gmusicPendingSince !== null,
    current: gmusicCurrentEl ? (gmusicCurrentEl.gmusicTitle || gmusicCurrentEl.gmusicJingleKey || '?') : null,
    paused: gmusicCurrentEl ? gmusicCurrentEl.paused : null, error: !!(gmusicCurrentEl && gmusicCurrentEl.error),
    tracks: gmusicTracks.length, queue: gmusicQueue.length, history: gmusicHistory.slice(-8), tunes: tuneCount,
  };
}

// De fietsen met een speakertje (bikeSpeakers in audio.js) lenen dezelfde
// nummers: alleen lezen, de wachtrij blijft hier.
export function radioTrackEls() {
  return gmusicTracks;
}
// The record that plays now (not a jingle), for the channel notice: { title, artist } or null.
export function radioNowTrack() {
  const el = gmusicCurrentEl;
  if (!radioOn || !el || !el.gmusicTitle || el.paused || el.ended) return null;
  return { title: el.gmusicTitle, artist: trackArtist(el.gmusicTitle) };
}
export function radioCurrentTrackEl() {
  return gmusicCurrentEl;
}
// F3q: radio.js zet hier de zenderkaart neer; (title, artist) => true als de kaart de titel opnam (dan geen losse radiomelding)
let announceSink = null;
export function setRadioAnnounceSink(fn) { announceSink = typeof fn === 'function' ? fn : null; }

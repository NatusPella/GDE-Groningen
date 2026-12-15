// The radio: eight channels (radiochannels.js; G-Music first, Ruisradio is the
// secret one) for the whole game, the same on foot (Tammo's earbuds) and in any
// vehicle. A tap on N is the next channel (and
// turns a radio that is off back on), holding N opens the channel wheel,
// Shift+N (or Instellingen > Geluid, or Radio aan of uit in the controller's
// actions wheel) turns it on or off; that is kept in the save. Every own
// change shows the zenderkaart at once (radiocard.js, kwaliteitsronde 0.70 F3q).
// The station runs a programme per part of the game day (musicpick.js
// PROGRAMMES): Proat in de ochtend, De hits, Avondproat and from 22:00
// Nachtstreek (Rikus's calmer pool through an old radio). audio.js plays the
// records and every few records hands this module a talk break: Geesje's
// Radio Proat bits, the Kiekdoar news, the traffic, the weather, the cows,
// Rikus, all recordings the game already has. The talk goes through the
// speech channel's 'radio' class, so any other voice (a "Bel Rikus" call,
// banter, a card line) cuts it off. `window.__radio` debug.
import { setRadioOn, setRadioProgramme, setRadioChannel, radioTrackList, radioNowTrack, onRadioBreak, radioInBreak, setRadioBreakWanted, playLineVoice, playRadioJingle, playTextMumble } from './audio.js';
import { devWarn } from './devwarn.js';
import { lineVoiceFor, NARRATOR } from './linevoice.js';
import { smsVoiceFor, SMS_SAY } from './smsvoice.js';
import { NACHTSTREEK, KROLBRUG_FAULTS, COW_FEED, PLANTSOEN_NEWS, EVENT_DAYS } from './flavourlines.js';
import { RADIO_HOST, RADIO_GRUNN, KERMIS_NEWS } from './funlines.js';
import { STATION_NAME, normalizeRadio } from './musicpick.js';
import { channelById, channelStatus, listChannels, openChannels, nextChannel, validChannel, programmeFor, isUnlocked, DEFAULT_CHANNEL } from './radiochannels.js';
import { outsideState, enterVehicleKeep, exitVehicleKeep, radioNotice, hudName } from './radiovehicle.js';
import { radioDialPages, radioDialRow, radioDialResult, createNKey, radioPassenger, PASSENGER_TEXT } from './radiocontrol.js';
import { openRadialPages, setRadialAction, radialRelease, onRadialChange } from './actionradial.js';
import { cardModel, createSettle, tapAction, wheelSlowStep, IDENT_SETTLE_S, SHARE_SETTLE_S } from './radiocard.js';
import { showRadioCard, hideRadioCard, radioCardUp, radioCardTrack, updateRadioCard } from './radiocardui.js';
import { setRadioAnnounceSink } from './audio/radio.js';
import { hoofdspeler } from './spelersregister.js';
import { getSettings, setSetting } from './settings.js';
import { talkActive } from './storytalk.js';
import { playerBusy } from './busy.js';
import { radioMayTalk } from './speech.js';
import { createAdState, noteBreak } from './radioads.js';
import { showRadioSub, hideRadioSub } from './radiosub.js';
import { kiesVers, kiesAankondiging, leesPraatStaat, schrijfPraatStaat } from './radiopraat.js';
import { KEYS } from './storagekeys.js';
import { createManifestStore } from './radiomanifest.js';
import { createFlow, noteRecords, planBreak, planSpot, speakSeconds, newsDueNow, noteDynamicNews } from './radioflow.js';
import { getStadSave } from './citystate.js';
import { setStadionRadio, footballContext } from './footballmusic.js';
import { createStadionAuto } from './footballradio.js';
import { isPauseMenuOpen, getPauseMenuTab } from './pausestate.js';
import { onReset } from './lifecycle.js';

// the recorded Kiekdoar headlines in audio/nieuws (text from its tts.json)
const NEWS_CLIPS = [
  ['mission_up', 'Mysterieuze klusjesman weer aan het werk in Groningen.'],
  ['wanted_up_1', 'Onrust in Grunn, politie massaal op pad.'],
  ['wanted_up_2', 'Gierende sirenes in het centrum, politie zit iemand op de hielen.'],
  ['kill_up', 'Opnieuw onrust in de straten, politie tast in het duister.'],
  ['wrecked_up_1', 'Auto afgeschreven in het centrum, buurtbewoners verbijsterd.'],
  ['wrecked_up_2', 'Wéér een auto afgeschreven in Groningen, garages wrijven in hun handen.'],
];
const STORM_CLIP = ['weather_storm_start', 'Code rood, storm raast over Grunn.'];
// a break never holds the music longer than this
const BREAK_MAX = 40;

let world = null;
let on = true;
// what audio.js plays: alleen wat de speler zelf aanzet. Een minigame of de
// helirun zet de radio niet meer zelf aan (#502), dus dit volgt `on`.
let playing = true;
let channelId = DEFAULT_CHANNEL;
let prog = programmeFor(channelById(channelId), 12);
// the player's secrets (geheimen.js, in the save): main.js sets the source, so this module does not import the whole achievement layer
let foundSource = () => new Set();
let channelCheckAt = 0;
const R = { queue: [], nextAt: 0, rot: {}, recent: [], played: 0, done: null, breakUntil: 0, kind: 'praatje' };
// the adverts (radioads.js, #409): when the last block ran, how many breaks ago, which ones were heard
const ADS = createAdState();
// the news bulletins and the adverts for the world's own companies (radioflow.js, 29-11); the radio is local per player
const FLOW = createFlow();
let subOn = false;
// tot wanneer de ondertitel van een opgenomen regel mag blijven staan (world.time, geen klok-timer:
// een menu pauzeert de wereld en dan hoort de regel ook te blijven)
let subUntil = 0;

// a line that did not just go out when the pool has another one; the rotation, the recent lines and the played adverts
// are kept between sessions (radiopraat.js, #985), like the music history
const fresh = (a) => kiesVers(a, R.recent);
// een aankondiging met één opgenomen regel (verkeer, koeien, Rikus) komt om de andere keer: [] of [host(regel)] (radiopraat.js kiesAankondiging)
const LAATSTE_AANKONDIGING = {};
function aankondiging(soort, pool) {
  const t = kiesAankondiging(pool, soort, LAATSTE_AANKONDIGING, R.recent);
  return t ? [host(t)] : [];
}
function loadTalkState() {
  try {
    const st = leesPraatStaat(localStorage.getItem(KEYS.radioTalk));
    R.rot = st.rot; R.recent = st.recent; ADS.history = st.ads.history; ADS.blocks = st.ads.blocks;
  } catch (e) { /* no storage */ }
}
function saveTalkState() {
  try { localStorage.setItem(KEYS.radioTalk, schrijfPraatStaat({ rot: R.rot, recent: R.recent, ads: ADS })); } catch (e) { /* private mode */ }
}

export function radioIsOn() {
  return on;
}

// Nieuws over wat de speler net deed (G44, #1499): livingworld.js meldt het, het volgende bulletin (op elke zender) noemt het eerst.
// Ook met de radio uit wordt het onthouden: wie hem aanzet, hoort het nog zolang het vers is (radioflow.js DYNAMIC_KEEP_S).
export function queueRadioNews(item) {
  if (!world) return false;
  return noteDynamicNews(FLOW, item, Number(world.time) || 0);
}

export function setRadioFound(fn) {
  foundSource = typeof fn === 'function' ? fn : () => new Set();
}

// --- the channels (radiochannels.js, ADR 0046) ---------------------------------------------------------------------
const channelCtx = () => ({ found: foundSource() });
// The channel list comes from the manifest data: the live audio elements when they exist, else the manifest this module read itself
// (#1432: in the menu before initAudio the elements are not there and every channel read 'Binnenkort').
const manifestStore = createManifestStore({ fetchFn: typeof fetch === 'function' ? (u) => fetch(u) : null });
const liveTracks = () => radioTrackList().map((el) => el.gmusicTrack).filter(Boolean);
export const manifestTracks = () => {
  const live = liveTracks();
  if (live.length) return live;
  manifestStore.ensure();
  return manifestStore.tracks();
};
// the menu redraws its list when the manifest arrives after it opened
export const onChannelManifest = (fn) => manifestStore.onReady(fn);
// the list for the menu: open and 'soon' channels, never a secret one that has not been found
export function channelList() {
  return listChannels(manifestTracks(), channelCtx()).map((z) => ({ ...z, frequency: (channelById(z.id) || {}).frequency || '', active: z.id === channelId }));
}
export const currentChannel = () => channelId;
const openChannelIds = () => openChannels(manifestTracks(), channelCtx());

// stored: { id, announced }: the chosen channel and the secret channels whose message has already been shown (this device)
let announced = [];
let wanted = DEFAULT_CHANNEL; // what was stored; the save is sometimes not loaded yet at start-up, so this is applied later after all
function saveChannel() {
  try { localStorage.setItem(KEYS.radioChannel, JSON.stringify({ id: channelId, announced })); } catch (e) { /* private mode */ }
}
function loadChannel() {
  try {
    const d = JSON.parse(localStorage.getItem(KEYS.radioChannel) || 'null');
    if (d && typeof d.id === 'string') { announced = Array.isArray(d.announced) ? d.announced.filter((x) => typeof x === 'string') : []; return d.id; }
  } catch (e) { /* broken value: G-Music */ }
  return DEFAULT_CHANNEL;
}

// The name a DJ's recordings are filed under: Geesje is the Radio Proat host (her older recordings), the rest go by their own name.
const djSpeaker = (z) => (z.dj === 'Geesje' ? RADIO_HOST : z.dj);

// The channel's DJ introduces himself with a short ident (#1650): the recording when the voice bank has one (same speaker and text),
// else the subtitle and the soft mumble voice, as before. A recording that cannot play now (the speech channel is taken) falls back to the mumble too.
function announceChannel(z) {
  if (!world || !z || !radioMayTalk()) return;
  subOn = true;
  showRadioSub(z.dj, z.ident);
  const v = lineVoiceFor(djSpeaker(z), z.ident);
  if (v && playLineVoice(v.src, v.dur, 'radio')) { subUntil = world.time + Math.max(4, v.dur + 0.4); return; }
  subUntil = world.time + 4;
  playTextMumble('R', z.ident, 3);
}

// Pick a channel (menu, Shift+N). Only an open channel; a hidden or 'soon' channel does nothing. Picking a channel turns the radio on:
// whoever picks a channel wants to hear it. In a vehicle the choice is remembered for that kind of vehicle (radiovehicle.js, #988) and
// is not the world choice; `auto` is the radio switching by itself on getting in or out: nothing is remembered or saved then, and the
// radio stays off if it was off.
export function selectChannel(id, { announce: show = true, auto = false, groep = false } = {}) {
  if (!openChannelIds().includes(id)) return false;
  // Samen spelen: de bestuurder kiest, een passagier volgt (radiocontrol.js radioPassenger)
  if (!auto && !groep && isPassenger()) { if (world && world.addMessage) world.addMessage(PASSENGER_TEXT, 3); return false; } // F4j: de zender van de bestuurder (groep) volgt de meerijder wel
  const z = channelById(id);
  const was = channelId;
  channelId = id;
  if (!auto && !groep) { // de zender van het voertuig (Samen spelen) en de automatische wissel overschrijven je eigen keuze niet
    if (!inOthersVehicle()) { wanted = id; saveChannel(); } // #1518: één eigen keuze per speler, ook in een voertuig // F4j: aan het stuur van de auto van de gastheer is het de zender van dat voertuig, niet je wereldradio
  }
  if (!on && !auto && !groep) setRadio(true, { announce: false });
  if (was !== id) {
    R.done = null; R.queue = []; hideSub();
    // first the channel's programme (its pool), then the channel: the switch picks its record from the new programme, not the old one
    if (world) { prog = programmeFor(z, world.clock); setRadioProgramme(prog); }
    setRadioChannel(id);
    hudRadio.at = world ? world.time : 0;
    // F3q: de eigen keuze krijgt meteen de zenderkaart; de DJ-ident komt pas als de speler op de zender blijft (geen ident per tik).
    // In een menu (de wereld staat stil) blijft het de gewone radiomelding, die komt als het menu dicht is.
    if (show && world && !world.paused && !auto && !groep) { presentChannel('speler'); identSettle.note(id, world.time); }
    else if (show) { if (world) channelNotice(world, z, true); announceChannel(z); }
  }
  // Samen spelen: de keuze gaat pas over het net als de bestuurder stopt met doortikken (radiocard.js SHARE_SETTLE_S, ruim boven de
  // rate limit van radiogroup.js), zodat de meerijders altijd op de zender eindigen waar hij op bleef staan
  if (!groep && groupHook.deel) shareSettle.note(id, world ? world.time : 0);
  return true;
}

// --- the zenderkaart (radiocard.js, radiocardui.js; F3q) ---------------------------------------------------------------------------
const identSettle = createSettle(IDENT_SETTLE_S);
const shareSettle = createSettle(SHARE_SETTLE_S);
let cardSource = 'speler';
function presentChannel(source = 'speler', w = world) {
  if (!w || w.paused) return false;
  cardSource = source;
  return showRadioCard(cardModel({ channelId, on, now: radioNowInfo(), source, list: channelList() }));
}
// the record of the new channel started: its title goes into the card that is still up (audio/radio.js asks before it makes a notice)
setRadioAnnounceSink((title, artist) => on && radioCardUp() && radioCardTrack(cardModel({ channelId, on, now: { kind: 'muziek', title, artist }, source: cardSource, list: channelList() })));
// the wheel is open (actionradial.js): the game slows down behind it (radiocard.js wheelSlowStep), the card makes room
let wheelOpen = false;
onRadialChange((m) => { wheelOpen = !!(m && m.open && m.layout === 'wiel'); if (wheelOpen) hideRadioCard('wiel'); });

// --- the radio in a vehicle (radiovehicle.js, #988) ---------------------------------------------------------------------
// Getting in switches to the channel that fits the vehicle (or the one the player picked for that kind); getting out brings the world
// radio back (`wanted`, the last choice in the world). Samen spelen: the radio is local; in a shared vehicle the driver's channel is the
// vehicle's and a passenger follows (radiochannels.js channelForPlayer with the vehicle start); the message to the passengers is not built.
let vehState = outsideState();
let vehSeen = null;
// what the HUD chip beside the speedometer shows (hud_panel.js): the short channel name and when it last changed
const hudRadio = { name: '', at: 0, icon: 'muziek' };
// The notice: 'channel · DJ' with the playing title and artist under it when known (a channel that just started has no title yet:
// the record that follows replaces this card and keeps the channel line, audio/radio.js).
function channelNotice(w, z, fresh) {
  if (!on || !z) return;
  w.nowPlaying = { ...radioNotice(z, fresh ? null : radioNowTrack()), at: w.time };
}
export function updateRadioVehicle(w) {
  const p = hoofdspeler(w);
  const v = (p && p.inVehicle) || null;
  w.radioHud = vehState.kind || v ? hudRadio : null;
  const name = on && vehState.kind ? hudName(channelById(channelId)) : '';
  if (hudRadio.name !== name) hudRadio.name = name;
  const face = on && vehState.kind ? (channelById(channelId) || {}).face : null;
  hudRadio.icon = (face && face.icon) || 'muziek'; // the channel's own face (radiochannels.js), else the note
  hudRadio.channel = on && vehState.kind ? channelId : null; // F3q: the channel's emblem in the chip (channelemblems.js)
  if (v === vehSeen) return;
  const open = openChannelIds();
  if (!open.length) return; // the records are not loaded yet: try again next frame
  if (vehSeen && vehState.kind) {
    const r = exitVehicleKeep(vehState, wanted, open); // #1518: de zender blijft, behalve na een zender die het verhaal oplegde
    vehState = r.state;
    const switched = !!r.channel && r.channel !== channelId;
    if (switched) selectChannel(r.channel, { announce: false, auto: true });
    channelNotice(w, channelById(channelId), switched);
  }
  if (v) {
    const r = enterVehicleKeep(vehState, v, open); // #1518: de zender blijft bij instappen
    vehState = r.state;
    const switched = !!r.channel && r.channel !== channelId;
    if (switched) selectChannel(r.channel, { announce: false, auto: true });
    hudRadio.at = w.time;
    channelNotice(w, channelById(channelId), switched);
  }
  vehSeen = v;
}

// Samen spelen (radiogroup.js): in een gedeeld voertuig kiest de bestuurder en volgt een passagier hem; coopnet.js levert de bron
// (welke zender hoort nu bij dit voertuig, of null) en de haak om je eigen keuze te delen (bestuurder) of te stemmen (passagier).
const groupHook = { bron: null, deel: null };
export function setRadioGroup(h) { groupHook.bron = h && typeof h.bron === 'function' ? h.bron : null; groupHook.deel = h && typeof h.deel === 'function' ? h.deel : null; }
let groupActive = false, groupAt = 0;
// F4j: een gast zit in een voertuig van de gastheer (zijn eigen lichaam heeft dan geen inVehicle: de host rijdt het)
const inOthersVehicle = () => !!(world && world.coopRole === 'client' && world.coopInVoertuig);
const inSharedVehicle = (w) => { const p = hoofdspeler(w); return !!(p && p.inVehicle) || !!w.coopInVoertuig; };
function checkGroupChannel(w) {
  if (!groupHook.bron || (w.time < groupAt && !w.radioGroepNu)) return; // radioGroepNu: de keuze van de bestuurder kwam net binnen (het net zet het, F4j)
  w.radioGroepNu = false;
  groupAt = w.time + 1;
  const open = openChannelIds();
  const g = groupHook.bron(open);
  if (g && open.includes(g)) {
    // F3q: een meerijder ziet de zenderkaart als de bestuurder een andere zender kiest
    if (g !== channelId && on) { groupActive = true; selectChannel(g, { announce: false, groep: true }); presentChannel('bestuurder'); }
  } else if (groupActive) {
    groupActive = false;
    // F4j: wie het stuur overneemt, houdt de zender van het voertuig (die draait al: "het voertuig houdt zijn zender") en deelt hem met
    // wie meerijdt; zonder dit sprong de nieuwe bestuurder naar zijn wereldradio en hoorden de meerijders nog de vorige keuze
    if (inSharedVehicle(w)) { if (groupHook.deel && !isPassenger()) shareSettle.note(channelId, w.time); return; } // alleen de bestuurder deelt; een meerijder die deelde, stemde (en volgde daarna niet meer)
    const eigen = validChannel(wanted, open);
    if (eigen !== channelId) selectChannel(eigen, { announce: false, groep: true });
  }
}
export function stepChannel(dir = 1) {
  return selectChannel(nextChannel(channelId, openChannelIds(), dir));
}

// --- the channel wheel (radiocontrol.js, #988): N held, or 'Zenders kiezen' in the controller's actions wheel ---------------------------
// A real radio wheel (radiowiel.js, 30-11): a circle with a segment per channel you can pick (icon, name, frequency), the current one marked,
// the picked one and what plays now in the middle, and Uit. Secret channels that are not found and channels that are not open are not listed.
// The game keeps running (no pause): the vehicle rolls on. Local per player: nothing goes over the net.
// F4j: een gast in het voertuig van de gastheer heeft zelf geen inVehicle (de gastheer rijdt het); coopInVoertuig zegt dat hij erin zit
const isPassenger = () => { const p = world && hoofdspeler(world); return radioPassenger(world, (p && p.inVehicle) || !!(world && world.coopInVoertuig)); };
// What plays now, for the middle of the wheel: { kind: 'uit' | 'praatje' | 'reclame' | 'muziek' | 'stil', title, artist } (radiowiel.js nowLabel).
export function radioNowInfo() {
  if (!on) return { kind: 'uit' };
  if (R.done) return { kind: R.kind };
  const t = radioNowTrack();
  return t ? { kind: 'muziek', title: t.title, artist: t.artist } : { kind: 'stil' };
}
// radiowielhint.js hears that the wheel was opened (the hint is gone after the first time)
let wheelHook = null;
export function setRadioWheelHook(fn) { wheelHook = typeof fn === 'function' ? fn : null; }
// the wheel opened by holding N is confirmed by letting go (radiowiel.js releaseDecision), like in GTA
let wheelByKey = false;
export function openRadioWheel({ byKey = false } = {}) {
  if (!world) return false;
  if (isPassenger()) { if (world.addMessage) world.addMessage(PASSENGER_TEXT, 3); return false; }
  const pages = radioDialPages(channelList(), { currentId: channelId, on });
  const opened = openRadialPages('radio', pages, { sel: radioDialRow(pages), now: radioNowInfo, runner: (it) => {
    const r = radioDialResult(it);
    if (!r) return;
    if (r.type === 'uit') { setRadio(false, { announce: false }); identSettle.cancel(); presentChannel('speler'); }
    else if (selectChannel(r.channel) && !radioCardUp()) presentChannel('speler'); // dezelfde zender bij een uitgezette radio: aan, met kaart
  } });
  wheelByKey = !!opened && byKey;
  if (opened && wheelHook) { try { wheelHook(); } catch (e) { devWarn('radio.wheelHook', e); } } // the hint is an extra
  return opened;
}
setRadialAction('radiowiel', () => openRadioWheel());
export const channelStatuses = () => channelStatus(manifestTracks(), channelCtx());

// A newly found secret channel: one message per device. The stored choice also comes back here once the save has its secrets
// (at start-up they are sometimes not there yet); a channel that is no longer open (another game loaded) becomes G-Music.
function checkNewChannels(w) {
  if (w.time < channelCheckAt) return;
  channelCheckAt = w.time + 1.5;
  if (!manifestTracks().length) return;
  const open = openChannelIds();
  const added = open.filter((id) => channelById(id) && channelById(id).unlock && !announced.includes(id));
  if (added.length) {
    announced = [...announced, ...added];
    saveChannel();
    for (const id of added) w.addMessage(`Nieuwe zender: ${channelById(id).name}. Tik {N} of houd {N} vast voor het wiel.`, 6);
  }
  // F4j: niet terwijl een meerijder de bestuurder volgt (G-Music van de bestuurder is dan geen "nog niet geladen eigen keuze")
  const target = !vehState.kind && !groupActive && !inOthersVehicle() && channelId === DEFAULT_CHANNEL && wanted !== DEFAULT_CHANNEL && open.includes(wanted) ? wanted : validChannel(channelId, open);
  if (target !== channelId) {
    channelId = target;
    prog = programmeFor(channelById(channelId), w.clock);
    setRadioProgramme(prog);
    setRadioChannel(channelId);
  }
}

// The save (savegame.js): 'on' or 'off'; anything else is on.
export function getRadioSave() {
  return on ? 'on' : 'off';
}
export function applyRadioSave(v) {
  setRadio(normalizeRadio(v) === 'on', { announce: false });
}

export function setRadio(value, { announce: show = true } = {}) {
  on = !!value;
  if (!on) { R.done = null; R.queue = []; playing = false; setRadioOn(false); hideSub(); }
  else if (!playing) { playing = true; setRadioOn(true); } // meteen aan: een zenderkeuze bij een uitgezette radio start dan de nieuwe zender
  if (show && world) announce(world);
  return on;
}

export function initRadio(w) {
  world = w;
  loadTalkState();
  // de bewaarde zender: een geheime zender die niet gevonden is, kan hier niet uit een oude of gedeelde opslag komen
  wanted = loadChannel();
  const stored = channelById(wanted);
  channelId = stored && isUnlocked(stored, channelCtx()) ? stored.id : DEFAULT_CHANNEL;
  setRadioChannel(channelId);
  prog = programmeFor(channelById(channelId), w.clock);
  setRadioProgramme(prog);
  onRadioBreak((done, records) => startBreak(done, records));
  // a bulletin that is due takes the next break, even before the programme's own rhythm (radioflow.js newsDueNow)
  setRadioBreakWanted(() => !!world && on && !busy(world) && newsDueNow(FLOW, { now: world.time, channel: channelId }));
  window.__radio = {
    on: () => on,
    toggle: () => setRadio(!on),
    programme: () => prog.id,
    station: () => channelId,
    stations: () => channelList().map((z) => z.id + ':' + z.status),
    pick: (id) => selectChannel(id),
    wheel: () => openRadioWheel(),
    next: (dir) => stepChannel(dir),
    queue: () => R.queue.map((l) => l.speaker + ': ' + l.text),
    inBreak: () => radioInBreak(),
    played: () => R.played,
    ads: () => ({ blocks: ADS.blocks, since: ADS.breaks, history: [...ADS.history] }),
    // debug and scripts/qa/tester_radioads.page.js: start an advert block now, as if the gate were open
    adBlock: () => { ADS.breaks = Infinity; ADS.lastAt = -Infinity; R.queue = segment('reclame', world); R.done = R.done || (() => {}); R.nextAt = world.time; R.breakUntil = world.time + BREAK_MAX; return R.queue.length; },
    ducked: () => ducked(world),
  };
}

function announce(w) {
  w.nowPlaying = on
    ? { title: prog.name, artist: prog.sub, station: prog.stationName || STATION_NAME, programme: prog.name, at: w.time }
    : { title: 'Even stilte', artist: '', station: 'Radio uit', at: w.time };
}

// The new story keeps the radio to the world: Rikus does not talk while a mission or a conversation
// runs (a story scene, a call, the pair talking), and stays quiet until the mission is over.
const ducked = (w) => !!((w.mission && w.mission.phase === 'active') || talkActive() || w.storyContact || (typeof document !== 'undefined' && document.body.classList.contains('cine-hide-hud')));
const busy = (w) => w.paused || playerBusy(w, ['activityGame', 'padel', 'heliRun', 'pigeon']).busy || ducked(w);

// N zet de radio altijd om, behalve midden in een filmpje: daar is de toets van
// de scène en praat de verteller al niet (ducked). Een minigame, padel, de
// helirun en de duifmodus laten de radio met rust, want de speler moet hem ook
// daar uit kunnen zetten; alleen het pauzemenu houdt de toets nog tegen (#502).
export function radioKeyBlocked(w) {
  return !!w.paused || playerBusy(w, ['cinematic']).busy
    || (typeof document !== 'undefined' && document.body.classList.contains('cine-hide-hud'))
    || !!w.radioJnBlock || jnOpen(w);
}
// Samen spelen (F4j): staat er een J/N-vraag open (Meedoen?, een stemming, een gedeeld doel, overnemen, de PvP-arena), dan is N het
// antwoord "nee" en geen zenderwissel. Een gast hoort het radiogeluid nu ook zelf te bedienen (main.js), dus dit geldt voor iedereen.
export function jnOpen(w) {
  return !!(w && (w.coopStem || w.coopUitnodiging || w.coopDoelVraag || (w.coopWisselUi && w.coopWisselUi.vraag)
    || (w.pvpArenaUitn && w.pvpArenaUitn.keuze && w.pvpArenaUitn.keuze[0] === 'wacht')));
}

const nKey = createNKey();
const stadionAuto = createStadionAuto();
export function updateRadio(dt, w) {
  if (subOn && w.paused) hideSub();
  // een opgenomen radiolijn is klaar: haal zijn ondertitel weg (de wereldklok staat stil in een menu)
  else if (subOn && subUntil && w.time >= subUntil) hideSub();
  // N (radiocontrol.js createNKey, radiocard.js tapAction; F3q): kort is de volgende zender (bij het loslaten; staat de radio uit, dan
  // gaat hij aan met de zender die hij had), vasthouden het zenderwiel, Shift+N aan of uit en Alt+N de vorige zender
  const nk = nKey.step({ pressed: w.input.wasPressed('n'), down: w.input.isDown('n'), shift: w.input.isDown('shift'), alt: !!w.input.isDown('alt'), dt, blocked: radioKeyBlocked(w) });
  const act = tapAction(nk, on);
  if (act === 'aan') { setRadio(true, { announce: false }); presentChannel('speler', w); identSettle.note(channelId, w.time); }
  else if (act === 'uit') { setRadio(false, { announce: false }); identSettle.cancel(); presentChannel('speler', w); }
  else if (act === 'volgende') stepChannel(1);
  else if (act === 'vorige') stepChannel(-1);
  else if (act === 'wiel') openRadioWheel({ byKey: true });
  if (wheelByKey && !w.input.isDown('n')) { wheelByKey = false; radialRelease(); }
  // the card, the DJ ident once the player stays on a channel, and the driver's choice once he stops tapping (F3q)
  const slow = w.radioWheelSlow > 0 ? w.radioWheelSlow : 1;
  const realDt = dt / Math.max(0.05, slow);
  // a film that hides the HUD takes the card away; a scene that keeps the HUD (a talk in the car) does not: the card is the answer to
  // the player's own key, and the key itself is held during a real cutscene (radioKeyBlocked)
  const film = typeof document !== 'undefined' && document.body.classList.contains('cine-hide-hud');
  if (film) hideRadioCard('film');
  updateRadioCard(realDt, { held: !!w.paused });
  const ident = identSettle.due(w.time);
  if (ident && ident === channelId && on && !w.paused) announceChannel(channelById(ident));
  const share = shareSettle.due(w.time);
  if (share && groupHook.deel) { try { groupHook.deel(share); } catch (e) { /* de zender delen is een extraatje */ } }
  w.radioWheelSlow = wheelSlowStep(w.radioWheelSlow, { open: wheelOpen && !w.paused && !film, shared: !!(w.coopNet && !w.coopSolo), dt: realDt });
  checkNewChannels(w);
  checkGroupChannel(w);
  // Stadion FM (#1496): de voetbalmuziek is een zender; bij het voetbal schakelt de radio er vanzelf naartoe en daarna terug (footballradio.js)
  setStadionRadio(channelId, on);
  const sa = stadionAuto.step({ inFootball: !!footballContext(w, { clubScreen: isPauseMenuOpen() && getPauseMenuTab() === 'voetbal' }), channel: channelId, on, open: openChannelIds() });
  if (sa && sa.select) selectChannel(sa.select, { auto: true, announce: false });
  // Alleen de speler zet de radio aan. Vroeger stond hier `on || playerBusy(...)`,
  // waardoor een minigame, de helirun en de duifmodus hem zelf weer aanzetten en
  // de keuze van de speler overschreven (#502).
  if (on !== playing) { playing = on; setRadioOn(on); }
  const next = programmeFor(channelById(channelId), w.clock);
  if (next.id !== prog.id || next.channel !== prog.channel) {
    prog = next;
    setRadioProgramme(prog);
    if (on && !busy(w)) announce(w);
  }
  if (w.paused || !R.done) return;
  // a minigame or the heli: no talk, straight on with the music
  if (busy(w) || w.time > R.breakUntil) { endBreak(); return; }
  talk(w);
}

// --- talk breaks ---------------------------------------------------------------------------

function startBreak(done, records) {
  const w = world;
  if (!w || !on || busy(w)) { done(); return; }
  noteBreak(ADS);
  noteRecords(FLOW, Number.isFinite(records) ? records : prog.every);
  // a news bulletin or an advert spot when one is due (radioflow.js); otherwise the programme's own rotation
  const plan = planBreak(FLOW, { now: w.time, channel: channelId, stad: stadDone(), blocked: false });
  const kinds = prog.talk;
  const i = R.rot[prog.id] || 0;
  if (plan) { R.queue = plan.kind === 'news' ? newsLines(plan.news) : spotLines(plan.spot); R.kind = plan.kind === 'spot' ? 'reclame' : 'praatje'; }
  else {
    R.rot[prog.id] = i + 1;
    const soort = kinds[i % kinds.length];
    R.queue = segment(soort, w);
    R.kind = soort === 'reclame' || soort === 'ad' ? 'reclame' : 'praatje';
  }
  saveTalkState();
  R.done = done;
  R.nextAt = w.time + 0.4;
  R.breakUntil = w.time + BREAK_MAX;
}

function hideSub() {
  subOn = false;
  hideRadioSub();
}
// #1604 (39): een lading haalt de ondertitel van de vorige stand weg; de zender en de herhalingsgeheugens zijn voortgang en blijven.
onReset('load', 'radio', () => { subUntil = 0; if (subOn) hideSub(); });

function endBreak() {
  hideSub();
  const done = R.done;
  R.done = null;
  R.queue = [];
  if (done) done();
}

// the changes the player's city has already made (citystate.js `doorgevoerd`): the news follows what this player did
function stadDone() {
  try { return new Set(Object.keys((getStadSave() || {}).doorgevoerd || {})); } catch (e) { return new Set(); }
}

// A line with a recording when the voice bank has one (same speaker and text), else the subtitle with a soft mumble: never silence
// or an error (talk() falls back to talkText when the recording is missing). `label` is who the subtitle shows.
function radioLine(speaker, text, extra = {}) {
  return { speaker, text, voice: () => lineVoiceFor(speaker, text), fallbackText: true, dur: speakSeconds(text), ...extra };
}
function newsLines(news) {
  return news.items.map((it) => radioLine(news.reader, it.text, { label: 'Nieuws' }));
}
function spotLines(spot) {
  return [
    { speaker: 'Reclame', text: '', textOnly: true, jingle: 'start', dur: 1.5 },
    radioLine(spot.voice, spot.text, { label: spot.name }),
    { speaker: 'Reclame', text: '', textOnly: true, jingle: 'end', dur: 1.2 },
  ];
}

function host(text) {
  return { speaker: RADIO_HOST, text, voice: () => lineVoiceFor(RADIO_HOST, text) };
}

function clip([key, text]) {
  const src = `./audio/nieuws/${key}_v${Math.random() < 0.5 ? 0 : 1}.ogg`;
  return { speaker: 'Kiekdoar-redactie', text, voice: () => ({ src, dur: 4 }) };
}

function news() {
  const texts = [
    ...SMS_SAY.bike.lines,
    ...['job_bezorger', 'job_bus', 'job_taxi', 'job_fietsdepot', 'job_rondvaart', 'job_verhuizing'].map((k) => SMS_SAY[k].lines[0]),
    PLANTSOEN_NEWS, ...Object.values(EVENT_DAYS).map((e) => e.announce), KERMIS_NEWS,
  ].filter(Boolean);
  const t = fresh(texts).replace(/^KIEKDOAR( MELDT)?:\s*/i, '');
  return { speaker: 'Kiekdoar-redactie', text: t, voice: () => smsVoiceFor({ from: 'Kiekdoar', text: t }, lineVoiceFor) };
}

function rikus() {
  const t = fresh(NACHTSTREEK);
  return { speaker: NARRATOR, text: t, voice: () => lineVoiceFor(NARRATOR, t) };
}

function segment(kind, w) {
  const G = RADIO_GRUNN;
  const storm = !!(w.weather && w.weather.active && w.weather.intensity > 0.7);
  const wet = !!(w.weather && w.weather.active && w.weather.intensity > 0.15);
  if (kind === 'ident') return [host(fresh(G.ident))];
  // a DJ line has a recording when the voice bank has one, else the subtitle with the mumble (radioLine: fallbackText)
  if (kind === 'dj') { const z = channelById(channelId); return z && z.lines ? [radioLine(djSpeaker(z), fresh(z.lines), { label: z.dj })] : [host(fresh(G.ident))]; }
  if (kind === 'news') return [host(fresh(G.news)), news()];
  if (kind === 'clip') return [clip(fresh(NEWS_CLIPS))];
  if (kind === 'ad') return [host(fresh(G.ads))];
  if (kind === 'reclame') {
    // an advert for a company that exists in the world (radioflow.js); without a fitting one the recorded advert goes out instead
    const spot = planSpot(FLOW, { channel: channelId, blocked: false, force: true });
    return spot ? spotLines(spot) : [host(fresh(G.ads))];
  }
  if (kind === 'traffic') { const t = fresh(KROLBRUG_FAULTS); return [...aankondiging('traffic', G.traffic), { speaker: 'Verkeersinformatie', text: t, voice: () => lineVoiceFor('Verkeersinformatie', t) }]; }
  if (kind === 'weather') return storm ? [host(fresh(G.weatherRain)), clip(STORM_CLIP)] : [host(fresh(wet ? G.weatherRain : G.weatherSun))];
  if (kind === 'cows') {
    const [cow, t] = fresh(Object.values(COW_FEED).flat());
    return [...aankondiging('cows', G.cows), { speaker: 'Koe ' + cow, text: t, voice: () => lineVoiceFor('Koe ' + cow, t) }];
  }
  // at night Rikus presents himself; by day Geesje passes him on
  if (kind === 'rikus') return prog.id === 'nacht' || prog.channel === 'nachtstreek' ? [rikus()] : [...aankondiging('rikus', G.rikus), rikus()];
  return [host(fresh(G.ident))];
}

function talk(w) {
  if (w.time < R.nextAt) return;
  if (!R.queue.length) { endBreak(); return; }
  const line = R.queue[0];
  if (line.textOnly) return talkText(w, line);
  const v = line.voice();
  if (!v && line.fallbackText) return talkText(w, line);
  if (!v) { R.queue.shift(); R.nextAt = w.time + 0.3; return; }
  // false: the channel is taken (a call, banter, a card line): try again soon
  if (!playLineVoice(v.src, v.dur, 'radio')) { R.nextAt = w.time + 1.2; return; }
  R.queue.shift();
  R.played++;
  // Een opgenomen radiolijn kreeg geen ondertitel: alleen de reclames (textOnly) deden dat. De
  // instellingen beloven ondertitels voor "filmpjes, gesprekken, telefoon, radio en naamkaarten",
  // dus wie doof is of de radio in een lawaaiige omgeving aan heeft, miste het hele praatblok.
  if (line.text) {
    subOn = true;
    showRadioSub(line.label || line.speaker, line.text);
    // de ondertitel gaat weg als de regel klaar is; de volgende regel zet zijn eigen eindtijd
    subUntil = w.time + Math.max(1.5, (v.dur || 3) + 0.4);
  }
  R.nextAt = w.time + v.dur + (R.queue.length ? 0.5 : 1.2);
}

// A line without a recording (the adverts): a jingle, or the subtitle with a soft mumble under it for the station's voice.
// It waits for the same silence as a recorded line (speech.js radioMayTalk), and talk() is not called during a call or a mission.
function talkText(w, line) {
  if (!radioMayTalk()) { R.nextAt = w.time + 1.2; return; }
  R.queue.shift();
  R.played++;
  if (line.jingle) { hideSub(); playRadioJingle(line.jingle); } else {
    subOn = true;
    showRadioSub(line.label || line.speaker, line.text);
    subUntil = w.time + Math.max(1.5, (line.dur || 3) + 0.4);
    playTextMumble('R', line.text, line.dur);
  }
  R.nextAt = w.time + line.dur;
}

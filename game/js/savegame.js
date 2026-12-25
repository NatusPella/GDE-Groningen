import { bewaarVervolg } from './streetaction.js';
import { icoon } from './icons.js';
import { hoofdspeler } from './players.js';
import { guestRetryDue, GUEST_RETRY_MS } from './guestsave.js';
import { basisSigs, volgendeTik } from './savecheck.js';
import { getMissionProgress, setMissionProgress, getMissionDefs } from './missions.js';
import { spawnHeroCarNear } from './vehicle.js';
import { WEAPONS } from './combat.js';
import { isCinematicActive, skipAllCinematics, getWijkenSeen, applyWijkenSeen } from './cinematics.js';
import { getEventsSeenSave, applyEventsSeenSave, onSeenChange } from './evenementen.js'; // G16: gezien-evenementen per save
import { getShopSave, applyShopSave } from './shops.js';
import { getAchievementSaveData, applyAchievementSaveData, getChallengeRecord, EIERBAL_TOTAL, missieKlaarId } from './achievements.js';
import { PG_PRIZE, EIERBAL_FIND_PAY, EIERBAL_ALL_BONUS, START_MONEY } from './economy.js';
import { getPigeonSaveData, applyPigeonSaveData } from './pigeonmode.js';
import { getSideJobSave, applySideJobSave } from './sidejobs.js';
import { getStorySave, applyStorySave } from './story.js';
import { getPostgameSave, applyPostgameSave } from './postgame.js';
import { applyHomeOnLoad, homeSaveContext, getHomeSave, getHomeForRender } from './home.js';
import { getFogSave, applyFogSave, registerFogSource } from './fogmasklive.js'; // de ontdekte kaart van deze speler (playtest 19-12)
registerFogSource('plekken', () => getHomeForRender()); // een oude save zonder kaart: het eigen huis staat erop
import { getFurnitureSave, applyFurnitureSave } from './furniture.js';
import { getFinanceSave, applyFinanceSave } from './finance.js';
import { getVrachtSave, applyVrachtSave } from './vrachtstaat.js'; // het wagenpark, de tachograaf en de tank van de vrachtdienst (#1575)
import { abortHeliRun } from './helirun.js';
import { quitPadel } from './padel.js';
import { stopVillageMini } from './dorpsuitjes.js';
import { quitRunningActivities } from './busy.js';
import { getGoalSave, applyGoalSave } from './goal.js';
import { getStartwoningSave, loadStartwoning } from './startwoning.js'; // #1409: welk appartement de speler koos (veld ontbreekt bij een speler die niets koos)
import { getThuisstandSave, loadThuisstandSave } from './thuisstand.js'; // #1372: de gekozen thuisstand (flat, hoeve of museum); een save zonder veld leest als de flat
import { syncWoonThuis } from './woonthuis.js';
import { getMarktSave, loadMarkt } from './woningmarkt.js'; // #1409: huur en koop van woningen per speler (veld ontbreekt bij wie niets deed)
import { getStadSave, loadStadSave } from './citystate.js'; // #1371: stadsstand en thuisstanden per speler
import { getDagenSave, loadDagenSave } from './dayroutine.js'; // #1370: gewone dagen en flashbacks per speler
import { getCalendarSave, applyCalendarSave } from './calendarday.js';
import { getDifficultyProfile, setActiveDifficulty, profileFromSave } from './difficulty.js'; // #1169: moeilijkheid per save
import { migrateSave, SAVE_VERSION, savedArc, plausiblePos } from './savemigrate.js';
import { getCheatSave, applyCheatSave } from './cheats.js';
import { laadMetTerugval, BEWAREN_UIT_TEKST } from './loadrollback.js'; // #1073
import { runReset } from './lifecycle.js';
import { noteRestore } from './placementurgency.js'; // #1052: vensters na een lading zijn urgent
import { closeShopMenu } from './shopui.js';
import { quitTrainDrive } from './traindrive.js';
import { statsFromSave } from './world.js';
import { getRadioSave, applyRadioSave } from './radio.js';
import { etenSave, applyEtenSave } from './eten.js';
import { getHungerSave, applyHungerSave } from './hungerlive.js'; // G38: licht honger per save; een save zonder veld begint met een volle maag
import { slotKey, slotRecoveryKey } from './storagekeys.js';
import { applyGuestChanges, applyGuestStory, applyGuestAchievements } from './coopsave.js';
import { verhaalStatus } from './coopverhaal.js';
import { gebeurtenissenVan, maakBoekhouding } from './coopbeloning.js';
import { getRenderer, afterNextFrame } from './scene3d.js';
import { plekNaam } from './saveplek.js';
import { ommelandArea } from './ommelandplace.js';
import { areaNameAt } from './regions.js';
import { getSaveStore, vraagBlijvendeOpslag } from './savestoreidb.js'; // 11-12: 3 automatische saves en eigen saves per spel
import { nieuwSpelId, geldigSpelId, voorgesteldeNaam, THUMB_W, THUMB_H } from './savestore.js';
import { plaatsBewaard } from './savebewaard.js';
import { summarize, saveFailText, newSlotName, takenNames, readSlot, writeSlotRaw, clearLastWritten, lastWrittenText, writeThumb, activeSlot, setActive, createSlot, createSlotAsync, deleteSlot, nameOf, pickActive, pickLatest, repairSlot, writeBackupOnce, isFresh, clearFresh, newerVersionOf, markLegacyCardSeen as markSlotLegacyCardSeen, markStay, clearStay, flushSlotWrites, isIdbSlotMode, isSlotStoreUnavailable } from './saveslots.js';
import { getActiveSlotStorage, getLastSlotWritePromise, trackSlotWrites, setSlotWriteErrorHandler, writeUnloadBuffer, clearUnloadBuffer, UNAVAILABLE_STATUS_TEKST } from './slotstore.js';
import { readOwner as readScopeOwner, activateScopeAsync } from './savescope.js'; // 22-11: voortgang per save
import { isLegacyStorySave, legacyCardNeeded } from './legacysave.js'; // 22-11: de kaart "Nieuw verhaal" bij een oude save
import { logError } from './errorlog.js';
import { placeNear, herplaats } from './placenear.js'; // P28: plaatsen met wachten op de tegels
import { makeSafe, healthForSave, moneyForSave } from './saveveilig.js';
import { maakCheckpoint } from './coopcheckpoint.js';
import { registerSaveGame, registerSaveTimers, registerGastVerhaal, registerGastBoek } from './savehook.js';
import { karakterVoorSave, clearActivity } from './karakterbonus.js';
import { hitchlog } from './hitchlog.js';
import { wisInbraak } from './multiplayerinbraak.js';
import { burenSave, burenLaad } from './inbraakburen.js';
import { STEPS, PARTS, stepDone,stepAvailable, nextStoryStep, chapterLineMigrate, electiveMigrate, ARC_ID } from './storyarc.js';
import { euro as geldEuro } from './geldtekst.js';

// Several saves (saveslots.js): slot 1 is the old single save under its old key, the version inside
// the save is what counts (savemigrate.js). All reads and writes here go to the active slot.
const VERSION = SAVE_VERSION;
// A copy of the save as it was before its first migration, and of a save
// from a newer game before this one overwrites it (saveslots.js: writeBackupOnce).
// Autosave follows the permanent state, not the clock: a purchase, repair,
// upgrade, finished mission, unlocked achievement or side-job payout marks
// the game dirty (markDirty, or the state check below) and it saves once
// things have been quiet for SAVE_DEBOUNCE seconds.
const SAVE_DEBOUNCE = 2.5;
// golf3-p27: een wijziging die alleen geld of grootboek raakt (bijbaan, taxi, winkel) wacht langer: die komt
// vaak achter elkaar en een gemiste laatste euro herstelt de volgende save (of een missie/aankoop) toch.
const CASH_DEBOUNCE = 20;
// #655: de wijzigingscontrole (JSON.stringify van de persistente secties) hoeft niet
// 60x/min: 2 s is ruim genoeg voor een autosave-detector, en markDirty() vangt
// de belangrijke wijzigingen meteen.
// #1587: een tik meet één sectie (roulerend, savecheck.js); een volle ronde duurt nog steeds STATE_CHECK_S.
const STATE_CHECK_S = 2;
const MISSION_SAVE_DELAY = 4;
const TOAST_S = 2.2;
// #590: a write that failed (storage full, temporarily blocked) is tried again: the state was not
// saved, and `lastSig` already moved on, so without this the same state never marks itself dirty.
const SAVE_RETRY_S = 20;
const THUMB_EVERY_MS = 45000;

let world = null;
// The slot this tab is playing, fixed when a save is loaded or a game starts: a second tab that
// switches the shared 'active' slot must not make this tab's autosave overwrite that slot.
let boundSlot = 0;
const saveTarget = () => boundSlot || activeSlot();
// follows the shared active slot (after the saves screen or a new game chose it)
// #1604 (20): met een plek (n) bindt dit venster aan precies die plek, ook als een tweede venster de gedeelde actieve plek intussen verzette.
export function bindSlot(n) { boundSlot = Number.isInteger(n) && n > 0 ? n : activeSlot(); newerChecked.clear(); try { clearStay(null); } catch (e) { /* geen opslag */ } }
let dirtyIn = -1;
// #584: a deliberate reload that starts a new game throws the current progress away. That flow
// calls preventCloseSave() so the leave handlers cannot write the old world over the fresh slot.
let closeSaveOff = false;
export function preventCloseSave() { closeSaveOff = true; }
let checkTimer = STATE_CHECK_S;
let lastSig = null; // per sectie de laatst gemeten tekst (savecheck.js), of null
let checkIdx = 0;
let lastMissionsDone = 0;
let missionSaveIn = -1;
let toastEl = null;
let toastTimer = 0;
// #985 punt 8: staat de opslag stuk? Dan blijft het chipje staan tot een save lukt.
let saveBroken = false;
let restoredMoney = -1;
// seconds played in this save; counted while the game runs, stored in the save
let playSeconds = 0;
// 22-11: de kaart "Nieuw verhaal" is bij deze save al getoond (legacysave.js); de vlag reist mee in elke volgende save
let legacyCardSeen = false;
// 11-12: het id van dit spel (savestore.js; reist mee in de save) en de speelbeurt (na elke lading of nieuw spel een nieuwe): de nieuwste
// automatische save wordt alleen bijgewerkt binnen dezelfde beurt, zodat laden van een oudere stand nooit de stand van daarvoor overschrijft.
let spelId = '';
let speelbeurt = nieuwSpelId();
const zorgSpelId = () => (geldigSpelId(spelId) ? spelId : (spelId = nieuwSpelId()));
// "Opslaan als nieuw spel" (saveslotsui.js): het lopende spel gaat verder als een ander spel, met eigen bewaarde saves. Geeft het oude id terug.
export function forkSpelId() { const oud = spelId; spelId = nieuwSpelId(); speelbeurt = nieuwSpelId(); return oud; }
export function herstelSpelId(oud) { spelId = geldigSpelId(oud) ? oud : ''; }
// de laatste geslaagde save van deze tab: { data, text } (voor een eigen of snelle save direct daarna)
let laatsteSave = null;

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MIN_RESTORE = 1500;
// een bedrag boven dit plafond is geen spel maar een kapot of handmatig aangepast bestand (1e308 + beloning wordt Infinity)
const MAX_MONEY = 1e12;
const JELLE_CHALLENGES = ['bruggen', 'fierljep', 'skutsje'];

// A save whose money got lost (the NaN-money bug stored null): its last good
// amount (moneyBackup) when there is one, else an estimate from what the
// progress paid out minus what was spent in shops and garages. Owned
// vehicles are not subtracted; at least MIN_RESTORE.
function estimateLostMoney(d) {
  if (Number.isFinite(d.moneyBackup) && d.moneyBackup >= 0) return Math.floor(d.moneyBackup);
  let earned = START_MONEY;
  const defs = getMissionDefs() || [];
  const done = d.missions && Array.isArray(d.missions.completed) ? d.missions.completed : [];
  for (const i of done) earned += num(defs[i] && defs[i].reward, 0);
  const jobs = d.bijbaan && d.bijbaan.jobs;
  if (jobs && typeof jobs === 'object') for (const r of Object.values(jobs)) earned += Math.max(0, num(r && r.earned, 0));
  earned += Math.max(0, num(d.postgame && d.postgame.fjord && d.postgame.fjord.earned, 0));
  for (const id of JELLE_CHALLENGES) {
    const rec = getChallengeRecord(id);
    earned += rec ? num(PG_PRIZE[rec.medal | 0], 0) : 0;
  }
  const eggs = d.prestaties && Array.isArray(d.prestaties.eierballen) ? d.prestaties.eierballen.length : 0;
  earned += eggs * EIERBAL_FIND_PAY + (eggs >= EIERBAL_TOTAL ? EIERBAL_ALL_BONUS : 0);
  const spent = Math.max(0, num(d.stats && d.stats.spent, 0));
  return Math.max(MIN_RESTORE, Math.round((earned - spent) / 10) * 10);
}

// shown once when a save of the first version of the story is opened (#187)
const OUD_GEMIGREERD_TEKST = 'Het oude verhaal is vervangen door het nieuwe. Je geld, spullen, voertuigen, prestaties en instellingen zijn bewaard; het verhaal begint opnieuw bij het begin.';

// The save of a slot (the active one by default) with how it was read; data null when it is empty,
// broken, from a newer game or unreadable (readSlot). A broken slot with a recovery copy gives that
// copy and state 'hersteld' (#590): the boot and the load paths say so and repair the slot.
export function readSaveInfo(n = activeSlot()) {
  try {
    const m = readSlot(null, n);
    if (!m.data) return { data: null, state: m.state, from: m.from, slot: n, why: m.why };
    if (m.from !== VERSION) backupOnce(m.raw, m.from);
    return { data: m.data, state: m.state, from: m.from, slot: n };
  } catch (e) {
    return { data: null, state: 'kapot', from: null, slot: n };
  }
}

export function readSave(n = activeSlot()) {
  return readSaveInfo(n).data;
}

function backupOnce(raw, v) {
  writeBackupOnce(null, raw, v);
}

// A save written by a newer version of the game: kept aside before this
// version writes its own.
// #655: alleen kijken of de ruwe tekst een nieuwere versie kan hebben (regex); pas dan parsen.
// Een gewone save kost hier geen JSON.parse meer.
// golf3-p27: een nieuwere versie verschijnt niet onder een lopende sessie, dus één keer per slot per binding.
const newerChecked = new Set();
function keepNewerSave() {
  const sl = saveTarget();
  if (newerChecked.has(sl)) return;
  try {
    const ls = getActiveSlotStorage();
    const raw = ls ? ls.getItem(slotKey(sl)) : null;
    newerChecked.add(sl);
    const v = newerVersionOf(raw);
    if (v != null) backupOnce(raw, v);
  } catch (e) { /* ignore */ }
}

export function hasSave() {
  return !!readSave();
}

// Where the story of a save stands: the part, the step to play and how far the part is.
export function storySummary(d) {
  try {
    const done = new Set(d.story && Array.isArray(d.story.done) ? d.story.done : []);
    const passed = new Set(d.missions && Array.isArray(d.missions.completed) ? d.missions.completed : []);
    const isPassed = (i) => passed.has(i);
    for (const id of chapterLineMigrate(done, d.story && d.story.flags, isPassed)) done.add(id); // een save van vóór de hoofdstuklijn (28-11)
    const ex = electiveMigrate(done, d.story && d.story.flags, isPassed);   // kan-stappen (G12): zoals story.js applyStorySave
    const isDone = (id) => done.has(id);
    const nx = nextStoryStep(isDone, isPassed, null, null, { pick: ex.pick || (d.story && d.story.pick) });
    // nextStoryStep gives the step itself, or { end, next } (next: null at the end)
    const step = nx.part ? nx : nx.next || null;
    const part = step ? step.part : nx.end;
    if (!PARTS[part]) return null;
    const inPart = STEPS.map((s, k) => [s, k]).filter(([s]) => s.part === part && stepAvailable(s));
    const n = inPart.filter(([, k]) => stepDone(k, isDone, isPassed)).length;
    return { part: PARTS[part].title, next: step ? step.title : '', done: n, total: inPart.length, ended: !step };
  } catch (e) {
    return null;
  }
}

// The play time of this session's game in seconds (the dashboard of the pause menu)
export const getPlaySeconds = () => Math.round(playSeconds);

export function getSaveSummary() {
  const d = readSave();
  if (!d) return null;
  const done = d.missions && Array.isArray(d.missions.completed) ? d.missions.completed.length : 0;
  return { slot: activeSlot(), name: nameOf(null, activeSlot()), playSeconds: Math.max(0, num(d.speeltijd, 0)), arc: savedArc(d), money: num(d.money, 0), missionsDone: done, savedAt: num(d.savedAt, 0), character: d.character === 'anita' ? 'Tessa' : 'Tammo', story: storySummary(d), goal: d.doel && typeof d.doel.name === 'string' ? d.doel.name : '', legacyStory: isLegacyStorySave(d), legacyCard: legacyCardNeeded(d) };
}

// 22-11: de kaart "Nieuw verhaal" is getoond bij de save in deze plek (standaard de actieve): de vlag komt in de save zelf, eenmaal per save.
export function markLegacyCardSeen(n = activeSlot()) {
  return markSlotLegacyCardSeen(null, n);
}

// "Nieuw spel": de oude savegames blijven staan. Er komt een lege plek bij en die wordt de actieve; de
// boot respecteert die keuze (#562, saveslots.js isFresh). Zijn alle plekken in gebruik, dan gebeurt er
// niets en zegt de aanroeper het: de save van het spel dat je speelt wordt niet stil gewist.
export function startNewSlot(name) {
  if (isSlotStoreUnavailable()) return false;
  if (!createSlot(null, name || newSlotName(takenNames(null)), 0, true)) return false;
  // #1295: de laatste goede velden horen bij het vorige spel; een struikelend onderdeel mag die niet in dit spel zetten
  clearSafe();
  legacyCardSeen = false;
  spelId = nieuwSpelId();
  speelbeurt = nieuwSpelId();
  bindSlot();
  // the save that did not open at the start stays in its own slot; this new game has a slot of its own and is saved again
  liftBootBlock();
  return true;
}
export async function startNewSlotAsync(name) {
  if (isSlotStoreUnavailable()) return false;
  const n = await createSlotAsync(null, name || newSlotName(takenNames(null)), 0, true);
  if (!n) return false;
  clearSafe();
  legacyCardSeen = false;
  spelId = nieuwSpelId();
  speelbeurt = nieuwSpelId();
  bindSlot(n);
  liftBootBlock();
  try {
    if (typeof localStorage !== 'undefined') await activateScopeAsync(localStorage, n);
  } catch (e) { console.warn('save-voortgang: wisselen mislukt', e); }
  try { await flushSlotWrites(); } catch (e) { return false; }
  return true;
}
function liftBootBlock() { if (bewarenUit && bewarenUitTekst === BOOT_LADEN_MISLUKT_TEKST) { bewarenUit = false; bewarenUitTekst = BEWAREN_UIT_TEKST; } }

// #562: de boot ziet dat de speler bewust een nieuw spel is begonnen en opent een lege wereld in plaats
// van de save die het laatst geschreven is. finishFreshStart() ruimt de vlag op nu het spel loopt.
export function isFreshStart() {
  return isFresh(null);
}
export function finishFreshStart() {
  clearFresh(null);
  bindSlot();
}

// #590: a slot whose main save was broken is read from its recovery copy (readSlot state
// 'hersteld'). Say so once and put the recovered save back, so the next autosave does not start
// from a broken file and the player knows the progress went back one write.
const HERSTELD_TEKST = 'Je opgeslagen spel was beschadigd. We hebben de vorige goede versie hersteld.';
function afterLoad(w, info) {
  if (!info || info.state !== 'hersteld') return;
  if (w && w.addMessage) w.addMessage(HERSTELD_TEKST, 8, { key: 'save-hersteld' });
  repairSlot(null, info.slot, info.data);
}

// Switches to another slot and loads it. false (and the old slot stays active) when the slot cannot be loaded.
function scopeSwitchNeeded(n) {
  try {
    if (typeof localStorage === 'undefined' || typeof location === 'undefined' || typeof location.reload !== 'function') return false;
    const owner = readScopeOwner(localStorage);
    return owner != null && owner !== n;
  } catch (e) { return false; }
}

export function loadSlot(w, n) {
  if (coopSessieLoopt(w)) return false;
  const info = readSaveInfo(n);
  if (!info.data || !w) return false;
  const was = activeSlot();
  // 22-11: de voortgang per save (prestaties, kaart, gebieden, garage, enz.) wisselt bij de boot: een andere save in een
  // lopend spel opent dus na een herlaad (de plek die je kiest blijft gekozen, saveslots.js markStay)
  if (scopeSwitchNeeded(n)) {
    try { if (document.body.classList.contains('game-started')) saveGame(w, { toast: false }); } catch (e) { /* de herlaad gaat door */ }
    markStay(null, n);
    preventCloseSave();
    Promise.resolve()
      .then(() => activateScopeAsync(localStorage, n))
      .then(() => flushSlotWrites())
      .catch(() => {})
      .finally(() => location.reload());
    return true;
  }
  setActive(null, n);
  if (!applySave(w, info.data)) { setActive(null, was); return false; }
  afterLoad(w, info);
  return true;
}

export function ensureActiveSlot() {
  return pickActive(null);
}

// Boot: the save that was written last, not the slot that happened to be active.
export function ensureLatestSlot() {
  return pickLatest(null);
}

// The slot this tab is actually writing to (boundSlot after a load/new game, else the active one).
export function currentSlot() {
  return saveTarget();
}

// 22-11: een module waarvan de save-functie struikelt blokkeert niet meer de hele save (saveveilig.js): dat veld valt terug op
// de laatste goede waarde of het veld uit de vorige save op deze plek; de fout komt één keer per veld in het Foutrapport.
// #1295: clearSafe leegt de laatste goede waarden bij laden en nieuw spel, zodat ze niet naar een andere plek lekken
const { veilig, clearSafe } = makeSafe({
  log: (t) => logError('error', t),
  terugval: (naam) => { const r = readSlot(null, saveTarget()); return r.data ? r.data[naam] : undefined; },
});

function serialize(w) {
  const p = hoofdspeler(w);
  const ammo = {};
  for (const [k, v] of Object.entries(w.ammo || {})) ammo[k] = v === Infinity ? 'inf' : num(v, 0);
  const pos = p.inVehicle && p.inVehicle.isBoat ? null : { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
  // de beloningen die deze speler al kreeg (#429): een gast bewaart ze in zijn eigen save, zodat een herhaald bericht na
  // een herstart of een nieuwe verbinding niets dubbel geeft (coopbeloning.js, startClient in coopnet.js)
  // waar je was, voor de savekaart (#985); in een boot is er geen positie, dus ook geen plek
  let plek = '';
  try { plek = pos ? plekNaam(pos.x, pos.y, { meta: w.map && w.map.meta, ommelandArea, areaNameAt }) : ''; } catch (e) { plek = ''; }
  const coopIds = w.coopBoek ? w.coopBoek.ids() : [];
  return {
    v: VERSION,
    arc: ARC_ID,
    // 11-12: welk spel dit is (savestore.js): de automatische en eigen saves horen erbij; een oude save krijgt er een bij de eerste save
    spelId: zorgSpelId(),
    savedAt: Date.now(),
    speeltijd: Math.round(playSeconds),
    // walletInFlight: a thief still running with your wallet (muggings.js); the save keeps it, closing the game is no escape (#1296)
    money: Math.max(0, Math.floor(moneyForSave(num(w.money, num(w._goodMoney, 0)) + Math.max(0, num(w.walletInFlight, 0)), w.pendingRespawn))),
    moneyBackup: Math.max(0, Math.floor(moneyForSave(num(w._goodMoney, num(w.money, 0)) + Math.max(0, num(w.walletInFlight, 0)), w.pendingRespawn))),
    health: healthForSave(w.health, !!w.pendingRespawn),
    armor: clamp(num(w.armor, 0), 0, 100),
    armorBag: clamp(Math.min(num(w.armorBag, 0), num(w.armor, 0)), 0, 100), // blue-bag armour, not bought back by the pawn shop (#1296)
    weapon: w.weapon,
    ammo,
    // eten (#502): gekochte snacks en zelf gevangen vis, net als ammo een gewoon veld
    eten: veilig('eten', () => etenSave(w)),
    honger: veilig('honger', () => getHungerSave(w)),
    stats: { ...w.stats },
    buren: burenSave(w), // #1401: wat de buurt nog weet van je inbraken
    straatVervolg: veilig('straatVervolg', () => bewaarVervolg(w.straatVervolg)), // #1681: wat de straat je nog gaat zeggen
    character: karakterVoorSave(w),   // het eigen personage, ook midden in een activiteit als Tessa (karakterbonus.js)
    pos,
    plek,
    // 'busy' (a mission, bijbaan or challenge running): loading keeps pos;
    // otherwise the game continues at home (home.js)
    ctx: homeSaveContext(w),
    missions: veilig('missions', () => getMissionProgress()),
    story: veilig('story', () => getStorySave()),
    visitedLandmarks: [...(w.visitedLandmarks instanceof Set ? w.visitedLandmarks : [])],
    // the wijk cards this save already showed (#726): per save, so a new game does not reset them
    wijken: veilig('wijken', () => getWijkenSeen()),
    // de evenementen die deze speler meemaakte (G16, 0.70); een save zonder veld neemt de oude lijst van het apparaat over
    evenementen: veilig('evenementen', () => getEventsSeenSave()),
    shops: veilig('shops', () => getShopSave()),
    prestaties: veilig('prestaties', () => getAchievementSaveData()),
    duif: veilig('duif', () => getPigeonSaveData()),
    bijbaan: veilig('bijbaan', () => getSideJobSave()),
    postgame: veilig('postgame', () => getPostgameSave()),
    meubels: veilig('meubels', () => getFurnitureSave()),
    financien: veilig('financien', () => getFinanceSave()),
    // de vrachtdienst (#1575): wagenpark, tachograaf, tank; een save zonder veld start met een leeg wagenpark en een volle tank (geen versieverhoging nodig)
    vracht: veilig('vracht', () => getVrachtSave()),
    thuis: veilig('thuis', () => getHomeSave()),
    startwoning: veilig('startwoning', () => getStartwoningSave()),
    thuisstand: veilig('thuisstand', () => getThuisstandSave()),
    woningmarkt: veilig('woningmarkt', () => getMarktSave()),
    // de aangekondigde en doorgevoerde stadsveranderingen van deze speler (#1371); een save zonder veld start leeg
    stad: veilig('stad', () => getStadSave()),
    // de gespeelde gewone-dagenfragmenten en flashbacks van deze speler (#1370); een save zonder veld start leeg
    dagen: veilig('dagen', () => getDagenSave()),
    doel: veilig('doel', () => getGoalSave()),
    // the radio, 'on' or 'off'; a save without it starts with the radio on
    radio: veilig('radio', () => getRadioSave()),
    // the streken: unlocked, switched on, used once (cheats.js)
    streken: veilig('streken', () => getCheatSave()),
    // the day of the summer and the special days already announced (calendarday.js)
    kalender: veilig('kalender', () => getCalendarSave(w)),
    // de moeilijkheid van dit spel (#1169): het niveau en de opties die ervan afwijken; een save zonder veld is Standaard
    moeilijkheid: veilig('moeilijkheid', () => getDifficultyProfile()),
    // de ontdekte kaart (fogmask.js, run-lengtes); een save zonder veld leidt hem af uit wat al bekend was (fogmasklive.js)
    kaart: veilig('kaart', () => getFogSave()),
    ...(coopIds.length ? { coopGebeurtenissen: coopIds } : {}),
    ...(legacyCardSeen ? { legacyCardSeen: true } : {}),
  };
}

// Voor de benchmark (22-11): true alleen als er echt een save is geschreven; saveGame() geeft ook true zonder te bewaren
// (bewaren uit, reisrit bezig, gast). Zonder wereld valt er niets te bewaren: dan true.
export function saveGameEchtBewaard(w = world) {
  if (!w) return true;
  if (bewarenUit || w.ritBezig || w.coopRole === 'client') return false;
  return !!saveGame(w, { toast: false });
}

export function saveGame(w = world, { toast = true, manual = false, autoPunt = false, unload = false, force = false } = {}) {
  if (!w) return false;
  laatsteSave = null;
  // #1073: na een mislukte lading met een kapotte terugval bewaart niets; de vorige slot blijft heel
  if (bewarenUit) {
    if (manual && w.addMessage) w.addMessage(bewarenUitTekst, 8, { key: 'laden-mislukt' });
    return !manual;
  }
  if (isSlotStoreUnavailable()) {
    markSaveBroken(saveFailText({ unavailable: true }));
    if (manual && w.addMessage) w.addMessage(UNAVAILABLE_STATUS_TEKST, 8, { key: 'save-broken', exact: true });
    return false;
  }
  // coöp (#95): de host bewaart zoals altijd; een gast bewaart het verhaal van de host niet,
  // alleen wat hij zelf verdiende komt in zijn eigen save (saveGuestEarnings)
  if (w.coopRole === 'client') return saveGuestEarnings(w);
  // een reisrit (reisrit3d.js) zet de speler elk beeld op de taxi of trein en rekent pas bij de aankomst af: een save halverwege
  // schreef een plek langs de route zonder dat het kaartje betaald was. De vorige save (voor de rit) blijft dan staan.
  if (w.ritBezig) return true;
  keepNewerSave();
  const target = saveTarget();
  const hitchT0 = performance.now(); // #1534: de duur van deze save in de haperingenlog
  // #784: stond er bij het begin van deze poging al een save op de plek? Alleen dan mag een latere
  // retry opgeven wanneer een andere tab de plek intussen heeft gewist (retryGiveUp).
  const activeLs = getActiveSlotStorage();
  const hadSave = lastWrittenText(null, target) != null || slotHasSave(activeLs, target);
  const idbMode = isIdbSlotMode();
  let savedEntry = null;
  let tracked = null;
  try {
    const data = serialize(w);
    const text = JSON.stringify(data);
    // On pagehide/beforeunload, also write a synchronous localStorage unload buffer so progress
    // survives if the browser kills the tab before the async IndexedDB transaction finishes.
    if (unload && typeof localStorage !== 'undefined') writeUnloadBuffer(localStorage, target, text, data.savedAt);
    tracked = trackSlotWrites(() => writeSlotRaw(null, target, text, { light: !manual, force }));
    if (!tracked.ret) throw new Error('write failed');
    if (!idbMode && !unload && typeof localStorage !== 'undefined') clearUnloadBuffer(localStorage);
    savedEntry = { data, text, n: target };
    laatsteSave = savedEntry;
  } catch (e) {
    // #590: log it (Foutrapport) and try the same state again later; without the retry the pending
    // autosave was dropped while the state really was not on disk.
    const reden = (e && e.message) || String(e || 'onbekend');
    logError('warn', 'Opslaan mislukt: ' + reden);
    noteSaveFailed(hadSave);
    // Eén keer uitleg met de reden en een blijvend chipje, in plaats van elke twintig seconden
    // dezelfde regel (#985 punt 8). De melding in de wereld alleen bij een handmatige save of de
    // eerste fout: daarna draagt het chipje de boodschap.
    if (toast) markSaveBroken(saveFailText(e));
    return false;
  }
  hitchlog.note('opslaan', performance.now() - hitchT0);
  dirtyIn = -1;
  retrySlot = 0;
  retryHadSave = false;
  lastSig = basisSigs(STATE_SECTIONS, w, lastSig);
  if (idbMode) {
    // Never claim "Opgeslagen" before EVERY IndexedDB write from this save actually commits to disk.
    const commitP = tracked ? tracked.promise : getLastSlotWritePromise();
    lastSaveCommitP = commitP;
    commitP.then(() => {
      if (!unload && typeof localStorage !== 'undefined') clearUnloadBuffer(localStorage);
      keepThumb(target, manual);
      if (!manual && savedEntry) ringPunt(savedEntry, !!autoPunt);
      if (toast) showToast(manual);
    }, (err) => {
      if (laatsteSave === savedEntry) laatsteSave = null;
      clearLastWritten(target);
      const reden = (err && err.message) || String(err || 'onbekend');
      logError('warn', 'Opslaan mislukt: ' + reden);
      noteSaveFailed(hadSave);
      markSaveBroken(saveFailText(err));
    });
    return true;
  }
  keepThumb(saveTarget(), manual);
  // 11-12: elke automatische save houdt ook de rollende drie bij (savestore.js); een eigen save doet dat via bewaarStand
  if (!manual && laatsteSave) ringPunt(laatsteSave, !!autoPunt);
  if (toast) showToast(manual);
  return true;
}

let lastSaveCommitP = null;
// Async save: resolves true ONLY after every IndexedDB write from this save has durably committed.
export async function saveGameAsync(w = world, opts = {}) {
  lastSaveCommitP = null;
  const ok = saveGame(w, opts);
  if (!ok) return false;
  if (isIdbSlotMode() && lastSaveCommitP) {
    try {
      await lastSaveCommitP;
      return true;
    } catch (e) {
      lastFailText = saveFailText(e);
      return false;
    }
  }
  return true;
}

// --- 11-12: de drie automatische saves en de eigen saves (savestore.js, IndexedDB) --------------------------------------
// De schrijfacties naar de store lopen in volgorde van de autosaves, ook als er voor een plaatje eerst een beeld moet komen.
let ringKetting = Promise.resolve();
let ringPlaatjeAt = 0;
function standVan(ls, data, text, n) {
  return { spelId: data.spelId, spelNaam: nameOf(ls, n), text, speeltijd: data.speeltijd, summary: summarize(data), at: data.savedAt, run: speelbeurt };
}
function ringPunt(ls, force) {
  const store = getSaveStore();
  if (!store || !ls || !ls.data) return;
  const o = standVan(null, ls.data, ls.text, ls.n);
  const now = Date.now();
  const metPlaatje = force || now - ringPlaatjeAt >= THUMB_EVERY_MS;
  if (metPlaatje) ringPlaatjeAt = now;
  const plaatje = metPlaatje ? maakPlaatje(THUMB_W, THUMB_H, 0.5) : Promise.resolve('');
  ringKetting = ringKetting.then(() => plaatje).then((thumb) => store.autoPunt({ ...o, thumb }, { force }))
    .then((r) => { if (r && !r.ok) logError('warn', 'Automatische savegame niet bewaard: ' + r.why); }, (e) => logError('warn', 'Automatische savegame niet bewaard: ' + ((e && e.message) || e)));
}
// Wacht tot de automatische saves die al onderweg zijn in de store staan (voor de lijst en voor laden).
export const wachtOpAutosaves = () => ringKetting;

// Een eigen save (naam, plaatje) of de snelle save van de stand die net is bewaard. Eerst saveGame (de lopende save), dan dit.
// Geeft { ok, id } of { ok: false, why } (why: zie savebewaard.js bewaardFoutTekst).
export async function bewaarStand(w = world, { naam = '', id = '', snel = false } = {}) {
  if (!w) return { ok: false, why: 'opslag' };
  if (w.coopRole === 'client') return { ok: false, why: 'gast' };
  if (w.pigeonMode) return { ok: false, why: 'duif' };
  if (w.ritBezig) return { ok: false, why: 'rit' };
  const ls = laatsteSave;
  if (!ls) return { ok: false, why: 'opslag' };
  const store = getSaveStore();
  if (!store) return { ok: false, why: 'geen-store' };
  vraagBlijvendeOpslag();
  const thumb = await maakPlaatje(THUMB_W, THUMB_H, 0.5);
  const o = { ...standVan(null, ls.data, ls.text, ls.n), naam: naam || voorgesteldeNaam(ls.data.plek), thumb };
  await ringKetting; // eerst de automatische saves die al onderweg waren
  return snel ? store.snelOpslaan(o) : store.eigenOpslaan(o, { id });
}
// Opslaan met een naam (pauzemenu, Opgeslagen spellen): de lopende save en een eigen save in één.
export async function bewaarEigen(w = world, opts = {}) {
  if (!w) return { ok: false, why: 'opslag' };
  if (w.coopRole === 'client') { saveGame(w, { toast: false, manual: true }); return { ok: false, why: 'gast' }; }
  if (w.pigeonMode) return { ok: false, why: 'duif' };
  if (w.ritBezig) return { ok: false, why: 'rit' };
  if (!(await saveGameAsync(w, { toast: false, manual: true }))) return { ok: false, why: 'opslag' };
  return bewaarStand(w, opts);
}

// Een bewaarde stand laden (automatisch, eigen of snel): hij gaat in de plek van zijn spel (savebewaard.js) en wordt daar geladen.
// opslaan: eerst de lopende stand bewaren (de UI vraagt het als er iets weg zou gaan). In het hoofdmenu (geen lopend spel) zet dit
// alleen de plek klaar; de aanroeper opent dan het spel zoals bij Doorgaan.
export async function laadBewaard(w, id, { opslaan = true } = {}) {
  if (coopSessieLoopt(w)) return { ok: false, why: 'samen' };
  const loopt = !!w && typeof document !== 'undefined' && document.body.classList.contains('game-started');
  const huidig = saveTarget();
  if (loopt && opslaan && !saveGame(w, { toast: false })) return { ok: false, why: 'opslag' };
  await ringKetting;
  let r;
  try { r = await plaatsBewaard(null, getSaveStore(), id); } catch (e) { r = { ok: false, why: 'opslag' }; }
  if (!r.ok) return r;
  if (!loopt) { setActive(null, r.n); return r; }
  if (r.n === huidig) {
    if (!applySave(w, r.data)) return { ok: false, why: 'kapot' };
    bindSlot(r.n); // #1604 (20): de plek van deze save, niet de gedeelde actieve plek
    return r;
  }
  if (!loadSlot(w, r.n)) return { ok: false, why: 'kapot' };
  bindSlot(r.n);
  return r;
}

// Snel laden (F9, #1043): de snelle savegame van dit spel (F5 maakt hem) laden; eerst wordt de stand van nu bewaard (laadBewaard).
export async function heeftSnel(w = world) {
  const store = getSaveStore();
  if (!store) return false;
  try { return !!(await store.lijst(zorgSpelId())).snel; } catch (e) { return false; }
}
export async function laadSnel(w = world) {
  const store = getSaveStore();
  if (!store) return { ok: false, why: 'geen-store' };
  let snel = null;
  try { snel = (await store.lijst(zorgSpelId())).snel; } catch (e) { snel = null; }
  if (!snel) return { ok: false, why: 'weg' };
  return laadBewaard(w, snel.id, { opslaan: true });
}

// #590: after a failed write the same state is tried again by the autosave, in 20 s. A mission save
// that could not be written is picked up by that retry (missionSaveIn off), so a full storage is not
// rewritten every second.
function retryTimers() { return { dirtyIn: SAVE_RETRY_S, missionSaveIn: -1 }; }
// #784: een tweede tab (boundSlot is expliciet per tab) kan het gebonden slot wissen terwijl deze
// tab nog een retry open heeft staan; die retry zou de gewiste save met de huidige staat opnieuw
// aanmaken. retrySlot onthoudt voor welke plek de mislukte poging was en retryHadSave of daar toen
// al een save stond. Alleen in dat geval wordt de retry opgegeven: een verse plek zonder save moet
// zijn eerste save gewoon kunnen herproberen.
let retrySlot = 0;
let retryHadSave = false;
function slotHasSave(ls, n) {
  try { return ls.getItem(slotKey(n)) != null || ls.getItem(slotRecoveryKey(n)) != null; } catch (e) { return true; }
}
function retryGiveUp(ls) {
  if (!retrySlot) return false;
  const target = saveTarget();
  // #784: wisselde de speler vóór de retry van schrijfplek (ander slot of nieuw spel), dan ging de oude
  // plek terecht weg terwijl de nieuwe bestaat. Geef de retry dan niet op, maar probeer hem op de nieuwe
  // plek: anders bleef de autosave stil tot de volgende standswijziging.
  if (target !== retrySlot) {
    retrySlot = target;
    retryHadSave = slotHasSave(ls, target);
    return false;
  }
  const gone = retryHadSave && !slotHasSave(ls, retrySlot);
  retrySlot = 0;
  retryHadSave = false;
  return gone;
}
function noteSaveFailed(hadSave = null) {
  retrySlot = saveTarget();
  if (hadSave != null) retryHadSave = !!hadSave;
  ({ dirtyIn, missionSaveIn } = retryTimers());
}

// The small screenshot for the savegame card, taken from the last drawn frame. A manual save always
// takes one, the autosave at most once in 45 s (#590: the toast flag is not "manual"); a failure
// only means a card without picture.
let thumbAt = 0;
let thumbListener = null;
// the savegame screen wants to know when a picture arrives (fn(slot) or null)
export function onThumbKept(fn) { thumbListener = fn; }
// Whether a picture may be taken now: a manual save always, the autosave once per 45 s.
export function thumbDue(force, now = Date.now()) { return !!force || now - thumbAt >= THUMB_EVERY_MS; }
// De lichtfactor voor een te donker kaartje: gemiddeld kanaal (0 tot 255) onder 70 wordt opgetild naar
// ongeveer 90, nooit meer dan 2,2 keer (daarboven wordt ruis zichtbaar). Puur, dus te testen.
export function thumbLift(meanChannel) {
  if (!(meanChannel > 0) || meanChannel >= 70) return 1;
  return Math.min(2.2, 90 / meanChannel);
}
function keepThumb(n, force) {
  const now = Date.now();
  if (!thumbDue(force, now)) return;
  thumbAt = now;
  maakPlaatje(640, 360, 0.5).then((url) => { if (url && writeThumb(null, n, url) && thumbListener) thumbListener(n); });
}
// Een klein JPEG-plaatje van het laatst getekende beeld ('' als er geen beeld is of het vlak is). 11-12: ook voor de automatische en
// eigen saves (160x90). Komt er binnen anderhalve seconde geen beeld (tabblad op de achtergrond), dan zonder plaatje.
export function maakPlaatje(width, height, quality = 0.6) {
  return new Promise((resolve) => {
    let klaar = false;
    const af = (url) => { if (!klaar) { klaar = true; resolve(url || ''); } };
    setTimeout(() => af(''), 1500);
    try { afterNextFrame(() => { try { af(tekenPlaatje(width, height, quality)); } catch (e) { af(''); } }); } catch (e) { af(''); }
  });
}
function tekenPlaatje(width, height, quality) {
  const r = getRenderer();
  const src = r && r.domElement;
  if (!src || !src.width || !src.height) return '';
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d', { willReadFrequently: true }); // getImageData hieronder: software-canvas, geen GPU-readback
  // cover-crop to 16:9
  const sw = src.width, sh = src.height, want = 16 / 9;
  let cw = sw, ch = sw / want;
  if (ch > sh) { ch = sh; cw = sh * want; }
  g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, c.width, c.height);
  // a blank buffer gives a flat picture: not worth keeping
  const px = g.getImageData(0, 0, c.width, c.height).data;
  let sum = 0, sum2 = 0, cnt = 0;
  for (let i = 0; i < px.length; i += 160) { const v = px[i] + px[i + 1] + px[i + 2]; sum += v; sum2 += v * v; cnt++; }
  if (!cnt || sum2 / cnt - (sum / cnt) ** 2 < 40) return '';
  // #985 punt 11: een nachtbeeld of een donkere hoek gaf een zwart kaartje. Is het gemiddelde te laag,
  // dan tekenen we het kaartje lichter, zodat je ziet waar je was.
  const lift = thumbLift(sum / cnt / 3);
  if (lift > 1 && 'filter' in g) {
    g.filter = `brightness(${lift.toFixed(2)})`;
    g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    g.filter = 'none';
  }
  return c.toDataURL('image/jpeg', quality);
}

// Een gast: de verdiende beloningen erbij in de actieve slot, de rest van die save blijft zoals hij was.
// Lukt schrijven niet (volle opslag, tijdelijk geen leesbare slot), dan blijft het bedrag in
// world.coopVerdiend staan en proberen we het elke frame opnieuw; na een halve minuut zegt het spel
// het één keer, zodat niemand denkt dat het al bewaard is (#452, punt 19).
let gastBewaarFout = 0, gastBewaarGemeld = 0;
function gastBewaarMeld(w) {
  gastBewaarFout++;
  if (gastBewaarFout === 1 || Date.now() - gastBewaarGemeld > 30000) {
    gastBewaarGemeld = Date.now();
    if (w && w.addMessage) w.addMessage('Je verdiensten worden nog niet bewaard. We proberen het opnieuw.', 5);
  }
}
function saveGuestEarnings(w) {
  const earned = w.coopVerdiend || 0;
  try {
    const r = readSlot(null, saveTarget());
    // het verdiende geld en wat de gast zelf kocht of at (#291): zijn eigen geld en spullen in zijn eigen opgeslagen spel,
    // met de ids van de beloningen die hij kreeg (#429): een herhaald bericht geeft daarna nooit twee keer geld
    const ok = r.state === 'ok' || r.state === 'hersteld';
    const ids = w.coopBoek ? w.coopBoek.ids() : [];
    const next = ok ? applyGuestChanges(r.data, serialize(w), earned, ids) : null;
    // niets te bewaren (het verdiende geld stond er al in): dat is een geslaagde opslag, geen fout (#579)
    if (ok && !next) { w.coopVerdiend = 0; gastBewaarFout = 0; return true; }
    if (!next || !writeSlotRaw(null, saveTarget(), JSON.stringify(next))) { gastBewaarMeld(w); return false; }
    w.coopVerdiend = 0;
    gastBewaarFout = 0;
    return true;
  } catch (e) {
    gastBewaarMeld(w);
    return false;
  }
}

// Samen spelen (#429): het verhaal van een gast in zijn eigen opgeslagen spel. Het schrijven is één writeSlotRaw (met teruglezen ter controle
// en herstelkopie) en gebeurt pas bij de uitslag van de gastheer; een crash ervoor laat de oude save heel. Het geld van de overgeslagen
// missies en de prestaties van de meegespeelde opdrachten gaan in dezelfde schrijfbeurt mee en daarna pas in het lopende spel. Het geheugen
// (verhaal, missies, prestaties) volgt pas bij het terugkeren naar het eigen spel (herlaad), zodat een gewone save daarna de sprong niet overschrijft.
const gastData = () => { const r = readSlot(null, saveTarget()); return r.state === 'ok' || r.state === 'hersteld' ? r.data : null; };
registerGastVerhaal({
  status: (w, stap) => verhaalStatus(gastData(), stap),
  schrijf(w, stap) {
    try {
      const r = applyGuestStory(gastData(), stap);
      if (!r) return null;
      const mine = { ...serialize(w), money: Math.max(0, Math.floor(num(w.money, 0))) + r.bonus };
      let next = applyGuestChanges(r.save, mine, 0) || r.save;
      const klaar = r.missies.map(missieKlaarId).filter(Boolean); // zijn eigen prestaties: de opdracht als gedaan (#429)
      next = applyGuestAchievements(next, klaar);
      if (!writeSlotRaw(null, saveTarget(), JSON.stringify(next))) return null;
      if (klaar.length) applyAchievementSaveData(next.prestaties); // meteen ook in zijn lopende spel, anders schrijft de volgende checkpoint het weer weg
      w.money = num(w.money, 0) + r.bonus;
      if (Number.isFinite(w._goodMoney)) w._goodMoney += r.bonus;
      w.coopVerhaalNieuw = true;
      return { status: r.status, overgeslagen: r.overgeslagen.length, bonus: r.bonus };
    } catch (e) { return null; }
  },
  herlaad(w) {
    if (!w.coopVerhaalNieuw) return false;
    w.coopVerhaalNieuw = false;
    const d = gastData();
    if (!d) return false;
    setMissionProgress(w, d.missions);
    applyStorySave(d.story);
    applyAchievementSaveData(d.prestaties); // de prestatie van de meegespeelde opdracht telt ook in zijn eigen spel (#429)
    return true;
  },
});
// De beloningen die deze gast al kreeg staan in zijn eigen save (coopbeloning.js): zijn boek begint ermee (#429).
registerGastBoek(() => gebeurtenissenVan(gastData()));

export function markDirty() {
  dirtyIn = SAVE_DEBOUNCE;
}
// Alleen geld veranderde: wacht langer, maar kort een lopende (kortere) timer niet in.
function markDirtyCash() {
  if (dirtyIn < 0) dirtyIn = CASH_DEBOUNCE;
}
// Everything that should survive a reload, without positions and other
// values that change all the time. Money and its ledger are in here (#585):
// cash from a money van or a stolen wallet changes nothing else, and without
// them that income waited for the next purchase or mission before it was saved.
// #1587: in secties, zodat een controletik maar een deel serialiseert (savecheck.js); de volgorde maakt niet uit.
const STATE_SECTIONS = [
  { naam: 'winkel', sig: () => {
    const sh = getShopSave();
    const vehicles = (sh.vehicles || []).map((o) => [o.key, o.color, o.upgrades, !!o.lost]);
    return JSON.stringify([sh.outfit, sh.ownedOutfits, sh.hair, sh.heroColor, sh.heroUpgrades, vehicles]);
  } },
  { naam: 'verhaal', sig: () => JSON.stringify([getMissionProgress(), getStorySave()]) },
  { naam: 'voortgang', sig: () => JSON.stringify([getAchievementSaveData(), getPigeonSaveData(), getSideJobSave(), getPostgameSave()]) },
  { naam: 'huis', sig: () => JSON.stringify([getFurnitureSave(), getGoalSave(), getHomeSave(), getCheatSave(), getRadioSave()]) },
  // eten (#502): een gevangen vis of een opgegeten snack is een echte wijziging; zonder dit
  // bleef de autosave stil tot de volgende aankoop of missie
  { naam: 'tellers', sig: (w) => JSON.stringify([etenSave(w),
    w.visitedLandmarks instanceof Set ? w.visitedLandmarks.size : 0, w.stats.missionsDone,
    // #790: een nieuwe wijkkaart (#726) staat in de save; zonder deze teller bleef de autosave
    // stil tot een volgende wijziging en was de kaart na een crash/force-kill weer ongezien.
    getWijkenSeen().length,
    // a new calendar day and a changed difficulty are in the save too; alone they never made the autosave dirty (#1295)
    getCalendarSave(w), getDifficultyProfile()]) },
  // geld en grootboek apart (golf3-p27): een wijziging die alleen dit raakt krijgt een langere debounce
  { naam: 'geld', geld: true, sig: (w) => JSON.stringify([w.money, w.walletInFlight || 0, getFinanceSave()]) }, // walletInFlight: the money in a save changes when a thief gets away (#1296)
];


// Save shortly, once no cutscene or respawn is running (after a respawn).
export function saveSoon(delay = 1.5) {
  missionSaveIn = missionSaveIn >= 0 ? Math.min(missionSaveIn, delay) : delay;
}

function placeAt(w, x, y) {
  const map = w.map;
  const p = hoofdspeler(w);
  // P28: na het laden van een save op een verre plek zijn de tegels er nog niet; placeNear herplaatst zodra ze binnen zijn (B1/B15)
  const spot = placeNear(map, x, y, {
    radius: [80, 800], token: 'laden',
    settled: (next, first) => {
      if (!herplaats(p)(next, first)) return;
      const c0 = w.companion;
      if (c0 && !c0.inVehicle) { const [cx, cy] = map.escapeBuilding(next.x + Math.cos(p.angle + Math.PI / 2) * 0.9, next.y + Math.sin(p.angle + Math.PI / 2) * 0.9); c0.x = cx; c0.y = cy; }
    },
  });
  const sx = spot.x, sy = spot.y;
  if (p.inVehicle) {
    const v = p.inVehicle;
    v.driver = null;
    v.speed = 0;
    p.inVehicle = null;
  }
  p.x = sx;
  p.y = sy;
  p.vx = 0;
  p.vy = 0;
  p.z = map.terrainOn ? map.terrainAt(sx, sy) : 0; // #269: on the relief (a save holds no heights: the ground under the spot)
  p.vz = 0;
  p.gz = 0;
  if (p.water && p.leaveWater) p.leaveWater(); // also the dive state (depth, air): it survived a load (audit state machines 13-12, nr. 34)
  p.water = null; p.swimming = false; p.swimTilt = 0; p.waterTime = 0;
  p.climb = null; p.climbSpot = null; p.canClimbOut = false;
  p.vault = null; p.perch = null; p.crack = null; p.crouching = false; p.airPose = 0;
  const c = w.companion;
  if (c) {
    if (c.inVehicle) { c.inVehicle.passenger = null; c.inVehicle = null; }
    const [cx, cy] = map.escapeBuilding(sx + Math.cos(p.angle + Math.PI / 2) * 0.9, sy + Math.sin(p.angle + Math.PI / 2) * 0.9);
    c.x = cx;
    c.y = cy;
    c.vx = 0;
    c.vy = 0;
    if (c.state === 'dead') { c.state = 'alive'; c.health = 100; }
  }
  // the hero car comes along when a spot near the new position is found; out in the
  // Ommeland (no city street within reach) it stays where it was instead of vanishing
  const hero = spawnHeroCarNear(map, sx, sy);
  if (hero) {
    const idx = w.vehicles.findIndex((v) => v.isHeroCar);
    if (idx >= 0) w.vehicles.splice(idx, 1);
    w.vehicles.push(hero);
  }
}

// Samen spelen: nieuw spel en het verwijderen van het actieve slot blijven geblokkeerd zolang een echte
// sessie loopt (#452). Een ander opgeslagen spel laden mag wel, maar eerst met bevestiging: de sessie
// eindigt, de voortgang wordt bewaard en pas dan wordt er geladen (cooploadrules.js, #492).
// Alleen spelen is sinds #554 een sessie van één (world.coopSolo): die telt hier als geen sessie, want er
// is geen zichtbare sessie en geen stopknop om hem te beëindigen (solo-sessie-audit H2). Alleen een echte
// sessie blokkeert dus nog: een gastheer van Samen spelen (ook in de wachtkamer) of een gast.
// #606: een gast bewaart alleen zijn eigen verdiensten in zijn eigen opgeslagen spel; het verhaal en de wereld
// zijn van de opener. De bevestiging zegt dat, zodat hij niet denkt dat het hele spel bewaard is.
export const GAST_BEWAARD_TEKST = 'Je verdiensten zijn bewaard; het verhaal van de sessie staat in het opgeslagen spel van wie het spel opende.';
export const coopSessieLoopt = (w) => !!(w && w.coopNet && !w.coopSolo);

// #1073: staat de wereld na een mislukte lading half geladen (ook de terugval faalde), dan bewaart niets
// meer tot een volgende lading slaagt: de autosave schreef anders de gemengde stand over de vorige slot.
let bewarenUit = false;
export const bewarenGeblokkeerd = () => bewarenUit;
// what the player reads when he saves by hand while saving is off: the half-loaded world, or the save that did not open at the start
let bewarenUitTekst = BEWAREN_UIT_TEKST;
export const BOOT_LADEN_MISLUKT_TEKST = 'Je opgeslagen spel kon niet worden geopend. Je speelt nu een nieuw spel dat niet wordt bewaard: je opgeslagen spel blijft heel. Open Spel, Laden om het opnieuw te proberen, of start het spel opnieuw.';

export function applySave(w, d) {
  if (!w || !d) return false;
  if (coopSessieLoopt(w)) return false;
  const m = d.v !== VERSION && migrateSave(d);
  if (m) d = m.data;
  let voor = null;
  try { voor = serialize(w); } catch (e) { voor = null; }
  const was = { loadedFromSave: w.loadedFromSave, loadCount: w.loadCount, boundSlot, lastSig, dirtyIn, missionSaveIn, playSeconds, lastMissionsDone };
  const r = laadMetTerugval((x) => applySaveRaw(w, x), d, voor, (t, e) => console.error(t, e));
  // #1295: pas na een gelukte lading weg met de laatste goede waarden (de terugvalkopie hierboven vulde ze met de oude
  // stand); anders kwam bij een struikelend onderdeel het veld van de vorige plek in de save van deze
  if (r.ok) bewarenUitTekst = BEWAREN_UIT_TEKST;
  if (r.ok) { bewarenUit = false; clearSafe(); noteRestore(); return true; }
  // niet geladen: de schrijfplek blijft die van vóór de poging (de terugval bindt de net gekozen slot
  // anders aan de stand van de oude), en de bewaartimers staan terug of, bij een kapotte wereld, uit
  w.loadedFromSave = was.loadedFromSave;
  w.loadCount = was.loadCount;
  boundSlot = was.boundSlot;
  if (r.teruggezet) {
    ({ lastSig, dirtyIn, missionSaveIn, playSeconds, lastMissionsDone } = was);
  } else {
    lastSig = null;
    dirtyIn = -1;
    missionSaveIn = -1;
  }
  if (r.kapot) {
    bewarenUit = true;
    bewarenUitTekst = BEWAREN_UIT_TEKST;
    if (w.addMessage) w.addMessage(BEWAREN_UIT_TEKST, 12, { key: 'laden-mislukt' });
  }
  return false;
}

// Gooit bij een fout in een stap; applySave beslist dan over de terugval.
function applySaveRaw(w, d) {
  {
    // what the modules registered themselves for a load (lifecycle.js; audit state machines 13-12): a mugging in progress
    // (before the money is set below), the balloon ride, the speech queue. Each in its own try/catch, a failure is logged.
    runReset('load', w);
    missionSaveIn = -1; // a "save in a moment" that was planned for the state before the load (audit nr. 39)
    // a running scene (train trip, intro) would otherwise finish against the loaded state
    skipAllCinematics();
    if (w.pigeonMode && w.pigeonActions) w.pigeonActions.stop();
    // a heli run, padel match or minigame would keep holding the player
    abortHeliRun();
    quitPadel(w);
    stopVillageMini();
    // ook de wandeling: die meldt zich niet als activiteit (active: false) en heeft een eigen quit-hook (#241)
    quitRunningActivities(w);
    // a shop menu (the village quiz is one) or a train drive would go on against the loaded state
    closeShopMenu({ save: false });
    quitTrainDrive(w);
    w.cameraOverride = null;
    w.minigameUntil = 0;
    wisInbraak(w); // de open woningen en de genomen buit van de vorige stand horen niet bij deze save (audit 13-12)
    burenLaad(w, d.buren);
    const lost = !(typeof d.money === 'number' && Number.isFinite(d.money)) && ('money' in d);
    w.money = lost ? estimateLostMoney(d) : clamp(num(d.money, 0), 0, MAX_MONEY);
    w._goodMoney = w.money;
    w.health = clamp(num(d.health, 100), 1, 100);
    w.armor = clamp(num(d.armor, 0), 0, 100);
    w.armorBag = Math.min(w.armor, clamp(num(d.armorBag, 0), 0, 100));
    const ammo = {};
    for (const [k, v] of Object.entries(d.ammo || {})) {
      if (!WEAPONS[k]) continue;
      ammo[k] = v === 'inf' ? Infinity : Math.max(0, num(v, 0));
    }
    w.ammo = ammo;
    // eten (#502): een save van vóór dit veld begint met een lege maag, zonder fout
    applyEtenSave(w, d.eten);
    applyHungerSave(w, d.honger);
    // a weapon with unlimited rounds ('inf' in the save) is kept too, not swapped for fists (#1295)
    w.weapon = WEAPONS[d.weapon] && (WEAPONS[d.weapon].ammo === Infinity || Number.isFinite(ammo[d.weapon]) || ammo[d.weapon] === Infinity) ? d.weapon : 'fists';
    for (const k of Object.keys(w.stats)) delete w.stats[k];
    Object.assign(w.stats, statsFromSave(d.stats));
    w.straatVervolg = bewaarVervolg(d.straatVervolg); // #1681
    clearActivity(w);
    if (d.character === 'tammo' || d.character === 'anita') {
      w.player.character = d.character;
      if (w.companion) w.companion.character = d.character === 'tammo' ? 'anita' : 'tammo';
    }
    if (plausiblePos(d.pos)) placeAt(w, d.pos.x, d.pos.y);
    w.wanted = 0;
    w.wantedDecayTimer = 0;
    w.pendingRespawn = null;
    setMissionProgress(w, d.missions);
    applyStorySave(d.story);
    w.visitedLandmarks = new Set(Array.isArray(d.visitedLandmarks) ? d.visitedLandmarks.filter((s) => typeof s === 'string') : []);
    // the wijk cards of this save (#726); an old save without the field takes the device list
    applyWijkenSeen(d.wijken);
    applyEventsSeenSave(d.evenementen);
    applyShopSave(w, d.shops);
    applyAchievementSaveData(d.prestaties);
    applyPigeonSaveData(d.duif);
    applySideJobSave(w, d.bijbaan);
    applyPostgameSave(d.postgame);
    applyFurnitureSave(d.meubels);
    applyFinanceSave(d.financien, w.money);
    applyVrachtSave(d.vracht);
    applyGoalSave(d.doel);
    loadStadSave(d.stad);
    loadStartwoning(d.startwoning);
    loadThuisstandSave(d.thuisstand);
    syncWoonThuis(loadMarkt(d.woningmarkt));   // de hoofdwoning staat weer in het register van homebase
    loadDagenSave(d.dagen);
    applyRadioSave(d.radio);
    applyCheatSave(d.streken, d);
    applyCalendarSave(w, d.kalender);
    // #1169: de moeilijkheid hoort bij de save; een oude save zonder veld krijgt Standaard, zonder aanpassingen. #1460: niet meer
    // legacyDifficultyLevel: dat is de spiegel van de vorige save die dit apparaat speelde, dus een oude save erfde diens niveau
    setActiveDifficulty(profileFromSave(d.moeilijkheid));
    applyFogSave(d.kaart, d); // playtest 19-12: de ontdekte kaart; een oude save krijgt een afgeleide kaart, nooit een lege
    applyHomeOnLoad(w, d);
    // de beloningen die al in deze save staan (#429): wie later weer aansluit telt ze niet nog eens
    const coopIds = gebeurtenissenVan(d);
    w.coopBoek = coopIds.length ? maakBoekhouding(coopIds) : null;
    playSeconds = Math.max(0, num(d.speeltijd, 0));
    legacyCardSeen = d.legacyCardSeen === true;
    // 11-12: het spel van deze save (een oude save krijgt nu een id, dat met de volgende save meegaat) en een nieuwe speelbeurt
    spelId = geldigSpelId(d.spelId) ? d.spelId : nieuwSpelId();
    speelbeurt = nieuwSpelId();
    w.loadedFromSave = true;
    w.loadCount = (w.loadCount || 0) + 1;
    // a save of the first version of the story (savemigrate.js, migration 9): say what stayed and what starts over
    if (d.oudGemigreerd) {
      w.addMessage(OUD_GEMIGREERD_TEKST, 14);
      saveSoon(3);
    }
    w.messages = w.messages.filter((m) => !m.text.startsWith('Je begint bij'));
    restoredMoney = lost ? w.money : -1;
    if (lost) saveSoon(3);
    lastMissionsDone = w.stats.missionsDone;
    dirtyIn = -1;
    lastSig = null;
    bindSlot();
    return true;
  }
}

export function loadLatestSave(w = world) {
  const info = readSaveInfo();
  if (!info.data || !applySave(w, info.data)) return false;
  if (info.state === 'hersteld') afterLoad(w, info);
  else w.addMessage('Laatste savegame geladen', 3);
  return true;
}

// Boot: the save written last, with the same recovery message when the slot came from its
// recovery copy instead of its own save (#590).
export function loadBootSave(w = world) {
  const info = readSaveInfo();
  if (!info.data) return false;
  if (!applySave(w, info.data)) {
    // Audit state machines 13-12, nr. 2: the save is there but did not load. The world is then the fresh game the boot
    // built (the rollback put it back), and the write slot is still the slot of that save: the first autosave or closing
    // the window wrote a new game over it. Nothing is saved until a load succeeds (applySave turns it on again).
    if (!coopSessieLoopt(w)) {
      bewarenUit = true;
      bewarenUitTekst = BOOT_LADEN_MISLUKT_TEKST;
      if (w && w.addMessage) w.addMessage(BOOT_LADEN_MISLUKT_TEKST, 20, { key: 'laden-mislukt' });
    }
    return false;
  }
  afterLoad(w, info);
  return true;
}

const DISK_SVG = icoon('opslaan', { maat: 18 }); // F6: Phosphor via icons.js

// #1460: de chip zei bij elke opslag "Opgeslagen"; wat de speler zelf bewaart heet zo, de rest is de autosave
export const saveToastText = (manual) => (manual ? 'Opgeslagen' : 'Automatisch opgeslagen');
function showToast(manual = false) {
  if (!toastEl) return;
  // Een geslaagde save haalt de storingsstand weg (#985 punt 8).
  saveBroken = false;
  toastEl.classList.remove('hud-saved-broken');
  toastEl.innerHTML = DISK_SVG + `<span>${saveToastText(manual)}</span>`;
  toastEl.classList.add('visible');
  toastTimer = TOAST_S;
}

// #985 punt 8: "Opslaan mislukt" kwam elke twintig seconden terug zonder oorzaak of uitweg, en
// binnen een menu was het 3,5 s tekst onderin: een speler kon uren doorspelen zonder te weten dat
// er niets bewaard werd. Nu één uitleg met de reden en de uitweg, en daarna een blijvend chipje in
// de HUD dat pas weggaat als een save lukt.
// De laatste reden (gewone taal) waarom opslaan niet lukte, voor het pauzemenu.
let lastFailText = '';
export const saveFailReason = () => lastFailText;
function markSaveBroken(reason) {
  lastFailText = reason;
  if (toastEl) {
    toastEl.innerHTML = BROKEN_SVG + '<span>Niet opgeslagen</span>';
    toastEl.classList.add('visible', 'hud-saved-broken');
    // De tooltip draagt de geruststelling, zodat de melding zelf binnen het HUD-tekstbudget blijft.
    toastEl.title = `${reason}. Je spel blijft staan zolang dit venster open is.`;
  }
  // Het chipje blijft staan: geen aflopende timer zolang de opslag stuk is.
  toastTimer = 0;
  if (saveBroken) return;
  saveBroken = true;
  if (world && world.addMessage) {
    world.addMessage(`Opslaan lukt niet: ${reason}. Maak ruimte vrij in je browseropslag.`, 8, { key: 'save-broken', exact: true });
  }
}
const BROKEN_SVG = icoon('waarschuwing', { maat: 18 }); // F6: Phosphor via icons.js

export function initSaveGame(w) {
  world = w;
  lastMissionsDone = w.stats.missionsDone;
  setSlotWriteErrorHandler((err) => { markSaveBroken(saveFailText(err)); });
  const hud = document.getElementById('hud');
  if (hud && !toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'hud-saved';
    toastEl.setAttribute('role', 'status');
    toastEl.innerHTML = DISK_SVG + '<span>Opgeslagen</span>';
    hud.appendChild(toastEl);
  }
  // #985 punt 9: snelopslaan met F5. Elke save kostte Escape › Spel › Opslaan, en F5/F9 zijn
  // vrij. F5 is bovendien de toets die een browser gebruikt om de pagina te herladen, dus die
  // moet worden tegengehouden; anders kost een snelopslag je juist je voortgang.
  if (!quickSaveBound && typeof document !== 'undefined') {
    quickSaveBound = true;
    const notifyQuickSave = (saved) => {
      if (saved && world.addMessage) world.addMessage('Snel opgeslagen', 2, { key: 'snelopslaan' });
      // 11-12: de snelle save staat ook bij Laden (één per spel, elke F5 overschrijft hem); een gast bewaart alleen zijn verdiensten
      if (saved && world.coopRole !== 'client') bewaarStand(world, { snel: true }).then((r) => { if (!r.ok && r.why !== 'geen-store') logError('warn', 'Snelle savegame niet bewaard: ' + r.why); });
    };
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'F5' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!world || !document.body.classList.contains('game-started')) return;
      if (closeSaveOff) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
      e.stopPropagation();
      if (isIdbSlotMode()) saveGameAsync(world, { toast: true, manual: true }).then(notifyQuickSave);
      else notifyQuickSave(saveGame(world, { toast: true, manual: true }));
    });
  }
  // a phone kills a backgrounded app without warning: save when the page goes to the background (#227)
  if (!hiddenSaveBound && typeof document !== 'undefined') {
    hiddenSaveBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !closeSaveOff && world && document.body.classList.contains('game-started')) saveGame(world, { toast: false });
    });
    // Closing the window or the tab does not always fire a visibility change (#584): pagehide and
    // beforeunload do, and they run while the page can still write, so the last position, playtime
    // and money survive a close. Both events share one save per unload; a page restored from the
    // back/forward cache gets a fresh chance on its next leave (#584).
    if (typeof window !== 'undefined') {
      let leaveSaved = false;
      const saveOnLeave = () => {
        if (leaveSaved || closeSaveOff) return;
        leaveSaved = true;
        if (world && document.body.classList.contains('game-started')) saveGame(world, { toast: false, unload: true });
      };
      window.addEventListener('pagehide', saveOnLeave);
      window.addEventListener('beforeunload', saveOnLeave);
      window.addEventListener('pageshow', () => { leaveSaved = false; });
    }
  }
}
let hiddenSaveBound = false;
let quickSaveBound = false;   // #985 punt 9: F5 luistert maar één keer

// Samen spelen (#448): elke speler (ook een gast, in zijn eigen save) schrijft zijn voortgang elke minuut en na elke gelukte opdracht weg,
// ook achter het pauzemenu; een sessie die wegvalt of crasht kost dan hooguit een minuut.
// #569: alleen in een echte sessie met een andere kant. Alleen spelen is sinds #554 intern een sessie van één
// (coopRole 'host'), maar het hoort zijn eigen save-momenten te houden: geen checkpoint elke minuut.
const coopCheckpoint = maakCheckpoint();
function coopCheckpointTik(dt, w) {
  if (!w.coopRole || !w.coopNet || w.coopSolo) { coopCheckpoint.reset(); return; }
  coopCheckpoint.opdrachtGelukt(w.stats ? w.stats.missionsDone : 0);
  const bezig = isCinematicActive() || w.pendingRespawn || w.health <= 0;
  if (coopCheckpoint.tik(dt, bezig)) saveGame(w, { toast: false });
}

// #655: na een mislukte gast-save pas na de backoff opnieuw proberen
let guestRetryAt = 0;
export function updateSaveGame(dt, w) {
  world = w;
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) toastEl.classList.remove('visible');
  if (!document.body.classList.contains('game-started')) return;
  coopCheckpointTik(dt, w);
  // Een gast bewaart zijn verdiensten meteen, ook achter het pauzemenu (#452, punt 19): het geld staat
  // dan in zijn eigen save voordat hij verder speelt of de sessie wegvalt.
  if (w.coopRole === 'client' && w.coopVerdiend > 0 && guestRetryDue(Date.now(), guestRetryAt)) {
    guestRetryAt = saveGuestEarnings(w) ? 0 : Date.now() + GUEST_RETRY_MS;
  }
  if (w.paused) return;
  if (restoredMoney >= 0) {
    w.addMessage(`We hebben je geld hersteld: ${geldEuro(restoredMoney)}`, 6, { key: 'money-restored' });
    restoredMoney = -1;
  }
  playSeconds += dt;
  // #1295: tijdens een reisrit schrijft saveGame niets (en meldt toch true); de autosave wacht dus tot de rit voorbij is,
  // anders was hij verbruikt en bleef een wijziging van vlak voor de rit liggen tot de volgende wijziging
  const busy = isCinematicActive() || w.pendingRespawn || w.health <= 0 || !!w.ritBezig;

  if (w.stats.missionsDone > lastMissionsDone) {
    lastMissionsDone = w.stats.missionsDone;
    missionSaveIn = MISSION_SAVE_DELAY;
  }
  if (missionSaveIn >= 0) {
    missionSaveIn -= dt;
    // 11-12: na een missie komt er een nieuwe automatische save bij (autoPunt), niet alleen een bijgewerkte
    if (missionSaveIn < 0 && !busy) { if (!retryGiveUp(getActiveSlotStorage()) && !saveGame(w, { autoPunt: true })) noteSaveFailed(); }
    else if (missionSaveIn < 0) missionSaveIn = 0.5;
  }

  checkTimer -= dt;
  if (checkTimer <= 0) {
    checkTimer = STATE_CHECK_S / STATE_SECTIONS.length;
    const t = volgendeTik(STATE_SECTIONS, lastSig, checkIdx, w);
    lastSig = t.sigs; checkIdx = t.volgende;
    if (t.verdict === 'geld') markDirtyCash(); else if (t.verdict === 'andere') markDirty();
  }
  if (dirtyIn >= 0) {
    dirtyIn -= dt;
    if (dirtyIn < 0) {
      if (busy) dirtyIn = 1;
      else if (!retryGiveUp(getActiveSlotStorage()) && !saveGame(w)) noteSaveFailed();
    }
  }
}

registerSaveGame(saveGame);
registerSaveTimers(markDirty, saveSoon);
onSeenChange(() => markDirty()); // G16: een nieuw gezien evenement komt mee met de volgende autosave

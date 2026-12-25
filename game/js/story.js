// Story director: walks the arc in storyarc.js. It keeps the guided route
// (world.storyGuide, used by routing.js when the player has no waypoint of
// their own) on the next step, sends a short phone message about why, pays a
// voorschot when a purchase is out of reach, offers "Sla deze missie over"
// after a failure and shows the "Wordt vervolgd" card where the built part
// of the story ends. Each step says who the player controls (step.player):
// Tammo and Tessa trade places at its start, behind a short fade. After the
// built story the last step's character stays.

import { noteMoney } from './finance.js'; // #1460: elke post met een naam in het kasboek
import { getSettings } from './settings.js'; // Leestijd (Instellingen) geldt ook voor verhaalregels zonder stem
import { MISSION_IDS, STEPS, STEP_BY_ID, PARTS, CLUES, WHY, CHARACTERS, SPEAKERS, stepAvailable, missionIndexOf, computeMoneyTimeline, partNumber, stepDone, stapAfgeleidGedaan, chainHeld, chainExempt, nextStoryStep, passedBetweenSteps, chapterLineMigrate, CHAPTER_LINE_FLAG, keepSavedFlag, FINALE_PART, ELECTIVE_FLAG, electiveMigrate, openElectives, setElectiveMode } from './storyarc.js';
import { KISS_STEP_ID } from './romancepace.js';
import { ontvang } from './economy.js';
import { frameBudget, SYS } from './framebudget.js';
import { tickStoryTravel, rideWith } from './storytravel.js';
import { askTravel, travelPromptOpen } from './reispanel.js';
import { tickOvHint } from './ovhintlive.js';
import { laadBlokkade, wachtRegel, openingVoorIedereenOver } from './multiplayerloadsync.js'; import { gateOn, startSamenAan } from './coopgate.js'; import { markeerStartStap } from './multiplayerlaunchtiming.js';
import { startMeerijden } from './reisrit.js';
import { FLAGS } from './devflags.js';
import { setMeetHook } from './namecard.js';
import { displayName } from './speakers.js';
import { queueStoryContact } from './storycontact.js';
import { withValidity, setValidityContext } from './validity.js';
import { isCallActive } from './phonefeed.js';
import { SMS_SAY } from './smsvoice.js';
import { playClueSting } from './audio.js';
import { lineVoiceFor, NARRATOR } from './linevoice.js';
import {
  setMissionHooks, setNextMission, isMissionActive, isMissionCompleted, markMissionCompleted, getMissionDefs,
  unmetRequirement, requirementMet, requirementPlace, isNight, setMissionProgress, getMissionProgress, missionDebug,
  activeMissionIndex, failActiveMission, cancelActiveMission, rideFirst,
} from './missions.js';
import { getShopVisits, getShopsForRender, grantStoryItem, shopEntryOf } from './shops.js';
import { shopSpot } from './shopentry.js';
const DOOR_NEAR_M = 30; // m van de winkelmarker: dichterbij wijst de gids naar de deur van een inloopwinkel (binnen: naar de toonbank)
import { getPigeonFlight, stopPigeonMode } from './pigeonmode.js';
import { isHeliRunActive, abortHeliRun } from './helirun.js';
import { jumpPrep, jumpSpot, openRond } from './storyjump.js';
import { quitTrainDrive } from './traindrive.js'; // a jump out of a train drive (storyjump.js quitTrain)
import { remindDue, remindText } from './storyremind.js';
import { stepDoel, doelInZin } from './stepdoel.js'; import { warpGasten } from './groepwarp.js';
import { isLoopbaanGestart, getProfiel as getLoopbaanProfiel } from './loopbaanlive.js';
import { maybeCareerCards } from './loopbaankaarten.js';
import { shouldShowCareerChoice, handleCareerChoice, momentKey, isCalmCareerMoment, careerIntroNote, careerIntroHint } from './career_choice.js';
import { getMomentsForStep } from './career_choice_data.js';
import { loadCareerChoiceProfile, recordChoice, saveCareerChoiceProfile, getSeenMoments, getLaterList } from './career_choice_save.js';
import { showCareerChoiceCard, injectCareerChoiceStyles } from './career_choice_ui.js';
import { registerChainHost, startCareerChain as startChainFor } from './career_chains.js';
import { chainOfVak } from './career_chains_data.js';
import { EARLY_OFFERS, EARLY_OFFERED_FLAG, earlyOffer, earlyStatus, startEarly, earlyBegun, earlyPayFactor, earlyText, earlyReached } from './career_early.js';
import { JUMP_M } from './loadlogic.js';
import { buildingAt, withTiles } from './tileplace.js';
import { waterAt } from './waterlevels.js';
import { purchaseCount, storyBuyLabel } from './storyshop.js';
import { getPigeonSpotsForRender } from './pigeonspots.js';
import { getSideJobList } from './sidejobs.js';
import { sideJobPlek } from './bijbaananker.js';
import { doelMetPlek } from './doelplek.js'; // #1682
import { placeNameAt } from './regions.js'; // #1682: de plaats bij een bijbaandoel
import { applySwitchHook } from './karakterbonus.js';
import { stepPay } from './story_pay.js';
import { milestoneCard, MILESTONE_BONUS } from './story_pace.js';
import { chapterOf as planChapterOf, CHAPTERS as PLAN_CHAPTERS, chapterLabel } from './storysteps.js';
import { showBigMoment, rijdendVan } from './bigmoment.js';
import { getGaragesForRender } from './garages.js';
import { inHomeFlat, getHomeForRender, flatStage, homeSpawnPoint, setVerhaalThuisBron, stepOutForCutscene, backUpAfterCutscene } from './home.js';
import { stepPlaysAtHome } from './spawnbinnen.js';
import { isShopOpen } from './shopui.js';
import { assistActive, canOfferBannerHelp, toggleLightAssist, maybeOfferHelp, noteStepCleared } from './assistlive.js';
import { isPadActive } from './gamepad.js';
import { isTouchUi } from './touchui.js';
import { playCinematic, isCinematicActive, skipCinematic, sinceCinematic, isBannerUp, setOpeningDueProbe, setOverslaanHaak, setHulpHaak } from './cinematics.js';
import { playScript } from './cutscenehost.js';
import { roofAt } from './camerapath.js';
import { isInWater } from './util.js';
import { openingActs, END_CARD, flatScene } from './cutscenes.js';
import { refreshDayNight } from './daynight.js';
import { getTrainTripCount, getStationsForRender } from './stationtravel.js';
import { getEierballen } from './achievementtracker.js';
import { queueFjordReveal, getChallengeProgress, isChallengeActive } from './postgame.js';
import { isUnlocked, getStat, hasUnique } from './achievements.js';
import { variantVanDoel, werkStat, zetVariantHaak } from './heliwerk.js';
import { HERKENNINGSPUNTEN } from './herkenningspunten.js';
import { wgsToWorld } from './rdnew.js';
import { vakVanBaan, vakInfo } from './loopbaan.js';
import { gatherCreditsStats, creditsStatRows } from './creditsstats.js';
import { shotNames } from './oudwoudescene.js';
import { registerMusicProbe } from './scenariomusic.js';
import { endingProgress, creditsDue, endingLeftText, creditsMoment, aftitelingDue } from './ending.js';
import { getPadelMatchCount, getPadelSpotsForRender, getPadelNavBaan } from './padel.js';
import { padelStapVoortgang } from './padelstatus.js';
import { FUN_GOALS, initStoryFun, updateStoryFun, storyFunDone, storyFunBusy, hideoutStep, hideoutChoices, playStepScene } from './storyfun.js';
import { EIKEA_GOALS, updateStoryEikea, waiveEikea, initStoryEikea } from './storyeikea.js';
import { THIRD_PARTY_CARDS } from './credits.js';
import { REMEMBRANCE } from './beppe_texts.js';
import { SERIES, GAME_TITLE, STORY_TITLE } from './logo.js';
import { registerNarrative, mayStart, narrativeBusy, narrativeState } from './narrative.js';
import { storyLines, talkLines, radioContacts, appsAt, storyDataReady, readingTime, scene as storyScene, allScenes, ensureStoryAct, ensureStoryForStep, hasUnloadedRadioContacts, scenesReady, onStoryReady } from './storytext.js';
import { openingRaaktWereld, openingBlockers, openingCover, groepInSpel, openingIsNext, openingActEnd, openingFinish, openingReplayBlockers, openingReplayGate, openingGroepOverslaan } from './openingstart.js';
import { updateStoryTalk, stopTalk, playTalk, talkActive } from './storytalk.js';
import { bridgeActive } from './storybridgerun.js';
import { milestoneFlagsFor, milestoneFlagsForDone } from './storymilestones.js';
import { isWaitKey, waitInfo } from './waitstep.js';
import { groepAkkoord } from './coopgroep.js';
import { nieuwStall, stepStall, decideAssist, stepHasPlace, stepCanBeGated, NEAR_GOAL_M, NEAR_RING_M, SOFTLOCK_TEXT, needsAsk, declineStall, inputTrying, ASK_TIMEOUT_S } from './softlock.js';
import { playerBusy } from './busy.js';
import { freeSwapBlock, otherOfDuo, FREE_SWAP_KEY, FREE_SWAP_HINT, inSamenSessie } from './freeswap.js';
import { setNoticeScopeSource } from './notifyqueue.js';
import { recapLinesFor, earlyAnchorFor } from './storyrecap.js';
import { DOSSIERS } from './characterdossiers.js';
import { stepTip } from './steptips.js';
import { SKIP_OFFER_S, SKIP_GATED_S, skipPay, stepNoSkip, skipEarned as skipEarnedBy, skipBlockers, skipExplain } from './storyskip.js';
import { getDifficultyLevel, storyModeOn, scaleIncome } from './difficulty.js';
import { souvenirVoor, souvenirVlag } from './souvenirs.js';
import { progressFrom, newGate, stampGate, gateHint, worldOpen } from './unlockgate.js';
import { makeReisGoals, sceneTriggerR, reisPlace } from './storyreis.js'; import { getVoetbalTelling } from './football_count.js';
import { plakjesState } from './plakjes.js';
import { registerStoryQueries } from './storyquery.js';
import { registerGrowthSource } from './homegrowthlive.js';
import { isLastMissionOfDay } from './calendar.js';
import { DAY_CLOSE_FLAG } from './missionduo.js';
import { hoofdspeler } from './players.js';

import { devWarn } from './devwarn.js';
import { braceKeysHtml } from './keycap.js';
import { dienstRang } from './dienstrang.js';
import { basesToSave, basesFromSave, restoreBase } from './storybase.js';
// Rikus' Radio Nachtstreek studio (radiostudio.js, three.js from the CDN) for the
// recaps and the epilogue; loaded lazily so Node checks can import this file.
let studioMod = null, sceneMod = null;
import('./radiostudio.js').then((m) => { studioMod = m; }).catch(() => {});
import('./scene3d.js').then((m) => { sceneMod = m; }).catch(() => {});
// The set of the farewell in Oudwoude (oudwoude.js, three.js from the CDN) and, for the credits' own numbers, the play time and the snack van;
// lazy like the studio, and only in the browser, so Node checks can import this file.
let oudMod = null, saveMod = null, bezitMod = null;
import('./oudwoude.js').then((m) => { oudMod = m; }).catch(() => {});
if (typeof window !== 'undefined') {
  import('./savegame.js').then((m) => { saveMod = m; }).catch(() => {});
  import('./bezitlive.js').then((m) => { bezitMod = m; }).catch(() => {});
}

function openStudio() {
  const scene = sceneMod && sceneMod.getScene && sceneMod.getScene();
  if (!studioMod || !scene || !world) return null;
  const p = hoofdspeler(world);
  const s = studioMod.buildRadioStudio(p.x, p.y);
  scene.add(s.group);
  return s;
}

const LEAD_DELAY = 3;
const LEAD_AFTER_SCENE = 2.5;
const SAY_AFTER_LEAD = 7;
const GUIDE_EVERY = 2.5;
const REMIND_AFTER = 300;
// de regels voor overslaan staan zuiver in storyskip.js (SKIP_*, 29-11)
const HOME_SCENE_AFTER = 2.5;
const HOME_ASK_AGAIN_S = 60; // na een nee van de groep vraagt het verhaal pas na zoveel seconden opnieuw om te wachten
const NIGHT_HOUR = 23.9;
const SWAP_FADE = 0.45;
const SWAP_CALM = 1.2;
const SWAP_CARD_WAIT = 8;
const SWAP_MAX_WAIT = 8;

let world = null;
let ready = false;
let els = null;
const state = freshState();
let rt = freshRuntime();
let careerChoiceProfile = null;  // Loopbaan-keuze profiel (geladen uit localStorage)
const careerChains = {};  // Actieve loopbaanketens per loopbaan (stub voor #1393, wordt later uitgebreid)

function freshState() {
  // gate: de ontgrendelpoort (unlockgate.js, #1131); undefined = een oude save, alles open (migratieregel)
  // flags: a new game is made with the chapter line (storyarc.js CHAPTER_LINE_FLAG); only an older save lacks it and is read in the old order once
  return { done: new Set(), skipped: new Set(), fails: {}, waived: new Set(), voorschot: new Set(), cards: new Set(), flags: new Set([CHAPTER_LINE_FLAG, ELECTIVE_FLAG]), gate: undefined, pick: null }; // pick: the kan-stap picked in Te doen (G12), null = the story itself
}

function freshRuntime() {
  return { gifts: {}, cur: undefined, enteredAt: 0, leadAt: -1, sayAt: -1, reminded: false, base: {}, guideT: 0, skipUntil: -1, skipAskUntil: -1, cardPending: null, nightWait: false, flatSince: -1, voorschotT: 0, lastPlayer: null, recapPending: null, milestonePending: null, newClues: new Set(), clueToasts: [], careerChoicePending: null, bases: new Map(), led: new Set() }; // G12: a step keeps its progress across a kan-stap (bases), its lead comes once (led)
}

const STORY_VALID = { ttl: 300, step: true };
const who = (k) => (k === 'T' ? 'Tammo' : k === 'A' ? 'Anita' : k);

function phone(from, text, duration = 6, say = undefined, silent = false) {
  // refs #171: a story text that waits for the player is dropped once its step is over or it is five minutes late
  if (world && world.phoneNotifications) world.phoneNotifications.push(withValidity({ from, text, duration, say, story: true, ...(silent ? { silent: true } : {}) }, STORY_VALID));
}

// Map story PARTS keys to numeric act bundles (storydata/act-1.json .. act-6.json).
const PART_ACT = { kop: 1, romp: 2, staart: 3, zuid: 4, ontzet: 5, nazomer: 6 };

function ensureStepActLoaded(step) {
  if (!step) return ensureStoryAct(1);
  if (step.end) return ensureStoryAct(PART_ACT[step.end] || 5);
  const fallbackAct = PART_ACT[step.part] || 1;
  return ensureStoryForStep(step.id, { fallbackAct });
}

// Trigger loading of the story index, active act bundle, and voice shards for the current step.
export function ensureStoryReadyForCurrentStep() {
  return ensureStepActLoaded(rt.cur || currentStep());
}

// The new arc (storyarc_nieuw.js, storytext.js): the Nachtstreek fragments and the silent app texts of the
// script that hang on a step, at its start or after it. App texts show as a phone card and are never read
// aloud. Sent once per save (a flag), so loading mid-step does not repeat them.
function sendScript(step, at) {
  if (!storyDataReady(step.id) || hasUnloadedRadioContacts(step.id, at)) { ensureStepActLoaded(step); return; }
  const key = `script:${step.id}:${at}`;
  if (state.flags.has(key)) return;
  state.flags.add(key);
  for (const c of radioContacts(step.id, at)) {
    if (c.lines.length) queueStoryContact(withValidity({ via: 'radio', from: 'rikus', on: 'after', mood: 'night', caller: '', lines: c.lines }, { ttl: 600, step: true }));
  }
  for (const a of appsAt(step.id, at)) phone(a.from, a.text, 7, undefined, true);
}

// A homeScene that names a script scene (storyarc_nieuw.js): its lines from the script, [who, text, { tag }]
function homeSceneOf(step) {
  const h = step.homeScene;
  if (!h || !h.id) return h || null;
  if (!scenesReady(h.id)) return { ...h, lines: [] };
  return { ...h, lines: storyLines(h.id).map(([k, text, o]) => [k === 'V' ? 'rikus' : k, text, { tag: o.tag }]) };
}

function missionIdx(step) {
  return step && step.kind === 'mission' ? missionIndexOf(step.mission) : -1;
}

// --- which step is next ----------------------------------------------------------

// A step that names a loopbaan (#431) counts as done once every loopbaan it names has begun: the player may start
// one earlier on their own (its own startplek or the Loopbaan menu) and the story then passes that step. It is derived
// from the loopbaan (storyarc.js stapAfgeleidGedaan; the next save records it) and the order of the steps is
// untouched. Without an entered step (a save loaded mid-mission) the running mission keeps its step open.
function activeMissionStep() {
  if (!isMissionActive()) return null;
  const i = activeMissionIndex();
  return STEPS.find((s) => s.kind === 'mission' && missionIdx(s) === i) || null;
}
// The step the player is on, if any: that one is never made done by a loopbaan begun while they are on it.
function onStepId() {
  const on = rt.cur && !rt.cur.end ? rt.cur : activeMissionStep();
  return on ? on.id : null;
}
const doneId = (id) => {
  if (state.done.has(id)) return true;
  return stapAfgeleidGedaan(STEP_BY_ID.get(id), isLoopbaanGestart, onStepId());
};

function isDone(step, k) {
  return stepDone(k, doneId, isMissionCompleted);
}

// The next step to play, or { end: part } where the built story stops. Deel 4 (PARTS.*.after) starts once the finale card has played.
export function currentStep() {
  return nextStoryStep(doneId, isMissionCompleted, (part) => state.cards.has(part), null, { pick: state.pick });
}
// The step of the story itself, without a picked kan-stap: the unlock gate, playing ahead and the early careers follow the story, not a side step.
function mainStep() {
  return nextStoryStep(doneId, isMissionCompleted, (part) => state.cards.has(part));
}

// --- kan-stappen (G12, kwaliteitsronde 0.70, #1460) ----------------------------------------------------------------------------
// A kan-stap (storyarc_nieuw.js ELECTIVE_STEP_IDS) is not needed for the story. Once the story has passed it, it is open in Te doen; picking it
// makes it the step the story plays now (with its lead, scene and reward), and the story goes on where it was when it is done or when the player
// goes back (clearElectivePick). Samen spelen: per speler, in the player's own story and save (#429).
const openElectiveIds = () => openElectives(doneId, isMissionCompleted, (part) => state.cards.has(part));
export function getOpenElectives() {
  return openElectiveIds().map((id) => {
    const s = STEP_BY_ID.get(id), at = s.goal && Array.isArray(s.goal.at) ? wgsToWorld(s.goal.at[0], s.goal.at[1]) : null;
    return { id, title: s.title, part: s.part, lead: s.lead ? s.lead[1] : '', to: (s.goal && s.goal.to) || '', type: s.goal ? s.goal.type : null, x: at ? at[0] : null, y: at ? at[1] : null, picked: state.pick === id };
  });
}
export const getElectivePick = () => state.pick || null;
export function pickElective(id) {
  if (isMissionActive() || !openElectiveIds().includes(id)) return false;
  state.pick = id;
  curCache = null;
  return true;
}
export function clearElectivePick() {
  if (!state.pick) return false;
  state.pick = null;
  curCache = null;
  return true;
}
export const storyMainTitle = () => { const s = mainStep(); return s && !s.end ? s.title : ''; };

// --- goals of activity steps --------------------------------------------------------

function nearest(list, from) {
  let best = null, bd = Infinity;
  for (const q of list) {
    const d = Math.hypot(q.x - from.x, q.y - from.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

const jobIds = (st) => (Array.isArray(st.goal.job) ? st.goal.job : [st.goal.job]);
const jobRounds = (st) => getSideJobList().filter((x) => jobIds(st).includes(x.id)).reduce((n, j) => n + (j.rounds || 0), 0);
const eggsFound = () => getEierballen().filter((e) => e.found).length;

// het aantal rondes, treinritten, wedstrijden of trainingen dat een dienst telt (GOALS.dienst)
function dienstTelling(st) {
  const t = st.goal.telling;
  if (t === 'wedstrijd' || t === 'training') return getVoetbalTelling()[t];
  if (t === 'trein') return getTrainTripCount();
  // Lucht (29-11): het aantal heli-ritten van deze speler (achievements stat heliRuns). Sinds golf 4 telt een stap met een eigen variant (ambulance,
  // rondvlucht, luchtfoto, spandoek, proefvlucht) alleen de ritten van die soort (heliwerk.js); een stap zonder variant telt alle ritten.
  if (t === 'vlucht') { const wv = variantVanDoel(st.goal); return getStat(wv ? werkStat(wv) : 'heliRuns'); }
  return jobRounds(st);
}
// de teller van nu bij een stap met herhalingen (storybase.js): rondes, ritten of potjes
function stapTelling(st) {
  const t = st && st.goal ? st.goal.type : '';
  if (t === 'dienst') return dienstTelling(st);
  if (t === 'sideJob') return jobRounds(st);
  if (t === 'train') return getTrainTripCount();
  if (t === 'padel') return getPadelMatchCount();
  return NaN;
}
function dienstScene(id) {
  onStoryReady(id, () => {
    if (playStepScene(world, id, storyLines(id, {}))) return;
    playTalk(talkLines(id, {}), { id: 'reis:' + id, delay: 1.5 });
  });
}
const landmarksIn = (st) => {
  const [cx, cy] = wgsToWorld(st.goal.at[0], st.goal.at[1]);
  return HERKENNINGSPUNTEN.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= st.goal.r);
};

const GOALS = {
  // goal.buy: only buying one of those items counts (goal.have: or walking in
  // while already owning that weapon); without it, walking in is enough
  shop: {
    begin: (st, b) => { b.visits = getShopVisits(st.goal.shop); b.bought = purchaseCount(st.goal.buy); },
    met: (st, b) => {
      const visited = getShopVisits(st.goal.shop) > (b.visits ?? Infinity);
      if (!st.goal.buy) return visited;
      return purchaseCount(st.goal.buy) > (b.bought ?? Infinity) || (visited && !!st.goal.have && (world.ammo[st.goal.have] || 0) > 0);
    },
    place: (st) => nearest(getShopsForRender().filter((s) => s.type === st.goal.shop), hoofdspeler(world)),
  },
  require: {
    met: (st) => requirementMet(world, st.goal.req),
    place: (st) => requirementPlace(world, st.goal.req),
  },
  pigeon: {
    met: (st) => { const f = getPigeonFlight(); return !!f && f.score >= st.goal.score; },
    place: (st) => getPigeonSpotsForRender().find((s) => s.id === st.goal.spot) || nearest(getPigeonSpotsForRender(), hoofdspeler(world)),
  },
  sideJob: {
    begin: (st, b) => { b.rounds = jobRounds(st); },
    met: (st, b) => jobRounds(st) >= (b.rounds ?? Infinity) + Math.max(1, Math.floor(st.goal.rounds || 1)),   // goal.rounds: dat aantal rondes achter elkaar (40-uurbrief 29-11)
    place: (st) => { const j = nearest(getSideJobList().filter((x) => jobIds(st).includes(x.id)), hoofdspeler(world)); return j ? sideJobPlek(j) : null; },
  },
  // waiting for the dark happens at home; a step with a homeScene (k-nacht) plays it first
  night: {
    met: (st, b) => isNight(world) && (!st.homeScene || !!b.homeScene),
    place: () => homePlace() || nearest(getGaragesForRender(), hoofdspeler(world)),
  },
  // a quiet evening in the flat: go home, go up, the step's homeScene plays
  home: {
    met: (st, b) => !!b.homeScene,
    place: () => homePlace(),
  },
  train: {
    begin: (st, b) => { b.trips = getTrainTripCount(); },
    met: (st, b) => getTrainTripCount() > (b.trips ?? Infinity),
    place: () => nearest(getStationsForRender(), hoofdspeler(world)),
  },
  padel: {
    begin: (st, b) => { b.matches = getPadelMatchCount(); },
    met: (st, b) => !!padelStapVoortgang(st, b, getPadelMatchCount())?.klaar,
    place: () => getPadelNavBaan(hoofdspeler(world), world.time) || nearest(getPadelSpotsForRender(), hoofdspeler(world)),   // #1546: niet naar een baan die nog in cooldown is
  },
  // Loopbaanhoofdstukken (H6, H7, H8, H10; docs/verhaal/nieuw/09-script-u40-loopbanen.md): een dienst. Eerst naar de plek (st.goal.at, de scene
  // st.goal.scene speelt bij aankomst), dan `rounds` rondes van de bijbaan `job` (of `rounds` treinritten, wedstrijden of trainingen: goal.telling),
  // dan het rangmoment (st.goal.rang, een scene) en de stap is af. De teller begint bij aankomst: rondes van daarvoor tellen niet mee.
  // Samen spelen: de stap is per speler (#429); de rondes tellen in de eigen bijbaan van deze speler.
  dienst: {
    begin: (st, b) => { b.phase = 'reis'; b.base = 0; },
    met: (st, b) => {
      const sp = hoofdspeler(world);
      if (!sp) return false;
      const g = st.goal;
      const busy = isMissionActive() || isCinematicActive() || narrativeBusy() || !!world.pigeonMode || !!world.pendingRespawn;
      if (b.phase === 'reis') {
        const p = sp.inVehicle || sp;
        const d = reisPlace(st);
        if (Math.hypot(p.x - d.x, p.y - d.y) > sceneTriggerR(st)) return false; // #1523: de scène begint bij het doel, niet binnen de ruime aankomststraal
        b.phase = 'werk'; b.base = dienstTelling(st);
        if (g.scene) dienstScene(g.scene);
        return false;
      }
      if (b.phase === 'werk') {
        if (dienstTelling(st) < b.base) b.base = dienstTelling(st); // een oude save: de teller van deze soort begint bij nul
        if (dienstTelling(st) - b.base < Math.max(1, Math.floor(g.rounds || 1))) return false;
        b.phase = 'klaar';
      }
      return dienstRang(b, g, busy, dienstScene);   // het rangmoment wacht tot het kalm is en speelt één keer (AI-review 30-11)
    },
    place: (st, b) => {
      if (b && b.phase === 'werk' && !st.goal.telling && st.goal.job) { const j = nearest(getSideJobList().filter((x) => jobIds(st).includes(x.id)), hoofdspeler(world)); if (j) return sideJobPlek(j); }
      return reisPlace(st);
    },
  },
  // M00 (new arc): the opening scenes of the script (C00.1-C00.3) play once, as a cutscene over the new home
  opening: {
    begin: (st, b) => { b.phase = 'wait'; },
    met: (st, b) => {
      // UX 28-11: tussen het laadscherm en de eerste film stond de volledige HUD (minimap, geld, doelmarkering) even boven een leeg
      // beeld; die blijft weg zolang de opening nog wacht (hoogstens 15 s, zodat een opening die vastzit de HUD niet blijft verbergen).
      // #1470: dat wachten telt vanaf de spelstart (de spelklok loopt al in het hoofdmenu), en een zwart vlak dekt de wereld af tot de film loopt
      const gestart = document.body.classList.contains('game-started');
      if (gestart && b.startAt == null) b.startAt = performance.now();
      // #1711: een groep die samen start wacht (begrensd) tot elke speler zijn wereld geladen heeft; late aansluiters en wie wegvalt houden niets tegen
      const ln = world.coopNet, lb = b.phase === 'wait' && ln && ln.role === 'host' && ln.laadSync && startSamenAan() ? laadBlokkade(ln.laadSync, world.coopRoster || [], performance.now() / 1000) : null;
      if (lb && lb.blockers.length && lb.stand && !b.laadMeld) { b.laadMeld = true; const r = wachtRegel(lb.stand.wachtOp); if (r && world.addMessage) world.addMessage(r, 6); } else if (!lb || !lb.blockers.length) b.laadMeld = false;
      const wachtOp = b.phase === 'wait' ? openingBlockers({ laden: !!(lb && lb.blockers.length),
        started: gestart, client: world.coopRole === 'client', gate: gateOn(), groep: groepInSpel(world, { startSamen: startSamenAan() }),
        missionActive: isMissionActive(), cinematicActive: isCinematicActive(), startActive: isCinematicActive('start'), sinceCinematicS: sinceCinematic(),
        narrativeBusy: narrativeBusy(), pigeon: !!world.pigeonMode, respawn: !!world.pendingRespawn, dataReady: scenesReady(['C00.1', 'C00.2', 'C00.3']),
      }) : [];
      document.body.classList.toggle('opening-wacht', openingCover({ phase: b.phase, sinceStartS: b.startAt == null ? null : (performance.now() - b.startAt) / 1000,
        sincePlayS: b.playAt == null ? null : (performance.now() - b.playAt) / 1000, filmOn: isCinematicActive(), blockers: wachtOp }));
      // Opening overslaan per speler (wachtkamer, #1709): een gast die het koos ziet zijn eigen kopie niet; de host speelt hem pas niet als ook alle anderen overslaan
      if (b.phase === 'wait' && gestart) {
        const allen = ln && ln.role === 'host' && ln.laadSync && openingVoorIedereenOver(ln.laadSync, [{ slot: 0, verbinding: 'ok' }, ...(world.coopRoster || []).filter((r) => r.slot >= 1)]);
        if (world.coopRole === 'client' && world.coopOpeningOverslaan || allen) { openingFinish(b); return true; }
      }
      if (b.phase === 'wait') {
        // #986: de opening is de eerste film na het laadscherm; de vlucht-in van de spelstart houdt hem niet tegen
        // (openingstart.js). De reden van het wachten staat in de waarschuwing, zodat een vastloper zegt waarop hij wacht.
        const blockers = wachtOp;
        // Samen de missies doen (#1460): alleen de groep houdt de opening tegen: na een korte wachttijd telt hij als overgeslagen, anders blijft M00 voor de groep eeuwig open
        const alleenGroep = wachtOp.length === 1 && openingGroepOverslaan({ blockers: wachtOp, groepS: Infinity });
        if (alleenGroep) { if (b.groepSinds == null) b.groepSinds = performance.now(); } else b.groepSinds = null;
        if (alleenGroep && openingGroepOverslaan({ blockers: wachtOp, groepS: (performance.now() - b.groepSinds) / 1000 })) {
          openingFinish(b);
          world.addMessage('Jullie spelen samen: de openingsfilm slaan we over.', 4);
          return true;
        }
        if (!blockers.length) { b.phase = 'play'; b.playAt = performance.now(); markeerStartStap(world, 'opening-speelt'); if (!playOpening(b)) b.phase = 'done'; }
        else if (world.time - rt.enteredAt > 40) {
          // #718: niet meer definitief overslaan als de wereld even niet rustig wordt (laden, rijden bij de
          // start): de opening blijft klaarstaan en wordt later alsnog geprobeerd. Wel één regel in de
          // console, zodat een vastloper niet stil blijft. Na tien minuten geeft de stap het op, maar alleen
          // als alleen de verhaaldata ontbreekt (een drukke wereld wacht door).
          if (!b.warned) { b.warned = true; try { console.warn('Verhaal: de opening wacht op: ' + blockers.join(', ') + '; nieuwe poging zodra de wereld stil is.'); } catch (e) { /* geen console */ } }
          if (world.time - rt.enteredAt > 600 && blockers.every((x) => x === 'verhaaldata nog niet geladen')) b.phase = 'done';
        }
      }
      return b.phase === 'done';
    },
    place: () => null,
  },
  // E (new arc): nothing to do, the epilogue and the studio are the finale card of the last part (PARTS.ontzet.card):
  // the step is done as soon as the finale's mission has been told
  epilogue: {
    met: () => !isMissionActive() && !isCinematicActive() && sinceCinematic() > 1 && !narrativeBusy() && !world.pigeonMode && !world.pendingRespawn,
    place: () => null,
  },
  // h16-oudwoude (#1397): the farewell of Beppe, a cutscene only (oudwoude.js, a closed set; no playable area). It plays once it is calm; the step
  // is done when it ran out or was skipped. Without the set (the module did not load) the same lines play over the orbit of the city.
  afscheid: {
    begin: (st, b) => { b.phase = 'wacht'; },
    met: (st, b) => {
      if (b.phase === 'klaar') return true;
      if (b.phase === 'speelt') return false;
      const calm = !isMissionActive() && !isCinematicActive() && sinceCinematic() > 1 && !narrativeBusy() && !world.pigeonMode && !world.pendingRespawn;
      if (!calm || !storyDataReady(st.goal && st.goal.scene ? st.goal.scene : null)) return false;
      if (playAfscheid(st, b)) b.phase = 'speelt';
      else if (world.time - rt.enteredAt > 600) b.phase = 'klaar'; // the scene can never block the story: after ten minutes of trying, the step passes
      return false;
    },
    place: () => null,
  },
  // verkenning (40-uurbrief 29-11): n nieuwe herkenningspunten binnen r m van het midden van de stap; zijn er minder dan n over, dan telt wat er nog te zien was
  landmarks: {
    begin: (st, b) => { b.lm = landmarksIn(st).filter((p) => !hasUnique('herkenningspunten', p.id)).map((p) => p.id); b.need = Math.min(st.goal.n || 1, b.lm.length); },
    met: (st, b) => !b.lm || b.lm.filter((id) => hasUnique('herkenningspunten', id)).length >= (b.need ?? 1),
    place: (st) => nearest(landmarksIn(st).filter((p) => !hasUnique('herkenningspunten', p.id)), hoofdspeler(world)),
  },
  // een speler die ze al allemaal vond (of een kaart zonder eierballen) kan er geen meer vinden: dan is de stap meteen af (softlockvangnet 01-12)
  egg: {
    begin: (st, b) => { b.eggs = eggsFound(); b.none = getEierballen().every((e) => e.found); },
    met: (st, b) => !!b.none || eggsFound() > (b.eggs ?? Infinity),
    place: () => nearest(getEierballen().filter((e) => !e.found), hoofdspeler(world)),
  },
};

// --- flow ------------------------------------------------------------------------------

function enter(step) {
  rt.cur = step;
  ensureStepActLoaded(step);
  rt.enteredAt = world.time;
  document.body.classList.toggle('opening-wacht', !!step && step.id === 'M00'); // de HUD blijft weg tot de openingsfilm begint (hieronder in GOALS.opening)
  rt.reminded = false;
  rt.rescuedAt = -1;
  rt.skipForced = false;
  rt.remindN = 0;
  const kept = step && !step.end ? rt.bases.get(step.id) : null;   // back from a kan-stap (or to it): the step goes on where it was
  if (kept) restoreBase(step, kept, stapTelling(step));   // a base from the save (storybase.js): now the counters of the loaded game are known
  rt.base = kept || {};
  rt.guideT = 0;
  rt.nightWait = false;
  rt.flatSince = -1;
  rt.gate = null;
  rt.gateCard = false;
  rt.gatedSince = -1;
  rt.gateOffered = false;
  // after the built story, idle missions get no automatic route (routing.js)
  world.storyFreePlay = !!(step && step.end);
  if (!step || step.end) {
    world.storyGuide = null;
    if (step && step.end && !state.cards.has(step.end)) rt.cardPending = step.end;
    return;
  }
  // een nieuw spel (de opening staat voor de boeg, niets gedaan) begint met een dichte poort (#1131)
  if (step.id === 'M00' && !state.gate && state.done.size === 0) state.gate = newGate();
  rt.leadAt = rt.led.has(step.id) ? -1 : world.time + LEAD_DELAY;   // the lead (and its say, script and contacts) once per step per session
  rt.sayAt = -1;
  // the first step of a later part opens with an "Eerder in GDE" recap
  const first = STEPS.find((s) => s.part === step.part && stepAvailable(s));
  if (first === step && PARTS[step.part].recap && !state.flags.has('recap:' + step.part)) rt.recapPending = step.part;
  updateCharacter(world);
  if (step.kind === 'activity' && !kept && GOALS[step.goal.type] && GOALS[step.goal.type].begin) GOALS[step.goal.type].begin(step, rt.base);
  if (step.kind === 'activity') rt.bases.set(step.id, rt.base);
  pointMissionChain(step);
  refreshGuide();
  // #846: the one-time career card of a step that names a loopbaan (loopbaankaarten.js); once per step change.
  maybeCareerCards(world, step.id);
}

// The mission marker shows the mission of this step, or the next mission
// step after an activity.
function pointMissionChain(step) {
  if (isMissionActive() || goalIsMission()) return;
  const k = STEPS.indexOf(step);
  for (let j = k; j < STEPS.length; j++) {
    const s = STEPS[j];
    if (!stepAvailable(s)) break;
    if (s.kind === 'mission' && missionIdx(s) >= 0 && !isDone(s, j)) { setNextMission(world, missionIdx(s)); return; }
  }
}

function markDone(step, { skipped = false, quiet = false } = {}) {
  state.done.add(step.id);
  if (state.pick === step.id) state.pick = null;   // a picked kan-stap is done: the story goes on where it was
  rt.bases.delete(step.id);
  if (skipped) state.skipped.add(step.id);
  delete state.fails[step.id];
  if (!skipped) noteStepCleared(step.id);
  rt.skipUntil = -1;
  if (step.unlocks) state.flags.add(step.unlocks);
  // een activiteit met betaling (story_pay.js STEP_PAY of `pay`) betaalt één keer bij het afronden; per speler (eigen voortgang), een overgeslagen stap betaalt niet
  // met de inkomensfactor van de stand, zoals een missiebeloning (difficulty.js scaleIncome, #1475)
  const stepEuro = scaleIncome(stepPay(step));
  if (!quiet && !skipped && stepEuro > 0) { noteMoney('Missies'); world.money += stepEuro; world.addMessage(`Beloning voor ${step.title}: €${stepEuro}`, 4); }
  for (const fl of milestoneFlagsFor(step.id)) state.flags.add(fl);   // de frietwagen groeit mee (#1136)
  // golf 3 (p29): een scènestap laat een aandenken achter in je verzameling (souvenirs.js), één keer, alleen bij echt afronden
  if (!quiet && !skipped) { const sv = souvenirVoor(step.id); if (sv && !state.flags.has(souvenirVlag(step.id))) { state.flags.add(souvenirVlag(step.id)); world.addMessage(`Nieuw in je verzameling: ${sv.naam}`, 4); } }
  // V4c: de hoofdstukkaart bij een mijlpaal van story_pace.js, één keer per speler (vlag), niet bij overslaan of een migratie
  if (!quiet && !skipped) {
    const ch = planChapterOf(step.id);
    const card = milestoneCard(step.id, ch, (PLAN_CHAPTERS[ch] || {}).title || '');
    if (card && !state.flags.has('mijlpaal:' + card.id)) {
      state.flags.add('mijlpaal:' + card.id);
      rt.milestonePending = card;
      // F3g (0.70): de mijlpaal geeft echt iets, klein en op de eigen portemonnee (#1391); de vlag hierboven zorgt dat het één keer gebeurt
      const bonus = scaleIncome(MILESTONE_BONUS);
      if (bonus > 0) { noteMoney('Missies'); world.money += bonus; world.addMessage(`Mijlpaal ${card.titel}: €${bonus}`, 4); }
    }
  }
  if (!quiet && step.kind === 'activity' && step.done) {
    // "Even onderduiken": the scene and text of the option the player picked
    const shown = step.goal && step.goal.type === 'hideout' ? hideoutStep(step, rt.base) : step;
    if (shown.choice) state.flags.add('onderduik:' + shown.choice);
    // a step with a closing scene (storyfun.js) sends its done text after it
    const send = () => phone(who(shown.done[0]), shown.done[1], 5, undefined, !!step.silent);
    if (skipped || !storyFunDone(world, shown, send)) send();
  }
  if (!quiet && !skipped && step.kind === 'activity' && isPurchase(step)) {
    const next = currentStep();
    world.addMessage(next && !next.end ? `Gelukt! Terug naar het verhaal: ${next.title}` : 'Gelukt! Terug naar het verhaal', 5, { kind: 'missie', key: 'story-buy' });
  }
  if (!quiet && step.after) for (const [from, text] of step.after) phone(who(from), text, 6, undefined, !!step.silent);
  if (step.beat) for (const [from, text] of step.beat) phone(who(from), text, 6, undefined, !!step.silent);
  if (!quiet) queueContacts(step, 'after');
  if (!quiet && !skipped) sendScript(step, 'after');
  for (const c of CLUES) {
    if (c.step !== step.id) continue;
    rt.newClues.add(c.title);
    if (!quiet) rt.clueToasts.push(c);
  }
  // Loopbaan-keuzemomenten: check of deze stap een keuzemoment heeft (#1393)
  if (!quiet && !skipped && careerChoiceProfile) {
    const moment = shouldShowCareerChoice({
      stapId: step.id,
      profiel: careerChoiceProfile,
      loopbaanProfiel: getLoopbaanProfiel(),
      gezieneMomenten: getSeenMoments(careerChoiceProfile),
      laterBeslissen: getLaterList(careerChoiceProfile),
    });
    if (moment && !rt.careerChoicePending) {
      rt.careerChoicePending = moment;
    }
  }
}

// Start een loopbaan-diepgangketen (#1393). Dit is een STUB die de andere agent uitbreidt
// met de echte stappenlogica (u40-stappen koppelen, voortgang per speler, ketenaudit).
// Voor nu: zet een vlag en meld het via notify.
function startCareerChain(loopbaan, moment) {
  if (!loopbaan || !world) return;

  // Zet de vlag in het profiel van deze speler en bewaar (career_chains.js: de hoofdlijn slaat de ketenstappen over tot de speler verdiept)
  startChainFor(chainOfVak(loopbaan), careerChoiceProfile); // de keten heet niet altijd als het vak (landbouw is keten boer)
  careerChains[loopbaan] = true;

  // Meld het aan de speler
  const info = vakInfo(loopbaan);
  const naam = info ? info.naam : loopbaan;
  world.addMessage(`Je gaat dieper de loopbaan ${naam} in`, 5, { kind: 'loopbaan', key: `career-chain:${loopbaan}` });

}

// Jelle's (or the twins') calls, livestreams, posts and cards (storycontact.js);
// their `after` texts arrive once the contact is over.
function queueContacts(step, on) {
  for (const c of step.contact || []) {
    if ((c.on || 'after') !== on) continue;
    queueStoryContact(withValidity({ ...c, onDone: () => { for (const [from, text] of c.after || []) phone(who(from), text, 6); } }, { ttl: 600, step: true }));
  }
}

// a mission the player chose as their goal (goal.js) keeps the marker
const goalIsMission = () => !!(world.goal && world.goal.kind === 'mission');

// on foot further than this from the next place: the route goes past your own ride
const RIDE_FIRST_M = 300;

function refreshGuide() {
  const step = rt.cur;
  if (!step || step.end || isMissionActive()) { world.storyGuide = null; return; }
  let place = null;
  let waitSub = '';
  let why = stepDoel(step);   // een korte opdracht, niet de titel van de stap (stepdoel.js)
  if (step.kind === 'mission') {
    const defs = getMissionDefs();
    const def = defs[missionIdx(step)];
    const gate = def ? unmetRequirement(world, def) : null;
    if (gate) { place = requirementPlace(world, gate); why = `Eerst: ${storyBuyLabel(world, place) || gateLabel(gate)}`; }
    // een eis die op de klok wacht (het donker): zeg wat te doen en waar, niet alleen waarop je wacht (waitstep.js)
    const wacht = gate && isWaitKey(gate) ? waitInfo(gate, { hour: world.clock, atHome: !!place && Math.hypot(place.x - hoofdspeler(world).x, place.y - hoofdspeler(world).y) < 40, inFlat: inHomeFlat() }) : null;
    if (wacht) { why = wacht.doel; waitSub = wacht.sub; explainWait(step, wacht); }
    if (rt.gate && rt.gate !== 'night' && !gate && !rt.gateCard) {
      rt.gateCard = true;
      world.addMessage(`Gelukt! Terug naar het verhaal: ${step.title}`, 5, { kind: 'missie', key: 'story-buy' });
    }
    else if (def && !gate) place = def.start;   // an unmet requirement keeps the guide at the shop: the start only once it is met
    // a requirement that stays unmet (no money, the rental boat sank) also makes the step skippable
    rt.gate = gate;
    rt.gatedSince = gate ? (rt.gatedSince >= 0 ? rt.gatedSince : world.time) : -1;
    if (gate && world.time - rt.gatedSince > SKIP_GATED_S && !rt.gateOffered) { rt.gateOffered = true; rt.skipUntil = world.time + SKIP_OFFER_S; }
    // the player picked another mission meanwhile: arm this one again once they are at its start
    const start = hoofdspeler(world);
    if (!gate && def && !goalIsMission() && Math.hypot(def.start.x - start.x, def.start.y - start.y) < 40) setNextMission(world, missionIdx(step));
  } else {
    const g = GOALS[step.goal.type];
    place = g && g.place(step, rt.base);
    why = storyBuyLabel(world, place) || (place && place.doel) || (step.goal.type === 'eikea' && place ? place.name : why);   // place.doel: de handeling van een reisstap (#1597)
    if (step.goal.type === 'sideJob' && place && Number.isFinite(place.x)) why = doelMetPlek(why, placeNameAt(place.x, place.y)); // #1682: een bijbaandoel noemt de plaats
  }
  // on foot after a hand-back, or the step needs your car: fetch it first
  let need = null;
  if (step.kind === 'mission') {
    const def = getMissionDefs()[missionIdx(step)];
    if (def && def.ride === 'racecar') need = rt.gate ? 'car' : 'racecar';
  } else if (step.goal && step.goal.req === 'racecar') need = 'car';
  const ride = place ? rideFirst(world, need) : null;
  if (ride) {
    const p = hoofdspeler(world), far = Math.hypot(place.x - p.x, place.y - p.y);
    if ((need || far > RIDE_FIRST_M) && Math.hypot(ride.x - p.x, ride.y - p.y) < far + 40) { why = `Eerst naar ${ride.name}, dan: ${why}`; place = ride; }
  }
  const shopId = place && place.type && place.id ? place.id : null;
  // a walk-in shop (shopentry.js): close by the guide points at its door, inside at its counter (spelbot 23-11, M05 Trap & Toeter: the guide
  // stood on the marker, where E did nothing); the prompt at the marker and the 10 s fallback (shops.js) make sure the purchase always works
  if (shopId) {
    const e = shopEntryOf(place), p = hoofdspeler(world);
    if (e && (e.inside || Math.hypot(place.x - p.x, place.y - p.y) < DOOR_NEAR_M)) { const at = shopSpot(place, e); place = { ...place, x: at.x, y: at.y }; }
  }
  // a choice (r-trein): the route goes to the nearest option, the others are named
  let alt = '';
  if (step.kind === 'activity' && step.goal.type === 'hideout' && place) {
    why = `Onderduiken: ${place.name.charAt(0).toLowerCase()}${place.name.slice(1)}`;
    alt = hideoutChoices(step).filter((c) => c.id !== place.id).map((c) => c.short).join(' of ');
  }
  world.storyGuide = place ? { x: place.x, y: place.y, name: why, step: step.id, goal: step.goal ? step.goal.type : null, shopId, buy: !!shopId && isPurchase(step, rt.gate), alt, ...(waitSub ? { wait: true, sub: waitSub } : {}) } : null; // goal: het soort doel (de spelbot herkent er een thuisstap aan)
}

// Eén keer per stap de uitleg als melding: waarom de missie nog niet kan, waar je heen moet en dat je intussen vrij kunt spelen.
function explainWait(step, wacht) {
  if (rt.waitExplained === step.id || !wacht.hoursLeft) return;
  rt.waitExplained = step.id;
  world.addMessage(wacht.hint, 9, { kind: 'tip', key: 'story-wacht' });
}

function isPurchase(step, gate) {
  if (step.kind === 'mission') return !!gate && gate !== 'night';
  return !!step.goal && ((step.goal.type === 'require' && step.goal.req !== 'night') || !!step.goal.buy);
}

function gateLabel(key) {
  if (isWaitKey(key)) return 'ga naar huis en wacht tot het donker is'; // de uitleg met de plek staat in waitstep.js
  return { weapon: 'koop een wapen', bike: 'koop een fiets', car: 'koop een auto', racecar: 'voer de Escapade op of koop een sportwagen', heist: 'koop zwart incognito of huur een boot', night: 'wachten tot het donker is', boat: 'huur een boot' }[key] || key;
}

// Tops up the money for a purchase the step needs, once per step.
function checkVoorschot(step) {
  if (!step || step.end || !step.cost || !step.voorschot || state.voorschot.has(step.id)) return;
  if (step.goal && step.goal.type === 'require' && requirementMet(world, step.goal.req)) return;
  if (world.money >= step.cost) return;
  const gift = Math.ceil((step.cost - world.money + 25) / 5) * 5;
  noteMoney('Cadeaus');
  world.money += gift;
  state.voorschot.add(step.id);
  rt.gifts[step.id] = gift;
  phone(step.voorschot.from, `${step.voorschot.text} (+€${gift})`, 7);
  world.addMessage(`${step.voorschot.from} schiet €${gift} voor`, 3.5);
}

// Set when step `id` got a voorschot: { from, gift } (gift is null after a reload).
export function storyVoorschotInfo(id) {
  const step = STEP_BY_ID.get(id);
  if (!step || !step.voorschot || !state.voorschot.has(id)) return null;
  return { from: step.voorschot.from, gift: rt.gifts[id] ?? null };
}

// A shop opens: a voorschot that is due is paid before the menu shows prices.
export function prepareStoryShop() {
  if (!ready || !world) return;
  const step = rt.cur || currentStep();
  if (step && !step.end) checkVoorschot(step);
}

function homePlace() {
  const h = getHomeForRender()[0];
  return h ? { x: h.x, y: h.y, name: 'Thuis' } : null;
}

// Waiting for the dark (k-nacht, or a mission that needs it) and the quiet
// evenings (a step's homeScene) happen at home: a moment upstairs in the
// flat, then the scene (lines [who, text, { tag }]), then the clock moves on.
// Sleeping first works too: the scene follows when you wake up.
function updateHomeWait(step) {
  const scene = homeSceneOf(step);
  if (scene && scene.id && !scene.lines.length) return;
  const night = step.kind === 'mission' || step.goal.type === 'night';
  if (rt.nightWait || world.pigeonMode || isCinematicActive() || isShopOpen()) return;
  if (night && !scene && isNight(world)) return;
  if (!inHomeFlat() || !flatStage()) { rt.flatSince = -1; return; } // never a flat scene while the player stands outside
  if (rt.flatSince < 0) rt.flatSince = world.time;
  if (world.time - rt.flatSince < HOME_SCENE_AFTER) return;
  rt.nightWait = true;
  // de scène zet de klok vooruit, voor iedereen: bij Samen spelen is dat een gezamenlijke keuze (groepAkkoord, zoals slapen), alleen meteen
  const zetKlok = (night && !isNight(world)) || !!(scene && scene.clock != null);
  const nee = () => { rt.nightWait = false; rt.flatSince = world.time + HOME_ASK_AGAIN_S; };
  if (!zetKlok) playHomeWait(scene, night);
  else if (!groepAkkoord(world, 'slapen', null, () => playHomeWait(scene, night), nee)) nee();
}

function playHomeWait(scene, night) {
  const base = rt.base;
  const done = () => { if (night) setNight(); base.homeScene = true; };
  let at = 2.2;
  const lines = ((scene && scene.lines) || []).map(([k, text]) => {
    const speaker = SPEAKERS[k] || who(k);
    const v = lineVoiceFor(speaker, text);
    const dur = !v ? readingTime(text, getSettings().readingTime) : Math.max(v ? v.dur + 0.3 : 0, 1.6, Math.min(5, 0.8 + text.length * 0.055));
    const l = { speaker, text, at, dur };
    at += dur + 0.25;
    return l;
  });
  const cine = {
    id: 'story-wait', riser: true, priority: 2, duration: lines.length ? at + 0.4 : 3.6, pause: true, letterbox: true, skippable: true, hideHud: true,
    big: (scene && scene.big) || (night ? 'Wachten tot het donker is…' : ''),
    bigFor: lines.length ? 2.2 : null, // the title goes away as the first line starts (#1405)
    lines,
    onStart: () => { if (scene && scene.clock != null) setClock(scene.clock); },
    onEnd: done,
  };
  // staged in the flat (cutscenes.js flatScene), the plain scene as the fallback
  const pl = hoofdspeler(world);
  const stage = flatStage();
  const ok = (lines.length > 2 && playScript(world, flatScene(scene && scene.variant ? scene.variant : scene && scene.clock != null ? 'avond' : 'wachten', lines), {
    lines, duration: cine.duration, anchor: stage ? stage.anchor : { x: pl.x, y: pl.y, facing: pl.angle || 0, z: pl.gz || 0 }, env: stage ? stage.env : null, cine,
  })) || playCinematic(cine);
  if (!ok) done();
}

function setNight() {
  if (!isNight(world)) setClock(NIGHT_HOUR);
}

function setClock(h) {
  world.clock = h; world.klokGezet = true;
  refreshDayNight(world);
}

// the kitchen of the opening hangs this high above the street (the set is a closed room)
const KITCHEN_Z = 345;

// The opening of the new story (M00): the trailer parody, the kitchen and moving day of the script,
// as a letterboxed cutscene over the player's new home. Recorded lines play, the others are text.
function playOpening(b) {
  const lines = [];
  let at = 1.2;
  for (const id of ['C00.1', 'C00.2', 'C00.3']) {
    for (const l of talkLines(id)) {
      const dur = l.voice ? Math.max(readingTime(l.text, getSettings().readingTime) * 0.6, l.voice.dur + 0.35) : readingTime(l.text, getSettings().readingTime);
      lines.push({ speaker: l.speaker, text: l.text, at, dur, ...(l.voice ? { voice: l.voice.src } : {}), ...(l.channel === 'radio' ? { radio: true } : {}) });
      at += dur + 0.12;
    }
    at += 0.9;
  }
  const p = hoofdspeler(world);
  const geladen = !!world.loadedFromSave; // Doorgaan: the player stood upstairs; the opening is staged outside, so step out and go back up afterwards
  if (inHomeFlat()) stepOutForCutscene(world);
  const kop = PARTS.kop;
  // #718: de opening speelt bij het nieuwe thuis (homeSpawnPoint, net als intromontage.js), niet waar de speler
  // toevallig staat: de straat van de Oosterparkwijk en de keuken hingen anders boven een willekeurige plek.
  const thuis = homeSpawnPoint();
  const raaktWereld = openingRaaktWereld({ client: world.coopRole === 'client' }); // #1559: een gast laat de plek en de klok van de gezamenlijke wereld staan
  if (raaktWereld && thuis && Number.isFinite(thuis.x) && Number.isFinite(thuis.y)) {
    p.x = thuis.x; p.y = thuis.y;
    if ('vx' in p) { p.vx = 0; p.vy = 0; }
    const c = world.companion;
    if (c && !c.inVehicle) { c.x = p.x + 1.2; c.y = p.y + 0.6; }
  }
  // the staged version (cutscenes.js openingActs): people and props move, the camera cuts; the orbit below stays as the fallback
  const v0 = p.inVehicle;
  const spot = { x: v0 ? v0.x : p.x, y: v0 ? v0.y : p.y, facing: v0 ? v0.angle : p.angle || (thuis && thuis.angle) || 0, z: 0 };
  // #738: C00.1 is zonsopgang en C00.2 ochtend, maar een nieuw spel start op 17:30 (daynight.js START_HOUR).
  // Zet de klok op dageraad vóór de acts en laat hem per act naar de ochtend lopen; het wereldlicht volgt.
  const zetKlok = (uur) => {
    if (!raaktWereld || typeof world.clock !== 'number') return;
    world.clock = uur; world.klokGezet = true;
    try { refreshDayNight(world); } catch (e) { /* nog geen dag/nacht */ }
  };
  zetKlok(5.75);
  const openingKlaar = () => {
    const fin = openingFinish(b);
    if (!fin.changed) return;
    if (geladen) { try { backUpAfterCutscene(world); } catch (e) { /* stays at the door */ } }
    zetKlok(fin.hour);
    if (b.onKlaar) b.onKlaar();
  };
  // three acts after each other: the trailer in the street, Tessa's kitchen (high above it), moving day.
  // Skipping (hold Space) ends the whole opening.
  const acts = openingActs(lines);
  // the old opening (the fallback for the film) still plays the whole kitchen, the competition for the stand and "Dan rijd ik hem" (L16-L21)
  // included; the film moved those lines to the first ride (openingfilm.js RIDE_LINES). Whoever heard them here does not hear them twice in the car.
  const rideTalkHeard = () => { import('./banter.js').then((m) => m.markBanterHeard('opening-rit')).catch(() => { /* no car talk */ }); };
  const playAct = (i) => {
    const act = acts[i];
    return playScript(world, act.def, {
      lines: act.lines, duration: act.duration,
      anchor: act.def.set === 'keuken' ? { x: spot.x, y: spot.y, facing: 0, z: KITCHEN_Z } : { ...spot },
      // nobody stands in the street scenes: when the new home's tower leaves no clean turn, they play on the closest open ground (#321)
      fit: { radii: [10, 16, 24, 34, 46, 60], ground: (x, y) => roofAt(world.map, x, y) === 0 && !isInWater(world.map, x, y) },
      cine: {
        id: 'story-opening',
        ...(i === 0 ? { kicker: partNumber('kop'), title: kop.name, cardFor: 3.2 } : {}),
        onEnd: (skipped, replaced) => {
          if (act.def.set === 'keuken' && !skipped && !replaced) rideTalkHeard();
          if (i === 0) zetKlok(6.4);
          else if (i === 1) zetKlok(7.3);
          if (openingActEnd({ index: i, count: acts.length, skipped, replaced }) === 'klaar' || !playAct(i + 1)) openingKlaar();
        },
      },
    });
  };
  // #738: C00.1 is de opgenomen trailer (zon op d'Olle Grieze, fietsers, meeuw
  // met frikandel, werkboot, naam- en titelkaart). Die montage bestaat al in
  // intromontage.js; we spelen alleen het trailerdeel en pakken daarna de twee
  // gescripte acts (keuken, verhuisdag) uit cutscenes.js. Lukt de montage niet,
  // dan valt de oude straatact terug.
  const startTrailer = () => {
    let gestart = false;
    import('./intromontage.js').then((m) => {
      gestart = m.playTrailerMontage(world, {
        onDone: (skipped) => {
          if (skipped) { openingKlaar(); return; }
          zetKlok(6.4);
          if (!playAct(1)) openingKlaar();
        },
      });
      if (!gestart && !playAct(0)) openingKlaar();
    }).catch(() => { if (!playAct(0)) openingKlaar(); });
    return true; // de opening loopt; de montage of de terugval neemt het over
  };
  const playOld = () => {
  const staged = acts.length === 3 && startTrailer();
  if (staged) return true;
  const ok = playCinematic({
    id: 'story-opening', priority: 4, duration: at + 1, pause: true, letterbox: true, skippable: true, hideHud: true,
    kicker: partNumber('kop'), title: kop.name, cardFor: 3.2, lines,
    shot: (u, t) => {
      const v = p.inVehicle, x = v ? v.x : p.x, y = v ? v.y : p.y;
      const a = 0.6 + t * 0.045;
      return { position: { x: x + Math.cos(a) * 15, y: y + Math.sin(a) * 15, z: 7 - u * 2.5 }, lookAt: { x, y, z: 3.5 }, fov: 46 };
    },
    onEnd: (skipped) => { if (!skipped) rideTalkHeard(); openingKlaar(); },
  });
  return ok;
  };
  // ?openingfilm (docs/verhaal/OPENING-FILMSCRIPT-21-11.md, openingfilm.js): the staged film replaces the three acts. Any failure (the film cannot be
  // built, or a shot throws while it plays) hands over to the old opening above, so a new player always gets an opening.
  if (FLAGS.openingfilm && acts.length === 3) {
    import('./intromontage.js').then((m) => {
      const ok = m.playOpeningFilm(world, { onDone: (skipped, failed) => { if (failed) { if (!playOld()) openingKlaar(); } else openingKlaar(); } });
      if (!ok && !playOld()) openingKlaar();
    }).catch((e) => { console.warn('opening-film', e); if (!playOld()) openingKlaar(); });
    return true;
  }
  return playOld();
}

// Verhaal > Personages: de opening opnieuw bekijken (#986). De stap M00 blijft zoals hij was; de speler staat daarna
// weer waar hij stond en de klok loopt weer op zijn tijd. Geeft een reden terug als het nu niet kan, anders ''.
export function replayOpening(vooraf) { // vooraf: draait pas als de opening kan starten (het menu sluiten, #986)
  if (!world) return 'Het spel is nog niet klaar.';
  const p = hoofdspeler(world);
  const st = currentStep();
  const blockers = openingReplayBlockers({
    started: document.body.classList.contains('game-started'), client: world.coopRole === 'client', session: !!(world.coopNet && !world.coopSolo),
    openingDue: !!st && !st.end && !!st.goal && st.goal.type === 'opening',
    missionActive: isMissionActive(), cinematicActive: isCinematicActive(), narrativeBusy: narrativeBusy(), pigeon: !!world.pigeonMode, respawn: !!world.pendingRespawn,
    inVehicle: !!(p && p.inVehicle), dataReady: scenesReady(['C00.1', 'C00.2', 'C00.3']),
  });
  const reden = openingReplayGate(!p && !blockers.length ? ['geen speler'] : blockers, vooraf);
  if (reden) return reden;
  const c = world.companion;
  const keep = { x: p.x, y: p.y, clock: world.clock, cx: c ? c.x : null, cy: c ? c.y : null };
  const terug = () => {
    p.x = keep.x; p.y = keep.y;
    if ('vx' in p) { p.vx = 0; p.vy = 0; }
    if (c && keep.cx != null && !c.inVehicle) { c.x = keep.cx; c.y = keep.cy; }
    if (typeof keep.clock === 'number') { world.clock = keep.clock; world.klokGezet = true; try { refreshDayNight(world); } catch (e) { /* nog geen dag/nacht */ } }
  };
  const b = { phase: 'play', replay: true, onKlaar: terug };
  if (!playOpening(b)) { terug(); return 'De opening kon niet starten.'; }
  return '';
}

// Credits after the epilogue: name cards over the city, no voices.
const CREDITS = [
  ['Tammo & Tessa', 'twee Stadjers met een droom. Vijf woorden'],
  ['Rikus', 'vertelde het, op Nachtstreek'],
  ['Jelle Terpstra', 'de Fryske Snackkening, foar mem'],
  ['Gerda Terpstra', 'tweede in 1953. Nu op het bordje'],
  ['Oma Trijntje', 'zei het één keer. Dan is het waar'],
  ['Beppe', 'zei weinig en kookte veel'],
  ['Berend Bos', 'verloor weer. Net als in 1672'],
  ['Durk & Douwe', 'twee reuzen, één brein'],
  ['De torenwachter', 'meldde alleen'],
  ['Bert, Sjabbe, Jelmer, Sjoerd, Femke, Harm, Geert, Klaas, Henk en Dokter Dijkstra', 'en de rest van Grunn'],
  ...THIRD_PARTY_CARDS,
];

// De terugblik vóór de namenkaarten (verhaal-eind, 21-11): korte grappen uit het hele verhaal, in dezelfde kaartvorm (kicker boven, titel groot),
// zonder uitleg en zonder echte merken of personen. Alleen beeld, geen stem; dezelfde spelregel als CREDITS.
const TERUGBLIK = [
  ['Eén bierviltje', 'werd een snackwagen'],
  ['Een stoep', 'met een overeenkomst'],
  ['De Krolbrug', 'stond open. Niemand weet waarom'],
  ['Het horloge van opa', 'liep vijf minuten voor. De goede minuten'],
  ['Eén koekje', 'Henk zei niks'],
  ['Straks', 'met een vinkje'],
  ['Om de snacks', 'niet om winnen. Grunn en Fryslân in één rij'],
  ['De duiven', 'stonden weer in de rij'],
  // de aftiteling van het slot (28-11): grappen uit het hele verhaal, elk met een herkomst in het script (scripts/akte5_slot_test.mjs)
  ['Goud', 'zei Berend. Trede twee van de ladder'],
  ['Zes weken', 'bezwaartermijn. Helaas drie dagen'],
  ['Eén duif', 'wilde alleen naar Tammo'],
];

const FINALE_SPOT = [160.64, 68.15];

// A slow climb around d'Olle Grieze for the ending.
function finaleShot(t0 = 0) {
  const lm = (world.map.meta.landmarks || []).find((l) => l.name === 'Martinitoren') || { x: 213.81, y: 9.9 };
  return (u, t) => {
    const a = 0.6 + (t0 + t) * 0.035;
    const r = 150 - (t0 + t) * 0.6;
    return { position: { x: lm.x + Math.cos(a) * r, y: lm.y + Math.sin(a) * r, z: 55 + (t0 + t) * 0.5 }, lookAt: { x: lm.x, y: lm.y, z: 40 }, fov: 50 };
  };
}

// "Eerder in GDE": the narrator sums up the story so far over slow orbits
// of the places it happened, when a new part starts.
function recapPlace(p) {
  if (p === 'studio') return { studio: true, x: 0, y: 0 };
  if (Array.isArray(p)) return { x: p[0], y: p[1] };
  const lm = (world.map.meta.landmarks || []).find((l) => l.name === p);
  return lm ? { x: lm.x, y: lm.y } : { x: 160.64, y: 68.15 };
}

function playRecap(part) {
  const P = PARTS[part];
  if (!P || !P.recap) return false;
  // #1472: alleen wat deze speler al gespeeld heeft (de delen lopen door elkaar; de recap mag nooit vooruitlopen op het verhaal)
  const open = recapLinesFor(P.recap, (id) => { const k = STEPS.findIndex((s) => s.id === id); return k >= 0 && isDone(STEPS[k], k); });
  if (!open.length) return false;
  let at = 3.4;
  const lines = open.map(([place, text]) => {
    const v = lineVoiceFor(NARRATOR, text);
    const dur = Math.max(v ? v.dur + 0.4 : 0, 2.6, Math.min(6, 1 + text.length * 0.055));
    const l = { speaker: NARRATOR, text, at, dur, place: recapPlace(place) };
    at += dur + 0.3;
    return l;
  });
  // Rikus tells it on the radio: his voice in the broadcast
  // band, and the studio for the 'studio' lines (else the orbit of the first place)
  let studio = null, wasStudio = false;
  const fallback = recapPlace((open.find(([p]) => p !== 'studio') || ['Grote Markt'])[0]);
  return playCinematic({
    id: 'story-recap', priority: 2, duration: at + 0.4, pause: true, letterbox: true, skippable: true, hideHud: true,
    // V4c: geen akte-nummer meer (de delen lopen sinds de hoofdstuklijn door elkaar: "Deel 4" kwam na "Akte 5")
    kicker: `Eerder in ${SERIES}`, title: P.name || P.title, cardFor: 3.2,
    lines: lines.map(({ speaker, text, at: a, dur }) => ({ speaker, text, at: a, dur, radio: true })),
    onStart: () => { studio = openStudio(); },
    onEnd: () => { if (studio) studio.dispose(); studio = null; },
    shot: (u, t) => {
      let k = lines.findIndex((l) => t < l.at + l.dur + 0.3);
      if (k < 0) k = lines.length - 1;
      const l = lines[k], lt = Math.max(0, t - (k ? l.at : 0));
      if (l.place.studio && studio) {
        wasStudio = true;
        studio.tick(t, t > l.at);
        return { ...studio.shot(k ? 1 : 0)(Math.min(1, lt / (l.dur + (k ? 0 : l.at)))), cut: true };
      }
      const c = l.place.studio ? fallback : l.place;
      const a = 0.8 + k * 1.9 + lt * 0.06, r = 66 - lt * 1.6;
      // out of the studio (high above the city) is a hard cut, not a swoop
      const cut = wasStudio;
      wasStudio = false;
      return { position: { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, z: 27 - lt * 0.7 }, lookAt: { x: c.x, y: c.y, z: 10 }, fov: 48, cut };
    },
  });
}

// The end of the story: the epilogue (the last part's card lines) and the
// snackwagen. The credits wait until everything is done (playCredits).
function playFinale(part) {
  const P = PARTS[part];
  // the ending plays over the Grote Markt: the world streams around the player.
  // #719: niet hard teleporteren. Eerst netjes uit een voertuig (anders draaide de camera om de
  // Markt terwijl de speler ergens anders stond), dan de verplaatsing met een zwarte doof, en
  // nearestRoadPoint krijgt een vaste terugval als er geen weg gevonden wordt (de Markt zelf).
  const p = hoofdspeler(world);
  const road = world.map.nearestRoadPoint(...FINALE_SPOT, 120, false);
  const spot = road || { x: FINALE_SPOT[0], y: FINALE_SPOT[1] };
  if (p.inVehicle) { try { p.exitVehicle(world.map, world); } catch (e) { /* geen voertuig meer */ } }
  p.x = spot.x; p.y = spot.y;
  if ('vx' in p) { p.vx = 0; p.vy = 0; }
  if ('z' in p) p.z = 0;
  if ('gz' in p) p.gz = 0;
  if ('water' in p) p.water = null;
  if ('swimming' in p) p.swimming = false;
  const c = world.companion;
  if (c && !c.inVehicle) { c.x = p.x + 1.2; c.y = p.y + 0.6; }
  warpGasten(world, spot); // de gasten staan mee op de Markt (groepwarp.js)
  flash(); // zwarte doof over de sprong; fade't uit over de Markt
  let at = 3.2;
  const card = P.card || [];
  const lines = card.map(([speaker, text], k) => {
    const v = lineVoiceFor(speaker, text);
    const dur = Math.max(v ? v.dur + 0.3 : 0, 2.2, Math.min(5.2, 1 + text.length * 0.05));
    const l = { speaker, text, at, dur, radio: speaker === NARRATOR, studio: speaker === NARRATOR && k === card.length - 1 };
    at += dur + 0.25;
    return l;
  });
  let studio = null;
  const orbit = finaleShot(0);
  const ok = playCinematic({
    id: 'story-card', priority: 2, duration: at + 0.6, pause: true, letterbox: true, skippable: true, hideHud: true,
    kicker: 'Epiloog', title: STORY_TITLE, cardFor: 3, lines,
    onStart: () => { studio = openStudio(); },
    onEnd: () => { if (studio) studio.dispose(); studio = null; },
    // lines are timed to their recordings, so attachVoices keeps these times
    shot: (u, t) => {
      const l = lines[lines.length - 1];
      if (l && l.studio && studio && t >= l.at - 0.2) {
        studio.tick(t, true);
        return { ...studio.shot(1)(Math.min(1, (t - l.at) / 5)), cut: true };
      }
      return orbit(u, t);
    },
  });
  if (!ok) return false;
  const q = (spec) => playCinematic({ id: 'story-card', priority: 2, pause: true, letterbox: true, skippable: true, hideHud: true, queue: true, ...spec });
  const fromStudio = finaleShot(40);
  q({ duration: 5, big: 'Wij tweeën vóór Grunn.', kicker: GAME_TITLE, shot: (u, t) => ({ ...fromStudio(u, t), cut: t < 0.1 }) });
  // then the snackwagen comes out from under its sheet and Tessa drives off in it
  queueFjordReveal(world);
  state.cards.add(part);
  // the credits roll right behind the epilogue, once (28-11): the numbers, the look back and the scene after them; the old 'everything done' moment is now a short closing card
  if (aftitelingDue({ aftiteling: state.flags.has('aftiteling') }) && playCredits()) state.flags.add('aftiteling');
  const left = endingLeftText(getEnding());
  phone(SERIES, left
    ? `Het verhaal is uit, Grunn nog niet. Nog ${left} te gaan voor het slotbeeld. Alles staat in het menu onder Activiteiten.`
    : 'Het verhaal is uit. Grunn blijft van jou: alle missies staan in het menu onder Activiteiten.', 9);
  return true;
}

// --- the real end: credits once every mission and challenge is done ----------------

// A skipped mission counts as passed once it has been won after all (replayed).
function getEnding() {
  const missions = [];
  STEPS.forEach((s, k) => {
    const i = missionIdx(s);
    // a continuation (Deel 4) is extra: the credits do not wait for it
    if (i < 0 || !stepAvailable(s) || PARTS[s.part].after) return;
    const passed = isMissionCompleted(i) && isDone(s, k) && (!state.skipped.has(s.id) || isUnlocked(`m${i + 1}_klaar`));
    missions.push({ code: s.id, title: s.title, passed });
  });
  const finale = state.cards.has(FINALE_PART);
  return endingProgress({ finale, missions }, getChallengeProgress());
}

export function getStoryEnding() {
  return { ...getEnding(), credits: state.flags.has('credits') || state.flags.has('aftiteling') };
}

// "Aftiteling bekijken" in the pause menu: plays once the menu has closed.
export function requestCredits() {
  if (!state.flags.has('credits') && !state.flags.has('aftiteling')) return false;
  rt.creditsPending = true;
  return true;
}

// #734 (laag): de aftiteling was 18 identieke kaarten op één langzaam draaiend shot. Elke kaart krijgt
// nu een eigen hoek op de stad (toren, straat, wijde boog, hoge kraan, laag over de Markt), zodat de
// aftiteling beeldritme heeft in plaats van achttien keer hetzelfde beeld.
function creditShot(k) {
  const lm = (world.map.meta.landmarks || []).find((l) => l.name === 'Martinitoren') || { x: 213.81, y: 9.9 };
  const soort = k % 5;
  return (u, t) => {
    const a = 0.6 + k * 1.7 + t * 0.05;
    const r = soort === 0 ? 140 : soort === 1 ? 90 : soort === 2 ? 220 : soort === 3 ? 60 : 165;
    const z = soort === 0 ? 55 : soort === 1 ? 20 : soort === 2 ? 85 : soort === 3 ? 7 : 32;
    const look = soort === 3 ? { x: lm.x + 40, y: lm.y + 22, z: 6 } : { x: lm.x, y: lm.y, z: soort === 2 ? 28 : 38 };
    return { position: { x: lm.x + Math.cos(a) * r, y: lm.y + Math.sin(a) * r, z: z + u * 1.5 }, lookAt: look, fov: soort === 1 ? 64 : soort === 3 ? 42 : 50 };
  };
}

// The scenes of the script with their lines, for the numbers of the credits (storytext.js allScenes).
const creditScenes = () => (typeof allScenes === 'function' ? allScenes() : []);

// The numbers of this save for the credits: local only, never sent (creditsstats.js). A counter that is missing drops its line.
function creditStatCards() {
  let snack = null;
  try { snack = bezitMod && bezitMod.snackState ? bezitMod.snackState() : null; } catch (e) { snack = null; }
  let seconds = 0;
  try { seconds = saveMod && saveMod.getPlaySeconds ? saveMod.getPlaySeconds() : 0; } catch (e) { seconds = 0; }
  return creditsStatRows(gatherCreditsStats({ playSeconds: seconds, getStat, jobs: getSideJobList(), snack, scenes: creditScenes(), stepDone: (id) => state.done.has(id) }));
}

// The lines of a script scene, timed to be read: { lines: [{ speaker, text, at, dur }], end }.
function timedScene(id, at = 2.6) {
  if (!scenesReady(id)) return null;
  const sc = storyScene(id);
  if (!sc) return null;
  const lines = sc.lines.filter((l) => l.channel !== 'app-stil').map((l) => {
    const v = lineVoiceFor(l.speaker, l.text);
    const dur = !v ? readingTime(l.text, getSettings().readingTime) : Math.max(v.dur + 0.3, 1.6);
    const out = { speaker: l.manner ? `${l.speaker} (${l.manner})` : l.speaker, text: l.text, at, dur };
    at += dur + 0.3;
    return out;
  });
  return { lines, end: at };
}

// h16-oudwoude: the farewell of Beppe as a cutscene in the closed set of Oudwoude (oudwoude.js); false when it cannot start (try again later).
function playAfscheid(step, b) {
  const t = timedScene(step.goal.scene || 'h16-oudwoude');
  if (!t || !t.lines.length) return false;
  const p = hoofdspeler(world);
  const names = shotNames(t.lines.map((l) => ({ speaker: l.speaker })));
  const orbit = finaleShot(12);
  let set = null, prev = '';
  return playCinematic({
    id: 'story-afscheid', priority: 2, duration: t.end + 3.6, pause: true, letterbox: true, skippable: true, hideHud: true,
    kicker: 'Oudwoude', title: 'Afscheid van Beppe', cardFor: 2.4, lines: t.lines,
    onStart: () => {
      rt.afscheidOn = true;
      const scene = sceneMod && sceneMod.getScene && sceneMod.getScene();
      if (oudMod && scene) { try { set = oudMod.buildOudwoude(p.x, p.y); scene.add(set.group); } catch (e) { set = null; console.error('oudwoude', e); } }
    },
    onEnd: () => {
      rt.afscheidOn = false;
      if (set) { try { set.dispose(); } catch (e) { /* opruimen mag nooit falen */ devWarn('story', e); } set = null; }
      b.phase = 'klaar';
    },
    shot: (u, tt) => {
      if (!set) return orbit(u, tt);
      let k = t.lines.findIndex((l) => tt < l.at + l.dur + 0.25);
      if (k < 0) k = t.lines.length - 1;
      const l = t.lines[k];
      set.tick(tt, t.end + 0.4);
      const pose = set.shot(names[k], Math.max(0, Math.min(1, (tt - l.at + 1) / (l.dur + 1.6))));
      pose.cut = names[k] !== prev;
      prev = names[k];
      return pose;
    },
  });
}

// The music of the two slot moments (scenariomusic.js): the warm loop under the farewell, the finale loop under the credits.
registerMusicProbe('afscheid', () => !!rt.afscheidOn);
registerMusicProbe('aftiteling', () => !!rt.creditsOn);

function playCredits() {
  const q = (spec) => playCinematic({ id: 'story-credits', priority: 2, pause: true, letterbox: true, skippable: true, hideHud: true, queue: true, ...spec });
  const ok = q({ duration: 5, big: STORY_TITLE, kicker: GAME_TITLE, shot: finaleShot(40), onStart: () => { rt.creditsOn = true; } });
  if (!ok) return false;
  // de terugblik van het verhaal-eind (korte grappen), de cijfers van deze speler (alleen lokaal), dan de namen
  TERUGBLIK.forEach(([big, role], k) => q({ duration: 3.2, kicker: role, title: big, cardFor: 3.2, shot: creditShot(k + 2) }));
  let stats = [];
  try { stats = creditStatCards(); } catch (e) { stats = []; }
  stats.forEach(([big, role], k) => q({ duration: 3.4, kicker: role, title: big, cardFor: 3.4, shot: creditShot(k + 1) }));
  const lang = (CREDITS.length + TERUGBLIK.length + stats.length) * 3.2;
  CREDITS.forEach(([name, role], k) => q({ duration: 3.2, kicker: role, title: name, cardFor: 3.2, shot: creditShot(k) }));
  q({ duration: 4.5, logo: true, shot: finaleShot(46 + lang) });
  q({ duration: 4, big: 'Einde', kicker: 'Grunn is van jou', shot: finaleShot(50.5 + lang) });
  playDedication(q, 54.5 + lang);
  queueNaCredits(q, 76 + lang);
  return true;
}

// The scene after the credits (h16-nacredits): Jelle's letter on the mat of the flat in Paddepoel. A slow orbit around the flat with the lines
// as subtitles; the credits' music stops with the last card.
function queueNaCredits(q, t0) {
  const t = timedScene('h16-oudwoude.2', 2.4);
  const home = getHomeForRender()[0];
  const orbit = finaleShot(t0);
  const flat = (u, tt) => {
    if (!home) return orbit(u, tt);
    const a = 0.9 + tt * 0.07;
    return { position: { x: home.x + Math.cos(a) * 16, y: home.y + Math.sin(a) * 16, z: 38 }, lookAt: { x: home.x, y: home.y, z: 33 }, fov: 46 };
  };
  const end = () => { rt.creditsOn = false; };
  if (!t || !t.lines.length) { q({ duration: 0.5, onEnd: end }); return; }
  q({ duration: t.end + 2.4, kicker: 'Na de aftiteling', title: 'Post', cardFor: 2.2, lines: t.lines, shot: flat, onEnd: end });
}

// #832: a quiet dedication after the ending. There are no recordings, so the
// two voices stay as subtitles under the card: her hope in her own Frisian
// words (with the Dutch on the same line) and the maker's answer in Dutch. The
// game does not decide between them; neither is put in the other's mouth.
function playDedication(q, t0) {
  const R = REMEMBRANCE;
  q({
    duration: 17.5,
    big: R.title,
    kicker: R.body,
    shot: finaleShot(t0),
    lines: [
      { text: `Zij: “${R.her.fries}” (${R.her.nl})`, at: 2.2, dur: 4.4 },
      { text: `Ik: “${R.hope}”`, at: 7.0, dur: 4.2 },
      { text: `Ik: “${R.certain}”`, at: 11.6, dur: 4.4 },
    ],
  });
  q({ duration: 4.5, big: R.closing.fries, kicker: R.closing.nl, shot: finaleShot(t0 + 17.5) });
}

// The short closing image of the 'everything done' moment, now that the credits have rolled behind the epilogue.
function playSlotbeeld() {
  return playCinematic({ id: 'story-slotbeeld', priority: 2, duration: 6, pause: true, letterbox: true, skippable: true, hideHud: true, big: 'Alles gedaan', kicker: 'Grunn is van jou', shot: finaleShot(120) });
}

function updateCredits(dt, w) {
  const busy = isMissionActive() || isChallengeActive() || isCinematicActive() || narrativeBusy() || w.pigeonMode || w.pendingRespawn || isBannerUp();
  if (busy) return;
  if (rt.creditsPending) {
    if (playCredits()) rt.creditsPending = false;
    return;
  }
  if ((rt.endingT = (rt.endingT || 0) - dt) > 0) return;
  rt.endingT = 1;
  const moment = creditsMoment(getEnding(), { seen: state.flags.has('credits'), aftiteling: state.flags.has('aftiteling') });
  if (!moment) return;
  // the credits rolled right behind the epilogue (flag 'aftiteling'): this moment is a short closing card; a save from before keeps the old behaviour
  if (moment === 'slotbeeld') {
    if (!playSlotbeeld()) return;
    state.flags.add('credits');
    phone(SERIES, 'Alles gedaan. Echt alles. Grunn is van jou. Klap je telefoon open: de aftiteling staat bij Overzicht.', 8);
    return;
  }
  if (!playCredits()) return;
  state.flags.add('credits');
  phone(SERIES, 'Alles gedaan. Echt alles. Grunn is van jou. Klap je telefoon open: de aftiteling staat bij Overzicht.', 8);
}

function playEndCard(part) {
  if (PARTS[part] && PARTS[part].finale && currentStep().finale) return playFinale(part);
  const card = {
    kicker: PARTS[part] ? PARTS[part].end : '', title: STORY_TITLE, cardFor: 2.4, big: (PARTS[part] && PARTS[part].big) || 'Wordt vervolgd…',
    lines: ((PARTS[part] && PARTS[part].card) || []).map(([speaker, text], k) => ({ speaker, text, at: 2.6 + k * 2, dur: 1.9 })),
  };
  const pl = hoofdspeler(world), vh = pl.inVehicle;
  // staged (cutscenes.js END_CARD), the plain card as the fallback
  const ok = playScript(world, END_CARD, {
    lines: card.lines, duration: 6.5,
    anchor: { x: vh ? vh.x : pl.x, y: vh ? vh.y : pl.y, facing: vh ? vh.angle : pl.angle || 0, z: 0 },
    cine: { id: 'story-card', priority: 2, kicker: card.kicker, title: card.title, cardFor: card.cardFor, big: card.big },
  }) || playCinematic({ id: 'story-card', priority: 2, duration: 6.5, pause: true, letterbox: true, skippable: true, hideHud: true, ...card });
  if (!ok) return false;
  state.cards.add(part);
  phone(SERIES, PARTS[part].after ? `${PARTS[part].end}. Grunn blijft van jou: alle missies staan in het menu onder Activiteiten.` : `${PARTS[part].end}. Dit stuk van het nieuwe verhaal is nog niet gebouwd. Tot die tijd is Grunn van jou: alle missies staan in het menu onder Activiteiten.`, 8, undefined, true);
  return true;
}

// The companion says a story step's line out loud: a speech bubble that
// follows them (scene3d.js world.extraSpeakers; voiced as a bubble line).
function companionSays(w, text) {
  const c = w.companion;
  if (!c || c.state === 'dead') return;
  const list = w.extraSpeakers || (w.extraSpeakers = []);
  const dur = Math.max(3, Math.min(6, 1.2 + text.length * 0.06));
  list.push({ x: c.x, y: c.y, h: 2.1, speechText: text, speechUntil: w.time + dur, follow: c, female: c.character === 'anita', speechName: c.character === 'anita' ? 'Anita' : 'Tammo' });
  rt.sayUntil = w.time + dur;
}

// --- who plays: Tammo or Tessa ----------------------------------------------------------

const charName = (c) => (c === 'anita' ? 'Anita' : 'Tammo');

// Tammo and Tessa trade roles where they stand: the body you control becomes
// the other one, and so does the companion (scene3d.js rebuilds the meshes).
function swapCharacter(w, want) {
  const p = hoofdspeler(w), c = w.companion;
  if (p.character === want) return;
  if (c && c.character === want) c.character = p.character;
  p.character = want;
}

// V5f: vrij wisselen buiten missies ({B}), niet in Samen spelen (freeswap.js). De keuze blijft staan tot een stap met een
// eigen personage (step.player) begint; aan het eind van het gebouwde verhaal geldt de laatste keuze (rt.lastPlayer).
export function tryFreeSwap(w) {
  const p = hoofdspeler(w);
  if (!p || w.paused || isCinematicActive() || w.pendingRespawn) return false;
  const step = rt.cur;
  const b = playerBusy(w);
  const why = freeSwapBlock({
    coop: !!(inSamenSessie(w) || (w.coop && w.coop.fixedChars)), busy: b.busy || isMissionActive(), busyWhy: b.busy ? b.why : 'mission',
    activity: !!w.activiteitKar, stepPlayer: step && !step.end ? step.player || null : null, current: p.character, ragdoll: !!p.ragdoll,
  });
  if (why) { w.addMessage(why, 2.5, { key: 'free-swap' }); return false; }
  swapCharacter(w, otherOfDuo(p.character));
  rt.lastPlayer = p.character;
  flash();
  w.addMessage(`${displayName(charName(p.character))} neemt het over`, 2.5, { key: 'free-swap' });
  return true;
}

// The step's character, once nothing else is going on: the swap happens at
// once (never half-way, whatever pauses the game next), under a short fade
// from black and a line saying who takes over.
// A step's mission waits until its character has taken over. The proefvlucht
// (s-proefvlucht) comes first too: H15's trigger lies beside Roelf's demo heli,
// so walking up to him must not start the flight before he has had his say.
function swapDone(w, i) {
  if (w.coop && w.coop.fixedChars) return true; // coöp (#95): vaste personages, geen wissel
  const step = currentStep();
  if (step && !step.end && step.kind === 'activity' && step.goal && step.goal.type === 'flight' && !step.goal.over && !rt.base.met) return false;
  if (!step || step.end || step.kind !== 'mission' || missionIdx(step) !== i || !step.player) return true;
  return hoofdspeler(w).character === step.player;
}

// A calm moment for the handover: no mission banner up and a beat after a
// scene ended or a menu (a shop) closed; the game skips updateStory while paused.
function calmForSwap() {
  const now = performance.now();
  // a HUD card that is up (the purchase's "Gelukt!") is read first, for a while at most
  const card = document.body.classList.contains('hud-card-on');
  rt.cardSince = card ? rt.cardSince || now : 0;
  const reading = card && now - rt.cardSince < SWAP_CARD_WAIT * 1000;
  if (now - (rt.tickAt || 0) > 250 || isBannerUp() || reading || sinceCinematic() < SWAP_CALM || narrativeBusy()) rt.calmAt = now;
  rt.tickAt = now;
  return now - rt.calmAt > SWAP_CALM * 1000;
}

function updateCharacter(w) {
  const step = rt.cur;
  const want = step && !step.end ? step.player : rt.lastPlayer;
  if (step && !step.end && step.player) rt.lastPlayer = step.player;
  if (w.coop && w.coop.fixedChars) return; // coöp (#95): de host is Tammo, de gast Tessa
  if (w.activiteitKar) return;             // boeren of voetballen doe je als Tessa (karakterbonus.js): terugwisselen doet de activiteit zelf
  const calm = calmForSwap();
  if (!want || hoofdspeler(w).character === want) { rt.swapWaitAt = 0; return; }
  if (isCinematicActive() || w.pigeonMode || isMissionActive() || hoofdspeler(w).ragdoll || w.pendingRespawn) return;
  const now = performance.now();
  if (!rt.swapWaitAt) rt.swapWaitAt = now;
  if (!calm && now - rt.swapWaitAt < SWAP_MAX_WAIT * 1000) return;
  rt.swapWaitAt = 0;
  swapCharacter(w, want);
  if (!playHandover(w, step)) {
    flash();
    w.addMessage(`${displayName(charName(hoofdspeler(w).character))} neemt het over`, 2.5);
  }
}

// The handover: a whip in the new character's colour, a quick cut to them
// with a name card, and their reason for this step (step.why), said to the
// other one (voiced from the lines manifest by cinematics.js).
const CHAR_COLOR = { tammo: '#3f6ea8', anita: '#b8382d' };
let whipEl = null;
function whip(color) {
  if (!whipEl) {
    whipEl = document.createElement('div');
    whipEl.id = 'story-swap-whip';
    whipEl.style.cssText = 'position:fixed;top:-20%;bottom:-20%;left:0;width:70vw;z-index:16;pointer-events:none;transform:translateX(-120vw) skewX(-18deg);opacity:.95';
    document.body.appendChild(whipEl);
  }
  whipEl.style.background = `linear-gradient(90deg, transparent, ${color} 25%, ${color} 75%, transparent)`; // ds3-effect: lichtstreep van de zwaai
  whipEl.style.transition = 'none';
  whipEl.style.transform = 'translateX(-120vw) skewX(-18deg)';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    whipEl.style.transition = 'transform 0.55s cubic-bezier(.6,.05,.3,1)';
    whipEl.style.transform = 'translateX(160vw) skewX(-18deg)';
  }));
}

function playHandover(w, step) {
  const who = hoofdspeler(w).character, name = charName(who);
  const why = step && !step.end && step.why ? step.why : '';
  const voice = why && lineVoiceFor(name, why);
  const dur = why ? Math.max(3, (voice ? voice.dur : Math.min(4, 1 + why.length * 0.05)) + 1.1) : 2.2;
  const p = hoofdspeler(w), c = w.companion;
  const ok = playCinematic({
    id: 'story-swap', priority: 1, duration: dur, pause: true, keepMotion: true, letterbox: true, skippable: true, hideHud: true,
    kicker: 'Neemt het over', title: name, cardFor: Math.min(2.2, dur), accent: who,
    lines: why ? [{ speaker: name, text: why, at: 0.7, dur: dur - 0.9 }] : [],
    shot: (u, t) => {
      const v = p.inVehicle;
      const x = v ? v.x : p.x, y = v ? v.y : p.y, a = (v ? v.angle : p.angle) || 0;
      // from the other one, a fast whip over to the one who takes over, then a slow push-in
      const k = Math.min(1, t / 0.4), e = k * k * (3 - 2 * k);
      const ox = c ? c.x : x - Math.cos(a) * 2, oy = c ? c.y : y - Math.sin(a) * 2;
      const lx = ox + (x - ox) * e, ly = oy + (y - oy) * e;
      const r = (v ? 6.5 : 2.8) - u * 0.5, ca = a + 0.55;
      return { position: { x: x + Math.cos(ca) * r, y: y + Math.sin(ca) * r, z: v ? 2.6 : 1.75 }, lookAt: { x: lx, y: ly, z: v ? 1.1 : 1.45 }, fov: 44 - u * 4 };
    },
  });
  if (!ok) return false;
  whip(CHAR_COLOR[who] || '#3fc97a');
  return true;
}

let fadeEl = null;
function flash() {
  if (!fadeEl) {
    fadeEl = document.createElement('div');
    fadeEl.id = 'story-swap-fade';
    fadeEl.style.cssText = 'position:fixed;inset:0;z-index:13;background:var(--ds-c-glas);opacity:0;pointer-events:none';
    document.body.appendChild(fadeEl);
  }
  fadeEl.style.transition = 'none';
  fadeEl.style.opacity = '1';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fadeEl.style.transition = `opacity ${SWAP_FADE}s`;
    fadeEl.style.opacity = '0';
  }));
}

// --- skipping --------------------------------------------------------------------------

// One rule for every step, in the pause menu (Overzicht, Te doen) and the O button
// on screen: a skip is only offered once the player has tried, after a failed
// attempt, a requirement that stays unmet, or a long time stuck on the step
// (a running story mission too: it is aborted first). force: the dev panel
// and the story test.
function skipEarned(step) {
  return skipEarnedBy({
    fails: state.fails[step.id] || 0,
    gatedFor: rt.gatedSince >= 0 ? world.time - rt.gatedSince : -1,
    idleFor: isMissionActive() ? rt.runT : world.time - rt.enteredAt,
    relaxed: getDifficultyLevel() === 'ontspannen' || storyModeOn(),
    rescuedFor: rt.skipForced ? 1e9 : rt.rescuedAt >= 0 ? world.time - rt.rescuedAt : -1,
  });
}

// Wat een overslag altijd tegenhoudt (storyskip.js): een stap met noSkip, een film, een gast in de missie van de gastheer.
const skipBlocked = (step, { allowCinematic = false, clientInHostMission = null } = {}) => skipBlockers(step, {
  cinematic: !allowCinematic && isCinematicActive(),
  clientInHostMission: clientInHostMission == null ? (world.coopRole === 'client' && isMissionActive()) : !!clientInHostMission,
});

export function canSkipCurrent({ force = false, allowCinematic = false, clientInHostMission = null } = {}) {
  const step = rt.cur;
  if (!step || step.end) return false;
  if (skipBlockers(step, {}).length) return false;   // noSkip geldt ook voor de ontwikkelaarsknop
  if (isMissionActive() && !(step.kind === 'mission' && activeMissionIndex() === missionIdx(step))) return false;
  if (!force && skipBlocked(step, { allowCinematic, clientInHostMission }).length) return false;
  return force || skipEarned(step);
}

function skipOffered() {
  const step = rt.cur;
  if (!step || step.end || isMissionActive()) return false;
  return skipEarned(step) && canSkipCurrent();
}

// De bevestiging voor het menu en het scherm (storyskip.js skipExplain): wat je mist. null als er niets over te slaan valt.
export function getSkipPlan({ allowCinematic = false, clientInHostMission = null } = {}) {
  const step = rt.cur;
  if (!step || step.end || !canSkipCurrent({ allowCinematic, clientInHostMission })) return null;
  const def = step.kind === 'mission' ? getMissionDefs()[missionIdx(step)] : null;
  const won = step.kind === 'mission' && isMissionCompleted(missionIdx(step)) && !state.skipped.has(step.id);
  const pay = step.kind === 'mission' ? scaleIncome(skipPay((def && def.reward) || step.reward || 0, won)) : 0;
  return { id: step.id, kind: step.kind, pay, ...skipExplain(step, { pay }) };
}

// Herstelacties op de faalkaart (cinematics.js setOverslaanHaak / setHulpHaak): direct naast Opnieuw proberen, zonder losse pop-ups achteraf.
function bannerSkipAction({ gezamenlijk = false } = {}) {
  if (!world) return null;
  const step = rt.cur;
  if (!step || step.end || step.kind !== 'mission') return null;
  const plan = getSkipPlan({ allowCinematic: true, clientInHostMission: world.coopRole === 'client' && (isMissionActive() || !!gezamenlijk) });
  if (!plan) return null;
  const noot = plan.mist && plan.mist[0] ? plan.mist[0] : 'Geen volle beloning';
  const vraag = `${noot}. Druk nog eens op {O} om over te slaan.`;
  return {
    bevestigHtml: braceKeysHtml(vraag),
    bevestigTekst: vraag.replace('{O}', 'O'),
    voerUit: () => {
      if (isCinematicActive()) skipCinematic();
      groepAkkoord(world, 'verhaalstap', null, () => skipCurrent({ confirmed: true }), null);
    },
  };
}

// {H} bestaat niet op de controller te voet en niet op een aanraakscherm: daar blijft de vraag met knoppen (maybeOfferHelp).
const hulpOpKaart = () => !isPadActive() && !isTouchUi();

function bannerHelpAction() {
  if (!world || !hulpOpKaart()) return null;
  const step = rt.cur;
  if (!step || step.end || step.kind !== 'mission') return null;
  if (!canOfferBannerHelp(step.id, state.fails[step.id] || 0)) return null;
  return { aan: assistActive(), schakel: () => toggleLightAssist() };
}

// force: de ontwikkelaarsknop en de verhaaltest (geen bevestiging). Anders vraagt de speler het zelf, na een bevestiging in de
// UI (menu: spelbevestig.js; scherm: twee keer O): `confirmed` moet dan waar zijn. Een lopende missie wordt eerst gestopt
// (geen mislukking, geen Sikkom-kaart). Samen spelen: alleen het eigen verhaal van wie het doet verandert.
export function skipCurrent({ force = false, confirmed = false } = {}) {
  const step = rt.cur;
  if (!force && !confirmed) return false;
  if (!canSkipCurrent({ force })) return false;
  if (isMissionActive() && !cancelActiveMission(world)) return false;
  if (step.kind === 'mission') {
    const i = missionIdx(step);
    const def = getMissionDefs()[i];
    const won = isMissionCompleted(i) && !state.skipped.has(step.id);
    const pay = scaleIncome(skipPay((def && def.reward) || step.reward || 0, won)); // overslaan schaalt als de volle beloning (#1475)
    noteMoney('Missies');
    world.money += pay;
    markMissionCompleted(world, i);
    world.addMessage(`${step.id} overgeslagen. Verder met het verhaal${pay ? ` (+€${pay})` : ''}`, 4);
  } else {
    applyWaive(step);
    world.addMessage(`Overgeslagen: ${step.title}`, 3.5);
  }
  markDone(step, { skipped: true });
  hideSkip();
  return true;
}

function applyWaive(step) {
  if (!step.waive) return;
  if (step.waive === 'night') { setNight(); return; }
  if (step.waive === 'eikea') { waiveEikea(); return; }
  if (!grantStoryItem(world, step.waive) && step.goal && step.goal.req) state.waived.add(step.goal.req);
}

function initSkipUi() {
  if (els) return;
  const root = document.createElement('div');
  root.id = 'story-skip';
  root.hidden = true;
  root.innerHTML = '<button type="button"><span class="hud-key">O</span><span class="ss-label"></span></button>';
  document.body.appendChild(root);
  root.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); pressSkipHud(); });
  // "Zit je vast?" (#1450): het vangnet vraagt het eerst; ja voert de hulp uit, nee zet de teller terug
  const ask = document.createElement('div');
  ask.id = 'story-stuck';
  ask.hidden = true;
  ask.setAttribute('role', 'group');
  ask.innerHTML = `<span class="sk-q">${SOFTLOCK_TEXT.ask}</span><button type="button" data-sk="ja"><span class="hud-key">O</span><span class="sk-ja"></span></button><button type="button" class="sk-nee" data-sk="nee">${SOFTLOCK_TEXT.askNo}</button>`;
  document.body.appendChild(ask);
  ask.addEventListener('mousedown', (e) => e.stopPropagation());
  ask.addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (!b) return; e.stopPropagation(); answerStuck(b.dataset.sk === 'ja'); });
  els = { root, ask };
}

// Het antwoord op "Zit je vast?": ja voert de bewaarde hulp uit (bij het doel zetten, overslaan aanbieden, afronden), nee zet de teller terug.
function answerStuck(yes) {
  const q = rt.stuckAsk;
  rt.stuckAsk = null;
  if (!q || !world) return;
  const step = rt.cur;
  if (!yes || !step || step.end || step.id !== q.key) { if (!yes) declineStall(stall); return; }
  for (const a of q.acts) runAssist(world, step, a);
}

function updateStuckUi() {
  if (!els || !els.ask) return;
  const q = rt.stuckAsk;
  if (q && (world.time > q.until || !rt.cur || rt.cur.end || rt.cur.id !== q.key || stall.episode !== q.episode)) rt.stuckAsk = null; // verlopen, andere stap of weer in beweging: geen antwoord is geen hulp
  const skipUp = !!(els.root && !els.root.hidden);
  const show = !!rt.stuckAsk && !skipUp && !world.pigeonMode && !isCinematicActive() && !isMissionActive();
  if (show) {
    const label = rt.stuckAsk.acts.some((a) => a === 'bring' || a === 'rescue-goal') ? SOFTLOCK_TEXT.askBring : SOFTLOCK_TEXT.askSkip;
    const el = els.ask.querySelector('.sk-ja');
    if (el.textContent !== label) el.textContent = label;
  }
  if (els.ask.hidden === show) { els.ask.hidden = !show; document.body.classList.toggle('story-stuck-on', show); }
  if (show && world.input.wasPressed('o')) { world.input.consume('o'); answerStuck(true); }
}

// Op het scherm: de eerste druk op O vraagt het, de tweede (binnen 8 seconden) slaat over. Zo gaat het nooit per ongeluk.
function pressSkipHud() {
  // Samen spelen (besluit 11, 13-12): met anderen in de sessie is overslaan een voorstel aan de groep (J of N), voor elke speler hetzelfde; alleen of zonder sessie meteen
  if (rt.skipAskUntil > world.time) { rt.skipAskUntil = -1; groepAkkoord(world, 'verhaalstap', null, () => skipCurrent({ confirmed: true }), null); return; }
  rt.skipAskUntil = world.time + 8;
}

function hideSkip() {
  if (els) els.root.hidden = true;
  document.body.classList.remove('story-skip-on');
}

function updateSkipUi() {
  if (!els) return;
  const show = rt.skipUntil > world.time && skipOffered() && !world.pigeonMode && !playerBusy(world, ACTIVITY_BUSY).busy;
  if (show) {
    const plan = rt.skipAskUntil > world.time ? getSkipPlan() : null;
    const label = plan ? `Zeker weten? Je krijgt ${plan.pay ? '€' + plan.pay + ' (de helft)' : 'niets'} en mist de rest. Druk nog eens op {O}` : rt.cur && rt.cur.kind === 'activity' ? 'Sla deze stap over, verder met het verhaal' : 'Sla deze missie over, verder met het verhaal';
    const el = els.root.querySelector('.ss-label');
    if (el.dataset.label !== label) { el.dataset.label = label; el.innerHTML = braceKeysHtml(label); } // {O} wordt het toetsplaatje (volgt herbinden en controller)
  }
  if (els.root.hidden === show) { els.root.hidden = !show; document.body.classList.toggle('story-skip-on', show); }
  if (show && world.input.wasPressed('o')) { world.input.consume('o'); pressSkipHud(); }
}

// --- mission hooks ------------------------------------------------------------------------

// A mission started early (its marker shows during the activity before it)
// makes the open activities before it moot: they count as done, keeping
// their unlocks and story beats, without their "done" line.
function onPassed(w, i) {
  const k = STEPS.findIndex((s) => s.kind === 'mission' && missionIdx(s) === i);
  for (let j = 0; j < k; j++) {
    const s = STEPS[j];
    if (s.kind === 'activity' && stepAvailable(s) && !state.done.has(s.id) && !chainExempt(s.id) && !s.elective) markDone(s, { quiet: true });   // a kan-stap stays open
  }
  for (const s of STEPS) {
    if (s.kind === 'mission' && missionIdx(s) === i && !state.done.has(s.id)) markDone(s);
  }
  rt.cur = undefined;
}

// #1393: a story mission started before its step (its marker shows during the activity before it, or Te doen): one sentence
// who and why, once per step per session, never a name the player has not met yet (storyrecap.js earlyAnchorFor).
// Samen spelen: this is the story of the player in this game; a guest's own mission runs in its own chain (missions.js).
function anchorEarly(w, i) {
  const step = STEPS.find((s) => s.kind === 'mission' && missionIdx(s) === i);
  if (!step || !w || !w.addMessage) return;
  if (typeof w.coopGroepSleutel === 'string' && w.coopGroepSleutel.startsWith('groep:')) return; // a guest's own mission is not this story
  if (!rt.anchored) rt.anchored = new Set();
  const counts = (s, k) => isDone(s, k) || !stepAvailable(s) || chainExempt(s.id) || !!s.elective;
  const anchor = earlyAnchorFor({ step, steps: STEPS, isDone: counts, dossiers: DOSSIERS, why: WHY, shown: rt.anchored });
  if (!anchor) return;
  rt.anchored.add(step.id);
  w.addMessage(anchor, 5, { key: 'verhaal-anker' });
}

function onFailed(w, i) {
  const step = rt.cur;
  if (!step || step.end || step.kind !== 'mission' || missionIdx(step) !== i) return;
  state.fails[step.id] = (state.fails[step.id] || 0) + 1;
  if (state.fails[step.id] === 2) {
    const tip = stepTip(step.id);   // #1682: stap-eigen tip bij herhaald falen
    if (tip) w.addMessage(tip, 7);
  }
  // hulp aanbieden (#215) zonder {H}: even na het mislukscherm
  if (!hulpOpKaart()) rt.helpOffer = { at: w.time + 4, id: step.id };
}

function onGated() {
  rt.guideT = 0;
}

// --- init / update ------------------------------------------------------------------------

// what the validity of a queued message is judged against (validity.js)
function validityNow() {
  if (!world) return null;
  const s = currentStep();
  const m = world.mission;
  const ik = hoofdspeler(world);
  return { time: world.time, stepIndex: s && !s.end ? STEPS.indexOf(s) : STEPS.length, mission: m ? { phase: m.phase, index: m.index } : null, player: ik ? { x: ik.x, y: ik.y } : null };
}

export function initStory(w) {
  world = w;
  w.storyActions = { rescue: () => storyRescue(), canRescue: () => !!rt.cur && !rt.cur.end && !isMissionActive() };   // safety.js bringToGoal en het menu
  setVerhaalThuisBron(() => stepPlaysAtHome(currentStep())); // spawnbinnen.js: Doorgaan bij een stap die thuis speelt komt boven uit
  setValidityContext(validityNow);
  registerChainHost({ isDone: (id) => state.done.has(id), profile: () => careerChoiceProfile }); // loopbaanketens (#1393): ketenstappen van een niet-verdiepte loopbaan slaat de verhaallijn over (career_chains.js); `profile` kan de trigger aanleveren
  setMissionHooks({ waived: (key) => state.waived.has(key), skipped: (i) => STEPS.some((s) => s.kind === 'mission' && missionIdx(s) === i && state.skipped.has(s.id)), passed: onPassed, failed: onFailed, gated: onGated, canStart: (cw, i) => { const ok = swapDone(cw, i); if (ok) anchorEarly(cw, i); return ok; } });
  // travel steps (storyreis.js): at the place the trip goes to, however you got there
  const busyNow = () => isMissionActive() || isCinematicActive() || narrativeBusy() || !!w.pigeonMode || !!w.pendingRespawn;
  Object.assign(GOALS, FUN_GOALS, EIKEA_GOALS, makeReisGoals({
    getWorld: () => world,
    busy: busyNow,
    talking: talkActive,
    playLines: (id, from) => {
      onStoryReady(id, () => {
        if (playStepScene(world, from ? `${id}@${from}` : id, storyLines(id, { from }))) return;
        playTalk(talkLines(id, { from }), { id: 'reis:' + id, delay: 1.5 });
      });
    },
  }));
  setMeetHook(meet);
  applySwitchHook({ mag: (x) => !(isCinematicActive() || isMissionActive() || x.pigeonMode || x.pendingRespawn || hoofdspeler(x).ragdoll), toon: (x, tekst) => { flash(); x.addMessage(tekst, 3); } });
  // #986: is de opening de eerstvolgende film, dan slaat de spelstart zijn vlucht-in over (cinematics.js)
  setOpeningDueProbe(() => {
    if (!world) return false;
    const st = currentStep();
    return openingIsNext({ stepIsOpening: !!st && !st.end && st.goal && st.goal.type === 'opening', client: world.coopRole === 'client', dataReady: storyDataReady() });
  });
  initStoryFun(w);
  zetVariantHaak(() => (rt.cur && !rt.cur.end && rt.cur.goal && rt.cur.goal.type === 'dienst' && rt.base && rt.base.phase === 'werk' ? variantVanDoel(rt.cur.goal) : null));
  initStoryEikea(w, () => (rt.cur && !rt.cur.end && rt.cur.goal && rt.cur.goal.type === 'eikea' ? rt.base : null));
  initSkipUi();
  setOverslaanHaak(bannerSkipAction);
  setHulpHaak(bannerHelpAction);
  // kwaliteitsronde 0.70 (S6): de meldingenwachtrij ruimt bij de start van een andere missie de meldingen van de vorige op
  setNoticeScopeSource(() => activeMissionIndex());
  registerNarrative('say', { active: () => (!!world && (rt.sayUntil || 0) > world.time) || bridgeActive() });
  // Loopbaan-keuzemomenten: laad profiel en injecteer CSS (#1393)
  careerChoiceProfile = loadCareerChoiceProfile();
  injectCareerChoiceStyles();
  ready = true;
  window.__story = storyApi;
}

// Kusjes (K) unlock with the first real kiss, after the Ontzet (M26; M16 is a near-kiss); before that K is a friendly high five
// (player.js, prompts.js, pausemenu.js read world.kissUnlocked; romancepace.js decides which gesture).
// The step comes from the tempo table (romancepace.js, moment 'kus-vrij'), so the pace of the romance has one source.
const KISS_STEP = KISS_STEP_ID;
// M26 itself, not a later mission played ahead; and only once the story has
// got there: M26 played ahead from Te doen left the
// missions before it open, and whoever you played then (Tammo or Tessa,
// depending on the step you were at) could kiss from H7 on.
function kissUnlockedNow() {
  const step = STEP_BY_ID.get(KISS_STEP);
  if (!step) return false;
  const i = missionIdx(step);
  const k = STEPS.indexOf(step);
  // isDone, not state.done: a loopbaan already begun also passes the kiss step (#431)
  const passed = isDone(step, k) || state.skipped.has(KISS_STEP) || (i >= 0 && isMissionCompleted(i));
  if (!passed) return false;
  return STEPS.slice(0, k).every((s, j) => s.kind !== 'mission' || !stepAvailable(s) || isDone(s, j));
}

// #654: throttle voor de per-frame herberekening
// ADR 0075: dezelfde 200 ms-tik, maar bij een leeg ui-budget hoogstens 3 x zo lang uitgesteld; zonder meetpunt of binnen budget gelijk aan makeTick
const storyTick = frameBudget.tick(SYS.ui, 200);
let curCache = null, storyDoneSize = -1;
// Het vangnet voor een stap die vastzit (softlock.js) en de vraag "Zit je vast?": een eigen tik, los van updateStory, zodat een fout
// vóór het einde van updateStory (currentStep, enter, updateSkipUi) het vangnet niet meeneemt (robuustheidsaudit B5).
export function updateSoftlock(dt, w) {
  if (!document.body.classList.contains('game-started')) return;
  softlockTick(dt, w, rt.cur);
  updateStuckUi();
}

export function updateStory(dt, w) {
  if (!ready) return;
  world = w;
  const started = document.body.classList.contains('game-started');
  // #758: één 5 Hz-tick per frame, gedeeld door de kus-unlock en de stappencache. Twee losse
  // aanroepen gebruikten dezelfde tick: de eerste zette hem, waardoor de tweede altijd vals was.
  const storyDue = started && storyTick(performance.now());
  if (started) {
    // set on the first frame in play (no card for a loaded save), the card
    // only when it unlocks while playing
    // #654: de kus-unlock en de volgende stap hoeven niet 60x/s herberekend
    if (storyDue) {
      const kiss = kissUnlockedNow();
      if (kiss && w.kissUnlocked === false) w.addMessage('Nieuw: geef elkaar een kusje met {K}', 4, { key: 'kiss-unlock' });
      w.kissUnlocked = kiss;
      // V5f: één keer per spel, na de eerste missie, de uitleg van vrij wisselen (niet in Samen spelen, niet midden in iets)
      if (!inSamenSessie(w) && state.done.has('M01') && !state.flags.has(FREE_SWAP_HINT) && !isMissionActive() && !isCinematicActive() && !playerBusy(w).busy) {
        state.flags.add(FREE_SWAP_HINT);
        w.addMessage('Nieuw: wissel buiten missies tussen Tammo en Tessa met {B}', 5, { key: 'free-swap-hint' });
      }
    }
  }
  if (w.devInvuln) { w.health = 100; if (w.pendingRespawn && !w.pendingRespawn.busted) w.pendingRespawn = null; }
  if (!started) return;
  // #654: currentStep() (37 stappen met Set-lookups) op ~5 Hz of bij een afgeronde stap
  if (storyDue || state.done.size !== storyDoneSize || curCache === null) {
    curCache = currentStep();
    storyDoneSize = state.done.size;
  }
  const cur = curCache;
  const same = cur === rt.cur || (cur.end && rt.cur && rt.cur.end === cur.end);
  if (!same) enter(cur);
  const step = rt.cur;
  rt.runT = step && !step.end && step.kind === 'mission' && activeMissionIndex() === missionIdx(step) ? (rt.runT || 0) + dt : 0;
  updateSkipUi();
  // P28 (B5): het softlockvangnet draait los van updateStory (updateSoftlock, door main.js in een eigen frameGuard): een fout hierboven zet het niet stil
  if (rt.helpOffer && w.time > rt.helpOffer.at && !isCinematicActive() && !isBannerUp() && !w.paused) {
    const o = rt.helpOffer;
    rt.helpOffer = null;
    maybeOfferHelp(w, o.id, state.fails[o.id] || 0);
  }
  updateCharacter(w);
  if (w.input && w.input.wasPressed && w.input.wasPressed(FREE_SWAP_KEY) && !inSamenSessie(w)) tryFreeSwap(w);
  updateStoryTalk(dt, w);
  updateStoryFun(dt, w, step, rt.base);
  updateStoryEikea(dt, w, step, rt.base);
  if (!step) return;
  if (step.end) {
    if (rt.cardPending && !isMissionActive() && !isCinematicActive() && !narrativeBusy() && !w.pigeonMode && playEndCard(rt.cardPending)) { rt.cardPending = null; rt.cur = undefined; curCache = null; }
    else if (!rt.cardPending && step.finale && state.cards.has(step.end)) updateCredits(dt, w);
    return;
  }
  // Deel 4 is extra: the credits of the main story may roll in the middle of it
  if (PARTS[step.part].after && state.cards.has(FINALE_PART)) updateCredits(dt, w);
  if (rt.recapPending && !isMissionActive() && !isCinematicActive() && !narrativeBusy() && !w.pigeonMode && !w.pendingRespawn) {
    const part = rt.recapPending;
    rt.recapPending = null;
    if (playRecap(part)) { state.flags.add('recap:' + part); rt.leadAt = w.time + LEAD_DELAY; }
  }
  // V4c: de hoofdstukkaart wacht tot het kalm is (na de missiebanner en de scène van de stap); alleen in het eigen spel (eigen: true)
  if (rt.milestonePending && !isMissionActive() && !isCinematicActive() && !isBannerUp() && !narrativeBusy() && !w.pigeonMode && !w.pendingRespawn && sinceCinematic() > LEAD_AFTER_SCENE) {
    const c = rt.milestonePending;
    rt.milestonePending = null;
    showBigMoment({ soort: 'mijlpaal', klein: c.klein, titel: c.titel, regelNl: c.regelNl, rijdend: rijdendVan(w), eigen: true });
    w.phoneRecapDue = c.id;   // #1363: recapcardrun.js stuurt er één korte telefoonrecap bij (lokaal, per speler)
  }
  // Loopbaan-keuzemomenten: toon de keuzekaart wanneer het kalm is (#1393)
  if (rt.careerChoicePending && !isMissionActive() && !isCinematicActive() && !narrativeBusy() && !w.pigeonMode && !w.pendingRespawn && sinceCinematic() > LEAD_AFTER_SCENE) {
    const moment = rt.careerChoicePending;
    rt.careerChoicePending = null;
    // #1531: een kennismaking is een rustige melding, geen keuzescherm dat het spel stopt; het kaartje blijft in Overzicht > Loopbanen staan
    const note = isCalmCareerMoment(moment) ? careerIntroNote(moment) : null;
    if (note) {
      // besluit eigenaar 13-12: eerst een natuurlijke hint in de wereld: de partner stuurt een bericht met de plek en de eerste klus; de melding blijft als reserve
      const hint = careerIntroHint(moment, hoofdspeler(w).character === 'tammo' ? 'tammo' : 'anita');
      if (hint) phone(hint.wie, hint.tekst, 9, undefined, true);
      else w.addMessage(note.tekst, 9, { kind: 'loopbaan', key: `career-intro:${moment.loopbaan}` });
      recordChoice(careerChoiceProfile, moment, 'later');
      saveCareerChoiceProfile(careerChoiceProfile);
    } else showCareerChoiceCard(moment, {
      onChoice: (m, keuze) => {
        const result = handleCareerChoice({ moment: m, keuze, profiel: careerChoiceProfile });
        recordChoice(careerChoiceProfile, m, keuze);
        saveCareerChoiceProfile(careerChoiceProfile);
        if (result.action === 'deepen') {
          startCareerChain(m.loopbaan, m);
        }
      },
    });
  }
  // De partner meldt één keer (stil) dat boeren en voetballen nu al kunnen, zodra het Loket achter de rug is en het kalm is (career_early.js)
  if (!state.flags.has(EARLY_OFFERED_FLAG) && careerChoiceProfile && earlyReached({ done: state.done, currentId: step && !step.end ? step.id : null }) && !isMissionActive() && !isCinematicActive() && !narrativeBusy() && !w.pigeonMode && !w.pendingRespawn && sinceCinematic() > LEAD_AFTER_SCENE) {
    const ctx = earlyCtx();
    state.flags.add(EARLY_OFFERED_FLAG);
    const open = EARLY_OFFERS.filter((o) => earlyStatus(o.id, ctx) === 'beschikbaar');
    const t = open.length ? earlyText(open[0], 'aanbod', hoofdspeler(w).character === 'tammo' ? 'tammo' : 'anita') : null;
    if (t) phone(t.wie, open.length > 1 ? `${open.map((o) => o.naam).join(' en ')} kan al. Kijk bij Loopbanen in het Overzicht.` : t.tekst, 8, undefined, true);
  }
  if (rt.clueToasts.length && !isCinematicActive() && !w.pigeonMode) {
    const c = rt.clueToasts.shift();
    // 22-11: the Aanwijzingen tab is gone from the pause menu (#1122), so the toast no longer promises a list to look it up in
    w.addMessage(`${c.kind === 'taal' ? 'Gronings geleerd' : c.kind === 'hart' ? 'Onthouden' : 'Opgevallen'}: ${c.title}`, 4.5);
    playClueSting();
  }
  // the next step's text waits until a scene has been over for a moment, and
  // until the step's character has taken over: its "Bel Rikus" would hold the handover off
  const handoverDue = !!step.player && hoofdspeler(w).character !== step.player && !isMissionActive();
  // S8c (#1484): ook niet tijdens een missie: de Kletsmaar-melding van de verhuizing kwam midden in de stunt van M01
  if (rt.leadAt >= 0 && w.time >= rt.leadAt && !isCinematicActive() && sinceCinematic() > LEAD_AFTER_SCENE && !storyFunBusy() && !handoverDue && !isMissionActive()) {
    rt.leadAt = -1;
    rt.led.add(step.id);
    if (step.lead) phone(who(step.lead[0]), step.lead[1], 7, undefined, !!step.silent);
    sendScript(step, 'start');
    const buy = isPurchase(step) && (world.storyGuide && world.storyGuide.buy ? world.storyGuide.name : storyBuyLabel(world));
    if (buy) world.addMessage(`Voor het verhaal: ${buy}`, 6, { kind: 'missie', key: 'story-buy' });
    if (step.say) rt.sayAt = w.time + (step.lead ? SAY_AFTER_LEAD : 0);
    queueContacts(step, 'lead');
  }
  // the companion's remark follows the lead text instead of talking over it
  if (rt.sayAt >= 0 && w.time >= rt.sayAt && !isCinematicActive() && !isCallActive() && mayStart('say')) {
    rt.sayAt = -1;
    if (step.say) companionSays(w, step.say[1]);
  }
  // travel beats (#97): the choice ride along / drive / skip before a long jump, behind ?reizen
  if (FLAGS.reizen && rt.leadAt < 0) {
    tickStoryTravel({ on: true, step, flags: state.flags, world: w, ride: rideWith(w, startMeerijden), script: storyScene,
      busy: isMissionActive() || isCinematicActive() || narrativeBusy() || !!w.pigeonMode || !!w.pendingRespawn || travelPromptOpen() });
  }
  // #1091: bij een ver doel zegt het andere personage dat het ook met de taxi of het OV kan (geen keuzescherm)
  if (FLAGS.reizen && rt.leadAt < 0) tickOvHint(w, dt);
  // the voorschot follows the lead that says what it is for
  if (rt.leadAt < 0 && (rt.voorschotT -= dt) <= 0) { rt.voorschotT = 2; checkVoorschot(step); }
  if (step.kind === 'activity') {
    const g = GOALS[step.goal.type];
    if (step.goal.type === 'night' || step.goal.type === 'home') updateHomeWait(step);
    if (g && g.met(step, rt.base)) { markDone(step); rt.cur = undefined; return; }
  } else if (rt.gate === 'night' && !isMissionActive()) updateHomeWait(step);
  if ((rt.guideT -= dt) <= 0) { rt.guideT = GUIDE_EVERY; refreshGuide(); }
  // wie bezig is met een bijbaan, wedstrijd of minigame zit niet vast: die tijd telt niet voor de herinnering en de overslag
  // (een voetbalwedstrijd van 5,5 minuten gaf anders "Sla deze stap over" over het eindverslag)
  if (playerBusy(w, ACTIVITY_BUSY).busy) rt.enteredAt += dt;
  if (remindDue(w.time - rt.enteredAt, rt.remindN || 0) && !isMissionActive() && !isCinematicActive()) {
    const k = rt.remindN || 0;
    rt.remindN = k + 1;
    rt.reminded = true;
    // de overslagknop bij de eerste herinnering alleen voor wie echt vastzit (een minuut stilstand met invoer, softlock.js), niet voor wie
    // gewoon onderweg is: 117 van de 176 activiteitsstappen duren langer dan 5 minuten (kwaliteitsronde 0.70, verhaal-kern punt 3)
    if (step.kind === 'activity' && k === 0 && stall.t >= REMIND_SKIP_STALL_S) rt.skipUntil = w.time + 60;
    const from = step.lead ? who(step.lead[0]) : 'Anita';
    const remind = from === 'Tammo' ? SMS_SAY.remindT : from === 'Anita' ? SMS_SAY.remindA : null;
    phone(from, remindText(k, doelInZin(rt.gate && isWaitKey(rt.gate) ? waitInfo(rt.gate, { hour: w.clock, inFlat: inHomeFlat() }).doel : stepDoel(step))), 6, k === 0 && remind ? remind.lines[0] : undefined, !!step.silent); // alleen de eerste heeft een opname
  }
}

// --- softlockvangnet (01-12, docs/SOFTLOCK-VRIJ-01-12.md) --------------------------------------------------------------------
// De regels staan in softlock.js (pure, getest over elke stap en elke fout); hier worden ze met de wereld verbonden.
// Samen spelen: alles werkt op het eigen lichaam en het eigen verhaal van wie het doet; de wereld van de gastheer blijft ongemoeid.
const stall = nieuwStall();
const REMIND_SKIP_STALL_S = 60;   // zo lang stilstand met invoer voordat de herinnering ook de overslagknop toont
const ACTIVITY_BUSY = ['sideJob', 'challenge', 'race', 'padel', 'activityGame', 'heliRun', 'balloon', 'train', 'activity', 'activeRace'];
const MISSION_BUSY = ['missionPhase', 'mission', 'respawn', 'pigeon'];

function softlockTick(dt, w, step, opt = {}) {
  if (!step || step.end || !w.input) return;
  const p = hoofdspeler(w);
  if (!p) return;
  const body = p.inVehicle || p;
  const missionOn = isMissionActive();
  const activity = playerBusy(w, ACTIVITY_BUSY).busy || missionOn;   // een missie waarin je een kwartier niet beweegt telt als vast (stap in een fase die nooit eindigt)
  const narrative = !opt.quiet && (narrativeBusy() || isCinematicActive());   // quiet: de QA-simulatie loopt sneller dan de echte tijd, gesprekken dat niet
  const busy = !!w.paused || !!w.uiPaused || narrative || activity || isShopOpen() || playerBusy(w, MISSION_BUSY).busy || !!rt.stuckAsk;
  // #1450: alleen stilstand met invoer telt (lopen, sturen, een toets); rondkijken, AFK of praten met een vriend niet. quiet: de QA-simulatie
  const inp = w.input;
  const input = opt.quiet ? true : inputTrying({ axis: inp.axis ? inp.axis() : null, keys: (inp.keys ? inp.keys.size : 0) + (inp.padKeys ? inp.padKeys.size : 0), mouseDown: inp.mouse && inp.mouse.down });
  const g0 = w.storyGuide;
  const nearRing = !!g0 && stepHasPlace(step) && Number.isFinite(g0.x) && Number.isFinite(g0.y) && Math.hypot(g0.x - body.x, g0.y - body.y) <= NEAR_RING_M;
  const r = stepStall(stall, dt, { key: step.id, x: body.x, y: body.y, busy, narrative, activity, input, paused: !!w.paused || !!w.uiPaused, nearRing: nearRing && !busy && input });
  if (!r.fire) return;
  if (r.fire === 'hint') { w.addMessage(SOFTLOCK_TEXT.hint, 8); return; }
  if (r.fire === 'unblock-narrative') {
    // een missie die zelf vastzit (een fase die nooit eindigt): stoppen, geen mislukking; opnieuw beginnen kan via de startmarker
    if (isMissionActive() && cancelActiveMission(w)) w.addMessage(SOFTLOCK_TEXT.missionStopped, 8);
    else if (activity) w.addMessage(SOFTLOCK_TEXT.activityStopped, 8); // P28 (B7): een bezigheid zonder missie eindigt niet meer zonder uitleg
    releaseAllPlay(w);
    return;
  }
  const g = w.storyGuide;
  const hasPlace = stepHasPlace(step) && !!g && Number.isFinite(g.x) && Number.isFinite(g.y);
  const vrij1 = (x, y) => !buildingAt(w.map, x, y, 0.5) && !waterAt(w.map, x, y);
  const acts = decideAssist({
    stalledS: r.t, hasPlace, nearGoal: !hasPlace || Math.hypot(g.x - body.x, g.y - body.y) < NEAR_GOAL_M,
    placeOk: hasPlace ? vrij1(g.x, g.y) : false, gated: gateOpenNow(step), rescued: rt.rescuedAt >= 0, blockers: [], noSkip: stepNoSkip(step), calm: !isMissionActive() && !isCinematicActive() && !w.pendingRespawn,
  });
  // #1450: verplaatsen, overslaan en afronden gebeuren nooit zonder vraag (ook niet in Samen spelen); de rest meteen.
  // quiet (de QA-simulatie) beantwoordt de vraag zelf met ja.
  const ask = acts.filter(needsAsk);
  for (const a of acts) if (!needsAsk(a)) runAssist(w, step, a);
  if (ask.length) {
    if (opt.quiet) for (const a of ask) runAssist(w, step, a);
    else rt.stuckAsk = { acts: ask, key: step.id, until: w.time + ASK_TIMEOUT_S, episode: stall.episode };
  }
}

function runAssist(w, step, a) {
  if (a === 'bring' || a === 'rescue-goal') { if (storyRescue()) w.addMessage(SOFTLOCK_TEXT.bring, 4); }
  else if (a === 'offer-skip') { rt.skipForced = true; rt.skipUntil = w.time + SKIP_OFFER_S; w.addMessage(SOFTLOCK_TEXT.skip, 8); }
  else if (a === 'lend') lendGate(step);
  else if (a === 'force') forceFinish(step);
  else if (a === 'unblock') releaseAllPlay(w);
  else w.addMessage(SOFTLOCK_TEXT.hint, 8);
}

// Een eis die nog niet gehaald is (wapen, fiets, auto, boot, nacht) of een kost die de speler niet heeft, bij een stap die vastzit.
const gateOpenNow = (step) => !!step && !step.end && ((!!rt.gate && stepCanBeGated(step)) || (!!step.cost && world.money < step.cost));

// Het spel maakt de eis haalbaar in plaats van over te slaan: het ontbrekende wordt geleend (een wapen, een fiets of een auto uit de winkel
// van het verhaal, een huurboot, de klok naar de avond) of het geld wordt aangevuld (een kost). Zelfde middelen als een overslag, maar de missie blijft te spelen.
function lendGate(step) {
  const gate = rt.gate;
  if (gate) {
    if (isWaitKey(gate) || gate === 'night') setNight();
    else if (!grantStoryItem(world, gate === 'heist' ? 'incognito' : gate)) state.waived.add(gate);
    rt.gate = null; rt.gatedSince = -1;
    world.addMessage(SOFTLOCK_TEXT.lend, 7);
  }
  if (step.cost && world.money < step.cost) {
    noteMoney('Cadeaus'); ontvang(world, Math.ceil((step.cost - world.money + 25) / 5) * 5);
    world.addMessage(SOFTLOCK_TEXT.lendMoney, 7);
  }
  refreshGuide();
}

// Alles weghalen wat de speler vasthoudt (safety.js releaseAll): een minigame, bijbaan, film, gesprek, winkelmenu, de duif.
function releaseAllPlay(w) {
  if (w.safetyActions && w.safetyActions.releaseAll) w.safetyActions.releaseAll();
}

// Een stap die niet over te slaan is (de opening, het afscheid, het slot, de kaart) en blijft hangen: na een kwartier stilstand
// gedwongen af, zoals een overslag (de vlaggen en kaarten van de stap staan er dan ook). Nooit tijdens een film of lopende missie.
function forceFinish(step) {
  if (!step || step.end || isCinematicActive() || isMissionActive()) return false;
  console.warn('[softlock] stap gedwongen afgerond na lange stilstand:', step.id);
  applyWaive(step);
  markDone(step, { skipped: true });
  hideSkip();
  rt.cur = undefined;
  world.addMessage(SOFTLOCK_TEXT.force, 3);
  return true;
}

// "Vastgelopen? Breng me bij het doel" (menu) en het vangnet: de speler op een vrije, veilige plek bij het doel van de stap zetten.
// Een lopende missie blijft aan zijn eigen regels (Missie stoppen). Een auto of fiets gaat mee, een boot, helikopter of trein niet
// (de speler stapt dan uit). Na een redding zonder voortgang is overslaan verdiend (storyskip.js SKIP_RESCUED_S).
export function storyRescue() {
  const step = rt.cur;
  if (!world || !step || step.end || isMissionActive()) return false;
  if (!world.storyGuide) refreshGuide();
  const g = world.storyGuide;
  if (!g || !Number.isFinite(g.x) || !Number.isFinite(g.y)) { rt.rescuedAt = world.time; return false; }
  releaseAllPlay(world);
  const p = hoofdspeler(world);
  const v = p.inVehicle;
  if (v && (v.isBoat || v.isHeli || v.isTrain || v.isPlane)) p.exitVehicle(world.map, world);
  const vrij1 = (x, y) => !buildingAt(world.map, x, y, 0.5) && !waterAt(world.map, x, y);
  const vrijRuim = (x, y) => openRond(vrij1, x, y);
  const land = (spot) => {
    const q = hoofdspeler(world);
    const [ex, ey] = world.map.escapeBuilding ? world.map.escapeBuilding(spot.x, spot.y, 0.5) : [spot.x, spot.y];
    if (q.inVehicle) { q.inVehicle.x = ex; q.inVehicle.y = ey; q.inVehicle.speed = 0; }
    q.x = ex; q.y = ey;
  };
  const spot = jumpSpot(null, g, { dist: 6, vrij: vrijRuim }) || jumpSpot(null, g, { dist: 6, vrij: vrij1 });
  if (!spot) { rt.rescuedAt = world.time; return false; }
  const from = { x: p.x, y: p.y };
  land(spot);
  if (Math.hypot(p.x - from.x, p.y - from.y) >= JUMP_M) world.devJumpLoad = true;   // een verre sprong: het laadscherm vangt de tegels op
  const token = ++jumpSettle;
  withTiles(world.map, [[spot.x, spot.y]], () => {
    const q = hoofdspeler(world);
    if (token !== jumpSettle || Math.hypot(q.x - spot.x, q.y - spot.y) > 12 || vrijRuim(q.x, q.y)) return;
    const again = jumpSpot(null, g, { dist: 6, vrij: vrijRuim }) || jumpSpot(null, g, { dist: 6, vrij: vrij1 });
    if (again) land(again);
  }, { radius: 400, token: 'sprong' }).catch(() => {});
  rt.rescuedAt = world.time;
  stall.key = '';   // de teller begint opnieuw bij het doel
  return true;
}

// --- save -----------------------------------------------------------------------------------

export function getStorySave() {
  // A step whose loopbanen all began is done in this save as well (#431): the same save loads at the same place, and
  // the load card shows it. That is one-way (a loopbaan never ends), and the step the player is on stays open.
  const loopbaan = STEPS.filter((s) => stapAfgeleidGedaan(s, isLoopbaanGestart, onStepId())).map((s) => s.id);
  const done = new Set([...state.done, ...loopbaan]);
  return {
    v: 2, done: [...done], skipped: [...state.skipped], fails: { ...state.fails },
    waived: [...state.waived], voorschot: [...state.voorschot], cards: [...state.cards], flags: [...state.flags],
    ...(state.gate ? { gate: stampGate(state.gate, storyGateProgress()) } : {}),
    ...(state.pick ? { pick: state.pick } : {}),
    ...stepBasesSave(),
  };
}
// The progress of open steps with repeats (storybase.js; audit state machines 13-12, nr. 6): an optional field, an older game ignores it.
function stepBasesSave() {
  const bases = basesToSave(rt.bases, (id) => STEP_BY_ID.get(id), (id) => state.done.has(id), stapTelling);
  return Object.keys(bases).length ? { bases } : {};
}

// De stand voor de gedeelde poort (unlockgate.js): alleen de eigen voortgang van deze speler. Een gast heeft zijn eigen.
// F2 (#1460): de poort wordt per beeld gevraagd (kaartpictogrammen, bezitstakken, nieuw-in-je-menu) en rekent elke keer het hele verhaal door
// (mainStep: een kwadratische doorgang). In het lopende spel (framebudget levend) blijft het antwoord kort staan; elke verandering van de eigen voortgang
// (klaar, kaarten, gekozen kan-stap, huidige stap, vlaggen) maakt hem meteen ongeldig, een begonnen loopbaan na hoogstens GATE_MEMO_MS. Zonder levend
// meetpunt (tests, scripts) rekent hij altijd opnieuw, zoals voorheen. Het verhaal zelf (currentStep) gebruikt dit niet.
const GATE_MEMO_MS = 250;
let gateMemo = null;
export function storyGateProgress() {
  if (!frameBudget.active()) return storyGateProgressNow();
  const t = performance.now();
  const m = gateMemo;
  if (m && t - m.t < GATE_MEMO_MS && m.done === state.done.size && m.cards === state.cards.size && m.flags === state.flags.size && m.cur === rt.cur && m.pick === state.pick && m.gate === state.gate && m.doneSet === state.done) return m.v;
  const v = storyGateProgressNow();
  gateMemo = { t, v, done: state.done.size, cards: state.cards.size, flags: state.flags.size, cur: rt.cur, pick: state.pick, gate: state.gate, doneSet: state.done };
  return v;
}
function storyGateProgressNow() {
  const c = mainStep();
  // een verhaal waar nog niets in gedaan is, is een nieuw spel: alles dicht tot het verhaal het opent (besluit eigenaar: het verhaal opent alles).
  // Zonder dit gold 'geen poort = oude save = alles open' ook in de eerste seconden van een nieuw spel en bij een gast zonder eigen opening (24-11: de voetbaltip in akte 1).
  // (alleen in akte 1: een oude save van voor 0.5.0 zonder verhaaldata leidt zijn stap af uit de missies en houdt daar zijn 'alles open'; wat een speler al begon, blijft open via begun)
  const gate = state.gate || (state.done.size === 0 && (!c || c.part === 'kop') ? newGate() : undefined);
  return progressFrom({ stepId: c && !c.end ? c.id : null, ended: !!(c && c.end && c.finale), gate, begun: (id) => isLoopbaanGestart(id) || earlyBegun(id, state.flags) });
}
// Een proeverij (40-uurbrief 29-11): zolang de huidige stap een bijbaan van dit vak vraagt (goal.proeverij), staat dat vak open; daarna blijft de baan open omdat hij gespeeld is.
const proeverijOpen = (vak) => { const st = rt.cur; return !!st && !st.end && !!st.goal && st.goal.type === 'sideJob' && !!st.goal.proeverij && jobIds(st).some((j) => vakVanBaan(j) === vak); };
export const storyWorldOpen = (id) => worldOpen(id, storyGateProgress()) || proeverijOpen(id);
export const storyGateHint = (id) => gateHint(id, storyGateProgress());

// Vroege loopbaanstart (career_early.js, #1393): boeren of voetballen vanaf het Loket (M03), op eigen verzoek van de speler. De vlag `vroeg:<id>` staat in de verhaalvlaggen
// (savegame, per speler); de poort leest hem via `begun`, de keten 'dieper' staat in het keuzeprofiel. Samen spelen: elke speler begint voor zichzelf, niets gaat over het net.
function earlyCtx() {
  const p = storyGateProgress();
  const begun = (id) => isLoopbaanGestart(id) || (id === 'voetbal' && (getVoetbalTelling().wedstrijd + getVoetbalTelling().training) > 0);
  const natural = (o) => o.worlds.every((wd) => worldOpen(wd, { ...p, begun })) && !p.dev;   // het verhaal (of een oude save) had de wereld al open: geen vroege start nodig
  const c = mainStep();
  return { done: state.done, flags: state.flags, currentId: c && !c.end ? c.id : null, partNow: p.partNow, profiel: careerChoiceProfile, begun, open: (id) => natural(earlyOffer(id)) };
}
// Het keuzeprofiel van deze speler (één object: de trigger, het Overzicht en de vroege start schrijven allemaal in hetzelfde, geen verouderde kopie).
export const getCareerChoiceProfile = () => careerChoiceProfile;
// De stand van een aanbod ('dicht', 'beschikbaar', 'gestart', 'bezig' of 'regulier'), voor het Overzicht en de tests.
export const earlyCareerStatus = (id) => earlyStatus(id, earlyCtx());
// Het loon van een vroeg gestarte loopbaan (75 procent tot de poort van het verhaal zelf opengaat): loopbaanlive.js vraagt het via storyquery.js.
export const storyEarlyPay = (vak) => { const p = storyGateProgress(); return earlyPayFactor(vak, state.flags, p ? p.partNow : null); };
// Begin vroeg. Geeft { ok, reden }; bewaart het keuzeprofiel en meldt het één keer, stil. Een tweede keer of een aanbod dat niet openstaat doet niets.
export function startEarlyCareer(id) {
  if (!careerChoiceProfile) careerChoiceProfile = loadCareerChoiceProfile();
  const r = startEarly(id, earlyCtx(), Date.now());
  if (!r.ok) return r;
  saveCareerChoiceProfile(careerChoiceProfile);
  const o = earlyOffer(id), w = world;
  const t = w ? earlyText(o, 'gestart', hoofdspeler(w).character === 'tammo' ? 'tammo' : 'anita') : null;
  if (t) phone(t.wie, t.tekst, 7, undefined, true);
  if (w && w.addMessage) w.addMessage(`${o.naam}: ${o.plek}`, 5, { kind: 'loopbaan', key: 'vroeg:' + id, voice: false });
  return r;
}

// Without story data (a save from before 0.5.0) the progress follows from
// the missions already passed: see isDone. Money, cars and prestaties live
// elsewhere in the save and stay as they are. v:1 is the format before the
// between-steps of #845 (v:2); its fields are read as they are, with the
// between-steps that save had already passed closed (passedBetweenSteps).
export function applyStorySave(d) {
  const fresh = freshState();
  Object.assign(state, fresh);
  rt = freshRuntime();
  if (world) world.kissUnlocked = false;
  // een oude save zonder gate blijft alles open (migratieregel); een nieuw spel krijgt zijn poort in enter() bij de opening
  if (!d || typeof d !== 'object' || (d.v !== 1 && d.v !== 2)) return;
  if (d.gate && d.gate.v === 1 && Array.isArray(d.gate.open) && d.gate.legacy !== true) state.gate = { v: 1, open: d.gate.open.filter((x) => typeof x === 'string') };
  const ids = (list) => (Array.isArray(list) ? list.filter((id) => STEP_BY_ID.has(id)) : []);
  const done = ids(d.done);
  // a v:1 save predates A1/A2: close a between-step only when that save had already passed it, so a player who
  // stood before it still gets the side activity (#845)
  if (d.v === 1) done.push(...passedBetweenSteps(done, isMissionCompleted));
  // a save from before the chapter line (28-11) is read in the old order once: the moved and new steps it had passed count as done
  done.push(...chapterLineMigrate(done, d.flags, isMissionCompleted));
  // a save from before the kan-stappen (G12, 11-12) that stood on a step that is now a kan-stap keeps playing it (state.pick below)
  const ex = electiveMigrate(done, d.flags, isMissionCompleted, (part) => Array.isArray(d.cards) && d.cards.includes(part));
  state.done = new Set(done);
  state.skipped = new Set(ids(d.skipped));
  state.voorschot = new Set(ids(d.voorschot));
  state.waived = new Set((Array.isArray(d.waived) ? d.waived : []).filter((k) => typeof k === 'string'));
  state.cards = new Set((Array.isArray(d.cards) ? d.cards : []).filter((k) => PARTS[k]));
  state.flags = new Set((Array.isArray(d.flags) ? d.flags : []).filter(keepSavedFlag)); // an old save's romantiek:* flags fall away (10-12)
  state.flags.add(CHAPTER_LINE_FLAG);
  state.flags.add(ELECTIVE_FLAG);
  const savedPick = typeof d.pick === 'string' && STEP_BY_ID.has(d.pick) && STEP_BY_ID.get(d.pick).elective && !state.done.has(d.pick) ? d.pick : null;
  state.pick = ex.pick || savedPick;
  // an old save that already got through a day's last mission heard the day closing line there: it does not come again (missionduo.js)
  if (!state.flags.has(DAY_CLOSE_FLAG) && [...state.done].some((id) => isLastMissionOfDay(id) && STEP_BY_ID.get(id).kind === 'mission')) state.flags.add(DAY_CLOSE_FLAG);
  for (const fl of milestoneFlagsForDone(state.done)) state.flags.add(fl);   // een oude save krijgt de mijlpalen van wat hij al deed (#1136)
  for (const [id, n] of Object.entries(d.fails || {})) if (STEP_BY_ID.has(id) && Number.isFinite(n)) state.fails[id] = Math.min(99, Math.max(0, Math.floor(n))); // verfijning 22-11: een kapotte save mag geen negatief of absurd aantal mislukkingen geven
  rt.bases = basesFromSave(d.bases, (id) => STEP_BY_ID.get(id), (id) => state.done.has(id));   // a dienst or side-job step goes on where the save left it (storybase.js)
  // no frame with the old save's kisses (player.js runs before updateStory)
  if (world) world.kissUnlocked = kissUnlockedNow();
  ensureStepActLoaded(currentStep());
}

// Who Tammo and Tessa have met (name cards, namecard.js): a 'met:<key>' flag each.
function meet(key) {
  const f = 'met:' + key;
  if (state.flags.has(f)) return false;
  state.flags.add(f);
  return true;
}

// For a later "Verhaal" menu: every character with name, card line, bio and
// quote, and whether they were met in this playthrough.
export function getStoryCharacters() {
  return Object.entries(CHARACTERS).map(([key, c]) => ({ key, ...c, met: state.flags.has('met:' + key) }));
}

// Voor de overgangsscènes (storybridgerun.js): de echte sets, zodat de scène zijn eigen vlag zet.
export const storyBridgeView = () => { const c = currentStep(); return { done: state.done, flags: state.flags, currentId: c && !c.end ? c.id : null }; };

export function storyFlag(name) {
  return state.flags.has(name);
}

export function markStoryFlag(name) {
  if (typeof name === 'string' && name) state.flags.add(name);
}

// A choice that must outlive its mission (M23's ally, read again in M26): a 'keuze:<naam>' flag, saved with the rest.
export function rememberStoryChoice(name) {
  // one answer per group ('bond-bus' replaces 'bond-trekker'): a replay of the mission can choose again
  const group = 'keuze:' + name.split('-')[0] + '-';
  for (const f of [...state.flags]) if (f.startsWith(group)) state.flags.delete(f);
  state.flags.add('keuze:' + name);
}

// --- views for the pause menu, phone and dev tools ------------------------------------------

// "Wat weten we?": the clues and turning points of the steps done so far
// (newest first) and what Tammo and Tessa are after in this part.
export function getStoryJournal() {
  const step = rt.cur || currentStep();
  const part = step && (step.part || step.end) || 'kop';
  const done = new Set(STEPS.filter((s, k) => isDone(s, k)).map((s) => s.id));
  const found = CLUES.filter((c) => done.has(c.step)).map((c) => ({ ...c, isNew: rt.newClues.has(c.title) })).reverse();
  // the new story: Jelle's plakjes, and how each one ended (plakjes.js)
  const plakjes = plakjesState(done, step && step.id);
  return { why: step && step.finale ? 'Grunn is van jou. En de snackwagen staat op de Vismarkt.' : WHY[part] || '', found, total: CLUES.length, plakjes };
}

// The clues per part, for a later "Verhaal" menu: { kop: [...], romp, staart }, each
// { step, kind, title, text, found }.
export function getStoryCluesByPart() {
  const done = new Set(STEPS.filter((s, k) => isDone(s, k)).map((s) => s.id));
  const out = {};
  for (const part of Object.keys(PARTS)) out[part] = CLUES.filter((c) => (STEP_BY_ID.get(c.step) || {}).part === part).map((c) => ({ ...c, found: done.has(c.step) }));
  return out;
}

export function markCluesSeen() {
  rt.newClues.clear();
}

// Every step of the arc for the pause menu's Te doen › Verhaal, in play
// order: { id, part, kind, title, mission (index), player, reward, cost, goal,
// lead, done, skipped, current, available }.
export function getStorySteps() {
  const step = rt.cur || currentStep();
  const cur = step && !step.end ? step.id : null;
  const open = new Set(openElectiveIds()), main = state.pick ? mainStep() : null;
  return STEPS.map((s, k) => ({
    elective: !!s.elective, open: open.has(s.id) && s.id !== cur, main: !!main && main === s,
    id: s.id, part: s.part, kind: s.kind, title: s.title, mission: missionIdx(s), player: s.player || null,
    reward: s.reward || 0, cost: s.cost || 0, goal: s.goal || null, lead: s.lead ? s.lead[1] : '',
    done: isDone(s, k), skipped: state.skipped.has(s.id), current: s.id === cur, available: stepAvailable(s),
  }));
}

// A story mission later than the current step (playing it now runs ahead of
// the story): { code, title, now: { code, title } }, else null.
export function storyMissionAhead(i) {
  const k = STEPS.findIndex((s) => s.kind === 'mission' && missionIdx(s) === i);
  if (k < 0 || isDone(STEPS[k], k)) return null;
  const step = mainStep();   // a picked kan-stap stands earlier in the arc: the story mission after it is not ahead
  if (!step || step.end) return null;
  const c = STEPS.indexOf(step);
  if (c < 0 || k <= c) return null;
  return { code: STEPS[k].id, title: STEPS[k].title, now: { code: step.kind === 'mission' ? step.id : '', title: step.title } };
}

export function getStoryView() {
  const step = rt.cur || currentStep();
  const avail = STEPS.filter((s) => stepAvailable(s) && !chainHeld(s));
  const done = avail.filter((s) => isDone(s, STEPS.indexOf(s))).length;
  if (!step || step.end) {
    const ending = step && step.finale ? getStoryEnding() : null;
    const left = ending && !ending.done ? endingLeftText(ending) : '';
    const title = !ending ? 'Wordt vervolgd…' : left ? `Nog ${left} tot het einde` : 'Einde. Grunn is van jou.';
    return { end: true, part: step ? step.end : 'kop', title, ending, done, total: avail.length };
  }
  return {
    end: false, id: step.id, part: step.part, partTitle: chapterLabel(step.id) || PARTS[step.part].title, kind: step.kind, title: step.title,
    lead: step.lead ? `${who(step.lead[0])}: ${step.lead[1]}` : '', canSkip: canSkipCurrent(), fails: state.fails[step.id] || 0,
    skipPlan: canSkipCurrent() ? getSkipPlan() : null,
    skipLabel: step.kind === 'mission' ? 'Sla deze missie over, verder met het verhaal' : 'Sla deze stap over, verder met het verhaal',
    done, total: avail.length,
  };
}
// De korte vorm van getStoryView voor wie alleen de plek in het verhaal wil (calendarday.js grenzen): zonder de telling van alle stappen
// (getStoryView loopt er bij elke aanroep een kwadratische doorgang overheen, 2 ms) en zonder skipPlan. Zelfde end, part, id en ending.
export function getStoryBoundsView() {
  const step = rt.cur || currentStep();
  if (!step || step.end) return { end: true, part: step ? step.end : 'kop', ending: step && step.finale ? getStoryEnding() : null };
  return { end: false, id: step.id, part: step.part };
}
// De teller waar de stap mee begon (potjes, ritten): missiefeedback.js leest ermee de voortgang van een stap met herhalingen.
function storyStepBase(id) { return rt.bases.get(id) || null; }
registerStoryQueries({ currentStep, storyStepBase, storyFlag, markStoryFlag, getStoryView, getStoryBoundsView, getStorySteps, storyVoorschotInfo, prepareStoryShop, getStorySave, storyGateHint, storyWorldOpen, storyGateProgress, storyEarlyPay });
registerGrowthSource(() => ({ done: [...state.done], completed: MISSION_IDS.map((_, i) => i).filter((i) => isMissionCompleted(i)) })); // #1372: thuis groeit mee leest de eigen voortgang

// Dev chapter select: rebuilds the progress, money and belongings a player
// would have right before step `id` (worst case money from the timeline).
// opts.start: de missie van de stap ook meteen starten (QA en spelbot: phase 'active'); zonder staat de speler
// naast de startplek en start de missie zoals voor een speler.
let jumpSettle = 0;
export function devJumpTo(id, opts = {}) {
  const k = STEPS.findIndex((s) => s.id === id);
  if (k < 0 || !stepAvailable(STEPS[k])) return false;
  const p0 = hoofdspeler(world);
  const fromX = p0.x, fromY = p0.y;
  for (const a of jumpPrep({ missionActive: isMissionActive(), pigeon: !!world.pigeonMode, heliRun: isHeliRunActive(), train: !!world.trainDriving, inVehicle: !!p0.inVehicle })) {
    if (a === 'abortMission') failActiveMission(world, 'Missie afgebroken', 'Afgebroken');
    else if (a === 'stopPigeon') stopPigeonMode(world);
    else if (a === 'abortHeli') abortHeliRun();
    else if (a === 'quitTrain') quitTrainDrive(world, true);
    else if (a === 'exitVehicle') p0.exitVehicle(world.map, world);
  }
  if (isMissionActive()) return false;
  // a cinematic of the old place (the game-start flight, a scene) would play on over the new one: a title card over a blank view (#267)
  if (isCinematicActive()) skipCinematic();
  stopTalk(); // een gesprek van de oude plek (en zijn ondertitel) hoort niet over de nieuwe te blijven hangen (beeldrun #1460)
  const prior = STEPS.slice(0, k);
  Object.assign(state, freshState());
  rt = freshRuntime();
  for (const s of prior) {
    state.done.add(s.id);
    if (s.unlocks) state.flags.add(s.unlocks);
    for (const fl of milestoneFlagsFor(s.id)) state.flags.add(fl);
  }
  // the gate a player has at this step (24-11): open what the story opened up to this act, the rest stays shut. Without it a jump had no gate,
  // which counts as an old save with everything open: the football club's invite came in act 1 (spelbot --from=M05, QA images of a new game)
  state.gate = stampGate(newGate(), progressFrom({ stepId: STEPS[k].id, gate: newGate() }));
  // a jump into Deel 4: the finale card of act 5 has played, or the gate (nextStoryStep) would send the story back to it
  if (PARTS[STEPS[k].part].after) state.cards.add(PARTS[STEPS[k].part].after);
  const completed = prior.filter((s) => s.kind === 'mission' && missionIdx(s) >= 0).map(missionIdx);
  const prog = getMissionProgress();
  setMissionProgress(world, { index: prog.index, completed, seen: completed });
  world.money = computeMoneyTimeline().rows[k].before;
  world.wanted = 0;
  for (const s of prior) if (s.waive === 'eikea') waiveEikea(); else if (s.waive && s.waive !== 'night') grantStoryItem(world, s.waive);
  const target = STEPS[k];
  const needsNight = target.id === 'H6' || target.id === 'M06';
  world.clock = needsNight ? NIGHT_HOUR : target.id === 'k-nacht' ? 14 : 12; world.klokGezet = true;
  refreshDayNight(world);
  enter(target);
  if (target.player) swapCharacter(world, target.player);
  const idx = missionIdx(target);
  const def = idx >= 0 ? getMissionDefs()[idx] : null;
  const vrij1 = (x, y) => !buildingAt(world.map, x, y, 0.5) && !waterAt(world.map, x, y);
  // een ruime plek eerst; is die er niet (een smalle steeg), dan volstaat een vrij punt
  const vrijRuim = (x, y) => openRond(vrij1, x, y);
  const vrij = vrij1;
  const landOn = (spot) => {
    const p = hoofdspeler(world);
    const [ex, ey] = world.map.escapeBuilding ? world.map.escapeBuilding(spot.x, spot.y, 0.5) : [spot.x, spot.y];
    if (p.inVehicle) { p.inVehicle.x = ex; p.inVehicle.y = ey; p.inVehicle.speed = 0; }
    p.x = ex; p.y = ey;
  };
  const spot = jumpSpot(def, world.storyGuide, { dist: 12, vrij: vrijRuim }) || jumpSpot(def, world.storyGuide, { dist: 12, vrij });
  if (spot) {
    landOn(spot);
    // a far jump hides the view behind the load screen while the streets stream in: the game's own watch swallows it right
    // after a cinematic, and the world would show bare for a few seconds (#267)
    if (Math.hypot(hoofdspeler(world).x - fromX, hoofdspeler(world).y - fromY) >= JUMP_M) world.devJumpLoad = true;
    // de tegels om de landingsplek zijn na een verre sprong nog niet binnen: buildingAt ziet dan geen gebouw en de speler
    // staat even later in een gevel (camera tegen een muur, #261). Zodra ze er zijn, kijkt dit opnieuw naar een vrije plek.
    const token = ++jumpSettle;
    const from = { x: hoofdspeler(world).x, y: hoofdspeler(world).y };
    withTiles(world.map, [[spot.x, spot.y]], () => {
      const p = hoofdspeler(world);
      if (token !== jumpSettle || Math.hypot(p.x - from.x, p.y - from.y) > 8 || vrijRuim(p.x, p.y)) return;
      const again = jumpSpot(def, world.storyGuide, { dist: 12, vrij: vrijRuim }) || jumpSpot(def, world.storyGuide, { dist: 12, vrij });
      if (again) landOn(again);
    }, { radius: 400, token: 'sprong' }).catch(() => {});
  }
  if (opts.start && idx >= 0 && !isMissionActive()) missionDebug.start(world, idx);
  return true;
}

// Completes whatever the current step asks, the way a player would (a
// purchase is paid for). Used by the dev panel and the story test.
export function devCompleteStep() {
  const step = rt.cur || currentStep();
  if (!step || step.end) return false;
  if (step.kind === 'mission') {
    if (isMissionActive()) return missionDebug.complete(world);
    return missionDebug.start(world, missionIdx(step));
  }
  if (step.cost) {
    checkVoorschot(step);
    world.money -= step.cost;
  }
  if (step.goal.type === 'require' || step.waive) applyWaive(step);
  markDone(step);
  rt.cur = undefined;
  return true;
}

export const storyApi = {
  steps: STEPS,
  parts: PARTS,
  current: () => { const s = rt.cur || currentStep(); return s && s.end ? { end: s.end } : s ? { id: s.id, kind: s.kind, title: s.title } : null; },
  view: getStoryView,
  save: getStorySave,
  timeline: () => computeMoneyTimeline(),
  characters: () => getStoryCharacters(),
  clues: () => getStoryCluesByPart(),
  jump: (id, opts) => devJumpTo(id, opts),
  complete: devCompleteStep,
  skip: (force) => skipCurrent({ force: !!force, confirmed: true }),
  rescue: () => storyRescue(),
  // QA (docs/SOFTLOCK-VRIJ-01-12.md): laat het vangnet `secs` seconden stilstand doorlopen zoals het spel het elk frame doet
  softlockForce: () => { const s = rt.cur; return !!s && forceFinish(s); },   // QA: de gedwongen afronding van de huidige stap
  softlockBusy: () => { const p = hoofdspeler(world), b = p && (p.inVehicle || p); return { paused: !!world.paused, uiPaused: !!world.uiPaused, shop: isShopOpen(), act: ACTIVITY_BUSY.filter((k) => playerBusy(world, [k]).busy), mis: MISSION_BUSY.filter((k) => playerBusy(world, [k]).busy), cur: !!rt.cur, input: !!world.input, x: b && b.x, y: b && b.y }; },
  softlockLend: (key) => { if (!rt.cur) return null; rt.gate = key; lendGate(rt.cur); return { gate: rt.gate, waived: state.waived.has(key) }; },   // QA: leen een eis (bike, boat, car, weapon, racecar, heist, night)
  softlockSim: (secs, dt = 0.5, quiet = true) => { for (let k = 0; k < Math.round(secs / dt); k++) { if (!rt.cur) break; softlockTick(dt, world, rt.cur, { quiet }); } const c = rt.cur || currentStep(); return { t: stall.t, rungs: stall.rungs, id: c && !c.end ? c.id : null, gate: rt.gate || null, skipForced: !!rt.skipForced, canSkip: canSkipCurrent() }; },
  softlock: () => ({ t: stall.t, rungs: stall.rungs, rescuedAt: rt.rescuedAt, skipForced: !!rt.skipForced }),
  canSkip: () => canSkipCurrent(),
  win: () => missionDebug.win(world),
  lose: () => missionDebug.lose(world),
  objective: () => missionDebug.complete(world),
  teleport: () => {
    if (isMissionActive()) return missionDebug.teleport(world);
    const g = world.storyGuide;
    if (!g) return false;
    const p = hoofdspeler(world);
    if (p.inVehicle) { p.inVehicle.x = g.x; p.inVehicle.y = g.y; p.inVehicle.speed = 0; }
    p.x = g.x; p.y = g.y;
    return true;
  },
  mission: () => missionDebug.state(),
  cardShown: (part = 'kop') => state.cards.has(part),
  goalPhase: () => rt.base && rt.base.phase,
  ending: getStoryEnding,
  credits: requestCredits,
  character: () => hoofdspeler(world).character,
  swapInfo: () => ({ want: rt.cur && rt.cur.player, me: hoofdspeler(world).character, comp: world.companion && world.companion.character, paused: !!world.paused, cine: isCinematicActive(), pigeon: !!world.pigeonMode, mission: isMissionActive(), ragdoll: !!hoofdspeler(world).ragdoll, respawn: !!world.pendingRespawn, banner: isBannerUp(), card: document.body.classList.contains('hud-card-on'), narrative: narrativeState() }),
};



// de kan-stappen van het middenstuk (G12, storyarc.js): in het spel aan, in de pure tests en savetools alleen als ze het vragen
setElectiveMode(true);
